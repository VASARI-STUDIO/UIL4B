// A visitor with no account opens Export on a free file, can browse the formats and
// the themes, and is asked to sign in only when they press Export, in the dialog's
// own dock. After signing in the export they asked for goes ahead.
import { KIT_NAMES, kitCard, kitGroup, chooseFormat, chooseTemplate, expectTemplate, exportPanel, primaryButton, dockStatus, categoryRadio, fileGroup, readTemplates, typeRadio } from './export-rows.js'
import { test, expect } from './base.js'
import { go, watch, signIn, continueWithEmail } from './helpers.js'
import { mockThemeApi } from './export-theme-mock.js'
import { PRO_TEMPLATE_LINE } from './export-rows.js'

const BOARD = '/create/palette?c=1F4B8E,2E7BB8,3FA9A0'

async function openFromHeader(page) {
  const opener = page.locator('.pnav-export:visible, .pnav-mobile:visible').first()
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

/** The template in use: read from the pressed card in the templates grid. */
async function expectTheme(panel, name) {
  await expectTemplate(panel, name)
}

/** Pick a template the way Flow B offers it: View templates, then the card. */
async function chooseTheme(page, panel, name) {
  await chooseTemplate(panel, name)
  await expectTheme(panel, name)
}

/** The start: the Guidelines tab on the PDF file (the kit it opens on is Pro, so its prompt shows). */
async function expectFreeStart(panel, why) {
  await expect(categoryRadio(panel, 'Guidelines'), why).toHaveAttribute('aria-selected', 'true')
  await expect(fileGroup(panel, 'Guidelines').getByRole('radio', { name: /^PDF/ }), why).toHaveAttribute('aria-checked', 'true')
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

    test(`opens on Export your brand with Toolbook, the free kit, unlocked; picking Foundry shows its Pro gate, with no page count, and Upgrade to Pro`, async ({ page }) => {
      watch(page, 'a visitor opening Export before making an account')
      await go(page, BOARD)
      const panel = await openFromHeader(page)
      await expect(panel.getByRole('heading', { name: 'Export your brand' }), 'the dialog did not open on the kits').toBeVisible()
      await expect(kitCard(panel, 'Toolbook'), 'Toolbook is the kit it opens on').toHaveAttribute('aria-pressed', 'true')
      await expect(panel.locator('.xk-gate'), 'no gate on the free kit').toHaveCount(0)
      await expect(primaryButton(panel)).toHaveText('Log in to export')
      await expect(dockStatus(panel)).toHaveText('Toolbook is free. Log in to download it.')
      await expect(panel.locator('#ui-login-title'), 'the sign-in is not asked for until a free file is exported').toHaveCount(0)

      await kitCard(panel, 'Foundry').click()
      const gate = panel.locator('.xk-gate')
      await expect(gate.locator('h2')).toHaveText('Foundry is part of Pro')
      await expect(gate, 'the menu Pro prompt names no page count').not.toContainText(/\d+\s*pages?/i)
      await expect(primaryButton(panel)).toHaveText('Upgrade to Pro')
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
        await expect(panel.locator('.xk-gate h2'), name).toHaveText(`${name} is part of Pro`)
        await expect(panel.locator('.xk-gate'), name).not.toContainText(/\d+\s*pages?/i)
        await expect(primaryButton(panel), name).toHaveText('Upgrade to Pro')
      }

      await kitCard(panel, 'Toolbook').click()
      await expect(panel.locator('.xk-gate'), 'Toolbook is free again').toHaveCount(0)
      await expect(primaryButton(panel)).toHaveText('Log in to export')
    })

    test('Export opens the sign-in inside the dialog; Escape closes only the panel and keeps the choices', async ({ page }) => {
      watch(page, 'a visitor who presses Export and changes their mind')
      const calls = await mockThemeApi(page)
      await go(page, BOARD)
      const panel = await openFromHeader(page)
      // The guidelines open on a Pro kit now, so the free file to export is the UI kit in Standards.
      await chooseFormat(panel, 'kit')
      await expect(primaryButton(panel)).toHaveText('Log in to export')
      await primaryButton(panel).click()

      const form = panel.locator('.xd-signin')
      await expect(form, 'the sign-in is not inside the dialog').toBeVisible()
      await expect(page.locator('.ui-modal-overlay'), 'a second modal opened over the dialog').toHaveCount(0)
      await expect(panel.locator('#ui-login-email'), 'focus goes to the first field').toBeFocused()
      expect(calls, 'nothing is asked of the server before sign-in').toEqual([])

      await page.keyboard.press('Escape')
      await expect(form).toHaveCount(0)
      await expect(panel, 'Escape closed the whole dialog').toBeVisible()
      await expect(primaryButton(panel), 'focus returns to Export').toBeFocused()
      await expect(primaryButton(panel), 'the UI kit is still the pick').toHaveText('Log in to export')
      await expect(typeRadio(panel, 'UI'), 'the choice is kept').toHaveAttribute('aria-checked', 'true')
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
    await chooseFormat(panel, 'css')
    await chooseFormat(panel, 'kit')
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
    expect(download.suggestedFilename()).toBe('untitled-ui-kit-04-standards.zip')
    expect(calls.map((c) => c.body)).toEqual([expect.objectContaining({ theme: '04-standards', row: 'ui-kit', format: 'zip' })])
    await expect(panel.locator('.xd-signin')).toHaveCount(0)
  })
})
