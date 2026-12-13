// The tone ramp the HCT Pro prompt draws from the person's own colour: the same
// hue and chroma stepped through tone, with the colour's own tone marked. Pure,
// with explicit extensions so `node --test` can import it.
import { hctToHex, hexToHct } from './colors.js'
import { normaliseHex } from './paletteAdjust.js'

export const RAMP_TONES = [95, 90, 80, 70, 60, 50, 40, 30, 20, 10]

/**
 * @param {string} hex the colour the editor was opened on
 * @returns {{hue: number, chroma: number, tone: number, steps: {tone: number, hex: string, current: boolean}[]} | null}
 *   null when the colour cannot be read. `current` marks the step nearest the colour's own tone.
 */
export function hctToneRamp(hex) {
  const from = normaliseHex(hex)
  if (!from) return null
  let hue; let chroma; let tone
  try { [hue, chroma, tone] = hexToHct(from) } catch { return null }
  if (![hue, chroma, tone].every(Number.isFinite)) return null
  const nearest = RAMP_TONES.reduce((a, t) => (Math.abs(t - tone) < Math.abs(a - tone) ? t : a), RAMP_TONES[0])
  const steps = RAMP_TONES.map((t) => {
    let out
    try { out = hctToHex(hue, chroma, t) } catch { out = null }
    return { tone: t, hex: out, current: t === nearest }
  }).filter((s) => s.hex)
  return steps.length ? { hue, chroma, tone, steps } : null
}
