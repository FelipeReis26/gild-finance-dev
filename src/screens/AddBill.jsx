import SaveBar from '../components/SaveBar.jsx'
import { useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { formatMoney, parseAmount } from '../i18n.js'
import { useErrorInView } from '../useErrorInView.js'
import { useEdited } from '../useEdited.js'

export default function AddBill({ prefill, editingId, onDone, onCancel, onEdited, dialog }) {
  const { categories, currency, language, addBill, updateBill, transactions, editTransaction, selectedMonth, periodLabel, t } =
    useApp()
  const expenseCategories = categories.filter((c) => c.kind !== 'income' && !c.archived)
  const [name, setName] = useState(prefill?.name || '')
  const [amount, setAmount] = useState(prefill?.amount != null ? String(prefill.amount) : '')
  const [dueDay, setDueDay] = useState(String(prefill?.dueDay ?? 1))
  // An edited bill keeps its own category even if that category has since been
  // archived, so opening the form does not silently move it.
  const [categoryId, setCategoryId] = useState(prefill?.categoryId || '')
  const [varies, setVaries] = useState(Boolean(prefill?.varies))
  // Paid this period already: what was paid can be corrected here, on the
  // payment's own row, without touching the bill's usual amount.
  const paymentTx = editingId
    ? transactions.find((x) => x.id && x.id === prefill?.payments?.[selectedMonth]?.transactionId)
    : null
  const [paidNow, setPaidNow] = useState(paymentTx ? Math.abs(paymentTx.amount).toFixed(2) : '')
  const [error, setError] = useState('')
  const errorRef = useErrorInView(error)
  useEdited([name, amount, dueDay, categoryId, varies, paidNow], onEdited)
  const clear = () => setError('')
  const current = categories.find((c) => c.id === categoryId)
  const pickableCategories =
    current && !expenseCategories.some((c) => c.id === current.id) ? [...expenseCategories, current] : expenseCategories

  // Enter pressed twice, or a double tap, saves once.
  const busy = useRef(false)
  async function handleSave() {
    if (busy.current) return
    busy.current = true
    try {
      await save()
    } finally {
      busy.current = false
    }
  }

  async function save() {
    const value = parseAmount(amount, language)
    const day = parseInt(dueDay, 10)
    if (!name.trim()) {
      setError(t('enterAName'))
      return
    }
    if (!(value > 0)) {
      setError(t('enterValidAmount'))
      return
    }
    if (!day || day < 1 || day > 31) {
      setError(t('enterDueDay'))
      return
    }
    // No category is picked for you: a quick save used to file every new
    // bill under whichever category came first (Rent).
    if (!categoryId) {
      setError(t('chooseCategory'))
      return
    }
    let paidValue = null
    if (paymentTx) {
      paidValue = parseAmount(paidNow, language)
      if (!(paidValue > 0)) {
        setError(t('enterValidAmount'))
        return
      }
    }
    if (editingId) {
      await updateBill(editingId, { name, amount: value, dueDay: day, categoryId, varies })
      if (paymentTx && Math.round(paidValue * 100) !== Math.round(Math.abs(paymentTx.amount) * 100)) {
        await editTransaction(paymentTx.id, { amount: paidValue })
      }
    } else {
      await addBill({ name, amount: value, dueDay: day, categoryId, varies })
    }
    onDone?.()
  }

  return (
    // A form, so Enter (or Go on the phone keyboard) saves.
    <form
      className="screen"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        handleSave()
      }}
    >
      <p className="section-title">{editingId ? t('editBill') : t('addBill')}</p>

      {/* Setting the instrument: what it is called, and the figure. */}
      <div className="card">
        <label className="field-label" htmlFor="bill-f1">{t('billName')}</label>
        <input id="bill-f1"
          type="text"
          placeholder={t('billNamePlaceholder')}
          autoFocus={!editingId}
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            clear()
          }}
        />

        <label className="field-label" htmlFor="bill-f2">
          {t('amount')} ({currency.symbol})
        </label>
        <input id="bill-f2"
          className="amount-input"
          type="text"
          autoComplete="off"
          inputMode="decimal"
          placeholder="0.00"
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value)
            clear()
          }}
          style={{ marginBottom: 12 }}
        />
        <label className="row gap" style={{ fontSize: 14, gap: 10 }}>
          <input type="checkbox" checked={varies} onChange={(e) => setVaries(e.target.checked)} />
          {t('billVaries')}
        </label>
        {varies && (
          <p className="muted" style={{ margin: '6px 0 0', fontSize: 12 }}>
            {t('billVariesNote')}
          </p>
        )}
      </div>

      {paymentTx && (
        <div className="card">
          <label className="field-label" htmlFor="bill-paid-now">
            {t('paidThisPeriod')} · {periodLabel}
          </label>
          <input
            id="bill-paid-now"
            type="text"
            autoComplete="off"
            inputMode="decimal"
            placeholder={formatMoney(language, currency, prefill.amount, { decimals: 2 })}
            value={paidNow}
            onChange={(e) => {
              setPaidNow(e.target.value)
              clear()
            }}
            style={{ marginBottom: 6 }}
          />
          <p className="muted" style={{ margin: 0, fontSize: 12 }}>
            {t('paidThisPeriodNote')}
          </p>
        </div>
      )}

      {/* The details */}
      <div className="card">
        <label className="field-label" htmlFor="bill-f3">{t('dueDayOfMonth')}</label>
        <input id="bill-f3"
          type="number"
          inputMode="numeric"
          min="1"
          max="31"
          placeholder="1"
          value={dueDay}
          onChange={(e) => {
            setDueDay(e.target.value)
            clear()
          }}
        />

        <label className="field-label">{t('category')}</label>
        <div className="grid-2 category-grid" style={{ marginBottom: 0 }}>
          {pickableCategories.map((c) => (
            <button
              type="button"
              key={c.id}
              className={categoryId === c.id ? 'category-chip category-chip-active' : 'category-chip'}
              aria-pressed={categoryId === c.id}
              onClick={() => {
                setCategoryId(c.id)
                setError('')
              }}
            >
              <i className={`ti ${c.icon}`} style={{ color: c.accent }} aria-hidden="true"></i> {c.name}
              {categoryId === c.id && <i className="ti ti-check chip-tick" aria-hidden="true"></i>}
            </button>
          ))}
        </div>
      </div>

      <p className="muted" style={{ margin: '-6px 4px 0', fontSize: 12 }}>
        {t('billsRecurNote')}
      </p>

      {error && (
        <p ref={errorRef} className="error-text" role="alert" style={{ margin: '0 4px' }}>
          {error}
        </p>
      )}

      {dialog ? (
        // the desktop dialog: Cancel and Save on the right, the same as a transaction's
        <div className="dialog-foot">
          <span />
          <div className="dialog-btns">
            <button type="button" className="secondary-button" onClick={onCancel}>
              {t('cancel')}
            </button>
            <button type="submit" className="primary-button">
              {editingId ? t('saveChanges') : t('saveBill')}
            </button>
          </div>
        </div>
      ) : onCancel ? (
        <SaveBar onCancel={onCancel} submit />
      ) : (
        <button type="submit" className="primary-button">
          {editingId ? t('saveChanges') : t('saveBill')}
        </button>
      )}
    </form>
  )
}
