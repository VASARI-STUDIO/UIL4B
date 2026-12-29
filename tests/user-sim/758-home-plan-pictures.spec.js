import { test, expect } from './base.js'
import { go, homeSectionsLoaded, watch } from './helpers.js'

// The homepage's plan cards show a page from each kit the plan gives: one on Free, the three Pro adds.
//
// MUTATIONS: drop one entry from PRO_PAGES in HomePlans.jsx: "show their kits" fails.
// Swap `pro.action` and `pro.figure` in PlanCards' side by side order: "are on the screen together" fails.
// Drop `grid-template-rows: subgrid`: "line up" fails. Drop the 66em container rule: "stays by its own price" fails.
// Drop `align-content: space-between` or `flex: 1 0 auto` from the lists: "end together" fails.
// Give `.hpl-fig` a fixed 340px width and drop the wrap on `.hpl-prohead`: "keeps two lines" fails.
// Drop `.hpl-fig { flex-basis: 100% }`, or set the other basis back to 215px: "no kit page is drawn tiny" fails.

for (const [width, height] of [[768, 1024], [1200, 800], [1330, 800], [1440, 900]]) {
  test(`both plan cards show their kits at ${width}, with the prices and buttons whole`, async ({ page }) => {
    watch(page, 'someone comparing the plans')
    await page.setViewportSize({ width, height })
    await go(page, '/')
    await homeSectionsLoaded(page)
    for (const [card, count] of [['.hpl-free', 1], ['.hpl-pro', 3]]) {
      const pictures = page.locator(`#plans ${card} img:visible`)
      await expect(pictures).toHaveCount(count)
      for (const picture of await pictures.all()) {
        await picture.scrollIntoViewIfNeeded()
        await expect.poll(() => picture.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true)
        expect(await picture.getAttribute('alt')).toMatch(/ from the .+ brand guidelines, in the (Toolbook|Foundry|Fieldwork|Daybook) kit$/)
      }
    }
    const over = await page.locator('#plans .hpl-card').evaluateAll((els) => els.map((el) => el.scrollWidth - el.clientWidth))
    expect(over).toEqual([0, 0])
  })
}

for (const [width, height] of [[1200, 800, 1], [1280, 720, 1], [1440, 900, 1]]) {
  test(`side by side at ${width}x${height}, the price and the button are on the screen together and the cards line up`, async ({ page }) => {
    watch(page, 'someone comparing the plans')
    await page.setViewportSize({ width, height })
    await go(page, '/')
    await homeSectionsLoaded(page)
    const at = await page.locator('#plans').evaluate((el) => {
      const box = (s) => el.querySelector(s).getBoundingClientRect()
      const middle = (s) => (box(s).top + box(s).bottom) / 2
      const top = box('.hpl-pro').top
      return {
        headline: box('.hpl-tagline').top - top, price: box('.hpl-price').bottom - top, button: box('.hpl-go').bottom - top,
        buttons: middle('.hpl-free .hpl-btn') - middle('.hpl-pro .hpl-btn'),
        pictures: box('.hpl-free img').top - box('.hpl-pro img').top + box('.hpl-free img').bottom - box('.hpl-pro img').bottom,
        ends: box('.hpl-account').bottom - box('.hpl-prolist').bottom,
      }
    })
    // From the card's top at the top of the screen, under the bar.
    for (const part of ['headline', 'price', 'button']) expect(at[part], part).toBeLessThan(height / 2)
    expect(Math.abs(at.buttons), 'the buttons').toBeLessThanOrEqual(1)
    expect(Math.abs(at.pictures), 'the pictures').toBeLessThanOrEqual(2)
    expect(Math.abs(at.ends), 'where the lists end').toBeLessThanOrEqual(2)
  })
}

for (const [width, scale] of [[1200, 2], [1440, 2], [1440, 1.3]]) {
  test(`side by side at ${width} with text at ${scale * 100}%, each button stays by its own price and both cards end together`, async ({ page }) => {
    watch(page, 'someone comparing the plans')
    await page.setViewportSize({ width, height: 900 })
    await go(page, '/')
    await homeSectionsLoaded(page)
    const at = await page.locator('#plans').evaluate((el, by) => {
      const sizes = [...el.querySelectorAll('*')].map((node) => [node, parseFloat(getComputedStyle(node).fontSize)])
      for (const [node, size] of sizes) node.style.fontSize = `${size * by}px`
      const box = (s) => el.querySelector(s).getBoundingClientRect()
      return {
        gap: box('.hpl-free .hpl-btn').top - box('.hpl-free .hpl-note').bottom,
        ends: box('.hpl-account').bottom - box('.hpl-prolist').bottom,
        over: [...el.querySelectorAll('.hpl-card')].map((card) => card.scrollWidth - card.clientWidth),
        lines: Math.round(box('.hpl-tagline').height / parseFloat(getComputedStyle(el.querySelector('.hpl-tagline')).lineHeight)),
      }
    }, scale)
    expect(at.gap, "from Free's price line to its button").toBeLessThan(48)
    expect(Math.abs(at.ends), 'where the lists end').toBeLessThanOrEqual(2)
    expect(at.over).toEqual([0, 0])
    expect(at.lines, "the lines in Pro's headline").toBeLessThanOrEqual(2)
  })
}

test('Pro shows the largest picture, and the page holds the height the cards take, at any width', async ({ page }) => {
  watch(page, 'someone comparing the plans')
  await page.setViewportSize({ width: 768, height: 900 })
  await go(page, '/')
  await homeSectionsLoaded(page)
  // The hold the section had before it arrived, measured beside the section itself. Mutation: any flat height in its place in deferredSection.css.
  await page.evaluate(() => { const held = document.createElement('div'); held.className = 'dsh-plans'; held.id = 'held'; document.querySelector('#plans').after(held) })
  for (const width of [768, 880, 1024, 1100, 1180, 1199, 1200, 1230, 1250, 1280, 1330, 1345, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    const at = await page.locator('#plans').evaluate((el) => {
      const area = (img) => img.getBoundingClientRect().width * img.getBoundingClientRect().height
      return { free: area(el.querySelector('.hpl-free img')), pro: area(el.querySelector('.hpl-pro img')), off: parseFloat(getComputedStyle(document.querySelector('#held')).minHeight) - el.getBoundingClientRect().height }
    })
    expect(at.free / at.pro, `Free's picture against Pro's largest at ${width}`).toBeLessThan(0.85)
    // Up to one line of the lists: letters are drawn a little wider on some machines, so a line can wrap at a different width.
    expect(Math.abs(at.off), `the held height at ${width}`).toBeLessThanOrEqual(24)
  }
})

test('no kit page is drawn tiny in the Pro card, and they reach its edge, at any width', async ({ page }) => {
  watch(page, 'someone comparing the plans')
  await page.setViewportSize({ width: 768, height: 900 })
  await go(page, '/')
  await homeSectionsLoaded(page)
  for (const width of [768, 773, 800, 960, 1079, 1080, 1199, 1200, 1280, 1330, 1333, 1339, 1341, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    const at = await page.locator('#plans .hpl-fig').evaluate((el) => {
      const wide = [...el.querySelectorAll('img')].map((img) => img.getBoundingClientRect())
      return { least: Math.min(...wide.map((r) => r.width)), short: el.getBoundingClientRect().right - Math.max(...wide.map((r) => r.right)) }
    })
    expect(at.least, `the smallest page at ${width}`).toBeGreaterThanOrEqual(179.5)
    expect(Math.abs(at.short), `the gap to the edge at ${width}`).toBeLessThanOrEqual(1)
  }
})

for (const [width, scale] of [[768, 1], [781, 1], [1200, 1], [768, 2]]) {
  test(`the Pro headline keeps two lines beside or above its pictures at ${width}, text at ${scale * 100}%`, async ({ page }) => {
    watch(page, 'someone comparing the plans')
    await page.setViewportSize({ width, height: 1024 })
    await go(page, '/')
    await homeSectionsLoaded(page)
    await page.locator('#plans').evaluate((el, by) => {
      const sizes = [...el.querySelectorAll('*')].map((node) => [node, parseFloat(getComputedStyle(node).fontSize)])
      if (by > 1) for (const [node, size] of sizes) node.style.fontSize = `${size * by}px`
    }, scale)
    const lines = await page.locator('#plans .hpl-tagline').evaluate((el) => {
      const words = document.createRange()
      words.selectNodeContents(el)
      return new Set([...words.getClientRects()].map((r) => Math.round(r.top))).size
    })
    expect(lines).toBe(2)
    if (scale > 1) return
    const [price, billed] = await page.locator('#plans .hpl-pro .hpl-price').evaluate((el) => [...el.children].slice(0, 2).map((node) => node.getBoundingClientRect().bottom))
    expect(Math.abs(price - billed), 'the price and "a month" share a line').toBeLessThan(20)
  })
}
