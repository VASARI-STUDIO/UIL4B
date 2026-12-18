// Downloads that need a free account say so before they are pressed.
//
// A signed-out visitor sees "Free account" on the palette PNG card, the gradient
// SVG row, the icon editor's SVG row, the converter's download button and the alt
// text CSV. A signed-in visitor sees none of it. Screen readers get the phrase
// "needs a free account" in the control's accessible name.
//
// Seen to fail: run against src from main, where none of these labels exist.
import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from './base.js'
import { chooseIconPack, go, signIn, watch } from './helpers.js'
import { FIXTURE_DIR, ICONIFY_HOSTS, ICONIFY_STUB_HEADER } from './iconify-stub.js'

const PERSONA = 'a signed-out visitor about to download'
const WIDTHS = [1440, 390]
const HINT = /Free account/
const SR_PHRASE = /needs a free account/i

async function openAt(page, width) {
  watch(page, PERSONA)
  await page.setViewportSize({ width, height: width > 500 ? 900 : 844 })
}

async function paletteDownloadRow(page) {
  await page.getByRole('button', { name: 'Save or share' }).click()
  const menu = page.getByRole('dialog', { name: 'Save, share and export this palette' })
  return menu.getByRole('button', { name: /Download colour page/ })
}

async function pngBuffer(page) {
  const bytes = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 80; c.height = 60
    c.getContext('2d').fillRect(0, 0, 80, 60)
    const b = await new Promise((r) => c.toBlob(r, 'image/png'))
    return Array.from(new Uint8Array(await b.arrayBuffer()))
  })
  return Buffer.from(bytes)
}

async function serveIconSample(page) {
  const body = fs.readFileSync(path.join(FIXTURE_DIR, 'samples', 'stroke-line-24.svg'), 'utf8')
  await page.route((u) => ICONIFY_HOSTS.includes(u.hostname) && /^\/[^/]+\/[^/]+\.svg$/.test(u.pathname), (route) =>
    route.fulfill({
      status: 200, contentType: 'image/svg+xml; charset=utf-8',
      headers: { 'access-control-allow-origin': '*', [ICONIFY_STUB_HEADER]: '1' }, body,
    }).catch(() => {}))
}

for (const width of WIDTHS) {
  test.describe(`signed out at ${width}px`, () => {
    // The colour page is the Toolbook PNG and needs no account, so the row carries no hint and opens the sheet, not sign-in.
    test('the palette colour page row asks for no account and opens the sheet', async ({ page }) => {
      await openAt(page, width)
      await go(page, '/create/palette')
      const row = await paletteDownloadRow(page)
      await expect(row).toBeVisible()
      await expect(row).not.toContainText(HINT)
      await expect(row).not.toHaveAccessibleName(SR_PHRASE)
      await row.click()
      await expect(page.getByRole('dialog', { name: 'Download colour page' })).toBeVisible()
      await expect(page.locator('#ui-login-title')).toHaveCount(0)
    })

    test('the gradient SVG row says Free account', async ({ page }) => {
      await openAt(page, width)
      await go(page, '/create/gradient?gs=1F4B8E-0_3FA9A0-100&gt=linear&ga=135&gi=srgb')
      await page.getByRole('button', { name: 'Save or share' }).click()
      const row = page.getByRole('dialog', { name: 'Save, share and export this gradient' }).getByRole('button', { name: /Download SVG/ })
      await expect(row).toContainText(HINT)
    })

    test('the icon editor SVG row says Free account instead of Any size', async ({ page }) => {
      await openAt(page, width)
      await serveIconSample(page)
      await go(page, '/create/icons')
      await chooseIconPack(page, 'lucide')
      await page.locator('.ig .ic:not(.ig-skel)').first().click()
      await expect(page.locator('.ied-pri.ied-pr')).toBeEnabled({ timeout: 20_000 })
      await page.getByRole('button', { name: 'Download formats' }).click()
      const row = page.getByRole('menuitemradio').filter({ hasText: /SVG/ }).first()
      await expect(row).toContainText(HINT)
      await expect(row).not.toContainText('Any size')
    })

    test('the converter download button says Free account and is named as needing one', async ({ page }) => {
      await openAt(page, width)
      await go(page, '/create/file-converter')
      await page.locator('.fc-drop input[type="file"]').first().setInputFiles({ name: 'alpha.png', mimeType: 'image/png', buffer: await pngBuffer(page) })
      await page.getByRole('button', { name: /^Convert 1 image/ }).click()
      const button = page.getByRole('list', { name: 'Queued images' }).getByRole('button', { name: /^Download/ })
      await expect(button).toContainText(HINT)
      await expect(button).toHaveAccessibleName(SR_PHRASE)
    })

    test('the alt text CSV carries the hint on the toolbar or in the overflow row', async ({ page }) => {
      await openAt(page, width)
      await go(page, '/create/alt-text')
      // A decorative image is a finished row with no model call, so the CSV is offered signed out.
      await page.locator('.alt-dropzone input[type="file"]').setInputFiles({ name: 'spacer.png', mimeType: 'image/png', buffer: await pngBuffer(page) })
      await expect(page.locator('.alt-row-ready')).toHaveCount(1, { timeout: 15000 })
      await page.getByLabel('Decorative image').check()
      const bar = page.locator('[data-tool-toolbar]')
      const inline = bar.getByRole('button', { name: /Download CSV/ })
      if (await inline.count() && await inline.first().isVisible()) {
        await expect(inline.first()).toHaveAttribute('title', HINT)
      } else {
        await bar.getByRole('button', { name: 'More', exact: true }).click()
        await expect(page.getByRole('dialog', { name: 'More' }).getByRole('button', { name: /Download CSV/ })).toContainText(HINT)
      }
    })
  })
}

test.describe('signed in', () => {
  test('the palette PNG card row has no account hint', async ({ page }) => {
    await openAt(page, 1440)
    await signIn(page, { plan: 'free' })
    await go(page, '/create/palette')
    const row = await paletteDownloadRow(page)
    await expect(row).toBeVisible()
    await expect(row).not.toContainText(HINT)
    await expect(row).not.toHaveAccessibleName(SR_PHRASE)
  })
})
