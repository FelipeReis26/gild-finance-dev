// Gild's account and sync, for the screens: sign in / up / out, the first
// upload, password changes, and keeping this device in step in the
// background. Status is a small store the nav bar's dot and Settings read.
//
// The data model doesn't change: db.js keeps reading and writing
// localStorage. Sync watches those writes, sends them up encrypted, and
// writes other devices' changes back into localStorage, then fires
// 'gild:synced' so the app reloads what it shows.
import { cloudConfigured, SUPABASE_URL, SUPABASE_KEY } from './config.js'
import { createVault, openVault, rewrapVault, vaultWrap, makeRecoveryKey, openWithRecoveryKey, PBKDF2_ITERATIONS, WRAP_PASSWORD, WRAP_PASSPHRASE } from './crypto.js'
import { createSync, SYNCED_KEYS, MONEY_FORMAT_KEY } from './sync.js'
import { createRemote } from './remote.js'
import { loadKey, saveKey, clearKey } from './keystore.js'
import { listAuthenticators, nextFactorName } from '../pin.js'
import { clearWidgets } from '../widgets.js'

const USER_KEY = 'ft_sync_user' // which account this device's data is linked to
const NOTE_DELAY_MS = 400
const PUSH_DELAY_MS = 1500
const POLL_MS = 60000

let client = null
let remote = null
let sync = null
let dataKey = null
// The vault row as last read, while signing in or after launch: its wrap tells
// whether the passphrase is set, and rec_data whether there's a recovery key.
let vaultSeen = null
// Between the password and the passphrase on a device that has no data key.
let pendingVault = null
// A fresh vault clears any recovery key, because that one wrapped the old key.
const NO_RECOVERY = { rec_salt: null, rec_iv: null, rec_data: null }
let started = false
let timers = { note: null, push: null, poll: null }
const pendingKeys = new Set()
const listeners = new Set()
let status = { state: cloudConfigured ? 'signedOut' : 'off', at: null, email: null, error: null }

function setStatus(patch) {
  status = { ...status, ...patch }
  for (const fn of listeners) fn(status)
}

async function getClient() {
  if (!client) {
    const { createClient } = await import('@supabase/supabase-js')
    client = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
    remote = createRemote(client)
    client.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setStatus({ recovery: true })
    })
  }
  return client
}

function makeSync() {
  sync = createSync({
    storage: localStorage,
    remote,
    getKey: async () => dataKey,
    onApplied: (keys) => window.dispatchEvent(new CustomEvent('gild:synced', { detail: { keys } })),
    onStatus: (s) => setStatus({ state: s.state, ...(s.at ? { at: s.at } : {}), error: s.error || null })
  })
  return sync
}

const linkedUser = () => localStorage.getItem(USER_KEY)
const localTransactionCount = () => {
  try {
    const list = JSON.parse(localStorage.getItem('ft_transactions') || '[]')
    return Array.isArray(list) ? list.length : 0
  } catch {
    return 0
  }
}

// --- watching this device's changes ------------------------------------------------
let watching = false
function watchStorage() {
  if (watching) return
  watching = true
  const proto = Storage.prototype
  const setItem = proto.setItem
  const removeItem = proto.removeItem
  proto.setItem = function (key, value) {
    setItem.call(this, key, value)
    if (this === localStorage) noted(key)
  }
  proto.removeItem = function (key) {
    removeItem.call(this, key)
    if (this === localStorage) noted(key)
  }
  document.addEventListener('visibilitychange', () => {
    if (!started) return
    if (document.visibilityState === 'visible') syncSoon(0)
    else flushNotes(true)
  })
  window.addEventListener('online', () => started && syncSoon(0))
}

function noted(key) {
  if (!started || !sync || sync.applying || !SYNCED_KEYS.has(String(key))) return
  pendingKeys.add(String(key))
  clearTimeout(timers.note)
  timers.note = setTimeout(() => flushNotes(false), NOTE_DELAY_MS)
}

function flushNotes(now) {
  clearTimeout(timers.note)
  for (const k of pendingKeys) sync.noteChange(k)
  pendingKeys.clear()
  if (sync.pendingCount()) syncSoon(now ? 0 : PUSH_DELAY_MS)
}

function syncSoon(delay) {
  clearTimeout(timers.push)
  timers.push = setTimeout(() => sync?.run().catch(() => {}), delay)
}

function start() {
  if (started) return
  started = true
  watchStorage()
  // Catch anything changed while sync wasn't watching: an edit made just
  // before the app was closed, or the data file changed outside the app.
  // Only what differs from the last synced copy is marked.
  for (const k of SYNCED_KEYS) sync.noteChange(k)
  clearInterval(timers.poll)
  timers.poll = setInterval(() => document.visibilityState === 'visible' && syncSoon(0), POLL_MS)
  syncSoon(0)
}

function stop() {
  started = false
  for (const t of Object.values(timers)) {
    clearTimeout(t)
    clearInterval(t)
  }
}

function noteVault(vault) {
  vaultSeen = vault
  setStatus({ passphraseSet: vaultWrap(vault) === WRAP_PASSPHRASE, hasRecoveryKey: Boolean(vault?.rec_data) })
}

// After the password (and the code, with two step sign in): unlock the data
// key and say what the screen asks next.
async function openAccount(password) {
  const { data } = await client.auth.getUser()
  const user = data.user
  setStatus({ email: user.email, recovery: false })
  pendingVault = null
  const vault = await remote.getVault()
  const kept = linkedUser() === user.id ? await loadKey() : null
  if (!vault) {
    // a new account: the passphrase comes next (2.10 board, item 2)
    return { next: 'newPassphrase' }
  }
  if (vaultWrap(vault) === WRAP_PASSPHRASE) {
    noteVault(vault)
    // a device that was signed in already holds the key, so nothing to type
    if (!kept) {
      pendingVault = vault
      return { next: 'unlock' }
    }
    dataKey = kept
    return afterUnlock()
  }
  // A vault from before 2.14.0, still wrapped with the password.
  try {
    dataKey = await openVault(vault, password)
    noteVault(vault)
  } catch {
    // The password was reset since the vault was locked. A device that was
    // signed in still has the data key: lock it with the new password.
    if (!kept) return { next: 'relock', localCount: localTransactionCount() }
    dataKey = kept
    const again = await rewrapVault(dataKey, password, PBKDF2_ITERATIONS, WRAP_PASSWORD)
    await remote.saveVault(again)
    noteVault({ ...vault, ...again })
  }
  return afterUnlock()
}

// Once this device has the data key: keep it, and say what the screen asks next.
async function afterUnlock() {
  pendingVault = null
  const { data } = await client.auth.getUser()
  const user = data.user
  await saveKey(dataKey)
  makeSync()
  const remoteCount = await remote.countRecords()
  const localCount = localTransactionCount()
  const wasLinked = linkedUser() === user.id
  if (remoteCount === 0 && localCount > 0) return { next: 'upload', localCount }
  if (remoteCount > 0 && localCount > 0 && !wasLinked) return { next: 'choose', localCount, remoteCount }
  localStorage.setItem(USER_KEY, user.id)
  if (remoteCount > 0 && !wasLinked) await sync.replaceLocalWithRemote()
  start()
  return { next: 'done' }
}

// Raised for a wrong passphrase or recovery key, so the screen can say so.
const wrongSecret = (code) => Object.assign(new Error(code), { code })

// --- two step sign in (an authenticator app code, Supabase TOTP) --------------------
async function verifiedFactors(c) {
  const { data, error } = await c.auth.mfa.listFactors()
  if (error) throw error
  return (data?.totp || []).filter((f) => f.status === 'verified')
}

async function verifiedFactor(c) {
  return (await verifiedFactors(c))[0] || null
}

async function needsCode(c) {
  const { data } = await c.auth.mfa.getAuthenticatorAssuranceLevel()
  return data?.nextLevel === 'aal2' && data?.currentLevel !== 'aal2'
}

// With more than one authenticator the code can come from any of them, so
// each is tried in turn. Returns the one it matched.
async function verifyCode(c, code, factor) {
  const list = factor ? [factor] : await verifiedFactors(c)
  if (!list.length) return null
  let last = null
  for (const f of list) {
    const { error } = await c.auth.mfa.challengeAndVerify({ factorId: f.id, code: String(code || '') })
    if (!error) return f
    last = error
  }
  throw Object.assign(new Error('wrong code'), { code: 'wrong_code', cause: last })
}

// --- public API -----------------------------------------------------------------------
export const cloud = {
  configured: cloudConfigured,
  get status() {
    return status
  },
  subscribe(fn) {
    listeners.add(fn)
    fn(status)
    return () => listeners.delete(fn)
  },
  isLinked() {
    return Boolean(started)
  },

  // On launch: a device that was signed in carries on without asking again.
  async init() {
    if (!cloudConfigured) return
    try {
      const c = await getClient()
      const { data } = await c.auth.getSession()
      const user = data?.session?.user
      if (!user) return
      setStatus({ email: user.email })
      // two step sign in was turned on and this session hasn't given a code yet
      if (await needsCode(c)) {
        setStatus({ state: 'locked' })
        return
      }
      dataKey = await loadKey()
      if (!dataKey || linkedUser() !== user.id) {
        setStatus({ state: 'locked' })
        return
      }
      makeSync()
      start()
      // whether the passphrase is set yet, for the Dashboard card (offline: unknown)
      remote.getVault().then((v) => v && noteVault(v), () => {})
    } catch (err) {
      setStatus({ state: 'error', error: String(err?.message || err) })
    }
  },

  async signUp(email, password) {
    const c = await getClient()
    const { data, error } = await c.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin.startsWith('http') ? window.location.origin : undefined } })
    if (error) throw error
    if (!data.session) return { confirmEmail: true }
    return cloud.signIn(email, password)
  },

  // Returns what the screen should ask next:
  // 'done' | 'upload' (account empty, device has data) |
  // 'choose' (both have data, never linked) | 'relock' (password was reset elsewhere,
  // on a vault from before 2.14.0) | 'newPassphrase' (a new account) |
  // 'unlock' (a device with no data key: the passphrase comes next).
  // 'code' too: two step sign in is on, so finishSignIn(password, code) comes next.
  async signIn(email, password) {
    const c = await getClient()
    const { error } = await c.auth.signInWithPassword({ email, password })
    if (error) throw error
    if (await needsCode(c)) return { next: 'code' }
    return openAccount(password)
  },

  async finishSignIn(password, code) {
    const c = await getClient()
    await verifyCode(c, code)
    return openAccount(password)
  },
  // Account empty (or reset): send this device's data up.
  async uploadThisDevice() {
    const { data } = await client.auth.getUser()
    localStorage.setItem(USER_KEY, data.user.id)
    await sync.replaceRemoteWithLocal()
    start()
  },

  // Both had data: keep the account's, this device's copy is replaced.
  async useAccountData() {
    const { data } = await client.auth.getUser()
    localStorage.setItem(USER_KEY, data.user.id)
    await sync.replaceLocalWithRemote()
    start()
  },

  // A new account (2.10 board, item 2): the vault, locked with the passphrase,
  // and its recovery key. Returns the key to show once, and what comes next.
  async createFirstVault(passphrase) {
    const made = await createVault(passphrase)
    const rec = await makeRecoveryKey(made.dataKey)
    const row = { ...made.vault, ...rec.columns }
    await remote.saveVault(row)
    dataKey = made.dataKey
    noteVault(row)
    return { recoveryKey: rec.text, res: await afterUnlock() }
  },

  // A new device (2.10 board, item 3). Throws wrong_passphrase.
  async unlock(passphrase) {
    if (!pendingVault) throw new Error('nothing to unlock')
    try {
      dataKey = await openVault(pendingVault, passphrase)
    } catch {
      throw wrongSecret('wrong_passphrase')
    }
    return afterUnlock()
  },

  hasPendingRecoveryKey() {
    return Boolean(pendingVault?.rec_data)
  },

  // Forgot the passphrase with nothing signed in: the recovery key opens the
  // data, and a new passphrase comes next (finishRecovery). Throws wrong_recovery.
  async unlockWithRecoveryKey(text) {
    if (!pendingVault) throw new Error('nothing to unlock')
    try {
      dataKey = await openWithRecoveryKey(pendingVault, text)
    } catch {
      throw wrongSecret('wrong_recovery')
    }
    return { next: 'afterRecovery' }
  },

  async finishRecovery(passphrase) {
    await cloud.setPassphrase(passphrase)
    return afterUnlock()
  },

  // A signed-in device sets the passphrase: the one time move from the
  // password (2.10 board, item 1) or a change (item 4). One small write. Makes
  // the recovery key too when there isn't one yet, and returns it to show once.
  async setPassphrase(passphrase) {
    if (!dataKey) throw new Error('not unlocked')
    const row = await rewrapVault(dataKey, passphrase)
    let recoveryKey = null
    if (!vaultSeen?.rec_data) {
      const rec = await makeRecoveryKey(dataKey)
      Object.assign(row, rec.columns)
      recoveryKey = rec.text
    }
    await remote.updateVault(row)
    noteVault({ ...vaultSeen, ...row })
    return { recoveryKey }
  },

  // Settings: a new recovery key. The old one stops working.
  async newRecoveryKey() {
    if (!dataKey) throw new Error('not unlocked')
    const rec = await makeRecoveryKey(dataKey)
    await remote.updateVault(rec.columns)
    noteVault({ ...vaultSeen, ...rec.columns })
    return rec.text
  },

  // After a reset elsewhere, on a vault from before 2.14.0: this device's copy
  // becomes the account's again, locked with the new password.
  async relockWithThisDevice(password) {
    const made = await createVault(password, PBKDF2_ITERATIONS, WRAP_PASSWORD)
    const row = { ...made.vault, ...NO_RECOVERY }
    await remote.saveVault(row)
    noteVault(row)
    dataKey = made.dataKey
    await saveKey(dataKey)
    makeSync()
    await cloud.uploadThisDevice()
  },

  async syncNow() {
    if (!sync || !started) return
    flushNotes(true)
    return sync.run()
  },

  async changePassword(newPassword) {
    const c = await getClient()
    const { error } = await c.auth.updateUser({ password: newPassword })
    if (error) throw error
    // Once the passphrase is set, the password doesn't touch the vault.
    if (!dataKey) return
    const vault = vaultSeen || (await remote.getVault())
    if (vaultWrap(vault) === WRAP_PASSPHRASE) return
    const again = await rewrapVault(dataKey, newPassword, PBKDF2_ITERATIONS, WRAP_PASSWORD)
    await remote.updateVault(again)
    noteVault({ ...vault, ...again })
  },

  // Two step sign in, for Settings → Security.
  async twoStepStatus() {
    const c = await getClient()
    return { on: Boolean(await verifiedFactor(c)) }
  },

  // Returns the QR code (an SVG data URL) and the key to type by hand.
  async startTwoStep() {
    const c = await getClient()
    // a setup that was started and never finished is cleared first
    const { data: list } = await c.auth.mfa.listFactors()
    for (const f of list?.all || []) if (f.factor_type === 'totp' && f.status !== 'verified') await c.auth.mfa.unenroll({ factorId: f.id })
    // each authenticator needs a name of its own; the person never sees it
    const { data, error } = await c.auth.mfa.enroll({ factorType: 'totp', friendlyName: nextFactorName(list?.all), issuer: 'Gild' })
    if (error) throw error
    return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret }
  },

  async finishTwoStep(factorId, code) {
    const c = await getClient()
    await verifyCode(c, code, { id: factorId })
  },

  async cancelTwoStep(factorId) {
    const c = await getClient()
    try {
      await c.auth.mfa.unenroll({ factorId })
    } catch {
      // nothing to clear
    }
  },

  // The authenticators, oldest first: [{ id, number, addedAt }]
  async authenticators() {
    const c = await getClient()
    return listAuthenticators(await verifiedFactors(c))
  },

  // A code from any authenticator removes one. The last one goes with the
  // switch (turnOffTwoStep), never here.
  async removeAuthenticator(factorId, code) {
    const c = await getClient()
    const list = await verifiedFactors(c)
    if (list.length < 2 || !list.some((f) => f.id === factorId)) throw new Error('not removable')
    await verifyCode(c, code)
    const { error } = await c.auth.mfa.unenroll({ factorId })
    if (error) throw error
  },

  // Asks for a code first, so the switch alone can't turn it off. Every
  // authenticator goes.
  async turnOffTwoStep(code) {
    const c = await getClient()
    const list = await verifiedFactors(c)
    if (!list.length) return
    await verifyCode(c, code)
    for (const f of list) {
      const { error } = await c.auth.mfa.unenroll({ factorId: f.id })
      if (error) throw error
    }
  },

  // Forgot PIN. Null when this device isn't signed in to an account, so there's
  // nothing to check against. Otherwise the email and whether a code is needed.
  async pinResetInfo() {
    if (!cloudConfigured || !linkedUser()) return null
    const c = await getClient()
    const { data } = await c.auth.getSession()
    const user = data?.session?.user
    if (!user || user.id !== linkedUser()) return null
    let twoStep = (user.factors || []).some((f) => f.factor_type === 'totp' && f.status === 'verified')
    try {
      twoStep = Boolean(await verifiedFactor(c))
    } catch {
      // offline: go by what the session knew
    }
    return { email: user.email, twoStep }
  },

  // The password (and code) of the account this device is signed in to.
  // Throws on a wrong password or code; resolves when it's really them.
  async checkForPinReset(password, code) {
    const c = await getClient()
    const email = status.email || (await c.auth.getSession()).data?.session?.user?.email
    const { data, error } = await c.auth.signInWithPassword({ email, password })
    if (error) throw error
    if (data.user.id !== linkedUser()) throw new Error('Invalid login credentials')
    if (await needsCode(c)) await verifyCode(c, code)
    // a device that was waiting on its code can carry on syncing now
    if (!started) await cloud.init()
  },

  async sendPasswordReset(email) {
    const c = await getClient()
    const redirectTo = window.location.origin.startsWith('http') ? window.location.origin : undefined
    const { error } = await c.auth.resetPasswordForEmail(email, { redirectTo })
    if (error) throw error
  },

  // From the emailed reset link (the website). The data stays locked with the
  // old password until a signed-in device locks it again.
  async setNewPassword(password) {
    const c = await getClient()
    const { error } = await c.auth.updateUser({ password })
    if (error) throw error
    setStatus({ recovery: false })
  },

  // clearLocal: the website forgets everything; the phone keeps its copy.
  // keepUnsynced: if the last sync fails, stop before anything is cleared
  // and throw `unsynced`, so the person can choose (the website's Sign out).
  async signOut({ clearLocal = false, keepUnsynced = false } = {}) {
    if (started) {
      try {
        flushNotes(true)
        await sync.run()
      } catch {
        // offline: on the phone the copy stays; on the website it's cleared
        // anyway once the person has said that's fine
        if (clearLocal && keepUnsynced) {
          const err = new Error('unsynced')
          err.code = 'unsynced'
          throw err
        }
      }
    }
    await forgetAccount(clearLocal)
    try {
      await client?.auth.signOut()
    } catch {
      // already signed out on the server
    }
    setStatus({ state: 'signedOut', email: null, at: null, error: null })
  },

  // Delete my account (Settings → Account and sync). Signs in fresh with the
  // password, and the code when two step sign in is on, because the server
  // only deletes for a password given in the last 10 minutes (and the code).
  // Returns { next: 'code' } when the code is still needed. Deleting the
  // account takes the vault, the records and the two step codes with it.
  // clearLocal: the website forgets everything; the phone keeps its copy.
  async deleteAccount(password, code, { clearLocal = false } = {}) {
    const c = await getClient()
    const email = status.email || (await c.auth.getSession()).data?.session?.user?.email
    const { error } = await c.auth.signInWithPassword({ email, password })
    if (error) throw error
    if (await needsCode(c)) {
      if (!code) return { next: 'code' }
      await verifyCode(c, code)
    }
    const { error: gone } = await c.rpc('gild_delete_account')
    if (gone) throw Object.assign(new Error(gone.message), { code: 'delete_failed', cause: gone })
    await forgetAccount(clearLocal)
    try {
      // the account is gone, so only this device's session is left to clear
      await c.auth.signOut({ scope: 'local' })
    } catch {
      // nothing left to clear
    }
    setStatus({ state: 'signedOut', email: null, at: null, error: null })
    return { next: 'done' }
  },

  // Cancelled after a wrong code: the fresh sign in hasn't given its code, so
  // the server won't answer this session until it does. Say so, rather than
  // showing sync errors.
  async afterCancelledDelete() {
    try {
      const c = await getClient()
      if (await needsCode(c)) {
        stop()
        setStatus({ state: 'locked' })
      }
    } catch {
      // offline: the next launch asks for the code
    }
  }
}

// This device stops being linked to the account: sync stops, the saved key
// goes, and on the website every ft_ key goes too.
async function forgetAccount(clearLocal) {
  stop()
  await clearKey()
  sync?.reset()
  dataKey = null
  vaultSeen = null
  pendingVault = null
  setStatus({ passphraseSet: undefined, hasRecoveryKey: undefined })
  localStorage.removeItem(USER_KEY)
  if (clearLocal) {
    // the money format flag stays: data that comes down later on this same
    // page is cents, and a missing flag would read it as old decimals
    for (const k of Object.keys(localStorage)) if (k.startsWith('ft_') && k !== MONEY_FORMAT_KEY) localStorage.removeItem(k)
    clearWidgets()
  }
}
