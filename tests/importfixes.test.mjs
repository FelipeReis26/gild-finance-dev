// December fixes: refunds come off their own category; a top-up claims its
// other side before a friend's payment of the same amount does; a bill
// ticked as paid late still matches the bank's row; Revolut PDF statements;
// reminders work out the pay period from the date they're given; two shops
// charging the same price days apart aren't one payment.
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null },
  setItem(k, v) { this._m.set(k, String(v)) },
  removeItem(k) { this._m.delete(k) }
}
const db = await import('../src/db.js')
const st = await import('../src/statements.js')
let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL:', msg) } }

const cats = [
  { id: 'trips', name: 'Trips', kind: 'expense', monthlyBudget: 30000 },
  { id: 'taxis', name: 'Taxis', kind: 'expense' },
  { id: 'rent', name: 'Rent', kind: 'expense' },
  { id: 'wages', name: 'Wages', kind: 'income' },
  { id: 'gift', name: 'Gifts in', kind: 'income' },
  { id: 'transfers', name: 'Transfers', kind: 'expense', transfer: true },
  { id: 'transfers-in', name: 'Transfers in', kind: 'income', transfer: true }
]
const accounts = [{ id: 'main', name: 'Current account', primary: true }, { id: 'rev', name: 'Revolut' }]

// --- 1. refunds come off their own category --------------------------------
await db.importBackup({
  schemaVersion: 2,
  ft_payday: 19,
  ft_categories: cats,
  ft_accounts: accounts,
  ft_transactions: [
    { id: 'w', type: 'income', amount: 200000, categoryId: 'wages', date: '2026-11-19' },
    { id: 'g', type: 'income', amount: 5000, categoryId: 'gift', date: '2026-11-20' },
    { id: 't1', type: 'expense', amount: 60000, categoryId: 'trips', date: '2026-11-21' },
    { id: 't2', type: 'income', amount: 25000, categoryId: 'trips', date: '2026-11-22' }, // a friend's share back
    { id: 'x1', type: 'expense', amount: 4000, categoryId: 'taxis', date: '2026-11-23' },
    { id: 'x2', type: 'income', amount: 9000, categoryId: 'taxis', date: '2026-11-24' } // more back than spent
  ]
})
let s = await db.getMonthSummary('2026-11', 19)
const cat = (id) => s.byCategory.find((c) => c.id === id)
ok(cat('trips').spent === 350, `a share paid back comes off the category (${cat('trips').spent})`)
ok(cat('taxis').spent === 0, `a category doesn't go below nothing (${cat('taxis').spent})`)
ok(s.income === 2050, `refunds aren't income; an income category still is (${s.income})`)
ok(s.spent === 600 + 40 - 250 - 90, `spending is net of refunds (${s.spent})`)
ok(Math.abs(s.left - (2000 + 50 + 250 + 90 - 600 - 40)) < 0.001, `income minus spending is unchanged (${s.left})`)
const trend = await db.getRecentMonthTotals('2026-11', 1, 19)
ok(trend[0].total === s.spent && trend[0].income === s.income, 'the trend chart agrees with the summary')

// --- 2. a top-up claims its other side first --------------------------------
// BOI imported first: a 30 top-up to Revolut. The Revolut statement then has
// a friend's 30 and the 30 top-up on the same day, the friend's line first.
const boiSide = [{ id: 'b30', type: 'expense', amount: 30, categoryId: 'transfers', date: '2026-11-26', accountId: 'main', transfer: true, counterAccountId: 'rev', note: 'Revolut top-up' }]
const revStatement = {
  bank: 'revolut',
  product: 'current',
  rows: [
    { date: '2026-11-26', name: 'Transfer from A FRIEND', bankNote: 'Transfer from A FRIEND', amount: 30, currency: 'EUR' },
    { date: '2026-11-26', name: 'Apple Pay deposit by *1111', bankNote: 'Apple Pay deposit by *1111', amount: 30, currency: 'EUR' }
  ]
}
let p = st.prepareImport({ parsed: revStatement, accountId: 'rev', transactions: boiSide, bills: [], categories: cats, accounts, payDay: 19 })
ok(p.rows[0].status === 'new' && p.rows[1].status === 'mirror', `the friend's payment stays, the top-up is the other side (${p.rows.map((r) => r.status)})`)
// a line filed as a transfer before wins too, whatever its words
const history = [...boiSide, { id: 'h', type: 'income', amount: 10, categoryId: 'transfers-in', date: '2026-10-01', accountId: 'rev', transfer: true, note: 'Card money in', bankNote: 'Money in by card' }]
p = st.prepareImport({
  parsed: { ...revStatement, rows: [revStatement.rows[0], { date: '2026-11-26', name: 'Money in by card', bankNote: 'Money in by card', amount: 30, currency: 'EUR' }] },
  accountId: 'rev', transactions: history, bills: [], categories: cats, accounts, payDay: 19
})
ok(p.rows[0].status === 'new' && p.rows[1].status === 'mirror', `a line filed as a transfer before claims the pair (${p.rows.map((r) => r.status)})`)
// with only one candidate, it still pairs as before
p = st.prepareImport({ parsed: { ...revStatement, rows: [revStatement.rows[0]] }, accountId: 'rev', transactions: boiSide, bills: [], categories: cats, accounts, payDay: 19 })
ok(p.rows[0].status === 'mirror', 'a lone same-amount row still pairs')

// --- 3. a bill ticked as paid late still matches the bank's row -------------
const ticked = [{ id: 'r1', type: 'expense', amount: 900, categoryId: 'rent', date: '2026-12-08', note: 'Rent', source: 'bill' }]
const boiRent = st.detectStatement('Date,Details,Debit,Credit,Balance\n20/11/2026,D/D LANDLORD,900.00,,100.00\n')
p = st.prepareImport({ parsed: boiRent, accountId: 'main', transactions: ticked, bills: [], categories: cats, accounts, payDay: 19 })
ok(p.rows[0].status === 'duplicate', `ticked 18 days after the bank took it, same pay period: already in (${p.rows[0].status})`)
const typed = [{ ...ticked[0], source: undefined }]
p = st.prepareImport({ parsed: boiRent, accountId: 'main', transactions: typed, bills: [], categories: cats, accounts, payDay: 19 })
ok(p.rows[0].status === 'new', 'a payment typed in by hand still needs to be within three days')
const nextPeriod = [{ ...ticked[0], date: '2026-12-20' }]
p = st.prepareImport({ parsed: boiRent, accountId: 'main', transactions: nextPeriod, bills: [], categories: cats, accounts, payDay: 19 })
ok(p.rows[0].status === 'new', "a bill row from the next pay period doesn't match")

// --- 4. Revolut PDF statements ----------------------------------------------
const lines = [
  'EUR Statement',
  'Revolut Bank UAB (Irish Branch)',
  'Account (Current Account) €10.00 €50.00 €45.00 €5.00',
  'Account transactions from November 1, 2026 to November 30, 2026',
  'Date Description Money out Money in Balance',
  'Nov 2, 2026 Corner Shop €8.50 €1.50',
  'To: Corner Shop, Dublin',
  'Card: 1234******0000',
  'Nov 3, 2026 Transfer from A FRIEND €45.00 €46.50',
  'Reference: Dinner',
  'Nov 4, 2026 Big Store €1,041.50 -€995.00',
  'Page 1 of 2',
  'Nov 5, 2026 Refund Big Store €1,000.00 €5.00',
  'Reverted from November 1, 2026 to November 30, 2026',
  'Nov 6, 2026 Cancelled €9.99 €9.99'
]
const r = st.detectPdfStatement(lines)
ok(r && r.bank === 'revolut' && r.rows.length === 4, `four rows, the reverted one left out (${r && r.rows.length})`)
ok(r.rows.map((x) => x.amount).join() === '-8.5,45,-1041.5,1000', `in or out from the balance moving (${r.rows.map((x) => x.amount)})`)
ok(r.rows[0].bankNote === 'Corner Shop · To: Corner Shop, Dublin' && r.rows[1].bankNote.endsWith('Reference: Dinner'), 'detail lines join their row; card lines are left out')
ok(r.from === '2026-11-02' && r.to === '2026-11-05' && r.endBalance.balance === 5 && r.endBalance.date === '2026-11-05', 'dates and closing balance')
ok(st.suggestAccount(r, accounts) === 'rev', 'goes to the Revolut account')
ok(st.parseRevolutLines(['Avant Money', 'Statement date']) === null, 'not a Revolut statement')

// --- 5. reminders use the date they're given ---------------------------------
ok(db.currentPeriodKey(19, '2026-11-20') === '2026-11' && db.currentPeriodKey(19, '2026-11-18') === '2026-10', 'pay period for a given date')

// --- 6. same price, different shop, a few days apart: two payments ----------
{
  const existing = [
    { id: 'sp', type: 'expense', amount: 9.99, categoryId: 'trips', date: '2026-11-24', note: 'Music', bankNote: 'POS24NOV MUSICCO P49A', accountId: 'main', source: 'import' },
    { id: 'old', type: 'expense', amount: 4.5, categoryId: 'trips', date: '2026-11-10', note: 'Coffee', accountId: 'main' }
  ]
  const parsed = {
    bank: 'boi', bankName: 'Bank of Ireland', product: 'current',
    rows: [
      { date: '2026-11-21', name: 'Filmsite', bankNote: 'POS21NOV FILMSITE.COM', amount: -9.99 },
      { date: '2026-11-24', name: 'Musicco P49a', bankNote: 'POS24NOV MUSICCO P49A', amount: -9.99 },
      { date: '2026-11-11', name: 'Coffee', bankNote: 'POSC10NOV COFFEE HSE', amount: -4.5 }
    ]
  }
  const res = st.prepareImport({ parsed, accountId: 'main', transactions: existing, bills: [], categories: cats, accounts, payDay: 19 })
  const s = res.rows.map((x) => x.status).join()
  ok(s === 'new,duplicate,duplicate', `other shop at the same price is new; same shop, or a row with no bank text, matches (${s})`)
}
ok(st.cleanBoiDetails('P2011US 35.16@0.91296', '2026-11-23').name === 'Card purchase (USD 35.16)' && st.cleanBoiDetails('P2011US 35.16@0.91296', '2026-11-23').date === '2026-11-20', 'BOI P-code foreign card purchase')
ok(st.cleanBoiDetails('NEPOSCHGUSD 000000.64', '2026-11-23').name === 'Non-euro transaction fee', 'BOI card fee line')

// --- 7. a card line still settling has no POS prefix -------------------------
{
  const c = st.cleanBoiDetails('24DEC Musicco P4AFA7', '2026-12-26')
  ok(c.date === '2026-12-24' && c.name === 'Musicco P4afa7', `BOI line without POS reads its date code (${c.date} ${c.name})`)
  ok(st.cleanBoiDetails('POS19DEC Revolut**000', '2026-12-21').name === 'Revolut top-up', 'BOI Revolut card top-up gets a plain name')
  const bills = [{ id: 'mu', name: 'Music', amount: 9.99, categoryId: 'trips', dueDay: 25, payments: { '2026-11': { paidDate: '2026-11-24', transactionId: 'sp' } } }]
  const existing = [{ id: 'sp', type: 'expense', amount: 9.99, categoryId: 'trips', date: '2026-11-24', note: 'Music', bankNote: 'POS24NOV MUSICCO P49A', accountId: 'main', source: 'bill' }]
  const parsed = { bank: 'boi', bankName: 'Bank of Ireland', product: 'current', rows: [{ date: '2026-12-24', name: 'Musicco P4afa7', bankNote: '24DEC MUSICCO P4AFA7', amount: -9.99 }] }
  const res = st.prepareImport({ parsed, accountId: 'main', transactions: existing, bills, categories: cats, accounts, payDay: 19 })
  ok(res.rows[0].billId === 'mu', 'the settling line still pays its bill')
}

// --- 8. one-off notes don't carry over to transfers or payments to people ----
{
  const existing = [
    { id: 'p1', type: 'expense', amount: 40, categoryId: 'trips', date: '2026-11-20', note: 'Hotel, my half', bankNote: 'Transfer to JANE DOE · Reference: Hotel', accountId: 'rev', source: 'import' },
    { id: 's1', type: 'expense', amount: 12, categoryId: 'taxis', date: '2026-11-21', note: 'Taxi home', bankNote: 'Cabco · To: Cabco, Dublin', accountId: 'rev', source: 'import' },
    { id: 'm1', type: 'expense', amount: 5, categoryId: 'transfers', transfer: true, counterAccountId: 'main', date: '2026-11-22', note: 'To savings (for the hotel)', bankNote: 'To EUR Pot', accountId: 'rev', source: 'import' }
  ]
  const parsed = {
    bank: 'revolut', bankName: 'Revolut', product: 'current',
    rows: [
      { date: '2026-12-10', name: 'Transfer to JANE DOE', bankNote: 'Transfer to JANE DOE · Reference: Concert tickets · To: JANE DOE', amount: -60 },
      { date: '2026-12-11', name: 'Cabco', bankNote: 'Cabco · To: Cabco, Dublin', amount: -15 },
      { date: '2026-12-12', name: 'To EUR Pot', bankNote: 'To EUR Pot', amount: -7 }
    ]
  }
  const res = st.prepareImport({ parsed, accountId: 'rev', transactions: existing, bills: [], categories: cats, accounts, payDay: 19 })
  const [p, sh, mv] = res.rows
  ok(p.note === 'Transfer to JANE DOE · Concert tickets', `a payment to a person keeps its own reference (${p.note})`)
  ok(sh.note === 'Taxi home' && sh.categoryId === 'taxis', `a shop still borrows its old note and category (${sh.note})`)
  ok(mv.note === 'To EUR Pot' && mv.transfer, `a transfer starts from the bank's words (${mv.note})`)
}

console.log(`importfixes: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
