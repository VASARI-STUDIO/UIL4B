// SPEC 542: THE MAIN PUBLIC ROUTES LOG NO CONSOLE OR PAGE ERRORS, SIGNED OUT.
//
// A signed-out visitor opens each route at 1440 and 390 and scrolls through
// it, so lazy content (font cards, icon grids, the home sections below the
// first screen) loads as it would for a real visit. Any console error or
// uncaught exception on the way fails the test and is listed in its message.
//
// The same runner noise the feedback loop in helpers.js ignores is ignored
// here (isExpectedNoise): blocked external font and Google hosts, the Vercel
// insights script, and /api/* (vite preview runs no functions, so those 404).
// Google One Tap is stubbed for every context by base.js.
//
// MUTATION (should turn the font routes red):
//   answer /data/font-catalogue.json with a 404 instead of the base.js stub —
//   Chromium logs "Failed to load resource: 404" on every font page.
import { test, expect } from './base.js'
import { go, homeSectionsLoaded, isExpectedNoise } from './helpers.js'

const ROUTES = [
  '/',
  '/create/typography',
  '/create/font-gallery',
  '/create/font-pair',
  '/create/type-scale',
  '/create/icons',
  '/create/icons-emoji',
  '/create/icons/groups',
  '/create/emoji',
  '/create/palette',
  '/create/gradient',
  '/create/tint',
  '/create/contrast',
  '/create/semantic-color',
  '/create/aspect-ratio',
  '/create/alt-text',
  '/create/file-converter',
  '/create/3d-converter',
  '/create/auto-builder',
  '/discover',
  '/onboarding',
]

function collectErrors(page) {
  const errors = []
  page.on('pageerror', (err) => errors.push(`pageerror: ${String(err && err.message ? err.message : err).slice(0, 300)}`))
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return
    const url = (msg.location() || {}).url || ''
    if (isExpectedNoise(msg.text(), url)) return
    errors.push(`console: ${msg.text().slice(0, 300)}${url ? ` (${url})` : ''}`)
  })
  return errors
}

for (const width of [1440, 390]) {
  test.describe(`at ${width}px, signed out`, () => {
    test.use({ viewport: { width, height: width > 600 ? 900 : 844 } })

    for (const route of ROUTES) {
      test(`${route} logs no console or page errors`, async ({ page }) => {
        const errors = collectErrors(page)
        await go(page, route)
        if (route === '/') await homeSectionsLoaded(page)
        // Scroll whatever sits under the pointer (the page or a tool's own
        // panel) so content that loads on approach gets its chance to fail.
        await page.mouse.move(width / 2, 450)
        for (let i = 0; i < 8; i++) {
          await page.mouse.wheel(0, 700)
          await page.waitForTimeout(150)
        }
        await page.waitForTimeout(800)
        expect(errors, `console and page errors on ${route} at ${width}px`).toEqual([])
      })
    }
  })
}
