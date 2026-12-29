// THE HOMEPAGE'S PAGE PICKER (#examples) FROM 768px UP, as a visitor uses it. Each test names the mutation that makes it fail.
import { test, expect } from './base.js'
import { go, homeSectionsLoaded, watch } from './helpers.js'
import { SHOWCASE_KINDS, SHOWCASE_SLOTS } from '../../src/components/home/showcaseImages.js'

const LABELS = SHOWCASE_KINDS.map((k) => k.label)

async function open(browser, { width = 1440, height = 900, reduced = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: reduced ? 'reduce' : 'no-preference' })
  const page = await ctx.newPage()
  watch(page, 'a visitor comparing the kits')
  await go(page, '/')
  await homeSectionsLoaded(page)
  await page.locator('.hsc-bar').scrollIntoViewIfNeeded()
  await expect(page.locator('.hsc-page img')).toHaveCount(SHOWCASE_SLOTS.length)
  return { ctx, page }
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

for (const width of [1440, 768]) {
  test(`at ${width} a pick changes every page, slides the pill to it and moves nothing else`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width })
    const height = () => page.locator('#examples').evaluate((el) => el.offsetHeight)
    const tall = await height()
    const before = await srcs(page)
    await tab(page, 'Typography').click()
    await expect(tab(page, 'Typography')).toHaveAttribute('aria-selected', 'true')
    // Mutation: never clear `leaving` in HomeShowcase.jsx, and the old pages stay under the new.
    await expect(page.locator('.hsc-page img')).toHaveCount(SHOWCASE_SLOTS.length)
    await expect.poll(async () => (await srcs(page)).filter((s) => before.includes(s)).length).toBe(0)
    // Mutation: drop the effect that measures the picked tab.
    await expect.poll(() => pillGap(page)).toBeLessThanOrEqual(1)
    expect(await height()).toBe(tall)
    await ctx.close()
  })
}

test('the picker works from the keyboard: one Tab stop, arrows wrap, Home and End jump', async ({ browser }) => {
  const { ctx, page } = await open(browser)
  await tab(page, 'Colour').focus()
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
  const place = SHOWCASE_SLOTS[1]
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
  const tile = page.locator('#hsc-tile-1')
  await tile.click()
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.waitForTimeout(400)
  // Mutation: drop the effect after closeViewer in HomeShowcase.jsx. The browser then sometimes takes focus to the heading.
  await expect(tile).toBeFocused()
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
      for (const sel of ['.hsc-bar > .hsc-tab', '.hsc-cap', '.hp-l li']) {
        const boxes = [...document.querySelectorAll(sel)].map(words)
        boxes.forEach((a, i) => {
          if (a.right > document.documentElement.clientWidth) out.push(`${sel} ${i} off the page`)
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

test('with reduced motion the pill does not slide and the pages do not rise', async ({ browser }) => {
  const { ctx, page } = await open(browser, { reduced: true })
  // Mutation: drop .hsc-over from the reduced-motion rules in home-showcase.css.
  const time = await page.locator('.hsc-over').evaluate((el) => Math.max(...getComputedStyle(el).transitionDuration.split(',').map(parseFloat)))
  expect(time).toBeLessThan(0.01)
  await expect(page.locator('.hsc-row > li').first()).toHaveCSS('opacity', '1')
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
  const tile = page.locator(`#hsc-tile-${SHOWCASE_SLOTS.length - 1}`)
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

test('on an upright tablet an A4 page opens at least twice the size of its tile', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 768, height: 1024, reduced: true })
  const tile = page.locator(`#hsc-tile-${SHOWCASE_SLOTS.findIndex((p) => p.ratio < 1)}`)
  await tile.click()
  const sheet = page.locator('.hsv-top')
  await expect(sheet).toBeVisible()
  const [small, large] = [await tile.locator('.hsc-page').boundingBox(), await sheet.boundingBox()]
  // Mutation: divide by 1.778 instead of --hsv-ar in home-showcase.css.
  expect(large.width / small.width).toBeGreaterThan(2)
  expect(large.y).toBeGreaterThanOrEqual(0)
  expect(large.y + large.height, 'the page runs off the screen').toBeLessThanOrEqual(1024)
  await ctx.close()
})

test('with text at 200% in a short window every kit still opens whole on the screen', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1024, height: 600, reduced: true })
  // The longest word, so the line above the page wraps.
  await tab(page, 'Typography').click()
  await expect.poll(async () => (await srcs(page)).length).toBe(SHOWCASE_SLOTS.length)
  for (let i = 0; i < SHOWCASE_SLOTS.length; i += 1) {
    await page.locator(`#hsc-tile-${i}`).click()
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
