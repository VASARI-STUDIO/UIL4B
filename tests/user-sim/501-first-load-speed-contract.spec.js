// Two promises the speed work makes, held as tests:
//   1. The home page never asks Google Fonts for anything, and its own face
//      stylesheet (served from our origin) is held back until the browser
//      reports idle, so it does not share the first load's bandwidth.
//   2. A Create tool marks 'tool-ready' exactly once when the page itself has
//      mounted (not the boot shell), so the real wait can be measured.
//
// To see these fail: in src/components/home/HeroLoop.jsx call loadHomeFaces()
// straight away instead of inside requestIdleCallback (test 1, idle half); put
// a fonts.googleapis.com link into the home page's head (test 1, Google half);
// and in src/App.jsx remove <ToolReadyMark pathname={location.pathname} />.
// (Today test 2 is red on /create/* anyway: the chromeless branch returns
// above the mark.)
import { test, expect } from './base.js'
import { go, homeSectionsLoaded, watch } from './helpers.js'

test.use({ viewport: { width: 1440, height: 900 } })

test('the home page asks Google Fonts for nothing, and its own faces wait for the browser to report idle', async ({ page }) => {
  watch(page, 'a visitor on a slow phone connection opening the home page')
  // A quiet test page goes idle within milliseconds, so timing cannot tell "at
  // idle" from "straight away". Hold idle back instead: callbacks are collected
  // and only run when the test says the browser is idle.
  await page.addInitScript(() => {
    window.__idle = []
    window.requestIdleCallback = (cb) => window.__idle.push(cb)
    window.cancelIdleCallback = () => {}
    // The bookmarks section asks for the same stylesheet when it scrolls within 600px
    // (bookmarksFonts.js), which a 900px-high window can reach. Keep that trigger quiet
    // so this test sees only the hero loop's idle-gated request.
    const RealObserver = window.IntersectionObserver
    window.IntersectionObserver = class extends RealObserver {
      constructor(cb, options) {
        super(options && options.rootMargin === '600px' ? () => {} : cb, options)
      }
    }
  })
  const googleRequests = []
  const faceSheetRequests = []
  page.on('request', (req) => {
    const url = new URL(req.url())
    if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') googleRequests.push(req.url())
    if (url.pathname === '/fonts/home-faces.css') faceSheetRequests.push(req.url())
  })
  await go(page, '/')
  // The hero loop has mounted and queued its font load for idle.
  await expect.poll(() => page.evaluate(() => window.__idle.length), { message: 'work was queued for idle' }).toBeGreaterThan(0)
  await page.waitForTimeout(1000)
  expect(faceSheetRequests, 'home face stylesheet requested while the browser was still busy').toEqual([])
  // Now the browser is idle: the faces are asked for, from our own origin.
  await page.evaluate(() => {
    const queued = window.__idle.splice(0)
    queued.forEach((cb) => cb({ didTimeout: false, timeRemaining: () => 50 }))
  })
  await expect.poll(() => faceSheetRequests.length, { message: 'home face stylesheet requested once idle' }).toBeGreaterThan(0)
  await page.waitForTimeout(500)
  expect(googleRequests, 'requests to Google Fonts from the home page').toEqual([])
})

// A second copy of the stylesheet makes the browser style and lay out the whole page again, on a page that is already
// slow to fill in on a weak processor. MUTATION: add a stylesheet link of its own back to FontTool.jsx.
test('the homepage asks for its demo faces once, however many sections draw them', async ({ page }) => {
  watch(page, 'a visitor who scrolls the homepage')
  const asked = []
  page.on('request', (req) => { if (new URL(req.url()).pathname === '/fonts/home-faces.css') asked.push(req.url()) })
  await page.setViewportSize({ width: 1280, height: 800 })
  await go(page, '/')
  await homeSectionsLoaded(page)
  for (const id of ['try', 'exports', 'examples']) {
    await page.locator(`#${id}`).evaluate((el) => el.scrollIntoView({ behavior: 'instant' }))
    await page.waitForTimeout(400)
  }
  expect(await page.locator('link[href="/fonts/home-faces.css"]').count()).toBe(1)
  expect(asked).toHaveLength(1)
})

test('/create/palette marks tool-ready once, after the tool itself has rendered', async ({ page }) => {
  watch(page, 'a person opening the palette tool, with the wait being measured')
  await go(page, '/create/palette')
  await expect(page.locator('.pal-col').first()).toBeVisible()
  await expect.poll(() => page.evaluate(() => performance.getEntriesByName('tool-ready').length), {
    message: 'tool-ready marks once the tool is on screen',
  }).toBe(1)
  // A later render must not add a second mark.
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => performance.getEntriesByName('tool-ready').length)).toBe(1)
})
