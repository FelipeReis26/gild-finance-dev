// The shared look for the transient bar that sits above the bottom of the
// screen. Two things use it: the undo bar after deleting a transaction, and
// the confirmation after the app changes a balance on its own.
// Where it sits is .toast-stack's job (styles.css).
export const toastShell = {
  background: 'var(--plate-2)',
  border: '1px solid var(--rule-soft)',
  borderRadius: 'var(--radius-lg)',
  boxShadow: '0 8px 28px rgba(0, 0, 0, 0.5)',
  padding: '14px 16px',
  display: 'flex',
  alignItems: 'center',
  gap: 12
}
