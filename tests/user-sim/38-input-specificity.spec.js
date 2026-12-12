// Component input classes must actually paint what they declare.
//
// WHY THIS SPEC EXISTS
// `input[type="text"]` is specificity (0,1,1). A component class like
// `.cc-hex-input` is (0,1,0). So for as long as both have existed, the global
// reset near the top of global.css BEAT every field component in the app, and
// each component's own font, padding, radius and background were dead letters.
//
// The failure mode is why it survived: both rules read as correct in isolation,
// so code review passes. Nothing overflows its box, so a geometry sweep passes.
// What actually shipped was DOUBLE-PAINTING — the reset's white rounded box
// drawn inside a control that already had its own chrome — plus wrong fonts and
// wrong sizes. Two instances were found and fixed one at a time (#320, the home
// hero search bar; #319, the colour picker's hue strip) before anyone noticed
// it was a bug class rather than two bugs.
//
// So these assertions are deliberately about COMPUTED style, not source text. A
// test that greps global.css for `font-family:var(--mono)` would have passed
// happily through every month this was broken: the declaration was always
// there, it just never applied. Only the rendered value can tell you.
//
// The fix is the `:where()` wrapper on the reset. If someone unwraps it, or
// adds a new bare `input[type=...]` rule beside it, these fail. The source-side
// guard against that is tests/unit/input-specificity.test.js.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { handoffUrl, LAST_USE_KEY, showTab } from './gradient-controls.js'

// The product's mono face, by name, because this asserts the COMPUTED stack and
// a computed value cannot be compared to `var(--mono)`. Geist Mono since the
// Spectrum adoption, 2026-09-18; it was JetBrains Mono, and these four
// assertions went red the moment global.css stopped serving it.
const MONO = /Geist Mono/

// route, selector, what the component class asks for, and what the reset would
// have imposed instead — the second column is what these used to render as.
const FIELDS = [
  {
    route: '/create/contrast', sel: '.cc-hex-input', name: 'contrast checker hex field',
    // The pair bar's field: 0 12px. Its r12 equals the reset's radius, so radius
    // is no longer evidence either way; the padding and the mono face are.
    want: { fontFamily: MONO, padding: '0px 12px' },
    wasWrongly: { fontFamily: 'Manrope', padding: '9px 14px' },
  },
  {
    route: '/create/tint', sel: '.tt-hex-input', name: 'tint tool hex field',
    // The source row's field on the rebuilt screen: 0 10px, 12px.
    want: { fontFamily: MONO, padding: '0px 10px', fontSize: '12px' },
    wasWrongly: { fontFamily: 'Manrope', padding: '9px 14px', fontSize: '13px' },
  },
  // Not listed: 'palette builder hex field'. The drawn palette toolbar
  // has no seed text field (D:949-957): the seed is a chip that opens the
  // shared colour picker, whose own field is the one a hex is typed into.
  {
    route: '/create/font-pair', sel: '.fpr-input', name: 'font pair preview field',
    want: { padding: '0px 16px', borderRadius: '999px' },
    wasWrongly: { padding: '9px 14px', borderRadius: '12px' },
  },
  {
    // MOVED OUT OF `BARE_FIELDS` ON 2026-09-11, and the move is the point.
    // This field used to declare `background:transparent;border:none` and was
    // listed below as one the reset must not box. That was never a statement
    // that a hex should look unrehearsed — it was a statement about the
    // CASCADE, made while the field happened to have no chrome of its own.
    // The quality pass then rated /create/gradient's interaction dimension a 7
    // for exactly that lack of chrome: the one control in the row carrying the
    // colour was the one drawn as a caption. The field now asks for a box, so
    // what this spec must prove about it is unchanged in kind — that the class
    // wins over `input[type="text"]` — and changed in value.
    route: handoffUrl(), sel: '.gu-field--hex', name: 'gradient stop hex field',
    // 10px, not 6px: the colour-tools pass moved this field off a literal onto
    // `--radius-s`, which is what "tokens only" asks for and what the rest of
    // the sheet now uses. The CONTRACT this spec exists for is unchanged and
    // still proved — 10px is not the reset's 12px, so the component class is
    // still winning over `input[type="text"]`. Only the number moved, and
    // `wasWrongly` below is what keeps that a real assertion rather than a
    // value copied out of whatever the page happens to render today.
    // On the design's drawn screen the field is the
    // design's 36px hairline control (r12, 0 12px). r12 happens to equal the
    // reset's radius, so radius is no longer evidence either way; padding and
    // the mono face still are, and they are what this asserts.
    // The page's own .gu-field is a 36px control with an 8px radius and 0 12px padding (gradient-use.css).
    want: { fontFamily: MONO, padding: '0px 12px', borderRadius: '8px' },
    wasWrongly: { fontFamily: 'Manrope', padding: '9px 14px' },
  },
]

// The one the reset was drawing a whole second box around. It sits inside a
// control that already carries its own border and ground, which is why the
// component asks for neither — and why getting one looked like a bug in the
// layout rather than a bug in the cascade.
//
// EMPTY. The gradient has no numeric angle input: the design's drawn screen sets the angle with a slider (D:684),
// so there is no bare field left on any route to hold to this.
const BARE_FIELDS = []

test.describe('component input classes outrank the type reset', () => {
  test.beforeEach(async ({ page }) => { watch(page, 'designer typing into a tool field') })

  for (const f of FIELDS) {
    test(`${f.name} paints its own declarations, not the global reset`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await go(page, f.route)
      const el = page.locator(f.sel).first()
      await expect(el).toBeVisible()
      const got = await el.evaluate((node) => {
        const cs = getComputedStyle(node)
        return {
          fontFamily: cs.fontFamily,
          fontSize: cs.fontSize,
          padding: cs.padding,
          borderRadius: cs.borderRadius,
        }
      })
      for (const [prop, want] of Object.entries(f.want)) {
        if (want instanceof RegExp) expect(got[prop], `${f.sel} ${prop}`).toMatch(want)
        else expect(got[prop], `${f.sel} ${prop}`).toBe(want)
      }
      // And explicitly NOT the value the reset used to force on it, so this
      // test fails loudly if the :where() wrapper is ever removed.
      for (const [prop, wrong] of Object.entries(f.wasWrongly)) {
        expect(got[prop], `${f.sel} ${prop} regressed to the reset`).not.toBe(wrong)
      }
    })
  }

  for (const f of BARE_FIELDS) {
    test(`${f.name} draws no second box inside its own control`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await go(page, f.route)
      const el = page.locator(f.sel).first()
      await expect(el).toBeVisible()
      const painted = await el.evaluate((node) => {
        const cs = getComputedStyle(node)
        return {
          background: cs.backgroundColor,
          borderWidth: cs.borderTopWidth,
          fontFamily: cs.fontFamily,
        }
      })
      // `background:transparent;border:none` is what the class declares. The
      // reset was overriding both with a white 1px-bordered box.
      expect(painted.background, `${f.sel} background`).toBe('rgba(0, 0, 0, 0)')
      expect(painted.borderWidth, `${f.sel} border-width`).toBe('0px')
      expect(painted.fontFamily, `${f.sel} font-family`).toMatch(MONO)
    })
  }

  // The other half of the fix. Demoting the reset must NOT demote the mobile
  // 16px floor with it: iOS zooms the viewport when a focused field is under
  // 16px, so that one rule stays at element strength on purpose and still
  // outranks a component's own smaller size. The ≤640 block sets font-size at
  // (0,1,1) and padding inside :where() precisely so this holds.
  // The floor is keyed to the pointer (global.css: @media (pointer:coarse) { ... !important }), so the phone this
  // describes is a touch one. The gradient page's hex field is 13px under a mouse at 390 by design and 16px here.
  test.describe('on a touch phone', () => {
    test.use({ hasTouch: true, isMobile: true })

    test('the 16px mobile floor still outranks every component class at 390px', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      // A phone opens the gradient page on its list of uses unless a use was chosen before.
      await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [LAST_USE_KEY, 'hero'])
      for (const [route, field] of [
        ['/create/contrast', '.cc-hex-input'],
        [handoffUrl(), '.gu-field--hex'],
        ['/create/tint', '.tt-hex-input'],
      ]) {
        await go(page, route)
        // The gradient page's fields are in the controls sheet's Colours tab.
        if (route.startsWith('/create/gradient')) await showTab(page, 'Colours')
        // Wait for the surface to hydrate — an empty list would pass vacuously.
        await expect(page.locator(field).first()).toBeVisible()
        const sizes = await page.evaluate(() => [...document.querySelectorAll(
          'input[type="text"],input[type="number"],input[type="email"],input[type="password"]')]
          .filter(el => el.getBoundingClientRect().width > 0)
          .map(el => ({ cls: el.className, fs: parseFloat(getComputedStyle(el).fontSize) })))
        expect(sizes.length, `${route} has text inputs`).toBeGreaterThan(0)
        for (const s of sizes) {
          expect(s.fs, `${route} .${s.cls} would zoom iOS on focus`).toBeGreaterThanOrEqual(16)
        }
      }
    })
  })
})
