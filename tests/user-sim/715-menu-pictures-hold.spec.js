// THE MENUS WITHOUT A CONNECTION OR WITHOUT MOTION, and one name per tool at every size.
//
// MUTATION: drop onError from ToolArt, or :not([data-swapping]) from the
// reduced-motion rules in menu-stage.css: the matching test goes red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const arrow = (page, name) => page.locator(`.pnav-dest-arrow[aria-label="${name} menu"]`)
const names = (scope) => scope.locator('.mx-row').evaluateAll((els) => Object.fromEntries(els.map((el) => [el.dataset.rowId, el.querySelector('.mx-nm').textContent])))

test('a tool has one name at every size, and it starts where its line starts', async ({ page }) => {
  watch(page, 'someone using two devices')
  const all = []
  for (const width of [768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await go(page, '/create/palette')
    await arrow(page, 'Tools').click()
    const panel = page.locator('#pnav-mega')
    await expect(panel).toBeVisible()
    all.push(await names(panel))
    const off = await panel.locator('.mx-row').evaluateAll((els) => els.map((el) => ({
      edge: Math.abs(el.querySelector('.mx-ln').getBoundingClientRect().left - el.querySelector('.mx-nm').getBoundingClientRect().left),
      lines: Math.round(el.querySelector('.mx-nm').getBoundingClientRect().height / parseFloat(getComputedStyle(el.querySelector('.mx-nm')).lineHeight)),
      over: el.querySelector('.mx-nm').scrollWidth - el.querySelector('.mx-nm').clientWidth,
    })))
    for (const o of off) { expect(o.edge).toBeLessThan(1); expect(o.lines, `${width}`).toBe(1); expect(o.over).toBeLessThanOrEqual(0) }
  }
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 664 })
    await go(page, '/create/palette')
    await page.locator('.pnav-tab', { hasText: 'Tools' }).click()
    const sheet = page.locator('.mx-sheet')
    await expect(sheet).toBeVisible()
    all.push(await names(sheet))
    await expect(sheet.locator('.mx-sh-foot').getByRole('link', { name: 'All tools' })).toBeVisible()
    const touching = await sheet.locator('.mx-row .mx-nm').evaluateAll((els) => {
      const box = els.map((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect() })
      return box.filter((a, i) => box.some((b, j) => i !== j && Math.abs(a.top - b.top) < 4 && b.left > a.left && b.left - a.right < 3)).length
    })
    expect(touching, `${width}: names touch`).toBe(0)
  }
  for (const set of all) expect(set).toEqual(all[0])
})

test('with reduced motion, moving between menus never shows the page without one', async ({ page }) => {
  watch(page, 'someone with reduced motion on')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/palette')
  await arrow(page, 'Tools').hover()
  await expect(page.locator('#pnav-mega[data-menu="create"]')).toBeVisible()
  await arrow(page, 'Learn').hover()
  await expect(page.locator('#pnav-mega[data-menu="learn"]')).toBeVisible()
  await expect(page.locator('#pnav-mega')).toHaveAttribute('data-swapping', 'true')
  expect(await page.locator('#pnav-mega').evaluate((el) => getComputedStyle(el).animationName)).toBe('none')
})

test('a tool picture that will not load leaves its tile in the search window', async ({ page }) => {
  watch(page, 'someone searching on a lost connection')
  await page.route(/\/tool-art\//, (route) => route.abort())
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/learn')
  await page.locator('.pnav-find').click()
  const art = page.getByRole('group', { name: 'All tools' }).locator('.cp-item-icon .tool-art')
  await expect(art.first()).toBeVisible()
  await expect(art.locator('img')).toHaveCount(0)
  const seen = await art.evaluateAll((els) => els.map((el) => ({ h: el.offsetHeight, bg: getComputedStyle(el).backgroundColor })))
  expect(seen.length).toBeGreaterThanOrEqual(14)
  for (const tile of seen) { expect(tile.h).toBeGreaterThan(20); expect(tile.bg).not.toBe('rgba(0, 0, 0, 0)') }
})

test('without a connection, the tool that needs one says so in the menu', async ({ page, context }) => {
  watch(page, 'someone choosing a tool offline')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/palette')
  await context.setOffline(true)
  await arrow(page, 'Tools').click()
  const alt = page.locator('#pnav-mega .mx-row[data-row-id="alt-text"]')
  await expect(alt).toContainText('Online only')
  await context.setOffline(false)
  await expect(alt).not.toContainText('Online only')
})

test('with text set twice as large, names stay apart on a phone', async ({ page }) => {
  watch(page, 'someone who needs large text')
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/create/palette')
  await page.locator('.pnav-tab', { hasText: 'Tools' }).click()
  await expect(page.locator('.mx-sheet')).toBeVisible()
  const over = await page.evaluate(() => {
    const names = [...document.querySelectorAll('.mx-sheet .mx-nm, .pnav-tab > span')]
    names.forEach((el) => { const s = getComputedStyle(el), size = parseFloat(s.fontSize), line = parseFloat(s.lineHeight); el.style.fontSize = `${size * 2}px`; el.style.lineHeight = `${line * 2}px` })
    return names.filter((el) => { const own = el.closest('a,button').getBoundingClientRect(); const r = document.createRange(); r.selectNodeContents(el); const t = r.getBoundingClientRect(); const clip = getComputedStyle(el).overflow === 'hidden' ? el.getBoundingClientRect() : t; return clip.right > own.right + 1 || clip.left < own.left - 1 }).map((el) => el.textContent)
  })
  expect(over, 'names that leave their own column').toEqual([])
})
