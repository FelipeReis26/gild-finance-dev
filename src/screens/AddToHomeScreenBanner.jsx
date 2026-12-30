import { useEffect, useState } from 'react'
import * as db from '../db.js'
import { t as translate } from '../i18n.js'
import { isNativeApp } from '../deviceStore.js'

function isStandalone() {
  return (
    // Already the iPhone app, so there's nothing to add to the home screen.
    isNativeApp ||
    window.navigator.standalone === true ||
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
  )
}

function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream
}

export default function AddToHomeScreenBanner() {
  const [show, setShow] = useState(false)
  const [lang, setLang] = useState('en')

  useEffect(() => {
    if (isStandalone() || !isIOS()) return
    Promise.all([db.getA2HSDismissed(), db.getLanguage()]).then(([dismissed, storedLang]) => {
      setLang(storedLang)
      if (!dismissed) setShow(true)
    })
  }, [])

  if (!show) return null

  const t = (key) => translate(lang, key)

  async function handleDismiss() {
    await db.dismissA2HS()
    setShow(false)
  }

  // A card at the top of the Dashboard, under the top bar, so it scrolls
  // away with the page instead of covering the menu button.
  return (
    <div className="card a2hs-card">
      <i className="ti ti-square-rounded-plus" aria-hidden="true"></i>
      <p>{t('a2hsMessage')}</p>
      <button type="button" className="mini-button a2hs-x" onClick={handleDismiss} aria-label={t('dismiss')}>
        <i className="ti ti-x" aria-hidden="true"></i>
      </button>
    </div>
  )
}
