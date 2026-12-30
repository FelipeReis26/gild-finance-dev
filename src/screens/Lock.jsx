import { useEffect, useRef, useState } from 'react'
import { getPasscode, setPasscode, getLanguage } from '../db.js'
import { t as translate, tf } from '../i18n.js'
import { authenticate, isFaceIdOn, biometricStatus } from '../biometric.js'
import { cloud } from '../cloud/index.js'
import { friendlyError } from './CloudSignIn.jsx'
import { saveDeviceDataNow } from '../deviceStore.js'
import PinField, { WRONG_MS } from '../components/PinField.jsx'
import CodeField from '../components/CodeField.jsx'
import { isLegacyCode, isValidPin, pinLength, CODE_LENGTH, resetWaitLeft, afterWrongTry, afterWrongPin, lockWaitLeft, formatWait } from '../pin.js'
import { readLockTries, saveLockTries } from '../lockPrefs.js'
import { haptic } from '../haptics.js'
import { useEdgeSwipeBack } from '../useSwipe.js'
import { clearWidgets } from '../widgets.js'

// Wrong tries at Forgot PIN, kept on this device only (not synced).
const TRIES_KEY = 'ft_pin_reset_tries'
const readTries = () => {
  try {
    return JSON.parse(localStorage.getItem(TRIES_KEY) || 'null')
  } catch {
    return null
  }
}

export default function Lock({ onUnlock: openApp }) {
  const [code, setCode] = useState('')
  // wrong PINs here: after 5, a wait (see afterWrongPin in pin.js)
  const [tries, setTries] = useState(readLockTries)
  const [now, setNow] = useState(Date.now())
  const [shake, setShake] = useState(0)
  const clearing = useRef(null)
  const [error, setError] = useState('')
  const [lang, setLang] = useState('en')
  // null until loaded; a code with letters in it (set before PINs were numbers only) keeps a plain field
  const [stored, setStored] = useState(null)
  // pin | check | new | noAccount | clearSure
  const [step, setStep] = useState('pin')
  // Forgot PIN: a swipe from the left edge does what its Back or Cancel
  // button does. ForgotPin sets this to null where there's no such button
  // (the new PIN step) and while it's checking the password.
  const forgotBack = useRef(null)
  const edgeSwipe = useEdgeSwipeBack(() => step !== 'pin' && forgotBack.current?.())
  const faceId = isFaceIdOn()
  // the phone's own name for it: Touch ID phones shouldn't read Face ID
  const [bioKind, setBioKind] = useState('faceID')
  useEffect(() => {
    if (faceId) biometricStatus().then((b) => b.kind !== 'none' && setBioKind(b.kind))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const bioName = bioKind === 'touchID' ? 'Touch ID' : bioKind === 'opticID' ? 'Optic ID' : 'Face ID'
  const bioIcon = bioKind === 'touchID' ? 'ti-fingerprint' : 'ti-face-id'
  const asking = useRef(false)

  const t = (key) => translate(lang, key)
  const waitLeft = lockWaitLeft(tries, now)

  // the countdown ticks while there's a wait
  useEffect(() => {
    if (!lockWaitLeft(tries)) return
    const id = setInterval(() => {
      setNow(Date.now())
      if (!lockWaitLeft(tries)) clearInterval(id)
    }, 1000)
    return () => clearInterval(id)
  }, [tries])
  useEffect(() => () => clearTimeout(clearing.current), [])

  // any way in (the PIN, Face ID or Forgot PIN) clears the wrong PIN count
  function onUnlock() {
    saveLockTries(null)
    openApp()
  }

  function wrongPin() {
    const next = afterWrongPin(tries)
    saveLockTries(next)
    setTries(next)
    setNow(Date.now())
    const waiting = lockWaitLeft(next) > 0
    if (waiting) haptic.firm()
    else haptic.wrong()
    setError(waiting ? '' : t('incorrectPasscode'))
    setShake((n) => n + 1)
    // the dots stay coral while the row shakes, then clear
    clearTimeout(clearing.current)
    clearing.current = setTimeout(() => setCode(''), WRONG_MS)
  }

  async function tryFaceId(language) {
    if (!faceId || asking.current) return
    asking.current = true
    const ok = await authenticate(translate(language || lang, 'faceIdReason'))
    asking.current = false
    if (ok) onUnlock()
  }

  useEffect(() => {
    getPasscode().then((c) => setStored(c || ''))
    getLanguage().then((l) => {
      setLang(l)
      // Face ID straight away; cancelling leaves the PIN screen
      tryFaceId(l)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleUnlock(value = code) {
    if (lockWaitLeft(readLockTries())) return
    const saved = await getPasscode()
    // Unlock with only part of a PIN typed isn't a wrong try (it used to
    // count towards the wait). It says how many numbers it needs.
    if (saved && !isLegacyCode(saved) && value.length < saved.length) {
      setError(tf(lang, 'pinEnterAll', { n: saved.length }))
      return
    }
    if (value === saved) {
      haptic.right()
      onUnlock()
    } else wrongPin()
  }

  const legacy = isLegacyCode(stored)

  function typePin(value) {
    if (waitLeft) return
    setCode(value)
    setError('')
    // the right PIN opens straight away, no need to tap Unlock; a wrong one
    // as long as the PIN shakes and clears
    if (stored && value.length === stored.length) {
      if (value === stored) {
        haptic.right()
        onUnlock()
      } else wrongPin()
    }
  }

  const waitText = () => {
    const [before, after = ''] = translate(lang, 'lockWait').split('{time}')
    return (
      <p className="lock-wait" role="status">
        {before}
        <b>{formatWait(waitLeft)}</b>
        {after}
      </p>
    )
  }

  const shell = (children) => (
    <div className="app-shell" {...(step !== 'pin' ? edgeSwipe : null)}>
      <main className="app-main" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: '100vh' }}>
        <div className="card">{children}</div>
      </main>
    </div>
  )

  if (step !== 'pin')
    return shell(
      <ForgotPin
        step={step}
        setStep={setStep}
        lang={lang}
        t={t}
        onBack={() => {
          setStep('pin')
          setError('')
          setCode('')
        }}
        onDone={onUnlock}
        backRef={forgotBack}
      />
    )

  return shell(
    <>
      {faceId && (
        <div className="faceid-glyph" aria-hidden="true">
          <i className={`ti ${bioIcon}`}></i>
        </div>
      )}
      <p className="section-title" style={{ textAlign: 'center', marginBottom: 16 }}>
        {t('enterPasscode')}
      </p>
      {legacy ? (
        <input
          type="password"
          autoFocus={!faceId}
          disabled={waitLeft > 0}
          value={code}
          aria-label={t('enterPasscode')}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleUnlock()
          }}
          style={{ textAlign: 'center', fontSize: 22, letterSpacing: 4 }}
        />
      ) : (
        <PinField
          value={code}
          onChange={typePin}
          label={t('enterPasscode')}
          length={pinLength(stored)}
          autoFocus={!faceId}
          onEnter={() => handleUnlock()}
          className="lock-pin"
          shake={shake}
          disabled={waitLeft > 0}
        />
      )}
      {waitLeft > 0 ? waitText() : error && <p className="error-text" role="alert" style={{ textAlign: 'center' }}>{error}</p>}
      <button type="button" className="primary-button" onClick={() => handleUnlock()} disabled={waitLeft > 0}>
        {t('unlock')}
      </button>
      {faceId && (
        <button type="button" className="secondary-button lock-faceid" onClick={() => tryFaceId()}>
          <i className={`ti ${bioIcon}`} aria-hidden="true"></i> {tf(lang, 'useFaceId', { name: bioName })}
        </button>
      )}
      <button type="button" className="forgot-link" onClick={() => setStep('check')}>
        {t('forgotPin')}
      </button>
    </>
  )
}

// Forgot PIN: sign in to the Gild account this device uses (password, and the
// authenticator code with two step sign in), then pick a new PIN. Without an
// account there's nothing to check against, so the only way is a fresh start.
function ForgotPin({ step, setStep, lang, t, onBack, onDone, backRef }) {
  const [info, setInfo] = useState(undefined) // undefined = looking, null = no account
  const [password, setPassword] = useState('')
  const [authCode, setAuthCode] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    cloud
      .pinResetInfo()
      .catch(() => null)
      .then((i) => {
        if (!live) return
        setInfo(i)
        if (!i) setStep('noAccount')
      })
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const waitMessage = () => {
    const left = resetWaitLeft(readTries())
    return left ? tf(lang, 'tooManyTries', { min: Math.max(1, Math.ceil(left / 60000)) }) : ''
  }

  async function check(e) {
    e?.preventDefault?.()
    if (busy) return
    const wait = waitMessage()
    if (wait) return setError(wait)
    if (info?.twoStep && authCode.length < CODE_LENGTH) return setError(t('codeTooShort'))
    setBusy(true)
    setError('')
    try {
      await cloud.checkForPinReset(password, authCode)
      localStorage.removeItem(TRIES_KEY)
      setStep('new')
    } catch (err) {
      const wrong = err?.code === 'wrong_code' || /invalid login credentials/i.test(String(err?.message || ''))
      if (wrong) localStorage.setItem(TRIES_KEY, JSON.stringify(afterWrongTry(readTries())))
      setAuthCode('')
      setError(waitMessage() || (err?.code === 'wrong_code' ? t('wrongCode') : friendlyError(err, t)))
    } finally {
      setBusy(false)
    }
  }

  async function savePin(e) {
    e?.preventDefault?.()
    if (!isValidPin(next)) return setError(t('passcodeTooShort'))
    if (next !== confirm) return setError(t('passcodesDontMatch'))
    await setPasscode(next)
    onDone()
  }

  async function clearDevice() {
    for (const k of Object.keys(localStorage)) if (k.startsWith('ft_')) localStorage.removeItem(k)
    clearWidgets()
    await saveDeviceDataNow()
    window.location.reload()
  }

  // what the edge swipe does on this step (see Lock)
  if (backRef) backRef.current = step === 'new' || busy ? null : onBack

  const errorLine = error && (
    <p className="error-text" role="alert">
      {error}
    </p>
  )

  if (step === 'noAccount' || step === 'clearSure')
    return (
      <>
        <p className="pin-title">{t('resetPinTitle')}</p>
        <p className="pin-sub">{step === 'clearSure' ? t('clearDeviceSure') : t('resetNoAccount')}</p>
        {step === 'clearSure' ? (
          <>
            {/* Cancel takes the spot the first button was in, so a quick double tap can't clear the device */}
            <button type="button" className="secondary-button" style={{ width: '100%', margin: '0 0 8px' }} onClick={onBack}>
              {t('cancel')}
            </button>
            <button type="button" className="secondary-button dialog-danger" style={{ width: '100%', margin: 0 }} onClick={clearDevice}>
              {t('clearDeviceYes')}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="secondary-button dialog-danger" style={{ width: '100%', margin: '0 0 8px' }} onClick={() => setStep('clearSure')}>
              {t('clearDevice')}
            </button>
            <button type="button" className="secondary-button" style={{ width: '100%', margin: 0 }} onClick={onBack}>
              {t('back')}
            </button>
          </>
        )}
      </>
    )

  if (step === 'new')
    return (
      <form onSubmit={savePin} noValidate>
        <p className="pin-title">{t('newPinTitle')}</p>
        <p className="pin-sub">{t('newPinSub')}</p>
        <label className="field-label">{t('newPasscode')}</label>
        <PinField value={next} onChange={(v) => { setNext(v); setError('') }} label={t('newPasscode')} autoFocus />
        <p className="pin-hint">{t('pinHint')}</p>
        <label className="field-label">{t('confirmPasscode')}</label>
        <PinField value={confirm} onChange={(v) => { setConfirm(v); setError('') }} label={t('confirmPasscode')} className="has-gap" onEnter={savePin} />
        {errorLine}
        <button type="submit" className="primary-button" style={{ margin: 0 }}>
          {t('setPinOpen')}
        </button>
      </form>
    )

  return (
    <form onSubmit={check} noValidate>
      <p className="pin-title">{t('resetPinTitle')}</p>
      <p className="pin-sub">{t('resetPinSub')}</p>
      {info === undefined ? (
        <p className="muted" style={{ fontSize: 13 }}>{t('working')}</p>
      ) : (
        <>
          <div className="reset-acct">
            <i className="ti ti-user-circle" aria-hidden="true"></i>
            <div>
              {info.email}
              <span>{t('signedInHere')}</span>
            </div>
          </div>
          <label className="field-label" htmlFor="reset-password">{t('password')}</label>
          <input
            id="reset-password"
            type="password"
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              setError('')
            }}
          />
          {info.twoStep ? (
            <>
              <label className="field-label">{t('authCode')}</label>
              <CodeField value={authCode} onChange={(v) => { setAuthCode(v); setError('') }} label={t('authCode')} onEnter={check} />
              <p className="pin-hint">{t('authCodeHint')}</p>
            </>
          ) : (
            <p className="pin-hint">{t('resetNoTwoStep')}</p>
          )}
          {errorLine}
          <button type="submit" className="primary-button" style={{ margin: '0 0 8px' }} disabled={busy || !password}>
            {busy ? t('working') : t('continueButton')}
          </button>
        </>
      )}
      <button type="button" className="secondary-button" style={{ width: '100%', margin: 0 }} onClick={onBack} disabled={busy}>
        {t('back')}
      </button>
    </form>
  )
}
