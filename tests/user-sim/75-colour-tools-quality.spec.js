// The 2026-09-11 quality pass over the six COLOUR tools — /create/color,
// /create/palette, /create/semantic-color, /create/tint, /create/gradient and
// /create/contrast — rating every aspect of each out of ten and holding what
// the rating moved.
//
// HOW THE RATINGS WERE TAKEN. Every surface was rendered at 320, 390, 430, 768,
// 1024, 1097, 1120, 1136, 1280, 1440 and 1920, in both themes, with reduced
// motion on and off, signed out, signed in free with a saved project, at the
// free save cap of three, as Pro, with a long project name, and with every
// panel and popover each tool has open — 132 structural cells, 703 text nodes
// measured for contrast per theme, and a tab walk of every stop on every page.
// What that found, and what stayed clean, is in the PR body. Four of the
// findings are held here.
//
// WHAT WAS CLEAN AND IS NOT RE-ASSERTED HERE, because 68-core-tools-breakpoints
// and 64-computed-style-snapshot already own it: zero horizontal overflow in
// any of the 132 cells, zero contrast failures in either theme (the probe was
// mutation-proved on every route by injecting a 2.81:1 node, which it caught
// each time), a visible focus indicator on all 64 tab stops, and no reflow
// break at 200% zoom.
//
// TWO MEASUREMENTS THAT LOOKED LIKE DEFECTS AND WERE NOT, recorded so the next
// sweep does not re-raise them:
//
//   · `.cpk-hue` read 23.6px tall inside a freshly opened picker. The popover
//     rises in at `scale(.985)`; settled on the animation layer it is 24.00px.
//     That is why every measurement below waits for `getAnimations()` to finish
//     rather than for a timeout.
//   · `.ggn-handle` is 20x20 at every width, and CONFORMS: WCAG 2.5.8's
//     Spacing exception applies. Measured on the rendered page, the three
//     handles sit 364.4px apart and the nearest target of any other kind is
//     113.3px away, so a 24px circle centred on each intersects nothing.
//     Enlarging them would put a 24px puck on a 12px track for no gain.
//
// `test` comes from ./base.js, not @playwright/test — that is where Google One
// Tap is stubbed on the browser fixture.
import { test, expect } from './base.js'
import { go, watch, signIn, openGradientControls } from './helpers.js'

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

/** WCAG 2.2 AA 2.5.8 (Target Size, Minimum). */
const MIN_TARGET = 24

/** A context at an exact width: real touch metrics under 700, a desktop above. */
async function at(browser, width, theme = 'light') {
  const ctx = await browser.newContext(width < 700
    ? { viewport: { width, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: IOS_UA }
    : { viewport: { width, height: 900 } })
  await ctx.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* private mode */ } }, theme)
  return { ctx, page: await ctx.newPage() }
}

/**
 * Read only once the page has stopped moving.
 *
 * Not a timeout: `.pop`, `.plb-menu` and this page's own save panel all rise in
 * with a transform, and a rect taken two frames after a click is short by the
 * whole entrance. Waiting on the animation layer itself is the only read that
 * is true both for a viewer with motion and for one without.
 *
 * AN ANIMATION THAT NEVER FINISHES IS NOT AN UNSETTLED ONE, and the first
 * version of this helper did not know the difference, so it timed out on
 * twenty-five of these tests. Two kinds are skipped, both named by what they
 * are rather than by which element carries them:
 *
 *   · Infinite ones. `.stc-scene-ico--spin`, the pending role's turning icon,
 *     declares `iterations: Infinity` and is meant to.
 *   · SCROLL-DRIVEN ones. `.rail-overflow` fades its own edges with
 *     `animation-timeline: scroll(self inline)` — on `.ggn-presets`, on
 *     `.plb-toolbar-group` and on every other overflow rail in the app. Its
 *     progress is a scroll position, not a clock, so `playState` stays
 *     'running' for as long as the rail exists and `getTiming().duration` is
 *     the string 'auto'. Waiting for it is waiting for the user to scroll.
 *
 * What is left is exactly what a measurement has to wait for: the time-driven
 * animations that move a box and stop.
 */
async function settled(page) {
  await page.waitForFunction(
    () => document.getAnimations().every((a) => {
      if (a.playState === 'finished' || a.playState === 'idle') return true
      if (a.timeline && a.timeline !== document.timeline) return true   // scroll/view timeline
      try { return a.effect?.getTiming?.().iterations === Infinity } catch { return true }
    }),
    null, { polling: 'raf', timeout: 6000 },
  )
  await page.evaluate(async () => {
    for (let round = 0; round < 3; round++) {
      await document.fonts.ready
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    }
  })
}

/**
 * Every operable control inside `root` that is smaller than 24px in either
 * direction, with the criterion's two documented exceptions applied the same
 * way 58-target-size-24 applies them.
 *
 * A checkbox or radio wrapped in its own <label> is measured by the LABEL: the
 * label is the target, and /create/tint's `.tt-check` is a 13px box inside a
 * 24px label that is entirely clickable. Measuring the input there would report
 * a conforming control as a defect, which is how a check gets switched off.
 */
const UNDERSIZED = ([root, minimum]) => {
  const shown = (el) => {
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false
    return el.getClientRects().length > 0
  }
  const scope = document.querySelector(root)
  if (!scope) return [{ error: `no element matches ${root}` }]
  const out = []
  for (const el of scope.querySelectorAll('a[href], button, [role=button], [role=tab], select, summary, input:not([type=hidden]), textarea')) {
    if (!shown(el) || el.disabled) continue
    if (getComputedStyle(el).pointerEvents === 'none') continue
    // An inert subtree holds no targets — it is a depiction, not a control.
    if (el.closest('[inert]')) continue
    let r = el.getBoundingClientRect()
    const label = el.closest('label')
    if (label && (el.type === 'checkbox' || el.type === 'radio')) r = label.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) continue
    if (r.width >= minimum && r.height >= minimum) continue
    // WCAG 2.5.8 "Inline": a link whose size is constrained by the sentence
    // around it. Inline-level display is part of that and is not optional -
    // a flex or block link sets its own height, so being under 24px there is a
    // decision rather than a constraint. See 58-target-size-24 for the 23
    // homepage measurements the looser form waived.
    if (el.tagName === 'A' && el.parentElement
      && getComputedStyle(el).display.startsWith('inline')
      && (el.parentElement.innerText || '').trim().length > (el.innerText || '').trim().length + 3) continue
    out.push({
      sel: `${el.tagName.toLowerCase()}.${(el.className || '').toString().slice(0, 44)}`,
      name: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30),
      w: +r.width.toFixed(1), h: +r.height.toFixed(1),
    })
  }
  return out
}

// ─────────────────────────────────────────────────────────────────────────────
// /create/semantic-color — the scenes on the stage
// ─────────────────────────────────────────────────────────────────────────────
//
// The stage draws the user's four roles as small products (Orders, Checkout, Status page), once
// in the mode its Light / Dark switch names. Nothing in them does anything: each is one image
// (`role="img"`, named "<Scene> scene in <mode> mode", described by a line that says each role's
// ratio) around an inert body.
//
// The fault this pins: a depiction built from real <input> and <button> elements carrying only
// `tabIndex={-1}` leaves them in the accessibility tree. A screen reader user meets "Project
// slug, edit text", "Update card, button" and "Learn more, button": operable-sounding controls
// that go nowhere. (The scenes are now App screen, Form and States; the old Status page scene is retired. The States scene is the one scene that is meant to be tried: it carries one
// live button per role, and is not asserted as a depiction here.)
//
// MUTATION: remove `inert` from `.ss-fig-in` in src/components/tool-previews/semantic/scenes.jsx and the
// test below goes red on its inert assertion; draw a <button> into a scene and it goes red on
// the control count.
test('the semantic-colour scenes are depictions, not controls that do nothing', async ({ browser }) => {
  const { ctx, page } = await at(browser, 1440)
  watch(page, 'someone reading this page with a screen reader')
  await go(page, '/create/semantic-color')
  await settled(page)

  const stage = page.getByRole('region', { name: 'Scenes' })
  await expect(stage).toBeVisible()
  for (const scene of ['App screen', 'Form']) {
    await page.getByRole('tablist', { name: 'Previews' }).first().getByRole('tab', { name: new RegExp(`^${scene}`) }).click()
    // BOTH of the stage's modes: the switch repaints the same nodes.
    for (const mode of ['Light', 'Dark']) {
      await page.getByRole('group', { name: 'Preview theme' }).getByRole('button', { name: mode, exact: true }).click()
      const fig = stage.getByRole('img', { name: `${scene} scene in ${mode.toLowerCase()} mode` })
      // POSITIVE CONTROL: the depiction rendered, in the mode asked for, with a described
      // measurement for every role (so it is not an empty frame that passes for want of controls).
      await expect(fig).toBeVisible()
      await expect(page.locator('.stc-frame:not(.is-thumb)')).toHaveAttribute('data-theme', mode.toLowerCase())
      const describedBy = await fig.getAttribute('aria-describedby')
      await expect(page.locator(`[id="${describedBy}"]`)).toContainText(`In ${mode.toLowerCase()} mode.`)
      await expect(page.locator(`[id="${describedBy}"]`)).toContainText('Success: lowest pair')
      await expect(page.locator(`[id="${describedBy}"]`)).toContainText('Information: lowest pair')

      // THE ASSERTION: nothing in it is a control, and the whole of it is inert.
      const body = fig.locator('.ss-fig-in')
      const drawn = await body.evaluate((el) => el.querySelectorAll('button, input, select, a[href], [role=button]').length)
      expect(drawn, `a control was drawn into the ${scene} depiction in ${mode}`).toBe(0)
      expect(await body.evaluate((el) => el.hasAttribute('inert')), `the ${scene} depiction in ${mode} is not inert`).toBe(true)
    }
  }

  await ctx.close()
})

// Every width the sweep covered, in both themes: the page carries no target
// under 24px. Before the change `.stc-sc-ghost` (71.7x21.0) and `.stc-sc-link`
// (54.3x14.0) were present in all 22 cells, and the Load chips added two more
// in every signed-in cell.
// The count of controls the sweep must have examined is the page's real count, not the old page's
// 40+: the ramps (forty tone cells) and the seven pills per role are gone (SPEC section 2). On a
// phone (under 768) three of the four roles are collapsed accordion rows, so the first read
// finds 19; each role is then opened in turn and read again, so a control inside a collapsed row
// is still measured. Wider, the whole rail is open and the page has 41 to 42 (the bar is 35 so one control more or less is not a false alarm).
for (const width of [320, 390, 430, 768, 1024, 1097, 1120, 1136, 1280, 1440, 1920]) {
  test(`/create/semantic-color has no target under 24px at ${width}`, async ({ browser }) => {
    const { ctx, page } = await at(browser, width)
    watch(page, 'someone using this on a phone, pressing with a thumb')
    await signIn(page, { plan: 'free', projects: 2 })
    await go(page, '/create/semantic-color')
    await settled(page)

    // POSITIVE CONTROL: the measurement examined a real number of controls.
    const phone = width < 1200 // below 1200px the role rail is in the Roles sheet
    const examined = await page.evaluate(() => document.querySelectorAll('main a[href], main button, main input, main select, main [role=button]').length)
    // A phone's role rail is in the Roles sheet, so the resting page has 13 to 14 controls (toolbar,
    // dock, stage); the rail's are measured once the sheet is open, below.
    expect(examined, `${width}: nothing to measure`).toBeGreaterThan(phone ? 10 : 35)

    const small = await page.evaluate(UNDERSIZED, ['main', MIN_TARGET])
    expect(small, `${width}: control(s) under ${MIN_TARGET}px`).toEqual([])

    if (phone) {
      await page.locator('.stc-rolesbtn').click()
      await expect(page.getByRole('dialog', { name: 'Roles' })).toBeVisible()
      const toggles = page.locator('.stc-rb-toggle')
      expect(await toggles.count(), `${width}: the four role rows`).toBe(4)
      for (let i = 0; i < 4; i++) {
        await toggles.nth(i).click()
        await expect(toggles.nth(i)).toHaveAttribute('aria-expanded', 'true')
        await settled(page)
        // The open row's own controls are in the page now: its hex, colour well, More and hue chips.
        const open = await page.locator('.stc-rb-body:not([hidden]) :is(button, input)').count()
        expect(open, `${width}: role ${i + 1} opened with its controls`).toBeGreaterThanOrEqual(5)
        const smallOpen = await page.evaluate(UNDERSIZED, ['main', MIN_TARGET])
        expect(smallOpen, `${width}: control(s) under ${MIN_TARGET}px with role ${i + 1} open`).toEqual([])
      }
    }
    await ctx.close()
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// /create/semantic-color — the Save panel (ProjectPanel)
// ─────────────────────────────────────────────────────────────────────────────
//
// Save is a row of the toolbar's More menu (SPEC section 3.1); choosing it opens ProjectPanel,
// a labelled dialog ("Save to a project") on desktop and tablet and a bottom sheet on a phone.
// The old page's own `.stc-save-trigger` is gone, so "says it is open" is now carried by the
// More button (aria-haspopup, aria-expanded) and the panel's role and name.
//
// The contract `src/hooks/usePopover.js` exists to give, and which the first version of this
// panel did not have: Escape closes it AND hands focus back, a press anywhere else closes it,
// and the panel is named.
//
// MUTATION: drop `usePopover(true, close)` out of ProjectPanel.jsx and the Escape and outside-press
// assertions below go red.
async function openSavePanel(page) {
  const more = page.getByRole('button', { name: 'More', exact: true })
  await more.click()
  await page.getByRole('dialog', { name: 'More' }).getByRole('button', { name: 'Save', exact: true }).click()
  return more
}

test('the Save panel says it is open, and Escape closes it', async ({ browser }) => {
  const { ctx, page } = await at(browser, 1440)
  watch(page, 'someone saving a state palette into a project, by keyboard')
  await signIn(page, { plan: 'free', projects: 2 })
  await go(page, '/create/semantic-color')
  await settled(page)

  const more = page.getByRole('button', { name: 'More', exact: true })
  await expect(more).toBeVisible()
  // POSITIVE CONTROL: shut, the opener says so rather than saying nothing.
  await expect(more).toHaveAttribute('aria-expanded', 'false')
  await expect(more).toHaveAttribute('aria-haspopup', 'dialog')
  await expect(page.getByRole('dialog', { name: 'Save to a project' })).toHaveCount(0)

  await openSavePanel(page)
  await settled(page)
  const panel = page.getByRole('dialog', { name: 'Save to a project' })
  await expect(panel).toBeVisible()
  // Opening moves focus INTO the panel, so a keyboard user does not tab through the page first.
  expect(await page.evaluate(() => !!document.activeElement?.closest('.stc-save-panel')), 'focus did not move into the panel').toBe(true)

  await page.keyboard.press('Escape')
  await settled(page)
  await expect(page.locator('.stc-save-panel')).toHaveCount(0)

  await ctx.close()
})

// Escape closes the panel AND hands focus back to the control that opened it (the toolbar's More
// button): dropping focus to <body> is the half that gets forgotten, and some screen readers
// announce it as a page change. Kept apart from the test above so a fault here cannot hide the
// outside-press test below it.
test('the Save panel hands focus back to More when Escape closes it', async ({ browser }) => {
  const { ctx, page } = await at(browser, 1440)
  watch(page, 'someone saving a state palette into a project, by keyboard')
  await signIn(page, { plan: 'free', projects: 2 })
  await go(page, '/create/semantic-color')
  await settled(page)

  await openSavePanel(page)
  await settled(page)
  await expect(page.locator('.stc-save-panel')).toBeVisible()
  await page.keyboard.press('Escape')
  await settled(page)
  await expect(page.locator('.stc-save-panel')).toHaveCount(0)
  expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.tagName),
    'Escape closed the panel but dropped focus').toBe('More')

  await ctx.close()
})

test('a press outside closes the Save panel', async ({ browser }) => {
  const { ctx, page } = await at(browser, 1440)
  watch(page, 'someone saving a state palette into a project')
  await signIn(page, { plan: 'free', projects: 2 })
  await go(page, '/create/semantic-color')
  await settled(page)

  await openSavePanel(page)
  await settled(page)
  await expect(page.locator('.stc-save-panel')).toBeVisible()
  await page.mouse.click(20, 500)
  await settled(page)
  await expect(page.locator('.stc-save-panel')).toHaveCount(0)

  await ctx.close()
})

test('the project-name field has a name, not only a placeholder', async ({ browser }) => {
  const { ctx, page } = await at(browser, 1440)
  watch(page, 'someone naming a project with a screen reader on')
  await signIn(page, { plan: 'free', projects: 1 })
  await go(page, '/create/semantic-color')
  await settled(page)
  await openSavePanel(page)
  await settled(page)

  const field = page.locator('.stc-save-input')
  await expect(field).toBeVisible()
  // POSITIVE CONTROL: it is the field that takes the name, not some other input.
  await expect(field).toHaveAttribute('placeholder', 'Name this project')
  // THE ASSERTION. A placeholder is not an accessible name: it is removed from
  // the box the moment a character is typed, and several screen readers do not
  // announce it at all.
  expect(await field.evaluate((el) => {
    const byFor = el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)
    return el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || (el.closest('label') ? 'wrapping-label' : '') || (byFor ? 'label-for' : '')
  }), 'the only thing naming this field is its placeholder').toBe('Project name')
  // And the browser's own role-and-name computation agrees.
  await expect(page.getByRole('textbox', { name: 'Project name' })).toHaveCount(1)

  await ctx.close()
})

// ─────────────────────────────────────────────────────────────────────────────
// /create/semantic-color — the free cap's refusal
// ─────────────────────────────────────────────────────────────────────────────
//
// It went out through `toast?.(err.message)`, which is the SUCCESS toast.
// Measured 2026-09-11 signed in free with three saved projects: the class was
// `toast toast-success show`, the ground was white, the message read "Free plan
// saves up to 3 projects — go Pro for unlimited.", it held for 1.8 seconds and
// there was nothing to press. That is the fault #436 named and #437 fixed on
// the Palette Builder and on /projects; this page still had it.
//
// MUTATION: put `toast?.(err.message)` back in ProjectPanel's `commit` (in place of
// `setError`) and this goes red on the missing inline refusal.
test('at the free cap the refusal stays under the field, with a way to Pro', async ({ browser }) => {
  const { ctx, page } = await at(browser, 1440)
  watch(page, 'a free user who has already saved three projects')
  await signIn(page, { plan: 'free', projects: 3 })   // the cap is 3 (config/plans.js)
  await go(page, '/create/semantic-color')
  await settled(page)
  await openSavePanel(page)
  await settled(page)

  // POSITIVE CONTROL: a save is actually attempted. Without a name typed the
  // commit returns early and nothing below would mean anything.
  await page.locator('.stc-save-input').fill('A fourth project')
  await expect(page.locator('.stc-save-input')).toHaveValue('A fourth project')
  await page.locator('.stc-save-go').click()
  await settled(page)

  const refusal = page.locator('[data-testid="semantic-save-refusal"]')
  await expect(refusal).toBeVisible()
  // ProjectContext's own words, not a sentence written here.
  await expect(refusal).toContainText('Free plan saves up to 3 projects')
  await expect(refusal).toHaveAttribute('role', 'alert')
  await expect(refusal.locator('a[href="/plans"]')).toBeVisible()
  // Under the field it refused, not above it or beside it.
  const [fieldBox, refusalBox] = [await page.locator('.stc-save-input').boundingBox(), await refusal.boundingBox()]
  expect(refusalBox.y, 'the refusal sits under the name field').toBeGreaterThanOrEqual(fieldBox.y + fieldBox.height - 1)

  // The panel stays open with the name still in it — the user has not lost
  // their typing to a refusal.
  await expect(page.locator('.stc-save-panel')).toBeVisible()
  await expect(page.locator('.stc-save-input')).toHaveValue('A fourth project')

  // And the refusal is NOT also delivered as a success.
  const toast = await page.evaluate(() => {
    const t = document.querySelector('.toast')
    return t ? { cls: t.className, text: (t.querySelector('.toast-msg')?.textContent || '').trim() } : null
  })
  expect(toast?.text || '', 'the cap refusal is still going out as a toast as well').not.toContain('Free plan saves')
  if (toast) expect(toast.cls, 'a refusal is showing in the success toast').not.toMatch(/toast-success.*\bshow\b/)

  await ctx.close()
})

// ─────────────────────────────────────────────────────────────────────────────
// /create/gradient — the stop's hex field
// ─────────────────────────────────────────────────────────────────────────────
//
// A real editable text field, 17.0px tall above 640 and 21.0px below it, at
// every width in both themes. Neither of 2.5.8's exceptions reaches an <input>
// flanked by two adjacent controls.
//
// MUTATION: drop `min-height:24px` from `input.grd-hex` in
// src/styles/global.css and every width below goes red.
for (const width of [320, 390, 430, 768, 1024, 1097, 1120, 1136, 1280, 1440, 1920]) {
  test(`the gradient stop's hex field is at least 24px tall at ${width}`, async ({ browser }) => {
    const { ctx, page } = await at(browser, width)
    watch(page, 'someone typing a hex into a gradient stop on a phone')
    await go(page, '/create/gradient')
    // The stop editor is in the Controls sheet on a phone (a no-op from 768 up).
    await openGradientControls(page)
    await settled(page)

    // POSITIVE CONTROL: the rebuilt screen edits the SELECTED
    // stop in one field under the swatches; a page that rendered no stop
    // editor cannot pass.
    const fields = page.locator('input.grd-hex')
    await expect(fields).toHaveCount(1)
    await expect(fields.first()).toBeVisible()

    const boxes = await page.evaluate(() => [...document.querySelectorAll('input.grd-hex')].map((el) => {
      const r = el.getBoundingClientRect()
      return { name: el.getAttribute('aria-label'), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }
    }))
    for (const b of boxes) {
      expect(b.h, `${width}: ${b.name} is ${b.h}px tall`).toBeGreaterThanOrEqual(MIN_TARGET)
    }

    // The fix must not have cost the field its width — the hex is 67.2px of
    // text in an 80.0px box at 320, and clipping it renders a plausible but
    // WRONG colour ("#7C3AED" as "#7C3AE"), which is the fault the rule's own
    // note records.
    const clipped = await page.evaluate(() => [...document.querySelectorAll('input.grd-hex')]
      .filter((el) => el.scrollWidth > el.clientWidth).map((el) => `${el.getAttribute('aria-label')} ${el.scrollWidth}>${el.clientWidth}`))
    expect(clipped, `${width}: the hex value is clipped`).toEqual([])

    await ctx.close()
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// What the sweep found clean, held so a later change cannot quietly undo it
// ─────────────────────────────────────────────────────────────────────────────
//
// /create/palette, /create/tint and /create/contrast came out of the sweep with
// nothing under 24px at any width in either theme. That is worth ONE assertion
// rather than none: they are the three surfaces most likely to grow a control
// next, and each has a class of control the others do not (a swatch toolbar, a
// ramp cell grid, a fix row).
for (const route of ['/create/palette', '/create/tint', '/create/contrast']) {
  test(`${route} carries no target under 24px at 390 and 1440`, async ({ browser }) => {
    for (const width of [390, 1440]) {
      const { ctx, page } = await at(browser, width)
      watch(page, 'someone using this on a phone, pressing with a thumb')
      await go(page, route)
      await settled(page)
      const examined = await page.evaluate(() => document.querySelectorAll('main a[href], main button, main input, main select').length)
      expect(examined, `${route} @${width}: nothing to measure`).toBeGreaterThan(5)
      const small = await page.evaluate(UNDERSIZED, ['main', MIN_TARGET])
      expect(small, `${route} @${width}: control(s) under ${MIN_TARGET}px`).toEqual([])
      await ctx.close()
    }
  })
}
