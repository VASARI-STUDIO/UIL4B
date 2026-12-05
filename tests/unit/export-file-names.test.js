// THE NAMES A THEMED EXPORT IS SAVED UNDER, AND THE UI KIT'S BRAND NAME.
//
// 1. A themed file is named from the project, as the person saved it: "saltmarsh-bakery-style-guide-25-label.md", never with the engine's
//    "p-" namespace in front. Zips open to a folder of the same name.
//    Seen to fail: in exportThemeRoute.js use brand.slug as it is for the names.
// 2. The UI kit in every slot-edition theme prints the project's own name and never the "Brand name" box.
//    Seen to fail: in placeholders.js ignore ctx.ownCopy.

import test from 'node:test'
import assert from 'node:assert/strict'
import JSZip from 'jszip'
import { loadEngine, renderThemeExport } from '../../api/_lib/exportThemeRoute.js'
import { themeHasRow } from '../../src/data/exportThemes.js'

const NAME = 'Saltmarsh Bakery'
const design = {
  palette: { base: '#7A3B2E', harmony: 'auto', colors: ['#7A3B2E', '#E8B04B', '#C9D6C3', '#FBF6EE', '#2B211C'] },
  fonts: { heading: { family: 'Fraunces', weight: 600, category: 'serif' }, body: { family: 'Work Sans', weight: 400, category: 'sans-serif' } },
}
const E = await loadEngine()
const textOf = (html) => html.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

test('a themed Markdown style guide is named from the project, with no namespace in front', async () => {
  const out = await renderThemeExport({ theme: '25-label', row: 'guide', format: 'md', design, projectName: NAME }, E)
  assert.match(out.name, /^saltmarsh-bakery-style-guide-25-label[\w-]*\.md$/)
})

test('a UI kit zip and the folder inside it are named from the project, with no namespace in front', async () => {
  const out = await renderThemeExport({ theme: '04-standards', row: 'ui-kit', format: 'zip', design, projectName: NAME }, E)
  assert.match(out.name, /^saltmarsh-bakery-ui-kit-04-standards[\w-]*\.zip$/)
  const zip = await JSZip.loadAsync(out.zip)
  const tops = [...new Set(Object.keys(zip.files).map((n) => n.split('/')[0]))]
  assert.ok(tops.every((t) => !t.startsWith('p-')), `folders: ${tops.join(', ')}`)
})

for (const theme of ['02-poster', '04-standards', '05-specimen', '07-spec', '08-monograph', '29-blueprint', '30-fluted', '32-dieline']) {
  test(`${theme}: the UI kit prints the project's name and never the "Brand name" box`, async () => {
    if (!themeHasRow(theme, 'ui-kit')) return
    const out = await renderThemeExport({ theme, row: 'ui-kit', format: 'zip', design, projectName: NAME }, E)
    const zip = await JSZip.loadAsync(out.zip)
    let text = ''
    for (const n of Object.keys(zip.files).filter((f) => /\.html$/.test(f))) text += textOf(await zip.file(n).async('string'))
    assert.ok(text.length > 0, 'the kit has pages')
    assert.ok(!/\bBrand name\b/.test(text), 'no "Brand name" box')
    assert.ok(text.includes(NAME), 'the project name is printed')
  })
}
