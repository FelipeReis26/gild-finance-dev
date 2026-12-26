import { useEffect, useRef } from 'react'
import { useApp } from '../context/AppContext.jsx'

// Desktop: a form opens as a dialog over the screen instead of replacing it.
// Clicking outside or Escape cancels. App's own forms handle Escape there
// (so a typed form asks first); a screen's small dialog passes `escape`.
export default function DeskDialog({ onCancel, wide, escape, children }) {
  const { t } = useApp()
  const cancelRef = useRef(onCancel)
  cancelRef.current = onCancel
  useEffect(() => {
    if (!escape) return
    const onKey = (e) => e.key === 'Escape' && cancelRef.current()
    document.addEventListener('keydown', onKey)
    document.documentElement.classList.add('dk-locked')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.documentElement.classList.remove('dk-locked')
    }
  }, [escape])
  return (
    <div className="dk-layer">
      <div className="dk-scrim" onClick={onCancel} aria-hidden="true" />
      <div className={`dk-dialog ${wide ? 'is-wide' : ''}`} role="dialog" aria-modal="true">
        <div className="dk-dialog-close">
          <span className="dk-hint">
            <kbd>Esc</kbd> {t('dkEscToClose')}
          </span>
          <button type="button" className="mini-button dk-x" onClick={onCancel} aria-label={t('dkClose')}>
            <i className="ti ti-x" aria-hidden="true"></i>
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
