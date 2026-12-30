import { useEffect, useState } from 'react'
import * as db from '../db.js'
import { languageOptions, localeFor, parseAmount } from '../i18n.js'
import { t as translate } from '../i18n.js'
import { useEdgeSwipeBack } from '../useSwipe.js'

const STEPS = ['welcome', 'money', 'categories', 'income', 'finish']

export default function Onboarding({ onDone }) {
  const [step, setStep] = useState(0)
  const [lang, setLang] = useState('en')
  const [currencyCode, setCurrencyCode] = useState('EUR')
  const [payMode, setPayMode] = useState('day')
  const [payDay, setPayDay] = useState('1')
  const [payWeekday, setPayWeekday] = useState(5)
  const [categories, setCategories] = useState([])
  const [kept, setKept] = useState({})
  const [incomeAmount, setIncomeAmount] = useState('')
  const [incomeSkipped, setIncomeSkipped] = useState(false)

  const t = (key) => translate(lang, key)

  // The pay rule the current selections describe — used for the live period
  // preview and saved verbatim on finish.
  const payRule =
    payMode === 'lastWeekday'
      ? { type: 'lastWeekday', weekday: Number(payWeekday) }
      : payMode === 'lastWorkingDay'
        ? { type: 'lastWorkingDay' }
        : { type: 'day', day: payDay }

  useEffect(() => {
    // A language picked before a reload is still the one shown.
    db.getLanguage().then((saved) => saved && setLang(saved))
    db.getCategories().then((cats) => {
      const expense = cats.filter((c) => c.kind !== 'income')
      setCategories(expense)
      setKept(Object.fromEntries(expense.map((c) => [c.id, true])))
    })
  }, [])

  async function handleLanguagePick(code) {
    setLang(code)
    await db.setLanguage(code)
  }

  function next() {
    setStep((s) => Math.min(STEPS.length - 1, s + 1))
  }
  function back() {
    setStep((s) => Math.max(0, s - 1))
  }

  const [finishing, setFinishing] = useState(false)
  async function finish(goToImport) {
    if (finishing) return
    setFinishing(true)
    await db.setCurrency(db.currencyOptions?.find?.((c) => c.code === currencyCode) || { code: currencyCode, symbol: '€' })
    await db.setPayDay(payRule)
    await db.localizeStarterData(lang)
    for (const c of categories) {
      if (!kept[c.id]) await db.deleteCategory(c.id)
    }
    const income = parseAmount(incomeAmount, lang)
    if (!incomeSkipped && income > 0) {
      await db.addTransaction({
        amount: income,
        type: 'income',
        categoryId: 'wages',
        date: db.todayLocalDate(),
        note: t('obFirstIncome')
      })
    }
    await db.completeOnboarding()
    onDone(goToImport)
  }

  const progress = `${step + 1} / ${STEPS.length}`

  // A swipe from the left edge goes back a step, the same as Back. Setup
  // sits outside the app shell, so it needs its own.
  const edgeSwipe = useEdgeSwipeBack(() => step > 0 && !finishing && back())

  return (
    <div className="app-shell" {...edgeSwipe}>
      <main className="app-main" style={{ paddingTop: 'calc(40px + env(safe-area-inset-top))' }}>
        <div className="screen">
          <p className="muted" style={{ textAlign: 'center', fontSize: 12 }}>{progress}</p>

          {STEPS[step] === 'welcome' && (
            <div className="card">
              <p className="section-title" style={{ textAlign: 'center', marginBottom: 6 }}>
                {t('obWelcome')}
              </p>
              <p className="muted" style={{ textAlign: 'center', marginBottom: 20 }}>
                {t('obWelcomeSub')}
              </p>
              <label className="field-label">{t('language')}</label>
              <div className="stack">
                {languageOptions.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    className="row between list-row"
                    style={{ width: '100%', border: 'none', textAlign: 'left', cursor: 'pointer' }}
                    onClick={() => handleLanguagePick(l.code)}
                  >
                    <p className="row-title">{l.label}</p>
                    {lang === l.code && <i className="ti ti-check" style={{ color: 'var(--gold)' }} aria-hidden="true"></i>}
                  </button>
                ))}
              </div>
            </div>
          )}

          {STEPS[step] === 'money' && (
            <div className="card">
              <p className="section-title" style={{ marginBottom: 14 }}>{t('currency')} & {t('payDay')}</p>
              <label className="field-label">{t('currency')}</label>
              <select value={currencyCode} onChange={(e) => setCurrencyCode(e.target.value)}>
                <option value="EUR">EUR (€)</option>
                <option value="USD">USD ($)</option>
                <option value="GBP">GBP (£)</option>
              </select>
              <label className="field-label">{t('payDay')}</label>
              <select value={payMode} onChange={(e) => setPayMode(e.target.value)}>
                <option value="day">{t('payDayModeDay')}</option>
                <option value="lastWeekday">{t('payDayModeLastWeekday')}</option>
                <option value="lastWorkingDay">{t('payDayModeLastWorking')}</option>
              </select>
              {payMode === 'day' && (
                <>
                  <label className="field-label">{t('payDayField')}</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="31"
                    value={payDay}
                    onChange={(e) => setPayDay(e.target.value)}
                  />
                </>
              )}
              {payMode === 'lastWeekday' && (
                <>
                  <label className="field-label">{t('weekday')}</label>
                  <select value={payWeekday} onChange={(e) => setPayWeekday(e.target.value)}>
                    {[1, 2, 3, 4, 5, 6, 0].map((dow) => (
                      <option key={dow} value={dow}>
                        {new Date(Date.UTC(2024, 0, 1 + ((dow + 6) % 7))).toLocaleDateString(localeFor(lang), {
                          weekday: 'long',
                          timeZone: 'UTC'
                        })}
                      </option>
                    ))}
                  </select>
                </>
              )}
              <p className="muted" style={{ fontSize: 12, marginTop: 0 }}>{t('payDayNote')}</p>
              <p className="muted" style={{ fontSize: 12, marginTop: 8, marginBottom: 0 }}>
                {t('payDayCurrent')}: {db.periodLabel(db.currentPeriodKey(payRule), payRule, lang)}
              </p>
            </div>
          )}

          {STEPS[step] === 'categories' && (
            <div className="card">
              <p className="section-title" style={{ marginBottom: 6 }}>{t('categories')}</p>
              <p className="muted" style={{ marginBottom: 14, fontSize: 13 }}>
                {t('obCategoriesSub')}
              </p>
              <div className="stack">
                {categories.map((c) => (
                  <label key={c.id} className="row between list-row" style={{ cursor: 'pointer' }}>
                    <span className="row gap">
                      <div className="icon-badge" style={{ background: c.tint, borderColor: c.borderTint }}>
                        <i className={`ti ${c.icon}`} style={{ color: c.accent, fontSize: 16 }} aria-hidden="true"></i>
                      </div>
                      <span className="row-title">{db.starterCategoryName(c, lang)}</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={!!kept[c.id]}
                      // at least one stays, or Add transaction has nothing to pick
                      disabled={kept[c.id] && Object.values(kept).filter(Boolean).length === 1}
                      onChange={(e) => setKept({ ...kept, [c.id]: e.target.checked })}
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {STEPS[step] === 'income' && (
            <div className="card">
              <p className="section-title" style={{ marginBottom: 6 }}>{t('obIncome')}</p>
              <p className="muted" style={{ marginBottom: 14, fontSize: 13 }}>
                {t('obIncomeSub')}
              </p>
              <label className="field-label">{t('amount')}</label>
              <input
                className="amount-input"
                type="text"
                autoComplete="off"
                inputMode="decimal"
                placeholder="0.00"
                value={incomeAmount}
                onChange={(e) => {
                  setIncomeAmount(e.target.value)
                  setIncomeSkipped(false)
                }}
              />
              <button
                type="button"
                className="secondary-button"
                style={{ width: '100%' }}
                onClick={() => {
                  setIncomeAmount('')
                  setIncomeSkipped(true)
                  next()
                }}
              >
                {t('obSkip')}
              </button>
            </div>
          )}

          {STEPS[step] === 'finish' && (
            <div className="card">
              <p className="section-title" style={{ marginBottom: 6 }}>{t('obAllSet')}</p>
              <p className="muted" style={{ marginBottom: 20, fontSize: 13 }}>
                {t('obAllSetSub')}
              </p>
              <button type="button" className="primary-button" disabled={finishing} onClick={() => finish(true)}>
                {t('obImportNow')}
              </button>
              <button
                type="button"
                className="secondary-button"
                style={{ width: '100%', marginTop: 10 }}
                disabled={finishing}
                onClick={() => finish(false)}
              >
                {t('obStartFresh')}
              </button>
            </div>
          )}

          {/* The last step keeps Back, so a wrong pay day or category can
              still be fixed before anything is saved. Back and Next split a
              third and two thirds, like Cancel and Save on the forms. */}
          <div className="btn-pair">
            {step > 0 && (
              <button type="button" className="secondary-button" onClick={back} disabled={finishing}>
                {t('back')}
              </button>
            )}
            {STEPS[step] !== 'finish' && (
              <button type="button" className="primary-button" onClick={next}>
                {t('next')}
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
