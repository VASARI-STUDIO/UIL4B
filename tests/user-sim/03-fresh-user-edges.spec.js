// Persona: FRESH USER — on a phone, impatient, types the wrong things,
// presses the wrong keys. This file covers mobile usability, keyboard
// behaviour, and garbage-input resilience (Murphy's-law states).
import { test, expect } from './base.js'
import { watch, expectRendered, go } from './helpers.js'

const PERSONA = 'fresh user (mobile & edge cases)'

test.describe('mobile (390×844)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('landing renders and navigation is reachable on a phone', async ({ page }) => {
    const fb = watch(page, PERSONA)
    await go(page, '/')
    await expectRendered(page, '/')
    // Some form of nav affordance must be visible: the app header's mobile
    // burger, the phone tab bar's Menu, its pill triggers, or — on the front door, which is Spectrum now
    // — the marketing pill's own burger. Deliberately a list of affordances
    // rather than a route-specific selector: the rule is "a phone visitor can
    // always see a way into the product", and it should hold whichever header
    // the route mounts. NB: `.first()` on a comma selector returns
    // first-in-DOM (which may be a hidden desktop trigger) — count the VISIBLE
    // matches instead.
    const visibleNav = await page
      .locator('.pnav-mobile:visible, .pnav-dest-arrow:visible, .spnav-burger:visible, .pnav-tabs .pnav-tab:visible')
      .count()
      .catch(() => 0)
    if (!visibleNav) {
      fb.note('critical', 'No visible navigation affordance on mobile landing (no burger, no triggers).')
    }
    expect(visibleNav).toBeGreaterThan(0)
  })

  test('ratio tool: tabs fit, dropdown opens inside the viewport', async ({ page }) => {
    const fb = watch(page, PERSONA)
    await go(page, '/create/aspect-ratio')
    for (const t of ['Devices', 'Screens', 'Social', 'Ratios']) {
      await expect(page.getByRole('button', { name: t, exact: true })).toBeVisible()
    }
    await page.getByRole('button', { name: 'Devices', exact: true }).click()
    await page.getByRole('button', { name: /Pick a device/ }).click()
    const pop = page.getByRole('listbox', { name: /Pick a device/ })
    await expect(pop).toBeVisible()
    const box = await pop.boundingBox()
    if (box && (box.x < 0 || box.x + box.width > 390)) {
      fb.note('error', `Device dropdown overflows the 390px viewport (x=${box.x}, w=${box.width}).`)
    }
    expect(box.x >= 0 && box.x + box.width <= 390).toBe(true)

    // No horizontal page scroll — the classic mobile paper cut.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    if (overflow > 1) fb.note('error', `Page scrolls horizontally by ${overflow}px on mobile.`)
    expect(overflow).toBeLessThanOrEqual(1)
  })
})

test.describe('keyboard behaviour', () => {
  test('Escape closes the preset dropdown', async ({ page }) => {
    watch(page, PERSONA)
    await go(page, '/create/aspect-ratio')
    await page.getByRole('button', { name: 'Devices', exact: true }).click()
    await page.getByRole('button', { name: /Pick a device/ }).click()
    await expect(page.getByRole('listbox', { name: /Pick a device/ })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('listbox', { name: /Pick a device/ })).toHaveCount(0)
  })

  test('dropdown trigger is reachable and operable by keyboard', async ({ page }) => {
    const fb = watch(page, PERSONA)
    await go(page, '/create/aspect-ratio')
    await page.getByRole('button', { name: 'Devices', exact: true }).click()
    const btn = page.getByRole('button', { name: /Pick a device/ })
    await btn.focus()
    await page.keyboard.press('Enter')
    const opened = await page.locator('.arc-select-pop').isVisible().catch(() => false)
    if (!opened) fb.note('improve', 'Preset dropdown does not open with Enter when focused — keyboard users are locked out.')
    expect(opened).toBe(true)
  })
})

test.describe('garbage input never breaks the calculator', () => {
  const CASES = [
    { name: 'zeros', w: '0', h: '0' },
    { name: 'empty height', w: '1920', h: '' },
    { name: 'absurdly large', w: '999999999', h: '1' },
    { name: 'negative', w: '-100', h: '50' },
  ]
  for (const c of CASES) {
    test(`ratio inputs: ${c.name}`, async ({ page }) => {
      const fb = watch(page, PERSONA)
      await go(page, '/create/aspect-ratio')
      await page.getByRole('spinbutton', { name: 'Ratio width' }).fill(c.w)
      await page.getByRole('spinbutton', { name: 'Ratio height' }).fill(c.h)
      // The tool may show a placeholder/empty result — it must never show
      // NaN/Infinity or throw (pageerror is caught by watch()).
      const body = await page.locator('body').innerText()
      if (/NaN|Infinity/.test(body)) {
        fb.note('error', `Input (${c.w} × ${c.h}) leaks "${body.match(/NaN|Infinity/)[0]}" into the UI.`)
      }
      expect(body).not.toMatch(/NaN|Infinity/)
    })
  }
})

test.describe('route sweep — every public page loads clean', () => {
  const ROUTES = [
    '/', '/create/color', '/create/palette', '/create/semantic-color', '/create/tint',
    '/create/gradient', '/create/contrast', '/create/icons', '/create/emoji', '/create/file-converter',
    '/create/aspect-ratio', '/discover', '/discover/gradients', '/learn', '/plans', '/community',
    '/learn/help', '/info', '/sitemap', '/privacy', '/terms', '/feedback', '/seo',
    '/login', '/settings',
    // d6cce201a: the two comparison pages (src/pages/Compare.jsx)
    '/compare/coolors', '/compare/guideit',
  ]
  for (const url of ROUTES) {
    test(`sweep ${url}`, async ({ page }) => {
      watch(page, PERSONA)
      // Live tools lazy-load their chunk, so this waits for the fallback to
      // go rather than polling a text length the fallback already satisfies.
      // The poll this replaces asked `body.innerText > 40` of a fallback state
      // that measures 421 — it returned true on its first tick for every route
      // in this list, arrived or not.
      await go(page, url)
      await expectRendered(page, url)
    })
  }
})
