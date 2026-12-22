// A preview closes onto the tile that opened it. In the Liked view an unliked
// tile leaves the list at that moment, so focus goes to a neighbour instead.

/** The ids to try for focus, nearest first: those after `id`, then those before it. */
export function neighbourIds(ids, at) {
  return [...ids.slice(at + 1), ...ids.slice(0, at).reverse()]
}

const openButton = (id) => document.querySelector(`.vpt[data-id="${CSS.escape(id)}"] .vpt-open`)

/**
 * Call as the preview of `ids[at]` closes. Waits for the list to redraw and for
 * the dialog's own focus return (both within two frames), then acts only when
 * that tile has gone: the next tile, the one before it, or the filter.
 */
export function focusAfterRemoval(ids, at) {
  if (!ids[at]) return
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (openButton(ids[at])) return
    const next = neighbourIds(ids, at).map(openButton).find(Boolean)
    const filter = document.querySelector('.lbry-toolbar .lbry-filter[aria-pressed="true"], .lbry-toolbar .lbry-filtertrig, .lbry-toolbar .lbry-filtersbtn')
    ;(next || filter)?.focus()
  }))
}
