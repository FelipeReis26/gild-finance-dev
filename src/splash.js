// The opening splash lives in index.html so it shows before anything loads.
// The app waits here until it has played for at least a second (half that
// with Reduce Motion), then draws its first screen and lets the splash go,
// so the dashboard's dial sweep plays as the splash eases away.
const reduce = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
export const SPLASH_MIN_MS = 1000

export function splashWait(now = () => performance.now()) {
  const el = document.getElementById('splash')
  if (!el) return Promise.resolve()
  const min = reduce() ? SPLASH_MIN_MS / 2 : SPLASH_MIN_MS
  const left = min - (now() - (window.__gildSplashStart ?? 0))
  return left > 0 ? new Promise((r) => setTimeout(r, left)) : Promise.resolve()
}

export function hideSplash() {
  const el = document.getElementById('splash')
  if (!el || el.classList.contains('is-out')) return
  // one frame for the first screen to paint underneath
  requestAnimationFrame(() => {
    el.classList.add('is-out')
    setTimeout(() => el.remove(), 400)
  })
}
