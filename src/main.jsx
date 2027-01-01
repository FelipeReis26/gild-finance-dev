import React from 'react'
import ReactDOM from 'react-dom/client'
import { loadDeviceData, isNativeApp } from './deviceStore.js'
import './styles.css'
import { splashWait, hideSplash } from './splash.js'

// On the iPhone app, saved data has to be back in localStorage before db.js
// loads (it reads and migrates it on import), so App is imported only after.
// In a browser loadDeviceData does nothing.
//
// Then sync: a device that was signed in carries on. On the website, nothing
// shows until you're signed in and your data has come down.
const root = ReactDOM.createRoot(document.getElementById('root'))

// VoiceOver reads the page in the language it's told. Tell it from the first
// screen (the lock, sign in), not only once the app's data has loaded.
function setPageLanguage() {
  try {
    const lang = JSON.parse(localStorage.getItem('ft_language') || 'null')
    if (lang) document.documentElement.lang = lang
  } catch {
    // nothing stored yet: index.html's own lang stays
  }
}

// The first screen waits for the splash to have played, then the splash goes.
async function show(element) {
  setPageLanguage()
  await splashWait()
  root.render(element)
  hideSplash()
}

async function showApp() {
  const { default: App } = await import('./App.jsx')
  await show(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  )
}

loadDeviceData()
  .catch((err) => console.error('Gild: loading data on the device failed', err))
  .then(async () => {
    // db.js settles which money format is stored the moment it loads, so it
    // loads now, before sign in can bring data down. Until 2.13.2 it only
    // loaded first on a computer, and a phone browser's first sign in
    // multiplied every amount by 100.
    await import('./db.js')
    const { cloud } = await import('./cloud/index.js')
    await cloud.init()
    if (isNativeApp || cloud.isLinked()) return showApp()
    const signIn = async () => {
      if (!cloud.configured) return showApp()
      const { default: CloudSignIn } = await import('./screens/CloudSignIn.jsx')
      let round = 0
      const onDone = async (res) => {
        if (res?.skipped) {
          // Not now: signed out, and this browser keeps its data, as the
          // upload card says. Until 2.13.2 this cleared it.
          await cloud.signOut()
          // a new key, so it starts again at sign in rather than staying on
          // the Upload step with nobody signed in
          round += 1
          return root.render(<CloudSignIn key={round} onDone={onDone} />)
        }
        showApp()
      }
      show(<CloudSignIn onDone={onDone} />)
    }
    // On a computer, until you're signed in, Gild suggests opening it on
    // your phone first; "Continue anyway" goes on to sign in.
    // straight after deleting the account, go back to sign in, where it says so
    if (isMobileDevice() || justDeleted()) return signIn()
    const { default: MobileGuard } = await import('./screens/MobileGuard.jsx')
    show(<MobileGuard onContinue={signIn} />)
  })
  .catch((err) => {
    // never leave the splash covering a failed start
    console.error('Gild: starting failed', err)
    hideSplash()
  })

function justDeleted() {
  try {
    return sessionStorage.getItem('gild_account_deleted') === '1'
  } catch {
    return false
  }
}

function isMobileDevice() {
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth <= 700
}
