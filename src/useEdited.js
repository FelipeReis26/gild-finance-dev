import { useEffect, useRef } from 'react'

// Tells the app a form was changed by a tap (a category chip, Expense or
// Income, a trip) that typing wouldn't have caught. It compares against how
// the form opened, so opening and looking never counts.
export function useEdited(values, onEdited) {
  const now = JSON.stringify(values)
  const first = useRef(now)
  useEffect(() => {
    if (now !== first.current) onEdited?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now])
}
