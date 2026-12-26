import { parseAmount } from './i18n.js'

// Search looks at the note, the category's name and the amount. A search
// that reads as a number ("12,50", "€40") also finds rows of that amount,
// so "40" finds 40.00 and 40.99 but not 140.
export function matchesSearch(query, categories, lang) {
  const q = query.trim().toLowerCase()
  const names = Object.fromEntries(categories.map((c) => [c.id, (c.name || '').toLowerCase()]))
  const numeric = /^[^\d\p{L}]*\d[\d.,\s]*$/u.test(q) ? parseAmount(q.replace(/[^\d.,]/g, ''), lang) : NaN
  const hasCents = /[.,]\d{1,2}$/.test(q)
  return (tx) => {
    if ((tx.note || '').toLowerCase().includes(q)) return true
    if ((names[tx.categoryId] || '').includes(q)) return true
    if (!Number.isFinite(numeric)) return false
    const amt = Math.abs(Number(tx.amount) || 0)
    return hasCents ? Math.round(amt * 100) === Math.round(numeric * 100) : Math.floor(amt) === Math.floor(numeric)
  }
}
