// The search window's code loads the first time it is opened. Keys typed before
// its field is ready are held here and handed to it, so the first letters are
// not lost and Enter cannot press whatever still has focus behind it.

let text = ''
let stop = null

/** What was typed so far, handed over once. */
export function takeHeld() {
  const held = text
  text = ''
  return held
}

/** Stops holding: the search cannot open, so its keys belong to the page again. */
export function dropHold() { stop?.() }

/** Starts holding keys. Ends by itself once the search field has focus, or on a press outside the window.
 *  The function it returns is for when search closes: what was typed goes with it. */
export function holdKeys({ onEscape } = {}) {
  stop?.()
  text = ''
  const release = () => {
    window.removeEventListener('keydown', onKey, true)
    window.removeEventListener('pointerdown', onPress, true)
    if (stop === release) stop = null
  }
  const onPress = (event) => {
    const at = event.target
    if (at.closest?.('.sw-panel') && !at.closest('.sw-shut')) return
    release()
  }
  const onKey = (event) => {
    if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return
    const field = document.querySelector('.cp-input')
    if (field) {
      // Drawn but not focused yet: this key goes straight into it.
      release()
      if (document.activeElement !== field) field.focus()
      return
    }
    const { key } = event
    if (key.length !== 1 && !['Enter', 'Backspace', 'Escape'].includes(key)) return
    event.preventDefault()
    event.stopPropagation()
    if (key.length === 1) text += key
    else if (key === 'Backspace') text = text.slice(0, -1)
    else if (key === 'Escape') { release(); onEscape?.() }
  }
  window.addEventListener('keydown', onKey, true)
  window.addEventListener('pointerdown', onPress, true)
  stop = release
  return () => { release(); text = '' }
}
