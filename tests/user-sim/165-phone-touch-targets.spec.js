// Touch targets, scroll cues and small-text fixes on public pages and tools:
//   - the lists of links on a comparison page reach 44px on touch and 24px with a mouse
//   - the category chips on /tools and /create/font-gallery fade at the edge that has more
//     chips past it, and stop fading once the row is scrolled to the end.
//   - signed in on /settings, the header avatar keeps its 44px hit area and its location
//     capsule sits under the avatar, not across it.
//   - the Gradient preview's hairline is drawn outside the paint (no translucent border).
//   - Semantic Colour's key shows every ratio at 12px, wrapping instead of cutting off.
//   - Tint's slider values are 12px with a mouse too.
//   - on touch, Palette's hex values carry an underline cue and Font Gallery's More has a fill.
import { test, expect } from './base.js'
import { go, expectRendered, signIn, watch } from './helpers.js'

const PHONE = { width: 390, height: 844 }

test.describe('comparison page list links', () => {
  test.describe('on touch', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: PHONE })
    test('every link in Sources and Try it is a 44px target', async ({ page }) => {
      watch(page, 'someone comparing tools on a phone')
      await go(page, '/compare/coolors')
      await expectRendered(page)
      const sizes = await page.$$eval('.cmp li > a', (els) => els.map((a) => Math.round(a.getBoundingClientRect().height)))
      expect(sizes.length).toBeGreaterThan(3)
      for (const h of sizes) expect(h).toBeGreaterThanOrEqual(44)
    })
  })
  test.describe('with a mouse', () => {
    test.use({ viewport: { width: 1440, height: 900 } })
    test('every link in Sources and Try it is at least 24px tall', async ({ page }) => {
      watch(page, 'someone comparing tools on a laptop')
      await go(page, '/compare/coolors')
      await expectRendered(page)
      const sizes = await page.$$eval('.cmp li > a', (els) => els.map((a) => Math.round(a.getBoundingClientRect().height)))
      expect(sizes.length).toBeGreaterThan(3)
      for (const h of sizes) expect(h).toBeGreaterThanOrEqual(24)
    })
  })
})

test.describe('chip rows show there is more', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: PHONE })
  for (const [route, sel] of [['/tools', '.tm-chips'], ['/create/font-gallery', '.fg-chips']]) {
    test(`${route}: ${sel} is masked at rest and clear at the far end`, async ({ page }) => {
      watch(page, 'someone scanning category chips on a phone')
      await go(page, route)
      await expectRendered(page)
      const row = page.locator(sel).first()
      await expect(row).toBeVisible()
      const over = await row.evaluate((e) => e.scrollWidth - e.clientWidth)
      expect(over).toBeGreaterThan(8)
      const mask = (e) => getComputedStyle(e).maskImage || getComputedStyle(e).webkitMaskImage
      expect(await row.evaluate(mask)).toContain('linear-gradient')
      const edge = (name) => row.evaluate((e, n) => Number(getComputedStyle(e).getPropertyValue(n)), name)
      await expect.poll(() => edge('--rail-r')).toBe(1)
      expect(await edge('--rail-l')).toBe(0)
      await row.evaluate((e) => { e.scrollLeft = e.scrollWidth })
      await expect.poll(() => edge('--rail-r')).toBe(0)
      expect(await edge('--rail-l')).toBe(1)
    })
  }
})

test.describe('header avatar on its own page', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: PHONE })
  test('the capsule sits under the avatar and the hit area stays 44px', async ({ page }) => {
    watch(page, 'a signed-in person opening Settings on a phone')
    await signIn(page, { plan: 'free' })
    await go(page, '/settings')
    await expectRendered(page)
    const btn = page.locator('.pnav-avatar-btn.is-active')
    await expect(btn).toBeVisible()
    const geo = await btn.evaluate((el) => {
      const box = el.getBoundingClientRect()
      const after = getComputedStyle(el, '::after')
      const before = getComputedStyle(el, '::before')
      return { boxBottom: box.bottom, afterW: parseFloat(after.width), afterH: parseFloat(after.height), capsuleH: parseFloat(before.height), capsuleBottom: parseFloat(before.bottom) }
    })
    expect(geo.afterW).toBeGreaterThanOrEqual(44)
    expect(geo.afterH).toBeGreaterThanOrEqual(44)
    expect(geo.capsuleH).toBe(3)
    // bottom: -10px puts the capsule below the button's box, clear of the avatar.
    expect(geo.capsuleBottom).toBeLessThan(0)
  })
})

test.describe('tool fixes with a mouse', () => {
  test.use({ viewport: { width: 1280, height: 900 } })
  test('the Gradient preview has no translucent border over its paint', async ({ page }) => {
    watch(page, 'someone making a gradient on a laptop')
    await go(page, '/create/gradient')
    await expectRendered(page)
    const canvas = page.locator('.grd-stage > .grd-canvas')
    await expect(canvas).toBeVisible()
    const { border, shadow } = await canvas.evaluate((el) => ({ border: getComputedStyle(el).borderTopWidth, shadow: getComputedStyle(el).boxShadow }))
    expect(border).toBe('0px')
    expect(shadow).not.toBe('none')
  })
  // RETIRED wording: the old `.sc-key` line ("text 800 6.9:1 · icon 700 4.4:1") went with the scene
  // redesign. The promise that survives is that the ratios the stage prints (its legend chips) are
  // 12px and whole.
  test('the Semantic Colour legend shows every ratio whole at 12px', async ({ page }) => {
    watch(page, 'someone checking status colours on a laptop')
    await go(page, '/create/semantic-color')
    await expectRendered(page)
    await page.locator('.ps-lg').first().waitFor()
    const read = () => page.$$eval('.ps-lg', (els) => els.filter((e) => e.offsetHeight > 0).map((e) => ({ size: parseFloat(getComputedStyle(e).fontSize), over: e.scrollWidth - e.clientWidth, text: e.textContent })))
    // The footer keeps its legend on one row and folds the chips that do not fit behind a "+N more" button.
    const more = page.getByRole('button', { name: /^\+\d+ more/ })
    await expect(more).toBeVisible()
    const inline = await read()
    await more.click()
    const rows = [...inline, ...(await read())].filter((r, i, all) => all.findIndex((x) => x.text === r.text) === i)
    expect(rows.length, 'four roles between the row and the More popover').toBe(4)
    for (const r of rows) {
      expect(r.size).toBeGreaterThanOrEqual(12)
      expect(r.over).toBeLessThanOrEqual(1)
      expect(r.text).toMatch(/\d+\.\d:1$/)
    }
  })
  test('Tint slider values are 12px', async ({ page }) => {
    watch(page, 'someone making tints on a laptop')
    await go(page, '/create/tint')
    await expectRendered(page)
    const sizes = await page.$$eval('.tl-slider-v', (els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)))
    expect(sizes.length).toBeGreaterThan(0)
    for (const s of sizes) expect(s).toBeGreaterThanOrEqual(12)
  })
})

test.describe('tool cues on touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: PHONE })
  test('Palette hex values carry an underline cue that they can be tapped', async ({ page }) => {
    watch(page, 'someone copying a hex on a phone')
    await go(page, '/create/palette')
    await expectRendered(page)
    const hex = page.locator('.plb-col .plb-hex').first()
    await expect(hex).toBeVisible()
    expect(await hex.evaluate((el) => getComputedStyle(el).textDecorationLine)).toContain('underline')
  })
  test('Font Gallery More has a fill like the rest of its row', async ({ page }) => {
    watch(page, 'someone browsing fonts on a phone')
    await go(page, '/create/font-gallery')
    await expectRendered(page)
    const more = page.locator('.tl-toolbar .tl-more-btn')
    await expect(more).toBeVisible()
    expect(await more.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)')
  })
})
