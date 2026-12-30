import SaveBar from '../components/SaveBar.jsx'
import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { getPeriodReview, periodLabel } from '../db.js'
import { formatMoney, localeFor, tf } from '../i18n.js'

// A look back at the pay period that just ended: what came in and went out,
// what was kept, each budget, the bills never ticked and the biggest spends.
// Its button goes straight on to planning the new period.
export default function PaydayReview({ periodKey, onPlan, onCancel }) {
  const { payDay, currency, language, categories, transactions, t } = useApp()
  const money = (v, decimals = 0) => formatMoney(language, currency, v, { decimals })
  const [review, setReview] = useState(null)
  useEffect(() => {
    getPeriodReview(periodKey, payDay).then(setReview)
  }, [periodKey, payDay, transactions])
  if (!review) return <div className="screen" />

  const catById = Object.fromEntries(categories.map((c) => [c.id, c]))
  const shortDate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' })
  const r = review
  const diff = Math.round((r.prevSpent - r.spent) * 100) / 100

  // one plain line comparing with the period before, and what savings did
  const lines = []
  if (r.hasPrev && Math.abs(diff) >= 1) lines.push(tf(language, diff > 0 ? 'reviewSpentLess' : 'reviewSpentMore', { amount: money(Math.abs(diff)) }))
  if (Math.abs(r.savingsChange) >= 1)
    lines.push(tf(language, r.savingsChange > 0 ? 'reviewSavingsUp' : 'reviewSavingsDown', { amount: money(Math.abs(r.savingsChange)) }))

  return (
    <div className="screen review-screen">
      <p className="section-title" style={{ margin: 0 }}>
        {tf(language, 'reviewTitle', { period: periodLabel(periodKey, payDay, language) })}
      </p>

      <div className="rv-tiles">
        <div className="tile">
          <p className="label">{t('reviewCameIn')}</p>
          <p className="tile-number">{money(r.income)}</p>
        </div>
        <div className="tile">
          <p className="label">{t('reviewWentOut')}</p>
          <p className="tile-number">{money(r.spent)}</p>
        </div>
        <div className="tile">
          <p className="label">{r.kept >= 0 ? t('reviewKept') : t('reviewShort')}</p>
          <p className="tile-number" style={{ color: r.kept >= 0 ? 'var(--credit)' : 'var(--danger-text)' }}>
            {money(Math.abs(r.kept))}
          </p>
        </div>
      </div>
      {lines.length > 0 && <p className="row-sub review-lines">{lines.join(' ')}</p>}

      {r.budgets.length > 0 && (
        <div className="card">
          <p className="section-title" style={{ margin: '0 0 8px' }}>
            {t('reviewBudgets')}
          </p>
          {r.budgets.map((b) => {
            const over = b.diff > 0
            const share = b.budget > 0 ? Math.min(1, b.spent / b.budget) : 1
            return (
              <div className="rv-row" key={b.id}>
                <div className="row between" style={{ gap: 10 }}>
                  <p className="row-title">{b.name}</p>
                  <p className="row-sub" style={{ whiteSpace: 'nowrap' }}>
                    {over ? (
                      <b className="rv-over">{tf(language, 'reviewOver', { amount: money(b.diff) })}</b>
                    ) : (
                      <b className="rv-under">{tf(language, 'reviewLeft', { amount: money(-b.diff) })}</b>
                    )}
                    {' · '}
                    {tf(language, 'reviewOf', { spent: money(b.spent), budget: money(b.budget) })}
                  </p>
                </div>
                <div className={`rv-bar ${over ? 'over' : ''}`} aria-hidden="true">
                  <i style={{ width: `${Math.round(share * 100)}%` }} />
                </div>
              </div>
            )
          })}
        </div>
      )}

      {r.bills.total > 0 && (
        <div className="card">
          <p className="section-title" style={{ margin: '0 0 4px' }}>
            {t('bills')}
          </p>
          <p className="row-sub" style={{ margin: 0 }}>
            {tf(language, 'reviewBillsPaid', { paid: r.bills.paid, total: r.bills.total })}
            {r.bills.unpaid.length > 0 && ` ${tf(language, 'reviewNotTicked', { names: r.bills.unpaid.join(', ') })}`}
          </p>
        </div>
      )}

      {r.biggest.length > 0 && (
        <div className="card">
          <p className="section-title" style={{ margin: '0 0 4px' }}>
            {t('reviewBiggest')}
          </p>
          {r.biggest.map((x) => (
            <div className="rv-line" key={x.id}>
              <span>
                {x.note || catById[x.categoryId]?.name || ''} · {shortDate(x.date)}
              </span>
              <span>{money(x.amount, 2)}</span>
            </div>
          ))}
        </div>
      )}

      {!r.hasData && <p className="muted">{t('reviewEmpty')}</p>}

      {onCancel ? (
        <SaveBar onCancel={onCancel} onSave={onPlan} saveLabel={t('reviewPlanIt')} cancelLabel={t('back')} />
      ) : (
        onPlan && (
          <button type="button" className="primary-button" onClick={onPlan}>
            {t('reviewPlanIt')}
          </button>
        )
      )}
    </div>
  )
}
