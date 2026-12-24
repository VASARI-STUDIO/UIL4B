// ICON LIBRARY: THE TYPE CHIP'S "ANY TYPE" OPTION, AND THE PREMADE GROUPS ADDED WITH IT.
//
//   1. Type starts on "Any type". Choosing Flags then Any type clears the type, keeps the search text and shows the
//      mixed packs again.
//   2. The toolbar row never wraps at 390, 768 or 1440, and its chips share one height (44px on touch). A pack the
//      new type cannot hold goes back to "All packs"; a pack it can hold stays.
//   3. The premade groups added (Tech brands, Payments & crypto and the rest) are listed on the Groups tab:
//      locked cards signed out, open with every glyph painted on Pro.
//
// Artwork is served from the Iconify fixture (tests/user-sim/iconify-stub.js). The full type behaviour
// (scopes, locks, URL) is in 437-icon-category-control.spec.js; this file keeps the Any type option and
// the Groups tab.
//
// MUTATIONS (each turns a test red):
//   - drop the Any type entry from typeOptions in IconLibrary.jsx -> test 1.
//   - make handleType('any') keep the old group -> the "clears the type" check in test 1.
//   - clear the query in handleType -> the "keeps the search text" check in test 1.
//   - make applyScope keep a pack the new scope cannot hold -> test 2.
//   - delete the 'tech-brands' group from src/data/iconGroups.js -> test 3.
import { test, expect } from './base.js'
import { go, signIn, watch, chooseIconPack, chooseIconFacet } from './helpers.js'
import { chooseEditable } from './icon-category.js'
import { withProIcons } from '../../src/data/iconGroups.js'
import { resolveLibrary } from '../../api/_lib/library/load.js'

// The groups with the Pro lists the library serves (the same resolver the API mock uses).
const GROUPS = withProIcons((await resolveLibrary()).PRO_ICON_GROUPS)

const ADDED = ['Charts and dashboards', 'Tab bars and menus', 'Code and terminal', 'Creative portfolio', 'Events and tickets', 'Tech logos', 'Payment and crypto logos', 'Languages and frameworks']
const REAL_CELL = '.ig .ic:not(.ig-skel)'

const chip = (page, name) => page.locator('.ibub').getByRole('button', { name: new RegExp(`^${name}\\b`) })

test('Any type is selected at rest; Flags then Any type clears the type and keeps the search', async ({ page }) => {
  watch(page, 'a designer narrowing the icon library to flags and coming back')
  await page.setViewportSize({ width: 1440, height: 900 })
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/icons')
  await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })
  await expect(page.locator('.ibub')).toBeVisible({ timeout: 20000 })

  await chip(page, 'Type').click()
  await expect(page.getByRole('listbox', { name: 'Type' }).getByRole('option', { selected: true }), 'Any type is the selected option at rest').toHaveText(/^Any type/)
  await page.keyboard.press('Escape')

  const search = page.getByRole('searchbox', { name: /search icons/i })
  await search.fill('flag')
  // The search runs on a debounce, and its answer redraws the toolbar and grid. Choose the type after
  // that answer is on screen, so the menu is not rebuilt under the click.
  await expect(page.locator(REAL_CELL).first().locator('.ic-name'), 'the flag search has not answered').toContainText(/flag/i)
  await chooseIconFacet(page, 'Type', 'Flags')
  await expect(chip(page, 'Type'), 'Flags is the type').toContainText('Flags')

  await chooseIconFacet(page, 'Type', 'Any type')
  await expect(chip(page, 'Type'), 'the type is cleared').not.toContainText('Flags')
  await expect(search, 'the search text survives').toHaveValue('flag')
  await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })
})

// MUTATION: make applyScope keep `pack` whatever the scope can hold -> the pack stays on Tabler under Flags.
test('a pack the new type cannot hold goes back to All packs; one it can hold stays', async ({ page }) => {
  watch(page, 'a designer who narrowed to one pack and then changed type')
  await page.setViewportSize({ width: 1440, height: 900 })
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/icons')
  await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })
  await chooseIconPack(page, 'tabler')
  await expect(chip(page, 'Pack')).toContainText('Tabler')

  // Tabler is a line pack, so Editable only holds it.
  await chooseEditable(page)
  await expect(chip(page, 'Pack'), 'Editable holds Tabler, so the pack stays').toContainText('Tabler')
  // Flags has no Tabler: the scope falls back to every flag pack.
  await chooseIconFacet(page, 'Type', 'Flags')
  await expect(chip(page, 'Pack'), 'Flags cannot hold Tabler, so the pack is cleared').not.toContainText('Tabler')
  await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })
})

for (const width of [390, 768, 1440]) {
  test(`${width}: the toolbar row does not wrap, and its chips share one height`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, ...(width === 390 ? { hasTouch: true, isMobile: true } : {}) })
    try {
      const page = await ctx.newPage()
      watch(page, 'someone checking the icon toolbar at a set width')
      await signIn(page, { plan: 'pro' })
      await go(page, '/create/icons')
      await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })
      await expect(page.locator('.ibub')).toBeVisible()
      await page.waitForTimeout(400)

      const rows = await page.evaluate(() => {
        const bar = document.querySelector('.ibub')
        const kids = [...bar.querySelectorAll(':scope > *, :scope > * > .ibub-chip')].filter((c) => c.getBoundingClientRect().width > 0)
        const chips = [...bar.querySelectorAll('.ibub-chip')].filter((c) => c.getBoundingClientRect().width > 0)
        const centres = new Set(chips.map((c) => Math.round(c.getBoundingClientRect().top + c.getBoundingClientRect().height / 2)))
        return {
          lines: centres.size,
          chips: chips.length,
          heights: [...new Set(chips.map((c) => Math.round(c.getBoundingClientRect().height)))],
          overflow: bar.scrollWidth - bar.clientWidth,
          page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          kids: kids.length,
        }
      })
      expect(rows.chips, 'the toolbar has chips').toBeGreaterThan(0)
      expect(rows.lines, `the toolbar row wrapped at ${width}`).toBe(1)
      expect(rows.overflow, `the toolbar scrolls sideways at ${width}`).toBeLessThanOrEqual(0)
      expect(rows.page, `the page scrolls sideways at ${width}`).toBeLessThanOrEqual(0)
      expect(rows.heights.length, `chip heights ${rows.heights}`).toBe(1)
      if (width === 390) expect(rows.heights[0], 'coarse target').toBeGreaterThanOrEqual(44)
    } finally { await ctx.close() }
  })
}

test('the added premade groups are listed on the Groups tab, locked signed out and open on Pro', async ({ page }) => {
  watch(page, 'someone looking for a ready-made brand set')
  await page.setViewportSize({ width: 1280, height: 900 })
  await go(page, '/create/icons/groups')
  const cards = page.locator('.igp-cards > li:not(.igp-fill):not(.geg-fade *)')
  await expect(cards).toHaveCount(GROUPS.length, { timeout: 15000 })
  for (const label of ADDED) {
    await expect(page.locator('.lockt-card--group').filter({ hasText: label }), `${label} is a locked card signed out`).toHaveCount(1)
  }
})

test('a Pro viewer opens Tech brands and every glyph paints', async ({ page }) => {
  watch(page, 'a Pro designer opening the tech brands set')
  await signIn(page, { plan: 'pro' })
  await page.setViewportSize({ width: 1280, height: 900 })
  const tech = GROUPS.find((g) => g.id === 'tech-brands')
  await go(page, '/create/icons/groups')
  await expect(page.locator('.igp-cards a.igp-card:not(.geg-fade *)')).toHaveCount(GROUPS.length, { timeout: 15000 })
  await expect(page.locator('.igp-cards a.igp-card:not(.geg-fade *)').filter({ hasText: 'Payment and crypto logos' })).toHaveCount(1)
  await go(page, `/create/icons/groups?group=${tech.id}`)
  await expect(page.getByRole('heading', { level: 2, name: 'Tech logos' })).toBeVisible()
  await expect(page.locator('.igp-grid .ic img')).toHaveCount(tech.icons.length, { timeout: 15000 })
})
