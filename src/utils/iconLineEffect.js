// Which line controls would change the icon being edited, and where the change shows most.
//
// Many line icons have no open ends (a closed heart) or no corners (two circles), so choosing
// "Flat" or "Sharp" would do nothing. The icon is drawn with each choice and compared by
// opacity; a row that changes next to nothing says so instead of offering choices.

export const DIFF_PX = 384 // the size both drawings are compared at
const DIFF_ALPHA = 96 // a pixel counts once its opacity moves by more than this, of 255
const DIFF_MIN = 24 // fewer changed pixels than this read as no change; one right angle at a 2px line changes about 50
const SPOT = 1 / 3 // the busiest spot is looked for in windows of this share of the icon
const CLOSE_UP = 1 / 2 // a close-up shows this share of it (12 of its 24 units), so the lines around the spot still read as the icon
const LEAN = 1 / 4 // how far a close-up may move off the spot, as a share of itself, to hold more of the icon and less empty edge

/** The pixels of `b` that differ from `a`, as indexes. Both are opacity values, 0 to 255. */
export function changedPixels(a, b) {
  const out = []
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > DIFF_ALPHA) out.push(i)
  return out
}

export const changesAnything = (changed) => changed.length >= DIFF_MIN

/**
 * The centre of the busiest window, as shares (0 to 1) of the drawing, or null when nothing
 * changed. The window is found on a coarse grid, then centred on the changed pixels inside it.
 */
export function busiestSpot(changed, px = DIFF_PX) {
  if (!changed.length) return null
  const cells = 24
  const span = Math.round(cells * SPOT)
  const size = px / cells
  const grid = new Array(cells * cells).fill(0)
  const cellOf = (n) => Math.min(cells - 1, Math.floor(n / size))
  for (const i of changed) grid[cellOf(Math.floor(i / px)) * cells + cellOf(i % px)]++
  let best = { n: -1, x: 0, y: 0 }
  for (let y = 0; y <= cells - span; y++) {
    for (let x = 0; x <= cells - span; x++) {
      let n = 0
      for (let j = 0; j < span; j++) for (let i = 0; i < span; i++) n += grid[(y + j) * cells + x + i]
      if (n > best.n) best = { n, x, y }
    }
  }
  let sx = 0, sy = 0, count = 0
  for (const i of changed) {
    const x = i % px, y = Math.floor(i / px)
    const cx = cellOf(x), cy = cellOf(y)
    if (cx < best.x || cx >= best.x + span || cy < best.y || cy >= best.y + span) continue
    sx += x; sy += y; count++
  }
  return { x: sx / count / px, y: sy / count / px }
}

/**
 * `svg` in the same frame as `like`. A square end or a sharp corner can reach past an icon's edge, and its
 * file then gets a larger viewBox; compared as they are, every line would seem to have moved.
 */
export function sameFrame(svg, like) {
  const box = /viewBox\s*=\s*"([^"]+)"/i.exec(like)?.[1]
  return box ? String(svg).replace(/viewBox\s*=\s*"[^"]+"/i, `viewBox="${box}"`) : svg
}

/** The same drawing cropped to a close-up around `spot`. Unchanged when there is no viewBox to crop. */
export function closeUp(svg, spot) {
  if (!spot) return svg
  return String(svg).replace(/viewBox\s*=\s*"([^"]+)"/i, (whole, box) => {
    const [x, y, w, h] = box.trim().split(/[\s,]+/).map(Number)
    if (![x, y, w, h].every(Number.isFinite)) return whole
    const cw = w * CLOSE_UP, ch = h * CLOSE_UP
    const r = (n) => Math.round(n * 1000) / 1000
    const lean = (at, size, crop) => at * size + Math.max(-crop * LEAN, Math.min(crop * LEAN, (0.5 - at) * size)) - crop / 2
    return `viewBox="${r(x + lean(spot.x, w, cw))} ${r(y + lean(spot.y, h, ch))} ${r(cw)} ${r(ch)}"`
  })
}

// One drawing's opacity, pixel by pixel. Browser only.
async function opacityOf(svg) {
  const img = new Image()
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = DIFF_PX
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0, DIFF_PX, DIFF_PX)
  const { data } = ctx.getImageData(0, 0, DIFF_PX, DIFF_PX)
  const out = new Uint8Array(DIFF_PX * DIFF_PX)
  for (let i = 0; i < out.length; i++) out[i] = data[i * 4 + 3]
  return out
}

/** Where `next` differs most from `now` (two SVG strings), or null. Never throws. */
export async function changeSpot(now, next) {
  try {
    const [a, b] = await Promise.all([opacityOf(now), opacityOf(sameFrame(next, now))])
    return busiestSpot(changedPixels(a, b))
  } catch { return null }
}

/** Whether anything in the drawing is a curve. */
export const hasCurves = (svg) => /<(circle|ellipse)\b|<rect[^>]*\sr[xy]=|\sd="[^"]*[acqst]/i.test(svg)

/**
 * Whether other ends, and other corners, would change an icon, and whether it has curves: a corner can
 * be drawn as one, which no setting sharpens. `draw(cap, join)` returns its SVG.
 * Rejects when a drawing cannot be read, so the caller keeps both rows on show.
 */
export async function lineEffect(draw) {
  const first = draw('round', 'round')
  const base = await opacityOf(first)
  const any = async (pairs) => {
    for (const [cap, join] of pairs) if (changesAnything(changedPixels(base, await opacityOf(sameFrame(draw(cap, join), first))))) return true
    return false
  }
  return {
    ends: await any([['butt', 'round'], ['square', 'round']]),
    corners: await any([['round', 'miter'], ['round', 'bevel']]),
    curved: hasCurves(first),
  }
}
