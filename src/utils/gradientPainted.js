// The colours an OKLCH gradient really shows, read from the browser's own paint.
//
// SVG gradients blend in sRGB only, so an OKLCH one is exported as many sRGB
// stops. Browsers do not agree with each other, or with a formula, about the hue
// of a black, white, grey or off-white end, so the stops come from a painted
// strip: the same picture the stage and the PNG are.
import { gradientCss } from '../data/gradientGallery.js'
import { hexToRgb } from './colors.js'

const STRIP = 1000
const byte = (v) => Math.round(v).toString(16).padStart(2, '0')
const hexOf = (rgb) => `#${rgb.map(byte).join('')}`.toUpperCase()

// The fewest stops whose straight sRGB blends stay within `tolerance` levels of
// the strip. The person's own stops are always kept, with their exact colour.
// `colourAt(i)` is the strip's [r, g, b] at pixel i, whose centre is at i + 0.5.
export function fitStops(stops, colourAt, width = STRIP, tolerance = 2) {
  const sorted = [...stops].sort((a, b) => a.position - b.position)
  const at = (i) => ((i + 0.5) * 100) / width
  const out = []
  const fit = (from, to, first, last) => {
    let worst = tolerance
    let split = -1
    for (let i = first; i <= last; i++) {
      const t = (at(i) - from.position) / (to.position - from.position)
      const real = colourAt(i)
      const off = Math.max(...real.map((v, k) => Math.abs(v - (from.rgb[k] + (to.rgb[k] - from.rgb[k]) * t))))
      if (off > worst) { worst = off; split = i }
    }
    if (split < 0) return
    const mid = { position: at(split), rgb: colourAt(split) }
    fit(from, mid, first, split - 1)
    out.push({ color: hexOf(mid.rgb), position: mid.position })
    fit(mid, to, split + 1, last)
  }
  sorted.forEach((stop, n) => {
    out.push({ color: stop.color.toUpperCase(), position: stop.position })
    const next = sorted[n + 1]
    if (!next || next.position <= stop.position) return
    const first = Math.ceil((stop.position * width) / 100 - 0.5)
    const last = Math.min(width - 1, Math.floor((next.position * width) / 100 - 0.5))
    fit({ position: stop.position, rgb: hexToRgb(stop.color) }, { position: next.position, rgb: hexToRgb(next.color) }, first, last)
  })
  return out
}

// Null when the browser will not paint or read the strip; the caller then samples.
export async function paintedStops(stops) {
  try {
    const css = gradientCss('Linear', 90, stops, undefined, 'srgb').replace('90deg', '90deg in oklch')
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${STRIP}" height="4"><foreignObject width="${STRIP}" height="4"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${STRIP}px;height:4px;background:${css}"></div></foreignObject></svg>`
    const image = new Image()
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = STRIP
    canvas.height = 4
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(image, 0, 0)
    const { data } = ctx.getImageData(0, 1, STRIP, 1)
    // An unpainted strip is see-through, never a gradient.
    if (data[3] !== 255 || data[data.length - 1] !== 255) return null
    // CSS writes whole percents, so the stops are fitted at those.
    return fitStops(stops.map((s) => ({ color: s.color, position: Math.round(s.position) })), (i) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]])
  } catch {
    return null
  }
}
