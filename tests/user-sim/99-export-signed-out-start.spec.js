// A visitor with no account opens Export on a free file, can browse the formats and
// the themes, and is asked to sign in only when they press Export, in the dialog's
// own dock. After signing in the export they asked for goes ahead.
import { KIT_NAMES, kitCard, kitGroup, chooseFormat, exportPanel, primaryButton, dockStatus } from './export-rows.js'
import { test, expect } from './base.js'
import { go, watch, signIn, continueWithEmail } from './helpers.js'
import { mockThemeApi } from './export-theme-mock.js'
import { PRO_TEMPLATE_LINE } from './export-rows.js'

const BOARD = '/create/palette?c=1F4B8E,2E7BB8,3FA9A0'
// Signed out, the screen also asks for the visitor's own colour page as a preview; a file request carries no `preview`.
const fileCalls = (calls) => calls.filter((c) => !c.body.preview)
const SIGNED_OUT_LINE = 'Free with login. Has a “Made with UI L4B” credit.'

async function openFromHeader(page) {
  const opener = page.locator('.pnav-export:visible, .pnav-tab--menu:visible').first()
  await expect(opener).toBeVisible({ timeout: 15000 })
  if (await opener.evaluate((el) => el.classList.contains('pnav-export'))) {
    await opener.click()
  } else {
    await opener.click()
    await page.locator('.pnav-sheet-row', { hasText: 'Export' }).click()
  }
  const panel = exportPanel(page)
  await expect(panel).toBeVisible({ timeout: 15000 })
  return panel
}

const SIZES = [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
  { width: 320, height: 700 },
]

for (const size of SIZES) {
  test.describe(`signed out at ${size.width}px`, () => {
    test.use({ viewport: size })

    test(`opens on Export your brand with Toolbook, the free kit, unlocked; picking Foundry shows its Pro gate, with no page count, and See what Pro adds`, async ({ page }) => {
      watch(page, 'a visitor opening Export before making an account')
      await go(page, BOARD)
      const panel = await openFromHeader(page)
      await expect(panel.getByRole('heading', { name: 'Export your brand' }), 'the dialog did not open on the kits').toBeVisible()
      await expect(kitCard(panel, 'Toolbook'), 'Toolbook is the kit it opens on').toHaveAttribute('aria-pressed', 'true')
      await expect(panel.locator('.xk-gate'), 'no gate on the free kit').toHaveCount(0)
      await expect(primaryButton(panel)).toHaveText('Save as PDF')
      await expect(dockStatus(panel)).toHaveText(SIGNED_OUT_LINE)
      await expect(panel.locator('#ui-login-title'), 'the sign-in is not asked for until a free file is exported').toHaveCount(0)

      await kitCard(panel, 'Foundry').click()
      const gate = panel.locator('.xk-gate')
      await expect(gate.locator('#xk-gate-h')).toHaveText('Your brand in Foundry, with Pro.')
      await expect(gate, 'the menu Pro prompt names no page count').not.toContainText(/\d+\s*pages?/i)
      await expect(primaryButton(panel)).toHaveText('See what Pro adds')
    })

    test('the website shown is marked as the sample, and asking for your own brand opens the log-in', async ({ page }) => {
      watch(page, 'a visitor who has not logged in')
      await go(page, BOARD)
      const panel = await openFromHeader(page)
      // The website is never drawn for a visitor, so it is always the sample.
      await panel.getByRole('group', { name: 'File' }).getByRole('button', { name: 'Website' }).click()
      const whose = panel.getByRole('group', { name: 'Whose brand' })
      await expect(whose.getByRole('button', { name: /UI L4B$/ })).toHaveAttribute('aria-pressed', 'true')
      await expect(whose.getByRole('button', { name: 'Your brand' })).toHaveAttribute('aria-pressed', 'false')
      await expect(panel.getByText(/^Sample website\. Log in to see yours\.?$/)).toBeVisible()
      await whose.getByRole('button', { name: 'Your brand' }).click()
      await expect(panel.locator('#ui-login-title')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(primaryButton(panel)).toHaveText('Download website')
      await expect(whose.getByRole('button', { name: 'Your brand' })).toBeFocused()
    })

    test('can move between the kits: every one but Toolbook is Pro and shows its gate; Toolbook again is free', async ({ page }) => {
      watch(page, 'a visitor trying the kits before making an account')
      await go(page, BOARD)
      const panel = await openFromHeader(page)
      const names = await kitGroup(panel).getByRole('button').evaluateAll((els) => els.map((el) => el.querySelector('.xk-nm').firstChild.textContent))
      expect(names, 'the four kits, in the menu’s order').toEqual(KIT_NAMES)
      for (const gone of ['Label', 'Swiss Field', 'Flyleaf', 'Presentation']) expect(names, `${gone} is an older template, so it is not offered`).not.toContain(gone)
      await expect(kitGroup(panel).locator('.xk-tag:not(.xk-free)'), 'every kit but Toolbook carries the Pro mark').toHaveCount(3)

      for (const name of ['Fieldwork', 'Daybook']) {
        await kitCard(panel, name).click()
        await expect(panel.locator('#xk-gate-h'), name).toHaveText(`Your brand in ${name}, with Pro.`)
        await expect(panel.locator('.xk-gate'), name).not.toContainText(/\d+\s*pages?/i)
        await expect(primaryButton(panel), name).toHaveText('See what Pro adds')
      }

      await kitCard(panel, 'Toolbook').click()
      await expect(panel.locator('.xk-gate'), 'Toolbook is free again').toHaveCount(0)
      await expect(primaryButton(panel)).toHaveText('Save as PDF')
    })

    test('Export opens the sign-in inside the dialog; Escape closes only the panel and keeps the choices', async ({ page }) => {
      watch(page, 'a visitor who presses Export and changes their mind')
      const calls = await mockThemeApi(page)
      await go(page, BOARD)
      const panel = await openFromHeader(page)
      // The free file to export is Toolbook's website.
      await chooseFormat(panel, 'guidelines-html')
      await expect(primaryButton(panel)).toHaveText('Download website')
      await expect(dockStatus(panel)).toHaveText(size.width < 768 ? 'Sample website. Log in to see yours.' : SIGNED_OUT_LINE)
      await primaryButton(panel).click()

      const form = panel.locator('.xd-signin')
      await expect(form, 'the sign-in is not inside the dialog').toBeVisible()
      await expect(page.locator('.ui-modal-overlay'), 'a second modal opened over the dialog').toHaveCount(0)
      await expect(panel.locator('#ui-login-email'), 'focus goes to the first field').toBeFocused()
      expect(fileCalls(calls), 'no file is asked of the server before sign-in').toEqual([])

      await page.keyboard.press('Escape')
      await expect(form).toHaveCount(0)
      await expect(panel, 'Escape closed the whole dialog').toBeVisible()
      await expect(primaryButton(panel), 'focus returns to Export').toBeFocused()
      await expect(primaryButton(panel), 'the Toolbook website is still the pick').toHaveText('Download website')
      await expect(kitCard(panel, 'Toolbook'), 'the kit choice is kept').toHaveAttribute('aria-pressed', 'true')
    })
  })
}

test.describe('signed out, signing in from the dialog', () => {
  test('browsing keeps working, and after a mocked sign-in the export goes ahead', async ({ page }) => {
    watch(page, 'a visitor who signs in to finish an export')
    const calls = await mockThemeApi(page)
    await signIn(page, { plan: 'free', lateSignIn: true, returning: false })
    await go(page, BOARD)
    const panel = await openFromHeader(page)
    // The templates and the formats are usable before any sign-in.
    await chooseFormat(panel, 'guidelines-png')
    await chooseFormat(panel, 'guidelines-html')
    await primaryButton(panel).click()
    await expect(panel.locator('.xd-signin')).toBeVisible()

    // The panel hands the export on when the form reports success, so the sign-in goes through the form
    // (the test double completes the late sign-in on submit), not around it.
    await panel.locator('#ui-login-email').fill('visitor@example.com')
    await continueWithEmail(page, panel)
    await panel.locator('#ui-login-password').fill('correct-horse-battery')
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 30000 }),
      panel.locator('.xd-signin').getByRole('button', { name: 'Log in', exact: true }).click(),
    ])
    expect(download.suggestedFilename()).toMatch(/^untitled-brand-guidelines-.*\.zip$/)
    expect(fileCalls(calls), 'one file request, made after the sign-in').toHaveLength(1)
    await expect(panel.locator('.xd-signin')).toHaveCount(0)
  })
})
