// THE EXPORT WINDOW ON A PHONE: the four kits, the shape and the file are on the first screen, with the page they make under them.
//
// Seen to fail: draw the stage before the options (ExportKitMenu); go back to shape tiles in KitRail on a phone; let the row wrap.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { exportPanel, KIT_NAMES, kitCard, shapeTile, filePill, primaryButton } from './export-rows.js'

const project = () => {
  const now = new Date().toISOString()
  return { id: 'tidewater', name: 'Tidewater', design: structuredClone(DEFAULT_DESIGN), createdAt: now, updatedAt: now }
}
for (const plan of ['free', 'pro']) for (const [width, height] of [[390, 600], [360, 640], [390, 664], [390, 844]]) {
  test(`${plan}, ${width}x${height}: every choice and part of the page show before any scroll`, async ({ page }) => {
    watch(page, 'a designer exporting on a phone')
    await page.setViewportSize({ width, height })
    await signIn(page, { plan, projects: [project()] })
    await go(page, '/projects/tidewater')
    await page.locator('.pjv-go').first().click()
    await page.getByRole('button', { name: /^Export/ }).first().click()
    const panel = exportPanel(page)
    await expect(panel).toBeVisible()
    await panel.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).filter((x) => x.effect?.getComputedTiming().iterations !== Infinity).map((x) => x.finished.catch(() => {}))))
    const foot = (await panel.locator('.xk-ft').boundingBox()).y
    const choices = [...KIT_NAMES.map((k) => kitCard(panel, k)), ...['16:9', 'A4 tall', 'Web'].map((t) => shapeTile(panel, t)), ...['PDF', 'PNG'].map((t) => filePill(panel, t))]
    for (const c of choices) {
      const box = await c.boundingBox()
      expect(box.y + box.height, await c.textContent()).toBeLessThan(foot)
      expect(box.x + box.width).toBeLessThanOrEqual(width)
      expect(Math.round(box.height)).toBeGreaterThanOrEqual(44)
    }
    const lead = await panel.locator('.xk-pg').first().boundingBox()
    expect(foot - lead.y, 'a slice of the first page shows').toBeGreaterThan(90)
    // read in one go: the sheet may still be sliding up
    const rows = await panel.locator('.xk-row button').evaluateAll((all) => all.map((b) => Math.round(b.getBoundingClientRect().top)))
    expect(new Set(rows).size, 'shape and file share one line').toBe(1)

    // a website has no file to pick
    await shapeTile(panel, 'Web').click()
    await expect(filePill(panel, 'PDF')).toHaveCount(0)
    await expect(primaryButton(panel)).toHaveText('Export website')

    // the keyboard meets things in the order they are seen: a shape, then the preview
    const order = await panel.evaluate((el) => [...el.querySelectorAll('.xk-card, .xk-row button, .xk-st button')].map((b) => b.getBoundingClientRect().top))
    expect(order).toEqual([...order].sort((a, b) => a - b))

    await panel.getByRole('button', { name: 'Edit content' }).click()
    await expect(panel.getByRole('heading', { name: 'Edit content' })).toBeVisible()
    await panel.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(kitCard(panel, 'Foundry')).toBeVisible()
  })
}
