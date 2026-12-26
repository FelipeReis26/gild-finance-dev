import { useApp } from '../context/AppContext.jsx'

// Desktop page header: the screen's title, and on the screens that move by
// pay period, the period with its arrows.
export function PeriodNav() {
  const { changeMonth, periodLabel, t } = useApp()
  return (
    <div className="dk-period">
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
