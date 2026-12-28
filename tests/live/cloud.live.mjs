// The sync and sign in code against a real Supabase project: a throwaway test
// one, never the real Gild project. Run it with `npm run test:live`.
//
// It needs .env.test (ignored by Git) with the test project's URL and its
// publishable key, never the secret one:
//   SUPABASE_TEST_URL=https://<test project>.supabase.co
//   SUPABASE_TEST_KEY=sb_publishable_...
// and the test project set up once by hand: supabase/schema.sql and then
// supabase/two-step.sql run in its SQL editor, and Authentication → Sign In /
// Providers → Email → "Confirm email" turned off, so the made up accounts
// below can sign in straight away.
//
// Each run makes two accounts (name@example.com, random) and clears their
// rows at the end. The accounts themselves stay; delete them in the test
// project's dashboard (Authentication → Users) whenever you like.
import { readFileSync } from 'node:fs'
import { createHmac, randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import * as cr from '../../src/cloud/crypto.js'
import { createSync } from '../../src/cloud/sync.js'
import { createRemote } from '../../src/cloud/remote.js'
import { listAuthenticators, nextFactorName } from '../../src/pin.js'

const REAL_PROJECT = 'kakksdapmlcrcingksyf'

function readEnv() {
  let text = ''
  try {
    text = readFileSync(new URL('../../.env.test', import.meta.url), 'utf8')
  } catch {
    console.log('No .env.test yet, so nothing to run. See the top of tests/live/cloud.live.mjs.')
    process.exit(0)
  }
  const env = Object.fromEntries(
    text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#') && l.includes('='))
      .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])
  )
  const url = env.SUPABASE_TEST_URL || ''
  const key = env.SUPABASE_TEST_KEY || ''
  if (!url || !key) throw new Error('.env.test needs SUPABASE_TEST_URL and SUPABASE_TEST_KEY')
  if (url.includes(REAL_PROJECT)) throw new Error('That is the real Gild project. Use a throwaway test project.')
  if (/^sb_secret_/.test(key) || /service_role/.test(Buffer.from(key.split('.')[1] || '', 'base64').toString()))
    throw new Error('That is a secret key. Use the publishable key.')
  return { url, key }
}

// --- an authenticator app, in a few lines (RFC 6238, 30 seconds, 6 numbers) ---------
function base32(s) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const c of s.replace(/=+$/, '').toUpperCase()) bits += A.indexOf(c).toString(2).padStart(5, '0')
  const out = []
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2))
  return Buffer.from(out)
}
function totp(secret, t = Date.now(), digits = 6) {
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(t / 30000)))
  const h = createHmac('sha1', base32(secret)).update(counter).digest()
  const o = h[h.length - 1] & 15
  return String((h.readUInt32BE(o) & 0x7fffffff) % 10 ** digits).padStart(digits, '0')
}
// a code is only used once, so a second check waits for the next one
const used = new Set()
async function freshCode(secret) {
  for (;;) {
    const code = totp(secret)
    if (!used.has(secret + code)) {
      used.add(secret + code)
      return code
    }
    await new Promise((r) => setTimeout(r, 1000))
  }
}

let pass = 0, fail = 0
const ok = (cond, msg) => {
  if (cond) pass++
  else {
    fail++
    console.log('FAIL:', msg)
  }
}

// the helper itself, against the RFC's own example
ok(totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 59_000, 8) === '94287082', 'the test authenticator gives the RFC 6238 code')

const { url, key } = readEnv()
const device = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const store = () => {
  const m = new Map()
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }
}
const email = () => `gild-test-${randomUUID().slice(0, 8)}@example.com`
const password = `Test ${randomUUID()}`
const ITER = 1000 // fast for tests; the app uses 600,000

const cleanup = []
try {
  // --- an account and its vault ------------------------------------------------------
  const me = email()
  const phone = device()
  const { data: up, error: upErr } = await phone.auth.signUp({ email: me, password })
  if (upErr) throw upErr
  if (!up.session) throw new Error('Signing up gave no session: turn off "Confirm email" in the test project.')
  const phoneRemote = createRemote(phone)
  cleanup.push(() => phoneRemote.deleteAll())
  const { dataKey, vault } = await cr.createVault(password, ITER)
  await phoneRemote.saveVault(vault)
  const back = await phoneRemote.getVault()
  ok(back && back.salt === vault.salt, 'the vault is saved and read back')

  // --- two devices through the real server -------------------------------------------
  const phoneStore = store()
  const tx = (id, note) => ({ id, type: 'expense', amount: 1250, categoryId: 'food', date: '2026-12-01', note })
  phoneStore.setItem('ft_transactions', JSON.stringify([tx('a', 'Bread'), tx('b', 'Milk')]))
  phoneStore.setItem('ft_payday', '19')
  phoneStore.setItem('ft_passcode', '"246810"')
  const sPhone = createSync({ storage: phoneStore, remote: phoneRemote, getKey: async () => dataKey })
  await sPhone.replaceRemoteWithLocal()
  ok((await phoneRemote.countRecords()) === 3, 'two transactions and pay day on the server')
  const { data: raw } = await phone.from('gild_records').select('k, data')
  ok(!JSON.stringify(raw).match(/Bread|Milk|246810/), 'the server holds no plain text')
  ok(!raw.some((r) => r.k === 'ft_passcode'), 'the PIN never goes up')

  const laptop = device()
  const { error: inErr } = await laptop.auth.signInWithPassword({ email: me, password })
  if (inErr) throw inErr
  const laptopKey = await cr.openVault(await createRemote(laptop).getVault(), password)
  const laptopStore = store()
  const sLaptop = createSync({ storage: laptopStore, remote: createRemote(laptop), getKey: async () => laptopKey })
  await sLaptop.replaceLocalWithRemote()
  ok(JSON.parse(laptopStore.getItem('ft_transactions') || '[]').some((t) => t.note === 'Bread'), 'the other device gets the transactions')
  ok(laptopStore.getItem('ft_payday') === '19' && laptopStore.getItem('ft_passcode') === null, 'and pay day, but not the PIN')

  laptopStore.setItem('ft_transactions', JSON.stringify([tx('a', 'Bread and butter'), tx('b', 'Milk'), tx('c', 'Eggs')]))
  sLaptop.noteChange('ft_transactions')
  await sLaptop.run()
  await sPhone.run()
  const phoneTx = JSON.parse(phoneStore.getItem('ft_transactions'))
  ok(phoneTx.length === 3 && phoneTx.find((t) => t.id === 'a').note === 'Bread and butter', 'an edit and a new one come back to the phone')
  phoneStore.setItem('ft_transactions', JSON.stringify(phoneTx.filter((t) => t.id !== 'b')))
  sPhone.noteChange('ft_transactions')
  await sPhone.run()
  await sLaptop.run()
  ok(!JSON.parse(laptopStore.getItem('ft_transactions')).some((t) => t.id === 'b'), 'a deletion travels')

  // --- someone else sees nothing -----------------------------------------------------
  const other = device()
  const { error: otherErr } = await other.auth.signUp({ email: email(), password })
  if (otherErr) throw otherErr
  ok((await createRemote(other).countRecords()) === 0, "another account can't see these rows")
  ok((await createRemote(other).getVault()) == null, "or this vault")

  // --- two step sign in --------------------------------------------------------------
  const { data: f0 } = await phone.auth.mfa.listFactors()
  const { data: en1, error: enErr } = await phone.auth.mfa.enroll({ factorType: 'totp', friendlyName: nextFactorName(f0?.all), issuer: 'Gild' })
  if (enErr) throw enErr
  const secret1 = en1.totp.secret
  ok(/^data:image\/svg\+xml/.test(en1.totp.qr_code), 'setting up gives a QR code')
  const { error: wrongErr } = await phone.auth.mfa.challengeAndVerify({ factorId: en1.id, code: '000000' })
  ok(Boolean(wrongErr), 'a wrong code is refused')
  const { error: v1Err } = await phone.auth.mfa.challengeAndVerify({ factorId: en1.id, code: await freshCode(secret1) })
  ok(!v1Err, 'the right code turns it on')
  const { data: aal } = await phone.auth.mfa.getAuthenticatorAssuranceLevel()
  ok(aal.currentLevel === 'aal2', 'and this device is now through both steps')

  // signing in again with only the password (what the lock screen's Forgot PIN starts with)
  const later = device()
  await later.auth.signInWithPassword({ email: me, password })
  const { data: aal1 } = await later.auth.mfa.getAuthenticatorAssuranceLevel()
  ok(aal1.currentLevel === 'aal1' && aal1.nextLevel === 'aal2', 'a password alone now needs a code too')
  ok((await createRemote(later).getVault()) == null, 'and with only the password the vault stays shut (two-step.sql)')
  ok((await createRemote(later).countRecords()) === 0, 'and so do the rows')

  // a second authenticator, added from the device that's through both steps
  const { data: f1 } = await phone.auth.mfa.listFactors()
  const { data: en2, error: en2Err } = await phone.auth.mfa.enroll({ factorType: 'totp', friendlyName: nextFactorName(f1?.all), issuer: 'Gild' })
  if (en2Err) throw en2Err
  const { error: v2Err } = await phone.auth.mfa.challengeAndVerify({ factorId: en2.id, code: await freshCode(en2.totp.secret) })
  ok(!v2Err, 'a second authenticator can be added')
  const { data: f2 } = await phone.auth.mfa.listFactors()
  ok(listAuthenticators(f2.totp).length === 2, 'Settings would list two')

  // a code from the second one works where the app tries each in turn
  const code2 = await freshCode(en2.totp.secret)
  let matched = null
  for (const f of f2.totp.filter((x) => x.status === 'verified')) {
    const { error } = await later.auth.mfa.challengeAndVerify({ factorId: f.id, code: code2 })
    if (!error) {
      matched = f.id
      break
    }
  }
  ok(matched === en2.id, 'a code from either authenticator is accepted')
  ok((await createRemote(later).getVault()) != null, 'and opens the vault')

  // removing one, then turning it off
  const { error: rmErr } = await phone.auth.mfa.unenroll({ factorId: en2.id })
  ok(!rmErr, 'one authenticator can be removed')
  const { data: f3 } = await phone.auth.mfa.listFactors()
  ok(listAuthenticators(f3.totp).length === 1, 'leaving one')
  const { error: offErr } = await phone.auth.mfa.unenroll({ factorId: en1.id })
  ok(!offErr, 'turning two step sign in off removes the last')
  const fresh = device()
  await fresh.auth.signInWithPassword({ email: me, password })
  const { data: aal3 } = await fresh.auth.mfa.getAuthenticatorAssuranceLevel()
  ok(aal3.nextLevel === 'aal1', 'and the password is enough again')
  ok((await createRemote(fresh).getVault()) != null, 'with the vault open to it')
} catch (err) {
  fail++
  console.log('FAIL: stopped early:', err?.message || err)
} finally {
  for (const fn of cleanup) await fn().catch(() => {})
}

console.log(`live: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
