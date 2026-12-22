// Changing one colour of a palette from the kit editor. Pure, so `node --test` can import it.
//
// A palette is stored several ways at once: `colors` (what is seen), `baseColors` + `globalAdjust` (what the Palette
// tool re-derives from), and `base`, `overrides`, `extraColors` (what Semantic Colour rebuilds from). All of them are
// rewritten together, so every tool reopens on the new colour with the others as they were.
import { applyAdjust } from '../colors.js'
import { normaliseHex, readSavedPalette, ZERO_ADJUST } from '../paletteAdjust.js'

const shownColours = (palette) => (palette?.colors || []).map((c) => normaliseHex(c))

/** Where `hex` sits in the palette as seen, or -1. */
export const colourIndex = (palette, hex) => {
  const h = normaliseHex(hex)
  return h ? shownColours(palette).indexOf(h) : -1
}

/**
 * The palette with the colour `from` replaced by `to`, or null when the palette doesn't own `from`. `at` says which one
 * when two places hold the same colour.
 */
export function replaceColour(palette, from, to, at) {
  const next = normaliseHex(to)
  const i = normaliseHex(from) && shownColours(palette)[at] === normaliseHex(from) ? at : colourIndex(palette, from)
  const saved = readSavedPalette(palette)
  if (!next || i < 0 || !saved || i >= saved.colors.length) return null
  const shown = shownColours(palette).slice(0, saved.colors.length)
  const nextShown = shown.map((c, k) => (k === i ? next : c))
  // Keep the sliders when some stored colour draws exactly the new one through them. Otherwise the colours as seen
  // become the stored ones and the sliders go to zero, so nothing on screen moves.
  const lens = saved.adjust
  const undone = Object.fromEntries(Object.entries(lens).map(([k, v]) => [k, -v]))
  const raw = normaliseHex(applyAdjust([next], undone)[0])
  const keeps = Boolean(raw) && normaliseHex(applyAdjust([raw], lens)[0]) === next
  const baseColors = keeps ? saved.colors.map((c, k) => (k === i ? raw : c)) : nextShown
  const globalAdjust = keeps ? lens : { ...ZERO_ADJUST }

  const extras = Array.isArray(palette.extraColors) ? palette.extraColors : []
  const roles = Math.max(1, saved.colors.length - extras.length)
  // The Palette tool stores its extras as seen, Semantic Colour as stored; each stays the way it was.
  const extrasAsSeen = extras.every((c, k) => normaliseHex(c) === shown[roles + k])
  const out = {
    ...palette,
    colors: nextShown,
    baseColors,
    globalAdjust,
    extraColors: (extrasAsSeen ? nextShown : baseColors).slice(roles),
    // Every role is pinned, so a new base colour can't regenerate the others.
    overrides: Object.fromEntries(baseColors.slice(0, roles).map((c, k) => [k, c])),
  }
  const base = normaliseHex(palette.base)
  if (base && (base === shown[i] || base === saved.colors[i])) out.base = baseColors[i]
  return out
}

/**
 * The palette an Undo or Redo step leads to, or null when the step no longer applies. `target` is where the step goes and
 * `expected` what it left. When nothing else has touched the colours since, the palette comes back exactly; otherwise only
 * this colour changes, and only while its place still holds the colour the step left there.
 */
export function restoredPalette(now, target, expected, index) {
  if (shownColours(now).join() === shownColours(expected).join()) {
    const saved = readSavedPalette(target)
    return { ...target, baseColors: saved.colors, globalAdjust: saved.adjust, overrides: target.overrides || {}, colourChanges: target.colourChanges || [] }
  }
  const from = expected.colors[index], to = target.colors[index]
  if (shownColours(now)[index] !== normaliseHex(from)) return null
  const next = replaceColour(now, from, to, index)
  return next && { ...next, colourChanges: noteChange(now.colourChanges, from, to) }
}

/** The list of unsaved colour changes, `{ from, to }` with `from` the colour before the first change. */
export function noteChange(changes, from, to) {
  const a = normaliseHex(from), b = normaliseHex(to)
  const list = Array.isArray(changes) ? changes : []
  if (!a || !b || a === b) return list
  const at = list.findIndex((c) => c.to === a)
  if (at < 0) return [...list, { from: a, to: b }]
  if (list[at].from === b) return list.filter((_, k) => k !== at)
  return list.map((c, k) => (k === at ? { from: c.from, to: b } : c))
}

/** The changes the saved project doesn't have yet: still in the open palette, and not already saved. */
export function pendingChanges(palette, savedPalette) {
  return (palette?.colourChanges || []).filter((c) => colourIndex(palette, c.to) >= 0
    && !(savedPalette && colourIndex(savedPalette, c.from) < 0 && colourIndex(savedPalette, c.to) >= 0))
}

/**
 * What saving the changes does to the saved project's palette. Only the changed colours are replaced. A change whose old
 * colour the saved project no longer has is listed in `missing` and not guessed at.
 */
export function savePlan(savedPalette, changes) {
  let palette = savedPalette
  const missing = []
  let changed = 0
  for (const c of changes) {
    const next = replaceColour(palette, c.from, c.to)
    if (next) { palette = next; changed += 1 } else missing.push(c)
  }
  return { palette, missing, changed }
}

/** Is the open design already this project, holding colour changes it hasn't saved? Then opening Export must keep it, not reload it. */
export const keepsOpenDesign = (design, project) => Boolean(project) && String(design?.source?.projectId) === String(project.id)
  && pendingChanges(design.palette, project.design?.palette).length > 0
