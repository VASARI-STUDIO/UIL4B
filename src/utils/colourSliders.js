// Hue, saturation and lightness as three sliders over OKLCH. Saturation is a share of the
// most colour the screen can show at that lightness and hue, so every position is real.
import { hexToOklchRaw, oklchInGamut, oklchToHex } from '../components/tool/oklch.js'

const STEPS = 14
const MAX_CHROMA = 0.37
const GREY = 0.004

export function maxChroma(L, H) {
  let low = 0
  let high = MAX_CHROMA
  for (let i = 0; i < STEPS; i += 1) {
    const mid = (low + high) / 2
    if (oklchInGamut(L, mid, H)) low = mid
    else high = mid
  }
  return low
}

export const sliderHex = ({ h, s, l }) => {
  const L = l / 100
  return oklchToHex(L, (s / 100) * maxChroma(L, h), h).toUpperCase()
}

// `keep` is the last position: a grey has no hue of its own and black or white no
// saturation, so those sliders stay where they were instead of jumping to 0.
export function sliderPosition(hex, keep = null) {
  const [L, C, H] = hexToOklchRaw(hex)
  const grey = C < GREY
  const l = Math.round(L * 100)
  return {
    h: grey ? (keep?.h ?? 0) : Math.round(H) % 360,
    s: grey ? 0 : Math.min(100, Math.round((C / (maxChroma(L, H) || 1)) * 100)),
    l,
  }
}

const track = (n, at) => `linear-gradient(90deg, ${Array.from({ length: n }, (_, i) => at(i / (n - 1))).join(', ')})`

export function sliderTracks({ h, s, l }) {
  return {
    h: track(13, (x) => oklchToHex(0.66, Math.min(0.13, maxChroma(0.66, x * 360)), x * 360)),
    s: track(7, (x) => sliderHex({ h, s: x * 100, l })),
    l: track(9, (x) => sliderHex({ h, s, l: x * 100 })),
  }
}
