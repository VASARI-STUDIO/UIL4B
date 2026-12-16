// Tracks whether the last deliberate input was a pointer or the keyboard.
// A pointer press sets 'pointer'. Tab and the arrow keys set 'keyboard'.
// Space, Enter and Escape leave it alone, so opening a menu with the mouse and
// closing it with Escape still counts as pointer use.
let modality = 'keyboard'
let installed = false

const NAV_KEYS = new Set(['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])

function install() {
  if (installed || typeof window === 'undefined') return
  installed = true
  window.addEventListener('pointerdown', () => { modality = 'pointer' }, true)
  window.addEventListener('keydown', (e) => { if (NAV_KEYS.has(e.key)) modality = 'keyboard' }, true)
}

install()

export function lastInputWasPointer() {
  install()
  return modality === 'pointer'
}
