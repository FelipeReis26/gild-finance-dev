import { useEffect, useRef, useState } from 'react'
import { getPasscode, getLanguage } from '../db.js'
import { t as translate } from '../i18n.js'
import { authenticate, isFaceIdOn } from '../biometric.js'

export default function Lock({ onUnlock }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [lang, setLang] = useState('en')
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
    getLanguage().then((l) => {
      setLang(l)
      // Face ID straight away; cancelling leaves the passcode screen
      tryFaceId(l)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleUnlock() {
    const stored = await getPasscode()
    if (code === stored) {
      onUnlock()
    } else {
      setError(t('incorrectPasscode'))
      setCode('')
    }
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
          <input
            type="password"
            inputMode="numeric"
            autoFocus={!faceId}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleUnlock()
            }}
            style={{ textAlign: 'center', fontSize: 22, letterSpacing: 4 }}
          />
          {error && <p className="error-text" style={{ textAlign: 'center' }}>{error}</p>}
          <button type="button" className="primary-button" onClick={handleUnlock}>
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
