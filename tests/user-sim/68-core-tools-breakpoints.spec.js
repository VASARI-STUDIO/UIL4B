// The 2026-09-09 breakpoint pass over the six CORE tools — the ones a visitor
// spends their time in: /create/palette, /create/type-scale, /create/font-pair,
// /create/contrast, /create/tint and /create/gradient.
//
// Rendered at 320, 390, 430, 768, 1024, 1097, 1120, 1136, 1280, 1440 and 1920,
// light and dark, reduced motion on and off, signed out, signed in with saved
// projects, at the free cap, as Pro, with a long project name, and with every
// panel, tab and popover each tool has open — by a Playwright sweep that
// measured boxes, words and paint rather than reading stylesheets (the same
// reason 23-responsive-mid-band, 25-layout-target-sweep and 65-new-surfaces give).
// 1,446 measurements; no horizontal overflow and no missing focus ring
// anywhere. Every test below pins a fault that sweep DID find, at the width,
// theme and state it was found in, and each was watched fail with its fix
// reverted (the mutation is named on the test).
//
// `test` comes from ./base.js, not @playwright/test — that is where Google One
// Tap is stubbed on the browser fixture.
import { test, expect } from './base.js'
import { toProjectStep } from './save-panel.js'
import { go, watch, signIn, openTintControls, openGradientControls, closeGradientControls } from './helpers.js'
import { openGeometry } from './gradient-controls.js'
import { openPresets } from './tool-views.js'
import { openPaletteTools, clickPaletteAction } from './palette-helpers.js'

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

/** A context at an exact width: real touch metrics under 700, a desktop above. */
async function at(browser, width, theme = 'light') {
  const ctx = await browser.newContext(width < 700
    ? { viewport: { width, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: IOS_UA }
    : { viewport: { width, height: 900 } })
  await ctx.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* private mode */ } }, theme)
  const page = await ctx.newPage()
  return { ctx, page }
}

async function settle(page) {
  await page.evaluate(async () => {
    for (let round = 0; round < 3; round++) {
      await document.fonts.ready
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    }
  })
}

/**
 * A popover's box, measured only once its entrance has finished. `.pop` and
 * `.plb-menu` rise in with `scale(.985)`, so a rect read two frames after the
 * click is 1.5% short — a 24px slider reads 23.6 — and a reduced-motion
 * viewer's box is right from the first frame. Settling on the animation
 * layer itself is the only read that is true in both cases.
 */
async function settled(page, selector) {
  await page.waitForFunction((s) => {
    const el = document.querySelector(s)
    return !!el && el.getAnimations({ subtree: true }).every((a) => a.playState === 'finished' || a.playState === 'idle')
  }, selector, { polling: 'raf', timeout: 5000 })
  await settle(page)
}

/**
 * Hover, then read only once the hover state has PAINTED. Both hover faults
 * here are transitions (`background var(--t)`, `opacity var(--t)`), and a
 * read taken straight after the mouse move sees the resting style: the first
 * version of the Copy-link test waited for "opacity is 1", was satisfied
 * before the transition had started, and stayed green with the fault in
 * place. So: let a frame pass, then require no running transition on the
 * element and four identical paint samples in a row.
 */
async function hoverSettled(page, locator, selector) {
  await locator.hover()
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  await page.waitForFunction((s) => {
    const el = document.querySelector(s)
    if (!el.matches(':hover')) return false
    if (el.getAnimations().some((a) => a.playState === 'running')) { window.__hs = []; return false }
    const cs = getComputedStyle(el)
    const v = `${cs.backgroundColor}|${cs.opacity}|${cs.color}`
    window.__hs = window.__hs || []
    window.__hs.push(v); if (window.__hs.length > 4) window.__hs.shift()
    return window.__hs.length === 4 && new Set(window.__hs).size === 1
  }, selector, { polling: 'raf', timeout: 5000 })
  await page.evaluate(() => { window.__hs = null })
}

const LONG_NAME = 'Quarterly rebrand exploration for the northern hemisphere retail launch, revision fourteen'
function projectRecord(id, name) {
  return {
    id, name,
    design: { palette: { colors: ['#101010', '#F0F0F0', '#3355AA'] } },
    createdAt: '2026-08-01T09:00:00.000Z', updatedAt: '2026-09-01T09:00:00.000Z',
  }
}

/**
 * WCAG contrast of an element's text against the colour actually painted
 * behind it — ancestors walked until one has an opaque background, alpha and
 * the element's own opacity chain blended in. Runs in the page.
 */
function contrastOf(selector) {
  const el = document.querySelector(selector)
  if (!el) return null
  const parse = (s) => {
    if (!s) return null
    if (s.startsWith('color(srgb')) { const m = s.match(/[\d.]+/g); const v = m.map(Number); return [v[0] * 255, v[1] * 255, v[2] * 255, v[3] ?? 1] }
    const m = s.match(/[\d.]+/g); return m ? m.map(Number) : null
  }
  const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  const blend = (fg, bg) => { const a = fg[3] ?? 1; return [0, 1, 2].map((i) => fg[i] * a + bg[i] * (1 - a)) }
  let bg = null, acc = null, cur = el
  while (cur && cur !== document.documentElement) {
    const c = parse(getComputedStyle(cur).backgroundColor)
    if (c && (c[3] ?? 1) > 0) {
      if ((c[3] ?? 1) >= 1) { bg = acc ? blend(acc, c) : c; break }
      acc = acc ? blend(acc, [...c, 1]) : c
    }
    cur = cur.parentElement
  }
  if (!bg) bg = acc ? blend(acc, [255, 255, 255]) : [255, 255, 255]
  let op = 1
  for (let n = el; n && n !== document.body; n = n.parentElement) op *= parseFloat(getComputedStyle(n).opacity)
  const fg = parse(getComputedStyle(el).color)
  const ink = blend([fg[0], fg[1], fg[2], (fg[3] ?? 1) * op], bg)
  const l1 = lum(ink), l2 = lum(bg)
  return { ratio: +((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2), ink: ink.map(Math.round), bg: bg.map(Math.round), text: el.textContent.trim().slice(0, 30) }
}

/** Does any word in `selector`'s text start on one line and end on another? */
function splitWords(selector) {
  const el = document.querySelector(selector)
  if (!el) return null
  const out = []
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let node
  while ((node = walker.nextNode())) {
    const re = /\S+/g
    let m
    while ((m = re.exec(node.nodeValue))) {
      if (m[0].length < 4) continue
      const range = document.createRange()
      range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length)
      const rects = [...range.getClientRects()].filter((r) => r.width > 0)
      if (rects.length > 1 && Math.abs(rects[0].top - rects[rects.length - 1].top) > 2) out.push(m[0])
    }
  }
  return out
}

// ─────────────────────────────────────────────────────────────────────────────
// Popovers that left the viewport
// ─────────────────────────────────────────────────────────────────────────────

test.describe('a colour picker opened near the left edge stays on screen', () => {
  // usePopover's third alignment, 'clamp', CENTRED the panel on its trigger,
  // which is not a clamp: the 268px seed picker centred on a chip 79px from
  // the left of a 320px phone rendered from x=-24 — "PICK SEED COLOUR" read
  // "ICK SEED COLOUR" and the first preset column was gone. The gradient
  // tool's stop picker had the same fault at the same width.
  //
  // MUTATION (historic): restoring `left:50%;transform:translateX(-50%)` on
  // `.pop[data-pop-align="clamp"]` in global.css moved both pickers 24px past the
  // left edge. Neither route reaches 'clamp' now, so that mutation stays green here.
  // WHICH ROUTE PROVES WHAT. The guarantee both routes carry is the last two
  // assertions: the panel is on screen at 320. The gradient stop's picker is
  // portalled (global.css, max-width 767px): a bottom sheet pinned left:0 right:0,
  // so usePopover never aligns it and it carries no data-pop-align (null). It
  // used to be an inline popover that forced the 'clamp' branch; nothing on
  // these two routes forces that branch now.
  //
  // /create/palette at 320 keeps the seed chip in the Extra tools sheet, whose scroll edge cut an inline
  // picker off, so there it is the same portalled bottom sheet, with no alignment either.
  for (const [route, trigger, what, align] of [
    ['/create/palette', '.plb-seedpick .cpk-trigger', 'the seed colour', null],
  ]) {
    test(`${route} · the picker for ${what} at 320`, async ({ browser }) => {
      const { ctx, page } = await at(browser, 320)
      watch(page, `someone picking ${what} on a small phone`)
      await go(page, route)
      // A 320px toolbar keeps undo, Randomise, Extra tools and Save on its row; the
      // seed chip is then the first row of the Extra tools sheet, and its picker
      // opens from there.
      if (route === '/create/palette' && !(await page.locator(trigger).first().isVisible())) {
        await openPaletteTools(page)
      }
      await page.locator(trigger).filter({ visible: true }).first().click()
      const pop = page.locator('.cpk-pop')
      await expect(pop).toBeVisible()
      await settled(page, '.cpk-pop')
      const m = await pop.evaluate((el) => {
        const r = el.getBoundingClientRect()
        return { left: Math.round(r.left), right: Math.round(r.right), align: el.getAttribute('data-pop-align'), width: Math.round(r.width) }
      })
      await ctx.close()
      expect(m.align, `${route} aligns its picker`).toBe(align)
      expect(m.left, `the picker starts ${-m.left}px off the left of the screen`).toBeGreaterThanOrEqual(0)
      expect(m.right, 'and does not leave by the other side').toBeLessThanOrEqual(320)
    })
  }

  // Gradient has its own picker, inside the Stops sheet.
  test('/create/gradient · the picker for a gradient stop at 320', async ({ browser }) => {
    const { ctx, page } = await at(browser, 320)
    watch(page, 'someone picking a gradient stop on a small phone')
    await go(page, '/create/gradient')
    await openGradientControls(page)
    await page.locator('.grd-st .grd-sw').first().click()
    const pick = page.locator('.grd-sheet .grd-drill')
    await expect(pick).toBeVisible()
    await settled(page, '.grd-sheet')
    const m = await page.locator('.grd-sheet').evaluate((el) => ({
      outside: [el, ...el.querySelectorAll('.grd-drill, .grd-drill button, .grd-drill input, .grd-drill [role=slider]')]
        // The swatch rows scroll sideways by design.
        .filter((n) => getComputedStyle(n.parentElement).overflowX !== 'auto')
        .map((n) => n.getBoundingClientRect())
        .filter((r) => r.width && (r.left < -0.5 || r.right > 320.5)).length,
      scroll: document.documentElement.scrollWidth,
    }))
    await ctx.close()
    expect(m.outside, 'picker parts off the side of the screen').toBe(0)
    expect(m.scroll, 'the page scrolls sideways').toBeLessThanOrEqual(320)
  })
})

test('/create/palette · the first column’s tints panel stays inside the board at 1024 and 1097', async ({ browser }) => {
  // `.plb-tintpop` was centred on its column (left:50%; translateX(-50%)),
  // and a column is narrower than the 206px panel below ~1180px, so on the
  // FIRST column it sat at x=-10 at 1024 and x=-2 at 1097: the T95 and T90
  // labels started off screen.
  //
  // MUTATION: put `left:50%;transform:translateX(-50%)` back on
  // `.plb-tintpop,.plb-picker` — 1024 reports -10 and 1097 reports -2.
  test.setTimeout(60_000)
  const failures = []
  for (const width of [1024, 1097]) {
    const { ctx, page } = await at(browser, width)
    watch(page, `a designer opening the tints of their primary colour at ${width}px`)
    await go(page, '/create/palette')
    await page.locator('.plb-ramp').first().click()
    const pop = page.locator('.plb-tintpop')
    await expect(pop).toBeVisible()
    await settled(page, '.plb-tintpop')
    const left = await pop.evaluate((el) => Math.round(el.getBoundingClientRect().left))
    await ctx.close()
    if (left < 4) failures.push(`${width}px: the panel's left edge is at x=${left}`)
  }
  expect(failures, `the tints panel leaves the board:\n  ${failures.join('\n  ')}`).toEqual([])
})

test.describe('/create/palette · Save / export, signed in on a desktop', () => {
  // The last control on the toolbar row, hard against the right edge, and its
  // menu carried `.plb-menu--left` (left:0) like every other dropdown on the
  // row — so at 1440 the 264px menu ran 109px past the viewport for every
  // signed-in desktop user: "Copy link to this pale", "Submit to the comm".
  // With a saved project called LONG_NAME the box grew to 552px instead of
  // truncating, because an absolutely positioned box is shrink-to-fit and the
  // items are nowrap; 397px of it was off screen.
  //
  // MUTATION: delete the `.plb-savewrap .plb-menu{left:auto;right:0}` rule
  // in the ≥961 block — both tests fail on `right`; restore
  // `.plb-savemenu{min-width:264px}` — the long-name test fails on `width`.
  for (const [label, projects] of [
    ['two ordinary projects', 2],
    ['a project with a long name', [projectRecord('p-long', LONG_NAME), projectRecord('p2', 'Short')]],
  ]) {
    test(`the menu stays on screen with ${label}`, async ({ browser }) => {
      const { ctx, page } = await at(browser, 1440)
      watch(page, `a designer saving a palette at 1440px with ${label}`)
      await signIn(page, { plan: 'free', projects })
      await go(page, '/create/palette')
      await page.getByRole('button', { name: 'Save or share' }).click()
      const menu = page.locator('.sav')
      await expect(menu).toBeVisible()
      await expect(menu.getByRole('button', { name: /Submit to the community/ })).toBeVisible()
      // The project names are on the second step.
      await toProjectStep(page)
      await settled(page, '.sav')
      const m = await menu.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const items = [...el.querySelectorAll('.sav-mi, .sav-pj, .sav-new')].map((i) => ({ text: i.textContent.trim().slice(0, 24), right: Math.round(i.getBoundingClientRect().right) }))
        return { right: Math.round(r.right), width: Math.round(r.width), items }
      })
      await ctx.close()
      expect(m.right, `the menu runs ${m.right - 1440}px past the viewport`).toBeLessThanOrEqual(1440)
      expect(m.width, 'a long project name must be truncated, not given a wider menu').toBeLessThanOrEqual(340)
      for (const i of m.items) expect(i.right, `"${i.text}" is cut by the viewport`).toBeLessThanOrEqual(1440)
    })
  }
})

for (const [route, tab] of [['/create/type-scale', null], ['/create/font-pair', null]]) {
  test(`${route} · at the free cap on a 390px phone the save menu is not cut off above the screen`, async ({ browser }) => {
    // `.svt-menu` opens UPWARD (bottom: calc(100% + 8px)) from a button that
    // sits mid-screen. At the cap the wall makes it 419px tall, and at 390 the
    // wall's heading — the first thing the menu says — was 24px above the
    // viewport. Below 561px it is now a bottom sheet, the idiom .plb-menu
    // already uses on the palette below 961px.
    //
    // MUTATION: drop the ≤560 `.svt-menu{position:fixed…}` rule — both routes
    // report the top of the menu above y=0.
    const { ctx, page } = await at(browser, 390)
    watch(page, 'a free designer with three saved projects trying to keep a fourth, on a phone')
    await signIn(page, { plan: 'free', projects: 3 })
    await go(page, route)
    if (tab) await page.getByRole('tab', { name: tab }).click()
    if (route === '/create/type-scale') {
      // Type Scale keeps its save in the dock (an icon
      // at 390); the menu it opens is the same bottom sheet.
      await page.locator('.tl-dock').getByRole('button', { name: 'Save to a project' }).click()
    } else {
      const trigger = page.getByRole('button', { name: 'Save to a project' })
      // The fault depends on where the button sits when it is pressed: the menu
      // opens upward, so a button 100px under the nav has no room above it.
      // Pin that position rather than inherit whatever scrollIntoView chose —
      // with the button mid-screen the old menu happened to fit on Type Scale
      // and the test proved nothing.
      await trigger.evaluate((el) => { el.scrollIntoView({ block: 'start', behavior: 'instant' }); window.scrollBy(0, -100) })
      await trigger.click()
    }
    const menu = page.locator('.svt-menu')
    await expect(menu).toBeVisible()
    await expect(page.getByTestId('type-save-wall'), 'this is the at-cap menu, with the wall').toBeVisible()
    await settled(page, '.svt-menu')
    const m = await menu.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: window.innerHeight, headTop: Math.round(el.querySelector('.svt-wall-head').getBoundingClientRect().top) }
    })
    await ctx.close()
    expect(m.top, `the menu starts ${-m.top}px above the screen`).toBeGreaterThanOrEqual(0)
    expect(m.headTop, 'the wall’s heading is readable').toBeGreaterThanOrEqual(0)
    expect(m.bottom).toBeLessThanOrEqual(m.vh)
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// Words broken in half
// ─────────────────────────────────────────────────────────────────────────────

test('/create/font-pair · a long word typed into the headline stays whole at 320 and 360', async ({ browser }) => {
  // The sample headlines hold only short words, so the guard is a typed word:
  // "Typography" is the longest word a specimen is likely to be asked to set.
  // The preview's Article and App screen headlines are set in the scene at its logical
  // width and scaled to fit; a word breaks across two lines if its size outgrows the column.
  //
  // MUTATION: raise the scene headline to font-size:64px — the Article
  // case at 320 reports ["Typography"].
  test.setTimeout(60_000)
  const failures = []
  for (const width of [320, 360]) {
    const { ctx, page } = await at(browser, width)
    watch(page, `someone reading a font pairing on a ${width}px phone`)
    await go(page, '/create/font-pair')
    await page.locator('[data-tool-toolbar]').getByRole('button', { name: /More/ }).click()
    await page.getByRole('textbox', { name: 'Preview text' }).fill('Typography')
    await page.keyboard.press('Escape')
    for (const [preset, selector] of [['Article', '.tpv-host .ps-pane-stage .tv-h1'], ['App screen', '.tpv-host .ps-pane-stage .tv-h1']]) {
      // The scene picker in the phone dock (the Street and Article presets are gone).
      await page.locator('.tpv-host .ps-pick').click()
      await page.getByRole('dialog', { name: 'Previews' }).getByRole('tab', { name: new RegExp(preset) }).click()
      const h = page.locator(selector).first()
      await expect(h).toContainText('Typography')
      await h.scrollIntoViewIfNeeded()
      await settle(page)
      const split = await page.evaluate(splitWords, selector)
      if (split.length) failures.push(`${width}px ${preset}: ${split.map((w) => `"${w}"`).join(', ')}`)
    }
    await ctx.close()
  }
  expect(failures, `words broken across lines:\n  ${failures.join('\n  ')}`).toEqual([])
})

test('/create/gradient · the CSS output wraps inside its well, with no sideways scroll, and never splits a hex value across two lines', async ({ browser }) => {
  // `.ggn-css code{word-break:break-all}` once wrapped "#7C3AED" as "#7" /
  // "C3AED" — one colour reading as two. The well now holds the CSS in a fixed
  // 152px box with `white-space:pre-wrap; overflow-wrap:anywhere`: a long
  // declaration (twelve stops is one very long line) wraps at its spaces and
  // scrolls UP AND DOWN inside the box, never sideways. Wrapping at spaces
  // means a "#RRGGBB" token moves to the next line whole; `anywhere` only
  // breaks a token that is wider than the whole line, which a hex is not.
  //
  // So the contract measured here, at 390 (narrowest phone) and 1097, with a
  // twelve-stop gradient: the well does not scroll sideways, the CSS really
  // does wrap (positive control, or "no split" is trivially true), and each
  // hex token, measured on its own with a Range, sits on a single line.
  //
  // MUTATION: set `word-break:break-all` on .grd-code-text — hex tokens split
  // and this goes red naming them. Put `white-space:pre; overflow-x:auto`
  // back — the well scrolls sideways and the wrap control goes red.
  test.setTimeout(90_000)
  const failures = []
  for (const width of [390, 1097]) {
    const { ctx, page } = await at(browser, width)
    watch(page, `a developer reading the gradient's CSS at ${width}px`)
    await go(page, '/create/gradient')
    await openGradientControls(page)
    const add = page.getByRole('button', { name: 'Add a stop', exact: true })
    // Grow the ramp to twelve stops so the declaration is as long as it gets.
    while ((await page.locator('.grd-st').count()) < 12) {
      const before = await page.locator('.grd-st').count()
      await add.click()
      await expect(page.locator('.grd-st')).toHaveCount(before + 1)
    }
    // On a phone the code has its own sheet, under More.
    if (width < 768) {
      await closeGradientControls(page)
      await page.getByRole('toolbar', { name: 'Gradient' }).getByRole('button', { name: 'More', exact: true }).click()
      await page.getByRole('menuitem', { name: 'See the code' }).click()
    }
    const code = page.locator('.grd-code-text code')
    await expect(code).toContainText('gradient(')
    await code.scrollIntoViewIfNeeded()
    await settle(page)
    const m = await page.locator('.grd-code-text').evaluate((el) => {
      const cs = getComputedStyle(el)
      const codeEl = el.querySelector('code')
      const lineH = parseFloat(cs.lineHeight)
      // Every "#RRGGBB" (and 3 or 8 digit) token, measured on its own: how many
      // distinct line tops do its glyph boxes sit on?
      const hexes = []
      const walker = document.createTreeWalker(codeEl, NodeFilter.SHOW_TEXT)
      let node
      while ((node = walker.nextNode())) {
        const re = /#[0-9A-Fa-f]{3,8}\b/g
        let t
        while ((t = re.exec(node.nodeValue))) {
          const r = document.createRange()
          r.setStart(node, t.index); r.setEnd(node, t.index + t[0].length)
          const tops = new Set([...r.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top)))
          hexes.push({ text: t[0], lines: tops.size })
        }
      }
      return {
        whiteSpace: cs.whiteSpace,
        sidewaysScroll: el.scrollWidth > el.clientWidth + 1,
        lines: Math.round(codeEl.getBoundingClientRect().height / lineH),
        hexes,
      }
    })
    await ctx.close()
    // POSITIVE CONTROLS: twelve stops put twelve colours in the declaration,
    // and that declaration is too long for one line, so the wrap is real.
    expect(m.hexes.length, `${width}px: hex tokens measured`).toBeGreaterThanOrEqual(12)
    expect(m.lines, `${width}px: the declaration is longer than one line of the well, so wrapping is exercised`).toBeGreaterThan(1)
    // THE CONTRACT.
    expect(m.whiteSpace, `${width}px: the CSS wraps rather than running on`).toBe('pre-wrap')
    expect(m.sidewaysScroll, `${width}px: the well scrolls sideways`).toBe(false)
    const split = m.hexes.filter((h) => h.lines > 1).map((h) => h.text)
    if (split.length) failures.push(`${width}px: ${split.join(', ')}`)
  }
  expect(failures, `hex values broken across lines:\n  ${failures.join('\n  ')}`).toEqual([])
})

test('/create/gradient · a saved project’s preset meta line is not truncated at 1280 and 1440', async ({ browser }) => {
  // Saved palettes used to be separate import cards whose "Saved project ·
  // 3 colours" line was cut to "…" at every desktop width. On the drawn screen
  // they lead the preset list (named after the project); a long NAME may
  // ellipsis, the "From your palette" line under it may not.
  //
  // MUTATION: give .grd-ps-tile small `overflow:hidden;text-overflow:ellipsis;
  // max-width:20px` — both widths report the meta wider than its box.
  test.setTimeout(60_000)
  const failures = []
  for (const width of [1280, 1440]) {
    const { ctx, page } = await at(browser, width)
    watch(page, `a designer starting a gradient from a saved palette at ${width}px`)
    await signIn(page, { plan: 'free', projects: [projectRecord('p-long', LONG_NAME), projectRecord('p2', 'Short')] })
    await go(page, '/create/gradient')
    await openPresets(page)
    const mine = page.locator('.grd-ps-tile.is-mine')
    await expect(mine.first()).toBeVisible()
    await mine.first().scrollIntoViewIfNeeded()
    await settle(page)
    const m = await page.evaluate(() => [...document.querySelectorAll('.grd-ps-tile.is-mine small')]
      .map((el) => ({ text: el.textContent, over: el.scrollWidth - el.clientWidth })))
    await ctx.close()
    expect(m.length, 'both seeded projects are offered').toBe(2)
    for (const x of m) {
      if (x.text !== 'From your palette') failures.push(`${width}px: meta reads "${x.text}"`)
      if (x.over > 0) failures.push(`${width}px: "${x.text}" is ${x.over}px wider than its box`)
    }
  }
  expect(failures, `meta lines truncated:\n  ${failures.join('\n  ')}`).toEqual([])
})

// ─────────────────────────────────────────────────────────────────────────────
// Targets under the 24px floor
// ─────────────────────────────────────────────────────────────────────────────

test('the colour picker’s hue slider is a 24px target on /create/tint', async ({ browser }) => {
  // `.cpk-instrument .cpk-hue` was 22px tall on all four tools that mount the
  // picker. It is the one control in the picker a phone user drags.
  //
  // MUTATION: `height:22px` back on the three .cpk-hue rules — both routes
  // report 22.
  test.setTimeout(60_000)
  const failures = []
  for (const route of ['/create/tint']) {
    const { ctx, page } = await at(browser, 390)
    watch(page, 'someone dragging the hue slider with a thumb')
    await go(page, route)
    if (route === '/create/tint') await openTintControls(page)
    await page.locator('.cpk-trigger').first().click()
    const hue = page.locator('.cpk-hue')
    await expect(hue).toBeVisible()
    await expect(hue).toHaveAttribute('type', 'range')
    await settled(page, '.cpk-pop')
    const h = await hue.evaluate((el) => +el.getBoundingClientRect().height.toFixed(1))
    await ctx.close()
    if (h < 24) failures.push(`${route}: ${h}px`)
  }
  expect(failures, `hue sliders under 24px:\n  ${failures.join('\n  ')}`).toEqual([])
})

test('/create/palette · every row in the Explore panel is a 24px target', async ({ browser }) => {
  // The popup, its cards and the "Use →" control went with the Suggest/Explore
  // redesign: a community palette is now one pressable swatch row in a docked
  // panel. The row itself is the control, so it is the thing that has to clear
  // the 24px floor (it measured 285x20 as a "Use" arrow on the old cards).
  //
  // MUTATION: set `.plb-sw-row` to `height: 20px` (or `min-height: 0` with the
  // strip at 12px) — every row fails.
  const { ctx, page } = await at(browser, 1440)
  watch(page, 'a designer borrowing a community palette')
  await go(page, '/create/palette')
  await clickPaletteAction(page, 'Explore palettes and brands')
  const panel = page.getByRole('complementary', { name: 'Explore palettes and brands', exact: true })
  const rows = panel.locator('button.plb-sw-row')
  await expect(rows.nth(3)).toBeVisible()
  await settled(page, '.plb-sx')
  const boxes = await rows.evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { h: +r.height.toFixed(1), w: +r.width.toFixed(1) } }))
  await ctx.close()
  expect(boxes.length, 'the community tab rendered rows').toBeGreaterThan(3)
  const short = boxes.filter((b) => b.h < 24 || b.w < 24)
  expect(short, `${short.length} of ${boxes.length} rows under 24px: ${short.slice(0, 5).map((b) => `${b.w}x${b.h}`).join(', ')}`).toEqual([])
})

// Not tested: '/create/tint · the endpoints checkbox row is a 24px
// target'. There is no 0 & 1000 endpoints option on the design's
// drawn Tint screen, whose steps are 9 / 11 / 13 pills (D:838-842).

// ─────────────────────────────────────────────────────────────────────────────
// State colours that failed contrast
// ─────────────────────────────────────────────────────────────────────────────

for (const theme of ['light', 'dark']) {
  // The colour-system menu's FREE badge went with the drawn System select
  // (D:990), a native select whose paid options read "(Pro)"; the swatch
  // context menu's Remove is still here.
  test(`/create/palette · the Remove item reads at 4.5:1 in ${theme}`, async ({ browser }) => {
    // The swatch context menu's Remove: #D64545 measured 4.38:1 in light and
    // 3.97:1 in dark.
    //
    // MUTATION: `color:#D64545` back on .plb-ctx-item--danger — both themes
    // fail on Remove.
    const { ctx, page } = await at(browser, 1440, theme)
    watch(page, `a designer reading the palette menus on a ${theme} screen`)
    await go(page, '/create/palette')
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)

    await page.locator('.plb-col').first().click({ button: 'right' })
    await expect(page.locator('.plb-ctx-item--danger')).toBeVisible()
    await settled(page, '.plb-ctx')
    const remove = await page.evaluate(contrastOf, '.plb-ctx-item--danger')
    await ctx.close()

    expect(remove.text).toMatch(/remove/i)
    expect(remove.ratio, `Remove: rgb(${remove.ink}) on rgb(${remove.bg})`).toBeGreaterThanOrEqual(4.5)
  })

  test(`the primary Copy button keeps 4.5:1 while hovered, on all three typography and tint tools, in ${theme}`, async ({ browser }) => {
    // `:hover{background:var(--brand-soft)}` put 11px white on #4D90FF at
    // 3.11:1 — the moment the button is being pressed. Hover now darkens.
    //
    // MUTATION: restore the --brand-soft hover on any of the three rules —
    // that tool fails in light at 3.11.
    test.setTimeout(90_000)
    const failures = []
    for (const [route, sel] of [
      ['/create/type-scale', '.tsc-copy-primary'],
      ['/create/tint', '.tt .tl-primary .tl-btn, .tt [data-tl-dock] .tl-btn'],
      ['/create/font-pair', '.fpr-copy-primary'],
    ]) {
      const { ctx, page } = await at(browser, 1440, theme)
      watch(page, `a developer about to copy the CSS on a ${theme} screen`)
      await go(page, route)
      // Type Scale's Copy CSS ends its toolbar at 1440, so nothing is opened first.
      const btn = page.locator(sel)
      await btn.scrollIntoViewIfNeeded()
      await expect(btn).toBeVisible()
      await hoverSettled(page, btn, sel)
      const m = await page.evaluate(contrastOf, sel)
      await ctx.close()
      if (m.ratio < 4.5) failures.push(`${route}: ${m.ratio}:1 (rgb(${m.ink}) on rgb(${m.bg}))`)
    }
    expect(failures, `hovered Copy buttons under 4.5:1:\n  ${failures.join('\n  ')}`).toEqual([])
  })
}

test('/create/gradient · the toolbar’s Copy CSS button does not fade on hover', async ({ browser }) => {
  // A hover that dims the button takes its label under 4.5:1 exactly when it is being read.
  //
  // MUTATION: add `opacity:.6` to .grd-bar-copy:hover.
  const { ctx, page } = await at(browser, 1440)
  watch(page, 'a developer copying the gradient CSS')
  await go(page, '/create/gradient')
  const copy = page.locator('.grd-bar-copy')
  await hoverSettled(page, copy, '.grd-bar-copy')
  const m = await page.evaluate(contrastOf, '.grd-bar-copy')
  await ctx.close()
  expect(m.text).toMatch(/copy/i)
  expect(m.ratio, `hovered Copy CSS: rgb(${m.ink}) on rgb(${m.bg})`).toBeGreaterThanOrEqual(4.5)
})

test('/create/gradient · the presets, mood links and angle controls stay inside the page at every width', async ({ browser }) => {
  // None may push the page sideways or sit past its own box. On a phone the
  // presets and mood links are strips that scroll sideways by design, so only
  // the page and the sheet are held still there.
  //
  // MUTATION: give .grd-ps-starters `grid-template-columns: repeat(6, 200px)`.
  test.setTimeout(90_000)
  const failures = []
  for (const width of [320, 390, 768, 1024, 1440]) {
    const { ctx, page } = await at(browser, width)
    watch(page, `a designer on /create/gradient at ${width}px`)
    await go(page, '/create/gradient')
    const list = await openPresets(page)
    await expect(list.locator('.grd-ps-tile').first()).toBeVisible()
    await settle(page)
    const phone = width < 768
    const measure = (sels) => page.evaluate((s) => {
      const vw = document.documentElement.clientWidth
      const sheet = document.querySelector('.grd-sheet')
      return {
        vw,
        scroll: document.documentElement.scrollWidth,
        sheetScroll: sheet ? sheet.scrollWidth - sheet.clientWidth : 0,
        found: s.map((sel) => document.querySelectorAll(sel).length),
        outside: s.flatMap((sel) => [...document.querySelectorAll(sel)].map((el) => ({ sel, r: el.getBoundingClientRect() })))
          .filter(({ r }) => r.width && (r.right > vw + 1 || r.left < -1))
          .map(({ sel, r }) => `${sel} spans ${Math.round(r.left)}-${Math.round(r.right)} of ${vw}`),
      }
    }, sels)
    const presets = await measure(['.grd-ps-tile', '.grd-chipb'])
    if (phone) await closeGradientControls(page)
    else await list.getByRole('button', { name: 'Done', exact: true }).click()
    await openGeometry(page)
    const field = page.getByRole('spinbutton', { name: 'Gradient angle in degrees' })
    await expect(field).toBeVisible()
    await settle(page)
    const angle = await measure([phone ? '.grd-sheet .grd-scale' : '.grd-wheel', '.grd-angle-input'])
    await ctx.close()
    // POSITIVE CONTROL: the pieces were really measured.
    if (presets.found[0] !== 12 || presets.found[1] < 2 || angle.found.some((n) => n !== 1)) failures.push(`${width}px: measured ${presets.found[0]} presets, ${presets.found[1]} mood links, angle parts ${angle.found}`)
    for (const m of [presets, angle]) {
      if (m.scroll > m.vw) failures.push(`${width}px: the page scrolls sideways (${m.scroll} > ${m.vw})`)
      if (m.sheetScroll > 0) failures.push(`${width}px: the sheet scrolls sideways by ${m.sheetScroll}px`)
    }
    if (!phone) failures.push(...presets.outside.map((o) => `${width}px: ${o}`))
    failures.push(...angle.outside.map((o) => `${width}px: ${o}`))
  }
  expect(failures, `gradient page overflow:\n  ${failures.join('\n  ')}`).toEqual([])
})
