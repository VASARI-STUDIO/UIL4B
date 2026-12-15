// ICON CUSTOMISER: ONE ICON, MANY STYLES.
//
// Open an icon a pack draws in more than one style and the customiser opens with a Styles section: one
// tile per style, the open one marked, the rest one press from being the icon you edit and export. An icon
// with a single style shows no section at all (no control with nothing to choose). "Real size" redraws
// every tile at 16 and 24px.
//
//   1. Phosphor's arrow-right has Regular, Bold and Fill: three tiles, Regular marked, at 390 and 1440.
//   2. Pressing the Bold tile opens arrow-right-bold; its tile is now the marked one and the section stays.
//   3. Lucide draws one style, so its arrow-right opens with no Styles section.
//   4. Real size swaps each tile's 32px drawing for a 16px and a 24px one, and back.
//   5. The section fits the panel (no sideways scroll), tiles are 44px or taller, the labels are 12px or more.
//
// HOW TO SEE EACH FAIL (src/ unless named):
//   render the block whatever the tile count (`styleTiles.length > 1` -> `>= 0`)                                          -> item 3 fails
//   (resolveStyles' own rule, fewer than two tiles means none, is pinned by tests/unit/icon-styles.test.js)
//   drop the weight rules from styleCandidates (styleOf returns null for bold/fill)     -> items 1 and 2 fail
//   make a tile's onClick a no-op in StylesSection                                      -> item 2 fails
//   render [32] for both states of `real` in StylesSection                              -> item 4 fails
//   set .ied-sty-tile height to 40px in icon-editor.css                                 -> item 5 fails at 390
//
// Artwork and name lists are served from the Iconify fixture (tests/user-sim/iconify-stub.js).
import { test, expect } from './base.js'
import { go, pickIconPack, signIn, watch } from './helpers.js'

const SECTION = '#ied-sec-styles'
const TILE = '.ied-sty-tile'
const REAL = `${SECTION} .ied-sty-real`

async function openIcon(page, width, cell) {
  await page.setViewportSize({ width, height: 900 })
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/icons')
  await pickIconPack(page, cell.split('|')[0])
  await page.getByLabel('Search icons').first().fill('arrow-right')
  const target = page.locator(`.ic[data-ic="${cell}"]`)
  await expect(target).toBeVisible({ timeout: 20000 })
  await target.click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20000 })
}

for (const width of [390, 1440]) {
  test(`${width}: a multi-style icon lists each of its styles and the open one is marked`, async ({ page }) => {
    watch(page, `someone opening an icon with several styles at ${width}px`)
    await openIcon(page, width, 'ph|arrow-right|')
    const section = page.locator(SECTION)
    await expect(section).toBeVisible({ timeout: 20000 })
    await expect(section.getByText('Styles', { exact: true })).toBeVisible()
    const styles = await page.locator(TILE).evaluateAll((els) => els.map((el) => el.dataset.style))
    expect(styles, 'Regular, Bold and Fill, in that order').toEqual(['regular', 'bold', 'fill'])
    await expect(page.locator(`${TILE}[data-style="regular"]`)).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator(`${TILE}[data-style="bold"]`)).toHaveAttribute('aria-pressed', 'false')

    // The section fits the panel and each tile is a real target.
    const fit = await page.evaluate(({ section: sel, tile }) => {
      const s = document.querySelector(sel).getBoundingClientRect()
      const scroller = document.getElementById('ied-scroll')
      const tiles = [...document.querySelectorAll(tile)].map((t) => t.getBoundingClientRect())
      return {
        sideways: scroller.scrollWidth - scroller.clientWidth,
        right: Math.max(...tiles.map((t) => t.right)) - s.right,
        minHeight: Math.min(...tiles.map((t) => t.height)),
        labelPx: parseFloat(getComputedStyle(document.querySelector(`${tile} .nm`)).fontSize),
      }
    }, { section: SECTION, tile: TILE })
    expect(fit.sideways, 'no sideways scroll in the editor').toBeLessThanOrEqual(1)
    expect(fit.right, 'tiles stay inside the section').toBeLessThanOrEqual(1)
    expect(fit.minHeight, 'tiles are at least 44px tall').toBeGreaterThanOrEqual(44)
    expect(fit.labelPx, 'tile labels are at least 12px').toBeGreaterThanOrEqual(12)
  })
}

test('pressing a style tile opens that style and keeps the section', async ({ page }) => {
  watch(page, 'someone trying Bold on an icon')
  await openIcon(page, 1440, 'ph|arrow-right|')
  await expect(page.locator(TILE)).toHaveCount(3, { timeout: 20000 })
  await page.locator(`${TILE}[data-style="bold"]`).click()
  await expect(page.locator('.ied-title')).toHaveText('arrow-right-bold', { timeout: 20000 })
  await expect(page.locator(`${TILE}[data-style="bold"]`)).toHaveAttribute('aria-pressed', 'true', { timeout: 20000 })
  await expect(page.locator(`${TILE}[data-style="regular"]`)).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator(TILE)).toHaveCount(3)
})

for (const width of [390, 1440]) {
  test(`${width}: an icon with one style shows no Styles section`, async ({ page }) => {
    watch(page, `someone opening a one-style icon at ${width}px`)
    await openIcon(page, width, 'lucide|arrow-right|')
    // The section is fetched after the editor opens, so give it the time a multi-style icon needs.
    await page.waitForTimeout(1500)
    await expect(page.locator(SECTION)).toHaveCount(0)
    await expect(page.getByText('Colour', { exact: true }).first()).toBeVisible()
  })
}

test('Real size draws every tile at 16 and 24px, and back to one large drawing', async ({ page }) => {
  watch(page, 'someone checking how the styles read at small sizes')
  await openIcon(page, 1440, 'ph|arrow-right|')
  await expect(page.locator(TILE)).toHaveCount(3, { timeout: 20000 })
  const widths = () => page.locator(`${TILE}[data-style="regular"] img`).evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().width)))
  // Tile art arrives through the icon loader, so the drawings are waited for, not read once.
  await expect.poll(widths, { message: 'one large drawing by default' }).toEqual([32])
  const toggle = page.locator(REAL)
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await expect.poll(widths, { message: 'the 16px and the 24px drawing' }).toEqual([16, 24])
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await expect.poll(widths).toEqual([32])
})
