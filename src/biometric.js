// Face ID unlock, in the iPhone app only (see BiometricPlugin in
// AppDelegate.swift). The passcode stays as the fallback. Whether it's on is
// kept on this device alone: it isn't synced, so turning it on here doesn't
// touch the website or another phone.
import { isNativeApp } from './deviceStore.js'

const KEY = 'ft_faceid'
let plugin = null

// Calls a method on the native plugin. The plugin object itself must never be
// returned from an async function: awaiting it asks it for .then, which
// Capacitor sends to iOS as a method call that doesn't exist.
async function callPlugin(method, args) {
  if (!plugin) {
    const { registerPlugin } = await import('@capacitor/core')
    plugin = registerPlugin('Biometric')
  }
  return plugin[method](args)
}

// { available, kind } — kind is 'faceID', 'touchID', 'opticID' or 'none'.
export async function biometricStatus() {
  if (!isNativeApp) return { available: false, kind: 'none' }
  try {
    const res = await callPlugin('status')
    return { available: Boolean(res?.available), kind: res?.kind || 'none' }
  } catch {
    return { available: false, kind: 'none' }
  }
}

// true when it's him; false when cancelled, failed or not available.
export async function authenticate(reason) {
  if (!isNativeApp) return false
  try {
    const res = await callPlugin('authenticate', { reason })
    return Boolean(res?.ok)
  } catch {
    return false
  }
}

export function isFaceIdOn() {
  try {
    return isNativeApp && JSON.parse(localStorage.getItem(KEY) || 'false') === true
  } catch {
    return false
  }
}

export function setFaceIdOn(on) {
  if (on) localStorage.setItem(KEY, 'true')
  else localStorage.removeItem(KEY)
}
