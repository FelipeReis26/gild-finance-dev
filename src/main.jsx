import React from 'react'
import ReactDOM from 'react-dom/client'
import { loadDeviceData, isNativeApp } from './deviceStore.js'
import './styles.css'

// On the iPhone app, saved data has to be back in localStorage before db.js
// loads (it reads and migrates it on import), so App is imported only after.
// In a browser loadDeviceData does nothing.
//
// Then sync: a device that was signed in carries on. On the website, nothing
// shows until you're signed in and your data has come down.
const root = ReactDOM.createRoot(document.getElementById('root'))

async function showApp() {
  const { default: App } = await import('./App.jsx')
  root.render(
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
      root.render(<CloudSignIn onDone={onDone} />)
    }
    // On a computer, until you're signed in, Gild suggests opening it on
    // your phone first; "Continue anyway" goes on to sign in.
    if (isMobileDevice()) return signIn()
    const { default: MobileGuard } = await import('./screens/MobileGuard.jsx')
    root.render(<MobileGuard onContinue={signIn} />)
  })

function isMobileDevice() {
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth <= 700
}
