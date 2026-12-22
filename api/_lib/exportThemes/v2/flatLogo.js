// A logo drawn in one flat colour, as a single path a kit's website can draw in any colour on any ground. Groups that only move or
// evenly enlarge their shapes are worked into the path. Whatever cannot be flattened without changing how it looks (a second colour, a
// stroke, a gradient, a turn, a clip, text, a picture) returns null, and the page shows the logo as a picture instead.
const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'polygon'])
const SKIP = new Set(['title', 'desc', 'metadata'])
const REFUSED = /^(?:stroke(?!-)|clip-path|mask|filter|style|class|opacity|fill-opacity|href|xlink:href|on.*)$/i
const COLOUR = /^(?:#[0-9a-f]{3}|#[0-9a-f]{6}|currentcolor|black|white)$/
const LENGTH = 20000
const MAX_SVG = 60000   // a longer drawing is shown as the picture it is
const ARGS = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }
const n3 = (n) => String(Math.round(n * 1000) / 1000)
const NUMBER = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/iy

function attrsOf(tag) {
  const out = {}
  for (const m of tag.matchAll(/(?<![\w:-])([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) out[m[1].toLowerCase()] = (m[2] ?? m[3]).trim()
  return out
}

const colourOf = (v) => {
  const c = String(v).toLowerCase()
  if (!COLOUR.test(c)) return null
  if (c === 'white') return '#ffffff'
  if (c === 'black') return '#000000'
  return c.length === 4 ? `#${[...c.slice(1)].map((x) => x + x).join('')}` : c
}

// translate and an even, positive scale, in the order written; null for anything else
function moveOf(text, from) {
  let { s, x, y } = from, rest = String(text)
  for (const m of rest.matchAll(/(?<!\w)(\w+)\s*\(([^)]*)\)/g)) {
    const v = m[2].trim().split(/[\s,]+/).map(Number)
    if (v.some((n) => !Number.isFinite(n))) return null
    if (m[1] === 'translate') { x += s * v[0]; y += s * (v[1] || 0) }
    else if (m[1] === 'scale' && v[0] > 0 && (v.length === 1 || v[1] === v[0])) s *= v[0]
    else if (m[1] === 'matrix' && v.length === 6 && v[0] > 0 && v[0] === v[3] && !v[1] && !v[2]) { x += s * v[4]; y += s * v[5]; s *= v[0] }
    else return null
  }
  return rest.replace(/(?<!\w)(\w+)\s*\(([^)]*)\)/g, '').replace(/[\s,]/g, '') ? null : { s, x, y }
}

// Path data as [letter, numbers] rows, arc flags read one digit at a time ("a1 1 0 01.5.5"); null when it is not path data.
export function readPath(d) {
  const rows = []
  let i = 0, cmd = ''
  const gap = () => { while (i < d.length && /[\s,]/.test(d[i])) i++ }
  for (gap(); i < d.length; gap()) {
    if (/[a-z]/i.test(d[i])) { cmd = d[i++]; if (!(cmd.toUpperCase() in ARGS)) return null } else if (!cmd || /z/i.test(cmd)) return null
    const want = ARGS[cmd.toUpperCase()], v = []
    while (v.length < want) {
      gap()
      if (/a/i.test(cmd) && (v.length === 3 || v.length === 4)) { if (!/[01]/.test(d[i] || '')) return null; v.push(Number(d[i++])); continue }
      NUMBER.lastIndex = i
      const m = NUMBER.exec(d)
      if (!m) return null
      v.push(Number(m[0])); i = NUMBER.lastIndex
    }
    rows.push([cmd, v])
    if (cmd === 'M') cmd = 'L'
    if (cmd === 'm') cmd = 'l'
  }
  return rows.length && /m/i.test(rows[0][0]) ? rows : null
}

function placed(rows, { s, x, y }) {
  return rows.map(([c, v], at) => {
    // a path's first point is absolute even when written with a small m
    const cmd = at === 0 ? 'M' : c, abs = cmd === cmd.toUpperCase(), up = cmd.toUpperCase()
    const dx = abs ? x : 0, dy = abs ? y : 0
    const out = up === 'H' ? [v[0] * s + dx] : up === 'V' ? [v[0] * s + dy]
      : up === 'A' ? [v[0] * s, v[1] * s, v[2], v[3], v[4], v[5] * s + dx, v[6] * s + dy]
        : v.map((n, i) => n * s + (i % 2 ? dy : dx))
    return cmd + out.map(n3).join(' ')
  }).join('')
}

// Twice the signed area of the path's corner points: which way round it is drawn. Shapes drawn opposite ways would cut holes in each other.
function turn(rows) {
  let x = 0, y = 0, sx = 0, sy = 0, sum = 0
  rows.forEach(([c, v], at) => {
    const up = c.toUpperCase(), rel = c !== up && at > 0
    let nx = x, ny = y
    if (up === 'Z') { nx = sx; ny = sy } else if (up === 'H') nx = v[0] + (rel ? x : 0)
    else if (up === 'V') ny = v[0] + (rel ? y : 0)
    else { nx = v[v.length - 2] + (rel ? x : 0); ny = v[v.length - 1] + (rel ? y : 0) }
    if (up === 'M') { sum += x * sy - sx * y; sx = nx; sy = ny } else sum += x * ny - nx * y
    x = nx; y = ny
  })
  return sum + x * sy - sx * y
}

const oval = (cx, cy, rx, ry) => `M${cx - rx} ${cy}A${rx} ${ry} 0 0 1 ${cx} ${cy - ry}A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx} ${cy + ry}A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}Z`

function outline(name, a) {
  const num = (k, d = 0) => (a[k] === undefined ? d : /^-?[\d.]+(?:px)?$/.test(a[k]) ? parseFloat(a[k]) : NaN)
  if (name === 'path') return a.d || null
  if (name === 'polygon') return a.points ? `M${a.points}Z` : null
  if (name === 'circle' || name === 'ellipse') {
    const rx = num(name === 'circle' ? 'r' : 'rx'), ry = num(name === 'circle' ? 'r' : 'ry')
    return rx > 0 && ry > 0 && Number.isFinite(num('cx') + num('cy')) ? oval(num('cx'), num('cy'), rx, ry) : null
  }
  const [x, y, w, h] = [num('x'), num('y'), num('width'), num('height')]
  const r = Math.min(num('rx', num('ry')), w / 2, h / 2)
  if (!(w > 0 && h > 0 && r >= 0 && num('ry', num('rx')) === num('rx', num('ry'))) || !Number.isFinite(x + y)) return null
  if (!r) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`
  return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
}

/** The logo as { d, nz } (nz: filled by the non-zero rule, as SVG does unless told otherwise), or null when it must stay a picture. */
export function flatLogo(svg) {
  if (String(svg).length > MAX_SVG) return null
  const text = String(svg).replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->/g, '')
  if (/<!|<\?/.test(text)) return null
  const stack = [{ fill: '#000000', rule: 'nonzero', s: 1, x: 0, y: 0 }], parts = []
  let skipping = '', colour = null, rule = null, seen = false
  for (const m of text.matchAll(/<(\/?)([\w:-]+)((?:"[^"]*"|'[^']*'|[^'">])*?)(\/?)>/g)) {
    const [, close, tag, raw, self] = m, name = tag.toLowerCase()
    if (skipping) { if (close && name === skipping) skipping = ''; continue }
    if (SKIP.has(name)) { if (!self && !close) skipping = name; continue }
    if (close) { if (name === 'g' || name === 'svg') stack.pop(); continue }
    const group = name === 'g' || (name === 'svg' && !seen)
    if (!group && !SHAPES.has(name)) return null
    seen = true
    const a = attrsOf(raw), top = stack[stack.length - 1]
    if (!top) return null
    if (Object.keys(a).some((k) => REFUSED.test(k) && !(k === 'stroke' && /^none$/i.test(a[k])))) return null
    const at = a.transform === undefined ? top : moveOf(a.transform, top)
    const fill = a.fill === undefined ? top.fill : colourOf(a.fill) || (group && /^none$/i.test(a.fill) ? 'none' : null)
    if (!at || !fill) return null
    const state = { fill, rule: (a['fill-rule'] || top.rule).toLowerCase(), s: at.s, x: at.x, y: at.y }
    if (group) { if (!self) stack.push(state); continue }
    const shape = outline(name, a), rows = shape && readPath(shape)
    if (!rows || fill === 'none' || (colour && colour !== fill) || (rule && rule !== state.rule)) return null
    colour = fill; rule = state.rule
    parts.push({ d: placed(rows, state), turn: Math.sign(turn(rows)) })
  }
  if (!parts.length) return null
  // several shapes read as one only when they are all drawn the same way round, and never under the even-odd rule, where an overlap is a hole
  if (parts.length > 1 && (rule === 'evenodd' || parts.some((p) => p.turn !== parts[0].turn))) return null
  const d = parts.map((p) => p.d).join('')
  return d.length < LENGTH ? { d, nz: rule !== 'evenodd' } : null
}
