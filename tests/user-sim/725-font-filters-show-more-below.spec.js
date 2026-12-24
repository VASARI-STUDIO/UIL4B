// The Font Gallery's Filters sheet fades its last visible row while more options sit below it, and only then.
// Seen to fail: take `ref={scrollCue}` off .fg-sheet-body in FontGalleryFilters.jsx.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ hasTouch: true, isMobile: true })

for (const [width, height] of [[390, 664], [390, 600], [320, 600]]) {
  test(`${width}x${height}: a fade marks the options below, and leaves at the end`, async ({ page }) => {
    watch(page, 'someone narrowing the fonts on a phone')
    await page.setViewportSize({ width, height })
    await go(page, '/create/font-gallery')
    await page.getByRole('button', { name: /^Filters/ }).first().click()
    const body = page.locator('.fg-sheet-body')
    await expect(body).toBeVisible()
    const read = () => body.evaluate((el) => {
      const after = getComputedStyle(el, '::after')
      return { fade: after.content !== 'none' && after.backgroundImage !== 'none', left: Math.round(el.scrollHeight - el.scrollTop - el.clientHeight), height: el.scrollHeight }
    })
    const top = await read()
    expect(top.left, 'the options are taller than the sheet').toBeGreaterThan(4)
    expect(top.fade).toBe(true)

    // The last choice comes clear of the foot, and the fade goes without moving anything.
    const last = page.getByRole('group', { name: 'Specimen ground' }).getByRole('button', { name: 'Light' })
    await body.evaluate((el) => { el.scrollTop = el.scrollHeight })
    await expect.poll(async () => (await read()).fade).toBe(false)
    expect((await read()).height, 'the fade takes no room').toBe(top.height)
    await expect(last).toBeInViewport({ ratio: 1 })
    await last.click()
    await expect(last).toHaveAttribute('aria-pressed', 'true')
  })
}
