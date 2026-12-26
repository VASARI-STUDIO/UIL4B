// THE PICTURE MENUS WHEN PICTURES ARE MISSING, and one name and one edge per tool.
//
// MUTATION: drop onError from ToolArt, the tile from .mx-pic, or :not([data-swapping]) from the
// reduced-motion rules in menu-stage.css: the matching test goes red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { isHeldRoute } from '../../src/data/legacyRoutes.js'

// Pictures in the Discover menu: its libraries and Community.
const IN_DISCOVER = isHeldRoute('/discover/buttons') ? 5 : 6

const arrow = (page, name) => page.locator(`.pnav-dest-arrow[aria-label="${name} menu"]`)
const names = (scope) => scope.locator('.mx-tool').evaluateAll((els) => Object.fromEntries(els.map((el) => [el.dataset.rowId, el.querySelector('.mx-nm').textContent])))

test('a picture that will not load leaves its tile, and comes back on reconnecting', async ({ page, context }) => {
  watch(page, 'someone who lost their connection')
  await page.setViewportSize({ width: 1440, height: 900 })
  let down = true
  await page.route(/\/tool-art\//, (route) => (down ? route.abort() : route.continue()))
  await go(page, '/create/palette')
  await arrow(page, 'Tools').click()
  const tiles = page.locator('#pnav-mega .mx-pic')
  await expect(tiles).toHaveCount(14)
  await expect(page.locator('#pnav-mega .tool-art img')).toHaveCount(0)
  await expect(page.locator('#pnav-mega .tool-art > svg'), 'each tool shows its line icon instead').toHaveCount(14)
  const seen = await tiles.evaluateAll((els) => els.map((el) => ({ h: el.offsetHeight, bg: getComputedStyle(el).backgroundColor })))
  for (const tile of seen) { expect(tile.h).toBeGreaterThan(60); expect(tile.bg).not.toBe('rgba(0, 0, 0, 0)') }
  await context.setOffline(true)
  down = false
  await context.setOffline(false)
  await expect.poll(() => page.locator('#pnav-mega .tool-art img').evaluateAll((els) => els.filter((el) => el.naturalWidth > 0).length)).toBe(14)
})

test('a tool has one name at every size, and it lines up with its picture', async ({ page }) => {
  watch(page, 'someone using two devices')
  const all = []
  for (const width of [768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await go(page, '/create/palette')
    await arrow(page, 'Tools').click()
    const panel = page.locator('#pnav-mega')
    await expect(panel).toBeVisible()
    all.push(await names(panel))
    const off = await panel.locator('.mx-tool').evaluateAll((els) => els.map((el) => ({
      edge: Math.abs(el.querySelector('.mx-pic').getBoundingClientRect().left - el.querySelector('.mx-nm').getBoundingClientRect().left),
      lines: Math.round(el.querySelector('.mx-nm').getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)),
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
    const touching = await sheet.locator('.mx-tool .mx-nm').evaluateAll((els) => {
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

test('Discover reaches the panel\'s edge, and search uses the menu\'s tool names', async ({ page }) => {
  watch(page, 'a designer looking for one tool in two places')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/learn')
  await arrow(page, 'Discover').click()
  const last = page.locator('#pnav-mega .mx-pic').last()
  const right = async (el) => { const b = await el.boundingBox(); return b.x + b.width }
  await expect(last).toBeVisible()
  const all = page.locator('#pnav-mega .mx-side .mx-foot-link')
  expect(Math.abs(await right(last) - await all.evaluate((el) => el.getBoundingClientRect().right - parseFloat(getComputedStyle(el).paddingRight)))).toBeLessThanOrEqual(4)
  await arrow(page, 'Tools').click()
  await expect(page.locator('#pnav-mega[data-menu="create"]')).toBeVisible()
  const menu = await page.locator('#pnav-mega .mx-nm').allTextContents()
  await page.keyboard.press('Escape')
  await page.locator('.pnav-find').click()
  await expect(page.getByRole('combobox')).toBeFocused()
  const search = await page.getByRole('group', { name: 'All tools' }).locator('.cp-item-label').allTextContents()
  for (const name of menu) expect(search, `the menu's name for ${name}`).toContain(name)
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
  const alt = page.locator('#pnav-mega .mx-tool[data-row-id="alt-text"]')
  await expect(alt).toContainText('Online only')
  await context.setOffline(false)
  await expect(alt).not.toContainText('Online only')
})

test('the menus keep one picture size and one edge', async ({ page }) => {
  watch(page, 'someone comparing the menus')
  for (const width of [768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await go(page, '/learn')
    const size = {}
    for (const name of ['Tools', 'Discover']) {
      await arrow(page, name).click()
      const panel = page.locator(`#pnav-mega[data-menu="${name === 'Tools' ? 'create' : 'discover'}"]`)
      await expect(panel).toBeVisible()
      const at = await panel.evaluate((el) => {
        const pics = [...el.querySelectorAll('.mx-pic')].map((p) => p.getBoundingClientRect())
        const names = [...el.querySelectorAll('.mx-tool .mx-nm')].map((n) => n.getBoundingClientRect().height / parseFloat(getComputedStyle(n).lineHeight))
        return { w: pics[0].width, right: Math.max(...pics.map((p) => p.right)), left: Math.min(...pics.map((p) => p.left)), arrow: el.querySelector('.mx-arr').getBoundingClientRect().right, kit: el.querySelector('.mx-promo-cta')?.getBoundingClientRect().left, lines: Math.max(...names) }
      })
      size[name] = at.w
      expect(Math.abs(at.right - at.arrow), `${name} at ${width}: arrow`).toBeLessThanOrEqual(1)
      if (at.kit) expect(Math.abs(at.left - at.kit), `${name} at ${width}: button`).toBeLessThanOrEqual(1)
      expect(Math.round(at.lines), `${name} at ${width}: a name wraps`).toBe(1)
    }
    // 1.4 with six to a row. Fewer share the same row, so each is wider in proportion.
    expect(size.Discover / size.Tools, `${width}`).toBeLessThan(1.4 * 6 / IN_DISCOVER)
  }
})

test('the menus are whole when first opened after the connection drops', async ({ page, context }) => {
  watch(page, 'someone who lost their connection before opening a menu')
  await page.setViewportSize({ width: 1440, height: 900 })
  const asked = new Set()
  page.on('requestfinished', (r) => { if (/tool-art\/.*-rest\.webp/.test(r.url())) asked.add(r.url()) })
  await go(page, '/learn')
  await expect.poll(() => asked.size, { timeout: 15_000 }).toBeGreaterThanOrEqual(12 + IN_DISCOVER)
  await context.setOffline(true)
  await arrow(page, 'Tools').click()
  await expect.poll(() => page.locator('#pnav-mega .tool-art img').evaluateAll((els) => els.filter((el) => el.naturalWidth > 0).length)).toBe(14)
  await expect(page.locator('.offline-banner')).toContainText('Tools you’ve already opened keep working.')
  await context.setOffline(false)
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
