// THE PHONE'S TWO BARS WITH VERY LARGE TEXT: every tab name keeps one line, the initials stay inside their disc and
// Export stays in the middle of the bar.
//
// MUTATION: in PhoneTabBar.jsx drop useLayoutEffect(fitNames): the tabs run past the screen at 320. In nav-bar.css put
// height:32px back on .pnav-av: the initials line goes red. Drop max-height on .pnav-export-wrap: the Export line does.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

for (const width of [320, 360, 390]) {
  test(`one line per tab, whole initials and a centred Export at 200% text, ${width}`, async ({ page }) => {
    watch(page, 'someone with very large text on a small phone')
    await page.setViewportSize({ width, height: 600 })
    await signIn(page, { plan: 'free', projects: 1 })
    await go(page, '/learn')
    await expect(page.locator('.pnav-tab')).toHaveCount(4)
    const tabs = () => page.locator('.pnav-tab>span').evaluateAll((names) => names.map((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      const box = range.getBoundingClientRect()
      return { lines: new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size, left: box.left, right: box.right, size: parseFloat(getComputedStyle(el).fontSize) }
    }))
    expect((await tabs()).map((t) => t.size), 'normal text is left alone').toEqual([12, 12, 12, 12])
    await page.addStyleTag({ content: 'html{font-size:200%!important}.pnav-tab,.pnav-av{font-size:24px!important}.pnav-act{font-size:28px!important}' })
    await expect.poll(async () => {
      const names = await tabs()
      return names.every((t, i) => t.lines === 1 && t.left >= 0 && t.right <= width && (i === 0 || t.left - names[i - 1].right >= 4))
    }, 'one line each, apart, on the screen').toBe(true)
    expect(Math.min(...(await tabs()).map((t) => t.size)), 'still far larger than normal').toBeGreaterThanOrEqual(18)
    const disc = await page.locator('span.pnav-avatar').first().evaluate((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      const text = range.getBoundingClientRect().width
      const box = el.getBoundingClientRect()
      return { across: Math.min(box.width, box.height), corner: Math.hypot(text, 0.7 * parseFloat(getComputedStyle(el).fontSize)) }
    })
    expect(disc.across, 'the letters fit the circle, corners too').toBeGreaterThanOrEqual(disc.corner)
    const off = await page.locator('.pnav-export').evaluate((el) => {
      const bar = document.querySelector('.pnav').getBoundingClientRect()
      const box = el.getBoundingClientRect()
      return Math.abs((box.top + box.bottom) / 2 - (bar.top + bar.bottom) / 2)
    })
    expect(off, 'Export in the middle').toBeLessThanOrEqual(1)
  })
}
