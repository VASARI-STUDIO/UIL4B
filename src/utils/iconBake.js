// The customiser's stroke edits and the frame they need, in one place.
//
// A wider stroke, a square end or a mitred corner paints OUTSIDE the path, and a rotation turns
// the box. The pack's viewBox only has room for its own stroke, so a heavy or sharp edit used to
// come out clipped at the edge of the file. `measureBake` works out how far the paint can reach
// and the viewBox that holds it; the exported SVG (copy, download, PNG, save, the size rail and
// the line-style tiles) and the Stage preview all read it, so none of them can disagree.
// The file's width and height are never touched: only the viewBox grows.
//
// Only elements that really draw a stroke are edited. A filled shape in a mixed glyph keeps
// its fill and gets no stroke.

import { NEAR, isLoop, joinLines, parseLines, sharpCorners } from './iconJoins.js'
import { canPinWithVectorEffect, parseViewBoxRect, roundAttr, strokeAttrForPx, transformScale } from './iconStroke.js'

/** Where a mitred corner is cut to a bevel: 4, as SVG has it, keeps every point down to 29 degrees. */
export const MITER_LIMIT = 4
const STUB_LIMIT = 2 // for a shape with a point longer than the line that makes it
// The room every sharp-cornered icon gets, enough for a 60 degree point. One figure for all keeps the
// icons of a set at one size; an icon whose own point goes past it gets what that point needs.
const MITER_ROOM = 2

export const SHAPE_TAGS = new Set(['path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon'])

const NON_DRAWING = new Set(['defs', 'clippath', 'mask', 'symbol', 'pattern', 'marker', 'lineargradient', 'radialgradient', 'filter'])
const NO_PAINT = new Set(['none', 'transparent'])

// A presentation value from the attribute or an inline style, whichever the element sets.
function ownValue(el, name) {
  const style = el.getAttribute?.('style')
  if (style) {
    const m = new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`, 'i').exec(style)
    if (m) return m[1].trim()
  }
  const attr = el.getAttribute?.(name)
  return attr != null && attr.trim() !== '' ? attr.trim() : null
}

// The value an element ends up with: its own, else its nearest ancestor's up to the root.
function inherited(el, name, root) {
  for (let n = el; n && n.nodeType === 1; n = n.parentNode) {
    const v = ownValue(n, name)
    if (v !== null) return v
    if (n === root) break
  }
  return null
}

function inNonDrawing(el, root) {
  for (let n = el; n && n.nodeType === 1; n = n.parentNode) {
    if (NON_DRAWING.has(String(n.localName).toLowerCase())) return true
    if (n === root) break
  }
  return false
}

/** How far a stroke of painted width `w` can reach from the path, for this end and corner. */
export function strokeReach(w, cap, join) {
  const f = Math.max(join === 'miter' ? MITER_ROOM : 1, cap === 'square' ? Math.SQRT2 : 1)
  return (w / 2) * f
}

/**
 * The viewBox rectangle for a base box grown by `pad` on every side and turned by `rotate`
 * degrees about its centre (the bounds of the turned box).
 */
export function framedBox(base, pad, rotate = 0) {
  const hw = base.w / 2 + pad
  const hh = base.h / 2 + pad
  const rad = (Number(rotate) || 0) * Math.PI / 180
  const c = Math.abs(Math.cos(rad))
  const s = Math.abs(Math.sin(rad))
  const rw = c * hw + s * hh
  const rh = s * hw + c * hh
  const cx = base.x + base.w / 2
  const cy = base.y + base.h / 2
  const r = (n) => Math.round(n * 10000) / 10000
  return { x: r(cx - rw), y: r(cy - rh), w: r(rw * 2), h: r(rh * 2) }
}

// The elements of `svg` that draw a stroke, each with the scale it is drawn at and the width it
// starts with, and whether any element sits in a scaled group.
function strokedRows(svg) {
  const els = [svg, ...svg.querySelectorAll('*')].filter((el) => !inNonDrawing(el, svg))
  // An icon the pack lists as a stroke set but whose markup names no stroke at all is drawn
  // with the root stroke the bake gives it, so every shape in it is stroked.
  const explicit = els.some((el) => { const v = ownValue(el, 'stroke'); return v !== null && !NO_PAINT.has(v.toLowerCase()) })
  const scaleOf = (el) => {
    let k = 1
    for (let n = el; n && n.nodeType === 1; n = n.parentNode) {
      k *= transformScale(n.getAttribute('transform'))
      if (n === svg) break
    }
    return k
  }
  const rows = []
  let anyScaled = false
  for (const el of els) {
    const k = scaleOf(el)
    if (k !== 1) anyScaled = true
    const paint = inherited(el, 'stroke', svg)
    const stroked = paint === null ? !explicit : !NO_PAINT.has(paint.toLowerCase())
    if (!stroked) continue
    const own = inherited(el, 'stroke-width', svg)
    const w0 = own === null ? 1 : parseFloat(own)
    if (!Number.isFinite(w0) || w0 === 0) continue
    rows.push({ el, k, w0, attr: null })
  }
  return { rows, anyScaled }
}

/**
 * How far a sharp corner of this shape may reach. The eaves of a house can be a 2-unit line folded
 * back under the roof; a full point there would be longer than the line itself and read as a barb.
 */
export function miterLimitOf({ el, w0 }) {
  if (String(el.localName).toLowerCase() !== 'path') return MITER_LIMIT
  return sharpCorners(el.getAttribute('d'), MITER_LIMIT).some((c) => c.reach > STUB_LIMIT && c.arm < (c.reach * w0) / 2) ? STUB_LIMIT : MITER_LIMIT
}

/**
 * What the edits do to this drawing, without changing it.
 *
 * `svg` is a parsed or live <svg> element. Returns the elements that draw a stroke with the
 * width to write for each, the viewBox that holds the result, and whether the file may pin
 * its width with `vector-effect`. `frame` is null when the viewBox can stay as it is.
 */
export function measureBake(svg, { size, stroke, absStroke = false, cap, join, rotate = 0 }) {
  const hasBox = !!svg.getAttribute('viewBox')
  const base = parseViewBoxRect(svg.getAttribute('viewBox'))
  const { rows, anyScaled } = strokedRows(svg)
  const shapes = rows.filter((r) => SHAPE_TAGS.has(String(r.el.localName).toLowerCase()))
  const ceiling = Math.max(base.w, base.h)
  const points = join !== 'miter' ? [] : shapes.map((r) => (String(r.el.localName).toLowerCase() === 'path' && r.k === 1
    ? sharpCorners(r.el.getAttribute('d'), miterLimitOf(r)).filter((c) => c.reach > MITER_ROOM) : []))
  const frameFor = (pad) => framedBox(base, pad, rotate)
  let pad = 0
  // A Fixed stroke is pixels, so its width in units depends on the frame it is drawn in, which
  // depends on the width. A few passes settle it; Relative reads the pack's own box and settles at once.
  for (let pass = 0; pass < (absStroke ? 5 : 1); pass += 1) {
    const f = frameFor(pad)
    const box = absStroke ? { w: f.w, h: f.h } : { w: base.w, h: base.h }
    let need = 0
    for (const r of rows) {
      r.attr = strokeAttrForPx({ px: stroke, size, viewBox: box, absolute: absStroke, inside: r.k })
    }
    shapes.forEach((r, i) => {
      const painted = (r.attr ?? r.w0) * r.k
      need = Math.max(need, strokeReach(painted, cap, join) - (r.w0 * r.k) / 2)
      for (const c of points[i] || []) {
        const x = c.at[0] + c.face[0] * c.reach * painted / 2
        const y = c.at[1] + c.face[1] * c.reach * painted / 2
        need = Math.max(need, base.x - x, x - base.x - base.w, base.y - y, y - base.y - base.h)
      }
    })
    need = Math.min(Math.max(0, need), ceiling)
    if (Math.abs(need - pad) < 1e-4) { pad = need; break }
    pad = need
  }
  const frame = frameFor(pad)
  const grown = Math.abs(frame.w - base.w) > 1e-6 || Math.abs(frame.h - base.h) > 1e-6
  const pin = !!absStroke && canPinWithVectorEffect({ size, viewBox: { w: frame.w, h: frame.h }, scaledGroups: anyScaled })
  return { rows, frame: hasBox && grown ? frame : null, pad, pin }
}

/** The viewBox attribute text for a frame. */
export function viewBoxText(f) {
  return `${roundAttr(f.x)} ${roundAttr(f.y)} ${roundAttr(f.w)} ${roundAttr(f.h)}`
}

// DOTS. Packs draw a dot as a line of nearly no length (`M12 17h.01`) and let its round or square
// end paint it. A flat end adds nothing past the line, so the dot would vanish: it keeps a round
// end instead. A line counts as a dot when it is no longer than this share of its own stroke width:
// packs draw pips up to a third of the stroke long (0.5 on 1.5), and short rays start just above it.
const DOT_SHARE = 0.34

const PATH_ARGS = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 }
const NUMBER = /[\s,]*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)/iy
const FLAG = /[\s,]*([01])/y
const COMMAND = /[\s,]*([a-z])/iy

// The most an arc can measure, from its radii and the straight distance between its ends.
function arcReach(rx, ry, large, chord) {
  const lo = Math.min(Math.abs(rx), Math.abs(ry))
  const hi = Math.max(Math.abs(rx), Math.abs(ry))
  if (!lo || !chord) return chord
  return large ? 2 * Math.PI * Math.max(hi, chord) : chord * (Math.PI / 2) * (hi / lo)
}

/**
 * The separate lines of a path: the text that draws each one, where it starts, its length (never
 * under the true length) and whether it is closed. Null when the data does not parse.
 */
function subpaths(d) {
  const text = String(d ?? '')
  const out = []
  let at = 0
  let x = 0
  let y = 0
  let part = null
  let ctrl = null // the last control point, for a smooth curve that continues it
  let last = ''
  const read = (re) => {
    re.lastIndex = at
    const m = re.exec(text)
    if (m) at = re.lastIndex
    return m ? m[1] : null
  }
  while (/[^\s,]/.test(text.slice(at))) {
    const from = at
    const cmd = read(COMMAND)
    const kind = cmd?.toLowerCase()
    if (!cmd || !(kind in PATH_ARGS) || (!part && kind !== 'm')) return null
    const rel = cmd === kind
    if (kind === 'z') {
      part.closed = true
      part.length += Math.hypot(part.x - x, part.y - y)
      x = part.x; y = part.y
      part.body += text.slice(from, at)
      last = kind
      continue
    }
    let first = true
    for (;;) {
      const v = []
      for (let i = 0; i < PATH_ARGS[kind]; i += 1) {
        const n = read(kind === 'a' && (i === 3 || i === 4) ? FLAG : NUMBER)
        if (n === null) break
        v.push(Number(n))
      }
      if (!v.length && !first) break
      if (v.length < PATH_ARGS[kind]) return null
      const ox = rel ? x : 0
      const oy = rel ? y : 0
      if (kind === 'm' && first) {
        x = ox + v[0]; y = oy + v[1]
        // Numbers after a move are lines, so the text that follows it needs its own command.
        part = { x, y, length: 0, draws: false, closed: false, body: '', lead: rel ? 'l' : 'L' }
        out.push(part)
        part.from = at
        first = false
        last = kind
        continue
      }
      // Drawing on after a close starts a new line from the same point.
      if (part.closed) {
        part = { x, y, length: 0, draws: false, closed: false, body: '', lead: '' }
        out.push(part)
      }
      let nx = x
      let ny = y
      if (kind === 'h') nx = ox + v[0]
      else if (kind === 'v') ny = oy + v[0]
      else { nx = ox + v[v.length - 2]; ny = oy + v[v.length - 1] }
      const pts = [[x, y]]
      if ('st'.includes(kind)) pts.push(ctrl && (kind === 's' ? 'cs' : 'qt').includes(last) ? [2 * x - ctrl[0], 2 * y - ctrl[1]] : [x, y])
      if ('csq'.includes(kind)) for (let i = 0; i < v.length - 2; i += 2) pts.push([ox + v[i], oy + v[i + 1]])
      ctrl = pts.length > 1 ? pts[pts.length - 1] : null
      pts.push([nx, ny])
      if (kind === 'a') part.length += arcReach(v[0], v[1], v[3] === 1, Math.hypot(nx - x, ny - y))
      else for (let i = 1; i < pts.length; i += 1) part.length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
      part.draws = true
      x = nx; y = ny
      last = kind
      first = false
    }
    if (kind === 'm') {
      const rest = text.slice(part.from, at)
      part.body = rest.trim() ? part.lead + rest.replace(/^[\s,]+/, '') : ''
    } else part.body += text.slice(from, at)
  }
  return out
}

const partText = (p) => `M${roundAttr(p.x)} ${roundAttr(p.y)}${p.body.trim()}`

// Take the parts of `rows` that `pick` chooses out into paths of their own, straight after the path
// they came from and with the same attributes. A path that is chosen whole is used as it is.
// `pick(part, w0, i, d)` gets each separate line of a path; it returns the text to draw, or null.
function takeParts(svg, rows, pick) {
  const taken = []
  for (const { el, w0 } of rows) {
    if (String(el.localName).toLowerCase() !== 'path') continue
    const d = el.getAttribute('d')
    const parts = subpaths(d)
    const own = parts?.map((p, i) => pick(p, w0, i, d)) || []
    if (!own.some(Boolean)) continue
    const lines = parts.filter((p, i) => !own[i])
    const text = own.filter(Boolean).join('')
    if (!lines.some((p) => p.draws || p.closed)) {
      if (parts.some((p, i) => own[i] && own[i] !== partText(p))) el.setAttribute('d', text)
      taken.push(el)
      continue
    }
    const part = el.cloneNode(true)
    part.removeAttribute('id')
    part.setAttribute('d', text)
    el.setAttribute('d', lines.map(partText).join(''))
    el.parentNode.insertBefore(part, el.nextSibling)
    taken.push(part)
  }
  return taken
}

/**
 * The stroked elements in `svg` that are dots. A path that holds dots and longer lines is split
 * first: its dots move to a path of their own straight after it, with the same attributes.
 */
export function takeDots(svg, rows = strokedRows(svg).rows) {
  const dots = []
  // `w0` is the pack's own width, so what counts as a dot never depends on the edits.
  for (const { el, w0 } of rows) {
    const num = (name) => parseFloat(el.getAttribute(name)) || 0
    const limit = w0 * DOT_SHARE
    const tag = String(el.localName).toLowerCase()
    if (tag === 'line') {
      if (Math.hypot(num('x2') - num('x1'), num('y2') - num('y1')) <= limit) dots.push(el)
    } else if (tag === 'polyline') {
      const n = (el.getAttribute('points') || '').match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi)?.map(Number) || []
      let length = 0
      for (let i = 3; i < n.length; i += 2) length += Math.hypot(n[i - 1] - n[i - 3], n[i] - n[i - 2])
      if (n.length > 3 && length <= limit) dots.push(el)
    }
  }
  // A closed shape has no ends, unless it has no length at all.
  return [...dots, ...takeParts(svg, rows, (p, w0) => ((p.closed ? p.length === 0 : p.draws && p.length <= w0 * DOT_SHARE) ? partText(p) : null))]
}

const SMALL_LOOP = 0.6 // of the box, measured round the loop: a circle a stroke can fill to the middle

/**
 * The circles and other smooth loops in `svg`, in paths of their own. They always take a round end,
 * which never shows on a loop and fills the middle of a small one. `closedOnly` leaves the open ones
 * where they are, for lines that have round ends already.
 */
export function takeLoops(svg, rows = strokedRows(svg).rows, { closedOnly = false } = {}) {
  const box = parseViewBoxRect(svg.getAttribute('data-ig-vb') || svg.getAttribute('viewBox'))
  const size = Math.max(box.w, box.h)
  let read = null
  return takeParts(svg, rows, (p, w0, i, d) => {
    if (read?.d !== d) read = { d, lines: parseLines(d) }
    const line = read.lines?.[i]
    if (!line || !isLoop(line, size * NEAR)) return null
    if (!p.closed) return closedOnly ? null : partText(p)
    // Closed for good, a small loop loses the end that fills it, so it is left open where it meets.
    return p.length < size * SMALL_LOOP ? partText(p).replace(/z\s*$/i, '') : null
  })
}

/**
 * Make lines that meet one line with a real corner, so a flat or square end never shows at a
 * meeting point (src/utils/iconJoins.js). `turnBack` keeps an end that stops on a corner from showing
 * past it: a square end always would, and a round one fills a bevel back in. Returns the
 * rows that are still in the drawing.
 */
export function joinStrokes(svg, rows = strokedRows(svg).rows, { turnBack = true } = {}) {
  const base = parseViewBoxRect(svg.getAttribute('data-ig-vb') || svg.getAttribute('viewBox'))
  const removed = joinLines(svg, rows.filter((r) => SHAPE_TAGS.has(String(r.el.localName).toLowerCase())), {
    box: Math.max(base.w, base.h), look: (el, name) => inherited(el, name, svg), dot: (w0) => w0 * DOT_SHARE, turnBack,
  })
  return rows.filter((r) => !removed.includes(r.el))
}

/** The end a dot is drawn with when the lines around it end in `cap`. */
export function dotCap(cap) {
  return cap === 'butt' ? 'round' : cap
}

/** Write a measured bake into `svg`: width, ends, corners and the miter limit, on stroked elements only. */
export function applyBake(svg, plan, { cap, join }) {
  const { rows } = plan
  for (const [i, { el, attr }] of rows.entries()) {
    if (attr != null) el.setAttribute('stroke-width', String(attr))
    if (plan.pin && SHAPE_TAGS.has(String(el.localName).toLowerCase())) el.setAttribute('vector-effect', 'non-scaling-stroke')
    if (cap) el.setAttribute('stroke-linecap', cap)
    if (join) el.setAttribute('stroke-linejoin', join)
    if (join === 'miter') el.setAttribute('stroke-miterlimit', String(miterLimitOf(rows[i])))
  }
  // After the writes, so a dot split from its path carries them too.
  if (cap && (cap !== 'round' || join === 'bevel')) for (const el of takeLoops(svg, rows, { closedOnly: cap === 'round' })) el.setAttribute('stroke-linecap', 'round')
  if (cap === 'butt') for (const el of takeDots(svg, rows)) el.setAttribute('stroke-linecap', dotCap(cap))
  if (plan.frame) svg.setAttribute('viewBox', viewBoxText(plan.frame))
}

/**
 * Everything a line icon's file needs: lines that meet are joined, the frame is measured on the
 * result and the choices are written. Round ends with round corners draw the same either way, so
 * the pack's own paths are kept.
 */
export function bakeStroke(svg, opts) {
  const { cap = 'round', join = 'round' } = opts
  if (cap !== 'round' || join !== 'round') joinStrokes(svg, undefined, { turnBack: cap === 'square' || (cap === 'round' && join === 'bevel') })
  const plan = measureBake(svg, opts)
  applyBake(svg, plan, opts)
  return plan
}

/** Whether any drawn element names a stroke of its own (the bake then leaves the root's alone). */
export function namesAStroke(svg) {
  return [svg, ...svg.querySelectorAll('*')].some((el) => {
    if (inNonDrawing(el, svg)) return false
    const v = ownValue(el, 'stroke')
    return v !== null && !NO_PAINT.has(v.toLowerCase())
  })
}
