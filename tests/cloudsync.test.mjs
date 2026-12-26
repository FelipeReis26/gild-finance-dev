// Cloud sync: two devices and a pretend server. Encryption round trips, the
// server never sees plain data, newer edits win, deletions travel, device-only
// keys stay put, and a password change keeps the data readable.
import * as cr from '../src/cloud/crypto.js'
import { createSync, SYNCED_KEYS } from '../src/cloud/sync.js'

let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL:', msg) } }

const store = () => {
  const m = new Map()
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m }
}

// The server: newest client_ts wins per row, every write gets the next seq.
function fakeServer() {
  const rows = new Map()
  let seq = 0
  return {
    rows,
    remote: {
      async pull(cursor) { return [...rows.values()].filter((r) => r.seq > cursor).sort((a, b) => a.seq - b.seq) },
      async push(list) {
        for (const r of list) {
          const key = `${r.k}|${r.id}`
          const had = rows.get(key)
          if (!had || had.client_ts <= r.client_ts) rows.set(key, { ...r, seq: ++seq })
        }
      },
      async deleteAll() { rows.clear() },
      async countRecords() { return rows.size }
    }
  }
}

let clock = 1000
const now = () => clock

// --- crypto ---------------------------------------------------------------------
const ITER = 1000 // fast for tests; the app uses 600,000
const { dataKey, vault } = await cr.createVault('correct horse', ITER)
const box = await cr.encryptJson(dataKey, { note: 'Coffee', amount: 350 })
ok(!box.data.includes('Coffee') && typeof box.iv === 'string', 'encrypted box hides the value')
const opened = await cr.openVault(vault, 'correct horse')
ok((await cr.decryptJson(opened, box)).note === 'Coffee', 'the right password opens the vault and the data')
let wrong = false
try { await cr.openVault(vault, 'wrong horse') } catch { wrong = true }
ok(wrong, 'a wrong password does not open the vault')
const rewrapped = await cr.rewrapVault(opened, 'new password', ITER)
const reopened = await cr.openVault(rewrapped, 'new password')
ok((await cr.decryptJson(reopened, box)).amount === 350, 'after a password change the same data key reads old data')
let oldFails = false
try { await cr.openVault(rewrapped, 'correct horse') } catch { oldFails = true }
ok(oldFails && rewrapped.salt !== vault.salt, 'the old password no longer opens it, new salt')

// --- two devices -------------------------------------------------------------------
const server = fakeServer()
const phone = store(), web = store()
const tx = (id, note, amount = 100, date = '2026-12-01') => ({ id, type: 'expense', amount, categoryId: 'food', date, note })
phone.setItem('ft_transactions', JSON.stringify([tx('a', 'Bread'), tx('b', 'Milk')]))
phone.setItem('ft_bills', JSON.stringify([{ id: 'rent', name: 'Rent', amount: 50000 }]))
phone.setItem('ft_payday', '19')
phone.setItem('ft_passcode', '"1234"')
phone.setItem('ft_tripsy_token', 'secret-token')
const applied = []
const sPhone = createSync({ storage: phone, remote: server.remote, getKey: async () => dataKey, now })
const sWeb = createSync({ storage: web, remote: server.remote, getKey: async () => opened, now, onApplied: (k) => applied.push(...k) })

await sPhone.replaceRemoteWithLocal()
const serverText = JSON.stringify([...server.rows.values()])
ok(server.rows.size === 4, `two transactions + bills + payday on the server (${server.rows.size})`)
ok(!/Bread|Milk|Rent|1234|secret-token/.test(serverText), 'the server holds no plain text')
ok(![...server.rows.values()].some((r) => r.k === 'ft_passcode' || r.k === 'ft_tripsy_token'), 'device-only keys never go up')
ok(sPhone.pendingCount() === 0, 'nothing left waiting after the upload')

await sWeb.replaceLocalWithRemote()
const webTx = JSON.parse(web.getItem('ft_transactions'))
ok(webTx.length === 2 && webTx.some((t) => t.note === 'Bread'), 'the website gets the transactions')
ok(web.getItem('ft_payday') === '19' && JSON.parse(web.getItem('ft_bills'))[0].name === 'Rent', 'and whole keys')
ok(web.getItem('ft_passcode') === null, 'but not the passcode')
ok(applied.includes('ft_transactions'), 'tells the app what changed')

// add on the phone, see it on the web
clock = 2000
phone.setItem('ft_transactions', JSON.stringify([...JSON.parse(phone.getItem('ft_transactions')), tx('c', 'Eggs')]))
sPhone.noteChange('ft_transactions')
ok(sPhone.pendingCount() === 1, 'only the new transaction is waiting')
await sPhone.run()
await sWeb.run()
ok(JSON.parse(web.getItem('ft_transactions')).some((t) => t.id === 'c'), 'a new transaction travels')

// both edit the same transaction: the later edit wins everywhere
clock = 3000
web.setItem('ft_transactions', JSON.stringify(JSON.parse(web.getItem('ft_transactions')).map((t) => (t.id === 'a' ? { ...t, note: 'Bread (web)' } : t))))
sWeb.noteChange('ft_transactions')
clock = 3500
phone.setItem('ft_transactions', JSON.stringify(JSON.parse(phone.getItem('ft_transactions')).map((t) => (t.id === 'a' ? { ...t, note: 'Bread (phone)' } : t))))
sPhone.noteChange('ft_transactions')
await sWeb.run() // web's older edit reaches the server first
await sPhone.run() // phone pulls it, keeps its own newer one, pushes
await sWeb.run()
const noteOn = (s) => JSON.parse(s.getItem('ft_transactions')).find((t) => t.id === 'a').note
ok(noteOn(phone) === 'Bread (phone)' && noteOn(web) === 'Bread (phone)', `newer edit wins on both (${noteOn(phone)} / ${noteOn(web)})`)

// an older edit arriving later doesn't undo a newer one
clock = 4000
phone.setItem('ft_transactions', JSON.stringify(JSON.parse(phone.getItem('ft_transactions')).map((t) => (t.id === 'b' ? { ...t, amount: 999 } : t))))
sPhone.noteChange('ft_transactions')
await sPhone.run()
clock = 3900 // the web's clock is behind
web.setItem('ft_transactions', JSON.stringify(JSON.parse(web.getItem('ft_transactions')).map((t) => (t.id === 'b' ? { ...t, amount: 1 } : t))))
sWeb.noteChange('ft_transactions')
await sWeb.run()
await sPhone.run()
const amt = (s) => JSON.parse(s.getItem('ft_transactions')).find((t) => t.id === 'b').amount
ok(amt(phone) === 999 && amt(web) === 999, `older edit loses (${amt(phone)} / ${amt(web)})`)

// deleting travels
clock = 5000
web.setItem('ft_transactions', JSON.stringify(JSON.parse(web.getItem('ft_transactions')).filter((t) => t.id !== 'c')))
sWeb.noteChange('ft_transactions')
await sWeb.run()
await sPhone.run()
ok(!JSON.parse(phone.getItem('ft_transactions')).some((t) => t.id === 'c'), 'a deleted transaction goes from the other device')

// a whole key
clock = 6000
phone.setItem('ft_bills', JSON.stringify([{ id: 'rent', name: 'Rent', amount: 52000 }]))
sPhone.noteChange('ft_bills')
await sPhone.run()
await sWeb.run()
ok(JSON.parse(web.getItem('ft_bills'))[0].amount === 52000, 'a bill change travels')

// nothing changed: nothing sent
const before = server.rows.size
sPhone.noteChange('ft_bills')
ok(sPhone.pendingCount() === 0 && server.rows.size === before, 'saving the same value again sends nothing')

// the device-only keys and state stay out of sync
ok(!SYNCED_KEYS.has('ft_passcode') && !SYNCED_KEYS.has('ft_sync_state') && !SYNCED_KEYS.has('ft_applepay'), 'passcode, sync state and the Apple Pay inbox stay on the device')
const counts = (s) => JSON.parse(s.getItem('ft_transactions')).length
ok(counts(phone) === counts(web) && counts(phone) === 2, `both devices end with the same transactions (${counts(phone)} / ${counts(web)})`)

console.log(`cloudsync: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
