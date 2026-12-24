// THE DASHBOARD WITH TEXT AT DOUBLE SIZE: every name is whole and nothing is cut or off screen.
//
// MUTATION: in workspace.css put `white-space:nowrap` back on .ws-row small or .ws-cap small, or
// size the .ws-tools columns in rem again: the matching line goes red.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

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

test('at 320 a date holds one line', async ({ page }) => {
  watch(page, 'someone on a small phone')
  await page.setViewportSize({ width: 320, height: 640 })
  await signIn(page, { plan: 'free', projects: 3 })
  await go(page, '/projects')
  await expect(page.locator('.ws-cover')).toHaveCount(3)
  // MUTATION: show .ws-ed at this width: "ago" falls to a line of its own.
  const lines = await page.locator('.ws-cap small').first().evaluate((el) => { el.lastChild.textContent = '2 hours ago'; return el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight) })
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
