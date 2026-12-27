import { useApp } from '../context/AppContext.jsx'
import { billDateWithinPeriod, billAppliesTo, todayLocalDate } from '../db.js'
import { formatMoney, localeFor, tf } from '../i18n.js'
import { useDesktop } from '../useDesktop.js'
import { PageHead, PeriodNav } from '../components/PeriodNav.jsx'

export default function Bills({ onAddBill, onEditBill, onPlan }) {
  const { bills: allBills, categories, currency, language, selectedMonth, changeMonth, payDay, payBill, unpayBill, removeBill, periodLabel, t } =
    useApp()
  // Bills carry exact amounts (a €15.99 subscription must not read €16).
  const money = (v) => formatMoney(language, currency, v, { decimals: 2 })
  const shortDate = (iso) =>
    new Date(iso + 'T00:00:00').toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' })
  const categoryById = Object.fromEntries(categories.map((c) => [c.id, c]))
  // A bill set up partway through (startPeriod) isn't due in earlier periods.
  const bills = allBills.filter((b) => billAppliesTo(b, selectedMonth))

  const dueCount = bills.filter((b) => !b.payments[selectedMonth]).length
  const total = bills.reduce((sum, b) => sum + b.amount, 0)

  // In date order within the pay period, so a bill due on the 1st of next
  // month sits after one due on the 25th of this one.
  const today = todayLocalDate()
  const rows = bills
    .map((b) => ({ b, date: billDateWithinPeriod(selectedMonth, payDay, b.dueDay), payment: b.payments[selectedMonth] }))
    .sort((x, y) => x.date.localeCompare(y.date))
  const desktop = useDesktop()

  const confirmRemove = (b) => {
    if (window.confirm(`${t('confirmDeleteBill')} (${b.name})`)) removeBill(b.id)
  }

  if (desktop) {
    // Desktop: totals across the top, then one row per bill in date order
    // within the pay period, with an Overdue tag once its date has passed.
    const unpaid = rows.filter((r) => !r.payment)
    const paidRows = rows.filter((r) => r.payment)
    const sum = (list) => list.reduce((n, r) => n + r.b.amount, 0)
    const count = (n) => (n === 1 ? t('dkBillsOne') : tf(language, 'dkBillsN', { n }))
    return (
      <div className="screen">
        <PageHead title={t('navBills')}>
          <PeriodNav />
        </PageHead>
        <div className="dk-totals">
          <div className="dk-tile">
            <p className="l">{t('stillDue')}</p>
            <p className="v">
              {count(unpaid.length)} · {money(sum(unpaid))}
            </p>
          </div>
          <div className="dk-tile">
            <p className="l">{t('dkPaidSoFar')}</p>
            <p className="v">
              {count(paidRows.length)} · {money(sum(paidRows))}
            </p>
          </div>
          <div className="dk-tile dk-tile-split">
            <div>
              <p className="l">{t('dkThisPeriod')}</p>
              <p className="v">{money(total)}</p>
            </div>
            {onPlan && (
              <button type="button" className="secondary-button dk-inline-btn" onClick={onPlan}>
                <i className="ti ti-calendar-dollar" aria-hidden="true"></i> {t('dkPlanShort')}
              </button>
            )}
          </div>
        </div>
        <section className="dk-pane dk-pane-table">
          {rows.length === 0 ? (
            <p className="muted" style={{ padding: '8px 14px' }}>{t('noBillsYet')}</p>
          ) : (
            <table className="dk-table">
              <thead>
                <tr>
                  <th>{t('dkBill')}</th>
                  <th className="c-bdate">{t('date')}</th>
                  <th className="c-status">{t('dkStatus')}</th>
                  <th className="r c-amt">{t('amount')}</th>
                  <th className="c-bact" aria-hidden="true"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ b, date, payment }) => {
                  const cat = categoryById[b.categoryId]
                  const late = !payment && date < today
                  return (
                    <tr key={b.id} className="dk-row" onClick={() => onEditBill?.(b)}>
                      <td>
                        <span className="dk-cat">
                          <span className="dk-ic" style={{ background: cat?.tint, borderColor: cat?.borderTint }}>
                            <i
                              className={`ti ${payment ? 'ti-check' : cat?.icon || 'ti-file-invoice'}`}
                              style={{ color: payment ? 'var(--success)' : late ? 'var(--danger-text)' : cat?.accent }}
                              aria-hidden="true"
                            ></i>
                          </span>
                          <span className="dk-cat-name">{b.name}</span>
                        </span>
                      </td>
                      <td className="nowrap" style={{ color: late ? 'var(--danger-text)' : 'var(--ink-2)' }}>
                        {payment
                          ? tf(language, 'dkPaidOn', { date: shortDate(payment.paidDate) })
                          : tf(language, late ? 'dkWasDue' : 'dkDueOn', { date: shortDate(date) })}
                      </td>
                      <td>
                        {payment ? (
                          <span className="dk-tag is-paid">{t('paid')}</span>
                        ) : late ? (
                          <span className="dk-tag is-over">{t('dkOverdue')}</span>
                        ) : (
                          <span className="dim small">{t('dkNotYet')}</span>
                        )}
                      </td>
                      <td className="r dk-amt" style={payment ? { color: 'var(--ink-3)' } : undefined}>
                        {money(b.amount)}
                      </td>
                      <td className="r" onClick={(e) => e.stopPropagation()}>
                        <span className="dk-row-btns">
                          {payment ? (
                            <button type="button" className="mini-button" onClick={() => unpayBill(b.id, selectedMonth)}>
                              {t('undo')}
                            </button>
                          ) : (
                            <button type="button" className="mini-button" onClick={() => payBill(b.id, selectedMonth)}>
                              {t('markPaid')}
                            </button>
                          )}
                          <button type="button" className="mini-button" onClick={() => confirmRemove(b)} aria-label={t('confirmDeleteBill')}>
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
        </section>
        <div className="dk-actions-end">
          <button type="button" className="primary-button dk-wide-btn" onClick={onAddBill}>
            <i className="ti ti-plus" aria-hidden="true"></i> {t('addBill')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="screen">
      <div className="card">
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
      </div>

      <div className="grid-2">
        <div className="tile">
          <p className="label">{t('stillDue')}</p>
          <p className="tile-number">{dueCount}</p>
        </div>
        <div className="tile">
          <p className="label">{t('totalMonthly')}</p>
          <p className="tile-number">{money(total)}</p>
        </div>
      </div>

      <p className="section-title">{t('bills')}</p>
      <div className="stack">
        {rows.length === 0 && <p className="muted">{t('noBillsYet')}</p>}
        {rows.map(({ b, date, payment }) => {
          const cat = categoryById[b.categoryId]
          const paid = Boolean(payment)
          const late = !paid && date < today
          return (
            <div key={b.id} className={`row between list-row ${late ? 'is-overdue' : ''}`}>
              <button
                type="button"
                className="row gap"
                style={{ flex: 1, border: 'none', background: 'none', textAlign: 'left', cursor: 'pointer', padding: 0, minWidth: 0 }}
                onClick={() => onEditBill?.(b)}
              >
                <div className="icon-badge" style={{ background: cat?.tint, borderColor: cat?.borderTint }}>
                  <i
                    className={`ti ${cat?.icon || 'ti-file-invoice'}`}
                    style={{ color: paid ? 'var(--success)' : late ? 'var(--danger-text)' : cat?.accent }}
                    aria-hidden="true"
                  ></i>
                </div>
                <div style={{ minWidth: 0 }}>
                  <p className="row-title">
                    {b.name}
                    {late && <span className="overdue-tag">{t('dkOverdue')}</span>}
                  </p>
                  <p className="row-sub" style={late ? { color: 'var(--danger-text)' } : undefined}>
                    {paid
                      ? `${t('paid')} · ${shortDate(payment.paidDate)}`
                      : tf(language, late ? 'dkWasDue' : 'dkDueOn', { date: shortDate(date) })}
                  </p>
                </div>
              </button>
              <div className="col-right">
                <p className="row-amount" style={paid ? { color: 'var(--ink-3)' } : undefined}>
                  {money(b.amount)}
                </p>
                <div className="row gap">
                  {paid ? (
                    <button type="button" className="mini-button" onClick={() => unpayBill(b.id, selectedMonth)}>
                      {t('undo')}
                    </button>
                  ) : (
                    <button type="button" className="mini-button" onClick={() => payBill(b.id, selectedMonth)}>
                      {t('markPaid')}
                    </button>
                  )}
                  <button
                    type="button"
                    className="mini-button"
                    onClick={() => confirmRemove(b)}
                    aria-label={t('confirmDeleteBill')}
                  >
                    <i className="ti ti-trash" aria-hidden="true"></i>
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {onPlan && (
        <button type="button" className="secondary-button" onClick={onPlan}>
          <i className="ti ti-calendar-dollar" aria-hidden="true"></i> {t('planOpen')}
        </button>
      )}
      <button type="button" className="primary-button" onClick={onAddBill}>
        <i className="ti ti-plus" aria-hidden="true"></i> {t('addBill')}
      </button>
    </div>
  )
}
