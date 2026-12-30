// THE SMALL PICTURE OF EACH TOOL: on the dashboard, in its phone list and in search.
//
// MUTATIONS: drop one entry from PICTURES in ToolArt.jsx: "every tool has its own picture" fails.
// Drop one `.ta-more{display:none}` or widen a compact size in tool-art.css: "nothing in a picture is cut off" fails.
// Stretch LINE in ToolArt.jsx back to 22 and 82: "nothing in a picture is cut off" fails at 700.
// Drop `!important` from a font size in tool-art.css: "words in a picture keep their size" fails.
// Draw anything inside a Tint step in ToolArt.jsx: "the Tint picture is plain steps" fails.
// Drop the `max-height:95px` rule in tool-art.css: "nothing in a picture is cut off" fails at 1200.
// Drop the short window's cover height in home-move.css: "the homepage's dashboard" fails at 1366 x 657.
// Give Community the kit's cover page (p01) again in ToolArt.jsx: "has no words to cut" fails.
// Drop the doubled class from `.tool-art.tool-art .ta-fill svg`: "a picture fills its place in search" fails.
import { test, expect } from './base.js'
import { go, homeSectionsLoaded, watch } from './helpers.js'

const all = (page) => page.locator('.ws-go[data-all]')
const arts = (scope) => scope.locator('.tool-art').evaluateAll((els) => els.map((el) => {
  const box = el.getBoundingClientRect()
  const seen = (e) => { const s = getComputedStyle(e); return s.display !== 'none' && parseFloat(s.fontSize) > 0 && e.getClientRects().length > 0 }
  const words = []
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    if (!walk.currentNode.textContent.trim() || !seen(walk.currentNode.parentElement)) continue
    const range = document.createRange(); range.selectNodeContents(walk.currentNode)
    // `clear`: from the letters, not their line's box, to the tile's top or bottom, in the tile's own size.
    for (const r of range.getClientRects()) words.push({ text: walk.currentNode.textContent, over: Math.max(box.left - r.left, r.right - box.right), clear: Math.min(r.top - box.top, box.bottom - r.bottom) * el.offsetWidth / box.width + (r.height * el.offsetWidth / box.width - parseFloat(getComputedStyle(walk.currentNode.parentElement).fontSize) * 0.75) / 2 })
  }
  for (const dot of el.querySelectorAll('circle')) { const r = dot.getBoundingClientRect(); words.push({ text: 'a handle', over: Math.max(box.left - r.left, r.right - box.right, box.top - r.top, r.bottom - box.bottom) }) }
  const fill = el.querySelector('.ta-fill svg')?.getBoundingClientRect()
  return { id: el.dataset.art, drawn: Boolean(el.querySelector(':scope > span')), w: Math.round(box.width), h: Math.round(box.height), tight: words.filter((w) => w.clear < 6).map((w) => `${w.text} ${w.clear.toFixed(1)}`), cut: words.filter((w) => w.over > -2), says: [...new Set(words.map((w) => w.text.trim()))].join(' '), sizes: words.filter((w) => w.text === 'Build').length, short: fill ? Math.round(box.width - fill.width) : 0 }
}))

for (const width of [320, 390, 414, 700, 768, 1024, 1200, 1440]) {
  test(`at ${width} every tool has its own picture, and nothing in a picture is cut off`, async ({ page }) => {
    watch(page, 'someone looking for a tool')
    const old = []
    page.on('request', (r) => { if (r.url().includes('/tool-art/')) old.push(r.url()) })
    await page.setViewportSize({ width, height: 800 })
    await go(page, '/projects')
    const first = await arts(page.locator('.ws-tools'))
    expect(first.at(-1).id).toBe('all')
    await all(page).click()
    const scope = width < 768 ? page.getByRole('dialog', { name: 'All tools' }) : page.locator('.ws-tools')
    await expect(scope.locator('.tool-art')).toHaveCount(14)
    await page.evaluate(() => document.fonts.ready)
    for (const art of [...first, ...await arts(scope)]) {
      expect(art.drawn, `${art.id} has a picture`).toBe(true)
      expect(art.cut, `${art.id} at ${art.w} x ${art.h}`).toEqual([])
      if (['contrast', 'font-pair'].includes(art.id)) expect(art.tight, `${art.id} at ${art.w} x ${art.h} has words against its edge`).toEqual([])
    }
    expect(old).toEqual([])
  })
}

for (const [width, open] of [[390, (page) => page.locator('.pnav-find').click()], [1440, (page) => page.keyboard.press('Control+k')]]) {
  test(`a picture fills its place in search at ${width}`, async ({ page }) => {
    watch(page, 'someone searching for a tool')
    await page.setViewportSize({ width, height: 664 })
    await go(page, '/projects')
    await open(page)
    const list = page.getByRole('group', { name: 'All tools' })
    await expect(list.locator('.tool-art').first()).toBeVisible()
    const seen = await arts(list)
    expect(seen.length).toBeGreaterThanOrEqual(14)
    for (const art of seen) {
      expect(art.drawn, `${art.id} has a picture`).toBe(true)
      expect([art.w, art.h], art.id).toEqual([60, 40])
      expect(art.short, `${art.id} leaves bare tile`).toBe(0)
      expect(art.cut, art.id).toEqual([])
    }
    // Even this small, a picture still says which tool it is.
    const of = (id) => seen.find((art) => art.id === id)
    expect(of('type-scale').sizes).toBe(2)
    expect(of('file-converter').says).toContain('WebP')
    expect(of('alt-text').says).toContain('Alt')
  })
}

test('in search the Community picture is a page with no words to cut', async ({ page }) => {
  watch(page, 'someone searching for shared kits')
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/projects')
  await page.locator('.pnav-find').click()
  await expect(page.locator('.tool-art[data-art="inspiration"] img')).toHaveAttribute('src', /uil4b-foundry\/p23-/)
})

test('with every text size doubled, words in a picture keep their size and the tool names grow', async ({ page }) => {
  watch(page, 'someone who reads with larger text')
  await page.setViewportSize({ width: 360, height: 664 })
  await go(page, '/projects')
  await all(page).click()
  const sheet = page.getByRole('dialog', { name: 'All tools' })
  await expect(sheet.locator('.tool-art')).toHaveCount(14)
  const sizes = () => sheet.evaluate((el) => ({ art: [...el.querySelectorAll('.tool-art *')].map((e) => getComputedStyle(e).fontSize), name: parseFloat(getComputedStyle(el.querySelector('.ws-nm')).fontSize) }))
  const before = await sizes()
  await sheet.evaluate((el) => { const all = [...el.querySelectorAll('*')]; const was = all.map((e) => parseFloat(getComputedStyle(e).fontSize)); all.forEach((e, i) => { e.style.fontSize = `${was[i] * 2}px` }) })
  const after = await sizes()
  expect(after.name).toBeCloseTo(before.name * 2, 1)
  for (const art of await arts(sheet)) expect(art.cut, `${art.id} at ${art.w} x ${art.h}`).toEqual([])
  // Only the pieces with their own size: a bare wrapper has no words of its own.
  expect(await sheet.locator('.ta-pair b, .ta-ratio b, .ta-scale b, .ta-tag').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)).every((n) => n <= 24))).toBe(true)
})

for (const width of [360, 390, 414]) {
  test(`with every text size doubled, the pictures on the page are whole at ${width}`, async ({ page }) => {
    watch(page, 'someone who reads with larger text')
    await page.setViewportSize({ width, height: 664 })
    await go(page, '/projects')
    const tools = page.locator('.ws-tools')
    await expect(tools.locator('.tool-art').first()).toBeVisible()
    await page.evaluate(() => { const all = [...document.querySelectorAll('body *')]; const was = all.map((e) => parseFloat(getComputedStyle(e).fontSize)); all.forEach((e, i) => { e.style.fontSize = `${was[i] * 2}px` }) })
    await page.waitForTimeout(400)
    for (const art of await arts(tools)) expect(art.cut, `${art.id} at ${art.w} x ${art.h}`).toEqual([])
  })
}

test('a picture is still: pointing at a tool moves nothing inside its tile', async ({ page }) => {
  watch(page, 'someone moving across the tools')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/projects')
  const tile = page.locator('.ws-tile[data-tool="contrast"]')
  await tile.hover()
  await page.waitForTimeout(400)
  expect(await tile.locator('.tool-art').evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0)
})

for (const [width, height] of [[768, 1024], [1023, 900], [1024, 768], [1199, 900], [1200, 800], [1280, 640], [1366, 657], [1440, 900]]) {
  test(`the homepage's dashboard shows the same pictures at ${width} x ${height}, whole and at their full size`, async ({ page }) => {
    watch(page, 'a first visitor scrolling down')
    const old = []
    page.on('request', (r) => { if (r.url().includes('/tool-art/')) old.push(r.url()) })
    await page.setViewportSize({ width, height })
    await go(page, '/')
    await homeSectionsLoaded(page)
    await page.locator('.mv-track').evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(el.firstElementChild).top) + 370, behavior: 'instant' }))
    await expect(page.locator('.mv-dash')).toHaveCSS('opacity', '1')
    await expect.poll(() => page.locator('.mv-dash').evaluate((el) => el.getBoundingClientRect().width / el.offsetWidth)).toBeCloseTo(1, 1)
    await page.evaluate(() => document.fonts.ready)
    const tiles = page.locator('.mv-tiles')
    await expect(tiles.locator('.tool-art')).toHaveCount(7)
    for (const art of await arts(tiles)) {
      expect(art.drawn, `${art.id} has a picture`).toBe(true)
      expect(art.cut, `${art.id} at ${art.w} x ${art.h}`).toEqual([])
    }
    // The box round the picked icon stands clear of the icons beside it. Mutation: drop its width in home-move.css.
    const clear = await tiles.locator('.ta-grid').evaluate((el) => {
      const [before, box, after] = [...el.querySelectorAll('i')].slice(0, 3).map((i) => (i.hasAttribute('data-on') ? i : i.querySelector('svg')).getBoundingClientRect())
      return Math.min(box.left - before.right, after.left - box.right)
    })
    expect(clear).toBeGreaterThan(4.4)
    // A picture says the same at every width. Mutation: drop the short words in home-move.css: fails at 1023 and 1199.
    expect(await tiles.locator('.ta-ratio, .ta-pair, .ta-tag').evaluateAll((els) => els.map((el) => el.innerText.replace(/\s+/g, ' ').trim()))).toEqual(['5.2:1 Easy to read', 'Bread Open at seven', expect.stringMatching(/^WebP \d+ KB$/)])
    // Every name stays on one line.
    const tall = await tiles.locator('a').evaluateAll((els) => els.map((el) => Math.round(el.offsetHeight - el.querySelector('.mv-pic').offsetHeight)))
    expect(new Set(tall)).toEqual(new Set([28]))
    expect(old).toEqual([])
  })
}

test('the Tint picture is plain steps, with nothing drawn across them', async ({ page }) => {
  watch(page, 'someone looking for a tool')
  await page.setViewportSize({ width: 1440, height: 800 })
  await go(page, '/projects')
  await all(page).click()
  const steps = page.locator('.ws-tools .tool-art[data-art=tint] i')
  await expect(steps).toHaveCount(11)
  expect(await steps.locator('*').count()).toBe(0)
})
