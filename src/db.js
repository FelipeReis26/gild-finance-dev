// Data layer. Every function is async so the storage backend can be
// swapped for @capacitor-community/sqlite later without touching
// any screen code.
//
// Money is stored internally as integer cents (e.g. 1099 = €10.99),
// never as a float, so repeated summing across many transactions
// can't drift the way decimal floating-point addition can. Every
// exported function still accepts and returns plain decimal amounts
// (9.99, not 999) — the cents conversion happens at the read/write
// boundary inside this file, so nothing outside db.js needs to know
// about it or change.

import { localeFor } from './i18n.js'
import { cleanFx } from './fx.js'

const KEYS = {
  transactions: 'ft_transactions',
  categories: 'ft_categories',
  bills: 'ft_bills',
  currency: 'ft_currency',
  balances: 'ft_balances',
  language: 'ft_language',
  passcode: 'ft_passcode',
  payDay: 'ft_payday',
  onboarded: 'ft_onboarded',
  merchantMap: 'ft_merchant_map',
  shopRules: 'ft_shop_rules',
  cash: 'ft_cash',
  accounts: 'ft_accounts',
  a2hsDismissed: 'ft_a2hs_dismissed',
  hiddenSubscriptions: 'ft_hidden_subscriptions',
  notBills: 'ft_not_bills',
  subNewsSeen: 'ft_sub_news_seen',
  reminders: 'ft_reminders',
  plans: 'ft_plans',
  tripsy: 'ft_tripsy',
  periodLimits: 'ft_period_limits',
  applePay: 'ft_applepay',
  applePaySettings: 'ft_applepay_settings',
  schemaVersion: 'ft_schema_version'
}

const SCHEMA_VERSION = 2
const APP_VERSION = '2.14.0'

function load(key, fallback) {
  const raw = localStorage.getItem(key)
  if (!raw) return fallback
  try {
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

function save(key, value) {
  localStorage.setItem(key, JSON.stringify(value))
}

function toCents(value) {
  const n = typeof value === 'number' ? value : parseFloat(value)
  if (Number.isNaN(n)) return 0
  return Math.round(n * 100)
}

function fromCents(cents) {
  if (cents == null) return cents
  return Math.round(cents) / 100
}

// Every amount stored, wherever it lives, for telling decimals from cents.
function storedMoney() {
  const out = []
  const add = (v) => {
    if (typeof v === 'number') out.push(v)
  }
  const list = (key) => {
    const v = load(key, null)
    return Array.isArray(v) ? v : []
  }
  for (const t of list(KEYS.transactions)) add(t?.amount)
  for (const c of list(KEYS.categories)) add(c?.monthlyBudget)
  for (const b of list(KEYS.bills)) add(b?.amount)
  for (const a of list(KEYS.balances)) for (const e of Array.isArray(a?.entries) ? a.entries : []) add(e?.value)
  return out
}

// Which money format is stored. The flag says so when it's there. When it
// isn't, the data has to say (2.13.2): cents are always whole numbers, so any
// amount with a fraction is the old decimal format. Data that's all whole
// numbers can't be told apart for certain, and it's read as cents, because
// multiplying cents by 100 is the mistake that damages data. Data coming down
// from the account arrives without the flag (it isn't synced), and before
// 2.13.2 a first sign in on a phone browser multiplied all of it by 100.
function storedSchemaVersion() {
  const flag = localStorage.getItem(KEYS.schemaVersion)
  if (flag != null) return parseInt(flag, 10) || 1
  const money = storedMoney()
  if (money.some((v) => !Number.isInteger(v))) return 1
  if (money.length) {
    // eslint-disable-next-line no-console
    console.warn('Gild: no money format flag and every amount is whole, so it was read as cents')
  }
  localStorage.setItem(KEYS.schemaVersion, String(SCHEMA_VERSION))
  return SCHEMA_VERSION
}

// One-time migration from decimal-float money storage (schema 1, every
// deploy before this one) to integer cents (schema 2). Runs once, the
// moment this module is first loaded, before any exported function can
// touch storage. Idempotent — does nothing once the version flag is set.
function migrateMoneyToCentsIfNeeded() {
  const currentVersion = storedSchemaVersion()
  if (currentVersion >= SCHEMA_VERSION) return

  const txs = load(KEYS.transactions, null)
  let txSumBefore = 0
  if (txs) {
    txSumBefore = txs.reduce((sum, t) => sum + (typeof t.amount === 'number' ? t.amount : 0), 0)
    txs.forEach((t) => {
      if (typeof t.amount === 'number') t.amount = toCents(t.amount)
    })
    save(KEYS.transactions, txs)
  }

  const cats = load(KEYS.categories, null)
  if (cats) {
    cats.forEach((c) => {
      if (typeof c.monthlyBudget === 'number') c.monthlyBudget = toCents(c.monthlyBudget)
    })
    save(KEYS.categories, cats)
  }

  const bills = load(KEYS.bills, null)
  if (bills) {
    bills.forEach((b) => {
      if (typeof b.amount === 'number') b.amount = toCents(b.amount)
    })
    save(KEYS.bills, bills)
  }

  const balances = load(KEYS.balances, null)
  if (balances) {
    balances.forEach((a) => {
      (a.entries || []).forEach((e) => {
        if (typeof e.value === 'number') e.value = toCents(e.value)
      })
    })
    save(KEYS.balances, balances)
  }

  localStorage.setItem(KEYS.schemaVersion, String(SCHEMA_VERSION))

  // Verify: the migrated cents total, converted back to decimal, should
  // match the original decimal total to within a rounding tolerance of
  // half a cent per record. If not, something about this migration is
  // wrong — logged so it's visible in the console rather than silently
  // corrupting figures.
  if (txs && txs.length) {
    const txSumAfter = txs.reduce((sum, t) => sum + t.amount, 0) / 100
    const tolerance = 0.005 * txs.length
    if (Math.abs(txSumAfter - txSumBefore) > tolerance) {
      // eslint-disable-next-line no-console
      console.error(
        'Money migration total mismatch — before:',
        txSumBefore,
        'after:',
        txSumAfter
      )
    }
  }
}

migrateMoneyToCentsIfNeeded()

function todayLocal() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function currentMonthLocal() {
  return todayLocal().slice(0, 7)
}

// Pure integer arithmetic month shifting, mirroring the fix already
// applied on the frontend, so bill dates and trend lookups can't be
// thrown off by timezone conversion either.
function shiftMonthPrefix(monthPrefix, delta) {
  let [y, m] = monthPrefix.split('-').map(Number)
  m += delta
  while (m > 12) {
    m -= 12
    y += 1
  }
  while (m < 1) {
    m += 12
    y -= 1
  }
  return `${y}-${String(m).padStart(2, '0')}`
}

function daysInMonth(monthPrefix) {
  const [y, m] = monthPrefix.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}

export function clampDueDay(dueDay, monthPrefix) {
  return Math.min(dueDay, daysInMonth(monthPrefix))
}

export function todayLocalDate() {
  return todayLocal()
}

// Pay periods: instead of a plain calendar month, a "period" can start
// on any day of the month (the person's payday) and run to the day
// before that same day next month. Everything below works in pure
// UTC-constructed dates so it's immune to the local timezone pitfalls
// that caused an earlier bug — never mixed with local Date getters.
// Newest first. Dates are ISO strings, which sort correctly as text, so
// there's no need to build two Date objects per comparison.
function byDateDesc(a, b) {
  return a < b ? 1 : a > b ? -1 : 0
}

function utcDate(y, m, d) {
  return new Date(Date.UTC(y, m - 1, d))
}

// Banks typically settle a salary on the nearest working day before a
// payday that falls on a weekend, rather than the weekend date itself.
// Saturday shifts back one day, Sunday shifts back two, landing on the
// preceding Friday (possibly rolling into the previous month, which
// plain millisecond subtraction on a UTC Date handles correctly).
function adjustToWorkingDay(date) {
  const dow = date.getUTCDay() // 0 = Sunday, 6 = Saturday
  if (dow === 6) return new Date(date.getTime() - 86400000)
  if (dow === 0) return new Date(date.getTime() - 2 * 86400000)
  return date
}

// Pay rules. A rule is one of:
//   { type: 'day', day: 1-31 }          — a fixed day of the month (day <= 1
//                                         is the plain-calendar-months sentinel)
//   { type: 'lastWeekday', weekday: 0-6 } — e.g. the last Friday of the month
//   { type: 'lastWorkingDay' }           — the last Mon–Fri of the month
// Older installs stored a bare integer; normalization converts it on read,
// so nothing existing breaks and every helper below accepts either form.
export function normalizePayRule(raw) {
  if (raw && typeof raw === 'object') {
    if (raw.type === 'lastWeekday' && Number.isInteger(raw.weekday) && raw.weekday >= 0 && raw.weekday <= 6) {
      return { type: 'lastWeekday', weekday: raw.weekday }
    }
    if (raw.type === 'lastWorkingDay') return { type: 'lastWorkingDay' }
    if (raw.type === 'day') {
      const day = Math.min(31, Math.max(1, parseInt(raw.day, 10) || 1))
      return { type: 'day', day }
    }
    return { type: 'day', day: 1 }
  }
  const n = parseInt(raw, 10)
  return { type: 'day', day: Number.isNaN(n) ? 1 : Math.min(31, Math.max(1, n)) }
}

export function isCalendarRule(rule) {
  const r = normalizePayRule(rule)
  return r.type === 'day' && r.day <= 1
}

// The actual date a given month's payday lands on. Fixed-day rules are
// weekend-adjusted backward (a salary due on a weekend settles the Friday
// before); the day <= 1 sentinel is deliberately left unadjusted — the 1st
// of the month should never shift just because a plain calendar-month user
// happens to have a weekend at the start of a month. Weekday rules land on
// their weekday by construction and need no adjustment.
function actualPayDate(y, m, rule) {
  const r = normalizePayRule(rule)
  const monthKey = `${y}-${String(m).padStart(2, '0')}`
  const dim = daysInMonth(monthKey)
  if (r.type === 'lastWeekday') {
    let d = utcDate(y, m, dim)
    while (d.getUTCDay() !== r.weekday) d = new Date(d.getTime() - 86400000)
    return d
  }
  if (r.type === 'lastWorkingDay') {
    let d = utcDate(y, m, dim)
    while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d = new Date(d.getTime() - 86400000)
    return d
  }
  const day = Math.min(r.day, dim)
  const date = utcDate(y, m, day)
  return r.day <= 1 ? date : adjustToWorkingDay(date)
}

// The period identified by `periodKey` (e.g. '2026-07') starts on
// min(payDay, days in that month) of that month — moved to the
// nearest working day before if that lands on a weekend — and ends
// the day before the next period starts. With payDay=1 this is
// exactly a plain calendar month.
// Period bounds are asked for thousands of times per screen (every row
// of every summary), so each period's bounds are worked out once and kept
// as timestamps plus ISO dates. A payday rule never changes a past
// period's dates, so nothing here goes stale.
const boundsCache = new Map()
function cachedBounds(periodKey, payDay) {
  const key = `${periodKey}|${typeof payDay === 'object' ? JSON.stringify(payDay) : payDay}`
  let b = boundsCache.get(key)
  if (!b) {
    const [y, m] = periodKey.split('-').map(Number)
    const start = actualPayDate(y, m, payDay)
    const [ny, nm] = shiftMonthPrefix(periodKey, 1).split('-').map(Number)
    const end = new Date(actualPayDate(ny, nm, payDay).getTime() - 86400000)
    b = { startMs: start.getTime(), endMs: end.getTime(), startIso: start.toISOString().slice(0, 10), endIso: end.toISOString().slice(0, 10) }
    if (boundsCache.size > 2000) boundsCache.clear()
    boundsCache.set(key, b)
  }
  return b
}

// The period's first and last day as YYYY-MM-DD.
export function periodIsoBounds(periodKey, payDay) {
  const b = cachedBounds(periodKey, payDay)
  return { start: b.startIso, end: b.endIso }
}

export function periodBounds(periodKey, payDay) {
  const b = cachedBounds(periodKey, payDay)
  return { start: new Date(b.startMs), end: new Date(b.endMs) }
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/
export function inPeriod(dateStr, periodKey, payDay) {
  // A row with no usable date belongs to no period. Before this, one such row
  // (from an import file) threw here and the whole app sat on "Loading".
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(dateStr)) return false
  const b = cachedBounds(periodKey, payDay)
  // Plain YYYY-MM-DD dates sort as strings, which is far cheaper than dates.
  if (ISO_DAY.test(dateStr)) return dateStr >= b.startIso && dateStr <= b.endIso
  const [y, m, d] = dateStr.split('-').map(Number)
  const target = utcDate(y, m, d).getTime()
  return target >= b.startMs && target <= b.endMs
}

// Which period key today (or the given local date) falls inside, given a payday.
export function currentPeriodKey(payDay, today = todayLocal()) {
  const [y, m, d] = today.split('-').map(Number)
  const thisMonthKey = `${y}-${String(m).padStart(2, '0')}`
  const todayTs = utcDate(y, m, d).getTime()
  const thisPayDate = actualPayDate(y, m, payDay)
  return todayTs >= thisPayDate.getTime() ? thisMonthKey : shiftMonthPrefix(thisMonthKey, -1)
}

// Localized period label. Dates here are UTC-constructed, so formatting
// pins timeZone: 'UTC' to avoid a local-offset day shift.
export function periodLabel(periodKey, payDay, lang = 'en') {
  const locale = localeFor(lang)
  if (isCalendarRule(payDay)) {
    const [y, m] = periodKey.split('-').map(Number)
    return utcDate(y, m, 1).toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
  }
  const { start, end } = periodBounds(periodKey, payDay)
  const label = (d) => d.toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })
  return `${label(start)} – ${label(end)} ${end.getUTCFullYear()}`
}

// Where a bill's due day actually falls within a given pay period. A
// period spans parts of two calendar months, so the due day has two
// candidate dates; the one inside the period's real bounds wins. With
// weekday rules ("last Friday") the anchor shifts month to month, and a
// due day can genuinely not occur inside a given period — then the date
// clamps to the nearer bound so a recorded payment always stays inside
// the period it belongs to (the old nominal-day comparison could book
// those payments into the wrong period).
export function billDateWithinPeriod(periodKey, payDay, dueDay) {
  const { start, end } = periodBounds(periodKey, payDay)
  const isoOf = (d) => d.toISOString().slice(0, 10)
  for (const k of [periodKey, shiftMonthPrefix(periodKey, 1)]) {
    const day = Math.min(dueDay, daysInMonth(k))
    const candidate = `${k}-${String(day).padStart(2, '0')}`
    if (inPeriod(candidate, periodKey, payDay)) return candidate
  }
  const ownDay = Math.min(dueDay, daysInMonth(periodKey))
  const [cy, cm] = periodKey.split('-').map(Number)
  const ownTs = utcDate(cy, cm, ownDay).getTime()
  return ownTs < start.getTime() ? isoOf(start) : isoOf(end)
}

// monthlyBudget is optional. A category with no budget is tracked but
// never flagged as over spent, and doesn't count toward the overall gauge.
// `archived` categories are hidden from pickers for new transactions but
// keep their name/icon/color so old transactions still display correctly,
// and can be restored later.
const defaultCategories = [
  { id: 'rent', name: 'Rent', icon: 'ti-home', monthlyBudget: null, accent: '#6FBFA0', tint: 'rgba(111, 191, 160, 0.16)', borderTint: 'rgba(111, 191, 160, 0.35)', kind: 'expense', archived: false },
  { id: 'fuel-insurance', name: 'Fuel & insurance', icon: 'ti-gas-station', monthlyBudget: null, accent: '#7C93D6', tint: 'rgba(124, 147, 214, 0.16)', borderTint: 'rgba(124, 147, 214, 0.35)', kind: 'expense', archived: false },
  { id: 'streaming', name: 'Streaming', icon: 'ti-device-tv', monthlyBudget: null, accent: '#B67CC9', tint: 'rgba(182, 124, 201, 0.16)', borderTint: 'rgba(182, 124, 201, 0.35)', kind: 'expense', archived: false },
  { id: 'utilities', name: 'Utilities', icon: 'ti-wifi', monthlyBudget: null, accent: '#8FA8C9', tint: 'rgba(143, 168, 201, 0.16)', borderTint: 'rgba(143, 168, 201, 0.35)', kind: 'expense', archived: false },
  { id: 'car-loan', name: 'Car loan', icon: 'ti-car', monthlyBudget: null, accent: '#D6935F', tint: 'rgba(214, 147, 95, 0.16)', borderTint: 'rgba(214, 147, 95, 0.35)', kind: 'expense', archived: false },
  { id: 'savings', name: 'Savings', icon: 'ti-pig-money', monthlyBudget: null, accent: '#6FA8BF', tint: 'rgba(111, 168, 191, 0.16)', borderTint: 'rgba(111, 168, 191, 0.35)', kind: 'expense', archived: false },
  { id: 'food', name: 'Food', icon: 'ti-tools-kitchen-2', monthlyBudget: null, accent: '#D6A57C', tint: 'rgba(214, 165, 124, 0.16)', borderTint: 'rgba(214, 165, 124, 0.35)', kind: 'expense', archived: false },
  { id: 'purchases', name: 'Purchases', icon: 'ti-shopping-bag', monthlyBudget: null, accent: '#9F8FD6', tint: 'rgba(159, 143, 214, 0.16)', borderTint: 'rgba(159, 143, 214, 0.35)', kind: 'expense', archived: false },
  { id: 'gifts', name: 'Gifts', icon: 'ti-gift', monthlyBudget: null, accent: '#D67CC0', tint: 'rgba(214, 124, 192, 0.16)', borderTint: 'rgba(214, 124, 192, 0.35)', kind: 'expense', archived: false },
  { id: 'holidays', name: 'Holidays', icon: 'ti-plane', monthlyBudget: null, accent: '#7CC9B0', tint: 'rgba(124, 201, 176, 0.16)', borderTint: 'rgba(124, 201, 176, 0.35)', kind: 'expense', archived: false },
  { id: 'health', name: 'Health', icon: 'ti-heart', monthlyBudget: null, accent: '#D67C7C', tint: 'rgba(214, 124, 124, 0.16)', borderTint: 'rgba(214, 124, 124, 0.35)', kind: 'expense', archived: false },
  { id: 'other', name: 'Other / misc', icon: 'ti-receipt', monthlyBudget: null, accent: '#9A9EA6', tint: 'rgba(154, 158, 166, 0.16)', borderTint: 'rgba(154, 158, 166, 0.35)', kind: 'expense', archived: false },
  { id: 'wages', name: 'Wages', icon: 'ti-briefcase', monthlyBudget: null, accent: '#8FDBB5', tint: 'rgba(143, 219, 181, 0.16)', borderTint: 'rgba(143, 219, 181, 0.35)', kind: 'income', archived: false },
  { id: 'overtime', name: 'Overtime', icon: 'ti-clock', monthlyBudget: null, accent: '#F0D190', tint: 'rgba(240, 209, 144, 0.16)', borderTint: 'rgba(240, 209, 144, 0.35)', kind: 'income', archived: false },
  { id: 'other-income', name: 'Other income', icon: 'ti-cash', monthlyBudget: null, accent: '#8FA8C9', tint: 'rgba(143, 168, 201, 0.16)', borderTint: 'rgba(143, 168, 201, 0.35)', kind: 'income', archived: false }
]

const iconChoices = [
  'ti-home', 'ti-car', 'ti-gas-station', 'ti-device-tv', 'ti-wifi', 'ti-pig-money',
  'ti-tools-kitchen-2', 'ti-shopping-bag', 'ti-gift', 'ti-plane', 'ti-heart',
  'ti-receipt', 'ti-credit-card', 'ti-briefcase', 'ti-paw', 'ti-book', 'ti-tag',
  'ti-clock', 'ti-cash'
]

const accentPalette = [
  { accent: '#6FBFA0', tint: 'rgba(111, 191, 160, 0.16)', borderTint: 'rgba(111, 191, 160, 0.35)' },
  { accent: '#7C93D6', tint: 'rgba(124, 147, 214, 0.16)', borderTint: 'rgba(124, 147, 214, 0.35)' },
  { accent: '#B67CC9', tint: 'rgba(182, 124, 201, 0.16)', borderTint: 'rgba(182, 124, 201, 0.35)' },
  { accent: '#8FA8C9', tint: 'rgba(143, 168, 201, 0.16)', borderTint: 'rgba(143, 168, 201, 0.35)' },
  { accent: '#D6935F', tint: 'rgba(214, 147, 95, 0.16)', borderTint: 'rgba(214, 147, 95, 0.35)' },
  { accent: '#6FA8BF', tint: 'rgba(111, 168, 191, 0.16)', borderTint: 'rgba(111, 168, 191, 0.35)' },
  { accent: '#D6A57C', tint: 'rgba(214, 165, 124, 0.16)', borderTint: 'rgba(214, 165, 124, 0.35)' },
  { accent: '#9F8FD6', tint: 'rgba(159, 143, 214, 0.16)', borderTint: 'rgba(159, 143, 214, 0.35)' },
  { accent: '#D67CC0', tint: 'rgba(214, 124, 192, 0.16)', borderTint: 'rgba(214, 124, 192, 0.35)' },
  { accent: '#7CC9B0', tint: 'rgba(124, 201, 176, 0.16)', borderTint: 'rgba(124, 201, 176, 0.35)' },
  { accent: '#D67C7C', tint: 'rgba(214, 124, 124, 0.16)', borderTint: 'rgba(214, 124, 124, 0.35)' },
  { accent: '#9A9EA6', tint: 'rgba(154, 158, 166, 0.16)', borderTint: 'rgba(154, 158, 166, 0.35)' },
]

export const iconOptions = iconChoices

export const currencyOptions = [
  { code: 'EUR', symbol: '€' },
  { code: 'USD', symbol: '$' },
  { code: 'GBP', symbol: '£' }
]

function id() {
  return Math.random().toString(36).slice(2, 10)
}

export async function getCurrency() {
  return load(KEYS.currency, currencyOptions[0])
}

export async function setCurrency(currency) {
  save(KEYS.currency, currency)
  return currency
}

export async function getLanguage() {
  return load(KEYS.language, 'en')
}

export async function setLanguage(lang) {
  save(KEYS.language, lang)
  return lang
}

export async function getPasscode() {
  return load(KEYS.passcode, null)
}

export async function setPasscode(code) {
  save(KEYS.passcode, code)
  return code
}

export async function clearPasscode() {
  localStorage.removeItem(KEYS.passcode)
}

export async function getPayDay() {
  return normalizePayRule(load(KEYS.payDay, 1))
}

export async function setPayDay(dayOrRule) {
  const rule = normalizePayRule(dayOrRule)
  save(KEYS.payDay, rule)
  return rule
}

// Onboarding only runs on a genuinely fresh install — if any storage
// key already exists (an existing user updating to a newer version),
// it's skipped automatically so nobody who's already using the app
// gets interrupted by a first-run wizard.
export async function isFirstRun() {
  // The schema-version flag gets set by the money migration on every
  // load, including a genuinely fresh install with nothing to convert,
  // so it doesn't count as evidence of prior real use.
  // The language is saved the moment it's picked on onboarding's first
  // step, so it isn't evidence either: counting it skipped the rest of
  // onboarding after a reload.
  const anyExisting = Object.values(KEYS)
    .filter((k) => k !== KEYS.schemaVersion && k !== KEYS.language)
    .some((k) => localStorage.getItem(k) !== null)
  if (anyExisting) return false
  return true
}

export async function completeOnboarding() {
  save(KEYS.onboarded, true)
}

export async function getA2HSDismissed() {
  return load(KEYS.a2hsDismissed, false)
}

export async function dismissA2HS() {
  save(KEYS.a2hsDismissed, true)
}

// --- Running cash balance ---------------------------------------------
// An anchor (a balance you know was true on a date) plus every transaction
// since. Reconciling re-anchors it to the real figure, so drift is
// correctable rather than permanent: the app can only be as right as what
// has been logged, and the anchor is how you tell it the truth again.

// --- Accounts ---------------------------------------------------------
// A cash figure only means something against ONE real account. Felipe banks
// through two (a current account and Revolut), so a single combined
// balance could never tie out to either statement — it summed both plus
// anything untagged.
//
// Each account therefore carries its own anchor: a figure he knows was true on
// a date, and a running total from the transactions belonging to that account
// alone.
//
// Note what does NOT apply here: the exclude-from-totals / transfer rule.
// That exists so moving money between his own accounts does not read as
// spending on the budget dashboard. But a top-up genuinely left the current account and
// genuinely arrived in Revolut, so for cash it must count on both sides.

const DEFAULT_ACCOUNTS = [
  { id: 'main', name: 'Current account', primary: true },
  { id: 'revolut', name: 'Revolut' },
  // Revolut's Flexible Cash Funds vault. Money swept into it has left the
  // Revolut current account but is still his, so it gets its own figure.
  { id: 'revolut-savings', name: 'Revolut Savings' }
]

// The starter set a new person begins with, in their own language. Only
// onboarding uses this, so nobody's existing names change. A name still
// counts as the starter one in any of the five languages, so picking a
// different language before finishing renames it again.
const STARTER_NAMES = {
  rent: { en: 'Rent', fr: 'Loyer', 'pt-BR': 'Aluguel', it: 'Affitto', es: 'Alquiler' },
  'fuel-insurance': { en: 'Fuel & insurance', fr: 'Carburant et assurance', 'pt-BR': 'Combustível e seguro', it: 'Carburante e assicurazione', es: 'Combustible y seguro' },
  streaming: { en: 'Streaming', fr: 'Streaming', 'pt-BR': 'Streaming', it: 'Streaming', es: 'Streaming' },
  utilities: { en: 'Utilities', fr: 'Charges', 'pt-BR': 'Contas da casa', it: 'Utenze', es: 'Suministros' },
  'car-loan': { en: 'Car loan', fr: 'Crédit auto', 'pt-BR': 'Financiamento do carro', it: 'Rata auto', es: 'Préstamo del coche' },
  savings: { en: 'Savings', fr: 'Épargne', 'pt-BR': 'Poupança', it: 'Risparmi', es: 'Ahorros' },
  food: { en: 'Food', fr: 'Courses', 'pt-BR': 'Mercado', it: 'Spesa', es: 'Comida' },
  purchases: { en: 'Purchases', fr: 'Achats', 'pt-BR': 'Compras', it: 'Acquisti', es: 'Compras' },
  gifts: { en: 'Gifts', fr: 'Cadeaux', 'pt-BR': 'Presentes', it: 'Regali', es: 'Regalos' },
  holidays: { en: 'Holidays', fr: 'Vacances', 'pt-BR': 'Viagens', it: 'Vacanze', es: 'Vacaciones' },
  health: { en: 'Health', fr: 'Santé', 'pt-BR': 'Saúde', it: 'Salute', es: 'Salud' },
  other: { en: 'Other', fr: 'Autre', 'pt-BR': 'Outros', it: 'Altro', es: 'Otros' },
  wages: { en: 'Wages', fr: 'Salaire', 'pt-BR': 'Salário', it: 'Stipendio', es: 'Salario' },
  overtime: { en: 'Overtime', fr: 'Heures sup', 'pt-BR': 'Horas extras', it: 'Straordinari', es: 'Horas extra' },
  'other-income': { en: 'Other income', fr: 'Autres revenus', 'pt-BR': 'Outras receitas', it: 'Altre entrate', es: 'Otros ingresos' }
}
const STARTER_ACCOUNT_NAME = { en: 'Current account', fr: 'Compte courant', 'pt-BR': 'Conta corrente', it: 'Conto corrente', es: 'Cuenta corriente' }
// Older starter names that count as untouched too.
const STARTER_OLD_NAMES = { other: ['Other / misc'] }

export function starterCategoryName(cat, lang) {
  const names = STARTER_NAMES[cat?.id]
  if (!names) return cat?.name
  const untouched = Object.values(names).includes(cat.name) || (STARTER_OLD_NAMES[cat.id] || []).includes(cat.name)
  return untouched ? names[lang] || names.en : cat.name
}

// Onboarding's last step: the starter categories take the chosen language,
// and the starter accounts (the maker's own banks) become one current account.
export async function localizeStarterData(lang) {
  save(KEYS.categories, loadCategoriesRaw().map((c) => ({ ...c, name: starterCategoryName(c, lang) })))
  const accounts = load(KEYS.accounts, null)
  const untouched =
    !accounts ||
    !accounts.length ||
    (accounts.length === DEFAULT_ACCOUNTS.length &&
      accounts.every((a, i) => a.id === DEFAULT_ACCOUNTS[i].id && a.name === DEFAULT_ACCOUNTS[i].name && !a.anchor && !a.role))
  if (untouched) {
    save(KEYS.accounts, [{ id: 'main', name: STARTER_ACCOUNT_NAME[lang] || STARTER_ACCOUNT_NAME.en, primary: true, anchor: null }])
  }
}

function loadAccountsRaw() {
  const raw = load(KEYS.accounts, null)
  if (raw && raw.length) return raw
  const seeded = DEFAULT_ACCOUNTS.map((a) => ({ ...a, anchor: null }))
  save(KEYS.accounts, seeded)
  return seeded
}

const toDisplayAccount = (a) => ({
  ...a,
  anchor: a.anchor ? { ...a.anchor, openingValue: fromCents(a.anchor.openingValue || 0) } : null
})

export async function getAccounts() {
  return loadAccountsRaw().map(toDisplayAccount)
}

export function primaryAccountId(accounts) {
  const list = accounts || []
  return (list.find((a) => a.primary) || list[0])?.id || 'main'
}

// Which account a transaction belongs to. Rows written before accounts
// existed have no accountId and are treated as the primary account, which is
// where his salary lands and most things leave from.
export function accountOf(tx, accounts) {
  const list = accounts || []
  // An account that has since been deleted hands its rows to the primary
  // account rather than leaving them attributed to something that no longer
  // exists — which would make them vanish from every balance.
  if (tx?.accountId && list.some((a) => a.id === tx.accountId)) return tx.accountId
  return primaryAccountId(list)
}

export async function addAccount({ name }) {
  const accounts = loadAccountsRaw()
  const record = { id: id(), name: (name || '').trim() || 'Account', anchor: null }
  accounts.push(record)
  save(KEYS.accounts, accounts)
  return toDisplayAccount(record)
}

export async function updateAccount(accountId, updates) {
  const accounts = loadAccountsRaw()
  const acct = accounts.find((a) => a.id === accountId)
  if (!acct) return null
  const next = { ...updates }
  if ('anchor' in next) {
    next.anchor = next.anchor
      ? {
          enabled: Boolean(next.anchor.enabled),
          openingValue: toCents(next.anchor.openingValue || 0),
          openingDate: next.anchor.openingDate || todayLocal(),
          // the day the figure was last checked against the bank (or counted)
          ...(next.anchor.checkedAt ? { checkedAt: next.anchor.checkedAt } : {})
        }
      : null
  }
  Object.assign(acct, next)
  save(KEYS.accounts, accounts)
  return toDisplayAccount(acct)
}

export async function deleteAccount(accountId) {
  const accounts = loadAccountsRaw()
  if (accounts.length <= 1) return null          // never leave zero accounts
  const remaining = accounts.filter((a) => a.id !== accountId)
  if (!remaining.some((a) => a.primary)) remaining[0].primary = true
  save(KEYS.accounts, remaining)
  return remaining.map(toDisplayAccount)
}

// How one row moves ONE account's money, in cents: positive in, negative out,
// zero if the row does not touch it.
//
// A row lives on accountOf(t). A move between two of his own accounts also
// names the other end in counterAccountId, so a single row keeps both right:
// an expense here is money arriving there; an income here is money that left
// there. That is what lets "Revolut**551 top-up" debit the current account and credit
// Revolut without a second row that could be double-counted.
function movementFor(t, id, accounts) {
  const amt = toCents(t.amount)
  if (accountOf(t, accounts) === id) return t.type === 'income' ? amt : -amt
  if (t.counterAccountId === id) return t.type === 'income' ? -amt : amt
  return 0
}

// The running figure for ONE account: its anchor, plus everything that moved
// in or out of that account since.
export function accountBalance(account, transactions, accounts) {
  const anchor = account?.anchor
  if (!anchor?.enabled) return null
  const id = account.id
  const since = (transactions || []).filter((t) => t.date >= anchor.openingDate)
  let inCents = 0
  let outCents = 0
  let counted = 0
  for (const t of since) {
    const m = movementFor(t, id, accounts)
    if (!m && accountOf(t, accounts) !== id) continue
    if (m > 0) inCents += m
    else outCents -= m
    counted++
  }
  const openingCents = toCents(anchor.openingValue)
  return {
    accountId: id,
    name: account.name,
    balance: fromCents(openingCents + inCents - outCents),
    opening: fromCents(openingCents),
    income: fromCents(inCents),
    spent: fromCents(outCents),
    since: anchor.openingDate,
    counted
  }
}

// The anchor to store when reconciling against what the bank says right now.
//
// An anchor means "the balance at the START of openingDate" — everything dated
// that day or later is counted on top of it. A bank figure read today already
// includes today's movements, so storing it as-is dated today would count
// those twice and the account could never read "matches". Backing today's own
// movements out of it makes the running figure land exactly on what the bank
// says, and still counts anything logged later in the day.
export function anchorFromReal(account, realValue, transactions, accounts, date = todayLocal()) {
  const id = account.id
  let todayNetCents = 0
  for (const t of transactions || []) {
    if (t.date === date) todayNetCents += movementFor(t, id, accounts)
  }
  return {
    enabled: true,
    openingValue: fromCents(toCents(realValue) - todayNetCents),
    openingDate: date,
    checkedAt: date
  }
}

// The anchor a statement's closing balance gives: the figure at the end of
// its last day, so the running count starts the day after.
export function anchorFromStatement(endBalance) {
  return { enabled: true, openingValue: endBalance.balance, openingDate: addDays(endBalance.date, 1), checkedAt: endBalance.date }
}

// The day an account's balance was last known for sure.
export const anchorCheckedAt = (anchor) => (anchor?.enabled ? anchor.checkedAt || anchor.openingDate : null)

// What an account is for, as far as "free until payday" goes: 'spending'
// (the current account, Revolut, cash), 'savings' (a pot) or 'card' (a credit
// card: money owed, never money he has). Set by hand in Settings; otherwise
// worked out from a bill that moves money into it and tracks a balance — a
// debt balance makes it a card, a savings balance makes it a pot.
export function accountRole(account, bills, balances) {
  if (account?.role) return account.role
  for (const b of bills || []) {
    if (b.counterAccountId !== account?.id || !b.balanceAccountId) continue
    const bal = (balances || []).find((x) => x.id === b.balanceAccountId)
    if (bal?.type === 'debt') return 'card'
    if (bal?.type === 'savings') return 'savings'
  }
  return 'spending'
}

const STALE_DAYS = 3

// Free until payday: the money actually in his spending accounts and cash,
// less the bills still due this period, less the transfers still to make out
// of them (into a savings pot, onto the card). Unlike safeToSpend it counts
// money left over from before payday and doesn't care where this pay went;
// that answer stays in safeToSpend. free is null when no spending account has
// a balance yet; stale then names the one to ask about.
export function freeUntilPayday({ accounts, transactions, bills, balances, categories, periodKey, today = todayLocal() }) {
  const role = (a) => accountRole(a, bills, balances)
  const spending = (accounts || []).filter((a) => role(a) === 'spending')
  const age = (iso) => Math.round((Date.parse(today + 'T00:00:00Z') - Date.parse(iso + 'T00:00:00Z')) / 86400000)
  const rows = spending.map((a) => {
    const rb = accountBalance(a, transactions, accounts)
    const checkedAt = anchorCheckedAt(a.anchor)
    const isCash = a.id === 'cash'
    const ageDays = checkedAt ? Math.max(0, age(checkedAt)) : null
    return {
      id: a.id,
      name: a.name,
      balance: rb ? rb.balance : null,
      checkedAt,
      ageDays,
      isCash,
      missing: !rb,
      // cash is counted from what he logs; banks get asked about
      stale: !isCash && (!rb || ageDays > STALE_DAYS)
    }
  })
  const known = rows.filter((r) => !r.missing)
  const stale = rows.filter((r) => r.stale).sort((a, b) => (a.missing === b.missing ? (b.ageDays || 0) - (a.ageDays || 0) : a.missing ? -1 : 1))
  if (!known.length) return { free: null, inAccounts: null, due: null, saved: null, accounts: rows, stale: stale[0] || null }
  const inCents = known.reduce((sum, r) => sum + toCents(r.balance), 0)
  const transferCat = new Set((categories || []).filter((c) => c.transfer).map((c) => c.id))
  const spendingIds = new Set(spending.map((a) => a.id))
  const byId = Object.fromEntries((accounts || []).map((a) => [a.id, a]))
  let dueCents = 0
  let savedCents = 0
  for (const b of bills || []) {
    if (!billAppliesTo(b, periodKey)) continue
    const paid = Boolean(b.payments?.[periodKey])
    const bal = b.balanceAccountId && (balances || []).find((x) => x.id === b.balanceAccountId)
    if (paid && bal?.type === 'savings') savedCents += toCents(b.amount)
    if (paid) continue
    // a bill paid off the card doesn't come out of the money he has
    if (b.accountId && byId[b.accountId] && !spendingIds.has(b.accountId)) continue
    // a move between two spending accounts leaves the total where it was
    if (transferCat.has(b.categoryId) && b.counterAccountId && spendingIds.has(b.counterAccountId)) continue
    dueCents += toCents(b.amount)
  }
  return {
    free: fromCents(inCents - dueCents),
    inAccounts: fromCents(inCents),
    due: fromCents(dueCents),
    saved: fromCents(savedCents),
    accounts: rows,
    stale: stale[0] || null
  }
}

export async function getCash() {
  const raw = load(KEYS.cash, null)
  if (!raw) return { enabled: false, openingValue: 0, openingDate: todayLocal() }
  return { ...raw, openingValue: fromCents(raw.openingValue || 0) }
}

export async function setCash({ enabled, openingValue, openingDate }) {
  const record = {
    enabled: Boolean(enabled),
    openingValue: toCents(openingValue || 0),
    openingDate: openingDate || todayLocal()
  }
  save(KEYS.cash, record)
  return { ...record, openingValue: fromCents(record.openingValue) }
}

// A transfer moves money between the person's own accounts — from the current
// account into Revolut, into a savings pot, into an investment balance. It is
// recorded so the ledger stays complete and reconcilable against a statement,
// but it is NOT spending and it is NOT income: counting it would inflate both
// totals and misrepresent where the money actually went. Every aggregation
// below therefore filters transfers out; only the screens that *list*
// transactions still show them.
export const isTransfer = (t) => t?.transfer === true
const counts = (t) => !isTransfer(t)

// A category can be kept out of the headline figures without being hidden.
// "Transfers" moves money between his own accounts; a reimbursement category
// is spending someone else ultimately pays back. Either way the transactions
// stay completely normal in Activity — editable, searchable, deletable — they
// just should not read as spending or income.
//
// Driven by the CATEGORY rather than the stored row, so unticking the box puts
// old transactions back into the totals on the next refresh with nothing
// rewritten. A transfer category implies exclusion: it is the same idea with a
// narrower name.
export const isExcludedFromTotals = (cat) => cat?.excludeFromTotals === true || cat?.transfer === true
const excludedCategoryIds = (categories) =>
  new Set((categories || []).filter(isExcludedFromTotals).map((c) => c.id))

// Filing something under a transfer category IS declaring it a transfer, so the
// row-level flag is derived from the category rather than trusted separately.
// Without this, picking "Transfers" in Add transaction would create a row that
// counts as spending under a category that means the opposite.
function withTransferFlag(record, categories) {
  const cat = (categories || []).find((c) => c.id === record.categoryId)
  if (cat?.transfer) return { ...record, transfer: true }
  if (record.transfer && !cat?.transfer) {
    const { transfer, ...rest } = record
    return rest
  }
  return record
}

// --- Learned merchants -------------------------------------------------
// Which category the person actually filed a given shop under. Written
// when a scanned receipt is confirmed, so the next receipt from that shop
// is already right. Stays on the device like everything else.

function merchantKey(name) {
  return (name || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

export async function getMerchantMap() {
  return load(KEYS.merchantMap, {})
}

export async function rememberMerchantCategory(name, categoryId) {
  const key = merchantKey(name)
  if (!key || key.length < 3 || !categoryId) return
  const map = load(KEYS.merchantMap, {})
  map[key] = categoryId
  save(KEYS.merchantMap, map)
  await addShopRule(name, categoryId, 'receipt', { keepUser: true })
}

export function lookupMerchantCategory(map, name) {
  const key = merchantKey(name)
  if (!key || !map) return null
  if (map[key]) return map[key]
  // A remembered shop still matches when OCR adds or drops a word
  // ("Tesco" vs "Tesco Ireland").
  const words = key.split(' ').filter((w) => w.length >= 4)
  for (const [k, v] of Object.entries(map)) {
    const kw = k.split(' ').filter((w) => w.length >= 4)
    if (!kw.length || !words.length) continue
    if (kw.every((w) => words.includes(w)) || words.every((w) => kw.includes(w))) return v
  }
  return null
}

// --- Shop rules -------------------------------------------------------
// "A payment whose name has these words goes under this category." Learned
// from receipts, ticked on when a payment's category is changed, or added by
// hand in Settings. A rule wins over the "like last time" guess on Apple Pay,
// statements and receipts.
// Stored as [{ id, words, categoryId, source: 'receipt' | 'edit' | 'user' }].
// The older receipt memory (ft_merchant_map) is read in once, and kept in step
// so a copy of the app that hasn't updated yet still finds its shops.

// Lower case, accents off, only letters and digits: "São João" → "sao joao".
export function ruleKey(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function loadShopRulesRaw() {
  const rules = load(KEYS.shopRules, null)
  const list = Array.isArray(rules) ? rules : []
  const map = load(KEYS.merchantMap, {})
  const have = new Set(list.map((r) => r.words))
  let changed = !Array.isArray(rules) && Object.keys(map).length > 0
  for (const [k, categoryId] of Object.entries(map)) {
    const words = ruleKey(k)
    if (!words || have.has(words) || typeof categoryId !== 'string') continue
    list.push({ id: id(), words, categoryId, source: 'receipt' })
    have.add(words)
    changed = true
  }
  if (changed) save(KEYS.shopRules, list)
  return list
}

export async function getShopRules() {
  return loadShopRulesRaw()
}

// Adds a rule, or moves an existing one for the same words to the new
// category. keepUser: a rule the person set by hand isn't overwritten by a
// receipt's guess.
export async function addShopRule(text, categoryId, source = 'user', { keepUser = false } = {}) {
  const words = ruleKey(text)
  if (!words || words.length < 2 || !categoryId) return null
  const list = loadShopRulesRaw()
  const existing = list.find((r) => r.words === words)
  if (existing) {
    if (keepUser && existing.source !== 'receipt') return existing
    existing.categoryId = categoryId
    if (source !== 'receipt') existing.source = source
  } else {
    list.push({ id: id(), words, categoryId, source })
  }
  save(KEYS.shopRules, list)
  return list.find((r) => r.words === words)
}

export async function updateShopRule(ruleId, updates) {
  const list = loadShopRulesRaw()
  const rule = list.find((r) => r.id === ruleId)
  if (!rule) return null
  if (updates.categoryId) rule.categoryId = updates.categoryId
  if (updates.words != null) {
    const words = ruleKey(updates.words)
    if (words.length >= 2 && !list.some((r) => r.id !== ruleId && r.words === words)) {
      dropFromMerchantMap(rule.words)
      rule.words = words
    }
  }
  save(KEYS.shopRules, list)
  return rule
}

function dropFromMerchantMap(words) {
  const map = load(KEYS.merchantMap, {})
  let changed = false
  for (const k of Object.keys(map)) {
    if (ruleKey(k) === words) {
      delete map[k]
      changed = true
    }
  }
  if (changed) save(KEYS.merchantMap, map)
}

export async function deleteShopRule(ruleId) {
  const list = loadShopRulesRaw()
  const rule = list.find((r) => r.id === ruleId)
  if (!rule) return list
  // out of the old receipt memory too, or it would be read back in
  dropFromMerchantMap(rule.words)
  const next = list.filter((r) => r.id !== ruleId)
  save(KEYS.shopRules, next)
  return next
}

// The rule a payment matches, by any of its names (shop name, bank text):
// every word of the rule appears, in order, as whole words. The longest rule
// wins ("tesco express" over "tesco"). Rules for a category that's gone or
// archived are skipped. Returns the rule or null.
export function matchShopRule(rules, names, categories) {
  const live = categories ? new Set(categories.filter((c) => !c.archived).map((c) => c.id)) : null
  const keys = (Array.isArray(names) ? names : [names]).map((n) => ` ${ruleKey(n)} `).filter((k) => k.trim())
  let best = null
  for (const r of rules || []) {
    if (!r?.words || (live && !live.has(r.categoryId))) continue
    const w = ` ${r.words} `
    if (keys.some((k) => k.includes(w)) && (!best || r.words.length > best.words.length)) best = r
  }
  return best
}

// --- Categories -------------------------------------------------------

function loadCategoriesRaw() {
  return load(KEYS.categories, defaultCategories)
}

function toDisplayCategory(c) {
  return { ...c, monthlyBudget: c.monthlyBudget == null ? null : fromCents(c.monthlyBudget) }
}

export async function getCategories() {
  return loadCategoriesRaw().map(toDisplayCategory)
}

export async function addCategory({ name, icon, kind }) {
  const categories = loadCategoriesRaw()
  const palette = accentPalette[categories.length % accentPalette.length]
  const record = {
    id: id(),
    name,
    icon: icon || 'ti-tag',
    monthlyBudget: null,
    kind: kind || 'expense',
    archived: false,
    ...palette
  }
  categories.push(record)
  save(KEYS.categories, categories)
  return toDisplayCategory(record)
}

export async function updateCategory(categoryId, updates) {
  const categories = loadCategoriesRaw()
  const cat = categories.find((c) => c.id === categoryId)
  if (!cat) return null
  const finalUpdates = { ...updates }
  if ('monthlyBudget' in finalUpdates) {
    finalUpdates.monthlyBudget = finalUpdates.monthlyBudget == null ? null : toCents(finalUpdates.monthlyBudget)
  }
  Object.assign(cat, finalUpdates)
  save(KEYS.categories, categories)
  return toDisplayCategory(cat)
}

// Archives a category instead of deleting it outright: it disappears
// from pickers for new transactions, but keeps its name/icon/color so
// existing transactions that reference it still display correctly, and
// it can be brought back with restoreCategory.
export async function deleteCategory(categoryId) {
  const categories = loadCategoriesRaw()
  const cat = categories.find((c) => c.id === categoryId)
  if (!cat) return
  cat.archived = true
  save(KEYS.categories, categories)
}

export async function restoreCategory(categoryId) {
  const categories = loadCategoriesRaw()
  const cat = categories.find((c) => c.id === categoryId)
  if (!cat) return null
  cat.archived = false
  save(KEYS.categories, categories)
  return toDisplayCategory(cat)
}

// --- Transactions -------------------------------------------------------

// Rows written before accounts existed carry only a provenance `source` tag.
// That tag does say which bank they came from, so it is read once into a real
// accountId — after which the account is the thing of record and `source` goes
// back to being provenance.
//
// The other end of an own-account move is filled in only from literal
// descriptors on his own statements, never from merchant guessing:
//   - "Revolut**55x top-up" left the current account for Revolut
//   - "To / From EUR Flexible Cash Funds" moved money between Revolut and its
//     savings vault
// Anything unrecognised stays one-sided and surfaces on Reconcile, which is
// exactly what Reconcile is for.
const TOP_UP_TO_REVOLUT = /revolut\*\*55\d/i
const REVOLUT_TOP_UP_CREDIT = /apple pay top-up/i
const VAULT_MOVE = /eur flexible cash funds/i

const dayNumber = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d) / 86400000
}

function migrateTransactionAccounts(list) {
  if (list.every((t) => t.accountId)) return list
  const out = list.map((t) => {
    if (t.accountId) return t
    const src = t.source || ''
    // The descriptor decides, not the provenance tag: three of his top-ups were
    // merged with rows he typed into the app and so carry no source at all.
    const isTopUp = t.type === 'expense' && TOP_UP_TO_REVOLUT.test(t.note || '')
    let accountId
    if (src === 'bank-main' || isTopUp) accountId = 'main'
    // pocket movements belong to the vault, not the Revolut current account —
    // the statement's current-account section reconciles without them
    else if (src === 'bank-revolut-pocket') accountId = 'revolut-savings'
    else if (src.startsWith('bank-revolut')) accountId = 'revolut'
    if (!accountId) return t
    const next = { ...t, accountId }
    if (accountId === 'revolut' && VAULT_MOVE.test(t.note || '')) next.counterAccountId = 'revolut-savings'
    return next
  })

  // A top-up only needs its far end filled in when Revolut's own record of the
  // credit is missing. Where both legs survived — the current-account side dated by the
  // card terminal, the Revolut side a day later — crediting Revolut from the
  // current-account row as well would count the money twice. Matched one-to-one, nearest
  // date first, so two EUR 20 top-ups cannot both claim one EUR 20 credit.
  const credits = out
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => t.accountId === 'revolut' && t.type === 'income' && REVOLUT_TOP_UP_CREDIT.test(t.note || ''))
  const topUps = out
    .map((t, i) => ({ t, i }))
    .filter(({ t, i }) => !list[i].accountId && t.accountId === 'main' && t.type === 'expense' && TOP_UP_TO_REVOLUT.test(t.note || ''))
  // Every plausible pairing, closest first, assigned globally. Greedy per
  // top-up in list order could let a later top-up take a credit that belongs
  // to an earlier, nearer one — totals still right, but a EUR 20 on the wrong
  // date, which is enough to throw off a reconcile run in between.
  const pairs = []
  for (const u of topUps) {
    for (const c of credits) {
      const gap = Math.abs(dayNumber(c.t.date) - dayNumber(u.t.date))
      if (c.t.amount === u.t.amount && gap <= 4) pairs.push({ u: u.i, c: c.i, gap })
    }
  }
  pairs.sort((a, b) => a.gap - b.gap)
  const matchedTopUps = new Set()
  const claimed = new Set()
  for (const p of pairs) {
    if (matchedTopUps.has(p.u) || claimed.has(p.c)) continue
    matchedTopUps.add(p.u)
    claimed.add(p.c)
  }
  // Revolut has no record of the credit for these, so the current-account row supplies it.
  for (const u of topUps) {
    if (!matchedTopUps.has(u.i)) out[u.i] = { ...out[u.i], counterAccountId: 'revolut' }
  }
  return out
}

function loadTransactionsRaw() {
  const raw = load(KEYS.transactions, [])
  const migrated = migrateTransactionAccounts(raw)
  if (migrated !== raw) save(KEYS.transactions, migrated)
  return migrated
}

function toDisplayTransaction(t) {
  return { ...t, amount: fromCents(t.amount) }
}

export async function getTransactions() {
  const list = loadTransactionsRaw()
  return list.map(toDisplayTransaction).sort((a, b) => byDateDesc(a.date, b.date))
}

// --- Category -> balance auto-link --------------------------------------
// Some recurring expenses are really debt repayments: the monthly instalment
// on a TV bought on a payment plan is a payment against a debt, not ordinary
// spending. A
// category can name one debt account, set once in Settings, and every expense
// filed under it then writes the matching balance entry by itself instead of
// needing a second manual visit to Balances.
//
// The entry created this way carries its own id, and the transaction stores
// that id. Reversing on delete or edit is then an exact lookup. The obvious
// alternative — find the entry by date and check its value is "previous minus
// this amount" — is ambiguous exactly when it matters most: two entries
// sharing a date is the normal case here (an auto entry landing the same day
// as a manual reading), and a wrong guess corrupts a balance rather than
// merely leaving it stale.
//
// Deliberately NOT wired into importTransactions: a statement import would
// rewrite a debt's history in bulk with no way to see what it did.

function applyAutoBalance(record) {
  // A bill or import that already moved its Balances card says so; moving a
  // category-linked debt as well would take the same payment off twice.
  if (record.autoBalanceEntryId) return { record }
  if (record.type !== 'expense') return { record }
  const cat = loadCategoriesRaw().find((c) => c.id === record.categoryId)
  if (!cat?.linkedBalanceAccountId) return { record }
  // Logged from that same card in Balances: the card already has its new
  // balance, so taking the payment off again would count it twice.
  if (record.balanceAccountId && record.balanceAccountId === cat.linkedBalanceAccountId) return { record }
  const accounts = loadBalancesRaw()
  const account = accounts.find((a) => a.id === cat.linkedBalanceAccountId)
  // Account deleted, or no longer a debt: skip silently. The transaction is
  // still a perfectly good transaction.
  if (!account || account.type !== 'debt') return { record }
  const latest = latestEntry(account)
  const entry = { id: id(), date: record.date, value: (latest?.value ?? 0) - record.amount, auto: true }
  account.entries.push(entry)
  save(KEYS.balances, accounts)
  return {
    record: { ...record, autoBalanceAccountId: account.id, autoBalanceEntryId: entry.id },
    effect: { accountId: account.id, accountName: account.name, value: fromCents(entry.value) }
  }
}

// Removes the entry a transaction created, if it is still there. Returns true
// when something was removed, so callers can tell "nothing to undo" from
// "undone".
function reverseAutoBalance(record) {
  if (!record?.autoBalanceEntryId) return false
  const accounts = loadBalancesRaw()
  const account = accounts.find((a) => a.id === record.autoBalanceAccountId)
  if (!account) return false
  const before = account.entries.length
  account.entries = account.entries.filter((e) => e.id !== record.autoBalanceEntryId)
  if (account.entries.length === before) return false
  save(KEYS.balances, accounts)
  return true
}

// A payment in another currency keeps what was actually paid (see fx.js);
// anything that isn't a valid record of that is dropped rather than stored.
function homeCurrencyCode() {
  return load(KEYS.currency, currencyOptions[0])?.code || 'EUR'
}
function withFx(tx) {
  if (!('fx' in tx)) return tx
  const { fx, ...rest } = tx
  const clean = cleanFx(fx, homeCurrencyCode())
  return clean ? { ...rest, fx: clean } : rest
}

export async function addTransaction(tx) {
  const list = loadTransactionsRaw()
  // Every screen checks the date first; this is the backstop, so a row can
  // never be stored without one (it would belong to no period and break the
  // Activity list).
  if (!ISO_DAY.test(tx.date || '')) tx = { ...tx, date: todayLocal() }
  tx = withFx(tx)
  const { record, effect } = applyAutoBalance(
    withTransferFlag({ id: id(), ...tx, amount: toCents(tx.amount) }, loadCategoriesRaw())
  )
  list.push(record)
  save(KEYS.transactions, list)
  // `_autoBalance` is on the returned object only, never stored — it exists so
  // the screen that saved can confirm the balance it quietly changed.
  return effect ? { ...toDisplayTransaction(record), _autoBalance: effect } : toDisplayTransaction(record)
}

// Statement import (see statements.js): saves the rows marked new, links any
// bill a row pays (and moves its Balances card, like tapping Paid does), and
// keeps the bank's own text in bankNote so the next import recognises the
// shop even after the note has been tidied.
export async function importStatementRows(rows) {
  const list = loadTransactionsRaw()
  const cats = loadCategoriesRaw()
  const bills = loadBillsRaw()
  const balances = loadBalancesRaw()
  let added = 0
  let billsMarked = 0
  let fixed = 0
  for (const r of rows || []) {
    // A payment logged in another currency, now on the statement: the bank's
    // own figure replaces the estimate made with the day's rate.
    if (r.status === 'duplicate' && r.fixAmount > 0 && r.matchId) {
      const t = list.find((x) => x.id === r.matchId)
      if (t && t.fx && !t.autoBalanceEntryId && !t.splitId) {
        t.amount = toCents(r.fixAmount)
        t.fx = { ...t.fx, rate: Math.round((t.fx.cents / t.amount) * 1e6) / 1e6, bank: true }
        delete t.fx.manual
        if (r.bankNote && !t.bankNote) t.bankNote = r.bankNote
        fixed++
      }
      continue
    }
    if (r.status && r.status !== 'new') continue
    const record = withTransferFlag(
      {
        id: id(),
        type: r.type,
        amount: toCents(r.amount),
        categoryId: r.categoryId,
        date: r.date,
        note: r.note,
        ...(r.bankNote ? { bankNote: r.bankNote } : {}),
        accountId: r.accountId,
        source: 'import',
        ...(r.transfer ? { transfer: true } : {}),
        ...(r.counterAccountId ? { counterAccountId: r.counterAccountId } : {})
      },
      cats
    )
    const bill = r.billId && bills.find((b) => b.id === r.billId)
    if (bill && r.billPeriod && !bill.payments?.[r.billPeriod]) {
      bill.payments = bill.payments || {}
      bill.payments[r.billPeriod] = { paidDate: r.date, transactionId: record.id }
      billsMarked++
      const pot = bill.balanceAccountId && balances.find((a) => a.id === bill.balanceAccountId)
      if (pot && (pot.type === 'savings' || pot.type === 'debt')) {
        const entry = addPotEntry(pot, record.amount, r.date)
        record.autoBalanceAccountId = pot.id
        record.autoBalanceEntryId = entry.id
      }
    }
    list.push(record)
    added++
  }
  save(KEYS.transactions, list)
  save(KEYS.bills, bills)
  save(KEYS.balances, balances)
  return { added, billsMarked, fixed }
}

// Bulk import: adds a batch of transactions on top of what's already
// there, rather than replacing anything, so a bank statement or
// screenshot batch can be merged in safely.
// Rows from an import file, kept only when they can be stored safely: a
// real YYYY-MM-DD date, an amount of at least a cent, and expense or income
// (anything else is read as an expense). The preview's isDuplicate flag is
// for the screen only and is dropped. Anything that isn't a list gives none.
export function cleanImportRows(list) {
  if (!Array.isArray(list)) return []
  const rows = []
  for (const t of list) {
    if (!t || typeof t !== 'object') continue
    if (!ISO_DAY.test(t.date || '')) continue
    const amount = typeof t.amount === 'number' ? t.amount : parseFloat(String(t.amount ?? '').replace(',', '.'))
    if (!Number.isFinite(amount) || Math.round(amount * 100) < 1) continue
    const { isDuplicate, ...rest } = t
    rows.push({ ...rest, amount, type: t.type === 'income' ? 'income' : 'expense' })
  }
  return rows
}

export async function importTransactions(list) {
  const existing = loadTransactionsRaw()
  const cats = loadCategoriesRaw()
  const added = cleanImportRows(list).map((t) => withTransferFlag(withFx({ ...t, id: id(), amount: toCents(t.amount) }), cats))
  save(KEYS.transactions, [...existing, ...added])
  return added.length
}

// A normalized fingerprint (date + amount + note, case/space-insensitive)
// used to flag likely duplicates before a bulk import actually commits.
function transactionFingerprint(t) {
  const amount = typeof t.amount === 'number' ? t.amount.toFixed(2) : parseFloat(t.amount || 0).toFixed(2)
  const note = (t.note || '').trim().toLowerCase().replace(/\s+/g, ' ')
  return `${t.date}|${amount}|${note}`
}

// Checks a candidate batch of transactions (decimal amounts, as they'd
// come from an import file) against what's already stored, and marks
// each one as a likely duplicate or not. Never removes or blocks
// anything itself — just reports, so the person can choose to skip or
// deliberately keep legitimate duplicates (e.g. two identical coffees).
export async function findImportDuplicates(list) {
  const existing = await getTransactions()
  const existingFingerprints = new Set(existing.map(transactionFingerprint))
  // Keeps every row in order (Scan matches the flags back by position).
  return (Array.isArray(list) ? list : []).map((t) => ({ ...t, isDuplicate: existingFingerprints.has(transactionFingerprint(t)) }))
}

export async function updateTransaction(txId, updates) {
  const list = loadTransactionsRaw()
  const tx = list.find((t) => t.id === txId)
  if (!tx) return null
  const finalUpdates = { ...updates }
  if ('date' in finalUpdates && !ISO_DAY.test(finalUpdates.date || '')) delete finalUpdates.date
  // fx: a new record replaces the old one; null or an invalid one removes it
  if ('fx' in finalUpdates) {
    const clean = cleanFx(finalUpdates.fx, homeCurrencyCode())
    delete finalUpdates.fx
    if (clean) finalUpdates.fx = clean
    else delete tx.fx
  }
  if ('amount' in finalUpdates && finalUpdates.amount != null) {
    finalUpdates.amount = toCents(finalUpdates.amount)
  }
  const touchesAutoLink = 'amount' in finalUpdates || 'categoryId' in finalUpdates
  // A payment that a savings or debt bill made moved that bill's own card,
  // not a category link. Correcting its amount moves the card by the new
  // figure instead; without this the card entry was taken off and never put
  // back, because the category has no link to re-derive it from.
  const potBill =
    touchesAutoLink &&
    tx.autoBalanceEntryId &&
    loadBillsRaw().find(
      (b) => b.balanceAccountId === tx.autoBalanceAccountId && Object.values(b.payments || {}).some((p) => p.transactionId === tx.id)
    )
  if (touchesAutoLink) reverseAutoBalance(tx)
  Object.assign(tx, finalUpdates)
  if (potBill) {
    const balances = loadBalancesRaw()
    const pot = balances.find((a) => a.id === potBill.balanceAccountId)
    if (pot && (pot.type === 'savings' || pot.type === 'debt')) {
      const entry = addPotEntry(pot, tx.amount, tx.date)
      save(KEYS.balances, balances)
      tx.autoBalanceEntryId = entry.id
    } else {
      delete tx.autoBalanceAccountId
      delete tx.autoBalanceEntryId
    }
    const flaggedPot = withTransferFlag(tx, loadCategoriesRaw())
    delete tx.transfer
    Object.assign(tx, flaggedPot)
    save(KEYS.transactions, list)
    return toDisplayTransaction(tx)
  }
  // re-derive, so recategorising into (or out of) a transfer category keeps the
  // flag and the category telling the same story
  const flagged = withTransferFlag(tx, loadCategoriesRaw())
  delete tx.transfer
  Object.assign(tx, flagged)
  let effect
  if (touchesAutoLink) {
    // The old entry is gone; work out the new one from scratch so an edited
    // amount or a move to a different linked category both land correctly.
    delete tx.autoBalanceAccountId
    delete tx.autoBalanceEntryId
    const applied = applyAutoBalance(tx)
    Object.assign(tx, applied.record)
    effect = applied.effect
  }
  save(KEYS.transactions, list)
  return effect ? { ...toDisplayTransaction(tx), _autoBalance: effect } : toDisplayTransaction(tx)
}

// Deleting a row that paid a bill also un-pays that bill (otherwise the bill
// would stay ticked off by a row that no longer exists, and safe to spend
// would stop counting it). Returns what it unlinked, so Undo can put it back.
export async function deleteTransaction(txId) {
  const list = loadTransactionsRaw()
  const record = list.find((t) => t.id === txId)
  reverseAutoBalance(record)
  const bills = loadBillsRaw()
  const billLinks = []
  for (const b of bills) {
    for (const [period, p] of Object.entries(b.payments || {})) {
      if (p?.transactionId === txId) {
        billLinks.push({ billId: b.id, period, paidDate: p.paidDate })
        delete b.payments[period]
      }
    }
  }
  if (billLinks.length) save(KEYS.bills, bills)
  save(
    KEYS.transactions,
    list.filter((t) => t.id !== txId)
  )
  return { billLinks, potAccountId: record?.autoBalanceAccountId || null }
}

// Undo of a delete: the same row back with its id, its bill payments
// re-linked, and its Balances card moved again (by the bill/import route, or
// by a category link, exactly as the first time).
export async function restoreTransaction(tx, { billLinks = [], potAccountId = null } = {}) {
  const list = loadTransactionsRaw()
  const { autoBalanceAccountId, autoBalanceEntryId, ...rest } = tx
  let record = withTransferFlag({ ...rest, amount: toCents(tx.amount) }, loadCategoriesRaw())
  if (list.some((t) => t.id === record.id)) record.id = id()
  let effect = null
  if (potAccountId) {
    const balances = loadBalancesRaw()
    const pot = balances.find((a) => a.id === potAccountId)
    if (pot && (pot.type === 'savings' || pot.type === 'debt')) {
      const entry = addPotEntry(pot, record.amount, record.date)
      save(KEYS.balances, balances)
      record = { ...record, autoBalanceAccountId: pot.id, autoBalanceEntryId: entry.id }
    }
  } else {
    const applied = applyAutoBalance(record)
    record = applied.record
    effect = applied.effect
  }
  list.push(record)
  save(KEYS.transactions, list)
  if (billLinks.length) {
    const bills = loadBillsRaw()
    for (const l of billLinks) {
      const b = bills.find((x) => x.id === l.billId)
      if (b && !b.payments?.[l.period]) {
        b.payments = b.payments || {}
        b.payments[l.period] = { paidDate: l.paidDate, transactionId: record.id }
      }
    }
    save(KEYS.bills, bills)
  }
  return effect ? { ...toDisplayTransaction(record), _autoBalance: effect } : toDisplayTransaction(record)
}

// --- Bills -------------------------------------------------------

// Bills are recurring fixed expenses: a bill has one due day of the
// month, and a separate paid/unpaid status per calendar month, so
// paying August's rent doesn't mark September's rent as paid too.
function migrateBill(bill) {
  if (bill.payments) return bill
  // Convert an older one-off-style bill record into the recurring shape.
  const dueDay = bill.dueDate ? parseInt(bill.dueDate.split('-')[2], 10) : 1
  const payments = {}
  if (bill.status === 'paid' && bill.paidDate) {
    payments[bill.paidDate.slice(0, 7)] = { paidDate: bill.paidDate, transactionId: bill.transactionId }
  }
  return {
    id: bill.id,
    name: bill.name,
    amount: bill.amount,
    categoryId: bill.categoryId,
    dueDay,
    payments
  }
}

function loadBillsRaw() {
  const raw = load(KEYS.bills, [])
  const migrated = raw.map(migrateBill)
  const changed = JSON.stringify(raw) !== JSON.stringify(migrated)
  if (changed) save(KEYS.bills, migrated)
  return migrated
}

function toDisplayBill(b) {
  // minAmount: the least a set-aside bill may be planned at (a card payment).
  return { ...b, amount: fromCents(b.amount), ...(b.minAmount != null ? { minAmount: fromCents(b.minAmount) } : {}) }
}

export async function getBills() {
  return loadBillsRaw().map(toDisplayBill)
}

export async function addBill({ name, amount, categoryId, dueDay, varies }) {
  const list = loadBillsRaw()
  const record = {
    id: id(),
    name,
    amount: toCents(amount),
    categoryId,
    dueDay: Math.min(31, Math.max(1, parseInt(dueDay, 10) || 1)),
    payments: {},
    // A bill added today starts this pay period; without this it read as
    // unpaid in every period before it existed.
    startPeriod: currentPeriodKey(await getPayDay()),
    // An electric bill comes in at a different figure each month: Mark paid
    // then asks what was actually paid instead of recording the usual amount.
    ...(varies ? { varies: true } : {})
  }
  list.push(record)
  save(KEYS.bills, list)
  return toDisplayBill(record)
}

// Edits a bill in place. Deliberately does not touch `payments`, nor any
// transaction a past payment already created: those copied the amount and
// category at the moment they were marked paid and are frozen historical
// records, the same way renaming a category does not rewrite the name inside
// old transactions. Changing a bill today only affects the next time it is
// marked paid.
export async function updateBill(billId, updates) {
  const bills = loadBillsRaw()
  const bill = bills.find((b) => b.id === billId)
  if (!bill) return null
  const finalUpdates = { ...updates }
  if ('amount' in finalUpdates && finalUpdates.amount != null) {
    finalUpdates.amount = toCents(finalUpdates.amount)
  }
  if ('dueDay' in finalUpdates) {
    finalUpdates.dueDay = Math.min(31, Math.max(1, parseInt(finalUpdates.dueDay, 10) || 1))
  }
  Object.assign(bill, finalUpdates)
  save(KEYS.bills, bills)
  return toDisplayBill(bill)
}

export async function deleteBill(billId) {
  const list = loadBillsRaw()
  save(
    KEYS.bills,
    list.filter((b) => b.id !== billId)
  )
}

// Moves a Balances savings or debt card by a payment: savings go up, a debt
// comes down. The entry is dated no earlier than the card's newest reading,
// so a back-dated payment (last month's bill paid today, an older row in an
// import) still becomes the latest figure instead of hiding behind it.
function addPotEntry(pot, cents, date) {
  const latest = latestEntry(pot)
  const value = pot.type === 'savings' ? (latest?.value ?? 0) + cents : Math.max(0, (latest?.value ?? 0) - cents)
  const when = latest && latest.date > date ? latest.date : date
  const entry = { id: id(), date: when, value, auto: true }
  pot.entries.push(entry)
  return entry
}

// paidAmount (display units, optional): what was actually paid, for a bill
// whose amount changes. Without it the bill's usual amount is recorded.
export async function markBillPaid(billId, monthPrefix, paidAmount) {
  const bills = loadBillsRaw()
  const bill = bills.find((b) => b.id === billId)
  if (!bill) return null
  const cents = paidAmount > 0 ? toCents(paidAmount) : bill.amount

  const payDay = await getPayDay()
  const isCurrentPeriod = monthPrefix === currentPeriodKey(payDay)
  const paidDate = isCurrentPeriod ? todayLocal() : billDateWithinPeriod(monthPrefix, payDay, bill.dueDay)

  // A bill can be a standing transfer into a savings pot (money set aside each
  // payday). It then names the account the money leaves, the account it lands
  // in, and optionally the Balances savings card it adds to. The new card
  // entry is recorded on the transaction the same way an auto-balance is, so
  // marking the bill unpaid (which deletes the transaction) takes it back off.
  const extra = {}
  if (bill.accountId) extra.accountId = bill.accountId
  const cat = loadCategoriesRaw().find((c) => c.id === bill.categoryId)
  if (cat?.transfer && bill.counterAccountId && bill.counterAccountId !== bill.accountId) {
    extra.counterAccountId = bill.counterAccountId
  }
  if (bill.balanceAccountId) {
    const balances = loadBalancesRaw()
    const pot = balances.find((a) => a.id === bill.balanceAccountId)
    if (pot && (pot.type === 'savings' || pot.type === 'debt')) {
      const entry = addPotEntry(pot, cents, paidDate)
      save(KEYS.balances, balances)
      extra.autoBalanceAccountId = pot.id
      extra.autoBalanceEntryId = entry.id
    }
  }

  const record = await addTransaction({
    amount: fromCents(cents),
    categoryId: bill.categoryId,
    date: paidDate,
    note: bill.name,
    type: 'expense',
    source: 'bill',
    ...extra
  })

  bill.payments[monthPrefix] = { paidDate, transactionId: record.id }
  save(KEYS.bills, bills)

  return toDisplayBill(bill)
}

export async function markBillUnpaid(billId, monthPrefix) {
  const bills = loadBillsRaw()
  const bill = bills.find((b) => b.id === billId)
  if (!bill) return null
  const payment = bill.payments[monthPrefix]
  if (payment?.transactionId) {
    await deleteTransaction(payment.transactionId)
  }
  delete bill.payments[monthPrefix]
  save(KEYS.bills, bills)
  return toDisplayBill(bill)
}

// A bill can start partway through the history (a new savings transfer set
// up today shouldn't read as missed in every earlier period). `startPeriod`
// is the first period key it applies to; bills without one always apply.
export function billAppliesTo(bill, periodKey) {
  return !bill?.startPeriod || periodKey >= bill.startPeriod
}

// --- Safe to spend ---------------------------------------------------
// What can still be spent this period without missing a bill or the money
// set aside: income in, minus what's been spent, minus bills not paid yet,
// minus every transfer bill (money moved into savings). A paid ordinary bill
// is already inside `spent`; a transfer bill never is, paid or not, because
// transfers stay out of spending, so it is taken off separately.
// Takes and returns display units (decimal money), like the summary.
//
// A credit card paid off by a transfer bill: a purchase on the card counts as
// spending in the period it's made, and the repayment pays it off in a later
// period. Counting the whole repayment as set aside would count that purchase
// a second time, so the part of the repayment that pays for card spending
// already counted (in an earlier period of the plan) comes off what's set
// aside. Card spending from before the plan started stays in the repayment:
// it is part of the old debt, and its periods have ended.
export function safeToSpend({ income, spent }, bills, categories, periodKey, { transactions, balances, payDay } = {}) {
  const transferCat = new Set((categories || []).filter((c) => c.transfer).map((c) => c.id))
  let billsDueCents = 0
  let billsDueCount = 0
  let setAsideCents = 0
  let cardCoveredCents = 0
  for (const b of bills || []) {
    if (!billAppliesTo(b, periodKey)) continue
    const amount = toCents(b.amount)
    if (transferCat.has(b.categoryId)) {
      setAsideCents += amount
      cardCoveredCents += cardSpendCovered(b, periodKey, { transactions, balances, categories, payDay })
    } else if (!b.payments?.[periodKey]) {
      billsDueCents += amount
      billsDueCount++
    }
  }
  setAsideCents -= cardCoveredCents
  const safeCents = toCents(income) - toCents(spent) - billsDueCents - setAsideCents
  return {
    income,
    spent,
    billsDue: fromCents(billsDueCents),
    billsDueCount,
    setAside: fromCents(setAsideCents),
    cardCovered: fromCents(cardCoveredCents),
    safe: fromCents(safeCents)
  }
}

// How much of a card repayment bill, this period, pays for card spending
// already counted in an earlier period of its plan (cents). Walks the periods
// from the bill's start: each period's net card spending joins a pool, and
// each later repayment takes from the pool up to its own amount.
function cardSpendCovered(bill, periodKey, { transactions, balances, categories, payDay }) {
  if (!transactions || payDay == null || !bill.counterAccountId || !bill.startPeriod) return 0
  const debt = (balances || []).find((a) => a.id === bill.balanceAccountId)
  if (debt?.type !== 'debt') return 0
  const excluded = excludedCategoryIds(categories || [])
  const onCard = transactions.filter(
    (t) => t.accountId === bill.counterAccountId && !isTransfer(t) && !excluded.has(t.categoryId)
  )
  const netSpend = (key) =>
    onCard
      .filter((t) => inPeriod(t.date, key, payDay))
      .reduce((sum, t) => sum + (t.type === 'expense' ? toCents(t.amount) : -toCents(t.amount)), 0)
  const amount = toCents(bill.amount)
  let pool = 0
  let key = bill.startPeriod
  for (let guard = 0; guard < 240 && key < periodKey; guard++, key = shiftMonthPrefix(key, 1)) {
    pool = Math.max(0, pool - amount) // that period's repayment took its share
    pool = Math.max(0, pool + netSpend(key)) // its card spending waits for the next repayment
  }
  return key === periodKey ? Math.min(amount, pool) : 0
}

// --- Tripsy -------------------------------------------------------------
// The last trips read from Tripsy (see tripsy.js), kept so the app works
// offline, and the goals that follow a trip: their target is your share
// of what's still to pay for it, updated whenever the trips are read.
export async function getTripsyCache() {
  return load(KEYS.tripsy, null)
}

export async function saveTripsyCache(trips) {
  const cache = { fetchedAt: new Date().toISOString(), trips }
  save(KEYS.tripsy, cache)
  return cache
}

export async function clearTripsyCache() {
  localStorage.removeItem(KEYS.tripsy)
}

export async function linkGoalToTrip(accountId, slug) {
  const accounts = loadBalancesRaw()
  const account = accounts.find((a) => a.id === accountId)
  if (!account?.goal) return null
  if (slug) account.goal.tripSlug = slug
  else delete account.goal.tripSlug
  save(KEYS.balances, accounts)
  return toDisplayBalanceAccount(account)
}

// remainingFor(trip) → euros still to pay (his share). Returns how many goal
// targets changed.
export async function syncTripGoals(trips, remainingFor) {
  const accounts = loadBalancesRaw()
  let changed = 0
  for (const a of accounts) {
    const slug = a.goal?.tripSlug
    if (!slug) continue
    const trip = (trips || []).find((t) => t.slug === slug)
    if (!trip) continue
    const target = toCents(remainingFor(trip))
    if (target > 0 && target !== a.goal.target) {
      a.goal.target = target
      changed++
    }
    a.goal.syncedAt = new Date().toISOString()
  }
  save(KEYS.balances, accounts)
  return changed
}

// --- Payday plan -----------------------------------------------------
// The figures the payday planner starts from, for one period:
//  - income: wages already in this period, else the last period's wages
//    (the salary often lands after payday morning);
//  - setAside: savings and transfer bills (Credit Union, a trip pot, a card
//    payment), each with its goal's needs where it has one;
//  - bills: every other bill;
//  - limits: spending categories that have no bill.
// Display units in and out, like the summary.
const SET_ASIDE_CATEGORY = /saving|invest/i

export function isSetAsideBill(bill, categories) {
  const cat = (categories || []).find((c) => c.id === bill.categoryId)
  return Boolean(cat?.transfer) || SET_ASIDE_CATEGORY.test(cat?.name || '') || SET_ASIDE_CATEGORY.test(bill.categoryId || '')
}

export function planOverview({ periodKey, payDay, bills, categories, balances, transactions }) {
  const wagesIn = (key) =>
    (transactions || [])
      .filter((t) => t.type === 'income' && !isTransfer(t) && t.categoryId === 'wages' && inPeriod(t.date, key, payDay))
      .reduce((sum, t) => sum + toCents(t.amount), 0)
  const thisWages = wagesIn(periodKey)
  const lastWages = wagesIn(shiftMonthPrefix(periodKey, -1))
  const applying = (bills || []).filter((b) => billAppliesTo(b, periodKey))
  const goalFor = (b) => {
    const acct = (balances || []).find((a) => a.id === b.balanceAccountId)
    return acct?.goal ? { account: acct, progress: goalProgress(acct, bills, payDay) } : null
  }
  const setAside = applying
    .filter((b) => isSetAsideBill(b, categories))
    .sort((a, b) => b.amount - a.amount)
    .map((b) => ({ bill: b, goal: goalFor(b) }))
  const fixed = applying.filter((b) => !isSetAsideBill(b, categories)).sort((a, b) => b.amount - a.amount)
  const billCats = new Set(applying.map((b) => b.categoryId))
  const limits = (categories || []).filter(
    (c) => c.kind !== 'income' && !c.archived && !isExcludedFromTotals(c) && !billCats.has(c.id)
  )
  return {
    income: fromCents(thisWages || lastWages),
    incomeIsEstimate: !thisWages,
    bills: fixed,
    billsTotal: fromCents(fixed.reduce((sum, b) => sum + toCents(b.amount), 0)),
    setAside,
    limits
  }
}

// Limits for one pay period only, set in the payday plan ("just this
// period"): Qatar money in one month, gifts in December. Stored per period
// as cents; null removes it so the usual limit applies again.
export async function getPeriodLimits(periodKey) {
  const all = load(KEYS.periodLimits, {})
  return Object.fromEntries(Object.entries(all[periodKey] || {}).map(([k, v]) => [k, fromCents(v)]))
}

export async function setPeriodLimit(periodKey, categoryId, value) {
  const all = load(KEYS.periodLimits, {})
  const forPeriod = { ...(all[periodKey] || {}) }
  if (value == null) delete forPeriod[categoryId]
  else forPeriod[categoryId] = toCents(value)
  if (Object.keys(forPeriod).length) all[periodKey] = forPeriod
  else delete all[periodKey]
  save(KEYS.periodLimits, all)
}

// --- Apple Pay payments to check ---------------------------------------
// Payments from the Shortcuts automation (applePay.js) wait here, in display
// units, until confirmed or dismissed. Settings: which Wallet card is which
// account, and when the last one arrived.
export async function getApplePayPending() {
  return load(KEYS.applePay, [])
}

export async function addApplePayPending(items) {
  const list = load(KEYS.applePay, [])
  const seen = new Set(list.map((p) => p.id))
  const added = (items || []).filter((p) => !seen.has(p.id))
  if (!added.length) return list
  const next = [...list, ...added].sort((a, b) => String(b.at).localeCompare(String(a.at)))
  save(KEYS.applePay, next)
  const settings = load(KEYS.applePaySettings, {})
  const newest = added.reduce((m, p) => (String(p.at) > String(m.at) ? p : m), added[0])
  save(KEYS.applePaySettings, { ...settings, last: { at: newest.at, merchant: newest.merchant, amount: newest.amount } })
  return next
}

export async function removeApplePayPending(ids) {
  const drop = new Set(ids || [])
  const next = load(KEYS.applePay, []).filter((p) => !drop.has(p.id))
  save(KEYS.applePay, next)
  return next
}

// Puts dismissed payments back after Undo, without touching the "last
// payment" note that a new arrival writes.
export async function restoreApplePayPending(items) {
  const list = load(KEYS.applePay, [])
  const seen = new Set(list.map((p) => p.id))
  const back = (items || []).filter((p) => !seen.has(p.id))
  const next = [...list, ...back].sort((a, b) => String(b.at).localeCompare(String(a.at)))
  save(KEYS.applePay, next)
  return next
}

export async function getApplePaySettings() {
  return { cards: {}, ...load(KEYS.applePaySettings, {}) }
}

export async function setApplePayCard(card, accountId) {
  const settings = { cards: {}, ...load(KEYS.applePaySettings, {}) }
  settings.cards = { ...settings.cards, [card]: accountId }
  save(KEYS.applePaySettings, settings)
  return settings
}

// Whether a period's plan has been made or put off, so the payday card
// shows until one of those happens and then leaves it alone.
export async function getPlanState(periodKey) {
  return load(KEYS.plans, {})[periodKey] || null
}

// `extra` carries what the plan itself needs back next time it opens: the
// income typed in (used while the period's wages haven't arrived yet).
export async function setPlanState(periodKey, status, extra = {}) {
  const all = load(KEYS.plans, {})
  all[periodKey] = { ...extra, status, at: new Date().toISOString() }
  save(KEYS.plans, all)
  // On desktop the Dashboard stays drawn under the plan's dialog, so it
  // hears about this rather than offering "Plan it" again.
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('gild-plan-state', { detail: periodKey }))
  return all[periodKey]
}

// --- Limit warnings --------------------------------------------------
// Compares a period's summary before and after a change, and reports the
// category the change pushed past 80% of its limit, or past the limit
// itself. Only an upward crossing counts, so the same warning doesn't
// repeat on every later coffee.
export const LIMIT_NEAR = 0.8

export function budgetCrossing(before, after, categoryId) {
  const b = before?.byCategory?.find((c) => c.id === categoryId)
  const a = after?.byCategory?.find((c) => c.id === categoryId)
  const budget = a?.effectiveBudget
  if (!a || !(budget > 0)) return null
  const was = (b?.spent || 0) / budget
  const now = a.spent / budget
  let level = null
  if (now > 1 && was <= 1) level = 'over'
  else if (now >= LIMIT_NEAR && was < LIMIT_NEAR) level = 'near'
  if (!level) return null
  return { categoryId, name: a.name, spent: a.spent, budget, fraction: now, level }
}

// --- Reminders --------------------------------------------------------
// Settings for the phone reminders and the in-app limit warnings. All on
// by default except hiding amounts on the lock screen.
const REMINDER_DEFAULTS = {
  payday: true,
  bills: true,
  nothingLogged: true,
  goals: true,
  limits: true,
  hideAmounts: false,
  time: '09:00'
}

export async function getReminderSettings() {
  return { ...REMINDER_DEFAULTS, ...load(KEYS.reminders, {}) }
}

export async function setReminderSettings(updates) {
  const next = { ...REMINDER_DEFAULTS, ...load(KEYS.reminders, {}), ...updates }
  if (!/^\d{2}:\d{2}$/.test(next.time)) next.time = REMINDER_DEFAULTS.time
  save(KEYS.reminders, next)
  return next
}

// A stable positive 31-bit id per reminder, so rescheduling replaces rather
// than duplicates.
function reminderId(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 1) || 1
}

const isoAddDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10)
const utcIso = (d) => d.toISOString().slice(0, 10)

// Works out every reminder for the next couple of months from what's on the
// device. Pure: takes plain data (display units) and returns
// [{ id, at: Date, title, body }]; the native layer does the scheduling.
// Texts come from `text(key, vars)` so this stays language-free, and
// `money(v)` formats amounts. With hideAmounts, no name or figure is used.
export function planReminders({ bills, categories, balances, transactions, payDay, settings, now = new Date(), text, money, weekday }) {
  const s = { ...REMINDER_DEFAULTS, ...(settings || {}) }
  const [hh, mm] = s.time.split(':').map(Number)
  const at = (iso) => {
    const [y, m, d] = iso.split('-').map(Number)
    return new Date(y, m - 1, d, hh, mm, 0, 0)
  }
  const horizon = new Date(now.getTime() + 62 * 86400000)
  const inWindow = (d) => d > now && d <= horizon
  const transferCat = new Set((categories || []).filter((c) => c.transfer).map((c) => c.id))
  const out = []
  const push = (key, when, title, body) => out.push({ id: reminderId(key), at: when, title, body })

  // the reminders are worked out for `now`, which tests set, not the clock
  const nowIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const firstKey = currentPeriodKey(payDay, nowIso)
  const keys = [0, 1, 2, 3].map((i) => shiftMonthPrefix(firstKey, i))

  if (s.payday) {
    for (const key of keys) {
      const start = utcIso(periodBounds(key, payDay).start)
      const when = at(start)
      if (!inWindow(when)) continue
      const moves = (bills || []).filter((b) => transferCat.has(b.categoryId) && billAppliesTo(b, key) && !b.payments?.[key])
      let body
      if (!moves.length) body = text('remPaydayBody')
      else if (s.hideAmounts) body = text('remPaydayBodyHidden')
      else {
        const total = moves.reduce((sum, b) => sum + toCents(b.amount), 0)
        body = text('remPaydayBodyMove', { amount: money(fromCents(total)), name: moves.length === 1 ? moves[0].name : text('remYourSavings') })
      }
      push(`payday|${key}`, when, text('remPaydayTitle'), body)
    }
  }

  if (s.bills) {
    const byDay = new Map()
    for (const key of keys) {
      for (const b of bills || []) {
        if (transferCat.has(b.categoryId) || !billAppliesTo(b, key) || b.payments?.[key]) continue
        const due = billDateWithinPeriod(key, payDay, b.dueDay)
        const day = isoAddDays(due, -1)
        if (!inWindow(at(day))) continue
        if (!byDay.has(day)) byDay.set(day, [])
        byDay.get(day).push(b)
      }
    }
    for (const [day, list] of byDay) {
      list.sort((a, b) => b.amount - a.amount)
      if (s.hideAmounts) {
        push(`bills|${day}`, at(day), list.length === 1 ? text('remBillTitleHidden') : text('remBillsTitleHidden', { n: list.length }), text('remBillBodyHidden'))
      } else {
        const first = `${list[0].name}, ${money(list[0].amount)}`
        const body = list.length === 1 ? first : list.length === 2 ? text('remTwoBills', { a: first, b: `${list[1].name}, ${money(list[1].amount)}` }) : text('remMoreBills', { a: first, n: list.length - 1 })
        push(`bills|${day}`, at(day), text('remBillTitle'), body)
      }
    }
  }

  if (s.nothingLogged && transactions?.length) {
    const last = transactions.reduce((m, t) => (t.date > m ? t.date : m), '')
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    const remindDay = [isoAddDays(last, 3), isoAddDays(todayIso, 1)].sort().pop()
    const when = at(remindDay)
    if (inWindow(when)) push(`log|${last}`, when, text('remLogTitle', { day: weekday(last) }), text('remLogBody'))
  }

  if (s.goals) {
    const nextStart = utcIso(periodBounds(keys[1], payDay).start)
    const when = at(isoAddDays(nextStart, 1))
    for (const a of balances || []) {
      if ((a.type !== 'savings' && a.type !== 'debt') || !a.goal) continue
      const p = goalProgress(a, bills, payDay, nowIso)
      if (!p || p.reached || p.onTrack || !inWindow(when)) continue
      const body = s.hideAmounts
        ? text('remGoalBodyHidden')
        : text('remGoalBody', { left: money(p.remaining), per: money(p.neededPerPayday), n: p.paydaysLeft })
      push(`goal|${a.id}|${nextStart}`, when, s.hideAmounts ? text('remGoalTitleHidden') : text('remGoalTitle', { name: a.name }), body)
    }
  }

  // iOS keeps at most 64 pending; the soonest matter most.
  return out.sort((a, b) => a.at - b.at).slice(0, 60)
}

// --- Repeat charges (subscriptions) ----------------------------------
// Finds charges that come back at a steady rhythm for about the same amount:
// subscriptions, plans, memberships. Works on what's already been logged or
// imported, nothing else. Same shop, same-ish amount (within 12% or 50c, so a
// price rise stays one subscription while a €0.99 and a €9.99 from the same
// shop stay two), at least three times, mostly monthly or weekly apart.
// "Stopped" means the next charge is more than 10 days late.
const SUB_GENERIC = new Set(['card', 'purchase', 'payment', 'fee', 'transfer', 'to', 'from', 'the', 'pos', 'dd', 'so'])

function subscriptionKey(note) {
  const words = merchantKey(note).split(' ').filter(Boolean)
  const first = words.findIndex((w) => !SUB_GENERIC.has(w) && w.length >= 3 && !/^\d+$/.test(w))
  if (first < 0) return null
  // A fee or plan line keeps its next word, so "Metal plan fee" and
  // "Fee: maintaining account" don't merge with unrelated rows.
  return words[first] === 'plan' || first > 0 ? words.slice(first, first + 2).join(' ') : words[first]
}

// The shop a payment is from, the way repeat charges group them: store
// numbers and card words dropped ("TESCO STORES 3456" and "Tesco" match).
export const shopKey = (note) => subscriptionKey(note)

const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000)
const addDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10)

// Categories whose repeats are habits or commitments, not subscriptions:
// takeaway every few weeks, fuel, travel, rent, savings, card repayments.
const SUB_SKIP_CATEGORY = /food|grocer|restaurant|takeaway|holiday|travel|transport|fuel|rent|saving|invest|credit card|loan/i

export function findSubscriptions(transactions, bills = [], today = todayLocal(), categories = []) {
  const skipCats = new Set((categories || []).filter((c) => SUB_SKIP_CATEGORY.test(c.name || '') || SUB_SKIP_CATEGORY.test(c.id || '')).map((c) => c.id))
  const groups = new Map()
  for (const t of transactions || []) {
    if (t.type !== 'expense' || isTransfer(t) || !t.note || skipCats.has(t.categoryId)) continue
    // Money sent to a person is a person, not a subscription.
    if (/^\s*(transfer|payment) (to|from)\b/i.test(t.note)) continue
    const key = subscriptionKey(t.note)
    if (!key) continue
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push({ date: t.date, cents: toCents(t.amount), note: t.note, id: t.id, categoryId: t.categoryId })
  }

  const found = []
  for (const [key, rows] of groups) {
    rows.sort((a, b) => a.date.localeCompare(b.date))
    // Cluster by amount, comparing against the cluster's latest charge so a
    // gradual price rise stays one subscription.
    const clusters = []
    for (const r of rows) {
      const c = clusters.find((cl) => {
        const ref = cl[cl.length - 1].cents
        return Math.abs(r.cents - ref) <= Math.max(Math.round(ref * 0.12), 50)
      })
      if (c) c.push(r)
      else clusters.push([r])
    }
    // A bigger price change (over 12%) starts a new run of charges. When one
    // run stops and the next starts on time, about one usual gap later, it is
    // the same subscription at its new price, so the two join up. Two plans
    // from one shop overlap in time and never join.
    const runs = []
    for (const cl of clusters.sort((a, b) => a[0].date.localeCompare(b[0].date))) {
      const before = runs
        .filter((r) => r[r.length - 1].date < cl[0].date)
        .sort((a, b) => b[b.length - 1].date.localeCompare(a[a.length - 1].date))[0]
      let joined = false
      if (before && before.length >= 2 && !runs.some((r) => r !== before && r[r.length - 1].date > before[before.length - 1].date)) {
        const prevGaps = before.slice(1).map((r, i) => daysBetween(before[i].date, r.date)).sort((a, b) => a - b)
        const usual = prevGaps[Math.floor((prevGaps.length - 1) / 2)]
        const gap = daysBetween(before[before.length - 1].date, cl[0].date)
        const ratio = cl[0].cents / before[before.length - 1].cents
        if (Math.abs(gap - usual) <= 6 && ratio <= 2.5 && ratio >= 0.4) {
          before.push(...cl)
          joined = true
        }
      }
      if (!joined) runs.push(cl)
    }
    for (const cl of runs) {
      // One charge per day: a same-day pair is a split payment, not a cadence.
      const charges = cl.filter((r, i) => i === 0 || r.date !== cl[i - 1].date)
      if (charges.length < 3) continue
      const gaps = charges.slice(1).map((r, i) => daysBetween(charges[i].date, r.date))
      const sorted = [...gaps].sort((a, b) => a - b)
      const median = sorted[Math.floor((sorted.length - 1) / 2)]
      let cadence = null
      if (median >= 26 && median <= 38) cadence = 'monthly'
      else if (median >= 6 && median <= 8) cadence = 'weekly'
      if (!cadence) continue
      const [lo, hi] = cadence === 'monthly' ? [20, 45] : [5, 10]
      // Mostly regular: gaps a month or two long (a skipped month) still count.
      const regular = gaps.filter((g) => (g >= lo && g <= hi) || (cadence === 'monthly' && g >= 50 && g <= 70)).length
      if (regular / gaps.length < 0.6) continue
      const last = charges[charges.length - 1]
      const step = cadence === 'monthly' ? Math.min(median, 31) : 7
      const nextExpected = addDays(last.date, step)
      const lateBy = daysBetween(nextExpected, today)
      const stopped = lateBy > 10
      // A stopped one is only worth showing while it's news: the last
      // charge within about three months (did that cancellation work?).
      if (stopped && daysBetween(last.date, today) > 100) continue
      // The last time the price changed: what it was, how many charges ran
      // at that price before, and the date of the first charge at the new one.
      let change = null
      let j = charges.length - 2
      while (j >= 0 && charges[j].cents === last.cents) j--
      if (j >= 0) {
        let k = j
        while (k > 0 && charges[k - 1].cents === charges[j].cents) k--
        change = { prevCents: charges[j].cents, oldCount: j - k + 1, changedOn: charges[j + 1].date }
      }
      const ids = new Set(cl.map((r) => r.id))
      const bill =
        (bills || []).find((b) => Object.values(b.payments || {}).some((p) => p?.transactionId && ids.has(p.transactionId))) ||
        (bills || []).find((b) => {
          const bk = merchantKey(b.name)
          return bk && (bk.split(' ').some((w) => w.length >= 4 && key.includes(w)) || key.split(' ').some((w) => w.length >= 4 && bk.includes(w)))
        })
      found.push({
        // keyed on the shop and its latest price: importing older statements
        // changes the earliest charge, so that must not change the key
        key: `${key}|${last.cents}`,
        merchant: key,
        lastCents: last.cents,
        name: last.note,
        amount: fromCents(last.cents),
        cadence,
        monthly: fromCents(cadence === 'monthly' ? last.cents : Math.round((last.cents * 52) / 12)),
        count: charges.length,
        firstDate: charges[0].date,
        lastDate: last.date,
        nextExpected,
        // late: the next charge is a few days overdue, often the first sign
        // a cancellation worked
        status: stopped ? 'stopped' : lateBy > 2 ? 'late' : 'active',
        billId: bill?.id || null,
        categoryId: cl[cl.length - 1].categoryId || null,
        transactionIds: cl.map((r) => r.id),
        prevCents: change ? change.prevCents : null,
        prevAmount: change ? fromCents(change.prevCents) : null,
        oldCount: change ? change.oldCount : 0,
        changedOn: change ? change.changedOn : null
      })
    }
  }
  const rank = { active: 0, late: 1, stopped: 2 }
  return found.sort((a, b) => rank[a.status] - rank[b.status] || b.monthly - a.monthly)
}

// Whether a found subscription is one the person hid: same shop, and a
// price within 12% (or 50c) of the one it had when hidden, so a small price
// rise or older statements arriving later don't bring it back.
export function isHiddenSubscription(sub, hidden) {
  return (hidden || []).some((h) => {
    const cut = String(h).lastIndexOf('|')
    const merchant = String(h).slice(0, cut)
    const cents = parseInt(String(h).slice(cut + 1), 10)
    if (merchant !== sub.merchant || !Number.isFinite(cents)) return false
    const near = (c) => c != null && Math.abs(c - cents) <= Math.max(Math.round(cents * 0.12), 50)
    // hidden at its old price stays hidden after a price change
    return near(sub.lastCents) || near(sub.prevCents)
  })
}

// News about repeat charges for the Dashboard: a price that went up, and a
// repeat charge that's new. One card each until "Got it" (seen keys, stored).
// A rise needs the old price to have held at least twice, so a charge in
// another currency that moves a little every month never shows. "New" needs
// the history to go back well before it started, or the first import would
// make every subscription look new.
export function subscriptionNews(subs, { today = todayLocal(), seen = [], hidden = [], since = null } = {}) {
  const seenSet = new Set(seen || [])
  const out = []
  for (const s of subs || []) {
    if (s.status !== 'active' || isHiddenSubscription(s, hidden)) continue
    if (s.prevCents != null && s.lastCents - s.prevCents >= 10 && s.oldCount >= 2 && s.changedOn && daysBetween(s.changedOn, today) <= 60) {
      const seenKey = `${s.merchant}|up|${s.lastCents}`
      if (!seenSet.has(seenKey)) out.push({ kind: 'up', sub: s, seenKey, at: s.changedOn })
      continue
    }
    const young = s.cadence === 'weekly' ? s.count <= 6 : s.count <= 4
    if (s.prevCents == null && young && !s.billId && since && since <= addDays(s.firstDate, -45) && daysBetween(s.firstDate, today) <= 150) {
      const seenKey = `${s.merchant}|new`
      if (!seenSet.has(seenKey)) out.push({ kind: 'new', sub: s, seenKey, at: s.firstDate })
    }
  }
  return out.sort((a, b) => (a.kind === b.kind ? b.at.localeCompare(a.at) : a.kind === 'up' ? -1 : 1)).slice(0, 3)
}

export async function getSubNewsSeen() {
  return load(KEYS.subNewsSeen, [])
}

export async function markSubNewsSeen(key) {
  const list = new Set(load(KEYS.subNewsSeen, []))
  list.add(key)
  save(KEYS.subNewsSeen, [...list])
  return [...list]
}

// Repeat charges the person has said aren't subscriptions. Keyed by the
// detector's key (shop + first amount), kept on the device and in backups.
export async function getHiddenSubscriptions() {
  return load(KEYS.hiddenSubscriptions, [])
}

export async function setSubscriptionHidden(key, hidden) {
  const list = new Set(load(KEYS.hiddenSubscriptions, []))
  if (hidden) list.add(key)
  else list.delete(key)
  save(KEYS.hiddenSubscriptions, [...list])
  return [...list]
}

// Repeat charges the person has said aren't bills (the × on Bills). Kept
// apart from the hidden subscriptions, so saying a charge isn't a bill
// doesn't also take it off Subscriptions.
export async function getNotBills() {
  return load(KEYS.notBills, [])
}

export async function setNotBill(key) {
  const list = new Set(load(KEYS.notBills, []))
  list.add(key)
  save(KEYS.notBills, [...list])
  return [...list]
}

// --- Savings goals ----------------------------------------------------
// A savings card can carry a goal: a target and the date it's needed by.
// Stored as { target: cents, by: 'YYYY-MM-DD' }; null removes it.
export async function setBalanceGoal(accountId, goal) {
  const accounts = loadBalancesRaw()
  const account = accounts.find((a) => a.id === accountId)
  if (!account) return null
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(goal?.by || '')
  if (goal && validDate && account.type === 'debt') {
    // A debt's goal is paying it off: target 0 by a date. Remembering where it
    // started lets the ring show how much of it is gone.
    const startValue = account.goal?.startValue ?? (latestEntry(account)?.value || 0)
    // The day the goal was set, so its progress can count from the highest
    // the debt has been since then (goalProgress).
    const setOn = account.goal?.setOn || (account.goal ? undefined : todayLocal())
    account.goal = { target: 0, by: goal.by, startValue, ...(setOn ? { setOn } : {}) }
  } else if (goal && goal.target > 0 && validDate) {
    const tripSlug = goal.tripSlug !== undefined ? goal.tripSlug : account.goal?.tripSlug
    account.goal = { target: toCents(goal.target), by: goal.by, ...(tripSlug ? { tripSlug } : {}) }
  } else {
    delete account.goal
  }
  save(KEYS.balances, accounts)
  return toDisplayBalanceAccount(account)
}

// How a goal is doing. Counts the paydays still to come up to the goal date
// (the current period counts too while its transfer bill is unpaid), and
// checks whether the linked transfer bill, paid each of those times, gets
// there. Without a linked bill it reports what each payday would need.
export function goalProgress(account, bills, payDay, today = todayLocal()) {
  if (!account?.goal) return null
  const current = toCents(latestEntry(account)?.value || 0)
  const target = toCents(account.goal.target)
  const bill = (bills || []).find((b) => b.balanceAccountId === account.id)
  const [ty, tm, td] = today.split('-').map(Number)
  const todayTs = utcDate(ty, tm, td).getTime()
  const [by, bm, bd] = account.goal.by.split('-').map(Number)
  const byTs = utcDate(by, bm, bd).getTime()

  let paydaysLeft = 0
  let key = currentPeriodKey(payDay, today)
  for (let guard = 0; guard < 240; guard++, key = shiftMonthPrefix(key, 1)) {
    const startTs = periodBounds(key, payDay).start.getTime()
    if (startTs > byTs) break
    if (bill && !billAppliesTo(bill, key)) continue
    const pending = startTs > todayTs || (bill && !bill.payments?.[key])
    if (pending) paydaysLeft++
  }

  const isDebt = account.type === 'debt'
  // Savings count up to the target; a debt counts down to it (zero). Interest
  // isn't modelled, so a debt's figure is what's owed now, paid down evenly.
  const remaining = isDebt ? Math.max(0, current - target) : Math.max(0, target - current)
  const perPayday = bill ? toCents(bill.amount) : 0
  const neededPerPayday = paydaysLeft > 0 ? Math.ceil(remaining / paydaysLeft) : remaining
  const reached = isDebt ? current <= target : current >= target
  const onTrack = reached || (paydaysLeft > 0 && perPayday * paydaysLeft >= remaining)
  let start = isDebt ? toCents(account.goal.startValue ?? 0) : 0
  // A debt can grow after its goal is set. Counted from the old start, the
  // ring sat at 0% while the pill said On track. It now counts from the
  // highest the debt has been since the goal was set.
  let high = null
  if (isDebt && start > 0 && Array.isArray(account.entries)) {
    let since
    if (account.goal.setOn) {
      since = account.entries.filter((e) => e.date >= account.goal.setOn)
    } else {
      // Older goals have no date. The start was the newest figure when the
      // goal was set, so count from the oldest entry with that figure.
      const desc = sortedEntries(account)
      let anchor = -1
      desc.forEach((e, i) => {
        if (toCents(e.value) === start) anchor = i
      })
      since = anchor === -1 ? [] : desc.slice(0, anchor + 1)
    }
    const peak = since.reduce((m, e) => Math.max(m, toCents(e.value)), start)
    if (peak > start) {
      start = peak
      high = fromCents(peak)
    }
  }
  // A debt paid down by its linked bill: the day of the last payment it
  // takes at the bill's amount, counting the same paydays as paydaysLeft.
  // Interest isn't counted, so the screen says it may take a little longer.
  let payoffDate = null
  if (isDebt && bill && perPayday > 0 && remaining > 0) {
    let need = Math.ceil(remaining / perPayday)
    let k = currentPeriodKey(payDay, today)
    for (let guard = 0; guard < 240 && need > 0; guard++, k = shiftMonthPrefix(k, 1)) {
      if (!billAppliesTo(bill, k)) continue
      if (periodBounds(k, payDay).start.getTime() > todayTs || !bill.payments?.[k]) {
        need--
        if (need === 0) payoffDate = billDateWithinPeriod(k, payDay, bill.dueDay || 1)
      }
    }
  }
  const fraction = isDebt
    ? start > 0
      ? Math.min(1, Math.max(0, (start - current) / start))
      : reached
        ? 1
        : 0
    : target > 0
      ? Math.min(1, current / target)
      : 0
  return {
    kind: isDebt ? 'debt' : 'savings',
    remaining: fromCents(remaining),
    current: fromCents(current),
    target: fromCents(target),
    by: account.goal.by,
    fraction,
    paydaysLeft,
    perPayday: fromCents(perPayday),
    neededPerPayday: fromCents(neededPerPayday),
    hasBill: Boolean(bill),
    payoffDate,
    high,
    reached,
    onTrack
  }
}

// A debt with no goal: when it would be paid off at the usual payment,
// worked out from the last 3 times it went down. Nothing while there are
// fewer than 3 payments, while it owes more now than before them, or when
// the payments come too far apart to call a rhythm. Display units.
export function debtPayoff(account, today = todayLocal()) {
  if (account?.type !== 'debt' || !Array.isArray(account.entries) || !account.entries.length) return null
  const asc = sortedEntries(account).reverse()
  const current = toCents(asc[asc.length - 1].value)
  if (current <= 0) return null
  const drops = []
  for (let i = 1; i < asc.length; i++) {
    const before = toCents(asc[i - 1].value)
    const cut = before - toCents(asc[i].value)
    if (cut > 0) drops.push({ date: asc[i].date, cents: cut, before })
  }
  if (drops.length < 3) return null
  const last3 = drops.slice(-3)
  if (current >= last3[0].before) return null
  const usual = Math.round(last3.reduce((sum, d) => sum + d.cents, 0) / 3)
  const gap = Math.round((daysBetween(last3[0].date, last3[1].date) + daysBetween(last3[1].date, last3[2].date)) / 2)
  if (gap < 5 || gap > 70) return null
  const payments = Math.ceil(current / usual)
  if (payments > 120) return null
  const from = last3[2].date
  let date
  if (gap >= 26 && gap <= 35) {
    // monthly: the same day of the month, n months on
    const [y, m, d] = from.split('-').map(Number)
    const total = y * 12 + (m - 1) + payments
    const key = `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
    date = `${key}-${String(Math.min(d, daysInMonth(key))).padStart(2, '0')}`
  } else {
    date = addDays(from, payments * gap)
  }
  if (date < today) return null
  return { date, usual: fromCents(usual), payments }
}

// The bills still to pay in the next few days (today included): this
// period's and the next one's, unpaid, soonest first. Display units.
export function upcomingBills({ bills, payDay, today = todayLocal(), days = 7 }) {
  const last = addDays(today, days - 1)
  const found = new Map()
  let key = currentPeriodKey(payDay, today)
  for (let i = 0; i < 2; i++, key = shiftMonthPrefix(key, 1)) {
    for (const b of bills || []) {
      if (!billAppliesTo(b, key) || b.payments?.[key]) continue
      const date = billDateWithinPeriod(key, payDay, b.dueDay || 1)
      if (date < today || date > last) continue
      if (!found.has(b.id) || found.get(b.id).date > date) found.set(b.id, { bill: b, date, periodKey: key })
    }
  }
  return [...found.values()].sort((a, b) => a.date.localeCompare(b.date) || b.bill.amount - a.bill.amount)
}

// Net worth at the end of each of the last few pay periods, and now: what's
// in the spending accounts, plus savings, less debts. Owed to you is left
// out, and so are card and pot accounts, which Balances already holds as a
// debt or savings. An account's figure on an earlier day comes back from its
// anchor through the rows logged since. Display units; points with nothing
// known yet are dropped.
export function netWorthHistory({ accounts, transactions, balances, bills, payDay, today = todayLocal(), periods = 5 }) {
  const spending = (accounts || []).filter((a) => a.anchor?.enabled && accountRole(a, bills, balances) === 'spending')
  const firstData = [
    ...(transactions || []).map((t) => t.date),
    ...(balances || []).filter((b) => b.type !== 'owed').flatMap((b) => (b.entries || []).map((e) => e.date))
  ].reduce((m, d) => (!m || d < m ? d : m), null)
  if (!firstData) return []
  const valueAt = (account, day) => {
    let best = null
    for (const e of account.entries || []) if (e.date <= day && (!best || e.date >= best.date)) best = e
    return best ? toCents(best.value) : 0
  }
  const at = (day) => {
    let acct = 0
    for (const a of spending) {
      const open = a.anchor.openingDate
      let c = toCents(a.anchor.openingValue)
      for (const t of transactions || []) {
        const m = movementFor(t, a.id, accounts)
        if (!m) continue
        if (t.date >= open && t.date <= day) c += m
        else if (t.date > day && t.date < open) c -= m
      }
      acct += c
    }
    let savings = 0
    let debts = 0
    for (const b of balances || []) {
      if (b.type === 'savings') savings += valueAt(b, day)
      else if (b.type === 'debt') debts += valueAt(b, day)
    }
    return { day, net: fromCents(acct + savings - debts), accounts: fromCents(acct), savings: fromCents(savings), debts: fromCents(debts) }
  }
  const nowKey = currentPeriodKey(payDay, today)
  const out = []
  for (let i = periods; i >= 1; i--) {
    const key = shiftMonthPrefix(nowKey, -i)
    const { end } = periodIsoBounds(key, payDay)
    if (end < firstData) continue
    out.push({ ...at(end), periodKey: key })
  }
  out.push({ ...at(today), periodKey: nowKey, now: true })
  return out
}

// Where the money went this period by shop: the top few, each with how
// much it changed against the whole of last period. Transfers, bill
// payments, categories kept out of the totals and payments with no name are
// left out; a refund from a shop comes off it. Display units.
export function topShops({ transactions, bills, categories, periodKey, payDay, limit = 5 }) {
  const excluded = new Set((categories || []).filter(isExcludedFromTotals).map((c) => c.id))
  const incomeCats = new Set((categories || []).filter((c) => c.kind === 'income').map((c) => c.id))
  const billTx = new Set()
  for (const b of bills || []) for (const p of Object.values(b.payments || {})) if (p?.transactionId) billTx.add(p.transactionId)
  const prevKey = shiftMonthPrefix(periodKey, -1)
  const shops = new Map()
  for (const t of transactions || []) {
    if (isTransfer(t) || excluded.has(t.categoryId) || billTx.has(t.id) || t.autoBalanceAccountId || !t.note) continue
    // money in counts only as a refund, under a spending category
    if (t.type !== 'expense' && !(t.type === 'income' && !incomeCats.has(t.categoryId))) continue
    const now = inPeriod(t.date, periodKey, payDay)
    const before = !now && inPeriod(t.date, prevKey, payDay)
    if (!now && !before) continue
    const key = shopKey(t.note)
    if (!key) continue
    if (!shops.has(key)) shops.set(key, { key, cents: 0, prevCents: 0, count: 0, names: new Map(), splits: new Set() })
    const s = shops.get(key)
    const signed = t.type === 'expense' ? toCents(t.amount) : -toCents(t.amount)
    if (now) {
      s.cents += signed
      if (t.type === 'expense') {
        // the parts of a split are one visit
        const visit = t.splitId || t.id
        if (!s.splits.has(visit)) {
          s.splits.add(visit)
          s.count++
        }
        const name = t.note.replace(/[\s*#]+\d[\d\s*#/-]*$/, '').trim() || t.note
        s.names.set(name, (s.names.get(name) || 0) + 1)
      }
    } else s.prevCents += signed
  }
  return [...shops.values()]
    .filter((s) => s.cents > 0 && s.count > 0)
    .sort((a, b) => b.cents - a.cents)
    .slice(0, limit)
    .map((s) => ({
      key: s.key,
      name: [...s.names.entries()].sort((a, b) => b[1] - a[1])[0][0],
      amount: fromCents(s.cents),
      count: s.count,
      prevAmount: fromCents(Math.max(0, s.prevCents)),
      change: s.prevCents > 0 ? fromCents(s.cents - s.prevCents) : null,
      isNew: s.prevCents <= 0
    }))
}

// --- Summaries -------------------------------------------------------
// All internal arithmetic here runs in integer cents; only the final
// numbers handed back to the UI are converted to decimal, so summing
// dozens of transactions can't accumulate float rounding drift.

// Money in filed under a spending category (see getMonthSummary).
const isRefundIn = (categories) => {
  const spending = new Set((categories || []).filter((c) => c.kind !== 'income').map((c) => c.id))
  return (t) => t.type === 'income' && spending.has(t.categoryId)
}

export async function getMonthSummary(monthPrefix, payDayOverride) {
  const payDay = payDayOverride ?? (await getPayDay())
  const periodKey = monthPrefix || currentPeriodKey(payDay)
  const transactions = loadTransactionsRaw()
  const categories = loadCategoriesRaw()
  const inMonth = transactions.filter((t) => inPeriod(t.date, periodKey, payDay))
  const prevMonthPrefix = shiftMonthPrefix(periodKey, -1)
  const inPrevMonth = transactions.filter((t) => inPeriod(t.date, prevMonthPrefix, payDay))

  const excluded = excludedCategoryIds(categories)
  const counted = (t) => !excluded.has(t.categoryId)
  // a limit set for this period only (payday plan) replaces the usual one
  const overrides = load(KEYS.periodLimits, {})[periodKey] || {}
  const baseBudget = (c) => (c.id in overrides ? overrides[c.id] : c.monthlyBudget)

  // Money in under a spending category is a refund or someone's share paid
  // back (a refunded order, family's part of a trip): it comes off that
  // category's spending, and off the period's spending, instead of counting
  // as income. Income minus spending stays the same either way.
  const refund = isRefundIn(categories)
  const spentCents =
    inMonth.filter((t) => counted(t) && t.type === 'expense').reduce((sum, t) => sum + t.amount, 0) -
    inMonth.filter((t) => counted(t) && refund(t)).reduce((sum, t) => sum + t.amount, 0)
  const incomeCents = inMonth.filter((t) => counted(t) && t.type === 'income' && !refund(t)).reduce((sum, t) => sum + t.amount, 0)

  // a category can't go below nothing spent, even when more came back
  const catSpentInCents = (list, categoryId) =>
    Math.max(
      0,
      list
        .filter((t) => counted(t) && t.categoryId === categoryId && (t.type === 'expense' || refund(t)))
        .reduce((sum, t) => sum + (t.type === 'expense' ? t.amount : -t.amount), 0)
    )

  const catReceivedInCents = (list, categoryId) =>
    list.filter((t) => counted(t) && t.type === 'income' && t.categoryId === categoryId).reduce((sum, t) => sum + t.amount, 0)

  // Rollover: a category can carry an underspent amount from last month
  // into this month's effective budget, one month back only.
  const effectiveBudgetCents = (c) => {
    const base = baseBudget(c)
    if (base == null) return null
    if (!c.rollover || c.id in overrides) return base
    const prevSpentCents = catSpentInCents(inPrevMonth, c.id)
    const leftover = Math.max(0, c.monthlyBudget - prevSpentCents)
    return c.monthlyBudget + leftover
  }

  // An excluded category's budget has nothing to be spent against, so it must
  // not inflate the overall budget figure either.
  const budgeted = categories.filter((c) => c.kind !== 'income' && baseBudget(c) != null && !excluded.has(c.id))
  const budgetCents = budgeted.length
    ? budgeted.reduce((sum, c) => sum + effectiveBudgetCents(c), 0)
    : incomeCents

  const byCategory = categories
    // out of the totals means out of the breakdown and the donut: no slice of
    // a pie it is not part of
    .filter((c) => c.kind !== 'income' && !excluded.has(c.id))
    .map((c) => {
      const catSpentCents = catSpentInCents(inMonth, c.id)
      const prevSpentCents = catSpentInCents(inPrevMonth, c.id)
      const effBudgetCents = effectiveBudgetCents(c)
      return {
        ...c,
        monthlyBudget: baseBudget(c) == null ? null : fromCents(baseBudget(c)),
        ...(c.id in overrides ? { periodOnly: true, usualBudget: c.monthlyBudget == null ? null : fromCents(c.monthlyBudget) } : {}),
        spent: fromCents(catSpentCents),
        prevSpent: fromCents(prevSpentCents),
        effectiveBudget: effBudgetCents == null ? null : fromCents(effBudgetCents),
        _spentCents: catSpentCents
      }
    })
    // Archived categories drop out of the list once they have no spend
    // left in this period, so they don't clutter the dashboard forever —
    // but stay visible for any period where they still have real history.
    .filter((c) => !c.archived || c._spentCents > 0)
    .map(({ _spentCents, ...rest }) => rest)

  // Where the money came from, mirroring byCategory. Income has no budget or
  // rollover, so a category is just itself plus what it brought in — this
  // period and last, for the same comparison the expense rows show.
  const byIncomeCategory = categories
    .filter((c) => c.kind === 'income' && !excluded.has(c.id))
    .map((c) => {
      const receivedCents = catReceivedInCents(inMonth, c.id)
      return {
        ...c,
        received: fromCents(receivedCents),
        prevReceived: fromCents(catReceivedInCents(inPrevMonth, c.id)),
        _receivedCents: receivedCents
      }
    })
    .filter((c) => !c.archived || c._receivedCents > 0)
    .sort((a, b) => b._receivedCents - a._receivedCents)
    .map(({ _receivedCents, ...rest }) => rest)

  return {
    spent: fromCents(spentCents),
    income: fromCents(incomeCents),
    budget: fromCents(budgetCents),
    left: fromCents(incomeCents - spentCents),
    byCategory,
    byIncomeCategory
  }
}

// Total expense spend per month for the last `count` months (including
// the given month), oldest first, for a simple trend chart.
export async function getRecentMonthTotals(monthPrefix, count = 3, payDayOverride) {
  const payDay = payDayOverride ?? (await getPayDay())
  const periodKey = monthPrefix || currentPeriodKey(payDay)
  const transactions = loadTransactionsRaw()
  const categories = loadCategoriesRaw()
  const excluded = excludedCategoryIds(categories)
  const counted = (t) => !excluded.has(t.categoryId)
  const refund = isRefundIn(categories)
  const months = []
  for (let i = count - 1; i >= 0; i--) {
    months.push(shiftMonthPrefix(periodKey, -i))
  }
  return months.map((m) => {
    const inThisPeriod = transactions.filter((t) => inPeriod(t.date, m, payDay))
    const refundCents = inThisPeriod.filter((t) => counted(t) && refund(t)).reduce((sum, t) => sum + t.amount, 0)
    const totalCents = inThisPeriod.filter((t) => counted(t) && t.type === 'expense').reduce((sum, t) => sum + t.amount, 0) - refundCents
    const incomeCents = inThisPeriod.filter((t) => counted(t) && t.type === 'income').reduce((sum, t) => sum + t.amount, 0) - refundCents
    return { month: m, total: fromCents(totalCents), income: fromCents(incomeCents) }
  })
}

// --- Balances -------------------------------------------------------
// Named accounts (debts, savings pots, or money owed to you) with a
// history of dated entries, so a running total can be tracked over
// time, the same way the spreadsheet tracks car loan and credit union
// balances.

function loadBalancesRaw() {
  return load(KEYS.balances, [])
}

function toDisplayBalanceAccount(a) {
  return {
    ...a,
    entries: a.entries.map((e) => ({ ...e, value: fromCents(e.value) })),
    ...(a.goal
      ? {
          goal: {
            ...a.goal,
            target: fromCents(a.goal.target),
            ...(a.goal.startValue != null ? { startValue: fromCents(a.goal.startValue) } : {})
          }
        }
      : {})
  }
}

export async function getBalances() {
  return loadBalancesRaw().map(toDisplayBalanceAccount)
}

export async function addBalanceAccount({ name, type, icon, openingValue, date }) {
  const accounts = loadBalancesRaw()
  const palette = accentPalette[accounts.length % accentPalette.length]
  const defaultIcon = type === 'debt' ? 'ti-credit-card' : type === 'owed' ? 'ti-user' : 'ti-pig-money'
  const record = {
    id: id(),
    name,
    type, // 'debt' | 'savings' | 'owed'
    icon: icon || defaultIcon,
    ...palette,
    entries: [{ date: date || todayLocal(), value: toCents(openingValue) }]
  }
  accounts.push(record)
  save(KEYS.balances, accounts)
  return toDisplayBalanceAccount(record)
}

export async function addBalanceEntry(accountId, { date, value }) {
  const accounts = loadBalancesRaw()
  const account = accounts.find((a) => a.id === accountId)
  if (!account) return null
  account.entries.push({ date, value: toCents(value) })
  save(KEYS.balances, accounts)
  return toDisplayBalanceAccount(account)
}

export async function deleteBalanceAccount(accountId) {
  const accounts = loadBalancesRaw()
  save(
    KEYS.balances,
    accounts.filter((a) => a.id !== accountId)
  )
}

// Sorted most-recent-first. When two entries share the same date (e.g.
// two updates logged the same day), the one added later in the array
// is the more recent one, so ties break on original position, not just
// the date string.
function sortedEntries(account) {
  return account.entries
    .map((e, i) => ({ ...e, _i: i }))
    .sort((a, b) => byDateDesc(a.date, b.date) || b._i - a._i)
}

export function latestEntry(account) {
  return sortedEntries(account)[0]
}

export function previousEntry(account) {
  return sortedEntries(account)[1]
}

// --- Backup and restore -------------------------------------------------------
// Exports every stored key as one JSON file the person can save, and
// restores it wholesale on another device or after clearing browser
// data. Every export is tagged with a schema version, export date, and
// app version, so a restore of an older backup (still in decimal money
// format, from before this version) is detected and converted rather
// than silently corrupting figures.

export async function exportBackup() {
  const data = {
    schemaVersion: SCHEMA_VERSION,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString()
  }
  for (const key of Object.values(KEYS)) {
    const raw = localStorage.getItem(key)
    if (raw) data[key] = JSON.parse(raw)
  }
  return data
}

// A human-readable summary of what a backup file contains, for showing
// a preview before actually restoring anything.
export function summarizeBackup(data) {
  const issues = []
  if (!data || typeof data !== 'object') {
    return { issues: ['backupNotGild'], valid: false }
  }
  const version = data.schemaVersion || 1
  const hasAnyData = Object.values(KEYS).some((k) => data[k] !== undefined)
  if (!hasAnyData) {
    // Nothing to restore, so notes about conversion would only confuse.
    return { valid: false, version, exportedAt: data.exportedAt || null, appVersion: data.appVersion || null, issues: ['backupNoData'] }
  }
  if (!data.schemaVersion) {
    issues.push('backupOlderVersion')
  }
  if (version > SCHEMA_VERSION) {
    issues.push('backupNewerVersion')
  }
  return {
    valid: hasAnyData,
    version,
    exportedAt: data.exportedAt || null,
    appVersion: data.appVersion || null,
    transactions: (data[KEYS.transactions] || []).length,
    categories: (data[KEYS.categories] || []).length,
    bills: (data[KEYS.bills] || []).length,
    balances: (data[KEYS.balances] || []).length,
    currency: data[KEYS.currency]?.code || null,
    language: data[KEYS.language] || null,
    issues
  }
}

export async function importBackup(data) {
  const importedVersion = data.schemaVersion || 1
  const payload = { ...data }
  delete payload.schemaVersion
  delete payload.appVersion
  delete payload.exportedAt

  if (importedVersion < SCHEMA_VERSION) {
    // The backup predates the cents migration — its money fields are
    // still plain decimals, so convert them the same way a first
    // load of old data would.
    if (payload[KEYS.transactions]) {
      payload[KEYS.transactions].forEach((t) => {
        if (typeof t.amount === 'number') t.amount = toCents(t.amount)
      })
    }
    if (payload[KEYS.categories]) {
      payload[KEYS.categories].forEach((c) => {
        if (typeof c.monthlyBudget === 'number') c.monthlyBudget = toCents(c.monthlyBudget)
      })
    }
    if (payload[KEYS.bills]) {
      payload[KEYS.bills].forEach((b) => {
        if (typeof b.amount === 'number') b.amount = toCents(b.amount)
      })
    }
    if (payload[KEYS.balances]) {
      payload[KEYS.balances].forEach((a) => {
        (a.entries || []).forEach((e) => {
          if (typeof e.value === 'number') e.value = toCents(e.value)
        })
      })
    }
  }

  for (const key of Object.values(KEYS)) {
    if (payload[key] !== undefined) {
      save(key, payload[key])
    }
  }
  localStorage.setItem(KEYS.schemaVersion, String(SCHEMA_VERSION))
}

// --- Split payments ------------------------------------------------------
// One payment across several categories (a supermarket shop that's partly
// household). Each part is its own row sharing a splitId, with the same date,
// note, account and bank text, so budgets, totals and search need nothing
// new. A statement row is matched against the parts added together.

// Whether a payment can be split: not a bill's payment or a transfer, and not
// one that moved a Balances card by itself (those carry one fixed amount).
export function canSplit(tx, bills) {
  if (!tx || isTransfer(tx) || tx.autoBalanceEntryId) return false
  if (!tx.id) return true
  return !(bills || []).some((b) => Object.values(b.payments || {}).some((p) => p?.transactionId === tx.id))
}

// The parts of the split a payment belongs to, in the order they were made.
export function splitParts(tx, transactions) {
  if (!tx?.splitId) return tx ? [tx] : []
  return (transactions || []).filter((t) => t.splitId === tx.splitId)
}

// Saves a split. base: the shared fields { type, date, note, accountId, fx? }
// (amounts in display units); parts: [{ id?, categoryId, amount }]. A part
// with an id updates that row, one without adds a row, and rows of the split
// left out are deleted. The foreign amount, if any, is shared out in the same
// proportions. Returns the saved parts.
export async function saveSplit(anchorId, base, parts) {
  const list = loadTransactionsRaw()
  const anchor = anchorId ? list.find((t) => t.id === anchorId) : null
  const splitId = anchor?.splitId || id()
  const groupIds = anchor?.splitId ? list.filter((t) => t.splitId === anchor.splitId).map((t) => t.id) : anchor ? [anchor.id] : []
  const centsList = parts.map((p) => toCents(p.amount))
  const total = centsList.reduce((a, b) => a + b, 0)
  let fxLeft = base.fx?.cents || 0
  const shared = {
    type: base.type,
    date: base.date,
    note: base.note,
    accountId: base.accountId,
    ...(anchor?.bankNote ? { bankNote: anchor.bankNote } : {}),
    ...(anchor?.source ? { source: anchor.source } : {}),
    ...(anchor?.cardName ? { cardName: anchor.cardName } : {}),
    // the trip goes with every part (see tripSpend.js)
    ...('trip' in base ? { trip: base.trip, tripPrivate: !!base.tripPrivate } : anchor?.trip !== undefined ? { trip: anchor.trip } : {}),
    ...(!('trip' in base) && anchor?.tripPrivate ? { tripPrivate: true } : {})
  }
  const keep = new Set(parts.filter((p) => p.id).map((p) => p.id))
  for (const gid of groupIds) if (!keep.has(gid)) await deleteTransaction(gid)
  const saved = []
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]
    let fx = null
    if (base.fx && total > 0) {
      const share = i === parts.length - 1 ? fxLeft : Math.round((base.fx.cents * centsList[i]) / total)
      fxLeft -= share
      fx = share > 0 ? { ...base.fx, cents: share } : null
    }
    const fields = { ...shared, categoryId: p.categoryId, amount: p.amount, splitId, fx }
    if (p.id && groupIds.includes(p.id)) saved.push(await updateTransaction(p.id, fields))
    else saved.push(await addTransaction(fx ? fields : (({ fx: _f, ...rest }) => rest)(fields)))
  }
  return saved
}

// Puts a split back together as one payment: this row takes the fields
// given (its total and category), the other parts go.
export async function unsplitTransaction(txId, fields) {
  const list = loadTransactionsRaw()
  const tx = list.find((t) => t.id === txId)
  if (!tx) return null
  if (tx.splitId) {
    for (const other of list.filter((t) => t.splitId === tx.splitId && t.id !== txId)) await deleteTransaction(other.id)
  }
  await updateTransaction(txId, fields)
  const after = loadTransactionsRaw()
  const row = after.find((t) => t.id === txId)
  if (row) {
    delete row.splitId
    save(KEYS.transactions, after)
  }
  return row ? toDisplayTransaction(row) : null
}

// --- Repeat charges as bills -------------------------------------------------
// A repeat charge turned into a bill: if this period's charge is already in,
// the new bill is ticked as paid by it, so it doesn't show as unpaid.
export async function linkBillToCharge(billId, transactionIds, periodKey, payDay) {
  const bills = loadBillsRaw()
  const bill = bills.find((b) => b.id === billId)
  if (!bill) return null
  const ids = new Set(transactionIds || [])
  const usedIds = new Set(bills.flatMap((b) => Object.values(b.payments || {}).map((p) => p?.transactionId)).filter(Boolean))
  const charge = loadTransactionsRaw()
    .filter((t) => ids.has(t.id) && !usedIds.has(t.id) && inPeriod(t.date, periodKey, payDay))
    .sort((a, b) => b.date.localeCompare(a.date))[0]
  if (!charge || bill.payments?.[periodKey]) return toDisplayBill(bill)
  bill.payments = bill.payments || {}
  bill.payments[periodKey] = { paidDate: charge.date, transactionId: charge.id }
  save(KEYS.bills, bills)
  return toDisplayBill(bill)
}

// --- Payday review -------------------------------------------------------
// A look back at one pay period: what came in and went out, what was kept,
// each budget over or under, the bills never ticked, the biggest spends, and
// how it compares with the period before. Display units throughout.

// A Balances card's value at the end of a day (its latest entry on or before it).
// Same order as latestEntry: on one day, the entry added last wins.
function valueOn(account, isoDay) {
  let best = null
  for (const e of account.entries || []) {
    if (e.date <= isoDay && (!best || e.date >= best.date)) best = e
  }
  return best ? best.value : null
}

export async function getPeriodReview(periodKey, payDayOverride) {
  const payDay = payDayOverride ?? (await getPayDay())
  const summary = await getMonthSummary(periodKey, payDay)
  const prev = await getMonthSummary(shiftMonthPrefix(periodKey, -1), payDay)
  const { start, end } = periodIsoBounds(periodKey, payDay)
  const categories = loadCategoriesRaw()
  const excluded = excludedCategoryIds(categories)
  const inRange = loadTransactionsRaw().filter((t) => inPeriod(t.date, periodKey, payDay))
  const spends = inRange.filter((t) => t.type === 'expense' && !excluded.has(t.categoryId) && !isTransfer(t))

  // Budgets: each one that had a limit, the most over first.
  const budgets = summary.byCategory
    .filter((c) => c.effectiveBudget != null && c.effectiveBudget > 0)
    .map((c) => ({
      id: c.id,
      name: c.name,
      icon: c.icon,
      accent: c.accent,
      spent: c.spent,
      budget: c.effectiveBudget,
      diff: Math.round((c.spent - c.effectiveBudget) * 100) / 100
    }))
    .sort((a, b) => b.diff - a.diff)

  // Bills due that period, and the ones never ticked.
  const due = loadBillsRaw().filter((b) => billAppliesTo(b, periodKey))
  const unpaid = due.filter((b) => !b.payments?.[periodKey])

  // The three biggest spends; the parts of a split count as one.
  const merged = new Map()
  for (const t of spends) {
    const k = t.splitId || t.id
    const m = merged.get(k)
    if (m) m.amount += t.amount
    else merged.set(k, { id: t.id, note: t.note || '', categoryId: t.categoryId, date: t.date, amount: t.amount, split: Boolean(t.splitId) })
  }
  const biggest = [...merged.values()]
    .sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date))
    .slice(0, 3)
    .map((x) => ({ ...x, amount: fromCents(x.amount) }))

  // Savings cards: how much they went up (or down) across the period.
  const dayBefore = new Date(Date.parse(start + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10)
  let savingsCents = 0
  for (const a of loadBalancesRaw()) {
    if (a.type !== 'savings') continue
    const before = valueOn(a, dayBefore)
    const after = valueOn(a, end)
    if (after == null) continue
    savingsCents += after - (before ?? 0)
  }

  return {
    periodKey,
    start,
    end,
    income: summary.income,
    spent: summary.spent,
    kept: summary.left,
    prevSpent: prev.spent,
    hasPrev: prev.spent > 0 || prev.income > 0,
    hasData: inRange.length > 0,
    savingsChange: fromCents(savingsCents),
    budgets,
    bills: { total: due.length, paid: due.length - unpaid.length, unpaid: unpaid.map((b) => b.name) },
    biggest
  }
}
