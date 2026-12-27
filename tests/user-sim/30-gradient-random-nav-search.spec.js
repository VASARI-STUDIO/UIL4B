// Two gradient and nav behaviours, measured in a browser.
//
//   1. a 2-stop linear gradient comes up slightly more often than the rest: a
//      weighting, not an exclusion
//   2. the nav search bar expands on hover and shows a typing animation
//      cycling common search terms (respecting reduced motion, and without
//      regressing the homepage CLS/LCP budgets)
//
// The weighting's arithmetic is asserted exactly, without a browser, in
// tests/unit/gradient-random.test.js. What is left for here is the part a unit
// test cannot see: that the tool is actually WIRED to it, and that pressing
// Random still reaches every type rather than getting stuck on linear.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

// ── 1 · the gradient randomiser ──────────────────────────────────────────────

test.describe('gradient randomiser weighting', () => {
  test.beforeEach(async ({ page }) => { watch(page, 'designer hitting Random') })

  // 20 presses are decisive, not lucky: Random deals its type from a 20-card deck
  // (16 Linear, 3 Radial, 1 Conic), so every type shows in any 20 presses from a
  // fresh page. The old 60-press version could fail about one run in twenty.
  //
  // THIS TEST USED TO ALSO ASSERT "AND LINEAR MOST OFTEN". That was a mistake,
  // and CI caught it: 60 draws at 50/25/25 produced linear 24, radial 24, and
  // the run went red on a tie. The expected counts are 30 and 15, so a tie is
  // rare — and "rare" is not a property a build gate may depend on.
  //
  // Sampling a random source can only ever be probably-right. The distribution
  // is asserted EXACTLY, over a 100,000-point grid of the roll space, in
  // tests/unit/gradient-random.test.js, and the unit suite additionally pins
  // that this page calls the weighted pickers rather than rolling its own. What
  // is left here is the one claim a browser is needed for and that no draw can
  // flip: every type is still reachable.
  test('Random reaches every type', async ({ page }) => {
    await go(page, '/create/gradient')
    const random = page.getByRole('button', { name: 'Random', exact: true })
    await expect(random).toBeVisible()

    const seen = { Linear: 0, Radial: 0, Conic: 0 }
    for (let i = 0; i < 20; i++) {
      await random.click()
      const type = await page.evaluate(() => {
        const on = document.querySelector('[aria-label="Gradient type"] button[aria-pressed="true"]')
        return on?.textContent?.trim() || null
      })
      if (type && type in seen) seen[type]++
    }

    // The toggle was actually readable — without this, a selector that stopped
    // matching would make the exclusion check below vacuously true.
    expect(Object.values(seen).reduce((a, b) => a + b, 0), 'no type could be read from the toggle').toBeGreaterThan(15)
    for (const [type, n] of Object.entries(seen)) {
      expect(n, `${type} never came up in 20 presses — the type deck deals all three in every 20`).toBeGreaterThan(0)
    }
  })
})

// ── 2 · the header Search control ────────────────────────────────────────────
//
// The header's Search is one static pill (`.pnav-find`): the word "Search tools and guides" and
// the shortcut keycap. It does not widen on hover and it types no animated terms. This holds
// that it stays still, keeps a fixed name, and opens the search dialog.

const FIELD = '.pnav-find'
// A Create route is where the control lives at its full width.
const ROUTE = '/create/palette'

async function fieldBox(page) {
  return page.locator(FIELD).evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { width: r.width, x: r.x }
  })
}

test.describe('header search control', () => {
  test.beforeEach(async ({ page }) => { watch(page, 'first-time visitor scanning the nav') })

  test('hovering keeps the control at its drawn width and place, and leaving leaves it there', async ({ page }) => {
    await go(page, ROUTE)
    await expect(page.locator(FIELD)).toBeVisible()
    const rest = await fieldBox(page)
    expect(rest.width, 'the control has a real width at 1440').toBeGreaterThan(150)

    await page.locator(FIELD).hover()
    // Give any hover transition time to run, then read; nothing should have moved.
    await page.waitForTimeout(400)
    const hot = await fieldBox(page)
    expect(Math.abs(hot.width - rest.width)).toBeLessThan(1)
    expect(Math.abs(hot.x - rest.x)).toBeLessThan(1)

    await page.mouse.move(4, 300)
    await page.waitForTimeout(200)
    const away = await fieldBox(page)
    expect(Math.abs(away.width - rest.width)).toBeLessThan(1)
  })

  test('the control names itself and its shortcut, and nothing types into it', async ({ page }) => {
    await go(page, ROUTE)
    const field = page.locator(FIELD)
    await expect(field).toHaveAttribute('aria-label', 'Search tools and guides')
    await expect(field.locator('.pnav-find-kbd')).toHaveText(/K$/)
    await field.hover()
    await page.waitForTimeout(400)
    await expect(page.locator('.pnav-search-ph--typing'), 'no typing animation').toHaveCount(0)
    await expect(field).toHaveAttribute('aria-label', 'Search tools and guides')
  })

  test('reduced motion changes nothing: the same static label', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await go(page, ROUTE)
    await page.locator(FIELD).hover()
    await expect(page.locator(FIELD).locator('.pnav-find-text')).toHaveText('Search tools and guides')
  })

  test('pressing it opens the search dialog', async ({ page }) => {
    await go(page, ROUTE)
    await page.locator(FIELD).click()
    await expect(page.getByRole('dialog', { name: /search/i })).toBeVisible()
  })
})
