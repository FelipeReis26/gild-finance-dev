import { useApp } from '../context/AppContext.jsx'
import { toastShell } from './Toast.jsx'
import { usePresence } from '../usePresence.js'
import { formatMoney } from '../i18n.js'

export default function UndoToast() {
  const { undoState, undoDelete, dismissUndo, t, language, currency } = useApp()
  // Stays drawn while it slides away after Undo, Dismiss or its timeout.
  const [shown, leaving] = usePresence(undoState)

  if (!shown) return null

  return (
    <div style={{ ...toastShell, padding: '8px 8px 8px 16px', gap: 8 }} className={`toast-bar ${leaving ? 'is-leaving' : ''}`}>
      <i className="ti ti-trash" style={{ fontSize: 18, color: 'var(--text-secondary)' }} aria-hidden="true"></i>
      <p style={{ flex: 1, minWidth: 0, fontSize: 13, margin: '0 0 0 4px', color: 'var(--text-primary)' }}>
        {t('transactionDeleted')} ({formatMoney(language, currency, shown.tx.amount, { decimals: 2 })})
      </p>
      <button
        type="button"
        className="mini-button"
        onClick={undoDelete}
        style={{ color: 'var(--gold-light)', fontWeight: 700, fontSize: 13, padding: '0 14px', borderColor: 'var(--rule-gold)' }}
      >
        {t('undo')}
      </button>
      <button
        type="button"
        className="mini-button"
        onClick={dismissUndo}
        aria-label="Dismiss"
        style={{ padding: 0, background: 'none', borderColor: 'transparent', color: 'var(--text-secondary)', fontSize: 16 }}
      >
        <i className="ti ti-x" aria-hidden="true"></i>
      </button>
    </div>
  )
}
