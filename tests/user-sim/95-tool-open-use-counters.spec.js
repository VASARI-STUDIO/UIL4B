// A live Create tool is counted once when it is opened, and once more when
// something is first done in it. The two figures are kept apart: arriving is
// traffic, a pointer or key press inside the tool is use.
//
// Read from the design-analytics blob the trackers write in this browser, so it
// sees the counts the page itself produced.
import { test, expect } from './base.js'
import { go } from './helpers.js'
import { openGradient, showTab } from './gradient-controls.js'

const counts = (page) => page.evaluate(() => {
  const blob = JSON.parse(localStorage.getItem('vs-design-analytics') || '{}')
  return { opens: blob.toolOpens || {}, used: blob.toolUsage || {} }
})

test('opening a tool counts one open and no use; the first press counts one use', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await openGradient(page)
  await expect.poll(async () => (await counts(page)).opens.gradient).toBe(1)
  expect((await counts(page)).used.gradient, 'arriving is not using').toBeUndefined()

  // The Copy CSS button under the code: the panel's foot from 768px, the sheet's Export tab below it.
  await showTab(page, 'Export')
  const copy = page.locator('.gu-panel-foot .gu-tl-btn--accent')
  await expect(copy).toBeVisible()
  await copy.click()
  await expect.poll(async () => (await counts(page)).used.gradient).toBe(1)

  await copy.click()
  await page.waitForTimeout(300)
  const after = await counts(page)
  expect(after.used.gradient, 'one use per open, not per press').toBe(1)
  expect(after.opens.gradient, 'pressing inside is not another open').toBe(1)
})

test('opening the same tool again is a second open', async ({ page }) => {
  await openGradient(page)
  await expect.poll(async () => (await counts(page)).opens.gradient).toBe(1)
  await go(page, '/create/gradient')
  await expect.poll(async () => (await counts(page)).opens.gradient).toBe(2)
})

test('on a phone the first press of Copy CSS on the Export tab counts one use', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const page = await ctx.newPage()
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openGradient(page)
  await expect.poll(async () => (await counts(page)).opens.gradient).toBe(1)
  expect((await counts(page)).used.gradient, 'arriving is not using').toBeUndefined()

  // On a phone the Copy CSS button is on the sheet's Export tab.
  await showTab(page, 'Export')
  const dockButton = page.locator('.gu-panel-foot .gu-tl-btn--accent')
  await expect(dockButton, 'the primary is on the sheet\'s Export tab on a phone').toBeVisible()
  await dockButton.tap()
  await expect.poll(async () => (await counts(page)).used.gradient).toBe(1)
  await ctx.close()
})
