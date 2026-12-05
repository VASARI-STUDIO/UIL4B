// /create/semantic-color: Copy CSS, and Export opening the shared dialog.
//
// The page's own Download menu (Download CSS, Download HTML) is gone (SPEC section 2, "Three export
// paths", and 3.1 item 1). Its two jobs now have two homes, and this file holds both:
//   * Copy CSS (toolbar on desktop, a square icon in the dock on a phone) is free and puts the
//     semantic-only CSS on the clipboard;
//   * Export (the one accent button) opens the shared export dialog on Code > Tokens, CSS
//     stylesheet, "Semantic colours only". Its Export CSS button needs an account, and the file it
//     hands over is exactly what Copy CSS copies.
//
// NOT CARRIED OVER: the Download menu's keyboard case (arrows wrapping over two rows) and the
// "Download HTML" swatch sheet. Nothing on the page replaces either (src/utils/semanticExport.js,
// which built that sheet, is no longer imported; SPEC line 30 lists a "reference sheet" as an
// export file but the dialog has none for this page). The file's role-by-step coverage is kept
// against the CSS file instead.
//
// MUTATIONS (each should turn a case red):
//   * drop the `copy-css` item from `items` in ColorStudio -> no Copy CSS on the row (1440) or in the dock (390)
//   * build `tokensCSS` with another scope or without `modes` -> "the CSS file is exactly what Copy CSS copies"
//   * point EXPORT_PRESET at another file -> the dialog does not open on the CSS stylesheet
//   * call the download without the account gate -> "signed out, Export CSS shows the account prompt"
//   * stop setting `exportOpen` on the Export button -> the keyboard case
import fs from 'node:fs'
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'

const ROUTE = '/create/semantic-color'
const ROLES = ['success', 'warning', 'error', 'info']
const STEPS = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900']

const copyCss = (page) => page.getByRole('button', { name: 'Copy CSS', exact: true })
const exportBtn = (page) => page.locator('.tl-btn--accent', { hasText: 'Export' })
const dialog = (page) => page.getByRole('dialog', { name: /^Export/ })
const loginOpen = (page) => page.evaluate(() => !!document.querySelector('#ui-login-title'))
const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText())

async function open(page, width = 1440, height = 900) {
  await page.setViewportSize({ width, height })
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
  await go(page, ROUTE)
  await expect(page.getByRole('region', { name: 'Contrast pairs' })).toBeVisible()
  await expect(page.locator('[data-tool-toolbar]')).not.toHaveClass(/is-measuring/)
}

// Where the toolbar's children sit: one row means one centre line.
async function readRow(page) {
  return page.locator('[data-tool-toolbar]').evaluate((bar) => {
    const kids = [...bar.children].filter((el) => {
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && getComputedStyle(el).position !== 'absolute'
    })
    const centres = kids.map((el) => Math.round(el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2))
    return {
      spread: Math.max(...centres) - Math.min(...centres),
      right: Math.round(Math.max(...kids.map((el) => el.getBoundingClientRect().right))),
      vw: window.innerWidth,
      height: Math.round(bar.getBoundingClientRect().height),
    }
  })
}

// The dialog's own Export CSS button hands over a file: take it and read it.
async function takeCssFile(page) {
  const [download] = await Promise.all([page.waitForEvent('download'), dialog(page).getByRole('button', { name: 'Export CSS' }).click()])
  return { name: download.suggestedFilename(), text: fs.readFileSync(await download.path(), 'utf8') }
}

test.describe('Semantic Colour · Copy CSS and Export', () => {
  test('1440: Copy CSS is on the toolbar row, Export is the one accent fill, and the Download menu is gone', async ({ page }) => {
    watch(page, 'designer looking for the CSS')
    await open(page, 1440)
    await expect(copyCss(page), 'Copy CSS is not on the toolbar').toBeVisible()
    await expect(exportBtn(page)).toHaveCount(1)
    await expect(copyCss(page), 'the page has one accent fill, Export').not.toHaveClass(/tl-btn--accent/)
    await expect(page.locator('.tl-export-btn'), 'the Download menu is back').toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Download', exact: true })).toHaveCount(0)
    const r = await readRow(page)
    expect(r.spread, 'toolbar children sit on more than one line').toBeLessThanOrEqual(2)
    expect(r.height, 'the toolbar is a second row tall').toBeLessThan(72)
    expect(r.right, 'the toolbar runs past the screen').toBeLessThanOrEqual(r.vw)
  })

  test('390: Copy CSS and Export are both in the dock, the row does not wrap, targets are 44px', async ({ page }) => {
    watch(page, 'phone user looking for the CSS')
    await open(page, 390, 844)
    const r = await readRow(page)
    expect(r.spread, 'toolbar children sit on more than one line').toBeLessThanOrEqual(2)
    expect(r.height, 'the toolbar is a second row tall').toBeLessThan(72)
    expect(r.right, 'the toolbar runs past the screen').toBeLessThanOrEqual(r.vw)

    const dock = page.locator('[data-tl-dock]')
    for (const control of [dock.getByRole('button', { name: 'Copy CSS', exact: true }), dock.getByRole('button', { name: 'Export', exact: true })]) {
      const box = await control.boundingBox()
      expect(box, 'a dock control is not on screen').toBeTruthy()
      expect(box.height, 'a dock control is under the 44px touch floor').toBeGreaterThanOrEqual(44)
      expect(box.width, 'a dock control is under the 44px touch floor').toBeGreaterThanOrEqual(44)
    }
    await expect(page.locator('[data-tool-toolbar]').getByRole('button', { name: 'Copy CSS', exact: true }), 'Copy CSS is on the row and in the dock').toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), 'the page scrolls sideways').toBe(false)
  })

  test('signed out, Export CSS shows the account prompt and hands over no file; Copy CSS and Copy file need none', async ({ page }) => {
    watch(page, 'someone trying the tool before signing up')
    await open(page, 1440)
    const downloads = []
    page.on('download', (d) => downloads.push(d.suggestedFilename()))

    // Export opens the shared dialog on the semantic-only CSS stylesheet.
    await exportBtn(page).click()
    const panel = dialog(page)
    await expect(panel).toBeVisible()
    await expect(panel.getByRole('radio', { name: 'Code', exact: true })).toBeChecked()
    await expect(panel.getByRole('tab', { name: /^Tokens,/ })).toHaveAttribute('aria-selected', 'true')
    await expect(panel.getByRole('radiogroup', { name: 'Tokens file type' }).getByRole('radio', { name: 'CSS stylesheet' })).toBeChecked()
    await expect(panel.getByRole('radiogroup', { name: 'Colours in the file' }).getByRole('radio', { name: 'Semantic colours only' })).toBeChecked()

    await panel.getByRole('button', { name: 'Log in to export' }).click()
    await expect(page.locator('#ui-login-title'), 'Log in to export was a dead button signed out').toBeVisible({ timeout: 10000 })
    await page.keyboard.press('Escape')
    await expect(page.locator('#ui-login-title')).toHaveCount(0)
    expect(downloads, 'a file left without an account').toEqual([])

    // The dialog's Copy file is free, and so is Copy CSS on the page.
    await panel.getByRole('button', { name: 'Copy file' }).click()
    await expect.poll(() => clipboard(page)).toMatch(/:root \{/)
    expect(await loginOpen(page), 'copying is free; it must not open the sign-in dialog').toBe(false)
    await panel.getByRole('button', { name: 'Close export' }).click()
    await expect(panel).toHaveCount(0)
    await page.evaluate(() => navigator.clipboard.writeText(''))
    await copyCss(page).click()
    await expect.poll(() => clipboard(page)).toMatch(/:root \{/)
    expect(await loginOpen(page), 'copying is free; it must not open the sign-in dialog').toBe(false)
  })

  test('signed in, the CSS file is exactly what Copy CSS copies and it holds every visible role and step', async ({ page }) => {
    watch(page, 'designer with an account')
    await signIn(page, { plan: 'free' })
    await open(page, 1440)

    await copyCss(page).click()
    await expect.poll(() => clipboard(page)).toMatch(/:root \{/)
    const copied = await clipboard(page)

    await exportBtn(page).click()
    await expect(dialog(page).getByText('Log in to export'), 'signed in, the dock asks for no account').toHaveCount(0)
    const file = await takeCssFile(page)
    expect(file.name).toMatch(/\.css$/)
    const lf = (s) => s.replace(/\r\n/g, '\n').trim()
    expect(lf(file.text), 'the file is not the text Copy CSS copies').toBe(lf(copied))
    expect(file.text, 'no hidden palette or tint variables').not.toMatch(/--tint-|--color-(primary|secondary|accent|neutral|surface):/)

    // Every visible role and step: its variable, with a hex.
    for (const role of ROLES) {
      for (const step of STEPS) {
        const name = `--color-${role}-${step}`
        expect(file.text, `${name} is missing from the CSS file`).toMatch(new RegExp(`${name}:\\s*#[0-9a-fA-F]{6};`))
      }
    }
    expect(await loginOpen(page)).toBe(false)
  })

  test('keyboard: Enter on Export opens the dialog with focus inside it, Escape closes it and refocuses Export', async ({ page }) => {
    watch(page, 'keyboard user')
    await open(page, 1440)
    await exportBtn(page).focus()
    await page.keyboard.press('Enter')
    const panel = dialog(page)
    await expect(panel).toBeVisible()
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')), { message: 'focus did not move into the dialog' }).toBe(true)
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
    await expect(exportBtn(page)).toBeFocused()

    // Copy CSS is a real button: Enter copies.
    await page.evaluate(() => navigator.clipboard.writeText(''))
    await copyCss(page).focus()
    await page.keyboard.press('Enter')
    await expect.poll(() => clipboard(page)).toMatch(/:root \{/)
  })
})
