// THE HOMEPAGE'S PAGE PICKER (#examples) FROM 768px UP, as a visitor uses it. Each test names the mutation that makes it fail.
import { test, expect } from './base.js'
import { go, homeSectionsLoaded, watch } from './helpers.js'
import { SHOWCASE_KINDS, SHOWCASE_RUN, SHOWCASE_SLOTS, SHOWCASE_START } from '../../src/components/home/showcaseImages.js'

const RUN = SHOWCASE_RUN.map((id) => SHOWCASE_SLOTS.find((p) => p.id === id))
const START = SHOWCASE_RUN.indexOf(SHOWCASE_START)
// The middle page and two either side have a picture: from the second page, all four.
const LOADED = 4
const LABELS = SHOWCASE_KINDS.map((k) => k.label)

async function open(browser, { width = 1440, height = 900, reduced = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: reduced ? 'reduce' : 'no-preference' })
  const page = await ctx.newPage()
  watch(page, 'a visitor comparing the kits')
  await go(page, '/')
  await homeSectionsLoaded(page)
  await page.locator('.hsc-bar').scrollIntoViewIfNeeded()
  await expect(page.locator('.hsc-page img')).toHaveCount(LOADED)
  return { ctx, page }
}
const middle = (page) => page.locator('.hsc-open:not([data-side])')
const step = (page, name) => page.getByRole('button', { name, exact: true })
/** The brand in the middle, once the row is still with it there. */
async function expectAt(page, pos) {
  await expect(middle(page)).toHaveAccessibleName(new RegExp(`^Enlarge ${RUN[pos].brand} `))
  await expect.poll(() => middle(page).evaluate((el) => {
    const r = el.getBoundingClientRect()
    return Math.abs(r.left + r.width / 2 - document.documentElement.clientWidth / 2)
  })).toBeLessThan(2)
}
const tab = (page, name) => page.getByRole('tab', { name, exact: true })
const srcs = (page) => page.locator('.hsc-page img').evaluateAll((all) => all.map((i) => i.getAttribute('src')))
/** How far the filled pill (the window .hsc-over is clipped to) is from the picked tab. */
const pillGap = (page) => page.evaluate(() => {
  const over = document.querySelector('.hsc-over')
  const box = over.getBoundingClientRect()
  const [top, right = top, bottom = top, left = right] = getComputedStyle(over).clipPath.match(/inset\(([^)]*?)(?: round|\))/)[1].split(' ').map(parseFloat)
  const b = document.querySelector('.hsc-tab[aria-selected="true"]').getBoundingClientRect()
  return Math.max(Math.abs(box.left + left - b.left), Math.abs(box.right - right - b.right), Math.abs(box.top + top - b.top), Math.abs(box.bottom - bottom - b.bottom))
})

for (const [width, height] of [[1440, 900], [768, 1024], [844, 390]]) {
  test(`at ${width} by ${height} one page stands in the middle and the next shows at each side`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height })
    await expectAt(page, START)
    const boxes = await page.locator('.hsc-open').evaluateAll((all) => all.map((el) => { const r = el.getBoundingClientRect(); return [r.left, r.right] }))
    // Mutation: drop the (100vw - 114px) term from --hsc-ph in home-showcase.css.
    expect(boxes[START - 1][1], 'nothing shows at the left').toBeGreaterThan(20)
    expect(boxes[START + 1][0], 'nothing shows at the right').toBeLessThan(width - 20)
    const tall = await middle(page).evaluate((el) => el.offsetHeight)
    // Mutation: drop the 100svh term.
    expect(tall).toBeLessThan(height)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    await ctx.close()
  })
}

test('the arrows move one page at a time, to both ends and no further', async ({ browser }) => {
  const { ctx, page } = await open(browser)
  for (let pos = START + 1; pos < RUN.length; pos += 1) {
    await step(page, 'Next brand').click()
    await expectAt(page, pos)
  }
  // Mutation: drop aria-disabled from the end button.
  await expect(step(page, 'Next brand')).toHaveAttribute('aria-disabled', 'true')
  await expect(step(page, 'Next brand')).toBeFocused()
  await step(page, 'Next brand').click({ force: true })
  await expectAt(page, RUN.length - 1)
  for (let pos = RUN.length - 2; pos >= 0; pos -= 1) {
    await step(page, 'Previous brand').click()
    await expectAt(page, pos)
  }
  await expect(step(page, 'Previous brand')).toHaveAttribute('aria-disabled', 'true')
  // Mutation: drop setAnnounce from show in HomeShowcase.jsx.
  await expect(page.locator('.hsc [role=status]')).toContainText(`${RUN[0].brand}, ${RUN[0].business}`)
  await expect(page.locator('.hsc [role=status]')).toContainText(`1 of ${RUN.length}.`)
  await expect(page.locator('.hsc-at')).toHaveText(`1 of ${RUN.length}`)
  await ctx.close()
})

test('pressing twice quickly moves two pages', async ({ browser }) => {
  const { ctx, page } = await open(browser)
  // Mutation: drop `aim` from usePageSlider.js, and the pages passed on the way count as arrived at.
  await page.evaluate(() => { const b = document.querySelector('[aria-label="Next brand"]'); b.click(); b.click() })
  await expectAt(page, START + 2)
  await ctx.close()
})

test('the row works from the keyboard: one Tab stop, arrows, Home and End', async ({ browser }) => {
  const { ctx, page } = await open(browser)
  await expect(page.locator('.hsc-open[tabindex="0"]')).toHaveCount(1)
  await middle(page).focus()
  for (const [key, pos] of [['ArrowRight', START + 1], ['ArrowLeft', START], ['End', RUN.length - 1], ['ArrowRight', RUN.length - 1], ['Home', 0]]) {
    await page.keyboard.press(key)
    await expectAt(page, pos)
    // Mutation: drop `focus: true` from onRowKeyDown.
    await expect(middle(page)).toBeFocused()
  }
  await ctx.close()
})

test('a press on the page at the side brings it to the middle and opens nothing', async ({ browser }) => {
  const { ctx, page } = await open(browser)
  await page.getByRole('button', { name: new RegExp(`^Show ${RUN[START + 1].brand}`), includeHidden: true }).click({ position: { x: 40, y: 200 } })
  await expectAt(page, START + 1)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await ctx.close()
})

test('only the pages near the middle load, and the next is ready before it is reached', async ({ browser }) => {
  const { ctx, page } = await open(browser)
  const asked = new Set()
  const logos = RUN.map((p) => `/${p.id}/${p.pages.logo}-`)
  page.on('request', (r) => { logos.forEach((path, i) => { if (r.url().includes(path)) asked.add(i) }) })
  const drawn = () => page.locator('.hsc-page').evaluateAll((all) => all.flatMap((el, i) => (el.querySelector('img') ? [i] : [])))
  await middle(page).focus()
  await page.keyboard.press('Home')
  await expectAt(page, 0)
  // Mutation: draw every picture whatever `near` says.
  expect(await drawn()).toEqual([0, 1, 2])
  await tab(page, 'Logo').click()
  await expect(middle(page)).toHaveAccessibleName(/logo page/)
  await expect.poll(() => [...asked].sort()).toEqual([0, 1, 2])
  await step(page, 'Next brand').click()
  await expectAt(page, 1)
  // Mutation: let `near` reach one page either side only.
  await expect.poll(() => [...asked].sort()).toEqual([0, 1, 2, 3])
  await ctx.close()
})

test('a swipe moves the row, and a swipe up the page is not held by it', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })
  const page = await ctx.newPage()
  watch(page, 'a visitor swiping the kits')
  await go(page, '/')
  await homeSectionsLoaded(page)
  await page.locator('.hsc-row').evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await page.waitForTimeout(500)
  const cdp = await ctx.newCDPSession(page)
  const swipe = async (from, to) => {
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    await touch('touchStart', [{ x: from[0], y: from[1] }])
    for (let i = 1; i <= 12; i += 1) {
      await touch('touchMove', [{ x: from[0] + ((to[0] - from[0]) * i) / 12, y: from[1] + ((to[1] - from[1]) * i) / 12 }])
      await page.waitForTimeout(16)
    }
    await touch('touchEnd', [])
  }
  await swipe([600, 190], [340, 190])
  // Mutation: drop scroll-snap-type from .hsc-row.
  await expectAt(page, START + 1)
  // Mutation: announce only what the buttons do.
  await expect(page.locator('.hsc [role=status]')).toContainText(`${START + 2} of ${RUN.length}.`)
  // A finger drawn right across the row still moves one page. Mutation: drop onLift from usePageSlider.js.
  await swipe([60, 190], [820, 190])
  await expectAt(page, START)
  await swipe([820, 190], [60, 190])
  await expectAt(page, START + 1)
  const y = await page.evaluate(() => scrollY)
  await swipe([422, 300], [422, 100])
  // Mutation: touch-action: pan-x on .hsc-row.
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y + 100)
  await expectAt(page, START + 1)
  await ctx.close()
})

test('a mouse wheel over the row still scrolls the page', async ({ browser }) => {
  const { ctx, page } = await open(browser)
  await middle(page).hover()
  const y = await page.evaluate(() => scrollY)
  await page.mouse.wheel(0, 400)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y + 200)
  await expectAt(page, START)
  await ctx.close()
})

test('the page in the middle stays there when the window changes size and when the pill is used', async ({ browser }) => {
  const { ctx, page } = await open(browser)
  await step(page, 'Next brand').click()
  await expectAt(page, START + 1)
  await page.setViewportSize({ width: 900, height: 900 })
  // Mutation: drop the ResizeObserver from usePageSlider.js.
  await expectAt(page, START + 1)
  await tab(page, 'Cover').click()
  await expect(middle(page)).toHaveAccessibleName(/cover page/)
  await expectAt(page, START + 1)
  await ctx.close()
})

for (const width of [1440, 768]) {
  test(`at ${width} a pick changes every page, slides the pill to it and moves nothing else`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width })
    const height = () => page.locator('#examples').evaluate((el) => el.offsetHeight)
    const tall = await height()
    const before = await srcs(page)
    await tab(page, 'Typography').click()
    await expect(tab(page, 'Typography')).toHaveAttribute('aria-selected', 'true')
    // Mutation: never clear `leaving` in HomeShowcase.jsx, and the old pages stay under the new.
    await expect(page.locator('.hsc-page img')).toHaveCount(LOADED)
    await expect.poll(async () => (await srcs(page)).filter((s) => before.includes(s)).length).toBe(0)
    // Mutation: drop the effect that measures the picked tab.
    await expect.poll(() => pillGap(page)).toBeLessThanOrEqual(1)
    expect(await height()).toBe(tall)
    await ctx.close()
  })
}

test('the picker works from the keyboard: one Tab stop, arrows wrap, Home and End jump', async ({ browser }) => {
  const { ctx, page } = await open(browser)
  await tab(page, 'In use').focus()
  // Mutation: tabIndex 0 on every tab.
  await expect(page.locator('.hsc-tab[tabindex="0"]')).toHaveCount(1)
  for (const [key, name] of [['End', LABELS.at(-1)], ['ArrowRight', LABELS[0]], ['ArrowLeft', LABELS.at(-1)], ['Home', LABELS[0]]]) {
    await page.keyboard.press(key)
    await expect(tab(page, name)).toBeFocused()
    await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true')
  }
  await ctx.close()
})

test('a page opens large, steps through its kit, and gives focus back', async ({ browser }) => {
  const { ctx, page } = await open(browser)
  await tab(page, 'Colour').click()
  await expect(middle(page)).toHaveAccessibleName(/colour page/)
  const place = RUN[START]
  const tile = page.getByRole('button', { name: new RegExp(`Enlarge ${place.brand}`) })
  await tile.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText(`${place.brand}, ${place.business}, sample brand`)
  const at = LABELS.indexOf('Colour') + 1
  await expect(dialog).toContainText(`${at} of ${LABELS.length}`)
  // Mutation: drop initialFocus from ShowcaseViewer.jsx, and the ring goes round the whole viewer.
  await expect(dialog.getByRole('button', { name: 'Next page' })).toBeFocused()
  // Mutation: drop the arrow keys from ShowcaseViewer.jsx.
  await page.keyboard.press('ArrowRight')
  await expect(dialog).toContainText(`${at + 1} of ${LABELS.length}`)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(tile).toBeFocused()
  await ctx.close()
})

test('arriving at #examples, closing the first page opened keeps focus on its tile', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  watch(page, 'a visitor sent to the kits')
  await go(page, '/home#examples')
  await homeSectionsLoaded(page)
  const tile = middle(page)
  await tile.click()
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.waitForTimeout(400)
  // Mutation: drop the effect after closeViewer in HomeShowcase.jsx. The browser then sometimes takes focus to the heading.
  await expect(tile).toBeFocused()
  await ctx.close()
})

test('a caption that takes more lines leaves its page in line with the others', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 768, height: 1024, reduced: true })
  const tops = await page.evaluate(() => {
    document.querySelectorAll('.hsc-cap2')[2].style.width = '4ch'
    return [...document.querySelectorAll('.hsc-page')].map((el) => Math.round(el.getBoundingClientRect().top))
  })
  // Mutation: align-items: flex-end on .hsc-row.
  expect(new Set(tops).size).toBe(1)
  await ctx.close()
})

test('the enlarge button stands clear of the page', async ({ browser }) => {
  const { ctx, page } = await open(browser)
  await middle(page).hover()
  const [sheet, zoom] = await Promise.all(['.hsc-page', '.hsc-zoom'].map((s) => middle(page).locator(s).boundingBox()))
  // Mutation: put .hsc-zoom back on the page's corner.
  expect(zoom.y).toBeGreaterThanOrEqual(sheet.y + sheet.height)
  await ctx.close()
})

test('with text at 200% no pill, caption or figure runs into the next', async ({ browser }) => {
  for (const width of [768, 1024, 1440]) {
    const { ctx, page } = await open(browser, { width })
    const clashes = await page.evaluate(async () => {
      const all = [...document.querySelectorAll('.hsc *, .hp *')]
      const sizes = all.map((el) => parseFloat(getComputedStyle(el).fontSize))
      all.forEach((el, i) => { el.style.fontSize = `${sizes[i] * 2}px` })
      await new Promise((done) => { setTimeout(done, 400) })
      const words = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect() }
      const out = []
      for (const sel of ['.hsc-bar > .hsc-tab', '.hsc-cap', '.hsc-step', '.hp-l li']) {
        const boxes = [...document.querySelectorAll(sel)].map(words)
        boxes.forEach((a, i) => {
          // The row runs past both edges on purpose; its captions only have to keep clear of each other.
          if (sel !== '.hsc-cap' && a.right > document.documentElement.clientWidth) out.push(`${sel} ${i} off the page`)
          boxes.slice(i + 1).forEach((b, j) => {
            if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`${sel} ${i} over ${i + 1 + j}`)
          })
        })
      }
      return out
    })
    // Mutation: drop flex-wrap from .hsc-bar or .hp-l.
    expect(clashes, `at ${width}`).toEqual([])
    await ctx.close()
  }
})

test('pages that have appeared stay when the window changes size', async ({ browser }) => {
  const { ctx, page } = await open(browser)
  const seen = () => page.locator('.hsc-row > li').evaluateAll((all) => Math.min(...all.map((el) => Number(getComputedStyle(el).opacity))))
  await page.locator('.hsc-row').first().scrollIntoViewIfNeeded()
  await expect.poll(seen).toBe(1)
  await page.setViewportSize({ width: 1100, height: 1600 })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.waitForTimeout(800)
  // Mutation: drop the `revealed` ref in HomeShowcase.jsx.
  await expect.poll(seen).toBe(1)
  await ctx.close()
})

test('with reduced motion the pill and the row do not slide and the pages do not rise', async ({ browser }) => {
  const { ctx, page } = await open(browser, { reduced: true })
  // Mutation: drop .hsc-over from the reduced-motion rules in home-showcase.css.
  const time = await page.locator('.hsc-over').evaluate((el) => Math.max(...getComputedStyle(el).transitionDuration.split(',').map(parseFloat)))
  expect(time).toBeLessThan(0.01)
  await expect(page.locator('.hsc-row > li').first()).toHaveCSS('opacity', '1')
  // Mutation: scroll smoothly whatever prefersReducedMotion() says, and the row is still on its way a frame later.
  const [now, later] = await page.evaluate(async () => {
    const row = document.querySelector('.hsc-row')
    document.querySelector('[aria-label="Next brand"]').click()
    const at = row.scrollLeft
    await new Promise((done) => { setTimeout(done, 700) })
    return [at, row.scrollLeft]
  })
  expect(Math.abs(now - later)).toBeLessThan(2)
  await expectAt(page, START + 1)
  await ctx.close()
})

for (const width of [768, 1440]) {
  test(`at ${width} a link to the figures focuses their heading and draws no box round it`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await go(page, '/#proof')
    await expect(page.locator('#proof-h')).toBeFocused({ timeout: 15000 })
    // Mutation: drop the .hp-h:is(:focus, :focus-visible) rule from home-proof.css.
    await expect(page.locator('#proof-h')).toHaveCSS('outline-style', 'none')
  })
}

test('arriving at #examples, closing the viewer leaves the page where it was', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 768, height: 900 } })
  const page = await ctx.newPage()
  watch(page, 'a visitor sent to the kits, further down the rows')
  await go(page, '/home#examples')
  await homeSectionsLoaded(page)
  const y = () => page.evaluate(() => scrollY)
  const setting = () => page.evaluate(() => history.scrollRestoration)
  const before = await setting()
  const tile = middle(page)
  await tile.scrollIntoViewIfNeeded()
  for (const close of [() => page.keyboard.press('Escape'), () => page.getByRole('button', { name: 'Close' }).click(), () => page.goBack()]) {
    const at = await y()
    await tile.click()
    await expect(page.getByRole('dialog')).toHaveCount(1)
    // Every place the page passes through while it closes, so a jump that is put right again fails too.
    await page.evaluate(() => { window.__ys = []; const read = () => { window.__ys.push(scrollY); window.__raf = requestAnimationFrame(read) }; read() })
    await close()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.waitForTimeout(500)
    // Mutation: drop the scrollRestoration line from openViewer in HomeShowcase.jsx.
    expect(await page.evaluate(() => { cancelAnimationFrame(window.__raf); return [...new Set(window.__ys)] })).toEqual([at])
    await expect(tile).toBeFocused()
    expect(await setting(), 'the page keeps its own scroll setting').toBe(before)
  }
  await ctx.close()
})

test('on an upright tablet a page opens larger than it stands in the row', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 768, height: 1024, reduced: true })
  await step(page, 'Next brand').click()
  await expectAt(page, START + 1)
  const tile = middle(page)
  await tile.click()
  const sheet = page.locator('.hsv-top')
  await expect(sheet).toBeVisible()
  const [small, large] = [await tile.locator('.hsc-page').boundingBox(), await sheet.boundingBox()]
  // Mutation: divide by 1.778 instead of --hsv-ar in home-showcase.css.
  expect(large.width / small.width).toBeGreaterThan(1.1)
  expect(large.y).toBeGreaterThanOrEqual(0)
  expect(large.y + large.height, 'the page runs off the screen').toBeLessThanOrEqual(1024)
  await ctx.close()
})

test('with text at 200% in a short window every kit still opens whole on the screen', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1024, height: 600, reduced: true })
  // The longest word, so the line above the page wraps.
  await tab(page, 'Typography').click()
  await expect(middle(page)).toHaveAccessibleName(/typography page/)
  await middle(page).focus()
  await page.keyboard.press('Home')
  for (let i = 0; i < RUN.length; i += 1) {
    if (i) await step(page, 'Next brand').click()
    await expectAt(page, i)
    await middle(page).click()
    await expect(page.locator('.hsv-top')).toBeVisible()
    const box = await page.evaluate(async () => {
      const all = [...document.querySelectorAll('.hsv-dlg *')]
      const sizes = all.map((el) => parseFloat(getComputedStyle(el).fontSize))
      all.forEach((el, at) => { el.style.fontSize = `${sizes[at] * 2}px` })
      // Sizes change through a transition, however short.
      await new Promise((done) => { setTimeout(done, 100) })
      const parts = ['.hsv-meta', '.hsv-close', '.hsv-top'].map((s) => document.querySelector(s).getBoundingClientRect())
      return { top: Math.min(...parts.map((r) => r.top)), bottom: Math.max(...parts.map((r) => r.bottom)), page: parts[2].height, gap: parts[2].top - parts[0].bottom }
    })
    // Mutation: drop max-height from .hsv-dlg in home-showcase.css.
    expect(box.top, `tile ${i} runs off the top`).toBeGreaterThanOrEqual(0)
    expect(box.bottom, `tile ${i} runs off the bottom`).toBeLessThanOrEqual(600)
    expect(box.gap, `tile ${i}: the page runs under its words`).toBeGreaterThanOrEqual(0)
    expect(box.page, `tile ${i}: the page is too small to be worth opening`).toBeGreaterThan(300)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  await ctx.close()
})
