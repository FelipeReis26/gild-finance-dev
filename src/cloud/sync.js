// Two-way sync between this device's localStorage and the encrypted copy on
// the server. Works without any server or browser: give it a storage
// (localStorage-shaped), a remote (pull/push/deleteAll/countRecords) and the
// data key, which is how the tests drive it.
//
// What syncs: every ft_* key that is the person's data. Transactions sync one
// row at a time (there are thousands, and two devices often add different
// ones); every other key syncs as a whole value. Device-only keys (passcode,
// the Apple Pay inbox, caches, the Tripsy key) never leave the device.
//
// Conflicts: the newer edit wins, per transaction or per key, by the time the
// device saw the change. A change made here and not yet sent always beats an
// older one from the server, and loses to a newer one.
//
// State (ft_sync_state): the pull cursor, a hash of each value as it stands
// on the server ("shadow"), and the changes waiting to go up ("dirty"). It is
// an ft_ key so the iPhone's data file keeps it in step with the data itself.
import { encryptJson, decryptJson } from './crypto.js'

export const RECORD_KEYS = new Set(['ft_transactions'])
export const SYNCED_KEYS = new Set([
  'ft_transactions',
  'ft_categories',
  'ft_bills',
  'ft_currency',
  'ft_balances',
  'ft_language',
  'ft_payday',
  'ft_onboarded',
  'ft_merchant_map',
  'ft_shop_rules',
  'ft_cash',
  'ft_accounts',
  'ft_hidden_subscriptions',
  'ft_not_bills',
  'ft_sub_news_seen',
  'ft_reminders',
  'ft_plans',
  'ft_period_limits',
  'ft_applepay_settings'
])
export const STATE_KEY = 'ft_sync_state'
// db.js's money format flag: '2' is whole cents (see migrateMoneyToCentsIfNeeded).
export const MONEY_FORMAT_KEY = 'ft_schema_version'
const MONEY_FORMAT_CENTS = '2'
const WHOLE = '_'
const PUSH_CHUNK = 400

// FNV-1a: cheap change detection, not security.
export function hash(s) {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

const parse = (raw) => {
  if (raw == null) return null
  try {
    return JSON.parse(raw)
  } catch {
    return { __raw: raw }
  }
}
const serialise = (value) => (value && typeof value === 'object' && '__raw' in value ? value.__raw : JSON.stringify(value))

export function createSync({ storage, remote, getKey, now = () => Date.now(), onApplied = () => {}, onStatus = () => {} }) {
  let state = loadState()
  let applying = false
  let running = null
  let again = false

  function loadState() {
    const s = parse(storage.getItem(STATE_KEY))
    return s && typeof s === 'object' && !s.__raw ? { cursor: 0, shadow: {}, dirty: {}, ...s } : { cursor: 0, shadow: {}, dirty: {} }
  }
  function saveState() {
    applying = true
    try {
      storage.setItem(STATE_KEY, JSON.stringify(state))
    } finally {
      applying = false
    }
  }
  const dirtyOf = (k) => (state.dirty[k] ||= {})
  const shadowOf = (k) => (state.shadow[k] ||= {})

  // Compare a key's current value with what the server has, and mark what differs.
  function noteChange(k) {
    if (!SYNCED_KEYS.has(k)) return
    const t = now()
    const raw = storage.getItem(k)
    if (RECORD_KEYS.has(k)) {
      const list = Array.isArray(parse(raw)) ? parse(raw) : []
      const shadow = shadowOf(k)
      const dirty = dirtyOf(k)
      const seen = new Set()
      for (const rec of list) {
        if (!rec || rec.id == null) continue
        const id = String(rec.id)
        seen.add(id)
        if (shadow[id] !== hash(JSON.stringify(rec))) dirty[id] = t
      }
      for (const id of Object.keys(shadow)) if (!seen.has(id)) dirty[id] = t
    } else {
      const h = raw == null ? null : hash(raw)
      if ((state.shadow[k]?.[WHOLE] ?? null) !== h) dirtyOf(k)[WHOLE] = t
    }
    saveState()
  }

  function pendingCount() {
    return Object.values(state.dirty).reduce((n, d) => n + Object.keys(d).length, 0)
  }

  // Everything this device holds, marked to go up (first upload, or a reset).
  function markAll() {
    state = { cursor: state.cursor, shadow: {}, dirty: {} }
    for (const k of SYNCED_KEYS) noteChangeQuiet(k)
    saveState()
  }
  function noteChangeQuiet(k) {
    const t = now()
    const raw = storage.getItem(k)
    if (RECORD_KEYS.has(k)) {
      const list = Array.isArray(parse(raw)) ? parse(raw) : []
      for (const rec of list) if (rec && rec.id != null) dirtyOf(k)[String(rec.id)] = t
    } else if (raw != null) dirtyOf(k)[WHOLE] = t
  }

  async function push() {
    const key = await getKey()
    const lists = {}
    const current = (k, id) => {
      if (id === WHOLE) return parse(storage.getItem(k))
      if (!lists[k]) {
        const list = parse(storage.getItem(k))
        lists[k] = new Map((Array.isArray(list) ? list : []).filter((r) => r && r.id != null).map((r) => [String(r.id), r]))
      }
      return lists[k].get(id) ?? null
    }
    const entries = []
    for (const [k, d] of Object.entries(state.dirty)) {
      if (!SYNCED_KEYS.has(k)) {
        delete state.dirty[k]
        continue
      }
      for (const [id, ts] of Object.entries(d)) entries.push({ k, id, ts, value: current(k, id) })
    }
    if (!entries.length) return 0
    for (let i = 0; i < entries.length; i += PUSH_CHUNK) {
      const chunk = entries.slice(i, i + PUSH_CHUNK)
      const rows = await Promise.all(
        chunk.map(async (e) => {
          const deleted = e.value == null
          const box = deleted ? { iv: null, data: null } : await encryptJson(key, e.value)
          return { k: e.k, id: e.id, iv: box.iv, data: box.data, deleted, client_ts: e.ts }
        })
      )
      await remote.push(rows)
      for (const e of chunk) {
        // Changed again while this was on its way: leave it marked for the next push.
        if (state.dirty[e.k]?.[e.id] !== e.ts) continue
        delete state.dirty[e.k][e.id]
        const h = e.value == null ? null : e.id === WHOLE ? hash(serialise(e.value)) : hash(JSON.stringify(e.value))
        if (h == null) delete shadowOf(e.k)[e.id]
        else shadowOf(e.k)[e.id] = h
      }
      saveState()
    }
    for (const k of Object.keys(state.dirty)) if (!Object.keys(state.dirty[k]).length) delete state.dirty[k]
    saveState()
    return entries.length
  }

  async function pull() {
    const key = await getKey()
    const rows = await remote.pull(state.cursor)
    if (!rows.length) return []
    const changedKeys = new Set()
    const lists = {}
    const listOf = (k) => {
      if (!lists[k]) {
        const list = parse(storage.getItem(k))
        lists[k] = Array.isArray(list) ? list : []
      }
      return lists[k]
    }
    let cursor = state.cursor
    for (const row of rows) {
      cursor = Math.max(cursor, Number(row.seq) || 0)
      const { k, id } = row
      if (!SYNCED_KEYS.has(k)) continue
      const mine = state.dirty[k]?.[id]
      if (mine != null && mine > Number(row.client_ts)) continue // this device's newer edit goes up instead
      const value = row.deleted ? null : await decryptJson(key, { iv: row.iv, data: row.data })
      if (mine != null) delete state.dirty[k][id]
      if (id === WHOLE) {
        const h = value == null ? null : hash(serialise(value))
        const before = storage.getItem(k)
        if ((before == null ? null : hash(before)) !== h) {
          applying = true
          try {
            if (value == null) storage.removeItem(k)
            else storage.setItem(k, serialise(value))
          } finally {
            applying = false
          }
          changedKeys.add(k)
        }
        if (h == null) delete shadowOf(k)[WHOLE]
        else shadowOf(k)[WHOLE] = h
      } else {
        const list = listOf(k)
        const at = list.findIndex((r) => r && String(r.id) === id)
        const h = value == null ? null : hash(JSON.stringify(value))
        const had = at >= 0 ? hash(JSON.stringify(list[at])) : null
        if (had !== h) {
          if (value == null) list.splice(at, 1)
          else if (at >= 0) list[at] = value
          else list.push(value)
          changedKeys.add(k)
        }
        if (h == null) delete shadowOf(k)[id]
        else shadowOf(k)[id] = h
      }
    }
    applying = true
    try {
      for (const k of changedKeys) if (lists[k]) storage.setItem(k, JSON.stringify(lists[k]))
      // The account only ever holds cents, and the flag that says so isn't
      // synced: without it the next start would read cents as old decimals
      // and multiply every amount by 100 (2.13.2).
      if (changedKeys.size && storage.getItem(MONEY_FORMAT_KEY) == null) storage.setItem(MONEY_FORMAT_KEY, MONEY_FORMAT_CENTS)
    } finally {
      applying = false
    }
    state.cursor = cursor
    saveState()
    if (changedKeys.size) onApplied([...changedKeys])
    return [...changedKeys]
  }

  // Pull first, so a newer edit from another device is seen before this one's go up.
  async function run() {
    if (running) {
      again = true
      return running
    }
    running = (async () => {
      let result = { pulled: [], pushed: 0 }
      try {
        do {
          again = false
          onStatus({ state: 'syncing' })
          const pulled = await pull()
          const pushed = await push()
          result = { pulled: [...new Set([...result.pulled, ...pulled])], pushed: result.pushed + pushed }
        } while (again)
        onStatus({ state: 'synced', at: now() })
        return result
      } catch (err) {
        const offline = typeof navigator !== 'undefined' && navigator.onLine === false
        onStatus({ state: offline || /fetch|network/i.test(String(err?.message || err)) ? 'offline' : 'error', error: String(err?.message || err) })
        throw err
      } finally {
        running = null
      }
    })()
    return running
  }

  // This device's data replaced by the account's (linking a device to an account that already has data).
  async function replaceLocalWithRemote() {
    applying = true
    try {
      for (const k of SYNCED_KEYS) storage.removeItem(k)
    } finally {
      applying = false
    }
    state = { cursor: 0, shadow: {}, dirty: {} }
    saveState()
    return run()
  }

  // The account's data replaced by this device's (first upload, or after a password reset).
  async function replaceRemoteWithLocal() {
    await remote.deleteAll()
    state = { cursor: 0, shadow: {}, dirty: {} }
    markAll()
    return run()
  }

  function reset() {
    state = { cursor: 0, shadow: {}, dirty: {} }
    applying = true
    try {
      storage.removeItem(STATE_KEY)
    } finally {
      applying = false
    }
  }

  return {
    noteChange,
    run,
    pull,
    push,
    pendingCount,
    replaceLocalWithRemote,
    replaceRemoteWithLocal,
    reset,
    get applying() {
      return applying
    },
    get state() {
      return state
    }
  }
}
