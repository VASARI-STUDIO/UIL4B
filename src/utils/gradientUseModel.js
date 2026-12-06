// The glue between the use-first gradient state and everything that was already
// around it: the project's saved gradient, the gallery hand-off and the contrast
// chip on the scene. Pure, so the page reads it and tests assert it.
//
// A use-first state is { type: 'linear' | 'radial' | 'conic' | 'mesh', stops: [{ id, c, p, a }],
// points, base, softness, angle, cx, cy, shape, reach, blend, grain, sel, locks, keep, ... }
// (see gradientPresets.stateFromPreset). The saved gradient (design.gradient) keeps the
// older shape: { stops: [{ color, position, lockColour, lockPosition }], angle, type: 'Linear',
// space: 'oklch' | 'srgb', artwork, source }.

import { TYPE_NAMES, USES, capsFor } from './gradientCapabilities.js'
import { meshId, switchType } from './gradientMesh.js'
import { stateFromPreset, startPreset, coerceState } from './gradientPresets.js'
import { pickTextColour, regionFor } from './gradientInk.js'

const HEX = /^#[0-9a-f]{6}$/i
const NAME_TO_TYPE = Object.fromEntries(Object.entries(TYPE_NAMES).map(([id, name]) => [name, id]))

/** The state a use opens on: its start preset, from the palette when one exists. */
export const initialState = (use, palette) => stateFromPreset(startPreset(use, palette), use)

/**
 * The saved gradient for a state. A mesh is saved as the rail it leaves behind
 * (points then base, evenly spread), so a tool that only reads stops still draws
 * something close; the mesh itself lives in the page's own state.
 */
export function toSavedGradient(state, { source = 'own' } = {}) {
  const list = state.type === 'mesh'
    ? [...state.points.map((p) => p.c), state.base].map((c, i, all) => ({ c, p: Math.round((i / (all.length - 1)) * 100) }))
    : state.stops
  return {
    stops: list.map((s) => ({
      color: s.c,
      position: s.p,
      lockColour: !!(s.id && state.locks?.includes(s.id)),
      lockPosition: false,
    })),
    angle: state.angle,
    type: TYPE_NAMES[state.type === 'mesh' ? 'linear' : state.type] || 'Linear',
    space: state.blend === 'srgb' ? 'srgb' : 'oklch',
    artwork: state.type !== 'mesh' && (state.cx !== 50 || state.cy !== 50) ? { centre: { x: state.cx, y: state.cy } } : null,
    source,
  }
}

/**
 * A state from a saved gradient or a gallery hand-off (`{ stops: [{ color, position }],
 * angle, type, space, centre }`). A stop with no colour takes the next palette colour or
 * the use's start; nothing here keeps a blue default. Returns null when nothing usable is there.
 */
export function stateFromSaved(saved, use, palette) {
  if (!saved || !Array.isArray(saved.stops) || !saved.stops.some((s) => HEX.test(s?.color || ''))) return null
  const base = initialState(use, palette)
  const fallback = base.stops[0].c
  const stops = saved.stops.map((s) => ({
    id: meshId(),
    c: HEX.test(s?.color || '') ? s.color.toUpperCase() : fallback,
    p: Math.min(100, Math.max(0, Math.round(Number(s?.position) || 0))),
    a: 1,
  }))
  const type = NAME_TO_TYPE[saved.type] && NAME_TO_TYPE[saved.type] !== 'mesh' ? NAME_TO_TYPE[saved.type] : 'linear'
  const locks = saved.stops.flatMap((s, i) => (s?.lockColour ? [stops[i].id] : []))
  return coerceState({
    ...base,
    name: saved.name || 'Custom',
    type,
    stops,
    sel: stops[0].id,
    locks,
    angle: Number.isFinite(saved.angle) ? saved.angle : base.angle,
    cx: Number.isFinite(saved.centre?.x) ? saved.centre.x : 50,
    cy: Number.isFinite(saved.centre?.y) ? saved.centre.y : 50,
    blend: saved.space === 'srgb' ? 'srgb' : 'oklch',
  }, use)
}

// The scene's frame ratio (width over height) and, for the App screen, the box the wash
// fills, so the contrast chip judges the colours under the text the way the scene draws them.
const FRAME = { hero: 16 / 9, app: 1.6 / 0.38, icon: 1, post: 0.8 }

/**
 * The contrast chip for a scene: { col, alt, ratio } (the text colour, the other candidate
 * and the worst-case ratio), or null for a use with no text on it (Wallpaper, CSS only).
 */
export function sceneContrast(state, use) {
  const region = regionFor(use, state.textSide)
  if (!region || !FRAME[use]) return null
  const aspect = use === 'post' && state.ratio === '1:1' ? 1 : FRAME[use]
  return pickTextColour(state, region, { aspect, use })
}

/** Whether the chip warns: the worst case misses AA for body text. */
export const contrastLow = (m) => !!m && m.ratio < 4.5

/** What the right panel renders for a state in a use: capsFor, with the inspector heading. */
export function inspectorFor(state, use) {
  const caps = capsFor(state.type, USES[use] ? use : 'css')
  const list = state.type === 'mesh' ? state.points : [...state.stops].sort((a, b) => a.p - b.p)
  const i = Math.max(0, list.findIndex((x) => x.id === state.sel))
  return { caps, heading: `${state.type === 'mesh' ? 'Point' : 'Stop'} ${i + 1} of ${list.length}`, index: i, count: list.length }
}

/**
 * A state from a palette's colours (a palette sent to the page from the library or the
 * Palette Builder): one stop per colour, evenly spaced, capped to what the use takes.
 */
export function stateFromColours(colors, use, palette) {
  if (!Array.isArray(colors) || colors.length < 2) return null
  const last = colors.length - 1
  return stateFromSaved({
    stops: colors.map((color, i) => ({ color, position: Math.round((i * 100) / last) })),
    name: 'From your palette',
  }, use, palette)
}

/**
 * A state from a gallery or link hand-off (`decodeGradientParams`' result). A link opens in
 * the colour space it carries, a library gradient in sRGB, as the card it came from. A mesh
 * becomes this page's own mesh when the use takes one, else the rail it was built from.
 */
export function stateFromHandoff(handoff, use, palette) {
  const st = stateFromSaved({
    stops: handoff.stops,
    angle: handoff.angle,
    type: handoff.type === 'Mesh' ? 'Linear' : handoff.type,
    space: handoff.space || 'srgb',
    centre: handoff.centre,
    name: handoff.name,
  }, use, palette)
  if (!st || handoff.type !== 'Mesh' || !USES[use].types.includes('mesh')) return st
  return coerceState(switchType(st, 'mesh'), use)
}
