// THE ICON STYLES ARE REAL — Any style / Bold / Filled / Duotone.
//
// The Style chip of the library's bubble toolbar swaps each glyph for
// the weight the pack's designers drew (Phosphor `-bold`, `-fill`, `-duotone`;
// Heroicons `-solid`; Tabler `-filled`; Iconoir `-solid`). A style the current
// scope cannot honour is disabled WITH its reason, never faked.
//
// Served from the Iconify fixture (tests/user-sim/fixtures/iconify), whose
// Phosphor collection carries a handful of each weight.
import { test, expect } from './base.js'
import { go, signIn, watch, chooseIconPack, chooseIconFacet } from './helpers.js'

// A REAL cell, not the loading skeleton: while the catalogue is in flight the
// grid draws `.ic.ig-skel` placeholders that are visible but carry no
// aria-label and no glyph, so waiting for "the first .ic" returns on them and
// the names read next are nothing to do with a weight.
const REAL_CELL = '.ig .ic:not(.ig-skel)'
const STYLE = { any: /^Any style/, bold: /^Bold/, fill: /^Filled/, duo: /^Duotone/ }

const cellNames = (page) => page.evaluate((sel) =>
  [...document.querySelectorAll(sel)].map((c) => c.getAttribute('aria-label').replace(/^Customise /, '').replace(/, [^,]+$/, '')), REAL_CELL)

const toolbarSteady = async (page) => {
  await expect(page.locator('.ibub')).toBeVisible({ timeout: 20000 })
  await page.evaluate(() => document.fonts.ready)
}

const allBold = (page) => expect.poll(async () => {
  const n = await cellNames(page)
  return n.length > 0 && n.every((x) => /-bold$/.test(x))
}, { timeout: 15000 }).toBe(true)

test.describe('the icon style chip', () => {
  for (const width of [390, 768, 1440]) {
    test(`a style survives a visit to Flags and back to Any type at ${width}px`, async ({ page }) => {
      watch(page, 'someone browsing Flags then returning to their chosen style')
      await page.setViewportSize({ width, height: 900 })
      await signIn(page, { plan: 'pro' })
      await go(page, '/create/icons')
      await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })
      await toolbarSteady(page)

      await chooseIconFacet(page, 'Style', STYLE.bold)
      await allBold(page)

      // MUTATION: reset the weight when the type changes -> the glyphs below are Regular again.
      await chooseIconFacet(page, 'Type', 'Flags')
      await expect(page.locator('.ibub-status')).toBeVisible()
      await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })

      await chooseIconFacet(page, 'Type', 'Any type')
      await allBold(page)
    })
  }

  test('Bold, Filled and Duotone each show only the glyphs a pack drew at that style', async ({ page }) => {
    watch(page, 'someone switching the icon library to Bold')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/icons')
    await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })
    await toolbarSteady(page)

    const regular = await cellNames(page)
    // Positive control: with no style chosen the grid is the outlined weight, with no suffixes.
    expect(regular.length).toBeGreaterThan(5)
    expect(regular.filter((n) => /-(bold|fill|duotone)$/.test(n))).toEqual([])

    for (const [key, suffix] of [['bold', /-bold$/], ['fill', /-(fill|solid|filled)$/], ['duo', /-duotone$/]]) {
      await chooseIconFacet(page, 'Style', STYLE[key])
      await expect.poll(async () => (await cellNames(page)).length, { timeout: 15000 }).toBeGreaterThan(0)
      await expect.poll(async () => (await cellNames(page)).filter((n) => !suffix.test(n)), { timeout: 15000, message: `${key} showed glyphs of another style` }).toEqual([])
    }
  })

  test('a pack that does not draw a style says so, and cannot be switched to it', async ({ page }) => {
    watch(page, 'someone browsing Lucide and reaching for Bold')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/icons')
    await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })
    await toolbarSteady(page)
    await chooseIconPack(page, 'lucide')
    // The single-pack view is the one with no pack name on its cells; until Lucide's own listing lands the grid still shows "All packs".
    await expect(page.locator('.ig .ic .ic-pack')).toHaveCount(0, { timeout: 15000 })
    await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 15000 })
    const before = await cellNames(page)

    await page.locator('.ibub').getByRole('button', { name: /^Style\b/ }).click()
    const list = page.getByRole('listbox', { name: 'Style' })
    const bold = list.getByRole('option', { name: /^Bold/ })
    await expect(bold).toHaveAttribute('aria-disabled', 'true')
    await expect(bold).toHaveAttribute('aria-selected', 'false')
    // The reason is on the option, and it names the packs that do draw Bold, Phosphor first.
    await expect(bold).toHaveAttribute('title', /drawn by Phosphor(?:, [^,]+)* only$/)
    await bold.click({ force: true })
    await expect(list.getByRole('option', { name: STYLE.any })).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('Escape')
    expect(await cellNames(page)).toEqual(before)
  })

  test('on a phone the toolbar sits on screen above the grid, as the mock draws it', async ({ page }) => {
    watch(page, 'someone opening the icon library on a phone')
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/create/icons')
    const bar = page.locator('.ibub')
    await expect(bar).toBeVisible({ timeout: 20000 })
    const box = await bar.boundingBox()
    expect(box.y + box.height, 'the toolbar is below the fold').toBeLessThan(844)
    // Four columns, and the first icons on the first screen.
    await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })
    const cols = await page.evaluate(() => getComputedStyle(document.querySelector('.ig')).gridTemplateColumns.split(' ').length)
    expect(cols).toBe(4)
    const firstTop = await page.locator(REAL_CELL).first().evaluate((e) => e.getBoundingClientRect().top)
    expect(firstTop, 'the first icon sits below the fold on a phone').toBeLessThan(844)
  })

  // Copy SVG stays on the first screen of the customizer on a phone: the
  // actions ride the bottom of the panel's scroller now.
  test('on a phone the customizer keeps Copy SVG on the first screen of the panel', async ({ page }) => {
    watch(page, 'someone customising an icon on a phone')
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/create/icons')
    await page.locator(REAL_CELL).first().click({ timeout: 20000 })
    const copy = page.locator('.ied').getByRole('button', { name: /^Copy SVG$/ })
    await expect(copy).toBeVisible()
    // The sheet slides up as it opens: read the box once the finite animations have finished.
    await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime)).map((a) => a.finished.catch(() => {}))))
    const hit = await copy.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return { bottom: r.bottom, vh: window.innerHeight, reachable: el === top || el.contains(top) }
    })
    expect(hit.bottom, 'Copy SVG is below the bottom of the screen').toBeLessThanOrEqual(hit.vh)
    expect(hit.reachable, 'Copy SVG is covered').toBe(true)
  })
})
