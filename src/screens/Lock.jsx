import { useEffect, useRef, useState } from 'react'
import { getPasscode, setPasscode, getLanguage } from '../db.js'
import { t as translate, tf } from '../i18n.js'
import { authenticate, isFaceIdOn } from '../biometric.js'
import { cloud } from '../cloud/index.js'
import { friendlyError } from './CloudSignIn.jsx'
import { saveDeviceDataNow } from '../deviceStore.js'
import PinField from '../components/PinField.jsx'
import CodeField from '../components/CodeField.jsx'
import { isLegacyCode, isValidPin, pinLength, CODE_LENGTH, resetWaitLeft, afterWrongTry } from '../pin.js'

// Wrong tries at Forgot PIN, kept on this device only (not synced).
const TRIES_KEY = 'ft_pin_reset_tries'
const readTries = () => {
  try {
    return JSON.parse(localStorage.getItem(TRIES_KEY) || 'null')
  } catch {
    return null
  }
}

export default function Lock({ onUnlock }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [lang, setLang] = useState('en')
  // null until loaded; a code with letters in it (set before PINs were numbers only) keeps a plain field
  const [stored, setStored] = useState(null)
  // pin | check | new | noAccount | clearSure
  const [step, setStep] = useState('pin')
  const faceId = isFaceIdOn()
  const asking = useRef(false)

  const t = (key) => translate(lang, key)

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
    const saved = await getPasscode()
    if (value === saved) {
      onUnlock()
    } else {
      setError(t('incorrectPasscode'))
      setCode('')
    }
  }

  const legacy = isLegacyCode(stored)

  function typePin(value) {
    setCode(value)
    setError('')
    // the right PIN opens straight away, no need to tap Unlock
    if (stored && value.length === stored.length && value === stored) onUnlock()
  }

  const shell = (children) => (
    <div className="app-shell">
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
      />
    )

  return shell(
    <>
      {faceId && (
        <div className="faceid-glyph" aria-hidden="true">
          <i className="ti ti-face-id"></i>
        </div>
      )}
      <p className="section-title" style={{ textAlign: 'center', marginBottom: 16 }}>
        {t('enterPasscode')}
      </p>
      {legacy ? (
        <input
          type="password"
          autoFocus={!faceId}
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
        />
      )}
      {error && <p className="error-text" style={{ textAlign: 'center' }}>{error}</p>}
      <button type="button" className="primary-button" onClick={() => handleUnlock()}>
        {t('unlock')}
      </button>
      {faceId && (
        <button type="button" className="secondary-button lock-faceid" onClick={() => tryFaceId()}>
          <i className="ti ti-face-id" aria-hidden="true"></i> {t('useFaceId')}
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
function ForgotPin({ step, setStep, lang, t, onBack, onDone }) {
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
    await saveDeviceDataNow()
    window.location.reload()
  }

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
