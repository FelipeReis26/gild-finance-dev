import { useState } from 'react'
import { cleanCode, CODE_LENGTH } from '../pin.js'

// A 6 number code from an authenticator app, shown in boxes. The real field
// sits invisibly on top, so the number pad, paste and the iPhone's own code
// filling work as normal.
export default function CodeField({ value, onChange, label, autoFocus, onEnter, className = '' }) {
  const [focus, setFocus] = useState(false)
  return (
    <div className={`code-field ${className}`.trim()}>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="one-time-code"
        maxLength={CODE_LENGTH}
        aria-label={label}
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(cleanCode(e.target.value))}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onEnter) {
            e.preventDefault()
            onEnter()
          }
        }}
      />
      <span className="code-boxes" aria-hidden="true">
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <span key={i} className={focus && i === Math.min(value.length, CODE_LENGTH - 1) ? 'is-focus' : ''}>
            {value[i] || ''}
          </span>
        ))}
      </span>
    </div>
  )
}
