// THE HOME EXPORTS TILES: the project wordmark stays on one line, so the tile does not change height when
// the web faces arrive.
//
// The wordmark is set in Instrument Sans and Geist Mono, which arrive in the home face stylesheet (/fonts/home-faces.css). A fallback face
// is wider than the real one; without `white-space: nowrap` a long name wrapped to two lines, and the
// `.hx-scrim` under it grew, then shrank when the face landed (128 -> 98px at 768).
//
// The face stylesheet is held back at the network edge, measured with the fallback face, then released
// unchanged and measured again with the real faces. Nothing here reaches Google.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

async function holdFaces(page) {
  let release
  const gate = new Promise((resolve) => { release = resolve })
  await page.route('**/fonts/home-faces.css', async (route) => {
    await gate
    await route.continue()
  })
  return release
}

const faceSheetApplied = () => [...document.styleSheets].some((s) => (s.href || '').includes('/fonts/home-faces.css'))
const scrimHeights = (page) => page.locator('.hx-scrim').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height * 10) / 10))

// Below 768 the sales page has its own export picture and none of these tiles.
for (const width of [768]) {
  test.describe(`home exports tiles at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } })

    test(`the scrim keeps its height when the web faces arrive`, async ({ page }) => {
      watch(page, 'a visitor scrolling to the exports section on a slow connection')
      const release = await holdFaces(page)
      await go(page, '/home')
      await page.locator('#exports').scrollIntoViewIfNeeded()
      await expect(page.locator('.hx-word').first()).toBeAttached()
      // Precondition: the faces really are absent, so this is the fallback measurement.
      expect(await page.evaluate(faceSheetApplied), 'the face stylesheet is still held back').toBe(false)
      const before = await scrimHeights(page)
      expect(before.length, 'one scrim per project tile').toBeGreaterThanOrEqual(3)

      release()
      await expect.poll(() => page.evaluate(faceSheetApplied), 'the face stylesheet lands').toBe(true)
      await page.evaluate(() => document.fonts.ready)
      const after = await scrimHeights(page)
      expect(after, 'every tile scrim is the same height before and after the faces load').toEqual(before)
    })
  })
}

test.describe('home exports wordmarks at 768px', () => {
  test.use({ viewport: { width: 768, height: 900 } })

  test('every project wordmark fits on one line inside its scrim, long names included', async ({ page }) => {
    watch(page, 'a tablet visitor reading the project tiles')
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
