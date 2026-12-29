// The Icon Library's toolbar menus on a phone on its side: every row is the thing a finger lands on.
// BREAK: drop the z-index on .ibub:has(.ibub-pop) and the icons draw over the menu again.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })

for (const name of ['Style', 'Type', 'Sort', 'More']) {
  test(`${name}: no icon draws over the open menu`, async ({ page }) => {
    watch(page, 'someone filtering icons with the phone on its side')
    await go(page, '/create/icons')
    await expect(page.locator('.ig-cell, [class*="ig-"] button').first()).toBeVisible()
    await page.locator('.ibub-chip', { hasText: name }).tap()
    const menu = page.locator('.ibub-pop')
    await expect(menu).toBeVisible()
    await expect.poll(() => menu.evaluate((pop) => {
      const box = pop.getBoundingClientRect()
      const covered = []
      for (let y = box.top + 12; y < Math.min(box.bottom, innerHeight) - 6; y += 16) {
        for (const x of [box.left + 24, box.left + box.width / 2, box.right - 24]) {
          const hit = document.elementFromPoint(x, y)
          if (hit && !pop.contains(hit)) covered.push(`${Math.round(x)},${Math.round(y)} ${hit.className}`)
        }
      }
      return covered
    })).toEqual([])
  })
}
