/** Scrolls a strip sideways so the chosen tile sits in its middle. Only the strip moves. */
export function centreIn(tile) {
  const strip = tile?.closest('.grd-strip')
  if (!strip) return
  const a = strip.getBoundingClientRect()
  const b = tile.getBoundingClientRect()
  strip.scrollLeft = Math.max(0, strip.scrollLeft + b.left - a.left - (a.width - b.width) / 2)
}
