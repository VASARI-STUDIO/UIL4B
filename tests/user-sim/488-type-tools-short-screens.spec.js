// Type tools at short and tall screens: the Font Gallery is a page of sensible
// length, Type Scale keeps its ladder clear of the bars and the dock, and Font
// Pair has no nested scrollers and shows its sample text in full.
//
// MUTATIONS (each should turn the named test red):
//   gallery rows   restore `--fg-y: var(--s-7)` and `--fg-gap: var(--s-7)` in font-gallery.css
//   gallery length set AUTO_PAGES in FontGallery.jsx to 100
//   type scale     delete the short-screen block at the foot of type-scale.css
//   pair panel     give `.fpr-config` back `max-height: calc(100dvh - 200px); overflow-y: auto`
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
    test(`${width}x${height}: rows fit their content and the end of the page is near`, async ({ page }) => {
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
        row: document.querySelector('.fg-card').getBoundingClientRect().height,
        cards: document.querySelectorAll('.fg-card').length,
        total: document.documentElement.scrollHeight,
      }))
      const wide = width >= 768
      expect(m.row, 'a row is as tall as its content needs').toBeLessThanOrEqual(wide ? 200 : 140)
      expect(m.cards, 'scrolling alone stops after two pages of 24').toBe(48)
      expect(m.total / height, 'screens of scrolling to the end').toBeLessThanOrEqual(wide ? 14 : 11)
      await expect(page.getByRole('button', { name: /Show more families/ })).toBeVisible()
    })
  }
})

test.describe('Type Scale on a short screen', () => {
  for (const { width, height } of SIZES.filter((s) => s.width >= 768)) {
    test(`${width}x${height}: the first step is whole, above the dock`, async ({ page }) => {
      watch(page, 'someone opening Type Scale')
      await page.setViewportSize({ width, height })
      await go(page, '/create/type-scale')
      await expect(page.locator('.tsc-row').first()).toBeVisible()
      const m = await page.evaluate(() => {
        const dock = document.querySelector('.tsc-dock, .tl-dock')
        const row = document.querySelector('.tsc-row').getBoundingClientRect()
        const sw = document.querySelector('.tsc-width-bar')
        const vb = document.querySelector('.tsc-view-bar')
        return {
          rowTop: row.top,
          rowBottom: row.bottom,
          dockTop: dock ? dock.getBoundingClientRect().top : innerHeight,
          // The two bars share a row on a short screen.
          sameRow: sw && vb ? Math.abs(sw.getBoundingClientRect().top - vb.getBoundingClientRect().top) < 24 : null,
        }
      })
      expect(m.rowBottom, 'the first row ends above the dock').toBeLessThanOrEqual(m.dockTop)
      if (height < 800) {
        expect(m.rowTop, 'bars above the ladder are folded').toBeLessThanOrEqual(height * 0.34)
        expect(m.sameRow, 'switch and width segment share a row').toBe(true)
      }
    })
    test(`${width}x${height}: the last step clears the dock at the foot`, async ({ page }) => {
      watch(page, 'someone reading the Type Scale foot')
      await page.setViewportSize({ width, height })
      await go(page, '/create/type-scale')
      await expect(page.locator('.tsc-row').first()).toBeVisible()
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      const gap = await page.evaluate(() => {
        const dock = document.querySelector('.tsc-dock, .tl-dock')
        const rows = document.querySelectorAll('.tsc-row')
        return (dock ? dock.getBoundingClientRect().top : innerHeight) - rows[rows.length - 1].getBoundingClientRect().bottom
      })
      expect(gap).toBeGreaterThanOrEqual(0)
    })
  }
})

test.describe('Font Pair panel, export and sample text', () => {
  for (const { width, height } of SIZES.filter((s) => s.width >= 768)) {
    test(`${width}x${height}: no nested scroller; export wraps; sample text is whole`, async ({ page }) => {
      watch(page, 'someone reading Font Pair')
      await page.setViewportSize({ width, height })
      await go(page, '/create/font-pair')
      await expect(page.locator('.fpr-card-text').first()).toBeVisible()
      const m = await page.evaluate(() => {
        const scrollers = [...document.querySelectorAll('.fpr-config, .fpr-config *')]
          .filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1)
          .map((e) => e.className)
        const ex = document.querySelector('.fpr-export')
        const texts = [...document.querySelectorAll('.fpr-card-text')].map((e) => ({
          wraps: getComputedStyle(e).whiteSpace !== 'nowrap',
          cut: e.scrollWidth > e.clientWidth + 1 || getComputedStyle(e).textOverflow === 'ellipsis',
        }))
        return { scrollers, ex: ex && { x: ex.scrollWidth > ex.clientWidth + 1 }, texts }
      })
      expect(m.scrollers, 'the config panel holds no scroller').toEqual([])
      if (m.ex) expect(m.ex.x, 'the export block does not scroll sideways').toBe(false)
      expect(m.texts.length).toBeGreaterThan(0)
      for (const t of m.texts) {
        expect(t.wraps).toBe(true)
        expect(t.cut).toBe(false)
      }
    })
  }
})
