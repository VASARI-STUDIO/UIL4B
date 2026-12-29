// THE DASHBOARD WITH TEXT AT DOUBLE SIZE: every name is whole and nothing is cut or off screen.
//
// MUTATION: in workspace.css put `white-space:nowrap` back on .ws-row small or .ws-cap small, or
// size the .ws-tools columns in rem again: the matching line goes red.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { MINUTE, ago, complete, half, blank } from './fixtures/dashboard-projects.js'

test.use({ hasTouch: true, isMobile: true })

const double = (page, scope) => page.locator(scope).evaluate((root) => {
  const sizes = [root, ...root.querySelectorAll('*')].filter((el) => !el.style.fontSize).map((el) => {
    const style = getComputedStyle(el)
    return [el, parseFloat(style.fontSize), parseFloat(style.lineHeight) / parseFloat(style.fontSize)]
  })
  for (const [el, size, ratio] of sizes) { el.style.fontSize = `${size * 2}px`; if (ratio) el.style.lineHeight = ratio }
})
const faults = (page, scope) => page.locator(scope).evaluate((root) => [...root.querySelectorAll('.ws-nm, .ws-row small, .ws-cap small, .ws-btn, .ws-plan, .ws-menu-top b')].filter((el) => el.offsetWidth).flatMap((el) => {
  const range = document.createRange()
  // The words alone: a range over the element would count its inner boxes as lines too.
  const words = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  range.setStart(words.nextNode(), 0)
  while (words.nextNode());
  range.setEnd(words.currentNode, words.currentNode.length)
  const text = range.getBoundingClientRect()
  const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size
  const cut = el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible'
  const split = el.matches('.ws-tile .ws-nm') && lines > el.textContent.split(' ').length
  return cut || split || text.right > innerWidth || text.left < 0 ? [`"${el.textContent}"${cut ? ' cut' : ''}${split ? ' split' : ''} ${Math.round(text.left)} to ${Math.round(text.right)}`] : []
}))

for (const width of [320, 360, 390]) {
  test(`the dashboard, All tools and a project's menu at ${width}`, async ({ page }) => {
    watch(page, 'someone who reads with large text')
    await page.setViewportSize({ width, height: 900 })
    await signIn(page, { plan: 'free', projects: 3 })
    await go(page, '/projects')
    await expect(page.locator('.ws-cover')).toHaveCount(3)
    await double(page, '.ws')
    expect(await faults(page, '.ws')).toEqual([])
    const dates = await page.locator('.ws-cap small').evaluateAll((els) => els.map((el) => { const r = document.createRange(); r.selectNodeContents(el); return { right: r.getBoundingClientRect().right, edge: el.closest('.ws-cover').getBoundingClientRect().right } }))
    for (const date of dates) expect(date.right, 'a date stays under its own project').toBeLessThanOrEqual(date.edge)

    await page.locator('.ws-more').first().click()
    await double(page, '.ws-menu')
    expect(await faults(page, '.ws-menu')).toEqual([])
    await page.keyboard.press('Escape')

    await page.locator('.ws-go[data-all]').click()
    const all = page.getByRole('dialog', { name: 'All tools' })
    await expect(all).toBeVisible()
    await double(page, '[role="dialog"][aria-label="All tools"]')
    expect(await faults(page, '[role="dialog"][aria-label="All tools"]')).toEqual([])
  })
}

// A phone's own text size (Android) enlarges the drawn text only: em units and media queries do not see it.
// MUTATION: in useTextScale.js drop the setProperty line: every line goes red.
const LONG = 'The Extraordinarily Long Northumberland Harbour Restaurant Rebrand 2027'
for (const [width, sizes] of [[320, [115, 130, 200]], [360, [115, 130, 200]], [390, [115, 140, 150, 200]]]) {
  test(`no word is split when a phone enlarges its text, ${width}`, async ({ page }) => {
    watch(page, 'someone whose phone is set to large text')
    await page.setViewportSize({ width, height: 664 })
    await signIn(page, { plan: 'pro', projects: 14 })
    await go(page, '/projects')
    await expect(page.locator('.ws-num')).toHaveText('14')
    await page.locator('.ws-more').first().click()
    await page.getByRole('menuitem', { name: 'Rename' }).click()
    await page.locator('.ws-ren input').fill(LONG)
    await page.keyboard.press('Enter')
    await expect(page.locator('.cv-field b', { hasText: 'Harbour' })).toHaveCount(1)
    for (const size of sizes) {
      await page.evaluate((v) => { document.documentElement.style.setProperty('text-size-adjust', v, 'important') }, `${size}%`)
      await expect.poll(() => page.locator('.ws').evaluate((el) => Number(el.style.getPropertyValue('--big'))), `${size}% is measured`).toBeCloseTo(size / 100, 1)
      const split = await page.evaluate(() => [...document.querySelectorAll('.ws-tile .ws-nm, .cv-field b, .ws-cap, .ws-btn, .ws-heads')].flatMap((el) => {
        const found = []
        const words = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        while (words.nextNode()) {
          for (const word of words.currentNode.data.matchAll(/\S+/g)) {
            const range = document.createRange()
            range.setStart(words.currentNode, word.index)
            range.setEnd(words.currentNode, word.index + word[0].length)
            if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) found.push(word[0])
          }
        }
        return found
      }))
      expect(split, `${size}%`).toEqual([])
      // MUTATION: in workspace.css drop flex:1 0 auto from the heading with a count: New project covers the 14.
      const [count, button] = await Promise.all(['.ws-num', '.ws-btn[data-new]'].map((sel) => page.locator(sel).evaluate((el) => { const words = document.createRange(); words.selectNodeContents(el); const r = (el.matches('.ws-num') ? words : el).getBoundingClientRect(); return { right: r.right, bottom: r.bottom, left: r.left, top: r.top } })))
      expect(count.right <= button.left || count.bottom <= button.top, `the count is clear of New project, ${size}%`).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'no sideways scroll').toBeLessThanOrEqual(0)
    }
  })
}

test('high contrast mode keeps an edge on buttons and boxes, and a focus mark on the rename box', async ({ page }) => {
  watch(page, 'someone using a high contrast mode')
  await page.emulateMedia({ forcedColors: 'active' })
  await page.setViewportSize({ width: 390, height: 664 })
  await signIn(page, { plan: 'free', projects: [complete('p-done', 'Violet Lime', ago(10 * MINUTE)), half('p-half', 'Harbour Rebrand'), blank('p-blank', 'Gradient Studio')] })
  await go(page, '/projects')
  const edge = (sel) => page.locator(sel).first().evaluate((el) => { const s = getComputedStyle(el); return { border: `${s.borderTopWidth} ${s.borderTopStyle}`, mark: `${s.outlineWidth} ${s.outlineStyle}` } })
  // MUTATION: in workspace.css drop the forced-colors rule.
  expect((await edge('.ws-btn[data-new]')).border).toBe('1px solid')
  await page.locator('.ws-cover:has(.cv-cols) .ws-more').first().click()
  expect((await edge('.ws-menu')).border).toBe('1px solid')
  const swatches = await page.locator('.ws-menu .ws-picks i').evaluateAll((els) => els.map((el) => { const s = getComputedStyle(el); return [s.backgroundColor, s.borderTopStyle] }))
  expect(new Set(swatches.map(([colour]) => colour)).size, 'each saved colour is itself').toBeGreaterThan(1)
  expect(swatches.every(([, line]) => line === 'solid')).toBe(true)
  await page.getByRole('menuitem', { name: 'Rename' }).click()
  await expect(page.locator('.ws-ren input')).toBeFocused()
  expect(await edge('.ws-ren input')).toEqual({ border: '1px solid', mark: '2px solid' })
  await page.keyboard.press('Escape')
  await page.locator('.ws-btn[data-new]').click()
  await expect(page.locator('.ws-dialog')).toBeVisible()
  expect((await edge('.ws-dialog')).border).toBe('1px solid')
  await page.getByRole('button', { name: 'Delete a project' }).click()
  await page.locator('.ws-gone button').first().click()
  await expect(page.locator('.ov-confirm')).toBeVisible()
  expect((await edge('.ov-confirm')).border).toBe('1px solid')
  expect((await edge('.ov-dialog-field')).border).toBe('1px solid')
})

test.describe('with room for a second row of tools', () => {
  test.use({ hasTouch: false, isMobile: false })
  // MUTATION: place .ws-acts absolutely again, or fix the row at seven columns.
  for (const width of [768, 900, 1024]) {
    test(`the buttons beside the heading never cover it at ${width}`, async ({ page }) => {
      watch(page, 'someone who reads with large text on a tablet')
      await page.setViewportSize({ width, height: 900 })
      await signIn(page, { plan: 'free', projects: 3 })
      await go(page, '/projects')
      await page.locator('.ws-go[data-all]').click()
      await expect(page.locator('.ws-tools li[data-tool]')).toHaveCount(14)
      await double(page, '.ws')
      expect(await faults(page, '.ws')).toEqual([])
      const [heading, buttons, tools] = await Promise.all(['.ws h1', '.ws-acts', '.ws-tools'].map((sel) => page.locator(sel).boundingBox()))
      const apart = heading.x + heading.width <= buttons.x || heading.y + heading.height <= buttons.y
      expect(apart, 'heading and buttons are apart').toBe(true)
      expect(tools.y).toBeGreaterThanOrEqual(Math.max(heading.y + heading.height, buttons.y + buttons.height))
    })
  }
})

test('at 320 the word Edited stays and a date holds one line', async ({ page }) => {
  watch(page, 'someone on a small phone')
  await page.setViewportSize({ width: 320, height: 640 })
  await signIn(page, { plan: 'free', projects: 3 })
  await go(page, '/projects')
  await expect(page.locator('.ws-cover')).toHaveCount(3)
  await expect(page.locator('.ws-cap .ws-ed').first()).toBeVisible()
  // MUTATION: drop inline-block from .ws-when: "ago" falls to a line of its own.
  const lines = await page.locator('.ws-cap .ws-when').first().evaluate((el) => { el.textContent = '2 hours ago'; return el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight) })
  expect(Math.round(lines)).toBe(1)
})

// MUTATION: drop flex-wrap from .ov-confirm .ov-dialog-foot: Cancel is pushed out of the left side.
for (const width of [768, 1024]) {
  test(`the delete box keeps both its buttons inside at ${width}`, async ({ page }) => {
    watch(page, 'someone who reads with large text, making room for a project')
    await page.setViewportSize({ width, height: 900 })
    await signIn(page, { plan: 'free', projects: 3 })
    await go(page, '/projects')
    await page.locator('[data-new]').click()
    await page.getByRole('button', { name: 'Delete a project' }).click()
    await page.locator('.ws-gone button').first().click()
    const box = page.locator('.ov-confirm')
    await expect(box).toBeVisible()
    await double(page, '.ov-confirm')
    const out = await box.evaluate((el) => {
      const b = el.getBoundingClientRect()
      return [...el.querySelectorAll('.ov-dialog-foot button')].filter((x) => { const r = x.getBoundingClientRect(); return r.left < b.left || r.right > b.right || x.scrollWidth > x.clientWidth + 1 }).map((x) => x.textContent)
    })
    expect(out).toEqual([])
  })
}

// MUTATION: put Sort back before New project on phones: New project drops to a line of its own, on the left.
for (const width of [320, 360, 390]) {
  test(`New project stays beside the heading when there is a Sort link, ${width}`, async ({ page }) => {
    watch(page, 'someone with many projects on a phone')
    await page.setViewportSize({ width, height: 664 })
    await signIn(page, { plan: 'pro', projects: 14 })
    await go(page, '/projects')
    const at = (sel) => page.locator(sel).boundingBox()
    const [title, make, sort] = [await at('#ws-h2'), await at('[data-new]'), await at('.ws-sort')]
    expect(make.y).toBeLessThan(title.y + title.height)
    expect(Math.round(make.x + make.width)).toBeGreaterThanOrEqual(width - 17)
    expect(sort.y).toBeGreaterThanOrEqual(make.y + make.height - 8)
  })
}

// MUTATION: drop the ::placeholder rule from confirm-dialog.css: the browser's own grey is under 4.5 to 1.
for (const theme of ['light', 'dark']) {
  test(`the example name in the delete box can be read, ${theme}`, async ({ page }) => {
    watch(page, 'someone with low vision deleting a project')
    await page.emulateMedia({ colorScheme: theme })
    await signIn(page, { plan: 'free', projects: 3 })
    await go(page, '/projects')
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await page.locator('[data-new]').click()
    await page.getByRole('button', { name: 'Delete a project' }).click()
    await page.locator('.ws-gone button').first().click()
    const ratio = await page.locator('.ov-dialog-field').evaluate((el) => {
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
      const paint = (colours) => { ctx.clearRect(0, 0, 1, 1); for (const c of colours) { ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1) } return [...ctx.getImageData(0, 0, 1, 1).data] }
      const behind = []
      for (let n = el; n; n = n.parentElement) behind.unshift(getComputedStyle(n).backgroundColor)
      const lum = (c) => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
      const hint = getComputedStyle(el, '::placeholder')
      const [a, b] = [lum(paint([...behind, hint.color])), lum(paint(behind))].sort((x, y) => y - x)
      return Number(hint.opacity) < 1 ? 0 : (a + 0.05) / (b + 0.05)
    })
    expect(ratio).toBeGreaterThanOrEqual(4.5)
  })
}
