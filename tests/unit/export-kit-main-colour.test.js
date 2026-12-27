// A person's main colour stays the main colour in all four kits, and the font they chose is the one drawn.
//  MUTATION: in palette.js `normalise`, take `main` out of the accent line; the Toolbook tests fail.
import test from 'node:test'
import assert from 'node:assert/strict'
import { projectToBrand } from '../../api/_lib/exportThemes/brandFromProject.js'
import { renderV2Book } from '../../api/_lib/exportThemes/v2/index.js'
import { normalise } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/palette.js'

const BRANDS = {
  green: { colors: ['#4F7A4A', '#F2EFE6'], family: 'Figtree' },
  paleYellow: { colors: ['#FFF3A3', '#22304A', '#FFFFFF'], family: 'Manrope' },
  nearBlack: { colors: ['#141416', '#F4F1EA', '#C8553D'], family: 'Newsreader' },
  oneColour: { colors: ['#C8553D'], family: 'Geist' },
}
// The page that is one full field of the main colour in each kit
const FIELD = { '45-uil4b': 'cover', '38-foundry': 'mark', '42-fieldwork': 'cover', '43-daybook': 'bags' }
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ?')

for (const [name, { colors, family }] of Object.entries(BRANDS)) {
  const design = { palette: { base: colors[0], harmony: 'auto', colors }, fonts: { heading: { family, weight: 600, category: 'sans-serif' }, body: { family, weight: 400, category: 'sans-serif' } } }
  for (const [theme, pageId] of Object.entries(FIELD)) {
    test(`${theme}: ${name} fills its field page with the main colour, in the chosen font`, async () => {
      const book = await renderV2Book({ theme, brand: projectToBrand({ design, projectName: 'Probe', fit: true }), design, page: '16x9', free: false })
      const at = book.ids.indexOf(pageId)
      assert.ok(at >= 0, `${pageId} is in the book`)
      const page = book.html.split(/(?=<section[^>]*class="[^"]*\bpg\b|<div[^>]*class="[^"]*\bpg\b)/).slice(1)[at]
      const ground = page.match(/^<[^>]*>/)[0]
      assert.match(ground, new RegExp(`background[^;"]*(${colors[0]}|rgb\\(${rgb(colors[0])}\\))`, 'i'), ground.slice(0, 200))
      assert.doesNotMatch(book.html, /Shown in/)
    })
  }
}

test('a list with no colour marked main is read as before', () => {
  const p = normalise([{ hex: '#2F6B4F' }, { hex: '#C8553D' }, { hex: '#1B1F1C' }, { hex: '#F4F1EA' }])
  assert.equal(p.accent.hex, '#C8553D')
})
