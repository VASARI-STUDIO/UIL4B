// /create/semantic-color after the overhaul (S1 to S4): the acceptance list, each
// number measured in the browser rather than read from the stylesheet.
//
//   1  the rail is 328 wide and the stage 1048 at 1440
//   2  no sideways scroll at 320, 390, 768 and 1440
//   3  the stage frame is one height on all four scenes (560 from 768, 620 below),
//      and switching scenes moves nothing
//   4  the pairs table has 20 pair rows; each rail chip prints its table cell
//   5  no selected control wears a one-sided left border
//   6  Free: See as filters the frame and raises the Pro popup; Esc restores it
//   7  Pro: Both themes shows two frames
//   8  Vivid, Error Rose and Base 600 survive a reload
//   9  a walk of the page logs no console error
//
// Every test names the MUTATION that was applied to src/ once, seen to fail, and
// reverted. They are listed beside each test.
import { test, expect } from './base.js'
import { go, signIn } from './helpers.js'

const SCENES = ['Orders', 'Checkout', 'Status page', 'States']
const FRAME = '.stc-frame:not(.is-thumb)'

/** A fresh context on the built page: one theme, optional plan, console errors collected. */
async function openPage(browser, { width = 1440, height = 900, plan = null, theme = 'light' } = {}) {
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
  if (plan) await signIn(page, { plan })
  await go(page, '/create/semantic-color')
  await expect(page.locator(FRAME)).toHaveCount(1)
  return { ctx, page, errors }
}

/** Pick a scene. Under 768 the bar holds two scenes and a More sheet holds the rest. */
async function pickScene(page, label, width) {
  const inline = page.locator('.stc-bar .stc-seg-btn', { hasText: new RegExp(`^${label}$`) })
  if (width >= 768 || (await inline.count())) await inline.first().click()
  else {
    await page.locator('.stc-bar .stc-bar-more').click()
    await page.locator('.tl-sheet .stc-mi', { hasText: label }).click()
  }
  await expect(page.locator(FRAME)).toHaveAttribute('data-scene', { Orders: 'orders', Checkout: 'checkout', 'Status page': 'status', States: 'states' }[label])
}

const overflowOf = (page) => page.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }))

test.describe('Semantic Colour overhaul', () => {
  // MUTATION: in semantic-color.css change the `.stc-main` desktop columns from
  // `minmax(0, 1fr) 328px` to `minmax(0, 1fr) 300px`: the rail reads 300 and goes red.
  test('1 · at 1440 the rail is 328 wide and the stage 1048', async ({ browser }) => {
    const { ctx, page } = await openPage(browser)
    const rail = await page.locator('.stc-rail').boundingBox()
    const stage = await page.locator('.stc-stage').boundingBox()
    expect(Math.round(rail.width), 'rail width').toBe(328)
    expect(Math.round(stage.width), 'stage width').toBe(1048)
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
      // Under 768 each role is an accordion row; open them all, and the table's too.
      for (const b of await page.locator('.stc-rb-toggle[aria-expanded="false"], .stc-pt-toggle[aria-expanded="false"]').elementHandles()) await b.click()
      o = await overflowOf(page)
      expect(o.doc, `everything open: document ${o.doc} wider than ${o.win}`).toBeLessThanOrEqual(o.win)
      await ctx.close()
    })
  }

  // A control past the screen edge is unreachable even when the document does not scroll.
  // SOURCE BUG at 320 (not fixed here): an open role's body is 362 wide and its More button
  // sits at x 326 to 370. test.fail() turns this red the day semantic-color.css is fixed.
  // MUTATION: give `.stc-hex` `min-width: 300px` and 390 goes red too.
  for (const width of [320, 390, 768, 1440]) {
    test(`2b · no control sits past the screen edge at ${width} with a role open`, async ({ browser }) => {
      test.fail(width === 320, 'open role row is wider than a 320 screen')
      const { ctx, page } = await openPage(browser, { width, height: 900 })
      const toggle = page.locator('.stc-rb[data-role="success"] .stc-rb-toggle')
      if (await toggle.count() && (await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click()
      const past = await page.evaluate(() => [...document.querySelectorAll('.stc button, .stc input')].filter((el) => el.getClientRects().length && el.getBoundingClientRect().right > window.innerWidth + 1).map((el) => (el.getAttribute('aria-label') || el.textContent || el.className).toString().trim().slice(0, 30)))
      expect(past, `controls past the ${width} screen edge`).toEqual([])
      await ctx.close()
    })
  }

  // MUTATION: change the `.stc-frame` height rule's 560px to `min-height: 560px; height:
  // auto` (the frame then grows with the tallest scene), or the narrow 620px to 600px.
  for (const width of [320, 390, 768, 1440]) {
    test(`3 · the frame is ${width >= 768 ? 560 : 620} high on every scene at ${width} and a switch shifts nothing`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, { width, height: 900 })
      const want = width >= 768 ? 560 : 620
      const below = () => page.evaluate(() => {
        const top = (sel) => Math.round(document.querySelector(sel).getBoundingClientRect().top + window.scrollY)
        return { pairs: top('.stc-pairs'), rail: top('.stc-rail'), table: top('.stc-pt') }
      })
      const rest = await below()
      // Shift is counted from the settled page: what a switch causes, not what the load did.
      await page.waitForTimeout(500)
      await page.evaluate(() => { window.__cls = 0 })
      for (const scene of SCENES) {
        await pickScene(page, scene, width)
        const h = await page.locator(FRAME).evaluate((el) => el.getBoundingClientRect().height)
        expect(Math.round(h), `${scene} frame height at ${width}`).toBe(want)
        expect(await below(), `${scene}: nothing around the stage moved`).toEqual(rest)
      }
      // The same, flipping light and dark on the States scene.
      for (const mode of ['Light', 'Dark']) {
        const btn = page.getByRole('button', { name: mode === 'Dark' ? /^(Dark|Preview in dark mode)$/ : /^(Light|Preview in light mode)$/ })
        if (await btn.count()) await btn.first().click()
        expect(Math.round(await page.locator(FRAME).evaluate((el) => el.getBoundingClientRect().height))).toBe(want)
      }
      expect(await below(), 'a mode switch moved nothing').toEqual(rest)
      expect(await page.evaluate(() => window.__cls), 'cumulative layout shift').toBe(0)
      await ctx.close()
    })
  }

  // MUTATION: in PairsTable.jsx print `lp.ratio` where the Dark column reads
  // `by[m][ri].pairs[i]` (both columns read the light pair): a dark chip then differs
  // from its dark cell and this goes red. Or drop one entry from the `.map` over `rows`.
  test('4 · the pairs table has 20 pair rows and each rail chip prints its table cell', async ({ browser }) => {
    const { ctx, page } = await openPage(browser)
    await expect(page.locator('tr[data-pair]')).toHaveCount(20)
    await expect(page.locator('.stc-pt tr.stc-pt-group')).toHaveCount(4)
    for (const mode of ['light', 'dark']) {
      await page.locator('.stc-bar [aria-label="Preview mode"] .stc-seg-btn', { hasText: mode === 'light' ? 'Light' : 'Dark' }).click()
      await expect(page.locator(FRAME)).toHaveAttribute('data-theme', mode)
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
    await page.locator('.stc-bar button', { hasText: 'See as' }).click()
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
    await page.locator('.stc-bar button', { hasText: 'Both themes' }).click()
    await expect(page.locator(FRAME)).toHaveCount(2)
    expect(await page.locator(FRAME).evaluateAll((els) => els.map((e) => e.dataset.theme))).toEqual(['light', 'dark'])
    await expect(page.locator('.pg-dialog'), 'Pro is not asked to upgrade').toHaveCount(0)
    await page.locator('.stc-bar button', { hasText: 'Both themes' }).click()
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
      await page.locator('.stc-rb[data-role="info"], .stc-rb-toggle').first().waitFor()
      if (width >= 768) {
        await page.locator('.stc-rb[data-role="info"]').getByRole('button', { name: 'Purple', exact: true }).click()
        await page.locator('.stc-base .tl-pill', { hasText: '400' }).click()
        await page.locator('.stc-bar [aria-label="Preview mode"] .stc-seg-btn', { hasText: 'Dark' }).click()
        await page.locator('.stc-bar button', { hasText: 'See as' }).click()
        await expect(page.locator('.pg-dialog')).toBeVisible()
        await page.keyboard.press('Escape')
      } else {
        await page.locator('.stc-bar-mode').click()
      }
      await page.waitForTimeout(300)
      expect(errors, 'console and page errors').toEqual([])
      await ctx.close()
    })
  }
})
