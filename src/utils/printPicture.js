// Draws a base picture as print dots, the way a screen print is built from a few inks.
//
// The dots are drawn on the page, not saved in the file: they stay sharp at every width
// and screen, and the files stay small. Brightness is capped where the font's name and
// its small line sit, so white type always reads.

// A 64 x 64 tile of blue noise: which dots of a mid tone turn on first.
const NOISE = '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'
let tile = null
const noise = () => {
  if (!tile) tile = Uint8Array.from(atob(NOISE), (c) => c.charCodeAt(0))
  return tile
}

const LEVELS = [0, 64, 176, 255]
const PER_GAP = [256 / 64, 256 / 112, 256 / 79]
const DARKEN = 0.74
// Worked out once, because a wide band has some 200,000 dots: how much light each colour
// value gives, the same split by how much red, green and blue count, and the value with
// its contrast raised.
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => ((i * DARKEN) / 255) ** 2.2)
const RED = LINEAR.map((v) => v * 0.2126)
const GREEN = LINEAR.map((v) => v * 0.7152)
const BLUE = LINEAR.map((v) => v * 0.0722)
const CONTRAST = Float32Array.from({ length: 256 }, (_, i) => Math.max(0, Math.min(255, (i - 128) * 1.12 + 128)))
// How far to dim a dot, by its light as a share of the cap: untouched up to 0.8 of it,
// then easing towards the cap and never past it. STEPS entries for each 1.0 of that share.
const STEPS = 256
const KEEP = Float32Array.from({ length: 8 * STEPS }, (_, i) => {
  const share = (i + 0.5) / STEPS
  return share > 0.8 ? ((0.8 + 0.2 * (1 - Math.exp(-(share - 0.8) / 0.2))) / share) ** (1 / 2.2) : 1
})

const ease = (from, to, at) => {
  const v = Math.max(0, Math.min(1, (at - from) / (to - from)))
  return v * v * (3 - 2 * v)
}

// One dot in CSS pixels: a whole number of screen pixels, so every dot is the same size.
export function dotSize(phone, ratio) {
  const r = Math.max(1, ratio || 1)
  return Math.max(1, Math.round((phone ? 1 : 1.33) * r)) / r
}

// `focus` is which part of the picture a narrow box keeps, from 0 (left) to 1 (right).
// `nameEnd` and `smallEnd` are where the name and the small line stop across the box, from 0
// to 1. `onDone` runs once the dots are on the canvas. `covered` is for a box
// whose words run right across it.
//
// The work is done in short slices with a pause between them, so a band never holds up the
// page. The canvas changes once, at the end. Returns a function that stops it.
const SLICE_MS = 6
let scratch = null
export function drawPrint(canvas, img, { width, height, dot, phone, focus = 0.5, nameEnd = 0.5, smallEnd = 0, covered = false, onDone }) {
  const w = Math.ceil(width / dot)
  const h = Math.ceil(height / dot)
  if (!w || !h) return () => {}
  scratch ??= document.createElement('canvas')
  scratch.width = w
  scratch.height = h
  const c = scratch.getContext('2d', { willReadFrequently: true })
  const scale = Math.max(w / img.width, h / img.height)
  const sw = w / scale
  const sh = h / scale
  c.drawImage(img, (img.width - sw) * focus, (img.height - sh) / 2, sw, sh, 0, 0, w, h)
  const data = c.getImageData(0, 0, w, h)
  const p = data.data
  const t = noise()
  const nameAt = Float32Array.from({ length: w }, (_, x) => (phone ? 1 : 1 - ease(nameEnd + 0.02, nameEnd + 0.2, x / w)))
  const smallAt = Float32Array.from({ length: w }, (_, x) => (covered ? 1 : 1 - ease(Math.max(phone ? 0.44 : 0.13, smallEnd + 0.01), Math.max(phone ? 0.6 : 0.24, smallEnd + 0.1), x / w)))
  const perCap = new Float32Array(w)
  let was = -1
  let y = 0
  let timer = 0
  const slice = () => {
    const until = performance.now() + SLICE_MS
    for (; y < h && performance.now() < until; y++) drawRow(y)
    if (y < h) { timer = setTimeout(slice); return }
    canvas.width = w
    canvas.height = h
    canvas.style.width = `${w * dot}px`
    canvas.style.height = `${h * dot}px`
    canvas.getContext('2d')?.putImageData(data, 0, 0)
    onDone?.()
  }
  const drawRow = (y) => {
    const low = covered ? 1 : ease(0.58, 0.72, y / h)
    if (low !== was) for (let x = 0; x < w; x++) perCap[x] = STEPS / (0.5 - 0.306 * nameAt[x] - 0.1 * smallAt[x] * low)
    was = low
    // Each ink reads the noise from its own place, so the three never line up.
    const rows = [0, 1, 2].map((j) => ((y + j * 23) & 63) * 64)
    for (let x = 0, i = y * w * 4; x < w; x++, i += 4) {
      const keep = KEEP[((RED[p[i]] + GREEN[p[i + 1]] + BLUE[p[i + 2]]) * perCap[x]) | 0]
      for (let j = 0; j < 3; j++) {
        const v = CONTRAST[p[i + j]] * keep
        const a = v > 176 ? 2 : v > 64 ? 1 : 0
        p[i + j] = ((v - LEVELS[a]) * PER_GAP[a] > t[rows[j] + ((x + j * 37) & 63)] + 0.5 ? LEVELS[a + 1] : LEVELS[a]) * DARKEN
      }
    }
  }
  slice()
  return () => clearTimeout(timer)
}
