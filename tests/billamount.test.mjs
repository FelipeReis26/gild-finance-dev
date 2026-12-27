// A bill whose amount changes: Mark paid can record what was actually paid,
// the usual amount stays put, and correcting a savings bill's payment later
// moves its Balances card by the new figure. Made-up figures only.
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null },
  setItem(k, v) { this._m.set(k, String(v)) },
  removeItem(k) { this._m.delete(k) }
}
const db = await import('../src/db.js')
let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL:', msg) } }

await db.importBackup({
  schemaVersion: 2,
  ft_payday: 19,
  ft_categories: [
    { id: 'power', name: 'Power', kind: 'expense' },
    { id: 'saving', name: 'Saving', kind: 'expense', transfer: true }
  ],
  ft_accounts: [
    { id: 'main', name: 'Current account', primary: true },
    { id: 'pot', name: 'Pot' }
  ],
  ft_balances: [{ id: 'potcard', name: 'Pot', type: 'savings', entries: [{ date: '2026-11-01', value: 10000 }] }],
  ft_bills: [
    { id: 'pw', name: 'Power', amount: 9000, categoryId: 'power', dueDay: 5, payments: {}, varies: true },
    { id: 'sv', name: 'Saving', amount: 5000, categoryId: 'saving', dueDay: 19, payments: {}, accountId: 'main', counterAccountId: 'pot', balanceAccountId: 'potcard' }
  ],
  ft_transactions: []
})
const month = '2026-11'

// 1. paid at the real amount
await db.markBillPaid('pw', month, 102.4)
let bills = await db.getBills()
let pw = bills.find((b) => b.id === 'pw')
let tx = (await db.getTransactions()).find((x) => x.id === pw.payments[month].transactionId)
ok(tx && tx.amount === 102.4, `payment row is the real amount (got ${tx?.amount})`)
ok(pw.amount === 90, `usual amount unchanged (got ${pw.amount})`)
ok(pw.varies === true, 'varies flag kept')
ok((await db.getMonthSummary(month, 19)).spent === 102.4, 'spending counts what was paid')

// 2. no amount given: the usual one
await db.markBillUnpaid('pw', month)
await db.markBillPaid('pw', month)
pw = (await db.getBills()).find((b) => b.id === 'pw')
tx = (await db.getTransactions()).find((x) => x.id === pw.payments[month].transactionId)
ok(tx && tx.amount === 90, `without an amount the usual one is paid (got ${tx?.amount})`)

// 3. zero or junk falls back to the usual amount, never a €0 payment
await db.markBillUnpaid('pw', month)
await db.markBillPaid('pw', month, 0)
pw = (await db.getBills()).find((b) => b.id === 'pw')
tx = (await db.getTransactions()).find((x) => x.id === pw.payments[month].transactionId)
ok(tx && tx.amount === 90, `a zero amount pays the usual one (got ${tx?.amount})`)

// 4. a savings bill paid at a different figure moves its card by that figure
await db.markBillPaid('sv', month, 65)
let card = (await db.getBalances()).find((b) => b.id === 'potcard')
ok(db.latestEntry(card).value === 165, `card up by what was paid (got ${db.latestEntry(card).value})`)

// 5. correcting it afterwards moves the card by the new figure, once
let sv = (await db.getBills()).find((b) => b.id === 'sv')
const svTx = sv.payments[month].transactionId
await db.updateTransaction(svTx, { amount: 80 })
card = (await db.getBalances()).find((b) => b.id === 'potcard')
ok(db.latestEntry(card).value === 180, `corrected payment moves the card to 180 (got ${db.latestEntry(card).value})`)
ok(card.entries.length === 2, `the old entry is replaced, not stacked (entries ${card.entries.length})`)
const fixed = (await db.getTransactions()).find((x) => x.id === svTx)
ok(fixed.amount === 80 && fixed.transfer === true, 'row has the new amount and is still a transfer')
ok(fixed.autoBalanceAccountId === 'potcard' && fixed.autoBalanceEntryId, 'row still points at its card entry')

// 6. and unpaying it takes the card back to where it started
await db.markBillUnpaid('sv', month)
card = (await db.getBalances()).find((b) => b.id === 'potcard')
ok(db.latestEntry(card).value === 100, `unpaid takes the card back to 100 (got ${db.latestEntry(card).value})`)

// 7. addBill keeps the flag only when asked
const a = await db.addBill({ name: 'Water', amount: 30, categoryId: 'power', dueDay: 2, varies: true })
const b = await db.addBill({ name: 'Phone', amount: 20, categoryId: 'power', dueDay: 2 })
ok(a.varies === true && !('varies' in b), 'addBill stores varies only when ticked')
await db.updateBill(a.id, { varies: false })
ok((await db.getBills()).find((x) => x.id === a.id).varies === false, 'updateBill can untick it')

// 8. renaming a category keeps its id, so its rows follow
await db.updateCategory('power', { name: 'Electricity', icon: 'ti-bolt' })
const cats = await db.getCategories()
ok(cats.find((c) => c.id === 'power').name === 'Electricity', 'rename sticks')
ok(cats.filter((c) => c.name === 'Electricity').length === 1, 'no second category made')

console.log(`billamount: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
