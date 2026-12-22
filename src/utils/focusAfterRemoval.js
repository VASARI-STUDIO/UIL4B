// A preview closes onto the tile that opened it. In the Liked view an unliked
// tile leaves the list at that moment, so focus goes to a neighbour instead.

/** The ids to try for focus, nearest first: those after `id`, then those before it. */
export function neighbourIds(ids, at) {
  return [...ids.slice(at + 1), ...ids.slice(0, at).reverse()]
}

const openButton = (id, control = '.vpt-open') => document.querySelector(`.vpt[data-id="${CSS.escape(id)}"] ${control}`)

/**
 * Call as the preview of `ids[at]` closes. Waits for the list to redraw and for
 * the dialog's own focus return (both within two frames), then acts only when
 * that tile has gone: the next tile, the one before it, or the filter. `control`
 * is what takes focus in that tile: a heart unliked on the card passes its own.
 */
export function focusAfterRemoval(ids, at, control) {
  if (!ids[at]) return
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (openButton(ids[at])) return
    const next = neighbourIds(ids, at).map((id) => openButton(id, control)).find(Boolean)
    const filter = document.querySelector('.lbry-toolbar .lbry-filter[aria-pressed="true"], .lbry-toolbar .lbry-filtertrig, .lbry-toolbar .lbry-filtersbtn')
    ;(next || filter)?.focus()
  }))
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
