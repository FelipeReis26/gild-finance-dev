import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { inPeriod, isTransfer } from '../db.js'
import { formatMoney, localeFor } from '../i18n.js'

function groupByDay(transactions) {
  const groups = {}
  for (const t of transactions) {
    groups[t.date] = groups[t.date] || []
    groups[t.date].push(t)
  }
  return groups
}

// Rows are drawn a page at a time: drawing all of them at once took
// seconds on the phone. More are added as you scroll near the end.
const PAGE = 60

// One row. Memoised, so a delete or an undo toast redraws only what changed.
const TxRow = memo(function TxRow({ tx, cat, amount, transferTag, uncategorized, billPayment, deleteLabel, onEdit, onDelete }) {
  return (
    <div className="row between list-row" style={{ gap: 8 }}>
      <button
        type="button"
        className="row gap"
        style={{ flex: 1, border: 'none', background: 'none', textAlign: 'left', cursor: 'pointer', padding: 0, minWidth: 0 }}
        onClick={() => onEdit(tx)}
      >
        <div className="icon-badge" style={{ background: cat?.tint, borderColor: cat?.borderTint }}>
          <i className={`ti ${cat?.icon || 'ti-tag'}`} style={{ color: cat?.accent }} aria-hidden="true"></i>
        </div>
        <div style={{ minWidth: 0 }}>
          <p className="row-title">
            {cat?.name || uncategorized}
            {isTransfer(tx) && <span className="tag-muted">{transferTag}</span>}
          </p>
          <p className="row-sub">{tx.note || (tx.source === 'bill' ? billPayment : '')}</p>
        </div>
      </button>
      <p className="row-amount" style={{ whiteSpace: 'nowrap', color: tx.type === 'income' ? 'var(--credit)' : 'var(--ink)' }}>
        {tx.type === 'income' ? '+' : '−'}
        {amount}
      </p>
      <button type="button" className="mini-button" onClick={(e) => onDelete(e, tx.id)} aria-label={deleteLabel}>
        <i className="ti ti-trash" aria-hidden="true"></i>
      </button>
    </div>
  )
})

export default function Transactions({ onEditTransaction, initialCategory, initialScope }) {
  const { transactions, categories, currency, language, deleteTransactionWithUndo, selectedMonth, changeMonth, payDay, periodLabel, t } =
    useApp()
  const [filter, setFilter] = useState(initialCategory || 'all')
  const [scope, setScope] = useState(initialScope || 'month')
  const [search, setSearch] = useState('')
  const money = (v) => formatMoney(language, currency, v, { decimals: 2 })
  const dayFormat = useMemo(
    () => new Intl.DateTimeFormat(localeFor(language), { weekday: 'short', day: 'numeric', month: 'short' }),
    [language]
  )
  // A row with a broken date (from before dates were checked, or synced in
  // from elsewhere) gets its own heading instead of taking the list down,
  // so it can still be opened and fixed.
  const dayLabel = (iso) => {
    const d = new Date(String(iso) + 'T00:00:00')
    return Number.isNaN(d.getTime()) ? t('noDate') : dayFormat.format(d)
  }

  // Rows get the same two handlers on every render, so memo can skip them.
  const handlers = useRef({})
  handlers.current = { onEditTransaction, deleteTransactionWithUndo }
  const onEdit = useCallback((tx) => handlers.current.onEditTransaction?.(tx), [])
  const onDelete = useCallback((e, txId) => {
    e.stopPropagation()
    handlers.current.deleteTransactionWithUndo(txId)
  }, [])

  const filtered = useMemo(() => {
    let list = scope === 'month' ? transactions.filter((tx) => inPeriod(tx.date, selectedMonth, payDay)) : transactions
    if (filter !== 'all') list = list.filter((tx) => tx.categoryId === filter)
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter((tx) => (tx.note || '').toLowerCase().includes(q))
    }
    return list
  }, [transactions, filter, scope, selectedMonth, search, payDay])

  // Back to the first page whenever the list itself changes.
  const [limit, setLimit] = useState(PAGE)
  useEffect(() => setLimit(PAGE), [filter, scope, selectedMonth, search])
  const sentinel = useRef(null)
  const more = filtered.length > limit
  useEffect(() => {
    if (!more || !sentinel.current || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setLimit((n) => n + PAGE)
    }, { rootMargin: '800px 0px' })
    io.observe(sentinel.current)
    return () => io.disconnect()
  }, [more, limit])

  const groups = useMemo(() => groupByDay(filtered.slice(0, limit)), [filtered, limit])
  const categoryById = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories])

  return (
    <div className="screen">
      <div className="card">
        <div className="segmented" style={{ marginBottom: scope === 'month' ? 14 : 0 }}>
          <button type="button" className={scope === 'month' ? 'segment-active' : ''} onClick={() => setScope('month')}>
            {t('thisMonth')}
          </button>
          <button type="button" className={scope === 'all' ? 'segment-active' : ''} onClick={() => setScope('all')}>
            {t('allTime')}
          </button>
        </div>
        {scope === 'month' && (
          <div className="row between">
            <button type="button" className="mini-button" onClick={() => changeMonth(-1)} aria-label={t('previousMonth')}>
              <i className="ti ti-chevron-left" aria-hidden="true"></i>
            </button>
            <p className="section-title" style={{ margin: 0 }}>
              {periodLabel}
            </p>
            <button type="button" className="mini-button" onClick={() => changeMonth(1)} aria-label={t('nextMonth')}>
              <i className="ti ti-chevron-right" aria-hidden="true"></i>
            </button>
          </div>
        )}
      </div>

      <input
        type="text"
        placeholder={t('searchTransactions')}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ marginBottom: 0 }}
      />

      <div className="chip-row" style={{ marginTop: 2 }}>
        <button type="button" className={filter === 'all' ? 'chip chip-active' : 'chip'} onClick={() => setFilter('all')}>
          {t('all')}
        </button>
        {categories.map((c) => (
          <button
            type="button"
            key={c.id}
            className={filter === c.id ? 'chip chip-active' : 'chip'}
            onClick={() => setFilter(c.id)}
          >
            {c.name}
          </button>
        ))}
      </div>

      {Object.keys(groups).length === 0 && <p className="muted">{t('noTransactionsHere')}</p>}

      {Object.entries(groups).map(([date, items]) => (
        <div key={date}>
          <p className="day-label">{dayLabel(date)}</p>
          <div className="stack">
            {items.map((tx) => (
              <TxRow
                key={tx.id}
                tx={tx}
                cat={categoryById[tx.categoryId]}
                amount={money(tx.amount)}
                transferTag={t('transferTag')}
                uncategorized={t('uncategorized')}
                billPayment={t('billPayment')}
                deleteLabel={t('deleteTransaction')}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </div>
        </div>
      ))}
      {more && <div ref={sentinel} style={{ height: 1 }} aria-hidden="true" />}
    </div>
  )
}
