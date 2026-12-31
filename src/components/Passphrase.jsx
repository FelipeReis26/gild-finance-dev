import { useState } from 'react'
import { passphraseProblem } from '../cloud/crypto.js'
import { cloud } from '../cloud/index.js'
import { ask } from './Ask.jsx'
import PinField, { WRONG_MS } from './PinField.jsx'
import { getPasscode } from '../db.js'
import { pinLength } from '../pin.js'
import { authenticate, isFaceIdOn } from '../biometric.js'
import { haptic } from '../haptics.js'
import { friendlyError } from '../screens/CloudSignIn.jsx'

// The vault passphrase form (2.10 board, items 1, 2 and 4): typed twice, at
// least 12 characters, and on a new account not the password just typed.
// onSet gets the passphrase and may throw; its message is shown.
export function PassphraseForm({ t, title, sub, step, password, onSet, onCancel, submitLabel, busyLabel }) {
  const [one, setOne] = useState('')
  const [two, setTwo] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (busy) return
    const problem = passphraseProblem(one, two, password)
    if (problem) return setError(t(problem))
    setBusy(true)
    setError('')
    try {
      await onSet(one)
    } catch (err) {
      setError(String(err?.message || err))
      setBusy(false)
    }
  }

  return (
    <form className="card" onSubmit={submit} noValidate>
      {step && <p className="muted" style={{ textAlign: 'center', fontSize: 12, margin: '0 0 10px' }}>{step}</p>}
      <p className="row-title" style={{ fontSize: 16 }}>{title}</p>
      <p className="row-sub" style={{ margin: '4px 0 16px' }}>{sub}</p>
      <label className="field-label" htmlFor="vault-pass-1">{t('passphrase')}</label>
      <input id="vault-pass-1" type="password" autoComplete="new-password" value={one} onChange={(e) => { setOne(e.target.value); setError('') }} autoFocus />
      <label className="field-label" htmlFor="vault-pass-2">{t('passphraseAgain')}</label>
      <input id="vault-pass-2" type="password" autoComplete="new-password" value={two} onChange={(e) => { setTwo(e.target.value); setError('') }} />
      <p className="cloud-small" style={{ margin: '-6px 0 14px' }}>{t('passphraseHint')}</p>
      {error && <p className="error-text" role="alert" style={{ margin: '-4px 0 12px' }}>{error}</p>}
      {onCancel ? (
        <div className="btn-pair">
          <button type="button" className="secondary-button" onClick={onCancel} disabled={busy}>{t('cancel')}</button>
          <button type="submit" className="primary-button" disabled={busy}>{busy ? busyLabel || t('working') : submitLabel || t('setPassphrase')}</button>
        </div>
      ) : (
        <button type="submit" className="primary-button" disabled={busy}>{busy ? busyLabel || t('working') : submitLabel || t('setPassphrase')}</button>
      )}
      <p className="cloud-small" style={{ margin: '12px 0 0' }}>{t('passphraseNote')}</p>
    </form>
  )
}

// The recovery key, shown once right after it's made (2.10 board, item 5 B).
export function RecoveryKeyCard({ t, text, onSaved }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // the key is on screen to write down either way
    }
  }
  const lines = String(text).split(' ')
  return (
    <div className="card">
      <p className="row-title" style={{ fontSize: 16 }}>{t('recoveryTitle')}</p>
      <p className="row-sub" style={{ margin: '4px 0 12px' }}>{t('recoverySub')}</p>
      <p className="recovery-key" aria-label={t('recoveryKey')}>
        {lines.slice(0, 4).join(' ')}
        <br />
        {lines.slice(4).join(' ')}
      </p>
      <button type="button" className="secondary-button cloud-full" style={{ margin: '0 0 10px' }} onClick={copy}>
        <i className={`ti ${copied ? 'ti-check' : 'ti-copy'}`} style={{ marginRight: 6 }} aria-hidden="true"></i>
        {copied ? t('copied') : t('copyButton')}
      </button>
      <button type="button" className="primary-button" onClick={onSaved}>{t('savedIt')}</button>
    </div>
  )
}

// The vault passphrase in Account and sync (2.10 board, items 1, 4 and 5 B).
// Setting it the first time needs nothing more, because this device is
// already unlocked. Changing it, or making a new recovery key, asks for the
// PIN (or Face ID) first, never the old passphrase, so a signed-in phone can
// always fix a forgotten one. A device with no PIN has nothing more to ask.
export function PassphraseSection({ t, status, startOpen = false, onFinished }) {
  const firstTime = status.passphraseSet === false
  const [step, setStep] = useState(startOpen && firstTime ? 'form' : 'idle')
  const [what, setWhat] = useState(startOpen && firstTime ? 'change' : '')
  const [pin, setPin] = useState('')
  const [pinLen, setPinLen] = useState(6)
  const [shake, setShake] = useState(0)
  const [keyText, setKeyText] = useState('')
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')

  // Once a PIN or Face ID says it's them, go on to what they asked for.
  async function proceed(next) {
    if (next === 'newKey') {
      try {
        setKeyText(await cloud.newRecoveryKey())
        setStep('key')
      } catch (err) {
        setError(friendlyError(err, t))
        setStep('idle')
      }
      return
    }
    setStep('form')
  }

  async function begin(next) {
    setMsg('')
    setError('')
    setWhat(next)
    if (next === 'newKey' && !(await ask({ text: t('newRecoveryKeyConfirm'), ok: t('newRecoveryKey') }))) return
    if (firstTime) return proceed(next)
    const stored = await getPasscode()
    if (!stored) return proceed(next)
    if (isFaceIdOn() && (await authenticate(t('faceIdReason')))) return proceed(next)
    setPinLen(pinLength(stored))
    setPin('')
    setStep('pin')
  }

  async function checkPin() {
    const stored = await getPasscode()
    if (pin !== stored) {
      haptic.wrong()
      setError(t('incorrectPasscode'))
      setShake((n) => n + 1)
      setTimeout(() => setPin(''), WRONG_MS)
      return
    }
    setError('')
    proceed(what)
  }

  function finish(text) {
    setStep('idle')
    setWhat('')
    setMsg(text)
    onFinished?.()
  }

  if (step === 'pin')
    return (
      <div className="card">
        <p className="row-title" style={{ fontSize: 16, marginBottom: 12 }}>{t('pinFirst')}</p>
        <PinField value={pin} onChange={(v) => { setPin(v); setError('') }} label={t('enterPasscode')} length={pinLen} autoFocus onEnter={checkPin} shake={shake} />
        {error && <p className="error-text" role="alert" style={{ margin: '8px 0 0' }}>{error}</p>}
        <div className="btn-pair" style={{ marginTop: 14 }}>
          <button type="button" className="secondary-button" onClick={() => { setStep('idle'); setError('') }}>{t('cancel')}</button>
          <button type="button" className="primary-button" onClick={checkPin} disabled={pin.length < pinLen}>{t('continueButton')}</button>
        </div>
      </div>
    )

  if (step === 'form')
    return (
      <PassphraseForm
        t={t}
        title={firstTime ? t('passphraseFormTitle') : t('changePassphrase')}
        sub={firstTime ? t('passphraseNewSub') : t('passphraseIndependent')}
        onCancel={() => setStep('idle')}
        onSet={async (p) => {
          try {
            const res = await cloud.setPassphrase(p)
            if (res.recoveryKey) {
              setKeyText(res.recoveryKey)
              setMsg(firstTime ? t('passphraseSet') : t('passphraseChanged'))
              setStep('key')
            } else finish(firstTime ? t('passphraseSet') : t('passphraseChanged'))
          } catch (err) {
            throw new Error(friendlyError(err, t))
          }
        }}
      />
    )

  if (step === 'key')
    return <RecoveryKeyCard t={t} text={keyText} onSaved={() => { setKeyText(''); finish(msg) }} />

  return (
    <>
      {msg && <p className="row-sub" role="status" style={{ margin: '0 4px', color: 'var(--credit)' }}>{msg}</p>}
      {error && <p className="error-text" role="alert" style={{ margin: '0 4px' }}>{error}</p>}
      {firstTime ? (
        <button type="button" className="secondary-button cloud-full" onClick={() => begin('change')}>{t('setPassphrase')}</button>
      ) : status.passphraseSet ? (
        <>
          <button type="button" className="secondary-button cloud-full" onClick={() => begin('change')}>{t('changePassphrase')}</button>
          <button type="button" className="secondary-button cloud-full" onClick={() => begin('newKey')}>{t('newRecoveryKey')}</button>
          <p className="cloud-small" style={{ padding: '0 6px' }}>{t('passphraseIndependent')}</p>
        </>
      ) : null}
    </>
  )
}
