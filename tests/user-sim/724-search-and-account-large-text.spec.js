// SEARCH, THE SHEET'S TABS AND THE ACCOUNT SHEET WITH TEXT AT DOUBLE SIZE, and one menu per word.
//
// MUTATION: drop `min-width: 0` from .cp-input or the wrap from .cp-item in v3-palette.css, give
// .mx-sh-head a fixed height, or drop the requestOpen(null) in onTriggerKeyDown: its test goes red.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const double = (root) => root.evaluate((el) => {
  const sizes = [el, ...el.querySelectorAll('*')].map((node) => {
    const style = getComputedStyle(node)
    return [node, parseFloat(style.fontSize), parseFloat(style.lineHeight) / parseFloat(style.fontSize)]
  })
  for (const [node, size, ratio] of sizes) { node.style.fontSize = `${size * 2}px`; if (ratio) node.style.lineHeight = ratio }
})
const outside = (all) => all.evaluateAll((els) => els.filter((el) => el.offsetWidth).flatMap((el) => {
  const box = el.getBoundingClientRect()
  return box.left < 0 || box.right > innerWidth + 0.5 || el.scrollWidth > el.clientWidth + 1 ? [`"${el.getAttribute('aria-label') || el.textContent}" ${Math.round(box.left)} to ${Math.round(box.right)}, needs ${el.scrollWidth} of ${el.clientWidth}`] : []
}))
const settled = (el) => el.evaluate((node) => Promise.all(node.getAnimations().map((move) => move.finished)))

test.describe('on a phone', () => {
  test.use({ hasTouch: true, isMobile: true })

  for (const width of [320, 360, 390]) {
    test(`search at ${width}: Close stays on screen and no name is cut`, async ({ page }) => {
      watch(page, 'someone who reads with large text')
      await page.setViewportSize({ width, height: 664 })
      await go(page, '/learn')
      await page.locator('.pnav-find').first().click()
      const search = page.getByRole('dialog', { name: /Search/ })
      await expect(search.locator('.cp-item').first()).toBeVisible()
      await search.locator('.cp-input').fill('colour')
      await expect(search.locator('.cp-item').nth(3)).toBeVisible()
      await double(search)
      expect(await outside(search.locator('.cp-kbd, .cp-item-label, .cp-item'))).toEqual([])
      await search.getByRole('button', { name: 'Close' }).click()
      await expect(search).toHaveCount(0)
    })

    test(`the sheet's tabs and the account sheet at ${width}`, async ({ page }) => {
      watch(page, 'someone who reads with large text')
      await page.setViewportSize({ width, height: 664 })
      await signIn(page, { plan: 'free', projects: 1 })
      await go(page, '/learn')
      await page.locator('.pnav-tab', { hasText: 'Tools' }).click()
      const sheet = page.locator('.mx-sheet:not([data-closing])')
      await settled(sheet)
      await double(sheet)
      expect(await outside(sheet.locator('.pnav-acc-trigger, .mx-close'))).toEqual([])
      await sheet.getByRole('button', { name: 'Discover', exact: true }).click()
      // MUTATION: drop the narrow rule for .mx-nm in menu-stage.css: "Community" breaks in two at 320.
      const lines = await sheet.locator('.mx-nm', { hasText: 'Community' }).first().evaluate((el) => { el.style.fontSize = '28px'; const words = document.createRange(); words.selectNodeContents(el); return words.getClientRects().length })
      // The label is fitted to the site's own font. A build without that licensed file draws a wider stand-in, so the width is only judged where the font arrived.
      const ownFont = await page.evaluate(() => [...document.fonts].some((f) => f.family.replace(/"/g, '') === 'Switzer' && f.status === 'loaded'))
      if (ownFont) expect(lines, 'Community is on one line').toBe(1)
      else test.info().annotations.push({ type: 'not judged', description: 'Community on one line: the licensed font is not in this build' })
      const cross = await sheet.locator('.mx-close').boundingBox()
      for (const tab of await sheet.locator('.pnav-acc-trigger').all()) {
        const box = await tab.boundingBox()
        const apart = box.x + box.width <= cross.x || cross.y >= box.y + box.height
        expect(apart, `"${await tab.textContent()}" is clear of the cross`).toBe(true)
      }
      await sheet.locator('.mx-close').click()

      await page.locator('.pnav-tab', { hasText: 'You' }).click()
      const account = page.locator('.mx-sheet--account:not([data-closing])')
      await settled(account)
      await double(account)
      const [head, title] = await Promise.all([account.locator('.mx-sh-head').boundingBox(), account.locator('.mx-sh-head h2').boundingBox()])
      expect(title.y, 'the whole title is inside its bar').toBeGreaterThanOrEqual(head.y)
      expect(title.y + title.height).toBeLessThanOrEqual(head.y + head.height)
      expect(await outside(account.locator('.theme-seg-btn, .mx-sh-head h2'))).toEqual([])
    })
  }

  test('signed out at 400: the foot of the Tools sheet is one row', async ({ page }) => {
    watch(page, 'a visitor on a 400px phone')
    await page.setViewportSize({ width: 400, height: 664 })
    await go(page, '/learn')
    await page.locator('.pnav-tab', { hasText: 'Tools' }).click()
    await settled(page.locator('.mx-sheet'))
    const rows = await page.locator('.mx-sh-foot > *').evaluateAll((els) => new Set(els.map((el) => { const box = el.getBoundingClientRect(); return Math.round(box.top + box.height / 2) })).size)
    expect(rows).toBe(1)
  })
})

test('Right on an open menu moves to the next word and closes the one left behind', async ({ page }) => {
  watch(page, 'someone using the keyboard')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/learn')
  await page.locator('.pnav-dest-arrow[aria-label="Tools menu"]').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#pnav-mega[data-menu="create"]')).toBeVisible()
  // Back to the word, with its menu still open.
  await page.locator('.pnav-dest-arrow[aria-label="Tools menu"]').focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.pnav-dest-arrow[aria-label="Discover menu"]')).toBeFocused()
  await expect(page.locator('#pnav-mega')).toHaveCount(0)
  await page.keyboard.press('Enter')
  await expect(page.locator('#pnav-mega[data-menu="discover"]')).toBeVisible()
})
