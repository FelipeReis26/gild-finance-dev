// Small taps on the PIN, in the iPhone app only (see HapticsPlugin in
// AppDelegate.swift). Safari on iPhone has no vibration, so the website does
// nothing here and gets the shake alone.
import { isNativeApp } from './deviceStore.js'

let plugin = null

function call(method, args) {
  if (!isNativeApp) return
  ;(async () => {
    if (!plugin) {
      const { registerPlugin } = await import('@capacitor/core')
      plugin = registerPlugin('Haptics')
    }
    await plugin[method](args)
  })().catch(() => {})
}

export const haptic = {
  tap: () => call('play', { kind: 'tap' }), // each number
  right: () => call('play', { kind: 'right' }), // the right PIN, a soft double
  wrong: () => call('play', { kind: 'wrong' }), // a short buzz
  firm: () => call('play', { kind: 'firm' }) // too many tries
}

export const reduceMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
