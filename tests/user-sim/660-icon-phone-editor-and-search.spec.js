// /create/icons on a phone: the editor's settings keep their room as the screen
// gets taller, every setting tab and export size is on screen, a result shows
// above the keyboard, the result line counts the sets drawn, and late results
// leave a hand-scrolled page alone.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 699 } })

const openEditor = async (page) => {
  await go(page, '/create/icons')
  await page.locator('.ig .ic[data-ic^="lucide|"]').first().click()
  await expect(page.locator('.ied-scroll')).toBeVisible()
  await page.waitForTimeout(600)
}
const settings = (page) => page.locator('.ied-scroll').evaluate((el) => el.getBoundingClientRect().height)

test('the settings are never shorter on a taller phone than at 699 high', async ({ page }) => {
  watch(page, 'someone editing an icon on a phone')
  await openEditor(page)
  const base = await settings(page)
  for (const height of [700, 755, 807, 844, 875]) {
    await page.setViewportSize({ width: 390, height })
    await expect.poll(() => settings(page), `at ${height}`).toBeGreaterThanOrEqual(base - 1)
  }
})

test('every setting tab and export size is inside the screen', async ({ page }) => {
  watch(page, 'someone on a narrow phone')
  await page.setViewportSize({ width: 360, height: 780 })
  await openEditor(page)
  const outside = await page.locator('.ied-jb, .ied-cell-s').evaluateAll((els) => els.filter((e) => {
    const r = e.getBoundingClientRect()
    return r.left < 0 || r.right > innerWidth || e.scrollWidth > e.clientWidth + 1
  }).map((e) => e.textContent))
  expect(outside).toEqual([])
})

test('a result shows while typing on a short screen, and the line counts its sets', async ({ page }) => {
  watch(page, 'someone searching with the keyboard up')
  await page.setViewportSize({ width: 390, height: 340 })
  await go(page, '/create/icons')
  await page.getByRole('searchbox', { name: 'Search icons' }).click()
  await page.keyboard.type('arrow')
  const first = page.locator('.ig .ic:not(.ig-skel)').first()
  await expect(first).toBeInViewport()
  const sets = await page.locator('.ig .ic[data-ic]').evaluateAll((els) => new Set(els.map((e) => e.dataset.ic.split('|')[0])).size)
  await expect(page.getByText(new RegExp(`from ${sets} sets?\\.`))).toBeAttached()
})

test('results that arrive late do not move a page scrolled by hand', async ({ page }) => {
  watch(page, 'someone scrolling while a slow search loads')
  await page.route('https://api.iconify.design/search**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 4000))
    await route.fallback()
  })
  await go(page, '/create/icons')
  await expect(page.locator('.ig .ic:not(.ig-skel)').nth(40)).toBeAttached()
  await page.evaluate(() => window.scrollTo(0, 900))
  await page.getByRole('searchbox', { name: 'Search icons' }).evaluate((el) => el.focus({ preventScroll: true }))
  await page.keyboard.type('arrow')
  await page.waitForTimeout(1500)
  const moved = await page.evaluate(() => {
    window.dispatchEvent(new Event('touchmove'))
    window.scrollBy(0, 500)
    return window.scrollY
  })
  await page.waitForTimeout(6000)
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(moved - 3)
})
