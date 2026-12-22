// Project covers: pages drawn from a project's own name, colours, fonts and type scale.
//
// Pure. coverArt() returns a tree of plain objects ({ tag, attrs, children }) with React's
// attribute names, never markup, so a project name or a font name can only ever become a text
// node or an attribute value. Text is measured by the injected `measure`; in a browser it
// falls back to a canvas.

import { partsPresent } from '../../utils/userHome.js'
import { KIND, coverChoice } from './coverKinds.js'

export { KIND, coverChoice }

/* ── Colour: OKLCH, so steps are even to the eye and stay in one hue ── */
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const gam = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)
const rgb = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255))
const lum = (h) => { const [r, g, b] = rgb(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
export const ratio = (a, b) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }

/** '#RRGGBB' in capitals for a 3 or 6 digit hex, else null. */
export function toHex(value) {
  if (typeof value !== 'string' || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)) return null
  return (value.length === 4 ? '#' + [...value.slice(1)].map((c) => c + c).join('') : value).toUpperCase()
}

export function lch(colour) {
  const [r, g, b] = rgb(colour)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), Math.atan2(B, A)]
}

// Chroma comes down until the colour fits the screen.
export function hex(L, chroma, h) {
  for (let C = chroma; ; C *= 0.94) {
    const A = C * Math.cos(h)
    const B = C * Math.sin(h)
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
    const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
    const v = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    if (C < 0.002 || v.every((x) => x > -0.0005 && x < 1.0005)) {
      return '#' + v.map((x) => Math.round(gam(Math.min(1, Math.max(0, x))) * 255).toString(16).padStart(2, '0')).join('').toUpperCase()
    }
  }
}

/** The same hue at another lightness. */
export const at = (h, L, s = 1) => { const [, C, H] = lch(h); return hex(L, C * s, H) }
export const ramp = (h, n, hi, lo) => Array.from({ length: n }, (_, i) => { const L = hi - ((hi - lo) * i) / (n - 1); return at(h, L, Math.max(0.25, 1 - ((L - 0.6) / 0.42) ** 2)) })
const best = (bg, own) => own.filter((c) => c !== bg).sort((a, b) => ratio(bg, b) - ratio(bg, a))[0]
/** White or near black, whichever reads better; true black for the mid tones where neither reaches 4.5. */
export const on = (bg) => { const c = best(bg, ['#FFFFFF', '#141416']); return ratio(bg, c) >= 4.5 ? c : '#000000' }
/** One colour becomes a small sample brand: itself, a paper, a partner and an ink. */
export const grow = (c) => { const [, C, H] = lch(c); return [c, hex(0.95, Math.min(0.02, C * 0.2), H), hex(0.77, Math.max(0.1, C * 0.8), H + 0.85), hex(0.23, Math.min(0.04, C * 0.4), H)] }

/* ── Sample brands ── */
export const PICKS = ['#6B2E4F', '#B8452E', '#D9A22B', '#4C7A3F', '#23395D', '#7A5BD0']
const HOUSE = grow(PICKS[0])
HOUSE[2] = '#D9A22B'
/** The labelled sample, redrawn in a held colour when there is one. */
export const sampleView = (held) => ({ id: 'sample', name: 'Juniper Row', colours: toHex(held) ? grow(toHex(held)) : HOUSE, fonts: ['Sora', 'Inter'], scale: null, cover: null })
export const SECOND_SAMPLE = Object.freeze({ id: 'sample2', name: 'Marlow and Finch', colours: ['#23395D', '#F3EFE4', '#D9A22B', '#141C2B'], fonts: ['Fraunces', 'Work Sans'], scale: null, cover: null })

/* ── A saved project, reduced to what a cover needs ── */
const UNTITLED = 'Untitled project'
const cleanName = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '') || UNTITLED
/** A font family safe to put in a font list and a stylesheet address, else null. */
export function safeFamily(value) {
  const name = typeof value === 'string' ? value.trim() : ''
  return /^[\p{L}\p{N} _.+-]{1,80}$/u.test(name) ? name : null
}

export function coverView(project) {
  const design = project?.design || {}
  // Only what the person set: an untouched default is not theirs.
  const set = partsPresent(design)
  const colours = set.palette && Array.isArray(design.palette?.colors) ? design.palette.colors.map(toHex).filter(Boolean) : []
  const heading = safeFamily(design.fonts?.heading?.family)
  const body = safeFamily(design.fonts?.body?.family)
  const base = Number(design.typeScale?.base)
  const step = Number(design.typeScale?.ratio)
  return {
    id: project?.id ?? null,
    name: cleanName(project?.name),
    colours,
    fonts: set.fonts && heading && body ? [heading, body] : null,
    scale: set['type-scale'] && base >= 4 && base <= 96 && step >= 1 && step <= 2 ? [base, step] : null,
    cover: coverChoice(project?.cover),
  }
}

/* ── Picking a page ── */
export const kindOf = (p) => coverChoice(p.cover) || (!p.colours.length ? 'blank'
  : p.name.length > 28 ? 'poster'
    : p.fonts ? (p.scale ? 'type' : p.colours.length > 3 ? 'split' : 'page')
      : p.colours.length > 1 ? 'fields' : /^[IJLT]/i.test(p.name) ? 'page' : 'letter')

/** The covers worth offering for this project, the current one always among them. */
export function kindsFor(p) {
  const now = kindOf(p)
  return Object.keys(KIND).filter((k) => k === now || ((k !== 'type' || !!p.fonts || !!p.scale) && (k !== 'poster' || p.name.length > 28)))
}

/* ── Drawing kit ── */
const n1 = (x) => Math.round(x * 100) / 100
const el = (tag, attrs, children = []) => ({ tag, attrs, children })
const rect = (x, y, width, height, fill, more) => el('rect', { x: n1(x), y: n1(y), width: n1(Math.max(0, width)), height: n1(Math.max(0, height)), fill, ...more })

/** A tree from coverArt() as elements: toElement(tree, React.createElement). */
export function toElement(node, create, key) {
  if (typeof node === 'string') return node
  return create(node.tag, key === undefined ? node.attrs : { ...node.attrs, key }, ...node.children.map((child, i) => toElement(child, create, i)))
}

/* ── Type setting. Drawn at the real size of the frame, so 12 here is 12 on the screen. ── */
const TIGHT = -0.022
const LEAD = 1.04
const CAP = 0.72
/** From this width up, nothing on a cover is set under 12px. Smaller pictures are thumbnails. */
export const READABLE_FROM = 170
const floorFor = (W) => (W >= READABLE_FROM ? 12 : 5.5)
const fam = (f) => (safeFamily(f) ? `'${safeFamily(f)}',Switzer,sans-serif` : 'Switzer,sans-serif')
/** The weight a heading family is drawn (and so loaded) at. */
export const headingWeight = (f) => ({ Fraunces: 600, Sora: 600 })[f] || (f ? 700 : 600)

let ctx
function canvasMeasure(text, font) {
  if (ctx === undefined) ctx = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  if (!ctx) {
    const width = [...text].length * parseFloat(/([\d.]+)px/.exec(font)[1]) * 0.6
    return { width, actualBoundingBoxLeft: 0, actualBoundingBoxRight: width }
  }
  ctx.font = font
  return ctx.measureText(text)
}

function setter(measure) {
  const size100 = (s, f, w) => measure(s, `${w} 100px ${f}`)
  // Measured at the drawn size: some fonts change width as they grow.
  const wideOf = (s, f, w, z) => measure(s, `${w} ${n1(z)}px ${f}`).width * 1.01 + s.length * TIGHT * z

  const setIn = (s, f, w, W, z) => {
    const out = []
    s.split(/(?<=,)\s+/).forEach((phrase, g) => {
      let line = ''
      for (const word of phrase.split(' ')) {
        const next = line ? line + ' ' + word : word
        if (!line || wideOf(next, f, w, z) <= W) line = next
        else { out.push([line, g]); line = word }
      }
      out.push([line, g])
    })
    return out
  }

  // The text cut to a width, ending in an ellipsis. `force` adds the ellipsis to text that fits.
  const cut = (s, f, w, W, z, force = false) => {
    if (!force && wideOf(s, f, w, z) <= W) return s
    const chars = [...s]
    while (chars.length > 1 && wideOf(chars.join('').trimEnd() + '…', f, w, z) > W) chars.pop()
    return chars.join('').trimEnd() + '…'
  }

  // The smallest size allowed and still too long: break long words, keep the lines that fit, say there is more.
  const clipped = (s, f, w, W, H, z) => {
    const words = []
    for (const word of s.split(' ')) {
      let part = ''
      for (const ch of word) {
        if (part && wideOf(part + ch, f, w, z) > W) { words.push(part); part = ch } else part += ch
      }
      words.push(part)
    }
    const all = setIn(words.join(' '), f, w, W, z)
    const room = Math.max(1, Math.floor((H - CAP * z) / (LEAD * z)) + 1)
    const out = all.slice(0, room)
    if (all.length > room) { const [last, g] = out[room - 1]; out[room - 1] = [cut(last, f, w, W, z, true), g] }
    return { z, out, clipped: true }
  }

  // The largest size at which whole words fit. A comma starts a new line, and g counts the phrase a line belongs to.
  const fitTo = (s, f, w, W, H, max, floor) => {
    for (let z = Math.max(max, floor); ; z = Math.max(floor, z * 0.97)) {
      const out = setIn(s, f, w, W, z)
      if ((out.length - 1) * LEAD * z + CAP * z <= H && out.every(([l]) => wideOf(l, f, w, z) <= W)) return { z, out }
      if (z <= floor) return clipped(s, f, w, W, H, z)
    }
  }

  const fit = (s, f, w, W, H, max, floor) => {
    let found = fitTo(s, f, w, W, H, max, floor)
    if (found.clipped) return found
    // A stray short last line, or a short word alone on a line: go down a little in size until it joins another.
    const stray = ({ z, out }) => { const v = out.map(([l]) => wideOf(l, f, w, z)); return out.length > 2 && (v[v.length - 1] < Math.max(...v) * 0.36 || out.some(([l]) => /^\S{1,3}$/.test(l))) }
    if (stray(found)) {
      for (let q = 0.97; q > 0.74 && found.z * q >= 12.5; q -= 0.03) {
        const t = { z: found.z * q, out: setIn(s, f, w, W, found.z * q) }
        if (t.out.length < found.out.length && !stray(t)) { found = t; break }
      }
    }
    const n = found.out.length
    // Even up the lines: the narrowest measure that keeps the same size and the same number of lines.
    for (let q = 0.97; n > 1 && q > 0.5; q -= 0.03) {
      const t = setIn(s, f, w, W * q, found.z)
      if (t.length !== n || t.some(([l]) => wideOf(l, f, w, found.z) > W)) break
      found.out = t
    }
    return found
  }

  return { size100, wideOf, fit, cut }
}

const text = (x, y, s, z, f, w, fill, { tight = 0, ...more } = {}) =>
  el('text', { x: n1(x), y: n1(y), fontSize: n1(z), fontFamily: f, fontWeight: w, fill, letterSpacing: n1(tight * z), ...more }, [String(s)])

// Set to the letter, not the box: capitals touch the top edge, the first stem touches the left edge.
function print(a, s, x, y, w, h, max, f, wgt, fill, how = 'top') {
  if (!s || w < 40 || h < 8) return []
  const { size100, fit } = a.type
  const { z, out } = fit(s, f, wgt, w, h, max, floorFor(a.W))
  const top = how === 'foot' ? y + h - (out.length - 1) * LEAD * z : y + CAP * z
  return out.map(([l, g], i) => text(x + (size100(l, f, wgt).actualBoundingBoxLeft * z) / 100, top + i * LEAD * z, l, z, f, wgt, typeof fill === 'function' ? fill(g) : fill, { tight: TIGHT }))
}

/* ── Roles: which colour is paper, ink and accent ── */
const PLAIN = { none: true, cols: ['#D3D0C6', '#EDEBE4', '#50504A'], lead: '#D3D0C6', paper: '#EDEBE4', ink: '#50504A', accent: null } // nothing set yet
function roles(cols) {
  if (!cols.length) return PLAIN
  const d = cols.map((c) => [c, ...lch(c)])
  const rest = d.slice(1)
  const [, , C0, H0] = d[0]
  return {
    cols,
    lead: cols[0],
    paper: (rest.find((x) => x[1] > 0.9 && x[0] !== '#FFFFFF') || [hex(0.965, C0 * 0.12, H0)])[0],
    ink: ([...d].sort((a, b) => a[1] - b[1]).find((x) => x[1] < 0.38) || [hex(0.24, C0 * 0.3, H0)])[0],
    accent: (rest.filter((x) => x[2] > 0.09).sort((a, b) => b[2] - a[2])[0] || [null])[0],
  }
}
/* The project's own colour that reads best, as long as it clears 4.5:1. Otherwise plain ink or paper. */
function readable(bg, R) { const c = best(bg, [R.paper, ...R.cols]); return c && ratio(bg, c) >= 4.5 ? c : on(bg) }

/* ── The pages. o: its colours after the first. S: small frame, so no 12px notes. m: the margin. ── */
// A colour that is already the page is left out, so the band never looks as if a piece is missing.
function band(R, W, H, h) {
  const own = R.cols.filter((c) => c !== R.paper)
  const weights = own.map((c, i) => [6, 3, 2, 1, 1][i] || 1)
  const sum = weights.reduce((a, b) => a + b, 0)
  let x = 0
  return own.map((c, i) => { const d = (W * weights[i]) / sum; x += d; return rect(x - d, H - h, d + 0.5, h, c) })
}

const PAGE = {
  // The name on the lead colour, the others as chips in the corner.
  page(a) {
    const { R, o, name, f, w, note, tag, W, H, m, S } = a
    const u = Math.round(H * 0.17)
    const c = R.paper !== R.lead && ratio(R.lead, R.paper) >= 4.5 ? R.paper : readable(R.lead, R)
    const chips = o.slice(0, 4)
    return [rect(0, 0, W, H, R.lead), ...print(a, name, m, m, W - m * 2, H - m * 2 - u, H * 0.3, f, w, c),
      ...chips.map((x, i) => rect(W - (chips.length - i) * u, H - u, u + 0.5, u, x)),
      ...(S ? [] : tag(m, H - m, note, c, W - chips.length * u - m * 2))]
  },
  // A spread: the name, the heading font on the paper colour, and the rest in falling sizes.
  split(a) {
    const { R, o, name, f, w, p, tag, W, H, m, S } = a
    const left = Math.round(W * 0.6)
    const q = [...new Set([o.includes(R.paper) ? R.paper : o[0], o.includes(R.accent) ? R.accent : null, ...o])].filter(Boolean)
    if (!q.length) q.push(R.paper)
    const h1 = Math.round(H * (q.length > 2 ? 0.52 : q.length > 1 ? 0.64 : 1))
    const h2 = q.length > 2 ? Math.round(H * 0.29) : H - h1
    const c = readable(R.lead, R)
    const k = readable(q[0], R)
    const rest = q.slice(2, 5)
    const rw = (W - left) / rest.length
    return [rect(0, 0, left, H, R.lead), ...print(a, name, m, m, left - m * 2, H - m * 2 - (S ? 0 : 24), H * 0.26, f, w, c),
      rect(left, 0, W - left, h1, q[0]), text(left + m * 0.8, h1 - m * 0.8, 'Aa', Math.max(floorFor(W), Math.min(h1 * 0.66, (W - left) * 0.52)), f, w, k, { tight: TIGHT }),
      ...(q[1] ? [rect(left, h1, W - left, h2, q[1])] : []),
      ...rest.map((x, i) => rect(left + i * rw, h1 + h2, rw + 0.5, H - h1 - h2, x)),
      ...(S || R.none ? [] : [...tag(m, H - m, R.lead, c, left - m * 2), ...(p.fonts && h1 > 130 ? tag(left + m * 0.8, m + 9, p.fonts[0], k, W - left - m * 1.6) : [])])]
  },
  // The first letter as tall as the page, the name beside it.
  letter(a) {
    const { R, o, name, f, w, tag, W, H, m, S } = a
    const l = [...name][0].toUpperCase()
    const b = a.type.size100(l, f, w)
    const c = readable(R.lead, R)
    const d = ratio(R.lead, R.paper) >= 1.6 ? R.paper : c
    const z = Math.min((H - m * 2) / CAP, (W * 0.5) / ((b.actualBoundingBoxRight + b.actualBoundingBoxLeft) / 100))
    const iw = ((b.actualBoundingBoxRight + b.actualBoundingBoxLeft) * z) / 100
    const chips = o.slice(0, 3)
    return [rect(0, 0, W, H, R.lead),
      // A mark, not something to read, so it may sit quietly on the page.
      text(W - m - (b.actualBoundingBoxRight * z) / 100, H - m, l, z, f, w, d, { 'data-mark': true }),
      ...print(a, name, m, m, W - iw - m * 3, H * 0.5, H * 0.14, f, w, ratio(R.lead, d) >= 4.5 ? d : c),
      ...chips.flatMap((x, i) => (S ? [rect(m + i * 14, H - m - 12, 12, 12, x)]
        : [rect(m, H - m - 11 - (chips.length - 1 - i) * 22, 14, 14, x), ...(R.none ? [] : tag(m + 22, H - m - (chips.length - 1 - i) * 22, x, c))]))]
  },
  // Type: the project's own scale at its true sizes, or a specimen of its two fonts.
  type(a) {
    const { R, name, f, w, bf, p, tag, W, H, m, S } = a
    const { size100, wideOf, cut } = a.type
    const c = ratio(R.paper, R.lead) >= 4.5 ? R.lead : R.ink
    const k = readable(R.paper, R)
    const bh = Math.round(H * 0.08)
    const end = H - bh - m * 1.3
    let s = []
    if (p.scale) {
      // Always the same steps of the saved scale, two apart. Only the drawing shrinks, never the numbers.
      const [base, r] = p.scale
      const one = name.split(' ')[0]
      let word = one.length > 2 ? one : name
      const x = S ? m : m + 34
      let steps = [5, 3, 1].slice(0, S ? 2 : 3).map((i) => base * r ** i)
      const heightOf = (list) => list.reduce((t, z, i) => t + z * CAP + (i ? list[i - 1] * 0.36 : 0), 0)
      let q = Math.min((end - m) / heightOf(steps), (W - x - m) / wideOf(word, f, w, steps[0]))
      const floor = W >= READABLE_FROM ? 12 : 0
      if (Math.min(...steps) * q < floor) {
        // Too small to read: hold 12px, give up the lower steps that no longer fit, and shorten the word.
        while (steps.length > 1 && heightOf(steps) * (floor / Math.min(...steps)) > end - m) steps = steps.slice(0, -1)
        q = floor / Math.min(...steps)
        word = cut(word, f, w, W - x - m, steps[0] * q)
      }
      let y = m
      steps.forEach((z, i) => {
        const b = y + z * q * CAP
        if (!S) s.push(...tag(m, b, Math.round(z), k))
        s.push(text(x + (size100(word, f, w).actualBoundingBoxLeft * z * q) / 100, b, word, z * q, f, w, i ? R.ink : c, { tight: TIGHT }))
        y = b + z * q * 0.36
      })
    } else {
      const y = Math.round(H * 0.56)
      const x = W * 0.4
      const room = W - x - m
      const z = Math.min(16, room / 18.5)
      // The whole alphabet on one line only when this body face really fits it.
      const long = z >= 12 && a.measure('ABCDEFGHIJKLMNOPQRSTUVWXYZ', `400 ${n1(z)}px ${bf}`).width <= room
      const size = z >= 12 ? z : 13
      const rows = long ? ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789'] : ['ABCDEFGHIJKLM', 'NOPQRSTUVWXYZ', '0123456789']
      s = [...print(a, name, m, m, W - m * 2, y - m * 1.8, H * 0.3, f, w, c), rect(m, y, W - m * 2, 1, k, { opacity: 0.3 }),
        ...(S ? [text(m, y + H * 0.2, 'Aa Bb Cc', Math.max(floorFor(W), H * 0.13), bf, 400, k)]
          : [...tag(m, y + 24, p.fonts?.[0] || 'Switzer', k, x - m - 8), ...(p.fonts ? tag(m, y + 44, p.fonts[1], k, x - m - 8) : []),
            ...rows.map((t, i) => text(x, y + 24 + i * 20, t, size, bf, 400, k))])]
    }
    return [rect(0, 0, W, H, R.paper), ...s, ...band(R, W, H, bh)]
  },
  // Colour first: blocks that meet at a corner.
  fields(a) {
    const { R, o, name, f, w, tag, W, H, m, S } = a
    const bg = o.includes(R.paper) ? R.paper : o[0] || R.paper
    const q = o.filter((c) => c !== bg)
    const x = Math.round(W * 0.7)
    const y = Math.round(H * 0.38)
    const s = Math.round((W - x) / 2)
    return [rect(0, 0, W, H, bg), rect(0, y, x, H - y, R.lead),
      ...(q[0] ? [rect(x, 0, W - x, q[1] ? y : H, q[0])] : []),
      ...q.slice(1, 3).map((c, i) => rect(W - s * (i + 1), H - s, s + 0.5, s, c)),
      ...print(a, name, m, y + m + (S ? 0 : 20), x - m * 2, H - y - m * 2 - (S ? 0 : 20), H * 0.21, f, w, readable(R.lead, R), 'foot'),
      ...(S || R.none ? [] : [...tag(m, m + 9, bg, readable(bg, R)), ...tag(m, y + m + 9, R.lead, readable(R.lead, R)), ...(q[0] ? tag(x + m * 0.7, m + 9, q[0], readable(q[0], R)) : [])])]
  },
  // A long name fills the page. The phrase before a comma takes the lead colour.
  poster(a) {
    const { R, name, f, w, W, H, m } = a
    const bh = Math.round(H * 0.08)
    const c = ratio(R.paper, R.lead) >= 4.5 ? R.lead : R.ink
    return [rect(0, 0, W, H, R.paper), ...print(a, name, m, m, W - m * 2, H - m * 2 - bh, H * 0.46, f, w, (g) => (g ? R.ink : c)), ...band(R, W, H, bh)]
  },
  // The name as large as the page allows, set as one block at the foot, with the other colours as full-height stripes.
  crop(a) {
    const { R, o, name, f, w, W, H, m } = a
    const q = o.slice(0, 4)
    const u = Math.round(W * 0.05)
    const low = /[gjpqy]/.test(name.split(' ').pop()) ? H * 0.055 : 0
    return [rect(0, 0, W, H, R.lead), ...q.map((x, i) => rect(W - (q.length - i) * u, 0, u + 0.5, H, x)),
      ...print(a, name, m, m, W - q.length * u - m * 2, H - m * 2 - low, H * 0.46, f, w, readable(R.lead, R), 'foot')]
  },
  // Nothing saved: the name, and three open chips where the colours will go. Page tokens, so it follows the theme.
  blank(a) {
    const { name, f, tag, W, H, m, S } = a
    const u = Math.round(H * 0.17)
    return [rect(0, 0, W, H, 'var(--bg-3)'), ...print(a, name, m, m, W - m * 2, H - m * 2 - u, Math.max(13, H * 0.13), f, 500, 'var(--t2)'),
      ...[3, 2, 1].map((i) => rect(W - m - i * u - 0.5, H - m - u + 0.5, u, u, 'none', { stroke: 'var(--edge)', strokeOpacity: 0.55 })),
      ...(S ? [] : tag(m, H - m, 'No colours yet', 'var(--t2)'))]
  },
}

/**
 * The cover of one project at W by H, as a tree (see toElement).
 * `view` is what coverView() returns; `kind` overrides the choice (the cover picker).
 */
export function coverArt(view, W, H, kind, measure = canvasMeasure) {
  const p = {
    ...view,
    name: cleanName(view.name),
    colours: (view.colours || []).map(toHex).filter(Boolean),
    fonts: view.fonts && safeFamily(view.fonts[0]) && safeFamily(view.fonts[1]) ? view.fonts.map(safeFamily) : null,
  }
  const k = coverChoice(kind) || (kind === 'blank' ? 'blank' : kindOf(p))
  const R = roles(p.colours)
  const bf = fam(p.fonts?.[1])
  const type = setter(measure)
  const tag = (x, y, s, fill, maxW) => {
    if (maxW !== undefined && maxW <= 24) return []
    const value = maxW === undefined ? String(s) : type.cut(String(s), bf, 500, maxW, 12)
    return value ? [text(x, y, value, 12, bf, 500, fill)] : []
  }
  const a = {
    p, R, W, H, measure, type, tag, bf,
    name: p.name,
    o: R.cols.filter((c) => c !== R.lead),
    f: fam(p.fonts?.[0]),
    w: headingWeight(p.fonts?.[0]),
    S: W < 300,
    m: Math.round(Math.max(10, Math.min(24, W * 0.054))),
    note: p.fonts ? p.fonts.join(' and ') : R.none ? '' : R.lead,
  }
  return el('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMidYMid slice' }, PAGE[k](a))
}
