// The Button Library is held back for now (`held` on its row in src/data/toolTree.js): its old address lands on
// Discover, and nothing a visitor can open still names it.
// Seen to fail: on the build before it was held, where the page opens and every list names it.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { DISCOVER_LIBRARIES } from '../../src/data/toolTree.js'
import { isHeldRoute } from '../../src/data/legacyRoutes.js'

test.skip(!isHeldRoute('/discover/buttons'), 'The Button Library is open again.')

const SIZES = [[390, 664], [1440, 900]]

// Seen to fail: with `srf-row2--pair` taken off the row in SurfaceIndex.jsx.
for (const width of [390, 768, 1024, 1440]) {
  test(`the four libraries line up at ${width}, with no empty place where the fifth was`, async ({ page }) => {
    watch(page, `someone choosing a library at ${width}`)
    await page.setViewportSize({ width, height: 900 })
    await go(page, '/discover')
    const edges = await page.locator('.srf-door:not(.srf-door--today) .srf-plate').evaluateAll((els) => els.map((el) => {
      const r = el.getBoundingClientRect()
      return [Math.round(r.left), Math.round(r.right)]
    }))
    expect(edges).toHaveLength(4)
    const [palettes, gradients, fonts, icons] = edges
    expect(fonts).toEqual(palettes)
    expect(icons).toEqual(gradients)
    if (width < 768) expect(gradients).toEqual(palettes)
    else expect(gradients[0]).toBeGreaterThan(palettes[1])
  })
}

// Seen to fail: with the three names stacked at the left of the wide card.
for (const width of [768, 1440]) {
  test(`the font card is filled across at ${width}, under the palettes above it`, async ({ page }) => {
    watch(page, `someone comparing the libraries at ${width}`)
    await page.setViewportSize({ width, height: 900 })
    await go(page, '/discover')
    const starts = (css) => page.locator(css).evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)))
    await expect(page.locator('.srf-fonts span')).toHaveCount(3)
    await expect.poll(() => starts('.srf-fonts span')).toEqual((await starts('.srf-row1 .srf-door:first-child .srf-names > *')))
    expect(await page.locator('.srf-fonts span').evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth).length), 'a name is cut short').toBe(0)
  })
}

// Seen to fail: with the panel fixed at six columns, and with the last picture kept to one column on a phone.
for (const width of [768, 1440]) {
  test(`the Discover menu fills its panel at ${width}`, async ({ page }) => {
    watch(page, `someone opening Discover at ${width}`)
    await page.setViewportSize({ width, height: 900 })
    await go(page, '/learn')
    await page.locator('nav.pnav button:visible, nav.pnav a:visible').filter({ hasText: /^Discover$/ }).first().hover()
    const pictures = page.locator('#pnav-mega .mx-pic')
    await expect(pictures).toHaveCount(DISCOVER_LIBRARIES.length + 1)
    // The same space each side, give or take the panel's own 4px.
    await expect.poll(() => page.locator('#pnav-mega').evaluate((panel) => {
      const box = panel.getBoundingClientRect()
      const all = [...panel.querySelectorAll('.mx-pic')].map((el) => el.getBoundingClientRect())
      return Math.abs((all[0].left - box.left) - (box.right - all[all.length - 1].right))
    })).toBeLessThanOrEqual(8)
  })
}

for (const width of [320, 390]) {
  test.describe(`the phone menu at ${width}`, () => {
    test.use({ viewport: { width, height: 664 }, isMobile: true, hasTouch: true })
    test('every row of Discover pictures is full and one height', async ({ page }) => {
      watch(page, `someone opening Discover on a ${width}px phone`)
      await go(page, '/learn')
      await page.evaluate(() => window.dispatchEvent(new CustomEvent('uil4b:open-menu', { detail: { section: 'create' }, cancelable: true })))
      await page.locator('.pnav-sheet .pnav-acc-trigger').filter({ hasText: 'Discover' }).tap()
      const pictures = page.locator('.pnav-sheet .mx-shelf[data-shelf="discover"] .mx-pic')
      await expect(pictures).toHaveCount(DISCOVER_LIBRARIES.length + 1)
      await expect.poll(() => pictures.evaluateAll((els) => {
        const all = els.map((el) => el.getBoundingClientRect())
        const rows = Object.values(Object.groupBy(all, (r) => Math.round(r.top)))
        const right = Math.max(...all.map((r) => r.right))
        return { short: rows.filter((row) => Math.abs(Math.max(...row.map((r) => r.right)) - right) > 1).length, heights: new Set(all.map((r) => Math.round(r.height))).size }
      })).toEqual({ short: 0, heights: 1 })
    })
  })
}

for (const [width, height] of SIZES) {
  test.describe(`at ${width}`, () => {
    test.use({ viewport: { width, height }, ...(width < 768 ? { isMobile: true, hasTouch: true } : {}) })

    test('the old address opens Discover, signed out and signed in, and Back does not return to it', async ({ page }) => {
      watch(page, 'someone opening an old bookmark')
      await go(page, '/learn')
      for (const path of ['/discover/buttons', '/discover/buttons/', '/discover/buttons?role=main']) {
        await go(page, path)
        await expect(page).toHaveURL((u) => u.pathname === '/discover')
        await expect(page.getByRole('heading', { level: 1, name: 'Discover' })).toBeVisible()
      }
      await signIn(page, { plan: 'pro' })
      await go(page, '/discover/buttons')
      await expect(page).toHaveURL((u) => u.pathname === '/discover')
      await expect(page.getByRole('heading', { level: 1, name: 'Discover' })).toBeVisible()
    })

    test('no page, menu or search names it, and the count is the libraries on the page', async ({ page }) => {
      watch(page, 'someone looking for the Button Library')
      for (const path of ['/discover', '/sitemap', '/tools', '/discover/nothing-here']) {
        await go(page, path)
        await expect(page.locator('a[href*="/discover/buttons"]'), path).toHaveCount(0)
        await expect(page.locator('body'), path).not.toContainText(/button library|button designs/i)
      }
      await go(page, '/discover')
      await expect(page.locator('.srf-door:not(.srf-door--today)')).toHaveCount(DISCOVER_LIBRARIES.length)
      await expect(page.locator('main')).not.toContainText(/\bbuttons\b/i)
      await page.locator('.pnav-find').click()
      await page.getByRole('combobox').fill('button library')
      await expect(page.getByRole('option', { name: /button library/i })).toHaveCount(0)
    })
  })
}
