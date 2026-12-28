import { useState } from 'react'
import { cleanPin, dotCount } from '../pin.js'

// A PIN typed as a row of dots: four to start, one more for each number past
// four. The real field sits invisibly on top, so the number pad, paste and
// screen readers work as normal, and anything that isn't a number is dropped.
export default function PinField({ value, onChange, label, max = 8, autoFocus, onEnter, className = '' }) {
  const [focus, setFocus] = useState(false)
  const dots = dotCount(value.length)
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
