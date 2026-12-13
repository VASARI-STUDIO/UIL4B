// AT 320px THE TABS ARE TIDY.
//
// QA on #487, 320px: the File Converter's tabs wrapped unevenly, putting "Extract
// frames" alone on a second line, and the Aspect Ratio presets left "Social"
// alone on a second row. Now: the converter's four modes are a deliberate 2x2
// grid of 44px targets, all on screen with nothing clipped, and the aspect-ratio
// segmented control shares one row between its four options. And the 3D note on the converter had a loose gap where a link in
// it wrapped, because the link was an inline-flex box taller than the line;
// the link is a toolbar action now and the note is plain text, still held to
// even line steps.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

async function at320(browser, { touch = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 800 }, hasTouch: touch, isMobile: touch })
  return { ctx, page: await ctx.newPage() }
}

const rowOf = (loc) => loc.evaluateAll((els) => els.map((el) => {
  const r = el.getBoundingClientRect()
  return { text: el.textContent.trim(), top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height) }
}))

for (const touch of [false, true]) {
  // On a phone the converter's four modes sit in a 2x2 grid (not a scrolling row), so
  // every mode is on screen at once.
  test(`the converter's tabs are a 2x2 grid at 320, none clipped (${touch ? 'touch' : 'mouse'})`, async ({ browser }) => {
    const { ctx, page } = await at320(browser, { touch })
    watch(page, 'someone converting a file on a small phone')
    await go(page, '/create/file-converter')
    const tabs = await rowOf(page.locator('.fc-tab'))
    // POSITIVE CONTROL: all four modes are there, the long one included.
    expect(tabs.map((t) => t.text)).toContain('Extract frames')
    expect(tabs, 'four modes').toHaveLength(4)
    expect(new Set(tabs.map((t) => t.top)).size, `tabs are not on two rows: ${JSON.stringify(tabs)}`).toBe(2)
    expect(new Set(tabs.map((t) => t.left)).size, `tabs are not in two columns: ${JSON.stringify(tabs)}`).toBe(2)
    for (const t of tabs) {
      expect(t.h, `${t.text} is under 44px tall`).toBeGreaterThanOrEqual(44)
      expect(t.w, `${t.text} is under 44px wide`).toBeGreaterThanOrEqual(44)
      expect(t.left, `${t.text} is clipped on the left`).toBeGreaterThanOrEqual(0)
      expect(t.left + t.w, `${t.text} is clipped on the right`).toBeLessThanOrEqual(320)
    }
    // Nothing is clipped inside the tab strip itself, and the page does not scroll sideways.
    const clipped = await page.locator('.fc-tab').first().evaluate((el) => {
      const strip = el.parentElement
      return { strip: strip.scrollWidth - strip.clientWidth, labels: [...strip.querySelectorAll('.fc-tab')].filter((t) => t.scrollWidth > t.clientWidth + 1).map((t) => t.textContent.trim()) }
    })
    expect(clipped.strip, 'the tab strip scrolls sideways').toBeLessThanOrEqual(0)
    expect(clipped.labels, 'tab labels cut off inside their buttons').toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 'the tab grid pushed the page sideways').toBe(0)
    // All four are on screen with no scrolling.
    for (const t of await page.locator('.fc-tab').all()) await expect(t).toBeInViewport()

    // The 3D note (last paragraph of the opened "How it works"): every line of it is one line-height apart.
    await page.locator('.fc-howto summary').click()
    const gaps = await page.locator('.fc-about p').last().evaluate((p) => {
      const range = document.createRange()
      range.selectNodeContents(p)
      const tops = [...new Set([...range.getClientRects()].map((r) => Math.round(r.top)))].sort((a, b) => a - b)
      const lh = parseFloat(getComputedStyle(p).lineHeight)
      return { lh, steps: tops.slice(1).map((t, i) => t - tops[i]) }
    })
    expect(gaps.steps.length, 'the 3D line did not wrap at 320, so its line gap was not measured').toBeGreaterThan(0)
    for (const s of gaps.steps) expect(s, `a line of the 3D note is ${s}px below the last (line-height ${gaps.lh})`).toBeLessThanOrEqual(Math.ceil(gaps.lh) + 1)
    await ctx.close()
  })
}

test('the aspect ratio presets share one row at 320', async ({ browser }) => {
  const { ctx, page } = await at320(browser)
  watch(page, 'someone sizing an image on a small phone')
  await go(page, '/create/aspect-ratio')
  const tabs = await rowOf(page.locator('.rc-tab'))
  expect(tabs.map((t) => t.text)).toEqual(['Ratios', 'Devices', 'Screens', 'Social'])
  expect(new Set(tabs.map((t) => t.top)).size, `presets on more than one row: ${JSON.stringify(tabs)}`).toBe(1)
  // Each label on one line, not squeezed into two.
  for (const t of tabs) expect(t.h, `${t.text} wrapped inside its button`).toBeLessThanOrEqual(44)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
  await ctx.close()
})
