// Search finds tools through typos and US spelling, and the header menus do not print over themselves.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test('the /tools filter finds tools for jpg and colors', async ({ page }) => {
  watch(page, 'filtering the tool map')
  await go(page, '/tools')
  const box = page.getByRole('searchbox').or(page.getByRole('textbox')).first()
  await box.fill('jpg')
  await expect(page.locator('[data-tool-row="file-converter"]')).toBeVisible()
  await box.fill('colors')
  for (const id of ['palette', 'tint', 'contrast', 'semantic']) await expect(page.locator(`[data-tool-row="${id}"]`)).toBeVisible()
})

test('the site search forgives a typo and says plainly when nothing matches', async ({ page }) => {
  watch(page, 'searching from the header')
  await go(page, '/tools')
  await page.keyboard.press('/')
  const input = page.locator('.cp-input')
  await input.fill('contarst')
  await expect(page.locator('.cp-item').first()).toContainText('Contrast')
  await input.fill('zzzz')
  await expect(page.locator('.cp-empty')).toContainText('No results')
  await expect(page.locator('.cp-section-label').first()).toHaveText('Not a match: browse all tools')
})

// Text boxes of the menu that intersect each other, or spill past their own row.
const clashes = (panel) => panel.evaluate((root) => {
  const boxes = [...root.querySelectorAll('.mx-row .mx-nm, .mx-row .mx-tag, .mx-fam h3, .mx-promo h3, .mx-promo p, .mx-promo-cta')]
    .map((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return { text: el.textContent.trim(), r: range.getBoundingClientRect() }
    })
  const out = []
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
    if (a.r.left < b.r.right - 0.5 && b.r.left < a.r.right - 0.5 && a.r.top < b.r.bottom - 0.5 && b.r.top < a.r.bottom - 0.5) out.push(`${a.text} / ${b.text}`)
  }))
  root.querySelectorAll('.mx-col').forEach((col) => {
    const right = col.getBoundingClientRect().right
    col.querySelectorAll('.mx-nm, .mx-tag').forEach((el) => {
      if (el.getBoundingClientRect().right > right + 0.5) out.push(`${el.textContent} leaves its column`)
    })
  })
  return out
})

for (const width of [768, 1024, 1280, 1440]) {
  for (const theme of ['light', 'dark']) {
    test(`menus do not overlap at ${width}, ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      await go(page, '/tools')
      for (const name of ['Tools', 'Learn']) {
        let trigger = page.getByRole('button', { name, exact: true }).first()
        // Narrow headers fold Learn into More.
        if (!(await trigger.isVisible())) trigger = page.getByRole('button', { name: 'More', exact: true }).first()
        await trigger.click()
        const panel = page.locator('#pnav-mega')
        if (!(await panel.count())) continue
        await expect(panel).toBeVisible()
        expect(await clashes(panel), `${name} menu`).toEqual([])
        await page.keyboard.press('Escape')
        await expect(panel).toHaveCount(0)
      }
    })
  }
}
