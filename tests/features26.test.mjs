// 2.6: payments in another currency, split payments, shop rules, the
// spreadsheet export, the payday review and repeat charges made into bills.
// Made-up figures only.
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null },
  setItem(k, v) { this._m.set(k, String(v)) },
  removeItem(k) { this._m.delete(k) }
}
const db = await import('../src/db.js')
const fx = await import('../src/fx.js')
const st = await import('../src/statements.js')
const { periodCsv, csvCell } = await import('../src/exportCsv.js')
let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL:', msg) } }

const cats = [
  { id: 'food', name: 'Groceries', kind: 'expense', monthlyBudget: 40000 },
  { id: 'home', name: 'Household', kind: 'expense', monthlyBudget: 10000 },
  { id: 'eat', name: 'Eating out', kind: 'expense', monthlyBudget: 15000 },
  { id: 'old', name: 'Old', kind: 'expense', archived: true },
  { id: 'other', name: 'Other', kind: 'expense' },
  { id: 'salary', name: 'Salary', kind: 'income' },
  { id: 'transfers', name: 'Transfers', kind: 'expense', transfer: true }
]
const accounts = [
  { id: 'main', name: 'Current account', primary: true },
  { id: 'rev', name: 'Revolut' }
]
async function fresh(extra = {}) {
  localStorage._m.clear()
  await db.importBackup({
    schemaVersion: 2,
    ft_payday: 1,
    ft_currency: { code: 'EUR', symbol: '€' },
    ft_categories: cats,
    ft_accounts: accounts,
    ft_bills: [],
    ft_balances: [],
    ft_transactions: [],
    ...extra
  })
}

// --- 1. rates and the fx record ----------------------------------------------
ok(fx.toHomeCents(10000, 6.2) === 1613, `R$100 at 6.20 is €16.13 (got ${fx.toHomeCents(10000, 6.2)})`)
ok(fx.parseRate('6,2') === 6.2 && fx.parseRate('6.20') === 6.2 && fx.parseRate('abc') === null && fx.parseRate('0') === null, 'typed rates read in either decimal mark')
ok(fx.cleanFx({ currency: 'EUR', cents: 100, rate: 1 }, 'EUR') === undefined, 'a "foreign" amount in the home currency is dropped')
ok(fx.cleanFx({ currency: 'brl', cents: 10000.4, rate: 6.2 }, 'EUR')?.cents === 10000, 'currency upper-cased, cents whole')
ok(fx.cleanFx({ currency: 'BRL', cents: 0, rate: 6.2 }, 'EUR') === undefined, 'zero foreign amount dropped')
const lf = (l) => ({ en: 'en-IE', it: 'it-IT', es: 'es-ES' })[l]
ok(fx.formatForeign('it', 'BRL', 10000, lf).includes('R$') && fx.formatForeign('es', 'BRL', 10000, lf).includes('R$'), 'reais show as R$ in Italian and Spanish, not BRL')
ok(fx.formatForeign('it', 'USD', 10000, lf).includes('USD') && !fx.formatForeign('it', 'CAD', 10000, lf).match(/^[\d,.\s]+\$$/), "a dollar never shows as a bare $ that could be any dollar")
ok(fx.formatForeign('en', 'BRL', 10000, lf) === 'R$100.00', 'English unchanged')

localStorage._m.clear()
let calls = 0
const fakeV2 = async (url) => {
  calls++
  if (url.includes('/v2/')) return [{ date: '2026-12-24', base: 'EUR', quote: 'BRL', rate: 6.0437 }]
  throw new Error('should not reach v1')
}
let r = await fx.getRate('EUR', 'BRL', '2026-12-24', { fetchImpl: fakeV2 })
ok(r && r.rate === 6.0437 && r.date === '2026-12-24' && !r.stale, `rate from the service (${JSON.stringify(r)})`)
r = await fx.getRate('EUR', 'BRL', '2026-12-24', { fetchImpl: fakeV2 })
ok(calls === 1 && r.rate === 6.0437, `the same day isn't asked twice (calls ${calls})`)
// v2 down, v1 answers
r = await fx.getRate('EUR', 'USD', '2026-12-23', {
  fetchImpl: async (url) => {
    if (url.includes('/v2/')) throw new Error('down')
    return { amount: 1, base: 'EUR', date: '2026-12-23', rates: { USD: 1.07 } }
  }
})
ok(r && r.rate === 1.07, 'falls back to the older address')
// offline: the last rate seen, marked stale
r = await fx.getRate('EUR', 'BRL', '2026-12-28', { fetchImpl: async () => { throw new Error('offline') } })
ok(r && r.rate === 6.0437 && r.stale === true && r.date === '2026-12-24', `offline uses the last rate seen (${JSON.stringify(r)})`)
r = await fx.getRate('EUR', 'JPY', '2026-12-28', { fetchImpl: async () => { throw new Error('offline') } })
ok(r === null, 'offline with nothing seen gives no rate')
// a rate dated after the payment is filed under the payment's day
r = await fx.getRate('EUR', 'GBP', '2026-12-27', { fetchImpl: async () => [{ date: '2026-12-28', quote: 'GBP', rate: 0.84 }] })
ok(r.date === '2026-12-27', 'a rate dated ahead of the payment keeps the payment day')
ok(fx.currencyChoices('EUR', 'BRL').slice(0, 3).join() === 'EUR,BRL,USD', `picker order (${fx.currencyChoices('EUR', 'BRL').slice(0, 3)})`)

// --- 2. a payment in reais, then the statement ------------------------------
await fresh()
const brl = await db.addTransaction({
  type: 'expense', amount: 16.13, categoryId: 'eat', date: '2026-12-20', note: 'Padaria', accountId: 'rev',
  fx: { currency: 'BRL', cents: 10000, rate: 6.2, rateDate: '2026-12-20' }
})
let txs = await db.getTransactions()
ok(txs[0].fx?.currency === 'BRL' && txs[0].fx.cents === 10000 && txs[0].amount === 16.13, 'saved in euros with the reais kept')
let summary = await db.getMonthSummary('2026-12', 1)
ok(summary.spent === 16.13, `totals count the euros (got ${summary.spent})`)
// the bank took €16.40 for it
const revStatement = { rows: [{ date: '2026-12-21', name: 'Padaria Sao Joao', bankNote: 'PADARIA SAO JOAO', amount: -16.4, currency: 'EUR' }] }
let prep = st.prepareImport({ parsed: revStatement, accountId: 'rev', transactions: txs, bills: [], categories: cats, accounts, payDay: 1 })
ok(prep.rows[0].status === 'duplicate' && prep.rows[0].fixAmount === 16.4 && prep.rows[0].matchId === brl.id, `matched within 5% with the bank's figure (${JSON.stringify(prep.rows[0])})`)
ok(prep.counts.new === 0 && prep.counts.fixes === 1, 'nothing new, one fix')
let res = await db.importStatementRows(prep.rows)
txs = await db.getTransactions()
ok(res.fixed === 1 && res.added === 0 && txs.length === 1, `fixed, not added (${JSON.stringify(res)}, ${txs.length} rows)`)
ok(txs[0].amount === 16.4 && txs[0].fx.cents === 10000 && txs[0].fx.bank === true, 'now the bank figure, reais kept')
ok(Math.abs(txs[0].fx.rate - 10000 / 1640) < 1e-5, `effective rate worked out (${txs[0].fx.rate})`)
ok(txs[0].bankNote === 'PADARIA SAO JOAO', 'bank text kept for next time')
// importing the same statement again: an exact match now, nothing to fix
prep = st.prepareImport({ parsed: revStatement, accountId: 'rev', transactions: txs, bills: [], categories: cats, accounts, payDay: 1 })
ok(prep.rows[0].status === 'duplicate' && !prep.rows[0].fixAmount, 'a second import matches exactly')
// more than 5% off is a different payment
await fresh()
await db.addTransaction({ type: 'expense', amount: 16.13, categoryId: 'eat', date: '2026-12-20', note: 'Padaria', accountId: 'rev', fx: { currency: 'BRL', cents: 10000, rate: 6.2 } })
txs = await db.getTransactions()
prep = st.prepareImport({ parsed: { rows: [{ ...revStatement.rows[0], amount: -17.5 }] }, accountId: 'rev', transactions: txs, bills: [], categories: cats, accounts, payDay: 1 })
ok(prep.rows[0].status === 'new', 'over 5% off is new')
// a euro payment never matches on "close enough"
await fresh()
await db.addTransaction({ type: 'expense', amount: 16.13, categoryId: 'eat', date: '2026-12-20', note: 'Cafe', accountId: 'rev' })
txs = await db.getTransactions()
prep = st.prepareImport({ parsed: revStatement, accountId: 'rev', transactions: txs, bills: [], categories: cats, accounts, payDay: 1 })
ok(prep.rows[0].status === 'new', 'a euro payment needs the exact amount, as before')
// on another account it isn't matched either
await fresh()
await db.addTransaction({ type: 'expense', amount: 16.13, categoryId: 'eat', date: '2026-12-20', note: 'Padaria', accountId: 'main', fx: { currency: 'BRL', cents: 10000, rate: 6.2 } })
txs = await db.getTransactions()
prep = st.prepareImport({ parsed: revStatement, accountId: 'rev', transactions: txs, bills: [], categories: cats, accounts, payDay: 1 })
ok(prep.rows[0].status === 'new', 'a foreign payment on another account is not matched')
// editing removes the foreign amount when set back to euros
await fresh()
const e1 = await db.addTransaction({ type: 'expense', amount: 16.13, categoryId: 'eat', date: '2026-12-20', note: 'x', fx: { currency: 'BRL', cents: 10000, rate: 6.2 } })
await db.updateTransaction(e1.id, { amount: 20, fx: null })
txs = await db.getTransactions()
ok(txs[0].amount === 20 && !('fx' in txs[0]), 'fx: null takes the foreign amount off')
await db.updateTransaction(e1.id, { fx: { currency: 'USD', cents: 2140, rate: 1.07 } })
txs = await db.getTransactions()
ok(txs[0].fx?.currency === 'USD', 'and a new one can be put on')
// Apple Pay rows (importTransactions) keep fx too
await db.importTransactions([{ type: 'expense', amount: 13.63, categoryId: 'food', date: '2026-12-22', note: 'Mercado', fx: { currency: 'BRL', cents: 8450, rate: 6.2 } }])
txs = await db.getTransactions()
ok(txs.find((x) => x.note === 'Mercado')?.fx?.cents === 8450, 'Apple Pay payments keep the reais')

// balance check uses the bank figure for a fixed payment
await fresh({ ft_accounts: [{ id: 'main', name: 'Current', primary: true }, { id: 'rev', name: 'Revolut', anchor: { enabled: true, openingDate: '2026-12-01', openingValue: 10000 } }] })
await db.addTransaction({ type: 'expense', amount: 16.13, categoryId: 'eat', date: '2026-12-20', note: 'Padaria', accountId: 'rev', fx: { currency: 'BRL', cents: 10000, rate: 6.2 } })
txs = await db.getTransactions()
const accts2 = await db.getAccounts()
prep = st.prepareImport({ parsed: { ...revStatement, endBalance: { date: '2026-12-21', balance: 83.6 } }, accountId: 'rev', transactions: txs, bills: [], categories: cats, accounts: accts2, payDay: 1 })
ok(prep.balanceCheck?.matches === true, `balance check counts the bank's figure (${JSON.stringify(prep.balanceCheck)})`)

// --- 3. split payments --------------------------------------------------------
await fresh({ ft_bills: [{ id: 'b1', name: 'Gym', amount: 3000, categoryId: 'other', dueDay: 5, payments: {} }] })
const shop = await db.addTransaction({ type: 'expense', amount: 84.2, categoryId: 'food', date: '2026-12-10', note: 'Tesco', accountId: 'main', bankNote: 'POS TESCO STORES' })
ok(db.canSplit(shop, await db.getBills()), 'an ordinary payment can be split')
await db.saveSplit(shop.id, { type: 'expense', date: '2026-12-10', note: 'Tesco', accountId: 'main' }, [
  { id: shop.id, categoryId: 'food', amount: 60 },
  { categoryId: 'home', amount: 24.2 }
])
txs = await db.getTransactions()
const parts = txs.filter((x) => x.splitId)
ok(parts.length === 2 && parts[0].splitId === parts[1].splitId, 'two rows sharing a split')
ok(parts.some((x) => x.id === shop.id && x.amount === 60 && x.categoryId === 'food'), 'the original row keeps its id as the first part')
ok(parts.every((x) => x.bankNote === 'POS TESCO STORES' && x.note === 'Tesco' && x.date === '2026-12-10'), 'every part keeps the shop and day')
summary = await db.getMonthSummary('2026-12', 1)
ok(summary.spent === 84.2, `total spend unchanged (got ${summary.spent})`)
ok(summary.byCategory.find((c) => c.id === 'home').spent === 24.2 && summary.byCategory.find((c) => c.id === 'food').spent === 60, 'each budget gets its part')
ok(db.splitParts(parts[0], txs).length === 2, 'splitParts finds the group')
// the statement row for the whole shop
prep = st.prepareImport({
  parsed: { rows: [{ date: '2026-12-11', name: 'Tesco Stores', bankNote: 'POS TESCO STORES', amount: -84.2, currency: 'EUR' }] },
  accountId: 'main', transactions: txs, bills: [], categories: cats, accounts, payDay: 1
})
ok(prep.rows[0].status === 'duplicate', `the bank row matches the parts added together (${prep.rows[0].status})`)
// a statement row for just one part's amount is a different payment
prep = st.prepareImport({
  parsed: { rows: [{ date: '2026-12-11', name: 'Tesco Stores', bankNote: 'POS TESCO STORES', amount: -60, currency: 'EUR' }] },
  accountId: 'main', transactions: txs, bills: [], categories: cats, accounts, payDay: 1
})
ok(prep.rows[0].status === 'new', 'one part alone does not match the bank row')
// edit: three parts, then back down to two with different amounts
const other = parts.find((x) => x.id !== shop.id)
await db.saveSplit(shop.id, { type: 'expense', date: '2026-12-10', note: 'Tesco', accountId: 'main' }, [
  { id: shop.id, categoryId: 'food', amount: 50 },
  { id: other.id, categoryId: 'home', amount: 20 },
  { categoryId: 'eat', amount: 14.2 }
])
txs = await db.getTransactions()
ok(txs.filter((x) => x.splitId).length === 3, 'a third part added')
await db.saveSplit(shop.id, { type: 'expense', date: '2026-12-12', note: 'Tesco Extra', accountId: 'main' }, [
  { id: shop.id, categoryId: 'food', amount: 70 },
  { id: other.id, categoryId: 'home', amount: 14.2 }
])
txs = await db.getTransactions()
const p2 = txs.filter((x) => x.splitId)
ok(p2.length === 2 && p2.every((x) => x.date === '2026-12-12' && x.note === 'Tesco Extra'), 'a removed part goes; date and note change on every part')
ok(Math.round(p2.reduce((s, x) => s + x.amount, 0) * 100) === 8420, 'still adds to the total')
// put back together
await db.unsplitTransaction(other.id, { type: 'expense', amount: 84.2, categoryId: 'food', date: '2026-12-12', note: 'Tesco Extra', accountId: 'main' })
txs = await db.getTransactions()
ok(txs.length === 1 && txs[0].id === other.id && txs[0].amount === 84.2 && !txs[0].splitId, 'unsplit leaves one payment with no split')
// a bill's payment can't be split
await db.markBillPaid('b1', '2026-12', 30)
const billTx = (await db.getTransactions()).find((x) => x.source === 'bill')
ok(!db.canSplit(billTx, await db.getBills()), "a bill's payment can't be split")
ok(!db.canSplit({ id: 'z', type: 'expense', transfer: true }, []), "a transfer can't be split")
// a split in reais shares the reais out
await fresh()
await db.saveSplit(null, { type: 'expense', date: '2026-12-20', note: 'Mercado', accountId: 'rev', fx: { currency: 'BRL', cents: 10000, rate: 6.2 } }, [
  { categoryId: 'food', amount: 10 },
  { categoryId: 'home', amount: 6.13 }
])
txs = await db.getTransactions()
ok(txs.length === 2 && txs.reduce((s, x) => s + x.fx.cents, 0) === 10000, `reais shared out in full (${txs.map((x) => x.fx?.cents)})`)
ok(txs.find((x) => x.categoryId === 'food').fx.cents === 6200, `in proportion (${txs.find((x) => x.categoryId === 'food').fx.cents})`)
// delete one part, undo puts it back in the split
const del = txs[0]
const info = await db.deleteTransaction(del.id)
await db.restoreTransaction(del, info)
txs = await db.getTransactions()
ok(txs.length === 2 && txs.every((x) => x.splitId === del.splitId), 'undo of a deleted part keeps it in the split')

// --- 4. shop rules --------------------------------------------------------------
await fresh({ ft_merchant_map: { 'tesco ireland': 'food' } })
let rules = await db.getShopRules()
ok(rules.length === 1 && rules[0].words === 'tesco ireland' && rules[0].source === 'receipt', 'the old receipt memory is read in')
await db.addShopRule('Tesco', 'food', 'user')
await db.addShopRule('Tesco Express', 'eat', 'user')
await db.addShopRule('São João', 'eat', 'user')
rules = await db.getShopRules()
ok(db.matchShopRule(rules, ['TESCO EXPRESS 1234'])?.categoryId === 'eat', 'the longer rule wins')
ok(db.matchShopRule(rules, ['Tesco Stores'])?.categoryId === 'food', 'the short rule matches the rest')
ok(db.matchShopRule(rules, ['Tescos']) === null, 'whole words only')
ok(db.matchShopRule(rules, ['PADARIA SAO JOAO'])?.categoryId === 'eat', 'accents don’t matter')
ok(db.matchShopRule(rules, ['Lidl']) === null, 'no rule, no match')
// a receipt doesn't overwrite a rule you set
await db.rememberMerchantCategory('Tesco', 'home')
rules = await db.getShopRules()
ok(rules.find((x) => x.words === 'tesco').categoryId === 'food', "a receipt doesn't overwrite your rule")
// a rule for an archived category is skipped
await db.addShopRule('Oldshop', 'old', 'user')
rules = await db.getShopRules()
ok(db.matchShopRule(rules, ['Oldshop'], cats) === null, 'archived category: skipped')
// delete takes it out of the old memory too
const tIre = rules.find((x) => x.words === 'tesco ireland')
await db.deleteShopRule(tIre.id)
rules = await db.getShopRules()
ok(!rules.some((x) => x.words === 'tesco ireland'), "deleted, and the old memory doesn't bring it back")
// statements: the rule beats "like last time"
const hist = [{ id: 'h1', type: 'expense', amount: 5, categoryId: 'other', date: '2026-11-02', note: 'Tesco', bankNote: 'POS TESCO STORES', accountId: 'main' }]
prep = st.prepareImport({
  parsed: { rows: [{ date: '2026-12-03', name: 'Tesco Stores', bankNote: 'POS TESCO STORES', amount: -12, currency: 'EUR' }] },
  accountId: 'main', transactions: hist, bills: [], categories: cats, accounts, payDay: 1, rules
})
ok(prep.rows[0].categoryId === 'food' && prep.rows[0].why === 'rule', `statement row filed by the rule (${prep.rows[0].categoryId}, ${prep.rows[0].why})`)
prep = st.prepareImport({
  parsed: { rows: [{ date: '2026-12-03', name: 'Tesco Stores', bankNote: 'POS TESCO STORES', amount: -12, currency: 'EUR' }] },
  accountId: 'main', transactions: hist, bills: [], categories: cats, accounts, payDay: 1
})
ok(prep.rows[0].categoryId === 'other', 'without rules, like last time as before')
// updating words
const tr = rules.find((x) => x.words === 'tesco')
await db.updateShopRule(tr.id, { words: 'Tesco Stores', categoryId: 'home' })
rules = await db.getShopRules()
ok(rules.find((x) => x.id === tr.id).words === 'tesco stores' && rules.find((x) => x.id === tr.id).categoryId === 'home', 'a rule can be changed')

// --- 5. the spreadsheet -----------------------------------------------------------
ok(csvCell('=SUM(A1)') === "'=SUM(A1)", 'a formula-looking cell is defused')
ok(csvCell('-5') === "'-5" && csvCell('@x') === "'@x" && csvCell('+1') === "'+1", 'every formula start is defused')
ok(csvCell('a,b') === '"a,b"' && csvCell('say "hi"') === '"say ""hi"""', 'commas and quotes are quoted')
const csv = periodCsv({
  transactions: [
    { id: '1', type: 'expense', amount: 16.4, categoryId: 'eat', date: '2026-12-20', note: 'Padaria, centro', accountId: 'rev', fx: { currency: 'BRL', cents: 10000 } },
    { id: '2', type: 'income', amount: 3000, categoryId: 'salary', date: '2026-12-01', note: 'Pay' },
    { id: '3', type: 'expense', amount: 200, categoryId: 'transfers', date: '2026-12-02', note: '=cmd', transfer: true, accountId: 'main' },
    { id: '4', type: 'expense', amount: 9, categoryId: 'food', date: '2026-11-30', note: 'Last period' },
    { id: '5', type: 'expense', amount: 60, categoryId: 'food', date: '2026-12-10', note: 'Tesco', splitId: 's1' }
  ],
  categories: cats, accounts, periodKey: '2026-12', payDay: 1, currencyCode: 'EUR',
  headers: ['Date', 'Description', 'Category', 'Account', 'In', 'Out', 'Currency', 'Amount paid', 'Currency paid', 'Transfer', 'Split'],
  yes: 'yes'
})
const lines = csv.text.replace('\ufeff', '').trim().split('\r\n')
ok(csv.text.startsWith('\ufeff'), 'starts with a byte-order mark for Excel')
ok(csv.count === 4 && lines.length === 5, `only the period's payments (${csv.count})`)
ok(lines[1] === '2026-12-01,Pay,Salary,Current account,3000.00,,EUR,,,,', `income line, oldest first, primary account filled in (${lines[1]})`)
ok(lines[2] === "2026-12-02,'=cmd,Transfers,Current account,,200.00,EUR,,,yes,", `transfer marked and the note defused (${lines[2]})`)
ok(lines[4] === '2026-12-20,"Padaria, centro",Eating out,Revolut,,16.40,EUR,100.00,BRL,,', `the reais in their own columns (${lines[4]})`)
ok(lines[3].endsWith(',yes'), 'a split part marked')

// --- 6. the payday review --------------------------------------------------------
await fresh({
  ft_bills: [
    { id: 'gym', name: 'Gym', amount: 3000, categoryId: 'other', dueDay: 5, payments: {} },
    { id: 'phone', name: 'Phone', amount: 2000, categoryId: 'other', dueDay: 8, payments: {} },
    { id: 'new', name: 'Later bill', amount: 1000, categoryId: 'other', dueDay: 8, payments: {}, startPeriod: '2027-01' }
  ],
  ft_balances: [{ id: 'sv', name: 'Savings', type: 'savings', entries: [{ date: '2026-11-15', value: 100000 }, { date: '2026-12-10', value: 130000 }] }]
})
await db.addTransaction({ type: 'income', amount: 3000, categoryId: 'salary', date: '2026-12-01', note: 'Pay' })
await db.addTransaction({ type: 'expense', amount: 438, categoryId: 'food', date: '2026-12-03', note: 'Big shop' })
await db.addTransaction({ type: 'expense', amount: 105, categoryId: 'eat', date: '2026-12-04', note: 'Dinners' })
await db.addTransaction({ type: 'expense', amount: 500, categoryId: 'transfers', date: '2026-12-05', note: 'To savings' })
await db.saveSplit(null, { type: 'expense', date: '2026-12-06', note: 'Ikea', accountId: 'main' }, [
  { categoryId: 'home', amount: 300 },
  { categoryId: 'food', amount: 200 }
])
await db.addTransaction({ type: 'expense', amount: 900, categoryId: 'other', date: '2026-11-03', note: 'Last period' })
await db.addTransaction({ type: 'income', amount: 3000, categoryId: 'salary', date: '2026-11-01', note: 'Pay' })
await db.markBillPaid('gym', '2026-12', 30)
const rv = await db.getPeriodReview('2026-12', 1)
ok(rv.income === 3000, `came in (${rv.income})`)
ok(rv.spent === 438 + 105 + 500 + 30, `went out leaves transfers out (${rv.spent})`)
ok(rv.kept === 3000 - 1073, `kept (${rv.kept})`)
ok(rv.prevSpent === 900 && rv.hasPrev, `the period before (${rv.prevSpent})`)
ok(rv.budgets[0].id === 'food' && rv.budgets[0].diff === 238, `most over first (${JSON.stringify(rv.budgets[0])})`)
ok(rv.budgets.find((b) => b.id === 'eat').diff === -45, 'under budget is negative')
ok(rv.budgets.find((b) => b.id === 'home').diff === 200, 'household over by 200')
ok(rv.bills.total === 2 && rv.bills.paid === 1 && rv.bills.unpaid.join() === 'Phone', `bills: a bill from a later period isn't counted (${JSON.stringify(rv.bills)})`)
ok(rv.biggest[0].amount === 500 && rv.biggest[0].split === true && rv.biggest[0].note === 'Ikea', `a split counts as one spend (${JSON.stringify(rv.biggest[0])})`)
ok(rv.biggest.length === 3 && rv.biggest[1].amount === 438, 'three biggest, transfers left out')
ok(rv.savingsChange === 300, `savings went up 300 (${rv.savingsChange})`)
const rvEmpty = await db.getPeriodReview('2026-09', 1)
ok(rvEmpty.hasData === false && rvEmpty.biggest.length === 0, 'an empty period says so')

// --- 7. a repeat charge made into a bill -----------------------------------------
await fresh()
const c1 = await db.addTransaction({ type: 'expense', amount: 11.99, categoryId: 'other', date: '2026-12-04', note: 'Spotify' })
const c0 = await db.addTransaction({ type: 'expense', amount: 11.99, categoryId: 'other', date: '2026-11-04', note: 'Spotify' })
const bill = await db.addBill({ name: 'Spotify', amount: 11.99, categoryId: 'other', dueDay: 4 })
const linked = await db.linkBillToCharge(bill.id, [c0.id, c1.id], '2026-12', 1)
ok(linked.payments['2026-12']?.transactionId === c1.id, "this period's charge ticks the new bill")
const bill2 = await db.addBill({ name: 'Spotify again', amount: 11.99, categoryId: 'other', dueDay: 4 })
const linked2 = await db.linkBillToCharge(bill2.id, [c1.id], '2026-12', 1)
ok(!linked2.payments['2026-12'], "a charge already paying another bill isn't used twice")
const linked3 = await db.linkBillToCharge(bill2.id, [c0.id], '2026-12', 1)
ok(!linked3.payments['2026-12'], "last period's charge doesn't tick this period")

console.log(`features26: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
