import { useApp } from '../context/AppContext.jsx'
import { toastShell } from './Toast.jsx'
import { usePresence } from '../usePresence.js'
import { formatMoney, tf } from '../i18n.js'

export default function UndoToast() {
  const { undoState, undoDelete, dismissUndo, t, language, currency } = useApp()
  // Stays drawn while it slides away after Undo, Dismiss or its timeout.
  const [shown, leaving] = usePresence(undoState)

  if (!shown) return null

  const items = shown.items || []
  const total = () => formatMoney(language, currency, items.reduce((n, i) => n + (i.tx?.amount || 0), 0), { decimals: 2 })
  // A dismissed Apple Pay payment can be in another currency, so its bar
  // gives no total.
  const text =
    shown.kind === 'applepay'
      ? items.length > 1
        ? tf(language, 'applePayDismissedN', { n: items.length })
        : t('applePayDismissed')
      : items.length > 1
        ? tf(language, 'transactionsDeletedN', { n: items.length, amount: total() })
        : `${t(shown.kind === 'payment' ? 'paymentRemoved' : 'transactionDeleted')} (${total()})`

  return (
    <div
      style={{ ...toastShell, padding: '8px 8px 8px 16px', gap: 8 }}
      className={`toast-bar ${leaving ? 'is-leaving' : ''}`}
      role="status"
    >
      <i className={`ti ${shown.kind === 'applepay' ? 'ti-x' : 'ti-trash'}`} style={{ fontSize: 18, color: 'var(--text-secondary)' }} aria-hidden="true"></i>
      <p style={{ flex: 1, minWidth: 0, fontSize: 13, margin: '0 0 0 4px', color: 'var(--text-primary)' }}>{text}</p>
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
        aria-label={t('dismiss')}
        style={{ padding: 0, background: 'none', borderColor: 'transparent', color: 'var(--text-secondary)', fontSize: 16 }}
      >
        <i className="ti ti-x" aria-hidden="true"></i>
      </button>
    </div>
  )
}
