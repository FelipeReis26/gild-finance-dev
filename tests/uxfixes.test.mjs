// UX fixes after the data-safety pass: search also matches category and
// amount, new bills start in the period they're added, the plan keeps its
// typed income, and picking a language doesn't end onboarding. Made-up data.
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null },
  setItem(k, v) { this._m.set(k, String(v)) },
  removeItem(k) { this._m.delete(k) }
}
const db = await import('../src/db.js')
const { matchesSearch } = await import('../src/search.js')
let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL:', msg) } }

// --- onboarding: a saved language alone is still a first run ----------------
ok(await db.isFirstRun(), 'empty storage is a first run')
await db.setLanguage('fr')
ok(await db.isFirstRun(), 'still a first run after picking a language')

// --- search ---------------------------------------------------------------
const cats = [{ id: 'food', name: 'Food' }, { id: 'travel', name: 'Travel' }]
const rows = [
  { id: 1, amount: 40, categoryId: 'food', note: 'Tesco' },
  { id: 2, amount: 40.99, categoryId: 'travel', note: 'Train' },
  { id: 3, amount: 140, categoryId: 'food', note: '' },
  { id: 4, amount: 12.5, categoryId: 'travel', note: 'Bus 40' },
  { id: 5, amount: 1205.38, categoryId: 'food', note: '' }
]
const find = (q, lang = 'en') => rows.filter(matchesSearch(q, cats, lang)).map((r) => r.id)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
ok(same(find('tesco'), [1]), 'note still matches, any case')
ok(same(find('trav'), [2, 4]), 'category name matches')
ok(same(find('40'), [1, 2, 4]), '"40" finds 40.00, 40.99 and a note with 40, not 140')
ok(same(find('40,99'), [2]), 'cents typed with a comma match exactly')
ok(same(find('€12.50'), [4]), 'a currency sign is ignored')
ok(same(find('1,205.38'), [5]), 'thousands separators read as one number')
ok(same(find('12,5', 'fr'), [4]), 'French decimal comma')
ok(same(find('zzz'), []), 'no match is empty')

// --- bills start in the period they're added ----------------------------
await db.setPayDay(19)
const bill = await db.addBill({ name: 'Gym', amount: 30, categoryId: 'food', dueDay: 5 })
const raw = JSON.parse(localStorage.getItem('ft_bills')).find((b) => b.id === bill.id)
const now = db.currentPeriodKey(await db.getPayDay())
ok(raw.startPeriod === now, `new bill starts this period (${raw.startPeriod} vs ${now})`)
ok(raw.startPeriod > '2000-01', 'startPeriod is a real period key')

// --- the plan keeps the income typed into it ---------------------------
await db.setPlanState(now, 'saved', { income: 2500 })
const plan = await db.getPlanState(now)
ok(plan.status === 'saved' && plan.income === 2500, 'saved plan keeps its income')
await db.setPlanState(now, 'saved', { status: 'oops' })
ok((await db.getPlanState(now)).status === 'saved', 'extra fields cannot overwrite the status')

ok(!(await db.isFirstRun()), 'not a first run once real data exists')

// --- money: a real minus sign that stays with its figure ------------------
const { formatMoney, parseAmount } = await import('../src/i18n.js')
const eur = { code: 'EUR', symbol: '€' }
const neg = formatMoney('en', eur, -14517.44, { decimals: 2 })
ok(neg.startsWith('\u2212\u2060') && !neg.includes('-'), 'negative amounts use a joined minus sign')
ok(parseAmount(neg, 'en') === -14517.44, 'a formatted negative reads back')
ok(parseAmount(formatMoney('fr', eur, -12.5, { decimals: 2 }), 'fr') === -12.5, 'a French negative reads back')
ok(formatMoney('en', eur, 12.5, { decimals: 2 }) === '€12.50', 'positive amounts are unchanged')

console.log(`uxfixes: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
