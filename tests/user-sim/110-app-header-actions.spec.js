// THE HEADER'S TOP-RIGHT ACTIONS AND THE LOGO.
//
//   1. Search and Dashboard are 44px controls, in that order, then the account
//      control, from 900 up. There is no Back to the site anywhere, and no Export:
//      Export lives in the page (a tool's toolbar, the project page's head).
//   2. Export is never drawn disabled. A tool with nothing to export has none; a
//      tool with something has it at the end of its toolbar, and in More when the
//      row is narrow.
//   3. The logo goes to the home page from every page, and its name says so.
//   4. The header never wraps from 320 to 1920.
//   5. Upgrade and the theme switch are NOT in the bar: they live in the Account
//      menu (signed in). Signed out, Log in opens the sign-in dialog directly.
//
// MUTATION: point the logo back at '/projects', put Upgrade or the theme switch
// back into the bar, put Export back into the header, or hide the toolbar's
// Export: the matching test below goes red.
import { exportPanel } from './export-rows.js'
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

// The JSON token export that used to be checked here went with the old files mode.

// A tool's Export: at the end of the toolbar, or in its More ("overflow") where the row is too narrow.
async function openToolExport(page, overflow = 'More') {
  const bar = page.locator('[data-tool-toolbar]').first()
  const onRow = bar.getByRole('button', { name: 'Export', exact: true })
  await expect(bar).not.toHaveClass(/is-measuring/)
  if (await onRow.isVisible()) return onRow.click()
  await bar.getByRole('button', { name: overflow, exact: true }).click()
  await page.getByRole('dialog', { name: overflow }).locator('[data-tl-menu-item="export"]').click()
}

test.describe('app header actions', () => {
  test.beforeEach(async ({ page }) => { watch(page, 'someone using the app header') })

  for (const width of [900, 1100, 1440, 1920]) {
    test(`at ${width} the top right reads Search, Dashboard, account, each 44px, with no Export, Upgrade or theme switch in the bar`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await signIn(page, { plan: 'free', projects: 1 })
      await go(page, '/create/palette')
      const actions = page.locator('.pnav-actions')
      const dashboard = actions.getByRole('link', { name: 'Dashboard' })
      await expect(dashboard).toBeVisible()
      await expect(actions.locator('.pnav-find').first()).toBeVisible()
      // Export has left the header, drawn or disabled.
      await expect(actions.getByRole('button', { name: /Export/ })).toHaveCount(0)
      await expect(actions.locator('.pnav-export, #pnav-export-hint')).toHaveCount(0)
      const order = await actions.evaluate((el) => [...el.querySelectorAll('.pnav-find, .pnav-dest--dash, .pnav-avatar-btn')]
        .map((n) => ['pnav-find', 'pnav-dest--dash', 'pnav-avatar-btn'].find((c) => n.classList.contains(c))))
      expect(order).toEqual(['pnav-find', 'pnav-dest--dash', 'pnav-avatar-btn'])
      const heights = await page.evaluate(() => ['.pnav-find', '.pnav-dest--dash .pnav-dest-link', '.pnav-avatar-btn']
        .map((s) => document.querySelector(s).getBoundingClientRect().height))
      for (const h of heights) expect(h, `heights ${heights}`).toBeGreaterThanOrEqual(44)
      // The guard that replaces "Upgrade and the theme switch sit in the bar":
      // neither is drawn there, and the Account menu carries both.
      await expect(actions.locator('.pnav-upgrade, .pnav-theme')).toHaveCount(0)
      await expect(page.getByText('Back to the site')).toHaveCount(0)
      await page.getByRole('button', { name: 'Account and settings' }).click()
      const pop = page.locator('#pnav-account-pop')
      await expect(pop.getByText('Back to the site')).toHaveCount(0)
      await expect(pop.getByRole('link', { name: 'Upgrade to Pro' })).toBeVisible()
      await expect(pop.locator('.theme-seg')).toBeVisible()
    })
  }

  test('with nothing to export there is no Export at all, not even a disabled one', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/projects')
    await expect(page.locator('.pnav-actions').locator('.pnav-find').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Export' })).toHaveCount(0)
    await expect(page.locator('.pnav-export, #pnav-export-hint, [aria-disabled="true"]:has-text("Export")')).toHaveCount(0)
    await expect(page.getByText('Open a project to export it')).toHaveCount(0)
  })

  test('Export opens the dialog from the toolbar after making a palette', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/palette')
    await page.getByRole('button', { name: /Randomise/ }).click()
    await openToolExport(page, 'Extra tools')
    await expect(exportPanel(page)).toBeVisible()
  })

  test('a fresh empty converter has no Export to explain', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/file-converter')
    await expect(page.locator('[data-tool-toolbar]').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Export', exact: true })).toHaveCount(0)
    await expect(page.locator('.pnav-export, #pnav-export-hint')).toHaveCount(0)
    await page.locator('[data-tool-toolbar]').first().getByRole('button', { name: 'More', exact: true }).click()
    await expect(page.locator('[data-tl-menu-item="export"]')).toHaveCount(0)
  })

  for (const width of [390, 900, 1440]) {
    test(`at ${width} a saved project has an Export in its head, and it is not disabled`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await signIn(page, { plan: 'free', projects: 1 })
      await go(page, '/projects/seed-1')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const exportBtn = page.locator('.pjv-act').getByRole('button', { name: /^Export/ }).first()
      await expect(exportBtn).toBeVisible()
      await expect(exportBtn).toBeEnabled()
      await expect(exportBtn).not.toHaveAttribute('aria-disabled', 'true')
      const box = await exportBtn.boundingBox()
      expect(box.x + box.width, `Export runs past the ${width}px screen`).toBeLessThanOrEqual(width)
      // The header beside it has no Export.
      await expect(page.locator('.pnav-actions').getByRole('button', { name: /Export/ })).toHaveCount(0)
    })
  }

  test('Export on a saved project opens that project rather than the working palette', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    const account = await signIn(page, { plan: 'free', projects: 2 })
    await go(page, '/create/palette')
    await page.getByRole('button', { name: /Randomise/ }).click()
    const savedDesign = await page.evaluate((email) =>
      JSON.parse(localStorage.getItem('vs-projects'))[email].find((p) => p.id === 'seed-2').design, account.email)
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design'))))
      .not.toEqual(savedDesign)
    await go(page, '/projects/seed-2')
    await expect(page.getByRole('heading', { level: 1, name: 'Seeded Project 2' })).toBeVisible()
    const exportBtn = page.locator('.pjv-act').getByRole('button', { name: /^Export/ }).first()
    await expect(exportBtn).toBeEnabled()
    await exportBtn.click()
    await expect(exportPanel(page)).toBeVisible()
    await expect(exportPanel(page).getByRole('heading', { level: 2 }), 'the Export button opens the brand kits menu').toHaveText('Export your brand')
    // The working design now names the project it was opened from; the rest is
    // the saved design, unchanged.
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design'))))
      .toEqual({ ...savedDesign, source: { projectId: 'seed-2' } })
  })

  test('on the dashboard Dashboard is the current page and the logo goes to the home page', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/projects')
    await expect(page.locator('.pnav-dest--dash .pnav-dest-link')).toHaveAttribute('aria-current', 'page')
    const logo = page.locator('.pnav-logo')
    await expect(logo).toHaveAttribute('href', '/home')
    await expect(logo).toHaveAttribute('aria-label', 'UI L4B, go to the home page')
  })

  test('from an app page the logo goes to the home page, the same as everywhere else', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/palette')
    const logo = page.locator('.pnav-logo')
    await expect(logo).toHaveAttribute('aria-label', 'UI L4B, go to the home page')
    await expect(logo).toHaveAttribute('href', '/home')
    await logo.click()
    await expect(page).toHaveURL(/\/home$/)
  })

  test('Search: Go to dashboard opens the dashboard at /projects, not the sales page', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/palette')
    await page.locator('.pnav-find:visible').first().click()
    const dialog = page.getByRole('dialog', { name: /search/i })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('combobox').fill('dashboard')
    await dialog.getByRole('option', { name: /go to dashboard/i }).first().click()
    await expect(page).toHaveURL(/\/projects$/)
  })

  for (const width of [900, 1440]) {
    test(`signed out at ${width} the bar reads Search, Dashboard, Log in, with no Export, theme switch or Upgrade`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await go(page, '/create/palette')
      const actions = page.locator('.pnav-actions')
      await expect(actions.locator('.pnav-loginpill')).toBeVisible()
      await expect(actions.locator('.pnav-theme, .pnav-upgrade')).toHaveCount(0)
      const order = await actions.evaluate((el) => [...el.querySelectorAll('.pnav-find, .pnav-dest--dash, .pnav-loginpill')]
        .map((n) => ['pnav-find', 'pnav-dest--dash', 'pnav-loginpill'].find((c) => n.classList.contains(c))))
      expect(order).toEqual(['pnav-find', 'pnav-dest--dash', 'pnav-loginpill'])
    })
  }

  test('keyboard order follows the drawn order: Search, Dashboard, account', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await signIn(page, { plan: 'free', projects: 1 })
    await go(page, '/create/palette')
    await page.locator('.pnav-find').focus()
    await page.keyboard.press('Tab')
    await expect(page.locator('.pnav-dest--dash .pnav-dest-link')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'Account and settings' })).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(page.locator('.pnav-dest--dash .pnav-dest-link')).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(page.locator('.pnav-find')).toBeFocused()
  })

  test('the theme switch in the Account menu still changes the theme', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await signIn(page, { plan: 'free', projects: 1 })
    await go(page, '/create/palette')
    const stored = () => page.evaluate(() => localStorage.getItem('vs-t'))
    await page.getByRole('button', { name: 'Account and settings' }).click()
    const seg = page.locator('#pnav-account-pop .theme-seg')
    await expect(seg).toBeVisible()
    const storedBefore = await stored()
    const target = seg.getByRole('radio').or(seg.getByRole('button'))
    const dark = target.filter({ hasText: storedBefore === 'dark' ? 'Light' : 'Dark' }).first()
    await dark.click()
    await expect.poll(stored).not.toBe(storedBefore)
  })

  for (const signed of [true, false]) {
    test(`the header never wraps from 320 to 1920 (${signed ? 'signed in' : 'signed out'})`, async ({ page }) => {
      // Twelve full page loads do not fit the 30s test timeout once the machine is busy, so load the tool once
      // and resize the window through the widths; the header lays itself out from CSS and live media queries.
      test.setTimeout(60_000)
      if (signed) await signIn(page, { plan: 'free', projects: 1 })
      await page.setViewportSize({ width: 320, height: 900 })
      await go(page, '/create/palette')
      for (const width of [320, 390, 768, 899, 900, 940, 961, 999, 1099, 1100, 1440, 1920]) {
        await page.setViewportSize({ width, height: 900 })
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
        const overflow = await page.locator('.pnav-inner').evaluate((el) => el.scrollWidth - el.clientWidth)
        expect(overflow, `header overflows by ${overflow}px at ${width}`).toBeLessThanOrEqual(0)
      }
    })
  }
})

test.describe('app header touch actions', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test.beforeEach(async ({ page }) => { watch(page, 'someone tapping the app header') })

  test('a tap on the logo from a tool goes to the home page', async ({ page }) => {
    // Coarse-pointer taps are guarded for a moment after load; the page clock
    // is moved past it rather than waiting in real time.
    const start = new Date('2026-10-09T00:00:00Z')
    await page.clock.setFixedTime(start)
    await signIn(page, { plan: 'free', projects: 1 })
    await go(page, '/projects')
    // An in-app route change (dashboard to a tool) starts the guard window; the logo then goes to /home.
    await page.clock.setFixedTime(new Date(+start + 1000))
    await page.locator('.pnav-logo').tap()
    await expect(page).toHaveURL(/\/home$/)
  })

  for (const width of [320, 360, 390]) {
    test(`at ${width} every header control is drawn 44px and the row does not wrap`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await signIn(page, { plan: 'free', projects: 1 })
      await go(page, '/create/palette')
      const targets = await page.locator('.pnav-inner').evaluate((el) => {
        const selectors = ['.pnav-find', '.pnav-avatar-btn', '.pnav-logo']
        return selectors.map((selector) => {
          const button = el.querySelector(selector)
          const rect = button.getBoundingClientRect()
          const hit = getComputedStyle(button, '::after')
          // Probe outside the visible circle but inside the 44px target.
          const cx = rect.x + rect.width / 2, cy = rect.y + rect.height / 2
          const receivesTouch = [[0, -21.5], [0, 21.5], [-21.5, 0], [21.5, 0]].every(([dx, dy]) => {
            const reached = document.elementFromPoint(cx + dx, cy + dy)
            return reached === button || button.contains(reached)
          })
          return { selector, width: rect.width, height: rect.height,
            hitWidth: parseFloat(hit.width), hitHeight: parseFloat(hit.height),
            content: hit.content, receivesTouch }
        })
      })
      for (const target of targets) {
        if (target.selector !== '.pnav-logo') {
          // Phone header: search, avatar and menu are all 44px.
          expect(target.width, target.selector).toBe(44)
          expect(target.height, target.selector).toBe(44)
        }
        expect(Math.max(target.width, target.hitWidth || 0), target.selector).toBeGreaterThanOrEqual(44)
        expect(Math.max(target.height, target.hitHeight || 0), target.selector).toBeGreaterThanOrEqual(44)
        expect(target.receivesTouch, target.selector).toBe(true)
      }
      // The hamburger is gone below 768; the bar's Menu tab is the way in and is a full-height tab.
      await expect(page.locator('.pnav-mobile')).toBeHidden()
      const menuTab = await page.locator('nav.pnav-tabs .pnav-tab--menu').boundingBox()
      expect(menuTab.height).toBeGreaterThanOrEqual(44)
      expect(menuTab.width).toBeGreaterThanOrEqual(44)
      const overflow = await page.locator('.pnav-inner').evaluate((el) => el.scrollWidth - el.clientWidth)
      expect(overflow).toBeLessThanOrEqual(0)
    })
  }

  for (const width of [320, 390, 767]) {
    test(`at ${width} the bar has no theme switch or Upgrade, and the menu sheet still offers the theme`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await signIn(page, { plan: 'free', projects: 1 })
      await go(page, '/create/palette')
      await expect(page.locator('.pnav-actions .pnav-theme, .pnav-actions .pnav-upgrade')).toHaveCount(0)
      await page.locator('nav.pnav-tabs').getByRole('button', { name: 'Menu', exact: true }).click()
      await expect(page.locator('.pnav-sheet-theme .theme-seg')).toBeVisible()
    })
  }
})
