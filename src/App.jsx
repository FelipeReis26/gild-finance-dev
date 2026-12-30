import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AppProvider } from './context/AppContext.jsx'
import NavBar from './components/NavBar.jsx'
import Dashboard from './screens/Dashboard.jsx'
import AddTransaction from './screens/AddTransaction.jsx'
import Transactions from './screens/Transactions.jsx'
import Bills from './screens/Bills.jsx'
import AddBill from './screens/AddBill.jsx'
import Balances from './screens/Balances.jsx'
import Subscriptions from './screens/Subscriptions.jsx'
import PaydayPlan from './screens/PaydayPlan.jsx'
import PaydayReview from './screens/PaydayReview.jsx'
import TripDetail from './screens/TripDetail.jsx'
import UndoToast from './components/UndoToast.jsx'
import AskHost, { ask } from './components/Ask.jsx'
import NoticeToast from './components/NoticeToast.jsx'
import Lock from './screens/Lock.jsx'
import Onboarding from './screens/Onboarding.jsx'
import { getPasscode, isFirstRun } from './db.js'
import { useEdgeSwipeBack } from './useSwipe.js'
import { backFromSubView, setSubViewHistory } from './subview.js'
import { isNativeApp } from './deviceStore.js'
import { t as translate } from './i18n.js'
import { useApp } from './context/AppContext.jsx'
import { relockAfterMs } from './pin.js'
import { getRelock } from './lockPrefs.js'
import { useDesktop } from './useDesktop.js'
import DeskDialog from './components/DeskDialog.jsx'
import { usePresence } from './usePresence.js'

// Scan (with its text reader) and Settings (with statement import) are the
// heaviest screens, so they load the first time they're opened.
const ScanImport = lazy(() => import('./screens/ScanImport.jsx'))
const Settings = lazy(() => import('./screens/Settings.jsx'))

// In a browser, opening a form or another screen adds a history entry, so
// the browser's back button (and a mouse's back button) does what the
// app's own back does instead of leaving the site. The iPhone app has no
// browser history and keeps its edge swipe.
const WEB_HISTORY = !isNativeApp && typeof window !== 'undefined' && !!window.history?.pushState

// App sits above AppProvider, so it reads the language the same way the
// provider stores it.
function storedLanguage() {
  try {
    return JSON.parse(localStorage.getItem('ft_language')) || 'en'
  } catch {
    return 'en'
  }
}

function scrollToY(y) {
  window.scrollTo({ top: y, left: 0, behavior: 'instant' })
}

// Desktop page title for the screens that don't draw their own header.
const TITLE_KEYS = { subscriptions: 'navSubscriptions', scan: 'navScan', settings: 'navSettings' }
function DeskTitle({ tab }) {
  const { t } = useApp()
  if (!TITLE_KEYS[tab]) return null
  return (
    <div className="dk-top">
      <h1 className="dk-title">{t(TITLE_KEYS[tab])}</h1>
    </div>
  )
}

function AddButton({ onAdd }) {
  const { t } = useApp()
  return (
    <button type="button" className="fab" onClick={onAdd} aria-label={t('addTransaction')}>
      <i className="ti ti-plus" aria-hidden="true"></i>
    </button>
  )
}

export default function App() {
  const [tab, setTab] = useState('dashboard')
  const [navStack, setNavStack] = useState(['dashboard'])
  const [overlay, setOverlay] = useState(null) // 'addTransaction' | 'addBill' | 'plan' | 'review' | 'trip' | null
  const [tripSlug, setTripSlug] = useState(null) // which trip the 'trip' overlay shows
  const [reviewKey, setReviewKey] = useState(null) // which period the 'review' overlay looks back at
  const [editingTx, setEditingTx] = useState(null)
  const [editingBill, setEditingBill] = useState(null)
  const [categoryDrillDown, setCategoryDrillDown] = useState(null)
  const [locked, setLocked] = useState(null) // null = checking, true/false after
  const opened = useRef(false) // the app has been shown since it opened
  const [needsOnboarding, setNeedsOnboarding] = useState(null)
  const [settingsInitialView, setSettingsInitialView] = useState(null)
  const desktop = useDesktop()
  const [scanOpened, setScanOpened] = useState(false)
  useEffect(() => {
    if (tab === 'scan') setScanOpened(true)
  }, [tab])

  useEffect(() => {
    getPasscode().then((code) => setLocked(!!code))
    isFirstRun().then(setNeedsOnboarding)
  }, [])

  // The passcode used to be asked only on a cold start, and an iPhone mostly
  // resumes the app instead. Away for longer than the "Lock again" choice in
  // Security locks it again (every time, with 10 seconds of grace, unless
  // it's set to 1 or 5 minutes).
  useEffect(() => {
    let hiddenAt = null
    const onVisibility = async () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now()
        return
      }
      if (hiddenAt && Date.now() - hiddenAt >= relockAfterMs(getRelock()) && (await getPasscode())) setLocked(true)
      hiddenAt = null
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  // History entries this session has pushed; see WEB_HISTORY.
  const depth = useRef(0)
  const ignorePops = useRef(0)
  function pushEntry() {
    if (!WEB_HISTORY) return
    depth.current += 1
    window.history.pushState({ ...(window.history.state || {}), gild: depth.current }, '')
  }
  // The app closed something itself, so its entry goes too.
  function dropEntry() {
    if (!WEB_HISTORY || depth.current === 0) return
    ignorePops.current += 1
    window.history.back()
  }

  // Anything typed into an open form. Cancel asks before throwing it away.
  const dirty = useRef(false)
  // Where the screen underneath was scrolled to when a form opened.
  const savedScroll = useRef(0)

  function openOverlay(name) {
    savedScroll.current = window.scrollY
    dirty.current = false
    setOverlay(name)
    pushEntry()
  }

  // The sidebar's Add transaction, which stays clickable under a dialog.
  async function addFromNav() {
    if (overlay === 'addTransaction' && !editingTx) return
    if (overlay) {
      if (!(await confirmDiscard())) return
      closeOverlay()
    }
    openOverlay('addTransaction')
  }

  function openEditTransaction(tx) {
    setEditingTx(tx)
    openOverlay('addTransaction')
  }

  function openEditBill(bill) {
    setEditingBill(bill)
    openOverlay('addBill')
  }

  function clearOverlay() {
    dirty.current = false
    setOverlay(null)
    setEditingTx(null)
    setEditingBill(null)
  }

  // Saved, deleted or otherwise finished: close without asking.
  function closeOverlay() {
    clearOverlay()
    dropEntry()
  }

  // Typing marks a form as changed (onInput below). Taps on chips and
  // switches don't fire that, so the forms say so themselves.
  function markDirty() {
    if (overlay) dirty.current = true
  }

  // Resolves true straight away when nothing was changed.
  async function confirmDiscard() {
    if (!dirty.current) return true
    const lang = storedLanguage()
    return ask({
      title: translate(lang, 'discardChanges'),
      sub: translate(lang, 'discardSub'),
      ok: translate(lang, 'discard'),
      cancel: translate(lang, 'keepEditing')
    })
  }

  // Cancel, Escape, back: ask first if something was changed.
  async function cancelOverlay() {
    if (!(await confirmDiscard())) return
    closeOverlay()
  }

  function goToTab(nextTab) {
    if (navStack[navStack.length - 1] !== nextTab) {
      setNavStack([...navStack, nextTab])
      pushEntry()
    }
    setTab(nextTab)
  }

  // Confirmed receipts land on the dashboard. Scan's step in the back
  // history becomes the dashboard's, so back doesn't open an empty Scan.
  function afterScanConfirmed() {
    if (navStack[navStack.length - 1] === 'scan') {
      const rest = navStack.slice(0, -1)
      if (rest[rest.length - 1] === 'dashboard') {
        setNavStack(rest)
        dropEntry()
      } else setNavStack([...rest, 'dashboard'])
    }
    setTab('dashboard')
  }

  function openCategory(categoryId) {
    setCategoryDrillDown(categoryId)
    goToTab('transactions')
  }

  async function handleTabChange(nextTab) {
    // On desktop the sidebar stays usable under a dialog. Moving to another
    // screen closes the dialog, asking first if something was changed.
    if (overlay) {
      if (!(await confirmDiscard())) return
      closeOverlay()
    }
    setCategoryDrillDown(null)
    setSettingsInitialView(null)
    goToTab(nextTab)
  }

  // One step back, once any history entry for it is already gone.
  function stepBack() {
    if (overlay) {
      if (!dirty.current) {
        clearOverlay()
        return
      }
      // Put back the entry the browser just took while asking. Discarding
      // then closes the form and takes it again.
      pushEntry()
      confirmDiscard().then((ok) => ok && closeOverlay())
      return
    }
    // Settings → Security goes back to the Settings list first.
    if (backFromSubView()) return
    if (navStack.length <= 1) return
    const next = navStack.slice(0, -1)
    setNavStack(next)
    setTab(next[next.length - 1])
  }

  // The edge swipe. In a browser it goes through history so the two agree.
  function goBack() {
    if (WEB_HISTORY && depth.current > 0) window.history.back()
    else if (overlay) cancelOverlay()
    else stepBack()
  }

  setSubViewHistory({ push: pushEntry, drop: dropEntry })

  const stepBackRef = useRef(stepBack)
  stepBackRef.current = stepBack
  const cancelRef = useRef(cancelOverlay)
  cancelRef.current = cancelOverlay

  useEffect(() => {
    if (!WEB_HISTORY) return
    window.history.replaceState({ ...(window.history.state || {}), gild: 0 }, '')
    const onPop = (e) => {
      const was = depth.current
      const now = typeof e.state?.gild === 'number' ? e.state.gild : 0
      depth.current = now
      if (ignorePops.current > 0) {
        ignorePops.current -= 1
        return
      }
      if (now < was) stepBackRef.current()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // Escape closes an open form, the same as Cancel. Not while the lock
  // screen covers it: Escape there would close the form out of sight.
  useEffect(() => {
    if (!overlay || locked) return
    const onKey = (e) => {
      if (e.key === 'Escape' && !e.defaultPrevented) cancelRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [overlay, locked])

  // What the open form was showing. It stays drawn for a moment after it
  // closes, so it can fade and drop away the way it rose in.
  const liveOverlay = useMemo(
    () => (overlay ? { overlay, editingTx, editingBill, reviewKey, tripSlug } : null),
    [overlay, editingTx, editingBill, reviewKey, tripSlug]
  )
  const [drawnOverlay, overlayLeaving] = usePresence(liveOverlay, 180)
  const o = drawnOverlay || {}

  // A form opens at the top; closing it puts you back where you were.
  // Another screen always opens at the top.
  // On the phone that waits until the form has finished fading out, since
  // the screen only comes back then.
  const prevOverlay = useRef(null)
  const drawnName = drawnOverlay?.overlay || null
  // On desktop the screen stays put under the dialog, so nothing moves; the
  // page behind just stops scrolling while it's open.
  useLayoutEffect(() => {
    if (desktop) {
      document.documentElement.classList.toggle('dk-locked', !!overlay)
    } else if (drawnName && !prevOverlay.current) scrollToY(0)
    else if (!drawnName && prevOverlay.current) scrollToY(savedScroll.current)
    prevOverlay.current = desktop ? overlay : drawnName
  }, [overlay, drawnName, desktop])
  const firstTab = useRef(true)
  useLayoutEffect(() => {
    if (firstTab.current) {
      firstTab.current = false
      return
    }
    scrollToY(0)
  }, [tab])

  const edgeSwipe = useEdgeSwipeBack(goBack)

  if (locked === null || needsOnboarding === null) return null
  // Opening Gild cold, the lock comes first. Locking again later covers the
  // app instead of closing it, so a half typed form or a scanned receipt is
  // still there once it's unlocked.
  if (locked && !opened.current) return <Lock onUnlock={() => setLocked(false)} />
  if (needsOnboarding)
    return (
      <>
        <Onboarding
          onDone={(goToImport) => {
            setNeedsOnboarding(false)
            // Scan is where statements and screenshots are read. Settings ->
            // Data only takes Gild's own backup files.
            if (goToImport) setTab('scan')
          }}
        />
      </>
    )

  const overlayEl = (
    <>
          {o.overlay === 'addTransaction' && (
            <AddTransaction
              // a new key when Log again turns the edit into a new payment
              key={o.editingTx?.id || o.editingTx?._repeat || 'new'}
              onRepeat={async (next) => {
                // Unsaved changes to this one would be lost, so ask first.
                if (!(await confirmDiscard())) return
                dirty.current = false
                setEditingTx(next)
              }}
              onEdited={markDirty}
              dialog={desktop}
              onCancel={cancelOverlay}
              prefill={o.editingTx}
              editingId={o.editingTx?.id}
              onDone={closeOverlay}
              onScan={async () => {
                if (!(await confirmDiscard())) return
                // The form's history entry becomes Scan's, rather than
                // going back and forward again.
                clearOverlay()
                setCategoryDrillDown(null)
                if (navStack[navStack.length - 1] !== 'scan') setNavStack([...navStack, 'scan'])
                else dropEntry()
                setTab('scan')
              }}
            />
          )}
          {o.overlay === 'plan' && <PaydayPlan onDone={closeOverlay} onCancel={desktop ? undefined : cancelOverlay} />}
          {o.overlay === 'review' && (
            <PaydayReview
              periodKey={o.reviewKey}
              onCancel={desktop ? undefined : cancelOverlay}
              onPlan={() => {
                // the review's history entry becomes the plan's
                setOverlay('plan')
              }}
            />
          )}
          {o.overlay === 'trip' && <TripDetail slug={o.tripSlug} onCancel={desktop ? undefined : cancelOverlay} />}
          {o.overlay === 'addBill' && (
            <AddBill prefill={o.editingBill} editingId={o.editingBill?.id} onEdited={markDirty} onDone={closeOverlay} onCancel={cancelOverlay} dialog={desktop} />
          )}
    </>
  )
  // On desktop the screen underneath stays drawn.
  const showScreen = !drawnOverlay || desktop
  opened.current = true

  return (
    <AppProvider>
      {locked && (
        <div className="lock-layer">
          <Lock onUnlock={() => setLocked(false)} />
        </div>
      )}
      <div
        className={desktop ? 'app-shell is-desktop' : 'app-shell'}
        {...edgeSwipe}
        {...(locked ? { inert: '', 'aria-hidden': true } : null)}
      >
        <main
          className="app-main"
          data-tab={tab}
          onInput={() => {
            if (overlay) dirty.current = true
          }}
        >
          {!desktop && drawnOverlay && (
            <div
              className={`overlay-in ${overlayLeaving ? 'is-leaving' : ''}`}
              key={o.overlay}
              {...(overlayLeaving ? { inert: '' } : null)}
            >
              {overlayEl}
            </div>
          )}
          {desktop && drawnOverlay && (
            <DeskDialog
              key={o.overlay}
              leaving={overlayLeaving}
              onCancel={cancelOverlay}
              wide={o.overlay === 'plan' || o.overlay === 'trip' || o.overlay === 'review'}
            >
              {overlayEl}
            </DeskDialog>
          )}
          {desktop && <DeskTitle tab={tab} />}

          {showScreen && tab === 'dashboard' && (
            <Dashboard
              onAddTransaction={() => openOverlay('addTransaction')}
              onSelectCategory={openCategory}
              onNavigate={handleTabChange}
              onEditBill={openEditBill}
              onPlan={() => openOverlay('plan')}
              onReview={(key) => {
                setReviewKey(key)
                openOverlay('review')
              }}
              onOpenTrip={(slug) => {
                setTripSlug(slug)
                openOverlay('trip')
              }}
            />
          )}
          {/* Activity stays mounted under a form, so its search, filters and
              place in the list are still there when you come back. */}
          {tab === 'transactions' && (
            <div hidden={!showScreen}>
              <Transactions
                key={categoryDrillDown || 'all'}
                onEditTransaction={openEditTransaction}
                initialCategory={categoryDrillDown}
                initialScope={categoryDrillDown ? 'month' : 'all'}
              />
            </div>
          )}
          {showScreen && tab === 'bills' && (
            <Bills onAddBill={() => openOverlay('addBill')} onEditBill={openEditBill} onPlan={() => openOverlay('plan')} />
          )}
          <Suspense fallback={null}>
            {/* Scan stays mounted once opened, so receipts that were read and
                checked are still there after a look at another screen. */}
            {(tab === 'scan' || scanOpened) && (
              <div hidden={tab !== 'scan' || !showScreen}>
                <ScanImport onConfirmed={afterScanConfirmed} />
              </div>
            )}
            {showScreen && tab === 'settings' && <Settings initialView={settingsInitialView} />}
          </Suspense>
          {showScreen && tab === 'balances' && <Balances />}
          {showScreen && tab === 'subscriptions' && <Subscriptions />}
        </main>

        {(!overlay || desktop) && (
          <NavBar active={tab} onChange={handleTabChange} desktop={desktop} onAdd={addFromNav} />
        )}
        {/* Phone: the thing you do most, within reach on the two screens it
            belongs to. Hidden while a form is open. */}
        {!desktop && !overlay && (tab === 'dashboard' || tab === 'transactions') && (
          <AddButton onAdd={() => openOverlay('addTransaction')} />
        )}
        {/* One place for both, so a limit warning stacks above Undo
            instead of covering it. */}
        <div className="toast-stack">
          <UndoToast />
          <NoticeToast />
        </div>
      </div>
      <AskHost />
    </AppProvider>
  )
}
