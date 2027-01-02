// Type Scale gives one code format free: CSS variables. Tailwind v4, Tailwind v3 and SCSS come
// with Pro. They stay in the list with a lock; choosing one opens the Pro pop-up and leaves CSS
// showing, so the locked code is never on the page to select or copy. A Pro member keeps all four.
//
// Mutation that turns each red: mark a format free in config/typeFormats.js; set the format before
// asking for Pro; drop the wait for the plan in useTypeFormat.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { showTypeScaleCode } from './type-scale-view.js'

const LOCKED = [['Tailwind v4', '@theme'], ['Tailwind v3', 'module.exports'], ['SCSS', '$text-base:']]
const popup = (page) => page.locator('.pg-dialog')
const copied = (page) => page.evaluate(() => window.__copied)
const catchCopies = (page) => page.addInitScript(() => {
  window.__copied = []
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__copied.push(t) } } })
})

for (const who of ['signed out', 'free']) {
  for (const [width, height] of [[1440, 900], [390, 664]]) {
    test(`${who} at ${width}: CSS copies, the other three open the Pro pop-up and show no code`, async ({ page }) => {
      watch(page, `a ${who} visitor choosing a code format`)
      await page.setViewportSize({ width, height })
      await catchCopies(page)
      if (who === 'free') await signIn(page, { plan: 'free' })
      await go(page, '/create/type-scale')
      await showTypeScaleCode(page)
      const code = page.locator('#tsc-export')
      const css = await code.innerText()
      expect(css).toContain('--text-base')

      for (const [label, mark] of LOCKED) {
        const pill = page.getByRole('button', { name: `${label}, Pro`, exact: true })
        await expect(pill.locator('svg'), `${label} carries the lock`).toBeVisible()
        await pill.click()
        await expect(popup(page)).toBeVisible()
        await expect(popup(page).getByRole('heading').first()).toHaveText(`Take this scale into ${label}`)
        expect(await page.locator('body').innerText(), `${label} code is on the page`).not.toContain(mark)
        await page.keyboard.press('Escape')
        await expect(popup(page)).toHaveCount(0)
        await expect(pill, 'focus goes back to the format').toBeFocused()
        await expect(code, 'CSS is still the code shown').toHaveText(css, { useInnerText: true })
      }

      if (width < 1024) await page.locator('.tsc-sheet-done').click()
      await page.getByRole('button', { name: 'Copy CSS', exact: true }).first().click()
      await expect.poll(async () => (await copied(page)).length).toBe(1)
      expect((await copied(page))[0]).toContain(':root')
    })
  }
}

test('a Pro member shows and copies all four, with no lock and no pop-up', async ({ page }) => {
  watch(page, 'a Pro member choosing a code format')
  await page.setViewportSize({ width: 1440, height: 900 })
  await catchCopies(page)
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/type-scale')
  await showTypeScaleCode(page)
  const list = page.locator('.tsc-fmt')
  await expect(list.locator('svg')).toHaveCount(0)
  for (const [label, mark, copy] of [['Tailwind v4', '@theme {', 'v4 theme'], ['Tailwind v3', "'3xl': ['clamp(", 'v3 config'], ['SCSS', '$text-3xl: clamp(', 'SCSS'], ['CSS variables', ':root {', 'CSS']]) {
    await list.getByRole('button', { name: label, exact: true }).click()
    await expect(page.locator('#tsc-export')).toContainText(mark)
    await page.getByRole('button', { name: `Copy ${copy}`, exact: true }).click()
    await expect.poll(async () => (await copied(page)).at(-1)).toContain(mark)
    await expect(popup(page)).toHaveCount(0)
  }
})
