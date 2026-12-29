import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import {
  BACKDROP_BASE, backdropFocus, backdropFor, backdropsFor, backdropUrls, COLOUR_FAMILIES, ROWS_APART,
} from '../../src/utils/galleryBackdrop.js'
import { dotSize } from '../../src/utils/printPicture.js'

const publicFile = (url) => new URL(`../../public${url}`, import.meta.url)
const { fonts } = JSON.parse(readFileSync(publicFile('/data/font-catalogue.json'), 'utf8'))

// The pixel size of a WebP, from its first chunk (lossy, lossless or extended).
function webpSize(buf) {
  assert.equal(buf.toString('latin1', 0, 4), 'RIFF')
  assert.equal(buf.toString('latin1', 8, 12), 'WEBP')
  const kind = buf.toString('latin1', 12, 16)
  if (kind === 'VP8X') return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) }
  if (kind === 'VP8L') {
    const bits = buf.readUInt32LE(21)
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) }
  }
  assert.equal(kind, 'VP8 ')
  return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff }
}

// The pixel size of an AVIF, from its `ispe` (image spatial extents) box.
function avifSize(buf) {
  const at = buf.indexOf('ispe', 0, 'latin1')
  assert.ok(at > 0, 'no ispe box, so this is not an AVIF')
  return { width: buf.readUInt32BE(at + 8), height: buf.readUInt32BE(at + 12) }
}

test('there are 30 pictures, and nothing else in the folder but their credits', () => {
  const urls = backdropUrls()
  assert.equal(new Set(urls).size, 30)
  const want = urls.flatMap((u) => [u, u.replace('.webp', '.avif')]).map((u) => u.slice(BACKDROP_BASE.length))
  assert.deepEqual(readdirSync(publicFile(BACKDROP_BASE)).sort(), [...want, 'SOURCES.md'].sort())
})

test('every picture is 1086 x 325 or larger in both formats, and small', () => {
  for (const url of backdropUrls()) {
    const webp = readFileSync(publicFile(url))
    const avif = readFileSync(publicFile(url.replace('.webp', '.avif')))
    for (const [got, name] of [[webpSize(webp), 'WebP'], [avifSize(avif), 'AVIF']]) {
      assert.ok(got.width >= 1086 && got.height >= 325, `${url} ${name} is ${got.width} x ${got.height}`)
    }
    assert.ok(statSync(publicFile(url)).size < 45 * 1000, `${url} is over 45KB`)
    assert.ok(avif.length < 30 * 1000, `${url} AVIF is over 30KB`)
  }
})

test('every picture has a CC0 credit with a link to its page', () => {
  const rows = readFileSync(publicFile(`${BACKDROP_BASE}SOURCES.md`), 'utf8').split('\n').filter((l) => /^\| \d/.test(l))
  assert.equal(rows.length, 30)
  for (const row of rows) assert.match(row, /\| CC0( \([^|]+\))? \| https:\/\//)
})

test('a family keeps its picture, and every picture is used', () => {
  assert.equal(backdropFor('Lora'), backdropFor('Lora'))
  assert.equal(new Set(fonts.map((f) => backdropFor(f.family)).filter(Boolean)).size, 30)
})

test('a picture never comes back within a screenful, whatever the order', () => {
  const names = fonts.map((f) => f.family)
  const orders = {
    popular: names,
    reversed: [...names].reverse(),
    'A to Z': [...names].sort((a, b) => a.localeCompare(b)),
    serif: fonts.filter((f) => f.category === 'serif').map((f) => f.family),
  }
  for (const [order, list] of Object.entries(orders)) {
    const urls = [...backdropsFor(list).values()].filter(Boolean)
    urls.forEach((url, i) => assert.ok(!urls.slice(Math.max(0, i - ROWS_APART), i).includes(url), `${order}, picture ${i + 1} repeats`))
  }
})

test('most families in a list keep their own picture, and showing more changes none', () => {
  const names = fonts.slice(0, 300).map((f) => f.family)
  const all = backdropsFor(names)
  assert.equal(all.get(names[0]), backdropFor(names[0]))
  assert.ok(names.filter((n) => all.get(n) === backdropFor(n)).length > names.length / 2)
  for (const [family, url] of backdropsFor(names.slice(0, 60))) assert.equal(all.get(family), url)
})

test('a phone keeps a part of the picture that is inside it', () => {
  for (const url of backdropUrls()) {
    const at = backdropFocus(url)
    assert.ok(at >= 0 && at <= 1)
  }
})

test('a dot is a whole number of screen pixels on every screen', () => {
  for (const ratio of [1, 1.25, 1.5, 2, 2.625, 3]) {
    for (const phone of [true, false]) {
      const pixels = dotSize(phone, ratio) * ratio
      assert.ok(Math.abs(pixels - Math.round(pixels)) < 1e-9 && pixels >= 1, `${pixels} pixels at ${ratio}`)
    }
  }
})

test('a colour family has no picture, because its letters ignore the ink', () => {
  const names = new Set(fonts.map((f) => f.family))
  assert.ok(COLOUR_FAMILIES.size >= 21)
  for (const family of COLOUR_FAMILIES) {
    assert.ok(names.has(family), `${family} is not in the catalogue: a misspelt name protects nothing`)
    assert.equal(backdropFor(family), null)
  }
})
