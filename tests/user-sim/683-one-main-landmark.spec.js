// A screen reader jumps to the page by its main landmark, so there is exactly one,
// including while a preview (a drawing of somebody else's page) is showing.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { clickPaletteAction } from './palette-helpers.js'

const press = (page) => page.getByRole('button', { name: /^Preview/ }).filter({ visible: true }).first().click()
const TOOLS = [
  ['Semantic Colour', '/create/semantic-color', null, '.ss-main'],
  ['Palette', '/create/palette', (page) => clickPaletteAction(page, 'Preview')],
  ['Font Pair', '/create/font-pair', null, '.fpr-stage'],
  ['Type Scale', '/create/type-scale', press],
]
// BREAK: put <main> back in any tool-previews/*/scenes.jsx.
for (const [name, route, open, inPage] of TOOLS) {
  test(`${name} has one main landmark, with every preview scene`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    watch(page, 'someone moving around by landmark')
    await go(page, route)
    await expect(page.locator('main#main')).toBeVisible()
    // A preview is in a dialog, or set in the page with its own scene tabs.
    const root = open ? page.getByRole('dialog').first() : page.locator(inPage).first()
    if (open) await open(page)
    await expect(root).toBeVisible()
    const tabs = root.getByRole('tab')
    if (name !== 'Semantic Colour') await expect(tabs.first()).toBeVisible()
    for (let i = 0; i < Math.max(1, await tabs.count()); i += 1) {
      if (await tabs.count()) await tabs.nth(i).click()
      await expect(page.locator('main, [role="main"]'), `scene ${i + 1}`).toHaveCount(1)
    }
  })
}
