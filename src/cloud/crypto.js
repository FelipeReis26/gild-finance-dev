// End-to-end encryption for synced data. The server only ever stores what
// comes out of here.
//
// Envelope scheme: one random data key (AES-GCM 256) encrypts every record.
// The data key itself is stored on the server wrapped (encrypted) with a key
// made from the vault passphrase (PBKDF2-SHA256), and optionally wrapped a
// second time with a recovery key. So:
// - changing the passphrase only re-wraps the data key, one small write;
// - the account password only signs in, so resetting it never locks the data;
// - a device that is signed in keeps the data key, so it can set a new
//   passphrase without re-uploading anything;
// - without the passphrase, the recovery key or a signed-in device, the data
//   can't be read.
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

// The vault: a salt plus the data key, wrapped with a key made from a secret.
// Since 2.14.0 the secret is the vault passphrase (wrap 'passphrase'), set on
// the device and never sent anywhere, so the account password only signs in.
// Vaults made before then are wrapped with the password (wrap 'password')
// until a signed-in device moves them over with rewrapVault.
export const WRAP_PASSWORD = 'password'
export const WRAP_PASSPHRASE = 'passphrase'
export const PASSPHRASE_MIN = 12

export async function createVault(secret, iterations = PBKDF2_ITERATIONS, wrap = WRAP_PASSPHRASE) {
  const salt = toB64(randomBytes(16))
  const dataKey = await newDataKey()
  const wrapped = await wrapDataKey(dataKey, await passwordKey(secret, salt, iterations))
  return { dataKey, vault: { salt, iterations, key_iv: wrapped.iv, key_data: wrapped.data, wrap } }
}

export async function openVault(vault, secret) {
  const pw = await passwordKey(secret, vault.salt, vault.iterations || PBKDF2_ITERATIONS)
  return unwrapDataKey({ iv: vault.key_iv, data: vault.key_data }, pw)
}

export async function rewrapVault(dataKey, secret, iterations = PBKDF2_ITERATIONS, wrap = WRAP_PASSPHRASE) {
  const salt = toB64(randomBytes(16))
  const wrapped = await wrapDataKey(dataKey, await passwordKey(secret, salt, iterations))
  return { salt, iterations, key_iv: wrapped.iv, key_data: wrapped.data, wrap }
}

// A vault from before 2.14.0 has no wrap, and that means the password.
export const vaultWrap = (vault) => (vault?.wrap === WRAP_PASSPHRASE ? WRAP_PASSPHRASE : WRAP_PASSWORD)

// --- the recovery key ------------------------------------------------------------
// 20 random bytes written as 32 letters and numbers (Crockford's base 32, so
// no I, L, O or U to mix up), shown in groups of four. It's a second wrap of
// the same data key. It's random enough that it needs no slow rounds, so the
// wrapping key comes from HKDF with a salt of its own.
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
export const RECOVERY_BYTES = 20

export function recoveryToText(bytes) {
  let bits = 0, value = 0, out = ''
  for (const b of bytes) {
    value = (value << 8) | b
    bits += 8
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31]
  return out.match(/.{1,4}/g).join(' ')
}

// Forgiving about how it's typed: spaces, dashes and case don't matter, and
// O, I and L read as 0, 1 and 1. Null when it can't be a recovery key.
export function recoveryFromText(text) {
  const clean = String(text || '').toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')
  if (clean.length !== Math.ceil((RECOVERY_BYTES * 8) / 5) || /[^0-9A-Z]/.test(clean) || /U/.test(clean)) return null
  const out = []
  let bits = 0, value = 0
  for (const ch of clean) {
    value = (value << 5) | B32.indexOf(ch)
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return new Uint8Array(out.slice(0, RECOVERY_BYTES))
}

async function recoveryWrapKey(bytes, saltB64) {
  const base = await subtle.importKey('raw', bytes, 'HKDF', false, ['deriveKey'])
  return subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: fromB64(saltB64), info: enc.encode('gild recovery key') },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

// A new recovery key for this data key: the text to show once, and the
// columns that go on the vault row.
export async function makeRecoveryKey(dataKey) {
  const bytes = randomBytes(RECOVERY_BYTES)
  const rec_salt = toB64(randomBytes(16))
  const wrapped = await wrapDataKey(dataKey, await recoveryWrapKey(bytes, rec_salt))
  return { text: recoveryToText(bytes), columns: { rec_salt, rec_iv: wrapped.iv, rec_data: wrapped.data } }
}

// Throws when the key is wrong or the vault has none.
export async function openWithRecoveryKey(vault, text) {
  const bytes = recoveryFromText(text)
  if (!bytes || !vault?.rec_data) throw new Error('wrong recovery key')
  return unwrapDataKey({ iv: vault.rec_iv, data: vault.rec_data }, await recoveryWrapKey(bytes, vault.rec_salt))
}

// The rules for a new passphrase. Returns a message key, or null when it's fine.
export function passphraseProblem(passphrase, again, password) {
  const p = String(passphrase || '')
  if (p.length < PASSPHRASE_MIN) return 'passphraseTooShort'
  if (p !== String(again || '')) return 'passphraseNoMatch'
  if (password && p === password) return 'passphraseSameAsPassword'
  return null
}
