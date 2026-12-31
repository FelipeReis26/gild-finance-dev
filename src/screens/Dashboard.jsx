import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import AddToHomeScreenBanner from './AddToHomeScreenBanner.jsx'
import { updateWidgets, widgetSummary, widgetFiguresHidden } from '../widgets.js'
import { useApp } from '../context/AppContext.jsx'
import BreakdownRing from '../components/BreakdownRing.jsx'
import ApplePayCard from '../components/ApplePayCard.jsx'
import { useSwipe } from '../useSwipe.js'
import { useDesktop } from '../useDesktop.js'
import { PageHead, PeriodNav, PhonePeriodRow } from '../components/PeriodNav.jsx'
import { formatMoney, formatMonthShort, localeFor, parseAmount, tf } from '../i18n.js'
import { periodBounds, currentPeriodKey, todayLocalDate, accountBalance, safeToSpend, freeUntilPayday, anchorFromReal, goalProgress, getPlanState, setPlanState, findSubscriptions, subscriptionNews, getSubNewsSeen, markSubNewsSeen, getHiddenSubscriptions, upcomingBills, topShops, primaryAccountId } from '../db.js'
import { openSubscriptionOnArrival } from './Subscriptions.jsx'
import Payoff from '../components/Payoff.jsx'
import { PassphraseSection } from '../components/Passphrase.jsx'
import { useCloudStatus } from '../cloud/useCloud.js'

const DAY_MS = 86400000

// What was left open, kept while the app runs.
const remembered = { insights: null, unused: false }

export default function Dashboard({ onAddTransaction, onSelectCategory, onPlan, onReview, onOpenTrip, onNavigate, onEditBill }) {
  const { summary, currency, language, payDay, selectedMonth, changeMonth, goToMonth, monthTrend, periodLabel, accounts, transactions, bills, balances, categories, tripsy, t } =
    useApp()
  const swipe = useSwipe({ onSwipeLeft: () => changeMonth(1), onSwipeRight: () => changeMonth(-1) })
  const desktop = useDesktop()
  // Desktop has the room, so the spending and income rings start open there.
  // Remembered for the session: on the phone the Dashboard closes under a
  // form, and Insights used to fold shut again after every new expense.
  const [showInsights, setShowInsightsState] = useState(remembered.insights ?? desktop)
  // Phone: an account row in the list opens to show its sum underneath.
  const [openAcct, setOpenAcct] = useState(null)
  const [showUnused, setShowUnusedState] = useState(remembered.unused)
  const setShowInsights = (fn) =>
    setShowInsightsState((v) => {
      const next = typeof fn === 'function' ? fn(v) : fn
      remembered.insights = next
      return next
    })
  const setShowUnused = (fn) =>
    setShowUnusedState((v) => {
      const next = typeof fn === 'function' ? fn(v) : fn
      remembered.unused = next
      return next
    })
  const categoriesRef = useRef(null)
  // Payday card: the first three days of a period, until planned or put off.
  const [planState, setPlanStateLocal] = useState(undefined)
  const nowKey = currentPeriodKey(payDay)
  useEffect(() => {
    getPlanState(nowKey).then((st) => setPlanStateLocal(st))
    const onPlan = () => getPlanState(nowKey).then((st) => setPlanStateLocal(st))
    window.addEventListener('gild-plan-state', onPlan)
    return () => window.removeEventListener('gild-plan-state', onPlan)
  }, [nowKey])
  // Subscription news: a price that went up, a repeat charge that's new.
  const [subSeen, setSubSeen] = useState(null)
  const cloudStatus = useCloudStatus()
  const [passphraseOpen, setPassphraseOpen] = useState(false)
  const [subHidden, setSubHidden] = useState([])
  useEffect(() => {
    getSubNewsSeen().then(setSubSeen)
    getHiddenSubscriptions().then(setSubHidden)
  }, [])
  const subNews = useMemo(() => {
    if (!subSeen || !transactions?.length) return []
    const today = todayLocalDate()
    const since = transactions.reduce((m, x) => (x.date && (!m || x.date < m) ? x.date : m), null)
    return subscriptionNews(findSubscriptions(transactions, bills, today, categories), { today, seen: subSeen, hidden: subHidden, since })
  }, [transactions, bills, categories, subSeen, subHidden])
  const shops = useMemo(
    () => (summary ? topShops({ transactions, bills, categories, periodKey: selectedMonth, payDay }) : []),
    [summary, transactions, bills, categories, selectedMonth, payDay]
  )

  if (!summary) return <p className="muted">{t('loading')}</p>

  const money = (v, decimals = 0) => formatMoney(language, currency, v, { decimals })
  // The dial's figure steps down a size when it gets long, so a very large
  // balance stays clear of the 3 and 9 o'clock marks.
  const heroAmount = (value) => {
    const text = money(value)
    const len = text.replace(/[\s\u2060]/g, '').length
    return (
      <p className={`hero-amount ${len > 12 ? 'is-longer' : len > 9 ? 'is-long' : ''}`} style={{ color: over ? 'var(--danger)' : 'var(--gold)' }}>
        {text}
      </p>
    )
  }

  // --- Pay-period burn-down -------------------------------------------
  // How a family actually thinks between paychecks: what's left, and how
  // long it has to last. The bar shows spend pace against time elapsed —
  // if the gold fill runs ahead of the time marker, money is going faster
  // than the period.
  const periodKeyNow = currentPeriodKey(payDay)
  const isCurrent = selectedMonth === periodKeyNow
  const isFuture = selectedMonth > periodKeyNow
  const { start, end } = periodBounds(selectedMonth, payDay)
  const totalDays = Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1
  const [ty, tm, td] = todayLocalDate().split('-').map(Number)
  const todayTs = Date.UTC(ty, tm - 1, td)
  let dayIndex = Math.round((todayTs - start.getTime()) / DAY_MS) + 1
  dayIndex = Math.min(totalDays, Math.max(1, dayIndex))
  // The period that just ended, when it has anything in it: the new-period
  // card offers a look back at it before planning this one.
  const prevTrend = isCurrent && monthTrend.length > 1 ? monthTrend[monthTrend.length - 2] : null
  const lastPeriod =
    prevTrend && (prevTrend.income > 0 || prevTrend.total > 0)
      ? { month: prevTrend.month, left: Math.round((prevTrend.income - prevTrend.total) * 100) / 100 }
      : null
  // Days remaining includes today — money is still spendable today, so
  // the per-day allowance divides by it (day 1 of a 31-day period shows
  // 31 days left; the final day shows 1, not 0).
  const daysRemaining = isCurrent ? totalDays - dayIndex + 1 : 0
  // Dial ticks: one per day of the period. Days already spent are faint,
  // days remaining are gold (the power reserve), today is long and bright.
  const elapsedDays = isCurrent ? dayIndex - 1 : isFuture ? 0 : totalDays
  const todayIdx = isCurrent ? dayIndex - 1 : -1

  // Safe to spend: the current period subtracts the bills still due and the
  // money set aside for savings, so the dial answers "what can I still spend"
  // rather than "income minus spending". Other periods keep the plain figure:
  // an ended period's bills are history, and a coming one has no pay in yet.
  const safe = isCurrent ? safeToSpend(summary, bills, categories, selectedMonth, { transactions, balances, payDay }) : null
  // Free until payday: the dial's figure in the current period once any
  // spending account has a balance. It reads what's really in the accounts,
  // so money kept from before payday counts; safeToSpend's figure stays
  // underneath as "this pay vs this period".
  const fup = isCurrent ? freeUntilPayday({ accounts, transactions, bills, balances, categories, periodKey: selectedMonth }) : null
  const useFree = fup?.free != null
  const left = useFree ? fup.free : safe ? safe.safe : summary.left
  const over = left < 0
  const perDay = isCurrent && daysRemaining > 0 ? left / daysRemaining : null
  const endLabel = end.toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short', timeZone: 'UTC' })
  // The iPhone widgets show the same as the dial. Sent only when the figures
  // change (see src/widgets.js), so this costs nothing on most renders.
  if (isCurrent) updateWidgets(widgetSummary({ left, start, end, byCategory: summary.byCategory, currency, language, hidden: widgetFiguresHidden() }))
  const goals = (balances || [])
    .filter((a) => (a.type === 'savings' || a.type === 'debt') && a.goal)
    .map((a) => ({ account: a, p: goalProgress(a, bills, payDay) }))
    .filter((g) => g.p)
  const daysWord = daysRemaining === 1 ? t('dayLeft') : t('daysLeft')
  // Past periods have ended; a period that hasn't started yet is upcoming —
  // never label a future period "ended".
  const periodState = isCurrent ? `${daysRemaining} ${daysWord}` : isFuture ? t('upcoming') : t('periodEnded')
  // The dial's accessible story leads with the focal fact — what's left —
  // then the pace, matching what the sighted eye reads at center.
  const showDaily = Boolean(safe) && isCurrent && perDay != null && !over
  const shortDate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' })
  const staleAge = useFree && fup.stale && !fup.stale.missing ? fup.stale : null
  const dialLabel = useFree
    ? `${over ? t('overBy') : t('freeUntilPayday')}: ${money(Math.abs(left))} · ${periodState} · ${t('inAccounts')} ${money(fup.inAccounts)} · ${t('billsDue')} ${money(fup.due)} · ${t('thisPayVsPeriod')} ${money(safe.safe)}`
    : safe
    ? `${showDaily ? `${t('safeToSpendToday')}: ${money(perDay)} · ` : ''}${over ? t('overBy') : t('safeToSpend')}: ${money(
        Math.abs(left)
      )} · ${periodState} · ${t('income')} ${money(safe.income)} · ${t('billsDue')} ${money(safe.billsDue)} · ${t(
        'setAside'
      )} ${money(safe.setAside)} · ${t('spent')} ${money(safe.spent)}`
    : `${over ? t('overspent') : t('leftToSpend')}: ${money(Math.abs(left))} · ${periodState}${
        isCurrent && perDay != null && !over ? ` · ${money(perDay)}/${t('perDay')}` : ''
      } · ${t('income')} ${money(summary.income)} · ${t('spent')} ${money(summary.spent)}`

  const activeCats = summary.byCategory.filter((c) => c.spent > 0 || c.monthlyBudget != null)
  const unusedCats = summary.byCategory.filter((c) => !(c.spent > 0 || c.monthlyBudget != null))
  const hasSpend = summary.byCategory.some((c) => c.spent > 0)
  const incomeRows = (summary.byIncomeCategory || [])
    .filter((c) => c.received > 0)
    .map((c) => ({ id: c.id, name: c.name, accent: c.accent, value: c.received }))
  const hasIncome = incomeRows.length > 0

  // The pieces of the screen, drawn once and arranged per layout: one
  // column on the phone, a grid on desktop.
  const freeAccounts = useFree ? (
              <div className="card free-accounts">
                {fup.accounts.map((r) => {
                  const acct = !desktop && accounts.find((a) => a.id === r.id)
                  const rb = acct ? accountBalance(acct, transactions, accounts) : null
                  const open = rb && openAcct === r.id
                  const Row = rb ? 'button' : 'div'
                  return (
                  <Fragment key={r.id}>
                  <Row
                    className={`free-acct ${r.stale ? 'is-stale' : ''} ${rb ? 'is-tap' : ''}`}
                    {...(rb ? { type: 'button', 'aria-expanded': open, onClick: () => setOpenAcct(open ? null : r.id) } : {})}
                  >
                    <span>
                      {r.name}
                      <span className="free-acct-when">
                        {r.missing
                          ? t('noBalanceYet')
                          : r.isCash
                            ? t('fromYourEntries')
                            : r.ageDays === 0
                              ? t('today').toLowerCase()
                              : r.stale
                                ? tf(language, 'daysOld', { n: r.ageDays })
                                : shortDate(r.checkedAt)}
                      </span>
                    </span>
                    <span className="free-acct-value">
                      {r.missing ? '–' : money(r.balance, 2)}
                      {rb && <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'} chev`} aria-hidden="true"></i>}
                    </span>
                  </Row>
                  {open && (
                    <div className="acct-maths">
                      <p className="sum">
                        {money(rb.opening, 2)} + {money(rb.income, 2)} − {money(rb.spent, 2)}
                      </p>
                      <p>
                        {t('cashSince')} {new Date(rb.since + 'T00:00:00').toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' })} · {rb.counted}{' '}
                        {t('cashCounted')}
                      </p>
                    </div>
                  )}
                  </Fragment>
                  )
                })}
                <div className="free-pay">
                  <div>
                    <p className="row-title">{t('thisPayVsPeriod')}</p>
                    <p className="row-sub">
                      {tf(language, 'payLineSub', { in: money(safe.income), spent: money(safe.spent), due: money(safe.billsDue + safe.setAside) })}
                    </p>
                    {fup.saved > 0 && (
                      <p className="row-sub" style={{ color: 'var(--credit)', marginTop: 2 }}>
                        {tf(language, 'savedThisPay', { amount: money(fup.saved) })}
                      </p>
                    )}
                  </div>
                  <span className="free-acct-value" style={{ color: safe.safe < 0 ? 'var(--danger-text)' : 'var(--credit)' }}>
                    {safe.safe < 0 ? '−' : '+'}
                    {money(Math.abs(safe.safe))}
                  </span>
                </div>
              </div>
  ) : null
  const dialWrap = (
        <div className="dial-wrap" role="img" aria-label={dialLabel}>
          <svg className="dial" viewBox="0 0 296 296" aria-hidden="true" key={selectedMonth}>
            {/* Engine turning: tight concentric rings crossed by radial spokes,
                kept at etching opacity — texture, never glow. */}
            {Array.from({ length: 12 }, (_, i) => (
              <circle
                key={`g${i}`}
                cx="148"
                cy="148"
                r={16 + i * 7}
                fill="none"
                stroke="var(--ink)"
                strokeOpacity="0.03"
                strokeWidth="1"
              />
            ))}
            {Array.from({ length: 36 }, (_, i) => {
              const a = ((i / 36) * 360 - 90) * (Math.PI / 180)
              return (
                <line
                  key={`s${i}`}
                  x1={148 + Math.cos(a) * 20}
                  y1={148 + Math.sin(a) * 20}
                  x2={148 + Math.cos(a) * 95}
                  y2={148 + Math.sin(a) * 95}
                  stroke="var(--ink)"
                  strokeOpacity="0.02"
                  strokeWidth="1"
                />
              )
            })}
            {/* Rehaut: a two-line register channel between the face and the ticks */}
            <circle cx="148" cy="148" r="104" fill="none" stroke="var(--ink)" strokeOpacity="0.06" strokeWidth="1" />
            <circle cx="148" cy="148" r="112" fill="none" stroke="var(--rule-soft)" strokeWidth="1" />
            {(() => {
              // Structural weight marks the period's quarters (and the pay day
              // itself, index 0); color still carries past/remaining/today.
              const q = new Set([0, Math.round(totalDays / 4), Math.round(totalDays / 2), Math.round((3 * totalDays) / 4)])
              return Array.from({ length: totalDays }, (_, i) => {
                const a = ((i / totalDays) * 360 - 90) * (Math.PI / 180)
                const isToday = i === todayIdx
                const isQuarter = q.has(i)
                const isStart = i === 0
                const r1 = isToday ? 121 : isQuarter ? 123 : 127
                const r2 = isToday ? 143 : isQuarter ? 140 : 138
                const past = i < elapsedDays
                return (
                  <line
                    key={i}
                    className="dial-tick"
                    style={{ animationDelay: `${(i / totalDays) * 0.45}s` }}
                    x1={148 + Math.cos(a) * r1}
                    y1={148 + Math.sin(a) * r1}
                    x2={148 + Math.cos(a) * r2}
                    y2={148 + Math.sin(a) * r2}
                    stroke={isToday ? 'var(--gold-light)' : past ? 'var(--ink)' : 'var(--gold)'}
                    strokeOpacity={isToday ? 1 : past ? 0.16 : 0.8}
                    strokeWidth={isToday ? 3 : isStart ? 2.5 : isQuarter ? 2 : 1.5}
                    strokeLinecap="round"
                  />
                )
              })
            })()}
          </svg>
          {useFree ? (
            <div className="dial-center">
              <p className="engraved">{over ? t('overBy') : t('freeUntilPayday')}</p>
              {heroAmount(Math.abs(left))}
              <p className="dial-sub">
                {staleAge
                  ? tf(language, 'balanceAgeSub', { name: staleAge.name, n: staleAge.ageDays })
                  : over
                    ? `${money(fup.due)} ${t('stillToCome')}`
                    : perDay != null
                      ? `${tf(language, 'aboutADay', { amount: money(perDay) })} · ${periodState}`
                      : periodState}
              </p>
            </div>
          ) : safe ? (
            <div className="dial-center">
              <p className="engraved">{over ? t('overBy') : showDaily ? t('safeToSpendToday') : t('safeToSpend')}</p>
              {heroAmount(showDaily ? perDay : Math.abs(left))}
              <p className="dial-sub">
                {showDaily
                  ? `${money(left)} ${t('untilDate')} ${endLabel} · ${daysRemaining} ${daysWord}`
                  : over
                    ? `${money(safe.billsDue + safe.setAside)} ${t('stillToCome')}`
                    : `${t('untilDate')} ${endLabel} · ${periodState}`}
              </p>
            </div>
          ) : (
            <div className="dial-center">
              <p className="engraved">{over ? t('overspent') : t('leftToSpend')}</p>
              {heroAmount(Math.abs(left))}
              <p className="dial-sub">
                {periodState}
                {isCurrent && perDay != null && !over ? ` · ${money(perDay)}/${t('perDay')}` : ''}
              </p>
            </div>
          )}
        </div>
  )
  const stats = (
    <>
          {useFree ? (
            <>
              <div className="stat-grid">
                {[
                  ['var(--credit)', t('inAccounts'), fup.inAccounts],
                  ['var(--ink-3)', t('billsDue'), fup.due]
                ].map(([color, label, value]) => (
                  <span className="hero-stat" key={label}>
                    <span className="hero-stat-label">
                      <span className="dot" style={{ background: color }} aria-hidden="true" />
                      {label}
                    </span>
                    <span className="hero-stat-value">{money(value, 2)}</span>
                  </span>
                ))}
              </div>
              {!desktop && freeAccounts}
            </>
          ) : safe ? (
            <div className="stat-grid">
              {[
                ['var(--credit)', t('income'), safe.income],
                ['var(--ink-3)', t('billsDue'), safe.billsDue],
                ['var(--gold)', t('setAside'), safe.setAside],
                ['var(--debit)', t('spent'), safe.spent]
              ].map(([color, label, value]) => (
                <span className="hero-stat" key={label}>
                  <span className="hero-stat-label">
                    <span className="dot" style={{ background: color }} aria-hidden="true" />
                    {label}
                  </span>
                  <span className="hero-stat-value">{money(value)}</span>
                </span>
              ))}
            </div>
          ) : (
          <div className="hero-stats">
            <span className="hero-stat">
              <span className="dot" style={{ background: 'var(--credit)' }} aria-hidden="true" />
              <span className="hero-stat-label">{t('income')}</span>
              <span className="hero-stat-value">{money(summary.income)}</span>
            </span>
            <span className="hero-stat">
              <span className="dot" style={{ background: 'var(--debit)' }} aria-hidden="true" />
              <span className="hero-stat-label">{t('spent')}</span>
              <span className="hero-stat-value">{money(summary.spent)}</span>
            </span>
          </div>
          )}
    </>
  )
  const goalCards = goals.map(({ account: a, p }) => {
        const r = 26
        const circ = 2 * Math.PI * r
        const byLabel = new Date(p.by + 'T00:00:00').toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' })
        const status = p.reached ? t('goalReached') : p.onTrack ? t('onTrack') : t('behind')
        const trip = a.goal?.tripSlug && tripsy?.trips?.find((x) => x.slug === a.goal.tripSlug)
        const synced =
          trip && tripsy.fetchedAt
            ? new Date(tripsy.fetchedAt).toLocaleString(localeFor(language), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
            : ''
        const open = trip && onOpenTrip ? () => onOpenTrip(trip.slug) : undefined
        return (
          <div
            className={`card goal-card ${open ? 'is-link' : ''}`}
            key={a.id}
            role={open ? 'button' : 'group'}
            tabIndex={open ? 0 : undefined}
            onClick={open}
            onKeyDown={open ? (e) => (e.key === 'Enter' || e.key === ' ') && open() : undefined}
            aria-label={`${t('goal')} ${a.name}: ${money(p.current)} / ${money(p.target)} · ${status}`}
          >
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="32" cy="32" r={r} fill="none" stroke="var(--rule-soft)" strokeWidth="4" />
              {/* nothing drawn at 0%: a round cap on an empty arc is a lone dot */}
              {p.fraction > 0 && (
                <circle
                  cx="32"
                  cy="32"
                  r={r}
                  fill="none"
                  stroke="var(--gold)"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={`${circ * p.fraction} ${circ}`}
                  transform="rotate(-90 32 32)"
                />
              )}
              <text x="32" y="36.5" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--ink)">
                {Math.round(p.fraction * 100)}%
              </text>
            </svg>
            <div className="goal-body">
              <div className="goal-head">
                <span className="engraved one-line">
                  <span className="sr-only">{t('goal')} </span>
                  {a.name}
                </span>
                <span className={p.onTrack ? 'pill-ok' : 'pill-warn'}>{status}</span>
              </div>
              <p className="goal-amt">
                {p.kind === 'debt' ? (
                  <>
                    {money(p.remaining)} <span>{t('leftToPay')}</span>
                  </>
                ) : (
                  <>
                    {money(p.current)} <span>{t('ofAmount')} {money(p.target)}</span>
                  </>
                )}
              </p>
              <p className="goal-line">
                {p.reached
                  ? ''
                  : p.paydaysLeft === 0
                    ? `${t('goalPastDate')} · `
                    : p.hasBill && p.onTrack
                    ? `${money(p.perPayday)} ${t('eachPayday')} · ${p.paydaysLeft} ${t('toGo')} · `
                    : `${t('needs')} ${money(p.neededPerPayday)} ${t('eachPayday')} · ${p.paydaysLeft} ${t('toGo')} · `}
                {/* "by 30 Jun" stays together, so the line breaks before it */}
                <span className="nowrap">{`${t('byDate')} ${byLabel}`}</span>
              </p>
              {p.kind === 'debt' && p.payoffDate && !p.reached && (
                <Payoff
                  textKey="payoffEach"
                  noteKey="payoffNote"
                  amount={money(p.perPayday, 2)}
                  date={p.payoffDate}
                  language={language}
                  today={todayLocalDate()}
                  t={t}
                />
              )}
              {p.high != null && !p.reached && (
                <p className="goal-line" style={{ color: 'var(--ink-3)' }}>{tf(language, 'goalFromHigh', { amount: money(p.high) })}</p>
              )}
              {trip && (
                <p className="goal-src">
                  <i className="ti ti-plane" aria-hidden="true"></i>
                  {tf(language, 'tripTargetFrom', { when: synced })}
                </p>
              )}
            </div>
          </div>
        )
      })
  const subdials = (() => {
        // Complications: the three most-consumed budgets as chronograph subdials.
        const subs = activeCats
          .filter((c) => c.monthlyBudget != null && c.effectiveBudget > 0)
          .sort((a, b) => b.spent / b.effectiveBudget - a.spent / a.effectiveBudget)
          .slice(0, desktop ? 4 : 3)
        if (!subs.length) return null
        const r = 26
        const circ = 2 * Math.PI * r
        return (
          <div className="subdials">
            {subs.map((c) => {
              const frac = Math.min(1, c.spent / c.effectiveBudget)
              const isOver = c.spent > c.effectiveBudget
              return (
                <button
                  key={c.id}
                  type="button"
                  className="subdial"
                  onClick={() => onSelectCategory?.(c.id)}
                  aria-label={`${c.name}: ${money(c.spent)} / ${money(c.effectiveBudget)}`}
                >
                  <svg viewBox="0 0 64 64" aria-hidden="true">
                    {Array.from({ length: 12 }, (_, i) => {
                      const a = ((i / 12) * 360 - 90) * (Math.PI / 180)
                      return (
                        <line
                          key={`t${i}`}
                          x1={32 + Math.cos(a) * 29.5}
                          y1={32 + Math.sin(a) * 29.5}
                          x2={32 + Math.cos(a) * 31.5}
                          y2={32 + Math.sin(a) * 31.5}
                          stroke="var(--ink)"
                          strokeOpacity="0.15"
                          strokeWidth="1"
                        />
                      )
                    })}
                    <circle cx="32" cy="32" r={r} fill="none" stroke="var(--rule-soft)" strokeWidth="4" />
                    {frac > 0 && (
                      <circle
                        cx="32"
                        cy="32"
                        r={r}
                        fill="none"
                        stroke={isOver ? 'var(--danger)' : 'var(--gold)'}
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeDasharray={`${circ * frac} ${circ}`}
                        transform="rotate(-90 32 32)"
                      />
                    )}
                    <text x="32" y="36.5" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--ink)">
                      {Math.round((c.spent / c.effectiveBudget) * 100)}%
                    </text>
                  </svg>
                  <span className="subdial-name">{c.name}</span>
                  <span className="subdial-fig">{money(c.spent)}</span>
                </button>
              )
            })}
          </div>
        )
      })()
  const accountCards = accounts
        .map((a) => accountBalance(a, transactions, accounts))
        .filter(Boolean)
        .map((rb) => (
          <div className="card" key={rb.accountId}>
            <div className="row between">
              <span>
                <span className="engraved" style={{ display: 'block' }}>{rb.name}</span>
                <span style={{ display: 'block', fontSize: 12, color: 'var(--ink-3)', marginTop: 4 }}>
                  {money(rb.opening, 2)} + {money(rb.income, 2)} − {money(rb.spent, 2)}
                </span>
              </span>
              <span style={{ fontSize: 22, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                {money(rb.balance, 2)}
              </span>
            </div>
            <p className="row-sub" style={{ margin: '10px 0 0', color: 'var(--ink-3)' }}>
              {t('cashSince')} {new Date(rb.since + 'T00:00:00').toLocaleDateString(localeFor(language), {
                day: 'numeric',
                month: 'short'
              })}{' '}
              · {rb.counted} {t('cashCounted')}
            </p>
          </div>
        ))
  const figuresUnder = desktop && !showInsights
  const trendCard =
    monthTrend.length > 1 ? (
<div className="card" role="group" aria-label={t('spendTrend')}>
              <div className="row between" style={{ marginBottom: 12 }}>
                <p className="section-title" style={{ margin: 0 }}>
                  {t('spendTrend')}
                </p>
                <div className="row gap legend">
                  <span className="row gap" style={{ gap: 4 }}>
                    <span className="dot-sq" style={{ background: 'var(--credit)' }} />
                    {t('income')}
                  </span>
                  <span className="row gap" style={{ gap: 4 }}>
                    <span className="dot-sq" style={{ background: 'var(--debit)' }} />
                    {t('spent')}
                  </span>
                </div>
              </div>
              {/* Bar heights are shares of the chart, so the desktop can make
                  the chart taller to fill its column. */}
              <div className={`trend-chart${figuresUnder ? ' is-capped' : ''}`}>
                {monthTrend.map((m) => {
                  const max = Math.max(...monthTrend.map((x) => Math.max(x.total, x.income)), 1)
                  const hExpense = Math.max(4, Math.round((m.total / max) * 80))
                  const hIncome = Math.max(4, Math.round((m.income / max) * 80))
                  const isSel = m.month === selectedMonth
                  return (
                    <button
                      type="button"
                      key={m.month}
                      className="trend-bar"
                      onClick={() => goToMonth(m.month)}
                      aria-label={`${formatMonthShort(language, m.month)}: ${t('income')} ${money(m.income)}, ${t(
                        'spent'
                      )} ${money(m.total)}`}
                    >
                      <div className="trend-bars">
                        <div
                          style={{ width: 14, height: `${(hIncome / 80) * 100}%`, background: 'var(--credit)', opacity: isSel ? 1 : 0.5, borderRadius: 2 }}
                        />
                        <div
                          style={{ width: 14, height: `${(hExpense / 80) * 100}%`, background: 'var(--debit)', opacity: isSel ? 1 : 0.5, borderRadius: 2 }}
                        />
                      </div>
                      <span
                        style={{
                          fontSize: 11,
                          color: isSel ? 'var(--text-primary)' : 'var(--text-secondary)',
                          fontWeight: isSel ? 600 : 400
                        }}
                      >
                        {formatMonthShort(language, m.month)}
                      </span>
                    </button>
                  )
                })}
              </div>
              {/* Desktop with Insights closed: the bars stop at a normal height
                  and each period's figures fill the rest of the column. */}
              {figuresUnder && (
                <table className="trend-figures">
                  <thead>
                    <tr>
                      <th scope="col">{t('trendPeriod')}</th>
                      <th scope="col">{t('trendIn')}</th>
                      <th scope="col">{t('spent')}</th>
                      <th scope="col">{t('trendLeft')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthTrend.map((m) => (
                      <tr key={m.month} className={m.month === selectedMonth ? 'is-sel' : ''}>
                        <td>{formatMonthShort(language, m.month)}</td>
                        <td>{money(m.income)}</td>
                        <td>{money(m.total)}</td>
                        <td>{money(Math.round((m.income - m.total) * 100) / 100)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
    ) : null
  const spendRing = hasSpend ? (
<div className="card">
              <BreakdownRing
                title={t('categoryBreakdown')}
                rows={summary.byCategory
                  .filter((c) => c.spent > 0)
                  .sort((a, b) => b.spent - a.spent)
                  .map((c) => ({ id: c.id, name: c.name, accent: c.accent, value: c.spent }))}
                money={money}
                t={t}
              />
            </div>
  ) : null
  const incomeRing = hasIncome ? (
<div className="card">
              <BreakdownRing
                title={t('incomeBreakdown')}
                rows={incomeRows}
                money={money}
                t={t}
              />
            </div>
  ) : null
  const categoryList = (
    <>
      <p className="section-title">{t('categories')}</p>

      <div className="ledger">
        {activeCats.map((c) => (
          <CategoryRow key={c.id} c={c} money={money} t={t} onSelectCategory={onSelectCategory} />
        ))}
      </div>

      {unusedCats.length > 0 && (
        <>
          <button
            type="button"
            className="disclosure disclosure-sub"
            aria-expanded={showUnused}
            onClick={() => setShowUnused((v) => !v)}
          >
            <span>
              {showUnused ? t('hideUnused') : t('showUnused')} ({unusedCats.length})
            </span>
            <i className={`ti ${showUnused ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true"></i>
          </button>
          {showUnused && (
            <div className="ledger">
              {unusedCats.map((c) => (
                <CategoryRow key={c.id} c={c} money={money} t={t} onSelectCategory={onSelectCategory} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  )
  // Bills still to pay in the next 7 days, soonest first.
  const todayIso = todayLocalDate()
  const week = isCurrent ? upcomingBills({ bills, payDay, today: todayIso }) : []
  const weekTotal = week.reduce((sum, w) => sum + Math.round(w.bill.amount * 100), 0) / 100
  const fallbackAccount = primaryAccountId(accounts)
  const weekRows = week.length > 0 && (
    <div className="week-list">
      {week.map(({ bill: b, date }) => {
        const away = Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(todayIso + 'T00:00:00Z')) / DAY_MS)
        const d = new Date(date + 'T00:00:00')
        const dayWord = away === 0 ? t('today') : away === 1 ? t('tomorrow') : d.toLocaleDateString(localeFor(language), { weekday: 'short' })
        const from = (accounts || []).find((a) => a.id === (b.accountId || fallbackAccount))
        return (
          <button
            type="button"
            className="week-row"
            key={b.id}
            onClick={() => (onEditBill ? onEditBill(b) : onNavigate?.('bills'))}
          >
            <span className="week-day">
              {dayWord}
              <b>{d.toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' })}</b>
            </span>
            <span className="week-main">
              <span className="row-title" style={{ display: 'block' }}>{b.name}</span>
              {from && <span className="row-sub" style={{ display: 'block' }}>{tf(language, 'fromAccountName', { name: from.name })}</span>}
            </span>
            <span className="row-amount" style={{ color: 'var(--debit)' }}>{money(b.amount, 2)}</span>
          </button>
        )
      })}
    </div>
  )
  const weekCount = week.length === 1 ? t('dkBillsOne') : tf(language, 'dkBillsN', { n: week.length })
  const weekCard = weekRows && (
    <div className="card">
      <p className="section-title" style={{ margin: '0 0 10px' }}>{t('next7Days')}</p>
      {weekRows}
      <div className="week-foot">
        <span>
          {weekCount} · {money(weekTotal, 2)}
        </span>
        {onNavigate && (
          <button type="button" onClick={() => onNavigate('bills')}>
            {t('allBills')} <i className="ti ti-chevron-right" aria-hidden="true"></i>
          </button>
        )}
      </div>
    </div>
  )

  // Where the money went by shop, against the whole of last period.
  const shopRows = shops.map((s, i) => {
    const same = s.change != null && Math.round(s.change * 100) === 0
    return (
      <div className="shop-row" key={s.key}>
        <span className="shop-rank">{i + 1}</span>
        <span className="shop-main">
          <span className="row-title">{s.name}</span>
          <span className="row-sub" style={{ display: 'block' }}>
            {s.count === 1 ? tf(language, 'shopTimesOne', { amount: money(s.amount, 2) }) : tf(language, 'shopTimesN', { n: s.count, amount: money(s.amount, 2) })}
          </span>
          <span className="shop-bar">
            <span style={{ width: `${Math.max(2, Math.round((s.amount / shops[0].amount) * 100))}%` }} />
          </span>
        </span>
        <span className={`shop-chg ${s.isNew || s.change > 0 ? 'up' : 'down'}`}>
          {s.isNew ? t('shopNew') : same ? t('shopSame') : `${s.change > 0 ? '+' : '−'}${money(Math.abs(s.change), 2)}`}
        </span>
      </div>
    )
  })
  const shopsHead = (
    <div className="row between" style={{ marginBottom: 6 }}>
      <p className="section-title" style={{ margin: 0 }}>{isCurrent ? t('topShopsNow') : t('topShops')}</p>
      <span className="row-sub">{t('vsLastMonth')}</span>
    </div>
  )

  // The one time move to the vault passphrase (2.10 board, item 1). It stays
  // until the passphrase is set, then shows the recovery key once.
  const passphraseCard =
    cloudStatus.passphraseSet === false || passphraseOpen ? (
      passphraseOpen ? (
        <PassphraseSection t={t} status={cloudStatus} startOpen onFinished={() => setPassphraseOpen(false)} />
      ) : (
        <div className="card plan-prompt balance-prompt">
          <div className="row gap" style={{ alignItems: 'flex-start' }}>
            <div className="icon-badge"><i className="ti ti-lock" style={{ color: 'var(--gold)' }} aria-hidden="true"></i></div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p className="row-title" style={{ fontSize: 15 }}>{t('passphraseCardTitle')}</p>
              <p className="row-sub" style={{ marginTop: 3 }}>{t('passphraseCardSub')}</p>
            </div>
          </div>
          <div className="notice-btns">
            <button type="button" className="mini-button is-gold" onClick={() => setPassphraseOpen(true)}>{t('setItNow')}</button>
          </div>
        </div>
      )
    ) : null

  // A Dashboard card for each subscription that went up or is new.
  const seeSub = async (n) => {
    setSubSeen(await markSubNewsSeen(n.seenKey))
    openSubscriptionOnArrival(n.sub.key)
    onNavigate('subscriptions')
  }
  const newsCards = subNews.map((n) => {
    const s = n.sub
    const up = n.kind === 'up'
    return (
      <div className="card plan-prompt balance-prompt" key={n.seenKey}>
        <div className="row gap" style={{ alignItems: 'flex-start' }}>
          <div className="icon-badge">
            <i className={`ti ${up ? 'ti-trending-up' : 'ti-repeat'}`} style={{ color: up ? 'var(--debit)' : 'var(--gold)' }} aria-hidden="true"></i>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p className="row-title" style={{ fontSize: 15 }}>
              {up ? tf(language, 'subUpTitle', { name: s.name, amount: money(s.amount, 2) }) : tf(language, 'subNewTitle', { name: s.name })}
            </p>
            <p className="row-sub" style={{ marginTop: 3 }}>
              {up
                ? tf(language, 'subUpBody', { old: money(s.prevAmount, 2), n: s.oldCount, date: shortDate(s.changedOn) })
                : tf(language, s.cadence === 'weekly' ? 'subNewWeekly' : 'subNewMonthly', { amount: money(s.amount, 2), date: shortDate(s.firstDate), n: s.count })}
            </p>
          </div>
        </div>
        <div className="notice-btns">
          {onNavigate && (
            <button type="button" className="mini-button is-gold" onClick={() => seeSub(n)}>
              {t('seeIt')}
            </button>
          )}
          <button type="button" className="mini-button" onClick={async () => setSubSeen(await markSubNewsSeen(n.seenKey))}>
            {t('gotIt')}
          </button>
        </div>
      </div>
    )
  })

  const promptCards = (
    <>
      {passphraseCard}
      <ApplePayCard />

      {isCurrent && dayIndex <= 3 && planState === null && onPlan && (
        <div className="card plan-prompt">
          <div className="row gap" style={{ alignItems: 'flex-start' }}>
            <div className="icon-badge">
              <i className="ti ti-calendar-dollar" style={{ color: 'var(--gold)' }} aria-hidden="true"></i>
            </div>
            <div style={{ flex: 1 }}>
              <p className="row-title" style={{ fontSize: 15 }}>{lastPeriod ? t('newPayPeriod') : t('planPromptTitle')}</p>
              <p className="row-sub" style={{ marginTop: 3 }}>
                {lastPeriod
                  ? tf(language, lastPeriod.left >= 0 ? 'reviewPromptKept' : 'reviewPromptShort', {
                      amount: formatMoney(language, currency, Math.abs(lastPeriod.left), { decimals: 0 })
                    })
                  : t('planPromptSub')}
              </p>
              <div className="row gap" style={{ marginTop: 12, flexWrap: 'wrap' }}>
                {lastPeriod && onReview && (
                  <button type="button" className="mini-button is-gold" onClick={() => onReview(lastPeriod.month)}>
                    {t('reviewIt')}
                  </button>
                )}
                <button type="button" className={`mini-button ${lastPeriod && onReview ? '' : 'is-gold'}`} onClick={onPlan}>
                  {t('planIt')}
                </button>
                <button
                  type="button"
                  className="mini-button"
                  onClick={async () => setPlanStateLocal(await setPlanState(nowKey, 'dismissed'))}
                >
                  {t('notNow')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {fup?.stale && (
        <BalancePrompt
          key={fup.stale.id}
          row={fup.stale}
          account={accounts.find((a) => a.id === fup.stale.id)}
          money={(v) => money(v, 2)}
          shortDate={shortDate}
          language={language}
          t={t}
        />
      )}

      {newsCards}
    </>
  )

  if (desktop) {
    // Two columns: the dial, goals and running totals on the left; accounts,
    // budgets, the trend and the two breakdown rings (side by side) on the
    // right. Both columns end level: the tiles on the shorter side grow to
    // fill it (see .dk-dash in styles.css). Categories run across the bottom.
    const pane = (title, link, body, extra = '') => (
      <section className={`card dk-pane-card ${extra}`}>
        <div className="dk-pane-h">
          <p>{title}</p>
          {link}
        </div>
        {body}
      </section>
    )
    const rightAccounts = freeAccounts || (accountCards.length > 0 ? accountCards : null)
    const leftTotals = freeAccounts && accountCards.length > 0 ? accountCards : null
    return (
      <div className="screen dk-dash">
        <PageHead title={t('navDashboard')}>
          <PeriodNav />
        </PageHead>
        {promptCards}
        <div className="dk-grid">
          <div className="span-5 dk-col">
            <section className="card dk-dial-pane">
              <div className="hero">
                {dialWrap}
                {stats}
              </div>
            </section>
            {weekRows &&
              pane(
                t('next7Days'),
                onNavigate && (
                  <button type="button" className="dk-link" onClick={() => onNavigate('bills')}>
                    {t('allBills')}
                  </button>
                ),
                <>
                  {weekRows}
                  <div className="week-foot">
                    <span>
                      {weekCount} · {money(weekTotal, 2)}
                    </span>
                  </div>
                </>
              )}
            {goalCards.length > 0 && pane(t('dkGoals'), null, goalCards, 'dk-goals')}
            {leftTotals && pane(t('dkRunningTotals'), null, leftTotals)}
          </div>
          <div className="span-7 dk-col">
            {rightAccounts &&
              pane(
                t('accounts'),
                onNavigate && (
                  <button type="button" className="dk-link" onClick={() => onNavigate('balances')}>
                    {t('navBalances')}
                  </button>
                ),
                rightAccounts
              )}
            {subdials &&
              pane(
                t('dkBudgets'),
                <button type="button" className="dk-link" onClick={() => categoriesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
                  {t('dkAllCategories')}
                </button>,
                subdials
              )}
            {trendCard && (
              <div className="dk-trend">
                {trendCard}
                {(spendRing || incomeRing) && (
                  <button type="button" className="dk-link dk-insights-toggle" aria-expanded={showInsights} onClick={() => setShowInsights((v) => !v)}>
                    {t('insights')} <i className={`ti ${showInsights ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true"></i>
                  </button>
                )}
              </div>
            )}
            {(showInsights || !trendCard) && (spendRing || incomeRing) && (
              <div className={`dk-rings${spendRing && incomeRing ? ' is-two' : ''}`}>
                {spendRing}
                {incomeRing}
              </div>
            )}
          </div>
          <section className="card dk-pane-card dk-categories span-12" ref={categoriesRef}>
            {categoryList}
          </section>
          {shops.length > 0 && (
            <section className="card dk-pane-card span-12">
              {shopsHead}
              {shopRows}
            </section>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="screen" {...swipe}>
      {/* iPhone Safari only, until it's dismissed */}
      <AddToHomeScreenBanner />
      <PhonePeriodRow />

      {promptCards}

      <div className="hero">
        {dialWrap}

        {stats}
      </div>

      {weekCard}

      {goalCards}

      {subdials}

      {/* One figure per tracked account. A single combined balance could never
          match either bank statement, so each account reconciles on its own. */}
      {/* With the accounts list above, each account's sum opens from its row. */}
      {!freeAccounts && accountCards}

      {(monthTrend.length > 1 || hasSpend) && (
        <>
          <button
            type="button"
            className="disclosure"
            aria-expanded={showInsights}
            onClick={() => setShowInsights((v) => !v)}
          >
            <span>{t('insights')}</span>
            <i className={`ti ${showInsights ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true"></i>
          </button>

          {showInsights && trendCard}

          {showInsights && spendRing}

          {/* Where the money came from. Same instrument as the spend ring, so
              the two read as a pair rather than two different charts. */}
          {showInsights && incomeRing}
        </>
      )}

      {categoryList}

      {shops.length > 0 && (
        <div className="card">
          {shopsHead}
          {shopRows}
        </div>
      )}
    </div>
  )
}

function CategoryRow({ c, money, t, onSelectCategory }) {
  const hasBudget = c.monthlyBudget != null
  const catPct =
    hasBudget && c.effectiveBudget > 0 ? Math.min(100, Math.round((c.spent / c.effectiveBudget) * 100)) : 0
  const over = hasBudget && c.spent > c.effectiveBudget
  const barColor = over ? 'var(--danger)' : c.accent

  function activate() {
    onSelectCategory?.(c.id)
  }

  return (
    <div
      className="cat-row"
      role="button"
      tabIndex={0}
      onClick={activate}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          activate()
        }
      }}
      style={{ cursor: 'pointer' }}
    >
      <div className="cat-icon" style={{ background: c.tint, borderColor: c.borderTint }}>
        <i className={`ti ${c.icon}`} style={{ color: c.accent, fontSize: 16 }} aria-hidden="true"></i>
      </div>
      <div className="cat-body">
        <div className="cat-top">
          <span className="cat-name" style={{ color: over ? 'var(--danger-text)' : 'var(--text-primary)' }}>
            {c.name}
          </span>
          <span className="cat-figures" style={{ color: over ? 'var(--danger-text)' : 'var(--text-secondary)' }}>
            {over && (
              <i
                className="ti ti-alert-triangle"
                style={{ fontSize: 13, marginRight: 4, verticalAlign: '-1px' }}
                aria-label={t('overspent')}
              ></i>
            )}
            {money(c.spent)}
            {hasBudget ? ` / ${money(c.effectiveBudget)}` : ''}
          </span>
        </div>
        {c.prevSpent > 0 && (
          <p className="row-sub cat-prev">
            {money(c.prevSpent)} {t('lastMonthWas')}
          </p>
        )}
        {hasBudget && (
          <div className="cat-bar-track">
            <div className="cat-bar-fill" style={{ width: `${catPct}%`, background: barColor }} />
          </div>
        )}
      </div>
    </div>
  )
}

const BALANCE_SKIP = 'gild_balance_prompt_skipped'

// "What's in {account} now?": shown above the dial when a bank balance is
// more than a few days old (or was never set). One figure from the bank app
// re-anchors the account from today.
function BalancePrompt({ row, account, money, shortDate, language, t }) {
  const { accounts, transactions, updateAccount } = useApp()
  const [value, setValue] = useState('')
  // "1,205.38" used to read as 1.205: the first comma became the point
  const real = parseAmount(value, language)
  // Not now hides it until this balance is replaced and goes stale again.
  // Kept on this device only.
  const skipKey = `${account?.id}|${row.checkedAt || 'never'}`
  const [skipped, setSkipped] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(BALANCE_SKIP) || '[]').includes(skipKey)
    } catch {
      return false
    }
  })
  const notNow = () => {
    try {
      const list = JSON.parse(localStorage.getItem(BALANCE_SKIP) || '[]').filter((k) => !k.startsWith(`${account.id}|`))
      localStorage.setItem(BALANCE_SKIP, JSON.stringify([...list, skipKey]))
    } catch {
      // private mode: it just hides for now
    }
    setSkipped(true)
  }
  if (!account || skipped) return null
  const save = () => {
    if (isNaN(real)) return
    updateAccount(account.id, { anchor: anchorFromReal(account, real, transactions, accounts) })
  }
  return (
    <div className="card plan-prompt balance-prompt">
      <div className="row gap" style={{ alignItems: 'flex-start' }}>
        <div className="icon-badge">
          <i className="ti ti-building-bank" style={{ color: 'var(--gold)' }} aria-hidden="true"></i>
        </div>
        <div style={{ flex: 1 }}>
          <p className="row-title" style={{ fontSize: 15 }}>{tf(language, 'balanceNowTitle', { name: row.name })}</p>
          <p className="row-sub" style={{ marginTop: 3 }}>
            {row.missing ? t('balanceFirstSub') : tf(language, 'balanceNowSub', { date: shortDate(row.checkedAt) })}
          </p>
        </div>
      </div>
      <form
        className="balance-prompt-field with-not-now"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <input
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={row.missing ? '0.00' : money(row.balance)}
          aria-label={tf(language, 'balanceNowTitle', { name: row.name })}
        />
        <button type="button" className="mini-button quiet" onClick={notNow}>
          {t('notNow')}
        </button>
        <button type="submit" className="mini-button is-gold" disabled={isNaN(real)}>
          {t('save')}
        </button>
      </form>
    </div>
  )
}
