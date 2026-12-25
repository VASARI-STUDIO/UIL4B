// THE BOOKMARKS SECTION FROM 768px UP, used by mouse, finger, keyboard and with reduced motion.
//
// Each test names the mutation that makes it fail.
import { test, expect } from './base.js'
import { go, homeSectionsLoaded, watch } from './helpers.js'
import { MARKS } from '../../src/components/home/bookmarkMarks.js'
import { TOOLS } from '../../src/components/home/bookmarksData.js'

/** The page scrolled until the heading's foot is this far down the window: 141 rests under the bar, 60 is gone under it. */
const headingAt = (page, y) => page.evaluate((to) => window.scrollBy({ top: document.querySelector('#bm-h').getBoundingClientRect().bottom - to, behavior: 'instant' }), y)
/** Scrolls there and waits for the section to answer. A page still settling can move again, so it tries until it holds. */
const showing = (page, view) => expect(async () => {
  await headingAt(page, view === 'app' ? 60 : 141)
  await expect(page.locator('#bookmarks .bm-stage')).toHaveAttribute('data-view', view, { timeout: 1200 })
}).toPass({ timeout: 15000 })
const rest = (page) => showing(page, 'names')
const scrollOn = (page) => showing(page, 'app')

async function arrive(browser, { width = 1440, height = 900, theme = 'dark', reduced = false, ...more } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: reduced ? 'reduce' : 'no-preference', ...more })
  await ctx.addInitScript((t) => localStorage.setItem('vs-t', t), theme)
  const page = await ctx.newPage()
  watch(page, 'a first-time visitor at the bookmarks')
  await go(page, '/')
  await homeSectionsLoaded(page)
  const stage = page.locator('#bookmarks .bm-stage')
  await rest(page)
  return { ctx, page, stage }
}
const radio = (page, title) => page.getByRole('radio', { name: new RegExp(`^${title} replaced by`) })
const label = (page, title) => page.locator('#bookmarks .bm-name', { hasText: title }).first()
const card = (page) => page.locator('#bookmarks .bm-tool')
const list = (page) => page.locator('#bookmarks .bm-win')
const toolOf = (title) => TOOLS.find((t) => t.key === MARKS.find((m) => m.title === title).key)

test('every bookmark lights the tool that does its job, and the app links to it', async ({ browser }) => {
  const { ctx, page } = await arrive(browser)
  await expect(page.locator('#bookmarks').getByRole('radio')).toHaveCount(MARKS.length)
  // Mutation: point a row of ITEMS at another tool, or leave the card's link on the first one.
  for (const m of MARKS) {
    await radio(page, m.title).check({ force: true })
    await expect(card(page)).toHaveAttribute('href', m.href)
    await expect(page.locator('#bookmarks .bm-what b')).toHaveText(m.tool)
    await expect(page.locator('#bookmarks .bm-what > span')).toContainText(m.title)
    // The other name for the same tool lights with it.
    await expect(page.locator('#bookmarks .bm-name[data-hot]')).toHaveCount(MARKS.filter((o) => o.key === m.key).length)
  }
  await ctx.close()
})

test('a mouse lights a name, and the link never changes under it', async ({ browser }) => {
  const { ctx, page } = await arrive(browser)
  // Mutation: drop onPointerEnter={take} from the app, so the show runs on under the pointer.
  await card(page).hover()
  const href = await card(page).getAttribute('href')
  await page.waitForTimeout(2200)
  await expect(card(page)).toHaveAttribute('href', href)
  await label(page, 'Icon search').hover()
  await expect(card(page)).toHaveAttribute('href', toolOf('Icon search').href)
  await card(page).click()
  await expect(page).toHaveURL(new RegExp(`${toolOf('Icon search').href}$`))
  await ctx.close()
})

test('one Tab stop for all the names, arrows to move, and nothing changes under the keyboard', async ({ browser }) => {
  const { ctx, page } = await arrive(browser)
  const focused = () => page.evaluate(() => document.activeElement.textContent || document.activeElement.parentElement.textContent)
  await page.locator('#bm-h').focus()
  await page.keyboard.press('Tab')
  await expect(radio(page, 'Palette generator')).toBeFocused()
  // Mutation: remove the :has(:focus-visible) outline, and the focused name looks like any lit one.
  await expect(label(page, 'Palette generator')).toHaveCSS('outline-style', 'solid')
  await page.keyboard.press('ArrowDown')
  await expect(radio(page, 'Brand colour palettes')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(card(page)).toHaveAttribute('href', toolOf('UI colour roles').href)
  await page.keyboard.press('Tab')
  await expect(card(page)).toBeFocused()
  // Mutation: drop the hold in useGathered.js, and the card goes from under the keyboard.
  await headingAt(page, 60)
  await page.waitForTimeout(900)
  await expect(card(page)).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(list(page).getByRole('link')).toHaveCount(TOOLS.length)
  for (const t of TOOLS) await expect(list(page).getByRole('link', { name: t.name, exact: true })).toHaveAttribute('href', t.href)
  await list(page).getByRole('link', { name: TOOLS[0].name, exact: true }).focus()
  await page.keyboard.press('Tab')
  expect(await focused()).toBe(TOOLS[1].name)
  await headingAt(page, 141)
  await page.waitForTimeout(300)
  expect(await focused(), 'the list went from under the keyboard').toBe(TOOLS[1].name)
  await ctx.close()
})

test('a finger lights a name, opens the app, and has room for each', async ({ browser }) => {
  const { ctx, page } = await arrive(browser, { width: 820, height: 1180, hasTouch: true, isMobile: true })
  await label(page, 'Emoji search').tap()
  await expect(card(page)).toHaveAttribute('href', toolOf('Emoji search').href)
  // Mutation: shorten --row under 32px.
  const rows = await page.locator('#bookmarks .bm-name').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height))
  expect(Math.min(...rows)).toBeGreaterThanOrEqual(32)
  await scrollOn(page)
  await expect(list(page).locator('a')).toHaveCount(TOOLS.length)
  await rest(page)
  await expect(radio(page, 'Emoji search')).toBeChecked()
  await ctx.close()
})

test('with reduced motion nothing plays and everything still works', async ({ browser }) => {
  const { ctx, page } = await arrive(browser, { reduced: true })
  await page.waitForTimeout(2200)
  // Mutation: drop `reduced` from the show's timer.
  await expect(card(page)).toHaveAttribute('href', TOOLS[0].href)
  await expect(page.locator('#bookmarks .bm-lines path').first(), 'the lines are drawn at once').toHaveCSS('stroke-dashoffset', '0px')
  await scrollOn(page)
  await expect(list(page).locator('a')).toHaveCount(TOOLS.length)
  expect(await page.locator('#bookmarks').evaluate((el) => el.getAnimations({ subtree: true })
    // The site's own reduced-motion rule leaves transitions a hundredth of a millisecond long, which nobody sees.
    .filter((a) => a.effect.getTiming().duration > 1).map((a) => `${a.animationName ?? a.transitionProperty} on ${a.effect.target.className}`))).toEqual([])
  await ctx.close()
})

for (const [height, held, view] of [[900, 'tall', 'names'], [900, 'tall', 'app'], [700, 'short', 'names'], [700, 'short', 'app']]) {
  test(`from 768 to 1600 nothing scrolls sideways, touches or is cut, on a ${held} window, ${view}`, async ({ browser }) => {
    test.setTimeout(120000)
    const { ctx, page, stage } = await arrive(browser, { width: 768, height, reduced: true })
    const problems = []
    // A step of 7 lands on every kind of width; the breakpoints are added by name.
    const widths = [...new Set([...Array.from({ length: 119 }, (_, i) => 768 + i * 7), 899, 900, 1023, 1024, 1199, 1200])]
    for (const width of widths) {
      await page.setViewportSize({ width, height })
      await showing(page, view)
      const found = await stage.evaluate(async (el) => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        const out = []
        const root = document.documentElement
        if (root.scrollWidth > root.clientWidth) out.push('the page scrolls sideways')
        const box = el.getBoundingClientRect()
        const mid = el.querySelector(el.dataset.view === 'app' ? '.bm-win' : '.bm-app').getBoundingClientRect()
        if (mid.top < box.top || mid.bottom > box.bottom) out.push('the app leaves its place')
        if (mid.left < box.left - 1 || mid.right > box.right + 1) out.push('the app is wider than the stage')
        for (const t of el.querySelectorAll('.bm-what b, .bm-what > span, .bm-win a')) if (t.scrollWidth > t.clientWidth + 1) out.push(`cut: ${t.textContent}`)
        if (el.dataset.view === 'names') for (const n of el.querySelectorAll('.bm-name')) {
          const r = n.getBoundingClientRect()
          // A name's box is 6px wider than its words on each side, for its focus ring.
          if (r.left < box.left - 7 || r.right > box.right + 7) out.push(`off the stage: ${n.textContent}`)
          if ((r.left < mid.left ? mid.left - r.right : r.left - mid.right) < 18) out.push(`no room for a line: ${n.textContent}`)
        }
        return out
      })
      problems.push(...found.map((f) => `${view} ${width}: ${f}`))
    }
    // Mutation: widen --app's least size by 40px, or drop the 640px window under 1200px.
    expect(problems).toEqual([])
    await ctx.close()
  })
}

for (const theme of ['dark', 'light']) {
  test(`the names read at rest, stepped back and lit, ${theme}`, async ({ browser }) => {
    const { ctx, page } = await arrive(browser, { theme, reduced: true })
    const worst = () => page.evaluate(() => {
      const cv = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
      const over = (...layers) => { cv.clearRect(0, 0, 1, 1); for (const c of layers) { cv.fillStyle = c; cv.fillRect(0, 0, 1, 1) } return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3) }
      const lum = (c) => { const [r, g, b] = c.map((v) => { const s = v / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * g + .0722 * b }
      const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05) }
      const ground = (el) => { const all = []; for (let e = el; e; e = e.parentElement) all.unshift(getComputedStyle(e).backgroundColor); return all }
      return Math.min(...[...document.querySelectorAll('#bookmarks .bm-name, #bookmarks .bm-what > span, #bookmarks .bm-row h3')].map((el) => {
        const g = ground(el)
        return ratio(over('#fff', ...g, getComputedStyle(el).color), over('#fff', ...g))
      }))
    })
    expect(await worst(), 'at rest').toBeGreaterThanOrEqual(4.5)
    await radio(page, 'Modular scale').focus()
    await page.keyboard.press('ArrowUp')
    await expect(page.locator('#bookmarks .bm-stage[data-choosing]')).toBeAttached()
    // Mutation: drop the stepped-back names to .4 of the ink.
    expect(await worst(), 'stepped back').toBeGreaterThanOrEqual(4.5)
    await page.evaluate(() => document.activeElement.blur())
    await scrollOn(page)
    await expect(list(page)).toBeVisible()
    expect(await worst(), 'opened').toBeGreaterThanOrEqual(4.5)
    await ctx.close()
  })
}

for (const [width, height] of [[1440, 900], [1440, 700], [1100, 900], [1100, 700], [820, 900], [820, 700]]) {
  test(`the bookmarks hold their own height until they arrive, ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    let release
    const gate = new Promise((r) => { release = r })
    await page.route(/\/assets\/HomeBookmarks-[\w-]+\.js(\?.*)?$/, async (route) => { await gate; await route.continue() })
    await go(page, '/')
    const held = (await page.locator('.dsh-bookmarks').boundingBox()).height
    release()
    await page.locator('#bookmarks').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }))
    await expect(page.locator('#bookmarks .bm-stage')).toBeAttached({ timeout: 15000 })
    const real = (await page.locator('#bookmarks').boundingBox()).height
    // Mutation: change --row, the heading's size or a .dsh-bookmarks height without the other.
    expect(Math.abs(real - held), `holds ${held}px, is ${real}px`).toBeLessThanOrEqual(2)
  })
}

for (const [width, height] of [[1440, 900], [1440, 700], [1200, 900], [1024, 768], [768, 1024]]) {
  test(`a link to the section lands with the heading and every name on screen, ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await go(page, '/#bookmarks')
    await expect(page.locator('#bookmarks .bm-stage')).toBeAttached({ timeout: 15000 })
    // Mutation: drop the section's scroll-margin-top, or the shorter --drop on a short screen.
    await expect.poll(() => page.locator('#bookmarks').evaluate((el) => {
      const header = 64
      const top = el.querySelector('.bm-h').getBoundingClientRect().top
      return top >= header && top < header + 60 && el.querySelector('.bm-stage').dataset.view === 'names' && el.querySelector('.bm-stage').getBoundingClientRect().bottom <= window.innerHeight
    }), { timeout: 15000 }).toBe(true)
    // Mutation: let the page's own focus ring back onto the heading.
    await expect(page.locator('#bm-h')).toBeFocused()
    expect(await page.locator('#bm-h').evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none')
  })
}

test('Back from a tool finds the list still open', async ({ browser }) => {
  const { ctx, page } = await arrive(browser, { width: 1280, height: 900, reduced: true })
  await scrollOn(page)
  await page.locator('#bookmarks .bm-win').getByRole('link', { name: 'Tint', exact: true }).click()
  await expect(page).toHaveURL(/\/create\//)
  await page.goBack()
  await expect(page.locator('#bookmarks .bm-win a')).toHaveCount(TOOLS.length, { timeout: 15000 })
  await rest(page)
  await expect(list(page)).toHaveCount(0)
  await ctx.close()
})

test('no line lies across a name on its way into the app', async ({ browser }) => {
  const { ctx, stage } = await arrive(browser, { width: 1280, height: 900 })
  // Mutation: fade the lines later, or slower, than the names set off.
  const crossed = await stage.evaluate(async (el) => {
    const name = el.querySelector('.bm-name')
    const from = name.getBoundingClientRect().left
    window.scrollBy({ top: document.querySelector('#bm-h').getBoundingClientRect().bottom - 60, behavior: 'instant' })
    let worst = 0
    for (let i = 0; i < 60 && el.dataset.view !== 'app'; i++) {
      await new Promise((r) => requestAnimationFrame(r))
      if (el.dataset.view === 'going' && Math.abs(name.getBoundingClientRect().left - from) > 20) worst = Math.max(worst, Number(getComputedStyle(el.querySelector('.bm-lines')).opacity))
    }
    return worst
  })
  expect(crossed).toBeLessThan(0.05)
  await ctx.close()
})

test('with forced colours the lit names are underlined and the pictures keep their colours', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' })
  await go(page, '/#bookmarks')
  await expect(page.locator('#bookmarks .bm-name[data-hot]').first()).toBeAttached({ timeout: 15000 })
  // Mutation: drop the forced-colors block.
  expect(await page.locator('#bookmarks').evaluate((el) => [
    [...el.querySelectorAll('.bm-name')].filter((n) => getComputedStyle(n).textDecorationLine === 'underline').length,
    getComputedStyle(el.querySelector('.bm-art')).forcedColorAdjust,
  ])).toEqual([2, 'none'])
})

test('in light, the lit names run into the app with the rest', async ({ browser }) => {
  const { ctx, stage } = await arrive(browser, { width: 1280, height: 900, theme: 'light' })
  const seconds = await stage.evaluate(async (el) => {
    const lit = el.querySelector('.bm-name[data-hot]')
    window.scrollBy({ top: document.querySelector('#bm-h').getBoundingClientRect().bottom - 60, behavior: 'instant' })
    for (let i = 0; i < 60 && el.dataset.view !== 'going'; i++) await new Promise((r) => requestAnimationFrame(r))
    return [el.dataset.view, parseFloat(getComputedStyle(lit).transitionDuration)]
  })
  // Mutation: let the lit name's own `transition: none` win again.
  expect(seconds).toEqual(['going', 0.4])
  await ctx.close()
})

test('a very short window has its lines on arrival', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 432 })
  await go(page, '/#bookmarks')
  // Mutation: drop the max-height: 499px rule.
  await expect(page.locator('#bookmarks .bm-lines path').first()).toHaveCSS('stroke-dashoffset', '0px', { timeout: 15000 })
})

for (const [width, height] of [[844, 390], [900, 500]]) {
  test(`at ${width}x${height} every name can be read and pressed, and the tool list stands below them`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await go(page, '/#bookmarks')
    const names = page.locator('#bookmarks .bm-name')
    await expect(names).toHaveCount(MARKS.length, { timeout: 15000 })
    // Mutation: lower SHORT in HomeBookmarks.jsx, and the last names run into the app before they are on screen.
    for (const k of [0, 13, MARKS.length - 1]) {
      await names.nth(k).click()
      await expect(names.nth(k)).toHaveAttribute('data-hot', 'true')
    }
    await headingAt(page, -40)
    await page.waitForTimeout(900)
    await expect(page.locator('#bookmarks .bm-stage')).toHaveAttribute('data-view', 'names')
    await expect(list(page).getByRole('link')).toHaveCount(TOOLS.length)
    const foot = (await page.locator('#bookmarks .bm-stage').boundingBox())
    expect((await list(page).boundingBox()).y).toBeGreaterThanOrEqual(foot.y + foot.height)
  })
}

test('in the shortest window that swaps, the list opens clear of the header', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 600 })
  await go(page, '/#bookmarks')
  await expect(page.locator('#bookmarks .bm-stage')).toBeAttached({ timeout: 15000 })
  await scrollOn(page)
  await expect(list(page)).toBeVisible()
  // Mutation: raise UNDER_BAR in useGathered.js until the list opens under the bar.
  expect((await list(page).boundingBox()).y).toBeGreaterThanOrEqual((await page.locator('.pnav').boundingBox()).height)
})

test('the section has no buttons, and its show ends by itself within five seconds', async ({ browser }) => {
  const { ctx, page } = await arrive(browser)
  // Mutation: put a button back, or add a fourth tool to SHOW.
  await expect(page.locator('#bookmarks button')).toHaveCount(0)
  await page.waitForTimeout(5000)
  const shown = await card(page).getAttribute('href')
  expect(shown).not.toBe(TOOLS[0].href)
  await page.waitForTimeout(2200)
  await expect(card(page)).toHaveAttribute('href', shown)
  await ctx.close()
})

test('at 768 the longest tool name keeps its whole arrow', async ({ browser }) => {
  const { ctx, page } = await arrive(browser, { width: 768, height: 1024, reduced: true })
  await page.locator('#bookmarks .bm-name', { hasText: 'Aspect ratio calculator' }).click()
  // Mutation: let the arrow shrink, or give the name back its size.
  const [arrow, spare] = await page.locator('#bookmarks .bm-what b').evaluate((b) => [b.querySelector('svg').getBoundingClientRect().width, b.clientWidth - b.scrollWidth])
  expect(arrow).toBeGreaterThanOrEqual(19)
  expect(spare).toBeGreaterThanOrEqual(0)
  await ctx.close()
})
