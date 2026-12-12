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
    return w > 0 && h > 0 && w <= MAX_SIDE && h <= MAX_SIDE ? { src, w, h } : null
  } catch { return null }
}
