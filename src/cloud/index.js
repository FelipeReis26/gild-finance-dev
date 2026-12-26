// Gild's account and sync, for the screens: sign in / up / out, the first
// upload, password changes, and keeping this device in step in the
// background. Status is a small store the nav bar's dot and Settings read.
//
// The data model doesn't change: db.js keeps reading and writing
// localStorage. Sync watches those writes, sends them up encrypted, and
// writes other devices' changes back into localStorage, then fires
// 'gild:synced' so the app reloads what it shows.
import { cloudConfigured, SUPABASE_URL, SUPABASE_KEY } from './config.js'
import { createVault, openVault, rewrapVault } from './crypto.js'
import { createSync, SYNCED_KEYS } from './sync.js'
import { createRemote } from './remote.js'
import { loadKey, saveKey, clearKey } from './keystore.js'

const USER_KEY = 'ft_sync_user' // which account this device's data is linked to
const NOTE_DELAY_MS = 400
const PUSH_DELAY_MS = 1500
const POLL_MS = 60000

let client = null
let remote = null
let sync = null
let dataKey = null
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
      dataKey = await loadKey()
      if (!dataKey || linkedUser() !== user.id) {
        setStatus({ state: 'locked' })
        return
      }
      makeSync()
      start()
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
  // 'choose' (both have data, never linked) | 'relock' (password was reset elsewhere).
  async signIn(email, password) {
    const c = await getClient()
    const { data, error } = await c.auth.signInWithPassword({ email, password })
    if (error) throw error
    const user = data.user
    setStatus({ email: user.email, recovery: false })
    let vault = await remote.getVault()
    if (!vault) {
      const made = await createVault(password)
      await remote.saveVault(made.vault)
      dataKey = made.dataKey
    } else {
      try {
        dataKey = await openVault(vault, password)
      } catch {
        // The password was reset since the vault was locked. A device that was
        // signed in still has the data key: lock it with the new password.
        const kept = linkedUser() === user.id ? await loadKey() : null
        if (!kept) return { next: 'relock', localCount: localTransactionCount() }
        dataKey = kept
        await remote.saveVault(await rewrapVault(dataKey, password))
      }
    }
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

  // After a reset elsewhere, this device's copy becomes the account's again,
  // locked with the new password.
  async relockWithThisDevice(password) {
    const made = await createVault(password)
    await remote.saveVault(made.vault)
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
    if (dataKey) await remote.saveVault(await rewrapVault(dataKey, newPassword))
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
  async signOut({ clearLocal = false } = {}) {
    if (started) {
      try {
        flushNotes(true)
        await sync.run()
      } catch {
        // offline: on the phone the copy stays; on the website it's cleared anyway
      }
    }
    stop()
    await clearKey()
    sync?.reset()
    dataKey = null
    localStorage.removeItem(USER_KEY)
    if (clearLocal) for (const k of Object.keys(localStorage)) if (k.startsWith('ft_')) localStorage.removeItem(k)
    try {
      await client?.auth.signOut()
    } catch {
      // already signed out on the server
    }
    setStatus({ state: 'signedOut', email: null, at: null, error: null })
  }
}
