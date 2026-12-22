// A preview closes onto the tile that opened it. In the Liked view an unliked
// tile leaves the list at that moment, so focus goes to a neighbour instead.

/** The ids to try for focus, nearest first: those after `id`, then those before it. */
export function neighbourIds(ids, at) {
  return [...ids.slice(at + 1), ...ids.slice(0, at).reverse()]
}

const openButton = (id, control = '.vpt-open') => document.querySelector(`.vpt[data-id="${CSS.escape(id)}"] ${control}`)

// The removal being waited for. One at a time: a newer one replaces it.
let stopWaiting = () => {}
const MOVED_ON = ['keydown', 'pointerdown', 'click']

/**
 * Call as the preview of `ids[at]` closes, or as its tile is unliked. Acts when
 * that tile leaves the page, however long the redraw takes: focus goes to the
 * next tile, the one before it, or the filter. A tile that stays is left alone,
 * and the wait ends at the next key, pointer press or click. `control` is what takes
 * focus in that tile: a heart unliked on the card passes its own.
 */
export function focusAfterRemoval(ids, at, control) {
  stopWaiting()
  if (!ids[at]) return
  let watcher
  const stop = () => {
    watcher.disconnect()
    MOVED_ON.forEach((type) => window.removeEventListener(type, stop, true))
  }
  const move = () => {
    if (openButton(ids[at])) return
    stop()
    const next = neighbourIds(ids, at).map((id) => openButton(id, control)).find(Boolean)
    const filter = document.querySelector('.lbry-toolbar .lbry-filter[aria-pressed="true"], .lbry-toolbar .lbry-filtertrig, .lbry-toolbar .lbry-filtersbtn')
    ;(next || filter)?.focus()
  }
  watcher = new MutationObserver(move)
  watcher.observe(document.body, { childList: true, subtree: true })
  MOVED_ON.forEach((type) => window.addEventListener(type, stop, true))
  stopWaiting = stop
  move()
}

/**
 * After a Try again that worked has taken its own button away: the first of
 * `selectors` the redrawn page holds gets focus, unless focus has moved on.
 */
export function focusWhenDrawn(selectors) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (document.activeElement && document.activeElement !== document.body) return
    selectors.map((s) => s && document.querySelector(s)).find(Boolean)?.focus()
  }))
}
