// The figures handed to the iPhone widgets.
const store = new Map()
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), key: () => null, length: 0 }
const { topBudgets, widgetSummary, widgetFiguresHidden, setWidgetFiguresHidden, updateWidgets } = await import('../src/widgets.js')
let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL:', msg) } }

const cats = [
  { name: 'Groceries', spent: 214, monthlyBudget: 400, effectiveBudget: 400 },
  { name: 'Eating out', spent: 183, monthlyBudget: 200, effectiveBudget: 200 },
  { name: 'Health', spent: 96, monthlyBudget: 80, effectiveBudget: 80 },
  { name: 'Rent', spent: 1200, monthlyBudget: null, effectiveBudget: null },
  { name: 'Fun', spent: 10, monthlyBudget: 100, effectiveBudget: 150 },
  { name: 'Zero', spent: 0, monthlyBudget: 0, effectiveBudget: 0 }
]
const top = topBudgets(cats)
ok(top.map((b) => b.name).join() === 'Health,Eating out,Groceries', 'the three nearest their limit, past it first')
ok(top[0].spent === 96 && top[0].budget === 80, 'spent and budget go across')
ok(topBudgets(cats, 5).find((b) => b.name === 'Fun').budget === 150, "this period's budget (with any change for it) is the one shown")
ok(!topBudgets(cats, 10).some((b) => b.name === 'Rent' || b.name === 'Zero'), 'no budget, no bar')
ok(topBudgets([]).length === 0 && topBudgets(null).length === 0, 'none')

const start = new Date(Date.UTC(2026, 11, 25))
const end = new Date(Date.UTC(2027, 0, 24))
const s = widgetSummary({ left: 412.456, start, end, byCategory: cats, currency: 'EUR', language: 'en' })
ok(s.left === 412.46, 'what is left, to the cent')
ok(s.periodStart === '2026-12-25' && s.periodEnd === '2027-01-24', 'the period as plain dates')
ok(s.currency === 'EUR' && typeof s.locale === 'string' && s.locale.length >= 2, 'currency and locale for formatting')
ok(s.budgets.length === 3, 'three budgets')
ok(s.hideWhenLocked === false, 'figures show unless asked')
ok(s.labels.left === 'Left' && s.labels.aDay === '{amount} a day' && s.labels.days === '{n} days', 'labels in the app language')
const fr = widgetSummary({ left: 1, start, end, byCategory: [], currency: 'EUR', language: 'fr' })
ok(fr.labels.left === 'Reste' && fr.labels.aDay.includes('{amount}'), 'French labels')
ok(widgetSummary({ left: 1, start, end, byCategory: [], currency: { code: 'BRL', symbol: 'R$' }, language: 'en' }).currency === 'BRL', 'the currency as the app stores it ({ code, symbol }) goes as its code')
ok(!JSON.stringify(s).match(/transactions|merchant|note/i), 'only totals, no transactions')
ok(widgetSummary({ left: -50, start, end, byCategory: [], currency: 'EUR', language: 'en', hidden: true }).hideWhenLocked === true, 'the Security switch goes across')

ok(widgetFiguresHidden() === false, 'off to begin with')
setWidgetFiguresHidden(true)
ok(widgetFiguresHidden() === true && store.get('ft_widget_private') === 'true', 'kept on the device')
setWidgetFiguresHidden(false)
ok(widgetFiguresHidden() === false && !store.has('ft_widget_private'), 'and turned off again')

updateWidgets(s) // the website: nothing happens, nothing throws
ok(true, 'no widgets outside the iPhone app')

console.log(`widgets: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
