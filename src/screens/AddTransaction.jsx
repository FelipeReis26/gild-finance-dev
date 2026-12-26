import { useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { todayLocalDate, latestEntry, primaryAccountId } from '../db.js'
import { formatMoney, parseAmount } from '../i18n.js'

export default function AddTransaction({ prefill, editingId, onDone, onScan, dialog, onCancel }) {
  const {
    categories,
    currency,
    language,
    balances,
    addBalanceEntry,
    addTransaction,
    editTransaction,
    deleteTransactionWithUndo,
    accounts,
    t
  } = useApp()
  // Accounts tracking money other people owe you, with something still outstanding.
  const owedAccounts = balances.filter((a) => a.type === 'owed' && (latestEntry(a)?.value || 0) > 0)
  const [repaymentId, setRepaymentId] = useState('')
  const [type, setType] = useState(prefill?.type || 'expense')
  const [amount, setAmount] = useState(prefill?.amount ?? '')
  const [categoryId, setCategoryId] = useState(prefill?.categoryId || '')
  const [date, setDate] = useState(prefill?.date || todayLocalDate())
  const [note, setNote] = useState(prefill?.note || '')
  // Which real account the money moved through, so each account's balance stays
  // its own. Defaults to the primary account, where salary lands.
  const [accountId, setAccountId] = useState(prefill?.accountId || primaryAccountId(accounts))
  const [counterAccountId, setCounterAccountId] = useState(prefill?.counterAccountId || '')
  const isTransferCategory = !!categories.find((c) => c.id === categoryId)?.transfer
  const [error, setError] = useState('')

  const relevantCategories = categories.filter(
    (c) =>
      (type === 'income' ? c.kind === 'income' : c.kind !== 'income') &&
      (!c.archived || c.id === categoryId)
  )

  useEffect(() => {
    // Nothing is picked for you: defaulting to the first category filed every
    // quick entry under Rent. Switching expense/income clears a pick that no
    // longer applies.
    if (categoryId && !relevantCategories.some((c) => c.id === categoryId)) {
      setCategoryId('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, categories])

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
    // parseAmount reads "12,50" and "12.50" alike and rounds to cents, so a
    // sub-cent amount (0.004) reads as 0 and is refused here.
    const value = parseAmount(amount, language)
    if (!(value > 0)) {
      setError(t('enterValidAmount'))
      return
    }
    // A cleared date field (iOS has a Reset button on it) would save a row
    // that belongs to no period and can't be drawn in Activity.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
      setError(t('enterValidDate'))
      return
    }
    const movesTo = isTransferCategory && counterAccountId && counterAccountId !== accountId ? counterAccountId : undefined
    if (!categoryId) {
      setError(t('chooseCategory'))
      return
    }
    const repaid = type === 'income' && repaymentId ? owedAccounts.find((a) => a.id === repaymentId) : null
    if (editingId) {
      await editTransaction(editingId, { type, amount: value, categoryId, date, note, accountId, counterAccountId: movesTo })
    } else {
      await addTransaction({ type, amount: value, categoryId, date, note, owedAccountId: repaid?.id, accountId, counterAccountId: movesTo })
    }
    // A repayment is one event with two records: the money arriving, and the
    // outstanding balance coming down. Logging both here means the two can't
    // drift apart from doing one and forgetting the other.
    if (repaid) {
      const outstanding = latestEntry(repaid)?.value || 0
      await addBalanceEntry(repaid.id, { date, value: Math.max(0, outstanding - value) })
    }
    onDone?.()
  }

  async function handleDelete() {
    await deleteTransactionWithUndo(editingId)
    onDone?.()
  }

  return (
    // A form, so Enter (or Go on the phone keyboard) saves.
    <form
      className={dialog ? 'screen tx-form is-dialog' : 'screen tx-form'}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        handleSave()
      }}
    >
      <div className="row between">
        <p className="section-title" style={{ margin: 0 }}>
          {editingId ? t('editTransaction') : t('addTransaction')}
        </p>
        {!editingId && onScan && !dialog && (
          <button type="button" className="mini-button row gap" style={{ gap: 6 }} onClick={onScan}>
            <i className="ti ti-camera" aria-hidden="true"></i>
            {t('scanInstead')}
          </button>
        )}
      </div>

      {/* Setting the instrument: direction, then the figure itself. */}
      <div className="card">
        <div className="segmented">
          <button
            type="button"
            className={type === 'expense' ? 'segment-active' : ''}
            style={type === 'expense' ? { color: 'var(--debit)' } : undefined}
            onClick={() => {
              setType('expense')
              setError('')
            }}
          >
            {t('expense')}
          </button>
          <button
            type="button"
            className={type === 'income' ? 'segment-active' : ''}
            style={type === 'income' ? { color: 'var(--credit)' } : undefined}
            onClick={() => {
              setType('income')
              setError('')
            }}
          >
            {t('income')}
          </button>
        </div>

        <label className="field-label">
          {t('amount')} ({currency.symbol})
        </label>
        <input
          className="amount-input"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          autoFocus={!editingId}
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value)
            setError('')
          }}
          style={{ marginBottom: 0 }}
        />
      </div>

      {/* The details */}
      <div className="card">
        <label className="field-label">{t('category')}</label>
        <div className="grid-2 category-grid">
          {relevantCategories.map((c) => (
            <button
              type="button"
              key={c.id}
              className={categoryId === c.id ? 'category-chip category-chip-active' : 'category-chip'}
              style={categoryId === c.id ? { '--chip-accent': c.accent, '--chip-tint': c.tint } : undefined}
              onClick={() => {
                setCategoryId(c.id)
                setError('')
              }}
            >
              <i className={`ti ${c.icon}`} style={{ color: c.accent }} aria-hidden="true"></i> {c.name}
            </button>
          ))}
        </div>

        {type === 'income' && !editingId && owedAccounts.length > 0 && (
          <>
            <label className="field-label">{t('repaymentLabel')}</label>
            <select value={repaymentId} onChange={(e) => setRepaymentId(e.target.value)}>
              <option value="">{t('notARepayment')}</option>
              {owedAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} — {formatMoney(language, currency, latestEntry(a)?.value || 0)}
                </option>
              ))}
            </select>
            {repaymentId &&
              (() => {
                const acc = owedAccounts.find((a) => a.id === repaymentId)
                const outstanding = latestEntry(acc)?.value || 0
                const value = parseAmount(amount, language)
                if (!acc || !(value > 0)) return null
                const left = Math.max(0, outstanding - value)
                return (
                  <p className="row-sub" style={{ margin: '-8px 2px 14px', color: 'var(--credit)' }}>
                    {formatMoney(language, currency, outstanding)} → {formatMoney(language, currency, left)}{' '}
                    {left === 0 ? t('settledUp') : t('stillOwed')}
                  </p>
                )
              })()}
          </>
        )}

        {/* Account and date side by side in the desktop dialog; on the phone
            the wrappers don't exist as boxes (display: contents). */}
        <div className="form-pair">
        <div className="form-cell">
        {/* Only when there is more than one account to choose between — a
            single-account setup should not grow an extra field. */}
        {accounts.length > 1 && (
          <>
            <label className="field-label">{t('accountLabel')}</label>
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            {isTransferCategory && (
              <>
                {/* the far end: where it went, or for money in, where it came from */}
                <label className="field-label">{type === 'income' ? t('fromAccountLabel') : t('toAccountLabel')}</label>
                <select value={counterAccountId} onChange={(e) => setCounterAccountId(e.target.value)}>
                  <option value="">{t('toAccountNone')}</option>
                  {accounts
                    .filter((a) => a.id !== accountId)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </select>
              </>
            )}
          </>
        )}

        </div>
        <div className="form-cell">
        <label className="field-label">{t('date')}</label>
        <input type="date" value={date} onChange={(e) => {
          setDate(e.target.value)
          setError('')
        }} />
        </div>
        </div>

        <label className="field-label">{t('noteOptional')}</label>
        <input
          type="text"
          placeholder={t('notePlaceholder')}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          style={{ marginBottom: 0 }}
        />
      </div>

      {error && <p className="error-text" role="alert" style={{ margin: '0 4px' }}>{error}</p>}

      {dialog ? (
        <div className="dialog-foot">
          {editingId ? (
            <button type="button" className="mini-button dialog-danger" onClick={handleDelete}>
              <i className="ti ti-trash" aria-hidden="true"></i> {t('deleteTransaction')}
            </button>
          ) : onScan ? (
            <button type="button" className="mini-button dialog-quiet" onClick={onScan}>
              <i className="ti ti-camera" aria-hidden="true"></i> {t('scanInstead')}
            </button>
          ) : (
            <span />
          )}
          <div className="dialog-btns">
            <button type="button" className="secondary-button" onClick={onCancel}>
              {t('cancel')}
            </button>
            <button type="submit" className="primary-button">
              {t('save')}
            </button>
          </div>
        </div>
      ) : (
        <>
          <button type="submit" className="primary-button">
            {t('saveTransaction')}
          </button>

          {editingId && (
            <button type="button" className="secondary-button" style={{ width: '100%' }} onClick={handleDelete}>
              {t('deleteTransaction')}
            </button>
          )}
        </>
      )}
    </form>
  )
}
