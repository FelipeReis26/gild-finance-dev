// One level of navigation inside a screen, like Settings → Security. In a
// browser, opening one adds a history entry, so the back button returns to
// the list instead of leaving Settings; the app's back handling asks here
// before stepping back a screen.
let close = null
let hooks = { push() {}, drop() {} }

export function setSubViewHistory(next) {
  hooks = next
}

// A sub-screen opened. `onClose` puts the screen back on its list.
export function openSubView(onClose) {
  close = onClose
  hooks.push()
}

// The screen's own Back button (or its edge swipe): its entry goes too.
export function closeSubView() {
  if (!close) return
  close = null
  hooks.drop()
}

// Browser back, once the entry is already gone. True if it was ours.
export function backFromSubView() {
  if (!close) return false
  const fn = close
  close = null
  fn()
  return true
}

// The screen went away (another tab was picked) with a sub-screen open.
export function forgetSubView() {
  close = null
}
