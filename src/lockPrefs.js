// Settings for the lock that stay on this device (not synced): how long Gild
// can be away before it locks again, and the wrong PIN count at the lock
// screen.
import { RELOCK_CHOICES, RELOCK_DEFAULT } from './pin.js'

const RELOCK_KEY = 'ft_relock'
const TRIES_KEY = 'ft_lock_tries'

export function getRelock() {
  const v = localStorage.getItem(RELOCK_KEY)
  return v && v in RELOCK_CHOICES ? v : RELOCK_DEFAULT
}

export function setRelock(choice) {
  if (choice in RELOCK_CHOICES) localStorage.setItem(RELOCK_KEY, choice)
}

export function readLockTries() {
  try {
    return JSON.parse(localStorage.getItem(TRIES_KEY) || 'null')
  } catch {
    return null
  }
}

export function saveLockTries(state) {
  if (state) localStorage.setItem(TRIES_KEY, JSON.stringify(state))
  else localStorage.removeItem(TRIES_KEY)
}
