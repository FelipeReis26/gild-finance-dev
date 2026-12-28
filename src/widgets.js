// The figures for the iPhone widgets (Home Screen and Lock Screen, see
// ios/App/GildWidget). The dashboard hands them over each time it works out
// the current period, so a widget shows the same as the dial. Only totals
// go: what's left, the period's dates and the three budgets nearest their
// limit. Nothing is sent anywhere; it's a file on the phone.
import { isNativeApp } from './deviceStore.js'
import { t, localeFor } from './i18n.js'

const PRIVATE_KEY = 'ft_widget_private'
let plugin = null
let lastSent = ''

// Hide the figures while the phone is locked (a switch in Security).
export function widgetFiguresHidden() {
  return localStorage.getItem(PRIVATE_KEY) === 'true'
}

export function setWidgetFiguresHidden(on) {
  if (on) localStorage.setItem(PRIVATE_KEY, 'true')
  else localStorage.removeItem(PRIVATE_KEY)
  lastSent = '' // the next dashboard update goes out even if the figures didn't change
}

// Budgets with a limit, the ones closest to it (or past it) first.
export function topBudgets(byCategory, count = 3) {
  return (byCategory || [])
    .map((c) => ({ name: c.name, spent: Number(c.spent) || 0, budget: Number(c.effectiveBudget ?? c.monthlyBudget) }))
    .filter((c) => c.budget > 0)
    .sort((a, b) => b.spent / b.budget - a.spent / a.budget || b.budget - a.budget)
    .slice(0, count)
}

const isoDay = (d) => d.toISOString().slice(0, 10)

// start and end are the period's bounds as periodBounds gives them (UTC
// midnights); end is the last day of the period.
export function widgetSummary({ left, start, end, byCategory, currency, language, hidden = false }) {
  return {
    v: 1,
    left: Math.round((Number(left) || 0) * 100) / 100,
    // the app keeps { code, symbol }; the widget formats with the code
    currency: String((currency && typeof currency === 'object' ? currency.code : currency) || 'EUR'),
    locale: localeFor(language),
    periodStart: isoDay(start),
    periodEnd: isoDay(end),
    budgets: topBudgets(byCategory),
    hideWhenLocked: Boolean(hidden),
    labels: {
      left: t(language, 'widgetLeft'),
      over: t(language, 'widgetOver'),
      days: t(language, 'widgetDays'),
      day: t(language, 'widgetDay'),
      daysShort: t(language, 'widgetDaysShort'),
      aDay: t(language, 'widgetADay'),
      leftLine: t(language, 'widgetLeftLine'),
      overLine: t(language, 'widgetOverLine'),
      noBudgets: t(language, 'widgetNoBudgets'),
      until: t(language, 'widgetUntil')
    }
  }
}

async function call(method, args) {
  if (!plugin) {
    const { registerPlugin } = await import('@capacitor/core')
    plugin = registerPlugin('Widgets')
  }
  return plugin[method](args)
}

// Sends the summary when it differs from the last one sent. iPhone app only.
export function updateWidgets(summary) {
  if (!isNativeApp) return
  const json = JSON.stringify(summary)
  if (json === lastSent) return
  lastSent = json
  // fails quietly when there's no widget extension or App Group yet
  call('save', { json }).catch(() => {})
}

// true once the app is signed with the App Group the widgets read from
export async function widgetsAvailable() {
  if (!isNativeApp) return false
  try {
    return Boolean((await call('status'))?.available)
  } catch {
    return false
  }
}

export function clearWidgets() {
  lastSent = ''
  if (isNativeApp) call('clear').catch(() => {})
}
