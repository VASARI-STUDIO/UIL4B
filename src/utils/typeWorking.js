// The Type Scale settings a project does not store (the mobile end, how many steps, how the two
// ends join, rounding), kept for this tab so a reload copies the same CSS.
import { DRAFT_KEYS, readKept, writeKept } from './keptValues.js'

export const TYPE_WORKING_DEFAULTS = Object.freeze({
  mobileBase: 15,
  mobileRatioId: '1.2',
  mobileCustomRatio: 1.333,
  up: 4,
  // One step below 15px at the default ratio is 9.27px, too small to read, so the opening
  // scale stops at the base. The slider still adds smaller steps.
  down: 0,
  fluid: true,
  tight: true,
  rounding: 'none',
})

const between = (min, max) => (v) => typeof v === 'number' && v >= min && v <= max
const step = (min, max) => (v) => Number.isInteger(v) && v >= min && v <= max
const flag = (v) => typeof v === 'boolean'
const name = (v) => typeof v === 'string'
const USABLE = {
  mobileBase: between(12, 22),
  mobileRatioId: name,
  mobileCustomRatio: between(1.01, 3),
  up: step(1, 9),
  down: step(0, 5),
  fluid: flag,
  tight: flag,
  rounding: name,
}

/**
 * The settings to open with. Another project's are never used, and a value the page can't use
 * falls back to its default on its own.
 */
export function readTypeWorking(projectId, { ratioIds, roundings }) {
  const kept = readKept(DRAFT_KEYS.typeScale, { session: true })
  const own = kept && typeof kept === 'object' && (kept.project || '') === (projectId || '') ? kept : {}
  const usable = (key) => key in own && USABLE[key](own[key])
    && (key !== 'mobileRatioId' || ratioIds.includes(own[key]))
    && (key !== 'rounding' || roundings.includes(own[key]))
  return Object.fromEntries(Object.entries(TYPE_WORKING_DEFAULTS).map(([key, d]) => [key, usable(key) ? own[key] : d]))
}

/** Keeps the settings, or clears them when they are all at their defaults. */
export function writeTypeWorking(projectId, values) {
  const changed = Object.entries(TYPE_WORKING_DEFAULTS).some(([key, d]) => values[key] !== d)
  writeKept(DRAFT_KEYS.typeScale, changed ? { project: projectId || '', ...values } : undefined, { session: true })
}
