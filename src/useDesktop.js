import { useEffect, useState } from 'react'

// The desktop layout (sidebar, grids, tables, dialogs) from 1024px wide.
// Narrower windows and every phone keep the phone layout.
export const DESKTOP_QUERY = '(min-width: 1024px)'

function matches() {
  return typeof window !== 'undefined' && !!window.matchMedia?.(DESKTOP_QUERY).matches
}

export function useDesktop() {
  const [desktop, setDesktop] = useState(matches)
  useEffect(() => {
    const mq = window.matchMedia?.(DESKTOP_QUERY)
    if (!mq) return
    const on = () => setDesktop(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return desktop
}
