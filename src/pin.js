// A new PIN is exactly 6 numbers, so the dots always show the real length.
// Anything else typed or pasted is dropped. A PIN set earlier (4 to 8 numbers)
// still works, and its own length is how many dots it gets.
export const PIN_LENGTH = 6

export function cleanPin(value, max = PIN_LENGTH) {
  return String(value ?? '').replace(/\D/g, '').slice(0, max)
}

export function isValidPin(value) {
  return new RegExp(`^\\d{${PIN_LENGTH}}$`).test(String(value ?? ''))
}

// a code set before PINs were numbers only
export function isLegacyCode(value) {
  return !!value && /\D/.test(value)
}

// How many dots a stored PIN gets: its own length when it's numbers only,
// otherwise the usual 6.
export function pinLength(stored) {
  const s = String(stored ?? '')
  return /^\d+$/.test(s) ? s.length : PIN_LENGTH
}

// An authenticator app code: 6 numbers.
export const CODE_LENGTH = 6
export const cleanCode = (value) => cleanPin(value, CODE_LENGTH)

// The key under the QR code, in groups of four so it's easier to type.
export function groupKey(secret) {
  return String(secret || '').replace(/\s+/g, '').match(/.{1,4}/g)?.join(' ') || ''
}

// Forgot PIN: after 5 wrong tries, wait 5 minutes. Kept on this device only.
export const RESET_TRIES = 5
export const RESET_WAIT_MS = 5 * 60 * 1000

export function resetWaitLeft(state, now = Date.now()) {
  return state && state.until && state.until > now ? state.until - now : 0
}

export function afterWrongTry(state, now = Date.now()) {
  const prev = state && (!state.until || state.until <= now) ? state : null
  const count = (prev?.count || 0) + 1
  if (count >= RESET_TRIES) return { count: 0, until: now + RESET_WAIT_MS }
  return { count, until: 0 }
}

// Supabase gives the QR code as an SVG written straight into a data URL. A "#"
// in it (a colour) ends the URL early, so the SVG is encoded again.
export function safeSvgUrl(url) {
  const s = String(url || '')
  const m = s.match(/^data:image\/svg\+xml;(?:utf-?8|charset=utf-?8),(.*)$/is)
  if (!m || /^%3Csvg/i.test(m[1])) return s
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(m[1])
}

// The lock screen: after 5 wrong PINs, wait 5 minutes. Each further run of 5
// waits longer, 15 minutes and then an hour. Unlocking (PIN, Face ID or
// Forgot PIN) clears it all. Kept on this device only.
// state: { count, strikes, until }
export const LOCK_TRIES = 5
export const LOCK_WAITS_MS = [5 * 60 * 1000, 15 * 60 * 1000, 60 * 60 * 1000]

export function lockWaitLeft(state, now = Date.now()) {
  return state && state.until && state.until > now ? state.until - now : 0
}

export function afterWrongPin(state, now = Date.now()) {
  const s = state || {}
  if (lockWaitLeft(s, now)) return s
  const strikes = s.strikes || 0
  const count = (s.until && s.until <= now ? 0 : s.count || 0) + 1
  if (count < LOCK_TRIES) return { count, strikes, until: 0 }
  const wait = LOCK_WAITS_MS[Math.min(strikes, LOCK_WAITS_MS.length - 1)]
  return { count: 0, strikes: strikes + 1, until: now + wait }
}

// "4:59", "59:59", "1:00:00"
export function formatWait(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

// How long Gild can be away before it asks for Face ID or the PIN again.
// "Every time" keeps 10 seconds of grace, so a quick look at a message
// doesn't lock it.
export const RELOCK_CHOICES = { always: 10 * 1000, '1m': 60 * 1000, '5m': 5 * 60 * 1000 }
export const RELOCK_DEFAULT = 'always'

export function relockAfterMs(choice) {
  return RELOCK_CHOICES[choice] ?? RELOCK_CHOICES[RELOCK_DEFAULT]
}

// Authenticators for two step sign in, oldest first, as Settings lists them.
export function listAuthenticators(factors) {
  return (factors || [])
    .filter((f) => f && f.factor_type === 'totp' && f.status === 'verified')
    .slice()
    .sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')))
    .map((f, i) => ({ id: f.id, number: i + 1, addedAt: f.created_at || '' }))
}

// A name Supabase hasn't seen for this account yet (they must be different).
export function nextFactorName(factors) {
  const taken = new Set((factors || []).map((f) => f?.friendly_name))
  if (!taken.has('Gild')) return 'Gild'
  for (let n = 2; ; n++) if (!taken.has(`Gild ${n}`)) return `Gild ${n}`
}
