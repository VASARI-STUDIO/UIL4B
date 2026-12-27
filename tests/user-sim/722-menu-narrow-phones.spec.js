// THE TOOLS SHEET ON NARROW PHONES AND WITH LARGE TEXT: nothing in it leaves the screen.
//
// MUTATION: in menu-stage.css give .mx-sh-foot `gap:24px` again in its last rule, drop its wrap,
// or drop overflow-wrap from .mx-nm: the matching test goes red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ hasTouch: true, isMobile: true })

const openSheet = async (page, width) => {
  await page.setViewportSize({ width, height: 664 })
  await go(page, '/create/palette')
  await page.locator('.pnav-tab', { hasText: 'Tools' }).click()
  await expect(page.locator('.mx-sheet .mx-row')).toHaveCount(14)
  // Measured at rest, not while it slides in.
  await page.locator('.mx-sheet').evaluate((el) => Promise.all(el.getAnimations().map((move) => move.finished)))
}
const footEdges = (page) => page.locator('.mx-sh-foot').evaluate((foot) => [...foot.children].filter((el) => el.offsetWidth).map((el) => {
  const box = el.getBoundingClientRect()
  return { text: el.textContent, left: Math.round(box.left), right: Math.round(box.right), middle: Math.round(box.top + box.height / 2) }
}))
const linesOf = (page) => page.locator('.mx-sheet .mx-nm').evaluateAll((els) => els.map((el) => {
  const range = document.createRange()
  // The name itself, without the tag beside it.
  range.selectNode(el.firstChild)
  return { text: el.firstChild.textContent, words: el.firstChild.textContent.split(' ').length, lines: new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size }
}))

for (const width of [320, 360, 375, 383, 390]) {
  test(`signed out at ${width}: the foot keeps its margin and no name breaks inside a word`, async ({ page }) => {
    watch(page, 'a visitor on a narrow phone')
    await openSheet(page, width)
    const foot = await footEdges(page)
    expect(foot.map((el) => el.text), 'the same three choices at every size').toHaveLength(3)
    for (const el of foot) {
      expect(el.left, `"${el.text}" starts inside the margin`).toBeGreaterThanOrEqual(16)
      expect(el.right, `"${el.text}" ends inside the margin`).toBeLessThanOrEqual(width - 16)
    }
    expect(new Set(foot.map((el) => el.middle)).size, 'all three share one row').toBe(1)
    for (const name of await linesOf(page)) expect(name.lines, `"${name.text}" breaks inside a word`).toBeLessThanOrEqual(name.words)
  })
}

for (const width of [320, 390]) {
  test(`text at double size at ${width}: the sheet's buttons and tabs stay on screen`, async ({ page }) => {
    watch(page, 'someone who reads with large text')
    await openSheet(page, width)
    await page.locator('.mx-sheet').evaluate((sheet) => {
      const sizes = [...sheet.querySelectorAll('*')].map((el) => [el, parseFloat(getComputedStyle(el).fontSize)])
      for (const [el, size] of sizes) { el.style.fontSize = `${size * 2}px`; el.style.lineHeight = '1.3' }
    })
    const out = await page.locator('.mx-sh-foot > *, .mx-sheet .pnav-acc-trigger, .mx-sheet .mx-row').evaluateAll((els) => els.filter((el) => el.offsetWidth).flatMap((el) => {
      const box = el.getBoundingClientRect()
      return box.left < 0 || box.right > innerWidth + 0.5 || el.scrollWidth > el.clientWidth + 1 ? [`${el.textContent} ${Math.round(box.left)} to ${Math.round(box.right)}, needs ${el.scrollWidth} of ${el.clientWidth}`] : []
    }))
    expect(out).toEqual([])
    for (const name of await linesOf(page)) expect(name.lines, `"${name.text}" breaks inside a word`).toBeLessThanOrEqual(name.words)
  })
}

const double = (page, sel) => page.locator(sel).evaluate((root) => {
  const all = [...root.querySelectorAll('*')].map((el) => { const c = getComputedStyle(el); return [el, parseFloat(c.fontSize), parseFloat(c.lineHeight)] })
  for (const [el, size, line] of all) {
    el.style.setProperty('font-size', `${size * 2}px`, 'important')
    if (line) el.style.setProperty('line-height', `${line * 2}px`, 'important')
  }
})

// MUTATION: put `hyphens:auto` back on the sheet's names.
for (const width of [360, 390]) {
  test(`text at double size at ${width}: guides break between words`, async ({ page }) => {
    watch(page, 'someone who reads with large text')
    await openSheet(page, width)
    await page.locator('.mx-sheet .pnav-acc-trigger', { hasText: 'Learn' }).click()
    await expect(page.locator('.mx-sheet .mx-row').first()).toBeVisible()
    await double(page, '.mx-sheet')
    expect(await page.locator('.mx-sheet .mx-row .mx-nm').first().evaluate((el) => getComputedStyle(el).hyphens)).toBe('manual')
    for (const name of await linesOf(page)) expect(name.lines, name.text).toBeLessThanOrEqual(name.words)
  })
}

test.describe('on a computer', () => {
  test.use({ hasTouch: false, isMobile: false, viewport: { width: 1440, height: 900 } })

  // MUTATION: give `.mx-fam h3` a fixed height again.
  for (const menu of ['Tools', 'Learn']) {
    test(`${menu} with text at double size: no heading lands on what is under it`, async ({ page }) => {
      watch(page, 'someone who reads with large text')
      await go(page, '/create/palette')
      await page.locator(`.pnav-dest-arrow[aria-label="${menu} menu"]`).click()
      await expect(page.locator('.mx-panel h3').first()).toBeVisible()
      await double(page, '.mx-panel')
      const gaps = await page.locator('.mx-panel .mx-fam').evaluateAll((fams) => fams.map((fam) => {
        const words = document.createRange()
        words.selectNodeContents(fam.querySelector('h3'))
        const next = fam.querySelector('.mx-nm')
        return next.getBoundingClientRect().top - words.getBoundingClientRect().bottom
      }))
      for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(0)
    })
  }

})
