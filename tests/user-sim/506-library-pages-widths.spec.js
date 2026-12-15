// SPEC 506: THE LIBRARY PAGES HOLD THEIR LAYOUT AT 320, 390, 768 AND 1440.
//
// After the library masthead/toolbar band, the one-size Discover tiles, the Icon Groups fixed grid,
// the Discover corner copy buttons and the keyboard-only "C" hint:
//   - no horizontal overflow on Palette, Gradient, Icons, Icon Groups and Discover;
//   - at 390 the first item starts above the fold;
//   - the Discover corner copy buttons are at least 24px square;
//   - Discover tiles are all one size (no lead tile) and leave no empty grid cell (the cells of a grid row are all taken);
//   - the Icons "C" hint shows on keyboard focus only, never on mouse hover.
//
// MUTATIONS (each should turn the named test red):
//   - `.srf-td-copy` min size 32px -> 16px: "corner copy buttons are 24px" fails;
//   - `.ic-copy-key{display:block}` always on: "C hint ... not on hover" fails;
//   - `.vpt--feature{grid-column:span 2}` restored: "all tiles one size" fails;
//   - Icon Groups cards back to auto-fill: the 2/4 column assertion fails at 768 or 1440.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const WIDTHS = [320, 390, 768, 1440]
const ROUTES = [
  ['Palette Library', '/discover/palettes'],
  ['Gradient Library', '/discover/gradients'],
  ['Icon Library', '/create/icons'],
  ['Icon Groups', '/create/icons/groups'],
  ['Discover', '/discover'],
]

const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

// Cells of one grid: the sum of each child's column span must fill whole rows.
// Reads the computed track count and each child's computed span.
const cellsLeftOver = (page, sel) => page.evaluate((s) => {
  const grid = document.querySelector(s)
  if (!grid) return null
  const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length
  // Palette and gradient grids are an inner column wrapper with display:grid
  const items = [...grid.children].filter((c) => getComputedStyle(c).display !== 'none')
  const area = items.reduce((n, c) => {
    const cs = getComputedStyle(c)
    const cspan = Math.min(cols, Number((cs.gridColumnEnd.match(/span (\d+)/) || [])[1] || 1))
    const rspan = Number((cs.gridRowEnd.match(/span (\d+)/) || [])[1] || 1)
    return n + cspan * rspan
  }, 0)
  return { cols, items: items.length, area, spare: (cols - (area % cols)) % cols }
}, sel)

for (const w of WIDTHS) {
  test.describe(`at ${w}px`, () => {
    test.use({ viewport: { width: w, height: 844 } })

    for (const [name, route] of ROUTES) {
      test(`${name}: no horizontal overflow`, async ({ page }) => {
        watch(page)
        await go(page, route)
        await expect(page.locator('main, #root').first()).toBeVisible()
        await page.waitForTimeout(400)
        expect(await overflow(page)).toBeLessThanOrEqual(0)
      })
    }

    test('Discover corner copy buttons are at least 24px', async ({ page }) => {
      watch(page)
      await go(page, '/discover')
      const buttons = page.locator('.srf-td-copy')
      await expect(buttons.first()).toBeVisible()
      const n = await buttons.count()
      expect(n).toBeGreaterThan(0)
      for (let i = 0; i < n; i += 1) {
        const b = await buttons.nth(i).boundingBox()
        expect(b.width, `copy button ${i} width`).toBeGreaterThanOrEqual(24)
        expect(b.height, `copy button ${i} height`).toBeGreaterThanOrEqual(24)
      }
    })

    test('Icon Groups: every card is one column wide and no row has an empty cell in any row above the last', async ({ page }) => {
      watch(page)
      await signIn(page, { plan: 'pro' })
      await go(page, '/create/icons/groups')
      await expect(page.locator('.igp-cards > li').first()).toBeVisible()
      await expect(page.locator('.igp-cards > li.igp-feature'), 'no card is the wide lead tile').toHaveCount(0)
      const r = await page.evaluate(() => {
        const grid = document.querySelector('.igp-cards')
        const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length
        const rows = new Map()
        for (const li of grid.children) {
          const b = li.getBoundingClientRect()
          const key = Math.round(b.top)
          rows.set(key, (rows.get(key) || 0) + b.width)
        }
        return { cols, width: Math.round(grid.getBoundingClientRect().width), rows: [...rows.entries()].sort((x, y) => x[0] - y[0]).map(([, v]) => Math.round(v)) }
      })
      expect(r.cols, 'a fixed 2 or 4 column grid').toBe(w >= 1024 ? 4 : 2)
      // Every row but the last is full: its cards plus the 14px gaps reach the grid's width.
      for (const rowWidth of r.rows.slice(0, -1)) {
        expect(rowWidth + 14 * (r.cols - 1), JSON.stringify(r)).toBeGreaterThanOrEqual(r.width - 2)
      }
    })

    for (const [name, route] of ROUTES.slice(0, 2)) {
      test(`${name}: all tiles one size, no empty cell`, async ({ page }) => {
        watch(page)
        await go(page, route)
        await expect(page.locator('.vpt-cols .vpt').first()).toBeVisible()
        // One size: batch K removed the lead span, so no tile is wider or taller than another (1px for rounding).
        const sizes = await page.$$eval('.vpt-cols .vpt', (els) => els.map((e) => { const b = e.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)] }))
        expect(sizes.length, 'at least a few tiles to compare').toBeGreaterThan(2)
        for (const [sw] of sizes) expect(Math.abs(sw - sizes[0][0]), `tile widths ${JSON.stringify(sizes.slice(0, 6))}`).toBeLessThanOrEqual(1)
        // Card heights can differ by a wrapped name, so the swatch media of the first row (the part the old lead span resized) is compared.
        const firstRow = await page.$$eval('.vpt-cols .vpt .vpt-media', (els) => { const t0 = els[0].getBoundingClientRect().top; return els.filter((e) => Math.abs(e.getBoundingClientRect().top - t0) < 2).map((e) => Math.round(e.getBoundingClientRect().height)) })
        expect(Math.max(...firstRow) - Math.min(...firstRow), `first-row heights ${JSON.stringify(firstRow)}`).toBeLessThanOrEqual(2)
        const r = await cellsLeftOver(page, '.vpt-cols')
        expect(r, 'the tile grid').not.toBeNull()
        expect(r.spare, JSON.stringify(r)).toBe(0)
      })
    }
  })
}

test.describe('first item above the fold at 390', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  for (const [name, route, item] of [
    ['Palette Library', '/discover/palettes', '.vpt-grid .vpt, .vpt'],
    ['Gradient Library', '/discover/gradients', '.vpt-grid .vpt, .vpt'],
    ['Icon Library', '/create/icons', '.ig .ic'],
    ['Icon Groups', '/create/icons/groups', '.igp-cards > li'],
    ['Discover', '/discover', '.srf-td > li'],
  ]) {
    test(`${name}: the first item starts above the fold`, async ({ page }) => {
      watch(page)
      await go(page, route)
      const first = page.locator(item).first()
      await expect(first).toBeVisible()
      // boundingBox() is null for the frame the grid swaps its items (seen once on CI, after toBeVisible had passed), so
      // it is polled: the locator resolves afresh each time and a missing box is retried, not thrown.
      await expect.poll(async () => (await first.boundingBox())?.y, { message: `${name}: the first item has no box above the fold` }).toBeLessThan(844)
    })
  }
})

test.describe('the C hint on an icon tile', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  test('shows on keyboard focus, not on mouse hover', async ({ page }) => {
    watch(page)
    await go(page, '/create/icons')
    const tile = page.locator('.ig .ic').first()
    await expect(tile).toBeVisible()
    const hint = tile.locator('.ic-copy-key')
    await tile.hover()
    await expect(hint).toBeHidden()
    await page.mouse.move(0, 0)
    // Keyboard focus: Tab until a tile has focus-visible.
    await page.locator('body').click({ position: { x: 5, y: 5 } })
    for (let i = 0; i < 80; i += 1) {
      await page.keyboard.press('Tab')
      if (await tile.evaluate((el) => el.matches(':focus-visible'))) break
    }
    expect(await tile.evaluate((el) => el.matches(':focus-visible'))).toBe(true)
    await expect(hint).toBeVisible()
    await expect(hint).toHaveText('C')
  })
})
