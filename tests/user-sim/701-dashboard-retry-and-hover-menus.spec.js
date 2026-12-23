// Your workspace after a failed read or a refused save, and header menus opened by hover.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { half } from './fixtures/dashboard-projects.js'

const UID = 'test-uid-free'
const rows = (list) => Object.fromEntries(list.map((p) => [`users/${UID}/projects/${p.id}`, { project: p, updatedAt: p.updatedAt, deletedAt: null }]))
const FAILED = "Your brands didn't load."
const empty = (page) => page.locator('.dc-brands .dc-b.first')
const allow = (page) => page.evaluate(() => window.__UIL4B_TEST_HOLD__.allow())
const retryButton = (page) => page.locator('.dc-brands .dc-note button')

test.describe('1: Try again reads the account again', () => {
  test('one press brings an empty account back, without a reload', async ({ page }) => {
    watch(page, 'a new designer whose first load was refused')
    await signIn(page, { plan: 'free', projects: [], deny: [{ path: 'sync/projects', ops: ['get'] }] })
    await go(page, '/projects')
    await expect(page.getByText(FAILED)).toBeVisible()
    // The push that follows the read has landed by now, which clears the sync error but not the failed read.
    await page.waitForTimeout(2500)
    await expect(page.getByText(FAILED)).toBeVisible()
    await page.evaluate(() => { window.__same = true })
    await allow(page)
    await retryButton(page).click()
    await expect(empty(page)).toBeVisible()
    await expect(page.getByText(FAILED)).toHaveCount(0)
    expect(await page.evaluate(() => window.__same)).toBe(true)
  })

  test('a press that fails again says it is trying, then says so again', async ({ page }) => {
    watch(page, 'a designer whose account keeps refusing')
    await signIn(page, { plan: 'free', projects: [], deny: [{ path: 'sync/projects', ops: ['get'] }] })
    await go(page, '/projects')
    await expect(page.getByText(FAILED)).toBeVisible()
    await page.waitForTimeout(2500)
    await page.evaluate(() => { window.__same = true })
    await retryButton(page).click()
    await expect(retryButton(page)).toHaveText('Trying…')
    await expect(retryButton(page)).toHaveAttribute('aria-disabled', 'true')
    await expect(retryButton(page)).toHaveText('Try again')
    await expect(retryButton(page)).toBeFocused()
    await expect(page.getByText(FAILED)).toBeVisible()
    expect(await page.evaluate(() => window.__same)).toBe(true)
  })
})

test.describe('2: a refused save is not a failed read', () => {
  for (const width of [390, 1440]) {
    test(`deleting the only brand shows the empty state and the save notice at ${width}`, async ({ page }) => {
      watch(page, 'a designer deleting their only brand')
      await page.setViewportSize({ width, height: 800 })
      const brand = half()
      await signIn(page, { plan: 'free', projects: [brand], docs: rows([brand]), deny: [{ path: '/projects', ops: ['set'] }] })
      await go(page, `/projects/${brand.id}`)
      await page.waitForTimeout(500)
      await page.getByRole('button', { name: `Actions for ${brand.name}` }).click()
      await page.getByRole('menuitem', { name: 'Delete…', exact: true }).click()
      const dialog = page.getByRole('dialog')
      await dialog.getByRole('textbox').fill(brand.name)
      await dialog.getByRole('button', { name: 'Permanently delete' }).click()
      await expect(page).toHaveURL(/\/projects$/)
      await expect(empty(page)).toBeVisible()
      const notice = page.locator('[data-testid="sync-notice"][data-sync-channel="projects"]')
      await expect(notice).toBeVisible()
      await expect(page.getByText(FAILED)).toHaveCount(0)
      await expect(empty(page)).toBeVisible()
      if (width === 390) {
        const at = await page.evaluate(() => [document.querySelector('.sync-notice').getBoundingClientRect().bottom, document.querySelector('.pnav-tabs').getBoundingClientRect().top])
        expect(at[0]).toBeLessThanOrEqual(at[1])
      }
    })
  }
})

test.describe('3: a header menu opened by hover', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  const panel = (page) => page.locator('#pnav-mega:not([data-closing])')
  const arrow = (page, name) => page.getByRole('button', { name: `${name} menu`, exact: true })
  const open = async (page, name) => {
    await page.mouse.move(700, 600)
    await page.mouse.move(705, 600)
    await page.locator('.pnav-dest--menu', { hasText: name }).hover()
    await expect(arrow(page, name)).toHaveAttribute('aria-expanded', 'true')
  }

  for (const [where, selector] of [['search', '.pnav-find'], ['Plans', '.pnav-dest-link[data-label="Plans"]'], ['the logo', '.pnav-logo']]) {
    test(`closes when the pointer rests on ${where}`, async ({ page }) => {
      watch(page, 'someone crossing the bar with a mouse')
      await go(page, '/learn/help')
      await open(page, 'Tools')
      await page.locator(selector).hover()
      await expect(arrow(page, 'Tools')).toHaveAttribute('aria-expanded', 'false', { timeout: 1000 })
    })
  }

  test('stays open on the way down into the panel, slowly, and while the pointer is in it', async ({ page }) => {
    watch(page, 'someone moving slowly to a menu row')
    await go(page, '/learn/help')
    await open(page, 'Learn')
    const from = await page.locator('.pnav-dest--menu', { hasText: 'Learn' }).boundingBox()
    const to = await page.locator('#pnav-mega .mx-row').first().boundingBox()
    const a = [from.x + from.width / 2, from.y + from.height / 2]
    const b = [a[0], to.y + to.height / 2]
    for (let i = 1; i <= 30; i += 1) {
      await page.mouse.move(a[0] + ((b[0] - a[0]) * i) / 30, a[1] + ((b[1] - a[1]) * i) / 30)
      await page.waitForTimeout(20)
    }
    await page.waitForTimeout(800)
    await expect(arrow(page, 'Learn')).toHaveAttribute('aria-expanded', 'true')
    await expect(panel(page)).toBeVisible()
  })

  test('a menu opened by a click stays when the pointer leaves the trigger', async ({ page }) => {
    watch(page, 'someone who pressed the menu arrow')
    await go(page, '/learn/help')
    await arrow(page, 'Tools').click()
    await page.locator('.pnav-find').hover()
    await page.waitForTimeout(800)
    await expect(arrow(page, 'Tools')).toHaveAttribute('aria-expanded', 'true')
  })
})
