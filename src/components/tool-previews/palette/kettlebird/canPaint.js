// Repaints a photographed can in any colour. No React and no DOM, so the sums can be tested on their own.
//
// The photo is a silver can. Inside its printed area each pixel is the brand colour (or the ink, where the name
// is) times the light that was on the metal, worked out in linear light: browsers blend in sRGB, which turns the
// raised pattern muddy. Lid and base are outside the printed area and keep the photo's own silver.
import { contrastRatio, hexToOklch } from '../../../../utils/colors.js'

export const CREAM = '#F4F1EA'
export const DARK = '#101010'

/** `ref` is the brightness of flat print in the photo (scripts/previews/pack-cans.py prints it); `keep` is how
 *  much the light is softened under the letters, so the raised pattern does not break them up. */
export const CANS = {
  wing: { width: 468, height: 1200, ref: 0.5935, keep: 0.88 },
  steam: { width: 467, height: 1200, ref: 0.6523, keep: 0.6 },
  sunrise: { width: 467, height: 1200, ref: 0.5634, keep: 0.6 },
}

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => toLinear(i / 255))
const STEPS = 4096
const SRGB = Uint8ClampedArray.from({ length: STEPS + 1 }, (_, i) => {
  const c = i / STEPS
  return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055))
})
const hexLinear = (hex) => [1, 3, 5].map((i) => LINEAR[parseInt(hex.slice(i, i + 2), 16)])

/** The name's colour. It is a very large mark, so on a strong colour cream may go down to 2.6:1, which is what
 *  keeps it cream on orange. On a grey can cream reads as more silver, so there it needs the full 4.5:1. */
export function canInk(fill) {
  const cream = contrastRatio(CREAM, fill)
  const floor = hexToOklch(fill)[1] > 0.08 ? 2.6 : 4.5
  return cream >= floor || cream >= contrastRatio(DARK, fill) ? CREAM : DARK
}

/**
 * @param {'wing'|'steam'|'sunrise'} can
 * @param {string} fill the can's colour, #rrggbb
 * @param {{photo: Uint8ClampedArray, print: Uint8ClampedArray, name: Uint8ClampedArray, soft: Uint8ClampedArray}} layers
 *   RGBA pixels of one size
 * @returns {Uint8ClampedArray} the painted can, RGBA
 */
export function paintCan(can, fill, { photo, print, name, soft }) {
  const { ref, keep } = CANS[can]
  const colour = hexLinear(fill)
  const ink = hexLinear(canInk(fill))
  const flat = toLinear(0.8)
  const out = new Uint8ClampedArray(photo.length)
  for (let i = 0; i < photo.length; i += 4) {
    const alpha = photo[i + 3]
    if (!alpha) continue
    const printed = print[i] / 255
    const letter = (name[i] / 255) * printed
    const bright = (photo[i] + photo[i + 1] + photo[i + 2]) / 765
    const light = (toLinear(Math.min((bright / ref) * 0.8, 1.4)) / flat) ** 1.12
    const under = Math.min((soft[i] / 127.5) * keep + light * (1 - keep), 1.1)
    const k = light * (1 - letter) + under * letter
    const shine = Math.max(k - 1.04, 0)
    const lit = Math.min(k, 1.12)
    for (let j = 0; j < 3; j++) {
      const base = colour[j] * (1 - letter) + ink[j] * letter
      const paint = base * lit + shine * 0.5 * (0.35 + 0.65 * base) + shine * 0.22 * (1 - 0.6 * letter)
      const v = LINEAR[photo[i + j]] * (1 - printed) + paint * printed
      out[i + j] = SRGB[Math.min(STEPS, Math.max(0, Math.round(v * STEPS)))]
    }
    out[i + 3] = alpha
  }
  return out
}

/** Some privacy settings hand back noise instead of a canvas's pixels. The corners of the cut-out are empty and
 *  its middle is solid, so anything else means the pixels cannot be trusted. */
export function readable(photo, width, height) {
  const alpha = (x, y) => photo[(y * width + x) * 4 + 3]
  const corners = [0, 1, 2].flatMap((n) => [alpha(n, 0), alpha(width - 1 - n, 0), alpha(n, height - 1), alpha(width - 1 - n, height - 1)])
  return corners.every((a) => a < 8) && [0.3, 0.5, 0.7].every((y) => alpha(width >> 1, Math.floor(height * y)) > 247)
}
