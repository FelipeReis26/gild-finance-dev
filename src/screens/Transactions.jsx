import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { inPeriod, isTransfer } from '../db.js'
import { formatMoney, localeFor } from '../i18n.js'
import { formatForeign } from '../fx.js'
import { matchesSearch } from '../search.js'
import { useDesktop } from '../useDesktop.js'
import { tripFor } from '../tripSpend.js'
import { PageHead, PeriodNav } from '../components/PeriodNav.jsx'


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
const TxRow = memo(function TxRow({ tx, cat, amount, foreignAmount, tripTag, tripPrivate, privateLabel, transferTag, splitTag, uncategorized, billPayment, deleteLabel, onEdit, onDelete }) {
  return (
    <div className="row between list-row tx-row" style={{ gap: 8 }}>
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
          <p className="row-title">{cat?.name || uncategorized}</p>
          {/* The transfer tag sits beside the note, where a long translation
              (TRANSFERÊNCIA) can't run into the amount. */}
          <p className="row-sub">
            <span className="tx-note">{tx.note || (tx.source === 'bill' ? billPayment : '')}</span>
            {foreignAmount && <span className="tx-fx">{foreignAmount}</span>}
            {isTransfer(tx) && <span className="tag-muted">{transferTag}</span>}
            {tx.splitId && <span className="tag-muted">{splitTag}</span>}
            {tripTag && <TripTag label={tripTag} isPrivate={tripPrivate} privateLabel={privateLabel} />}
          </p>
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

// The trip a payment is on (tripSpend.js), with a lock when it's kept off Tripsy.
function TripTag({ label, isPrivate, privateLabel }) {
  return (
    <span className={`tag-trip${isPrivate ? ' is-private' : ''}`} title={isPrivate ? privateLabel : undefined}>
      {isPrivate && <i className="ti ti-lock" aria-label={privateLabel}></i>}
      {label}
    </span>
  )
}

export default function Transactions({ onEditTransaction, initialCategory, initialScope }) {
  const { transactions, categories, accounts, currency, language, deleteTransactionWithUndo, selectedMonth, changeMonth, payDay, periodLabel, tripsy, t } =
    useApp()
  const trips = tripsy?.trips || []
  const tripLabel = (tx) => {
    if (!trips.length) return null
    const tr = tripFor(tx, trips, categories)
    return tr ? `${tr.flag ? tr.flag + ' ' : ''}${tr.name}` : null
  }
  const desktop = useDesktop()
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
    if (search.trim()) list = list.filter(matchesSearch(search, categories, language))
    return list
  }, [transactions, filter, scope, selectedMonth, search, payDay, categories, language])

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
  }, [more, limit, desktop])

  const groups = useMemo(() => groupByDay(filtered.slice(0, limit)), [filtered, limit])
  const categoryById = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories])

  const segmented = (style) => (
    <div className="segmented" style={style}>
      <button type="button" className={scope === 'month' ? 'segment-active' : ''} onClick={() => setScope('month')}>
        {t('thisMonth')}
      </button>
      <button type="button" className={scope === 'all' ? 'segment-active' : ''} onClick={() => setScope('all')}>
        {t('allTime')}
      </button>
    </div>
  )
  const chips = (
    <>
      <button type="button" className={filter === 'all' ? 'chip chip-active' : 'chip'} onClick={() => setFilter('all')}>
        {t('all')}
      </button>
      {categories.map((c) => (
        <button type="button" key={c.id} className={filter === c.id ? 'chip chip-active' : 'chip'} onClick={() => setFilter(c.id)}>
          {c.name}
        </button>
      ))}
    </>
  )

  if (desktop) {
    // Desktop: a table, every category chip visible (they wrap), and the
    // total of whatever is filtered above the list.
    const accountById = Object.fromEntries((accounts || []).map((a) => [a.id, a]))
    const primary = (accounts || []).find((a) => a.primary) || (accounts || [])[0]
    const showAccount = (accounts || []).length > 1
    const filtering = filter !== 'all' || search.trim() !== ''
    const spentSum = filtered.filter((x) => x.type === 'expense' && !isTransfer(x)).reduce((n, x) => n + Number(x.amount || 0), 0)
    const inSum = filtered.filter((x) => x.type === 'income' && !isTransfer(x)).reduce((n, x) => n + Number(x.amount || 0), 0)
    const shown = filtered.slice(0, limit)
    return (
      <div className="screen dk-activity">
        <PageHead title={t('navActivity')}>{scope === 'month' && <PeriodNav />}</PageHead>
        <div className="dk-toolbar">
          <div className="dk-search">
            <i className="ti ti-search" aria-hidden="true"></i>
            <input type="text" placeholder={t('searchTransactions')} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t('searchTransactions')} />
          </div>
          {segmented()}
        </div>
        <div className="dk-chips">{chips}</div>
        {filtering && (
          <div className="dk-sumbar" role="status">
            <span>
              {t('dkShowing')}
              <b>{filter !== 'all' ? categoryById[filter]?.name || t('uncategorized') : `“${search.trim()}”`}</b>
            </span>
            {spentSum > 0 && (
              <span>
                {t('spent')}
                <b>{money(spentSum)}</b>
              </span>
            )}
            {inSum > 0 && (
              <span>
                {t('dkReceived')}
                <b>{money(inSum)}</b>
              </span>
            )}
            <span>
              {t('dkTransactions')}
              <b>{filtered.length}</b>
            </span>
            <button
              type="button"
              className="dk-clear"
              onClick={() => {
                setFilter('all')
                setSearch('')
              }}
            >
              {t('dkClearFilters')}
            </button>
          </div>
        )}
        {shown.length === 0 ? (
          <p className="muted">{t('noTransactionsHere')}</p>
        ) : (
          <table className="dk-table">
            <thead>
              <tr>
                <th className="c-date">{t('date')}</th>
                <th className="c-cat">{t('category')}</th>
                <th>{t('dkNote')}</th>
                {showAccount && <th className="c-acct">{t('accountLabel')}</th>}
                <th className="r c-amt">{t('amount')}</th>
                <th className="c-act" aria-hidden="true"></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((tx) => {
                const cat = categoryById[tx.categoryId]
                return (
                  <tr key={tx.id} className="dk-row" onClick={() => onEdit(tx)}>
                    <td className="dim nowrap">{dayLabel(tx.date)}</td>
                    <td>
                      <span className="dk-cat">
                        <span className="dk-ic" style={{ background: cat?.tint, borderColor: cat?.borderTint }}>
                          <i className={`ti ${cat?.icon || 'ti-tag'}`} style={{ color: cat?.accent }} aria-hidden="true"></i>
                        </span>
                        <span className="dk-cat-name">{cat?.name || t('uncategorized')}</span>
                        {isTransfer(tx) && <span className="tag-muted">{t('transferTag')}</span>}
                        {tx.splitId && <span className="tag-muted">{t('splitTag')}</span>}
                        {tripLabel(tx) && <TripTag label={tripLabel(tx)} isPrivate={!!tx.tripPrivate} privateLabel={t('tripKeptOffTag')} />}
                      </span>
                    </td>
                    <td className="dim dk-note">{tx.note || (tx.source === 'bill' ? t('billPayment') : '')}</td>
                    {showAccount && <td className="dim nowrap c-acct">{(accountById[tx.accountId] || primary)?.name || ''}</td>}
                    <td className="r dk-amt" style={{ color: tx.type === 'income' ? 'var(--credit)' : 'var(--ink)' }}>
                      {tx.type === 'income' ? '+' : '−'}
                      {money(tx.amount)}
                      {tx.fx && <span className="dk-fx">{formatForeign(language, tx.fx.currency, tx.fx.cents, localeFor)}</span>}
                    </td>
                    <td className="r">
                      <span className="dk-row-actions">
                        <button
                          type="button"
                          className="mini-button"
                          aria-label={t('dkEdit')}
                          onClick={(e) => {
                            e.stopPropagation()
                            onEdit(tx)
                          }}
                        >
                          <i className="ti ti-pencil" aria-hidden="true"></i>
                        </button>
                        <button type="button" className="mini-button" aria-label={t('deleteTransaction')} onClick={(e) => onDelete(e, tx.id)}>
                          <i className="ti ti-trash" aria-hidden="true"></i>
                        </button>
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
        {more && <div ref={sentinel} style={{ height: 1 }} aria-hidden="true" />}
      </div>
    )
  }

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
                foreignAmount={tx.fx ? formatForeign(language, tx.fx.currency, tx.fx.cents, localeFor) : null}
                tripTag={tripLabel(tx)}
                tripPrivate={!!tx.tripPrivate}
                privateLabel={t('tripKeptOffTag')}
                transferTag={t('transferTag')}
                splitTag={t('splitTag')}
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
