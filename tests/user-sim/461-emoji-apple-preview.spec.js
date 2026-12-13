// THE APPLE TILE IN THE EMOJI DIALOG'S STYLES ROW: A PICTURE TO COMPARE, NEVER A FILE.
//
// Apple's art is shown for comparison and nowhere else (src/data/appleEmojiPreview.js). The tile
// carries a lazy plain <img> with alt text, a "Preview only" caption, no button, no link and no
// download; it is there for a Free viewer and a Pro viewer alike, and when the picture does not load
// the tile is gone rather than broken. The pictures are served from the page here, so no run asks the CDN.
//
// HOW TO SEE EACH FAIL (src/ unless named):
//   EmojiStyles.jsx AppleTile loses loading="lazy"                  -> "shows an Apple tile ... lazy plain image"
//   EmojiStyles.jsx AppleTile wraps the picture in a <button> or <a>   -> "... offers no download"
//   EmojiStyles.jsx AppleTile drops the onError hide                    -> "a picture that fails ... no tile"
//   appleEmojiPreview.js appleEmojiImageUrl returns an empty URL                -> "shows an Apple tile ..."
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { answerIconifyBatches } from './iconify-stub.js'

const ROUTE = '/create/emoji'
const DIALOG = '.emd-panel'
const drawing = (prefix, name) => `<title>${prefix}/${name}</title><circle cx="12" cy="12" r="8"/>`
const isApple = (u) => u.hostname === 'cdn.jsdelivr.net' && u.pathname.includes('/emoji-datasource-apple@')
// A real 1x1 PNG.
const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')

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

for (const view of [{ name: 'desktop', size: { width: 1440, height: 900 } }, { name: 'phone', size: { width: 390, height: 844 } }]) {
  test.describe(`${view.name}`, () => {
    test.use({ viewport: view.size })

    for (const plan of ['free', 'pro']) {
      test(`${plan}: shows an Apple tile with a lazy plain image and offers no download`, async ({ page }) => {
        watch(page, `a ${plan} viewer comparing emoji styles`)
        await answerIconifyBatches(page, drawing)
        const requested = []
        await page.route(isApple, async (route) => {
          requested.push(new URL(route.request().url()).pathname)
          await route.fulfill({ status: 200, contentType: 'image/png', body: PNG_1X1 })
        })
        let exportAsked = false
        await page.route((u) => u.pathname === '/api/ai' && u.searchParams.get('export') === 'glyph', async (route) => { exportAsked = true; await route.abort() })
        let downloaded = false
        page.on('download', () => { downloaded = true })
        if (plan === 'pro') await signIn(page, { plan: 'pro' })
        await go(page, ROUTE)
        const dialog = await openWave(page)

        const tile = dialog.locator('.emd-style--apple')
        await expect(tile).toHaveCount(1)
        await expect(tile.locator('.emd-style-label')).toHaveText('Apple')
        await expect(tile.locator('.emd-apple-note')).toHaveText('Preview only')
        const img = tile.locator('img')
        await expect(img).toHaveAttribute('src', /^https:\/\/cdn\.jsdelivr\.net\/npm\/emoji-datasource-apple@\d+\.\d+\.\d+\/img\/apple\/64\/1f44b\.png$/)
        await expect(img).toHaveAttribute('loading', 'lazy')
        await expect(img).toHaveAttribute('alt', /Apple/)
        await expect(img).toHaveAttribute('draggable', 'false')
        // Nothing to press: no button, link or download around the picture.
        await expect(tile.getByRole('button')).toHaveCount(0)
        await expect(tile.getByRole('link')).toHaveCount(0)
        await expect(dialog.getByRole('button', { name: /Apple/ })).toHaveCount(0)
        await img.click({ force: true })
        await img.click({ button: 'right', force: true })
        expect(downloaded, 'pressing the picture saves nothing').toBe(false)
        expect(exportAsked, 'Apple is never offered to the server export').toBe(false)
        expect(requested.length, 'the picture came from the datasource path').toBeGreaterThan(0)
        // The tile sits with the others at the same size: in one line on a desktop, and in a grid of three
        // on a phone, where no tile runs off the edge of the sheet.
        const boxes = await dialog.locator('.emd-style').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), left: r.left, right: r.right, width: Math.round(r.width) } }))
        const apple = await tile.evaluate(e => Math.round(e.getBoundingClientRect().width))
        expect(new Set(boxes.map(b => b.width)).has(apple), 'the Apple tile is the size of the others').toBe(true)
        if (view.name === 'desktop') expect(new Set(boxes.map(b => b.top)).size, 'the row never wraps').toBe(1)
        else {
          expect(Math.max(...boxes.map(b => b.right)), 'no tile runs off the edge').toBeLessThanOrEqual(view.size.width)
          expect(Math.min(...boxes.map(b => b.left)), 'no tile starts off the edge').toBeGreaterThanOrEqual(0)
          const perRow = Object.values(Object.groupBy(boxes, b => b.top)).map(r => r.length)
          expect(Math.max(...perRow), 'the phone grid holds three to a row').toBeLessThanOrEqual(3)
        }
      })
    }

    test('a picture that fails to load leaves no tile, and nothing else moves or breaks', async ({ page }) => {
      watch(page, 'a viewer whose Apple picture is gone')
      await answerIconifyBatches(page, drawing)
      await page.route(isApple, (route) => route.fulfill({ status: 404, body: 'not found' }))
      await go(page, ROUTE)
      const dialog = await openWave(page)
      await expect(dialog.locator('.emd-styles-row').getByText('Your device')).toBeVisible()
      await expect(dialog.locator('.emd-style--apple')).toHaveCount(0)
    })
  })
}
