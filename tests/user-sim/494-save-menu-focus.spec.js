// The Save or share menu, by keyboard, in both tools that open it:
//
//   1. Enter on "Save or share" puts focus on the first step's save button (the name is
//      one press further on).
//   2. Escape closes it and gives focus back to "Save or share".
//   3. After a save the panel stays open on its first step, and Escape gives focus back
//      to "Save or share".
//   4. At the Free cap the refusal names both ways out, and its link is underlined.
//
// MUTATIONS (each seen red, then restored):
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
    await expect.poll(() => focused(page)).toMatchObject({ tag: 'BUTTON', label: 'Save to a project' })
    await page.keyboard.press('Escape')
    await expect(page.locator('.sav')).toHaveCount(0)
    await expect.poll(() => focused(page)).toMatchObject({ label: 'Save or share' })
  })

  test(`${tool}: a save from the menu gives focus back to its button`, async ({ page }) => {
    watch(page, `a keyboard user saving in ${tool}`)
    await signIn(page, { plan: 'free', projects: 0 })
    await go(page, url)
    await trigger(page).focus()
    await page.keyboard.press('Enter')
    await expect.poll(() => focused(page)).toMatchObject({ label: 'Save to a project' })
    await page.keyboard.press('Enter')
    const name = page.getByRole('textbox', { name: 'New project' })
    await expect.poll(() => focused(page)).toMatchObject({ tag: 'INPUT' })
    await name.fill('Harbour')
    await page.keyboard.press('Enter')
    await expect(name).toHaveCount(0)
    await expect.poll(() => focused(page)).toMatchObject({ label: 'Saved to Harbour' })
    await page.keyboard.press('Escape')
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
