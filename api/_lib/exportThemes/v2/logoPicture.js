import { inflateSync } from 'node:zlib'

// A project's PNG, JPG or WebP logo for the v2 kits: accepted only when it is a base64 data URL whose bytes are the type it says and whose
// header gives a size. Returns { src, w, h } or null (a logo that fails is treated as no logo). Same size limit as the website kit's picture.
const PICTURE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/
export const PICTURE_MAX = 900_000
const MAX_SIDE = 20000

function pngSize(b) {
  if (b.length < 24 || b.toString('latin1', 12, 16) !== 'IHDR') return null
  return [b.readUInt32BE(16), b.readUInt32BE(20)]
}

function jpegSize(b) {
  let i = 2
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null
    const m = b[i + 1]
    if (m === 0xff) { i++; continue }
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]
    if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 0x01) { i += 2; continue }
    i += 2 + b.readUInt16BE(i + 2)
  }
  return null
}

function webpSize(b) {
  if (b.length < 30 || b.toString('latin1', 8, 12) !== 'WEBP') return null
  const kind = b.toString('latin1', 12, 16)
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
  if (kind === 'VP8L') return [1 + (b[21] | ((b[22] & 0x3f) << 8)), 1 + ((b[22] >> 6) | (b[23] << 2) | ((b[24] & 0x0f) << 10))]
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]
  return null
}

// Whether a PNG is a see-through picture whose visible part is all near-white, which would vanish on a light page. Read from the pixels
// (8-bit, not interlaced: what design tools save); any other PNG, a JPG or a WebP answers false and is drawn on the light plate as before.
const MAX_PIXELS = 16_000_000
export function paleOnClear(b, w, h) {
  const type = b[25], n = { 4: 2, 6: 4, 3: 1 }[type]
  if (b[24] !== 8 || b[28] !== 0 || !n || w * h > MAX_PIXELS) return false
  const data = []
  let plte = null, trns = null
  for (let i = 8; i + 12 <= b.length;) {
    const len = b.readUInt32BE(i), kind = b.toString('latin1', i + 4, i + 8), body = b.subarray(i + 8, i + 8 + len)
    if (kind === 'IDAT') data.push(body)
    else if (kind === 'PLTE') plte = body
    else if (kind === 'tRNS') trns = body
    else if (kind === 'IEND') break
    i += 12 + len
  }
  if (type === 3 && (!plte || !trns)) return false
  const row = w * n, raw = inflateSync(Buffer.concat(data), { maxOutputLength: (row + 1) * h })
  if (raw.length < (row + 1) * h) return false
  let prev = Buffer.alloc(row), clear = 0, seen = 0, light = 0
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)], line = raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1))
    for (let x = 0; x < row; x++) {
      const a = x >= n ? line[x - n] : 0, up = prev[x], c = x >= n ? prev[x - n] : 0
      if (f === 1) line[x] += a
      else if (f === 2) line[x] += up
      else if (f === 3) line[x] += (a + up) >> 1
      else if (f === 4) { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); line[x] += pa <= pb && pa <= pc ? a : pb <= pc ? up : c }
    }
    for (let x = 0; x < row; x += n) {
      const alpha = type === 3 ? trns[line[x]] ?? 255 : line[x + n - 1]
      if (alpha < 128) { clear++; continue }
      const at = type === 3 ? line[x] * 3 : x, px = type === 3 ? plte : line
      seen++
      if (Math.min(px[at], type === 4 ? 255 : px[at + 1], type === 4 ? 255 : px[at + 2]) >= 225) light++
    }
    prev = line
  }
  return clear > 0 && seen > 0 && light / seen > 0.95
}

const MAGIC = { png: [0x89, 0x50, 0x4e, 0x47], jpeg: [0xff, 0xd8, 0xff], webp: [0x52, 0x49, 0x46, 0x46] }
const SIZE = { png: pngSize, jpeg: jpegSize, webp: webpSize }

export function pictureLogo(design) {
  const src = design && typeof design === 'object' && design.logo && typeof design.logo.src === 'string' ? design.logo.src : ''
  if (src.length > PICTURE_MAX) return null
  const m = PICTURE.exec(src)
  if (!m) return null
  try {
    const bytes = Buffer.from(src.slice(src.indexOf(',') + 1), 'base64')
    if (!MAGIC[m[1]].every((x, i) => bytes[i] === x)) return null
    const [w, h] = SIZE[m[1]](bytes) || []
    if (!(w > 0 && h > 0 && w <= MAX_SIDE && h <= MAX_SIDE)) return null
    let pale = false
    if (m[1] === 'png') { try { pale = paleOnClear(bytes, w, h) } catch { pale = false } }
    return { src, w, h, ...(pale ? { pale } : null) }
  } catch { return null }
}
