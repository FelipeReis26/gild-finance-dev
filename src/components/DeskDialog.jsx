import { useEffect, useRef } from 'react'
import { useApp } from '../context/AppContext.jsx'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Desktop: a form opens as a dialog over the screen instead of replacing it.
// Clicking outside or Escape cancels. App's own forms handle Escape there
// (so a typed form asks first); a screen's small dialog passes `escape`.
export default function DeskDialog({ onCancel, wide, escape, leaving, children }) {
  const { t } = useApp()
  const cancelRef = useRef(onCancel)
  cancelRef.current = onCancel
  const box = useRef(null)
  // Where focus was on the page, read while drawing: a form's own field
  // (the amount) takes focus before the effects below run.
  const before = useRef(undefined)
  if (before.current === undefined) before.current = typeof document !== 'undefined' ? document.activeElement : null
  const giveBack = () => {
    const el = before.current
    if (el && el.isConnected && typeof el.focus === 'function') el.focus({ preventScroll: true })
  }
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

  // The keyboard belongs to the dialog while it's open. Focus moves in
  // (unless a field already took it), Tab stays inside, and closing puts
  // focus back where it was on the page.
  useEffect(() => {
    const el = box.current
    if (!el) return
    const heading = el.querySelector('h1, h2, .section-title, .dk-dialog-title')
    if (heading) {
      if (!heading.id) heading.id = `dk-title-${Math.random().toString(36).slice(2, 8)}`
      el.setAttribute('aria-labelledby', heading.id)
    }
    const timer = setTimeout(() => {
      if (el.contains(document.activeElement)) return
      const fields = [...el.querySelectorAll(FOCUSABLE)].filter((x) => !x.closest('.dk-dialog-close'))
      ;(fields[0] || el).focus({ preventScroll: true })
    }, 0)
    const onKey = (e) => {
      if (e.key !== 'Tab') return
      const items = [...el.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null)
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (!el.contains(document.activeElement)) {
        e.preventDefault()
        first.focus()
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('keydown', onKey)
      // only once it's really gone (the dev build mounts everything twice)
      if (!el.isConnected) giveBack()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Focus goes back as soon as it starts to close, not after the fade.
  useEffect(() => {
    if (leaving) giveBack()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving])

  return (
    <div className={`dk-layer ${leaving ? 'is-leaving' : ''}`} {...(leaving ? { inert: '' } : null)}>
      <div className="dk-scrim" onClick={onCancel} aria-hidden="true" />
      <div
        ref={box}
        tabIndex={-1}
        className={`dk-dialog ${wide ? 'is-wide' : ''}`}
        role="dialog"
        aria-modal="true"
        // The title row stays pinned, with a hairline under it once scrolled.
        onScroll={(e) => e.currentTarget.classList.toggle('is-scrolled', e.currentTarget.scrollTop > 0)}
      >
        <div className="dk-dialog-close">
          <div className="dk-tools">
            <span className="dk-hint">
              <kbd>Esc</kbd> {t('dkEscToClose')}
            </span>
            <button type="button" className="mini-button dk-x" onClick={onCancel} aria-label={t('dkClose')}>
              <i className="ti ti-x" aria-hidden="true"></i>
            </button>
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}
