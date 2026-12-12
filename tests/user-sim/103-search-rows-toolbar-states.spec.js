// THE HEADER SEARCH LISTS ONLY PAGES THAT EXIST, AND THE PALETTE TOOLBAR FITS AND GRADIENT SAYS
// WHEN THEY CANNOT ACT.
//
//   1. Search rows land on the page their label names (the Learn guides and the
//      brand guides), and a row with no page behind it is not offered —
//      including in the list shown before anything is typed.
//   2. The Palette toolbar stays on one line across screen widths.
//   3. Gradient with no usable palette says so: its "Start from" group names
//      "From your palette" and offers a "Make a palette" link in place of tiles, the
//      colour strip falls back to the starter colours, and Random still works. With a
//      palette the strip is the palette's colours, the link is gone and the group
//      holds tiles drawn from it.
//   4. The workspace is one target and one label everywhere it is offered: the
//      header icon, the account popover and the phone menu sheet.
//   5. A search row for a Learn guide carries no Documentation pill.
//
// MUTATION: point `docs-design` at '/docs-design' in toolIndex.js, or drop
// `offerableCategories` from the empty-query list in CommandPalette.jsx, or
// let the Palette toolbar wrap, or point the header bookmark Link, the popover row or
// the sheet row in PillNav.jsx back at '/discover/palettes', or give a Learn
// guide row in toolIndex.js a category again, or (Gradient) drop the `!hasPalette` test
// from the empty "From your palette" line in Panel.jsx StartFrom, or make
// paletteColours() in GradientUseFirst.jsx always return the starters: the matching test goes red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { controls, handles, openGradient, randomButton, showTab, stopHexes } from './gradient-controls.js'

async function openSearch(page) {
  await page.locator('.pnav-search-field:visible').first().click()
  const dialog = page.getByRole('dialog', { name: /search/i })
  await expect(dialog).toBeVisible()
  return dialog
}

// A row by its visible label, scoped to the open dialog (inactive views stay
// mounted, so nothing outside the dialog is searched).
const rowByLabel = (dialog, label) => dialog.locator('.cp-item').filter({
  has: dialog.page().locator('.cp-item-label', { hasText: new RegExp(`^${label}$`) }),
})

test.describe('header search · rows land on real pages', () => {
  test.beforeEach(async ({ page }) => { watch(page, 'someone using the header search') })

  // Today no category is a page you can be sent to (every Create group home
  // bounces to its first tool and /docs lands on the Learn hub), so the list
  // offers no category row at all. The expected count is a fixed 0, not read
  // from the data, so a category that gains a page has to be added here on
  // purpose. A category row is the one with the "Category" pill.
  const categoryRows = (dialog) => dialog.locator('.cp-item').filter({
    has: dialog.page().locator('.cp-item-cat', { hasText: /^Category$/ }),
  })

  test('the empty-query list offers no category row, because no category is a page', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/palette')
    const dialog = await openSearch(page)
    const labels = await dialog.locator('.cp-item-label').allTextContents()
    // POSITIVE CONTROL: the list is really there, with real tool rows.
    expect(labels.length, 'the empty-query list rendered').toBeGreaterThan(10)
    expect(labels, 'a real tool is still offered').toContain('Palette')
    await expect(categoryRows(dialog), 'a category row is offered although no category is a page').toHaveCount(0)
    await expect(dialog.locator('.cp-section-label', { hasText: /^Categories$/ }), 'an empty Categories section is rendered').toHaveCount(0)
    expect(labels, 'UI Builder has no page and must not be offered').not.toContain('UI Builder')
    expect(labels, 'Documentation only reaches a hub and must not be offered').not.toContain('Documentation')
    await expect(dialog.getByRole('option', { name: /^UI Builder/ })).toHaveCount(0)
  })

  test('typing a page-less or retired category name offers no category row and no Resources row', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/palette')
    const dialog = await openSearch(page)
    const input = dialog.locator('.cp-input')
    // POSITIVE CONTROL: a typed query that should match does show a tool row.
    await input.fill('palette')
    await expect(rowByLabel(dialog, 'Palette').first()).toBeVisible()
    for (const query of ['typography', 'imagery', 'icons', 'alt text', 'documentation', 'ui builder', 'resources']) {
      await input.fill(query)
      await expect(input).toHaveValue(query)
      await expect(categoryRows(dialog), `"${query}" offered a category row`).toHaveCount(0)
      await expect(
        dialog.locator('.cp-item-label').filter({ hasText: /^(External )?Resources$/ }),
        `"${query}" offered a Resources row, and that page is gone`,
      ).toHaveCount(0)
    }
  })

  const ROWS = [
    { label: 'Design Principles', path: '/learn/principles' },
    { label: 'UI Design Themes', path: '/learn/theme-systems' },
    { label: 'Brand Colour Guide', path: '/learn/brand-colour' },
  ]
  for (const { label, path } of ROWS) {
    test(`"${label}" opens ${path}`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 })
      await go(page, '/create/palette')
      const dialog = await openSearch(page)
      const row = rowByLabel(dialog, label)
      await expect(row, `"${label}" is in the search list`).toHaveCount(1)
      await row.click()
      await expect.poll(() => new URL(page.url()).pathname, `"${label}" landed somewhere else`).toBe(path)
    })
  }

  test('typed search does not offer the Learn topics that have no guide yet', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/palette')
    const dialog = await openSearch(page)
    for (const [query, gone] of [
      ['marketing', 'Marketing Fundamentals'],
      ['seo', 'SEO for Small Business'],
      ['claude', 'AI Coding Assistants'],
      ['social', 'Social & Marketing'],
    ]) {
      await dialog.locator('.cp-input').fill(query)
      await expect(dialog.locator('.cp-item-label').filter({ hasText: new RegExp(`^${gone}$`) }), `"${gone}" has no page`).toHaveCount(0)
    }
    // And a typed query for a real guide still finds it.
    await dialog.locator('.cp-input').fill('brand colour')
    await expect(rowByLabel(dialog, 'Brand Colour Guide')).toHaveCount(1)
  })

  test('a Learn guide row has no Documentation pill; a tool row keeps its pill', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/palette')
    const dialog = await openSearch(page)
    for (const label of ['Design Principles', 'Brand Colour Guide']) {
      const row = rowByLabel(dialog, label)
      await expect(row, `"${label}" is in the search list`).toHaveCount(1)
      await expect(row.locator('.cp-item-cat'), `"${label}" is badged with a category that is not a page`).toHaveCount(0)
    }
    // POSITIVE CONTROL: a row that is a page keeps its pill.
    await expect(rowByLabel(dialog, 'SEO Specialist').locator('.cp-item-cat')).toHaveText('Documentation')
  })
})

// ── Dashboard: header button, phone tab ─────────────────────────────────────

test.describe('header · Dashboard is one target and one label', () => {
  test.beforeEach(async ({ page }) => { watch(page, 'someone pressing the header Dashboard button') })

  test('at 1440 the labelled header button lands on /projects', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/discover/palettes')
    expect(new URL(page.url()).pathname, 'the test starts away from /projects').toBe('/discover/palettes')
    const button = page.locator('.pnav-actions').getByRole('link', { name: 'Dashboard' })
    await expect(button).toBeVisible()
    await expect(button.locator('.pnav-act-label')).toBeVisible()
    await button.click()
    await expect.poll(() => new URL(page.url()).pathname, 'the Dashboard button landed somewhere else').toBe('/projects')
  })

  test('at 800 the Dashboard button stays in the header as an icon, with no popover duplicate', async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 900 })
    await go(page, '/discover/palettes')
    const button = page.locator('.pnav-actions').getByRole('link', { name: 'Dashboard' })
    await expect(button).toBeVisible()
    await expect(button).toHaveAttribute('title', 'Dashboard')
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    await expect(page.locator('#pnav-account-pop').getByRole('link', { name: 'Dashboard' })).toHaveCount(0)
  })

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

    test('the Dashboard tab lands on /projects and the sheet has no Dashboard, Export or Back to the site row', async ({ page }) => {
      await go(page, '/discover/palettes')
      await expect(page.locator('.pnav-tab', { hasText: 'Dashboard' })).toHaveAttribute('href', '/projects')
      await page.getByRole('button', { name: 'Open menu' }).click()
      const sheet = page.locator('.pnav-sheet')
      await expect(sheet).toBeVisible()
      await expect(sheet.getByRole('link', { name: 'Dashboard' })).toHaveCount(0)
      await expect(sheet.getByRole('button', { name: 'Export', exact: true })).toHaveCount(0)
      await expect(sheet.getByText('Back to the site')).toHaveCount(0)
    })
  })
})

// Palette toolbar

async function oneRow(page) {
  return page.locator('[data-tool-toolbar]').evaluate((bar) => {
    const kids = [...bar.children].filter((k) => k.getBoundingClientRect().width > 0)
    const centres = kids.map((k) => Math.round(k.getBoundingClientRect().top + k.getBoundingClientRect().height / 2))
    return {
      kids: kids.length,
      spread: Math.max(...centres) - Math.min(...centres),
      right: Math.round(bar.getBoundingClientRect().right),
      vw: window.innerWidth,
      height: Math.round(bar.getBoundingClientRect().height),
    }
  })
}

test.describe('Palette Builder toolbar fits on one line', () => {
  test.beforeEach(async ({ page }) => { watch(page, 'someone using the Palette toolbar') })

  for (const width of [390, 768, 1440]) {
    test(`the toolbar stays on one line at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await go(page, '/create/palette')
      const bar = page.locator('[data-tool-toolbar]')
      await expect(bar).toBeVisible()
      await expect(bar).not.toHaveClass(/is-measuring/)

      // POSITIVE CONTROL: the row is the real one, with its siblings on it.
      await expect(bar.getByRole('button', { name: 'Randomise' })).toBeAttached()

      const row = await oneRow(page)
      expect(row.kids, 'the toolbar rendered its controls').toBeGreaterThanOrEqual(3)
      expect(row.spread, `${width}px: toolbar children sit on more than one line`).toBeLessThanOrEqual(2)
      expect(row.right, `${width}px: the toolbar runs past the screen`).toBeLessThanOrEqual(row.vw)
      expect(row.height, `${width}px: the toolbar is ${row.height}px tall — a second row`).toBeLessThan(72)

      // Extra tools remains reachable and lists the palette actions.
      const tools = bar.getByRole('button', { name: 'Extra tools', exact: true })
      await expect(tools).toBeVisible()
      await tools.click()
      const panel = page.getByRole('dialog', { name: 'Extra tools' })
      await expect(panel).toBeVisible()
      await expect(panel.getByRole('button', { name: 'Reset palette', exact: true }), 'the menu is the real one').toBeVisible()
    })
  }
})

// ── Gradient without a usable palette ────────────────────────────────────────

// The project's own palette: the page reads it from the saved design.
const withPaletteOf = (page, colors) => page.addInitScript((list) => {
  localStorage.setItem('vs-current-design', JSON.stringify({
    palette: { base: list[0] || '#0051FF', harmony: 'auto', extraColors: [], activeIdx: 0, colors: list },
  }))
}, colors)
const strip = (page, name) => page.getByRole('group', { name, exact: true })
const fromPalette = (page) => controls(page).locator('.gu-set').filter({ has: page.getByText('From your palette', { exact: true }) })
const makePaletteLink = (page) => controls(page).getByRole('link', { name: 'Make a palette' })
const hexOf = async (page) => (await stopHexes(page)).map((s) => s.hex)

test.describe('Gradient · no usable palette says so', () => {
  test.beforeEach(async ({ page }) => { watch(page, 'someone opening the gradient tool before making a palette') })

  // A fresh visit holds the app's default blue, which is no palette; no colour at all is the other edge,
  // and the default blue alone is the same as a fresh visit.
  for (const [what, colors] of [['a fresh visit (the one seed colour)', null], ['no colours at all', []], ['one colour (the default blue)', ['#0051FF']]]) {
    test(`${what}: the palette group says so, offers the way to make one, and Random still works`, async ({ page }) => {
      if (colors) await withPaletteOf(page, colors)
      await page.setViewportSize({ width: 1440, height: 900 })
      await openGradient(page)
      const group = fromPalette(page)
      await expect(group).toBeVisible()
      await expect(group.getByText('No palette yet.')).toBeVisible()
      await expect(group.locator('.gu-tile'), 'no palette, no tiles from it').toHaveCount(0)
      const link = makePaletteLink(page)
      await expect(link).toHaveAttribute('href', '/create/palette')

      // The strip falls back to the starter colours.
      await expect(strip(page, 'Your palette')).toHaveCount(0)
      // POSITIVE CONTROL: the strip is not an empty box. The starter colours fill it, nine slots.
      const slots = await strip(page, 'Starter colours').getByRole('button').count()
      expect(slots).toBe(9)

      // Random is not blocked: it still builds a gradient from fresh colours.
      const before = await hexOf(page)
      await randomButton(page).click()
      await expect.poll(() => hexOf(page)).not.toEqual(before)

      await link.click()
      await expect.poll(() => new URL(page.url()).pathname).toBe('/create/palette')
    })
  }

  for (const width of [320, 390]) {
    test(`at ${width}px the Colours tab's palette group and the reason fit the screen`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await openGradient(page)
      await showTab(page, 'Colours')
      const link = makePaletteLink(page)
      await link.scrollIntoViewIfNeeded()
      await expect(fromPalette(page).getByText('No palette yet.')).toBeVisible()
      for (const el of [fromPalette(page).getByText('No palette yet.'), link, strip(page, 'Starter colours')]) {
        const box = await el.boundingBox()
        expect(box.x, 'the palette note starts inside the screen').toBeGreaterThanOrEqual(0)
        expect(box.x + box.width, `the palette note runs past the ${width}px screen`).toBeLessThanOrEqual(width)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth), 'the page scrolls sideways').toBeLessThanOrEqual(width)
    })
  }

  test('with a palette of three colours the strip is the palette, the starters and the link go, and tiles come from it', async ({ page }) => {
    const PALETTE = ['#0051FF', '#FF5A1F', '#12B76A']
    await withPaletteOf(page, PALETTE)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openGradient(page)
    // POSITIVE CONTROL: the three chips are there, so "no note" is not "no row".
    for (const hex of PALETTE) await expect(strip(page, 'Your palette').locator(`[aria-label$="${hex}" i]`)).toHaveCount(1)
    await expect(strip(page, 'Starter colours')).toHaveCount(0)
    await expect(makePaletteLink(page)).toHaveCount(0)
    await expect(fromPalette(page).getByText('No palette yet.')).toHaveCount(0)
    // The group holds tiles drawn from the palette, and pressing one makes the gradient out of it.
    const tiles = fromPalette(page).locator('.gu-tile')
    expect(await tiles.count(), 'the palette group is never empty once there is a palette').toBeGreaterThan(0)
    await tiles.first().click()
    await expect(tiles.first()).toHaveAttribute('aria-pressed', 'true')
    expect(await handles(page).count()).toBeGreaterThanOrEqual(2)
  })
})
