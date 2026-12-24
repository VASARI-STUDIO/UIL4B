// PALETTE BUILDER TO CONTRAST CHECKER, the hand-off.
//
// The checker opens on a pair taken from the palette, the pair travels in the
// address, and the toolbar names the way back. 712 covers the reading pair, a
// column's "Check contrast", reload, the 8th colour and forged roles.
//
// The palette is seeded by hand, and every expected pair and name is written out
// from the Palette Builder's labels, never read back from the page:
//
//   #1E3A8A Primary   #F59E0B Secondary   #0F766E Accent   #F7F7F4 Subtle   #0B1220 Deep
//
//   under the analogous system the five slots are Primary, Analogous −30°,
//   Analogous +30°, Soft −15°, Soft +15° (−30° is U+2212), then White and Near black
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openPaletteTools } from './palette-helpers.js'

const PALETTE = ['#1E3A8A', '#F59E0B', '#0F766E', '#F7F7F4', '#0B1220']
const HANDOFF = '/create/contrast?fg=0B1220&bg=F7F7F4&from=palette&fgRole=deep&bgRole=subtle'

const seed = (page, { harmony = 'auto', locked = [] } = {}) => page.addInitScript((d) => {
  localStorage.setItem('vs-current-design', JSON.stringify({
    palette: { base: d.palette[0], harmony: d.harmony, extraColors: [], locked: d.locked, activeIdx: 0, colors: d.palette },
  }))
}, { palette: PALETTE, harmony, locked })

const root = (page) => page.locator('.cc')
const query = (page) => Object.fromEntries(new URL(page.url()).searchParams)
const backLink = (page) => page.getByRole('link', { name: 'Back to palette' })
const bar = (page) => page.getByRole('group', { name: 'Contrast Checker actions' })
const more = (page) => bar(page).getByRole('button', { name: 'More', exact: true })
const roleOn = (page, side) => page.locator(`#cc-pick-${side} .cc-pick-role`)
const fixNames = (page) => page.locator('.cc-fix .cc-fix-desc > span')
const startFrom = async (page) => {
  await page.getByRole('button', { name: 'Start from' }).click()
  const dialog = page.getByRole('dialog', { name: 'Start from' })
  await expect(dialog).toBeVisible()
  return dialog
}
// One colour field is on screen at a time: pick the side first.
async function field(page, side) {
  await page.locator(`#cc-pick-${side}`).click()
  const input = page.locator(side === 'text' ? '#cc-fg' : '#cc-bg')
  await expect(input).toBeVisible()
  return input
}
async function checkFromExtraTools(page) {
  await go(page, '/create/palette')
  await expect(page.locator('.plb-col')).toHaveCount(PALETTE.length)
  const panel = await openPaletteTools(page)
  await panel.getByRole('menuitem', { name: 'Check contrast' }).or(panel.getByRole('button', { name: 'Check contrast' })).first().click()
  await expect(page).toHaveURL(/\/create\/contrast\?/)
}

test.describe('the way back', () => {
  test('Back to palette returns to the same colours, locks and system', async ({ page }) => {
    watch(page, 'a designer checking a palette and going back to keep editing it')
    await seed(page, { harmony: 'monochromatic', locked: [1, 3] })
    const saved = () => page.evaluate(() => {
      const p = JSON.parse(localStorage.getItem('vs-current-design') || 'null')?.palette || {}
      return { colors: (p.colors || []).map((c) => c.toUpperCase()), harmony: p.harmony, locked: [...(p.locked || [])].sort(), extraColors: p.extraColors }
    })
    await checkFromExtraTools(page)
    await expect(backLink(page)).toBeVisible()
    await backLink(page).click()
    await expect(page).toHaveURL(/\/create\/palette$/)
    await expect(page.locator('.plb-col')).toHaveCount(PALETTE.length)
    expect(await saved()).toEqual({ colors: PALETTE, harmony: 'monochromatic', locked: [1, 3], extraColors: [] })
    await expect(page.getByRole('button', { name: /^Unlock / })).toHaveCount(2)
  })

  test('it names the palette and says a fix stays in the checker', async ({ page }) => {
    await seed(page)
    await go(page, HANDOFF)
    await expect(backLink(page)).toHaveText('Palette')
    await expect(backLink(page)).toHaveAttribute('href', '/create/palette')
    await expect(backLink(page)).toHaveAttribute('title', 'Back to your palette. Fixes stay here until you apply them.')
  })

  test('on a phone it is a 44px arrow that still names the palette, and the toolbar stays one row', async ({ browser }) => {
    for (const width of [320, 390, 430]) {
      const ctx = await browser.newContext({ viewport: { width, height: 740 }, isMobile: true, hasTouch: true })
      const page = await ctx.newPage()
      await seed(page)
      await go(page, HANDOFF)
      await expect(backLink(page)).toBeVisible()
      const box = await backLink(page).boundingBox()
      expect(Math.min(box.width, box.height), `${width}: Back size`).toBeGreaterThanOrEqual(43.5)
      expect(box.width, `${width}: the arrow has no word beside it`).toBeLessThanOrEqual(45)
      const rows = await bar(page).evaluate((b) => new Set([...b.querySelectorAll(':scope > :is(a, button)')]
        .map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => Math.round((r.top + r.bottom) / 20))).size)
      expect(rows, `${width}: toolbar rows`).toBe(1)
      await ctx.close()
    }
  })

  test('opened from the Tools list, the way back names Tools', async ({ page }) => {
    await go(page, '/tools')
    await page.locator('main a[href="/create/contrast"]').first().click()
    await expect(page).toHaveURL(/\/create\/contrast/)
    await expect(bar(page).getByRole('link', { name: 'Back to Tools' })).toBeVisible()
  })

  test('a direct visit has no way back to a palette, keeps the default pair and backs out to all tools', async ({ page }) => {
    watch(page, 'someone opening the checker from the tools list')
    await go(page, '/create/contrast')
    await expect(await field(page, 'text')).toHaveValue('#6B7280')
    await expect(await field(page, 'background')).toHaveValue('#FFFFFF')
    await expect(backLink(page)).toHaveCount(0)
    await expect(root(page)).not.toHaveAttribute('data-from', /.*/)
    await expect(page.getByRole('link', { name: 'Back to all tools', exact: true })).toHaveAttribute('href', '/tools')
  })
})

test.describe('the address', () => {
  test('a source other than the palette is ignored', async ({ page }) => {
    await seed(page)
    await go(page, '/create/contrast?fg=0B1220&bg=F7F7F4&from=elsewhere&fgRole=deep')
    await expect(await field(page, 'text')).toHaveValue('#0B1220')
    await expect(backLink(page)).toHaveCount(0)
    await expect(root(page)).not.toHaveAttribute('data-from', /.*/)
  })

  test('a role goes once its side is changed, and the other side keeps its own', async ({ page }) => {
    watch(page, 'a designer editing the colour they were sent with')
    await seed(page)
    await go(page, HANDOFF)
    await expect(roleOn(page, 'text')).toHaveText('Deep')
    await expect(roleOn(page, 'background')).toHaveText('Subtle')
    const input = await field(page, 'text')
    await input.fill('#334155')
    await input.press('Enter')
    await expect(root(page)).not.toHaveAttribute('data-fg-role', /.*/)
    await expect(roleOn(page, 'text')).toHaveCount(0)
    await expect(roleOn(page, 'background')).toHaveText('Subtle')
    await expect(root(page)).toHaveAttribute('data-bg-role', 'subtle')
    await expect(backLink(page)).toBeVisible()
  })

  test('Copy link from a hand-off writes only the pair', async ({ page }) => {
    watch(page, 'a designer sharing the pair they were sent to')
    await page.addInitScript(() => {
      window.__clip = []
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text) => { window.__clip.push(text) } } })
    })
    await go(page, HANDOFF)
    await page.getByRole('button', { name: 'Copy link', exact: true }).click()
    await expect.poll(() => page.evaluate(() => window.__clip)).toEqual([
      `${new URL(page.url()).origin}/create/contrast?fg=0B1220&bg=F7F7F4`,
    ])
  })
})

test.describe('the palette inside the checker', () => {
  test('Start from lists the roles by the Palette Builder\'s names, in slot order', async ({ page }) => {
    watch(page, 'a designer whose palette uses the analogous system')
    await seed(page, { harmony: 'analogous' })
    await go(page, '/create/contrast')
    const dialog = await startFrom(page)
    const labels = await dialog.locator('.cc-swatch').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
    expect(labels).toEqual(['Primary, #1E3A8A', 'Analogous −30°, #F59E0B', 'Analogous +30°, #0F766E', 'Soft −15°, #F7F7F4', 'Soft +15°, #0B1220', 'White, #FFFFFF', 'Near black, #0B0C0E'])
    await expect(dialog).not.toContainText(/\bkit\b/i)
  })

  test('a fix names its side by the palette colour, or by the side when it is not one', async ({ page }) => {
    watch(page, 'a designer fixing the colour they were sent with')
    await seed(page, { harmony: 'analogous' })
    await go(page, '/create/contrast?fg=F59E0B&bg=F7F7F4&from=palette&fgRole=secondary&bgRole=subtle')
    // A palette colour is fixed with a step of its own tint ramp: the name, then "Text #…" under it.
    const sides = page.locator('.cc-fix .cc-fix-desc > small')
    await expect(fixNames(page).first()).toHaveText(/^(Analogous −30°\s\d+|Darken Analogous −30°)$/)
    await expect(fixNames(page).nth(1)).toHaveText(/^(Soft −15°\s\d+|(Lighten|Darken) Soft −15°)$/)
    await expect(sides.first()).toHaveText(/^(Text )?#[0-9A-F]{6}$/i)
    await expect(sides.nth(1)).toHaveText(/^(Background )?#[0-9A-F]{6}$/i)
    const input = await field(page, 'text')
    await input.fill('#0F766E')
    await input.press('Enter')
    await expect(fixNames(page).first()).toHaveText(/^(Analogous \+30°\s\d+|(Lighten|Darken) Analogous \+30°)$/)
    await input.fill('#E07B00')
    await input.press('Enter')
    await expect(fixNames(page).first()).toHaveText('Darken text')
  })

  test('with no palette the sides are "text" and "background" and the samples are called samples', async ({ page }) => {
    await go(page, '/create/contrast?fg=AAAAAA&bg=FFFFFF')
    await expect(fixNames(page).first()).toHaveText('Darken text')
    await expect(page.locator('.cc-pick-role')).toHaveCount(0)
    const dialog = await startFrom(page)
    await expect(dialog).toContainText('These are samples. Build a palette to check your own.')
    await dialog.getByRole('link', { name: 'Build a palette' }).click()
    await expect(page).toHaveURL(/\/create\/palette$/)
  })

  test('the phone edit panel names the role of the side it edits', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    const page = await ctx.newPage()
    await seed(page)
    await go(page, HANDOFF)
    await page.locator('#cc-pick-text').click()
    await expect(page.locator('.cc .tf-panel-t')).toContainText('Deep')
    await ctx.close()
  })

  // Long role names must not make the colour strip or the phone's buttons taller.
  for (const [width, height] of [[1440, 900], [768, 1024], [390, 844], [320, 640]]) {
    test(`a long role name does not change the height of the colour controls at ${width}`, async ({ browser }) => {
      const phone = width < 768
      const tall = async (url) => {
        const ctx = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone })
        const page = await ctx.newPage()
        await seed(page, { harmony: 'analogous' })
        await go(page, url)
        await page.evaluate(() => document.fonts.ready)
        const at = await page.locator(phone ? '.cc-phone-actions' : '.cc .tf-strip').evaluate((e) => e.getBoundingClientRect().height)
        await ctx.close()
        return at
      }
      const named = await tall('/create/contrast?fg=F59E0B&bg=F7F7F4&from=palette&fgRole=secondary&bgRole=subtle')
      const plain = await tall('/create/contrast?fg=F59E0C&bg=F7F7F5')
      expect(Math.abs(named - plain), `${named}px with roles, ${plain}px without`).toBeLessThanOrEqual(1)
    })
  }

  test('"Use palette colours in Preview" paints the scenes around the pair, and turning it off leaves the pair alone', async ({ page }) => {
    watch(page, 'someone checking two brand colours from their palette')
    await seed(page)
    await go(page, '/create/contrast?fg=1E3A8A&bg=0F766E&from=palette&fgRole=primary&bgRole=accent')
    const dialog = page.getByRole('dialog', { name: 'Contrast preview' })
    const item = page.getByRole('menuitemcheckbox', { name: 'Use palette colours in Preview' })
    const look = async () => {
      await bar(page).getByRole('button', { name: 'Preview', exact: true }).click()
      const scene = dialog.locator('.ctd-pg').first()
      await expect(scene).toBeVisible()
      const seen = {
        chrome: await dialog.evaluate((el) => getComputedStyle(el).getPropertyValue('--ctd-ground').trim().toLowerCase()),
        pair: await scene.evaluate((el) => ['--pair-fg', '--pair-bg'].map((v) => getComputedStyle(el).getPropertyValue(v).trim().toUpperCase())),
      }
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
      return seen
    }
    const on = await look()
    await more(page).click()
    await expect(item).toHaveAttribute('aria-checked', 'true')
    await item.click()
    const off = await look()
    // #fafaf7 is the site's own light ground.
    expect(off.chrome).toBe('#fafaf7')
    expect(on.chrome).not.toBe('#fafaf7')
    expect(on.pair).toEqual(['#1E3A8A', '#0F766E'])
    expect(off.pair).toEqual(on.pair)
  })
})
