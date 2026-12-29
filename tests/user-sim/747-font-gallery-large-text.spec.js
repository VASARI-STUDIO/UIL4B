// The Font Gallery with the phone's text at double size: every word reads whole, every
// control is on the screen, and nothing sits over its neighbour.
//
// MUTATION: drop `fg-page--large` from the page's class in FontGallery.jsx.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true })

const FONTS = ['Inter', 'Nunito Sans', 'Montserrat', 'Roboto Condensed', 'Lora'].map((family, popularity) => (
  { family, category: 'sans-serif', variants: [400, 700], subsets: ['latin'], popularity }
))

const doubleText = async (page) => {
  // Twice: the page answers larger text with new words (a shorter placeholder) a frame later.
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => {
      for (const el of document.querySelectorAll('body *')) el.style?.removeProperty('font-size')
      const all = [...document.querySelectorAll('body *')].filter((el) => el.style).map((el) => [el, parseFloat(getComputedStyle(el).fontSize)])
      for (const [el, size] of all) el.style.setProperty('font-size', `${size * 2}px`, 'important')
    })
    await page.waitForTimeout(300)
  }
}

// Words in `scope` that run off the screen, are cut by a box, or whose own lines overlap.
const faults = (scope) => scope.evaluate((root) => {
  const out = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const words = walk.currentNode.data.trim(), el = walk.currentNode.parentElement
    if (!words || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue
    let hidden = false, clip = null
    for (let up = el; up && up !== root.parentElement; up = up.parentElement) {
      if (up.offsetWidth <= 1) hidden = true
      if (!clip && ['hidden', 'clip'].includes(getComputedStyle(up).overflowX)) clip = up
    }
    if (hidden) continue
    const range = document.createRange()
    range.selectNodeContents(walk.currentNode)
    const rects = [...range.getClientRects()].filter((r) => r.width > 1), cs = getComputedStyle(el)
    if (rects.length > 1 && parseFloat(cs.lineHeight) < parseFloat(cs.fontSize)) out.push(`${words}: its lines overlap`)
    for (const r of rects) {
      if (r.right > innerWidth + 1 || r.left < -1) out.push(`${words} runs off the screen`)
      if (clip && r.right > clip.getBoundingClientRect().right + 2) out.push(`${words} is cut`)
    }
  }
  return [...new Set(out)]
})

const onScreen = async (page, control) => {
  const box = await control.boundingBox(), { width, height } = page.viewportSize()
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(width)
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.y + box.height).toBeLessThanOrEqual(height)
}

const LONG = 'Pneumonoultramicroscopicsilicovolcanoconiosis'
const type = async (page, words) => {
  await page.getByRole('button', { name: /^Filters/ }).first().tap()
  await page.locator('#fg-sheet-preview').fill(words)
  await page.keyboard.press('Escape')
  await expect(page.locator('.fg-card.has-label').first()).toBeVisible()
}

for (const [width, height] of [[320, 600], [360, 664], [390, 664]]) {
  test.describe(`${width}x${height}, text at double size`, () => {
    test.use({ viewport: { width, height } })

    const open = async (page) => {
      await page.route('**/api/fonts', (route) => route.fulfill({ json: { fonts: FONTS } }))
      await go(page, '/create/font-gallery')
      await expect(page.locator('.fg-card')).toHaveCount(FONTS.length)
    }

    test('font names in the list and the grid read whole', async ({ page }) => {
      watch(page, 'someone with large phone text browsing fonts')
      await open(page)
      await doubleText(page)
      await expect.poll(() => faults(page.locator('.fg-results'))).toEqual([])
      await page.locator('.tl-more-btn').tap()
      await page.locator('.tl-sheet').getByRole('button', { name: 'Grid' }).tap()
      await page.keyboard.press('Escape')
      await expect(page.locator('.fg-grid--tiles')).toBeVisible()
      await doubleText(page)
      await expect.poll(() => faults(page.locator('.fg-results'))).toEqual([])
    })

    test('typed words read whole, one very long word included, at both text sizes', async ({ page }) => {
      watch(page, 'someone trying their own words')
      await open(page)
      for (const words of ['Handgloves and wine by the river', LONG]) {
        await type(page, words)
        // A row still waiting for its font shows a short stand-in that ends in "…".
        const row = page.locator('.fg-card:has(.fg-card-name--lines)').first()
        await expect(row).toBeVisible()
        await expect.poll(() => faults(row)).toEqual([])
        // Extra lines stay inside the name's own box, so the row keeps its height.
        await expect.poll(() => page.locator('.fg-card-name--lines').evaluateAll((all) => all.filter((el) => el.offsetHeight > el.parentElement.clientHeight + 1).length)).toBe(0)
      }
      await doubleText(page)
      await expect.poll(() => faults(page.locator('.fg-results'))).toEqual([])
    })

    test('the compare bar reads whole and the compare window can be closed', async ({ page }) => {
      watch(page, 'someone with large phone text comparing fonts')
      await open(page)
      for (let i = 0; i < 3; i++) await page.locator('.fg-card-compare').nth(i).tap()
      await doubleText(page)
      const bar = page.locator('.fg-compare-tray')
      expect(await faults(bar)).toEqual([])
      const [box, tabs] = [await bar.boundingBox(), await page.locator('.pnav-tabs').boundingBox()]
      expect(box.y + box.height).toBeLessThanOrEqual(tabs.y + 1)
      expect(box.height).toBeLessThan(150)
      await expect(bar.locator('.fg-compare-tray-nm')).toHaveText('Inter +2')
      await bar.getByRole('button', { name: /^Compare/ }).tap()
      const dialog = page.locator('.fg-compare')
      await expect(dialog).toBeVisible()
      await doubleText(page)
      expect(await faults(dialog)).toEqual([])
      const close = page.locator('.fg-compare-close')
      await onScreen(page, close)
      await onScreen(page, page.locator('.fg-compare-clear'))
      await close.tap()
      await expect(dialog).toBeHidden()
      await expect(bar).toBeVisible()
    })

    test('the font window reads whole on every tab', async ({ page }) => {
      watch(page, 'someone with large phone text reading about a font')
      await open(page)
      await page.locator('.fg-card-open').nth(1).tap()
      for (const tab of ['Specimen', 'About', 'In use']) {
        await page.getByRole('tab', { name: tab }).tap()
        await doubleText(page)
        await expect.poll(() => faults(page.locator('.fgd'))).toEqual([])
      }
      const boxes = await page.getByRole('tab').evaluateAll((all) => all.map((el) => [el.scrollWidth - el.clientWidth, el.textContent]))
      expect(boxes.filter(([over]) => over > 1)).toEqual([])
      const go = page.getByRole('button', { name: 'Open in Font Pair' })
      await onScreen(page, go)
      expect(await go.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
    })
  })
}

test('at 320 the font window tabs never touch at normal text', async ({ page }) => {
  watch(page, 'someone on a small phone')
  await page.setViewportSize({ width: 320, height: 600 })
  await page.route('**/api/fonts', (route) => route.fulfill({ json: { fonts: FONTS } }))
  await go(page, '/create/font-gallery')
  await page.locator('.fg-card-open').nth(1).tap()
  const gaps = await page.getByRole('tab').evaluateAll((all) => {
    const words = all.map((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect() })
    return words.slice(1).map((r, i) => r.left - words[i].right)
  })
  for (const gap of gaps) expect(gap).toBeGreaterThan(6)
})
