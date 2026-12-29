// Where the keyboard goes when a control removes itself. `root` is taken before the state changes (the control is still in it);
// `find` returns the place to go once the next frame is drawn, and the window's title stands in when there is none.
// On touch the callers name a button or a heading, never a text box: a focused box would open the keyboard unasked.
export const coarse = () => Boolean(window.matchMedia?.('(pointer: coarse)').matches)

export function focusAfter(root, find) {
  if (!root) return
  requestAnimationFrame(() => (find(root) || root.querySelector('.xk-title'))?.focus())
}

/** The DOM id of a word field, from its slot's id. */
export const fieldDomId = (id) => `xk-f-${String(id).replace(/[^a-zA-Z0-9-]/g, '_')}`
