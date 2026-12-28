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
