// Gradient to PNG. The size maths and the geometry of each gradient (`pngSizeFor`,
// `gradientPlan`) are pure and tested; `paintGradient` and `renderPng` draw on a
// canvas 2D context and need a browser (or a canvas implementation passed in).
//
// Colour is sampled in OKLCH every 5% (gradientStopSamples), because a canvas
// gradient only blends in sRGB. A mesh is drawn as layered radial gradients with a
// blur over the top, so the PNG is smoother than the CSS "close match".
import { gradientStopSamples, effectiveState, radialRadii, linearGradientLine } from './gradientExport.js'
import { meshRadius, farthestCorner, MESH_PNG_BLUR } from './gradientMesh.js'
import { hexToRgb } from './colors.js'

/** The largest side a PNG may have, in pixels. */
export const MAX_PNG_SIDE = 8000
/** The size multipliers offered for a base size. 1x is Free. */
export const PNG_SCALES = [1, 2, 4]
/** The fixed sizes, as [width, height, label]. */
export const PNG_PRESET_SIZES = [
  [1080, 1080, 'Square post'],
  [1080, 1350, 'Feed post, 4:5'],
  [1920, 1080, 'Desktop'],
  [1170, 2532, 'Phone'],
  [1024, 1024, 'App icon'],
]

const clampInt = (n, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(n) || 0)))

/**
 * Clean a custom size: whole pixels, each side 1 to 8000. A side that is not a
 * number reads as 1.
 */
export function customPngSize(w, h) {
  return [clampInt(w, 1, MAX_PNG_SIDE), clampInt(h, 1, MAX_PNG_SIDE)]
}

/**
 * The pixel size of a base size at a scale (both sides multiplied). When that
 * puts a side past 8000, the size is scaled down together so the longer side is
 * exactly 8000 and the ratio holds; `capped` says so.
 */
export function pngSizeFor(base, scale = 1) {
  const [bw, bh] = base
  const w = bw * scale
  const h = bh * scale
  const long = Math.max(w, h)
  if (long <= MAX_PNG_SIDE) return { w, h, capped: false }
  const k = MAX_PNG_SIDE / long
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)), capped: true }
}

/** The blur radius (pixels) of a mesh PNG at width `w`: 12 at 1080 wide, in proportion. */
export const meshBlurFor = (w) => MESH_PNG_BLUR * (w / 1080)

/** The grain tile's scale at width `w`: 1 up to 1080 wide, then in proportion. */
export const grainScaleFor = (w) => Math.max(1, w / 1080)

/** A file name for a download: `gradient-<slug>-<w>x<h>.png`. */
export const pngFileName = (slug, w, h) => `gradient-${slug}-${w}x${h}.png`

const rgbaString = ([r, g, b, a]) => `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${(a ?? 1).toFixed(3)})`
const colourStops = (state) => gradientStopSamples(state).map((s) => ({ offset: Math.min(1, Math.max(0, s.o)), colour: rgbaString(s.rgba) }))

/**
 * What to draw for a state at w x h, with no canvas needed.
 *   linear: { kind, x0, y0, x1, y1, stops }
 *   radial: { kind, cx, cy, rx, ry, stops }   (a unit circle scaled by rx, ry)
 *   conic:  { kind, angle, x, y, stops }      (angle in radians, 0 at 3 o'clock as canvas wants)
 *   mesh:   { kind, base, layers: [{ x, y, r, rgb }], blur }  (first layer is the top one)
 * `stops` are { offset: 0..1, colour: 'rgba(...)' }.
 */
export function gradientPlan(state, w, h, { blur = true } = {}) {
  if (state.type === 'mesh') {
    const R = meshRadius(state.softness) / 100
    return {
      kind: 'mesh',
      base: state.base,
      blur: blur ? meshBlurFor(w) : 0,
      layers: state.points.map((p) => {
        const x = (p.x / 100) * w
        const y = (p.y / 100) * h
        return { x, y, r: Math.max(R * farthestCorner(x, y, w, h), 1), rgb: hexToRgb(p.c) }
      }),
    }
  }
  const stops = colourStops(state)
  if (state.type === 'radial') {
    const [cx, cy, rx, ry] = radialRadii(state, w, h)
    return { kind: 'radial', cx, cy, rx, ry, stops }
  }
  if (state.type === 'conic') {
    return { kind: 'conic', angle: ((state.angle - 90) * Math.PI) / 180, x: (state.cx / 100) * w, y: (state.cy / 100) * h, stops }
  }
  const { x1, y1, x2, y2 } = linearGradientLine(state.angle, w, h)
  return { kind: 'linear', x0: x1, y0: y1, x1: x2, y1: y2, stops }
}

const addStops = (g, stops) => stops.forEach((s) => g.addColorStop(s.offset, s.colour))
const defaultCanvas = (w, h) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function paintMesh(ctx, w, h, plan, makeCanvas) {
  const pad = plan.blur ? Math.ceil(plan.blur * 2) : 0
  const draw = (c, ox, oy) => {
    c.save()
    c.translate(ox, oy)
    c.fillStyle = plan.base
    c.fillRect(-pad, -pad, w + pad * 2, h + pad * 2)
    for (let i = plan.layers.length - 1; i >= 0; i--) {
      const { x, y, r, rgb } = plan.layers[i]
      const g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},1)`)
      g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`)
      c.fillStyle = g
      c.fillRect(-pad, -pad, w + pad * 2, h + pad * 2)
    }
    c.restore()
  }
  if (!pad) return draw(ctx, 0, 0)
  // Draw larger than the frame, then blur it back in, so the blur has no clamped edge.
  const tile = makeCanvas(w + pad * 2, h + pad * 2)
  draw(tile.getContext('2d'), pad, pad)
  ctx.save()
  ctx.filter = `blur(${plan.blur}px)`
  ctx.drawImage(tile, -pad, -pad)
  ctx.restore()
}

/** Paint a state's gradient onto `ctx` across w x h. Browser-only (pass `makeCanvas` elsewhere). */
export function paintGradient(ctx, w, h, state, { blur = true, makeCanvas = defaultCanvas } = {}) {
  const plan = gradientPlan(state, w, h, { blur })
  if (plan.kind === 'mesh') return paintMesh(ctx, w, h, plan, makeCanvas)
  if (plan.kind === 'linear') {
    const g = ctx.createLinearGradient(plan.x0, plan.y0, plan.x1, plan.y1)
    addStops(g, plan.stops)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  } else if (plan.kind === 'radial') {
    ctx.save()
    ctx.translate(plan.cx, plan.cy)
    ctx.scale(plan.rx, plan.ry)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    addStops(g, plan.stops)
    ctx.fillStyle = g
    ctx.fillRect(-plan.cx / plan.rx, -plan.cy / plan.ry, w / plan.rx, h / plan.ry)
    ctx.restore()
  } else {
    const g = ctx.createConicGradient(plan.angle, plan.x, plan.y)
    addStops(g, plan.stops)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }
}

const noiseTiles = {}
// A 128px grey noise tile: fine is 1px cells, coarse 2px cells with more spread.
function noiseTile(level, makeCanvas, rand) {
  if (noiseTiles[level]) return noiseTiles[level]
  const amp = level === 'coarse' ? 0.5 : 0.34
  const cell = level === 'coarse' ? 2 : 1
  const n = 128
  const c = makeCanvas(n, n)
  const x = c.getContext('2d')
  const im = x.createImageData(n, n)
  for (let j = 0; j < n; j += cell) {
    for (let i = 0; i < n; i += cell) {
      const v = 128 + (rand() * 2 - 1) * amp * 127
      for (let b = 0; b < cell; b++) {
        for (let a = 0; a < cell; a++) {
          const k = ((j + b) * n + (i + a)) * 4
          im.data[k] = im.data[k + 1] = im.data[k + 2] = v
          im.data[k + 3] = 255
        }
      }
    }
  }
  x.putImageData(im, 0, 0)
  noiseTiles[level] = c
  return c
}

/** Lay the grain over the canvas with `overlay`. Does nothing when `level` is 'off'. */
export function paintGrain(ctx, w, h, level, { makeCanvas = defaultCanvas, rand = Math.random } = {}) {
  if (level !== 'fine' && level !== 'coarse') return
  const pattern = ctx.createPattern(noiseTile(level, makeCanvas, rand), 'repeat')
  pattern.setTransform(new DOMMatrix().scale(grainScaleFor(w)))
  ctx.save()
  ctx.globalCompositeOperation = 'overlay'
  ctx.fillStyle = pattern
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

/**
 * Draw a state at exactly w x h and return the canvas: the gradient (the App screen's
 * wash applied), then the grain. Scene overlays (headline, mark) are the page's.
 */
export function renderPng(state, w, h, { use, makeCanvas = defaultCanvas, rand = Math.random } = {}) {
  const canvas = makeCanvas(w, h)
  const ctx = canvas.getContext('2d')
  const e = effectiveState(state, use)
  paintGradient(ctx, w, h, e, { makeCanvas })
  paintGrain(ctx, w, h, e.grain, { makeCanvas, rand })
  return canvas
}

/** The canvas as a PNG blob. */
export const canvasToPngBlob = (canvas) => new Promise((resolve, reject) => {
  canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG could not be made'))), 'image/png')
})
