// Type tools at short and tall screens: the Font Gallery is a page of sensible
// length, Type Scale keeps its ladder clear of the bars and the dock, and Font
// Pair's export wraps and its sample text shows in full.
//
// MUTATIONS (each should turn the named test red):
//   gallery length set AUTO_PAGES in FontGallery.jsx to 100
//   type scale     give the Type Scale stage (.tpv-host) a min-height taller than the screen: the stage-above-dock and no-scroll tests fail
//   pair export    set `.fpr-export` back to `overflow: auto; white-space: pre`
//   pair sample    put `white-space: nowrap; text-overflow: ellipsis` back on `.fpr-card-text`
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const SIZES = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
]

const FONTS = Array.from({ length: 300 }, (_, i) => ({
  family: `Specimen ${i}`,
  category: ['serif', 'sans-serif', 'display'][i % 3],
  variants: [400, 700],
  subsets: ['latin'],
  popularity: i,
}))

test.describe('Font Gallery length', () => {
  for (const { width, height } of SIZES) {
    test(`${width}x${height}: scrolling stops after two pages and the end of the page is near`, async ({ page }) => {
      watch(page, 'someone scrolling the Font Gallery')
      await page.setViewportSize({ width, height })
      await page.route('**/api/fonts', (route) => route.fulfill({ json: { fonts: FONTS } }))
      await go(page, '/create/font-gallery')
      await expect(page.locator('.fg-card').first()).toBeVisible()
      // Scroll to the foot repeatedly: the old page kept loading more rows.
      for (let i = 0; i < 12; i++) {
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
        await page.waitForTimeout(150)
      }
      const m = await page.evaluate(() => ({
        cards: document.querySelectorAll('.fg-card').length,
        total: document.documentElement.scrollHeight,
      }))
      const wide = width >= 768
      expect(m.cards, 'scrolling alone stops after two pages of 24').toBe(48)
      expect(m.total / height, 'screens of scrolling to the end').toBeLessThanOrEqual(wide ? 19 : 11)
      await expect(page.getByRole('button', { name: /Show more families/ })).toBeVisible()
    })
  }
})

test.describe('Type Scale on a short screen', () => {
  // The tool is one preview stage that fits the screen above its dock; the page never scrolls. The
  // old per-step ladder is now the Scale view and is not what a short screen opens on.
  for (const { width, height } of SIZES.filter((s) => s.width >= 768)) {
    test(`${width}x${height}: the preview ends above the dock and its first text is on screen`, async ({ page }) => {
      watch(page, 'someone opening Type Scale')
      await page.setViewportSize({ width, height })
      await go(page, '/create/type-scale')
      await expect(page.locator('.tv-t').first()).toBeVisible()
      const m = await page.evaluate(() => {
        const dock = document.querySelector('.tsc-dock, .tl-dock')
        const stage = document.querySelector('.tpv-host .ps-panes').getBoundingClientRect()
        const first = document.querySelector('.tv-t').getBoundingClientRect()
        return { stageBottom: stage.bottom, stageTop: stage.top, dockTop: dock ? dock.getBoundingClientRect().top : innerHeight, firstTop: first.top, firstBottom: first.bottom }
      })
      expect(m.stageBottom, 'the stage ends above the dock').toBeLessThanOrEqual(m.dockTop + 1)
      expect(m.firstTop, 'the first text starts inside the stage').toBeGreaterThanOrEqual(m.stageTop - 1)
      expect(m.firstBottom, 'the first text ends above the dock').toBeLessThanOrEqual(m.dockTop)
    })
    test(`${width}x${height}: the page does not scroll, so nothing waits under the dock`, async ({ page }) => {
      watch(page, 'someone reading the Type Scale foot')
      await page.setViewportSize({ width, height })
      await go(page, '/create/type-scale')
      await expect(page.locator('.tv-t').first()).toBeVisible()
      const over = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
      expect(over).toBeLessThanOrEqual(1)
    })
  }
})

test.describe('Font Pair export and sample text', () => {
  for (const { width, height } of SIZES.filter((s) => s.width >= 768)) {
    test(`${width}x${height}: export wraps; sample text is whole`, async ({ page }) => {
      watch(page, 'someone reading Font Pair')
      await page.setViewportSize({ width, height })
      await go(page, '/create/font-pair')
      // Below 1024 the family cards are in the Body family sheet, opened from its dock pill.
      if (width < 1024) await page.locator('.fpr-dock .fpr-pill').nth(1).click()
      await expect(page.locator('.fpr-card-text').first()).toBeVisible()
      const m = await page.evaluate(() => {
        const ex = document.querySelector('.fpr-export')
        const texts = [...document.querySelectorAll('.fpr-card-text')].map((e) => ({
          wraps: getComputedStyle(e).whiteSpace !== 'nowrap',
          cut: e.scrollWidth > e.clientWidth + 1 || getComputedStyle(e).textOverflow === 'ellipsis',
        }))
        return { ex: ex && { x: ex.scrollWidth > ex.clientWidth + 1 }, texts }
      })
      if (m.ex) expect(m.ex.x, 'the export block does not scroll sideways').toBe(false)
      expect(m.texts.length).toBeGreaterThan(0)
      for (const t of m.texts) {
        expect(t.wraps).toBe(true)
        expect(t.cut).toBe(false)
      }
    })
  }
})
