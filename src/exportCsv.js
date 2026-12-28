// One pay period as a spreadsheet (CSV): one line per payment, oldest first,
// for the person's own records. Opens in Numbers, Excel and Google Sheets.
import { inPeriod, isTransfer } from './db.js'

// A cell, quoted when it needs to be. A cell that starts like a formula
// (=, +, -, @) gets a ' in front, so a shop name can never run as one when
// the file is opened in a spreadsheet.
export function csvCell(value) {
  let v = value == null ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

const money = (cents) => (cents / 100).toFixed(2)

// rows: the app's transactions (display units). headers: the column names in
// the person's language. Returns the file's text, with a byte-order mark so
// Excel reads accents and € right.
export function periodCsv({ transactions, categories, accounts, periodKey, payDay, currencyCode, headers, yes = 'yes' }) {
  const catName = Object.fromEntries((categories || []).map((c) => [c.id, c.name]))
  const acctName = Object.fromEntries((accounts || []).map((a) => [a.id, a.name]))
  const primary = (accounts || []).find((a) => a.primary)?.id || (accounts || [])[0]?.id
  const rows = (transactions || [])
    .filter((t) => inPeriod(t.date, periodKey, payDay))
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)))
  const lines = [headers.map(csvCell).join(',')]
  for (const t of rows) {
    const cents = Math.round(Math.abs(t.amount) * 100)
    lines.push(
      [
        t.date,
        t.note || '',
        catName[t.categoryId] || '',
        acctName[t.accountId || primary] || '',
        t.type === 'income' ? money(cents) : '',
        t.type === 'income' ? '' : money(cents),
        currencyCode,
        t.fx ? money(t.fx.cents) : '',
        t.fx ? t.fx.currency : '',
        isTransfer(t) ? yes : '',
        t.splitId ? yes : ''
      ]
        .map(csvCell)
        .join(',')
    )
  }
  return { text: '\ufeff' + lines.join('\r\n') + '\r\n', count: rows.length }
}
