// /create/semantic-color after the overhaul (S1 to S4): the acceptance list, each
// number measured in the browser rather than read from the stylesheet.
//
//   1  the rail is 400 wide (from 1360px) and the stage 976 at 1440
//   2  no sideways scroll at 320, 390, 768 and 1440
//   3  the stage box is one height on every scene, and switching scenes or mode moves nothing
//      (the old fixed 560/620 frame heights are gone: the shared frame scales each scene's
//      logical size to the width, so the FRAME differs by scene but the box holding it does not);
//      the page does not scroll at 1440x900 and on a phone
//   4  the pairs table has 20 pair rows; each rail chip prints its table cell
//   5  no selected control wears a one-sided left border
//   (On a phone the role rail is in the Roles sheet, so role tests open it first. The Status
//   scene and the `.stc-fig` figure were retired with the redesign; see tests 5 and 7 below.)
//   6  Free: See as filters the frame and raises the Pro popup; Esc restores it
//   7  Pro: Both themes shows two frames
//   8  Vivid, Error Rose and Base 600 survive a reload
//   9  a walk of the page logs no console error
//
// Every test names the MUTATION that was applied to src/ once, seen to fail, and
// reverted. They are listed beside each test.
import { test, expect } from './base.js'
import { go, signIn } from './helpers.js'
import { openSemanticPairs } from './tool-views.js'
import { FRAME, pickScene as pickSceneShared, modeBtn, toolbarBtn, openRoles, dockMore } from './semantic-stage.js'

const SCENES = ['App screen', 'Form', 'States']

/** A fresh context on the built page: one theme, optional plan, console errors collected. */
async function openPage(browser, { width = 1440, height = 900, plan = null, theme = 'light', beforeGo = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: theme })
  await ctx.addInitScript((t) => {
    try { localStorage.setItem('vs-t', t) } catch { /* private mode */ }
    // Layout shift, summed for the whole life of the page.
    window.__cls = 0
    new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value }).observe({ type: 'layout-shift', buffered: true })
  }, theme)
  const page = await ctx.newPage()
  const errors = []
  // The preview server has no Vercel, so the analytics script is a 404 there and only there.
  page.on('console', (m) => { if (m.type() === 'error' && !m.location().url.includes('/_vercel/')) errors.push(`console: ${m.text()} at ${m.location().url}`) })
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  if (beforeGo) await beforeGo(ctx)
  if (plan) await signIn(page, { plan })
  await go(page, '/create/semantic-color')
  await expect(page.locator(FRAME)).toHaveCount(1)
  return { ctx, page, errors }
}

/** Pick a scene: the tablist on desktop, the dock's Previews sheet on a phone. */
const pickScene = (page, label) => pickSceneShared(page, label)

const overflowOf = (page) => page.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }))

test.describe('Semantic Colour overhaul', () => {
  // MUTATION: in semantic-color.css change the `.stc-main` desktop columns from
  // `minmax(0, 1fr) 400px` to `minmax(0, 1fr) 300px`: the rail reads 300 and goes red.
  test('1 · at 1440 the rail is 400 wide and the stage 976', async ({ browser }) => {
    const { ctx, page } = await openPage(browser)
    const rail = await page.locator('.stc-rail').boundingBox()
    const stage = await page.locator('.stc-stage').boundingBox()
    expect(Math.round(rail.width), 'rail width').toBe(400)
    expect(Math.round(stage.width), 'stage width').toBe(976)
    expect(rail.x, 'the rail sits to the right of the stage').toBeGreaterThan(stage.x + stage.width - 1)
    await ctx.close()
  })

  // MUTATION: give `.stc-rb-row` `min-width: 460px` (a control that cannot shrink): at
  // 320 and 390 the document grows past the screen and this goes red.
  for (const width of [320, 390, 768, 1440]) {
    test(`2 · no sideways scroll at ${width}, resting and with every scene and role open`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, { width, height: 900 })
      let o = await overflowOf(page)
      expect(o.doc, `resting: document ${o.doc} wider than ${o.win}`).toBeLessThanOrEqual(o.win)
      for (const scene of SCENES) {
        await pickScene(page, scene, width)
        o = await overflowOf(page)
        expect(o.doc, `${scene}: document ${o.doc} wider than ${o.win}`).toBeLessThanOrEqual(o.win)
      }
      await openRoles(page)
      // Under 768 each role is an accordion row; open them all, and the table's too.
      for (const b of await page.locator('.stc-rb-toggle[aria-expanded="false"], .stc-pt-toggle[aria-expanded="false"]').elementHandles()) await b.click()
      o = await overflowOf(page)
      expect(o.doc, `everything open: document ${o.doc} wider than ${o.win}`).toBeLessThanOrEqual(o.win)
      await ctx.close()
    })
  }

  // A control past the screen edge is unreachable even when the document does not scroll.
  // What keeps the role's More button inside 320 is the hex field's own `min-width: 0`
  // (measured: with it removed the button lands at 374 on a 320 screen), together with
  // EITHER `min-width: 0` on `.stc-rb-row` OR `minmax(0, 1fr)` on `.stc-rb-body`: each of those
  // two alone is redundant, so reverting only one leaves this green by design.
  // MUTATION: remove `min-width: 0` from `.stc .stc-hex`, or revert BOTH the `.stc-rb-row`
  // `min-width: 0` and the `.stc-rb-body` `grid-template-columns`: 320 goes red. (Also:
  // give `.stc-hex` `min-width: 300px` and 390 goes red too.)
  for (const width of [320, 390, 768, 1440]) {
    test(`2b · no control sits past the screen edge at ${width} with a role open`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, { width, height: 900 })
      await openRoles(page)
      const toggle = page.locator('.stc-rb[data-role="success"] .stc-rb-toggle')
      if (await toggle.count() && (await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click()
      const past = await page.evaluate(() => [...document.querySelectorAll('.stc button, .stc input')].filter((el) => el.getClientRects().length && el.getBoundingClientRect().right > window.innerWidth + 1).map((el) => (el.getAttribute('aria-label') || el.textContent || el.className).toString().trim().slice(0, 30)))
      expect(past, `controls past the ${width} screen edge`).toEqual([])
      // And the one that sits at the end of the role's row, by name.
      const moreRight = await page.locator('.stc-rb[data-role="success"]').getByRole('button', { name: 'More options for Success' }).evaluate((el) => Math.round(el.getBoundingClientRect().right))
      expect(moreRight, `the role's More button ends at ${moreRight} on a ${width} screen`).toBeLessThanOrEqual(width)
      await ctx.close()
    })
  }

  // The box that holds the frame keeps one height on every scene at a given width (the frame
  // inside it scales to each scene's own shape), a switch moves nothing around the stage, and on
  // a phone and at 1440 the page itself does not scroll. A tablet width stacks the rail under the
  // stage, so a scroll there is expected and not asserted.
  // MUTATION: let `.stc-frame-box` size to its content (drop its fixed block size): the box then
  // changes height with the scene and this goes red.
  for (const width of [320, 390, 768, 1440]) {
    test(`3 · the stage box is one height on every scene at ${width} and a switch shifts nothing`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, { width, height: width < 768 ? 844 : 900 })
      const below = () => page.evaluate(() => {
        const top = (sel) => { const el = document.querySelector(sel); return el ? Math.round(el.getBoundingClientRect().top + window.scrollY) : null }
        const bottom = (sel) => { const el = document.querySelector(sel); return el ? Math.round(el.getBoundingClientRect().bottom + window.scrollY) : null }
        return { stageBottom: bottom('.stc-stage'), rail: top('.stc-rail'), railBottom: bottom('.stc-rail') }
      })
      const noScroll = () => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
      const rest = await below()
      const boxOf = async () => Math.round(await page.locator('.stc-frame-box').evaluate((el) => el.getBoundingClientRect().height))
      const first = await boxOf()
      expect(first, 'the box has a real height').toBeGreaterThan(300)
      // Shift is counted from the settled page: what a switch causes, not what the load did.
      await page.waitForTimeout(500)
      await page.evaluate(() => { window.__cls = 0 })
      for (const scene of SCENES) {
        await pickScene(page, scene, width)
        expect(await boxOf(), `${scene} box height at ${width}`).toBe(first)
        if (width !== 768) expect(await noScroll(), `${scene}: the page scrolls`).toBeLessThanOrEqual(0)
        expect(await below(), `${scene}: nothing around the stage moved`).toEqual(rest)
      }
      // The same, flipping light and dark (a phone keeps the theme control in a sheet, so only a visible one is used).
      for (const mode of ['Light', 'Dark']) {
        const btn = modeBtn(page, mode)
        if (await btn.isVisible()) await btn.click()
        expect(await boxOf(), `${mode} box height`).toBe(first)
      }
      expect(await below(), 'a mode switch moved nothing').toEqual(rest)
      expect(await page.evaluate(() => window.__cls), 'cumulative layout shift').toBe(0)
      await ctx.close()
    })
  }

  // MUTATION: in PairsTable.jsx print `lp.ratio` where the Dark column reads
  // `by[m][ri].pairs[i]` (both columns read the light pair): a dark chip then differs
  // from its dark cell and this goes red. Or drop one entry from the `.map` over `rows`.
  test('4 · the pairs view has 20 pair rows and each rail chip prints its table cell', async ({ browser }) => {
    const { ctx, page } = await openPage(browser)
    for (const mode of ['light', 'dark']) {
      // The stage's mode control is not on the page while the pairs view is open, so set the mode first.
      await page.getByRole('button', { name: 'Back to preview' }).click({ timeout: 1000 }).catch(() => {})
      await modeBtn(page, mode === 'light' ? 'Light' : 'Dark').click()
      await expect(modeBtn(page, mode === 'light' ? 'Light' : 'Dark')).toHaveAttribute('aria-pressed', 'true')
      await openSemanticPairs(page)
      await expect(page.locator('tr[data-pair]')).toHaveCount(20)
      await expect(page.locator('.stc-pt tr.stc-pt-group')).toHaveCount(4)
      const read = await page.evaluate((m) => {
        const cell = (role, id) => document.querySelector(`tr[data-pair="${role}-${id}"] .stc-pt-ratio[data-mode="${m}"] .stc-pt-num`).textContent
        const chip = (role, id) => document.querySelector(`.stc-rb[data-role="${role}"] [data-chip="${id}"] .stc-chip-ratio`).textContent
        return ['success', 'warning', 'error', 'info'].map((role) => ({
          role,
          text: { chip: chip(role, 'text'), a: cell(role, 'text-page'), b: cell(role, 'text-wash') },
          icon: { chip: chip(role, 'icon'), a: cell(role, 'icon-page') },
          ink: { chip: chip(role, 'ink'), a: cell(role, 'label-fill') },
        }))
      }, mode)
      expect(read, 'a chip for every role').toHaveLength(4)
      for (const r of read) {
        // The text chip shows the worse of the two text pairs.
        const worse = Math.min(parseFloat(r.text.a), parseFloat(r.text.b))
        expect(parseFloat(r.text.chip), `${mode} ${r.role} text chip vs cells ${r.text.a} / ${r.text.b}`).toBe(worse)
        expect(r.icon.chip, `${mode} ${r.role} icon chip`).toBe(r.icon.a)
        expect(r.ink.chip, `${mode} ${r.role} button ink chip`).toBe(r.ink.a)
        for (const v of [r.text.chip, r.icon.chip, r.ink.chip]) expect(v).toMatch(/^\d+\.\d:1$/)
      }
    }
    await ctx.close()
  })

  // MUTATION: in semantic-color.css give `.stc .stc-seg-btn[aria-pressed="true"]` (or
  // `.stc-hue[aria-pressed="true"]`, or `.stc-mi[aria-pressed="true"]`) a
  // `border-left: 3px solid var(--accent)` beside its 1px grey border.
  test('5 · no selected control has a left border in a colour its other sides do not share', async ({ browser }) => {
    const { ctx, page } = await openPage(browser)
    const scan = () => page.evaluate(() => {
      const sel = '[aria-pressed="true"], [aria-checked="true"], [aria-selected="true"], [aria-current], .is-on, .is-now, .is-pass, .is-fail, [data-open], [aria-expanded="true"]'
      const found = []
      let seen = 0
      for (const el of document.querySelectorAll(sel)) {
        if (!el.getClientRects().length) continue
        seen++
        const cs = getComputedStyle(el)
        if (parseFloat(cs.borderLeftWidth) === 0) continue
        const others = [cs.borderTopWidth === '0px' ? null : cs.borderTopColor, cs.borderRightWidth === '0px' ? null : cs.borderRightColor, cs.borderBottomWidth === '0px' ? null : cs.borderBottomColor].filter(Boolean)
        if (others.some((c) => c !== cs.borderLeftColor) || (others.length === 0 && parseFloat(cs.borderLeftWidth) > 0)) {
          found.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')} left ${cs.borderLeftWidth} ${cs.borderLeftColor} vs ${others.join(' / ') || 'no other border'}`)
        }
      }
      return { found, seen }
    })
    let r = await scan()
    expect(r.seen, 'the scan found selected controls to judge').toBeGreaterThan(8)
    expect(r.found, 'resting page').toEqual([])
    // The menu rows carry a selection too.
    await page.locator('.stc-start').click()
    await expect(page.locator('.stc-mi[aria-pressed="true"], .stc-mi[aria-checked="true"]').first()).toBeVisible()
    r = await scan()
    expect(r.found, 'Start from menu open').toEqual([])
    await page.keyboard.press('Escape')
    // And the pairs table's group rows and the other stage scenes.
    await pickScene(page, 'States', 1440)
    r = await scan()
    expect(r.found, 'States scene').toEqual([])
    await ctx.close()
  })

  // MUTATION: in Stage.jsx `tryVision` stop calling `setVision(TRY_VISION)` (no filter is
  // applied) and the filter assertion goes red; make `close` in ProTry.jsx skip
  // `restore?.()` and the Esc assertion goes red; change the popup's plans link.
  test('6 · Free: See as filters the frame and raises the Pro popup, and Esc puts the frame back', async ({ browser }) => {
    const { ctx, page } = await openPage(browser, { plan: 'free' })
    const filter = () => page.locator(FRAME).evaluate((el) => getComputedStyle(el).filter)
    expect(await filter(), 'no filter at rest').toBe('none')
    await toolbarBtn(page, 'See as').click()
    const popup = page.locator('.pg-dialog')
    await expect(popup, 'the Pro popup opens').toBeVisible()
    expect(await filter(), 'the stage is tried under the colour-blind filter').not.toBe('none')
    expect(await filter()).toContain('stc-vision-')
    await expect(popup.getByRole('link', { name: /See all plans/i })).toHaveAttribute('href', '/plans')
    await page.keyboard.press('Escape')
    await expect(popup, 'Esc closes the popup').toHaveCount(0)
    expect(await filter(), 'Esc restores the stage').toBe('none')
    await ctx.close()
  })

  // MUTATION: in StageBar.jsx wrap `BothControl` so Pro gets `tryBoth` as well (a Pro press
  // then raises the popup and renders no second frame), or have `Stage` render
  // `BOTH_MODES.slice(0, 1)`: the frame count goes red.
  test('7 · Pro: Both themes shows two frames, one in each mode, and no popup', async ({ browser }) => {
    const { ctx, page } = await openPage(browser, { plan: 'pro' })
    await toolbarBtn(page, 'Both themes').click()
    await expect(page.locator(FRAME)).toHaveCount(2)
    expect(await page.locator(FRAME).evaluateAll((els) => els.map((e) => e.dataset.theme))).toEqual(['light', 'dark'])
    await expect(page.locator('.pg-dialog'), 'Pro is not asked to upgrade').toHaveCount(0)
    await toolbarBtn(page, 'Both themes').click()
    await expect(page.locator(FRAME), 'pressing again returns to one frame').toHaveCount(1)
    await ctx.close()
  })

  // MUTATION: in useSemanticRoles.js make the write-back `if (false) setStates(...)`: the
  // reload comes back on the defaults and every assertion below goes red.
  test('8 · Vivid, Error Rose and Base 600 persist across a reload', async ({ browser }) => {
    const { ctx, page } = await openPage(browser)
    await page.locator('.stc-start').click()
    await page.locator('.stc-mi', { hasText: 'Vivid' }).click()
    await page.locator('.stc-rb[data-role="error"]').getByRole('button', { name: 'Rose', exact: true }).click()
    await page.locator('.stc-base .tl-pill', { hasText: '600' }).click()
    const check = async (when) => {
      await expect(page.locator('.stc-start .stc-pill-v'), `${when}: bundle`).toHaveText('Vivid')
      await expect(page.locator('.stc-rb[data-role="error"]').getByRole('button', { name: 'Rose', exact: true }), `${when}: Error hue`).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('.stc-base .tl-pill', { hasText: '600' }), `${when}: Base step`).toHaveAttribute('aria-pressed', 'true')
    }
    await check('before the reload')
    // The write to the stored design lands a moment after the click; reload only once it has.
    await expect.poll(() => page.evaluate(() => { const s = JSON.parse(localStorage.getItem('vs-current-design') || '{}').states || {}; return [s.error, s.baseStep] }), { message: 'the three choices are stored before the reload' }).toEqual([1, '600'])
    await page.reload()
    await expect(page.locator(FRAME)).toHaveCount(1)
    await check('after the reload')
    await ctx.close()
  })

  // MUTATION: add `console.error('x')` to the body of useSemanticRoles (it fires on every
  // render of the page) and the list below is no longer empty.
  for (const [width, plan] of [[1440, 'free'], [390, null]]) {
    test(`9 · no console error through a walk of the page at ${width}${plan ? ` (${plan})` : ' (signed out)'}`, async ({ browser }) => {
      const { ctx, page, errors } = await openPage(browser, { width, height: 900, plan })
      for (const scene of SCENES) await pickScene(page, scene, width)
      await page.locator('.stc-start').click()
      await page.locator('.stc-mi', { hasText: 'Tailwind' }).click()
      await openRoles(page)
      await page.locator('.stc-rb[data-role="info"], .stc-rb-toggle').first().waitFor()
      if (width >= 768) {
        await page.locator('.stc-rb[data-role="info"]').getByRole('button', { name: 'Purple', exact: true }).click()
        await page.locator('.stc-base .tl-pill', { hasText: '400' }).click()
        await modeBtn(page, 'Dark').click()
        await toolbarBtn(page, 'See as').click()
        await expect(page.locator('.pg-dialog')).toBeVisible()
        await page.keyboard.press('Escape')
      } else {
        // On a phone See as is in the dock's More menu, behind the Roles sheet: close the sheet first.
        await page.keyboard.press('Escape')
        await expect(page.getByRole('dialog', { name: 'Roles' })).toHaveCount(0)
        await dockMore(page).click()
        await page.locator('.stc-mi', { hasText: 'See as' }).first().click()
        await expect(page.locator('.pg-dialog')).toBeVisible()
        await page.keyboard.press('Escape')
      }
      await page.waitForTimeout(300)
      expect(errors, 'console and page errors').toEqual([])
      await ctx.close()
    })
  }
})

// Fix round 1: each test below is one finding from the review of the overhaul.
test.describe('Semantic Colour fix round 1', () => {
  const filterOf = (page) => page.locator(FRAME).first().evaluate((el) => getComputedStyle(el).filter)

  // The two trials really overlap: the popup's lazy chunk is held until both presses have
  // been dispatched in one task, so the first trial is still pending when the second starts,
  // and both views are on screen with no popup yet. Only then is the chunk let through.
  //
  // MUTATION (two together, because each layer covers the other): in Stage.jsx take the snapshot on every
  // trial AND drop `setTrialing(false)` from `rollBack`: closing the popup leaves
  // both views on and this goes red. (Taking the snapshot on every trial, dropping the
  // `if (!snapRef.current)` guard, is NOT caught by any test: for a Free viewer the
  // `entitled` test in Stage.jsx drops the views as soon as the trial ends, whatever the
  // snapshot held. Measured in s7c: that mutation passes this test.)
  test('1 · two trials pressed before the popup loads are both undone by closing it', async ({ browser }) => {
    // The app warms the popup's chunk when the page is idle, so it is held from the first
    // request: nothing of the popup can load until `release()`.
    let release
    const held = new Promise((resolve) => { release = resolve })
    let asked = 0
    const { ctx, page } = await openPage(browser, {
      plan: 'free',
      beforeGo: (c) => c.route('**/assets/ProUpgradeModal-*', async (route) => { asked++; await held; await route.continue() }),
    })
    const press = (label) => page.evaluate((l) => [...document.querySelectorAll('[data-tool-toolbar] button')].find((b) => b.textContent.trim().startsWith(l)).click(), label)
    // One press, let it render, then the other: the second trial starts while the first is
    // still pending (its popup chunk is held), so it snapshots a stage already under trial.
    await press('See as')
    await expect.poll(() => filterOf(page), { message: 'the first trial is on' }).toContain('stc-vision-')
    await press('Both themes')
    await expect(page.locator(FRAME), 'Both themes is on while the popup is pending').toHaveCount(2)
    expect(await filterOf(page), 'See as is on while the popup is pending').toContain('stc-vision-')
    await expect.poll(() => asked, { message: 'the popup chunk is requested, and held' }).toBeGreaterThan(0)
    await expect(page.locator('.pg-dialog'), 'the popup has not loaded yet').toHaveCount(0)
    release()
    await expect(page.locator('.pg-dialog'), 'the popup opens once its chunk arrives').toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.pg-dialog')).toHaveCount(0)
    await expect(page.locator(FRAME), 'Both themes is undone').toHaveCount(1)
    expect(await filterOf(page), 'See as is undone').toBe('none')
    await ctx.close()
  })

  // MUTATION: in Stage.jsx show `vision` and `both` without the `entitled` test: the views
  // stay on after sign-out and this goes red.
  test('2 · Pro views are dropped when the viewer stops being Pro', async ({ browser }) => {
    const { ctx, page } = await openPage(browser, { plan: 'pro' })
    await toolbarBtn(page, 'See as').click()
    await page.locator('.stc-mi', { hasText: 'Green-weak' }).click()
    await toolbarBtn(page, 'Both themes').click()
    await expect(page.locator(FRAME)).toHaveCount(2)
    expect(await filterOf(page)).toContain('stc-vision-')
    await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signOutNow())
    await expect(page.locator(FRAME), 'one frame again').toHaveCount(1)
    expect(await filterOf(page), 'no filter').toBe('none')
    await expect(page.locator('.stc-seeas-line')).toHaveCount(0)
    // A trial now snapshots the plain stage, not the Pro views that were left behind.
    await toolbarBtn(page, 'See as').click()
    await expect(page.locator('.pg-dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.pg-dialog')).toHaveCount(0)
    expect(await filterOf(page)).toBe('none')
    await expect(page.locator(FRAME)).toHaveCount(1)
    await ctx.close()
  })

  // MUTATION: make `needsFix` in semanticRoleModel.js `p.result === 'fail'`: both read "All pass".
  test('3 · Material Warning at Base 500 in light says it has pairs to fix, in the rail and the table', async ({ browser }) => {
    const { ctx, page } = await openPage(browser)
    await page.locator('.stc-start').click()
    await page.locator('.stc-mi', { hasText: 'Material' }).click()
    await page.locator('.stc-base .tl-pill', { hasText: '500' }).click()
    await modeBtn(page, 'Light').click()
    await openSemanticPairs(page)
    await expect(page.locator('.stc-rb[data-role="warning"] .stc-status')).toContainText('to fix')
    await expect(page.locator('.stc-pt tbody[data-role="warning"] .stc-status')).toContainText('to fix')
    await expect(page.locator('.stc-rb[data-role="warning"] .stc-status')).not.toContainText('All pass')
    await ctx.close()
  })

  // MUTATION: take the `incomingKey` effect out of useSemanticRoles.js: the hydrated Rose and
  // Step 600 never show, and the next edit would write the old roles over them.
  test('4 · a design that arrives from the account is shown, and the next edit keeps it', async ({ browser }) => {
    const { ctx, page } = await openPage(browser, { plan: 'free' })
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('vs-current-design') || '{}')
      d.states = { ...(d.states || {}), error: 1, baseStep: '600' }
      localStorage.setItem('vs-current-design', JSON.stringify(d))
      window.dispatchEvent(new CustomEvent('vs-sync-applied', { detail: { keys: ['vs-current-design'] } }))
    })
    const error = page.locator('.stc-rb[data-role="error"]')
    await expect(error.getByRole('button', { name: 'Rose', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.stc-base .tl-pill', { hasText: '600' })).toHaveAttribute('aria-pressed', 'true')
    // An edit elsewhere writes the page's roles into the design: Error must still be Rose.
    await page.locator('.stc-rb[data-role="success"]').getByRole('button', { name: 'Teal', exact: true }).click()
    await expect(page.locator('.stc-rb[data-role="success"]').getByRole('button', { name: 'Teal', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(error.getByRole('button', { name: 'Rose', exact: true })).toHaveAttribute('aria-pressed', 'true')
    // The design is written by an effect after the click, so wait for it to land.
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design')).states.success), 'the new Teal is written').toBe(2)
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design')).states)
    expect(saved.error, 'the design holds Rose').toBe(1)
    expect(saved.baseStep).toBe('600')
    expect(saved.success, 'and the new Teal').toBe(2)
    await ctx.close()
  })
  // An edit made in the same task as an account copy arriving is not dropped by the page
  // adopting that copy.
  // MUTATION: in useSemanticRoles.js restore the `adoptedRef` skip (write nothing on the
  // render that follows an adoption): the Teal press is undone and this goes red.
  test('4b · an edit made in the same task as an arriving account copy is kept', async ({ browser }) => {
    const { ctx, page } = await openPage(browser)
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('vs-current-design') || '{}')
      d.states = { ...(d.states || {}), error: 1, baseStep: '600' }
      localStorage.setItem('vs-current-design', JSON.stringify(d))
      window.dispatchEvent(new CustomEvent('vs-sync-applied', { detail: { keys: ['vs-current-design'] } }))
      // No wait: the edit follows the arrival in the same task.
      const teal = [...document.querySelectorAll('.stc-rb[data-role="success"] button')].find((b) => (b.getAttribute('aria-label') || b.textContent).trim() === 'Teal')
      teal.click()
    })
    await expect(page.locator('.stc-rb[data-role="success"]').getByRole('button', { name: 'Teal', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design')).states.success), 'Teal is written').toBe(2)
    await ctx.close()
  })

  // When an edit and an arriving copy meet in one commit, the unsaved edit wins and the
  // design settles: the two effects must not keep swapping values.
  test('4c · after an edit meets an arriving copy the design is written a handful of times, then rests', async ({ browser }) => {
    const { ctx, page } = await openPage(browser)
    await page.evaluate(() => {
      window.__writes = 0
      const set = Storage.prototype.setItem
      Storage.prototype.setItem = function (k, v) { if (k === 'vs-current-design') window.__writes++; return set.call(this, k, v) }
      const d = JSON.parse(localStorage.getItem('vs-current-design') || '{}')
      d.states = { ...(d.states || {}), error: 1, baseStep: '600' }
      localStorage.setItem('vs-current-design', JSON.stringify(d))
      window.dispatchEvent(new CustomEvent('vs-sync-applied', { detail: { keys: ['vs-current-design'] } }))
      const teal = [...document.querySelectorAll('.stc-rb[data-role="success"] button')].find((b) => (b.getAttribute('aria-label') || b.textContent).trim() === 'Teal')
      teal.click()
    })
    await page.waitForTimeout(600)
    const first = await page.evaluate(() => window.__writes)
    await page.waitForTimeout(600)
    const second = await page.evaluate(() => window.__writes)
    expect(second - first, 'writes in the second half-second, after the edit has long landed').toBe(0)
    await ctx.close()
  })
  // RETIRED: "the Status scene speaks once under See as". The Status scene (and its `.sc-chk`
  // status line) no longer exists: the scenes are App screen, Form and States. What survives of
  // the promise, that a See as view is stated once, is the line under the stage:
  test('5 · a See as view is stated once, in the line under the stage', async ({ browser }) => {
    const { ctx, page } = await openPage(browser, { plan: 'pro' })
    await toolbarBtn(page, 'See as').click()
    await page.locator('.stc-mi', { hasText: 'Green-weak' }).click()
    await expect(page.locator('.ps-flag')).toHaveCount(1)
    await expect(page.locator('.ps-flag')).toContainText(/green-weak/i)
    await ctx.close()
  })

  // MUTATION: render the role body only while open (`{open && <div id=...>}`): the closed
  // toggle points at nothing. Point the table toggle at its own tbody id: the last check goes red.
  test('6 · aria-controls always names elements in the page, and the table toggle names its pair rows', async ({ browser }) => {
    const { ctx, page } = await openPage(browser, { width: 390, height: 844 })
    await openRoles(page)
    const targets = await page.evaluate(() => [...document.querySelectorAll('.stc-rb-toggle, .stc-pt-toggle')].map((b) => ({
      kind: b.className,
      expanded: b.getAttribute('aria-expanded'),
      ids: (b.getAttribute('aria-controls') || '').split(' ').filter(Boolean),
      found: (b.getAttribute('aria-controls') || '').split(' ').filter(Boolean).every((id) => !!document.getElementById(id)),
      insideOwn: (b.getAttribute('aria-controls') || '').split(' ').some((id) => b.contains(document.getElementById(id)) || document.getElementById(id)?.contains(b)),
    })))
    expect(targets.length).toBeGreaterThan(0)
    for (const t of targets) {
      expect(t.ids.length, `${t.kind} names something`).toBeGreaterThan(0)
      expect(t.found, `${t.kind} (${t.expanded}) names elements that exist`).toBe(true)
      expect(t.insideOwn, `${t.kind} does not control its own group`).toBe(false)
    }
    await ctx.close()
  })

  // MUTATION: drop the `${alt} ` description in StageFrame.jsx or the `measuredWords` call.
  test('7 · the scene figure is described by its measured steps, ratios and result words (App screen)', async ({ browser }) => {
    const { ctx, page } = await openPage(browser)
    const desc = await page.locator(`${FRAME} .ss-fig`).evaluate((fig) => document.getElementById(fig.getAttribute('aria-describedby'))?.textContent || '')
    expect(desc).toMatch(/In light mode\./)
    // The description now gives each role's lowest measured pair and a verdict, not step-by-step pairs.
    for (const role of ['Success', 'Warning', 'Error', 'Information']) expect(desc, role).toMatch(new RegExp(`${role}: lowest pair \\d+(\\.\\d)?:1, (all pass|\\d+ to fix)`))
    await ctx.close()
  })

  // MUTATION: remove aria-hidden from `.stc-pt-num` in PairsTable.jsx.
  test('8 · each ratio in the table is spoken once', async ({ browser }) => {
    const { ctx, page } = await openPage(browser)
    await openSemanticPairs(page)
    const read = await page.evaluate(() => ({
      cells: document.querySelectorAll('.stc-pt td.stc-pt-ratio').length,
      hidden: document.querySelectorAll('.stc-pt td.stc-pt-ratio .stc-pt-num[aria-hidden="true"]').length,
      spoken: document.querySelectorAll('.stc-pt td.stc-pt-ratio .stc-sr').length,
    }))
    expect(read.cells).toBeGreaterThan(0)
    expect(read.hidden).toBe(read.cells)
    expect(read.spoken).toBe(read.cells)
    await ctx.close()
  })

  // MUTATION: in semantic-color.css give `.stc .stc-dock .tl-btn--accent` (the dock's Export)
  // `height: 48px; min-height: 44px`, or `.stc .stc-dock .tl-btn--square` (its Copy CSS) 48 by 44;
  // restore the picker well to 40px, or the Undo to 36px. Each goes red.
  for (const width of [390, 320]) {
    test(`9 · targets at ${width}: wells and Undo 44 by 44, dock Export and Copy CSS 52 by 52`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, { width, height: 844, plan: 'free' })
      const size = (sel) => page.locator(sel).first().evaluate((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] })
      // The dock's own buttons, found by the names a person sees, and measured as laid out.
      const dock = page.locator('.stc-dock')
      const box = (loc) => loc.evaluate((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] })
      const [exportW, exportH] = await box(dock.getByRole('button', { name: 'Download page, status colours', exact: true }))
      expect(exportH, `dock Export is ${exportW} by ${exportH}`).toBe(52)
      expect(exportW, 'dock Export spans the rest of the row').toBeGreaterThan(52)
      expect(await box(dock.getByRole('button', { name: 'Copy CSS', exact: true })), 'dock Copy CSS').toEqual([52, 52])
      await openRoles(page)
      await page.locator('.stc-rb-toggle').first().click()
      const [ww, wh] = await size('.stc-rb .stc-well--pick')
      expect(Math.min(ww, wh), 'colour well').toBeGreaterThanOrEqual(44)
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog', { name: 'Roles' })).toHaveCount(0)
      await dockMore(page).click()
      await page.locator('.stc-mi', { hasText: 'See as' }).click()
      await expect(page.locator('.stc-try-undo')).toBeVisible()
      const [uw, uh] = await size('.stc-try-undo')
      expect(Math.min(uw, uh), 'Undo').toBeGreaterThanOrEqual(44)
      await ctx.close()
    })
  }

  // MUTATION: print `c.short` alone in StatusChips.jsx.
  test('10 · the Text and Icon chips show their step, and a chip row never clips', async ({ browser }) => {
    const { ctx, page } = await openPage(browser, { width: 320, height: 800 })
    await openRoles(page)
    await page.locator('.stc-rb-toggle').first().click()
    const chips = page.locator('.stc-rb-body .stc-chip')
    await expect(chips.nth(0).locator('.stc-chip-name')).toHaveText(/^Text \d{3}$/)
    await expect(chips.nth(1).locator('.stc-chip-name')).toHaveText(/^Icon \d{3}$/)
    await expect(chips.nth(2).locator('.stc-chip-name')).toHaveText('Label')
    const clipped = await chips.evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).length)
    expect(clipped, 'chips whose words run past their box').toBe(0)
    await ctx.close()
  })
})
