// Type tools at short and tall screens: the Font Gallery is a page of sensible
// length, Type Scale keeps its ladder clear of the bars and the dock, and Font
// Pair's export wraps and its sample text shows in full.
//
// MUTATIONS (each should turn the named test red):
//   gallery length set AUTO_PAGES in FontGallery.jsx to 100
//   type scale     give the Type Scale dialog stage (.tsd .ps-panes) a min-height taller than the screen: the dialog-fits test fails
//   pair export    set `.fpr-export` back to `overflow: auto; white-space: pre`
//   pair sample    put `white-space: nowrap; text-overflow: ellipsis` back on `.fpr-card-text`
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openTypeScalePreview, settleTypeScaleView } from './type-scale-view.js'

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
  // The page preview is a dialog now: its stage fits the screen and the page behind it never scrolls.
  // The ladder is the page itself; on a short screen it sits above the dock.
  for (const { width, height } of SIZES.filter((s) => s.width >= 768)) {
    test(`${width}x${height}: the preview dialog fits the screen and its first text is on screen`, async ({ page }) => {
      watch(page, 'someone opening the Type Scale preview')
      await page.setViewportSize({ width, height })
      await go(page, '/create/type-scale')
      await openTypeScalePreview(page)
      // A scene may fold a label away at this width (display:none), so the first text is the first one drawn.
      await expect(page.locator('.tsd .tsd-t:visible').first()).toBeVisible()
      const m = await page.evaluate(() => {
        const card = document.querySelector('.tsd-card').getBoundingClientRect()
        const stage = document.querySelector('.tsd .ps-panes').getBoundingClientRect()
        const first = [...document.querySelectorAll('.tsd .tsd-t')].find((e) => e.getClientRects().length).getBoundingClientRect()
        return { cardBottom: card.bottom, stageBottom: stage.bottom, stageTop: stage.top, firstTop: first.top, vh: innerHeight }
      })
      expect(m.cardBottom, 'the dialog ends inside the screen').toBeLessThanOrEqual(m.vh + 1)
      expect(m.stageBottom, 'the stage ends inside the screen').toBeLessThanOrEqual(m.vh + 1)
      expect(m.firstTop, 'the first text starts inside the stage').toBeGreaterThanOrEqual(m.stageTop - 1)
      expect(m.firstTop, 'the first text is on the screen').toBeLessThan(m.vh)
    })
    test(`${width}x${height}: the page does not scroll, with the dialog open or shut`, async ({ page }) => {
      watch(page, 'someone reading the Type Scale foot')
      await page.setViewportSize({ width, height })
      await go(page, '/create/type-scale')
      await settleTypeScaleView(page)
      const over = () => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
      expect(await over(), 'the page, dialog shut').toBeLessThanOrEqual(1)
      await openTypeScalePreview(page)
      expect(await over(), 'the page, dialog open').toBeLessThanOrEqual(1)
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

test.describe('Type Scale page never scrolls', () => {
  for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1024, 768], [1440, 900]]) {
    test(`${width}x${height}: the document is exactly the window tall`, async ({ page }) => {
      watch(page, 'someone opening the Type Scale tool')
      await page.setViewportSize({ width, height })
      await go(page, '/create/type-scale')
      await settleTypeScaleView(page)
      const m = await page.evaluate(() => ({ doc: document.documentElement.scrollHeight, win: innerHeight }))
      expect(m.doc, 'the page height is the window height, so nothing scrolls').toBe(m.win)
    })
  }
})
