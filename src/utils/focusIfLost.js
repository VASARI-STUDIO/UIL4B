// When a menu closes and nothing has focus `ms` later, `el` takes it: the phone's Back closes a menu with focus
// still in the sheet, and the sheet then goes. Focus landing anywhere first ends the wait. A dialog opened and
// closed in that time leaves nothing focused for one frame, and that focus belongs to the button that opened it.
export default function focusIfLost(el, ms) {
  const stop = () => {
    clearTimeout(timer)
    document.removeEventListener('focusin', stop, true)
  }
  const timer = setTimeout(() => {
    stop()
    if (document.activeElement === document.body && el?.isConnected) el.focus({ preventScroll: true })
  }, ms)
  document.addEventListener('focusin', stop, true)
}
