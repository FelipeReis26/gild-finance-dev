import { useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { getApplePaySettings, getShopRules, matchShopRule } from '../db.js'
import { getRate, toHomeCents, formatForeign } from '../fx.js'
import { accountForCard } from '../applePay.js'
import { guessFromHistory, importCategories } from '../statements.js'
import { formatMoney, localeFor, tf } from '../i18n.js'

// Apple Pay payments waiting to be checked, at the top of the dashboard. Each
// is filed like last time where the shop is known; tap the chip to change it,
// × to drop one, "Add all" to save them.
export default function ApplePayCard() {
  const { applePay, confirmApplePay, dismissApplePay, transactions, categories, accounts, currency, language, t } = useApp()
  const [settings, setSettings] = useState({ cards: {} })
  const [picked, setPicked] = useState({})
  const [busy, setBusy] = useState(false)
  const [rules, setRules] = useState([])
  // A payment in another currency (reais in Brazil): the day's rate, by id.
  // undefined while asking, null when there's no rate to be had.
  const [rates, setRates] = useState({})
  const appCurrency = currency?.code || 'EUR'
  useEffect(() => {
    getApplePaySettings().then(setSettings)
    getShopRules().then(setRules)
  }, [applePay.length])
  // A lookup that found nothing (no signal abroad) is tried again when the
  // phone is back online, instead of staying without a rate.
  const asking = useRef(new Set())
  const [tries, setTries] = useState(0)
  useEffect(() => {
    const again = () => setTries((n) => n + 1)
    window.addEventListener('online', again)
    return () => window.removeEventListener('online', again)
  }, [])
  useEffect(() => {
    let live = true
    for (const p of applePay) {
      if (!p.currency || p.currency === appCurrency || rates[p.id] || asking.current.has(p.id)) continue
      asking.current.add(p.id)
      getRate(appCurrency, p.currency, p.date).then((r) => {
        asking.current.delete(p.id)
        if (live) setRates((m) => ({ ...m, [p.id]: r }))
      })
    }
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applePay, appCurrency, tries])

  if (!applePay.length) return null

  const money = (v) => formatMoney(language, currency, v, { decimals: 2 })
  const catById = Object.fromEntries(categories.map((c) => [c.id, c]))
  const now = new Date()
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const when = (p) => {
    const d = new Date(p.at)
    const time = d.toLocaleTimeString(localeFor(language), { hour: '2-digit', minute: '2-digit' })
    return p.date === todayIso ? `${t('today')} ${time}` : d.toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' })
  }

  const rows = applePay.map((p) => {
    const accountId = accountForCard(p.card, accounts, settings.cards)
    const type = p.refund ? 'income' : 'expense'
    const guess = guessFromHistory(p.merchant, transactions, accountId, type)
    const foreign = p.currency && p.currency !== appCurrency
    // a shop rule beats "like last time"
    const rule = type === 'expense' && matchShopRule(rules, [p.merchant], categories)
    const categoryId = picked[p.id] || rule?.categoryId || (guess && !guess.transfer ? guess.categoryId : null)
    const rate = foreign ? rates[p.id] : null
    const fxCents = Math.round(p.amount * 100)
    const homeAmount = foreign && rate?.rate > 0 ? toHomeCents(fxCents, rate.rate) / 100 : null
    return {
      pending: p,
      accountId,
      type,
      guess,
      rule,
      foreign,
      // a foreign payment can be added once its rate is known
      convertible: !foreign || homeAmount > 0,
      homeAmount,
      fx: foreign && homeAmount > 0 ? { currency: p.currency, cents: fxCents, rate: rate.rate, rateDate: rate.date } : null,
      categoryId,
      note: guess?.note || p.merchant
    }
  })
  const addable = rows.filter((r) => r.convertible)
  const neutral = (type) => (type === 'income' ? 'other-income' : catById.other ? 'other' : importCategories(categories, 'expense')[0]?.id)

  async function addAll() {
    if (busy || !addable.length) return
    setBusy(true)
    await confirmApplePay(addable.map((r) => ({ ...r, categoryId: r.categoryId || neutral(r.type) })))
    setPicked({})
    setBusy(false)
  }

  return (
    <div className="card applepay-card">
      <p className="row-title">
        <i className="ti ti-brand-apple" style={{ color: 'var(--gold)' }} aria-hidden="true"></i>{' '}
        {/* Apple Pay only, or a mix with expenses logged by voice */}
        {applePay.every((p) => p.via !== 'voice')
          ? tf(language, applePay.length === 1 ? 'applePayOne' : 'applePayMany', { n: applePay.length })
          : tf(language, applePay.length === 1 ? 'toCheckOne' : 'toCheckMany', { n: applePay.length })}
      </p>
      {rows.map((r) => {
        const c = r.categoryId && catById[r.categoryId]
        const learned = !picked[r.pending.id] && !r.rule && r.guess && !r.guess.transfer && c
        const options = importCategories(categories, r.type)
        const accountName = r.pending.card || accounts.find((a) => a.id === r.accountId)?.name || ''
        return (
          <div className="applepay-row" key={r.pending.id}>
            <div style={{ minWidth: 0 }}>
              <p className="import-name">{r.note}</p>
              {/* when and which card, under the name, so the name and chip keep their width */}
              <p className="row-sub ap-when">
                {when(r.pending)}
                {accountName ? ` · ${accountName}` : ''}
              </p>
              {!r.convertible ? (
                <span className="import-chip">
                  <i className="ti ti-currency" aria-hidden="true"></i>
                  {r.foreign && !(r.pending.id in rates) ? t('fxGettingRate') : tf(language, 'applePayForeign', { currency: r.pending.currency })}
                </span>
              ) : (
                <span className={`import-chip is-pick ${c ? 'gold' : ''}`}>
                  <i className={`ti ${c ? c.icon : 'ti-tag'}`} aria-hidden="true"></i>
                  <span className="chip-label">
                    {c ? (learned ? tf(language, 'importLikeLastTime', { name: c.name }) : c.name) : t('importChooseCategory')}
                  </span>
                  <i className="ti ti-chevron-down" aria-hidden="true"></i>
                  <select
                    value={r.categoryId || ''}
                    onChange={(e) => setPicked({ ...picked, [r.pending.id]: e.target.value })}
                    aria-label={`${t('category')}: ${r.note}`}
                  >
                    {!r.categoryId && <option value="">{t('importChooseCategory')}</option>}
                    {options.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </span>
              )}
            </div>
            <div className="applepay-right">
              <p className={`import-amt ${r.type === 'income' ? 'is-in' : ''}`}>
                {r.type === 'income' ? '+' : ''}
                {r.foreign ? formatForeign(language, r.pending.currency, Math.round(r.pending.amount * 100), localeFor) : money(r.pending.amount)}
              </p>
              {r.homeAmount > 0 && <p className="row-sub">≈ {money(r.homeAmount)}</p>}
            </div>
            <button
              type="button"
              className="mini-button applepay-x"
              onClick={() => dismissApplePay([r.pending.id])}
              aria-label={`${t('applePayDismiss')}: ${r.note}`}
            >
              <i className="ti ti-x" aria-hidden="true"></i>
            </button>
          </div>
        )
      })}
      {addable.length > 0 && (
        <button type="button" className="secondary-button is-gold-outline applepay-add" onClick={addAll} disabled={busy}>
          {addable.length === 1 ? t('applePayAddOne') : tf(language, 'applePayAddAll', { n: addable.length })}
        </button>
      )}
    </div>
  )
}
