// Five scroll and viewport faults, one test each:
//   1. the homepage font list is an inner scroller that must not hand the wheel on to the page
//   2. the palette and gradient libraries left an empty band between the last row and the gate
//   3. the file converter stretched edge to edge on a 3440 screen
//   4. the homepage left a wide empty band under the exports stack
//   5. /plans showed no Pro action in the first screen of a short laptop
// Test seam: computed style and bounding boxes of the rendered pages (no private state).
//
// Run: PLAYWRIGHT_PORT=4737 npx playwright test tests/user-sim/473-scroll-sweep.spec.js
//
// MUTATIONS (each should fail the named test, then be put back):
//   · home-try.css: set `.ht-fn-list` back to `overscroll-behavior: auto`: "the homepage font list" fails.
//   · library-v3.css: move the min-height from `.lib-results-zone` back onto `.lib-results`: "no empty band
//     under the last row" fails on both libraries.
//   · library-v3.css: delete the `.lib-results-zone` min-height: the reserve assertion in the same test fails.
//   · file-converter.css: delete the `.fc .tl-body` cap: "file converter is capped and centred" fails at 3440.
//   · home-exports.css or home-showcase.css: delete the compact padding step: "gap under the exports stack"
//     fails at 1280x720 and 1920x1080.
//   · pricing.css: delete the `(max-height: 799px)` block: "a Pro action is in the first screen" fails at both sizes.
//   · pricing.css: widen that block to `(max-height: 999px)`: the 1440x900 control fails.
import { test, expect } from './base.js'
import { go, homeSectionsLoaded, watch } from './helpers.js'
import { withAvailability } from './price-payload.js'

test.use({ locale: 'en-US' })

test('the homepage font list does not trap the wheel', async ({ page }) => {
  watch(page, 'a visitor wheeling down the homepage past the font list')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/')
  await homeSectionsLoaded(page)
  const list = page.locator('ul.ht-fn-list')
  await expect(list).toBeAttached()
  const read = await list.evaluate((el) => {
    const cs = getComputedStyle(el)
    return {
      scrolls: el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(cs.overflowY),
      overscroll: cs.overscrollBehaviorY,
      mask: cs.maskImage || cs.webkitMaskImage || 'none',
    }
  })
  // MUTATION: `overscroll-behavior: auto` (home-try.css) leaves a scroller that chains to the page.
  expect(read.scrolls ? read.overscroll : 'contain', 'an inner scroller that is not contained').toBe('contain')
  // A list that does scroll says so with a fade at its foot.
  if (read.scrolls) expect(read.mask, 'a scrolling list with no fade at the bottom').not.toBe('none')
})

for (const lib of [
  { route: '/discover/palettes', name: 'palettes' },
  { route: '/discover/gradients', name: 'gradients' },
]) {
  test(`${lib.name}: no empty band under the last row, and the reserved height stays`, async ({ page }) => {
    watch(page, `a visitor scrolling the ${lib.name} library`)
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, lib.route)
    await expect(page.locator('section.lib-results .vpt').first()).toBeVisible()
    const read = await page.evaluate(() => {
      const section = document.querySelector('section.lib-results')
      const zone = document.querySelector('.lib-results-zone')
      const y = window.scrollY
      const cards = [...section.querySelectorAll('.vpt')]
      const lastBottom = Math.max(...cards.map((c) => c.getBoundingClientRect().bottom + y))
      // The first thing after the results that takes room: the end gate or the closing line.
      let next = section.nextElementSibling
      while (next && next.getBoundingClientRect().height < 1) next = next.nextElementSibling
      const nextTop = next ? next.getBoundingClientRect().top + y : null
      return {
        gap: nextTop === null ? 0 : Math.round(nextTop - lastBottom),
        zoneMin: zone ? parseFloat(getComputedStyle(zone).minHeight) || 0 : 0,
        zoneInsideSurface: !!zone && !!zone.closest('.lib-surface') && zone.contains(section),
        resultsMin: parseFloat(getComputedStyle(section).minHeight) || 0,
      }
    })
    // MUTATION: put the min-height back on `.lib-results` and the band returns.
    expect(read.gap, 'an empty band between the last row and what follows').toBeLessThan(160)
    expect(read.resultsMin, 'the results section reserves height by itself again').toBe(0)
    // MUTATION: delete the zone's min-height and a short filter result shortens the page again.
    expect(read.zoneInsideSurface, 'the zone does not wrap the results').toBe(true)
    expect(read.zoneMin, 'the reserved height is gone').toBeGreaterThan(300)
  })
}

test('the file converter is capped and centred on a 3440 screen', async ({ page }) => {
  watch(page, 'a visitor on an ultra-wide screen opening the file converter')
  await page.setViewportSize({ width: 3440, height: 1440 })
  await go(page, '/create/file-converter')
  await expect(page.locator('.fc .fc-drop').first()).toBeVisible()
  const read = await page.evaluate(() => {
    const body = document.querySelector('.fc .tl-body').getBoundingClientRect()
    const drop = document.querySelector('.fc .fc-drop').getBoundingClientRect()
    return {
      vw: document.documentElement.clientWidth,
      bodyW: Math.round(body.width),
      dropW: Math.round(drop.width),
      left: Math.round(body.left),
      right: Math.round(document.documentElement.clientWidth - body.right),
    }
  })
  // 1440px times --ws (1.6 at 3440).
  const cap = 1440 * 1.6
  // MUTATION: delete `.fc .tl-body { max-width }` (file-converter.css) and these stretch to the full width.
  expect(read.bodyW, 'the tool body is not capped').toBeLessThanOrEqual(cap + 2)
  expect(read.dropW, 'the drop zone stretches across the screen').toBeLessThanOrEqual(cap)
  expect(Math.abs(read.left - read.right), 'the tool is not centred').toBeLessThanOrEqual(2)
  expect(read.bodyW, 'the cap is too small to be the scaled width').toBeGreaterThan(1440)
})

test('the file converter keeps its full width at 1440', async ({ page }) => {
  watch(page, 'a visitor on a 1440 screen opening the file converter')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/file-converter')
  await expect(page.locator('.fc .fc-drop').first()).toBeVisible()
  const bodyW = await page.evaluate(() => Math.round(document.querySelector('.fc .tl-body').getBoundingClientRect().width))
  // MUTATION: a cap under 1440 (for example 1200px) narrows the tool at the common desktop size.
  expect(bodyW, 'the cap bites at 1440').toBeGreaterThanOrEqual(1400)
})

for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test(`the gap under the exports stack is short at ${size.width}x${size.height}`, async ({ page }) => {
    watch(page, 'a visitor scrolling past the exports cards')
    await page.setViewportSize(size)
    await go(page, '/')
    await homeSectionsLoaded(page)
    const read = await page.evaluate(() => {
      const y = window.scrollY
      // The tail is the stack's runway: its bottom is where the last card rests when the pile leaves.
      const tail = document.querySelector('#exports .hx-tail')
      const head = document.querySelector('#examples .hsc-h')
      if (!tail || !head) return null
      return {
        gap: Math.round(head.getBoundingClientRect().top + y - (tail.getBoundingClientRect().bottom + y)),
        tail: Math.round(tail.getBoundingClientRect().height),
      }
    })
    expect(read, 'the exports tail or the examples heading is missing').not.toBeNull()
    // MUTATION: delete the compact padding step in home-exports.css or home-showcase.css and the gap is 300px.
    expect(read.gap, 'an empty band under the exports stack').toBeLessThan(200)
    // The stack still rests for about one turn of the wheel before it leaves.
    expect(read.tail, 'the stack lost its resting runway').toBeGreaterThanOrEqual(80)
  })
}

const LIVE = { source: { monthly: 'live', yearly: 'live' }, monthly: { usd: 7 }, yearly: { usd: 48 } }

for (const size of [{ width: 1280, height: 720 }, { width: 1366, height: 768 }]) {
  test(`/plans: a Pro action is in the first screen at ${size.width}x${size.height}`, async ({ page }) => {
    watch(page, 'a visitor on a short laptop opening /plans')
    await page.route('**/api/get-prices*', (r) => r.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify(withAvailability(LIVE)),
    }))
    await page.setViewportSize(size)
    await go(page, '/plans')
    const button = page.locator('.pricing .pa-act .hpl-go').first()
    await expect(button).toBeVisible()
    const box = await button.boundingBox()
    // MUTATION: delete the `(max-height: 799px)` block (pricing.css) and the button sits about 100px lower.
    expect(box.y + box.height, 'the Pro button runs past the first screen').toBeLessThanOrEqual(size.height)
    expect(box.y, 'the Pro button is under the nav').toBeGreaterThan(0)
  })
}

test('/plans: the 900 high layout is unchanged', async ({ page }) => {
  watch(page, 'a visitor on a 1440x900 screen opening /plans')
  await page.route('**/api/get-prices*', (r) => r.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify(withAvailability(LIVE)),
  }))
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/plans')
  const read = await page.evaluate(() => ({
    h1: getComputedStyle(document.querySelector('.pricing .pa-h1')).fontSize,
    slot: getComputedStyle(document.querySelector('.pricing .pa-slot')).minHeight,
    pair: getComputedStyle(document.querySelector('.pricing .pa-hpl')).marginTop,
  }))
  // MUTATION: widen the short-window media query to `(max-height: 999px)` and these change.
  expect(read).toEqual({ h1: '64px', slot: '42px', pair: '48px' })
})
