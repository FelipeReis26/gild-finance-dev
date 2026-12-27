import { useEffect, useState } from 'react'

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Keeps something on screen for a moment after it goes away, so it can
// animate out the way it came in (the menu, the toasts). Returns what to
// draw, which is the value itself or the last one while it leaves, and
// whether it is leaving. With Reduce Motion on it goes at once.
export function usePresence(value, ms = 240) {
  const [last, setLast] = useState(value || null)
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    if (value) {
      setLast(value)
      setLeaving(false)
      return
    }
    if (!last) return
    if (reducedMotion()) {
      setLast(null)
      return
    }
    setLeaving(true)
    const id = setTimeout(() => {
      setLast(null)
      setLeaving(false)
    }, ms)
    return () => clearTimeout(id)
    // Only a change in the value starts or stops the exit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  return [value || last, !value && leaving]
}
