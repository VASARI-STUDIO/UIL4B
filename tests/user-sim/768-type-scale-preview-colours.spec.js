// The Type Scale preview opens on Kettlebird, in the person's own fonts and the sample colours. Their own
// colours come with Pro: pressing Yours opens the Pro pop-up, with the cans painted in their palette, and
// the scene stays in the sample colours. A palette that arrives with a saved project meets the same rule.
//
// Mutation that turns each red: return the palette from previewColours() without asking for Pro; set the
// choice before asking; drop the wait for the plan in usePreviewColours; put another scene first.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { openTypeScalePreview } from './type-scale-view.js'

const MINE = ['#0F4C5C', '#E36414', '#9A031E', '#F4F1DE', '#0B1D26']
const SAMPLE = '#ff5a36'
const design = { palette: { base: MINE[0], harmony: 'auto', extraColors: [], locked: [], activeIdx: 0, colors: MINE } }
const popup = (page) => page.locator('.pg-dialog')
const primary = (dialog) => dialog.locator('.tsd-scene').evaluate((el) => getComputedStyle(el).getPropertyValue('--pv-primary').trim().toLowerCase())
const mine = (dialog) => dialog.getByRole('button', { name: /^Your/ })
const seed = (page) => page.addInitScript((d) => localStorage.setItem('vs-current-design', JSON.stringify(d)), design)

for (const who of ['signed out', 'free, with a saved project']) {
  for (const [width, height] of [[1440, 900], [768, 1024], [390, 664], [320, 568]]) {
    test(`${who} at ${width}: Kettlebird opens in the sample colours, and their own ask for Pro in every scene`, async ({ page }) => {
      watch(page, `a ${who} visitor previewing a type scale`)
      await page.setViewportSize({ width, height })
      await seed(page)
      if (who !== 'signed out') {
        const at = new Date(Date.UTC(2026, 8, 1)).toISOString()
        await signIn(page, { plan: 'free', projects: [{ id: 'seed-1', name: 'Mine', design, createdAt: at, updatedAt: at }] })
      }
      await go(page, '/create/type-scale')
      const dialog = await openTypeScalePreview(page)
      await expect(dialog.locator('.ps-title').first()).toContainText('Kettlebird')
      await expect.poll(() => primary(dialog)).toBe(SAMPLE)

      await expect(mine(dialog)).toHaveAccessibleName(/Pro/)
      const box = await mine(dialog).boundingBox()
      expect(Math.min(box.width, box.height), 'a full touch target').toBeGreaterThanOrEqual(44)
      await mine(dialog).click()
      await expect(popup(page).getByRole('heading').first()).toHaveText('See your fonts and colours together')
      await expect(popup(page).locator('.tsd-pro .kb-real[data-state="ready"]'), 'the picture is their colours on the cans').toHaveCount(3)
      expect(await primary(dialog), 'the scene behind keeps the sample colours').toBe(SAMPLE)
      await page.keyboard.press('Escape')
      await expect(popup(page)).toHaveCount(0)
      await expect(dialog, 'Escape shuts the pop-up only').toBeVisible()
      await expect(mine(dialog), 'focus goes back').toBeFocused()

      if (width >= 768) {
        const tabs = dialog.getByRole('tablist', { name: 'Previews' }).getByRole('tab')
        for (let i = 0; i < await tabs.count(); i += 1) {
          await tabs.nth(i).click()
          expect(await primary(dialog)).toBe(SAMPLE)
          const painted = (await dialog.locator('.tsd-scene').evaluate((el) => el.outerHTML)).toLowerCase()
          for (const c of MINE) expect(painted, `${c} is not in the scene`).not.toContain(c.toLowerCase())
        }
      }
    })
  }
}

test('a Pro member opens on their own colours, can switch to the sample, and never meets the pop-up', async ({ page }) => {
  watch(page, 'a Pro member previewing a type scale')
  await seed(page)
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/type-scale')
  const dialog = await openTypeScalePreview(page)
  await expect.poll(() => primary(dialog)).toBe(MINE[0].toLowerCase())
  await expect(mine(dialog)).toHaveAttribute('aria-pressed', 'true')
  await expect(dialog.locator('.tsd-lock')).toHaveCount(0)
  await dialog.getByRole('button', { name: /^Sample/ }).click()
  await expect.poll(() => primary(dialog)).toBe(SAMPLE)
  await mine(dialog).click()
  await expect.poll(() => primary(dialog)).toBe(MINE[0].toLowerCase())
  await expect(popup(page)).toHaveCount(0)
})

test('a Pro member with no palette yet is offered the Palette Builder', async ({ page }) => {
  watch(page, 'a Pro member with a blank project')
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/type-scale')
  const dialog = await openTypeScalePreview(page)
  await expect.poll(() => primary(dialog)).toBe(SAMPLE)
  await expect(dialog.getByRole('link', { name: 'Make a palette to see it here' })).toHaveAttribute('href', /\/create\/palette/)
})
