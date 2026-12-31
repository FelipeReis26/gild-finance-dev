import { useEffect, useState } from 'react'
import { cloud } from '../cloud/index.js'
import { isNativeApp } from '../deviceStore.js'
import { t as translate, tf } from '../i18n.js'
import CodeField from '../components/CodeField.jsx'
import { CODE_LENGTH } from '../pin.js'
import { PassphraseForm, RecoveryKeyCard } from '../components/Passphrase.jsx'

// Sign in, create an account, reset a password, and the questions that come
// right after signing in (upload this device's data, keep which copy, lock
// again after a reset). Renders before the rest of the app on the website,
// and inside Settings → Account and sync on the phone. Reads only
// localStorage and i18n, so it works before App and AppContext exist.
const lang = () => {
  try {
    return JSON.parse(localStorage.getItem('ft_language') || '"en"') || 'en'
  } catch {
    return 'en'
  }
}
const count = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(v) ? v.length : 0
  } catch {
    return 0
  }
}
const fmt = (n) => Number(n).toLocaleString()

// Supabase and the browser report problems in their own words; say them in Gild's.
// Set just before the website reloads after Delete my account, so the sign in
// screen can say it worked.
export const DELETED_KEY = 'gild_account_deleted'
const readDeleted = () => {
  try {
    return sessionStorage.getItem(DELETED_KEY) === '1'
  } catch {
    return false
  }
}

export function friendlyError(err, t) {
  if (err?.code === 'wrong_passphrase') return t('wrongPassphrase')
  if (err?.code === 'wrong_recovery') return t('wrongRecovery')
  const msg = String(err?.message || err || '')
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg)) return t('errCantReach')
  if (/invalid login credentials/i.test(msg)) return t('errWrongLogin')
  if (/email not confirmed/i.test(msg)) return t('errNotConfirmed')
  if (/already registered|already been registered/i.test(msg)) return t('errAlreadyRegistered')
  if (/rate limit|too many/i.test(msg)) return t('errTooMany')
  // Gild's own messages (already in the person's language) come through as is.
  if (typeof err === 'string') return msg
  if (err instanceof Error && err.name === 'Error' && !err.status && !err.code && !/^(not removable|unsynced)$/.test(msg)) return msg
  if (/should be at least|weak password|password is too/i.test(msg)) return t('passwordHint')
  if (/different from the old|same password/i.test(msg)) return t('errSamePassword')
  if (/expired|invalid.*(token|link)/i.test(msg)) return t('errLinkExpired')
  // anything else would be the server's own English, so say it plainly
  return t('errGeneric')
}

export default function CloudSignIn({ onDone, inline = false }) {
  const language = lang()
  const t = (k) => translate(language, k)
  const [mode, setMode] = useState(cloud.status.recovery ? 'newPassword' : 'signin')
  const [email, setEmail] = useState(cloud.status.email || '')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [counts, setCounts] = useState(null)
  const [authCode, setAuthCode] = useState('')
  // the passphrase on a new device, the recovery key typed in, and the one just made
  const [secret, setSecret] = useState('')
  const [keyText, setKeyText] = useState('')
  const [pendingRes, setPendingRes] = useState(null)
  // The emailed reset link signs in for one purpose: choosing a new password.
  useEffect(() => cloud.subscribe((s) => s.recovery && setMode('newPassword')), [])
  const [deleted] = useState(readDeleted)
  useEffect(() => {
    try {
      sessionStorage.removeItem(DELETED_KEY)
    } catch {
      // private mode: nothing was kept
    }
  }, [])

  const act = (fn) => async (e) => {
    e?.preventDefault?.()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (err) {
      setError(friendlyError(err, t))
    } finally {
      setBusy(false)
    }
  }

  const afterSignIn = (res) => {
    if (res.next === 'done') return onDone?.()
    if (res.next === 'code') {
      setAuthCode('')
      return setMode('code')
    }
    if (res.next === 'newPassphrase' || res.next === 'unlock' || res.next === 'afterRecovery') {
      setSecret('')
      return setMode(res.next)
    }
    setCounts(res)
    setMode(res.next === 'relock' && !res.localCount ? 'relockNoData' : res.next)
  }

  const signIn = act(async () => afterSignIn(await cloud.signIn(email.trim(), password)))
  const sendCode = act(async () => {
    if (authCode.length < CODE_LENGTH) throw new Error(t('codeTooShort'))
    try {
      afterSignIn(await cloud.finishSignIn(password, authCode))
    } catch (err) {
      setAuthCode('')
      throw err?.code === 'wrong_code' ? new Error(t('wrongCode')) : err
    }
  })
  const signUp = act(async () => {
    if (password.length < 8) throw new Error(t('passwordHint'))
    const res = await cloud.signUp(email.trim(), password)
    if (res.confirmEmail) setMode('confirm')
    else afterSignIn(res)
  })
  const sendReset = act(async () => {
    await cloud.sendPasswordReset(email.trim())
    setMode('resetSent')
  })
  const saveNew = act(async () => {
    if (password.length < 8) throw new Error(t('passwordHint'))
    await cloud.setNewPassword(password)
    setMode('newPasswordDone')
  })
  const upload = act(async () => {
    await cloud.uploadThisDevice()
    onDone?.()
  })
  const keepAccount = act(async () => {
    await cloud.useAccountData()
    onDone?.()
  })
  const relock = act(async () => {
    await cloud.relockWithThisDevice(password)
    onDone?.()
  })

  const unlock = act(async () => afterSignIn(await cloud.unlock(secret)))
  const useRecovery = act(async () => afterSignIn(await cloud.unlockWithRecoveryKey(secret)))
  const signOutHere = act(async () => {
    await cloud.signOut()
    setPassword('')
    setSecret('')
    setMode('signin')
  })
  // The passphrase form shows its own errors, in Gild's words.
  const friendly = (fn) => async (value) => {
    try {
      await fn(value)
    } catch (err) {
      throw new Error(friendlyError(err, t))
    }
  }

  const shell = (children) =>
    inline ? (
      <div className="screen">{children}</div>
    ) : (
      <div className="app-shell">
        <main className="app-main cloud-gate">
          <div className="screen">{children}</div>
        </main>
      </div>
    )

  const fieldEmail = (
    <>
      <label className="field-label" htmlFor="cloud-email">{t('email')}</label>
      <input id="cloud-email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
    </>
  )
  const fieldPassword = (label, autoComplete) => (
    <>
      <label className="field-label" htmlFor="cloud-password">{label}</label>
      <input id="cloud-password" type="password" autoComplete={autoComplete} value={password} onChange={(e) => setPassword(e.target.value)} required />
    </>
  )
  const errorLine = error && <p className="error-text" role="alert" style={{ margin: '-4px 0 12px' }}>{error}</p>
  const mark = !inline && (
    <>
      <p className="cloud-word">GILD</p>
      <p className="engraved" style={{ textAlign: 'center', marginTop: -6 }}>{t('cloudTagline')}</p>
      {deleted && (
        <p className="status-line" role="status">
          <i className="ti ti-check" aria-hidden="true"></i>
          {t('deleteDoneWeb')}
        </p>
      )}
    </>
  )
  const privacy = (
    <div className="cloud-note">
      <i className="ti ti-lock" aria-hidden="true"></i>
      <p>{t('cloudPrivacyNote')}</p>
    </div>
  )

  if (mode === 'upload')
    return shell(
      <div className="card">
        <div className="row gap" style={{ alignItems: 'flex-start' }}>
          <div className="icon-badge"><i className="ti ti-cloud-upload" style={{ color: 'var(--gold)' }} aria-hidden="true"></i></div>
          <div style={{ flex: 1 }}>
            <p className="row-title" style={{ fontSize: 16 }}>{isNativeApp ? t('uploadTitlePhone') : t('uploadTitleWeb')}</p>
            <p className="row-sub" style={{ marginTop: 4 }}>{t('uploadSub')}</p>
          </div>
        </div>
        <div className="cloud-counts">
          <div><b>{fmt(count('ft_transactions'))}</b><span>{t('countTransactions')}</span></div>
          <div><b>{fmt(count('ft_bills'))}</b><span>{t('countBills')}</span></div>
          <div><b>{fmt(count('ft_balances'))}</b><span>{t('countBalances')}</span></div>
        </div>
        <p className="cloud-small" style={{ margin: '8px 0 16px' }}>{t('uploadNote')}</p>
        {errorLine}
        <button type="button" className="primary-button" onClick={upload} disabled={busy}>{busy ? t('working') : t('uploadButton')}</button>
        <button type="button" className="secondary-button cloud-full" onClick={() => onDone?.({ skipped: true })} disabled={busy}>{t('notNow')}</button>
      </div>
    )

  if (mode === 'choose')
    return shell(
      <div className="card">
        <p className="row-title" style={{ fontSize: 16 }}>{t('chooseTitle')}</p>
        <p className="row-sub" style={{ margin: '4px 0 16px' }}>{tf(language, 'chooseSub', { local: fmt(counts?.localCount || 0), remote: fmt(counts?.remoteCount || 0) })}</p>
        {errorLine}
        <button type="button" className="primary-button" onClick={keepAccount} disabled={busy}>{busy ? t('working') : t('keepAccount')}</button>
        <button type="button" className="secondary-button cloud-full" onClick={upload} disabled={busy}>{t('keepDevice')}</button>
      </div>
    )

  if (mode === 'relock' || mode === 'relockNoData')
    return shell(
      <div className="card">
        <p className="row-title" style={{ fontSize: 16 }}>{t('relockTitle')}</p>
        <p className="row-sub" style={{ margin: '4px 0 16px' }}>{mode === 'relock' ? t('relockSub') : t('relockNoData')}</p>
        {errorLine}
        {mode === 'relock' && (
          <button type="button" className="primary-button" onClick={relock} disabled={busy}>{busy ? t('working') : t('relockButton')}</button>
        )}
        <button type="button" className="secondary-button cloud-full" onClick={act(async () => { await cloud.signOut(); setMode('signin') })} disabled={busy}>{t('backToSignIn')}</button>
      </div>
    )

  // A new account sets its passphrase straight after the password (2.10 board, item 2).
  if (mode === 'newPassphrase')
    return shell(
      <PassphraseForm
        t={t}
        step={t('passphraseStep')}
        title={t('passphraseNewTitle')}
        sub={t('passphraseNewSub')}
        password={password}
        onSet={friendly(async (p) => {
          const made = await cloud.createFirstVault(p)
          setKeyText(made.recoveryKey)
          setPendingRes(made.res)
          setMode('showKey')
        })}
      />
    )

  if (mode === 'showKey')
    return shell(<RecoveryKeyCard t={t} text={keyText} onSaved={() => { setKeyText(''); afterSignIn(pendingRes) }} />)

  // A device that has never opened this account's data (2.10 board, item 3).
  if (mode === 'unlock')
    return shell(
      <>
        {mark}
        <form className="card unlock-card" onSubmit={unlock} noValidate>
          <p className="unlock-title">{t('unlockTitle')}</p>
          <p className="row-sub" style={{ margin: '0 0 18px' }}>{tf(language, 'unlockSub', { email: cloud.status.email || email })}</p>
          <label className="field-label" htmlFor="vault-unlock">{t('passphrase')}</label>
          <input id="vault-unlock" type="password" autoComplete="current-password" value={secret} onChange={(e) => { setSecret(e.target.value); setError('') }} autoFocus />
          {errorLine}
          <button type="submit" className="primary-button" disabled={busy || !secret}>{busy ? t('checking') : t('unlockButton')}</button>
          <div className="cloud-links">
            <button type="button" className="cloud-link is-quiet" onClick={() => { setError(''); setMode('forgotPassphrase') }}>{t('forgotPassphrase')}</button>
          </div>
          <p className="cloud-small unlock-foot">
            {t('notYou')}{' '}
            <button type="button" className="cloud-link" onClick={signOutHere} disabled={busy}>{t('signOut')}</button>
          </p>
        </form>
      </>
    )

  if (mode === 'forgotPassphrase')
    return shell(
      <>
        {mark}
        <div className="card">
          <p className="row-title" style={{ fontSize: 16 }}>{t('forgotPassphrase')}</p>
          <p className="row-sub" style={{ margin: '4px 0 16px' }}>{t('forgotPassphraseSub')}</p>
          {cloud.hasPendingRecoveryKey() && (
            <button type="button" className="primary-button" onClick={() => { setSecret(''); setError(''); setMode('recovery') }}>{t('useRecoveryKey')}</button>
          )}
          <button type="button" className="secondary-button cloud-full" onClick={() => { setError(''); setMode('unlock') }}>{t('back')}</button>
        </div>
      </>
    )

  if (mode === 'recovery')
    return shell(
      <>
        {mark}
        <form className="card" onSubmit={useRecovery} noValidate>
          <p className="row-title" style={{ fontSize: 16 }}>{t('recoveryKey')}</p>
          <p className="row-sub" style={{ margin: '4px 0 16px' }}>{t('recoveryEnterSub')}</p>
          <label className="field-label" htmlFor="vault-recovery">{t('recoveryKey')}</label>
          <input id="vault-recovery" type="text" className="recovery-input" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={secret} onChange={(e) => { setSecret(e.target.value); setError('') }} autoFocus />
          {errorLine}
          <button type="submit" className="primary-button" disabled={busy || !secret}>{busy ? t('checking') : t('unlockButton')}</button>
          <div className="cloud-links">
            <button type="button" className="cloud-link" onClick={() => { setSecret(''); setError(''); setMode('unlock') }}>{t('back')}</button>
          </div>
        </form>
      </>
    )

  if (mode === 'afterRecovery')
    return shell(
      <PassphraseForm t={t} title={t('afterRecoveryTitle')} sub={t('afterRecoverySub')} onSet={friendly(async (p) => afterSignIn(await cloud.finishRecovery(p)))} />
    )

  if (mode === 'code')
    return shell(
      <>
        {mark}
        <form className="card" onSubmit={sendCode} noValidate>
          <p className="row-title" style={{ fontSize: 16 }}>{t('signInCodeTitle')}</p>
          <p className="row-sub" style={{ margin: '4px 0 16px' }}>{t('signInCodeSub')}</p>
          <label className="field-label">{t('authCode')}</label>
          <CodeField value={authCode} onChange={(v) => { setAuthCode(v); setError('') }} label={t('authCode')} autoFocus onEnter={sendCode} />
          <p className="pin-hint">{t('authCodeHint')}</p>
          {errorLine}
          <button type="submit" className="primary-button" disabled={busy}>{busy ? t('working') : t('continueButton')}</button>
          <div className="cloud-links">
            <button type="button" className="cloud-link" onClick={() => { setPassword(''); setAuthCode(''); setError(''); setMode('signin') }}>{t('backToSignIn')}</button>
          </div>
        </form>
      </>
    )

  if (mode === 'confirm' || mode === 'resetSent' || mode === 'newPasswordDone')
    return shell(
      <>
        {mark}
        <div className="card">
          <p className="row-sub" style={{ fontSize: 14, margin: '0 0 16px' }}>
            {mode === 'confirm' ? t('confirmEmailSent') : mode === 'resetSent' ? t('resetSent') : t('newPasswordDone')}
          </p>
          <button type="button" className="secondary-button cloud-full" style={{ marginTop: 0 }} onClick={() => { setPassword(''); setMode('signin') }}>{t('backToSignIn')}</button>
        </div>
      </>
    )

  if (mode === 'forgot')
    return shell(
      <>
        {mark}
        <form className="card" onSubmit={sendReset}>
          {fieldEmail}
          {errorLine}
          <button type="submit" className="primary-button" disabled={busy}>{busy ? t('working') : t('sendResetLink')}</button>
          <div className="cloud-links"><button type="button" className="cloud-link" onClick={() => setMode('signin')}>{t('backToSignIn')}</button></div>
        </form>
      </>
    )

  if (mode === 'newPassword')
    return shell(
      <>
        {mark}
        <form className="card" onSubmit={saveNew}>
          <p className="row-title" style={{ fontSize: 16, marginBottom: 12 }}>{t('newPasswordTitle')}</p>
          {fieldPassword(t('newPassword'), 'new-password')}
          <p className="cloud-small" style={{ margin: '-6px 0 14px' }}>{t('passwordHint')}</p>
          {errorLine}
          <button type="submit" className="primary-button" disabled={busy}>{busy ? t('working') : t('saveNewPassword')}</button>
        </form>
      </>
    )

  const signingUp = mode === 'signup'
  return shell(
    <>
      {mark}
      <form className="card" onSubmit={signingUp ? signUp : signIn}>
        {fieldEmail}
        {fieldPassword(t('password'), signingUp ? 'new-password' : 'current-password')}
        {signingUp && <p className="cloud-small" style={{ margin: '-6px 0 14px' }}>{t('passwordHint')}</p>}
        {errorLine}
        <button type="submit" className="primary-button" disabled={busy}>
          {busy ? t('working') : signingUp ? t('createAccount') : t('signIn')}
        </button>
        <div className="cloud-links">
          <button type="button" className="cloud-link" onClick={() => { setError(''); setMode(signingUp ? 'signin' : 'signup') }}>
            {signingUp ? t('haveAccount') : t('createAccount')}
          </button>
          {!signingUp && (
            <button type="button" className="cloud-link is-quiet" onClick={() => { setError(''); setMode('forgot') }}>{t('forgotPassword')}</button>
          )}
        </div>
      </form>
      {privacy}
    </>
  )
}
