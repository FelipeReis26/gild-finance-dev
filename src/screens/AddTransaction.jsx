import SaveBar from '../components/SaveBar.jsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { todayLocalDate, latestEntry, primaryAccountId, canSplit, splitParts, addShopRule, ruleKey } from '../db.js'
import { formatMoney, parseAmount, localeFor, tf } from '../i18n.js'
import { getRate, toHomeCents, parseRate, getFxPrefs, setFxPrefs, currencyChoices, currencyName, currencyFormatter } from '../fx.js'
import { tripsOn, tripFor, canBeOnTrip } from '../tripSpend.js'
import { useErrorInView } from '../useErrorInView.js'
import { useEdited } from '../useEdited.js'

// "R$", "US$", "£": the symbol for a currency in the person's language.
function symbolFor(lang, code) {
  try {
    const part = currencyFormatter(localeFor(lang), code)
      .formatToParts(1)
      .find((p) => p.type === 'currency')
    return part?.value || code
  } catch {
    return code
  }
}

const centsOf = (v) => Math.round(v * 100)

export default function AddTransaction({ prefill, editingId, onDone, onScan, dialog, onCancel, onRepeat, onEdited }) {
  const {
    categories,
    currency,
    language,
    balances,
    bills,
    transactions,
    addBalanceEntry,
    addTransaction,
    editTransaction,
    deleteTransactionWithUndo,
    saveSplit,
    unsplitTransaction,
    accounts,
    tripsy,
    tripSend,
    t
  } = useApp()
  const home = currency?.code || 'EUR'
  const money = (v) => formatMoney(language, currency, v, { decimals: 2 })

  // A payment that's part of a split opens as the whole split.
  const group = useMemo(
    () => (prefill?.splitId && editingId ? splitParts(prefill, transactions) : null),
    // the parts are read once, when the form opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )
  const groupTotal = group ? group.reduce((s, p) => s + centsOf(p.amount), 0) / 100 : null
  const groupFx =
    group && group.every((p) => p.fx && p.fx.currency === group[0].fx.currency)
      ? { ...group[0].fx, cents: group.reduce((s, p) => s + p.fx.cents, 0) }
      : null
  const startFx = group ? groupFx : prefill?.fx || null

  // Accounts tracking money other people owe you, with something still outstanding.
  const owedAccounts = balances.filter((a) => a.type === 'owed' && (latestEntry(a)?.value || 0) > 0)
  const [repaymentId, setRepaymentId] = useState('')
  const [type, setType] = useState(prefill?.type || 'expense')
  // In another currency the field holds what the receipt says, not euros.
  const [amount, setAmount] = useState(() => {
    if (startFx) return (startFx.cents / 100).toFixed(2)
    if (group) return groupTotal.toFixed(2)
    if (prefill?._fxAmount) return prefill._fxAmount
    return prefill?.amount ?? ''
  })
  const [categoryId, setCategoryId] = useState(prefill?.categoryId || '')
  const [date, setDate] = useState(prefill?.date || todayLocalDate())
  const [note, setNote] = useState(prefill?.note || '')
  // Which real account the money moved through, so each account's balance stays
  // its own. Defaults to the primary account, where salary lands.
  const [accountId, setAccountId] = useState(prefill?.accountId || primaryAccountId(accounts))
  const [counterAccountId, setCounterAccountId] = useState(prefill?.counterAccountId || '')
  const isTransferCategory = !!categories.find((c) => c.id === categoryId)?.transfer
  const [error, setError] = useState('')
  const errorRef = useErrorInView(error)
  const [amountWrong, setAmountWrong] = useState(false)
  const amountRef = useRef(null)

  // --- trip -----------------------------------------------------------------
  // undefined follows the dates, '' is off the trip, a slug picks that trip
  const [trip, setTrip] = useState(prefill?.trip)
  const [tripPrivate, setTripPrivate] = useState(!!prefill?.tripPrivate)

  // --- another currency -------------------------------------------------
  const [cur, setCur] = useState(startFx?.currency || prefill?._fxCurrency || home)
  const foreign = cur !== home
  // { rate, date, stale?, manual? } | null (none known) | undefined (asking)
  const [rate, setRate] = useState(
    startFx ? { rate: startFx.rate, date: startFx.rateDate || prefill?.date, manual: !!startFx.manual } : undefined
  )
  const [rateText, setRateText] = useState(null) // the rate being typed, or null
  // An edit keeps the rate it was saved with until the currency or day changes.
  const keptRate = useRef(startFx ? `${startFx.currency}|${prefill?.date}` : null)
  useEffect(() => {
    if (!foreign) return
    if (keptRate.current === `${cur}|${date}`) return
    keptRate.current = null
    if (rate?.manual) return
    let live = true
    setRate(undefined)
    getRate(home, cur, date).then((r) => {
      if (!live) return
      setRate(r)
      if (!r) setRateText('')
    })
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur, date, foreign, home])
  const typed = parseAmount(amount, language)
  const homeValue = foreign ? (rate?.rate > 0 && typed > 0 ? toHomeCents(centsOf(typed), rate.rate) / 100 : 0) : typed
  const curSymbol = symbolFor(language, cur)
  const homeSymbol = currency?.symbol || symbolFor(language, home)
  const choices = useMemo(() => currencyChoices(home, getFxPrefs().last), [home])

  function pickCurrency(code) {
    setCur(code)
    setError('')
    setRateText(null)
    // a rate typed for one currency means nothing for another
    setRate((r) => (r?.manual ? undefined : r))
    keptRate.current = null
    // the account used for the last foreign payment is usually the travel card
    if (code !== home && !editingId) {
      const last = getFxPrefs().lastAccount
      if (last && accounts.some((a) => a.id === last)) setAccountId(last)
    }
  }

  function applyTypedRate() {
    const r = parseRate(rateText)
    if (!r) {
      setError(t('enterValidRate'))
      return
    }
    setRate({ rate: r, date, manual: true })
    setRateText(null)
    setError('')
  }

  // --- split ---------------------------------------------------------------
  const splittable = type === 'expense' && !isTransferCategory && canSplit(prefill?.id ? prefill : { type }, bills)
  const [split, setSplit] = useState(() => {
    if (group) return group.map((p) => ({ id: p.id, categoryId: p.categoryId, amount: Number(p.amount).toFixed(2) }))
    if (prefill?._splitParts) return prefill._splitParts.map((p) => ({ categoryId: p.categoryId, amount: Number(p.amount).toFixed(2) }))
    return null
  })
  const splitCats = categories.filter(
    (c) => c.kind !== 'income' && !c.transfer && (!c.archived || (split || []).some((p) => p.categoryId === c.id))
  )
  const partCents = (split || []).map((p) => centsOf(parseAmount(p.amount, language) || 0))
  const leftCents = centsOf(homeValue || 0) - partCents.reduce((a, b) => a + b, 0)

  function openSplit() {
    setSplit([
      { id: editingId || undefined, categoryId: categoryId || '', amount: '' },
      { categoryId: '', amount: '' }
    ])
    setError('')
  }
  const setPart = (i, patch) => {
    setSplit((list) => list.map((p, j) => (j === i ? { ...p, ...patch } : p)))
    setError('')
  }

  // --- shop rule -----------------------------------------------------------
  // Changing a payment's category offers to file that shop there from now on.
  const shopWords = ruleKey(note).split(' ').slice(0, 3).join(' ')
  const offerRule =
    !!editingId &&
    !split &&
    type === 'expense' &&
    !isTransferCategory &&
    !!categoryId &&
    categoryId !== prefill?.categoryId &&
    shopWords.length >= 2
  const [makeRule, setMakeRule] = useState(true)
  const ruleCat = categories.find((c) => c.id === categoryId)
  useEdited(
    [type, amount, categoryId, date, note, accountId, counterAccountId, trip, tripPrivate, cur, split, repaymentId, makeRule],
    onEdited
  )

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
    // a split is for spending only
    if (type !== 'expense' && split && !group) setSplit(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, categories])

  const trips = tripsy?.trips || []
  const tripDraft = {
    type,
    date,
    categoryId: split ? split[0]?.categoryId : categoryId,
    source: prefill?.source,
    autoBalanceAccountId: prefill?.autoBalanceAccountId,
    transfer: isTransferCategory || undefined
  }
  const runningTrips = tripsOn(date, trips)
  const showTrip = runningTrips.length > 0 && canBeOnTrip(tripDraft, categories)
  const onTrip = showTrip ? tripFor({ ...tripDraft, trip }, trips, categories) : null
  const tripFields = showTrip ? { trip, tripPrivate: !!onTrip && tripPrivate } : {}
  const tripRange = (tr) => {
    const d = (iso, opts) => new Date(iso + 'T00:00:00').toLocaleDateString(localeFor(language), opts)
    return tf(language, 'tripDates', { from: d(tr.start, { day: 'numeric', month: 'short' }), to: d(tr.end || tr.start, { day: 'numeric', month: 'short' }) })
  }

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
    if (!(typed > 0)) {
      setError('')
      setAmountWrong(true)
      const el = amountRef.current
      if (el) {
        const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        el.focus({ preventScroll: true })
        el.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' })
      }
      return
    }
    // A cleared date field (iOS has a Reset button on it) would save a row
    // that belongs to no period and can't be drawn in Activity.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
      setError(t('enterValidDate'))
      return
    }
    // A rate typed but not yet confirmed with Done counts, the same as if
    // Done had been tapped first.
    let useRate = rate
    if (foreign && rateText !== null && rateText.trim() !== '') {
      const r = parseRate(rateText)
      if (!r) {
        setError(t('enterValidRate'))
        return
      }
      useRate = { rate: r, date, manual: true }
      setRate(useRate)
      setRateText(null)
    }
    if (foreign && !(useRate?.rate > 0)) {
      setError(useRate === undefined ? t('rateStillLoading') : t('enterValidRate'))
      return
    }
    const value = foreign ? toHomeCents(centsOf(typed), useRate.rate) / 100 : typed
    if (!(value > 0)) {
      setError(t('enterValidAmount'))
      return
    }
    const fx = foreign
      ? { currency: cur, cents: centsOf(typed), rate: useRate.rate, rateDate: useRate.date || date, ...(useRate.manual ? { manual: true } : {}) }
      : null

    if (split) {
      if (split.length < 2) {
        setError(t('splitNeedsTwo'))
        return
      }
      if (split.some((p, i) => !p.categoryId || !(partCents[i] > 0))) {
        setError(t('splitEachPart'))
        return
      }
      const left = centsOf(value) - partCents.reduce((a, b) => a + b, 0)
      if (left !== 0) {
        setError(tf(language, left > 0 ? 'splitLeftOver' : 'splitTooMuch', { amount: money(Math.abs(left) / 100) }))
        return
      }
      if (foreign) setFxPrefs({ last: cur, lastAccount: accountId })
      await saveSplit(
        editingId || null,
        { type, date, note, accountId, ...(fx ? { fx } : {}), ...tripFields },
        split.map((p, i) => ({ ...(p.id ? { id: p.id } : {}), categoryId: p.categoryId, amount: partCents[i] / 100 }))
      )
      onDone?.()
      return
    }

    const movesTo = isTransferCategory && counterAccountId && counterAccountId !== accountId ? counterAccountId : undefined
    if (!categoryId) {
      setError(t('chooseCategory'))
      return
    }
    if (foreign) setFxPrefs({ last: cur, lastAccount: accountId })
    const repaid = type === 'income' && repaymentId ? owedAccounts.find((a) => a.id === repaymentId) : null
    if (editingId && prefill?.splitId) {
      // the split was taken apart: this row becomes the whole payment again
      await unsplitTransaction(editingId, { type, amount: value, categoryId, date, note, accountId, counterAccountId: movesTo, fx, ...tripFields })
    } else if (editingId) {
      await editTransaction(editingId, { type, amount: value, categoryId, date, note, accountId, counterAccountId: movesTo, fx, ...tripFields })
    } else {
      await addTransaction({
        type,
        amount: value,
        categoryId,
        date,
        note,
        owedAccountId: repaid?.id,
        accountId,
        counterAccountId: movesTo,
        ...(fx ? { fx } : {}),
        ...tripFields
      })
    }
    if (offerRule && makeRule) await addShopRule(shopWords, categoryId, 'edit')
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

  // The same payment again, dated today: same category, note, account and
  // amount (and currency, and parts when it was split).
  function logAgain() {
    onRepeat?.({
      type,
      amount: foreign ? '' : amount,
      ...(foreign ? { _fxCurrency: cur, _fxAmount: amount } : {}),
      categoryId: split ? split[0]?.categoryId || '' : categoryId,
      note,
      accountId,
      counterAccountId,
      ...(split ? { _splitParts: split.map((p, i) => ({ categoryId: p.categoryId, amount: partCents[i] / 100 })) } : {}),
      date: todayLocalDate(),
      _repeat: Date.now()
    })
  }

  const shortDate = (iso) =>
    iso ? new Date(iso + 'T00:00:00').toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' }) : ''
  const rateLine = foreign && (
    <div className="fx-line">
      <span className="fx-eur">{homeValue > 0 ? money(homeValue) : money(0)}</span>
      {rateText === null && rate && (
        <button type="button" className="fx-rate" onClick={() => setRateText(String(rate.rate))}>
          1 {homeSymbol} = {curSymbol} {rate.rate.toLocaleString(localeFor(language), { maximumFractionDigits: 4 })}
          {' · '}
          {rate.manual ? t('fxYourRate') : rate.stale ? tf(language, 'fxLastSeen', { date: shortDate(rate.date) }) : shortDate(rate.date)}
          {' · '}
          <span className="fx-change">{t('fxChange')}</span>
        </button>
      )}
      {rateText === null && rate === undefined && <span className="fx-rate">{t('fxGettingRate')}</span>}
    </div>
  )
  const rateEditor = foreign && rateText !== null && (
    <div className="fx-edit">
      {rate === null && <p className="row-sub" style={{ margin: '0 0 8px' }}>{t('fxNoRate')}</p>}
      <div className="fx-edit-row">
        <span className="fx-edit-label">
          1 {homeSymbol} = {curSymbol}
        </span>
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={rateText}
          onChange={(e) => {
            setRateText(e.target.value)
            setError('')
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              applyTypedRate()
            }
          }}
          aria-label={t('fxRateLabel')}
        />
        <button type="button" className="mini-button is-gold" onClick={applyTypedRate}>
          {t('done')}
        </button>
      </div>
    </div>
  )

  const splitEditor = split && (
    <div className="split-box">
      <div className="row between">
        <label className="field-label" style={{ margin: 0 }}>
          {tf(language, 'splitTotal', { amount: money(homeValue > 0 ? homeValue : 0) })}
        </label>
        <button
          type="button"
          className="mini-button"
          onClick={() => {
            if (!categoryId && split[0]?.categoryId) setCategoryId(split[0].categoryId)
            setSplit(null)
            setError('')
          }}
        >
          {t('dontSplit')}
        </button>
      </div>
      {split.map((p, i) => (
        <div className="split-row" key={i}>
          <select value={p.categoryId} onChange={(e) => setPart(i, { categoryId: e.target.value })} aria-label={`${t('category')} ${i + 1}`}>
            <option value="">{t('category')}</option>
            {splitCats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={p.amount}
            onChange={(e) => setPart(i, { amount: e.target.value })}
            aria-label={`${t('amount')} ${i + 1}`}
          />
          <button
            type="button"
            className="mini-button"
            onClick={() => setSplit((list) => list.filter((_, j) => j !== i))}
            disabled={split.length <= 2}
            aria-label={t('removePart')}
          >
            <i className="ti ti-x" aria-hidden="true"></i>
          </button>
        </div>
      ))}
      <div className="row between split-actions">
        <button
          type="button"
          className="mini-button row gap"
          style={{ gap: 6 }}
          onClick={() => setSplit((list) => [...list, { categoryId: '', amount: '' }])}
        >
          <i className="ti ti-plus" aria-hidden="true"></i> {t('addPart')}
        </button>
        {/* the rest in one tap, into the first empty part */}
        {leftCents > 0 && split.some((p) => !p.amount) && (
          <button
            type="button"
            className="mini-button"
            onClick={() => {
              const i = split.findIndex((p) => !p.amount)
              setPart(i, { amount: (leftCents / 100).toFixed(2) })
            }}
          >
            {tf(language, 'splitUseRest', { amount: money(leftCents / 100) })}
          </button>
        )}
      </div>
      <p className={`split-left ${leftCents === 0 ? 'is-even' : 'is-off'}`} role="status">
        <span>{t('leftToSplit')}</span>
        <b>
          {leftCents < 0 ? '−' : ''}
          {money(Math.abs(leftCents) / 100)}
        </b>
      </p>
    </div>
  )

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
            className={type === 'expense' ? 'segment-active is-exp' : ''}
            onClick={() => {
              setType('expense')
              setError('')
            }}
          >
            {t('expense')}
          </button>
          <button
            type="button"
            className={type === 'income' ? 'segment-active is-inc' : ''}
            onClick={() => {
              setType('income')
              setError('')
            }}
          >
            {t('income')}
          </button>
        </div>

        <div className="amt-label-row">
          <label className="field-label" htmlFor="tx-amount">
            {t('amount')} ({curSymbol})
          </label>
          <span className={`cur-pick ${foreign ? 'is-foreign' : ''}`}>
            {curSymbol === cur ? cur : `${curSymbol} ${cur}`}
            <i className="ti ti-chevron-down" aria-hidden="true"></i>
            <select value={cur} onChange={(e) => pickCurrency(e.target.value)} aria-label={t('fxCurrency')}>
              {choices.map((code) => (
                <option key={code} value={code}>
                  {code} · {currencyName(language, code, localeFor)}
                </option>
              ))}
            </select>
          </span>
        </div>
        <input
          id="tx-amount"
          ref={amountRef}
          className={amountWrong ? 'amount-input is-wrong' : 'amount-input'}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          autoFocus={!editingId}
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value)
            setError('')
            setAmountWrong(false)
          }}
          aria-invalid={amountWrong || undefined}
          aria-describedby={amountWrong ? 'tx-amount-error' : undefined}
          style={{ marginBottom: 0 }}
        />
        {/* A missing amount is said here, at the field, not by Save. */}
        {amountWrong && (
          <p id="tx-amount-error" className="error-text" role="alert" style={{ margin: '8px 2px 0' }}>
            {t('enterValidAmount')}
          </p>
        )}
        {rateLine}
        {rateEditor}
      </div>

      {/* The details */}
      <div className="card">
        {split ? (
          splitEditor
        ) : (
          <>
            <label className="field-label" id="tx-category-label">{t('category')}</label>
            <div className="grid-2 category-grid" role="group" aria-labelledby="tx-category-label">
              {relevantCategories.map((c) => (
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
            {splittable && (
              <button type="button" className="mini-button row gap split-open" style={{ gap: 6 }} onClick={openSplit}>
                <i className="ti ti-arrows-split-2" aria-hidden="true"></i> {t('splitAcross')}
              </button>
            )}
            {offerRule && (
              <label className="row gap checkbox-row rule-offer">
                <input type="checkbox" checked={makeRule} onChange={(e) => setMakeRule(e.target.checked)} />
                <span>{tf(language, 'alwaysFileUnder', { shop: note.trim(), name: ruleCat?.name || '' })}</span>
              </label>
            )}
          </>
        )}

        {type === 'income' && !editingId && owedAccounts.length > 0 && (
          <>
            <label className="field-label" htmlFor="tx-repayment">{t('repaymentLabel')}</label>
            <select id="tx-repayment" value={repaymentId} onChange={(e) => setRepaymentId(e.target.value)}>
              <option value="">{t('notARepayment')}</option>
              {owedAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} · {formatMoney(language, currency, latestEntry(a)?.value || 0)}
                </option>
              ))}
            </select>
            {repaymentId &&
              (() => {
                const acc = owedAccounts.find((a) => a.id === repaymentId)
                const outstanding = latestEntry(acc)?.value || 0
                const value = homeValue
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
            <label className="field-label" htmlFor="tx-account">{t('accountLabel')}</label>
            <select id="tx-account" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            {isTransferCategory && !split && (
              <>
                {/* the far end: where it went, or for money in, where it came from */}
                <label className="field-label" htmlFor="tx-counter">{type === 'income' ? t('fromAccountLabel') : t('toAccountLabel')}</label>
                <select id="tx-counter" value={counterAccountId} onChange={(e) => setCounterAccountId(e.target.value)}>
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
        <label className="field-label" htmlFor="tx-date">{t('date')}</label>
        <input id="tx-date" type="date" value={date} onChange={(e) => {
          setDate(e.target.value)
          setError('')
        }} />
        </div>
        </div>

        <label className="field-label" htmlFor="tx-note">{t('noteOptional')}</label>
        <input
          id="tx-note"
          type="text"
          placeholder={t('notePlaceholder')}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          style={{ marginBottom: 0 }}
        />

        {showTrip && (
          <>
            <label className="field-label" style={{ marginTop: 14 }}>
              {t('tripField')}
            </label>
            {runningTrips.length > 1 ? (
              <select value={onTrip?.slug || ''} onChange={(e) => setTrip(e.target.value)} style={{ marginBottom: 0 }}>
                {runningTrips.map((tr) => (
                  <option key={tr.slug} value={tr.slug}>
                    {tr.name} {tr.flag}
                  </option>
                ))}
                <option value="">{t('tripNotOn')}</option>
              </select>
            ) : onTrip ? (
              <div className="trip-pick">
                <span className="tp-name">
                  {onTrip.name} {onTrip.flag}
                  <span className="tp-sub">{t('tripOnThisDate')}</span>
                </span>
                <button type="button" onClick={() => setTrip('')}>
                  {t('tripNotFor')}
                </button>
              </div>
            ) : (
              <div className="trip-pick is-off">
                <span className="tp-name">
                  {t('tripNotOn')}
                  <span className="tp-sub">
                    {runningTrips[0].name} {runningTrips[0].flag} · {tripRange(runningTrips[0])}
                  </span>
                </span>
                <button type="button" onClick={() => setTrip(runningTrips[0].slug)}>
                  {tf(language, 'tripPutOn', { name: runningTrips[0].name })}
                </button>
              </div>
            )}
            {onTrip && tripSend?.on && (
              <label className="row gap checkbox-row trip-private">
                <input type="checkbox" checked={tripPrivate} onChange={(e) => setTripPrivate(e.target.checked)} />
                <span>
                  {t('tripKeepOff')}
                  {tripPrivate && <span className="trip-private-sub">{tf(language, 'tripKeepOffSub', { name: onTrip.name })}</span>}
                </span>
              </label>
            )}
          </>
        )}
      </div>

      {error && <p ref={errorRef} className="error-text" role="alert" style={{ margin: '0 4px' }}>{error}</p>}

      {dialog ? (
        <div className="dialog-foot">
          {editingId ? (
            <div className="row gap" style={{ gap: 6 }}>
              <button type="button" className="mini-button dialog-danger" onClick={handleDelete}>
                <i className="ti ti-trash" aria-hidden="true"></i> {onRepeat ? t('delete') : t('deleteTransaction')}
              </button>
              {onRepeat && (
                <button type="button" className="mini-button dialog-quiet" onClick={logAgain}>
                  <i className="ti ti-repeat" aria-hidden="true"></i> {t('logAgain')}
                </button>
              )}
            </div>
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
          <SaveBar onCancel={onCancel} submit />

          {editingId && onRepeat && (
            <button type="button" className="secondary-button" style={{ width: '100%' }} onClick={logAgain}>
              <i className="ti ti-repeat" aria-hidden="true"></i> {t('logAgainToday')}
            </button>
          )}

          {editingId && (
            <button type="button" className="secondary-button danger-outline" style={{ width: '100%' }} onClick={handleDelete}>
              {t('deleteTransaction')}
            </button>
          )}
        </>
      )}
    </form>
  )
}
