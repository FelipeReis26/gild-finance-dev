import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { findSubscriptions, getHiddenSubscriptions, setSubscriptionHidden, todayLocalDate, isHiddenSubscription } from '../db.js'
import { formatMoney, localeFor, tf } from '../i18n.js'
import { cancelLinkFor } from '../cancelLinks.js'

// "See it" on a Dashboard card opens that row here. Set just before moving
// to this screen and read once when it opens.
let openOnArrival = null
export function openSubscriptionOnArrival(key) {
  openOnArrival = key
}

// Repeat charges Gild found in the transactions: what's still running, what
// looks late (often a cancellation that worked), and what stopped recently.
// Found from logged and imported data only; nothing is fetched.
export default function Subscriptions() {
  const { transactions, bills, categories, currency, language, addBillFromCharge, t } = useApp()
  const money = (v) => formatMoney(language, currency, v, { decimals: 2 })
  const shortDate = (iso) =>
    new Date(iso + 'T00:00:00').toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' })
  const categoryById = Object.fromEntries(categories.map((c) => [c.id, c]))

  const [hidden, setHidden] = useState([])
  // cleared in the effect below: React may run this twice in development
  const [open, setOpen] = useState(() => openOnArrival)
  const [showHidden, setShowHidden] = useState(false)
  useEffect(() => {
    getHiddenSubscriptions().then(setHidden)
  }, [])
  // the row a Dashboard card opened, brought into view
  useEffect(() => {
    openOnArrival = null
    if (open) document.getElementById(`sub-${open}`)?.scrollIntoView({ block: 'center' })
    // only on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const all = useMemo(
    () => findSubscriptions(transactions, bills, todayLocalDate(), categories),
    [transactions, bills, categories]
  )
  const isHidden = (s) => isHiddenSubscription(s, hidden)
  const visible = all.filter((s) => !isHidden(s))
  const active = visible.filter((s) => s.status === 'active')
  const late = visible.filter((s) => s.status === 'late')
  const stopped = visible.filter((s) => s.status === 'stopped')
  const hiddenOnes = all.filter(isHidden)

  const monthly = active.reduce((sum, s) => sum + Math.round(s.monthly * 100), 0) / 100

  async function toggleHidden(s, hide) {
    if (hide) setHidden(await setSubscriptionHidden(s.key, true))
    else {
      // un-hide every stored entry that matches it (its price may have moved since)
      let list = hidden
      for (const h of hidden.filter((h) => isHiddenSubscription(s, [h]))) list = await setSubscriptionHidden(h, false)
      setHidden(list)
    }
    setOpen(null)
  }

  async function makeBill(s) {
    // Due on the day of the month it last charged, the category it was filed
    // under, and ticked as paid when this period's charge is already in.
    await addBillFromCharge(s)
    setOpen(null)
  }

  // A render helper, not a component: a component defined in here would be a
  // new type each render and remount (dropping focus) whenever a row opens.
  function renderRow(s, isHidden = false) {
    const cat = categoryById[s.categoryId]
    const warn = s.status !== 'active'
    const sub =
      s.status === 'active' ? (
        <>
          {t('nextAround')}
          {shortDate(s.nextExpected)} · {s.billId ? <span className="pill-muted">{t('inBills')}</span> : t('notABill')}
        </>
      ) : (
        <>
          {t('expectedOn')} {shortDate(s.nextExpected)} · {t('notChargedYet')}
        </>
      )
    const isOpen = open === s.key
    const cancel = isOpen && s.status !== 'stopped' ? cancelLinkFor(`${s.merchant} ${s.name}`) : null
    return (
      <div className="list-row sub-row" key={s.key} id={`sub-${s.key}`}>
        <button type="button" className="row between sub-main" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : s.key)}>
          <span className="row gap" style={{ minWidth: 0 }}>
            <span className="icon-badge" style={{ background: cat?.tint, borderColor: cat?.borderTint }}>
              <i
                className={`ti ${cat?.icon || 'ti-repeat'}`}
                style={{ color: warn ? 'var(--danger-text)' : cat?.accent || 'var(--gold)' }}
                aria-hidden="true"
              ></i>
            </span>
            <span style={{ minWidth: 0 }}>
              <span className="row-title" style={{ display: 'block' }}>{s.name}</span>
              <span className="row-sub" style={{ display: 'block' }}>{sub}</span>
            </span>
          </span>
          <span className="col-right">
            <span className="row-amount">{money(s.amount)}</span>
            {warn && <span className="pill-warn">{s.status === 'late' ? t('latePill') : t('stoppedPill')}</span>}
          </span>
        </button>
        {isOpen && (
          <div className="sub-actions">
            <p className="row-sub" style={{ margin: 0 }}>
              {s.cadence === 'weekly' ? t('weekly') : t('monthly')} · {s.count} {t('timesCharged')} · {t('lastChargedOn')}{' '}
              {shortDate(s.lastDate)}
            </p>
            <div className="row gap" style={{ flexWrap: 'wrap' }}>
              {!s.billId && !isHidden && (
                <button type="button" className="mini-button" onClick={() => makeBill(s)}>
                  {t('addAsBill')}
                </button>
              )}
              <button type="button" className="mini-button" onClick={() => toggleHidden(s, !isHidden)}>
                {isHidden ? t('unhideSub') : t('hideSub')}
              </button>
            </div>
            {cancel && (
              <a className="cancel-link" href={cancel.url} target="_blank" rel="noreferrer">
                <span>{tf(language, 'cancelOn', { host: cancel.host })}</span>
                <i className="ti ti-external-link" aria-hidden="true"></i>
              </a>
            )}
          </div>
        )}
      </div>
    )
  }

  const section = (title, list) =>
    list.length > 0 && (
      <>
        <p className="section-title">
          {title} · {list.length}
        </p>
        <div className="stack">
          {list.map((s) => renderRow(s))}
        </div>
      </>
    )

  return (
    <div className="screen">
      <div className="grid-2">
        <div className="tile">
          <p className="label">{t('subsAMonth')}</p>
          <p className="tile-number">{money(monthly)}</p>
        </div>
        <div className="tile">
          <p className="label">{t('subsAYear')}</p>
          <p className="tile-number">{formatMoney(language, currency, Math.round(monthly * 12 * 100) / 100, { decimals: 2 })}</p>
        </div>
      </div>
      <p className="muted" style={{ margin: 0, fontSize: 12 }}>
        {t('subsHint')}
      </p>

      {all.length === 0 && <p className="muted">{t('subsEmpty')}</p>}
      {section(t('subsActive'), active)}
      {section(t('subsLate'), late)}
      {section(t('subsStopped'), stopped)}

      {hiddenOnes.length > 0 && (
        <>
          <button type="button" className="disclosure" aria-expanded={showHidden} onClick={() => setShowHidden((v) => !v)}>
            <span>
              {t('subsHidden')} · {hiddenOnes.length}
            </span>
            <i className={`ti ${showHidden ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true"></i>
          </button>
          {showHidden && (
            <div className="stack">
              {hiddenOnes.map((s) => renderRow(s, true))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
