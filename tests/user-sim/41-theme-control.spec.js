// Can a visitor actually reach the dark theme, and does it stay reached?
//
// For two months a complete dark theme shipped to every visitor with no way to
// turn it on: the boot script force-reset the stored theme to light once per
// profile and never consulted prefers-color-scheme, and the only control that
// existed lived in a nav popover that `.pnav-more-wrap{display:none}` hides
// below 768px. Two comments in the codebase — the one on that media query and
// the Settings > Accessibility blurb — both pointed at a control that was not
// where they said it was, which is how it stayed unnoticed.
//
// So this spec is deliberately about REACHABILITY, not about the token values.
// It drives the control the way a person does, at the widths where each of its
// three homes is the only one available, and it checks the state that survives
// a reload rather than the state immediately after the click — persistence is
// the half that a fabricated storage write breaks.
//
// The pure resolution logic (explicit beats OS, both directions; system follows
// the OS live) is asserted without a browser in
// tests/unit/theme-resolution.test.js. This file does not duplicate it.
//
// IT DOES ASSERT FIRST PAINT, and that is not redundant. Every other test here
// reads the SETTLED attribute, by which time React has hydrated — so a boot
// script that resolved the theme wrongly and was corrected 120ms later would
// pass all of them while every visitor watched the page change colour. Measured:
// reverting the boot script to the shipped `t='light'` left all eight of the
// other tests green. Only the pre-paint probe below sees it.
import { test, expect } from './base.js'
import { go, ready, signIn } from './helpers.js'

// On a desktop header the theme switch lives in the Account menu, so it needs a
// signed-in visitor: a signed-out one has no popover (Log in opens the dialog).
async function openAccountMenu(page) {
  await page.getByRole('button', { name: 'Account and settings' }).click()
  await expect(page.locator('#pnav-account-pop .theme-seg')).toBeVisible()
}

const SEG = '.theme-seg'
const btn = (v) => `${SEG} [data-theme-choice="${v}"]`

// WHERE THE APP HEADER'S COPY OF THE CONTROL LIVES, which is no longer `/`.
//
// The four tests that drive `.pnav-more` / `.pnav-sheet-theme` ran on the
// homepage. `/` and `/home` render src/pages/Spectrum.jsx since the route swap,
// and Spectrum mounts `<PillNav variant="spectrum" />` — SpectrumNav — so there
// is no meatball and no `.pnav-sheet` on that page at all.
//
// THE PHONE TEST HAD ALREADY GONE HALF-VACUOUS because of it: its first
// assertion is that `.pnav-more` is NOT visible at 390, and that became true of
// the front door at EVERY width the moment Home.jsx was deleted — so it would
// have reported "the popover is correctly hidden on a phone" about a page with
// no popover on it. Re-pointing restores the measurement it was making.
//
// /discover renders the app header unchanged: measured, one `.pnav-more`, one
// `.theme-seg` in its panel, and at 390 the meatball hidden with the sheet's
// `.pnav-sheet-theme .theme-seg` behind [aria-label="Open menu"].
//
// The marketing bar on the sales pages carries no theme control at all, so the
// front door is not one of the places this file drives; 96-spectrum-nav pins
// that the bar has none.
const NAV_ROUTE = '/discover'

// A route that follows the visitor's choice. `/` and `/home` do not: they are
// dark in both colour schemes, so a "follows the device" check cannot run there.
const SCHEME_ROUTE = '/tools'

const themeOf = (page) => page.evaluate(() => document.documentElement.getAttribute('data-theme'))
const storedOf = (page) => page.evaluate(() => {
  try { return localStorage.getItem('vs-t') } catch { return 'THREW' }
})

/** Every control the visitor can actually see, whatever the width. */
async function visibleSegments(page) {
  return page.evaluate((sel) => Array.from(document.querySelectorAll(sel))
    .filter((el) => el.getBoundingClientRect().width > 0).length, SEG)
}

/**
 * Record html[data-theme] from before the page's own scripts run until well
 * after hydration.
 *
 * addInitScript runs on document creation — before index.html's boot script and
 * before <html> itself exists, so nothing here may touch document.documentElement
 * eagerly (an earlier version did, threw, and silently recorded nothing). The
 * MutationObserver is rooted on `document`, which does exist that early, and the
 * first requestAnimationFrame callback runs before the first paint is committed,
 * so its reading is the theme the visitor's first frame is painted with.
 */
const PRE_PAINT_PROBE = () => {
  window.__themeLog = []
  const push = (when) => {
    const r = document.documentElement
    window.__themeLog.push({ when, theme: r ? r.getAttribute('data-theme') : null })
  }
  new MutationObserver((records) => {
    for (const r of records) if (r.attributeName === 'data-theme') push('attr-set')
  }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-theme'] })
  requestAnimationFrame(() => {
    push('first-raf')
    window.__firstPaintBg = getComputedStyle(document.body).backgroundColor
  })
  window.addEventListener('load', () => push('load'))
}

test.describe('the dark theme is reachable', () => {
  test('a visitor on a dark device gets dark, with no stored choice at all', async ({ browser }) => {
    // The exact state the audit measured landing in light: fresh profile, OS
    // dark, nothing in storage.
    const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: 1280, height: 900 } })
    const page = await ctx.newPage()
    await go(page, '/')

    expect(await themeOf(page), 'a dark device was served the light theme').toBe('dark')
    // The page must actually be painted dark, not merely carry the attribute.
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
    expect(bg, 'html[data-theme=dark] was set but the dark tokens did not apply').toBe('rgb(6, 6, 7)')
    await ctx.close()
  })

  test('a visitor on a light device still gets light', async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'light', viewport: { width: 1280, height: 900 } })
    const page = await ctx.newPage()
    await go(page, SCHEME_ROUTE)
    expect(await themeOf(page)).toBe('light')
    await ctx.close()
  })

  test('the homepage is dark on a light device, and stays dark once hydrated', async ({ browser }) => {
    // `/` and `/home` are dark in both colour schemes: the boot script writes
    // dark for them and the mounted page holds it there. A light device with
    // nothing stored is the case that tells the two apart.
    const ctx = await browser.newContext({ colorScheme: 'light', viewport: { width: 1280, height: 900 } })
    const page = await ctx.newPage()
    await go(page, '/')
    expect(await themeOf(page), 'a light device was served the light theme on the homepage').toBe('dark')
    await page.waitForTimeout(1200)
    expect(await themeOf(page), 'hydration moved the homepage off dark').toBe('dark')
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(6, 6, 7)')
    // Holding the homepage dark must not be stored as the visitor's own choice,
    // or every other route would stay dark after they leave.
    expect([null, 'system'], 'the homepage wrote an explicit theme choice').toContain(await storedOf(page))
    await ctx.close()
  })

  test('the Account menu switches the theme and the choice survives a reload', async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'light', viewport: { width: 1280, height: 900 } })
    const page = await ctx.newPage()
    await signIn(page, { plan: 'free' })
    await go(page, NAV_ROUTE)
    expect(await themeOf(page)).toBe('light')

    await openAccountMenu(page)
    await expect(page.locator(btn('dark'))).toBeVisible()
    // System is the state a visitor who has never chosen is in, and the control
    // has to SAY so — otherwise there is no way to tell it from an explicit
    // choice, and no way back to it.
    await expect(page.locator(btn('system'))).toHaveAttribute('aria-pressed', 'true')

    await page.click(btn('dark'))
    await expect.poll(() => themeOf(page), { message: 'clicking Dark did not switch the theme' }).toBe('dark')
    expect(await storedOf(page)).toBe('dark')

    // The half that a fabricated write breaks: does it survive the next visit?
    await page.reload({ waitUntil: 'domcontentloaded' })
await ready(page)
    expect(await themeOf(page), 'the chosen theme did not survive a reload').toBe('dark')
    await ctx.close()
  })

  test('signed out at desktop width the header offers no theme control and Log in opens the dialog, not a popover', async ({ browser }) => {
    // The guard that replaces "the signed-out popover carries Appearance": a
    // signed-out visitor reaches the theme in /settings or the phone sheet.
    const ctx = await browser.newContext({ colorScheme: 'light', viewport: { width: 1280, height: 900 } })
    const page = await ctx.newPage()
    await go(page, NAV_ROUTE)
    expect(await visibleSegments(page), 'a theme control is on screen in the signed-out header').toBe(0)
    await page.getByRole('button', { name: 'Log in', exact: true }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.locator('#pnav-account-pop')).toHaveCount(0)
    expect(await visibleSegments(page) , 'the dialog opened a theme control').toBe(0)
    await ctx.close()
  })

  test('System hands the decision back to the device, and is reachable from an explicit choice', async ({ browser }) => {
    // The reason three states beat two: without System there is no way to undo
    // a choice, and the device preference is unreachable forever after the
    // first click.
    const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: 1280, height: 900 } })
    const page = await ctx.newPage()
    await signIn(page, { plan: 'free' })
    await go(page, NAV_ROUTE)

    await openAccountMenu(page)
    await page.click(btn('light'))
    await expect.poll(() => themeOf(page)).toBe('light')
    expect(await themeOf(page), 'an explicit light must beat a dark device').toBe('light')

    await page.click(btn('system'))
    await expect.poll(() => themeOf(page), { message: 'System did not hand the theme back to the device' }).toBe('dark')
    expect(await storedOf(page)).toBe('system')

    await page.reload({ waitUntil: 'domcontentloaded' })
await ready(page)
    expect(await themeOf(page), 'System did not survive a reload').toBe('dark')
    await ctx.close()
  })

  test('the control is reachable on a phone, where the popover does not exist', async ({ browser }) => {
    // `.pnav-more-wrap{display:none}` below 768px is what made a finished theme
    // unreachable on a phone. The sheet is the only route there, so this asserts
    // the popover is genuinely gone AND the sheet control genuinely works.
    const ctx = await browser.newContext({
      colorScheme: 'light', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    })
    const page = await ctx.newPage()
    await go(page, NAV_ROUTE)

    expect(await page.locator('.pnav-avatar-btn, .pnav-loginpill').first().isVisible().catch(() => false)
      && await page.locator('#pnav-account-pop').count(),
      'an account popover is open at 390 — this test is no longer measuring the phone case').toBeFalsy()
    expect(await visibleSegments(page), 'a theme control was on screen before the sheet was opened').toBe(0)

    await page.locator('nav.pnav-tabs .pnav-tab--menu').click()
    await expect(page.locator(`.pnav-sheet-theme ${SEG}`)).toBeVisible()
    await page.locator(`.pnav-sheet-theme ${btn('dark')}`).click()
    await expect.poll(() => themeOf(page), { message: 'the sheet control did not switch the theme' }).toBe('dark')

    await page.reload({ waitUntil: 'domcontentloaded' })
await ready(page)
    expect(await themeOf(page)).toBe('dark')
    await ctx.close()
  })

  test('/settings offers the theme beside reduced motion', async ({ browser }) => {
    // Settings said "your light or dark theme lives in the top-nav settings
    // menu" while offering exactly one appearance control. It offers two now.
    const ctx = await browser.newContext({ colorScheme: 'light', viewport: { width: 1280, height: 900 } })
    const page = await ctx.newPage()
    await go(page, '/settings')
    await page.click('#settab-accessibility')

    const panel = page.locator('#set-accessibility')
    await expect(panel.locator(SEG)).toBeVisible()
    // A switch named by the words beside it (it was a pressed button whose
    // aria-label said "Toggle reduced motion").
    await expect(panel.getByRole('switch', { name: 'Reduced motion' })).toBeVisible()

    await panel.locator(btn('dark')).click()
    await expect.poll(() => themeOf(page), { message: '/settings could not switch the theme' }).toBe('dark')
    await ctx.close()
  })

  test('all three states are offered, and exactly one reads as chosen', async ({ page }) => {
    await signIn(page, { plan: 'free' })
    await go(page, NAV_ROUTE)
    await openAccountMenu(page)
    const seg = page.locator('#pnav-account-pop .theme-seg')
    await expect(seg.locator('button')).toHaveCount(3)
    await expect(seg).toHaveAttribute('aria-label', 'Theme')

    for (const v of ['light', 'dark', 'system']) {
      await seg.locator(`[data-theme-choice="${v}"]`).click()
      const pressed = await seg.locator('[aria-pressed="true"]').count()
      expect(pressed, `${pressed} buttons read as pressed after choosing ${v}; exactly one must`).toBe(1)
      await expect(seg.locator(`[data-theme-choice="${v}"]`)).toHaveAttribute('aria-pressed', 'true')
    }
  })

  const DARK_BG = 'rgb(6, 6, 7)'
  const LIGHT_BG = 'rgb(245, 245, 242)' // #F5F5F2, the App file's light page
  for (const [scheme, route, expected, bg] of [
    ['dark', SCHEME_ROUTE, 'dark', DARK_BG],
    ['light', SCHEME_ROUTE, 'light', LIGHT_BG],
    ['dark', '/', 'dark', DARK_BG],
    ['light', '/', 'dark', DARK_BG], // the homepage ignores the device scheme
  ]) {
    test(`on a ${scheme} device the FIRST painted frame of ${route} is already ${expected}`, async ({ browser }) => {
      // The whole reason the theme is resolved in a synchronous boot script
      // rather than left to React. If the boot script and ThemeContext ever
      // disagree, this is where it shows up as a visible colour change.
      const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 1280, height: 900 } })
      await ctx.addInitScript(PRE_PAINT_PROBE)
      const page = await ctx.newPage()
      await go(page, route)
      // Long enough for hydration to have had every chance to disagree.
      await page.waitForTimeout(1200)

      const seen = await page.evaluate(() => ({
        log: window.__themeLog,
        firstPaintBg: window.__firstPaintBg,
        settledBg: getComputedStyle(document.body).backgroundColor,
      }))
      const values = [...new Set(seen.log.map((e) => e.theme).filter(Boolean))]
      const timeline = seen.log.map((e) => `${e.when}=${e.theme}`).join(' -> ')

      expect(seen.log.length, 'the pre-paint probe recorded nothing, so this test proved nothing')
        .toBeGreaterThan(0)
      expect(values, `html[data-theme] changed during load (${timeline}) — that is a visible flash`)
        .toEqual([expected])
      expect(seen.firstPaintBg, `the first frame was painted ${seen.firstPaintBg} and settled at ${seen.settledBg}`)
        .toBe(bg)
      expect(seen.firstPaintBg).toBe(seen.settledBg)
      await ctx.close()
    })
  }

  test('nothing writes the retired vs-t-lightreset key any more', async ({ browser }) => {
    // While that flag was being written, the first load of every fresh profile
    // force-reset the stored theme to light — so the control above would have
    // been a no-op for exactly one visit, which is the hardest kind of bug to
    // believe a report of.
    const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: 1280, height: 900 } })
    const page = await ctx.newPage()
    await go(page, '/')
    const keys = await page.evaluate(() => {
      try { return Object.keys(localStorage) } catch { return ['THREW'] }
    })
    expect(keys, `localStorage holds ${JSON.stringify(keys)}`).not.toContain('vs-t-lightreset')
    await ctx.close()
  })
})
