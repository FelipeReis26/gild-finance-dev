// Data-safety fixes: typed amounts read with either decimal mark; rows with no
// usable date can't be stored, imported, or take the app down; a debt payment
// logged from its own card isn't taken off twice. Made-up figures only.
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null },
  setItem(k, v) { this._m.set(k, String(v)) },
  removeItem(k) { this._m.delete(k) }
}
const db = await import('../src/db.js')
const { parseAmount } = await import('../src/i18n.js')
let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL:', msg) } }

// --- 1. amounts ---------------------------------------------------------------
const cases = [
  ['12.50', 'en', 12.5], ['12,50', 'en', 12.5], ['12,50', 'fr', 12.5], ['12.50', 'fr', 12.5],
  ['1,250', 'en', 1250], ['1.250', 'pt-BR', 1250], ['1,250.00', 'en', 1250], ['1.250,00', 'es', 1250],
  ['1,205.38', 'en', 1205.38], ['1 205,38', 'fr', 1205.38], ['1\u202f205,38 €', 'fr', 1205.38],
  ['€ 12', 'en', 12], ['12.', 'en', 12], ['.5', 'en', 0.5], ['1,000,000', 'en', 1000000],
  ['-755.10', 'en', -755.1], ['−755,10', 'it', -755.1], ['1500,50', 'en', 1500.5], [7.77, 'en', 7.77]
]
for (const [input, lang, want] of cases) ok(parseAmount(input, lang) === want, `parseAmount(${JSON.stringify(input)}, ${lang}) = ${parseAmount(input, lang)}, want ${want}`)
for (const bad of ['', 'abc', '12a', '1.2.3,4,5x', '..', null, undefined]) ok(Number.isNaN(parseAmount(bad, 'en')), `parseAmount(${JSON.stringify(bad)}) is NaN`)
ok(parseAmount('0.004', 'en') === 0, 'a sub-cent amount reads as 0 (so "more than zero" refuses it)')
ok(parseAmount('0,01', 'fr') === 0.01, 'one cent is still allowed')

// --- 2. dates -----------------------------------------------------------------
await db.importBackup({
  schemaVersion: 2,
  ft_payday: 19,
  ft_categories: [
    { id: 'food', name: 'Food', kind: 'expense' },
    { id: 'loan', name: 'Loan', kind: 'expense' },
    { id: 'wages', name: 'Wages', kind: 'income' }
  ],
  ft_accounts: [{ id: 'main', name: 'Current account', primary: true }],
  ft_transactions: [{ id: 'a', type: 'expense', amount: 1000, categoryId: 'food', date: '2026-12-20' }]
})
ok(db.inPeriod(undefined, '2026-12', 19) === false, 'inPeriod with no date is false, not a crash')
ok(db.inPeriod('', '2026-12', 19) === false, 'inPeriod with an empty date is false')

const t1 = await db.addTransaction({ type: 'expense', amount: 5, categoryId: 'food', date: '', note: 'no date' })
ok(/^\d{4}-\d{2}-\d{2}$/.test(t1.date), 'addTransaction never stores an empty date')
await db.updateTransaction('a', { date: '' })
ok((await db.getTransactions()).find((t) => t.id === 'a').date === '2026-12-20', 'clearing the date on edit keeps the old one')

// import file with a bad row: only good rows get in, and the app still loads
const cleaned = db.cleanImportRows([
  { amount: 7.77, type: 'expense', categoryId: 'food', note: 'no date' },
  { amount: 0.004, type: 'expense', categoryId: 'food', date: '2026-12-21' },
  { amount: 'x', date: '2026-12-21' },
  null,
  { amount: 9.5, type: 'income', categoryId: 'wages', date: '2026-12-22', isDuplicate: false },
  { amount: '3,20', type: 'odd', categoryId: 'food', date: '2026-12-23' }
])
ok(cleaned.length === 2, `two of six import rows are usable (got ${cleaned.length})`)
ok(cleaned.every((r) => !('isDuplicate' in r)), 'the preview-only isDuplicate flag is dropped')
ok(cleaned[1].type === 'expense' && cleaned[1].amount === 3.2, 'an unknown type reads as expense; "3,20" reads as 3.20')
ok(db.cleanImportRows({ not: 'a list' }).length === 0, 'a file that is not a list gives no rows')
const added = await db.importTransactions([{ amount: 7.77, type: 'expense', categoryId: 'food', note: 'no date' }, cleaned[0]])
ok(added === 1, 'importTransactions skips the dateless row')
let summaryOk = true
try { await db.getMonthSummary('2026-12', 19) } catch { summaryOk = false }
ok(summaryOk, 'the period summary still works after an import')
// a broken row that was already stored (e.g. synced from an older version)
const raw = JSON.parse(localStorage.getItem('ft_transactions'))
raw.push({ id: 'broken', type: 'expense', amount: 100, categoryId: 'food' })
localStorage.setItem('ft_transactions', JSON.stringify(raw))
summaryOk = true
try { await db.getMonthSummary('2026-12', 19) } catch { summaryOk = false }
ok(summaryOk, 'a stored row with no date no longer stops the app loading')
ok(db.findImportDuplicates && (await db.findImportDuplicates([{ amount: 1 }, { amount: 2, date: '2026-12-01' }])).length === 2, 'duplicate check keeps every row in order (Scan matches by position)')

// --- 3. a debt payment logged from its own card is taken off once -------------
const loan = await db.addBalanceAccount({ name: 'Test loan', type: 'debt', openingValue: 1000, date: '2026-12-01' })
await db.updateCategory('loan', { linkedBalanceAccountId: loan.id })
// what Balances > Log payment does: write the new balance, then log the expense
await db.addBalanceEntry(loan.id, { date: '2026-12-24', value: 900 })
await db.addTransaction({ type: 'expense', amount: 100, categoryId: 'loan', date: '2026-12-24', balanceAccountId: loan.id })
let card = (await db.getBalances()).find((a) => a.id === loan.id)
ok(db.latestEntry(card).value === 900, `logged from the card: €1,000 → €900 (got ${db.latestEntry(card).value})`)
// an ordinary expense in the linked category still moves the card, as before
await db.addTransaction({ type: 'expense', amount: 50, categoryId: 'loan', date: '2026-12-25' })
card = (await db.getBalances()).find((a) => a.id === loan.id)
ok(db.latestEntry(card).value === 850, `a plain payment in the linked category still moves it (got ${db.latestEntry(card).value})`)

console.log(`datasafety: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
