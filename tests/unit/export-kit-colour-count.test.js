// The colours a person chose are the colours every kit lists: five stay five, ten stay ten, on the page, on the website, in the Adobe
// swatches and in the tokens.
//
// MUTATIONS (each turns a test here red):
//   1. brandFromProject.js darkens a chosen text colour again, or lists six extras in place of seven
//   2. v2/index.js, brandData.js, adapter.js or palette.js go back to a limit of nine
//   4. a list of number words stops at nine: a palette of ten hues or ten greys then has no word
//   3. a kit's colour page draws rows past its foot when it has ten or more
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { inflateRawSync } from 'node:zlib'
import { buildKit, zipEntries, KITS } from '../../scripts/kit-zip-trees.mjs'
import { loadEngine, renderKitWhole } from '../../api/_lib/exportThemeRoute.js'

const warned = mock.method(console, 'warn', () => {})   // a page that throws is drawn plain, with only this warning
const E = await loadEngine()
const FIVE = ['#2E6A36', '#49A086', '#61BF6B', '#DEE5D9', '#133718']
const TEN = ['#085FAB', '#002951', '#9485DB', '#DFE2EB', '#70AEFF', '#F2B705', '#D9480F', '#2B8A3E', '#000000', '#7A3E9D']
const palette = (colors) => ({ palette: { base: colors[0], harmony: 'auto', colors } })
const unzip = (zip) => Object.fromEntries(zipEntries(zip).map((e) => {
  const from = e.off + 30 + zip.readUInt16LE(e.off + 26) + zip.readUInt16LE(e.off + 28), raw = zip.subarray(from, from + e.comp)
  return [e.name, zip.readUInt16LE(e.off + 8) ? inflateRawSync(raw) : raw]
}))

for (const kit of KITS) {
  test(`${kit}: the colour page lists every chosen colour, wide and A4, inside the page`, async () => {
    for (const colors of [FIVE, TEN]) for (const size of ['16x9', 'a4-portrait']) {
      const { html } = await renderKitWhole({ theme: kit, what: 'book', size, design: palette(colors), projectName: 'Harbour & Co', free: false, plan: { id: 'pro' } }, E)
      const page = html.split('<section').find((s) => s.slice(0, 200).includes('data-id="palette"'))
      const listed = new Set(page.slice(page.indexOf('>')).replace(/<[^>]+>/g, ' ').toUpperCase().match(/#[0-9A-F]{6}\b/g))
      for (const hex of colors) assert.ok(listed.has(hex), `${kit} ${size} ${hex}`)
      assert.ok(listed.size <= colors.length + (colors === FIVE ? 0 : 1), `${kit} ${size} lists ${listed.size}`)
      const height = size === '16x9' ? 720 : 1123
      for (const [, top] of page.matchAll(/top:([\d.]+)px/g)) assert.ok(Number(top) < height, `${kit} ${size} draws at ${top}`)
    }
  })

  test(`${kit}: the website, the swatches and the tokens hold every chosen colour`, async () => {
    for (const colors of [FIVE, TEN]) {
      const { html } = await renderKitWhole({ theme: kit, what: 'site', design: palette(colors), projectName: 'Harbour & Co', free: false, plan: { id: 'pro' } }, E)
      const data = JSON.parse(/id="brand">([\s\S]*?)<\/script>/.exec(html)[1]).colours.map((c) => c.hex.toUpperCase())
      for (const hex of colors) assert.ok(data.includes(hex), `${kit} site ${hex}`)
      const files = unzip((await buildKit(kit, { design: palette(colors) })).zip), names = Object.keys(files)
      const tokens = files[names.find((x) => /(^|\/)tokens\.json$/.test(x))].toString('utf8').toUpperCase(), ase = files[names.find((x) => x.endsWith('.ase'))]
      for (const hex of colors) {
        assert.ok(tokens.includes(hex), `${kit} tokens ${hex}`)
        const rgb = Buffer.alloc(16); rgb.write('RGB ', 0, 'latin1'); [1, 3, 5].forEach((k, i) => rgb.writeFloatBE(parseInt(hex.slice(k, k + 2), 16) / 255, 4 + i * 4))
        assert.ok(ase.includes(rgb), `${kit} swatches ${hex}`)
      }
    }
  })
}

const GREYS = ['#111111', '#222222', '#333333', '#555555', '#777777', '#999999', '#BBBBBB', '#CCCCCC', '#DDDDDD', '#EEEEEE']
const HUES = ['#D92626', '#D99226', '#B5D926', '#49D926', '#26D96E', '#26D9D9', '#266ED9', '#4926D9', '#B526D9', '#D92692']
const PALE = ['#FFFFFF', '#FEFEF8', '#FDF6F6', '#F4FBF4', '#F3F6FF', '#FFFBE6', '#FAF5FF', '#F0FFFF', '#F9F9F9', '#EFEFEF']
for (const kit of KITS) test(`${kit}: ten greys, ten hues and ten near-whites all draw, with their count in words`, async () => {
  for (const colors of [GREYS, HUES, PALE]) for (const [what, size] of [['book', '16x9'], ['book', 'a4-portrait'], ['site']]) {
    const { html } = await renderKitWhole({ theme: kit, what, size, design: palette(colors), projectName: 'Harbour & Co', free: false, plan: { id: 'pro' } }, E)
    assert.ok(html.length > 10000)
    assert.doesNotMatch(html.replace(/<(style|script)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' '), /\bundefined\b|\bNaN\b/)
  }
})

test('no page above fell back to the plain drawing', () => {
  assert.deepEqual(warned.mock.calls.map((c) => c.arguments.join(' ')).filter((w) => /drawn plain/.test(w)), [])
})
