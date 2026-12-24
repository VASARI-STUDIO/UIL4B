// THE EMOJI DIALOG'S EXPORT SECTION: PRO ONLY, ASKED OF THE SERVER, NEVER FROM A TILE.
//
// A Free or signed-out viewer sees a locked "Export on Pro" row that links to /plans, no SVG or PNG
// button, and nothing is sent to the export route. A Pro viewer picks a style tile (which previews and
// downloads nothing), then SVG or PNG asks POST /api/ai?export=glyph for { kind: 'emoji', prefix, name,
// format } and saves the file the server named. The server's answer is stubbed here: its own checks
// (401, 403, credit in the file) are tests/unit/glyph-export-endpoint.test.js.
//
// HOW TO SEE EACH FAIL (src/ unless named):
//   EmojiDetailDialog.jsx the lock's condition `!isPro` dropped        -> "free: ... locked Export on Pro row"
//   EmojiDetailDialog.jsx the lock's to="/plans" -> "/pricing"          -> "free: ... links to /plans"
//   EmojiDetailDialog.jsx render <EmojiExport> for Free as well         -> "free: ... no export buttons"
//   EmojiDetailDialog.jsx the request body drops format or prefix       -> "Pro: SVG asks the server ..."
//   EmojiStyles.jsx a tile's onClick saves a file                       -> "tiles never download"
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { answerIconifyBatches } from './iconify-stub.js'

const ROUTE = '/create/emoji'
const DIALOG = '.emd-panel'
const drawing = (prefix, name) => `<title>${prefix}/${name}</title><circle cx="12" cy="12" r="8"/>`
// A real 1x1 PNG, as the server's base64 answer for format png.
const PNG_1X1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
const isExport = (u) => u.pathname === '/api/ai' && u.searchParams.get('export') === 'glyph'

async function openWave(page) {
  const field = page.locator('input[type="search"]')
  await field.click()
  await field.fill('waving hand')
  const cell = page.locator('.emoji-cell[title^="Details for \u{1F44B}"]')
  await expect(cell).toHaveCount(1, { timeout: 15_000 })
  await cell.click()
  const dialog = page.locator(DIALOG)
  await expect(dialog).toBeVisible()
  return dialog
}

/** Answer the export route as the server would for a Pro account, and record what was asked. */
async function stubExport(page) {
  const asked = []
  await page.route(isExport, async (route) => {
    const body = route.request().postDataJSON()
    asked.push(body)
    const png = body.format === 'png'
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        kind: 'emoji',
        format: body.format,
        ...(png
          ? { png: PNG_1X1, px: 512, width: 512, height: 512 }
          : { svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><circle cx="12" cy="12" r="8"/></svg>' }),
        file: `waving-hand-${body.prefix}.${body.format}`,
      }),
    })
  })
  return asked
}

for (const view of [{ name: 'desktop', size: { width: 1440, height: 900 } }, { name: 'phone', size: { width: 390, height: 844 } }]) {
  test.describe(`${view.name}`, () => {
    test.use({ viewport: view.size })

    test('free: the locked Export on Pro row opens the Pro popup, there are no export buttons, and nothing is sent or saved', async ({ page }) => {
      watch(page, 'a free visitor looking at emoji export')
      await answerIconifyBatches(page, drawing)
      const asked = await stubExport(page)
      let downloaded = false
      page.on('download', () => { downloaded = true })
      await go(page, ROUTE)
      const dialog = await openWave(page)
      const lock = dialog.getByRole('button', { name: /Export on Pro/ })
      await expect(lock, 'free viewers get the locked Export on Pro row').toBeVisible()
      await lock.click()
      const wall = page.getByRole('dialog', { name: 'Take this emoji with you', exact: true })
      await expect(wall.getByRole('link', { name: 'See all plans' }).first()).toHaveAttribute('href', '/plans')
      expect((await lock.boundingBox()).height, 'the locked row is a touch target').toBeGreaterThanOrEqual(44)
      await expect(dialog.getByRole('button', { name: /^Export (?!on Pro)/ }), 'no export buttons').toHaveCount(0)
      await expect(dialog.getByRole('button', { name: /^Download/ })).toHaveCount(0)
      expect(asked, 'nothing is sent to the export route').toEqual([])
      expect(downloaded).toBe(false)
    })

    test('Pro: SVG asks the server for the picked style and saves the file it names', async ({ page }) => {
      watch(page, 'a Pro member exporting an emoji style as SVG')
      await answerIconifyBatches(page, drawing)
      const asked = await stubExport(page)
      await signIn(page, { plan: 'pro' })
      await go(page, ROUTE)
      const dialog = await openWave(page)
      await expect(dialog.locator('.emd-style-img')).toHaveCount(4)
      await expect(dialog.getByRole('button', { name: /Export on Pro/ })).toHaveCount(0)
      await dialog.getByRole('button', { name: 'Twemoji', exact: true }).click()
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        dialog.getByRole('button', { name: 'Export Twemoji as SVG' }).click(),
      ])
      expect(download.suggestedFilename()).toBe('waving-hand-twemoji.svg')
      expect(asked).toEqual([{ kind: 'emoji', prefix: 'twemoji', name: 'waving-hand', format: 'svg' }])
    })

    test('Pro: PNG is the server-drawn file, saved as a .png', async ({ page }) => {
      watch(page, 'a Pro member exporting an emoji style as PNG')
      await answerIconifyBatches(page, drawing)
      const asked = await stubExport(page)
      await signIn(page, { plan: 'pro' })
      await go(page, ROUTE)
      const dialog = await openWave(page)
      await expect(dialog.locator('.emd-style-img')).toHaveCount(4)
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        dialog.getByRole('button', { name: 'Export Noto Emoji as PNG' }).click(),
      ])
      expect(download.suggestedFilename()).toBe('waving-hand-noto.png')
      expect(asked.map((a) => a.format)).toEqual(['png'])
    })

    test('tiles never download, for Pro or anyone', async ({ page }) => {
      watch(page, 'a Pro member pressing every emoji style tile')
      await answerIconifyBatches(page, drawing)
      const asked = await stubExport(page)
      await signIn(page, { plan: 'pro' })
      await go(page, ROUTE)
      const dialog = await openWave(page)
      await expect(dialog.locator('.emd-style-img')).toHaveCount(4)
      let downloaded = false
      page.on('download', () => { downloaded = true })
      for (const tile of await dialog.locator('.emd-style-pick').all()) await tile.click()
      await page.waitForTimeout(250)
      expect(downloaded, 'a tile press saved a file').toBe(false)
      expect(asked, 'a tile press asked the server for a file').toEqual([])
    })

    test('Pro: a refused export says so and saves nothing', async ({ page }) => {
      watch(page, 'a member whose export is refused')
      await answerIconifyBatches(page, drawing)
      await page.route(isExport, (route) => route.fulfill({ status: 403, contentType: 'application/json', body: '{"code":"pro_required"}' }))
      let downloaded = false
      page.on('download', () => { downloaded = true })
      await signIn(page, { plan: 'pro' })
      await go(page, ROUTE)
      const dialog = await openWave(page)
      await expect(dialog.locator('.emd-style-img')).toHaveCount(4)
      await dialog.getByRole('button', { name: 'Export Noto Emoji as SVG' }).click()
      await expect(dialog.locator('.emd-export-note')).toHaveText('Save this emoji with Pro.')
      expect(downloaded).toBe(false)
    })
  })
}
