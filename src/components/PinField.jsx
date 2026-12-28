import { useState } from 'react'
import { cleanPin, PIN_LENGTH } from '../pin.js'

// A PIN typed as a row of dots, one per number, so it's clear how many to
// type (6 for a new PIN). The real field sits invisibly on top, so the number pad, paste and
// screen readers work as normal, and anything that isn't a number is dropped.
export default function PinField({ value, onChange, label, length = PIN_LENGTH, autoFocus, onEnter, className = '' }) {
  const [focus, setFocus] = useState(false)
  const max = length
  const dots = length
  return (
    <div className={`pin-field${focus ? ' is-focus' : ''} ${className}`.trim()}>
      <input
        type="password"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        maxLength={max}
        aria-label={label}
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(cleanPin(e.target.value, max))}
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
        {Array.from({ length: dots }, (_, i) => (
          <i key={i} className={i < value.length ? 'pin-dot on' : 'pin-dot'} />
        ))}
      </span>
    </div>
  )
}
