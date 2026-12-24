// UNBUILT TOOLS ARE HIDDEN FROM EVERY LIST, AND THEIR OLD URLS STILL REDIRECT.
//
// A tool flagged `soon` AND `hidden` in toolTree.js (Component Designer, Box Shadow,
// Image Prompt, Landing-Page Prompt) is advertised nowhere: not in the mega menu, the
// footer or /sitemap, for a visitor or for an admin. Its URL keeps working: a visitor
// is sent on to the nearest live page, silently (no "coming soon" note), and an admin
// opening the URL cold still sees the workshop page. The tools are read from the tree's
// own flags, never named here.
//
// MUTATION: delete `hidden: true` from one of the four rows in toolTree.js. The menu,
// sitemap and "not vacuous" tests go red. Make CreateTool.jsx toast on redirect again:
// the "no coming-soon note" test goes red.
import { test, expect } from './base.js'
import { go, goRaw, signIn, watch } from './helpers.js'
import { createTools, soonRedirect } from '../../src/data/toolTree.js'

const LISTED = new Set(createTools().map((t) => t.route))
const HIDDEN_SOON = createTools({ includeHidden: true }).filter((t) => t.soon && !LISTED.has(t.route))
const HIDDEN_ROUTES = HIDDEN_SOON.map((t) => t.route)
const FIRST = HIDDEN_SOON[0]

test('the fixture is not vacuous: unbuilt tools are hidden, each with a live redirect target', () => {
  expect(HIDDEN_SOON.length, 'no hidden unbuilt tool in the tree').toBeGreaterThanOrEqual(4)
  for (const tool of HIDDEN_SOON) {
    const target = soonRedirect(tool.route)
    expect(target, `${tool.route} has no redirect target`).toBeTruthy()
    expect(soonRedirect(target), `${tool.route} redirects to another soon page`).toBeNull()
  }
})

test('no listed tool is flagged soon: nothing unbuilt is advertised', () => {
  expect(createTools().filter((t) => t.soon).map((t) => t.route)).toEqual([])
})

const pathOf = (page) => new URL(page.url()).pathname

for (const width of [390, 1440]) {
  test.describe(`signed out at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } })

    test('every old URL still redirects to a live page, silently', async ({ page }) => {
      watch(page, 'visitor following an old link to a tool that is not built')
      for (const tool of HIDDEN_SOON) {
        await goRaw(page, tool.route)
        const target = soonRedirect(tool.route)
        await expect.poll(() => pathOf(page), `${tool.route} did not redirect`).toBe(target)
        await expect(page.getByText(/still in the workshop/i)).toHaveCount(0)
        await expect(page.getByText(/coming soon/i), 'the redirect must not toast').toHaveCount(0)
        await expect(page.locator('[role="status"], [role="alert"]').filter({ hasText: /soon|meanwhile/i })).toHaveCount(0)
      }
    })

    test('the footer and /sitemap list none of them', async ({ page }) => {
      watch(page, 'visitor looking for what is available')
      await go(page, '/sitemap')
      await expect(page.locator('.mk-soon, [data-soon]')).toHaveCount(0)
      await expect(page.locator('li[data-route]').first()).toBeVisible()
      for (const route of HIDDEN_ROUTES) {
        await expect(page.locator(`li[data-route="${route}"]`)).toHaveCount(0)
        await expect(page.locator(`.app-footer a[href="${route}"], .sp-footer a[href="${route}"]`)).toHaveCount(0)
      }
    })
  })
}

test.describe('signed out, desktop menu', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('no section of the mega menu has a soon row or a link to a hidden tool', async ({ page }) => {
    watch(page, 'visitor opening every menu')
    await go(page, '/discover')
    // The Create menu is "Tools" in the header.
    for (const name of ['Tools', 'Discover', 'Learn']) {
      await page.getByRole('button', { name: `${name} menu`, exact: true }).click()
      await expect(page.getByRole('region', { name: `${name} menu` })).toBeVisible()
      await expect(page.locator('#pnav-mega .mx-row, #pnav-mega .mx-tool').first()).toBeVisible()
      await expect(page.locator('#pnav-mega [data-soon], #pnav-mega .soon-badge')).toHaveCount(0)
      for (const route of HIDDEN_ROUTES) {
        await expect(page.locator(`#pnav-mega a[href="${route}"]`)).toHaveCount(0)
      }
      await page.keyboard.press('Escape')
    }
  })
})

test.describe('admin', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('does not see them in the menu or on /sitemap either', async ({ page }) => {
    watch(page, 'admin looking at what is advertised')
    await signIn(page, { admin: true })
    await go(page, '/discover')
    await page.getByRole('button', { name: 'Tools menu', exact: true }).click()
    await expect(page.getByRole('region', { name: 'Tools menu' })).toBeVisible()
    await expect(page.locator('#pnav-mega .mx-row, #pnav-mega .mx-tool').first()).toBeVisible()
    for (const route of HIDDEN_ROUTES) {
      await expect(page.locator(`#pnav-mega a[href="${route}"]`)).toHaveCount(0)
    }
    await page.keyboard.press('Escape')

    await go(page, '/sitemap')
    await expect(page.locator('li[data-route]').first()).toBeVisible()
    for (const route of HIDDEN_ROUTES) {
      await expect(page.locator(`li[data-route="${route}"]`)).toHaveCount(0)
    }
  })

  test('can still open a hidden tool by its URL and sees the workshop page', async ({ page }) => {
    watch(page, 'admin checking unfinished work')
    await signIn(page, { admin: true })
    await goRaw(page, FIRST.route)
    await expect(page.getByText(/still in the workshop/i)).toBeVisible()
    expect(pathOf(page)).toBe(FIRST.route)
  })
})
