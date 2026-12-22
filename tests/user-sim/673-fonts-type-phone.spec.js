import { test, expect } from './base.js'
import { go } from './helpers.js'

// Fonts and type on a phone: each test is one job a thumb has to finish.
test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, serviceWorkers: 'block' })

async function openHeading(page) {
  await go(page, '/create/font-pair')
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
  await go(page, '/create/type-scale')
  const trigger = page.locator('.tsc-dock-ratio:visible').first()
  await trigger.click()
  await expect(page.locator('label[for="tsc-ratio"]')).toHaveText(/mobile ratio/i)
  const view = page.locator('.tsc-view').first()
  const before = await view.innerText()
  await page.getByRole('button', { name: 'Next ratio' }).click()
  await expect(trigger).toContainText('1.25')
  await expect.poll(() => view.innerText()).not.toBe(before)
  // Base works on the same width. BREAK: give the Base slider `base` and `changeBase` whatever is shown.
  await expect(page.locator('label[for="tsc-base"]')).toHaveText(/mobile base/i)
  const smaller = await view.innerText()
  await page.locator('#tsc-base + .snapv-value').click()
  await page.locator('.tsc-scale-term--base .snapv-input').fill('12')
  await page.keyboard.press('Enter')
  await expect.poll(() => view.innerText()).not.toBe(smaller)
  await page.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: /^Desktop/ }).click()
  await expect(trigger).toContainText('1.618')
  await trigger.click()
  await expect(page.locator('#tsc-base + .snapv-value')).toHaveText('15 px')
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
  await go(page, '/create/font-gallery')
  const fail = page.locator('.fg-card-fail').first()
  await expect(fail).toBeVisible({ timeout: 30000 })
  const retry = fail.getByRole('button', { name: /retry/i })
  await expect(retry).toBeVisible()
  // BREAK: give `.fg-card-fail` `top: 4px` instead of a bottom.
  const clear = await fail.evaluate((el) => {
    const card = el.closest('.fg-card')
    const a = el.getBoundingClientRect()
    return ['.fg-card-name', '.fg-card-copy', '.fg-card-compare'].filter((q) => {
      const b = card.querySelector(q)?.getBoundingClientRect()
      return b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
    })
  })
  expect(clear, 'the message covers nothing else on the card').toEqual([])
})

// BREAK: drop the `specimens.get(family)` loop from retry() in useFaceStatus.js.
test('Retry brings a failed family back and keeps keyboard focus on its card', async ({ page, context }) => {
  let blocked = true
  await context.route(/fonts\.gstatic\.com/, (route) => (blocked
    ? route.abort()
    : route.fulfill({ path: 'public/fonts/caveat-latin.woff2', contentType: 'font/woff2', headers: { 'access-control-allow-origin': '*' } })))
  await go(page, '/create/font-gallery')
  const card = page.locator('.fg-card').filter({ has: page.locator('.fg-card-fail') }).first()
  await expect(card).toBeVisible({ timeout: 30000 })
  const name = await card.locator('.fg-card-fail button').getAttribute('aria-label')
  const retry = page.getByRole('button', { name })
  blocked = false
  await retry.focus()
  await page.keyboard.press('Enter')
  await expect(retry).toHaveCount(0)
  expect(await page.evaluate(() => !!document.activeElement?.closest('.fg-card'))).toBe(true)
  await page.waitForTimeout(3000)
  await expect(retry).toHaveCount(0)
})

test('a phone on its side can still choose a category in the font browser', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 })
  await openHeading(page)
  await page.getByRole('button', { name: /browse heading/i }).click()
  await expect(page.locator('.fbd-toolbar .lbry-toolbar-quick button').first()).toBeVisible()
})

// BREAK: remove `position: sticky` from `.fg-bar2--phone`.
test('the gallery search is still in reach after a long scroll', async ({ page }) => {
  await go(page, '/create/font-gallery')
  await page.locator('.fg-card').nth(10).waitFor()
  await page.evaluate(() => window.scrollTo(0, 2000))
  await expect(page.locator('.fg-search input').locator('visible=true').first()).toBeInViewport()
})

for (const width of [360, 375, 390]) {
  // BREAK: put `.tsc-ratio-t` back on one line with its value.
  test(`every ratio name is whole at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 664 })
    await go(page, '/create/type-scale')
    await page.locator('.tsc-dock-ratio:visible').first().click()
    const cut = new Set()
    for (let i = 0; i < 12; i++) {
      for (const q of ['.tsc-ratio-t b', '.tsc-dock-ratio b']) {
        const name = await page.locator(`${q}:visible`).first().evaluate((el) => (el.scrollWidth > el.clientWidth ? el.textContent : ''))
        if (name) cut.add(`${q} ${name}`)
      }
      const next = page.getByRole('button', { name: 'Next ratio' })
      if (!(await next.isEnabled())) break
      await next.click()
    }
    expect([...cut]).toEqual([])
  })
}

// BREAK: give `.fg-bar2--phone` `z-index: 200`.
test('the pinned gallery search stays under every sheet and menu', async ({ page }) => {
  await go(page, '/create/font-gallery')
  await page.locator('.fg-card').nth(10).waitFor()
  await page.evaluate(() => window.scrollTo(0, 600))
  const openers = page.locator('.fg-page  [aria-haspopup]:not([aria-disabled="true"]):visible, .pnav [aria-haspopup]:not([aria-disabled="true"]):visible, .pnav-tabs [aria-haspopup]:not([aria-disabled="true"]):visible')
  const count = await openers.count()
  expect(count).toBeGreaterThan(0)
  for (let i = 0; i < count; i++) {
    const opener = openers.nth(i)
    const name = await opener.evaluate((el) => el.getAttribute('aria-label') || el.textContent.trim())
    await opener.click()
    const panel = page.locator('[role="dialog"]:visible, [role="menu"]:visible, [role="listbox"]:visible').last()
    await expect(panel, name).toBeVisible()
    await page.waitForTimeout(400)
    const covered = await panel.evaluate((el) => {
      const a = document.querySelector('.fg-bar2').getBoundingClientRect()
      const b = el.getBoundingClientRect()
      const x0 = Math.max(a.left, b.left, 0), x1 = Math.min(a.right, b.right, innerWidth)
      const y0 = Math.max(a.top, b.top, 0), y1 = Math.min(a.bottom, b.bottom, innerHeight)
      if (x1 - x0 < 2 || y1 - y0 < 2) return false
      return !!document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2)?.closest('.fg-bar2')
    })
    expect(covered, `${name} opens above the search bar`).toBe(false)
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
  }
})

// BREAK: drop the `scrollIntoView` from the list effect in FontGallery.jsx.
for (const [what, act] of [
  ['a search', (page) => page.locator('.fg-search input').locator('visible=true').first().fill('a')],
  ['a category', (page) => page.locator('.fg-chip').nth(1).click()],
  // BREAK: drop `sheetOpen` from that effect.
  ['a sort in the Filters sheet', async (page) => {
    await page.locator('.fg-filt').locator('visible=true').first().click()
    await page.locator('.fg-sheet').getByRole('button', { name: 'A to Z' }).click()
    await page.locator('.fg-sheet-x').click()
    await expect(page.locator('.fg-sheet')).toHaveCount(0)
  }],
  ['a sort in the Filters sheet, closed with Back,', async (page) => {
    await page.locator('.fg-filt').locator('visible=true').first().click()
    await page.locator('.fg-sheet').getByRole('button', { name: 'A to Z' }).click()
    await page.goBack()
    await expect(page.locator('.fg-sheet')).toHaveCount(0)
    await expect(page).toHaveURL(/font-gallery/)
  }],
]) {
  test(`${what} made far down the gallery starts at its first result`, async ({ page }) => {
    await go(page, '/create/font-gallery')
    await page.locator('.fg-card').nth(10).waitFor()
    await page.evaluate(() => window.scrollTo({ top: 2400, behavior: 'instant' }))
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(2000)
    const before = await page.locator('.fg-count').textContent()
    await act(page)
    await expect(page.locator('.fg-count')).not.toHaveText(before)
    await expect.poll(() => page.evaluate(() => {
      const bar = document.querySelector('.fg-bar2--phone').getBoundingClientRect()
      const card = document.querySelector('.fg-card').getBoundingClientRect()
      return card.top >= bar.bottom && card.bottom < window.innerHeight
    })).toBe(true)
  })
}

// BREAK: remove the `.fpr-sheet .fpr-fam-fail` row in font-pair-board.css.
for (const width of [360, 390]) {
  test(`a font that did not load keeps its message inside the sheet at ${width}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 664 })
    await context.route(/fonts\.gstatic\.com/, (route) => route.abort())
    await openHeading(page)
    await page.getByRole('button', { name: /browse heading/i }).click()
    await page.locator('.fbd-dialog input').first().fill('Plus Jakarta')
    await page.locator('.fbd-tile[aria-label^="Use Plus Jakarta Sans"]').click()
    const fail = page.locator('.fpr-sheet .fpr-fam-fail')
    await expect(fail).toBeVisible({ timeout: 30000 })
    const box = await fail.evaluate((el) => {
      const sheet = el.closest('.fpr-sheet')
      return { right: el.querySelector('button').getBoundingClientRect().right, height: el.getBoundingClientRect().height, sideways: sheet.scrollWidth - sheet.clientWidth }
    })
    expect(box.right).toBeLessThanOrEqual(width)
    expect(box.height).toBeLessThanOrEqual(52)
    expect(box.sideways).toBe(0)
  })
}
