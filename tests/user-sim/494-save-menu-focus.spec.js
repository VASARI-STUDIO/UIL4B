// The Save or share menu, by keyboard, in both tools that open it:
//
//   1. Enter on "Save or share" puts focus in the menu, on the project name.
//   2. Escape closes it and gives focus back to "Save or share".
//   3. A save from the menu closes it and gives focus back to "Save or share".
//   4. At the Free cap the refusal names both ways out, and its link is underlined.
//
// MUTATIONS (each seen red, then restored):
//   - SaveShareMenu.jsx: gate the focus-in on `focusOnOpen` again  -> 1 goes red.
//   - SaveShareMenu.jsx: drop the effect's cleanup  -> 2 and 3 go red.
//   - SaveRefusal.jsx: ignore `replaceBelow`  -> 4 goes red.
import { test, expect } from './base.js'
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
    await expect(page.getByRole('textbox', { name: 'Project name' })).toBeVisible()
    await expect.poll(() => focused(page)).toMatchObject({ tag: 'INPUT', label: 'Project name' })
    await page.keyboard.press('Escape')
    await expect(page.getByRole('textbox', { name: 'Project name' })).toHaveCount(0)
    await expect.poll(() => focused(page)).toMatchObject({ label: 'Save or share' })
  })

  test(`${tool}: a save from the menu gives focus back to its button`, async ({ page }) => {
    watch(page, `a keyboard user saving in ${tool}`)
    await signIn(page, { plan: 'free', projects: 0 })
    await go(page, url)
    await trigger(page).focus()
    await page.keyboard.press('Enter')
    const name = page.getByRole('textbox', { name: 'Project name' })
    await expect.poll(() => focused(page)).toMatchObject({ tag: 'INPUT' })
    await name.fill('Harbour')
    await page.keyboard.press('Enter')
    await expect(name).toHaveCount(0)
    await expect.poll(() => focused(page)).toMatchObject({ label: 'Save or share' })
  })
}

test('at the Free cap the refusal names both ways out, with an underlined link', async ({ page }) => {
  watch(page, 'a Free designer with three projects')
  await signIn(page, { plan: 'free', projects: 3 })
  await go(page, TOOLS[0][1])
  await trigger(page).click()
  await page.getByRole('textbox', { name: 'Project name' }).fill('A fourth')
  await page.keyboard.press('Enter')
  const refusal = page.getByTestId('palette-save-refusal')
  await expect(refusal).toHaveText('You’ve used all 3 free projects. Replace one below, or see what Pro adds.')
  const link = refusal.getByRole('link', { name: 'see what Pro adds' })
  await expect(link).toHaveAttribute('href', '/plans')
  expect(await link.evaluate((el) => getComputedStyle(el).textDecorationLine)).toContain('underline')
})
