import { test, expect } from './base.js'
import { go, watch, homeSectionsLoaded, toTry, openTryTool } from './helpers.js'

// The homepage's one screen (src/components/home/move): the bookmarks run into it, it grows into the
// dashboard, moves aside and opens the tools. One element from start to end, played by the page's scroll.

const SIZES = [[1440, 900], [1366, 657], [1024, 768], [2560, 1300], [768, 1024]]
const NAMES = ['Palette', 'Icon Library', 'Font Gallery', 'File Converter']

async function arrive(browser, { width = 1440, height = 900, reduced = false, url = '/', hasTouch = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch, reducedMotion: reduced ? 'reduce' : 'no-preference' })
  const page = await ctx.newPage()
  watch(page, 'a first-time visitor scrolling the homepage')
  await go(page, url)
  // A key press is a visitor taking over, which cancels an arriving link's landing.
  if (url.includes('#')) await expect(page.locator('#exports-h')).toBeAttached({ timeout: 20000 })
  else await homeSectionsLoaded(page)
  return { ctx, page }
}

/** Walks the whole held scroll in steps and reads the screen at each. */
const walk = (page, steps = 60) => page.evaluate(async (n) => {
  const track = document.querySelector('.mv-track')
  const pin = document.querySelector('.mv-pin')
  const screen = document.querySelector('.mv-screen')
  screen.dataset.same = 'yes'
  const from = track.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(pin).top)
  const run = track.offsetHeight - pin.offsetHeight
  const out = []
  for (let i = 0; i <= n; i++) {
    scrollTo({ top: from + (run * i) / n, behavior: 'instant' })
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    // Every fourth stop waits for the change under way to finish; the others look at it part-way.
    const where = () => [...document.querySelectorAll('.mv-screen, .mv-tool')].map((el) => el.style.cssText).join()
    for (let still = 0, was = where(), t = 0; i % 4 === 0 && still < 4 && t < 240; t++) {
      await new Promise((r) => requestAnimationFrame(r))
      still = where() === was ? still + 1 : 0
      was = where()
    }
    const now = document.querySelectorAll('.mv-screen')
    const b = now[0].getBoundingClientRect()
    let seen = 1
    for (let el = now[0]; el; el = el.parentElement) seen = Math.min(seen, Number(getComputedStyle(el).opacity))
    const inner = ['.mv-card', '.mv-dash', '.mv-pane'].map((s) => { const c = getComputedStyle(document.querySelector(s)); return c.visibility === 'visible' ? Number(c.opacity) : 0 })
    const words = [...document.querySelectorAll('#bm-h, #try-h')].filter((el) => Number(getComputedStyle(el).opacity) > 0.05).map((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect() })
    out.push({
      covered: words.some((r) => r.right > b.left + 1 && r.left < b.right - 1 && r.bottom > b.top + 1 && r.top < b.bottom - 1),
      i, count: now.length, same: now[0].dataset.same, seen, inner: Math.max(...inner),
      box: [b.left, b.top, b.right, b.bottom], wide: document.documentElement.scrollWidth - innerWidth,
      current: [...document.querySelectorAll('.mv-side button')].findIndex((el) => el.getAttribute('aria-current')),
      live: [...document.querySelectorAll('.mv-tool')].filter((el) => !el.inert).map((el) => el.getAttribute('aria-label')),
    })
  }
  return out
}, steps)

for (const [width, height] of SIZES) {
  test(`one screen carries the whole scroll, always whole and never swapped, ${width}x${height}`, async ({ browser }) => {
    const { ctx, page } = await arrive(browser, { width, height })
    const bar = await page.locator('.pnav').evaluate((el) => el.getBoundingClientRect().bottom)
    const seen = await walk(page)
    // Mutation: fade the screen between the dashboard and the tools, or draw a second one.
    for (const s of seen) {
      expect([s.count, s.same, s.seen], `at step ${s.i}`).toEqual([1, 'yes', 1])
      // Mutation: let the screen rise as it goes aside (moveModel.js).
      expect(s.covered, `the screen covers a heading at step ${s.i}`).toBe(false)
      expect(s.box[0], `cut on the left at step ${s.i}`).toBeGreaterThanOrEqual(0)
      expect(s.box[1], `under the bar at step ${s.i}`).toBeGreaterThanOrEqual(bar - 1)
      expect(s.box[2], `cut on the right at step ${s.i}`).toBeLessThanOrEqual(width + 0.5)
      expect(s.box[3], `cut at the foot at step ${s.i}`).toBeLessThanOrEqual(height + 0.5)
      expect(s.wide, `the page scrolls sideways at step ${s.i}`).toBeLessThanOrEqual(0)
      expect(s.live.length, `two tools can be used at step ${s.i}`).toBeLessThanOrEqual(1)
    }
    const tools = seen.flatMap((s) => s.live).filter((n, i, all) => n !== all[i - 1])
    expect(tools).toEqual(NAMES)
    // On a wide window the tools stand in the right half.
    if (width >= 1024) expect(seen.at(-1).box[0]).toBeGreaterThanOrEqual(width * .44)
    await ctx.close()
  })
}

for (const [width, height] of [[1366, 657], [1440, 900], [1920, 945]]) {
  test(`wherever the scroll stops the dashboard is large, and no two tool names meet, ${width}x${height}`, async ({ browser }) => {
    test.slow() // 48 stops, each played to its end
    const { ctx, page } = await arrive(browser, { width, height })
    const seen = await page.evaluate(async () => {
      const track = document.querySelector('.mv-track')
      const from = track.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(track.firstElementChild).top)
      const frame = () => new Promise((r) => requestAnimationFrame(r))
      const stage = document.querySelector('.mv .bm-stage')
      const names = [...document.querySelectorAll('.mv-side button')]
      const text = (el) => { const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); return [b.top + b.height * .2, b.bottom - b.height * .2] }
      const out = { scales: [], drift: [], met: 0 }
      const look = () => {
        if (Number(document.querySelector('.mv-side').style.opacity) < 0.05) return
        const at = names.map(text)
        at.forEach((a, i) => at.slice(i + 1).forEach((b) => { out.met = Math.max(out.met, Math.min(a[1], b[1]) - Math.max(a[0], b[0])) }))
      }
      const ys = Array.from({ length: 24 }, (_, i) => i * 55 + 5)
      for (const y of [...ys, ...ys.toReversed()]) {
        scrollTo({ top: from + y, behavior: 'instant' })
        const dash = document.querySelector('.mv-dash')
        const where = () => document.querySelector('.mv-screen').style.cssText + dash.style.cssText + document.querySelector('.mv-pane').style.cssText
        for (let still = 0, was = '', t = 0; still < 6 && t < 240; t++) { await frame(); look(); still = where() === was && stage.dataset.view !== 'going' ? still + 1 : 0; was = where() }
        const c = getComputedStyle(dash)
        if (c.visibility === 'visible' && Number(c.opacity)) out.scales.push(dash.getBoundingClientRect().width / Math.min(1180 * document.querySelector('.mv-stage').getBoundingClientRect().width / document.querySelector('.mv-stage').offsetWidth, document.querySelector('.mv-stage').getBoundingClientRect().width))
        if (stage.dataset.view === 'going') out.drift.push(y)
      }
      return out
    })
    expect(seen.scales.length).toBeGreaterThan(5)
    // Mutation: return y for the dashboard's growth (moveModel.js).
    expect(Math.min(...seen.scales), 'the dashboard rests small').toBeGreaterThan(0.92)
    // Mutation: let the names start on the first pixel.
    expect(seen.drift, 'the names rest part way').toEqual([])
    // Mutation: grow the next name at once (home-move.css).
    expect(seen.met, 'two tool names run together').toBeLessThanOrEqual(0)
    await ctx.close()
  })
}

test('the wheel carries the page through and out the other side', async ({ browser }) => {
  const { ctx, page } = await arrive(browser)
  await page.locator('#bm-h').evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }))
  // The pointer stands on the tools, the font list among them.
  await page.mouse.move(1000, 500)
  let last = await page.evaluate(() => scrollY)
  // Mutation: stop the wheel's default anywhere inside the section.
  for (let i = 0; i < 16; i++) {
    await page.mouse.wheel(0, 400)
    await page.waitForTimeout(350)
    const y = await page.evaluate(() => scrollY)
    expect(y, `the page stuck at wheel ${i}`).toBeGreaterThan(last)
    last = y
  }
  expect(await page.locator('.mv-track').evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThan(900)
  await ctx.close()
})

for (const reduced of [false, true]) {
  test(`each name opens its tool by keyboard and Escape goes back to it${reduced ? ', with reduced motion' : ''}`, async ({ browser }) => {
    const { ctx, page } = await arrive(browser, { reduced })
    await toTry(page)
    for (const [i, name] of NAMES.entries()) {
      const button = page.locator(`#ht-n-${i}`)
      await button.focus()
      await page.keyboard.press('Enter')
      await expect(button).toHaveAttribute('aria-current', 'true')
      const tool = page.getByRole('article', { name, exact: true })
      await expect(tool).toBeFocused()
      await expect(tool).toBeInViewport({ ratio: 0.95 })
      // Every tool keeps its own way into the app.
      await expect(tool.locator('.ht-go')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(button).toBeFocused()
    }
    await ctx.close()
  })
}

test('with reduced motion the screen only ever stands at a rest', async ({ browser }) => {
  const { ctx, page } = await arrive(browser, { reduced: true })
  const boxes = new Set((await walk(page, 90)).map((s) => s.box.map(Math.round).join()))
  // The names' card, the dashboard and the tools' place. Mutation: drop `settled` in useMove.js.
  expect(boxes.size).toBe(3)
  await ctx.close()
})

for (const [width, height] of SIZES) {
  test(`a link to the tools lands with the first one open and its words whole, ${width}x${height}`, async ({ browser }) => {
    const { ctx, page } = await arrive(browser, { width, height, url: '/home#try' })
    await expect(page.locator('#ht-n-0')).toHaveAttribute('aria-current', 'true')
    await expect(page.locator('#ht-s-0 .ht-go')).toBeInViewport({ ratio: .99 })
    for (let i = 0; i < NAMES.length; i++) {
      await page.locator(`#ht-n-${i}`).click()
      await expect(page.locator(`#ht-n-${i}`)).toHaveAttribute('aria-current', 'true')
      await page.waitForTimeout(500)
      // The words fit between the list and the screen, and the list ends on the window.
      const fit = await page.evaluate((n) => {
        const words = document.querySelector(`#mv-d-${n}`).parentElement
        const w = words.getBoundingClientRect(); const s = document.querySelector('.mv-screen').getBoundingClientRect()
        const list = document.querySelector('.mv-side').getBoundingClientRect()
        return { cut: words.scrollHeight - words.clientHeight, over: w.right > s.left + 1 && w.bottom > s.top + 1, foot: innerHeight - Math.max(list.bottom, w.bottom) }
      }, i)
      expect(fit.cut, `${NAMES[i]}'s words are cut`).toBeLessThanOrEqual(1)
      expect(fit.over, `${NAMES[i]}'s words run under the screen`).toBe(false)
      expect(fit.foot, `${NAMES[i]}'s list runs off the window`).toBeGreaterThanOrEqual(0)
    }
    await ctx.close()
  })
}

test('the dashboard opens its tools, and the row under it holds the rest', async ({ browser }) => {
  const { ctx, page } = await arrive(browser)
  const routes = (sel) => page.locator(sel).evaluateAll((els) => els.map((a) => new URL(a.href).pathname))
  const open = await routes('.mv-tool .ht-go')
  const rest = await routes('#try-index .mv-row a')
  expect(open).toHaveLength(4)
  expect(rest).toHaveLength(10)
  expect(new Set([...open, ...rest]).size, 'a tool is linked twice or not at all').toBe(14)
  await expect(page.locator('#try-index .mv-more-h a')).toHaveAttribute('href', '/tools')
  // A tool's own link works from the screen.
  await (await openTryTool(page, 1)).locator('.ht-go').click()
  await expect(page).toHaveURL(/icon/)
  await go(page, '/')
  await homeSectionsLoaded(page)
  // At the dashboard's rest its tiles can be pressed.
  await page.locator('.mv-track').evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(el.firstElementChild).top) + 370, behavior: 'instant' }))
  await expect(page.locator('.mv-dash')).toHaveJSProperty('inert', false)
  await page.locator('.mv-dash a', { hasText: 'Contrast' }).click()
  await expect(page).toHaveURL(/contrast/)
  await ctx.close()
})

test('the dashboard can be read from the top of the page, and Tab still takes the app, the dashboard, then each name', async ({ browser }) => {
  const { ctx, page } = await arrive(browser)
  // Mutation: make the dashboard inert until it shows (HomeMove.jsx).
  await expect(page.getByRole('heading', { name: 'Your workspace' })).toHaveCount(1)
  await expect(page.getByRole('group', { name: 'The dashboard' }).getByRole('link')).toHaveCount(7)
  // Mutation: leave its links in the tab order while they cannot be seen.
  expect(await page.locator('#mv-dash a').evaluateAll((els) => els.every((el) => el.tabIndex === -1))).toBe(true)
  await page.locator('#mv-card a').last().focus()
  const place = () => page.evaluate(() => { const el = document.activeElement; return el.closest('#mv-card') ? 'card' : el.closest('#mv-dash') ? 'dash' : el.id })
  await page.keyboard.press('Tab')
  expect(await place()).toBe('dash')
  await expect(page.locator('.mv-dash')).toHaveCSS('opacity', '1')
  for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); expect(await place()).toBe('dash') }
  await page.keyboard.press('Tab')
  expect(await place()).toBe('ht-n-0')
  await page.keyboard.press('Shift+Tab')
  expect(await place()).toBe('dash')
  for (let i = 0; i < 7; i++) await page.keyboard.press('Shift+Tab')
  expect(await place()).toBe('card')
  await ctx.close()
})

test("the dashboard's heading stays where it is and goes with the dashboard", async ({ browser }) => {
  const { ctx, page } = await arrive(browser)
  // Mutation: move the heading to the left column (useMove.js).
  const seen = await page.evaluate(async () => {
    const track = document.querySelector('.mv-track')
    const from = track.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(track.firstElementChild).top)
    const places = new Set(); let withList = 0
    for (let y = 0; y <= 1300; y += 12) {
      scrollTo({ top: from + y, behavior: 'instant' })
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const el = document.querySelector('#try-h'); const b = el.getBoundingClientRect()
      if (Number(el.style.opacity) > 0) { places.add([b.left, b.top, b.width].map(Math.round).join()); if (Number(document.querySelector('.mv-side').style.opacity) > 0) withList++ }
    }
    return { places: [...places], withList }
  })
  expect(seen.places).toHaveLength(1)
  expect(seen.withList).toBe(0)
  await ctx.close()
})

for (const [width, height, over] of [[1366, 657, 0], [1366, 700, 0], [1280, 600, 28]]) {
  test(`the whole demo is on the first screen at ${width}x${height}`, async ({ browser }) => {
    const { ctx, page } = await arrive(browser, { width, height })
    // Mutation: drop the height rule from home-hero.css. At 600 tall the demo stops shrinking, so its words can be read.
    const bottom = await page.locator('.hh-slot').evaluate((el) => el.getBoundingClientRect().bottom + scrollY)
    expect(bottom).toBeLessThanOrEqual(height + over)
    await ctx.close()
  })
}

test('a swipe on the font list moves the page', async ({ browser }) => {
  const { ctx, page } = await arrive(browser, { width: 768, height: 1024, url: '/home#try', hasTouch: true })
  await page.locator('#ht-n-2').click()
  await expect(page.locator('#ht-s-2')).toHaveCSS('transform', 'none')
  await page.evaluate(() => document.activeElement.blur())
  // The page glides to the tool: measure it once it has stood still.
  await page.evaluate(async () => {
    for (let still = 0, was = -1; still < 15;) {
      await new Promise((r) => requestAnimationFrame(r))
      still = scrollY === was ? still + 1 : 0
      was = scrollY
    }
  })
  const box = await page.locator('#ht-s-2 .ht-fn-list').boundingBox()
  const from = await page.evaluate(() => scrollY)
  const cdp = await ctx.newCDPSession(page)
  // Mutation: keep `overscroll-behavior: contain` on the list while it cannot scroll itself.
  const finger = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: box.x + 200, y }] })
  await finger('touchStart', box.y + 330)
  for (let i = 1; i <= 15; i++) { await finger('touchMove', box.y + 330 - i * 20); await page.waitForTimeout(16) }
  await finger('touchEnd')
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(from + 100)
  await ctx.close()
})

test('scrolling the whole page asks Google Fonts for nothing, and the sample projects have their faces', async ({ page }) => {
  watch(page, 'a visitor reading the homepage to the end')
  const asked = []
  page.on('request', (r) => { if (/fonts\.(googleapis|gstatic)\.com/.test(r.url())) asked.push(r.url()) })
  await go(page, '/')
  await homeSectionsLoaded(page)
  for (let y = 0; y < await page.evaluate(() => document.documentElement.scrollHeight); y += 700) {
    await page.evaluate((to) => window.scrollTo(0, to), y)
    await page.waitForTimeout(120)
  }
  // Mutation: drop `ownFaces` from the covers in HomeMove.jsx.
  expect(asked).toEqual([])
  const faces = () => page.evaluate(() => ['Outfit', 'Fraunces', 'Geist'].filter((f) => [...document.fonts].some((x) => x.family.replace(/["']/g, '') === f && x.status === 'loaded')))
  await expect.poll(faces).toEqual(['Outfit', 'Fraunces', 'Geist'])
})

// The tools are out of sight when the section arrives and cost most of its layout, so a slow device skips them
// until the page is in (useMove.js). Skipped or not, a visitor never finds one empty.
const skipped = (page) => page.locator('.mv-tool').evaluateAll((els) => els.filter((el) => getComputedStyle(el).contentVisibility === 'hidden').length)

test('the tools wait until the browser has nothing else to do, then are laid out without a scroll', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await ctx.newPage()
  watch(page, 'a visitor on a slow device')
  // A browser that is never idle, until it is.
  await page.addInitScript(() => {
    const real = window.requestIdleCallback.bind(window)
    const held = []
    window.requestIdleCallback = (fn, options) => (options ? real(fn, options) : held.push(fn))
    window.nowIdle = () => { window.requestIdleCallback = real; held.splice(0).forEach((fn) => real(fn)) }
  })
  await go(page, '/')
  await homeSectionsLoaded(page)
  await page.waitForTimeout(1500)
  // Mutation: drop `content-visibility: hidden` from .mv-tool in home-move.css.
  expect(await skipped(page)).toBe(4)
  await page.evaluate(() => window.nowIdle())
  // Mutation: drop the effect that opens them in useMove.js.
  await expect.poll(() => skipped(page)).toBe(0)
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await ctx.close()
})

test('a skipped tool fetches what it draws as a visitor comes near, so it never opens part filled', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await ctx.newPage()
  watch(page, 'a visitor coming down to the tools')
  await page.addInitScript(() => { const real = window.requestIdleCallback.bind(window); window.requestIdleCallback = (fn, options) => (options ? real(fn, options) : 0) })
  await go(page, '/')
  await homeSectionsLoaded(page)
  // Half way into the section, before any tool shows.
  await page.locator('.mv-track').evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - innerHeight / 2, behavior: 'instant' }))
  const icons = page.locator('#ht-s-1 .ht-ic-t')
  expect(await icons.count()).toBeGreaterThan(40)
  // Mutation: watch `ref.current` alone in useNear.js.
  await expect.poll(() => icons.evaluateAll((els) => els.filter((el) => !el.querySelector('svg > *')).length)).toBe(0)
  expect(await skipped(page)).toBe(4)
  await ctx.close()
})

test('a window narrowed while the tools are still being laid out stops that work, and widened again it finishes', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  // Idle work is held until the test asks for it.
  await page.addInitScript(() => {
    const real = window.requestIdleCallback.bind(window)
    const held = new Map()
    let id = 0
    window.requestIdleCallback = (fn, options) => { if (options) return real(fn, options); held.set(id += 1, fn); return id }
    window.cancelIdleCallback = (n) => held.delete(n)
    window.idleNow = () => [...held].forEach(([n, fn]) => { held.delete(n); setTimeout(fn) })
  })
  // The phone's sections are slow to arrive, so the computer's are hidden, not gone, while they load.
  let arrive
  const gate = new Promise((done) => { arrive = done })
  await page.route(/\/assets\/Phone[^/]*\.js/, async (route) => { await gate; await route.continue() })
  await go(page, '/')
  await homeSectionsLoaded(page)
  await page.waitForTimeout(1300)
  await page.setViewportSize({ width: 390, height: 664 })
  await expect(page.locator('.mv-track')).toBeHidden()
  // Mutation: make the effect that lays the tools out in useMove.js a plain useEffect.
  await page.evaluate(() => window.idleNow())
  await page.waitForTimeout(200)
  expect(errors).toEqual([])
  arrive()
  await expect(page.locator('.pho-strip')).toBeAttached()
  await page.setViewportSize({ width: 1440, height: 900 })
  await homeSectionsLoaded(page)
  // Each look gives the browser one idle moment, which lays out one tool.
  await expect.poll(async () => { await page.evaluate(() => window.idleNow()); return page.locator('.mv-tool').count().then(async (n) => n - await skipped(page)) }, { intervals: [100], timeout: 15000 }).toBe(4)
  expect(errors).toEqual([])
  await ctx.close()
})

test('a tool reached before the browser was ever idle is whole as it shows', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await ctx.newPage()
  watch(page, 'a visitor who scrolls straight to the tools')
  await page.addInitScript(() => {
    const real = window.requestIdleCallback.bind(window)
    window.requestIdleCallback = (fn, options) => (options ? real(fn, options) : 0)
  })
  await go(page, '/')
  await homeSectionsLoaded(page)
  // Mutation: drop the contentVisibility line from draw() in useMove.js.
  await toTry(page)
  for (const [i, name] of NAMES.entries()) {
    await page.locator('.mv-side button', { hasText: name }).click()
    const tool = page.locator(`#ht-s-${i}`)
    await expect(tool).toHaveJSProperty('inert', false)
    await expect(tool).toHaveCSS('content-visibility', 'visible')
    expect(await tool.locator('.ht-fr').evaluate((el) => el.offsetHeight)).toBeGreaterThan(300)
  }
  await ctx.close()
})
