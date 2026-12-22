import { test, expect } from '@playwright/test'

// Fonts and type on a phone: each test is one job a thumb has to finish.
test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, serviceWorkers: 'block' })

async function openHeading(page) {
  await page.goto('/create/font-pair')
  await page.getByRole('button', { name: /heading/i }).locator('visible=true').first().click()
  await page.locator('.fpr-sheet').waitFor()
  await page.waitForTimeout(400)
}

const wholeTiles = (page) => page.evaluate(() => {
  const body = document.querySelector('.fbd-body').getBoundingClientRect()
  return [...document.querySelectorAll('.fbd-tile')].filter((tile) => {
    const r = tile.getBoundingClientRect()
    return r.top >= body.top - 1 && r.bottom <= Math.min(body.bottom, window.innerHeight) + 1
  }).length
})

// BREAK: in FontBrowseDialog.jsx drop the `data-short` toggle.
test('the font list still shows results with the keyboard up', async ({ page }) => {
  await openHeading(page)
  await page.getByRole('button', { name: /browse heading/i }).click()
  await page.locator('.fbd-toolbar input').fill('lo')
  await page.setViewportSize({ width: 390, height: 340 })
  await expect.poll(() => wholeTiles(page)).toBeGreaterThanOrEqual(2)
  await page.setViewportSize({ width: 390, height: 264 })
  await expect.poll(() => wholeTiles(page)).toBeGreaterThanOrEqual(1)
})

// BREAK: in TypeScale.jsx set `mobileShown` to false.
test('the ratio control changes the width being shown, and leaves desktop alone', async ({ page }) => {
  await page.goto('/create/type-scale')
  const trigger = page.locator('.tsc-dock-ratio:visible').first()
  await trigger.click()
  await expect(page.locator('label[for="tsc-ratio"]')).toHaveText(/mobile ratio/i)
  const view = page.locator('.tsc-view').first()
  const before = await view.innerText()
  await page.getByRole('button', { name: 'Next ratio' }).click()
  await expect(trigger).toContainText('1.25')
  await expect.poll(() => view.innerText()).not.toBe(before)
  await page.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: /^Desktop/ }).click()
  await expect(trigger).toContainText('1.618')
})

// BREAK: remove the `.fpr-sheet-layer` toast rule in font-pair.css.
for (const [width, height] of [[390, 664], [390, 600], [360, 560]]) {
  test(`the Undo notice leaves the sheet's Close clear at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await openHeading(page)
    await page.getByRole('button', { name: /browse heading/i }).click()
    await page.locator('.fbd-tile').nth(3).click()
    const toast = page.locator('.toast.show')
    await expect(toast).toBeVisible()
    await page.waitForTimeout(400)
    const t = await toast.boundingBox()
    const s = await page.locator('.fpr-sheet').boundingBox()
    expect(t.y + t.height).toBeLessThanOrEqual(s.y)
  })
}

// BREAK: remove `import '../../utils/sheetDrag'` from ToolLayout.jsx.
test('dragging the grip down closes the sheet; a short drag does not', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'touch input is sent over CDP')
  await openHeading(page)
  const cdp = await context.newCDPSession(page)
  const drag = async (distance) => {
    const grip = await page.locator('.fpr-sheet .tl-sheet-grab').boundingBox()
    const x = grip.x + grip.width / 2
    const y = grip.y + 2
    const send = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: at }] })
    await send('touchStart', y)
    for (let i = 1; i <= 8; i++) { await page.waitForTimeout(50); await send('touchMove', y + distance * i / 8) }
    await send('touchEnd')
    await page.waitForTimeout(400)
  }
  await drag(24)
  await expect(page.locator('.fpr-sheet')).toBeVisible()
  await drag(160)
  await expect(page.locator('.fpr-sheet')).toHaveCount(0)
})

// BREAK: in useFaceStatus.js settle every specimen as 'ready'.
test('a family whose file is blocked says so and offers Retry', async ({ page, context }) => {
  await context.route(/fonts\.gstatic\.com/, (route) => route.abort())
  await page.goto('/create/font-gallery')
  const fail = page.locator('.fg-card-fail').first()
  await expect(fail).toBeVisible({ timeout: 30000 })
  await expect(fail.getByRole('button', { name: /retry/i })).toBeVisible()
})

// BREAK: remove `position: sticky` from `.fg-bar2--phone`.
test('the gallery search is still in reach after a long scroll', async ({ page }) => {
  await page.goto('/create/font-gallery')
  await page.locator('.fg-card').nth(10).waitFor()
  await page.evaluate(() => window.scrollTo(0, 2000))
  await expect(page.locator('.fg-search input').locator('visible=true').first()).toBeInViewport()
})
