// THE EXPORT WINDOW ON A PHONE: the four kits, the file and its shape are on the first screen, with the page they make under them.
//
// Seen to fail: make the kit cards or the file switch taller than the screen allows; let a shape button wrap off its line.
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
    // Export is live once the tool itself has arrived.
    await expect(page.locator('.pjv-go')).toHaveCount(0)
    await expect(page.locator('.pnav-export.is-live').first()).toBeVisible()
    await page.getByRole('button', { name: /^Export/ }).first().click()
    const panel = exportPanel(page)
    await expect(panel).toBeVisible()
    await panel.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).filter((x) => x.effect?.getComputedTiming().iterations !== Infinity).map((x) => x.finished.catch(() => {}))))
    const foot = (await panel.locator('.xk-ft').boundingBox()).y
    const choices = [...KIT_NAMES.map((k) => kitCard(panel, k)), ...['Book', 'Page images', 'Website'].map((t) => filePill(panel, t)), ...['Wide', 'A4'].map((t) => shapeTile(panel, t))]
    for (const c of choices) {
      const box = await c.boundingBox()
      expect(box.y + box.height, await c.textContent()).toBeLessThan(foot)
      expect(box.x + box.width).toBeLessThanOrEqual(width)
      expect(Math.round(box.height)).toBeGreaterThanOrEqual(40)
    }
    const lead = await panel.locator('.xk-pg').first().boundingBox()
    expect(foot - lead.y, 'a slice of the first page shows').toBeGreaterThan(90)
    // read in one go: the sheet may still be sliding up
    for (const name of ['File', 'Shape']) {
      const tops = await panel.getByRole('group', { name, exact: true }).getByRole('button').evaluateAll((all) => all.map((b) => Math.round(b.getBoundingClientRect().top)))
      expect(new Set(tops).size, `${name} is one line`).toBe(1)
    }

    // a website has no shape to pick
    await filePill(panel, 'Website').click()
    await expect(panel.getByRole('group', { name: 'Shape', exact: true })).toHaveCount(0)
    await expect(primaryButton(panel)).toHaveText('Download website')

    // the keyboard meets things in the order they are seen: the preview, the kits, then the file (middles, as buttons on one line differ in height)
    const order = await panel.evaluate((el) => [...el.querySelectorAll('.xk-st .xk-row button, .xk-card, .xk-files .xk-big button')].map((b) => { const r = b.getBoundingClientRect(); return Math.round(r.top + r.height / 2) }))
    expect(order.length).toBeGreaterThan(7)
    expect(order).toEqual([...order].sort((a, b) => a - b))

    await panel.getByRole('button', { name: 'Edit content' }).click()
    await expect(panel.getByRole('heading', { name: 'Edit content' })).toBeVisible()
    await panel.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(kitCard(panel, 'Foundry')).toBeVisible()
  })
}
