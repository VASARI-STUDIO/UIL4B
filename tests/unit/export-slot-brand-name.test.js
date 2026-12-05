// A PROJECT'S OWN NAME IN EVERY SLOT-EDITION EXPORT.
//
// The slot edition (api/_lib/exportThemes/engine/placeholders.js) turns the brand's own words into "what to write" boxes. A project
// export knows the brand's name (the project's name), so the name is printed as it is, on the cover, in the title and in the running
// heads; only copy the project has not written becomes a box. This renders every slot-edition theme's guidelines, book and style
// guide, as PDF and HTML, for a named project, and checks that the name is there and the "Brand name" box is not.
//
// Seen to fail: in applyPlaceholders (placeholders.js) ignore brand.ownCopy. Every slot theme prints "Brand name" again.

import test from 'node:test'
import assert from 'node:assert/strict'
import { loadEngine, renderThemeExport } from '../../api/_lib/exportThemeRoute.js'
import { EXPORT_THEMES, themeHasRow, isThemeRowFormat } from '../../src/data/exportThemes.js'

// The themes the slot edition gives placeholders (PH_THEMES in engine/pages.js), as their full ids.
const SLOT = ['02', '04', '05', '07', '08', '21', '24', '29', '30', '32', '33', '34', '35', '36', '37']
const THEMES = EXPORT_THEMES.filter((t) => !t.v2 && SLOT.includes(t.id.slice(0, 2))).map((t) => t.id)
const NAME = 'Saltmarsh Bakery'
const design = {
  palette: { base: '#7A3B2E', harmony: 'auto', colors: ['#7A3B2E', '#E8B04B', '#C9D6C3', '#FBF6EE', '#2B211C'] },
  fonts: { heading: { family: 'Fraunces', weight: 600, category: 'serif' }, body: { family: 'Work Sans', weight: 400, category: 'sans-serif' } },
}
const E = await loadEngine()

// The visible text of a document (or of every html file in a zip's files list), styles and scripts left out.
const textOf = (html) => html.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ')
const htmlOf = (out) => (typeof out.html === 'string' ? [out.html] : (out.files || []).filter((f) => /\.html$/.test(f.name || f.path || '')).map((f) => String(f.content ?? f.data ?? '')))

test('the slot-edition themes are the ones this covers', () => {
  assert.ok(THEMES.length >= 8, THEMES.join(', '))
  for (const id of ['02-poster', '04-standards', '05-specimen', '07-spec', '08-monograph', '29-blueprint', '30-fluted', '32-dieline']) assert.ok(THEMES.includes(id), id)
})

for (const theme of THEMES) {
  test(`${theme}: a named project's exports print its name and never the "Brand name" box`, async () => {
    let checked = 0
    for (const row of ['slides', 'book', 'guide']) {
      if (!themeHasRow(theme, row)) continue
      for (const format of ['pdf', 'html']) {
        if (!isThemeRowFormat(row, format)) continue
        const out = await renderThemeExport({ theme, row, format, design, projectName: NAME }, E)
        const docs = htmlOf(out)
        if (!docs.length) continue
        const text = docs.map(textOf).join(' ')
        assert.ok(!/\bBrand name\b/.test(text), `${theme} ${row} ${format}: prints the "Brand name" box for a project named ${NAME}`)
        assert.ok(text.includes(NAME), `${theme} ${row} ${format}: the project's name is printed`)
        checked += 1
      }
    }
    assert.ok(checked > 0, `${theme}: no document was checked`)
  })
}
