// THE PALETTE PAGE'S EXPLORE PANEL.
//
// One panel with three tabs: Suggested (variations of the person's own colours),
// Palettes and Brands. At 1024 and up it is a region docked beside the colours,
// which it pushes and never covers. Below that it is a non-modal dialog on the
// foot of the screen, and it takes the place of the bottom buttons.
//
//   · A tile puts its colours on the board. Pressing it again puts everything
//     back: colours, seed, colour system and the Adjust all sliders.
//   · ONE snapshot serves every tab. It is taken on the first tile, survives moving
//     between tabs, and is dropped by going back or by a real edit.
//   · "Your palette" is shown above the tiles, and reads "Before" once one is tried.
//   · A paid brand's colours never reach a free visitor's page.
//
// MUTATIONS (what to break to see each go red):
//   `position: absolute` on .pal-ex at 1440                                  -> "docks beside the colours"
//   drop `trialSnapRef.current = null` + setColors(snap.colors) in revertTrial -> "pressing it again"
//   build Your palette from the live board                                   -> "Your palette does not follow"
//   null trialSnapRef in setGalleryTab                                       -> "one snapshot"
//   put a locked brand's colours in its row                                  -> "a paid brand's colours"
//   drop Roving's onKeyDown, or the focus-return effect                      -> "keyboard"
//   drop `.ui-modal-overlay` from the outside-press closest() list           -> "a press in the Pro pop-up"
//   `dockedHeld = false` in the outside-press handler                        -> "a real edit"
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { clickPaletteAction, explorePanel, openAdjustAll, paletteToolbar, readSeed } from './palette-helpers.js'
import { withAvailability } from './price-payload.js'
import { BRAND_PALETTES } from '../../api/_lib/library/brandPalettes.js'

// A fixed five-colour board, so "the original colours" is a known thing.
const START = ['#14224A', '#249EAF', '#F2C14E', '#2563EB', '#C0392B']
const url = (hexes) => `/create/palette?c=${hexes.map((h) => h.replace('#', '')).join(',')}`
const NAME = 'Explore palettes and brands'

const hexes = async (page) => (await page.locator('.pal-col .pal-hex').allTextContents()).map((s) => s.trim())
const joined = async (page) => (await hexes(page)).join()
const opener = (page) => paletteToolbar(page).getByRole('button', { name: NAME, exact: true })
const systemButton = (page) => paletteToolbar(page).getByRole('button', { name: /^Colour system/ })
const tab = (panel, name) => panel.getByRole('tab', { name, exact: true })
const tiles = (panel) => panel.locator('button.plb-sw-row')
const tile = (panel, name) => tiles(panel).filter({ has: panel.page().locator('.plb-sw-name', { hasText: new RegExp(`^${name}$`) }) })
const applied = (panel) => panel.locator('button.plb-sw-row[aria-pressed="true"]')
const mine = (panel) => panel.locator('.pal-now')
const toHex = (rgb) => '#' + (rgb.match(/\d+/g) || []).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase()
const strip = async (loc) => (await loc.locator('.pal-exline i').evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor))).map(toHex)

/** Everything "going back" must restore. */
async function boardState(page) {
  const sliders = await openAdjustAll(page)
  return {
    hexes: await hexes(page),
    seed: await readSeed(page),
    system: await systemButton(page).getAttribute('aria-label'),
    adjust: await sliders.getByRole('slider').evaluateAll((els) => els.map((el) => el.value)),
  }
}

async function openPanel(page, on = 'Suggested', { path = url(START) } = {}) {
  await go(page, path)
  await expect(page.locator('.pal-col')).toHaveCount(5)
  await clickPaletteAction(page, NAME, 'Explore')
  const panel = explorePanel(page)
  await expect(panel).toBeVisible()
  if (on !== 'Suggested') await tab(panel, on).click()
  await expect(tiles(panel).first(), 'the tiles have rendered').toBeVisible()
  return panel
}

async function chooseSystem(page, name) {
  await systemButton(page).click()
  await page.getByRole('menu', { name: 'Colour system' }).getByRole('menuitemradio', { name }).click()
  await expect(systemButton(page)).toHaveAccessibleName(name)
}

async function settled(loc) {
  const top = () => loc.evaluate((el) => el.getBoundingClientRect().top)
  await expect.poll(async () => { const a = await top(); await loc.page().waitForTimeout(120); return a === await top() }, { message: 'the panel has settled' }).toBe(true)
}

test.describe('Explore beside the colours', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  for (const colorScheme of ['light', 'dark']) {
    test(`${colorScheme}: it docks beside the colours, covers none of them, and marks the tile in use`, async ({ page }) => {
      watch(page, 'a designer opening Explore on a laptop')
      await page.emulateMedia({ colorScheme })
      const panel = await openPanel(page)
      await settled(panel)
      await expect(panel).toHaveRole('complementary')
      const box = await panel.boundingBox()
      expect(Math.round(box.width), 'the drawn width').toBe(352)
      expect(box.x + box.width).toBeLessThanOrEqual(1440)
      const cols = await page.locator('.pal-col').evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { right: r.right, w: r.width } }))
      for (const [i, c] of cols.entries()) {
        expect(c.right, `column ${i + 1} runs under the panel`).toBeLessThanOrEqual(box.x + 1)
        expect(c.w, `column ${i + 1} is squeezed`).toBeGreaterThan(150)
      }
      const first = tiles(panel).first()
      const ring = () => first.locator('.pal-exline').evaluate((el) => getComputedStyle(el).boxShadow)
      expect(await ring(), 'a resting tile has no ring').toBe('none')
      await first.click()
      await expect(first).toHaveAttribute('aria-pressed', 'true')
      expect(await ring(), 'the tile in use has a ring').not.toBe('none')
    })
  }

  test('it opens on Suggested, with your palette above the free variations and one line for the rest', async ({ page }) => {
    watch(page, 'a designer opening Explore')
    const panel = await openPanel(page)
    await expect(panel.getByRole('tab')).toHaveText(['Suggested', 'Palettes', 'Brands'])
    await expect(tab(panel, 'Suggested')).toHaveAttribute('aria-selected', 'true')
    await expect(mine(panel)).toContainText('Your palette')
    await expect(mine(panel)).toContainText(/Balance \d+/)
    expect(await strip(mine(panel)), 'your palette, in order').toEqual(START)
    await expect(mine(panel).getByRole('button', { name: /^Compare/ }), 'nothing to compare yet').toHaveCount(0)
    await expect(tile(panel, 'Warmer')).toContainText('Hues pulled toward amber')
    await expect(applied(panel)).toHaveCount(0)
    for (const line of await panel.locator('.pal-exline').evaluateAll((els) => els.map((el) => [...el.children].map((c) => c.getBoundingClientRect().width)))) {
      expect(line).toHaveLength(5)
      expect(Math.max(...line) - Math.min(...line), 'every colour in a strip has the same width').toBeLessThanOrEqual(1)
    }
    await expect(panel.locator('.pal-expro')).toContainText(/\d+ more ways to shift it/)
  })

  test('Pro: every variation is a tile, in its four groups', async ({ page }) => {
    watch(page, 'a Pro designer opening Explore')
    await signIn(page, { plan: 'pro' })
    const panel = await openPanel(page)
    await expect(panel.getByRole('heading', { level: 3 })).toHaveText(['Temperature', 'Strength', 'Light and dark', 'Hue'])
    await expect(panel.locator('.pal-expro')).toHaveCount(0)
    await expect(tile(panel, 'Softer')).toBeEnabled()
  })
})

test.describe('trying a tile and going back', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('it goes on the board, and pressing it again restores colours, seed, system and sliders', async ({ page }) => {
    watch(page, 'a designer trying Warmer and going back')
    await signIn(page, { plan: 'pro' })
    const panel = await openPanel(page)
    // Move a slider first, so "everything" is more than the colours. With the panel
    // open the slider must keep focus while the tiles rebuild.
    const hue = (await openAdjustAll(page)).getByRole('slider', { name: 'Hue, every colour' })
    await hue.focus()
    for (const n of ['1', '2']) {
      await page.keyboard.press('ArrowRight')
      await expect(hue).toHaveValue(n)
      await expect(hue, 'the slider kept focus').toBeFocused()
    }
    await expect.poll(() => joined(page)).not.toBe(START.join())
    const before = await boardState(page)
    await expect.poll(() => strip(mine(panel))).toEqual(before.hexes)

    const warmer = tile(panel, 'Warmer')
    await warmer.click()
    await expect(warmer).toHaveAttribute('aria-pressed', 'true')
    await expect(warmer, 'its name says what the next press does').toHaveAccessibleName(/on your board\. Press again to go back/)
    await expect.poll(() => joined(page)).not.toBe(before.hexes.join())
    await expect(applied(panel), 'exactly one').toHaveCount(1)
    await expect(mine(panel)).toContainText('Before')
    expect(await strip(mine(panel)), 'Your palette does not follow the board').toEqual(before.hexes)
    await expect(mine(panel).getByRole('button', { name: 'Compare Warmer with your palette' })).toBeVisible()

    await warmer.click()
    await expect.poll(() => joined(page)).toBe(before.hexes.join())
    expect(await boardState(page), 'everything is back').toEqual(before)
    await expect(warmer).toHaveAttribute('aria-pressed', 'false')
    await expect(warmer, 'focus stays on the tile').toBeFocused()
    await expect(page.locator('p.sr-only[aria-live="polite"]', { hasText: 'Your palette is back.' })).toHaveCount(1)
    await expect(mine(panel)).toContainText('Your palette')
    await expect(mine(panel).getByRole('button', { name: /^Compare/ })).toHaveCount(0)
  })

  test('Warmer, then Cooler, then Cooler again returns to the original, not to Warmer', async ({ page }) => {
    watch(page, 'a designer flicking between Warmer and Cooler')
    const panel = await openPanel(page)
    const original = await boardState(page)
    const [warmer, cooler] = [tile(panel, 'Warmer'), tile(panel, 'Cooler')]
    await warmer.click()
    await expect(warmer).toHaveAttribute('aria-pressed', 'true')
    const warm = await joined(page)
    await cooler.click()
    await expect(cooler).toHaveAttribute('aria-pressed', 'true')
    await expect(warmer).toHaveAttribute('aria-pressed', 'false')
    expect(await joined(page)).not.toBe(warm)
    await cooler.click()
    await expect(applied(panel)).toHaveCount(0)
    expect(await boardState(page)).toEqual(original)
  })

  test('Warmer keeps teal in the teal family, and Cooler keeps blue from running to violet', async ({ page }) => {
    watch(page, 'a designer with a teal palette')
    await signIn(page, { plan: 'pro' })
    const panel = await openPanel(page, 'Suggested', { path: url(['#0F766E', '#14B8A6', '#2DD4BF', '#0EA5E9', '#2563EB']) })
    const own = await strip(mine(panel))
    const hue = (hex) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      const max = Math.max(r, g, b); const d = max - Math.min(r, g, b)
      if (!d) return 0
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
      return (h * 60 + 360) % 360
    }
    const shift = (a, b) => { const d = Math.abs(hue(a) - hue(b)); return Math.min(d, 360 - d) }
    for (const name of ['Warmer', 'Cooler']) {
      const got = await strip(tile(panel, name))
      expect(got).toHaveLength(own.length)
      expect(got.join(), `${name} changes something`).not.toBe(own.join())
      for (const [i, hex] of got.entries()) expect(shift(own[i], hex), `${name} moved ${own[i]} to ${hex}, more than a step`).toBeLessThanOrEqual(25)
    }
  })

  test('Undo after a tile puts the colours back and clears the mark', async ({ page }) => {
    watch(page, 'a designer undoing a variation')
    const panel = await openPanel(page)
    // The board is written to history after a short pause; before that Undo has nothing to go back to.
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vs-palette-history') || '[]').length), { message: 'the original board is in history' }).toBeGreaterThan(0)
    await tiles(panel).first().click()
    await expect.poll(() => joined(page)).not.toBe(START.join())
    const undo = paletteToolbar(page).getByRole('button', { name: 'Undo', exact: true })
    await expect(undo).toBeEnabled()
    await undo.click()
    await expect.poll(() => joined(page)).toBe(START.join())
    await expect(applied(panel)).toHaveCount(0)
    expect(await strip(mine(panel))).toEqual(START)
  })

  test('a real edit after a tile makes the board yours again and rebuilds the suggestions from it', async ({ page, context }) => {
    watch(page, 'a designer editing a colour after trying a variation')
    const panel = await openPanel(page)
    await tiles(panel).first().click()
    await expect(applied(panel)).toHaveCount(1)
    const second = page.locator('.pal-col').nth(1)
    await second.hover()
    await second.getByRole('button', { name: /^Move right: / }).click()
    await expect(panel, 'the docked panel stays open through an edit').toBeVisible()
    await expect(applied(panel), 'nothing is on trial any more').toHaveCount(0)
    const edited = await hexes(page)
    await expect.poll(async () => (await strip(mine(panel))).join()).toBe(edited.join())
    // The suggestions are the ones a fresh visit to the edited board gets.
    const other = await context.newPage()
    await other.setViewportSize({ width: 1440, height: 900 })
    const fresh = await openPanel(other, 'Suggested', { path: url(edited) })
    const list = async (p) => Promise.all((await tiles(p).all()).map(strip))
    const want = await list(fresh)
    await expect.poll(() => list(panel)).toEqual(want)
  })

  test('the "?" shows and hides what the balance score measures, and Compare opens Preview beside your own', async ({ page }) => {
    watch(page, 'someone wondering what the balance score is')
    const panel = await openPanel(page)
    const info = mine(panel).getByRole('button', { name: 'What the balance score measures' })
    const help = panel.locator('#pal-exbal')
    await expect(info).toHaveAttribute('aria-expanded', 'false')
    await expect(help).toBeHidden()
    await info.click()
    await expect(info).toHaveAttribute('aria-expanded', 'true')
    await expect(help).toBeVisible()
    await expect(help).toContainText(/tone range/i)
    await info.click()
    await expect(help).toBeHidden()

    await tiles(panel).first().click()
    await mine(panel).getByRole('button', { name: /^Compare .* with your palette$/ }).click()
    await expect(page.getByRole('dialog', { name: 'Palette preview' })).toBeVisible()
  })
})

test.describe('one snapshot across the tabs', () => {
  test.use({ viewport: { width: 1680, height: 900 } })

  test('a palette, then a brand, then a variation: your palette stays yours, and going back lands on it', async ({ page }) => {
    watch(page, 'a designer trying things from every tab, then backing out')
    await go(page, url(START))
    await expect(page.locator('.pal-col')).toHaveCount(5)
    // A free system that a brand does not use, so one that came back was restored.
    await chooseSystem(page, /Monochromatic/)
    const original = await boardState(page)
    await opener(page).click()
    const panel = explorePanel(page)

    await tab(panel, 'Palettes').click()
    const palette = tiles(panel).first()
    await palette.click()
    await expect(palette).toHaveAttribute('aria-pressed', 'true')
    const withPalette = await joined(page)
    expect(withPalette).not.toBe(original.hexes.join())

    await tab(panel, 'Brands').click()
    expect(await strip(mine(panel)), 'the tab change kept the snapshot').toEqual(original.hexes)
    const brand = tiles(panel).first()
    await brand.click()
    await expect(brand).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => joined(page)).not.toBe(withPalette)
    await expect(systemButton(page), 'the brand moved the system').not.toHaveAccessibleName(/Monochromatic/)
    await tab(panel, 'Palettes').click()
    await expect(applied(panel), 'the palette is no longer the one on the board').toHaveCount(0)

    await tab(panel, 'Suggested').click()
    await expect(applied(panel)).toHaveCount(0)
    expect(await strip(mine(panel))).toEqual(original.hexes)
    const variation = tiles(panel).first()
    await variation.click()
    await expect(variation).toHaveAttribute('aria-pressed', 'true')
    await variation.click()
    expect(await boardState(page), 'back on your own colours and system, not the brand').toEqual(original)

    // And the same from the brand itself.
    await tab(panel, 'Brands').click()
    await tiles(panel).first().click()
    await expect(applied(panel)).toHaveCount(1)
    await applied(panel).click()
    expect(await boardState(page)).toEqual(original)
  })

  test('the toolbar button closes the open panel and says so', async ({ page }) => {
    watch(page, 'a designer closing Explore from the toolbar')
    const panel = await openPanel(page)
    await expect(opener(page)).toHaveAttribute('aria-expanded', 'true')
    await opener(page).click()
    await expect(panel).toHaveCount(0)
    await expect(opener(page)).toHaveAttribute('aria-expanded', 'false')
  })
})

test.describe('searching, and what comes with Pro', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('Brands search matches names, never a hex, and Clear search returns to the field', async ({ page }) => {
    watch(page, 'a designer searching the brands')
    const panel = await openPanel(page, 'Brands')
    const search = panel.getByRole('searchbox', { name: 'Search brands' })
    const all = await tiles(panel).count()
    expect(all).toBeGreaterThan(2)
    const name = (await tiles(panel).first().locator('.plb-sw-name').textContent()).trim()
    await search.fill(name.slice(0, 4).toLowerCase())
    await expect(tile(panel, name)).toBeVisible()
    const free = BRAND_PALETTES.find((b) => b.free === true)
    await search.fill(free.colors[0].replace('#', ''))
    await expect(panel.getByRole('heading', { name: /^No brand called/ })).toBeVisible()
    await expect(tiles(panel)).toHaveCount(0)
    await expect(mine(panel), 'Your palette stays').toBeVisible()
    await panel.getByRole('button', { name: 'Clear search' }).click()
    await expect(search).toHaveValue('')
    await expect(search).toBeFocused()
    await expect(tiles(panel)).toHaveCount(all)
  })

  test("a paid brand's colours are not in the page, the paint, the accessibility tree or the search", async ({ page }) => {
    watch(page, "a free visitor looking for a paid brand's colours")
    const achromatic = (hex) => { const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v) < 24 }
    const FREE = new Set(BRAND_PALETTES.filter((b) => b.free === true).flatMap((b) => b.colors.map((c) => c.toUpperCase())))
    const paid = [...new Set(BRAND_PALETTES.filter((b) => b.free !== true).flatMap((b) => b.colors.map((c) => c.toUpperCase())).filter((h) => !achromatic(h) && !FREE.has(h)))]
    expect(paid.length, 'the check has colours to look for').toBeGreaterThan(10)
    const panel = await openPanel(page, 'Brands')
    const painted = async () => new Set((await panel.locator('*').evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor))).map(toHex))
    // The page quotes back what was typed; that is the visitor's own text, not a leak.
    const leaks = async (typed = '') => {
      const own = (t) => (typed ? t.replaceAll(new RegExp(typed, 'gi'), '') : t).toUpperCase()
      const html = own(await panel.evaluate((el) => el.outerHTML))
      const aria = own(await panel.ariaSnapshot())
      const paint = await painted()
      return paid.filter((hex) => html.includes(hex.slice(1)) || aria.includes(hex.slice(1)) || paint.has(hex))
    }
    expect(await leaks()).toEqual([])
    expect([...await painted()], 'positive control: a free brand is painted').toContain([...FREE].find((h) => !achromatic(h)))

    // Searching a paid brand by name shows its name, locked, and no colours; it opens the Pro pop-up.
    const locked = BRAND_PALETTES.find((b) => b.free !== true)
    await panel.getByRole('searchbox').fill(locked.name)
    const row = panel.getByRole('button', { name: `${locked.name}, comes with Pro` })
    await expect(row).toBeVisible()
    await expect(row.locator('.pal-exline')).toHaveCount(0)
    expect(await leaks()).toEqual([])
    const hex = paid[0].slice(1)
    await panel.getByRole('searchbox').fill(hex)
    await expect(panel.getByRole('heading', { name: /^No brand called/ })).toBeVisible()
    expect(await leaks(hex)).toEqual([])
    await panel.getByRole('searchbox').fill(locked.name)
    const before = await joined(page)
    await row.click()
    await expect(page.locator('.pg-dialog')).toBeVisible()
    expect(await joined(page), 'the board did not change').toBe(before)
  })

  for (const on of ['Suggested', 'Palettes', 'Brands']) {
    test(`${on}: Pro is said once, at the end, and leads to the plans page`, async ({ page }) => {
      watch(page, 'a free visitor reading the panel')
      await page.route('**/api/get-prices*', (r) => r.fulfill({ json: withAvailability({ monthly: { usd: 7 }, yearly: { usd: 48 } }) }))
      const panel = await openPanel(page, on)
      const stray = await panel.evaluate((root) => {
        const out = []
        const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        for (let n = walk.nextNode(); n; n = walk.nextNode()) if (/\bPro\b/.test(n.textContent) && !n.parentElement.closest('.pal-expro, .pal-exmore')) out.push(n.textContent.trim())
        return out
      })
      expect(stray, 'Pro on a tile').toEqual([])
      if (on === 'Palettes') await expect(panel.locator('.pal-exmore')).toContainText(/Free covers \d+ of the \d+ curated palettes\./)
      // Seen to fail with <ProPrice /> taken off the block.
      await expect(panel.locator('.pro-price'), 'the price sits beside the way to Pro').toHaveText(/a month, billed yearly at .+cancel any time\.$/)
      const link = panel.getByRole('link', { name: 'See what Pro adds' })
      await expect(link).toHaveCount(1)
      await link.click()
      await expect(page).toHaveURL(/\/plans$/)
      await expect(page.getByRole('dialog', { name: NAME })).toHaveCount(0)
    })
  }
})

test.describe('keyboard and movement', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('keyboard: tabs by arrow, one Tab stop for the tiles, Enter tries and goes back, Escape returns to the button', async ({ page }) => {
    watch(page, 'a keyboard user in Explore')
    await go(page, url(START))
    await expect(page.locator('.pal-col')).toHaveCount(5)
    await opener(page).focus()
    await page.keyboard.press('Enter')
    const panel = explorePanel(page)
    await expect(tab(panel, 'Suggested'), 'focus lands on the open tab').toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(tab(panel, 'Palettes')).toBeFocused()
    await expect(tab(panel, 'Palettes')).toHaveAttribute('aria-controls', 'plb-ex-panel-community')
    await expect(tab(panel, 'Brands'), 'a tab that is not open controls nothing').not.toHaveAttribute('aria-controls', /.+/)
    await expect(panel.getByRole('tabpanel')).toHaveAttribute('id', 'plb-ex-panel-community')
    await page.keyboard.press('End')
    await expect(tab(panel, 'Brands')).toBeFocused()
    await page.keyboard.press('Home')
    await expect(tab(panel, 'Suggested')).toBeFocused()

    const rows = tiles(panel)
    for (let i = 0; i < 4 && !(await rows.first().evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab')
    await expect(rows.first(), 'Tab reaches the first tile within four presses').toBeFocused()
    expect(await rows.evaluateAll((els) => els.filter((el) => el.tabIndex === 0).length), 'one Tab stop').toBe(1)
    await page.keyboard.press('ArrowDown')
    await expect(rows.nth(1)).toBeFocused()
    await page.keyboard.press('End')
    await expect(rows.last()).toBeFocused()
    await page.keyboard.press('Home')
    await expect(rows.first()).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(rows.first()).toHaveAttribute('aria-pressed', 'true')
    await expect(rows.first()).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(rows.first()).toHaveAttribute('aria-pressed', 'false')
    expect(await joined(page)).toBe(START.join())
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
    await expect(opener(page), 'focus returns to the toolbar button').toBeFocused()
  })

  test('less movement: the panel does not slide in', async ({ page }) => {
    watch(page, 'someone who asked for less motion')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const panel = await openPanel(page)
    const motion = () => panel.evaluate((el) => { const s = getComputedStyle(el); return s.animationName !== 'none' && parseFloat(s.animationDuration) > 0.01 })
    expect(await motion(), 'positive control').toBe(true)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    expect(await motion()).toBe(false)
  })

  test('every colour system says what it does to a screen reader', async ({ page }) => {
    watch(page, 'a screen-reader user choosing a colour system')
    await go(page, url(START))
    await systemButton(page).click()
    const rows = page.getByRole('menu', { name: 'Colour system' }).getByRole('menuitemradio')
    expect(await rows.count()).toBeGreaterThan(3)
    for (const text of await rows.evaluateAll((els) => els.map((el) => {
      const ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)
      return (ids.map((id) => document.getElementById(id)?.textContent || '').join(' ') || el.textContent).trim()
    }))) expect(text.length, `"${text}" explains nothing`).toBeGreaterThan(10)
  })
})

test.describe('Explore under the colours', () => {
  for (const [width, height, touch] of [[768, 1024, true], [900, 900, false], [390, 664, true], [390, 600, true], [320, 640, true]]) {
    test(`${width}x${height}: the colours stay in view above it, nothing scrolls sideways, and a tile can be tried and undone`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width, height }, ...(touch ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) })
      const page = await ctx.newPage()
      watch(page, `someone exploring at ${width}px`)
      const panel = await openPanel(page)
      await settled(panel)
      await expect(panel).toHaveRole('dialog')
      await expect(panel).toHaveAttribute('aria-modal', 'false')
      const box = await panel.boundingBox()
      expect(Math.round(box.x)).toBe(0)
      expect(Math.round(box.width)).toBe(width)
      expect(Math.round(box.y + box.height), 'it sits on the foot of the screen').toBeGreaterThanOrEqual(height - 1)
      // All five colours can be judged while the panel is open.
      for (const col of await page.locator('.pal-col').all()) {
        const c = await col.boundingBox()
        expect(c.y + Math.min(c.height, 40), 'a colour is under the panel').toBeLessThanOrEqual(box.y + 1)
      }
      const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
      expect(wide, 'the page scrolls sideways').toBe(false)
      for (const on of ['Suggested', 'Palettes', 'Brands']) {
        await tab(panel, on).click()
        await expect(tiles(panel).first()).toBeVisible()
        expect(await panel.locator('.plb-sx-body').evaluate((el) => el.scrollWidth > el.clientWidth + 1), `${on} scrolls sideways`).toBe(false)
        const first = tiles(panel).first()
        await first.click()
        await expect(first).toHaveAttribute('aria-pressed', 'true')
        await expect.poll(() => joined(page)).not.toBe(START.join())
        await first.scrollIntoViewIfNeeded()
        await first.click()
        await expect.poll(() => joined(page)).toBe(START.join())
      }
      if (width < 768) {
        for (const button of [panel.getByRole('button', { name: 'Close', exact: true }), tab(panel, 'Brands')]) {
          const b = await button.boundingBox()
          expect(Math.min(b.width, b.height), 'a 44px target').toBeGreaterThanOrEqual(44)
        }
      }
      await panel.getByRole('button', { name: 'Close', exact: true }).click()
      await expect(panel).toHaveCount(0)
      await ctx.close()
    })
  }

  test('390x664: "?" and Compare take a press over their whole 44px', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
    const page = await ctx.newPage()
    watch(page, 'someone tapping the small controls on a phone')
    const panel = await openPanel(page)
    await tiles(panel).first().tap()
    await settled(panel)
    for (const name of ['What the balance score measures', /^Compare /]) {
      const got = await mine(panel).getByRole('button', { name }).evaluate((el) => {
        const r = el.getBoundingClientRect(); const x = r.left + r.width / 2
        return { size: Math.min(r.width, r.height), hits: [r.top + 1, r.top + r.height / 2, r.bottom - 1].map((y) => el.contains(document.elementFromPoint(x, y))) }
      })
      expect(got.size).toBeGreaterThanOrEqual(44)
      expect(got.hits, `${name}`).toEqual([true, true, true])
    }
    await ctx.close()
  })

  test('900: a press in the Pro pop-up, or beside it, does not close Explore behind it', async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 900 })
    watch(page, 'a free visitor on a tablet who pressed a paid brand')
    const panel = await openPanel(page, 'Brands')
    await panel.getByRole('searchbox').fill(BRAND_PALETTES.find((b) => b.free !== true).name)
    await panel.locator('.pal-exlocked').first().click()
    const pro = page.locator('.pg-dialog')
    await expect(pro).toBeVisible()
    await pro.getByRole('heading').first().click()
    await expect(pro).toBeVisible()
    await expect(panel).toHaveCount(1)
    await page.mouse.click(4, 4)
    await expect(pro).toHaveCount(0)
    await expect(panel, 'a press beside the pop-up closes the pop-up, not Explore').toHaveCount(1)
  })
})

test.describe('the toolbar stays one row with Explore open', () => {
  for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1024, 768], [1440, 900]]) {
    test(`at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      watch(page, `a designer at ${width}px`)
      const shape = () => paletteToolbar(page).evaluate((bar) => {
        const mids = [...bar.querySelectorAll('button, a')].filter((b) => b.offsetParent).map((b) => { const r = b.getBoundingClientRect(); return r.top + r.height / 2 })
        return { h: Math.round(bar.getBoundingClientRect().height), spread: Math.max(...mids) - Math.min(...mids) <= 2, scrolls: bar.scrollWidth > bar.clientWidth + 1 }
      })
      await go(page, url(START))
      await expect(page.locator('.pal-col')).toHaveCount(5)
      const closed = await shape()
      expect(closed).toMatchObject({ spread: true, scrolls: false })
      await clickPaletteAction(page, NAME, 'Explore')
      await settled(explorePanel(page))
      expect(await shape()).toEqual(closed)
    })
  }
})
