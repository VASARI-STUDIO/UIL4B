// A kit is a finished thing a person hands on: no page or website may print a slot such as "Item one", "$0.00" or "Product name".
//
// MUTATION (turns a test here red): put 'Item name' back in the Daybook receipt, or 'hello at yourbrand' in the Foundry text field.
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { KITS } from '../../scripts/kit-zip-trees.mjs'
import { loadEngine, renderKitWhole } from '../../api/_lib/exportThemeRoute.js'

mock.method(console, 'warn', () => {})
const E = await loadEngine()
const SLOTS = ['item one', 'item name', '$0.00', 'product name', 'what you do, in', 'yourbrand', 'go here', 'first slot', 'story one', 'story two', 'one line on what', 'lorem ipsum']
const design = { palette: { base: '#1F4E79', harmony: 'auto', colors: ['#1F4E79', '#C8553D', '#E9C46A', '#1B1F1C', '#F4F1EA'] } }

for (const kit of KITS) {
  test(`${kit}: no page prints a placeholder`, async () => {
    for (const [what, size] of [['book', '16x9'], ['book', 'a4-portrait'], ['site']]) {
      const { html } = await renderKitWhole({ theme: kit, what, size, design, projectName: 'Harbour & Co', free: false, plan: { id: 'pro' } }, E)
      const text = html.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').toLowerCase()
      for (const slot of SLOTS) assert.ok(!text.includes(slot), `${kit} ${what} ${size || ''} prints "${slot}"`)
    }
  })
}

test('Foundry website: with no description, the line stands under the name (and the name is never said twice)', async () => {
  const html = (await import('node:fs')).readFileSync(new URL('../../api/_lib/exportThemes/fonts/v2/sites/38-foundry.html', import.meta.url), 'utf8')
  assert.match(html, /<p>\$\{esc\(B\.about \|\| \(whole === B\.name \? "" : whole\)\)\}<\/p>/)
})
