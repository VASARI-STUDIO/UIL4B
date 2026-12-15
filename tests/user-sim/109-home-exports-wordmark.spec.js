// THE HOME EXPORTS TILES: the project wordmark stays on one line, so the tile does not change height when
// the web faces arrive.
//
// The wordmark is set in Instrument Sans and Geist Mono; homeExportsKit.js FACES_URL also asks Google for them. A fallback face
// is wider than the real one; without `white-space: nowrap` a long name wrapped to two lines, and the
// `.hx-scrim` under it grew, then shrank when the face landed (128 -> 98px at 768).
//
// The faces are held back at the network edge, measured, then released as a local woff2 that is narrower than
// any fallback (so the two states really do differ), and measured again. Nothing here reaches Google.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const FACE_FILE = '/fonts/big-shoulders-display-latin.woff2'
const FAMILIES = ['Instrument Sans', 'Geist Mono']

async function holdFaces(page, origin) {
  let release
  const gate = new Promise((resolve) => { release = resolve })
  await page.route('https://fonts.googleapis.com/css2**', async (route) => {
    await gate
    const css = FAMILIES.map((f) => `@font-face{font-family:'${f}';font-weight:100 900;font-stretch:50% 200%;font-display:swap;src:url(${origin}${FACE_FILE}) format('woff2')}`).join('\n')
    await route.fulfill({ contentType: 'text/css', body: css })
  })
  await page.route('https://fonts.gstatic.com/**', (route) => route.abort())
  return release
}

// Instrument Sans and Geist Mono are also self-hosted, so the page already has a loaded face. What is held here is the Google
// stylesheet that re-declares them: the scrim must not change height when it lands and swaps the face file under the words.
const googleSheetApplied = () => [...document.styleSheets].some((s) => (s.href || '').includes('fonts.googleapis.com'))
const scrimHeights = (page) => page.locator('.hx-scrim').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height * 10) / 10))

for (const width of [768, 390]) {
  test.describe(`home exports tiles at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } })

    test(`the scrim keeps its height when the web faces arrive`, async ({ page }) => {
      watch(page, 'a visitor scrolling to the exports section on a slow connection')
      const release = await holdFaces(page, test.info().project.use.baseURL.replace(/\/$/, ''))
      await go(page, '/home')
      await page.locator('#exports').scrollIntoViewIfNeeded()
      await expect(page.locator('.hx-word').first()).toBeAttached()
      // Precondition: the faces really are absent, so this is the fallback measurement.
      expect(await page.evaluate(googleSheetApplied), 'the Google stylesheet is still held back').toBe(false)
      const before = await scrimHeights(page)
      expect(before.length, 'one scrim per project tile').toBeGreaterThanOrEqual(3)

      release()
      await expect.poll(() => page.evaluate(googleSheetApplied), 'the Google stylesheet lands').toBe(true)
      await page.evaluate(() => document.fonts.ready)
      const after = await scrimHeights(page)
      expect(after, 'every tile scrim is the same height before and after the faces load').toEqual(before)
    })
  })
}

test.describe('home exports wordmarks at 390px', () => {
  test.use({ viewport: { width: 390, height: 900 } })

  test('every project wordmark fits on one line inside its scrim, long names included', async ({ page }) => {
    watch(page, 'a phone visitor reading the project tiles')
    await go(page, '/home')
    await page.locator('#exports').scrollIntoViewIfNeeded()
    const words = page.locator('.hx-word')
    await expect(words.first()).toBeAttached()
    const texts = await words.allTextContents()
    expect(texts, 'every tile wordmark is the UI L4B name').toEqual(['UI L4B', 'UI L4B', 'UI L4B'])
    const fit = await words.evaluateAll((els) => els.map((el) => {
      const scrim = el.closest('.hx-scrim')
      const w = el.getBoundingClientRect()
      const s = scrim.getBoundingClientRect()
      const lh = parseFloat(getComputedStyle(el).lineHeight)
      return { text: el.textContent, lines: Math.round(w.height / lh), overflowRight: w.right - s.right, overflowLeft: s.left - w.left, scrollOver: el.scrollWidth - el.clientWidth }
    }))
    for (const f of fit) {
      expect(f.lines, `${f.text} stays on one line`).toBe(1)
      expect(f.overflowRight, `${f.text} does not pass the scrim's right edge`).toBeLessThanOrEqual(0.5)
      expect(f.overflowLeft, `${f.text} does not pass the scrim's left edge`).toBeLessThanOrEqual(0.5)
      expect(f.scrollOver, `${f.text} has no hidden overflow`).toBeLessThanOrEqual(1)
    }
  })
})
