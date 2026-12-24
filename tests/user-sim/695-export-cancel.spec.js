// THE EXPORT WINDOW NEVER TRAPS, AND ITS WAIT HOLDS.
//
// The document route is answered here: silent for the cancel tests, 429 or 500 for the others. A kit's preview pages come from another request.
//
// Seen to fail: make requestClose return while busy without cancelling (Escape and Back); drop `=== false` from useCloseOnBack (Back twice);
// drop the e.detail check on Cancel (the double-click);
// set retryIn to 0 in useExportRunner or useKitPageExport `reset` (the countdowns); drop toPrimary (focus); use `disabled` on Download PNG (the sheet).
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { exportPanel, primaryButton, filePill, kitCard, dockStatus, chooseKit } from './export-rows.js'
import { routeKitPage } from './kit-page-route.js'

const project = () => {
  const now = new Date().toISOString()
  return { id: 'tidewater', name: 'Tidewater', design: structuredClone(DEFAULT_DESIGN), createdAt: now, updatedAt: now }
}

/** Opens the window as Pro. `answer(route)` settles each request for a file; every other export request is refused, so the preview shows its samples. */
async function openWindow(page, answer) {
  watch(page, 'a Pro designer whose export is slow or refused')
  await page.context().addInitScript(() => { window.print = () => {} })
  const asked = []
  await page.route((url) => url.pathname === '/api/ai' && url.searchParams.get('export') === 'document', async (route) => {
    asked.push(route.request().postDataJSON())
    await answer(route)
  })
  await signIn(page, { plan: 'pro', projects: [project()] })
  await go(page, '/projects/tidewater')
  await page.locator('.pjv-go').first().click()
  // Export is live once the tool itself has arrived.
  await expect(page.getByRole('heading', { level: 1, name: 'Palette Generator' })).toBeVisible()
  await page.getByRole('button', { name: /^Export/ }).first().click()
  const panel = exportPanel(page)
  await expect(panel).toBeVisible()
  await chooseKit(panel, 'Foundry', 'guidelines-html')
  return { panel, asked }
}
const refuse = (status, code, headers = {}) => (route) => route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify({ code }) })
const silent = () => new Promise(() => {})
// While a file is being made the choices give way to this heading, and Cancel takes the main button's place.
const making = (panel) => panel.getByRole('heading', { name: /^Making your/ })

for (const [width, height] of [[390, 664], [1440, 900]]) {
  test.describe(`a server that never answers, at ${width}x${height}`, () => {
    test.use({ viewport: { width, height } })
    const ways = {
      'the Cancel button': (page, panel) => panel.getByRole('button', { name: 'Cancel', exact: true }).click(),
      Escape: (page) => page.keyboard.press('Escape'),
      'the X': (page, panel) => panel.getByRole('button', { name: 'Close', exact: true }).click(),
      Back: (page) => page.goBack(),
    }
    for (const [way, leave] of Object.entries(ways)) {
      test(`${way} cancels, says so, and leaves the window ready`, async ({ page }) => {
        const { panel, asked } = await openWindow(page, silent)
        const here = page.url()
        await primaryButton(panel).click()
        await expect(making(panel)).toBeVisible()
        await expect(panel.getByRole('button', { name: 'Cancel', exact: true })).toBeInViewport({ ratio: 1 })
        await expect.poll(() => asked.length).toBe(1)
        await leave(page, panel)
        await expect(dockStatus(panel)).toContainText('Export cancelled. Nothing was downloaded.')
        await expect(primaryButton(panel)).toHaveText('Download website')
        await expect(primaryButton(panel)).toBeFocused()
        // it can be pressed again, and Back then closes the window without leaving the page
        await primaryButton(panel).click()
        await expect.poll(() => asked.length).toBe(2)
        await panel.getByRole('button', { name: 'Cancel', exact: true }).click()
        await expect(primaryButton(panel)).toHaveText('Download website')
        await page.goBack()
        await expect(panel).toBeHidden()
        expect(page.url()).toBe(here)
      })
    }
  })
}

for (const [width, height] of [[390, 600], [360, 640], [820, 1100], [1440, 900]]) test(`a double-click exports once and does not cancel, and one on Cancel cancels once, at ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  const { panel, asked } = await openWindow(page, silent)
  // near the top edge, where Cancel comes to sit under the pointer on a phone
  const at = await primaryButton(panel).boundingBox()
  await page.mouse.dblclick(at.x + at.width / 2, at.y + 8, { delay: 40 })
  await expect(making(panel)).toBeVisible()
  await page.waitForTimeout(300)
  await expect(making(panel), 'the second click did not cancel').toBeVisible()
  expect(asked).toHaveLength(1)
  const cancel = await panel.getByRole('button', { name: 'Cancel', exact: true }).boundingBox()
  await page.mouse.dblclick(cancel.x + cancel.width / 2, cancel.y + cancel.height / 2, { delay: 20 })
  await expect(dockStatus(panel)).toContainText('Export cancelled')
  await page.waitForTimeout(300)
  expect(asked, 'no second export').toHaveLength(1)
})

test('a press on the veil during an export keeps the keyboard in the window', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const { panel } = await openWindow(page, silent)
  await primaryButton(panel).click()
  await page.mouse.click(6, 450)
  await expect(making(panel)).toBeVisible()
  expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true)
})

test('a long export says it is still working', async ({ page }) => {
  await page.clock.install()
  const { panel } = await openWindow(page, silent)
  await primaryButton(panel).click()
  await expect(making(panel)).toBeVisible()
  await page.clock.runFor(16_000)
  await expect(panel.locator('.xk-run')).toContainText('Still working')
  await page.clock.runFor(110_000)
  await expect(panel.getByRole('alert')).toContainText('This was taking too long, so we stopped it. Try again. Nothing was downloaded.')
  await expect(primaryButton(panel)).toHaveText('Try again')
})

test('the wait after too many exports holds when the shape or kit changes', async ({ page }) => {
  const { panel, asked } = await openWindow(page, refuse(429, 'rate_limited', { 'Retry-After': '90' }))
  await primaryButton(panel).click()
  await expect(primaryButton(panel)).toHaveText(/^Try again in 1:/)
  await expect(panel.getByRole('group', { name: 'A short wait, then export again' })).toContainText('Your choices are kept')
  await expect(primaryButton(panel).locator('xpath=ancestor::*[@role="alert" or @role="status" or @aria-live]'), 'the countdown is not read out each second').toHaveCount(0)
  await panel.getByRole('button', { name: 'Change file' }).click()
  await filePill(panel, 'Book').click()
  await expect(primaryButton(panel)).toHaveText(/^Try again in 1:/)
  await kitCard(panel, 'Daybook').click()
  await expect(primaryButton(panel)).toHaveText(/^Try again in 1:/)
  await expect(dockStatus(panel)).toContainText('Your choices are kept')
  await primaryButton(panel).click({ force: true })
  expect(asked, 'no second request while waiting').toHaveLength(1)
})

test('after "Get the website instead" the keyboard is on the export button', async ({ page }) => {
  const { panel } = await openWindow(page, refuse(500, 'build_failed'))
  await filePill(panel, 'Book').click()
  await primaryButton(panel).click()
  await panel.getByRole('button', { name: 'Get the website instead' }).focus()
  await page.keyboard.press('Enter')
  await expect(primaryButton(panel)).toHaveText('Download website')
  await expect(primaryButton(panel)).toBeFocused()
})

test('the page sheet: focus stays on Download PNG through a refusal, and its wait holds for another look', async ({ page }) => {
  watch(page, 'a Pro designer saving one page')
  await signIn(page, { plan: 'pro' })
  await routeKitPage(page, { plan: { id: 'pro' } })
  let wait = '0'
  // the file request, not the previews
  await page.route(/\/api\/ai\?export=document/, (route) => (route.request().postDataJSON()?.preview
    ? route.fallback()
    : route.fulfill({ status: wait === '0' ? 500 : 429, headers: wait === '0' ? {} : { 'Retry-After': wait }, contentType: 'application/json', body: JSON.stringify({ code: wait === '0' ? 'build_failed' : 'rate_limited' }) })))
  await go(page, '/create/palette')
  await page.getByRole('button', { name: 'Save or share' }).click()
  await page.getByRole('dialog', { name: 'Save, share and export this palette' }).getByRole('button', { name: /Download colour page/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Download colour page' })
  const button = sheet.locator('.kps-btn--primary')
  await expect(button).toHaveText('Download PNG')
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(sheet.getByRole('alert')).toContainText('didn’t build')
  await expect(button).toBeFocused()
  wait = '90'
  await page.keyboard.press('Enter')
  await expect(button).toHaveText(/^Try again in \d+s$/)
  await expect(button).toBeFocused()
  await sheet.getByRole('radio', { name: /Foundry/ }).check({ force: true })
  await expect(button).toHaveText(/^Try again in \d+s$/)
  await expect(sheet.getByRole('alert')).toContainText('Your choices are kept')
})
