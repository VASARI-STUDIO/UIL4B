// Font Pair's two bars stay readable when a phone draws text larger.
//
// 1. At 200% the words in the Gallery / Pair / Scale switcher ran into each other and out of their pills.
// 2. "Heading" and "Body" in the bottom bar were cut off.
// 3. On a phone held sideways, the line-length message ended up under the header at the foot of the page.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const enlarge = (page, percent) => page.addStyleTag({ content: `html { -webkit-text-size-adjust: ${percent}% !important; text-size-adjust: ${percent}% !important }` })
// Our stylesheets load the same fonts again about a second in, and each load makes the page count its line again.
// That hid a page that did not count when the text or the screen changed, so from `settled` on those loads are kept quiet.
const muteFontLoads = (page) => page.addInitScript(() => document.fonts.addEventListener('loadingdone', (event) => { if (window.__fontsMuted) event.stopImmediatePropagation() }))
const settled = async (page) => {
  await expect.poll(() => page.evaluate(() => document.fonts.status === 'loaded' && [...document.fonts].some((f) => /Instrument Sans/.test(f.family) && f.status === 'loaded'))).toBe(true)
  await page.evaluate(() => { window.__fontsMuted = true })
}
// How far any word reaches outside the button it sits in, in px, with the words measured as drawn.
const spill = (buttons) => Math.max(...buttons.flatMap((button) => {
  const box = button.getBoundingClientRect()
  const walk = document.createTreeWalker(button, NodeFilter.SHOW_TEXT)
  const over = []
  while (walk.nextNode()) {
    const range = document.createRange()
    range.selectNodeContents(walk.currentNode)
    for (const r of range.getClientRects()) {
      // Hidden words, and a long family name, which ends in an ellipsis on purpose.
      if (getComputedStyle(walk.currentNode.parentElement).clipPath !== 'none' || walk.currentNode.parentElement.closest('.fam-word')) continue
      over.push(box.left - r.left, r.right - box.right, box.top - r.top - 4, r.bottom - box.bottom - 4)
    }
  }
  return over
}))

test.describe('Font Pair bars with larger text', () => {
  test.use({ hasTouch: true, isMobile: true })

  const cases = [[320, 600], [360, 640], [390, 664], [430, 740], [664, 390]].flatMap(([width, height]) => [130, 200].map((percent) => [width, height, percent, true]))
  // Before our own font arrives, or without it, the words are drawn in a wider one.
  cases.push([320, 600, 130, false], [360, 640, 130, false], [320, 600, 200, false], [360, 640, 200, false], [390, 664, 200, false], [430, 740, 200, false])
  for (const [width, height, percent, ownFont] of cases) {
    test(`at ${width}x${height} with text at ${percent}% every word stays inside its button${ownFont ? '' : ', without our font'}`, async ({ page }) => {
      watch(page, 'someone who reads with larger text')
      if (!ownFont) await page.route(/switzer/i, (route) => route.abort())
      await page.setViewportSize({ width, height })
      await go(page, '/create/font-pair')
      const word = page.locator('.ttn .ttn-ls').first()
      const before = await word.evaluate((el) => el.getBoundingClientRect().height)
      await enlarge(page, percent)
      // Positive control: the words really are drawn larger.
      await expect.poll(() => word.evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThan(before * 1.15)
      const links = page.getByRole('navigation', { name: 'Type tools' }).getByRole('link')
      await expect(links).toHaveCount(3)
      // Mutation: keep the family names and three equal columns.
      await expect.poll(() => links.evaluateAll(spill), 'switcher words outside their pill, px').toBeLessThanOrEqual(1)
      const dock = page.getByRole('group', { name: 'Pair actions' })
      for (const name of ['Heading', 'Body']) await expect(dock.getByText(name, { exact: true })).toBeVisible()
      // Mutation: keep the pills at a fixed 44px with two lines in them.
      await expect.poll(() => dock.locator('button:visible').evaluateAll(spill), 'bottom bar words outside their button, px').toBeLessThanOrEqual(1)
      // A word cut with an ellipsis is inside its button too, so the labels are measured as well.
      expect(await dock.locator('.fpr-pill-l').evaluateAll((all) => Math.max(...all.map((el) => el.scrollWidth - el.clientWidth)))).toBeLessThanOrEqual(1)
      const boxes = await dock.locator('button:visible').evaluateAll((all) => all.map((el) => el.getBoundingClientRect()).map(({ left, right, height: h }) => ({ left, right, h })))
      boxes.forEach((b, i) => {
        expect(b.h, 'touch height').toBeGreaterThanOrEqual(44)
        if (i) expect(b.left).toBeGreaterThanOrEqual(boxes[i - 1].right)
      })
      expect(boxes.at(-1).right).toBeLessThanOrEqual(width)
    })
  }

  test('at 390 with text at 200% Save is in More', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 })
    await go(page, '/create/font-pair')
    await enlarge(page, 200)
    await expect(page.locator('.fpr-dock-save')).toBeHidden()
    await page.locator('.fpr-page .tl-toolbar').getByRole('button', { name: /more/i }).click()
    await expect(page.locator('.fpr-more-save').getByRole('button').first()).toBeVisible()
  })

  test('sideways with text at 200% the line-length message shows at the foot of the page', async ({ page }) => {
    await muteFontLoads(page)
    await page.setViewportSize({ width: 664, height: 390 })
    await go(page, '/create/font-pair')
    await settled(page)
    // Mutation: take the ResizeObserver out of useLineLength in scenes.jsx, and the line is not counted again.
    await enlarge(page, 200)
    const message = page.locator('.tpv-host .ps-flag')
    await expect(message).toBeVisible()
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
    await expect.poll(() => message.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return [r.top + 2, r.bottom - 2].every((y) => el.contains(document.elementFromPoint(r.left + r.width / 2, y)))
    })).toBe(true)
  })

  test('turning the phone counts the line again', async ({ page }) => {
    await muteFontLoads(page)
    await page.setViewportSize({ width: 390, height: 664 })
    await go(page, '/create/font-pair')
    await settled(page)
    await enlarge(page, 200)
    const count = () => page.locator('.tpv-host .ps-flag').textContent().then((words) => Number(words.match(/\d+/)[0]))
    await expect(page.locator('.tpv-host .ps-flag')).toBeVisible()
    const upright = await count()
    await page.setViewportSize({ width: 568, height: 390 })
    await expect.poll(count).toBeGreaterThan(upright)
  })

  // How far any letter of the Heading and Body pills reaches past the pill's drawn, rounded edge.
  const pastTheCurve = (page) => page.evaluate(() => [...document.querySelectorAll('.fpr-dock .fpr-pill')].flatMap((pill) => {
    const box = pill.getBoundingClientRect()
    const r = Math.min(parseFloat(getComputedStyle(pill).borderTopLeftRadius), box.height / 2, box.width / 2)
    const out = []
    const words = document.createTreeWalker(pill, NodeFilter.SHOW_TEXT)
    while (words.nextNode()) {
      const range = document.createRange()
      range.selectNodeContents(words.currentNode)
      const shown = words.currentNode.parentElement.closest('.fpr-pill-l, .fpr-pill-n').getBoundingClientRect()
      for (const line of range.getClientRects()) {
        // A capital fills a little over half the height of its line.
        const mid = (line.top + line.bottom) / 2
        const cap = line.height * 0.28
        if (!line.width || mid > shown.bottom || mid < shown.top) continue
        for (const y of [mid - cap, mid + cap]) for (const x of [line.left, Math.min(line.right, shown.right)]) {
          const dx = Math.max(box.left + r - x, x - (box.right - r), 0)
          const dy = Math.max(box.top + r - y, y - (box.bottom - r), 0)
          const past = Math.hypot(dx, dy) - r
          if (dx && past > 0) out.push(`${words.currentNode.textContent.trim()} ${past.toFixed(1)}`)
        }
      }
    }
    return out
  }))
  for (const [width, height, percent] of [[360, 640, 110], [360, 640, 130], [390, 664, 130], [430, 740, 130], [360, 640, 200]]) {
    test(`at ${width}x${height} with text at ${percent}% the pills' words stay inside the rounded edge`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await go(page, '/create/font-pair')
      await enlarge(page, percent)
      // Mutation: line the pills' words up at the start again with larger text.
      await expect.poll(() => pastTheCurve(page)).toEqual([])
    })
  }
})
