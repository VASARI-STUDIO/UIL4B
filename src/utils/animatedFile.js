// What the converter needs to know, or put right, in an animated picture file:
// whether a file holds more than one frame, and that each frame of a see-through
// animation starts on a clear canvas.
import { PROBE_MAX_BYTES, animatedImageTiming } from './mediaEncode.js'

const nameAt = (b, at) => String.fromCharCode(...b.subarray(at, at + 4))

/** True for a GIF, animated WebP or animated PNG with two or more frames. Never decodes a frame. */
export async function isAnimatedFile(blob) {
  const read = async (from, to) => new Uint8Array(await blob.slice(from, to).arrayBuffer())
  const head = await read(0, 32)
  const riff = nameAt(head, 0) === 'RIFF' && nameAt(head, 8) === 'WEBP'
  // A WebP says in its extended header whether it moves; the other kinds are still.
  const movingWebp = riff && nameAt(head, 12) === 'VP8X' && (head[20] & 0x02) !== 0
  if (nameAt(head, 0) === 'GIF8' || movingWebp) {
    return blob.size <= PROBE_MAX_BYTES && animatedImageTiming(await read(0, blob.size)).frames > 1
  }
  if (nameAt(head, 0) !== '\x89PNG') return false
  // An animated PNG has an `acTL` chunk, with the frame count, before its picture data.
  for (let p = 8, steps = 0; p + 12 <= blob.size && steps < 1000; steps += 1) {
    const chunk = await read(p, p + 12)
    const type = nameAt(chunk, 4)
    const view = new DataView(chunk.buffer)
    if (type === 'IDAT') return false
    if (type === 'acTL') return view.getUint32(8) > 1
    p += 12 + view.getUint32(0)
  }
  return false
}

/**
 * Marks every frame of an encoded GIF or animated WebP to replace what was on
 * screen, so an earlier frame cannot show through the see-through parts of a
 * later one. The frames must each cover the whole picture, which
 * framesToAnimationArgs() asks for when `seeThrough` is set. Returns a copy.
 */
export function clearBetweenFrames(bytes, format) {
  const b = Uint8Array.from(bytes)
  if (format === 'webp') {
    for (let p = 12; p + 8 <= b.length;) {
      const size = (b[p + 4] | (b[p + 5] << 8) | (b[p + 6] << 16) | (b[p + 7] << 24)) >>> 0
      // Byte 15 of a frame's header: bit 1 is "do not blend with what is there".
      if (nameAt(b, p) === 'ANMF') b[p + 8 + 15] |= 0x02
      p += 8 + size + (size & 1)
    }
  } else if (format === 'gif') {
    const table = (packed) => (packed & 0x80 ? 3 * 2 ** ((packed & 7) + 1) : 0)
    let p = 13 + table(b[10])
    const skipBlocks = () => { while (p < b.length && b[p] !== 0) p += b[p] + 1; p += 1 }
    while (p < b.length) {
      const kind = b[p++]
      if (kind === 0x21) {
        // A graphic control block: disposal 2 is "restore to background".
        if (b[p++] === 0xf9) b[p + 1] = (b[p + 1] & ~0x1c) | 0x08
        skipBlocks()
      } else if (kind === 0x2c) {
        p += 9 + table(b[p + 8])
        p += 1
        skipBlocks()
      } else break
    }
  }
  return b
}
