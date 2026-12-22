// Spotting an animated picture file, and clearing each frame before the next.
import test from 'node:test'
import assert from 'node:assert/strict'
import { clearBetweenFrames, isAnimatedFile } from '../../src/utils/animatedFile.js'
import { framesToAnimationArgs } from '../../src/utils/mediaEncode.js'

const ascii = (s) => [...s].map((c) => c.charCodeAt(0))
const le32 = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255]
const be32 = (n) => le32(n).reverse()

/** A 1 x 1 GIF of `n` frames, each with a graphic control block. */
const gif = (n, packed = 0x05) => [
  ...ascii('GIF89a'), 1, 0, 1, 0, 0x80, 0, 0, 0, 0, 0, 255, 255, 255,
  ...Array.from({ length: n }, () => [0x21, 0xf9, 4, packed, 10, 0, 1, 0, 0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x4c, 1, 0]).flat(),
  0x3b,
]
const chunk = (tag, data) => [...ascii(tag), ...le32(data.length), ...data, ...(data.length % 2 ? [0] : [])]
const webp = (flags, frames) => {
  const body = [...ascii('WEBP'), ...chunk('VP8X', [flags, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    ...Array.from({ length: frames }, () => chunk('ANMF', new Array(20).fill(0))).flat()]
  return [...ascii('RIFF'), ...le32(body.length), ...body]
}
const pngChunk = (tag, data) => [...be32(data.length), ...ascii(tag), ...data, 0, 0, 0, 0]
const png = (...chunks) => [137, 80, 78, 71, 13, 10, 26, 10, ...pngChunk('IHDR', new Array(13).fill(0)), ...chunks.flat(), ...pngChunk('IDAT', [0])]
const animated = (bytes) => isAnimatedFile(new Blob([Uint8Array.from(bytes)]))

test('a GIF, WebP or PNG counts as animated only with two or more frames', async () => {
  assert.equal(await animated(gif(2)), true)
  assert.equal(await animated(gif(1)), false)
  assert.equal(await animated(webp(0x02, 2)), true)
  assert.equal(await animated(webp(0x10, 0)), false, 'a still see-through WebP')
  assert.equal(await animated(png(pngChunk('acTL', [...be32(3), ...be32(0)]))), true)
  assert.equal(await animated(png(pngChunk('acTL', [...be32(1), ...be32(0)]))), false)
  assert.equal(await animated(png()), false)
  assert.equal(await animated(ascii('not a picture at all, just words')), false)
})

test('every GIF frame is set to clear the canvas, keeping its transparency flag', () => {
  const before = Uint8Array.from(gif(2))
  const after = clearBetweenFrames(before, 'gif')
  const packed = [...after.keys()].filter((i) => after[i] === 0x21 && after[i + 1] === 0xf9).map((i) => after[i + 3])
  assert.deepEqual(packed, [0x09, 0x09])
  assert.equal([...after].filter((v, i) => v !== before[i]).length, 2, 'nothing else changes')
})

test('every WebP frame is set not to blend with the one before', () => {
  const after = clearBetweenFrames(Uint8Array.from(webp(0x12, 2)), 'webp')
  const flags = [...after.keys()].filter((i) => String.fromCharCode(...after.subarray(i, i + 4)) === 'ANMF').map((i) => after[i + 8 + 15])
  assert.deepEqual(flags, [2, 2])
})

test('only a see-through GIF or WebP is encoded differently', () => {
  const args = (format, seeThrough) => framesToAnimationArgs({ format, fps: 10, seeThrough }).join(' ')
  assert.match(args('gif', true), /-gifflags -offsetting-transdiff/)
  assert.doesNotMatch(args('gif', false), /gifflags/)
  assert.match(args('webp', true), /-c:v libwebp /)
  assert.match(args('webp', false), /-c:v libwebp_anim /)
  assert.equal(args('apng', true), args('apng', false))
})
