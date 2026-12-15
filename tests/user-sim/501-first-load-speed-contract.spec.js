// Two promises the speed work makes, held as tests:
//   1. The home page asks Google Fonts for nothing until the browser reports
//      idle. The hero loop's faces are third-party requests that must not
//      share the first load's bandwidth.
//   2. A Create tool marks 'tool-ready' exactly once when the page itself has
//      mounted (not the boot shell), so the real wait can be measured.
//
// To see these fail: in src/components/home/HeroLoop.jsx call
// faces.forEach(([family, weights]) => loadFont(family, weights)) straight away
// instead of inside requestIdleCallback; and in src/App.jsx remove
// <ToolReadyMark pathname={location.pathname} />. (Today test 2 is red on
// /create/* anyway: the chromeless branch returns above the mark.)
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ viewport: { width: 1440, height: 900 } })

test('the home page asks Google Fonts for nothing until the browser reports idle', async ({ page }) => {
  watch(page, 'a visitor on a slow phone connection opening the home page')
  // A quiet test page goes idle within milliseconds, so timing cannot tell "at
  // idle" from "straight away". Hold idle back instead: callbacks are collected
  // and only run when the test says the browser is idle.
  await page.addInitScript(() => {
    window.__idle = []
    window.requestIdleCallback = (cb) => window.__idle.push(cb)
    window.cancelIdleCallback = () => {}
  })
  let loaded = false
  const fontRequests = []
  page.on('request', (req) => {
    // The bookmarks section has its own font fetch (bookmarksFonts.js, Instrument Sans only), outside the hero loop's.
    if (new URL(req.url()).hostname === 'fonts.googleapis.com' && !req.url().includes('family=Instrument+Sans:wght@400;500;600')) fontRequests.push({ url: req.url(), beforeLoad: !loaded })
  })
  page.on('load', () => { loaded = true })
  await go(page, '/')
  // The hero loop has mounted and queued its font load for idle.
  await expect.poll(() => page.evaluate(() => window.__idle.length), { message: 'work was queued for idle' }).toBeGreaterThan(0)
  await page.waitForTimeout(1000)
  expect(fontRequests.filter((r) => r.beforeLoad), 'Google Fonts requests made before load').toEqual([])
  expect(fontRequests, 'Google Fonts requests made while the browser was still busy').toEqual([])
  // Now the browser is idle: the faces are asked for.
  await page.evaluate(() => {
    const queued = window.__idle.splice(0)
    queued.forEach((cb) => cb({ didTimeout: false, timeRemaining: () => 50 }))
  })
  await expect.poll(() => fontRequests.length, { message: 'Google Fonts requested once idle' }).toBeGreaterThan(0)
})

test('/create/palette marks tool-ready once, after the tool itself has rendered', async ({ page }) => {
  watch(page, 'a person opening the palette tool, with the wait being measured')
  await go(page, '/create/palette')
  await expect(page.locator('.plb-col').first()).toBeVisible()
  await expect.poll(() => page.evaluate(() => performance.getEntriesByName('tool-ready').length), {
    message: 'tool-ready marks once the tool is on screen',
  }).toBe(1)
  // A later render must not add a second mark.
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => performance.getEntriesByName('tool-ready').length)).toBe(1)
})
