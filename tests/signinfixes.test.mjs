// 2.13.2: a missing money format flag never multiplies cents by 100, data
// that comes down from the account brings the flag with it, and the old
// decimal format still converts. Made up figures only.
import * as cr from '../src/cloud/crypto.js'
import { createSync, MONEY_FORMAT_KEY } from '../src/cloud/sync.js'

let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL:', msg) } }

const store = () => {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size },
    _m: m
  }
}
const quiet = console.warn
const warnings = []
console.warn = (...a) => warnings.push(a.join(' '))

// db.js settles the format the moment it loads, so each case loads a fresh copy.
let n = 0
async function loadDbWith(entries) {
  globalThis.localStorage = store()
  for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
  await import(`../src/db.js?case=${++n}`)
  return localStorage
}
const amounts = (s) => JSON.parse(s.getItem('ft_transactions') || '[]').map((t) => t.amount)
const tx = (id, amount) => ({ id, type: 'expense', amount, categoryId: 'food', date: '2026-12-01' })

// --- 1. the flag says which format is stored ---------------------------------------
let s = await loadDbWith({ ft_schema_version: '2', ft_transactions: [tx('a', 1250)] })
ok(amounts(s)[0] === 1250, 'flag 2: cents stay as they are')

s = await loadDbWith({ ft_schema_version: '1', ft_transactions: [tx('a', 12.5)] })
ok(amounts(s)[0] === 1250 && s.getItem('ft_schema_version') === '2', 'flag 1: old decimals convert to cents, as before')

// --- 2. no flag: the data decides --------------------------------------------------------
s = await loadDbWith({ ft_transactions: [tx('a', 1250)] })
ok(amounts(s)[0] === 1250, 'the review\'s case: no flag and 1250 stays 1250')
ok(s.getItem('ft_schema_version') === '2', 'and the flag is written')
ok(warnings.some((w) => /every amount is whole/.test(w)) && !warnings.some((w) => /1250/.test(w)), 'it says it could not tell, with no figures')

s = await loadDbWith({ ft_transactions: [tx('a', 1250), tx('b', 99)], ft_categories: [{ id: 'food', monthlyBudget: 40000 }], ft_bills: [{ id: 'r', amount: 75000 }], ft_balances: [{ id: 'c', entries: [{ date: '2026-12-01', value: 120538 }] }] })
ok(amounts(s).join() === '1250,99', 'no flag, all whole: transactions untouched')
ok(JSON.parse(s.getItem('ft_categories'))[0].monthlyBudget === 40000 && JSON.parse(s.getItem('ft_bills'))[0].amount === 75000, 'budgets and bills untouched')
ok(JSON.parse(s.getItem('ft_balances'))[0].entries[0].value === 120538, 'balances untouched')

s = await loadDbWith({ ft_transactions: [tx('a', 12.5), tx('b', 3)] })
ok(amounts(s).join() === '1250,300', 'no flag and any amount with a fraction: it is old decimals, and all of it converts')

s = await loadDbWith({ ft_balances: [{ id: 'c', entries: [{ date: '2025-01-01', value: 980.4 }] }], ft_transactions: [tx('a', 20)] })
ok(amounts(s)[0] === 2000 && JSON.parse(s.getItem('ft_balances'))[0].entries[0].value === 98040, 'a fraction anywhere counts, a balance included')

s = await loadDbWith({})
ok(s.getItem('ft_schema_version') === '2', 'an empty device gets the flag')

s = await loadDbWith({ ft_transactions: 'not json', ft_balances: { odd: true } })
ok(s.getItem('ft_schema_version') === '2', 'broken data does not stop the start')

// loading again changes nothing
s = await loadDbWith({ ft_transactions: [tx('a', 1250)] })
const again = Object.fromEntries(s._m)
await import(`../src/db.js?case=${++n}`)
ok(amounts(s)[0] === 1250 && JSON.stringify(Object.fromEntries(s._m)) === JSON.stringify(again), 'a second load changes nothing')

// --- 3. data that comes down from the account brings the flag ----------------------
const rows = new Map()
let seq = 0
const remote = {
  async pull(cursor) { return [...rows.values()].filter((r) => r.seq > cursor).sort((a, b) => a.seq - b.seq) },
  async push(list) { for (const r of list) rows.set(`${r.k}|${r.id}`, { ...r, seq: ++seq }) },
  async deleteAll() { rows.clear() },
  async countRecords() { return rows.size }
}
const { dataKey } = await cr.createVault('made up password', 1000)
const phone = store()
phone.setItem('ft_schema_version', '2')
phone.setItem('ft_transactions', JSON.stringify([tx('a', 1234), tx('b', 5000)]))
phone.setItem('ft_bills', JSON.stringify([{ id: 'r', amount: 75000 }]))
let clock = 1000
const sPhone = createSync({ storage: phone, remote, getKey: async () => dataKey, now: () => clock })
await sPhone.replaceRemoteWithLocal()
ok(![...rows.values()].some((r) => r.k === MONEY_FORMAT_KEY), 'the flag itself never goes up')

// a phone browser's first sign in: an empty browser, data comes down, then db.js loads
const browser = store()
const sBrowser = createSync({ storage: browser, remote, getKey: async () => dataKey, now: () => clock })
await sBrowser.replaceLocalWithRemote()
ok(browser.getItem(MONEY_FORMAT_KEY) === '2', 'data coming down sets the flag')
globalThis.localStorage = browser
await import(`../src/db.js?case=${++n}`)
ok(amounts(browser).join() === '1234,5000', 'and the amounts the browser shows are the account\'s, not 100 times bigger')
clock += 10
await sBrowser.run()
const back = store()
await createSync({ storage: back, remote, getKey: async () => dataKey, now: () => clock }).replaceLocalWithRemote()
ok(amounts(back).join() === '1234,5000', 'and nothing 100 times bigger goes back up')

// the same with the flag already gone from a browser that was cleared
const cleared = store()
cleared.setItem(MONEY_FORMAT_KEY, '2')
const sCleared = createSync({ storage: cleared, remote, getKey: async () => dataKey, now: () => clock })
await sCleared.replaceLocalWithRemote()
ok(cleared.getItem(MONEY_FORMAT_KEY) === '2', 'a flag already there is left alone')

// a pull that brings nothing new doesn't write the flag
const idle = store()
const sIdle = createSync({ storage: idle, remote: { ...remote, pull: async () => [] }, getKey: async () => dataKey, now: () => clock })
await sIdle.run()
ok(idle.getItem(MONEY_FORMAT_KEY) === null, 'nothing came down, so nothing is written')

console.warn = quiet
console.log(`signinfixes: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
