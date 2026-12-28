// Payments in another currency (reais on a trip, dollars online). The payment
// is saved in the app's own currency so every total stays right, and the
// amount actually paid travels with it as `fx`:
//   fx: { currency: 'BRL', cents: 10000, rate: 6.2, rateDate: '2026-12-27', manual?: true }
// `rate` is how many of the other currency one unit of the app's currency
// buys (1 € = R$ 6.20), the way rate services quote it.
//
// Rates come from frankfurter.dev, a free rate service. Only the date and the
// two currency codes are sent. Each rate is kept on the device, so the same
// day is never asked twice and a payment can still be logged offline with the
// last rate seen.

const STORE = 'ft_fx'

// Currencies offered in the picker: the ones people travel or shop in.
export const FX_CURRENCIES = [
  'BRL', 'USD', 'GBP', 'EUR', 'CHF', 'CAD', 'AUD', 'NZD', 'JPY', 'CNY', 'HKD', 'SGD', 'THB', 'INR', 'KRW',
  'AED', 'TRY', 'MXN', 'ARS', 'CLP', 'COP', 'PEN', 'UYU', 'ZAR', 'MAD', 'EGP', 'SEK', 'NOK', 'DKK', 'ISK',
  'PLN', 'CZK', 'HUF', 'RON', 'BGN'
]

function loadStore() {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) || 'null')
    return v && typeof v === 'object' ? { rates: v.rates || {}, last: v.last || null, lastAccount: v.lastAccount || null } : { rates: {}, last: null, lastAccount: null }
  } catch {
    return { rates: {}, last: null, lastAccount: null }
  }
}

function saveStore(s) {
  // keep the newest 400 rates; a year of daily use is far less
  const keys = Object.keys(s.rates)
  if (keys.length > 400) {
    keys
      .sort((a, b) => (s.rates[a].savedAt || 0) - (s.rates[b].savedAt || 0))
      .slice(0, keys.length - 400)
      .forEach((k) => delete s.rates[k])
  }
  localStorage.setItem(STORE, JSON.stringify(s))
}

const pairKey = (base, quote, date) => `${base}>${quote}|${date}`

// The rate already known for that day, or null.
export function cachedRate(base, quote, date) {
  const r = loadStore().rates[pairKey(base, quote, date)]
  return r ? { rate: r.rate, date: r.date } : null
}

// The most recent rate known for the pair, whatever its day, or null.
export function latestCachedRate(base, quote) {
  const prefix = `${base}>${quote}|`
  let best = null
  for (const [k, r] of Object.entries(loadStore().rates)) {
    if (!k.startsWith(prefix)) continue
    if (!best || r.date > best.date) best = { rate: r.rate, date: r.date }
  }
  return best
}

function remember(base, quote, date, rate, rateDate) {
  const s = loadStore()
  s.rates[pairKey(base, quote, date)] = { rate, date: rateDate, savedAt: Date.now() }
  saveStore(s)
}

async function getJson(url, signal) {
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`rate service ${res.status}`)
  return res.json()
}

// The rate for a day: from the device when it's known, otherwise from the
// rate service. Returns { rate, date, stale? } or null when there's no rate
// at all (offline and never seen). `stale` means the service couldn't be
// reached and the last rate seen is being used instead.
export async function getRate(base, quote, date, { fetchImpl } = {}) {
  if (!base || !quote) return null
  if (base === quote) return { rate: 1, date }
  const known = cachedRate(base, quote, date)
  if (known) return known
  const doFetch = fetchImpl || ((url) => getJson(url))
  const qs = (u) => encodeURIComponent(u)
  try {
    let rate = null
    let rateDate = null
    try {
      const v2 = await doFetch(`https://api.frankfurter.dev/v2/rates?base=${qs(base)}&quotes=${qs(quote)}&date=${qs(date)}`)
      const hit = Array.isArray(v2) ? v2.find((x) => x.quote === quote) : null
      if (hit && hit.rate > 0) {
        rate = hit.rate
        rateDate = hit.date || date
      }
    } catch {
      // fall through to the older address
    }
    if (!rate) {
      const v1 = await doFetch(`https://api.frankfurter.dev/v1/${qs(date)}?base=${qs(base)}&symbols=${qs(quote)}`)
      if (v1?.rates?.[quote] > 0) {
        rate = v1.rates[quote]
        rateDate = v1.date || date
      }
    }
    if (!rate) throw new Error('no rate')
    // a rate dated after the payment (the service's "today" running ahead of
    // the phone's clock) is still the right one to use, under the payment's day
    remember(base, quote, date, rate, rateDate > date ? date : rateDate)
    return { rate, date: rateDate > date ? date : rateDate }
  } catch {
    const last = latestCachedRate(base, quote)
    return last ? { ...last, stale: true } : null
  }
}

// The app-currency amount for a foreign amount, both in cents.
export function toHomeCents(foreignCents, rate) {
  if (!(rate > 0) || !Number.isFinite(foreignCents)) return 0
  return Math.round(foreignCents / rate)
}

// A rate typed by hand ("6,2" or "6.20"), or null when it isn't one.
export function parseRate(text) {
  const n = parseFloat(String(text ?? '').trim().replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) && n > 0 && n < 1e7 ? n : null
}

// The fx record to store, or undefined when it isn't a valid one.
export function cleanFx(fx, homeCode) {
  if (!fx || typeof fx !== 'object') return undefined
  const currency = String(fx.currency || '').toUpperCase()
  if (!/^[A-Z]{3}$/.test(currency) || currency === homeCode) return undefined
  const cents = Math.round(Number(fx.cents))
  const rate = Number(fx.rate)
  if (!(cents > 0) || !(rate > 0)) return undefined
  return {
    currency,
    cents,
    rate: Math.round(rate * 1e6) / 1e6,
    ...(fx.rateDate ? { rateDate: String(fx.rateDate).slice(0, 10) } : {}),
    ...(fx.manual ? { manual: true } : {}),
    ...(fx.bank ? { bank: true } : {})
  }
}

// The currency (and account) used last for a foreign payment, so the next one
// starts from them.
export function getFxPrefs() {
  const s = loadStore()
  return { last: s.last, lastAccount: s.lastAccount }
}

export function setFxPrefs({ last, lastAccount }) {
  const s = loadStore()
  if (last !== undefined) s.last = last
  if (lastAccount !== undefined) s.lastAccount = lastAccount
  saveStore(s)
}

// Picker order: the app's currency, the last one used, then the rest.
export function currencyChoices(homeCode, last) {
  const rest = FX_CURRENCIES.filter((c) => c !== homeCode && c !== last)
  return [homeCode, ...(last && last !== homeCode ? [last] : []), ...rest]
}

// Some languages write a few currencies by their code (Italian and Spanish
// give "100,00 BRL"). Then the narrow symbol is used instead, unless that's
// one several currencies share ("$" for US and Canadian dollars).
const SHARED_SYMBOLS = new Set(['$', '¥', 'kr'])
export function currencyFormatter(locale, currency) {
  const symbol = new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'symbol' })
  const part = (f) => f.formatToParts(1).find((p) => p.type === 'currency')?.value
  if (part(symbol) !== currency) return symbol
  const narrow = new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
  const n = part(narrow)
  return n && n !== currency && !SHARED_SYMBOLS.has(n) ? narrow : symbol
}

// "R$ 100.00", "US$ 12.50": the foreign amount in the person's language.
export function formatForeign(lang, currency, cents, localeFor) {
  try {
    return currencyFormatter(localeFor(lang), currency).format(cents / 100)
  } catch {
    return `${currency} ${(cents / 100).toFixed(2)}`
  }
}

// "Brazilian real" in the person's language, for the picker.
export function currencyName(lang, code, localeFor) {
  try {
    const name = new Intl.DisplayNames([localeFor(lang)], { type: 'currency' }).of(code)
    return name ? name.charAt(0).toUpperCase() + name.slice(1) : code
  } catch {
    return code
  }
}
