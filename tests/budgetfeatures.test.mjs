// Budget features: subscription price rises and new repeat charges, bills in
// the next 7 days, net worth by pay period (owed to you left out), top shops
// against last period, and payoff dates for debts. Made up data only.
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null },
  setItem(k, v) { this._m.set(k, String(v)) },
  removeItem(k) { this._m.delete(k) }
}
const db = await import('../src/db.js')
let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL:', msg) } }

let n = 0
const tx = (date, amount, note, categoryId = 'streaming', extra = {}) => ({ id: `t${n++}`, type: 'expense', date, amount, note, categoryId, ...extra })
const cats = [
  { id: 'streaming', name: 'Streaming', kind: 'expense' },
  { id: 'food', name: 'Food', kind: 'expense' },
  { id: 'salary', name: 'Salary', kind: 'income' },
  { id: 'transfers', name: 'Transfers', kind: 'expense', transfer: true }
]

// --- subscriptions: a price rise joins up, a new one is news -----------------
const TODAY = '2026-12-30'
const subTx = [
  // six times at 2.99, then 3.99: over 12%, so it used to split in two
  ...['2026-06-22', '2026-07-22', '2026-08-22', '2026-09-22', '2026-10-22', '2026-11-22'].map((d) => tx(d, 2.99, 'Cloud Box')),
  tx('2026-12-22', 3.99, 'Cloud Box'),
  // new since October
  tx('2026-10-09', 1.99, 'Photo Vault'), tx('2026-11-09', 1.99, 'Photo Vault'), tx('2026-12-09', 1.99, 'Photo Vault'),
  // a foreign currency charge that wobbles a little every month
  tx('2026-09-03', 10.12, 'Sky Notes'), tx('2026-10-03', 10.31, 'Sky Notes'), tx('2026-11-03', 10.05, 'Sky Notes'), tx('2026-12-03', 10.44, 'Sky Notes'),
  // stopped in August, a different price months later is not a rise
  tx('2026-06-01', 30, 'Fit Club'), tx('2026-07-01', 30, 'Fit Club'), tx('2026-08-01', 30, 'Fit Club'), tx('2026-12-01', 45, 'Fit Club')
]
const subs = db.findSubscriptions(subTx, [], TODAY, cats)
const cloud = subs.find((s) => s.merchant === 'cloud')
ok(cloud && cloud.amount === 3.99 && cloud.count === 7, `a price rise over 12% stays one subscription (${cloud?.amount}, ${cloud?.count})`)
ok(cloud?.prevAmount === 2.99 && cloud?.oldCount === 6 && cloud?.changedOn === '2026-12-22', 'it knows the old price, how long it held and when it changed')
ok(cloud?.status === 'active', 'still active after the rise')
ok(!subs.some((s) => s.merchant === 'fit' && s.amount === 45), 'a charge months after a stop does not join up')

const since = subTx.map((t) => t.date).sort()[0]
let news = db.subscriptionNews(subs, { today: TODAY, since })
ok(news.length === 2, `two cards (${news.map((x) => x.kind + ':' + x.sub.merchant).join(', ')})`)
ok(news[0]?.kind === 'up' && news[0].sub.merchant === 'cloud', 'the rise comes first')
ok(news[1]?.kind === 'new' && news[1].sub.merchant === 'photo', 'the new one second')
ok(!news.some((x) => x.sub.merchant === 'sky'), 'a small wobble every month is not news')
news = db.subscriptionNews(subs, { today: TODAY, since, seen: ['cloud|up|399'] })
ok(news.length === 1 && news[0].kind === 'new', 'Got it clears that card')
ok(db.subscriptionNews(subs, { today: TODAY, since: '2026-10-09' }).every((x) => x.kind !== 'new'), 'no history before it: nothing reads as new')
ok(db.subscriptionNews(subs, { today: '2027-03-01', since }).every((x) => x.kind !== 'up'), 'a rise stops being news after 60 days')
ok(db.isHiddenSubscription(cloud, ['cloud|299']), 'hidden at the old price stays hidden')
ok(db.subscriptionNews(subs, { today: TODAY, since, hidden: ['cloud|299'] }).every((x) => x.sub.merchant !== 'cloud'), 'no card for a hidden one')
const billed = db.findSubscriptions(subTx, [{ id: 'b1', name: 'Photo Vault', amount: 1.99, dueDay: 9, payments: {} }], TODAY, cats)
ok(db.subscriptionNews(billed, { today: TODAY, since }).every((x) => x.kind !== 'new'), 'already a bill: not news')
await db.markSubNewsSeen('cloud|up|399')
ok((await db.getSubNewsSeen()).includes('cloud|up|399'), 'seen list is stored')

// two plans from one shop that overlap never join
const plans = db.findSubscriptions(
  [
    tx('2026-08-12', 0.99, 'App Store'), tx('2026-09-11', 0.99, 'App Store'), tx('2026-10-12', 0.99, 'App Store'),
    tx('2026-08-29', 9.99, 'App Store'), tx('2026-09-29', 9.99, 'App Store'), tx('2026-10-29', 9.99, 'App Store')
  ],
  [],
  '2026-11-05',
  cats
)
ok(plans.length === 2 && plans.every((s) => s.prevCents == null), 'two overlapping plans stay two, with no price change')

// --- bills in the next 7 days ------------------------------------------------
const PD = 19 // the period 2026-10 runs 19 Oct to 18 Nov
const bills = [
  { id: 'rent', name: 'Rent', amount: 1100, dueDay: 3, payments: {} },
  { id: 'gym', name: 'Gym', amount: 45, dueDay: 5, payments: { '2026-10': { paidDate: '2026-11-01' } } },
  { id: 'elec', name: 'Electric', amount: 90, dueDay: 8, payments: {} },
  { id: 'late', name: 'Phone', amount: 20, dueDay: 1, payments: {} },
  { id: 'far', name: 'Insurance', amount: 60, dueDay: 9, payments: {} },
  { id: 'fresh', name: 'Music', amount: 10, dueDay: 4, startPeriod: '2026-11', payments: {} }
]
let week = db.upcomingBills({ bills, payDay: PD, today: '2026-11-02' })
ok(week.map((w) => w.bill.id).join() === 'rent,elec', `unpaid bills in the next 7 days, soonest first (${week.map((w) => w.bill.id)})`)
ok(week[0]?.date === '2026-11-03' && week[1]?.date === '2026-11-08', 'with their dates')
week = db.upcomingBills({ bills: [{ id: 'x', name: 'Water', amount: 30, dueDay: 20, payments: {} }], payDay: PD, today: '2026-11-15' })
ok(week.length === 1 && week[0].date === '2026-11-20' && week[0].periodKey === '2026-11', 'a bill early in the next period counts')
ok(db.upcomingBills({ bills: [], payDay: PD, today: '2026-11-02' }).length === 0, 'nothing due: empty')

// --- net worth ---------------------------------------------------------------
const accounts = [
  { id: 'main', name: 'Current', primary: true, anchor: { enabled: true, openingValue: 1000, openingDate: '2026-12-01' } },
  { id: 'cardacct', name: 'Card', role: 'card', anchor: { enabled: true, openingValue: -800, openingDate: '2026-11-01' } }
]
const nwTx = [
  tx('2026-11-20', 200, 'Big Grocer', 'food', { accountId: 'main' }),
  { id: 'inc', type: 'income', date: '2026-12-05', amount: 500, note: 'Pay', categoryId: 'salary', accountId: 'main' }
]
const balances = [
  { id: 'pot', name: 'Pot', type: 'savings', entries: [{ date: '2026-09-01', value: 300 }, { date: '2026-12-01', value: 600 }] },
  { id: 'card', name: 'Card', type: 'debt', entries: [{ date: '2026-08-01', value: 1000 }, { date: '2026-11-01', value: 800 }] },
  { id: 'mum', name: 'Lent', type: 'owed', entries: [{ date: '2026-05-01', value: 150 }] }
]
const nw = db.netWorthHistory({ accounts, transactions: nwTx, balances, bills: [], payDay: PD, today: TODAY })
const last = nw[nw.length - 1]
ok(last?.now && last.net === 1300 && last.accounts === 1500 && last.savings === 600 && last.debts === 800, `now: 1500 + 600 − 800 (${JSON.stringify(last)})`)
ok(nw[0]?.periodKey === '2026-07' && nw[0].net === 200, `the first period with data: 1200 − 1000 (${JSON.stringify(nw[0])})`)
ok(nw.find((p) => p.periodKey === '2026-10')?.net === 700, 'an earlier account figure comes back through the rows since')
ok(!nw.some((p) => p.net === last.net + 150), 'owed to you is not counted')
ok(db.netWorthHistory({ accounts: [], transactions: [], balances: [], bills: [], payDay: PD, today: TODAY }).length === 0, 'no data: no points')

// --- top shops ----------------------------------------------------------------
const shopTx = [
  tx('2026-11-25', 50, 'TESCO STORES 3456', 'food'),
  tx('2026-12-02', 30, 'Tesco', 'food'),
  { id: 'ref', type: 'income', date: '2026-12-04', amount: 10, note: 'Tesco', categoryId: 'food' },
  tx('2026-11-01', 60, 'Tesco', 'food'),
  tx('2026-11-21', 5, 'Corner Cafe', 'food'), tx('2026-11-28', 5, 'Corner Cafe', 'food'), tx('2026-12-05', 5, 'Corner Cafe', 'food'),
  tx('2026-11-22', 40, 'Fuel Stop', 'food'), tx('2026-11-02', 80, 'Fuel Stop', 'food'),
  tx('2026-11-24', 500, 'Savings pot', 'transfers', { transfer: true }),
  tx('2026-11-26', 900, 'Landlord', 'food', { id: 'rentpay' }),
  { id: 'pay', type: 'income', date: '2026-11-20', amount: 2000, note: 'Acme Payroll', categoryId: 'salary' }
]
const shopBills = [{ id: 'r', name: 'Rent', amount: 900, dueDay: 26, payments: { '2026-11': { transactionId: 'rentpay' } } }]
const shops = db.topShops({ transactions: shopTx, bills: shopBills, categories: cats, periodKey: '2026-11', payDay: PD })
ok(shops.map((s) => s.key).join() === 'tesco,fuel,corner', `biggest first, transfers, bills and pay left out (${shops.map((s) => s.key)})`)
ok(shops[0].amount === 70 && shops[0].count === 2 && shops[0].change === 10, `store numbers merge and a refund comes off (${JSON.stringify(shops[0])})`)
ok(shops[0].name === 'TESCO STORES' || shops[0].name === 'Tesco', 'a readable name')
ok(shops[1].change === -40, 'a drop against last period')
ok(shops[2].isNew && shops[2].change == null && shops[2].count === 3, 'new this period')

// --- payoff dates -------------------------------------------------------------
const debt = { id: 'd1', name: 'Card', type: 'debt', entries: [{ date: '2026-11-01', value: 1240 }], goal: { target: 0, by: '2027-09-30', startValue: 2000, setOn: '2026-11-01' } }
const cardBill = { id: 'cp', name: 'Card payment', amount: 150, balanceAccountId: 'd1', dueDay: 25, payments: {} }
let g = db.goalProgress(debt, [cardBill], PD, TODAY)
ok(g.payoffDate === '2027-08-25', `nine payments of 150, the last on 25 Aug (${g.payoffDate})`)
g = db.goalProgress(debt, [{ ...cardBill, payments: { '2026-12': { paidDate: '2026-12-25' } } }], PD, TODAY)
ok(g.payoffDate === '2027-09-25', `this period's paid already, so it ends a month later (${g.payoffDate})`)
ok(db.goalProgress(debt, [], PD, TODAY).payoffDate === null, 'no linked bill: no date')

const store = (values) => ({ id: 's', name: 'Store card', type: 'debt', entries: values.map(([date, value]) => ({ date, value })) })
let p = db.debtPayoff(store([['2027-01-01', 1000], ['2027-02-01', 920], ['2027-02-15', 950], ['2027-03-01', 870], ['2027-04-01', 790]]), '2027-04-05')
ok(p && p.usual === 80 && p.payments === 10 && p.date === '2028-02-01', `monthly 80 off 790: ten more, Feb 2028 (${JSON.stringify(p)})`)
ok(db.debtPayoff(store([['2027-01-01', 1000], ['2027-02-01', 900], ['2027-02-15', 1100], ['2027-03-01', 1000], ['2027-03-15', 1200], ['2027-04-01', 1100]]), '2027-04-05') === null, 'a growing debt shows nothing')
ok(db.debtPayoff(store([['2027-01-01', 1000], ['2027-02-01', 920], ['2027-03-01', 840]]), '2027-03-05') === null, 'two payments is not enough')
ok(db.debtPayoff({ ...store([['2027-01-01', 0]]) }, '2027-03-05') === null, 'nothing owed: nothing to say')
ok(db.debtPayoff({ ...store([['2027-01-01', 500], ['2027-02-01', 400], ['2027-03-01', 300], ['2027-04-01', 200]]), type: 'savings' }, '2027-04-05') === null, 'savings never get a payoff date')

console.log(`budget features: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
