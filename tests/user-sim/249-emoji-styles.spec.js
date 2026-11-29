// THE EMOJI DIALOG'S STYLES ROW: EVERY PREVIEW IS FREE, THE EXPORT IS PRO.
//
// Every viewer, signed out or Free or Pro, sees "Your device", the Apple preview tile (461-emoji-apple-preview.spec.js)
// and a tile per art set (Noto Emoji, Twemoji, Fluent Emoji, OpenMoji) drawn from the Iconify fixture. There is no
// "More styles on Pro" tile. The tiles are previews only (pressing one picks the style the Export section acts on
// and never downloads; the export itself, and its Free lock, are 460-emoji-export-pro.spec.js), a set with no icon
// for this emoji gets no tile, and choosing a skin tone swaps every tile's image. The row never wraps and every tile
// keeps its box; at 1440 every tile fits, at 390 the row is a sideways scroller that still reaches the last tile.
//
// Each icon is given its own drawing by answerIconifyBatches, so the tone test compares real images,
// and a "missing" set answers not_found exactly as the live API does. Run at 1440 and 390, light and dark.
//
// HOW TO SEE EACH FAIL (src/ unless named):
//   EmojiStyles.jsx visible = EMOJI_STYLE_SETS filtered by plan again -> "free: every preview tile is drawn ..."
//   EmojiStyles.jsx a "More styles on Pro" link tile returns            -> "free: every preview tile is drawn ..."
//   EmojiStyles.jsx a tile's onClick saves a file again               -> "a set tile only previews"
//   EmojiStyles.jsx a missing set still renders its <li>              -> "a set with no icon hides its tile"
//   EmojiStyles.jsx key drops toneId                                  -> "the tone changes the tile images"
//   utils/emojiStyleNames.js Fluent toneSuffix '' -> '-skin-tone'     -> "Fluent's toned name" (not_found, no tile)
//   styles .emd-styles-row flex-wrap:nowrap -> wrap                   -> "the row never wraps"
//   styles .emd-style-art width/height changes when .is-loading       -> "no layout shift while loading"
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { answerIconifyBatches } from './iconify-stub.js'

const ROUTE = '/create/emoji'
const SEARCH = 'input[type="search"]'
const DIALOG = '.emd-panel'
const SHOTS = '.claude/scratch/emojistyle1'
const SETS = ['Noto Emoji', 'Twemoji', 'Fluent Emoji', 'OpenMoji']

const VIEWS = [
  { name: 'desktop', width: 1440, height: 900, ctx: { viewport: { width: 1440, height: 900 } } },
  { name: 'phone', width: 390, height: 844, ctx: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
]

/** Search for the waving hand, open its dialog. */
async function openWave(page) {
  const field = page.locator(SEARCH)
  await field.click()
  await field.fill('waving hand')
  const cell = page.locator('.emoji-cell[title^="Details for \u{1F44B}"]')
  await expect(cell).toHaveCount(1, { timeout: 15_000 })
  await cell.click()
  const dialog = page.locator(DIALOG)
  await expect(dialog).toBeVisible()
  return dialog
}

/** The dialog's open animation has finished, so a screenshot shows it at rest and not half faded in. */
const settled = (page) => page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline instanceof DocumentTimeline).map((a) => a.finished.catch(() => {}))))

/** The icon's name is in its drawing, so a tile's src says which icon it came from. */
const drawing = (prefix, name) => `<title>${prefix}/${name}</title><circle cx="12" cy="12" r="8"/>`

for (const view of VIEWS) {
  for (const scheme of ['light', 'dark']) {
    test.describe(`${view.name} ${view.width} · ${scheme}`, () => {
      test.use({ colorScheme: scheme, ...view.ctx })

      test('free: every preview tile is drawn, there is no locked tile, and the export stays locked', async ({ page }) => {
        watch(page, 'a free visitor looking at emoji styles')
        const seen = await answerIconifyBatches(page, drawing)
        await go(page, ROUTE)
        const dialog = await openWave(page)
        const row = dialog.locator('.emd-styles-row')
        await expect(row.getByText('Your device')).toBeVisible()
        await expect(dialog.locator('.emd-style-img'), 'a free viewer sees all four art sets').toHaveCount(4)
        for (const label of SETS) await expect(dialog.locator('.emd-style-label', { hasText: label })).toBeVisible()
        await expect(dialog.locator('.emd-style--apple'), 'and the Apple preview').toHaveCount(1)
        await expect(dialog.getByRole('link', { name: /More styles on Pro/ }), 'no locked tile is left in the row').toHaveCount(0)
        await expect(row.locator('.emd-lock')).toHaveCount(0)
        const asked = new Set(seen.map(s => s.prefix))
        for (const prefix of ['noto', 'twemoji', 'fluent-emoji', 'openmoji']) expect(asked.has(prefix), `${prefix} is requested for a free viewer`).toBe(true)
        // Looking is free; the file is not. The Export section is still the one locked control, and pressing it opens the Pro popup.
        await expect(dialog.getByRole('button', { name: /^Download/ }), 'no tile offers a download').toHaveCount(0)
        const lock = dialog.locator('.emd-export--lock .emd-lock')
        await expect(lock).toHaveCount(1)
        await expect(lock, 'the lock is a button that opens the popup, not a link').toHaveAttribute('aria-haspopup', 'dialog')
        await lock.click()
        await expect(page.getByRole('dialog', { name: 'Emoji export is Pro', exact: true })).toBeVisible()
        await page.keyboard.press('Escape')
        const tops = await dialog.locator('.emd-style').evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().top)))
        expect(new Set(tops).size, 'the row never wraps').toBe(1)
        await settled(page)
        await page.screenshot({ path: `${SHOTS}/free-${view.width}-${scheme}.png` })
      })

      test('Pro: four set tiles render beside Your device, in one line', async ({ page }) => {
        watch(page, 'a Pro member looking at emoji styles')
        await answerIconifyBatches(page, drawing)
        await signIn(page, { plan: 'pro' })
        await go(page, ROUTE)
        const dialog = await openWave(page)
        const tiles = dialog.locator('.emd-style-img')
        await expect(tiles).toHaveCount(4)
        for (const label of SETS) await expect(dialog.locator('.emd-style-label', { hasText: label })).toBeVisible()
        await expect(dialog.getByRole('link', { name: /More styles on Pro/ })).toHaveCount(0)
        await expect(dialog.locator('.emd-styles-credit')).toContainText('Twemoji')
        // One row: every tile shares a top edge, and no tile is under 44px.
        const tops = await dialog.locator('.emd-style').evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().top)))
        expect(new Set(tops).size, 'the row never wraps').toBe(1)
        const sizes = await dialog.locator('.emd-style-art').evaluateAll(els => els.map(e => e.getBoundingClientRect().width))
        for (const w of sizes) expect(w).toBeGreaterThanOrEqual(44)
        // Six tiles (Your device, Apple, four sets). At 1440 every one is in view without a sideways
        // scroll; at 390 the row is the scroller, and the last tile can be brought into view.
        const fit = await dialog.locator('.emd-styles-row').evaluate((row) => {
          const box = row.getBoundingClientRect()
          return {
            tiles: row.children.length,
            scrolls: row.scrollWidth > row.clientWidth + 1,
            outside: [...row.children].filter((tile) => {
              const r = tile.getBoundingClientRect()
              return r.left < box.left - 1 || r.right > box.right + 1
            }).length,
          }
        })
        expect(fit.tiles, 'Your device, Apple and four sets').toBe(6)
        if (view.width >= 1000) expect(fit, 'all six tiles fit the row').toEqual({ tiles: 6, scrolls: false, outside: 0 })
        else {
          expect(fit.scrolls, 'the phone row scrolls sideways instead of wrapping').toBe(true)
          await dialog.locator('.emd-style').last().scrollIntoViewIfNeeded()
          const lastIn = await dialog.locator('.emd-styles-row').evaluate((row) => {
            const r = row.lastElementChild.getBoundingClientRect()
            const box = row.getBoundingClientRect()
            return r.left >= box.left - 1 && r.right <= box.right + 1
          })
          expect(lastIn, 'the last tile can be scrolled fully into view').toBe(true)
        }
        await settled(page)
        await page.screenshot({ path: `${SHOTS}/pro-${view.width}-${scheme}.png` })
      })

      test('Pro: a set tile only previews: pressing it never downloads, and it picks the style to export', async ({ page }) => {
        watch(page, 'a Pro member pressing an emoji style tile')
        await answerIconifyBatches(page, drawing)
        await signIn(page, { plan: 'pro' })
        await go(page, ROUTE)
        const dialog = await openWave(page)
        await expect(dialog.locator('.emd-style-img')).toHaveCount(4)
        await expect(dialog.getByRole('button', { name: /^Download/ }), 'no tile offers a download').toHaveCount(0)
        await expect(dialog.getByRole('button', { name: /Your device/ }), 'the system glyph is never selectable').toHaveCount(0)
        let downloaded = false
        page.on('download', () => { downloaded = true })
        const twemoji = dialog.getByRole('button', { name: 'Twemoji', exact: true })
        const box = await twemoji.boundingBox()
        expect(box.width, 'the tile is a touch target').toBeGreaterThanOrEqual(44)
        await twemoji.click()
        await expect(twemoji).toHaveAttribute('aria-pressed', 'true')
        await expect(dialog.getByRole('button', { name: 'Noto Emoji by Google' })).toHaveAttribute('aria-pressed', 'false')
        await expect(dialog.locator('.emd-export-for')).toHaveText('Twemoji')
        expect(downloaded, 'pressing a tile must not download').toBe(false)
      })

      test('the Google and Microsoft sets say so, and the only other platform named is the Apple preview', async ({ page }) => {
        watch(page, 'a Pro member reading the style captions')
        await answerIconifyBatches(page, drawing)
        await signIn(page, { plan: 'pro' })
        await go(page, ROUTE)
        const dialog = await openWave(page)
        await expect(dialog.locator('.emd-style-img')).toHaveCount(4)
        await expect(dialog.locator('.emd-style-by')).toHaveText(['Google', 'Microsoft'])
        await expect(dialog.locator('.emd-styles-row')).not.toContainText(/samsung/i)
        await expect(dialog.locator('.emd-style--apple .emd-apple-note')).toHaveText('Preview only')
      })

      test('Pro: a set with no icon for this emoji hides its tile', async ({ page }) => {
        watch(page, 'a Pro member opening an emoji one set does not draw')
        await answerIconifyBatches(page, (prefix, name) => (prefix === 'twemoji' ? null : drawing(prefix, name)))
        await signIn(page, { plan: 'pro' })
        await go(page, ROUTE)
        const dialog = await openWave(page)
        await expect(dialog.locator('.emd-style-img')).toHaveCount(3)
        await expect(dialog.locator('.emd-style-label', { hasText: 'Twemoji' })).toHaveCount(0)
        await expect(dialog.locator('.emd-style-label', { hasText: 'Noto Emoji' })).toBeVisible()
      })

      test("the tone changes the tile images, and Fluent's toned name has no -skin-tone", async ({ page }) => {
        watch(page, 'a Pro member trying skin tones on emoji styles')
        await answerIconifyBatches(page, drawing)
        await signIn(page, { plan: 'pro' })
        await go(page, ROUTE)
        const dialog = await openWave(page)
        const srcs = () => dialog.locator('.emd-style-img').evaluateAll(els => els.map(e => decodeURIComponent(e.getAttribute('src'))))
        await expect(dialog.locator('.emd-style-img')).toHaveCount(4)
        const before = await srcs()
        expect(before.join('|')).toContain('noto/waving-hand<')
        await dialog.getByRole('button', { name: 'Medium-dark skin tone' }).click()
        await expect.poll(async () => (await srcs()).join('|')).toContain('noto/waving-hand-medium-dark-skin-tone')
        await expect(dialog.locator('.emd-style-img')).toHaveCount(4)
        const after = (await srcs()).join('|')
        expect(after).toContain('twemoji/waving-hand-medium-dark-skin-tone')
        expect(after).toContain('openmoji/waving-hand-medium-dark-skin-tone')
        expect(after, "Fluent's toned name has no -skin-tone").toContain('fluent-emoji/waving-hand-medium-dark<')
        expect(after).not.toBe(before.join('|'))
      })

      test('the row keeps its height while loading', async ({ page }) => {
        watch(page, 'a Pro member opening the dialog while styles load')
        await signIn(page, { plan: 'pro' })
        let release
        const gate = new Promise(r => { release = r })
        await page.route(u => u.pathname.endsWith('.json') && u.searchParams.has('icons'), async (route) => {
          await gate
          await route.fallback()
        })
        await go(page, ROUTE)
        const dialog = await openWave(page)
        const row = dialog.locator('.emd-styles-row')
        await expect(dialog.locator('.emd-style-art.is-loading').first()).toBeVisible()
        const loadingH = (await row.boundingBox()).height
        release()
        await expect(dialog.locator('.emd-style-img')).toHaveCount(4)
        const doneH = (await row.boundingBox()).height
        // The row is 97.59px tall (fractional line-height); the engine rounds layout to 1/64 px, so two reads
        // can differ by a hair. Under half a pixel is the same height; a real shift is a whole pixel or more.
        expect(Math.abs(doneH - loadingH), `no layout shift when the art arrives (${loadingH} -> ${doneH})`).toBeLessThan(0.5)
      })
    })
  }
}
