// On phones the sales pages' header (PillNav, the same bar as every page) spans the viewport edge to edge with no horizontal scroll: the logo and the last control sit inside matching gutters, and the controls keep 44px targets on a touch screen. Both themes, at 360, 390 and 430, on /home, /plans and /mobile.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

for (const theme of ['light', 'dark']) {
  for (const width of [360, 390, 430]) {
    test(`${width}px ${theme}: the bar spans the width and its controls sit inside the gutters`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: theme, hasTouch: true, isMobile: true })
      await context.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* private mode */ } }, theme)
      const page = await context.newPage()
      watch(page, `a phone visitor on the sales pages (${width}px, ${theme})`)
      for (const route of ['/home', '/plans', '/mobile']) {
        await go(page, route)
        const bar = page.locator('nav.pnav')
        await expect(bar).toBeVisible()
        const m = await page.evaluate(() => {
          const r = document.querySelector('nav.pnav').getBoundingClientRect()
          const hit = (el) => {
            const b = el.getBoundingClientRect()
            const after = getComputedStyle(el, '::after')
            const w = after.content !== 'none' ? Math.max(b.width, parseFloat(after.width) || 0) : b.width
            const h = after.content !== 'none' ? Math.max(b.height, parseFloat(after.height) || 0) : b.height
            return { cls: String(el.className), hitW: w, hitH: h }
          }
          const targets = [...document.querySelectorAll('nav.pnav .pnav-find, nav.pnav .pnav-mobile')]
            .filter((el) => el.getBoundingClientRect().width > 0).map(hit)
          const mark = document.querySelector('nav.pnav .pnav-logo').getBoundingClientRect()
          // The rightmost drawn control: the menu button where the bar draws one, else the last of the bar's own actions (the phone bottom bar carries the menu).
          const last = [...document.querySelectorAll('nav.pnav .pnav-actions > *')].map((el) => el.getBoundingClientRect()).filter((b) => b.width > 0).sort((a, b) => b.right - a.right)[0]
          return { left: r.left, right: window.innerWidth - r.right, markGutter: mark.left, lastGutter: window.innerWidth - last.right, overflow: document.documentElement.scrollWidth - window.innerWidth, targets }
        })
        expect([Math.round(m.left), Math.round(m.right)], `${route}: the bar spans the viewport`).toEqual([0, 0])
        expect(m.markGutter, `${route}: the logo's left gutter`).toBeGreaterThanOrEqual(12)
        expect(m.lastGutter, `${route}: the menu button's right gutter`).toBeGreaterThanOrEqual(12)
        expect(Math.abs(m.markGutter - m.lastGutter), `${route}: the gutters do not match`).toBeLessThanOrEqual(4)
        expect(m.overflow, `${route}: horizontal scroll`).toBeLessThanOrEqual(0)
        expect(m.targets.length, `${route}: no nav controls measured`).toBeGreaterThanOrEqual(1)
        for (const t of m.targets) {
          expect(Math.min(t.hitW, t.hitH), `${route}: ${t.cls} target`).toBeGreaterThanOrEqual(44)
        }
      }
      await context.close()
    })
  }
}
