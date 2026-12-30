import { localeFor, tf } from '../i18n.js'

// "25 Sep" while it's under about nine months away, "Aug 2027" after that.
export function payoffDateLabel(iso, language, today) {
  const d = new Date(iso + 'T00:00:00')
  const days = (d.getTime() - new Date(today + 'T00:00:00').getTime()) / 86400000
  return days <= 270
    ? d.toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' })
    : d.toLocaleDateString(localeFor(language), { month: 'short', year: 'numeric' })
}

// When a debt is paid off, with the date in bold, and the note under it.
export default function Payoff({ textKey, noteKey, amount, date, language, today, t }) {
  const MARK = '\u0000'
  const [before, after = ''] = tf(language, textKey, { amount, date: MARK }).split(MARK)
  return (
    <>
      <p className="payoff">
        {before}
        <b>{payoffDateLabel(date, language, today)}</b>
        {after}
      </p>
      <p className="payoff-note">{t(noteKey)}</p>
    </>
  )
}
