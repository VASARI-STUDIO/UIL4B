// The tools map remembers which row was opened so Back to /tools can centre it
// again. That memory belongs to one Back: once it has been used, or the visitor
// has taken over, or /tools was reached any other way, it has to be gone.
// Otherwise a later Back to /tools by some other route is steered to the old row
// instead of to where the visitor actually was on the page.
//
// Pinned here:
//   open a row, Back, scroll down, leave by a link, Back  -> lands where they were
//   open a row, return through a nav link, scroll, leave, Back -> lands where they were
//   open a row, Back                                      -> that row is centred and focused
//   open a row and press Back before the map has gone     -> no marker is left behind
//
// Mutation check: with a marker that is written on a row open and never removed,
// the first fails; without the clear on a Back that arrives while the map is still
// mounted, the last fails.
import { test, expect } from './base.js'
import { go, restingScrollY, watch } from './helpers.js'

const ROWS = '[data-tool-row]'
const MARKER = 'uil4b:tools-map-return'
const TARGET_Y = 900
const TOLERANCE = 40
const pathOf = (page) => new URL(page.url()).pathname.replace(/\/$/, '')
const scrollY = (page) => page.evaluate(() => Math.max(window.scrollY, document.querySelector('.main')?.scrollTop || 0))

// A nav link is clicked as an event, not with the pointer, so reaching it never scrolls the page being measured.
async function followLink(page, href) {
  await page.locator(`a[href="${href}"]`).first().dispatchEvent('click')
}

// The tool route is lazy: pressing Back before it has rendered leaves the tools map mounted,
// which is a different path from a Back out of a tool. Wait until the map is gone.
async function toolPageRendered(page) {
  await expect(page.locator(ROWS), 'the tool page has replaced the tools map').toHaveCount(0)
}

async function openFirstRow(page, touch) {
  const row = page.locator(ROWS).first()
  const id = await row.getAttribute('data-tool-row')
  if (touch) await row.tap()
  else await row.click()
  await expect(page).toHaveURL(/\/create\//)
  await toolPageRendered(page)
  return id
}

async function scrollDownToTarget(page, width) {
  await page.mouse.move(width / 2, 300)
  // A wheel that lands before the page is ready for it is lost, so send it again until the list moves.
  await expect.poll(async () => {
    if ((await scrollY(page)) < TARGET_Y - 150) await page.mouse.wheel(0, TARGET_Y)
    await page.waitForTimeout(250)
    return scrollY(page)
  }, { message: 'the wheel never scrolled the tools list', timeout: 15_000 }).toBeGreaterThan(TARGET_Y - 150)
  return restingScrollY(page, 'the tools list after the visitor scrolled')
}

for (const [width, height, touch] of [[390, 844, true], [1440, 900, false]]) {
  test.describe(`Back to /tools at ${width}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch })

    test('a later Back by another route lands where the visitor was, not on the row opened earlier', async ({ page }) => {
      watch(page, `a visitor opening a tool, coming back, then leaving /tools and returning at ${width}px`)
      await go(page, '/tools/')
      await openFirstRow(page, touch)
      await page.goBack()
      await expect.poll(() => pathOf(page)).toBe('/tools')
      await expect(page.locator(ROWS).first()).toBeVisible()
      await restingScrollY(page, 'the tools list after the first Back')

      const y0 = await scrollDownToTarget(page, width)
      await followLink(page, '/home')
      await expect.poll(() => pathOf(page)).toBe('/home')
      await page.goBack()
      await expect.poll(() => pathOf(page)).toBe('/tools')
      const y1 = await restingScrollY(page, 'the tools list after the second Back')
      expect(Math.abs(y1 - y0), `Back landed at y=${y1}, not within ${TOLERANCE}px of y=${y0} where the page was left`).toBeLessThan(TOLERANCE)
    })

    test('after reaching /tools through a nav link, a Back lands where the visitor was', async ({ page }) => {
      watch(page, `a visitor opening a tool and returning to /tools by a nav link at ${width}px`)
      await go(page, '/tools/')
      await openFirstRow(page, touch)
      await followLink(page, '/tools')
      await expect.poll(() => pathOf(page)).toBe('/tools')
      await expect(page.locator(ROWS).first()).toBeVisible()
      await restingScrollY(page, 'the tools list reached by a link')

      const y0 = await scrollDownToTarget(page, width)
      await followLink(page, '/home')
      await expect.poll(() => pathOf(page)).toBe('/home')
      await page.goBack()
      await expect.poll(() => pathOf(page)).toBe('/tools')
      const y1 = await restingScrollY(page, 'the tools list after Back')
      expect(Math.abs(y1 - y0), `Back landed at y=${y1}, not within ${TOLERANCE}px of y=${y0} where the page was left`).toBeLessThan(TOLERANCE)
    })

    test('Back from an opened tool puts that row in view and focuses it', async ({ page }) => {
      watch(page, `a visitor opening a tool from a long list and going Back at ${width}px`)
      await go(page, '/tools/')
      const last = page.locator(ROWS).last()
      const id = await last.getAttribute('data-tool-row')
      await last.scrollIntoViewIfNeeded()
      await restingScrollY(page, 'the tools list')
      if (touch) await last.tap()
      else await last.click()
      await expect(page).toHaveURL(/\/create\//)
      await toolPageRendered(page)
      await page.goBack()
      await expect.poll(() => pathOf(page)).toBe('/tools')
      const row = page.locator(`[data-tool-row="${id}"]`)
      await expect(row, 'the row that was opened has focus').toBeFocused({ timeout: 3000 })
      await restingScrollY(page, 'the tools list after Back')
      await expect(row, 'the row that was opened is on screen').toBeInViewport()
    })

    test('a Back that arrives while the tools map is still mounted leaves no row marker behind', async ({ page }) => {
      watch(page, `a visitor whose tapped tool had not loaded when they went Back at ${width}px`)
      await go(page, '/tools/')
      await expect(page.locator(ROWS).first()).toBeVisible()
      await restingScrollY(page, 'the tools list')

      // Same task: the click starts the route change and Back lands before the map is replaced,
      // so popstate fires with the map still mounted and its restore never runs.
      await page.evaluate(() => {
        document.querySelector('[data-tool-row]').click()
        history.back()
      })
      await expect.poll(() => pathOf(page)).toBe('/tools')
      await expect(page.locator(ROWS).first()).toBeVisible()
      await expect.poll(() => page.evaluate((k) => sessionStorage.getItem(k), MARKER), { message: 'the return marker outlived a Back that never left the tools map' }).toBeNull()
      await restingScrollY(page, 'the tools list after Back')

      const y0 = await scrollDownToTarget(page, width)
      await followLink(page, '/home')
      await expect.poll(() => pathOf(page)).toBe('/home')
      await page.goBack()
      await expect.poll(() => pathOf(page)).toBe('/tools')
      const y1 = await restingScrollY(page, 'the tools list after the later Back')
      expect(Math.abs(y1 - y0), `Back landed at y=${y1}, not within ${TOLERANCE}px of y=${y0} where the page was left`).toBeLessThan(TOLERANCE)
    })
  })
}

// Back to /tools has to paint the final position straight away. The browser puts the
// scroll it saved at popstate back before ToolsMap's own effect re-centres the row, so a
// frame can be painted at the saved y with the rows on screen, then jump to the centred y.
// The recorder reads scrollY once per animation frame, together with how many rows are
// mounted, from before Back until the restore has finished.
//
// Mutation check: with the re-centre left in its effect (browser restoration still on),
// the first frame with rows sits at the saved y and the test names that y.
async function recordFrames(page) {
  await page.evaluate(() => {
    window.__frames = []
    const tick = () => {
      window.__frames.push({ y: window.scrollY, rows: document.querySelectorAll('[data-tool-row]').length })
      window.__frameLoop = requestAnimationFrame(tick)
    }
    window.__frameLoop = requestAnimationFrame(tick)
  })
}

async function backFlowFrames(page, touch, width, afterLoad = async () => {}) {
  await go(page, '/tools/')
  await afterLoad()
  const row = page.locator(ROWS).nth(5)
  const id = await row.getAttribute('data-tool-row')
  await scrollDownToTarget(page, width)
  if (touch) await row.tap()
  else await row.click()
  await expect(page).toHaveURL(/\/create\//)
  await toolPageRendered(page)
  await recordFrames(page)
  await page.goBack()
  await expect.poll(() => pathOf(page)).toBe('/tools')
  await expect(page.locator(`[data-tool-row="${id}"]`), 'the opened row has focus').toBeFocused({ timeout: 3000 })
  await expect.poll(() => page.evaluate((k) => sessionStorage.getItem(k), MARKER), { message: 'the return marker is gone' }).toBeNull()
  const final = await restingScrollY(page, 'the tools list after Back')
  const frames = await page.evaluate(() => { cancelAnimationFrame(window.__frameLoop); return window.__frames })
  return { final, frames }
}

function expectNoStaleFrame({ final, frames }) {
  const shown = frames.filter((f) => f.rows > 0)
  expect(shown.length, 'at least one frame with the tools rows was recorded').toBeGreaterThan(0)
  const bad = shown.find((f) => Math.abs(f.y - final) > 4)
  expect(bad, `the first frame with rows on screen is at y=${bad?.y}, not the final y=${final}; trace ${frames.slice(0, 12).map((f) => `${f.y}/${f.rows}`).join(', ')}`).toBeUndefined()
}

for (const [width, height, touch] of [[390, 844, true], [1440, 900, false]]) {
  test.describe(`Back to /tools paints once, at ${width}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, reducedMotion: 'reduce' })

    test('reduced motion: no frame with the rows on screen is away from the final position', async ({ page }) => {
      watch(page, `a visitor under reduced motion going Back from a tool to /tools at ${width}px`)
      expectNoStaleFrame(await backFlowFrames(page, touch, width))
    })
  })
}

for (const [width, height, touch] of [[390, 844, true], [1440, 900, false]]) {
  test.describe(`Back to /tools with motion on and the smooth scroller mounted paints once, at ${width}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, reducedMotion: 'no-preference' })
    test('motion on: no frame with the rows on screen is away from the final position', async ({ page }) => {
      watch(page, `a visitor with motion on going Back from a tool to /tools at ${width}px`)
      // The smooth scroller mounts on an idle callback; the flow starts once it has.
      const mounted = () => expect(page.locator('html'), 'the smooth scroller has mounted').toHaveClass(/lenis/, { timeout: 10_000 })
      expectNoStaleFrame(await backFlowFrames(page, touch, width, mounted))
    })
  })
}
