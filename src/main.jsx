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

// The first screen waits for the splash to have played, then the splash goes.
async function show(element) {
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
    const { cloud } = await import('./cloud/index.js')
    await cloud.init()
    if (isNativeApp || cloud.isLinked()) return showApp()
    const signIn = async () => {
      if (!cloud.configured) return showApp()
      const { default: CloudSignIn } = await import('./screens/CloudSignIn.jsx')
      const onDone = async (res) => {
        if (res?.skipped) {
          await cloud.signOut({ clearLocal: true })
          return root.render(<CloudSignIn onDone={onDone} />)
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
