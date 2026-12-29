// What the Gradient tool hands out: the CSS a person copies and the SVG they
// download. Pure functions, shared by the code well and the Save or share menu so
// the two cannot disagree.
import { gradientCss } from '../data/gradientGallery.js'
import { sampleStopsOklch } from '../components/tool/oklch.js'
import { cleanCentre, isDefaultCentre } from './gradientCentre.js'

// The canvas an SVG export is drawn on.
export const SVG_WIDTH = 600
export const SVG_HEIGHT = 400

// A number with at most two decimals (or `digits`) and no trailing zeros ("-0" reads "0").
const num = (n, digits = 2) => String(Number(n.toFixed(digits)))

// CSS gradient value in the chosen space. `in oklch` is a CSS Color 4
// interpolation method and goes after the angle or position part of the function;
// sRGB is the function's default, so it writes nothing.
export function gradientCssIn(type, angle, stops, space, layout, centre) {
  if (type === 'Mesh') return gradientCss(type, angle, stops, layout, space)
  const css = gradientCss(type, angle, stops, undefined, 'srgb', centre)
  if (space !== 'oklch') return css
  const open = css.indexOf('(') + 1
  if (type === 'Radial' && isDefaultCentre(centre)) return `${css.slice(0, open)}in oklch, ${css.slice(open)}`
  const comma = css.indexOf(', ', open)
  return `${css.slice(0, comma)} in oklch${css.slice(comma)}`
}

// The CSS a person copies. An OKLCH gradient gets its sRGB twin on the line
// before it: a browser that cannot read `in oklch` drops the second declaration
// and keeps the first. An sRGB gradient is one clean line.
export function gradientCssText(type, angle, stops, space, layout, centre) {
  const line = `background: ${gradientCssIn(type, angle, stops, space, layout, centre)};`
  if (type === 'Mesh' || space !== 'oklch') return line
  return `background: ${gradientCss(type, angle, stops, undefined, 'srgb', centre)};\n${line}`
}

// The noise tile of the Grain fill (--fx-grain in gradient-fill.css), with its strength built into its
// own transparency: a background layer has no opacity of its own.
export const GRAIN_OPACITY = 0.42
export function grainTile(strength = 100) {
  const alpha = num(GRAIN_OPACITY * strength / 100, 3)
  const lift = ['R', 'G', 'B'].map((c) => `<feFunc${c} type='linear' slope='1.5' intercept='-.25'/>`).join('')
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='n' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'><feTurbulence type='fractalNoise' baseFrequency='.95' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/><feComponentTransfer>${lift}<feFuncA type='linear' slope='${alpha}'/></feComponentTransfer></filter><rect width='120' height='120' filter='url(#n)'/></svg>`
  return `url("data:image/svg+xml,${svg.replace(/%/g, '%25').replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E')}")`
}

// A gradient's background with the Grain fill: the noise is the first layer, laid over the rest.
export function grainPaint(paint, strength) {
  return {
    paint: `${grainTile(strength)} 0 0 / 120px 120px, ${paint}`,
    blend: `overlay${', normal'.repeat(paint.match(/-gradient\(/g).length)}`,
  }
}

// The CSS of a gradient with the Grain fill.
export function grainCssText(type, angle, stops, space, layout, centre, strength = 100) {
  const plain = gradientCssText(type, angle, stops, space, layout, centre)
  if (!strength) return plain
  const lines = plain.split('\n')
  const { paint, blend } = grainPaint(lines.pop().replace(/^background: /, ''), strength)
  return [...lines, `background: ${paint}`, `background-blend-mode: ${blend};`].join('\n')
}

// The linear gradient line CSS draws across a w x h box: it runs through the
// centre along (sin a, -cos a), and its length is |w sin a| + |h cos a|, so the
// 0% and 100% stops sit where the corners' projections land.
export function linearGradientLine(angle, w = SVG_WIDTH, h = SVG_HEIGHT) {
  const rad = (((angle % 360) + 360) % 360) * Math.PI / 180
  const dx = Math.sin(rad), dy = -Math.cos(rad)
  const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2
  const cx = w / 2, cy = h / 2
  return {
    x1: cx - dx * half, y1: cy - dy * half,
    x2: cx + dx * half, y2: cy + dy * half,
    length: half * 2,
  }
}

// The radial gradient CSS draws by default (an ellipse, farthest-corner) as an SVG
// circle squeezed on the y axis. The ellipse reaches the farthest side by the
// centre, then sqrt2 further to the corner; centred, that is w/sqrt2 and h/sqrt2.
export function radialGradientShape(w = SVG_WIDTH, h = SVG_HEIGHT, centre) {
  const c = cleanCentre(centre)
  const cx = w * c.x / 100, cy = h * c.y / 100
  const rx = Math.max(cx, w - cx) * Math.SQRT2, ry = Math.max(cy, h - cy) * Math.SQRT2
  return { cx, cy, r: rx, scaleY: ry / rx }
}

// Standalone, paste-ready SVG for a linear or radial gradient. Conic has no SVG
// gradient element, so callers only offer SVG for linear and radial. SVG
// gradients interpolate in sRGB only, so an OKLCH gradient is exported as sRGB
// stops: `painted` when the page has read them from the browser's own paint
// (gradientPainted.js), else sampled every 5% along the OKLCH path.
export function gradientSvg(type, angle, stops, space = 'srgb', centre, painted) {
  const source = space === 'oklch' ? painted || sampleStopsOklch(stops, 5) : stops
  const stopEls = [...source]
    .sort((a, b) => a.position - b.position)
    .map(s => `      <stop offset="${num(s.position)}%" stop-color="${s.color.toUpperCase()}" />`)
    .join('\n')
  let def
  if (type === 'Radial') {
    const { cx, cy, r, scaleY } = radialGradientShape(SVG_WIDTH, SVG_HEIGHT, centre)
    const transform = `translate(${num(cx)} ${num(cy)}) scale(1 ${num(scaleY, 6)}) translate(${num(-cx)} ${num(-cy)})`
    def = `    <radialGradient id="grad" gradientUnits="userSpaceOnUse" cx="${num(cx)}" cy="${num(cy)}" r="${num(r)}" gradientTransform="${transform}">\n${stopEls}\n    </radialGradient>`
  } else {
    const { x1, y1, x2, y2 } = linearGradientLine(angle)
    def = `    <linearGradient id="grad" gradientUnits="userSpaceOnUse" x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}">\n${stopEls}\n    </linearGradient>`
  }
  return `<svg width="${SVG_WIDTH}" height="${SVG_HEIGHT}" viewBox="0 0 ${SVG_WIDTH} ${SVG_HEIGHT}" xmlns="http://www.w3.org/2000/svg">\n  <defs>\n${def}\n  </defs>\n  <rect width="${SVG_WIDTH}" height="${SVG_HEIGHT}" fill="url(#grad)" />\n</svg>`
}
