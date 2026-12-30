// Project covers: a field in the project's light colour with its name on it, and blocks of its
// other colours. Pure: this file decides what a cover shows, Cover.jsx draws it.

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
const sample = (name, colours, font, cover) => ({ id: 'sample', name, colours, fonts: [font, 'Inter'], scale: null, cover })
/** The labelled sample brand, redrawn in a held colour when there is one. */
export const sampleView = (held, font = 'Outfit', cover = 'split') => sample('Juniper Row', grow(toHex(held) || PICKS[0]), font, cover)
/** One name in three typefaces, for someone signed out. */
export const TYPEFACES = [['Round sans', 'Outfit', 'split'], ['Soft serif', 'Fraunces', 'fields'], ['Wide sans', 'Archivo', 'letter']]
export const SECOND_SAMPLE = Object.freeze({ ...sample('Marlow and Finch', ['#23395D', '#F3EFE4', '#D9A22B', '#141C2B'], 'Fraunces', 'fields'), id: 'sample2' })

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

/* ── Layout ── */
// Three places for the colour blocks. Every stored choice draws as one of them.
export const LAYOUTS = Object.freeze({ split: 'Colours right', fields: 'Colours below', letter: 'Colours left' })
const DRAWN_AS = { split: 'split', page: 'split', type: 'split', fields: 'fields', poster: 'fields', letter: 'letter', crop: 'letter' }

/** The chosen layout, else one picked from the id, so it stays put when the project is renamed. */
export function kindOf(view) {
  const chosen = coverChoice(view.cover)
  if (chosen) return DRAWN_AS[chosen]
  const sum = [...String(view.id ?? '')].reduce((n, c) => n + c.codePointAt(0), 0)
  return Object.keys(LAYOUTS)[sum % 3]
}

/** The weight a heading family is drawn (and so loaded) at. */
export const headingWeight = (f) => ({ Fraunces: 600, Sora: 600, Outfit: 600, Archivo: 800 })[f] || (f ? 700 : 600)

const INK = '#17171A'

/**
 * What one cover shows. The field is the lightest colour; the name takes the first colour (then any
 * other) that reads at 4.5:1 on it, else ink, white or black. `field` is null when no colours are saved.
 */
export function coverPlan(view, kind) {
  const colours = (view.colours || []).map(toHex).filter(Boolean)
  const name = cleanName(view.name)
  const plan = { name, long: name.length > 28, full: name.length > 60, layout: DRAWN_AS[coverChoice(kind)] || kindOf(view), font: safeFamily(view.fonts?.[0]), pair: [...new Set((view.fonts || []).map(safeFamily).filter(Boolean))].join(', '), field: null, ink: null, blocks: [] }
  if (!colours.length) return plan
  const field = [...colours].sort((a, b) => lum(b) - lum(a))[0]
  const ink = colours.find((c) => ratio(field, c) >= 4.5) || (ratio(field, INK) >= 4.5 ? INK : on(field))
  return { ...plan, field, ink, blocks: colours.filter((c) => c !== field) }
}

/** The choices move the colours beside the name, so one colour on its own has nothing to choose. */
export const hasCoverChoice = (view) => coverPlan(view).blocks.length > 0
