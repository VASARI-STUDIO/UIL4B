// Palette Randomise engine: a seeded roll that varies the tonal shape, picks a
// harmony per roll for Pro, and refuses a palette too close to a recent one.
// Pure: every random draw comes from the injected `rng`, so the same seed and
// the same history return the same palette.
import { generateHarmony, hctToHex, hexToRgb } from './colors.js'

// Colour systems a free account may roll. Anything else is Pro.
export const FREE_ROLL_SYSTEMS = ['auto', 'monochromatic']
export const PRO_ROLL_HARMONIES = ['analogous', 'complement', 'triadic', 'split', 'tetradic', 'custom']

export const GOLDEN_ANGLE = 137.5
export const HUE_JITTER = 25
export const HISTORY_WINDOW = 8
export const MIN_DISTANCE = 18
export const MAX_TRIES = 24
// A roll that lands this far from the one before it is taken at once.
export const STEP_TARGET = 30

// Tonal shapes for Auto. Tones run PRIMARY, SECONDARY, ACCENT, SUBTLE, DEEP.
// `chroma` scales the base chroma; `vivid` draws its own high band instead.
const AUTO_TEMPLATES = {
  classic: { tones: [40, 60, 70, 90, 20], chroma: 1 },
  'light-led': { tones: [60, 80, 50, 95, 30], chroma: 1 },
  nocturne: { tones: [32, 22, 46, 68, 8], chroma: 1 },
  pastel: { tones: [76, 86, 66, 96, 54], chroma: 1 },
  'deep-led': { tones: [30, 45, 65, 92, 15], chroma: 1 },
  muted: { tones: [45, 65, 75, 94, 22], chroma: 0.5 },
  vivid: { tones: [50, 40, 70, 92, 18], chroma: 1, band: [70, 90] },
}
export const AUTO_TEMPLATE_IDS = Object.keys(AUTO_TEMPLATES)

// Seed shapes for a named harmony: the seed colour's chroma band and tone.
const SEED_TEMPLATES = {
  bold: { chroma: [70, 92], tone: [40, 52] },
  soft: { chroma: [20, 42], tone: [68, 82] },
  deep: { chroma: [50, 70], tone: [24, 38] },
  bright: { chroma: [60, 90], tone: [58, 72] },
}
export const SEED_TEMPLATE_IDS = Object.keys(SEED_TEMPLATES)

// mulberry32: a small seeded generator returning floats in [0, 1).
export function mulberry32(seed) {
  let a = seed >>> 0
  return function next() {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// A seed from the platform's secure generator, for rolls nobody asked to repeat.
export function randomSeed() {
  try {
    const buf = new Uint32Array(1)
    globalThis.crypto.getRandomValues(buf)
    return buf[0]
  } catch {
    return Math.floor(Math.random() * 4294967296)
  }
}

// sRGB hex to OKLab [L, a, b].
export function hexToOklab(hex) {
  const lin = (v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  }
  const [r8, g8, b8] = hexToRgb(hex)
  const r = lin(r8), g = lin(g8), b = lin(b8)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

// Colour distance: OKLab delta E times 100.
export function deltaE(a, b) {
  const x = hexToOklab(a), y = hexToOklab(b)
  return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])
}

// Palette distance: sort both by OKLab lightness, pair by index and average
// the per-pair delta E. Unequal lengths compare over the shorter list.
export function paletteDistance(a, b) {
  const byL = (list) => list.map(hex => ({ hex, L: hexToOklab(hex)[0] })).sort((p, q) => p.L - q.L).map(p => p.hex)
  const sa = byL(a), sb = byL(b)
  const n = Math.min(sa.length, sb.length)
  if (n === 0) return 0
  let sum = 0
  for (let i = 0; i < n; i++) sum += deltaE(sa[i], sb[i])
  return sum / n
}

const between = (rng, [lo, hi]) => lo + rng() * (hi - lo)
const pick = (rng, list) => list[Math.floor(rng() * list.length) % list.length]
const norm360 = (h) => ((h % 360) + 360) % 360

// The sibling hue offset for Auto: near, wide or triad-ish.
function siblingOffset(rng) {
  const band = rng()
  if (band < 0.5) return between(rng, [20, 45])
  if (band < 0.75) return between(rng, [150, 180])
  return between(rng, [60, 90])
}

function autoCandidate(rng, hue, templateId) {
  const tpl = AUTO_TEMPLATES[templateId]
  const base = tpl.band ? between(rng, tpl.band) : (38 + rng() * 44) * tpl.chroma
  const sibling = norm360(hue + siblingOffset(rng))
  // A few tones of drift per role, and a tint in the light neutral that grows
  // with the roll's chroma, so two rolls of one shape still differ.
  const [t0, t1, t2, t3, t4] = tpl.tones.map(t => Math.max(4, Math.min(98, t + (rng() * 2 - 1) * 10)))
  const tint = 6 + (base / 80) * 16
  return [
    hctToHex(hue, base, t0),
    hctToHex(sibling, base * 0.92, t1),
    hctToHex(hue, base + 14, t2),
    hctToHex(hue, tint, t3),
    hctToHex(hue, base * 0.7, t4),
  ]
}

function seedCandidate(rng, hue, templateId, system) {
  const tpl = SEED_TEMPLATES[templateId]
  const seed = hctToHex(hue, between(rng, tpl.chroma), between(rng, tpl.tone))
  return generateHarmony(seed, system)
}

// Pick from `ids`, never the same as `last`.
function pickOther(rng, ids, last) {
  const pool = ids.filter(id => id !== last)
  return pick(rng, pool.length ? pool : ids)
}

// Pick from the least recently used half of `ids`, so a shape comes back as
// late as the list allows and never twice in a row.
function pickRested(rng, ids, recent) {
  const lastUsed = (id) => {
    for (let i = recent.length - 1; i >= 0; i--) if (recent[i].template === id) return i
    return -1
  }
  const ranked = ids.map(id => ({ id, at: lastUsed(id), tie: rng() })).sort((a, b) => a.at - b.at || a.tie - b.tie)
  return pick(rng, ranked.slice(0, Math.max(1, Math.ceil(ids.length / 2))).map(r => r.id))
}

// history: the earlier rolls, oldest first, each { colors, template, hue, harmony }.
// Returns { colors, template, hue, harmony }; `harmony` is the named system a
// Pro roll used, or null for the tonal Auto engine and for free rolls.
export function rollPalette({ system = 'auto', isPro = false, history = [], rng = Math.random } = {}) {
  const sys = isPro || FREE_ROLL_SYSTEMS.includes(system) ? system : 'auto'
  const recent = history.slice(-HISTORY_WINDOW)
  const last = recent[recent.length - 1]
  const lastHarmony = last ? last.harmony : null

  let best = null
  let bestScore = -1
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const hue = last
      ? norm360(last.hue + GOLDEN_ANGLE + (rng() * 2 - 1) * HUE_JITTER * (1 + attempt / 3))
      : rng() * 360

    // Pro on Auto sometimes rolls a harmony; it is never the one just used.
    let harmony = null
    if (sys === 'auto' && isPro && rng() < 0.5) harmony = pickOther(rng, PRO_ROLL_HARMONIES, lastHarmony)
    if (sys !== 'auto' && sys !== 'monochromatic') harmony = sys
    if (sys === 'monochromatic') harmony = null

    let template, colors
    if (sys === 'auto' && !harmony) {
      template = pickRested(rng, AUTO_TEMPLATE_IDS, recent)
      colors = autoCandidate(rng, hue, template)
    } else {
      template = pickRested(rng, SEED_TEMPLATE_IDS, recent)
      colors = seedCandidate(rng, hue, template, harmony || sys)
    }

    const candidate = { colors, template, hue, harmony }
    if (!recent.length) return candidate
    const distances = recent.map(r => paletteDistance(colors, r.colors))
    const windowMin = Math.min(...distances)
    const step = distances[distances.length - 1]
    if (windowMin >= MIN_DISTANCE && step >= STEP_TARGET) return candidate
    const score = Math.min(windowMin / MIN_DISTANCE, step / STEP_TARGET) + step / 1000
    if (score > bestScore) { best = candidate; bestScore = score }
  }
  return best
}
