// Contrast Checker fixes that stay inside the palette: the nearest step of the
// colour's own tint ramp that passes, and the board change that writes it back.
// Pure, with explicit extensions so `node --test` can import it.
import { contrastRatio } from './colors.js'
import { tintRampForHex } from './tintRamp.js'
import { ZERO_ADJUST, normaliseHex, readSavedPalette } from './paletteAdjust.js'
import { roleAt } from './contrastHandoff.js'

const HEX6 = /^#[0-9A-F]{6}$/

/**
 * The step of `hex`'s tint ramp that clears `goalMin` against `other` with the
 * smallest change in lightness, or null when no step does.
 * @returns {{label: string, hex: string, ratio: number} | null}
 */
export function tintFix(hex, other, goalMin) {
  const from = normaliseHex(hex)
  if (!from) return null
  const lightness = (h) => contrastRatio(h, '#000000')
  const start = lightness(from)
  let best = null
  for (const step of tintRampForHex(from)) {
    const stepHex = String(step.hex).toUpperCase()
    if (!HEX6.test(stepHex) || stepHex === from.toUpperCase()) continue
    const ratio = contrastRatio(stepHex, other)
    if (ratio < goalMin) continue
    const move = Math.abs(lightness(stepHex) - start)
    if (!best || move < best.move) best = { label: step.label, hex: stepHex, ratio, move }
  }
  return best ? { label: best.label, hex: best.hex, ratio: best.ratio } : null
}

const HISTORY_KEY = 'vs-palette-history'
const HISTORY_MAX = 30

/** Put a board at the head of the Palette Builder's history, so its Undo finds it. */
export function pushPaletteHistory(entry) {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
    const list = Array.isArray(raw) ? raw : []
    localStorage.setItem(HISTORY_KEY, JSON.stringify([entry, ...list].slice(0, HISTORY_MAX)))
  } catch { /* storage full or disabled: the apply still goes through */ }
}

/** The palette column a role names, or -1 for a role that is not a palette slot. */
export function columnOfRole(colors, role) {
  return (colors || []).findIndex((_, k) => roleAt(k) === role)
}

/**
 * Write `hex` into column `index` of the saved palette. Returns the palette to
 * store and the board it replaces as a history entry, so the Palette Builder's
 * Undo brings the old colour back. The adjust lens is folded into the colours
 * (the checker works on what was on screen), so the new board has a zero lens.
 * Returns null when the palette or the column is unusable.
 */
export function applyFixToPalette(palette, index, hex, now = Date.now()) {
  const saved = readSavedPalette(palette)
  const next = normaliseHex(hex)
  const shown = (palette?.colors || []).map(normaliseHex).filter(Boolean)
  if (!saved || !next || index < 0 || index >= shown.length) return null
  const colors = shown.map((c, i) => (i === index ? next : c))
  const seed = normaliseHex(palette.base) || saved.colors[0]
  const entry = {
    colors: saved.colors,
    seed,
    seedInput: seed,
    harmony: palette.harmony || 'auto',
    locked: [...(palette.locked || [])],
    adjust: saved.adjust,
    vision: 'normal',
    showContrast: false,
    importedGalleryId: null,
    at: now,
  }
  return {
    palette: {
      ...palette,
      colors,
      baseColors: colors,
      globalAdjust: { ...ZERO_ADJUST },
      base: index === 0 ? next : palette.base,
      extraColors: colors.slice(5),
    },
    entry,
  }
}
