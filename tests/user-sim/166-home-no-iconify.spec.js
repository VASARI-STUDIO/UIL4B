// THE HOMEPAGE ASKS ICONIFY FOR NOTHING. Its icon frame opens on a starting set held as data (its own
// chunk), so loading `/` and scrolling the whole page sends no request to api.iconify.design, and the
// frame still draws its icons. Also pins the hero's reassurance line and the exports heading.
import { test, expect } from './base.js'
import { go } from './helpers.js'
import { ICONIFY_HOSTS } from './iconify-stub.js'

test('/ makes no request to an Iconify host, scrolled to the bottom', async ({ page }) => {
  const seen = []
  // Every Iconify host, including its mirrors; the stub in base.js answers them in tests, so a
  // request still shows here even though it never reaches the network.
  page.on('request', (r) => { const host = new URL(r.url()).host; if (ICONIFY_HOSTS.includes(host)) seen.push(r.url()) })
  await go(page, '/')
  const h = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y <= h; y += 500) {
    await page.evaluate((top) => window.scrollTo(0, top), y)
    await page.waitForTimeout(150)
  }
  await page.waitForTimeout(800)
  // The icon frame has drawn real glyphs from the held data.
  await expect(page.locator('.ht-ic-grid svg, [class*="ht-ic"] svg').first()).toBeAttached()
  expect(seen, `Iconify was asked: ${seen.join(', ')}`).toEqual([])
})

test('hero says it is free to start, and the exports heading reads as decided', async ({ page }) => {
  await go(page, '/')
  const note = page.locator('.hh-note')
  await expect(note).toHaveText('Free to start. No account needed.')
  expect(await note.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(12)
  // The exports section loads as it nears the viewport, so scroll down to it first.
  const h = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y <= h; y += 600) {
    await page.evaluate((top) => window.scrollTo(0, top), y)
    if (await page.locator('#exports-h').count()) break
    await page.waitForTimeout(150)
  }
  await expect(page.locator('#exports-h')).toHaveText('For all your design tasks')
  await expect(page.locator('.sp-grain')).toHaveCount(0)
})
