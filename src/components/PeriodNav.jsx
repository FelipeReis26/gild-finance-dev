import { useApp } from '../context/AppContext.jsx'
import { currentPeriodKey } from '../db.js'

// Phone: the same plain row on every screen that moves by pay period. An
// arrow, the dates in the middle, an arrow. Away from the current period a
// small Back to today shows on its own line under the dates.
export function PhonePeriodRow() {
  const { changeMonth, goToMonth, periodLabel, selectedMonth, payDay, t } = useApp()
  const nowKey = currentPeriodKey(payDay)
  const away = selectedMonth && selectedMonth !== nowKey
  return (
    <div className="pnav">
      <button type="button" className="mini-button" onClick={() => changeMonth(-1)} aria-label={t('previousMonth')}>
        <i className="ti ti-chevron-left" aria-hidden="true"></i>
      </button>
      <div className="pnav-mid">
        <p className="period-label">{periodLabel}</p>
      </div>
      <button type="button" className="mini-button" onClick={() => changeMonth(1)} aria-label={t('nextMonth')}>
        <i className="ti ti-chevron-right" aria-hidden="true"></i>
      </button>
      {/* its own line under the dates, so the dates stay level with the arrows */}
      {away && (
        <button type="button" className="back-today hit-44" onClick={() => goToMonth(nowKey)}>
          <i className="ti ti-arrow-back-up" aria-hidden="true"></i>
          {t('backToToday')}
        </button>
      )}
    </div>
  )
}

// Desktop page header: the screen's title, and on the screens that move by
// pay period, the period with its arrows (and Back to today while away).
export function PeriodNav() {
  const { changeMonth, goToMonth, periodLabel, selectedMonth, payDay, t } = useApp()
  const nowKey = currentPeriodKey(payDay)
  const away = selectedMonth && selectedMonth !== nowKey
  return (
    <div className="dk-period">
      {away && (
        <button type="button" className="back-today" onClick={() => goToMonth(nowKey)}>
          <i className="ti ti-arrow-back-up" aria-hidden="true"></i>
          {t('backToToday')}
        </button>
      )}
      <button type="button" className="mini-button" onClick={() => changeMonth(-1)} aria-label={t('previousMonth')}>
        <i className="ti ti-chevron-left" aria-hidden="true"></i>
      </button>
      <span>{periodLabel}</span>
      <button type="button" className="mini-button" onClick={() => changeMonth(1)} aria-label={t('nextMonth')}>
        <i className="ti ti-chevron-right" aria-hidden="true"></i>
      </button>
    </div>
  )
}

export function PageHead({ title, children }) {
  return (
    <div className="dk-top">
      <h1 className="dk-title">{title}</h1>
      {children}
    </div>
  )
}
