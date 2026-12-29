import { useCallback, useEffect, useRef, useState } from 'react'

// Settings that save on their own (a limit when you leave the field, an
// account name) show a small Saved with a tick for two seconds afterwards.
// flash(key) marks which one saved, so a list of fields can share one hook.
export function useSavedTick() {
  const [savedKey, setSavedKey] = useState(null)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const flash = useCallback((key = true) => {
    clearTimeout(timer.current)
    setSavedKey(key)
    timer.current = setTimeout(() => setSavedKey(null), 2000)
  }, [])
  return [savedKey, flash]
}

// A field label with the Saved tick at its right-hand end.
export function LabelRow({ label, htmlFor, saved, savedText }) {
  return (
    <div className="lbl-row">
      <label className="field-label" htmlFor={htmlFor}>
        {label}
      </label>
      <span className={`saved-tick ${saved ? 'is-on' : ''}`} role="status">
        {saved && (
          <>
            <i className="ti ti-check" aria-hidden="true"></i>
            {savedText}
          </>
        )}
      </span>
    </div>
  )
}
