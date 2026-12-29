import { useEffect, useRef } from 'react'

// A form's error sits by its Save button, which can be below the screen
// (or under the phone keyboard) when Return is pressed higher up. When an
// error appears, bring it into view so the person sees why nothing saved.
export function useErrorInView(error) {
  const ref = useRef(null)
  useEffect(() => {
    if (!error || !ref.current) return
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ref.current.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' })
  }, [error])
  return ref
}
