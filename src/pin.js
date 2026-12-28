// PINs are numbers only, 4 to 8 of them. Anything else typed or pasted is dropped.
export const PIN_MIN = 4
export const PIN_MAX = 8

export function cleanPin(value, max = PIN_MAX) {
  return String(value ?? '').replace(/\D/g, '').slice(0, max)
}

export function isValidPin(value) {
  return new RegExp(`^\\d{${PIN_MIN},${PIN_MAX}}$`).test(String(value ?? ''))
}

// a code set before PINs were numbers only
export function isLegacyCode(value) {
  return !!value && /\D/.test(value)
}

// four dots to start, one more for each number past four
export function dotCount(length) {
  return Math.max(PIN_MIN, length)
}
