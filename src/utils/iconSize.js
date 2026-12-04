// The customiser's export size: the five free presets, the custom range, and what
// counts as a Pro setting. DOM-free so the rules are testable on their own.

import { DEFAULT_LINE_CAP, DEFAULT_LINE_JOIN, isProLineStyle } from './iconLineStyle.js'

/** The sizes the rail draws, and the only ones a free viewer can export. */
export const ICON_SIZE_PRESETS = Object.freeze([16, 20, 24, 32, 48])

/** What a fresh open exports at: the grid size of every outline pack here. */
export const DEFAULT_EXPORT_SIZE = 24

/** The custom field's range, in pixels. */
export const CUSTOM_SIZE_MIN = 8
export const CUSTOM_SIZE_MAX = 1024

/** The size the stage draws the icon at, whatever the export size. */
export const INSPECT_PX = 160
export const INSPECT_PX_SHEET = 88

export const isPresetSize = (n) => ICON_SIZE_PRESETS.includes(Number(n))

/**
 * Read what was typed into the custom field.
 *   null                          empty or not a number: the caller reverts to the last size
 *   { value, clamped, typed }     an integer inside 8 to 1024; `clamped` when it was moved there
 * Digits only, so "4e2" and "12.5" are not read as sizes.
 */
export function parseCustomSize(raw) {
  const text = String(raw ?? '').trim()
  if (!/^\d+$/.test(text)) return null
  const typed = Number(text)
  const value = Math.min(CUSTOM_SIZE_MAX, Math.max(CUSTOM_SIZE_MIN, typed))
  return { value, clamped: value !== typed, typed }
}

/** Whether a committed size is one only Pro can export: anything but the five presets. */
export const isProSize = (size) => !isPresetSize(size)

/**
 * Whether the viewer's current settings include something only Pro can export.
 * A committed size that is not one of the five presets, or a line style other than
 * round ends with round corners, is a Pro setting for a viewer who is not Pro; Pro
 * viewers have none. `cap` and `join` default to round, so a caller with no line
 * style to report gets the size check alone.
 */
export function isProSetting({ size, isPro, cap, join }) {
  if (isPro) return false
  return isProSize(size) || isProLineStyle(cap, join)
}

/**
 * The settings a viewer who is not Pro may keep: a Pro size becomes the default preset, and a
 * Pro line style becomes round ends with round corners. Pro viewers, and settings that are
 * already free, come back unchanged. Use it only once the plan is known: a viewer whose plan is
 * still loading reads as not Pro.
 */
export function freeSettings({ size, isPro, cap, join }) {
  if (!isProSetting({ size, isPro, cap, join })) return { size, cap, join }
  const lineIsPro = isProLineStyle(cap, join)
  return {
    size: isProSize(size) ? DEFAULT_EXPORT_SIZE : size,
    cap: lineIsPro ? DEFAULT_LINE_CAP : cap,
    join: lineIsPro ? DEFAULT_LINE_JOIN : join,
  }
}
