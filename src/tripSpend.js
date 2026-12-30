// Trip spending: the other half of the Tripsy link. A payment dated inside a
// trip from Tripsy belongs to that trip unless it's taken off it, and Gild
// sends each trip's list to Tripsy so it can show what was spent there.
//
// On a transaction:
//   trip: undefined  → follows the dates (the usual case, and every import)
//   trip: ''         → taken off ("Not for this trip")
//   trip: 'slug'     → put on that trip (picking between two on the same dates)
//   tripPrivate: true → counts here, never sent ("Keep this one off Tripsy")
//
// Only the date, the amount paid, its currency, the euro figure and the
// category name ever leave Gild. Never the note, the account or anything else:
// Tripsy is shared, so anyone with its password sees what's sent.
import { isTransfer, isExcludedFromTotals } from './db.js'

export const TRIPSY_SPEND_URL = 'https://itinerateapp.vercel.app/api/trip-spend'
const SEND_KEY = 'ft_tripsy_spend_token' // device only, like the reading key
const ON_KEY = 'ft_tripsy_send'
const SENT_KEY = 'ft_tripsy_sent'

const read = (k) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}

export const getSpendToken = () => read(SEND_KEY) || ''
export function setSpendToken(token) {
  if (token) localStorage.setItem(SEND_KEY, token.trim())
  else localStorage.removeItem(SEND_KEY)
}
export const sendingOn = () => read(ON_KEY) === '1'
export function setSendingOn(on) {
  if (on) localStorage.setItem(ON_KEY, '1')
  else localStorage.removeItem(ON_KEY)
}

// { [slug]: { sigs: { [id]: signature }, sentAt } } — what Tripsy last took
export function readSent() {
  try {
    const v = JSON.parse(read(SENT_KEY) || '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}
export const saveSent = (state) => localStorage.setItem(SENT_KEY, JSON.stringify(state))
export const clearSent = () => localStorage.removeItem(SENT_KEY)

const endOf = (trip) => trip.end || trip.start

// Trips running on a day, earliest start first.
export function tripsOn(date, trips) {
  if (!date) return []
  return (trips || [])
    .filter((t) => t.start && t.start <= date && date <= endOf(t))
    .sort((a, b) => a.start.localeCompare(b.start) || a.slug.localeCompare(b.slug))
}

// Home bills that happen to fall on trip dates (rent, the electricity, a
// streaming plan, the card repayment, health cover) were never spent there.
// A category's "Never trip spending" switch is neverTrip. Until it's set
// either way, these start on: the starter ones by id, and by name for
// categories he made himself.
const HOME_IDS = new Set(['rent', 'utilities', 'streaming', 'health'])
const HOME_NAMES = new Set(['rent', 'utilities', 'streaming', 'health', 'credit card', 'credit cards'])
const plainName = (name) =>
  String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

export function neverOnTrip(cat) {
  if (!cat) return false
  if (typeof cat.neverTrip === 'boolean') return cat.neverTrip
  return HOME_IDS.has(cat.id) || HOME_NAMES.has(plainName(cat.name))
}

// Spending that can be trip spending: not income, not a move between his own
// accounts, not a bill, not a payment into a savings or debt card, and not a
// category that's never trip spending.
export function canBeOnTrip(tx, categories) {
  if (!tx || tx.type !== 'expense') return false
  if (isTransfer(tx) || tx.source === 'bill' || tx.autoBalanceAccountId) return false
  const cat = (categories || []).find((c) => c.id === tx.categoryId)
  if (cat && (isExcludedFromTotals(cat) || neverOnTrip(cat))) return false
  return true
}

// The trip a payment is on, or null.
export function tripFor(tx, trips, categories) {
  if (!canBeOnTrip(tx, categories) || tx.trip === '') return null
  const running = tripsOn(tx.date, trips)
  if (!running.length) return null
  if (tx.trip) return running.find((t) => t.slug === tx.trip) || running[0]
  return running[0]
}

const round2 = (v) => Math.round(v * 100) / 100

// What Tripsy gets for one trip: private ones left out, nothing but these six.
export function spendItems(slug, transactions, trips, categories, homeCode = 'EUR') {
  const names = Object.fromEntries((categories || []).map((c) => [c.id, c.name]))
  return (transactions || [])
    .filter((tx) => !tx.tripPrivate && tripFor(tx, trips, categories)?.slug === slug)
    .map((tx) => {
      const fx = tx.fx && tx.fx.cents > 0 && tx.fx.currency ? tx.fx : null
      return {
        id: String(tx.id),
        date: tx.date,
        amount: fx ? round2(fx.cents / 100) : round2(Math.abs(tx.amount)),
        currency: fx ? fx.currency : homeCode,
        eur: homeCode === 'EUR' ? round2(Math.abs(tx.amount)) : null,
        category: String(names[tx.categoryId] || 'Other').slice(0, 59)
      }
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
}

const sig = (item) => JSON.stringify([item.date, item.amount, item.currency, item.eur, item.category])

// How many payments differ from what Tripsy last took for this trip.
export function waitingCount(items, sentForTrip) {
  const before = sentForTrip?.sigs || {}
  const now = Object.fromEntries(items.map((i) => [i.id, sig(i)]))
  let n = 0
  for (const id of Object.keys(now)) if (before[id] !== now[id]) n++
  for (const id of Object.keys(before)) if (!(id in now)) n++
  return n
}

// Every trip whose list has changed since the last send, with its list.
// A trip that never had anything and still has nothing isn't sent.
export function pendingTrips(trips, transactions, categories, homeCode, sent) {
  const out = []
  for (const trip of trips || []) {
    const items = spendItems(trip.slug, transactions, trips, categories, homeCode)
    const waiting = waitingCount(items, sent[trip.slug])
    if (waiting > 0) out.push({ slug: trip.slug, items, waiting })
  }
  return out
}

export class SpendError extends Error {
  constructor(kind, message) {
    super(message || kind)
    this.kind = kind // 'auth' | 'network' | 'format'
  }
}

// Sends one trip's full list; Tripsy replaces what it had for that trip.
export async function postTripSpend(token, slug, items, fetchImpl = globalThis.fetch) {
  let res
  try {
    res = await fetchImpl(TRIPSY_SPEND_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: 1, slug, items })
    })
  } catch (err) {
    throw new SpendError('network', err?.message)
  }
  if (res.status === 401 || res.status === 403) throw new SpendError('auth')
  if (!res.ok) throw new SpendError(res.status >= 400 && res.status < 500 ? 'format' : 'network', `HTTP ${res.status}`)
  return true
}

// Sends every trip that has changes. Stops at a refused key; otherwise one
// trip failing doesn't hold up the others. Returns the new sent state.
export async function sendPending({ token, trips, transactions, categories, homeCode, sent, now = Date.now(), fetchImpl }) {
  const next = { ...sent }
  const pending = pendingTrips(trips, transactions, categories, homeCode, sent)
  let error = null
  let count = 0
  for (const p of pending) {
    try {
      await postTripSpend(token, p.slug, p.items, fetchImpl)
      next[p.slug] = { sigs: Object.fromEntries(p.items.map((i) => [i.id, sig(i)])), sentAt: new Date(now).toISOString() }
      count++
    } catch (err) {
      error = err instanceof SpendError ? err.kind : 'network'
      if (error === 'auth') break
    }
  }
  return { sent: next, error, count, tried: pending.length }
}

// Gild's own view of a trip's spending: private ones included.
export function tripSpendSummary(trip, transactions, trips, categories, today) {
  const on = (transactions || []).filter((tx) => tripFor(tx, trips, categories)?.slug === trip.slug)
  const total = round2(on.reduce((s, tx) => s + Math.abs(tx.amount), 0))
  const local = on
    .filter((tx) => tx.fx?.currency && tx.fx.currency === trip.currency && trip.currency !== 'EUR')
    .reduce((s, tx) => s + tx.fx.cents, 0)
  const byCat = new Map()
  for (const tx of on) byCat.set(tx.categoryId, (byCat.get(tx.categoryId) || 0) + Math.abs(tx.amount))
  const cats = [...byCat.entries()]
    .map(([id, amt]) => ({ category: (categories || []).find((c) => c.id === id) || null, categoryId: id, total: round2(amt) }))
    .sort((a, b) => b.total - a.total)
  const last = today < endOf(trip) ? today : endOf(trip)
  const days = trip.start && today >= trip.start ? Math.round((Date.parse(last) - Date.parse(trip.start)) / 86400000) + 1 : 0
  return {
    count: on.length,
    privateCount: on.filter((tx) => tx.tripPrivate).length,
    total,
    local: local ? round2(local / 100) : 0,
    days,
    perDay: days ? round2(total / days) : 0,
    cats
  }
}
