// THE TOOLS SHEET ON NARROW PHONES AND WITH LARGE TEXT: nothing in it leaves the screen.
//
// MUTATION: in menu-stage.css give .mx-sh-foot `gap:24px` again in its last rule, drop its wrap,
// or drop the 360 to 379 padding on .mx-tool: the matching test goes red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ hasTouch: true, isMobile: true })

const openSheet = async (page, width) => {
  await page.setViewportSize({ width, height: 664 })
  await go(page, '/create/palette')
  await page.locator('.pnav-tab', { hasText: 'Tools' }).click()
  await expect(page.locator('.mx-sheet .mx-tool')).toHaveCount(14)
  // Measured at rest, not while it slides in.
  await page.locator('.mx-sheet').evaluate((el) => Promise.all(el.getAnimations().map((move) => move.finished)))
}
const footEdges = (page) => page.locator('.mx-sh-foot').evaluate((foot) => [...foot.children].filter((el) => el.offsetWidth).map((el) => {
  const box = el.getBoundingClientRect()
  return { text: el.textContent, left: Math.round(box.left), right: Math.round(box.right), middle: Math.round(box.top + box.height / 2) }
}))
const linesOf = (page) => page.locator('.mx-sheet .mx-nm').evaluateAll((els) => els.map((el) => {
  const range = document.createRange()
  range.selectNodeContents(el)
  return { text: el.textContent, words: el.textContent.split(' ').length, lines: new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size }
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
    const out = await page.locator('.mx-sh-foot > *, .mx-sheet .pnav-acc-trigger, .mx-sheet .mx-tool').evaluateAll((els) => els.filter((el) => el.offsetWidth).flatMap((el) => {
      const box = el.getBoundingClientRect()
      return box.left < 0 || box.right > innerWidth + 0.5 || el.scrollWidth > el.clientWidth + 1 ? [`${el.textContent} ${Math.round(box.left)} to ${Math.round(box.right)}, needs ${el.scrollWidth} of ${el.clientWidth}`] : []
    }))
    expect(out).toEqual([])
    for (const name of await linesOf(page)) expect(name.lines, `"${name.text}" breaks inside a word`).toBeLessThanOrEqual(name.words)
  })
}

test('a search suggestion and the row below it use one name', async ({ page }) => {
  watch(page, 'someone opening search')
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/create/palette')
  await page.locator('.pnav-find').first().click()
  const chip = page.locator('.cp-try-btn', { hasText: 'Contrast' })
  await expect(chip).toHaveText('Contrast')
  await chip.click()
  await expect(page.locator('.cp-input')).toHaveValue('Contrast Checker')
  await expect(page.locator('.cp-item-label').first()).toHaveText('Contrast')
})

const double = (page, sel) => page.locator(sel).evaluate((root) => {
  const all = [...root.querySelectorAll('*')].map((el) => { const c = getComputedStyle(el); return [el, parseFloat(c.fontSize), parseFloat(c.lineHeight)] })
  for (const [el, size, line] of all) {
    el.style.setProperty('font-size', `${size * 2}px`, 'important')
    if (line) el.style.setProperty('line-height', `${line * 2}px`, 'important')
  }
})

// MUTATION: in menu-stage.css take the h3's 2px padding out of the 360 to 379 rule.
for (const width of [320, 360, 390]) {
  test(`at ${width} each heading starts where the pictures under it start`, async ({ page }) => {
    watch(page, 'a visitor scanning the tools on a phone')
    await openSheet(page, width)
    const steps = await page.locator('.mx-sheet .mx-fam').evaluateAll((fams) => fams.map((fam) => {
      const words = document.createRange()
      words.selectNodeContents(fam.querySelector('h3'))
      return Math.abs(words.getBoundingClientRect().left - fam.querySelector('.mx-pic').getBoundingClientRect().left)
    }))
    for (const step of steps) expect(step).toBeLessThanOrEqual(1)
  })
}

// MUTATION: drop `min-width` from the group in the create shelf, or put `hyphens:auto` back on the Learn rows.
for (const width of [360, 390]) {
  test(`text at double size at ${width}: every picture is one size and guides break between words`, async ({ page }) => {
    watch(page, 'someone who reads with large text')
    await openSheet(page, width)
    await double(page, '.mx-sheet')
    const sizes = await page.locator('.mx-sheet .mx-pic').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().width)))
    expect(Math.max(...sizes) - Math.min(...sizes), sizes.join(', ')).toBeLessThanOrEqual(2)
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
        const next = fam.querySelector('.mx-pic, .mx-nm')
        return next.getBoundingClientRect().top - words.getBoundingClientRect().bottom
      }))
      for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(0)
    })
  }

  // MUTATION: make `grid` in PillNav.jsx true for the tools alone.
  test('Discover is a row of pictures, so Left and Right step along it and Down leaves the row', async ({ page }) => {
    watch(page, 'someone using the keyboard')
    await go(page, '/create/palette')
    await page.locator('.pnav-dest-arrow[aria-label="Discover menu"]').press('ArrowDown')
    const pics = page.locator('.mx-panel .mx-tool')
    await expect(pics.first()).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(pics.nth(1)).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(pics.first()).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('.mx-panel .mx-side :focus')).toHaveCount(1)
  })
})
