import { useEffect, useRef, useState } from 'react'
import { getPasscode, getLanguage } from '../db.js'
import { t as translate } from '../i18n.js'
import { authenticate, isFaceIdOn } from '../biometric.js'
import PinField from '../components/PinField.jsx'
import { isLegacyCode } from '../pin.js'

export default function Lock({ onUnlock }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [lang, setLang] = useState('en')
  // null until loaded; a code with letters in it (set before PINs were numbers only) keeps a plain field
  const [stored, setStored] = useState(null)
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
      // Face ID straight away; cancelling leaves the passcode screen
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

  return (
    <div className="app-shell">
      <main className="app-main" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: '100vh' }}>
        <div className="card">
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
              max={Math.max(8, (stored || '').length)}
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
        </div>
      </main>
    </div>
  )
}
