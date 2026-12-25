// THE HOMEPAGE'S PAGE PICKER (#examples) FROM 768px UP, as a visitor uses it. Each test names the mutation that makes it fail.
import { test, expect } from './base.js'
import { go, homeSectionsLoaded, watch } from './helpers.js'
import { SHOWCASE_KINDS, SHOWCASE_SLOTS } from '../../src/components/home/showcaseImages.js'

const LABELS = SHOWCASE_KINDS.map((k) => k.label)

async function open(browser, { width = 1440, height = 900, reduced = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: reduced ? 'reduce' : 'no-preference' })
  const page = await ctx.newPage()
  watch(page, 'a visitor comparing the kits')
  await go(page, '/')
  await homeSectionsLoaded(page)
  await page.locator('.hsc-bar').scrollIntoViewIfNeeded()
  await expect(page.locator('.hsc-page img')).toHaveCount(SHOWCASE_SLOTS.length)
  return { ctx, page }
}
const tab = (page, name) => page.getByRole('tab', { name, exact: true })
const srcs = (page) => page.locator('.hsc-page img').evaluateAll((all) => all.map((i) => i.getAttribute('src')))
/** How far the filled pill is from the picked tab. */
const pillGap = (page) => page.evaluate(() => {
  const a = document.querySelector('.hsc-thumb').getBoundingClientRect()
  const b = document.querySelector('.hsc-tab[aria-selected="true"]').getBoundingClientRect()
  return Math.max(Math.abs(a.left - b.left), Math.abs(a.width - b.width), Math.abs(a.top - b.top), Math.abs(a.height - b.height))
})

for (const width of [1440, 768]) {
  test(`at ${width} a pick changes every page, slides the pill to it and moves nothing else`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width })
    const height = () => page.locator('#examples').evaluate((el) => el.offsetHeight)
    const tall = await height()
    const before = await srcs(page)
    await tab(page, 'Typography').click()
    await expect(tab(page, 'Typography')).toHaveAttribute('aria-selected', 'true')
    // Mutation: never clear `leaving` in HomeShowcase.jsx, and the old pages stay under the new.
    await expect(page.locator('.hsc-page img')).toHaveCount(SHOWCASE_SLOTS.length)
    await expect.poll(async () => (await srcs(page)).filter((s) => before.includes(s)).length).toBe(0)
    // Mutation: drop the effect that measures the picked tab.
    await expect.poll(() => pillGap(page)).toBeLessThanOrEqual(1)
    expect(await height()).toBe(tall)
    await ctx.close()
  })
}

test('the picker works from the keyboard: one Tab stop, arrows wrap, Home and End jump', async ({ browser }) => {
  const { ctx, page } = await open(browser)
  await tab(page, 'Colour').focus()
  // Mutation: tabIndex 0 on every tab.
  await expect(page.locator('.hsc-tab[tabindex="0"]')).toHaveCount(1)
  for (const [key, name] of [['End', LABELS.at(-1)], ['ArrowRight', LABELS[0]], ['ArrowLeft', LABELS.at(-1)], ['Home', LABELS[0]]]) {
    await page.keyboard.press(key)
    await expect(tab(page, name)).toBeFocused()
    await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true')
  }
  await ctx.close()
})

test('a page opens large, steps through its kit, and gives focus back', async ({ browser }) => {
  const { ctx, page } = await open(browser)
  const place = SHOWCASE_SLOTS[1]
  const tile = page.getByRole('button', { name: new RegExp(`Enlarge ${place.brand}`) })
  await tile.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText(`${place.brand}, ${place.business}, sample brand`)
  const at = LABELS.indexOf('Colour') + 1
  await expect(dialog).toContainText(`${at} of ${LABELS.length}`)
  // Mutation: drop initialFocus from ShowcaseViewer.jsx, and the ring goes round the whole viewer.
  await expect(dialog.getByRole('button', { name: 'Next page' })).toBeFocused()
  // Mutation: drop the arrow keys from ShowcaseViewer.jsx.
  await page.keyboard.press('ArrowRight')
  await expect(dialog).toContainText(`${at + 1} of ${LABELS.length}`)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(tile).toBeFocused()
  await ctx.close()
})

test('pages that have appeared stay when the window changes size', async ({ browser }) => {
  const { ctx, page } = await open(browser)
  const seen = () => page.locator('.hsc-row > li').evaluateAll((all) => Math.min(...all.map((el) => Number(getComputedStyle(el).opacity))))
  await page.locator('.hsc-row').first().scrollIntoViewIfNeeded()
  await expect.poll(seen).toBe(1)
  await page.setViewportSize({ width: 1100, height: 1600 })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.waitForTimeout(800)
  // Mutation: drop the `revealed` ref in HomeShowcase.jsx.
  await expect.poll(seen).toBe(1)
  await ctx.close()
})

test('with reduced motion the pill does not slide and the pages do not rise', async ({ browser }) => {
  const { ctx, page } = await open(browser, { reduced: true })
  // Mutation: drop .hsc-thumb from the reduced-motion rules in home-showcase.css.
  const time = await page.locator('.hsc-thumb').evaluate((el) => Math.max(...getComputedStyle(el).transitionDuration.split(',').map(parseFloat)))
  expect(time).toBeLessThan(0.01)
  await expect(page.locator('.hsc-row > li').first()).toHaveCSS('opacity', '1')
  await ctx.close()
})
