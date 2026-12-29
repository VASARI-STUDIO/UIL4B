// The Tint tool's working settings (colours, steps, curve, spacing, sliders), kept for this tab so Reload and
// Back return to the same ramp. A new visit still opens on the project's own colour.
//
// The record names what it was made against: the project, that project's active colour and its saved ramp. If any
// of them has changed, the record is ignored, so it can never hide a ramp saved since. DOM-free.

import { openedRamp } from './projectTints.js'
import { tintLabelsFor } from './tintLabels.js'
import { readShape } from './tintLine.js'
import { LIGHTNESS_RANGE, SATURATION_MAX, sourceStep } from './tintRamp.js'

export const TINT_WORKING_KEY = 'vs-tint-working'

const HEX_RE = /^#[0-9A-F]{6}$/
const MAX_SOURCES = 8
const clamp = (v, lo, hi, or) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or)

/** What a record belongs to: project, its active colour (null when it has none) and its saved ramp. */
export function tintBasis(design, projectHex) {
  const ramp = openedRamp(design)
  return [design?.source?.projectId || '', projectHex || '', ramp ? `${ramp.from || ''}:${ramp.curve || 0}:${ramp.scale.join(',')}` : ''].join('|').toUpperCase()
}

/** Checked settings from a stored record, or null when there is none for this basis or it is not usable. */
export function parseTintWorking(raw, basis) {
  let r = null
  try { r = JSON.parse(raw || 'null') } catch { return null }
  if (!r || r.basis !== basis || !Array.isArray(r.sources) || ![9, 11, 13].includes(r.steps)) return null
  const sources = r.sources.filter((s) => HEX_RE.test(s?.hex)).slice(0, MAX_SOURCES)
    .map((s) => {
      const shape = readShape(s.shape, r.steps)
      return { hex: s.hex, at: sourceStep(r.steps, tintLabelsFor(r.steps).includes(s.at) ? s.at : undefined), ...(shape && { shape }) }
    })
  if (!sources.length) return null
  return {
    sources,
    selected: clamp(r.selected, 0, sources.length - 1, 0),
    // The ramp the project saved, while the first colour still shows exactly that. A saved ramp has no record of its sliders.
    saved: Array.isArray(r.saved) && r.saved.length === r.steps && r.saved.every((h) => /^#[0-9a-f]{6}$/i.test(h)) ? r.saved : null,
    steps: r.steps,
    curve: [0, 1, 2].includes(r.curve) ? r.curve : 0,
    spacing: r.spacing === 'linear' ? 'linear' : 'perceived',
    lightness: clamp(r.lightness, -LIGHTNESS_RANGE, LIGHTNESS_RANGE, 0),
    saturation: clamp(r.saturation, 0, SATURATION_MAX, 100),
  }
}
