// THE ICON EDITOR: BACK CLOSES IT AT EVERY SIZE, AND A DOT SURVIVES FLAT ENDS.
//
// HOW TO SEE EACH FAIL (src/):
//   IconLibrary.jsx calls useBackOnPhone instead of useCloseOnBack       -> the 1440 cases: Back leaves the library
//   its handler returns nothing after closing a picker                   -> "one step at a time" at 1440
//   its handler drops the CHILD_OVERLAY step                             -> the colour picker and Pro popup cases
//   useCloseOnBack.js release() does not schedule a flush                -> "leaves no spare step"
//   iconBake.js applyBake skips takeDots                                 -> the dots case (tile and code)
//   IconLibrary.jsx stops setting --ig-cap on the dots                   -> the dots case (big preview)
import { test, expect } from './base.js'
import { go, overlaysSettled, signIn, watch } from './helpers.js'
import { ICONIFY_HOSTS, ICONIFY_STUB_HEADER, isLiveIconify } from './iconify-stub.js'

const SIZES = { computer: { width: 1440, height: 900 }, phone: { width: 390, height: 664 } }
const editor = (page) => page.locator('.ied')
const flip = (page) => editor(page).getByRole('button', { name: 'Flip horizontally' })
const cell = (page) => page.locator('.ig .ic[aria-label^="Customise "]').first()
const at = (page) => new URL(page.url()).pathname
const overlays = (page) => page.evaluate(() => (history.state?.__overlays || []).length)

async function openEditor(page) {
  await cell(page).click()
  await expect(editor(page)).toBeVisible({ timeout: 20_000 })
  await expect.poll(() => overlays(page), 'the editor has its own step').toBe(1)
}

async function library(page, viewport, plan) {
  watch(page, 'someone pressing Back with the icon editor open')
  await page.setViewportSize(viewport)
  if (plan) await signIn(page, { plan })
  await go(page, '/info')
  await go(page, '/create/icons')
  await expect(cell(page)).toBeVisible({ timeout: 20_000 })
}

async function oneBackLeaves(page) {
  await overlaysSettled(page, 'the editor')
  await page.goBack()
  await expect.poll(() => at(page)).toBe('/info')
}

for (const [name, viewport] of Object.entries(SIZES)) {
  test.describe(name, () => {
    if (name === 'phone') test.use({ hasTouch: true, isMobile: true })

    test('Back closes the editor, stays in the library and keeps the edits', async ({ page }) => {
      await library(page, viewport)
      await openEditor(page)
      await flip(page).click()
      await expect(flip(page)).toHaveAttribute('aria-pressed', 'true')
      await page.goBack()
      await expect(editor(page)).toHaveCount(0)
      expect(at(page)).toBe('/create/icons')
      await openEditor(page)
      await expect(flip(page)).toHaveAttribute('aria-pressed', 'true')
      await page.goBack()
      await expect(editor(page)).toHaveCount(0)
      await oneBackLeaves(page)
    })

    test('Forward after Back leaves the library working', async ({ page }) => {
      await library(page, viewport)
      await openEditor(page)
      await page.goBack()
      await expect(editor(page)).toHaveCount(0)
      await page.goForward()
      expect(at(page)).toBe('/create/icons')
      await expect(editor(page)).toHaveCount(0)
      await cell(page).click()
      await expect(editor(page)).toBeVisible()
      await page.goBack()
      await expect(editor(page)).toHaveCount(0)
      expect(at(page)).toBe('/create/icons')
    })

    test('Back closes the ends and corners picker, then the editor, one step at a time', async ({ page }) => {
      await library(page, viewport, 'pro')
      await openEditor(page)
      await page.getByRole('button', { name: /^Ends and corners/ }).click()
      const picker = page.getByRole('radiogroup', { name: 'Ends across, corners down' })
      await expect(picker).toBeVisible()
      await page.goBack()
      await expect(picker).toBeHidden()
      await expect(editor(page)).toBeVisible()
      await expect.poll(() => overlays(page), 'the editor took its step back').toBe(1)
      await page.goBack()
      await expect(editor(page)).toHaveCount(0)
      await oneBackLeaves(page)
    })

    for (const how of name === 'phone' ? ['Close', 'Escape'] : ['Close', 'Escape', 'a press outside']) {
      test(`closing with ${how} leaves no spare step`, async ({ page }) => {
        await library(page, viewport)
        await openEditor(page)
        if (how === 'Close') await editor(page).getByRole('button', { name: 'Close customiser' }).click()
        else if (how === 'Escape') await page.keyboard.press('Escape')
        else await page.mouse.click(4, viewport.height - 4)
        await expect(editor(page)).toHaveCount(0)
        await oneBackLeaves(page)
      })
    }
  })
}

test('on a computer Back closes the colour picker first, and the editor stays', async ({ page }) => {
  await library(page, SIZES.computer)
  await openEditor(page)
  await editor(page).locator('[data-opens-popup]').click()
  const picker = page.locator('.cpk-pop')
  await expect(picker).toBeVisible()
  await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('.cpk-pop'))).toBe(true)
  await page.goBack()
  await expect(picker).toHaveCount(0)
  await expect(editor(page)).toBeVisible()
  await expect.poll(() => overlays(page)).toBe(1)
  await page.goBack()
  await expect(editor(page)).toHaveCount(0)
  await oneBackLeaves(page)
})

test('on a computer Back closes the Pro popup first, and the editor stays', async ({ page }) => {
  await library(page, SIZES.computer, 'free')
  await openEditor(page)
  await page.getByRole('radiogroup', { name: 'Line style' }).getByRole('radio', { name: /^Sharp/ }).click()
  const popup = page.getByRole('dialog', { name: 'The Sharp line style is Pro', exact: true })
  await expect(popup).toBeVisible()
  await page.goBack()
  await expect(popup).toHaveCount(0)
  await expect(editor(page)).toBeVisible()
  await expect.poll(() => overlays(page)).toBe(1)
  await page.goBack()
  await expect(editor(page)).toHaveCount(0)
  expect(at(page)).toBe('/create/icons')
})

test('with flat ends the preview, the tile and the code all keep the dot round', async ({ page }) => {
  test.skip(isLiveIconify(), 'the artwork is served here so the shapes are known')
  const body = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0-18 0m9-4v4m0 4h.01"/></svg>'
  await page.route((u) => ICONIFY_HOSTS.includes(u.hostname) && /^\/[^/]+\/[^/]+\.svg$/.test(u.pathname), (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml; charset=utf-8', headers: { 'access-control-allow-origin': '*', [ICONIFY_STUB_HEADER]: '1' }, body,
  }).catch(() => { /* page closed mid-flight */ }))
  await library(page, SIZES.computer, 'pro')
  await openEditor(page)
  const caps = (selector) => page.locator(selector).first().evaluate((svg) => [...svg.querySelectorAll('path')].map((p) => getComputedStyle(p).strokeLinecap))
  const style = (n) => page.getByRole('radiogroup', { name: 'Line style' }).getByRole('radio', { name: new RegExp(`^${n}`) }).click()
  await expect(page.locator('.ied-stage-host svg path').first()).toBeAttached({ timeout: 20_000 })
  await style('Crisp')
  await expect.poll(() => caps('.ied-stage-host svg'), 'the big preview').toEqual(['butt', 'round'])
  expect(await caps('.ied-tile[data-style="crisp"] svg'), 'the Crisp tile').toEqual(['butt', 'round'])
  await page.locator('#ied-sec-code .ied-disc').click()
  await expect(page.locator('#ied-code code')).toContainText('M12 16h.01')
  await style('Sharp')
  await expect.poll(() => caps('.ied-stage-host svg')).toEqual(['square', 'square'])
})
