// PALETTE BUILDER TO CONTRAST CHECKER, the hand-off (slice 3, part A).
//
// The checker opens on a pair taken from the palette, the pair travels in the
// address, and the toolbar names the way back. Part B (the "Your palette" strip
// and the palette-painted previews) has its own tests.
//
//   P1  Extra tools > Check contrast opens the palette's reading pair, not the default grey
//       (and a column's "Check contrast" opens that colour, paired by what it is)
//   P3  Back to palette returns to the same colours, locks and system
//   P4  a reload of the hand-off address keeps the pair and the back link
//       (and a role outside the list, or a `from` that is not "palette", is ignored)
//   P6  a direct visit shows no back link and keeps the default pair
//       (and Copy link never writes `from` or the roles)
//
// The palette is seeded by hand, and every expected pair below is worked out from
// it with the CIE L* formula, never read back from the page:
//
//   #1E3A8A  Primary    L* 27.1   dark, under the 30 line for body text
//   #F59E0B  Secondary  L* 72.2   light; white on it is 2.15:1, near black on it is 9.11:1
//   #0F766E  Accent     L* 44.5
//   #F7F7F4  Subtle     L* 97.2   lighter than 95, so it is the page ground
//   #0B1220  Deep       L* 5.5    the darkest colour
//
//   reading pair        #0B1220 on #F7F7F4   (deep on subtle)
//   Primary's column    #1E3A8A on #F7F7F4   (a dark colour is checked as text)
//   Secondary's column  #0B0C0E on #F59E0B   (a light colour is a fill; white fails 3:1)
//
// MUTATIONS (each turns the tests named red):
//   readingPair returns the default grey and white                 -> "P1 Extra tools"
//   the Extra tools item still calls navigate('/create/contrast')  -> "P1 Extra tools", "P4"
//   columnPair swaps fg and bg for a light colour                  -> "P1 a column"
//   DARK_COLUMN_BELOW raised to 80 (Secondary becomes text)        -> "P1 a column"
//   the column menu item left out of the Colour actions menu       -> "P1 a column"
//   openInContrast writes locked: [] to the palette                -> "P3"
//   the back link's `to` changed to /projects                      -> "P3"
//   the back link shown whatever `from` says                       -> "P6", "P4 an unknown role"
//   the hand-off kept in colorHandoff memory instead of the URL    -> "P4 a reload"
//   parseHandoff accepts any role string                           -> "P4 an unknown role"
//   linkText adds &from=palette                                    -> "P6 Copy link"
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openContrastPairs } from './tool-views.js'
import { openPaletteTools } from './palette-helpers.js'

const PALETTE = ['#1E3A8A', '#F59E0B', '#0F766E', '#F7F7F4', '#0B1220']

const seed = (page, { harmony = 'auto', locked = [] } = {}) => page.addInitScript((d) => {
  localStorage.setItem('vs-current-design', JSON.stringify({
    palette: { base: d.palette[0], harmony: d.harmony, extraColors: [], locked: d.locked, activeIdx: 0, colors: d.palette },
  }))
}, { palette: PALETTE, harmony, locked })

const fgField = (page) => page.locator('#cc-fg')
const bgField = (page) => page.locator('#cc-bg')
const backLink = (page) => page.getByRole('link', { name: 'Back to palette' })
const root = (page) => page.locator('.cc')

async function openBoard(page, opts) {
  await seed(page, opts)
  await go(page, '/create/palette')
  await expect(page.locator('.plb-col')).toHaveCount(PALETTE.length)
}

async function checkFromExtraTools(page) {
  const panel = await openPaletteTools(page)
  await panel.getByRole('menuitem', { name: 'Check contrast' }).or(panel.getByRole('button', { name: 'Check contrast' })).first().click()
  await expect(page).toHaveURL(/\/create\/contrast\?/)
  await expect(fgField(page)).toBeVisible()
}

const query = (page) => Object.fromEntries(new URL(page.url()).searchParams)

test.describe('Palette Builder to Contrast Checker', () => {
  test('P1 Extra tools > Check contrast opens the palette\'s reading pair, not the default grey', async ({ page }) => {
    watch(page, 'a designer checking whether their palette reads')
    await openBoard(page)
    await checkFromExtraTools(page)

    expect(query(page)).toEqual({ fg: '0B1220', bg: 'F7F7F4', from: 'palette', fgRole: 'deep', bgRole: 'subtle' })
    await expect(fgField(page)).toHaveValue('#0B1220')
    await expect(bgField(page)).toHaveValue('#F7F7F4')
    // The default pair is 4.83:1; this one is far higher, so a fallback to it would show here too.
    await expect(page.locator('.cc-ratio-num')).not.toHaveText('4.83:1')
    await expect(root(page)).toHaveAttribute('data-from', 'palette')
    await expect(root(page)).toHaveAttribute('data-fg-role', 'deep')
    await expect(root(page)).toHaveAttribute('data-bg-role', 'subtle')
  })

  test('P1 a column\'s Check contrast opens that colour, paired by what it is', async ({ page }) => {
    watch(page, 'a designer asking whether one brand colour works as text or as a button')
    await openBoard(page)

    const openColumnMenu = async (name) => {
      const col = page.getByRole('group', { name: new RegExp(`^${name} #`, 'i') })
      await col.hover()
      await col.getByRole('button', { name: `More actions for ${name}` }).click()
      await page.getByRole('menu', { name: 'Colour actions' }).getByRole('menuitem', { name: 'Check contrast' }).click()
      await expect(page).toHaveURL(/\/create\/contrast\?/)
    }

    // A dark colour is text on the page ground.
    await openColumnMenu('PRIMARY')
    expect(query(page)).toEqual({ fg: '1E3A8A', bg: 'F7F7F4', from: 'palette', fgRole: 'primary', bgRole: 'subtle' })
    await expect(fgField(page)).toHaveValue('#1E3A8A')
    await expect(bgField(page)).toHaveValue('#F7F7F4')

    // A light colour is a fill. White on it is 2.15:1, so the label is near black.
    await page.goBack()
    await expect(page.locator('.plb-col')).toHaveCount(PALETTE.length)
    await openColumnMenu('SECONDARY')
    expect(query(page)).toEqual({ fg: '0B0C0E', bg: 'F59E0B', from: 'palette', fgRole: 'near-black', bgRole: 'secondary' })
    await expect(fgField(page)).toHaveValue('#0B0C0E')
    await expect(bgField(page)).toHaveValue('#F59E0B')
  })

  test('P3 Back to palette returns to the same colours, locks and system', async ({ page }) => {
    watch(page, 'a designer checking a palette and going back to keep editing it')
    await openBoard(page, { harmony: 'monochromatic', locked: [1, 3] })

    const saved = () => page.evaluate(() => {
      const p = JSON.parse(localStorage.getItem('vs-current-design') || 'null')?.palette || {}
      return { colors: (p.colors || []).map((c) => c.toUpperCase()), harmony: p.harmony, locked: [...(p.locked || [])].sort(), extraColors: p.extraColors }
    })
    const board = () => page.locator('.plb-col').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
    const lockedCount = () => page.getByRole('button', { name: /^Unlock / }).count()

    const before = await saved()
    const boardBefore = await board()
    expect(before).toEqual({ colors: PALETTE.map((c) => c.toUpperCase()), harmony: 'monochromatic', locked: [1, 3], extraColors: [] })
    expect(await lockedCount()).toBe(2)

    await checkFromExtraTools(page)
    await expect(backLink(page)).toBeVisible()
    await backLink(page).click()
    await expect(page).toHaveURL(/\/create\/palette$/)
    await expect(page.locator('.plb-col')).toHaveCount(PALETTE.length)

    expect(await saved()).toEqual(before)
    expect(await board()).toEqual(boardBefore)
    expect(await lockedCount()).toBe(2)
  })

  test('P3 the way back names the palette and says a fix stays in the checker', async ({ page }) => {
    watch(page, 'a designer wondering whether a fix will change the palette')
    await openBoard(page)
    await checkFromExtraTools(page)
    const link = backLink(page)
    await expect(link).toHaveText('Palette')
    await expect(link).toHaveAttribute('href', '/create/palette')
    await expect(link).toHaveAttribute('title', 'Back to your palette. Fixes stay here until you apply them.')
  })

  test('P4 a reload of the hand-off address keeps the pair and the back link', async ({ page }) => {
    watch(page, 'a designer reloading the checker they were sent to')
    await openBoard(page)
    await checkFromExtraTools(page)
    const address = page.url()

    await page.reload()
    await expect(fgField(page)).toBeVisible()
    expect(page.url()).toBe(address)
    await expect(fgField(page)).toHaveValue('#0B1220')
    await expect(bgField(page)).toHaveValue('#F7F7F4')
    await expect(backLink(page)).toBeVisible()
    await expect(root(page)).toHaveAttribute('data-fg-role', 'deep')
  })

  test('P4 an unknown role or an unknown source in the address is ignored', async ({ page }) => {
    watch(page, 'someone opening a hand-written address')
    // The palette has five slots, so alt-2 names nothing in it (and "bogus" is not a role at all).
    await seed(page)
    await go(page, '/create/contrast?fg=0B1220&bg=F7F7F4&from=palette&fgRole=bogus&bgRole=alt-2')
    await expect(fgField(page)).toHaveValue('#0B1220')
    await expect(backLink(page)).toBeVisible()
    await expect(root(page)).not.toHaveAttribute('data-fg-role', /.*/)
    await expect(root(page)).not.toHaveAttribute('data-bg-role', /.*/)

    await go(page, '/create/contrast?fg=0B1220&bg=F7F7F4&from=elsewhere&fgRole=deep')
    await expect(fgField(page)).toHaveValue('#0B1220')
    await expect(backLink(page)).toHaveCount(0)
    await expect(root(page)).not.toHaveAttribute('data-from', /.*/)
  })

  test('P4 a role goes once its side is changed', async ({ page }) => {
    watch(page, 'a designer editing the colour they were sent with')
    await seed(page)
    await go(page,'/create/contrast?fg=0B1220&bg=F7F7F4&from=palette&fgRole=deep&bgRole=subtle')
    await expect(root(page)).toHaveAttribute('data-fg-role', 'deep')
    await fgField(page).fill('#334155')
    await fgField(page).press('Enter')
    await expect(root(page)).not.toHaveAttribute('data-fg-role', /.*/)
    await expect(root(page)).toHaveAttribute('data-bg-role', 'subtle')
    await expect(backLink(page)).toBeVisible()
  })

  test('P6 a direct visit shows no back link and keeps the default pair', async ({ page }) => {
    watch(page, 'someone opening the checker from the tools list')
    await go(page, '/create/contrast')
    await expect(fgField(page)).toHaveValue('#6B7280')
    await expect(bgField(page)).toHaveValue('#FFFFFF')
    await expect(backLink(page)).toHaveCount(0)
    await expect(root(page)).not.toHaveAttribute('data-from', /.*/)
    // With no hand-off the toolbar's Back is the default: the tools index.
    const toolsBack = page.getByRole('link', { name: 'Back to all tools', exact: true })
    await expect(toolsBack).toBeVisible()
    await expect(toolsBack).toHaveAttribute('href', '/tools')

    // A shared pair (no `from`) is a direct visit too.
    await go(page, '/create/contrast?fg=0B1220&bg=F7F7F4')
    await expect(fgField(page)).toHaveValue('#0B1220')
    await expect(backLink(page)).toHaveCount(0)
  })

  test('P6 Copy link from a hand-off writes only the pair', async ({ page }) => {
    watch(page, 'a designer sharing the pair they were sent to')
    await page.addInitScript(() => {
      window.__clip = []
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async (text) => { window.__clip.push(text) } },
      })
    })
    await go(page, '/create/contrast?fg=0B1220&bg=F7F7F4&from=palette&fgRole=deep&bgRole=subtle')
    await page.locator('.tl-export-btn').click()
    await page.getByRole('menuitem', { name: 'Copy link', exact: true }).click()
    await expect.poll(() => page.evaluate(() => window.__clip)).toEqual([
      `${new URL(page.url()).origin}/create/contrast?fg=0B1220&bg=F7F7F4`,
    ])
  })
})

// THE "YOUR PALETTE" STRIP (slice 3, part B1). The palette is the same one as
// above, under the analogous system, so each slot's on-screen name differs from
// its role name. Names are written out by hand from the Palette Builder's labels
// for that system (−30° is U+2212, as the board draws it):
//
//   slot 0  #1E3A8A  Primary
//   slot 1  #F59E0B  Analogous −30°
//   slot 2  #0F766E  Analogous +30°
//   slot 3  #F7F7F4  Soft −15°
//   slot 4  #0B1220  Soft +15°
//   then White and Near black, which no palette colour equals
//
// MUTATIONS (each turns the tests named red):
//   kitFrom names a slot with roleName(roleAt(i), 'auto')     -> "P2 the strip lists"
//   a swatch's onClick always calls setFgHex                  -> "P2 a tap sets the targeted side"
//   sideName ignores the role and returns the side word       -> "P2 a fix row names"
//   reserveWord returns the side word only (no strip names)   -> "P2 the page does not change height" at 390
const STRIP_NAMES = ['Primary', 'Analogous −30°', 'Analogous +30°', 'Soft −15°', 'Soft +15°', 'White', 'Near black']
const STRIP_HEX = [...PALETTE.map((h) => h.toUpperCase()), '#FFFFFF', '#0B0C0E']
const swatches = (page) => page.locator('.cc-swatch')
const targetPill = (page, name) => page.getByRole('group', { name: 'Swatches change the' }).getByRole('button', { name, exact: true })

test.describe('The Your palette strip', () => {
  test('P2 the strip lists the roles by the Palette Builder\'s names, in slot order', async ({ page }) => {
    watch(page, 'a designer whose palette uses the analogous system')
    await seed(page, { harmony: 'analogous' })
    await go(page, '/create/contrast')
    await openContrastPairs(page)
    await expect(swatches(page)).toHaveCount(STRIP_NAMES.length)
    await expect(page.locator('.cc-swatch-name')).toHaveText(STRIP_NAMES)
    const hexes = await swatches(page).evaluateAll((els) => els.map((e) => (e.getAttribute('aria-label').match(/#[0-9A-F]{6}/i) || [''])[0].toUpperCase()))
    expect(hexes).toEqual(STRIP_HEX)
    await expect(page.getByRole('heading', { name: 'Pairs to check in your palette' })).toBeVisible()
    // The strip is the palette's own, so it says so and never says "kit".
    await expect(page.locator('.cc-strip')).not.toContainText(/\bkit\b/i)
    await expect(page.locator('.cc-pairs .cc-lede')).not.toContainText('base generates')
  })

  test('P2 a tap sets the targeted side', async ({ page }) => {
    watch(page, 'a designer picking colours from their palette')
    await seed(page, { harmony: 'analogous' })
    await go(page, '/create/contrast?fg=6B7280&bg=FFFFFF')
    await openContrastPairs(page)
    // Text is targeted first.
    await expect(targetPill(page, 'Text')).toHaveAttribute('aria-pressed', 'true')
    await swatches(page).filter({ hasText: 'Analogous +30°' }).click()
    await expect(fgField(page)).toHaveValue('#0F766E')
    await expect(bgField(page)).toHaveValue('#FFFFFF')
    await expect(swatches(page).filter({ hasText: 'Analogous +30°' })).toHaveAttribute('aria-pressed', 'true')

    await targetPill(page, 'Background').click()
    await swatches(page).filter({ hasText: 'Soft −15°' }).click()
    await expect(bgField(page)).toHaveValue('#F7F7F4')
    await expect(fgField(page)).toHaveValue('#0F766E')
    // The pressed swatch follows the targeted side.
    await expect(swatches(page).filter({ hasText: 'Soft −15°' })).toHaveAttribute('aria-pressed', 'true')
    await expect(swatches(page).filter({ hasText: 'Analogous +30°' })).toHaveAttribute('aria-pressed', 'false')
  })

  test('P2 a fix row names the side by its role', async ({ page }) => {
    watch(page, 'a designer fixing the colour they were sent with')
    await seed(page, { harmony: 'analogous' })
    // Secondary on Subtle is about 2:1, and both sides have a fix.
    await go(page, '/create/contrast?fg=F59E0B&bg=F7F7F4&from=palette&fgRole=secondary&bgRole=subtle')
    const lines = page.locator('.cc-fixes-live .cc-fix-line')
    // A palette colour is fixed with a step of its own tint ramp ("Use Analogous −30° 700 (#...)").
    await expect(lines.first()).toHaveText(/^(Use Analogous −30° \d+ \(#|Darken Analogous −30° to #)/)
    await expect(lines.nth(1)).toHaveText(/^(Use Soft −15° \d+ \(#|Darken Soft −15° to #)/)

    // A side changed to a strip colour is named by that colour, not by the role it arrived with.
    await fgField(page).fill('#0F766E')
    await fgField(page).press('Enter')
    await expect(lines.first()).toHaveText(/^(Use Analogous \+30° \d+ \(#|(Lighten|Darken) Analogous \+30° to #)/)

    // A colour that is not in the strip falls back to the side's own word.
    await fgField(page).fill('#E07B00')
    await fgField(page).press('Enter')
    await expect(lines.first()).toContainText('Darken text to #')
  })

  test('P2 a direct visit with no palette names its sides "text" and "background"', async ({ page }) => {
    watch(page, 'someone opening the checker from the tools list')
    await go(page, '/create/contrast?fg=AAAAAA&bg=FFFFFF')
    await openContrastPairs(page)
    await expect(page.locator('.cc-fixes-live .cc-fix-line').first()).toContainText('Darken text to #')
    await expect(page.locator('.cc-pairs .cc-lede')).toContainText('From the colours your base generates. Build a palette to check your own.')
  })

  // R: spec 5.2. Tapping through every text and background colour of the strip
  // changes the pair, so the fix rows change in count and wording. The page must
  // stay the same height. At 390 the fixes reserve is what holds it still; from
  // 901px the page is as tall as its main column.
  for (const vp of [{ width: 1440, height: 900, phone: false }, { width: 390, height: 844, phone: true }]) {
    test(`P2 the page does not change height as strip colours are tapped at ${vp.width}`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.phone, hasTouch: vp.phone })
      const page = await ctx.newPage()
      watch(page, `a window ${vp.width}px wide`)
      await seed(page, { harmony: 'analogous' })
      await go(page, '/create/contrast?fg=F59E0B&bg=F7F7F4&from=palette&fgRole=secondary&bgRole=subtle')
      await openContrastPairs(page)
      await expect(swatches(page)).toHaveCount(STRIP_NAMES.length)
      await page.evaluate(() => document.fonts.ready)
      const heights = []
      for (let b = 0; b < STRIP_NAMES.length; b++) {
        await targetPill(page, 'Background').click()
        await swatches(page).nth(b).click()
        await targetPill(page, 'Text').click()
        for (let t = 0; t < STRIP_NAMES.length; t++) {
          await swatches(page).nth(t).click()
          heights.push(await page.evaluate(() => document.documentElement.scrollHeight))
        }
      }
      expect(heights.length, 'every text and background pair was visited').toBe(STRIP_NAMES.length ** 2)
      expect(Math.max(...heights) - Math.min(...heights), `page heights ${[...new Set(heights)]}`).toBeLessThanOrEqual(1)
      await ctx.close()
    })
  }
})

// THE PREVIEWS PAINTED WITH THE PALETTE (slice 3, part B2). With a palette the
// views show its roles and only the parts that do the pair's job take the pair.
// The pairs are worked out from the palette above, not read from the page:
//
//   Primary #1E3A8A on Accent #0F766E   two brand colours (tones 27 and 44): "beside"
//   Near black #0B0C0E on Secondary #F59E0B   a dark label on a fill: "fill-label"
//                                             (rgb 11,12,14 on rgb 245,158,11)
//
// MUTATIONS (each turns the tests named red):
//   Interface renders the tag whatever the job                       -> "P5 two brand colours"
//   PairLegend ignores `lead` (chips stay body, large, UI)           -> "P5 two brand colours"
//   part() never adds data-pair-part                                 -> "P5 two brand colours", "B2 the switch"
//   PairExample sets paletteRoles to null when a palette exists      -> "B2 the switch" (fill stays near black)
//   the caption clamp and its 3em reserve are removed                -> "B2 the switch" at 390
//   the switch is rendered with no palette                           -> "B2 with no palette"
const BESIDE = '/create/contrast?fg=1E3A8A&bg=0F766E&from=palette&fgRole=primary&bgRole=accent'
const FILL_LABEL = '/create/contrast?fg=0B0C0E&bg=F59E0B&from=palette&fgRole=near-black&bgRole=secondary'

test.describe('B2 previews painted with the palette', () => {
  test('P5 a hand-off paints the scene chrome in the palette and leaves the pair as given', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await ctx.newPage()
    watch(page, 'someone checking two brand colours from their palette')
    await seed(page)
    await go(page, BESIDE)
    const scene = page.locator('.cs-text')
    await expect(scene).toBeVisible()
    // On your palette: the chrome is the palette's, so it is not UI L4B's own light ground.
    const chrome = () => scene.evaluate((el) => getComputedStyle(el).getPropertyValue('--cs-c-bg').trim().toLowerCase())
    expect(await chrome(), 'chrome ground is the palette\'s, not UI L4B\'s #fafaf7').not.toBe('#fafaf7')
    // The pair is only the text column: #1E3A8A text on #0F766E.
    const cell = scene.locator('.cs-cell').first()
    expect(await cell.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(15, 118, 110)')
    expect(await cell.evaluate((el) => getComputedStyle(el).color)).toBe('rgb(30, 58, 138)')
    await ctx.close()
  })

  for (const vp of [{ width: 1440, height: 900, phone: false }, { width: 390, height: 844, phone: true }]) {
    test(`B2 On your palette / On UI L4B changes the chrome, not the pair or the page height, at ${vp.width}`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.phone, hasTouch: vp.phone })
      const page = await ctx.newPage()
      watch(page, `a window ${vp.width}px wide`)
      await seed(page)
      await go(page, FILL_LABEL)
      await page.evaluate(() => document.fonts.ready)
      const toggle = page.locator('.ps-quiet[aria-pressed]', { hasText: /^On (your palette|UI L4B)$/ })
      const chrome = () => page.locator('.cs').evaluate((el) => getComputedStyle(el).getPropertyValue('--cs-c-bg').trim().toLowerCase())
      const pair = () => page.locator('.cs-cell').first().evaluate((el) => `${getComputedStyle(el).backgroundColor}|${getComputedStyle(el).color}`)
      const height = () => page.evaluate(() => document.documentElement.scrollHeight)

      await expect(toggle).toHaveAttribute('aria-pressed', 'true')
      await expect(toggle).toHaveText('On your palette')
      const palChrome = await chrome()
      expect(palChrome, 'the chrome is the palette\'s').not.toBe('#fafaf7')
      const pairOn = await pair()
      expect(pairOn, 'near black on Secondary, as given').toBe('rgb(245, 158, 11)|rgb(11, 12, 14)')
      const on = await height()

      await toggle.click()
      await expect(toggle).toHaveAttribute('aria-pressed', 'false')
      await expect(toggle).toHaveText('On UI L4B')
      expect(await chrome(), 'the chrome is UI L4B\'s own').toBe('#fafaf7')
      expect(await pair(), 'the pair does not change with the chrome').toBe(pairOn)
      expect(Math.abs((await height()) - on), 'page height with the toggle on and off').toBeLessThanOrEqual(1)
      await ctx.close()
    })
  }

  test('B2 with no palette there is no On your palette toggle and the chrome is UI L4B\'s', async ({ page }) => {
    watch(page, 'someone opening the checker from the tools list')
    await go(page, '/create/contrast?fg=AAAAAA&bg=FFFFFF')
    await expect(page.locator('.cs')).toBeVisible()
    await expect(page.getByRole('button', { name: /^On (your palette|UI L4B)$/ })).toHaveCount(0)
    expect(await page.locator('.cs').evaluate((el) => getComputedStyle(el).getPropertyValue('--cs-c-bg').trim().toLowerCase())).toBe('#fafaf7')
  })
})

// THE LAYOUT OF THE HAND-OFF (fix round 1). The strip follows the picture it
// changes, the frame fits the window with a palette as it does without one, the
// beside tag costs no row at 320, the toolbar keeps the checker's name at 320, and
// a field says what role it holds. Worked from the palette above, not read back:
//
//   Deep on Subtle     #0B1220 on #F7F7F4   the reading pair; roles Deep and Subtle
//   Primary on Accent  #1E3A8A on #0F766E   two brand colours ("beside")
//   Secondary          Analogous −30° under the analogous system: the longest name
//
// MUTATIONS (each turns the tests named red):
//   <div className="cc-strip"> moved back after <ToolPanel>           -> "R1 the strip comes before the result panel" at 390 and 768
//   {hasPalette && !stacked && ctxBar} put back above the frame       -> "R1 with a palette the frame ends inside 1440x900"
//   the 339px container rule in Interface.css puts the tag back in
//     its own row (grid-column:1; justify-self:start; margin-left:0)  -> "R1 at 320 the beside tag costs no row"
//   the max-width 359px rule hiding .tl-btn--back .tl-btn-label removed -> "R1 at 320 the toolbar title is whole"
//   roleText={null} on both HexFields                                 -> "R1 a field label names the role"
//   sideRole(fg, fgRole) given handoff.fgRole instead of fgRole       -> "R1 a field label names the role ... drops it"
//   .cc-field-role set to display:inline on a phone (it wraps the label
//     to three lines and the row grows 3px at 390)                    -> "R1 a long role name does not change the height of the fields" at 390
const READING = '/create/contrast?fg=0B1220&bg=F7F7F4&from=palette&fgRole=deep&bgRole=subtle'
const SECONDARY = '/create/contrast?fg=F59E0B&bg=F7F7F4&from=palette&fgRole=secondary&bgRole=subtle'
const PHONE = (width, height) => ({ viewport: { width, height }, isMobile: true, hasTouch: true })

async function openAt(browser, opts, url, { harmony = 'auto', palette = true } = {}) {
  const ctx = await browser.newContext(opts)
  const page = await ctx.newPage()
  if (palette) await seed(page, { harmony })
  await go(page, url)
  await page.evaluate(() => document.fonts.ready)
  return { ctx, page }
}

test.describe('R1 the layout of the hand-off', () => {
  // 390 retired (PR 193): on a phone the strip sits in the Details sheet, not the page flow.
  for (const vp of [{ width: 768, height: 1024, phone: false }]) {
    // Up to 900px the stage stands alone; the strip and the result panel sit in the Details sheet.
    test(`R1 the strip and the result card are in the Details sheet, not the page, at ${vp.width}`, async ({ browser }) => {
      const { ctx, page } = await openAt(browser, vp.phone ? PHONE(vp.width, vp.height) : { viewport: { width: vp.width, height: vp.height } }, READING)
      watch(page, `a window ${vp.width}px wide`)
      await expect(page.locator('.cc-strip'), 'the strip is not in the page').toHaveCount(0)
      await page.locator('.cc-details').click()
      const sheet = page.getByRole('dialog', { name: 'Details' })
      await expect(sheet.locator(".cc-strip"), "the strip is in the sheet").toBeVisible()
      await expect(sheet.getByText("WCAG 2.2", { exact: true }), "the result card is in the sheet").toBeVisible()
      await ctx.close()
    })
  }

  test('R1 with a palette the frame ends inside 1440x900, where it ends without one', async ({ browser }) => {
    const withPalette = await openAt(browser, { viewport: { width: 1440, height: 900 } }, READING)
    watch(withPalette.page, 'someone on a laptop who came from the Palette Builder')
    const a = await withPalette.page.locator('.cc-frame').boundingBox()
    expect(a.y + a.height, 'the frame ends inside the window').toBeLessThanOrEqual(900)
    expect(await withPalette.page.evaluate(() => document.documentElement.scrollHeight), 'the page does not scroll').toBeLessThanOrEqual(900)
    await withPalette.ctx.close()

    const direct = await openAt(browser, { viewport: { width: 1440, height: 900 } }, '/create/contrast', { palette: false })
    const b = await direct.page.locator('.cc-frame').boundingBox()
    expect(Math.abs(a.y - b.y), 'the frame is where a direct visit puts it').toBeLessThanOrEqual(1)
    await direct.ctx.close()
  })

  // RETIRED (PR 193): 'R1 at 320 the beside tag costs no row' and 'R2 the pair's own labels are not dimmed
  // in the beside view'. The week strip, the Closing shift tag and the dimming of non-lit parts no longer exist;
  // a scene has no tag, and nothing is dimmed when a chip is traced.

  test('R1 at 320 the toolbar title is whole and the way back keeps its name', async ({ browser }) => {
    const { ctx, page } = await openAt(browser, PHONE(320, 568), READING)
    watch(page, 'a 320px phone')
    const read = await page.evaluate(() => {
      const t = document.querySelector('.tl-title')
      return { clip: t.scrollWidth - t.clientWidth, text: t.textContent }
    })
    expect(read.text).toBe('Contrast Checker')
    expect(read.clip, 'the title is cut with an ellipsis').toBeLessThanOrEqual(0)
    const back = backLink(page)
    await expect(back).toBeVisible()
    await expect(back.locator('.tl-btn-label')).toBeHidden()
    expect((await back.boundingBox()).width, 'the arrow is a touch target').toBeGreaterThanOrEqual(44)
    await ctx.close()
    // From 430px the word is back, and the title is still whole beside it.
    const wider = await openAt(browser, PHONE(430, 640), READING)
    watch(wider.page, 'a 430px phone')
    await expect(backLink(wider.page).locator('.tl-btn-label')).toHaveText('Palette')
    const wide = await wider.page.evaluate(() => {
      const t = document.querySelector('.tl-title')
      return { clip: t.scrollWidth - t.clientWidth, clipY: t.scrollHeight - t.clientHeight, text: t.textContent }
    })
    expect(wide.text).toBe('Contrast Checker')
    expect(wide.clip, 'the title is cut with an ellipsis at 430').toBeLessThanOrEqual(0)
    expect(wide.clipY, 'the title loses a line at 430').toBeLessThanOrEqual(0)
    await wider.ctx.close()
  })

  // Below 400px a name that does not fit on one line takes a second line (two
  // 18px lines are the 36px More button, so the row does not grow) and only a
  // third line is cut. The stand-in: a real tool name never needs it at these
  // widths, so a longer name is written into the title element (React does not
  // redraw it) and the stylesheet's own rule is what is measured. What this does
  // not cover is ToolToolbar's measuring of a real name (.is-measuring).
  const LONG_NAME = 'Contrast Checker and Accessibility Pairing'
  const TOO_LONG_NAME = `${LONG_NAME} for Every Single Surface of the Product Family`
  for (const [width, height] of [[320, 568], [360, 640], [390, 844]]) {
    test(`R1 at ${width} touch a long toolbar name takes two lines, the toolbar stays one row, and a third line is cut`, async ({ browser }) => {
      const { ctx, page } = await openAt(browser, PHONE(width, height), READING)
      watch(page, `a ${width}px phone`)
      const measure = () => page.evaluate(() => {
        const t = document.querySelector('.tl-title')
        const bar = document.querySelector('[data-tool-toolbar]')
        const line = parseFloat(getComputedStyle(t).lineHeight)
        const more = document.querySelector('.tl-more-btn').getBoundingClientRect()
        const kids = [...bar.children].filter((c) => c.getBoundingClientRect().height > 0)
        const centres = kids.map((c) => { const r = c.getBoundingClientRect(); return r.top + r.height / 2 })
        return {
          lines: Math.round(t.getBoundingClientRect().height / line),
          clipX: t.scrollWidth - t.clientWidth,
          clipY: t.scrollHeight - t.clientHeight,
          bar: Math.round(bar.getBoundingClientRect().height),
          drift: Math.max(...centres) - Math.min(...centres),
          moreSide: [Math.round(more.width), Math.round(more.height)],
          pageX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        }
      })
      const set = (text) => page.evaluate((s) => { document.querySelector('.tl-title').textContent = s }, text)

      const one = await measure()
      expect(one.lines, 'the real name is one line').toBe(1)

      await set(LONG_NAME)
      const two = await measure()
      expect(two.lines, 'the long name takes two lines').toBe(2)
      expect(two.clipX, 'nothing is cut sideways').toBeLessThanOrEqual(0)
      expect(two.clipY, 'two lines lose nothing').toBeLessThanOrEqual(0)
      expect(two.bar, 'the toolbar is as tall as with a one-line name').toBe(one.bar)
      expect(two.drift, 'every item on the row is centred on the same line').toBeLessThanOrEqual(1)
      expect(two.moreSide[0], 'More keeps its square').toBe(two.moreSide[1])
      expect(two.pageX, 'the page scrolls sideways').toBeLessThanOrEqual(0)

      await set(TOO_LONG_NAME)
      const three = await measure()
      expect(three.lines, 'a name that needs three lines still shows two').toBe(2)
      expect(three.clipY, 'the third line is cut').toBeGreaterThan(0)
      expect(three.bar, 'and the toolbar does not grow').toBe(one.bar)
      await ctx.close()
    })
  }

  // Below 430 the way back is the arrow alone and Preview is an icon on the row, so a long name keeps its two lines.
  for (const width of [360, 390, 400]) {
    test(`R1 at ${width} touch from the palette: Preview stays on the toolbar, the way back is a named 44px arrow, and a long name keeps two lines`, async ({ browser }) => {
      const { ctx, page } = await openAt(browser, PHONE(width, 844), READING)
      watch(page, `a ${width}px phone`)
      const preview = page.locator('[data-tool-toolbar] .cc-preview-btn')
      await expect(preview, 'Preview is a visible toolbar button').toBeVisible()
      await expect(preview).toHaveAccessibleName('Preview on real screens')
      const back = backLink(page)
      await expect(back).toBeVisible()
      expect(await back.getAttribute('aria-label'), 'the arrow still names the palette').toMatch(/palette/i)
      const box = await back.boundingBox()
      expect(box.width, 'the arrow is wide enough to touch').toBeGreaterThanOrEqual(44)
      expect(box.height, 'the arrow is tall enough to touch').toBeGreaterThanOrEqual(44)
      const one = await page.evaluate(() => Math.round(document.querySelector('[data-tool-toolbar]').getBoundingClientRect().height))
      await page.evaluate((n) => { document.querySelector('.tl-title:not(.sr-only)').textContent = n }, 'Contrast Checker and Accessibility Pairing')
      const two = await page.evaluate(() => {
        const t = document.querySelector('.tl-title:not(.sr-only)')
        return { clipY: t.scrollHeight - t.clientHeight, bar: Math.round(document.querySelector('[data-tool-toolbar]').getBoundingClientRect().height) }
      })
      expect(two.clipY, 'two lines lose nothing').toBeLessThanOrEqual(0)
      expect(two.bar, 'the bar does not grow').toBe(one)
      await expect(preview, 'Preview is still on the row with the long name').toBeVisible()
      await ctx.close()
    })
  }

  test('R1 from 400 a long toolbar name stays on one line, as before', async ({ browser }) => {
    const { ctx, page } = await openAt(browser, PHONE(400, 844), READING)
    watch(page, 'a 400px phone')
    const lines = await page.evaluate((s) => {
      const t = document.querySelector('.tl-title')
      t.textContent = s
      return Math.round(t.getBoundingClientRect().height / parseFloat(getComputedStyle(t).lineHeight))
    }, LONG_NAME)
    expect(lines, 'the wrap is for phones narrower than 400').toBe(1)
    await ctx.close()
  })

  test('R1 a field label names the role on a hand-off, and drops it after the colour is edited', async ({ page }) => {
    watch(page, 'a designer who arrived with a pair from the palette')
    await seed(page)
    await go(page, READING)
    const fgRoleText = page.locator('label[for="cc-fg"] .cc-field-role')
    const bgRoleText = page.locator('label[for="cc-bg"] .cc-field-role')
    await expect(fgRoleText).toHaveText(/Deep/)
    await expect(bgRoleText).toHaveText(/Subtle/)
    // The label still names the input as before, with the role after it.
    await expect(page.getByRole('textbox', { name: /^Text colour/ })).toHaveValue('#0B1220')

    await fgField(page).fill('#E07B00')
    await fgField(page).press('Enter')
    await expect(fgRoleText).toHaveCount(0)
    await expect(bgRoleText, 'the other side keeps its role').toHaveText(/Subtle/)
  })

  test('R1 a direct visit with no palette has no role on its labels', async ({ page }) => {
    watch(page, 'someone opening the checker from the tools list')
    await go(page, '/create/contrast?fg=AAAAAA&bg=FFFFFF')
    await expect(page.locator('.cc-field-role')).toHaveCount(0)
  })

  for (const vp of [{ width: 1440, height: 900, phone: false }, { width: 768, height: 1024, phone: false }, { width: 390, height: 844, phone: true }, { width: 320, height: 568, phone: true }]) {
    test(`R1 a long role name does not change the height of the fields at ${vp.width}`, async ({ browser }) => {
      const opts = vp.phone ? PHONE(vp.width, vp.height) : { viewport: { width: vp.width, height: vp.height } }
      const direct = await openAt(browser, opts, '/create/contrast?fg=F59E0B&bg=F7F7F4', { palette: false })
      const base = (await direct.page.locator('.cc-pairbar').boundingBox()).height
      await direct.ctx.close()
      // Analogous −30° is the longest name the analogous system gives.
      const { ctx, page } = await openAt(browser, opts, SECONDARY, { harmony: 'analogous' })
      watch(page, `a window ${vp.width}px wide`)
      await expect(page.locator('label[for="cc-fg"] .cc-field-role')).toHaveText(/Analogous −30°/)
      const named = (await page.locator('.cc-pairbar').boundingBox()).height
      expect(Math.abs(named - base), `fields ${named}px with roles, ${base}px without`).toBeLessThanOrEqual(1)
      await ctx.close()
    })
  }
})

// FIX ROUND 2. The pair's own labels stay readable, a direct visit's heading does not
// claim a palette, and a role in the address is believed only when the palette backs it.
//
//   Primary on Accent  #1E3A8A on #0F766E   "beside": a tag and week-strip shifts
//   forged pair        #A78BFA on #E5E7EB   2.20:1, so both sides have a fix row;
//                                           the colours are in no palette and no pole
//   other palette      the five above with #7C3AED as Primary
//
// MUTATIONS (each turns the tests named red):
//   remove the `[data-pair-part] ... [data-hit="off"]{opacity:1}` rule
//     in palette-preview.css                                           -> "R2 the pair's own labels are not dimmed"
//   the heading always reads "in your palette"                         -> "R2 a direct visit's heading"
//   trustRole returns the role whatever the palette holds              -> "R2 a forged address" (both cases)
//   trustRole skips the hasPalette test                                -> "R2 a forged address ... no palette"
//   trustRole compares the slot name but not its hex                   -> "R2 a forged address ... another palette"
//   trustRole drops every role (returns null)                          -> "R2 a forged address" control: Primary no longer named
const FORGED = '/create/contrast?fg=A78BFA&bg=E5E7EB&from=palette&fgRole=primary&bgRole=secondary'

test.describe('R2 hand-off fix round', () => {

  test('R2 a direct visit\'s heading does not claim a palette', async ({ page }) => {
    watch(page, 'someone opening the checker from the tools list')
    await go(page, '/create/contrast?fg=AAAAAA&bg=FFFFFF')
    await openContrastPairs(page)
    await expect(page.getByRole('heading', { name: 'Pairs to check', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Pairs to check in your palette' })).toHaveCount(0)
    // The lede still says the colours are generated.
    await expect(page.locator('.cc-pairs .cc-lede')).toContainText('From the colours your base generates.')
  })

  test('R2 a forged address with no palette shows no role', async ({ page }) => {
    watch(page, 'someone opening a pasted link with no palette of their own')
    await go(page, FORGED)
    await expect(fgField(page)).toHaveValue('#A78BFA')
    await expect(page.locator('.cc-field-role')).toHaveCount(0)
    await expect(root(page)).not.toHaveAttribute('data-fg-role', /.*/)
    await expect(root(page)).not.toHaveAttribute('data-bg-role', /.*/)
    const lines = page.locator('.cc-fixes-live .cc-fix-line')
    await expect(lines.first()).toContainText(/^(Lighten|Darken) text to #/)
    expect((await lines.allTextContents()).join(' '), 'no fix row names a role').not.toMatch(/Primary|Secondary/)
  })

  test('R2 a forged address with another palette shows no role, and a true role is still named', async ({ page }) => {
    watch(page, 'someone opening a stale link after changing their palette')
    const colours = ['#7C3AED', ...PALETTE.slice(1)]
    await page.addInitScript((c) => {
      localStorage.setItem('vs-current-design', JSON.stringify({
        palette: { base: c[0], harmony: 'auto', extraColors: [], locked: [], activeIdx: 0, colors: c },
      }))
    }, colours)
    // Primary is #7C3AED now, not #A78BFA, and a five-colour palette has no alt-4.
    await go(page, '/create/contrast?fg=A78BFA&bg=E5E7EB&from=palette&fgRole=primary&bgRole=alt-4')
    await expect(fgField(page)).toHaveValue('#A78BFA')
    await expect(page.locator('.cc-field-role')).toHaveCount(0)
    await expect(root(page)).not.toHaveAttribute('data-fg-role', /.*/)
    await expect(root(page)).not.toHaveAttribute('data-bg-role', /.*/)
    const lines = page.locator('.cc-fixes-live .cc-fix-line')
    await expect(lines.first()).toContainText(/^(Lighten|Darken) text to #/)
    expect((await lines.allTextContents()).join(' '), 'no fix row names a role').not.toMatch(/Primary|Alt/)

    // CONTROL: the same palette's own Primary is believed, so the checks above are not just "roles never show".
    await go(page, '/create/contrast?fg=7C3AED&bg=F7F7F4&from=palette&fgRole=primary&bgRole=subtle')
    await expect(page.locator('label[for="cc-fg"] .cc-field-role')).toHaveText(/Primary/)
    await expect(root(page)).toHaveAttribute('data-fg-role', 'primary')
    await expect(root(page)).toHaveAttribute('data-bg-role', 'subtle')
  })

  // MUTATION: check the role against the strip's seven colours (`kit`) instead of
  // the whole palette; the 8th colour loses its name.
  test('R2 an 8th colour handed off keeps its name, past the seven on the strip', async ({ page }) => {
    watch(page, 'someone checking the eighth colour of a long palette')
    const colours = [...PALETTE, '#9F1239', '#65A30D', '#7C2D12']
    await page.addInitScript((c) => {
      localStorage.setItem('vs-current-design', JSON.stringify({
        palette: { base: c[0], harmony: 'auto', extraColors: [], locked: [], activeIdx: 0, colors: c },
      }))
    }, colours)
    // Index 7 is alt-3 (slots 0 to 4 are named, then alt-1 onwards).
    await go(page, '/create/contrast?fg=7C2D12&bg=F7F7F4&from=palette&fgRole=alt-3&bgRole=subtle')
    await expect(fgField(page)).toHaveValue('#7C2D12')
    await expect(page.locator('label[for="cc-fg"] .cc-field-role')).toHaveText(/Alternative 3/)
    await expect(root(page)).toHaveAttribute('data-fg-role', 'alt-3')
  })
})

// The worst case for the toolbar row on a phone: the way back names the palette, Preview must stay on the
// row, and the longest name the title can take still fits on its two lines without growing the bar.
// MUTATION: put the `backNamed` query in ContrastChecker.jsx back to (min-width: 400px); the 414 case goes red.
const BAR_PROBE = () => {
  const bar = document.querySelector('[data-tool-toolbar]')
  const t = document.querySelector('.tl-title:not(.sr-only)')
  return { bar: Math.round(bar.getBoundingClientRect().height), clipY: t.scrollHeight - t.clientHeight, clipX: t.scrollWidth - t.clientWidth }
}
test.describe('R1 the toolbar row, worst case from the palette', () => {
  for (const width of [360, 414, 428, 430]) {
    test(`R1 at ${width} touch from the palette with a long two-line name: Preview is inline, the bar keeps its height, the way back is a named 44px target`, async ({ browser }) => {
      const { ctx, page } = await openAt(browser, PHONE(width, 844), READING)
      watch(page, `a ${width}px phone`)
      const one = await page.evaluate(BAR_PROBE)
      await page.evaluate((n) => { document.querySelector('.tl-title:not(.sr-only)').textContent = n }, 'Contrast Checker and Accessibility Pairing')
      const two = await page.evaluate(BAR_PROBE)
      const preview = page.locator('[data-tool-toolbar] .cc-preview-btn')
      await expect(preview, 'Preview is inline on the bar, not in More').toBeVisible()
      await expect(preview).toHaveAccessibleName('Preview on real screens')
      expect(two.bar, 'the bar is as tall as with the one-line name').toBe(one.bar)
      expect(two.clipY, 'the long name loses no line').toBeLessThanOrEqual(0)
      const back = backLink(page)
      await expect(back).toBeVisible()
      expect(await back.getAttribute('aria-label'), 'the way back still names the palette').toMatch(/palette/i)
      const box = await back.boundingBox()
      expect(box.width, 'Back is wide enough to touch').toBeGreaterThanOrEqual(44)
      expect(box.height, 'Back is tall enough to touch').toBeGreaterThanOrEqual(44)
      // The word "Palette" is for 430 and up; below it Back is the arrow alone, which is what leaves the title its room.
      const labelW = await back.evaluate((a) => { const l = a.querySelector('.tl-btn-label'); return l ? Math.round(l.getBoundingClientRect().width) : 0 })
      if (width < 430) {
        expect(labelW, 'no word beside the arrow below 430').toBe(0)
        expect(Math.round(box.width), 'Back is the 44px arrow').toBe(44)
      } else {
        expect(labelW, 'the word Palette is beside the arrow at 430').toBeGreaterThan(0)
      }
      await ctx.close()
    })
  }
})

// Every other place a visitor can open Contrast from. The way back to Home, Tools, Dashboard or Discover is
// the default Back, which is an arrow square below 1100px; its named pill is hidden. Tools like Tints or
// Semantic colour record no origin at all (they are not on the allow-list in navOrigin.js), so they get the
// default "Back to all tools". Either way Preview must stay inline and the name must not be clipped.
test.describe('R1 the toolbar row, opened from somewhere other than the palette', () => {
  const ORIGINS = [
    { path: '/', label: 'Home' },
    { path: '/tools', label: 'Tools' },
    { path: '/dashboard', label: 'Dashboard' },
    { path: '/discover', label: 'Discover' },
  ]
  for (const width of [360, 414, 430]) {
    test(`R1 at ${width} touch from Home, Tools, Dashboard and Discover: Preview is inline, the name is whole, Back is an arrow`, async ({ browser }) => {
      const { ctx, page } = await openAt(browser, PHONE(width, 844), '/create/contrast?fg=0B1220&bg=F7F7F4', { palette: false })
      watch(page, `a ${width}px phone`)
      for (const o of ORIGINS) {
        // The origin App records on an in-app visit, put where App keeps it; a reload is not a fresh visit, so it is read back.
        await page.evaluate((origin) => sessionStorage.setItem('uil4b:origin:/create/contrast', JSON.stringify({ path: origin.path, search: '', hash: '', label: origin.label, scrollY: 0 })), o)
        await page.reload()
        await page.evaluate(() => document.fonts.ready)
        const back = page.getByRole('link', { name: `Back to ${o.label}` })
        await expect(back, `the way back names ${o.label}`).toBeVisible()
        const shown = await page.evaluate(() => [...document.querySelectorAll('[data-tool-toolbar] a[aria-label^="Back to"]')]
          .filter((a) => a.getBoundingClientRect().width > 0)
          .map((a) => { const l = a.querySelector('.tl-btn-label'); const r = l && l.getBoundingClientRect(); return { w: Math.round(a.getBoundingClientRect().width), labelW: r ? Math.round(r.width) : 0 } }))
        expect(shown, `one way back is on the bar for ${o.label}`).toHaveLength(1)
        expect(shown[0].labelW, `${o.label}: no word beside the arrow on a phone`).toBe(0)
        const preview = page.locator('[data-tool-toolbar] .cc-preview-btn')
        await expect(preview, `${o.label}: Preview is inline`).toBeVisible()
        const one = await page.evaluate(BAR_PROBE)
        await page.evaluate((n) => { document.querySelector('.tl-title:not(.sr-only)').textContent = n }, 'Contrast Checker and Accessibility Pairing')
        const two = await page.evaluate(BAR_PROBE)
        expect(two.clipY, `${o.label}: the long name loses no line`).toBeLessThanOrEqual(0)
        expect(two.bar, `${o.label}: the bar does not grow`).toBe(one.bar)
      }
      await ctx.close()
    })
  }

  test('R1 opened from the Tools list by a click, the way back names Tools and Preview stays inline at 414', async ({ browser }) => {
    const ctx = await browser.newContext(PHONE(414, 844))
    const page = await ctx.newPage()
    watch(page, 'a visitor who found Contrast in the tools list')
    await go(page, '/tools/?q=contrast')
    await page.locator('[data-tool-row]').first().click()
    await expect(page).toHaveURL(/\/create\/contrast/)
    await expect(page.getByRole('link', { name: 'Back to Tools' })).toBeVisible()
    await expect(page.locator('[data-tool-toolbar] .cc-preview-btn')).toBeVisible()
    expect((await page.evaluate(BAR_PROBE)).clipY, 'the name is whole').toBeLessThanOrEqual(0)
    await ctx.close()
  })
})
