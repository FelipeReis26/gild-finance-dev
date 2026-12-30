import { useState } from 'react'
import { ask } from '../components/Ask.jsx'
import { useApp } from '../context/AppContext.jsx'
import { latestEntry, previousEntry, todayLocalDate } from '../db.js'
import { formatMoney, localeFor, parseAmount, tf } from '../i18n.js'
import { useDesktop } from '../useDesktop.js'
import { PageHead } from '../components/PeriodNav.jsx'
import DeskDialog from '../components/DeskDialog.jsx'

// A small history line for a desktop account card: its readings, oldest first.
function Spark({ points, color }) {
  const max = Math.max(...points)
  const min = Math.min(...points)
  const d = points
    .map((p, i) => `${((i / (points.length - 1)) * 100).toFixed(2)},${(36 - ((p - min) / (max - min || 1)) * 32).toFixed(2)}`)
    .join(' ')
  return (
    <svg className="dk-spark" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={d} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export default function Balances() {
  const { balances, categories, currency, language, addBalanceAccount, addBalanceEntry, addTransaction, removeBalanceAccount, setBalanceGoal, t } =
    useApp()
  const money = (v) => formatMoney(language, currency, v)
  // Typed amounts read with either decimal mark (see parseAmount).
  const amt = (v) => parseAmount(v, language)
  const desktop = useDesktop()
  const shortDay = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' })

  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [type, setType] = useState('debt')
  const [openingValue, setOpeningValue] = useState('')
  const [error, setError] = useState('')

  // { id, mode } — 'reading' records a new balance, 'movement' records money
  // actually moving (a repayment in, a payment out, a savings contribution).
  const [updating, setUpdating] = useState(null)
  const [updateValue, setUpdateValue] = useState('')
  const [updateError, setUpdateError] = useState('')
  // Money moving is a real transaction, so it is logged as one by default.
  const [alsoLog, setAlsoLog] = useState(true)
  const [moveCategory, setMoveCategory] = useState('')
  // Goal editor for a savings card: { id, target, by }.
  const [goalEdit, setGoalEdit] = useState(null)
  const [goalError, setGoalError] = useState('')

  // Save used to do nothing at all when the amount or the date was missing.
  async function saveGoal() {
    const target = goalEdit.debt ? 0 : amt(goalEdit.target)
    if (!goalEdit.debt && !(target > 0)) {
      setGoalError(t('enterValidAmount'))
      return
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(goalEdit.by || '')) {
      setGoalError(t('enterValidDate'))
      return
    }
    await setBalanceGoal(goalEdit.id, { target, by: goalEdit.by })
    setGoalError('')
    setGoalEdit(null)
  }

  function closeGoal() {
    setGoalError('')
    setGoalEdit(null)
  }

  async function removeGoal(id) {
    await setBalanceGoal(id, null)
    closeGoal()
  }

  const expenseCats = categories.filter((c) => c.kind !== 'income' && !c.archived)
  const incomeCats = categories.filter((c) => c.kind === 'income' && !c.archived)

  // A sensible default category per account: match the account name first
  // (an account called "Car loan" has a matching category), then the
  // obvious one for the type, then a neutral catch-all.
  function defaultCategoryFor(account) {
    if (!account) return ''
    if (account.type === 'owed') {
      return (incomeCats.find((c) => c.id === 'other-income') || incomeCats[0])?.id || ''
    }
    const byName = expenseCats.find(
      (c) => c.name.toLowerCase() === account.name.toLowerCase() || c.id === account.name.toLowerCase().replace(/\s+/g, '-')
    )
    if (byName) return byName.id
    if (account.type === 'savings') {
      const sav = expenseCats.find((c) => c.id === 'savings' || /saving/i.test(c.name))
      if (sav) return sav.id
    }
    return (expenseCats.find((c) => c.id === 'other') || expenseCats[expenseCats.length - 1])?.id || ''
  }

  function beginUpdate(account, mode) {
    setUpdating({ id: account.id, mode })
    setUpdateValue('')
    setUpdateError('')
    setAlsoLog(true)
    setMoveCategory(defaultCategoryFor(account))
  }

  // What a movement does to the balance, per account type.
  function projectedBalance(account, amount) {
    const current = latestEntry(account)?.value || 0
    if (!(amount > 0)) return current
    return account.type === 'savings' ? current + amount : Math.max(0, current - amount)
  }

  const totalDebt = balances
    .filter((a) => a.type === 'debt')
    .reduce((sum, a) => sum + (latestEntry(a)?.value || 0), 0)
  const totalSavings = balances
    .filter((a) => a.type === 'savings')
    .reduce((sum, a) => sum + (latestEntry(a)?.value || 0), 0)
  const totalOwed = balances
    .filter((a) => a.type === 'owed')
    .reduce((sum, a) => sum + (latestEntry(a)?.value || 0), 0)

  async function handleAddAccount() {
    const value = amt(openingValue)
    if (!name.trim()) {
      setError(type === 'owed' ? t('enterTheirName') : t('enterAName'))
      return
    }
    if (isNaN(value)) {
      setError(t('enterValidAmount'))
      return
    }
    await addBalanceAccount({ name: name.trim(), type, openingValue: value })
    setName('')
    setOpeningValue('')
    setError('')
    setShowForm(false)
  }

  async function handleAddEntry(accountId, mode) {
    const entered = amt(updateValue)
    // Save used to do nothing here, with no word why.
    if (isNaN(entered)) {
      setUpdateError(t('enterValidAmount'))
      return
    }
    const account = balances.find((a) => a.id === accountId)
    const today = todayLocalDate()

    if (mode === 'reading' || !account) {
      // A reading is just the new balance: no money moved that the budget
      // should know about (a card balance rises from new spending too).
      await addBalanceEntry(accountId, { date: today, value: entered })
    } else {
      if (entered <= 0) {
        setUpdateError(t('enterValidAmount'))
        return
      }
      await addBalanceEntry(accountId, { date: today, value: projectedBalance(account, entered) })
      if (alsoLog) {
        // Owed money coming back is income; paying a debt or putting money
        // into savings is money leaving the pay period, so an expense.
        const isIncome = account.type === 'owed'
        await addTransaction({
          type: isIncome ? 'income' : 'expense',
          amount: entered,
          categoryId: moveCategory || defaultCategoryFor(account),
          date: today,
          note: `${isIncome ? t('fromRepayment') : t('fromAccountPayment')} · ${account.name}`,
          balanceAccountId: accountId,
          ...(isIncome ? { owedAccountId: accountId } : {})
        })
      }
    }
    setUpdating(null)
    setUpdateValue('')
    setAlsoLog(true)
  }

  function closeForm() {
    setShowForm(false)
    setName('')
    setOpeningValue('')
    setError('')
  }

  // The Add account form: inline on the phone, a dialog on desktop.
  const accountForm = () => (
        <div className="card">
          <p className="field-label">{type === 'owed' ? t('theirName') : t('billName')}</p>
          <input
            type="text"
            placeholder={type === 'owed' ? t('owedExample') : t('debtExample')}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          <p className="field-label">{t('type')}</p>
          <div className="segmented">
            <button type="button" className={type === 'debt' ? 'segment-active' : ''} onClick={() => setType('debt')}>
              {t('debt')}
            </button>
            <button
              type="button"
              className={type === 'savings' ? 'segment-active' : ''}
              onClick={() => setType('savings')}
            >
              {t('savings')}
            </button>
            <button type="button" className={type === 'owed' ? 'segment-active' : ''} onClick={() => setType('owed')}>
              {t('owedToYou')}
            </button>
          </div>

          <p className="field-label">{type === 'owed' ? t('amountTheyOweYou') : t('currentBalance')}</p>
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={openingValue}
            onChange={(e) => setOpeningValue(e.target.value)}
          />

          {error && <p className="error-text" role="alert">{error}</p>}

          <button type="button" className="primary-button" onClick={handleAddAccount}>
            {t('saveAccount')}
          </button>
          <button
            type="button"
            className="secondary-button"
            style={{ marginTop: 10 }}
            onClick={closeForm}
          >
            {t('cancel')}
          </button>
        </div>
  )

  return (
    <div className="screen">
      {desktop && (
        <>
          <PageHead title={t('navBalances')}>
            <button type="button" className="secondary-button dk-inline-btn" onClick={() => setShowForm(true)}>
              <i className="ti ti-plus" aria-hidden="true"></i> {t('addAccount')}
            </button>
          </PageHead>
          <div className="dk-totals">
            <div className="dk-tile">
              <p className="l">{t('savings')}</p>
              <p className="v" style={{ color: 'var(--credit)' }}>{money(totalSavings)}</p>
            </div>
            <div className="dk-tile">
              <p className="l">{t('debt')}</p>
              <p className="v" style={{ color: 'var(--debit)' }}>{money(totalDebt)}</p>
            </div>
            <div className="dk-tile">
              <p className="l">{t('owedToYou')}</p>
              <p className="v">{money(totalOwed)}</p>
            </div>
          </div>
        </>
      )}
      {!desktop && (
      <div className="card">
        <div className="stat-row" style={{ marginBottom: 0 }}>
          <div className="stat-col">
            <p className="stat-label">{t('debt')}</p>
            <p className="stat-value" style={{ color: 'var(--debit)' }}>
              {money(totalDebt)}
            </p>
          </div>
          <div className="stat-divider" />
          <div className="stat-col">
            <p className="stat-label">{t('savings')}</p>
            <p className="stat-value" style={{ color: 'var(--credit)' }}>
              {money(totalSavings)}
            </p>
          </div>
          <div className="stat-divider" />
          <div className="stat-col">
            <p className="stat-label">{t('owedToYou')}</p>
            <p className="stat-value" style={{ color: 'var(--ink)' }}>
              {money(totalOwed)}
            </p>
          </div>
        </div>
      </div>
      )}

      {!desktop && <p className="section-title">{t('accounts')}</p>}
      <div className={desktop ? 'dk-bal-grid' : 'stack'}>
        {balances.length === 0 && <p className="muted">{t('noAccountsYet')}</p>}
        {balances.map((a) => {
          const latest = latestEntry(a)
          const prev = previousEntry(a)
          const delta = prev ? latest.value - prev.value : 0
          const improving = a.type === 'savings' ? delta > 0 : delta < 0
          // no change is neither better nor worse, so it isn't coral
          const deltaColor = delta === 0 ? undefined : improving ? 'var(--credit)' : 'var(--danger-text)'
          const controls = (
updating?.id === a.id ? (
                  <>
                    <label className="field-label">
                      {updating.mode === 'reading'
                        ? t('currentBalance')
                        : a.type === 'owed'
                          ? t('amountRepaid')
                          : a.type === 'savings'
                            ? t('amountAdded')
                            : t('amountPaid')}
                    </label>
                    <div className="row gap">
                      <input
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="0.00"
                        value={updateValue}
                        onChange={(e) => {
                          setUpdateValue(e.target.value)
                          setUpdateError('')
                        }}
                        style={{ marginBottom: 0 }}
                      />
                      <button type="button" className="mini-button" style={{ padding: '0 16px' }} onClick={() => handleAddEntry(a.id, updating.mode)}>
                        {t('save')}
                      </button>
                      <button
                        type="button"
                        className="mini-button"
                        aria-label={t('cancel')}
                        onClick={() => {
                          setUpdating(null)
                          setUpdateError('')
                        }}
                      >
                        <i className="ti ti-x" aria-hidden="true"></i>
                      </button>
                    </div>
                    {updateError && (
                      <p className="error-text" role="alert" style={{ margin: '8px 0 0' }}>
                        {updateError}
                      </p>
                    )}
                    {updating.mode === 'movement' && (
                      <>
                        <label className="row gap checkbox-row" style={{ margin: '10px 0 0', fontSize: 13 }}>
                          <input type="checkbox" checked={alsoLog} onChange={(e) => setAlsoLog(e.target.checked)} />
                          {a.type === 'owed' ? t('alsoLogAsIncome') : t('alsoLogAsExpense')}
                        </label>
                        {alsoLog && (
                          <select
                            value={moveCategory}
                            onChange={(e) => setMoveCategory(e.target.value)}
                            style={{ marginTop: 8, marginBottom: 0 }}
                          >
                            {(a.type === 'owed' ? incomeCats : expenseCats).map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        )}
                        {amt(updateValue) > 0 && (
                          <p className="row-sub" style={{ margin: '8px 0 0', color: 'var(--credit)' }}>
                            {money(latest.value)} → {money(projectedBalance(a, amt(updateValue)))}{' '}
                            {a.type === 'savings'
                              ? t('savedLabel')
                              : projectedBalance(a, amt(updateValue)) === 0
                                ? t('settledUp')
                                : t('stillOwed')}
                          </p>
                        )}
                      </>
                    )}
                  </>
                ) : goalEdit?.id === a.id ? (
                  <>
                    {a.type === 'savings' && (
                      <>
                        <label className="field-label" htmlFor="bal-f1">{t('goalTarget')}</label>
                        <input id="bal-f1"
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="0.00"
                          value={goalEdit.target}
                          onChange={(e) => setGoalEdit({ ...goalEdit, target: e.target.value })}
                        />
                      </>
                    )}
                    <label className="field-label" htmlFor="bal-f2">{a.type === 'debt' ? t('payOffBy') : t('goalDate')}</label>
                    <input id="bal-f2" type="date" value={goalEdit.by} onChange={(e) => setGoalEdit({ ...goalEdit, by: e.target.value })} />
                    {goalError && (
                      <p className="error-text" role="alert">
                        {goalError}
                      </p>
                    )}
                    <div className="row gap" style={{ flexWrap: 'wrap' }}>
                      <button type="button" className="mini-button" onClick={saveGoal}>
                        {t('save')}
                      </button>
                      {a.goal && (
                        <button type="button" className="mini-button" onClick={() => removeGoal(a.id)}>
                          {t('removeGoal')}
                        </button>
                      )}
                      <button type="button" className="mini-button" onClick={closeGoal} aria-label={t('cancel')}>
                        <i className="ti ti-x" aria-hidden="true"></i>
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="bal-grid">
                    <button type="button" className="mini-button" onClick={() => beginUpdate(a, 'movement')}>
                      {a.type === 'owed' ? t('logRepayment') : a.type === 'savings' ? t('addToSavings') : t('logPayment')}
                    </button>
                    {a.type !== 'owed' && (
                      <button type="button" className="mini-button" onClick={() => beginUpdate(a, 'reading')}>
                        {t('updateBalance')}
                      </button>
                    )}
                    {(a.type === 'savings' || a.type === 'debt') && (
                      <button
                        type="button"
                        className="mini-button"
                        onClick={() => {
                          setGoalError('')
                          setGoalEdit({
                            id: a.id,
                            debt: a.type === 'debt',
                            target: a.goal ? String(a.goal.target) : '',
                            by: a.goal?.by || ''
                          })
                        }}
                      >
                        {a.goal ? t('editGoal') : t('setGoal')}
                      </button>
                    )}
                    <button
                      type="button"
                      className="mini-button bal-del"
                      onClick={async () => (await ask({ text: t('deleteBalanceConfirm').replace('{name}', a.name), ok: t('delete') })) && removeBalanceAccount(a.id)}
                    >
                      <i className="ti ti-trash" aria-hidden="true"></i> {t('delete')}
                    </button>
                  </div>
                )
          )
          if (desktop) {
            const pts = (a.entries || []).map((e) => e.value)
            return (
              <section key={a.id} className="dk-pane dk-bal-card">
                <div className="dk-bal-head">
                  <span className="dk-ic is-lg" style={{ background: a.tint, borderColor: a.borderTint }}>
                    <i className={`ti ${a.icon}`} style={{ color: a.accent }} aria-hidden="true"></i>
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <p className="row-title">
                      {a.name}
                      {latest?.auto && <span className="tag-muted">{t('autoTag')}</span>}
                    </p>
                    <p className="row-sub">{a.type === 'debt' ? t('debt') : a.type === 'savings' ? t('savings') : t('owedToYou')}</p>
                  </div>
                </div>
                <p className="dk-bal-val">{money(latest.value)}</p>
                {prev ? (
                  <p className="row-sub" style={{ color: deltaColor, margin: 0 }}>
                    {Math.round(delta * 100) === 0 ? (
                      t('noChangeSinceUpdate')
                    ) : (
                      <>
                        {delta > 0 ? '+' : '−'}
                        {money(Math.abs(delta))} {t('sinceLastUpdate')}
                      </>
                    )}
                  </p>
                ) : null}
                {a.goal && (
                  <p className="row-sub" style={{ margin: '2px 0 0' }}>
                    {a.type === 'debt'
                      ? tf(language, 'dkPayOffBy', { date: shortDay(a.goal.by) })
                      : tf(language, 'dkGoalBy', { target: money(a.goal.target), date: shortDay(a.goal.by) })}
                  </p>
                )}
                {pts.length > 1 && <Spark points={pts} color={a.type === 'debt' ? 'var(--debit)' : a.type === 'savings' ? 'var(--credit)' : 'var(--gold)'} />}
                <div className="dk-bal-controls">{controls}</div>
              </section>
            )
          }
          return (
            <div key={a.id} className="cat-row" style={{ alignItems: 'flex-start' }}>
              <div className="cat-icon" style={{ background: a.tint, borderColor: a.borderTint }}>
                <i className={`ti ${a.icon}`} style={{ color: a.accent, fontSize: 16 }} aria-hidden="true"></i>
              </div>
              <div className="cat-body">
                <div className="cat-top">
                  <span className="cat-name">
                    {a.name}
                    {/* the figure came from a linked transaction, not a reading someone typed */}
                    {latest?.auto && <span className="tag-muted">{t('autoTag')}</span>}
                  </span>
                  <span className="cat-figures">{money(latest.value)}</span>
                </div>
                {prev && (
                  <p className="row-sub" style={{ color: deltaColor, margin: '0 0 8px' }}>
                    {Math.round(delta * 100) === 0 ? (
                      t('noChangeSinceUpdate')
                    ) : (
                      <>
                        {delta > 0 ? '+' : '−'}
                        {money(Math.abs(delta))} {t('sinceLastUpdate')}
                      </>
                    )}
                  </p>
                )}
                {controls}
              </div>
            </div>
          )
        })}
      </div>

      {showForm && !desktop && accountForm()}
      {showForm && desktop && (
        <DeskDialog escape onCancel={closeForm}>
          <p className="section-title dk-dialog-title">{t('addAccount')}</p>
          {accountForm()}
        </DeskDialog>
      )}
      {!showForm && !desktop && (
        <button type="button" className="primary-button" onClick={() => setShowForm(true)}>
          <i className="ti ti-plus" aria-hidden="true"></i> {t('addAccount')}
        </button>
      )}
    </div>
  )
}
