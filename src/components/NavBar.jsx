import { useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { cloud } from '../cloud/index.js'
import { usePresence } from '../usePresence.js'
import { useCloudStatus } from '../cloud/useCloud.js'

// App chrome: a fixed top bar (hamburger + wordmark) and a slide-in
// drawer holding every destination. The drawer is the collapsable
// menu this app always wanted: out of the way until asked for, then
// every screen one tap away.
export default function NavBar({ active, onChange, desktop, onAdd }) {
  const { t } = useApp()
  const sync = useCloudStatus()
  const [open, setOpen] = useState(false)
  const burgerRef = useRef(null)
  const drawerRef = useRef(null)
  // Stays drawn while it slides back out.
  const [drawn, closing] = usePresence(open, 260)

  const items = [
    { key: 'dashboard', label: t('navDashboard'), icon: 'ti-home' },
    { key: 'transactions', label: t('navActivity'), icon: 'ti-list' },
    { key: 'bills', label: t('navBills'), icon: 'ti-file-invoice' },
    { key: 'balances', label: t('navBalances'), icon: 'ti-scale' },
    { key: 'subscriptions', label: t('navSubscriptions'), icon: 'ti-repeat' },
    { key: 'scan', label: t('navScan'), icon: 'ti-camera' },
    { key: 'settings', label: t('navSettings'), icon: 'ti-settings' }
  ]

  // While open: focus moves into the drawer, Escape closes and returns
  // focus to the hamburger, so the menu is fully keyboard-operable.
  useEffect(() => {
    if (!open) return
    drawerRef.current?.querySelector('.drawer-item')?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        burgerRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  function select(key) {
    onChange(key)
    setOpen(false)
  }

  const syncShown = cloud.configured && !['off', 'signedOut'].includes(sync.state)
  const syncLabel =
    { synced: t('syncSynced'), syncing: t('syncSyncing'), offline: t('syncOffline'), error: t('syncError'), locked: t('syncLocked') }[sync.state] || ''

  // Desktop: the drawer is always open, as a fixed sidebar, with Add
  // transaction as its main button at the bottom.
  if (desktop) {
    return (
      <aside className="dk-side">
        <div className="dk-brand">
          <span className="wordmark">GILD</span>
          {syncShown && (
            <button type="button" className={`sync-dot is-${sync.state}`} aria-live="polite" onClick={() => onChange('settings')}>
              <span className="sync-dot-mark" aria-hidden="true" />
              <span className="sync-dot-label">{syncLabel}</span>
            </button>
          )}
        </div>
        <nav aria-label={t('navigation')} className="dk-nav">
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              className={active === item.key ? 'drawer-item drawer-item-active' : 'drawer-item'}
              aria-current={active === item.key ? 'page' : undefined}
              onClick={() => onChange(item.key)}
            >
              <i className={`ti ${item.icon}`} aria-hidden="true"></i>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <button type="button" className="primary-button dk-add" onClick={onAdd}>
          <i className="ti ti-plus" aria-hidden="true"></i> {t('addTransaction')}
        </button>
      </aside>
    )
  }

  return (
    <>
      <header className="topbar">
        <button
          ref={burgerRef}
          type="button"
          className="burger"
          aria-label={t('navigation')}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <i className="ti ti-menu-2" aria-hidden="true"></i>
        </button>
        {/* The Dashboard keeps the wordmark; every other screen says where you are. */}
        {active === 'dashboard' ? (
          <span className="wordmark">GILD</span>
        ) : (
          <span className="bar-title">{items.find((i) => i.key === active)?.label || ''}</span>
        )}
        {syncShown && (
          // green synced, gold syncing, coral offline or needing a sign-in
          <button type="button" className={`sync-dot is-${sync.state}`} aria-live="polite" onClick={() => onChange('settings')}>
            <span className="sync-dot-mark" aria-hidden="true" />
            <span className="sync-dot-label">{syncLabel}</span>
          </button>
        )}
      </header>

      {drawn && (
        <>
          <div className={`drawer-scrim ${closing ? 'is-leaving' : ''}`} onClick={() => setOpen(false)} />
          <nav className={`drawer ${closing ? 'is-leaving' : ''}`} aria-label={t('navigation')} ref={drawerRef}>
            <div className="drawer-head">
              <span className="wordmark">GILD</span>
            </div>
            {items.map((item) => (
              <button
                key={item.key}
                type="button"
                className={active === item.key ? 'drawer-item drawer-item-active' : 'drawer-item'}
                aria-current={active === item.key ? 'page' : undefined}
                onClick={() => select(item.key)}
              >
                <i className={`ti ${item.icon}`} aria-hidden="true"></i>
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </>
      )}
    </>
  )
}
