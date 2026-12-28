import { useEffect, useState } from 'react'
import { cleanPin, PIN_LENGTH } from '../pin.js'
import { haptic, reduceMotion } from '../haptics.js'

// How long a wrong PIN stays on screen (coral dots, the row shaking) before
// the field clears. The lock screen waits this long too.
export const WRONG_MS = 450

// A PIN typed as a row of dots, one per number, so it's clear how many to
// type (6 for a new PIN). The real field sits invisibly on top, so the number pad, paste and
// screen readers work as normal, and anything that isn't a number is dropped.
// Each number gives a light tap on the iPhone. Raising `shake` (a counter)
// shows a wrong PIN: the dots turn coral and the row shakes (no shake with
// Reduce Motion). `disabled` dims the dots while the lock screen makes you wait.
export default function PinField({ value, onChange, label, length = PIN_LENGTH, autoFocus, onEnter, className = '', shake = 0, disabled = false }) {
  const [focus, setFocus] = useState(false)
  const [wrong, setWrong] = useState(false)
  const max = length

  useEffect(() => {
    if (!shake) return
    setWrong(true)
    const id = setTimeout(() => setWrong(false), WRONG_MS)
    return () => clearTimeout(id)
  }, [shake])

  const classes = ['pin-field', focus && 'is-focus', wrong && 'is-wrong', wrong && !reduceMotion() && 'is-shaking', disabled && 'is-dim', className]
  return (
    <div className={classes.filter(Boolean).join(' ')}>
      <input
        type="password"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        maxLength={max}
        aria-label={label}
        autoFocus={autoFocus}
        disabled={disabled}
        value={value}
        onChange={(e) => {
          const next = cleanPin(e.target.value, max)
          if (next.length > value.length) haptic.tap()
          onChange(next)
        }}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onEnter) {
            e.preventDefault()
            onEnter()
          }
        }}
      />
      <span className="pin-dots" aria-hidden="true">
        {Array.from({ length }, (_, i) => (
          <i key={i} className={i < value.length ? 'pin-dot on' : 'pin-dot'} />
        ))}
      </span>
    </div>
  )
}
