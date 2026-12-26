// End-to-end encryption for synced data. The server only ever stores what
// comes out of here.
//
// Envelope scheme: one random data key (AES-GCM 256) encrypts every record.
// The data key itself is stored on the server wrapped (encrypted) with a key
// made from the person's password (PBKDF2-SHA256). So:
// - changing the password only re-wraps the data key, one small write;
// - a device that is signed in keeps the data key, so it can re-wrap it after
//   a password reset without re-uploading anything;
// - without the password (or a signed-in device) the data can't be read.
const subtle = globalThis.crypto.subtle
const enc = new TextEncoder()
const dec = new TextDecoder()

export const PBKDF2_ITERATIONS = 600000

export function toB64(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let s = ''
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000))
  return btoa(s)
}

export function fromB64(b64) {
  const s = atob(b64)
  const u8 = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i)
  return u8
}

export const randomBytes = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n))

// The key that wraps the data key, made from the password and a per-account salt.
export async function passwordKey(password, saltB64, iterations = PBKDF2_ITERATIONS) {
  const base = await subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey'])
  return subtle.deriveKey(
    { name: 'PBKDF2', salt: fromB64(saltB64), iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

// Extractable so a signed-in device can re-wrap it under a new password.
export async function newDataKey() {
  return subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
}

export async function wrapDataKey(dataKey, pwKey) {
  const raw = new Uint8Array(await subtle.exportKey('raw', dataKey))
  const iv = randomBytes(12)
  const data = await subtle.encrypt({ name: 'AES-GCM', iv }, pwKey, raw)
  return { iv: toB64(iv), data: toB64(data) }
}

// Throws when the password is wrong (AES-GCM checks its own tag).
export async function unwrapDataKey(wrapped, pwKey) {
  const raw = await subtle.decrypt({ name: 'AES-GCM', iv: fromB64(wrapped.iv) }, pwKey, fromB64(wrapped.data))
  return subtle.importKey('raw', raw, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt'])
}

export async function encryptJson(key, value) {
  const iv = randomBytes(12)
  const data = await subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(value)))
  return { iv: toB64(iv), data: toB64(data) }
}

export async function decryptJson(key, { iv, data }) {
  const plain = await subtle.decrypt({ name: 'AES-GCM', iv: fromB64(iv) }, key, fromB64(data))
  return JSON.parse(dec.decode(plain))
}

// A new account's vault: salt plus the wrapped data key.
export async function createVault(password, iterations = PBKDF2_ITERATIONS) {
  const salt = toB64(randomBytes(16))
  const dataKey = await newDataKey()
  const wrapped = await wrapDataKey(dataKey, await passwordKey(password, salt, iterations))
  return { dataKey, vault: { salt, iterations, key_iv: wrapped.iv, key_data: wrapped.data } }
}

export async function openVault(vault, password) {
  const pw = await passwordKey(password, vault.salt, vault.iterations || PBKDF2_ITERATIONS)
  return unwrapDataKey({ iv: vault.key_iv, data: vault.key_data }, pw)
}

export async function rewrapVault(dataKey, password, iterations = PBKDF2_ITERATIONS) {
  const salt = toB64(randomBytes(16))
  const wrapped = await wrapDataKey(dataKey, await passwordKey(password, salt, iterations))
  return { salt, iterations, key_iv: wrapped.iv, key_data: wrapped.data }
}
