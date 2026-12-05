// The project's palette in the shape the gradient presets read: { name, roles } with a
// role per palette colour and step ("Primary 500"), the steps the presets use filled
// from that colour's own tint ramp.

import { paletteChips } from './paletteRoles.js'
import { tintRampForHex } from './tintRamp.js'

const STEPS = ['100', '300', '900']

/** The palette of a project design, or null when it holds no usable colours. */
export function paletteFromDesign(design) {
  const chips = paletteChips(design)
  if (!chips.length) return null
  const roles = {}
  for (const chip of chips) {
    const ramp = tintRampForHex(chip.hex, 11)
    for (const step of STEPS) {
      const hit = ramp.find((r) => r.label === step)
      if (hit && /^#[0-9a-f]{6}$/i.test(hit.hex)) roles[`${chip.role} ${step}`] = hit.hex.toUpperCase()
    }
    roles[`${chip.role} 500`] = chip.hex
  }
  return { name: 'Your palette', roles }
}
