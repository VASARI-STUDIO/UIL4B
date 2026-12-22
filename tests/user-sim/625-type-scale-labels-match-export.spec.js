// /create/type-scale on a phone: the size printed beside each step is the size
// the exported CSS resolves to at the selected preview width.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

// What each `font-size` value computes to in a window `width` pixels wide.
async function resolve(browser, values, width) {
  const context = await browser.newContext({ viewport: { width, height: 600 }, isMobile: false, hasTouch: false })
  const sheet = await context.newPage()
  await sheet.setContent(values.map((value) => `<p style="font-size:${value}">a</p>`).join(''))
  const sizes = await sheet.locator('p').evaluateAll((all) => all.map((p) => parseFloat(getComputedStyle(p).fontSize)))
  await context.close()
  return sizes
}

test('each label matches the copied CSS at the selected width', async ({ browser, page }) => {
  watch(page, 'someone checking phone, tablet and desktop sizes')
  await page.addInitScript(() => {
    window.__copied = []
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => { window.__copied.push(text) } } })
  })
  await go(page, '/create/type-scale')
  const rows = page.locator('button.tsc-row')
  await expect(rows).toHaveCount(5)

  for (const row of await rows.all()) await row.tap()
  const values = await page.evaluate(() => window.__copied.map((css) => /font-size: ([^;]+);/.exec(css)[1]))
  expect(values).toHaveLength(5)

  for (const [name, width] of [['Mobile', 375], ['Tablet', 768], ['Desktop', 1440]]) {
    await page.locator('#tsc-width').getByRole('button', { name }).tap()
    const want = await resolve(browser, values, width)
    await expect.poll(async () => {
      const labels = (await page.locator('.tsc-row-num').allTextContents()).map(parseFloat)
      return Math.max(...labels.map((label, i) => Math.abs(label - want[i])))
    }, { message: `${name} labels against the CSS at ${width}px` }).toBeLessThan(0.05)
    const range = await page.locator('.tsc-steps-line').textContent()
    const [low, high] = range.match(/[\d.]+(?=px)/g).map(Number)
    expect(Math.abs(low - want.at(-1)), `${name} range start`).toBeLessThan(0.05)
    expect(Math.abs(high - want[0]), `${name} range end`).toBeLessThan(0.05)
  }
})
