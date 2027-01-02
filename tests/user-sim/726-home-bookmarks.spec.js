// THE BOOKMARKS SECTION FROM 768px UP, used by mouse, finger, keyboard and with reduced motion.
//
// Each test names the mutation that makes it fail.
import { test, expect } from './base.js'
import { bookmarksAt, go, homeSectionsLoaded, watch } from './helpers.js'
import { MARKS } from '../../src/components/home/bookmarkMarks.js'
import { TOOLS } from '../../src/components/home/bookmarksData.js'

/** Scrolls there and waits for the section to answer. A page still settling can move again, so it tries until it holds. */
const showing = (page, view) => expect(async () => {
  await bookmarksAt(page, view === 'app' ? 0.9 : 0)
  await expect(page.locator('#bookmarks .bm-stage')).toHaveAttribute('data-view', view, { timeout: 1200 })
}).toPass({ timeout: 15000 })
const rest = (page) => showing(page, 'names')
const scrollOn = (page) => showing(page, 'app')

async function arrive(browser, { width = 1000, height = 880, theme = 'dark', reduced = false, ...more } = {}) {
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
  await bookmarksAt(page, 0.9)
  await page.waitForTimeout(900)
  await expect(card(page)).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(list(page).getByRole('link')).toHaveCount(TOOLS.length)
  for (const t of TOOLS) await expect(list(page).getByRole('link', { name: t.name, exact: true })).toHaveAttribute('href', t.href)
  await list(page).getByRole('link', { name: TOOLS[0].name, exact: true }).focus()
  await page.keyboard.press('Tab')
  expect(await focused()).toBe(TOOLS[1].name)
  await bookmarksAt(page, 0)
  await page.waitForTimeout(300)
  expect(await focused(), 'the list went from under the keyboard').toBe(TOOLS[1].name)
  await ctx.close()
})

test('a finger lights a name, opens the app, and has room for each', async ({ browser }) => {
  const { ctx, page } = await arrive(browser, { width: 820, height: 890, hasTouch: true, isMobile: true })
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

for (const [height, held, view] of [[636, 'short', 'names'], [636, 'short', 'app']]) {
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

for (const [width, height] of [[1440, 900], [1440, 700], [1100, 900], [1440, 636], [1100, 600], [820, 1000], [820, 890]]) {
  test(`the bookmarks and the tools hold their own height until they arrive, ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    let release
    const gate = new Promise((r) => { release = r })
    await page.route(/\/assets\/HomeMove-[\w-]+\.js(\?.*)?$/, async (route) => { await gate; await route.continue() })
    await go(page, '/')
    const held = (await page.locator('.dsh-move').boundingBox()).height
    release()
    await page.locator('#bookmarks').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }))
    await expect(page.locator('#bookmarks .bm-stage')).toBeAttached({ timeout: 15000 })
    await homeSectionsLoaded(page)
    const real = await page.evaluate(() => document.querySelector('#exports').getBoundingClientRect().top - document.querySelector('#bookmarks').getBoundingClientRect().top)
    // The page only ever grows, and by little. Mutation: change the move's scroll, or a .dsh-move height, without the other.
    expect(real - held, `holds ${held}px, is ${real}px`).toBeGreaterThanOrEqual(0)
    expect(real - held, `holds ${held}px, is ${real}px`).toBeLessThanOrEqual(160)
  })
}

for (const [width, height] of [[900, 800], [1000, 880], [768, 890]]) {
  test(`a link to the section lands with the heading and every name on screen, ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await go(page, '/#bookmarks')
    await expect(page.locator('#bookmarks .bm-stage')).toBeAttached({ timeout: 15000 })
    // Mutation: drop the section's scroll-margin-top, or the shorter --drop on a short screen, or land it anywhere but where it is held.
    await expect.poll(() => page.locator('#bookmarks').evaluate((el) => {
      const header = 64
      const top = el.querySelector('.bm-h').getBoundingClientRect().top
      const held = parseFloat(getComputedStyle(el.querySelector('.bm-pin')).top)
      return top >= header && Math.abs(top - held) < 2 && el.querySelector('.bm-stage').dataset.view === 'names' && el.querySelector('.bm-stage').getBoundingClientRect().bottom <= window.innerHeight
    }), { timeout: 15000 }).toBe(true)
    // Mutation: let the page's own focus ring back onto the heading.
    await expect(page.locator('#bm-h')).toBeFocused()
    expect(await page.locator('#bm-h').evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none')
  })
}

test('Back from a tool finds the list still open', async ({ browser }) => {
  const { ctx, page } = await arrive(browser, { width: 1000, height: 880, reduced: true })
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
  const { ctx, stage } = await arrive(browser, { width: 1000, height: 880 })
  // Mutation: fade the lines later, or slower, than the names set off.
  const crossed = await stage.evaluate(async (el) => {
    const name = el.querySelector('.bm-name')
    const from = name.getBoundingClientRect().left
    let worst = 0
    for (let i = 0; i < 90 && el.dataset.view !== 'app'; i++) {
      window.scrollBy({ top: 8, behavior: 'instant' })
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
  const { ctx, page, stage } = await arrive(browser, { width: 1000, height: 880, theme: 'light' })
  await bookmarksAt(page, 0.5)
  await expect(stage).toHaveAttribute('data-view', 'going')
  // Mutation: let the lit names stand while the others go.
  const from = await stage.locator('.bm-name[data-hot]').evaluateAll((els) => els.map((el) => getComputedStyle(el).transform))
  expect(from).toHaveLength(2)
  for (const t of from) expect(t).not.toBe('none')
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
    await bookmarksAt(page, 1)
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
  const { ctx, page } = await arrive(browser, { width: 768, height: 890, reduced: true })
  await page.locator('#bookmarks .bm-name', { hasText: 'Aspect ratio calculator' }).click()
  // Mutation: let the arrow shrink, or give the name back its size.
  const [arrow, spare] = await page.locator('#bookmarks .bm-what b').evaluate((b) => [b.querySelector('svg').getBoundingClientRect().width, b.clientWidth - b.scrollWidth])
  expect(arrow).toBeGreaterThanOrEqual(19)
  expect(spare).toBeGreaterThanOrEqual(0)
  await ctx.close()
})

// ── held still ──────────────────────────────────────────────────────────────

const held = (page) => page.evaluate(() => {
  const box = document.querySelector('.bm-pin')
  const { top, bottom } = box.getBoundingClientRect()
  return { top, bottom, room: box.parentElement.offsetHeight - box.offsetHeight }
})
/** How far each name has come from where it stands, and what is on show. */
const picture = (page) => page.locator('#bookmarks .bm-stage').evaluate((el) => JSON.stringify([
  el.dataset.view,
  [...el.querySelectorAll('.bm-name')].map((n) => { const s = getComputedStyle(n); return [s.transform, s.opacity] }),
  [...el.querySelectorAll('.bm-app, .bm-win, .bm-lines')].map((n) => { const s = getComputedStyle(n); return [s.transform, s.opacity] }),
]))

for (const [width, height] of [[768, 890], [900, 800]]) {
  test(`the section is held whole and still while the names run in, ${width}x${height}`, async ({ browser }) => {
    const { ctx, page, stage } = await arrive(browser, { width, height })
    const bar = await page.locator('.pnav').evaluate((el) => el.getBoundingClientRect().bottom)
    const start = await held(page)
    expect(start.top, 'the heading is under the bar').toBeGreaterThanOrEqual(bar)
    expect(start.bottom, 'the foot is cut off').toBeLessThanOrEqual(height)
    // Mutation: drop `position: sticky`, or put `overflow: hidden` on anything above the section.
    for (const [p, view] of [[0.2, 'going'], [0.4, 'going'], [0.58, 'going'], [0.7, 'app'], [1, 'app']]) {
      await bookmarksAt(page, p)
      // The page answers a scroll on its next frame, which can come late on a busy machine. Two frames on it has,
      // so what shows belongs to this place and not the one before it.
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
      await expect(stage, `what shows at ${p}`).toHaveAttribute('data-view', view)
      expect(Math.abs((await held(page)).top - start.top), `it moved at ${p}`).toBeLessThan(1)
    }
    // And then it lets go.
    await page.evaluate(() => window.scrollBy({ top: 200, behavior: 'instant' }))
    expect((await held(page)).top).toBeLessThan(start.top - 150)
    await ctx.close()
  })
}

test('the movement belongs to the scroll: it waits when the page waits, and plays back the same way', async ({ browser }) => {
  const { ctx, page } = await arrive(browser)
  const down = []
  // Mutation: play the names on a timer once they set off.
  for (const p of [0.25, 0.45, 0.68]) {
    await bookmarksAt(page, p)
    await page.waitForTimeout(400)
    down.push(await picture(page))
    await page.waitForTimeout(500)
    expect(await picture(page), `it moved by itself at ${p}`).toBe(down.at(-1))
  }
  expect(new Set(down).size).toBe(3)
  for (const p of [0.45, 0.25]) {
    await bookmarksAt(page, p)
    await page.waitForTimeout(400)
    expect(await picture(page), `it looks different on the way back at ${p}`).toBe(down[p === 0.45 ? 1 : 0])
  }
  await ctx.close()
})

for (const [name, width, height, reduced] of [['reduced motion', 1000, 880, true], ['a window too short for it', 1280, 620, false]]) {
  test(`${name} holds nothing and adds no scroll`, async ({ browser }) => {
    const { ctx, page } = await arrive(browser, { width, height, reduced })
    // Mutation: drop a rule that sets --bm-travel to 0 in deferredSection.css.
    expect((await held(page)).room).toBe(0)
    await scrollOn(page)
    await expect(list(page).locator('a')).toHaveCount(TOOLS.length)
    await ctx.close()
  })
}

test('coming back up, the lines are the names\' own again, not the list\'s', async ({ browser }) => {
  const { ctx, page } = await arrive(browser)
  const drawn = () => page.locator('#bookmarks .bm-lines path').evaluateAll((all) => all.map((el) => el.getAttribute('d')))
  await bookmarksAt(page, 0.08)
  await page.waitForTimeout(200)
  const down = await drawn()
  expect(down).toHaveLength(MARKS.length)
  await bookmarksAt(page, 0.9)
  await expect(list(page)).toBeVisible()
  await bookmarksAt(page, 0.08)
  await page.waitForTimeout(200)
  // Mutation: keep one set of lines in HomeBookmarks.jsx and skip reading the names while they move.
  expect(await drawn()).toEqual(down)
  await ctx.close()
})

test('the app and the list are never on show together, wherever the page stops', async ({ browser }) => {
  const { ctx, page } = await arrive(browser)
  for (let p = 0.59; p < 0.64; p += 0.003) {
    await bookmarksAt(page, p)
    await page.waitForTimeout(50)
    const [app, win] = await page.locator('#bookmarks .bm-stage').evaluate((el) => ['.bm-app', '.bm-win'].map((s) => {
      const box = el.querySelector(s)
      return box && getComputedStyle(box).visibility === 'visible' ? Number(getComputedStyle(box).opacity) : 0
    }))
    // Mutation: fade the app out, or the list in, while the page is held.
    expect([app, win].sort(), `at ${p.toFixed(3)}`).toEqual([0, 1])
  }
  await ctx.close()
})

test('the app\'s link works while the names run in, and a keyboard on it brings them back', async ({ browser }) => {
  const { ctx, page, stage } = await arrive(browser)
  await bookmarksAt(page, 0.3)
  await expect(stage).toHaveAttribute('data-view', 'going')
  await page.locator('#bm-h').evaluate((el) => el.focus())
  await page.keyboard.press('Tab')
  // Mutation: make the app inert whenever the names are not standing.
  await expect(card(page)).toBeFocused()
  await expect(stage).toHaveAttribute('data-view', 'names')
  await page.keyboard.press('Shift+Tab')
  await expect(page.locator('#bookmarks .bm-name input:checked')).toBeFocused()
  await page.evaluate(() => document.activeElement.blur())
  await expect(stage).toHaveAttribute('data-view', 'going')
  const href = await card(page).getAttribute('href')
  await card(page).click()
  await expect(page).toHaveURL(new RegExp(`${href}$`))
  await ctx.close()
})

test('a tablet turned and turned back still shows the open list with its lines', async ({ browser }) => {
  const { ctx, page } = await arrive(browser, { width: 1000, height: 744 })
  await scrollOn(page)
  await page.setViewportSize({ width: 744, height: 900 })
  await expect(page.locator('#bookmarks.phb')).toBeAttached({ timeout: 15000 })
  await page.setViewportSize({ width: 1000, height: 744 })
  await expect(page.locator('#bookmarks .bm-stage')).toBeAttached({ timeout: 15000 })
  await bookmarksAt(page, 1)
  await expect(list(page)).toBeVisible()
  await expect(page.locator('#bookmarks .bm-lines path')).toHaveCount(MARKS.length)
  // Mutation: drop `drawn` from useGathered.js, and lines drawn after the list keep to their start, unseen.
  await expect(page.locator('#bookmarks .bm-lines')).toHaveCSS('opacity', '1')
  await ctx.close()
})
