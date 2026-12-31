import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ask } from '../components/Ask.jsx'
import { useApp } from '../context/AppContext.jsx'
import { isNativeApp, saveBackupFile } from '../deviceStore.js'
import { currencyOptions, iconOptions, exportBackup, importBackup, summarizeBackup, findImportDuplicates, cleanImportRows, getPasscode, setPasscode, clearPasscode, normalizePayRule, accountBalance, anchorFromReal, accountRole, todayLocalDate, isExcludedFromTotals } from '../db.js'
import { languageOptions, localeFor, formatMoney, parseAmount, tf } from '../i18n.js'
import { changelog } from '../changelog.js'
import { openSubView, closeSubView, forgetSubView } from '../subview.js'
import { reminderPermission, askReminderPermission } from '../reminders.js'
import { getReminderSettings, setReminderSettings } from '../db.js'
import { tripShare } from '../tripsy.js'
import { getApplePaySettings, setApplePayCard } from '../db.js'
import { neverOnTrip } from '../tripSpend.js'
import { getShopRules, addShopRule, updateShopRule, deleteShopRule, currentPeriodKey, periodLabel as periodLabelOf, periodIsoBounds, inPeriod } from '../db.js'
import { biometricStatus, authenticate, isFaceIdOn, setFaceIdOn } from '../biometric.js'
import PinField, { WRONG_MS } from '../components/PinField.jsx'
import { isValidPin, isLegacyCode, pinLength, CODE_LENGTH, groupKey, safeSvgUrl, RELOCK_CHOICES } from '../pin.js'
import { getRelock, setRelock } from '../lockPrefs.js'
import { haptic } from '../haptics.js'
import { widgetsAvailable, widgetFiguresHidden, setWidgetFiguresHidden } from '../widgets.js'
import CodeField from '../components/CodeField.jsx'
import { periodCsv } from '../exportCsv.js'
import { accountForCard } from '../applePay.js'
import { cloud } from '../cloud/index.js'
import { useCloudStatus } from '../cloud/useCloud.js'
import CloudSignIn, { friendlyError, DELETED_KEY } from './CloudSignIn.jsx'
import { PassphraseSection } from '../components/Passphrase.jsx'
import { useSavedTick, LabelRow } from '../components/SavedTick.jsx'

function BackButton({ onBack, label }) {
  return (
    <button
      type="button"
      className="mini-button"
      onClick={onBack}
      style={{ marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}
    >
      <i className="ti ti-chevron-left" aria-hidden="true"></i> {label}
    </button>
  )
}

const phoneOnly = isNativeApp || import.meta.env.DEV

function MenuScreen({ onOpen, t }) {
  const items = [
    { key: 'cloud', label: t('accountAndSync'), icon: 'ti-cloud' },
    { key: 'currency', label: t('currency'), icon: 'ti-coin' },
    { key: 'payday', label: t('payDay'), icon: 'ti-calendar-dollar' },
    { key: 'cash', label: t('accountsTitle'), icon: 'ti-wallet' },
    { key: 'language', label: t('language'), icon: 'ti-language' },
    { key: 'categories', label: t('categoriesSettings'), icon: 'ti-tag' },
    { key: 'rules', label: t('shopRules'), icon: 'ti-building-store' },
    { key: 'reminders', label: t('reminders'), icon: 'ti-bell' },
    // Both only work in the iPhone app: Apple Pay comes in through iOS, and
    // Itinerate only answers the app (and the dev server, for testing).
    ...(phoneOnly ? [
      { key: 'applepay', label: 'Apple Pay', icon: 'ti-brand-apple' },
      { key: 'tripsy', label: 'Itinerate', icon: 'ti-plane' }
    ] : []),
    { key: 'security', label: t('security'), icon: 'ti-lock' },
    { key: 'data', label: t('dataAndBackup'), icon: 'ti-database' },
    { key: 'about', label: t('about'), icon: 'ti-info-circle' }
  ]
  return (
    <div className="screen">
      <div className="stack">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            className="row between list-row"
            style={{ width: '100%', border: 'none', textAlign: 'left', cursor: 'pointer' }}
            onClick={() => onOpen(item.key)}
          >
            <div className="row gap">
              <div className="icon-badge">
                <i className={`ti ${item.icon}`} aria-hidden="true"></i>
              </div>
              <p className="row-title">{item.label}</p>
            </div>
            <i className="ti ti-chevron-right" style={{ color: 'var(--text-secondary)' }} aria-hidden="true"></i>
          </button>
        ))}
      </div>
      <p className="muted" style={{ fontSize: 12, textAlign: 'center', marginTop: 8 }}>
        {t('privacyNote')}
      </p>
    </div>
  )
}

// Account and sync: sign in here on the phone; once signed in, the account,
// when it last synced, and the buttons to sync, change the password or sign out.
function CloudScreen({ onBack, t, openPassphrase = false }) {
  const { transactions, language } = useApp()
  const status = useCloudStatus()
  const [changing, setChanging] = useState(false)
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState('')
  const [signInRound, setSignInRound] = useState(0)
  const [busy, setBusy] = useState(false)
  const [, tick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 30000)
    return () => clearInterval(id)
  }, [])

  const signedIn = cloud.configured && !['signedOut', 'locked', 'off'].includes(status.state)
  const ago = (at) => {
    if (!at) return t('notYet')
    const mins = Math.floor((Date.now() - at) / 60000)
    if (mins < 1) return t('justNow')
    if (mins === 1) return t('minuteAgo')
    if (mins < 60) return tf(language, 'minutesAgo', { n: mins })
    const hours = Math.floor(mins / 60)
    if (hours === 1) return t('hourAgo')
    if (hours < 24) return tf(language, 'hoursAgo', { n: hours })
    return new Date(at).toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' })
  }
  const stateText = { syncing: t('syncSyncing'), offline: t('syncOffline'), error: t('syncError') }[status.state]
  const run = (fn) => async () => {
    if (busy) return
    setBusy(true)
    setMsg('')
    try {
      await fn()
    } catch (err) {
      setMsg(friendlyError(err, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen">
      <BackButton onBack={onBack} label={t('back')} />
      <p className="section-title">{t('accountAndSync')}</p>
      {!cloud.configured ? (
        <div className="card"><p className="row-sub">{t('syncNotSetUp')}</p></div>
      ) : !signedIn ? (
        <>
          <p className="muted" style={{ margin: '0 4px', fontSize: 13 }}>{t('accountAndSyncSub')}</p>
          {/* "Not now" at the upload step signs back out, so say so */}
          {msg && (
            <p className="row-sub" role="status" style={{ margin: '0 4px', color: 'var(--ink-2)' }}>
              {msg === t('deleteDonePhone') && <i className="ti ti-check" style={{ color: 'var(--credit)', marginRight: 4 }} aria-hidden="true"></i>}
              {msg}
            </p>
          )}
          <CloudSignIn
            inline
            // a new key starts it again at sign in, not at the Upload step
            key={signInRound}
            onDone={async (r) => {
              if (!r?.skipped) return setMsg('')
              await cloud.signOut()
              setSignInRound((n) => n + 1)
              setMsg(t('notNowSignedOut'))
            }}
          />
        </>
      ) : (
        <>
          <div className="card cloud-facts">
            <div className="cloud-fact"><span>{t('signedInAs')}</span><span>{status.email}</span></div>
            <div className="cloud-fact">
              <span>{t('lastSynced')}</span>
              <span className={status.state === 'synced' ? 'is-ok' : status.state === 'syncing' ? '' : 'is-bad'}>{stateText || ago(status.at)}</span>
            </div>
            <div className="cloud-fact"><span>{t('encryption')}</span><span>{t('encryptionOnDevice')}</span></div>
            <div className="cloud-fact"><span>{t('thisDeviceCopy')}</span><span>{tf(language, 'txCount', { n: transactions.length.toLocaleString() })}</span></div>
          </div>
          {msg && <p className="row-sub" role="status" style={{ margin: '0 4px', color: msg === t('passwordChanged') ? 'var(--credit)' : 'var(--danger-text)' }}>{msg}</p>}
          <button type="button" className="secondary-button cloud-full" onClick={run(() => cloud.syncNow())} disabled={busy}>{t('syncNow')}</button>
          {changing ? (
            <form
              className="card"
              onSubmit={(e) => {
                e.preventDefault()
                run(async () => {
                  if (pw.length < 8) throw new Error(t('passwordHint'))
                  await cloud.changePassword(pw)
                  setPw('')
                  setChanging(false)
                  setMsg(t('passwordChanged'))
                })()
              }}
            >
              <label className="field-label" htmlFor="cloud-new-pw">{t('newPassword')}</label>
              <input id="cloud-new-pw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
              <p className="row-sub" style={{ margin: '-6px 0 12px' }}>{t('passwordHint')}</p>
              <div className="btn-pair">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    setPw('')
                    setChanging(false)
                  }}
                >
                  {t('cancel')}
                </button>
                <button type="submit" className="primary-button" disabled={busy}>{t('saveNewPassword')}</button>
              </div>
            </form>
          ) : (
            <button type="button" className="secondary-button cloud-full" onClick={() => setChanging(true)}>{t('changePassword')}</button>
          )}
          <PassphraseSection t={t} status={status} startOpen={openPassphrase} />
          <button
            type="button"
            className="secondary-button cloud-full"
            style={{ color: 'var(--danger-text)' }}
            disabled={busy}
            onClick={run(async () => {
              // The website clears its copy on sign out, so it asks first,
              // and again if the last changes couldn't reach the server.
              if (isNativeApp) return cloud.signOut()
              if (!(await ask({ text: t('signOutConfirm'), ok: t('signOut') }))) return
              try {
                await cloud.signOut({ clearLocal: true, keepUnsynced: true })
              } catch (err) {
                if (err?.code !== 'unsynced') throw err
                if (!(await ask({ text: t('signOutUnsynced'), ok: t('signOut') }))) return
                await cloud.signOut({ clearLocal: true })
              }
              window.location.reload()
            })}
          >
            {t('signOut')}
          </button>
          <p className="cloud-small" style={{ padding: '0 6px' }}>{t('signOutNote')}</p>
          <p className="cloud-small" style={{ padding: '0 6px' }}>{t(status.passphraseSet ? 'forgotNotePassphrase' : 'forgotNote')}</p>
          <DeleteAccountCard
            t={t}
            onDeleted={() => {
              // the website has just forgotten everything, so start again at sign in
              if (!isNativeApp) {
                sessionStorage.setItem(DELETED_KEY, '1')
                window.location.reload()
                return
              }
              setChanging(false)
              setMsg(t('deleteDonePhone'))
            }}
          />
        </>
      )}
    </div>
  )
}

// Delete my account: the password again, then the code when two step sign in
// is on. The server checks both as well. Afterwards the website forgets
// everything and the phone keeps its copy, the same as signing out.
function DeleteAccountCard({ t, onDeleted }) {
  const [step, setStep] = useState(null) // null | 'password' | 'code'
  const [pw, setPw] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [twoStep, setTwoStep] = useState(null) // null until known
  // a fresh sign in that hasn't given its code yet leaves this session short
  const [owesCode, setOwesCode] = useState(false)
  const cardRef = useRef(null)

  useEffect(() => {
    if (step) cardRef.current?.scrollIntoView({ block: 'nearest' })
  }, [step])

  const open = () => {
    setStep('password')
    setError('')
    cloud.twoStepStatus().then((s) => setTwoStep(s.on)).catch(() => setTwoStep(null))
  }
  const close = () => {
    if (owesCode) cloud.afterCancelledDelete()
    setStep(null)
    setPw('')
    setCode('')
    setError('')
    setOwesCode(false)
  }
  const exportFirst = async () => {
    try {
      const data = await exportBackup()
      await downloadJson(data, `gild-backup-${new Date().toISOString().slice(0, 10)}.json`)
    } catch {
      setError(t('backupSaveFailed'))
    }
  }
  const go = async (e) => {
    e?.preventDefault?.()
    if (busy || !pw) return
    // with two step sign in on, the code is asked for before signing in afresh
    if (step === 'password' && twoStep === true) {
      setError('')
      setStep('code')
      return
    }
    if (step === 'code' && code.length < 6) return
    setBusy(true)
    setError('')
    try {
      const r = await cloud.deleteAccount(pw, step === 'code' ? code : '', { clearLocal: !isNativeApp })
      if (r?.next === 'code') {
        setOwesCode(true)
        setStep('code')
        return
      }
      onDeleted()
    } catch (err) {
      const m = String(err?.message || err || '')
      if (/invalid login credentials/i.test(m)) {
        setStep('password')
        setCode('')
        setError(t('deleteWrongPassword'))
      } else if (err?.code === 'wrong_code') {
        setOwesCode(true)
        setCode('')
        setError(t('wrongCode'))
      } else if (/failed to fetch|networkerror|load failed|network request failed/i.test(m)) {
        setError(t('errCantReach'))
      } else {
        setError(t('deleteFailed'))
      }
    } finally {
      setBusy(false)
    }
  }

  if (!step)
    return (
      <div className="del-zone">
        <button type="button" className="del-link" onClick={open}>
          <i className="ti ti-trash" aria-hidden="true"></i>
          {t('deleteAccount')}
        </button>
        <p className="cloud-small" style={{ padding: '0 6px' }}>{t('deleteAccountNote')}</p>
      </div>
    )

  return (
    <form ref={cardRef} className="card del-card" onSubmit={go} noValidate>
      {step === 'password' ? (
        <>
          <p className="pin-title">{t('deleteTitle')}</p>
          <p className="pin-sub">{isNativeApp ? t('deleteSubPhone') : t('deleteSubWeb')}</p>
          {!isNativeApp && (
            <button type="button" className="secondary-button del-backup" onClick={exportFirst} disabled={busy}>
              <i className="ti ti-download" aria-hidden="true"></i> {t('exportBackup')}
            </button>
          )}
          <label className="field-label" htmlFor="del-pw">{t('deletePasswordLabel')}</label>
          <input
            id="del-pw"
            type="password"
            autoComplete="current-password"
            value={pw}
            onChange={(e) => {
              setPw(e.target.value)
              setError('')
            }}
          />
          <p className="row-sub del-hint">{t('deletePasswordHint')}</p>
        </>
      ) : (
        <>
          <p className="pin-title">{t('deleteCodeTitle')}</p>
          <p className="pin-sub">{t('deleteCodeSub')}</p>
          <label className="field-label">{t('authCode')}</label>
          <CodeField
            value={code}
            onChange={(v) => {
              setCode(v)
              setError('')
            }}
            label={t('authCode')}
            autoFocus
            onEnter={go}
          />
          <p className="pin-hint">{t('authCodeHint')}</p>
        </>
      )}
      {error && <p className="error-text" role="alert" style={{ margin: '-4px 0 12px' }}>{error}</p>}
      <div className="btn-pair">
        <button type="button" className="secondary-button" onClick={close} disabled={busy}>
          {t('cancel')}
        </button>
        <button type="submit" className="secondary-button danger-outline" disabled={busy || (step === 'password' ? !pw : code.length < 6)}>
          {busy ? t('working') : t('deleteAccount')}
        </button>
      </div>
    </form>
  )
}

function CurrencyScreen({ onBack, t }) {
  const { currency, changeCurrency } = useApp()
  return (
    <div className="screen">
      <BackButton onBack={onBack} label={t('back')} />
      <p className="section-title">{t('currency')}</p>
      <div className="card">
        <select
          value={currency.code}
          onChange={(e) => {
            const found = currencyOptions.find((c) => c.code === e.target.value)
            if (found) changeCurrency(found)
          }}
          style={{ marginBottom: 0 }}
        >
          {currencyOptions.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code} ({c.symbol})
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}

function PayDayScreen({ onBack, t }) {
  const { payDay, changePayDay, periodLabel, language } = useApp()
  const rule = normalizePayRule(payDay)
  const [mode, setMode] = useState(rule.type)
  const [value, setValue] = useState(String(rule.day ?? 25))
  const [weekday, setWeekday] = useState(rule.weekday ?? 5)
  const [savedTick, flashSaved] = useSavedTick()

  // Localized weekday names straight from Intl — 2024-01-01 was a Monday.
  const weekdays = [1, 2, 3, 4, 5, 6, 0].map((dow) => ({
    dow,
    label: new Date(Date.UTC(2024, 0, 1 + ((dow + 6) % 7))).toLocaleDateString(localeFor(language), {
      weekday: 'long',
      timeZone: 'UTC'
    })
  }))

  // Option A from the 30 Dec board: no Save button. Picking a type or a
  // weekday saves straight away, the day of the month saves when you leave
  // the field, and the Saved tick shows next to whatever changed.
  async function save(next, tick) {
    const m = next.mode ?? mode
    if (m === 'lastWeekday') await changePayDay({ type: 'lastWeekday', weekday: Number(next.weekday ?? weekday) })
    else if (m === 'lastWorkingDay') await changePayDay({ type: 'lastWorkingDay' })
    else {
      // the field shows the day that was actually saved (45 becomes 31)
      const saved = normalizePayRule({ type: 'day', day: next.value ?? value })
      setValue(String(saved.day))
      await changePayDay(saved)
    }
    flashSaved(tick)
  }

  return (
    <div className="screen">
      <BackButton onBack={onBack} label={t('back')} />
      <p className="section-title">{t('payDay')}</p>
      <div className="card">
        <p className="muted" style={{ marginTop: 0, marginBottom: 14, fontSize: 13 }}>
          {t('payDayNote')}
        </p>
        <LabelRow label={t('type')} htmlFor="payday-type" saved={savedTick === 'type'} savedText={t('saved')} />
        <select
          id="payday-type"
          value={mode}
          onChange={(e) => {
            setMode(e.target.value)
            save({ mode: e.target.value }, 'type')
          }}
        >
          <option value="day">{t('payDayModeDay')}</option>
          <option value="lastWeekday">{t('payDayModeLastWeekday')}</option>
          <option value="lastWorkingDay">{t('payDayModeLastWorking')}</option>
        </select>
        {mode === 'day' && (
          <>
            <LabelRow label={t('payDayField')} htmlFor="payday-day" saved={savedTick === 'day'} savedText={t('saved')} />
            <input
              id="payday-day"
              type="number"
              inputMode="numeric"
              min="1"
              max="31"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onBlur={() => {
                const rule = normalizePayRule(payDay)
                const next = normalizePayRule({ type: 'day', day: value })
                if (rule.type === 'day' && rule.day === next.day) return setValue(String(next.day))
                save({}, 'day')
              }}
            />
          </>
        )}
        {mode === 'lastWeekday' && (
          <>
            <LabelRow label={t('weekday')} htmlFor="payday-weekday" saved={savedTick === 'weekday'} savedText={t('saved')} />
            <select
              id="payday-weekday"
              value={weekday}
              onChange={(e) => {
                setWeekday(e.target.value)
                save({ weekday: e.target.value }, 'weekday')
              }}
            >
              {weekdays.map((w) => (
                <option key={w.dow} value={w.dow}>
                  {w.label}
                </option>
              ))}
            </select>
          </>
        )}
        <p className="muted" style={{ marginTop: 14, marginBottom: 0, fontSize: 13 }}>
          {t('payDayCurrent')}: {periodLabel}
        </p>
      </div>
    </div>
  )
}

// One card per real account. Each keeps its own anchor and reconciles against
// its own statement — a single figure across the current account and Revolut could never tie
// out to either.
function AccountCard({ account, t }) {
  const { accounts, transactions, bills, balances, updateAccount, removeAccount, currency, language } = useApp()
  const anchor = account.anchor
  const role = accountRole(account, bills, balances)
  const [opening, setOpening] = useState(anchor ? String(anchor.openingValue) : '')
  const [openingDate, setOpeningDate] = useState(anchor?.openingDate || todayLocalDate())
  const [reconcile, setReconcile] = useState('')
  const [name, setName] = useState(account.name)
  const money = (v) => formatMoney(language, currency, v, { decimals: 2 })
  const rb = accountBalance(account, transactions, accounts)
  const real = parseAmount(reconcile, language)
  const diff = rb && !isNaN(real) ? real - rb.balance : null
  const [savedField, flashSaved] = useSavedTick()

  const saveAnchor = async (enabled, tick) => {
    await updateAccount(account.id, {
      anchor: { enabled, openingValue: parseAmount(opening, language) || 0, openingDate }
    })
    if (tick) flashSaved(tick)
  }

  return (
    <div className="card">
      <LabelRow label={t('newAccountName')} htmlFor={`acct-name-${account.id}`} saved={savedField === 'name'} savedText={t('saved')} />
      <div className="row between" style={{ marginBottom: 10 }}>
        <input
          id={`acct-name-${account.id}`}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={async () => {
            if (!name.trim() || name.trim() === account.name) return
            await updateAccount(account.id, { name: name.trim() })
            flashSaved('name')
          }}
          style={{ marginBottom: 0, fontWeight: 600 }}
        />
        {accounts.length > 1 && !account.primary && (
          <button
            type="button"
            className="mini-button"
            style={{ marginLeft: 8 }}
            aria-label={t('delete')}
            onClick={async () => (await ask({ text: t('deleteAccountConfirm').replace('{name}', account.name), ok: t('delete') })) && removeAccount(account.id)}
          >
            <i className="ti ti-trash" aria-hidden="true"></i>
          </button>
        )}
      </div>

      <LabelRow label={t('accountRole')} htmlFor={`set-f1-${account.id}`} saved={savedField === 'role'} savedText={t('saved')} />
      <select
        id={`set-f1-${account.id}`}
        value={role}
        onChange={async (e) => {
          await updateAccount(account.id, { role: e.target.value })
          flashSaved('role')
        }}
      >
        <option value="spending">{t('roleSpending')}</option>
        <option value="savings">{t('roleSavings')}</option>
        <option value="card">{t('roleCard')}</option>
      </select>
      <p className="row-sub" style={{ margin: '-6px 0 12px' }}>{t('roleNote')}</p>

      <label className="row gap checkbox-row" style={{ margin: '0 0 12px', fontSize: 14 }}>
        <input type="checkbox" checked={Boolean(anchor?.enabled)} onChange={(e) => saveAnchor(e.target.checked, 'track')} />
        {t('trackBalance')}
        <span className={`saved-tick ${savedField === 'track' ? 'is-on' : ''}`} role="status" style={{ marginLeft: 'auto' }}>
          {savedField === 'track' && (
            <>
              <i className="ti ti-check" aria-hidden="true"></i>
              {t('saved')}
            </>
          )}
        </span>
      </label>

      <LabelRow label={t('cashOpeningValue')} htmlFor={`acct-open-${account.id}`} saved={savedField === 'opening'} savedText={t('saved')} />
      <input
        id={`acct-open-${account.id}`}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0.00"
        value={opening}
        onChange={(e) => setOpening(e.target.value)}
        onBlur={() => {
          const v = parseAmount(opening, language) || 0
          if (anchor && v === anchor.openingValue) return
          saveAnchor(anchor?.enabled ?? true, 'opening')
        }}
      />
      <LabelRow label={t('cashOpeningDate')} htmlFor={`set-f2-${account.id}`} saved={savedField === 'date'} savedText={t('saved')} />
      <input
        id={`set-f2-${account.id}`}
        type="date"
        value={openingDate}
        onChange={(e) => setOpeningDate(e.target.value)}
        onBlur={() => {
          if (!openingDate || (anchor && openingDate === anchor.openingDate)) return
          saveAnchor(anchor?.enabled ?? true, 'date')
        }}
        style={{ marginBottom: 0 }}
      />

      {rb && (
        <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--rule-soft)' }}>
          <p className="engraved" style={{ marginBottom: 8 }}>{t('cashReconcile')}</p>
          <p className="row-sub" style={{ margin: '0 0 12px' }}>
            {t('cashBalance')}: <strong style={{ color: 'var(--ink)' }}>{money(rb.balance)}</strong>
            <span className="muted"> · {t('cashSince')} {new Date(rb.since + 'T00:00:00').toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' })} · {rb.counted} {t('cashCounted')}</span>
          </p>
          <label className="field-label" htmlFor={`set-f3-${account.id}`}>{t('cashRealValue')}</label>
          <input id={`set-f3-${account.id}`} type="text" inputMode="decimal" autoComplete="off" placeholder="0.00" value={reconcile} onChange={(e) => setReconcile(e.target.value)} />
          {diff !== null && (
            <p className="row-sub" style={{ margin: '-6px 0 12px', color: Math.abs(diff) < 0.005 ? 'var(--credit)' : 'var(--danger-text)' }}>
              {Math.abs(diff) < 0.005 ? t('cashMatches') : `${money(Math.abs(diff))} ${t('cashUnaccounted')}`}
            </p>
          )}
          <button
            type="button"
            className="secondary-button"
            style={{ width: '100%' }}
            disabled={isNaN(real)}
            onClick={() => {
              if (isNaN(real)) return
              const next = anchorFromReal(account, real, transactions, accounts)
              setOpening(String(next.openingValue))
              setOpeningDate(next.openingDate)
              setReconcile('')
              updateAccount(account.id, { anchor: next })
              flashSaved('opening')
            }}
          >
            {t('cashReAnchor')}
          </button>
        </div>
      )}
    </div>
  )
}

function CashScreen({ onBack, t }) {
  const { accounts, cash, addAccount, currency, language } = useApp()
  const [newName, setNewName] = useState('')
  const money = (v) => formatMoney(language, currency, v, { decimals: 2 })

  return (
    <div className="screen">
      <BackButton onBack={onBack} label={t('back')} />
      <p className="section-title">{t('accountsTitle')}</p>
      <p className="muted" style={{ margin: '0 4px', fontSize: 13 }}>{t('accountsNote')}</p>

      {/* The old single figure covered both banks at once, so it cannot be
          split into per-account anchors. Say so rather than drop it silently. */}
      {/* Only until he has set an account up — after that it is just noise. */}
      {cash?.enabled && !accounts.some((a) => a.anchor?.enabled) && (
        <div className="card" style={{ borderColor: 'var(--rule-gold)' }}>
          <p className="row-sub" style={{ margin: 0 }}>
            {t('legacyCashNotice')
              .replace('{value}', money(cash.openingValue))
              .replace(
                '{date}',
                new Date(cash.openingDate + 'T00:00:00').toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' })
              )}
          </p>
        </div>
      )}

      {accounts.map((a) => (
        <AccountCard key={a.id} account={a} t={t} />
      ))}

      <div className="card">
        <label className="field-label" htmlFor="set-f4">{t('addAccount')}</label>
        <input id="set-f4" type="text" placeholder={t('newAccountName')} value={newName} onChange={(e) => setNewName(e.target.value)} />
        <button
          type="button"
          className="secondary-button"
          style={{ width: '100%' }}
          disabled={!newName.trim()}
          onClick={async () => {
            await addAccount({ name: newName.trim() })
            setNewName('')
          }}
        >
          {t('addAccount')}
        </button>
      </div>
    </div>
  )
}

function LanguageScreen({ onBack, t }) {
  const { language, changeLanguage } = useApp()
  return (
    <div className="screen">
      <BackButton onBack={onBack} label={t('back')} />
      <p className="section-title">{t('language')}</p>
      <div className="stack">
        {languageOptions.map((l) => (
          <button
            key={l.code}
            type="button"
            className="row between list-row"
            style={{ width: '100%', border: 'none', textAlign: 'left', cursor: 'pointer' }}
            onClick={() => changeLanguage(l.code)}
          >
            <p className="row-title">{l.label}</p>
            {language === l.code && <i className="ti ti-check" style={{ color: 'var(--gold)' }} aria-hidden="true"></i>}
          </button>
        ))}
      </div>
    </div>
  )
}

// Shop rules: "a payment whose name has these words goes under this
// category", for Apple Pay, statements and receipts.
function ShopRulesScreen({ onBack, t }) {
  const { categories, language } = useApp()
  const [rules, setRules] = useState(null)
  const [words, setWords] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [msg, setMsg] = useState('')
  useEffect(() => {
    getShopRules().then(setRules)
  }, [])
  const spendCats = categories.filter((c) => c.kind !== 'income' && !c.archived && !c.transfer)
  const catById = Object.fromEntries(categories.map((c) => [c.id, c]))
  const sorted = [...(rules || [])].sort((a, b) => a.words.localeCompare(b.words))
  const sourceLabel = { receipt: t('ruleFromReceipt'), edit: t('ruleFromEdit'), user: t('ruleFromYou') }

  async function add() {
    setMsg('')
    if (words.trim().length < 2) return setMsg(t('ruleNeedsWords'))
    if (!categoryId) return setMsg(t('chooseCategory'))
    await addShopRule(words, categoryId, 'user')
    setRules(await getShopRules())
    setWords('')
    setCategoryId('')
  }

  return (
    <div className="screen">
      <BackButton onBack={onBack} label={t('back')} />
      <p className="section-title">{t('shopRules')}</p>
      <p className="muted" style={{ margin: 0, fontSize: 12 }}>
        {t('shopRulesNote')}
      </p>
      {rules && sorted.length === 0 && <p className="muted">{t('shopRulesEmpty')}</p>}
      <div className="stack">
        {sorted.map((r) => {
          const c = catById[r.categoryId]
          return (
            <div className="list-row rule-row" key={r.id}>
              <p className="rule-word">
                {r.words}
                <small>{sourceLabel[r.source] || sourceLabel.user}</small>
              </p>
              <span className={`import-chip is-pick ${c && !c.archived ? 'gold' : ''}`}>
                <i className={`ti ${c ? c.icon : 'ti-tag'}`} aria-hidden="true"></i>
                {c && !c.archived ? c.name : t('importChooseCategory')}
                <i className="ti ti-chevron-down" aria-hidden="true"></i>
                <select
                  value={c && !c.archived ? r.categoryId : ''}
                  onChange={async (e) => {
                    await updateShopRule(r.id, { categoryId: e.target.value })
                    setRules(await getShopRules())
                  }}
                  aria-label={`${t('category')}: ${r.words}`}
                >
                  {!(c && !c.archived) && <option value="">{t('importChooseCategory')}</option>}
                  {spendCats.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </span>
              <button
                type="button"
                className="mini-button"
                onClick={async () => setRules(await deleteShopRule(r.id))}
                aria-label={tf(language, 'deleteRule', { name: r.words })}
              >
                <i className="ti ti-trash" aria-hidden="true"></i>
              </button>
            </div>
          )
        })}
      </div>
      <form
        className="card"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <label className="field-label">{t('addRule')}</label>
        <div className="rule-add">
          <input type="text" placeholder={t('ruleNameHas')} value={words} onChange={(e) => setWords(e.target.value)} aria-label={t('ruleNameHas')} />
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} aria-label={t('category')}>
            <option value="">{t('category')}</option>
            {spendCats.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </div>
        {msg && <p className="error-text" role="alert" style={{ margin: '10px 0 0' }}>{msg}</p>}
        <button type="submit" className="mini-button is-gold" style={{ marginTop: 10 }}>
          {t('addRule')}
        </button>
      </form>
    </div>
  )
}

function CategoriesScreen({ onBack, t }) {
  const { categories, transactions, balances, language, addCategory, editCategory, removeCategory, restoreCategory } = useApp()
  // Only debt accounts can be linked: the idea is "this expense reduces a debt
  // I'm tracking", which does not map onto a savings pot or money owed to you.
  const debtAccounts = balances.filter((a) => a.type === 'debt')
  const [newName, setNewName] = useState('')
  const [newIcon, setNewIcon] = useState(iconOptions[0])
  const [newKind, setNewKind] = useState('expense')
  const [error, setError] = useState('')
  // Renaming keeps the same category, so its transactions, budget and links
  // all stay. Before this the only way was delete and re-add, which split
  // the history in two.
  const [editing, setEditing] = useState(null) // { id, name, icon, error }
  const [savedCat, flashSaved] = useSavedTick()

  const expenseCategories = categories.filter((c) => c.kind !== 'income' && !c.archived)
  const incomeCategories = categories.filter((c) => c.kind === 'income' && !c.archived)
  const archivedCategories = categories.filter((c) => c.archived)

  async function handleAddCategory() {
    if (!newName.trim()) {
      setError(t('enterAName'))
      return
    }
    await addCategory({ name: newName.trim(), icon: newIcon, kind: newKind })
    setNewName('')
    setError('')
  }

  async function handleBudgetChange(cat, input) {
    const value = input.value.trim()
    const num = value === '' ? null : parseAmount(value, language)
    // A typo ("3OO") used to clear the budget. Now it's ignored and the
    // field goes back to the budget that's still saved.
    if (num !== null && (isNaN(num) || num < 0)) {
      input.value = cat.monthlyBudget ?? ''
      return
    }
    if (num === (cat.monthlyBudget ?? null)) return
    await editCategory(cat.id, { monthlyBudget: num })
    flashSaved(cat.id)
  }

  async function handleRemove(cat) {
    const inUse = transactions.some((tx) => tx.categoryId === cat.id)
    if (inUse) {
      const ok = await ask({ text: t('archiveCategoryConfirm').replace('{name}', cat.name), ok: t('archive') })
      if (!ok) return
    }
    await removeCategory(cat.id)
  }

  async function saveEdit() {
    const name = editing.name.trim()
    if (!name) {
      setEditing({ ...editing, error: true })
      return
    }
    await editCategory(editing.id, { name, icon: editing.icon })
    setEditing(null)
  }

  function renderEditRow(c) {
    return (
      <div key={c.id} className="cat-row" style={{ alignItems: 'flex-start' }}>
        <div className="cat-icon" style={{ background: c.tint, borderColor: c.borderTint }}>
          <i className={`ti ${editing.icon}`} style={{ color: c.accent, fontSize: 16 }} aria-hidden="true"></i>
        </div>
        <div className="cat-body">
          <label className="field-label" htmlFor={`cat-name-${c.id}`}>
            {t('categoryName')}
          </label>
          <input
            id={`cat-name-${c.id}`}
            type="text"
            autoComplete="off"
            value={editing.name}
            aria-invalid={editing.error || undefined}
            onChange={(e) => setEditing({ ...editing, name: e.target.value, error: false })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                saveEdit()
              } else if (e.key === 'Escape') setEditing(null)
            }}
          />
          {editing.error && <p className="error-text" role="alert">{t('enterAName')}</p>}
          <p className="field-label">{t('icon')}</p>
          <div className="icon-grid category-grid">
            {iconOptions.map((icon) => (
              <button
                type="button"
                key={icon}
                className={editing.icon === icon ? 'category-chip category-chip-active' : 'category-chip'}
                onClick={() => setEditing({ ...editing, icon })}
                aria-pressed={editing.icon === icon}
              >
                <i className={`ti ${icon}`} aria-hidden="true"></i>
              </button>
            ))}
          </div>
          <div className="cat-edit-actions">
            <button type="button" className="secondary-button" onClick={() => setEditing(null)}>
              {t('cancel')}
            </button>
            <button type="button" className="primary-button" onClick={saveEdit}>
              {t('save')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  function renderCategoryRow(c, showBudget) {
    if (editing?.id === c.id) return renderEditRow(c)
    return (
      <div key={c.id} className="cat-row" style={{ alignItems: 'flex-start' }}>
        <div className="cat-icon" style={{ background: c.tint, borderColor: c.borderTint }}>
          <i className={`ti ${c.icon}`} style={{ color: c.accent, fontSize: 16 }} aria-hidden="true"></i>
        </div>
        <div className="cat-body">
          <div className="cat-name-row">
            <p className="row-title">{c.name}</p>
            <button
              type="button"
              className="mini-button cat-pencil"
              aria-label={`${t('renameCategory')} ${c.name}`}
              onClick={() => setEditing({ id: c.id, name: c.name, icon: c.icon, error: false })}
            >
              <i className="ti ti-pencil" aria-hidden="true"></i>
            </button>
          </div>
          {showBudget && (
            <>
              <LabelRow label={t('limitEachPeriod')} htmlFor={`limit-${c.id}`} saved={savedCat === c.id} savedText={t('saved')} />
              <input
                id={`limit-${c.id}`}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder={t('noMonthlyLimit')}
                defaultValue={c.monthlyBudget ?? ''}
                onBlur={(e) => handleBudgetChange(c, e.target)}
                style={{ marginBottom: c.monthlyBudget != null ? 6 : 0 }}
              />
              {c.monthlyBudget != null && (
                <label className="row gap" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  <input
                    type="checkbox"
                    checked={!!c.rollover}
                    onChange={(e) => editCategory(c.id, { rollover: e.target.checked })}
                  />
                  {t('rolloverLabel')}
                </label>
              )}
              {debtAccounts.length > 0 && (
                <>
                  <label className="field-label" htmlFor={`set-f5-${c.id}`} style={{ marginTop: 10 }}>
                    {t('linkedBalance')}
                  </label>
                  <select id={`set-f5-${c.id}`}
                    value={c.linkedBalanceAccountId || ''}
                    onChange={(e) => editCategory(c.id, { linkedBalanceAccountId: e.target.value || null })}
                    style={{ marginBottom: c.linkedBalanceAccountId ? 6 : 0 }}
                  >
                    <option value="">{t('linkedBalanceNone')}</option>
                    {debtAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                  {c.linkedBalanceAccountId && (
                    <p className="row-sub" style={{ margin: 0, color: 'var(--ink-3)', fontSize: 12 }}>
                      {t('linkedBalanceNote')}
                    </p>
                  )}
                </>
              )}
            </>
          )}

          {/* Deliberately on income rows too: money in can be just as unreal
              as money out (a transfer landing, a reimbursement arriving). */}
          <label className="row gap" style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 10 }}>
            <input
              type="checkbox"
              checked={isExcludedFromTotals(c)}
              // A transfer category is excluded by what it is, so the box is
              // locked on rather than springing back after being unticked.
              disabled={!!c.transfer}
              onChange={(e) => editCategory(c.id, { excludeFromTotals: e.target.checked })}
            />
            {t('excludeFromTotals')}
          </label>
          {isExcludedFromTotals(c) && (
            <p className="row-sub" style={{ margin: '4px 0 0', color: 'var(--ink-3)', fontSize: 12 }}>
              {c.transfer ? t('excludeAlwaysTransfer') : t('excludeFromTotalsNote')}
            </p>
          )}

          {/* Home bills that land on trip dates weren't spent there. Only
              spending can be on a trip, and a category already left out of
              the totals never is, so the switch shows on the rest. */}
          {showBudget && !isExcludedFromTotals(c) && (
            <div className="cat-switch-row">
              <div>
                <p className="row-title" id={`never-trip-${c.id}`}>{t('neverTripTitle')}</p>
                <p className="row-sub">{t('neverTripSub')}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={neverOnTrip(c)}
                aria-labelledby={`never-trip-${c.id}`}
                className={`switch${neverOnTrip(c) ? ' is-on' : ''}`}
                onClick={() => editCategory(c.id, { neverTrip: !neverOnTrip(c) })}
              ></button>
            </div>
          )}
        </div>
        <button type="button" className="mini-button" onClick={() => handleRemove(c)}>
          <i className="ti ti-trash" aria-hidden="true"></i>
        </button>
      </div>
    )
  }

  function renderArchivedRow(c) {
    return (
      <div key={c.id} className="cat-row">
        <div className="cat-icon" style={{ background: c.tint, borderColor: c.borderTint }}>
          <i className={`ti ${c.icon}`} style={{ color: c.accent, fontSize: 16 }} aria-hidden="true"></i>
        </div>
        <div className="cat-body">
          <p className="row-title" style={{ margin: 0 }}>
            {c.name}
          </p>
        </div>
        <button type="button" className="mini-button" onClick={() => restoreCategory(c.id)}>
          {t('restore')}
        </button>
      </div>
    )
  }

  return (
    <div className="screen">
      <BackButton onBack={onBack} label={t('back')} />

      <p className="section-title">{t('expenseCategories')}</p>
      <div className="stack">{expenseCategories.map((c) => renderCategoryRow(c, true))}</div>

      <p className="section-title">{t('incomeCategories')}</p>
      <div className="stack">{incomeCategories.map((c) => renderCategoryRow(c, false))}</div>

      {archivedCategories.length > 0 && (
        <>
          <p className="section-title">{t('archivedCategories')}</p>
          <p className="muted" style={{ fontSize: 12, marginTop: -6 }}>
            {t('archivedCategoriesNote')}
          </p>
          <div className="stack">{archivedCategories.map(renderArchivedRow)}</div>
        </>
      )}

      <div className="card">
        <p className="field-label">{t('newCategoryName')}</p>
        <input type="text" placeholder={t('categoryExample')} value={newName} onChange={(e) => setNewName(e.target.value)} />

        <p className="field-label">{t('type')}</p>
        <div className="segmented">
          <button type="button" className={newKind === 'expense' ? 'segment-active' : ''} onClick={() => setNewKind('expense')}>
            {t('expense')}
          </button>
          <button type="button" className={newKind === 'income' ? 'segment-active' : ''} onClick={() => setNewKind('income')}>
            {t('income')}
          </button>
        </div>

        <p className="field-label">{t('icon')}</p>
        <div className="icon-grid category-grid">
          {iconOptions.map((icon) => (
            <button
              type="button"
              key={icon}
              className={newIcon === icon ? 'category-chip category-chip-active' : 'category-chip'}
              onClick={() => setNewIcon(icon)}
            >
              <i className={`ti ${icon}`} aria-hidden="true"></i>
            </button>
          ))}
        </div>
        {error && <p className="error-text">{error}</p>}
        <button type="button" className="primary-button" onClick={handleAddCategory}>
          <i className="ti ti-plus" aria-hidden="true"></i> {t('addCategory')}
        </button>
      </div>
    </div>
  )
}

// Apple Pay: the one-off Shortcuts setup, and which Wallet card is which
// account. Cards appear here once a payment from them has arrived.
function ApplePayScreen({ onBack, t }) {
  const { accounts, applePay, transactions, currency, language } = useApp()
  const [settings, setSettings] = useState(null)
  useEffect(() => {
    getApplePaySettings().then(setSettings)
  }, [])
  if (!settings) return null
  const money = (v) => formatMoney(language, currency, v, { decimals: 2 })
  const seen = [
    ...new Set([
      ...Object.keys(settings.cards || {}),
      ...applePay.map((p) => p.card),
      ...transactions.filter((x) => x.source === 'applepay' && x.cardName).map((x) => x.cardName)
    ])
  ].filter(Boolean)
  const steps = ['applePayStep1', 'applePayStep2', 'applePayStep3', 'applePayStep4']
  return (
    <div className="screen">
      <BackButton onBack={onBack} label={t('back')} />
      <p className="section-title" style={{ marginTop: 4 }}>
        Apple Pay
      </p>
      <div className="card plan-card">
        {steps.map((k, i) => (
          <div className="setup-step" key={k}>
            <span className="setup-num">{i + 1}</span>
            <p dangerouslySetInnerHTML={{ __html: t(k) }} />
          </div>
        ))}
      </div>
      <p className="muted" style={{ margin: 0, fontSize: 12 }}>
        {t('applePayOnlyApplePay')}
      </p>
      <p className="muted" style={{ margin: 0, fontSize: 12 }}>
        {t('voiceExpenseNote')}
      </p>
      {seen.length > 0 && (
        <>
          <p className="section-title" style={{ marginBottom: -4 }}>
            {t('applePayCards')}
          </p>
          <div className="card plan-card">
            {seen.map((card) => (
              <label className="plan-row" key={card}>
                <span className="plan-label">{card}</span>
                <select
                  value={accountForCard(card, accounts, settings.cards)}
                  onChange={async (e) => setSettings(await setApplePayCard(card, e.target.value))}
                  style={{ width: 'auto', margin: 0 }}
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </>
      )}
      <p className="row-sub" style={{ margin: 0 }}>
        {settings.last
          ? tf(language, 'applePayLast', {
              when: new Date(settings.last.at).toLocaleString(localeFor(language), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
              merchant: settings.last.merchant,
              amount: money(settings.last.amount)
            })
          : t('applePayNoneYet')}
      </p>
    </div>
  )
}

// Tripsy: connect with the access key (kept on this phone only), refresh,
// and choose which savings goal follows which trip.
function TripsyScreen({ onBack, t }) {
  const { tripsy, refreshTripsy, disconnectTripsy, linkGoalToTrip, balances, currency, language } = useApp()
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const money = (v) => formatMoney(language, currency, v, { decimals: 0 })
  const goals = balances.filter((a) => a.type === 'savings' && a.goal)
  const errorText = { auth: t('tripsyBadKey'), network: t('tripsyOffline'), format: t('tripsyFormat') }[tripsy.error]
  const updated = tripsy.fetchedAt
    ? new Date(tripsy.fetchedAt).toLocaleString(localeFor(language), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : ''

  async function connect() {
    if (!key.trim() || busy) return
    setBusy(true)
    const res = await refreshTripsy({ force: true, token: key.trim() })
    setBusy(false)
    if (res.ok) setKey('')
  }

  return (
    <div className="screen">
      <BackButton onBack={onBack} label={t('back')} />
      <p className="section-title" style={{ marginTop: 4 }}>
        Itinerate
      </p>
      {!tripsy.connected ? (
        <div className="card">
          <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>
            {t('tripsyIntro')}
          </p>
          <label className="field-label" htmlFor="set-f6">{t('tripsyKey')}</label>
          <input id="set-f6"
            type="password"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="••••••••"
          />
          {errorText && <p className="error-text">{errorText}</p>}
          <button type="button" className="primary-button" onClick={connect} disabled={busy || !key.trim()}>
            {busy ? t('tripsyConnecting') : t('tripsyConnect')}
          </button>
        </div>
      ) : (
        <div className="card">
          <div className="row between">
            <span className="row-title">{t('tripsyConnected')}</span>
            <span className="pill-ok">{tf(language, 'tripsyTrips', { n: tripsy.trips.length })}</span>
          </div>
          <p className="row-sub" style={{ marginTop: 4 }}>
            {tf(language, 'tripsyUpdated', { when: updated })}
          </p>
          {errorText && <p className="error-text">{errorText}</p>}
          <div className="row gap" style={{ marginTop: 10, flexWrap: 'wrap' }}>
            <button type="button" className="mini-button" disabled={tripsy.loading} onClick={() => refreshTripsy({ force: true })}>
              {tripsy.loading ? t('tripsyConnecting') : t('tripsyRefresh')}
            </button>
            <button type="button" className="mini-button" onClick={async () => (await ask({ text: t('tripsyDisconnectConfirm'), ok: t('tripsyDisconnect') })) && disconnectTripsy()}>
              {t('tripsyDisconnect')}
            </button>
          </div>
        </div>
      )}

      {tripsy.connected && <TripSendCard t={t} />}

      {tripsy.trips.length > 0 && (
        <>
          <p className="section-title" style={{ marginBottom: -4 }}>
            {t('tripsyTripsTitle')}
          </p>
          <div className="stack">
            {tripsy.trips.map((trip) => {
              const share = tripShare(trip)
              // a goal can follow a trip that still has something to pay
              const future = share.remaining > 0 && (!trip.end || trip.end >= new Date().toISOString().slice(0, 10))
              const linked = goals.find((g) => g.goal.tripSlug === trip.slug)
              const sub = future
                ? tf(language, 'tripsyStillToPay', { amount: money(share.remaining) })
                : share.paid
                  ? share.split === 1
                    ? tf(language, 'tripsyPaid', { amount: money(share.paid) })
                    : tf(language, 'tripsyPaidYours', { amount: money(share.paid), mine: money(share.myPaid) })
                  : t('tripsyNoCosts')
              return (
                <div className="list-row" key={trip.slug}>
                  <div className="row between">
                    <div style={{ minWidth: 0 }}>
                      <p className="row-title">
                        {trip.name} {trip.flag}
                      </p>
                      <p className="row-sub">{sub}</p>
                    </div>
                    {share.split ? <span className="pill-muted">{`${Math.round(share.split * 100)}%`}</span> : null}
                  </div>
                  {future && goals.length > 0 && (
                    <label className="field-label" style={{ marginTop: 10 }}>
                      {t('tripsyGoal')}
                      <select
                        value={linked?.id || ''}
                        onChange={(e) => {
                          if (linked && linked.id !== e.target.value) linkGoalToTrip(linked.id, null)
                          if (e.target.value) linkGoalToTrip(e.target.value, trip.slug)
                        }}
                        style={{ marginTop: 6, marginBottom: 0 }}
                      >
                        <option value="">{t('tripsyNoGoal')}</option>
                        {goals.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

// Sending trip spending to Tripsy (tripSpend.js), with its own key so the
// reading key can never change anything there.
function TripSendCard({ t }) {
  const { tripSend, changeTripSending, sendTripSpend, language } = useApp()
  const [key, setKey] = useState('')
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const showKeyField = tripSend.on && (!tripSend.hasKey || editing)
  const times = Object.values(tripSend.sent || {})
    .map((x) => x.sentAt)
    .filter(Boolean)
    .sort()
  const last = times[times.length - 1]
  const when = last
    ? new Date(last).toLocaleString(localeFor(language), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : ''
  const errorText = { auth: t('tripSendBadKey'), network: t('tripSendOffline'), format: t('tripSendRefused') }[tripSend.error]

  function saveKey() {
    if (!key.trim()) return
    changeTripSending({ token: key.trim() })
    setKey('')
    setEditing(false)
  }

  async function sendNow() {
    setBusy(true)
    await sendTripSpend({ force: true })
    setBusy(false)
  }

  return (
    <div className="card">
      <div className="row between" style={{ gap: 12, alignItems: 'flex-start' }}>
        <div>
          <p className="row-title">{t('tripsySendTitle')}</p>
          <p className="row-sub" style={{ marginTop: 3 }}>
            {t('tripsySendSub')}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={tripSend.on}
          aria-label={t('tripsySendTitle')}
          className={`switch${tripSend.on ? ' is-on' : ''}`}
          onClick={() => changeTripSending({ on: !tripSend.on })}
        ></button>
      </div>
      {tripSend.on && (
        <>
          {showKeyField ? (
            <>
              <label className="field-label" htmlFor="set-f7" style={{ marginTop: 14 }}>
                {t('tripsySendKey')}
              </label>
              <input id="set-f7"
                type="password"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && saveKey()}
                placeholder="••••••••"
                style={{ marginBottom: 6 }}
              />
              <p className="row-sub" style={{ margin: '0 0 10px' }}>
                {t('tripsySendKeyHelp')}
              </p>
              <div className="row gap" style={{ gap: 8 }}>
                <button type="button" className="mini-button is-gold" disabled={!key.trim()} onClick={saveKey}>
                  {t('tripsySendKeySave')}
                </button>
                {editing && (
                  <button type="button" className="mini-button" onClick={() => setEditing(false)}>
                    {t('cancel')}
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="key-line">
              <span>
                {t('tripsySendKey')} <b>{t('tripsySendKeySaved')}</b>
              </span>
              <button type="button" className="mini-button" onClick={() => setEditing(true)}>
                {t('tripsySendKeyChange')}
              </button>
            </div>
          )}
          <p className="warn-line">
            <i className="ti ti-eye" aria-hidden="true"></i>
            <span>{t('tripsySendWarn')}</span>
          </p>
          {tripSend.hasKey && (
            <>
              {errorText && <p className="error-text" style={{ margin: '10px 0 0' }}>{errorText}</p>}
              <div className="row between" style={{ marginTop: 10, gap: 10 }}>
                <span className="row-sub" style={{ margin: 0 }}>
                  {last ? tf(language, 'tripsySendLast', { when }) : t('tripsySendNever')}
                </span>
                <button type="button" className="mini-button" disabled={busy || tripSend.sending} onClick={sendNow}>
                  {busy || tripSend.sending ? t('tripsySending') : t('tripsySendNow')}
                </button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}

// Phone reminders and in-app limit warnings. Opening this screen on the
// iPhone is what asks iOS for notification permission, once.
function RemindersScreen({ onBack, t }) {
  const { rescheduleReminders } = useApp()
  const [settings, setSettings] = useState(null)
  const [permission, setPermission] = useState(null)

  useEffect(() => {
    getReminderSettings().then(setSettings)
    ;(async () => {
      let p = await reminderPermission()
      if (p === 'prompt') p = await askReminderPermission()
      setPermission(p)
      if (p === 'granted') rescheduleReminders()
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function update(changes) {
    setSettings(await setReminderSettings(changes))
    rescheduleReminders()
  }

  if (!settings) return null
  const rows = [
    ['payday', t('remPayday'), t('remPaydaySub')],
    ['bills', t('remBills'), t('remBillsSub')],
    ['nothingLogged', t('remNothing'), t('remNothingSub')],
    ['goals', t('remGoals'), t('remGoalsSub')],
    ['limits', t('remLimits'), t('remLimitsSub')],
    ['hideAmounts', t('remHide'), t('remHideSub')]
  ]
  return (
    <div className="screen">
      <BackButton onBack={onBack} label={t('back')} />
      <p className="section-title" style={{ marginTop: 4 }}>
        {t('reminders')}
      </p>
      {permission === 'denied' && <p className="error-text">{t('remDenied')}</p>}
      {permission === 'unsupported' && <p className="muted" style={{ fontSize: 12, margin: 0 }}>{t('remBrowserOnly')}</p>}
      <div className="stack">
        {rows.map(([key, title, sub]) => (
          <div key={key} className="list-row reminder-row" style={{ alignItems: 'center' }}>
            <span style={{ flex: 1 }}>
              <span className="row-title" style={{ display: 'block' }}>{title}</span>
              <span className="row-sub" style={{ display: 'block', marginTop: 2 }}>{sub}</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={!!settings[key]}
              aria-label={title}
              className={`switch ${settings[key] ? 'is-on' : ''}`}
              onClick={() => update({ [key]: !settings[key] })}
            />
          </div>
        ))}
        <label className="list-row reminder-row" style={{ alignItems: 'center' }}>
          <i className="ti ti-clock" style={{ color: 'var(--ink-2)', fontSize: 18 }} aria-hidden="true"></i>
          <span className="row-title" style={{ flex: 1 }}>{t('remTime')}</span>
          <input
            type="time"
            value={settings.time}
            onChange={(e) => e.target.value && update({ time: e.target.value })}
            style={{ width: 'auto', marginBottom: 0 }}
          />
        </label>
      </div>
    </div>
  )
}

function SecurityScreen({ onBack, t }) {
  const [hasCode, setHasCode] = useState(null)
  // a passcode set before PINs were numbers only can still be typed to change it
  const [legacyCode, setLegacyCode] = useState(false)
  const [storedLength, setStoredLength] = useState(6)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [msg, setMsg] = useState('')
  const [shakeCurrent, setShakeCurrent] = useState(0)
  const [shakeConfirm, setShakeConfirm] = useState(0)
  const [relock, setRelockState] = useState(getRelock)
  const [hasWidgets, setHasWidgets] = useState(false)
  const [widgetsHidden, setWidgetsHidden] = useState(widgetFiguresHidden)
  const { language } = useApp()
  // Face ID: iPhone app only, and only once there's a passcode to fall back on
  const [bio, setBio] = useState({ available: false, kind: 'none' })
  const [faceOn, setFaceOn] = useState(isFaceIdOn())
  const [faceMsg, setFaceMsg] = useState('')

  useEffect(() => {
    getPasscode().then((code) => {
      setHasCode(!!code)
      setLegacyCode(isLegacyCode(code))
      setStoredLength(pinLength(code))
    })
    biometricStatus().then(setBio)
    widgetsAvailable().then(setHasWidgets)
  }, [])

  const bioName = bio.kind === 'touchID' ? 'Touch ID' : bio.kind === 'opticID' ? 'Optic ID' : 'Face ID'
  async function toggleFaceId() {
    setFaceMsg('')
    if (faceOn) {
      setFaceIdOn(false)
      setFaceOn(false)
      return
    }
    // asked once now, so it's known to work before the lock depends on it
    if (await authenticate(t('faceIdReason'))) {
      setFaceIdOn(true)
      setFaceOn(true)
    } else setFaceMsg(tf(language, 'faceIdDidntWork', { name: bioName }))
  }

  async function handleSet() {
    if (hasCode) {
      const stored = await getPasscode()
      if (current !== stored) {
        setMsg(t('incorrectPasscode'))
        haptic.wrong()
        setShakeCurrent((n) => n + 1)
        setTimeout(() => setCurrent(''), WRONG_MS)
        return
      }
    }
    if (!isValidPin(next)) {
      setMsg(t('passcodeTooShort'))
      return
    }
    if (next !== confirm) {
      setMsg(t('passcodesDontMatch'))
      haptic.wrong()
      setShakeConfirm((n) => n + 1)
      setTimeout(() => setConfirm(''), WRONG_MS)
      return
    }
    await setPasscode(next)
    haptic.right()
    setHasCode(true)
    setLegacyCode(false)
    setStoredLength(next.length)
    setCurrent('')
    setNext('')
    setConfirm('')
    setMsg(t('passcodeSet'))
  }

  async function handleRemove() {
    const stored = await getPasscode()
    if (current !== stored) {
      setMsg(t('incorrectPasscode'))
      haptic.wrong()
      setShakeCurrent((n) => n + 1)
      setTimeout(() => setCurrent(''), WRONG_MS)
      return
    }
    await clearPasscode()
    // nothing to fall back on without a passcode, so Face ID goes too
    setFaceIdOn(false)
    setFaceOn(false)
    setHasCode(false)
    setCurrent('')
    setMsg(t('passcodeRemoved'))
  }

  return (
    <div className="screen">
      <BackButton onBack={onBack} label={t('back')} />
      <p className="section-title">{t('security')}</p>
      {hasCode && isNativeApp && bio.available && (
        <div className="card">
          <div className="row between" style={{ gap: 12 }}>
            <div>
              <p className="row-title">{tf(language, 'unlockWith', { name: bioName })}</p>
              <p className="row-sub" style={{ marginTop: 3 }}>
                {tf(language, 'faceIdNote', { name: bioName })}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={faceOn}
              aria-label={tf(language, 'unlockWith', { name: bioName })}
              className={`switch ${faceOn ? 'is-on' : ''}`}
              onClick={toggleFaceId}
            />
          </div>
          {faceMsg && (
            <p className="error-text" role="status" style={{ margin: '10px 0 0' }}>
              {faceMsg}
            </p>
          )}
        </div>
      )}
      <TwoStepCard t={t} />
      {hasWidgets && (
        <div className="card">
          <div className="row between" style={{ gap: 12 }}>
            <div>
              <p className="row-title">{t('widgetHide')}</p>
              <p className="row-sub" style={{ marginTop: 3 }}>{t('widgetHideNote')}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={widgetsHidden}
              aria-label={t('widgetHide')}
              className={`switch ${widgetsHidden ? 'is-on' : ''}`}
              onClick={() => {
                setWidgetFiguresHidden(!widgetsHidden)
                setWidgetsHidden(!widgetsHidden)
              }}
            />
          </div>
        </div>
      )}
      <form
        className="card"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          handleSet()
        }}
      >
        <p className="pin-title">{hasCode ? t('pinTitleChange') : t('pinTitleSet')}</p>
        <p className="pin-sub">
          {t('passcodeNote')}
          {isNativeApp && bio.available ? ` ${tf(language, 'pinNoteFaceId', { name: bioName })}` : ''}
        </p>

        {hasCode && (
          <>
            <label className="field-label">{t('currentPasscode')}</label>
            {legacyCode ? (
              <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} aria-label={t('currentPasscode')} />
            ) : (
              <PinField value={current} onChange={setCurrent} label={t('currentPasscode')} length={storedLength} className="has-gap" shake={shakeCurrent} />
            )}
          </>
        )}

        <label className="field-label">{t('newPasscode')}</label>
        <PinField value={next} onChange={setNext} label={t('newPasscode')} />
        <p className="pin-hint">{t('pinHint')}</p>

        <label className="field-label">{t('confirmPasscode')}</label>
        <PinField value={confirm} onChange={setConfirm} label={t('confirmPasscode')} className="has-gap" onEnter={handleSet} shake={shakeConfirm} />

        {msg && (
          <p className={msg === t('passcodeSet') || msg === t('passcodeRemoved') ? 'ok-text' : 'error-text'} role="status">
            {msg}
          </p>
        )}

        <button type="submit" className="primary-button">
          {hasCode ? t('changePasscode') : t('setPasscode')}
        </button>

        {hasCode && (
          <button
            type="button"
            className="secondary-button"
            style={{ width: '100%', marginTop: 10 }}
            onClick={handleRemove}
          >
            {t('removePasscode')}
          </button>
        )}
      </form>
      {hasCode && (
        <div className="card">
          <p className="row-title">{t('lockAgainTitle')}</p>
          <p className="row-sub" style={{ marginTop: 3 }}>
            {isNativeApp && bio.available && faceOn ? tf(language, 'lockAgainNoteBio', { name: bioName }) : t('lockAgainNote')}
          </p>
          <div className="segmented" role="radiogroup" aria-label={t('lockAgainTitle')} style={{ margin: '12px 0 0' }}>
            {Object.keys(RELOCK_CHOICES).map((key) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={relock === key}
                className={relock === key ? 'segment-active' : ''}
                onClick={() => {
                  setRelock(key)
                  setRelockState(key)
                }}
              >
                {t(key === 'always' ? 'lockAgainAlways' : key === '1m' ? 'lockAgain1m' : 'lockAgain5m')}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// Two step sign in: a code from an authenticator app when signing in to the
// Gild account or resetting the PIN. Only shown while signed in to an account.
// Setting it up asks you to save the key as well as scan the code: the key
// sets the same codes up on a new phone, and Supabase can't show it again.
// Once it's on there can be more than one authenticator (a phone and a
// laptop, say), and a code from any of them works.
function TwoStepCard({ t }) {
  const status = useCloudStatus()
  const { language } = useApp()
  const signedIn = cloud.configured && !['signedOut', 'locked', 'off'].includes(status.state)
  const [list, setList] = useState(null) // null = checking; [] = off
  const [setup, setSetup] = useState(null) // { factorId, qr, secret, another } while adding one
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)
  const [turningOff, setTurningOff] = useState(false)
  const [removing, setRemoving] = useState(null) // { id, number }
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')

  const refresh = () => cloud.authenticators().then(setList)

  useEffect(() => {
    if (!signedIn) return
    let live = true
    cloud
      .authenticators()
      .then((l) => live && setList(l))
      .catch(() => live && setList(null))
    return () => {
      live = false
    }
  }, [signedIn])

  if (!signedIn || list === null) return null
  const on = list.length > 0
  const name = (n) => tf(language, 'authenticatorN', { n })
  const added = (iso) => {
    const d = iso ? new Date(iso) : null
    return d && !isNaN(d) ? tf(language, 'addedOn', { date: d.toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short', year: 'numeric' }) }) : ''
  }

  const run = async (fn) => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (err) {
      setCode('')
      setError(err?.code === 'wrong_code' ? t('wrongCode') : friendlyError(err, t))
    } finally {
      setBusy(false)
    }
  }

  const startSetup = (another) =>
    run(async () => {
      setDone('')
      setSaved(false)
      setCopied(false)
      setSetup({ ...(await cloud.startTwoStep()), another })
    })
  const toggle = () => {
    setDone('')
    if (on) {
      setError('')
      setTurningOff(true)
    } else startSetup(false)
  }
  const cancel = () => {
    if (setup) cloud.cancelTwoStep(setup.factorId)
    setSetup(null)
    setTurningOff(false)
    setRemoving(null)
    setCode('')
    setError('')
  }
  const copyKey = async () => {
    const key = String(setup?.secret || '')
    try {
      await navigator.clipboard.writeText(key)
    } catch {
      // older web views: copy through a hidden field
      const field = document.createElement('textarea')
      field.value = key
      field.setAttribute('readonly', '')
      field.style.position = 'fixed'
      field.style.opacity = '0'
      document.body.appendChild(field)
      field.select()
      document.execCommand('copy')
      field.remove()
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  const confirm = (e) => {
    e?.preventDefault?.()
    if (setup && !saved) return
    if (code.length < CODE_LENGTH) return setError(t('codeTooShort'))
    run(async () => {
      if (setup) {
        await cloud.finishTwoStep(setup.factorId, code)
        setDone(setup.another ? t('authAdded') : t('twoStepNowOn'))
        setSetup(null)
      } else if (removing) {
        await cloud.removeAuthenticator(removing.id, code)
        setDone(t('authRemoved'))
        setRemoving(null)
      } else {
        await cloud.turnOffTwoStep(code)
        setDone(t('twoStepNowOff'))
        setTurningOff(false)
      }
      setCode('')
      await refresh()
    })
  }

  if (setup || turningOff || removing) {
    const title = setup
      ? setup.another
        ? t('addAuthenticator')
        : t('twoStepSetupTitle')
      : removing
        ? tf(language, 'removeAuthTitle', { name: name(removing.number) })
        : t('twoStepOffTitle')
    const button = setup ? (setup.another ? t('addAuthenticator') : t('turnOn')) : removing ? t('removeAuth') : t('turnOff')
    return (
      <form className="card" onSubmit={confirm} noValidate>
        <p className="pin-title">{title}</p>
        {setup ? (
          <>
            <ol className="step-list">
              <li>{t('twoStepStep1')}</li>
              <li>{t('twoStepStep2')}</li>
              <li>{t('twoStepStep3')}</li>
            </ol>
            <img className="twostep-qr" src={safeSvgUrl(setup.qr)} alt="" />
            <p className="pin-sub">{t('twoStepSaveKey')}</p>
            <div className="key-box">
              <span>{groupKey(setup.secret)}</span>
              <button type="button" onClick={copyKey} aria-live="polite">
                {copied ? t('copied') : t('copyKey')}
              </button>
            </div>
            <label className="tick-row">
              <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
              <i className="box ti ti-check" aria-hidden="true"></i>
              <span>{t('keySaved')}</span>
            </label>
          </>
        ) : (
          <p className="pin-sub">{removing ? t('removeAuthSub') : t('twoStepOffSub')}</p>
        )}
        <label className="field-label">{t('authCode')}</label>
        <CodeField value={code} onChange={(v) => { setCode(v); setError('') }} label={t('authCode')} autoFocus={!setup} onEnter={confirm} />
        <p className="pin-hint">{t('authCodeHint')}</p>
        {error && <p className="error-text" role="alert">{error}</p>}
        <button type="submit" className="primary-button" style={{ margin: '0 0 8px' }} disabled={busy || (setup && !saved)}>
          {busy ? t('working') : button}
        </button>
        <button type="button" className="secondary-button" style={{ width: '100%', margin: 0 }} onClick={cancel} disabled={busy}>
          {t('cancel')}
        </button>
      </form>
    )
  }

  return (
    <div className="card">
      <div className="row between" style={{ gap: 12 }}>
        <div>
          <p className="row-title">{t('twoStep')}</p>
          <p className="row-sub" style={{ marginTop: 3 }}>{t('twoStepNote')}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={t('twoStep')}
          className={`switch ${on ? 'is-on' : ''}`}
          onClick={toggle}
          disabled={busy}
        />
      </div>
      {on && (
        <>
          <div style={{ marginTop: 12 }}>
            {list.map((a) => (
              <div className="device-row" key={a.id}>
                <div>
                  {name(a.number)}
                  {added(a.addedAt) && <span>{added(a.addedAt)}</span>}
                </div>
                {list.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setDone('')
                      setError('')
                      setRemoving(a)
                    }}
                  >
                    {t('removeAuth')}
                  </button>
                )}
              </div>
            ))}
          </div>
          <button type="button" className="add-row" onClick={() => startSetup(true)} disabled={busy}>
            <i className="ti ti-plus" aria-hidden="true"></i> {t('addAuthenticator')}
          </button>
        </>
      )}
      {(error || done) && (
        <p className={error ? 'error-text' : 'ok-text'} role="status" style={{ margin: '10px 0 0' }}>
          {error || done}
        </p>
      )}
    </div>
  )
}

// One pay period as a spreadsheet, for the person's own records.
function shiftPeriodKey(key, delta) {
  let [y, m] = key.split('-').map(Number)
  m += delta
  while (m > 12) {
    m -= 12
    y += 1
  }
  while (m < 1) {
    m += 12
    y -= 1
  }
  return `${y}-${String(m).padStart(2, '0')}`
}

function ExportPeriodCard({ t }) {
  const { transactions, categories, accounts, payDay, currency, language } = useApp()
  const nowKey = currentPeriodKey(payDay)
  const [key, setKey] = useState(nowKey)
  const [msg, setMsg] = useState('')
  const count = transactions.filter((tx) => inPeriod(tx.date, key, payDay)).length
  const earliest = transactions.reduce((m, tx) => (tx.date && tx.date < m ? tx.date : m), '9999')

  async function save() {
    setMsg('')
    const { text } = periodCsv({
      transactions,
      categories,
      accounts,
      periodKey: key,
      payDay,
      currencyCode: currency?.code || 'EUR',
      headers: ['csvDate', 'csvDescription', 'csvCategory', 'csvAccount', 'csvIn', 'csvOut', 'csvCurrency', 'csvForeignAmount', 'csvForeignCurrency', 'csvTransfer', 'csvSplit'].map(t),
      yes: t('csvYes')
    })
    const { start, end } = periodIsoBounds(key, payDay)
    const filename = `gild-${start}-to-${end}.csv`
    try {
      if (isNativeApp) await saveBackupFile(filename, text, { share: true })
      else {
        const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
        const a = document.createElement('a')
        a.href = url
        a.download = filename
        a.click()
        URL.revokeObjectURL(url)
      }
    } catch {
      setMsg(t('backupSaveFailed'))
    }
  }

  const prevEnd = periodIsoBounds(shiftPeriodKey(key, -1), payDay).end
  return (
    <div className="card export-card">
      <p className="section-title" style={{ margin: '0 0 4px' }}>
        {t('exportPeriodTitle')}
      </p>
      <p className="muted" style={{ margin: '0 0 12px', fontSize: 12 }}>
        {t('exportPeriodNote')}
      </p>
      <div className="row between export-period">
        <button
          type="button"
          className="mini-button"
          onClick={() => setKey(shiftPeriodKey(key, -1))}
          disabled={earliest > prevEnd}
          aria-label={t('previousMonth')}
        >
          <i className="ti ti-chevron-left" aria-hidden="true"></i>
        </button>
        <div style={{ textAlign: 'center', minWidth: 0 }}>
          <p className="row-title" style={{ margin: 0 }}>
            {periodLabelOf(key, payDay, language)}
          </p>
          <p className="row-sub" style={{ margin: '2px 0 0' }}>
            {tf(language, count === 1 ? 'exportPaymentsOne' : 'exportPayments', { n: count })}
          </p>
        </div>
        <button
          type="button"
          className="mini-button"
          onClick={() => setKey(shiftPeriodKey(key, 1))}
          disabled={key >= nowKey}
          aria-label={t('nextMonth')}
        >
          <i className="ti ti-chevron-right" aria-hidden="true"></i>
        </button>
      </div>
      <button type="button" className="secondary-button" style={{ width: '100%', margin: 0 }} onClick={save} disabled={count === 0}>
        <i className="ti ti-file-spreadsheet" aria-hidden="true"></i> {t('exportSaveSheet')}
      </button>
      {msg && <p className="error-text" style={{ margin: '10px 0 0' }}>{msg}</p>}
    </div>
  )
}

// In the iPhone app a download link does nothing, so the file is saved
// into Gild's folder in the Files app instead (and, for an export, the
// share sheet opens so it can be sent anywhere).
async function downloadJson(data, filename, { share = false } = {}) {
  const text = JSON.stringify(data, null, 2)
  if (isNativeApp) {
    await saveBackupFile(filename, text, { share })
    return
  }
  const blob = new Blob([text], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function DataScreen({ onBack, t }) {
  const { importTransactions, currency, refresh } = useApp()
  const fileRef = useRef(null)
  const importRef = useRef(null)
  const [backupMsg, setBackupMsg] = useState('')
  const [importMsg, setImportMsg] = useState('')
  const [restorePreview, setRestorePreview] = useState(null) // { data, summary }
  const [importPreview, setImportPreview] = useState(null) // { list }

  async function handleExport() {
    const data = await exportBackup()
    try {
      await downloadJson(data, `gild-backup-${new Date().toISOString().slice(0, 10)}.json`, { share: true })
    } catch {
      setBackupMsg(t('backupSaveFailed'))
    }
  }

  async function handleImportFileSelected(e) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const data = JSON.parse(text)
      const summary = summarizeBackup(data)
      setRestorePreview({ data, summary })
      setBackupMsg('')
    } catch {
      setBackupMsg(t('couldNotReadBackup'))
    }
    e.target.value = ''
  }

  async function handleConfirmRestore() {
    if (!restorePreview) return
    // Safety net: always download a backup of what's currently here,
    // right before it gets overwritten, in case the restore turns out
    // to be a mistake.
    const safety = await exportBackup()
    try {
      await downloadJson(safety, `gild-pre-restore-safety-backup-${new Date().toISOString().slice(0, 10)}.json`)
    } catch {
      // No safety copy, no restore: replacing data without one is the
      // mistake this step exists to prevent.
      setRestorePreview(null)
      setBackupMsg(t('backupSaveFailed'))
      return
    }
    await importBackup(restorePreview.data)
    await refresh()
    setRestorePreview(null)
    setBackupMsg(t('backupRestored'))
  }

  async function handleImportFileForTransactions(e) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      // Only rows that can be stored safely (a real date and amount) make it
      // to the preview, so its counts match what gets added.
      const list = cleanImportRows(JSON.parse(text))
      if (!list.length) {
        setImportPreview(null)
        setImportMsg(t('couldNotReadFile'))
        e.target.value = ''
        return
      }
      const withDuplicateFlags = await findImportDuplicates(list)
      setImportPreview({ list: withDuplicateFlags })
      setImportMsg('')
    } catch {
      setImportMsg(t('couldNotReadFile'))
    }
    e.target.value = ''
  }

  async function handleConfirmImport(includeDuplicates) {
    if (!importPreview) return
    const toImport = includeDuplicates
      ? importPreview.list
      : importPreview.list.filter((t) => !t.isDuplicate)
    const count = await importTransactions(toImport)
    setImportPreview(null)
    setImportMsg(`${t('addedTransactions')} ${count}`)
  }

  const duplicateCount = importPreview ? importPreview.list.filter((t) => t.isDuplicate).length : 0

  return (
    <div className="screen">
      <BackButton onBack={onBack} label={t('back')} />

      <p className="section-title">{t('dataAndBackup')}</p>
      <div className="card">
        <p className="muted" style={{ marginTop: 0, marginBottom: 14, fontSize: 13 }}>
          {t('backupNote')}
        </p>
        <div className="row gap">
          <button type="button" className="secondary-button" onClick={handleExport}>
            {t('exportBackup')}
          </button>
          <button type="button" className="secondary-button" onClick={() => fileRef.current?.click()}>
            {t('restoreBackup')}
          </button>
        </div>
        <input type="file" ref={fileRef} onChange={handleImportFileSelected} hidden />
        {backupMsg && <p className="muted" style={{ marginTop: 10, marginBottom: 0, fontSize: 13 }}>{backupMsg}</p>}
      </div>

      {restorePreview && (
        <div className="card">
          <p className="section-title" style={{ marginBottom: 10 }}>
            {t('restorePreviewTitle')}
          </p>
          {restorePreview.summary.valid ? (
            <>
              <ul style={{ margin: '0 0 12px', paddingLeft: 18, fontSize: 13, color: 'var(--text-secondary)' }}>
                <li>{restorePreview.summary.transactions} {t('navActivity').toLowerCase()}</li>
                <li>{restorePreview.summary.categories} {t('categoriesSettings').toLowerCase()}</li>
                <li>{restorePreview.summary.bills} {t('bills').toLowerCase()}</li>
                <li>{restorePreview.summary.balances} {t('accounts').toLowerCase()}</li>
                {restorePreview.summary.currency && <li>{t('currency')}: {restorePreview.summary.currency}</li>}
              </ul>
              {restorePreview.summary.issues.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  {restorePreview.summary.issues.map((issue, i) => (
                    <p key={i} className="error-text" style={{ marginTop: 0 }}>
                      {t(issue)}
                    </p>
                  ))}
                </div>
              )}
              <p className="muted" style={{ fontSize: 12, marginBottom: 14 }}>
                {t('restoreSafetyNote')}
              </p>
              <div className="row gap">
                <button type="button" className="secondary-button" onClick={() => setRestorePreview(null)}>
                  {t('discard')}
                </button>
                <button type="button" className="primary-button" onClick={handleConfirmRestore}>
                  {t('restoreBackup')}
                </button>
              </div>
            </>
          ) : (
            <>
              {restorePreview.summary.issues.map((issue, i) => (
                <p key={i} className="error-text" style={{ marginTop: 0 }}>
                  {t(issue)}
                </p>
              ))}
              <button
                type="button"
                className="secondary-button"
                style={{ width: '100%' }}
                onClick={() => setRestorePreview(null)}
              >
                {t('discard')}
              </button>
            </>
          )}
        </div>
      )}

      <ExportPeriodCard t={t} />

      <p className="section-title">{t('importTransactionsTitle')}</p>
      <div className="card">
        <p className="muted" style={{ marginTop: 0, marginBottom: 14, fontSize: 13 }}>
          {t('importTransactionsNote')}
        </p>
        <button
          type="button"
          className="secondary-button"
          style={{ width: '100%' }}
          onClick={() => importRef.current?.click()}
        >
          {t('importTransactionsTitle')}
        </button>
        <input type="file" ref={importRef} onChange={handleImportFileForTransactions} hidden />
        {importMsg && <p className="muted" style={{ marginTop: 10, marginBottom: 0, fontSize: 13 }}>{importMsg}</p>}
      </div>

      {importPreview && (
        <div className="card">
          <p className="section-title" style={{ marginBottom: 10 }}>
            {importPreview.list.length} {t('importReadyTitle')}
          </p>
          {duplicateCount > 0 ? (
            <>
              <p className="muted" style={{ fontSize: 13, marginBottom: 14 }}>
                {duplicateCount} {t('importDuplicatesNote')}
              </p>
              {/* The safe choice gets the gold and goes first. */}
              <button type="button" className="primary-button" onClick={() => handleConfirmImport(false)}>
                {t('importSkipDuplicates')} ({importPreview.list.length - duplicateCount})
              </button>
              <div className="row gap" style={{ marginTop: 10 }}>
                <button type="button" className="secondary-button" style={{ flex: 1 }} onClick={() => handleConfirmImport(true)}>
                  {t('importAllAnyway')}
                </button>
                <button type="button" className="secondary-button" style={{ flex: 1 }} onClick={() => setImportPreview(null)}>
                  {t('discard')}
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="muted" style={{ fontSize: 13, marginBottom: 14 }}>
                {t('importNoDuplicates')}
              </p>
              <div className="row gap">
                <button type="button" className="secondary-button" onClick={() => setImportPreview(null)}>
                  {t('discard')}
                </button>
                <button type="button" className="primary-button" onClick={() => handleConfirmImport(true)}>
                  {t('importTransactionsTitle')}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function AboutScreen({ onBack, t }) {
  // The history is long, so each release is collapsed to its version and
  // one-line summary; tapping one opens what actually changed in it.
  const [openVersion, setOpenVersion] = useState(changelog[0]?.version || null)
  return (
    <div className="screen">
      <BackButton onBack={onBack} label={t('back')} />
      <p className="section-title">{t('versionHistory')}</p>
      <div className="stack">
        {changelog.map((entry) => {
          const isOpen = openVersion === entry.version
          return (
            <div key={entry.version} className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <button
                type="button"
                onClick={() => setOpenVersion(isOpen ? null : entry.version)}
                aria-expanded={isOpen}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 12,
                  background: 'none',
                  border: 'none',
                  color: 'inherit',
                  textAlign: 'left',
                  padding: '16px 18px',
                  cursor: 'pointer'
                }}
              >
                <span>
                  <span style={{ display: 'block', fontSize: 14, fontWeight: 700, color: 'var(--ink)' }}>
                    v{entry.version}
                  </span>
                  <span style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {entry.summary}
                  </span>
                </span>
                <span className="row gap" style={{ gap: 8, flexShrink: 0, paddingTop: 2 }}>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                    {entry.changes.length}
                  </span>
                  <i
                    className={`ti ${isOpen ? 'ti-chevron-up' : 'ti-chevron-down'}`}
                    style={{ color: 'var(--text-secondary)', fontSize: 16 }}
                    aria-hidden="true"
                  ></i>
                </span>
              </button>
              {isOpen && (
                <ul style={{ margin: 0, padding: '0 18px 16px 34px' }}>
                  {entry.changes.map((c, i) => (
                    <li key={i} style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>
                      {c}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function SubScreenSwipeWrapper({ onBack, children }) {
  const startRef = { current: null }
  function onTouchStart(e) {
    const t = e.touches[0]
    if (t.clientX <= 24) startRef.current = { x: t.clientX, y: t.clientY }
  }
  function onTouchEnd(e) {
    if (!startRef.current) return
    const t = e.changedTouches[0]
    const dx = t.clientX - startRef.current.x
    const dy = t.clientY - startRef.current.y
    startRef.current = null
    if (dx > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      e.stopPropagation()
      onBack()
    }
  }
  return (
    <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {children}
    </div>
  )
}

export default function Settings({ initialView }) {
  const { t } = useApp()
  const [view, setView] = useState(initialView || 'menu')
  // A page opens at its top (it used to keep the list's scroll and open
  // past its own Back button); back on the list, you're where you were.
  const menuScroll = useRef(0)
  const firstView = useRef(true)
  useLayoutEffect(() => {
    if (firstView.current) {
      firstView.current = false
      return
    }
    window.scrollTo({ top: view === 'menu' ? menuScroll.current : 0, left: 0, behavior: 'instant' })
  }, [view])
  const back = () => {
    setView('menu')
    closeSubView()
  }
  const open = (next) => {
    menuScroll.current = window.scrollY
    setView(next)
    openSubView(() => setView('menu'))
  }
  useEffect(() => forgetSubView, [])

  if (view === 'cloud')
    return (
      <SubScreenSwipeWrapper onBack={back}>
        <CloudScreen onBack={back} t={t} />
      </SubScreenSwipeWrapper>
    )
  if (view === 'currency')
    return (
      <SubScreenSwipeWrapper onBack={back}>
        <CurrencyScreen onBack={back} t={t} />
      </SubScreenSwipeWrapper>
    )
  if (view === 'payday')
    return (
      <SubScreenSwipeWrapper onBack={back}>
        <PayDayScreen onBack={back} t={t} />
      </SubScreenSwipeWrapper>
    )
  if (view === 'cash')
    return (
      <SubScreenSwipeWrapper onBack={back}>
        <CashScreen onBack={back} t={t} />
      </SubScreenSwipeWrapper>
    )
  if (view === 'language')
    return (
      <SubScreenSwipeWrapper onBack={back}>
        <LanguageScreen onBack={back} t={t} />
      </SubScreenSwipeWrapper>
    )
  if (view === 'categories')
    return (
      <SubScreenSwipeWrapper onBack={back}>
        <CategoriesScreen onBack={back} t={t} />
      </SubScreenSwipeWrapper>
    )
  if (view === 'rules')
    return (
      <SubScreenSwipeWrapper onBack={back}>
        <ShopRulesScreen onBack={back} t={t} />
      </SubScreenSwipeWrapper>
    )
  if (view === 'applepay')
    return (
      <SubScreenSwipeWrapper onBack={back}>
        <ApplePayScreen onBack={back} t={t} />
      </SubScreenSwipeWrapper>
    )
  if (view === 'tripsy')
    return (
      <SubScreenSwipeWrapper onBack={back}>
        <TripsyScreen onBack={back} t={t} />
      </SubScreenSwipeWrapper>
    )
  if (view === 'reminders')
    return (
      <SubScreenSwipeWrapper onBack={back}>
        <RemindersScreen onBack={back} t={t} />
      </SubScreenSwipeWrapper>
    )
  if (view === 'security')
    return (
      <SubScreenSwipeWrapper onBack={back}>
        <SecurityScreen onBack={back} t={t} />
      </SubScreenSwipeWrapper>
    )
  if (view === 'data')
    return (
      <SubScreenSwipeWrapper onBack={back}>
        <DataScreen onBack={back} t={t} />
      </SubScreenSwipeWrapper>
    )
  if (view === 'about')
    return (
      <SubScreenSwipeWrapper onBack={back}>
        <AboutScreen onBack={back} t={t} />
      </SubScreenSwipeWrapper>
    )

  return <MenuScreen onOpen={open} t={t} />
}
