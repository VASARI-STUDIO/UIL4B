// The tint ramp a project carries, and how it is derived from its colour.
//
// A project's "Tints" part is `design.tints.scale`: eleven hexes, 50 to 950, of
// the project's active colour. `tintsFor` is the one derivation every automatic
// writer uses: the Tint tool's default ramp (`tintRampForHex`), the colour itself
// at 500, so the Colour Studio, the Tint tool and a project finished without
// either open keep the same ramp for the same colour. Only "Save to project" on
// the Tint tool keeps something else: the ramp as drawn there.
//
// A ramp saved for a colour that is not the project's active one is kept beside
// it in `design.keptTints` ({ ramps: [{ from, scale, curve }], open }), so the
// palette and the project's own ramp are left alone. `open` names the ramp the
// Tint tool reopens on.
//
// `tints.from` records the colour a ramp was made from, so a ramp left behind
// by a palette that has since changed can be told from a current one. DOM-free
// and React-free so a unit test can pin it.

import { tintLabelsFor } from './tintLabels.js'
import { tintRampForHex } from './tintRamp.js'
import { DEFAULT_DESIGN } from '../data/designDefaults.js'

const HEX_RE = /^#[0-9a-f]{6}$/i

/** The colour a project's tints are made from: its active palette colour, else its base. */
export function activeColour(design) {
  const palette = design?.palette || {}
  const colors = Array.isArray(palette.colors) ? palette.colors.filter((c) => HEX_RE.test(String(c))) : []
  const idx = Number.isInteger(palette.activeIdx) ? palette.activeIdx : 0
  return colors[idx] || colors[0] || (HEX_RE.test(String(palette.base)) ? palette.base : null)
}

/**
 * The tints block (settings and the eleven-stop ramp) of `hex`. The three tint
 * settings (`saved`, falling back to the defaults) are carried along for the
 * export ramps that read them; they do not shape this one.
 */
export function tintsFor(hex, saved) {
  const s = saved || {}
  const d = DEFAULT_DESIGN.tints
  const lumBias = Number.isFinite(Number(s.lumBias)) ? Number(s.lumBias) : d.lumBias
  const satDecay = Number.isFinite(Number(s.satDecay)) ? Number(s.satDecay) : d.satDecay
  const oled = typeof s.oled === 'boolean' ? s.oled : d.oled
  const scale = tintRampForHex(hex).map((step) => step.hex.toLowerCase())
  return { lumBias, satDecay, oled, scale, from: hex, curve: 0 }
}

/**
 * The tints block for this design's active colour, or null when it has no
 * colour to make one from. A ramp kept for that colour is used as it was saved.
 */
export function deriveTints(design) {
  const hex = activeColour(design)
  if (!hex) return null
  const kept = keptRamps(design).find((r) => sameHex(r.from, hex))
  return { ...tintsFor(hex, design?.tints), ...(kept && { scale: kept.scale, curve: kept.curve || 0, ...(kept.tune && { tune: kept.tune }) }) }
}

/** Does this design already carry a ramp? */
export const hasTints = (design) => Array.isArray(design?.tints?.scale) && design.tints.scale.length > 0

/**
 * The ramp to show or keep for this design, with nobody asked to make one: the
 * saved ramp while it is recorded as made from the active colour, else the one
 * kept for that colour, else the one derived from it. With no colour, the saved ramp, or an empty array.
 */
export function tintScaleOf(design) {
  const hex = activeColour(design)
  if (hasTints(design) && (!hex || tintsCurrent(design))) return design.tints.scale
  return deriveTints(design)?.scale || []
}

const sameHex = (a, b) => String(a).toUpperCase() === String(b).toUpperCase()

const savedShape = (scale) => Array.isArray(scale) && [9, 11, 13].includes(scale.length) && scale.every((c) => HEX_RE.test(String(c)))

// The most ramps a project keeps beside its own.
export const MAX_KEPT = 24

/** The ramps kept beside the project's own, one per colour. */
export const keptRamps = (design) => (Array.isArray(design?.keptTints?.ramps) ? design.keptTints.ramps : [])
  .filter((r) => HEX_RE.test(String(r?.from)) && savedShape(r.scale))

/** The kept ramps of colours the palette does not hold: a download lists these on their own. */
export function extraRamps(design) {
  const held = (Array.isArray(design?.palette?.colors) ? design.palette.colors : []).map((c) => String(c).toUpperCase())
  return keptRamps(design).filter((r) => !held.includes(r.from.toUpperCase()))
}

/**
 * The oldest kept ramp, when saving `board` over `saved` would push it out to make room for a new
 * one; otherwise null.
 */
export function droppedRamp(saved, board) {
  const had = keptRamps(saved)
  const next = keptRamps(board)
  const inNext = (r) => next.some((n) => sameHex(n.from, r.from))
  const added = next.some((n) => !had.some((r) => sameHex(r.from, n.from)))
  return had.length >= MAX_KEPT && added && !inNext(had[0]) ? had[0] : null
}

/**
 * What "Save to project" on the Tint tool changes in the saved copy, and which
 * of three things that was:
 *   first  the project had no palette, so `hex` becomes its first colour
 *   own    `hex` is the active colour, so this is the project's ramp
 *   kept   any other colour: the ramp is kept beside the project's own
 * `ownTints` is the project's ramp as it stood before the tool wrote over it.
 */
export function tintSavePatch(design, { hex, scale, curve = 0, tune, hasPalette, ownTints }) {
  const ramp = { ...tintsFor(hex, design?.tints), scale, curve, ...(tune && { tune }) }
  const others = keptRamps(design).filter((r) => !sameHex(r.from, hex))
  const cleared = design?.keptTints ? { keptTints: { ramps: others.slice(-MAX_KEPT), open: null } } : null
  if (!hasPalette) {
    return { kind: 'first', patch: { palette: { base: hex, colors: [hex], extraColors: [], activeIdx: 0 }, tints: ramp, ...cleared } }
  }
  const active = activeColour(design)
  if (sameHex(active, hex)) return { kind: 'own', patch: { tints: ramp, ...cleared } }
  const own = tintsCurrent({ ...design, tints: ownTints }) ? { curve: 0, ...ownTints } : deriveTints(design)
  // The newest is the open one, so the oldest are the ones dropped.
  return { kind: 'kept', patch: { tints: own, keptTints: { ramps: [...others, { from: hex, scale, curve, ...(tune && { tune }) }].slice(-MAX_KEPT), open: hex } } }
}

/**
 * The ramp a download carries for `hex`: the project's saved ramp when `hex` is
 * the active colour and that ramp is recorded as made from it, else one kept for
 * `hex`, else `tintsFor`'s. A saved ramp keeps its own length (9, 11 or 13 stops).
 */
export function exportRampOf(design, hex) {
  const active = activeColour(design)
  const saved = design?.tints?.scale
  const usable = hasTints(design) && saved.every((c) => HEX_RE.test(String(c))) && tintLabelsFor(saved.length).length === saved.length
  if (usable && active && sameHex(active, hex) && tintsCurrent(design)) return saved
  return keptRamps(design).find((r) => sameHex(r.from, hex))?.scale || tintsFor(hex).scale
}

/**
 * The design a tints page is drawn from: the ramp on screen (`scale`, made from
 * `hex`) as the project's own, with `hex` its active colour. A colour the
 * palette does not hold comes first; the project's saved ramps stay. `mark` is
 * the step the page opens.
 */
export function tintPageDesign(design, hex, scale, mark) {
  const palette = design?.palette || {}, colors = Array.isArray(palette.colors) ? palette.colors : []
  const at = colors.findIndex((c) => sameHex(String(c), hex)), active = activeColour(design)
  const ramps = keptRamps(design).filter((r) => !sameHex(r.from, hex))
  if (tintsCurrent(design) && !sameHex(active, hex)) ramps.push({ from: active, scale: design.tints.scale })
  return {
    ...design,
    palette: at >= 0 ? { ...palette, activeIdx: at } : { ...palette, base: hex, colors: [hex, ...colors], activeIdx: 0 },
    tints: { ...design?.tints, scale, from: hex, ...(mark ? { mark } : null) },
    keptTints: { ...design?.keptTints, ramps },
  }
}

/**
 * How a saved ramp reopens in the Tint tool: its step count, the step its colour
 * sits on (the one nearest 500 when it repeats), its hexes and its curve. The
 * ramp last kept for another colour comes first and also names it (`from`), else
 * the project's current ramp. Null for a ramp with no record, for another
 * colour, or not of 9, 11 or 13 steps.
 */
export function openedRamp(design) {
  const open = design?.keptTints?.open
  const kept = open ? keptRamps(design).find((r) => sameHex(r.from, open)) : null
  if (!kept && !tintsCurrent(design)) return null
  const { scale, from, curve, tune } = kept || design.tints
  if (!savedShape(scale)) return null
  const far = (label) => Math.abs(Number(label) - 500)
  const at = tintLabelsFor(scale.length)
    .filter((_, i) => sameHex(scale[i], from))
    .sort((a, b) => far(a) - far(b))[0]
  if (!at) return null
  // The sliders reopen only while they still make this ramp: a later write can replace the scale and leave them behind.
  const makes = tune && tintRampForHex(from, scale.length, curve || 0, { ...tune, at }).every((s, i) => sameHex(s.hex, scale[i]))
  return { steps: scale.length, at, scale, ...(curve === 1 || curve === 2 ? { curve } : null), ...(makes && { tune }), ...(kept && { from }) }
}

/**
 * Was this ramp made from some other colour than `hex`? True only when the ramp
 * records the colour it was made from (`from`) and that colour differs. A ramp
 * with no record (made before `from` was kept) is not called stale: nothing says
 * which colour it came from, so opening a page leaves it alone.
 */
export function tintsStale(tints, hex) {
  if (!Array.isArray(tints?.scale) || tints.scale.length === 0) return false
  if (typeof tints.from !== 'string' || !HEX_RE.test(tints.from) || !hex) return false
  return !sameHex(tints.from, hex)
}

/**
 * Should opening a page write a ramp for `hex`? Only when the project has none,
 * or its ramp was made from another colour; a current ramp, and a legacy one
 * with no record of its colour, are left as they are.
 */
export const tintsNeedWrite = (tints, hex) => !(Array.isArray(tints?.scale) && tints.scale.length > 0) || tintsStale(tints, hex)

/** Is the ramp recorded as made from the project's active colour? */
export function tintsCurrent(design) {
  const hex = activeColour(design)
  const from = design?.tints?.from
  return hasTints(design) && !!hex && typeof from === 'string' && HEX_RE.test(from) && sameHex(from, hex)
}
