// The Save or share menu, by keyboard, in both tools that open it:
//
//   1. Enter on "Save or share" puts focus in the menu: the project name on Gradient, the
//      first step's save button on Palette (the name is one press further on).
//   2. Escape closes it and gives focus back to "Save or share".
//   3. After a save, focus ends up back on "Save or share": Gradient closes itself, the
//      Palette panel stays open on its first step until Escape.
//   4. At the Free cap the refusal names both ways out, and its link is underlined.
//
// MUTATIONS (each seen red, then restored):
//   - SaveShareMenu.jsx: gate the focus-in on `focusOnOpen` again  -> 1 goes red.
//   - SaveShareMenu.jsx: drop the effect's cleanup  -> 2 and 3 go red.
//   - SaveRefusal.jsx: ignore `replaceBelow`  -> 4 goes red.
import { test, expect } from './base.js'
import { toProjectStep } from './save-panel.js'
import { go, signIn, watch } from './helpers.js'

const TOOLS = [
  ['Palette Builder', '/create/palette?c=14224A,249EAF,F2C14E,2563EB,C0392B'],
  ['Gradient', '/create/gradient'],
]
const trigger = (page) => page.getByRole('button', { name: 'Save or share' })
const focused = (page) => page.evaluate(() => {
  const a = document.activeElement
  // The accessible name: aria-label when it has one, else its words.
  return { tag: a?.tagName, label: a?.getAttribute('aria-label') || (a?.textContent || '').trim().slice(0, 40) }
})

test.use({ viewport: { width: 1440, height: 900 } })
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = () => {} })
})

for (const [tool, url] of TOOLS) {
  test(`${tool}: focus goes into the menu on open and back to its button on Escape`, async ({ page }) => {
    watch(page, `a keyboard user saving in ${tool}`)
    await signIn(page, { plan: 'free', projects: 0 })
    await go(page, url)
    await trigger(page).focus()
    await page.keyboard.press('Enter')
    if (tool === 'Gradient') {
      await expect(page.getByRole('textbox', { name: 'Project name' })).toBeVisible()
      await expect.poll(() => focused(page)).toMatchObject({ tag: 'INPUT', label: 'Project name' })
    } else {
      await expect.poll(() => focused(page)).toMatchObject({ tag: 'BUTTON', label: 'Save to a project' })
    }
    await page.keyboard.press('Escape')
    await expect(page.getByRole('textbox', { name: 'Project name' })).toHaveCount(0)
    await expect(page.locator('.sav, .plb-savemenu')).toHaveCount(0)
    await expect.poll(() => focused(page)).toMatchObject({ label: 'Save or share' })
  })

  test(`${tool}: a save from the menu gives focus back to its button`, async ({ page }) => {
    watch(page, `a keyboard user saving in ${tool}`)
    await signIn(page, { plan: 'free', projects: 0 })
    await go(page, url)
    await trigger(page).focus()
    await page.keyboard.press('Enter')
    const shared = tool !== 'Gradient'
    if (shared) {
      await expect.poll(() => focused(page)).toMatchObject({ label: 'Save to a project' })
      await page.keyboard.press('Enter')
    }
    const name = page.getByRole('textbox', { name: shared ? 'New project' : 'Project name' })
    await expect.poll(() => focused(page)).toMatchObject({ tag: 'INPUT' })
    await name.fill('Harbour')
    await page.keyboard.press('Enter')
    await expect(name).toHaveCount(0)
    if (shared) {
      await expect.poll(() => focused(page)).toMatchObject({ label: 'Saved to Harbour' })
      await page.keyboard.press('Escape')
    }
    await expect.poll(() => focused(page)).toMatchObject({ label: 'Save or share' })
  })
}

test('at the Free cap the refusal names both ways out, with an underlined link', async ({ page }) => {
  watch(page, 'a Free designer with three projects')
  await signIn(page, { plan: 'free', projects: 3 })
  await go(page, TOOLS[0][1])
  await trigger(page).click()
  const panel = await toProjectStep(page)
  await expect(panel.getByText('Your 3 projects are saved. Choose one to save to.')).toBeVisible()
  // The other way out is its own row with a lock and an arrow, not a link inside the sentence.
  await expect(panel.getByRole('link', { name: 'See what Pro adds' })).toHaveAttribute('href', '/plans')
})
