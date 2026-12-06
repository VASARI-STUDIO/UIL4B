import { serveGlyphExport } from '../../api/_lib/library/glyphExport.js'
import { test, expect } from './base.js'
import { chooseMenuOption, go, signIn, watch } from './helpers.js'

// Not run: Chromium cannot be launched in this sandbox.
async function clipboard(page) {
  await page.addInitScript(() => {
    window.previewClipboard = ''
    window.failPreviewCopy = false
    document.execCommand = () => false
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async text => {
        if (window.failPreviewCopy) throw new Error('Clipboard unavailable')
        window.previewClipboard = text
      },
    } })
  })
}
async function choose(page, preview, label, width, height) {
  const back = preview.getByRole('button', { name: 'Back to uses', exact: true })
  if (await back.isVisible()) await back.click()
  const button = preview.getByRole('navigation').getByRole('button', { name: label, exact: true })
  await button.focus()
  await page.keyboard.press('Enter')
  const viewport = preview.locator('.tp-viewport')
  await expect(viewport).toHaveAttribute('data-logical-width', String(width))
  await expect(viewport).toHaveAttribute('data-logical-height', String(height))
  await expect.poll(async () => Number(await viewport.getAttribute('data-fit-scale'))).toBeGreaterThan(0)
  const box = await viewport.boundingBox()
  expect(Math.abs(box.width / box.height - width / height)).toBeLessThan(0.002)
}


async function bytes(download) {
  const stream = await download.createReadStream()
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  return Buffer.concat(chunks)
}
async function openIcon(page) {
  await go(page, '/create/icons')
  await chooseMenuOption(page, page.locator('.ig-toolbar').getByRole('button', { name: 'Icon pack' }), 'Lucide')
  await page.locator('.ig .ic:not(.ig-skel)').first().click()
  await expect(page.locator('[data-tool-id="icon"] .tp-export')).toBeEnabled()
}
for (const width of [1440, 390]) {
  test(`edited icon scenes and all exports at ${width}px`, async ({ page }) => {
    watch(page, 'icon destination previews')
    await page.setViewportSize({ width, height: 900 })
    await clipboard(page)
    await signIn(page, { plan: 'pro' })
    let failPng = false
    let pngRequest
    await page.route('**/api/ai?export=glyph', async route => {
      if (failPng) return route.fulfill({ status: 500, body: '{}' })
      pngRequest = route.request().postDataJSON()
      let status = 500
      let body
      const response = { setHeader() {}, status(value) { status = value; return response }, json(value) { body = value; return response } }
      await serveGlyphExport({ method: 'POST', body: pngRequest, headers: { authorization: 'Bearer test' } }, response, {
        verifyIdToken: async () => ({ uid: 'preview-pro', email: 'preview@example.com', email_verified: true }),
        readUser: async () => ({ lifetimeEntitlement: { active: true } }),
        fetchImpl: async () => { throw new Error('No external fetch in an icon export') },
      })
      await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    })
    await openIcon(page)
    const preview = page.locator('[data-tool-id="icon"]')
    await choose(page, preview, 'Toolbar action', 960, 240)
    await preview.getByRole('button', { name: 'Copy SVG', exact: true }).click()
    const before = await page.evaluate(() => window.previewClipboard)
    expect(before).toContain('<svg')
    await page.getByRole('radiogroup', { name: 'Export size', exact: true }).getByRole('radio', { name: '32 pixels', exact: true }).click()
    await choose(page, preview, 'Feature panel', 960, 600)
    await expect(preview.locator('.tpi-art')).toHaveAttribute('width', '32')
    const svgDownload = page.waitForEvent('download')
    await preview.getByRole('button', { name: 'Download SVG', exact: true }).click()
    const svg = (await bytes(await svgDownload)).toString('utf8')
    expect(svg).toContain('width="32"')
    expect(svg).not.toBe(before)
    await choose(page, preview, 'App navigation', 390, 844)
    await expect(preview.locator('.tpi-art')).toHaveAttribute('width', '24')
    await preview.getByRole('button', { name: 'Copy JSX', exact: true }).click()
    await expect.poll(() => page.evaluate(() => window.previewClipboard)).toContain('viewBox=')
    const jsx = await page.evaluate(() => window.previewClipboard)
    expect(jsx).toContain('width="32"')
    expect(jsx).not.toMatch(/stroke-width=|stroke-linecap=/)
    await page.evaluate(() => { window.failPreviewCopy = true })
    await preview.getByRole('button', { name: 'Copy JSX', exact: true }).click()
    await expect(preview.locator('.tp-status')).toContainText('Export failed')
    await page.evaluate(() => { window.failPreviewCopy = false })
    await choose(page, preview, 'Pixel proof', 720, 720)
    failPng = true
    await preview.getByRole('button', { name: 'Download PNG', exact: true }).click()
    await expect(preview.locator('.tp-status')).toContainText('Export failed')
    failPng = false
    const pngDownload = page.waitForEvent('download')
    await preview.getByRole('button', { name: 'Download PNG', exact: true }).click()
    const png = await bytes(await pngDownload)
    expect(png.subarray(1, 4).toString()).toBe('PNG')
    expect(png.readUInt32BE(16)).toBe(pngRequest.px)
    expect(png.readUInt32BE(20)).toBe(pngRequest.px)
    expect(pngRequest.svg).toContain('width="32"')
    await expect(page.locator('.tpi-checks figure')).toHaveCount(3)
  })
}

test('signed out SVG download keeps the existing account gate', async ({ page }) => {
  watch(page, 'signed out icon preview export')
  await clipboard(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await openIcon(page)
  const preview = page.locator('[data-tool-id="icon"]')
  await choose(page, preview, 'Feature panel', 960, 600)
  const downloads = []
  page.on('download', download => downloads.push(download))
  await preview.getByRole('button', { name: 'Download SVG', exact: true }).click()
  await expect(page.locator('.tp-status')).not.toContainText('Export complete')
  await expect(page.getByRole('dialog').filter({ hasText: /log in|sign in|create.*account/i }).last()).toBeVisible()
  expect(downloads).toHaveLength(0)
})
