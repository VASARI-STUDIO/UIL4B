// A customer's own logo in the guideline kits (api/_lib/exportThemes/v2 and the library's brand/logo.js): wherever the book draws the mark
// it is the logo, never the invented monogram (a rounded square holding the first letter, drawn at font-size 38). A logo that is not
// safe, or no logo, still gets the monogram.
//
// Seen to fail:
//   1. In v2/index.js make logoType return 'lockup' always. The square SVG case then draws the name beside the mark: its page has no
//      `type: 'symbol'` and the type assertion fails.
//   2. In brand/logo.js layout() put `own ? draw(hh, hh) :` back to `L?.type === 'symbol' && L.svg ? ... : monogram`. A wide SVG and
//      a PNG show the letter on their pages.
//   3. Make nearWhite() return false. The white-part case loses its mask.
//   4. Make SVG_HAZARD match nothing. The unsafe case is used, so it stops showing the monogram.
import test from 'node:test'
import assert from 'node:assert/strict'
import { deflateSync } from 'node:zlib'
import { renderThemeExport } from '../../api/_lib/exportThemeRoute.js'
import { svgLogo } from '../../api/_lib/exportThemes/v2/index.js'
import { pictureLogo } from '../../api/_lib/exportThemes/v2/logoPicture.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const b64 = (s) => Buffer.from(s).toString('base64')
const svgSrc = (svg) => `data:image/svg+xml;base64,${b64(svg)}`
const SQUARE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 0L100 100H0z" fill="#2F6F5E"/></svg>'
const WIDE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 80"><circle cx="40" cy="40" r="30" fill="#2F6F5E"/><rect x="90" y="15" width="60" height="50" fill="#F2C14E"/></svg>'
const WHITE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="#2F6F5E"/><circle cx="50" cy="50" r="18" fill="#ffffff"/></svg>'
const UNSAFE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" onload="alert(1)"/></svg>'

// a transparent PNG of the given size (an IHDR and one IDAT are all the header reader and the browser need)
function png(w, h) {
  const t = []
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 }
  const crc = (b) => { let r = -1; for (const x of b) r = t[(r ^ x) & 255] ^ (r >>> 8); return (r ^ -1) >>> 0 }
  const chunk = (ty, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(ty, 4); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + data.length)), 8 + data.length); return b }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.alloc((w * 4 + 1) * h))), chunk('IEND', Buffer.alloc(0))])
}
const pngSrc = (w, h) => `data:image/png;base64,${png(w, h).toString('base64')}`

const withLogo = (src) => {
  const d = structuredClone(DEFAULT_DESIGN)
  d.palette.colors = ['#2F6F5E', '#F2C14E', '#8FB8A8', '#F4F1EA', '#1D2B27', '#B5462F']
  d.logo = src ? { name: 'logo', src } : null
  return d
}
const MONOGRAM = /font-size="38"/g
// the kit's pages as one document, Pro, 16:9
async function book(theme, src) {
  const r = await renderThemeExport({ theme, row: 'slides', format: 'pdf', design: withLogo(src), projectName: 'Tidewater' })
  return String(r.html || r.body?.html)
}
const letters = (html) => (html.match(MONOGRAM) || []).length

test('a logo SVG is a symbol when it is square-ish and a lockup when it is wide', () => {
  assert.equal(svgLogo(withLogo(svgSrc(SQUARE))).type, 'symbol')
  assert.equal(svgLogo(withLogo(svgSrc(WIDE))).type, 'lockup')
  assert.equal(svgLogo(withLogo(svgSrc('<svg viewBox="0 0 100 170"><path d="M0 0h10v10z"/></svg>'))).type, 'lockup', 'taller than 1.6 to 1')
  assert.equal(svgLogo(withLogo(svgSrc('<svg viewBox="0 0 100 160"><path d="M0 0h10v10z"/></svg>'))).type, 'symbol', 'exactly 1.6 to 1 is square-ish')
  assert.equal(svgLogo(withLogo(svgSrc(UNSAFE))), null, 'an unsafe logo is as if there were none')
})

test('a picture logo is read from its header, and refused when the bytes are not the type it says', () => {
  assert.deepEqual({ w: pictureLogo(withLogo(pngSrc(160, 90))).w, h: pictureLogo(withLogo(pngSrc(160, 90))).h }, { w: 160, h: 90 })
  assert.equal(pictureLogo(withLogo(`data:image/png;base64,${b64('not a picture at all, just text')}`)), null)
  assert.equal(pictureLogo(withLogo(`data:image/gif;base64,${png(4, 4).toString('base64')}`)), null, 'gif is not offered to the kits')
})

for (const theme of ['38-foundry', '42-fieldwork', '43-daybook', '45-uil4b']) {
  test(`${theme}: no logo draws the letter; a square SVG, a wide SVG, a white-part SVG and a PNG never do`, async () => {
    assert.ok(letters(await book(theme, null)) > 0, 'with no logo the monogram stays')
    assert.ok(letters(await book(theme, svgSrc(UNSAFE))) > 0, 'an unsafe logo is as if there were none')
    for (const [name, src] of [['square svg', svgSrc(SQUARE)], ['wide svg', svgSrc(WIDE)], ['white part', svgSrc(WHITE)], ['png', pngSrc(160, 160)], ['wide png', pngSrc(400, 100)]]) {
      assert.equal(letters(await book(theme, src)), 0, `${name}: no page draws the letter`)
    }
  })
}

const TWO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 0L100 100H0z" fill="#2F6F5E"/><circle cx="50" cy="60" r="15" fill="#F2C14E"/></svg>'
// the picture-style drawing nests the logo in its own svg inside a 100-unit-high box; a one-colour logo is recoloured in place
const OWN_COLOURS = /<svg x="\d+" y="\d+" width="[\d.]+" height="[\d.]+" viewBox="0 0 100 100"/

for (const theme of ['38-foundry', '42-fieldwork', '43-daybook', '45-uil4b']) {
  test(`${theme}: an SVG of two colours keeps both; one colour is recoloured; no page draws the letter`, async () => {
    const two = await book(theme, svgSrc(TWO))
    assert.ok(OWN_COLOURS.test(two), 'two paints are drawn in their own colours')
    assert.ok(two.includes('fill="#F2C14E"'), 'the second colour is in the drawing')
    assert.equal(letters(two), 0)
    assert.equal(OWN_COLOURS.test(await book(theme, svgSrc(SQUARE))), false, 'one paint stays recoloured')
  })
}

test('a white part of an SVG is cut out with a mask and a picture is drawn as an image', async () => {
  const white = await book('38-foundry', svgSrc(WHITE))
  assert.ok(/<mask id="[^"]*-cut"/.test(white), 'the white disc becomes a hole')
  assert.ok(!/<mask/.test(await book('38-foundry', svgSrc(SQUARE))), 'an SVG with no white paint is flattened as before')
  assert.ok(/<image href="data:image\/png;base64,/.test(await book('38-foundry', pngSrc(160, 160))), 'a PNG is drawn as a picture')
})
