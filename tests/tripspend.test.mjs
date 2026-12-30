// Trip spending to Tripsy: which payments are on a trip, what's sent (and what
// never is), the waiting count, the send itself, and a split keeping its trip.
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null },
  setItem(k, v) { this._m.set(k, String(v)) },
  removeItem(k) { this._m.delete(k) }
}
const db = await import('../src/db.js')
const ts = await import('../src/tripSpend.js')
let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL:', msg) } }

const trips = [
  { slug: 'sun', name: 'Sun', flag: '🏖️', start: '2027-03-12', end: '2027-03-29', currency: 'BRL' },
  { slug: 'snow', name: 'Snow', flag: '', start: '2027-03-28', end: '2027-04-02', currency: 'EUR' }
]
const cats = [
  { id: 'food', name: 'Eating out' },
  { id: 'move', name: 'Transfers', transfer: true },
  { id: 'reim', name: 'Work expenses', excludeFromTotals: true },
  { id: 'fun', name: 'Activities' }
]
const tx = (o) => ({ id: o.id, type: 'expense', amount: 10, categoryId: 'food', date: '2027-03-16', note: 'Secret note', accountId: 'acc1', ...o })

// --- which trip ----------------------------------------------------------------
ok(ts.tripsOn('2027-03-12', trips).map((t) => t.slug).join() === 'sun', 'first day counts')
ok(ts.tripsOn('2027-03-29', trips).map((t) => t.slug).join() === 'sun,snow', 'overlap lists both, earliest first')
ok(ts.tripsOn('2027-03-11', trips).length === 0, 'day before is not on the trip')
ok(ts.tripsOn('2027-04-03', trips).length === 0, 'day after the last is not on the trip')
ok(ts.tripFor(tx({ id: 'a' }), trips, cats)?.slug === 'sun', 'an expense on the dates follows the trip')
ok(ts.tripFor(tx({ id: 'b', trip: '' }), trips, cats) === null, 'taken off the trip')
ok(ts.tripFor(tx({ id: 'c', date: '2027-03-29', trip: 'snow' }), trips, cats)?.slug === 'snow', 'picked between two trips')
ok(ts.tripFor(tx({ id: 'c2', date: '2027-03-16', trip: 'snow' }), trips, cats)?.slug === 'sun', 'a pick outside that trip falls back to the dates')
ok(ts.tripFor(tx({ id: 'd', type: 'income' }), trips, cats) === null, 'income is never trip spending')
ok(ts.tripFor(tx({ id: 'e', transfer: true }), trips, cats) === null, 'a transfer is never trip spending')
ok(ts.tripFor(tx({ id: 'f', source: 'bill' }), trips, cats) === null, 'a bill payment is never trip spending')
ok(ts.tripFor(tx({ id: 'g', categoryId: 'reim' }), trips, cats) === null, 'a category kept out of totals is not trip spending')
ok(ts.tripFor(tx({ id: 'h', autoBalanceAccountId: 'pot' }), trips, cats) === null, 'a payment into a savings or debt card is not')
ok(ts.tripFor(tx({ id: 'i', date: '2027-05-01' }), trips, cats) === null, 'outside every trip')

// --- what's sent ---------------------------------------------------------------
const list = [
  tx({ id: 't2', date: '2027-03-17', amount: 14.1, fx: { currency: 'BRL', cents: 8600, rate: 6.1 } }),
  tx({ id: 't1', date: '2027-03-16', amount: 8.85, categoryId: 'fun' }),
  tx({ id: 't3', amount: 19.7, tripPrivate: true }),
  tx({ id: 't4', trip: '' }),
  tx({ id: 't5', type: 'income', amount: 50 })
]
const items = ts.spendItems('sun', list, trips, cats, 'EUR')
ok(items.length === 2, 'private, off trip and income are left out')
ok(items[0].id === 't1' && items[1].id === 't2', 'sorted by date')
ok(items[1].amount === 86 && items[1].currency === 'BRL' && items[1].eur === 14.1, 'the reais paid and the euro figure')
ok(items[0].amount === 8.85 && items[0].currency === 'EUR' && items[0].eur === 8.85, 'paid in euros')
ok(items[0].category === 'Activities', 'the category name')
const keys = [...new Set(items.flatMap((i) => Object.keys(i)))].sort().join()
ok(keys === 'amount,category,currency,date,eur,id', 'only the six fields: ' + keys)
ok(!JSON.stringify(items).includes('Secret note') && !JSON.stringify(items).includes('acc1'), 'no note, no account')
ok(ts.spendItems('sun', list, trips, cats, 'GBP')[0].eur === null, 'no euro figure when home is not euros')

// --- waiting and sending -------------------------------------------------------
ok(ts.waitingCount(items, undefined) === 2, 'nothing sent yet: both waiting')
ok(ts.pendingTrips(trips, list, cats, 'EUR', {}).map((p) => p.slug).join() === 'sun', 'a trip with nothing, never sent, is not sent')
const calls = []
const okFetch = async (url, opts) => { calls.push({ url, opts }); return { ok: true, status: 200 } }
let r = await ts.sendPending({ token: 'spend-key', trips, transactions: list, categories: cats, homeCode: 'EUR', sent: {}, fetchImpl: okFetch })
ok(r.count === 1 && !r.error, 'sent once')
ok(calls[0].url === ts.TRIPSY_SPEND_URL && calls[0].opts.method === 'POST', 'posted to the spend endpoint')
ok(calls[0].opts.headers.Authorization === 'Bearer spend-key', 'with the sending key')
const body = JSON.parse(calls[0].opts.body)
ok(body.version === 1 && body.slug === 'sun' && body.items.length === 2, 'the full list for the trip')
ok(ts.pendingTrips(trips, list, cats, 'EUR', r.sent).length === 0, 'nothing waiting after a send')

// an edit, then a delete
const edited = list.map((t) => (t.id === 't1' ? { ...t, amount: 9.5 } : t))
ok(ts.waitingCount(ts.spendItems('sun', edited, trips, cats, 'EUR'), r.sent.sun) === 1, 'an edit waits')
const deleted = list.filter((t) => t.id !== 't1' && t.id !== 't2')
ok(ts.waitingCount(ts.spendItems('sun', deleted, trips, cats, 'EUR'), r.sent.sun) === 2, 'deletes wait')
calls.length = 0
r = await ts.sendPending({ token: 'spend-key', trips, transactions: deleted, categories: cats, homeCode: 'EUR', sent: r.sent, fetchImpl: okFetch })
ok(r.count === 1 && JSON.parse(calls[0].opts.body).items.length === 0, 'an empty list is sent when the last one goes')
ok(ts.pendingTrips(trips, deleted, cats, 'EUR', r.sent).length === 0, 'and then nothing waits')

// failures keep the batch
const before = {}
r = await ts.sendPending({ token: 'bad', trips, transactions: list, categories: cats, homeCode: 'EUR', sent: before, fetchImpl: async () => ({ ok: false, status: 401 }) })
ok(r.error === 'auth' && r.count === 0 && !r.sent.sun, 'refused key: nothing marked sent')
r = await ts.sendPending({ token: 'k', trips, transactions: list, categories: cats, homeCode: 'EUR', sent: before, fetchImpl: async () => { throw new Error('offline') } })
ok(r.error === 'network' && !r.sent.sun, 'offline: kept for later')
r = await ts.sendPending({ token: 'k', trips, transactions: list, categories: cats, homeCode: 'EUR', sent: before, fetchImpl: async () => ({ ok: false, status: 500 }) })
ok(r.error === 'network' && !r.sent.sun, 'server error: kept for later')

// --- Gild's own summary --------------------------------------------------------
const sum = ts.tripSpendSummary(trips[0], list, trips, cats, '2027-03-16')
ok(sum.count === 3 && sum.privateCount === 1, 'private ones count in Gild')
ok(Math.abs(sum.total - 42.65) < 0.001, 'total in euros: ' + sum.total)
ok(sum.local === 86, 'reais total')
ok(sum.days === 5 && Math.abs(sum.perDay - 8.53) < 0.001, 'days so far and per day: ' + sum.days + ' ' + sum.perDay)
ok(sum.cats[0].categoryId === 'food', 'biggest category first')
ok(ts.tripSpendSummary(trips[0], list, trips, cats, '2027-04-20').days === 18, 'after the trip: all its days')

// --- stored on a transaction, and a split keeps it ------------------------------
const saved = await db.addTransaction({ type: 'expense', amount: 12, categoryId: 'food', date: '2027-03-16', trip: '', tripPrivate: false })
ok((await db.getTransactions()).find((t) => t.id === saved.id).trip === '', 'trip off is stored')
await db.updateTransaction(saved.id, { trip: undefined, tripPrivate: true })
const after = (await db.getTransactions()).find((t) => t.id === saved.id)
ok(after.trip === undefined && after.tripPrivate === true, 'back to following the dates, kept private')
const parts = await db.saveSplit(null, { type: 'expense', date: '2027-03-16', note: '', accountId: 'acc1', trip: 'sun', tripPrivate: true }, [
  { categoryId: 'food', amount: 5 },
  { categoryId: 'fun', amount: 7 }
])
ok(parts.length === 2 && parts.every((p) => p.trip === 'sun' && p.tripPrivate === true), 'every part of a split keeps the trip')

// --- home bills are never trip spending ----------------------------------------
{
  const home = [
    { id: 'food', name: 'Eating out' },
    { id: 'rent', name: 'Loyer' },
    { id: 'u1', name: 'Utilities' },
    { id: 's1', name: 'Streaming' },
    { id: 'c1', name: 'Credit Card' },
    { id: 'h1', name: 'Health' },
    { id: 'r2', name: 'Rent' },
    { id: 'x1', name: 'Credit Card', neverTrip: false },
    { id: 'x2', name: 'Souvenirs', neverTrip: true }
  ]
  ok(['rent', 'r2', 'u1', 's1', 'c1', 'h1'].every((id) => ts.neverOnTrip(home.find((c) => c.id === id))), 'rent, utilities, streaming, credit card and health start on, by id or by name')
  ok(!ts.neverOnTrip(home[0]), 'other categories start off')
  ok(!ts.neverOnTrip(home.find((c) => c.id === 'x1')), 'switched off stays off, even with a home name')
  ok(ts.neverOnTrip(home.find((c) => c.id === 'x2')), 'switched on works for any category')
  ok(!ts.canBeOnTrip(tx({ id: 'hb', categoryId: 'u1' }), home), 'a home bill is never trip spending')
  ok(ts.tripFor(tx({ id: 'hb2', categoryId: 'c1', trip: 'sun' }), trips, home) === null, 'not even when put on the trip by hand')

  const spent = [tx({ id: 'meal', categoryId: 'food' }), tx({ id: 'flat', categoryId: 'rent', amount: 900 }), tx({ id: 'tv', categoryId: 's1', amount: 13 })]
  const sum = ts.tripSpendSummary(trips[0], spent, trips, home, '2027-03-20')
  ok(sum.count === 1 && sum.total === 10, 'the trip summary leaves home bills out')
  ok(ts.spendItems('sun', spent, trips, home).map((i) => i.id).join() === 'meal', 'and so does the list that is sent')

  // What went out before the switch: the meal, the rent and the TV plan.
  const before = { sun: { sigs: Object.fromEntries(ts.spendItems('sun', spent, trips, [{ id: 'food', name: 'Eating out' }, { id: 'rent', name: 'Loyer', neverTrip: false }, { id: 's1', name: 'Streaming', neverTrip: false }]).map((i) => [i.id, JSON.stringify([i.date, i.amount, i.currency, i.eur, i.category])])), sentAt: 'x' } }
  ok(Object.keys(before.sun.sigs).length === 3, 'the old send had the home bills')
  const again = ts.pendingTrips(trips, spent, home, 'EUR', before)
  ok(again.length === 1 && again[0].slug === 'sun' && again[0].waiting === 2 && again[0].items.length === 1, 'the trip is sent again without them')
  const posts = []
  const res = await ts.sendPending({ token: 'k', trips, transactions: spent, categories: home, homeCode: 'EUR', sent: before, fetchImpl: async (url, opts) => { posts.push(JSON.parse(opts.body)); return { ok: true, status: 200 } } })
  ok(posts.length === 1 && posts[0].items.map((i) => i.id).join() === 'meal', 'the resend carries the whole list, home bills gone')
  ok(ts.pendingTrips(trips, spent, home, 'EUR', res.sent).length === 0, 'and nothing waits after it')
}

// --- device only ---------------------------------------------------------------
ts.setSpendToken('spend-key')
ts.setSendingOn(true)
ts.saveSent({ sun: { sigs: {}, sentAt: 'x' } })
const backup = JSON.stringify(await db.exportBackup())
ok(!backup.includes('spend-key') && !backup.includes('ft_tripsy_sent') && !backup.includes('ft_tripsy_send'), 'the sending key and state never go in a backup')
const { SYNCED_KEYS } = await import('../src/cloud/sync.js').catch(() => ({ SYNCED_KEYS: null }))
if (SYNCED_KEYS) ok(![...SYNCED_KEYS].some((k) => String(k).startsWith('ft_tripsy')), 'and never sync')

console.log(`tripspend: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
