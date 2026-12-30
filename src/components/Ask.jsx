import { useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { useDesktop } from '../useDesktop.js'
import { usePresence } from '../usePresence.js'

// Gild's own question box, in place of the browser's window.confirm (which
// shows the site's address and buttons in the browser's language). Call
// ask() from anywhere; it resolves true for the main button, false for the
// safe one, a tap outside or Escape. The safe button sits on the left, so a
// quick tap on the usual side never deletes anything.

let show = null

// One string becomes a title and a line under it. "Sign out? This computer
// forgets…" is titled by its first question; "3 rows have no category yet…
// Add them anyway?" by its last.
export function splitQuestion(text) {
  // sentences, each keeping its own full stop or question mark (no
  // lookbehind, which older iPhones' Safari can't read)
  const parts = (String(text || '').trim().match(/[^.?!]+[.?!]+|[^.?!]+$/g) || []).map((s) => s.trim()).filter(Boolean)
  if (parts.length < 2) return { title: text, sub: '' }
  if (/\?\s*$/.test(parts[0])) return { title: parts[0], sub: parts.slice(1).join(' ') }
  const last = parts[parts.length - 1]
  if (/\?\s*$/.test(last)) return { title: last, sub: parts.slice(0, -1).join(' ') }
  return { title: text, sub: '' }
}

// { title, sub } or { text }, plus ok (the main button's label), cancel
// (the safe one's, Cancel by default) and danger (false for a question
// that isn't risky, like adding rows anyway).
export function ask(opts) {
  const q = opts.text ? { ...splitQuestion(opts.text), ...opts } : opts
  return new Promise((resolve) => {
    if (!show) return resolve(window.confirm([q.title, q.sub].filter(Boolean).join('\n\n')))
    show({ danger: true, ...q, resolve })
  })
}

export default function AskHost() {
  const { t } = useApp()
  const desktop = useDesktop()
  const [q, setQ] = useState(null)
  const box = useRef(null)
  const safeRef = useRef(null)

  useEffect(() => {
    show = setQ
    return () => {
      show = null
    }
  }, [])

  const answer = (yes) => {
    q?.resolve(yes)
    setQ(null)
  }
  const answerRef = useRef(answer)
  answerRef.current = answer

  // While it's open the keyboard is the question's: focus goes to the safe
  // button, Tab stays inside, Escape is the same as the safe button, and
  // nothing underneath (a form, a desktop dialog) hears the key.
  useEffect(() => {
    if (!q) return
    const before = document.activeElement
    safeRef.current?.focus({ preventScroll: true })
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        answerRef.current(false)
      } else if (e.key === 'Tab') {
        e.preventDefault()
        e.stopPropagation()
        const items = [...(box.current?.querySelectorAll('button') || [])]
        if (!items.length) return
        const i = items.indexOf(document.activeElement)
        const next = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : (i + 1) % items.length
        items[next].focus()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      if (before && before.isConnected && typeof before.focus === 'function') before.focus({ preventScroll: true })
    }
  }, [q])

  // It fades and drops away after an answer, the way forms close.
  const [drawn, leaving] = usePresence(q, 180)
  if (!drawn) return null
  const okClass = drawn.danger ? 'secondary-button danger-outline' : 'secondary-button is-gold-outline'
  return (
    <div className={`ask-layer ${desktop ? 'is-desk' : ''} ${leaving ? 'is-leaving' : ''}`} {...(leaving ? { inert: '' } : null)}>
      <div className="ask-scrim" onClick={() => answer(false)} aria-hidden="true" />
      <div ref={box} className="ask" role="alertdialog" aria-modal="true" aria-labelledby="ask-title" aria-describedby={drawn.sub ? 'ask-sub' : undefined}>
        <p id="ask-title" className="ask-title">
          {drawn.title}
        </p>
        {drawn.sub && (
          <p id="ask-sub" className="ask-sub">
            {drawn.sub}
          </p>
        )}
        <div className={desktop ? 'dialog-btns' : 'btn-pair'}>
          <button ref={safeRef} type="button" className="secondary-button" onClick={() => answer(false)}>
            {drawn.cancel || t('cancel')}
          </button>
          <button type="button" className={okClass} onClick={() => answer(true)}>
            {drawn.ok}
          </button>
        </div>
      </div>
    </div>
  )
}
