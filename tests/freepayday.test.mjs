// Free until payday: real balances in spending accounts, less bills and
// transfers still due; savings pots and cards left out; old balances flagged.
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null },
  setItem(k, v) { this._m.set(k, String(v)) },
  removeItem(k) { this._m.delete(k) }
}
const db = await import('../src/db.js')
let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL:', msg) } }

const P = '2026-11' // 19 Nov – 18 Dec with payday on the 19th
const categories = [
  { id: 'food', name: 'Food', kind: 'expense' },
  { id: 'utilities', name: 'Utilities', kind: 'expense' },
  { id: 'savings', name: 'Savings', kind: 'expense' },
  { id: 'transfers', name: 'Transfers', kind: 'expense', transfer: true },
  { id: 'transfers-in', name: 'Transfers in', kind: 'income', transfer: true }
]
const balances = [
  { id: 'cardDebt', name: 'Card', type: 'debt', entries: [] },
  { id: 'pot', name: 'Trip pot', type: 'savings', entries: [] },
  { id: 'house', name: 'House', type: 'savings', entries: [] }
]
const anchor = (value, openingDate, checkedAt) => ({ enabled: true, openingValue: value, openingDate, ...(checkedAt ? { checkedAt } : {}) })
const accounts = [
  { id: 'main', name: 'Current', primary: true, anchor: db.anchorFromStatement({ date: '2026-12-07', balance: 400 }) },
  { id: 'rev', name: 'Wallet', anchor: anchor(50, '2026-12-08') },
  { id: 'cash', name: 'Cash', anchor: anchor(100, '2026-11-17') },
  { id: 'vault', name: 'Vault', anchor: anchor(999, '2026-11-01') },
  { id: 'card', name: 'Card', anchor: anchor(-1500, '2026-11-01') }
]
const bills = [
  { id: 'net', name: 'Internet', amount: 30, categoryId: 'utilities', payments: {} },
  { id: 'phone', name: 'Phone', amount: 20, categoryId: 'utilities', payments: { [P]: { paidDate: '2026-11-25' } } },
  { id: 'onCard', name: 'Music', amount: 10, categoryId: 'utilities', accountId: 'card', payments: {} },
  { id: 'house', name: 'House saving', amount: 500, categoryId: 'savings', balanceAccountId: 'house', payments: { [P]: { paidDate: '2026-12-01' } } },
  { id: 'trip', name: 'Trip pot', amount: 80, categoryId: 'transfers', accountId: 'main', counterAccountId: 'vault', balanceAccountId: 'pot', payments: {} },
  { id: 'cardpay', name: 'Card payment', amount: 200, categoryId: 'transfers', accountId: 'main', counterAccountId: 'card', balanceAccountId: 'cardDebt', payments: { [P]: { paidDate: '2026-12-01' } } },
  { id: 'topup', name: 'Wallet top-up', amount: 60, categoryId: 'transfers', accountId: 'main', counterAccountId: 'rev', payments: {} }
]
const transactions = [
  { id: 't1', type: 'expense', amount: 25, categoryId: 'food', date: '2026-12-08', accountId: 'main' }, // after the statement: counts
  { id: 't2', type: 'expense', amount: 99, categoryId: 'food', date: '2026-12-07', accountId: 'main' }, // in the statement already
  { id: 't3', type: 'expense', amount: 30, categoryId: 'food', date: '2026-11-30', accountId: 'cash' },
  { id: 't4', type: 'expense', amount: 40, categoryId: 'food', date: '2026-12-02', accountId: 'card' }
]

// --- roles -------------------------------------------------------------------
const roleOf = (id) => db.accountRole(accounts.find((a) => a.id === id), bills, balances)
ok(roleOf('main') === 'spending' && roleOf('rev') === 'spending' && roleOf('cash') === 'spending', 'plain accounts are spending money')
ok(roleOf('vault') === 'savings', 'an account a bill fills, tracked by a savings balance, is a pot')
ok(roleOf('card') === 'card', 'an account a bill pays, tracked by a debt balance, is a card')
ok(db.accountRole({ id: 'vault', role: 'spending' }, bills, balances) === 'spending', 'a role set by hand wins')

// --- the figure ----------------------------------------------------------------
const r = db.freeUntilPayday({ accounts, transactions, bills, balances, categories, periodKey: P, today: '2026-12-08' })
// main 400 - 25 = 375; wallet 50; cash 100 - 30 = 70
ok(r.inAccounts === 495, `spending accounts only, from their balances (${r.inAccounts})`)
// Internet 30 + trip pot 80; not phone (paid), music (on the card), house/card (paid), top-up (between spending accounts)
ok(r.due === 110, `bills and transfers still due out of spending money (${r.due})`)
ok(r.free === 385, `free = in accounts - due (${r.free})`)
ok(r.saved === 500, `paid bills into savings count as saved (${r.saved})`)
ok(r.accounts.map((a) => a.id).join() === 'main,rev,cash', 'lists the spending accounts')

// --- freshness -------------------------------------------------------------------
const main = r.accounts.find((a) => a.id === 'main')
ok(main.checkedAt === '2026-12-07' && main.ageDays === 1 && !main.stale, 'a statement balance is dated the statement day')
ok(r.accounts.find((a) => a.id === 'cash').stale === false, 'cash is never asked about')
ok(r.stale === null, 'nothing to ask about when balances are fresh')
const later = db.freeUntilPayday({ accounts, transactions, bills, balances, categories, periodKey: P, today: '2026-12-13' })
ok(later.stale?.id === 'main' && later.stale.ageDays === 6, `the oldest bank balance over 3 days is asked about first (${later.stale?.id} ${later.stale?.ageDays})`)
const none = db.freeUntilPayday({ accounts: [{ id: 'main', name: 'Current', primary: true, anchor: null }], transactions, bills: [], balances, categories, periodKey: P, today: '2026-12-08' })
ok(none.free === null && none.stale?.id === 'main' && none.stale.missing, 'no balance yet: no figure, and asks for one')
const re = db.anchorFromReal(accounts[0], 300, transactions, accounts, '2026-12-08')
ok(re.checkedAt === '2026-12-08' && re.openingValue === 325, `typing today's balance re-anchors and dates it today (${re.openingValue})`)
ok(db.anchorCheckedAt(anchor(1, '2026-11-02')) === '2026-11-02' && db.anchorCheckedAt({ enabled: false }) === null, 'older anchors fall back to their start date')

console.log(`freepayday: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
