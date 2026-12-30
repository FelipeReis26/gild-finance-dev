import { useEffect, useMemo, useState } from 'react'
import { ask, splitQuestion } from '../components/Ask.jsx'
import { useApp } from '../context/AppContext.jsx'
import { billDateWithinPeriod, billAppliesTo, todayLocalDate, findSubscriptions, getHiddenSubscriptions, getNotBills, setNotBill, isHiddenSubscription } from '../db.js'
import { formatMoney, localeFor, parseAmount, tf } from '../i18n.js'
import { useDesktop } from '../useDesktop.js'
import { PageHead, PeriodNav, PhonePeriodRow } from '../components/PeriodNav.jsx'

// Repeat charges still running that aren't a bill yet (found the same way as
// Subscriptions), each with Add as bill and Not a bill.
function ChargeSuggestions() {
  const { transactions, bills, categories, addBillFromCharge, currency, language, t } = useApp()
  const [hidden, setHidden] = useState(null)
  const [busy, setBusy] = useState(null)
  // Hidden here: anything said not to be a bill, and anything hidden from
  // Subscriptions (not a repeat charge at all, so not a bill either).
  const [notBills, setNotBills] = useState([])
  useEffect(() => {
    getHiddenSubscriptions().then(setHidden)
    getNotBills().then(setNotBills)
  }, [])
  const found = useMemo(() => findSubscriptions(transactions, bills, todayLocalDate(), categories), [transactions, bills, categories])
  if (!hidden) return null
  // monthly only: a bill is once a month
  const list = found.filter((s) => s.status === 'active' && s.cadence === 'monthly' && !s.billId && !isHiddenSubscription(s, [...hidden, ...notBills]))
  if (!list.length) return null
  const money = (v) => formatMoney(language, currency, v, { decimals: 2 })
  const shortDate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' })
  return (
    <div className="card charge-suggest">
      <p className="row-title" style={{ fontSize: 15 }}>
        <i className="ti ti-repeat" style={{ color: 'var(--gold)' }} aria-hidden="true"></i>{' '}
        {list.length === 1 ? t('chargesNotBillsOne') : tf(language, 'chargesNotBills', { n: list.length })}
      </p>
      {list.map((s) => (
        <div className="sugg-row" key={s.key}>
          <div style={{ minWidth: 0 }}>
            <p className="row-title">{s.name}</p>
            <p className="row-sub">{tf(language, 'chargeEveryMonth', { amount: money(s.amount), date: shortDate(s.nextExpected) })}</p>
          </div>
          <div className="row gap" style={{ flexShrink: 0 }}>
            <button
              type="button"
              className="mini-button is-gold"
              disabled={busy === s.key}
              onClick={async () => {
                setBusy(s.key)
                await addBillFromCharge(s)
                setBusy(null)
              }}
            >
              {t('addAsBill')}
            </button>
            <button
              type="button"
              className="mini-button"
              aria-label={tf(language, 'notABillFor', { name: s.name })}
              onClick={async () => setNotBills(await setNotBill(s.key))}
            >
              <i className="ti ti-x" aria-hidden="true"></i>
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

export default function Bills({ onAddBill, onEditBill, onPlan }) {
  const {
    bills: allBills,
    transactions,
    categories,
    currency,
    language,
    selectedMonth,
    changeMonth,
    payDay,
    payBill,
    unpayBill,
    removeBill,
    periodLabel,
    t
  } = useApp()
  // Bills carry exact amounts (a €15.99 subscription must not read €16).
  const money = (v) => formatMoney(language, currency, v, { decimals: 2 })
  const shortDate = (iso) =>
    new Date(iso + 'T00:00:00').toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' })
  const categoryById = Object.fromEntries(categories.map((c) => [c.id, c]))
  // A bill set up partway through (startPeriod) isn't due in earlier periods.
  const bills = allBills.filter((b) => billAppliesTo(b, selectedMonth))

  const dueCount = bills.filter((b) => !b.payments[selectedMonth]).length

  // In date order within the pay period, so a bill due on the 1st of next
  // month sits after one due on the 25th of this one.
  const today = todayLocalDate()
  // A paid bill shows what was actually paid: the payment's own row, which
  // may have been entered at a different figure or corrected since.
  const txById = Object.fromEntries(transactions.map((x) => [x.id, x]))
  const rows = bills
    .map((b) => {
      const payment = b.payments[selectedMonth]
      const tx = payment?.transactionId ? txById[payment.transactionId] : null
      const paidAmount = tx ? Math.abs(tx.amount) : b.amount
      return { b, date: billDateWithinPeriod(selectedMonth, payDay, b.dueDay), payment, paidAmount }
    })
    .sort((x, y) => x.date.localeCompare(y.date))
  // What was paid for the paid ones and the usual amount for the rest, the
  // same sum the rows add up to (and the desktop totals use).
  const total = rows.reduce((sum, r) => sum + (r.payment ? r.paidAmount : r.b.amount), 0)
  const dueTotal = rows.reduce((sum, r) => sum + (r.payment ? 0 : r.b.amount), 0)
  const billCount = (n) => (n === 1 ? t('dkBillsOne') : tf(language, 'dkBillsN', { n }))
  const desktop = useDesktop()

  // A bill whose amount changes asks what was paid before it's marked.
  const [paying, setPaying] = useState(null) // { id, value, error }
  const startPay = (b) => (b.varies ? setPaying({ id: b.id, value: '', error: false }) : payBill(b.id, selectedMonth))
  const confirmPay = async (b) => {
    const typed = paying?.value?.trim()
    const value = typed ? parseAmount(typed, language) : b.amount
    if (!(value > 0)) {
      setPaying({ ...paying, error: true })
      return
    }
    setPaying(null)
    await payBill(b.id, selectedMonth, value)
  }
  const payKeys = (e, b) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      confirmPay(b)
    } else if (e.key === 'Escape') setPaying(null)
  }
  const payInput = (b, extra) => (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      autoFocus
      aria-label={t('amountPaid')}
      aria-invalid={paying.error || undefined}
      placeholder={String(b.amount)}
      value={paying.value}
      onChange={(e) => setPaying({ ...paying, value: e.target.value, error: false })}
      onKeyDown={(e) => payKeys(e, b)}
      {...extra}
    />
  )
  const payButtons = (b) => (
    <>
      <button type="button" className="mini-button pay-confirm" onClick={() => confirmPay(b)}>
        {t('paid')}
      </button>
      <button type="button" className="mini-button" onClick={() => setPaying(null)} aria-label={t('cancel')}>
        <i className="ti ti-x" aria-hidden="true"></i>
      </button>
    </>
  )
  // "€12.40 more than usual", or nothing when it matched.
  const diffNote = (paidAmount, usual) => {
    const diff = Math.round((paidAmount - usual) * 100) / 100
    if (!diff) return ''
    return tf(language, diff > 0 ? 'moreThanUsual' : 'lessThanUsual', { amount: money(Math.abs(diff)) })
  }

  const confirmRemove = async (b) => {
    // the bill's name goes at the end of the line under the question
    const q = splitQuestion(t('confirmDeleteBill'))
    const sub = q.sub ? q.sub.replace(/\.?\s*$/, ` (${b.name}).`) : b.name
    if (await ask({ title: q.title, sub, ok: t('remove') })) removeBill(b.id)
  }

  if (desktop) {
    // Desktop: totals across the top, then one row per bill in date order
    // within the pay period, with an Overdue tag once its date has passed.
    const unpaid = rows.filter((r) => !r.payment)
    const paidRows = rows.filter((r) => r.payment)
    const sum = (list) => list.reduce((n, r) => n + (r.payment ? r.paidAmount : r.b.amount), 0)
    const count = (n) => (n === 1 ? t('dkBillsOne') : tf(language, 'dkBillsN', { n }))
    return (
      <div className="screen">
        <PageHead title={t('navBills')}>
          {/* Plan this pay sits up here, so all three tiles below have room
              for their figure */}
          <div className="dk-head-tools">
            {onPlan && (
              <button type="button" className="secondary-button dk-inline-btn" onClick={onPlan}>
                <i className="ti ti-calendar-dollar" aria-hidden="true"></i> {t('dkPlanShort')}
              </button>
            )}
            <PeriodNav />
          </div>
        </PageHead>
        <ChargeSuggestions />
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
          <div className="dk-tile">
            <p className="l">{t('dkThisPeriod')}</p>
            <p className="v">{money(sum(rows))}</p>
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
                {rows.map(({ b, date, payment, paidAmount }) => {
                  const cat = categoryById[b.categoryId]
                  const late = !payment && date < today
                  const askingPay = paying?.id === b.id && !payment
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
                          {b.varies && !payment && <span className="varies-tag">{t('variesTag')}</span>}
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
                      <td
                        className="r dk-amt"
                        style={payment ? { color: 'var(--ink-3)' } : undefined}
                        onClick={askingPay ? (e) => e.stopPropagation() : undefined}
                      >
                        {askingPay ? payInput(b, { className: 'dk-pay-input' }) : money(payment ? paidAmount : b.amount)}
                        {payment && diffNote(paidAmount, b.amount) && (
                          <span className="dk-amt-note">{diffNote(paidAmount, b.amount)}</span>
                        )}
                      </td>
                      <td className="r" onClick={(e) => e.stopPropagation()}>
                        <span className="dk-row-btns">
                          {askingPay ? (
                            payButtons(b)
                          ) : (
                            <>
                              {payment ? (
                                <button type="button" className="mini-button" onClick={() => unpayBill(b.id, selectedMonth)}>
                                  {t('markUnpaid')}
                                </button>
                              ) : (
                                <button type="button" className="mini-button" onClick={() => startPay(b)}>
                                  {t('markPaid')}
                                </button>
                              )}
                              <button
                                type="button"
                                className="mini-button"
                                onClick={() => confirmRemove(b)}
                                aria-label={tf(language, 'deleteBillLabel', { name: b.name })}
                              >
                                <i className="ti ti-trash" aria-hidden="true"></i>
                              </button>
                            </>
                          )}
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
      <PhonePeriodRow />

      <ChargeSuggestions />

      <div className="grid-2">
        {/* the amount first, since that's what you plan around */}
        <div className="tile">
          <p className="label">{t('stillDue')}</p>
          <p className="tile-number">{money(dueTotal)}</p>
          <p className="tile-sub">{billCount(dueCount)}</p>
        </div>
        <div className="tile">
          <p className="label">{t('totalMonthly')}</p>
          <p className="tile-number">{money(total)}</p>
          <p className="tile-sub">{billCount(rows.length)}</p>
        </div>
      </div>

      <p className="section-title">{t('bills')}</p>
      <div className="stack">
        {rows.length === 0 && <p className="muted">{t('noBillsYet')}</p>}
        {rows.map(({ b, date, payment, paidAmount }) => {
          const cat = categoryById[b.categoryId]
          const paid = Boolean(payment)
          const late = !paid && date < today
          const badge = (
            <div className="icon-badge" style={{ background: cat?.tint, borderColor: cat?.borderTint }}>
              <i
                className={`ti ${cat?.icon || 'ti-file-invoice'}`}
                style={{ color: paid ? 'var(--success)' : late ? 'var(--danger-text)' : cat?.accent }}
                aria-hidden="true"
              ></i>
            </div>
          )
          if (paying?.id === b.id && !paid) {
            return (
              <div key={b.id} className={`list-row ${late ? 'is-overdue' : ''}`}>
                <div className="row gap" style={{ minWidth: 0 }}>
                  {badge}
                  <div style={{ minWidth: 0 }}>
                    <p className="row-title">
                      {b.name}
                      <span className="varies-tag">{t('variesTag')}</span>
                    </p>
                    <p className={`row-sub${late ? ' overdue-line' : ''}`}>
                      {late && <span className="overdue-tag">{t('dkOverdue')}</span>}
                      {late ? shortDate(date) : tf(language, 'dkDueOn', { date: shortDate(date) })} ·{' '}
                      {tf(language, 'usuallyAmount', { amount: money(b.amount) })}
                    </p>
                  </div>
                </div>
                <label className="field-label" htmlFor={`pay-${b.id}`} style={{ margin: '12px 0 6px' }}>
                  {t('amountPaid')}
                </label>
                <div className="pay-edit">
                  {payInput(b, { id: `pay-${b.id}` })}
                  {payButtons(b)}
                </div>
                {paying.error && (
                  <p className="error-text" role="alert" style={{ margin: '6px 0 0' }}>
                    {t('enterValidAmount')}
                  </p>
                )}
              </div>
            )
          }
          const diff = paid ? diffNote(paidAmount, b.amount) : ''
          return (
            <div key={b.id} className={`row between list-row ${late ? 'is-overdue' : ''}`}>
              <button
                type="button"
                className="row gap"
                style={{ flex: 1, border: 'none', background: 'none', textAlign: 'left', cursor: 'pointer', padding: 0, minWidth: 0 }}
                onClick={() => onEditBill?.(b)}
              >
                {badge}
                <div style={{ minWidth: 0 }}>
                  <p className="row-title">{b.name}</p>
                  {/* Overdue sits on the date line, so a long name keeps its
                      own line and the row stays the height of the others. */}
                  {late ? (
                    <p className="row-sub overdue-line">
                      <span className="overdue-tag">{t('dkOverdue')}</span>
                      {shortDate(date)}
                    </p>
                  ) : (
                    <p className="row-sub">
                      {paid
                        ? `${t('paid')} · ${shortDate(payment.paidDate)}${diff ? ` · ${diff}` : ''}`
                        : tf(language, 'dkDueOn', { date: shortDate(date) })}
                    </p>
                  )}
                </div>
              </button>
              <div className="col-right">
                <p className="row-amount" style={paid ? { color: 'var(--ink-3)' } : undefined}>
                  {money(paid ? paidAmount : b.amount)}
                </p>
                <div className="row gap">
                  {paid ? (
                    <button type="button" className="mini-button" onClick={() => unpayBill(b.id, selectedMonth)}>
                      {t('markUnpaid')}
                    </button>
                  ) : (
                    <button type="button" className="mini-button" onClick={() => startPay(b)}>
                      {t('markPaid')}
                    </button>
                  )}
                  <button
                    type="button"
                    className="mini-button"
                    onClick={() => confirmRemove(b)}
                    aria-label={tf(language, 'deleteBillLabel', { name: b.name })}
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
