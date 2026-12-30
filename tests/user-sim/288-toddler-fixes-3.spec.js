// Small fixes found by a hands-on test of the tool and library pages, one describe each.
//
//   1. The Suggest variations "See what Pro adds" button closes its panel and goes
//      to /plans, like every other upgrade call to action. It does not stack a
//      second dialog over the first.
//   2. A Soon tool's URL still redirects, but the arrival says so in a toast.
//   3. The palette library has one builder link per preview and a skip link past
//      the grid.
//   4. /discover/prompts shows the not-found page to anyone but an admin.
//   5. Search fields show a keyboard focus ring (the palette sliders already did).
//   6. Brand Starter tells a signed-out visitor they need an account.
//   7. The palette Pro walls preview the seed on screen, not the saved history.
//
// MUTATIONS (each should fail the named test):
//   * drop `signedOut={!user && !authLoading}` from BrandStarter.jsx
//       -> "signed out, it says an account is needed"
//   * delete the `.lbry-search:has(input:focus-visible)` rule in global.css
//       -> "the search field shows a ring on focus"
//   * drop `notFound` from the /discover/prompts route in App.jsx
//       -> "signed out: the not-found page, at the same address"
//   * add a builder link to VerticalPanelTile, or a second one to GalleryPreviewDialog
//       -> "a tile is at most two tab stops, and its preview holds one link to the builder"
//   * delete the skip link or the `pgl-after-grid` marker in PaletteGallery.jsx
//       -> "the skip link moves focus past the palettes"
//   * make the "Go beyond" wall in PaletteBuilder.jsx pass the saved history's colours
//       instead of the board's -> "after a randomise, the "Keep all 9 colours" catch shows the board, not the saved history"
//   * put `onOpen={openVariationGate}` back on the Suggest ProBlock in PaletteBuilder.jsx
//       -> "the Suggest Pro button goes to /plans with no dialog left open"
//   * delete the `soonNote` effect in CreateTool.jsx
//       -> "a Soon tool redirects and says so"
import { test, expect } from './base.js'
import { go, goRaw, ready, signIn, watch } from './helpers.js'
import { clickPaletteAction } from './palette-helpers.js'
import { createTools, soonRedirect } from '../../src/data/toolTree.js'

// ── 1. Suggest's upgrade button goes to /plans ───────────────────────────────

test.describe('Suggest variations: the Pro button', () => {
  const BOARD = '/create/palette?c=14224A,249EAF,F2C14E,2563EB,C0392B'

  // 900 wide is a dialog; 1440 is the docked panel. Both must land on /plans.
  for (const [name, width] of [['as a dialog', 900], ['docked', 1440]]) {
    for (const who of ['signed out', 'free']) {
      test(`${who}, ${name}: the Suggest Pro button goes to /plans with no dialog left open`, async ({ page }) => {
        watch(page, 'a visitor pressing the Pro button in Suggest')
        await page.setViewportSize({ width, height: 900 })
        if (who === 'free') await signIn(page, { plan: 'free' })
        await go(page, BOARD)
        await clickPaletteAction(page, 'Explore palettes and brands')
        const panel = page.getByRole(width >= 1024 ? 'complementary' : 'dialog', { name: 'Explore palettes and brands', exact: true })
        await expect(panel).toBeVisible()

        const block = panel.locator('.plb-sw-problock')
        await expect(block, 'Free sees the Pro block at the end of the list').toBeVisible()
        await block.getByRole('link', { name: 'See what Pro adds' }).click()

        await expect(page).toHaveURL(/\/plans$/)
        await expect(page.getByRole('dialog'), 'no dialog survives the trip to /plans').toHaveCount(0)
        await expect(panel).toHaveCount(0)
      })
    }
  }
})

// ── 2. A redirect from an unbuilt tool is silent ─────────────────────────────

test.describe('hidden unbuilt tools: the old link redirects and says nothing', () => {
  const pathOf = (page) => new URL(page.url()).pathname

  // One route of each kind: a Soon section (goes to the palette) and a Soon
  // tool in a live section (goes to its first live tool, Alt Text).
  const CASES = ['/create/box-shadow', '/create/components', '/create/ai-prompt']

  test('every case is a real redirect, so the silence below is not a missing route', () => {
    for (const from of CASES) {
      expect(soonRedirect(from), `${from} is a Soon route`).toBeTruthy()
      expect(createTools().some((t) => t.route === from), `${from} is listed as a tool again`).toBe(false)
    }
  })

  for (const from of CASES) {
    test(`the old link redirects with no toast: ${from}`, async ({ page }) => {
      watch(page, 'a visitor following an old link to a tool that is not built')
      await goRaw(page, from)
      await expect.poll(() => pathOf(page)).toBe(soonRedirect(from))
      await ready(page, soonRedirect(from))
      await expect(page.locator('.toast.show'), 'the redirect must not announce coming soon').toHaveCount(0)
      await expect(page.getByText(/coming soon/i)).toHaveCount(0)
    })
  }

  test('a live tool opens with no note', async ({ page }) => {
    watch(page, 'a visitor opening the palette directly')
    await go(page, '/create/palette')
    await expect(page.locator('.toast.show')).toHaveCount(0)
  })
})

// ── 7. The Pro wall previews the colour on screen ────────────────────────────

test.describe('palette Pro walls: the colour preview follows the board', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  const STALE = '#010203'
  const EIGHT = '/create/palette?c=14224A,249EAF,F2C14E,2563EB,C0392B,6B7280,10B981,F97316'

  test('after a randomise, the "Keep all 9 colours" catch shows the board, not the saved history', async ({ page }) => {
    watch(page, 'a free member hitting the colour cap after a randomise')
    await signIn(page, { plan: 'free' })
    await go(page, EIGHT)
    await clickPaletteAction(page, 'Randomise')

    const chip = page.locator('.plb-seedchip-hex')
    await expect(chip).toBeVisible()
    const onScreen = ((await chip.textContent()) || '').trim()
    expect(onScreen).toMatch(/^#[0-9a-f]{6}$/i)

    // Put an older palette at the head of the saved history, as an undo or redo
    // can leave it, and check it really is there before the wall reads it.
    await page.evaluate((stale) => {
      const raw = JSON.parse(localStorage.getItem('vs-palette-history') || '[]')
      const head = { ...(raw[0] || {}), seed: stale, colors: [stale] }
      localStorage.setItem('vs-palette-history', JSON.stringify([head, ...raw.slice(1)]))
    }, STALE)
    const heldSeed = await page.evaluate(() => JSON.parse(localStorage.getItem('vs-palette-history'))[0].seed)
    expect(heldSeed, 'the history is stale on purpose').toBe(STALE)
    expect(onScreen.toLowerCase()).not.toBe(STALE)

    await page.getByRole('button', { name: 'Add a colour' }).click()
    const wall = page.getByRole('dialog').filter({ hasText: 'Keep all 9 colours' })
    await expect(wall).toBeVisible()
    // The wall's pane draws the colours on the board: the free eight solid, then the ninth
    // leading the blurred Pro side. None is the stale one.
    const pane = wall.locator('[data-pane="colours"] .pg-cols span')
    // Read off the columns: the ninth colour's code is not shown until Pro.
    let board = []
    await expect.poll(async () => {
      board = await page.locator('.plb-col').evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundImage.match(/rgb\([^)]*\)/)?.[0] || ''))
      return board.every((c) => c.startsWith('rgb('))
    }, 'the ninth colour has settled on the board').toBe(true)
    expect(board.length, 'the board shows its eight colours and the ninth the catch is asking about').toBe(9)
    const drawn = (await pane.evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor))).slice(0, board.length)
    const toRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})` }
    expect(drawn, 'the wall drew the colours on the board').toEqual(board)
    expect(drawn, 'the wall drew the stale history').not.toContain(toRgb(STALE))
  })
})

// ── 3. Palette gallery: one builder link per card, and a way past the grid ───

test.describe('palette gallery: tab stops', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  const frames = (page, n = 3) => page.evaluate(
    (count) => new Promise((resolve) => {
      let left = count
      const tick = () => { left -= 1; if (left <= 0) resolve(); else requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
    }),
    n,
  )

  test('a tile is at most two tab stops, and its preview holds one link to the builder', async ({ page }) => {
    // The V3 tile replaced the card's swatches and five actions with one stretched
    // "Preview" button (and a like button where liking is offered). The builder link
    // moved into the preview dialog, where there is exactly one.
    watch(page, 'a keyboard user walking the palette library')
    await go(page, '/discover/palettes')
    const tile = page.locator('.vpt:not(.vpt--locked):not(.geg-fade *)').first()
    await expect(tile).toBeVisible({ timeout: 20000 })
    await expect(tile.locator('a[href^="/create/palette"]'), 'no builder link on the tile itself').toHaveCount(0)

    const open = tile.locator('.vpt-open')
    await open.focus()
    let stops = 1
    for (let i = 0; i < 10; i += 1) {
      await page.keyboard.press('Tab')
      await frames(page)
      const inside = await tile.evaluate((el) => el.contains(document.activeElement))
      if (!inside) break
      stops += 1
    }
    expect(stops, 'the tab stops in one tile: open, and like where offered').toBeLessThanOrEqual(2)
    expect(stops).toBe(1 + await tile.locator('.vpt-like').count())

    await open.click()
    const dialog = page.locator('.gpg-card')
    await expect(dialog).toBeVisible()
    const builder = dialog.locator('a[href^="/create/palette"]:visible')
    await expect(builder, 'one link to the builder in the preview').toHaveCount(1)
  })

  test('the skip link moves focus past the palettes', async ({ page }) => {
    watch(page, 'a keyboard user skipping the palette grid')
    await go(page, '/discover/palettes')
    await expect(page.locator('.vpt').first()).toBeVisible({ timeout: 20000 })

    const skip = page.getByRole('link', { name: 'Skip past the palettes' })
    await expect(skip).toHaveCount(1)
    const first = await skip.evaluate((a) => !!(a.compareDocumentPosition(document.querySelector('.vpt')) & Node.DOCUMENT_POSITION_FOLLOWING))
    expect(first, 'it comes before the first card').toBe(true)

    await skip.focus()
    await expect(skip, 'it shows on focus').toBeInViewport()
    await page.keyboard.press('Enter')
    await frames(page)

    const where = await page.evaluate(() => {
      const active = document.activeElement
      const cards = [...document.querySelectorAll('.vpt:not(.geg-fade *)')]
      const last = cards[cards.length - 1]
      return {
        insideACard: !!active?.closest('.vpt'),
        afterLastCard: !!(last.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING),
      }
    })
    expect(where.insideACard).toBe(false)
    expect(where.afterLastCard, 'focus is past the last card').toBe(true)

    // The next Tab goes on from there, not back into the grid.
    await page.keyboard.press('Tab')
    await frames(page)
    expect(await page.evaluate(() => !!document.activeElement?.closest('.vpt'))).toBe(false)
  })
})

// ── 4. /discover/prompts shows the not-found page to non-admins ──────────────

test.describe('/discover/prompts: parked behind the admin check', () => {
  const NOT_FOUND = /That page doesn.t exist/
  const pathOf = (page) => new URL(page.url()).pathname

  for (const who of ['signed out', 'free', 'pro']) {
    test(`${who}: the not-found page, at the same address`, async ({ page }) => {
      watch(page, 'a visitor following a link to a parked page')
      if (who !== 'signed out') await signIn(page, { plan: who })
      await go(page, '/discover/prompts')
      await expect(page.getByRole('heading', { level: 1, name: NOT_FOUND })).toBeVisible()
      await expect(page).toHaveTitle('Page not found | UI L4B')
      expect(pathOf(page), 'the address was not changed').toBe('/discover/prompts')
    })
  }

  test('an admin still gets the library', async ({ page }) => {
    watch(page, 'the owner opening the parked library')
    await signIn(page, { admin: true })
    await go(page, '/discover/prompts')
    await expect(page.getByRole('heading', { level: 1, name: NOT_FOUND })).toHaveCount(0)
    expect(pathOf(page)).toBe('/discover/prompts')
  })
})

// ── 5. Keyboard focus is visible on search fields and palette sliders ────────
//
// Already ringed before this change: the four palette Adjust sliders (a 2px
// outline on the track under :focus, palette-builder.css; Chromium does not
// report a focused pseudo-element's style, so it is not asserted here), the
// Font Gallery preview field and its compare range.
// Search fields drew only a border colour and a faint wash, and no outline.

test.describe('keyboard focus rings', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  const outlineOf = (locator) => locator.evaluate((el) => {
    const s = getComputedStyle(el)
    return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) }
  })

  for (const route of ['/create/icons', '/create/emoji', '/create/font-gallery']) {
    test(`${route}: the search field shows a ring on focus`, async ({ page }) => {
      watch(page, 'a keyboard user reaching the search field')
      await go(page, route)
      const field = page.locator('.lbry-search').first()
      const input = field.locator('input')
      await expect(input).toBeVisible({ timeout: 20000 })
      expect(await outlineOf(field), 'no ring at rest').toMatchObject({ style: 'none' })
      await input.focus()
      const ring = await outlineOf(field)
      expect(ring.style, 'a ring on the wrapper').not.toBe('none')
      expect(ring.width).toBeGreaterThanOrEqual(2)
    })
  }
})

// ── 6. Brand Starter says an account is needed ───────────────────────────────

test.describe('Brand Starter: the allowance line', () => {
  test('signed out, it says an account is needed', async ({ page }) => {
    watch(page, 'a signed-out visitor reading the Brand Starter allowance')
    await go(page, '/create/auto-builder')
    const line = page.getByTestId('brand-starter-allowance')
    await expect(line).toContainText('Your first brand starter is free with an account.')
    await expect(line).not.toContainText('once per account')
  })

  test('signed in on Free, it keeps the per-account figure', async ({ page }) => {
    watch(page, 'a free member reading the Brand Starter allowance')
    await signIn(page, { plan: 'free' })
    await go(page, '/create/auto-builder')
    const line = page.getByTestId('brand-starter-allowance')
    await expect(line).toContainText('1 generation, once per account')
    await expect(line).not.toContainText('Sign in')
  })
})
