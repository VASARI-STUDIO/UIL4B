// The colour tools, measured across the width matrix rather than read off CSS.
//
// Prompted by a screenshot of /create/palette at ~660px that showed basic UI
// problems that better UI design replaces, such as buttons becoming a drop down.
//
// Four things this spec holds, each of them a defect that was rendered and
// measured before it was fixed:
//
//   1. SEVEN unlabelled icon buttons on every swatch row from 320 to 768 —
//      grip, lock, HCT, contrast, swap, copy, remove — 35 icon targets on one
//      screen. They are two and a named overflow menu now, which is the collapse
//      the `(min-width:769px) and (hover:none)` band already performed.
//   2. `.plb-role` was `display:none` below 769px, so on a phone the board could
//      not say which swatch was the PRIMARY, while the exports, tint scales and
//      UI preview all key off exactly that.
//   3. The page's h1 was 15px/700 in the toolbar — the SAME size and weight as
//      `.plb-hex`, so the page's name was typographically a colour value. It is
//      a heading area now, at the size its five siblings use.
//   4. Hovering "Add colour" animated `flex-basis`, and `.plb-col` is
//      `flex:1 1 0`, so all five swatches resized under the pointer.
//
// WHY EVERY TEST HERE CARRIES A POSITIVE CONTROL. Every assertion below is
// either a count or an absence, and both pass trivially against a page that
// never painted — zero oversized targets, zero overflow, zero contradictions.
// A route that failed to boot would make this file greener than a healthy one.
// So each test proves the probe read a live board FIRST, and the controls are
// mutation-proved: emptying the probe's own result turns them red.
import { test, expect } from './base.js'
import { go, signIn, watch, openGradientControls, closeGradientControls } from './helpers.js'
import { openPresets, openContrastPairs } from './tool-views.js'

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

/** The width matrix. 660 is the screenshot width; the rest are the device band. */
const WIDTHS = [320, 360, 390, 430, 660, 768, 834, 1024, 1280, 1440, 1920]

/** The band where `.plb-col` is a row: the drawn phone layout, below 768px
 *  (D:65). At 768 the board is columns and the actions menu waits for hover. */
const ROW_BAND = WIDTHS.filter((w) => w < 768)

/** WCAG 2.2 AA 2.5.8 (Target Size, Minimum). */
const MIN_TARGET = 24

// THE BUDGET IS PER PAGE LOAD, the same derivation 25-layout-target-sweep and
// 37-toolbar-tablet-band already use and for the same reason: the 30s default
// is a budget for a test that opens ONE page, and the matrix tests here open a
// fresh context and navigate once per width — twenty-two times for the role
// test, which runs both themes. On CI that test passed at 29.8s on one run and
// timed out at 30.0s on the next with nothing failing; locally it is 13.6s.
// Derived off the arrays that drive the loops, so adding a width raises the
// budget in the same edit. Each load's own waits keep their backstops, so a
// width that hangs still fails there, by name.
const LOAD_BUDGET_MS = 6000
const budget = (loads) => test.setTimeout(15000 + loads * LOAD_BUDGET_MS)

/** A context at an exact width: real touch metrics under 700, desktop above. */
async function at(browser, width, { theme = 'light', reducedMotion, height } = {}) {
  const ctx = await browser.newContext({
    ...(width < 700
      ? { viewport: { width, height: height ?? 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: IOS_UA }
      : { viewport: { width, height: height ?? 900 } }),
    ...(reducedMotion ? { reducedMotion } : {}),
  })
  await ctx.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* private mode */ } }, theme)
  return { ctx, page: await ctx.newPage() }
}

/**
 * Read only once the page has stopped moving.
 *
 * The same two exclusions `75-colour-tools-quality` documents, for the same
 * reason: an animation that never finishes is not an unsettled one. Infinite
 * ones are meant to be, and SCROLL-DRIVEN ones (`.rail-overflow` fades its edges
 * with `animation-timeline: scroll(self inline)`, and `.plb-toolbar-group` is
 * one of them) report `playState: 'running'` for as long as the rail exists,
 * because their progress is a scroll position and not a clock. Waiting on those
 * is waiting for the user to scroll.
 */
async function settled(page) {
  await page.waitForFunction(
    () => document.getAnimations().every((a) => {
      if (a.playState === 'finished' || a.playState === 'idle') return true
      if (a.timeline && a.timeline !== document.timeline) return true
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
 * One read of the palette board: what is painted, at what size, under what name.
 *
 * Everything comes back from ONE evaluate so the counts cannot be taken from
 * different frames of the same page.
 */
const readBoard = () => {
  const shown = (el) => {
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.opacity !== '0'
  }
  const cols = [...document.querySelectorAll('.plb-col')].filter(shown)
  const h1 = document.querySelector('h1#plb-page-title')
  const hex = document.querySelector('.plb-hex')
  return {
    // The positive control. Every count and every absence below is read off
    // this same board in this same frame.
    columns: cols.length,
    buttons: document.querySelectorAll('button').length,
    perColumn: cols.map((col) => {
      const tools = [...col.querySelectorAll('.plb-tool')].filter(shown)
      const role = col.querySelector('.plb-role')
      return {
        tools: tools.map((t) => t.getAttribute('aria-label') || t.className),
        undersized: tools
          .filter((t) => {
            const r = t.getBoundingClientRect()
            return r.width < 24 || r.height < 24
          })
          .map((t) => `${t.getAttribute('aria-label')} ${Math.round(t.getBoundingClientRect().width)}x${Math.round(t.getBoundingClientRect().height)}`),
        roleShown: !!(role && shown(role)),
        roleText: role ? role.textContent.trim() : null,
        width: Math.round(col.getBoundingClientRect().width),
      }
    }),
    h1: h1 ? { text: h1.textContent.trim(), size: parseFloat(getComputedStyle(h1).fontSize), tag: h1.tagName,
      width: Math.round(h1.getBoundingClientRect().width), display: getComputedStyle(h1).display } : null,
    heroPainted: !!document.querySelector('.plb-hero'),
    hexSize: hex ? parseFloat(getComputedStyle(hex).fontSize) : null,
    overflowX: document.documentElement.scrollWidth - innerWidth,
  }
}

/**
 * Every inline tool, hit-tested where a person actually meets it.
 *
 * A control whose centre hit-tests to something else is not operable, however
 * good its size. But row heights follow the generated colour names, which wrap
 * to one, two or three lines at 320px, so on arrival the last row sits anywhere
 * from clear of the phone tab bar to wholly behind it. A hit-test taken on
 * arrival measured that random draw, not the page. So each tool is focused, the
 * way a keyboard user reaches it, and tested once the scroll the focus causes
 * has stopped. A tool the page leaves under its own chrome, or under anything
 * else, still fails, and so does one below the fold, which an arrival read
 * never tested at all.
 */
const reachTools = async () => {
  const shown = (el) => {
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.opacity !== '0'
  }
  const frame = () => new Promise((r) => requestAnimationFrame(r))
  const out = []
  for (const col of [...document.querySelectorAll('.plb-col')].filter(shown)) {
    const covered = []
    let reached = 0
    for (const tool of [...col.querySelectorAll('.plb-tool')].filter(shown)) {
      tool.focus()
      if (document.activeElement === tool) reached++
      // A position read during a scroll is a number in transit: wait until a
      // whole frame passes without the scroll moving.
      let last = NaN
      for (let f = 0; f < 60 && scrollY !== last; f++) { last = scrollY; await frame() }
      const r = tool.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      if (hit !== tool && !tool.contains(hit)) covered.push(tool.getAttribute('aria-label'))
    }
    out.push({ reached, covered })
  }
  document.activeElement?.blur()
  return out
}

test.describe('the palette board across the width matrix', () => {
  test('a swatch row is the lock and a named menu, never seven icons', async ({ browser }) => {
    budget(ROW_BAND.length)
    for (const width of ROW_BAND) {
      const { ctx, page } = await at(browser, width)
      watch(page, `phone-sized visitor at ${width}px`)
      await go(page, '/create/palette')
      await expect(page.locator('.plb-col')).toHaveCount(5)
      await settled(page)
      const board = await page.evaluate(readBoard)

      // POSITIVE CONTROL, and it is the whole reason the counts below mean
      // anything: a board that never painted has no tools to over-count.
      expect(board.columns, `${width}px: the board painted five columns`).toBe(5)
      expect(board.buttons, `${width}px: the page painted its controls`).toBeGreaterThan(40)

      for (const [index, col] of board.perColumn.entries()) {
        // The drawn lock (D:1021) and the colour's named actions menu; the hex
        // itself is the copy control (D:1030).
        expect(col.tools.length, `${width}px, column ${index}: inline tools`).toBe(2)
        // Named, not merely few. Two unlabelled icons would pass a count.
        expect(col.tools[0], `${width}px, column ${index}`).toMatch(/^(Lock|Unlock) /)
        expect(col.tools[1], `${width}px, column ${index}`).toMatch(/^More actions for /)
        expect(col.undersized, `${width}px, column ${index}: below ${MIN_TARGET}px`).toEqual([])
      }
      expect(board.overflowX, `${width}px: horizontal overflow`).toBeLessThanOrEqual(0)

      const reach = await page.evaluate(reachTools)
      // POSITIVE CONTROL: every tool counted above took focus, so every one of
      // them was actually hit-tested.
      expect(reach.length, `${width}px: columns reached`).toBe(5)
      for (const [index, col] of reach.entries()) {
        expect(col.reached, `${width}px, column ${index}: tools that took focus`).toBe(2)
        expect(col.covered, `${width}px, column ${index}: centre hit-tests elsewhere`).toEqual([])
      }
      await ctx.close()
    }
  })

  test('a tool reached from the keyboard is scrolled clear of the phone tab bar', async ({ browser }) => {
    // The deterministic case of the check above. Rather than wait for a draw of
    // long colour names, a short phone is scrolled so the last row's lock sits
    // wholly behind the fixed tab bar, then the lock takes focus. A focused
    // control the browser judges "already in view" is not scrolled at all, so
    // this only passes while the scrollport excludes the bar.
    const { ctx, page } = await at(browser, 320, { height: 640 })
    await go(page, '/create/palette')
    await expect(page.locator('.plb-col')).toHaveCount(5)
    await settled(page)

    const lock = page.locator('.plb-col').nth(4).locator('.plb-tool').first()
    await expect(lock).toHaveAttribute('aria-label', /^(Lock|Unlock) /)

    const probe = (el, place) => new Promise((resolve) => {
      const bar = document.querySelector('.pnav-tabs')
      const barTop = bar.getBoundingClientRect().top
      if (place) {
        window.scrollTo({ top: scrollY + el.getBoundingClientRect().top - (barTop + 4), behavior: 'instant' })
      } else {
        el.focus()
      }
      let last = NaN
      const settle = () => {
        if (scrollY === last) {
          const r = el.getBoundingClientRect()
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          resolve({ top: r.top, bottom: r.bottom, barTop, focused: document.activeElement === el,
            onTool: hit === el || el.contains(hit), underBar: bar.contains(hit) })
          return
        }
        last = scrollY
        requestAnimationFrame(settle)
      }
      requestAnimationFrame(settle)
    })

    const placed = await lock.evaluate(probe, true)
    // POSITIVE CONTROL: the lock really is behind the bar before focus moves.
    // Without this, a page that never scrolled would make the check vacuous.
    expect(placed.underBar, `the lock was placed behind the tab bar (${JSON.stringify(placed)})`).toBe(true)
    expect(placed.top, 'the lock is inside the viewport, not below it').toBeLessThan(640)

    const reached = await lock.evaluate(probe, false)
    expect(reached.focused, 'the lock took focus').toBe(true)
    expect(reached.onTool, `the focused lock hit-tests to itself (${JSON.stringify(reached)})`).toBe(true)
    expect(reached.bottom, 'the focused lock ends above the tab bar').toBeLessThanOrEqual(reached.barTop + 1)
    await ctx.close()
  })

  test('nothing behind the overflow menu is lost — every action is there by name', async ({ browser }) => {
    // The collapse is only honest if the five actions it removed from the row
    // are reachable. Open the menu the `More actions` control opens and read it.
    const { ctx, page } = await at(browser, 390)
    await go(page, '/create/palette')
    await expect(page.locator('.plb-col')).toHaveCount(5)
    await settled(page)

    await page.locator('.plb-col').first().getByRole('button', { name: /^More actions for / }).click()
    const menu = page.getByRole('menu', { name: 'Colour actions' })
    await expect(menu).toBeVisible()

    const items = await menu.getByRole('menuitem').allInnerTexts()
    // POSITIVE CONTROL: a menu that opened empty would satisfy every
    // `toContain` below by vacuous truth if the list were filtered first.
    expect(items.length, 'the menu opened with rows in it').toBeGreaterThanOrEqual(8)

    const text = items.join(' | ')
    for (const action of ['Copy hex', 'Edit in HCT', 'View tints', 'Lock', 'Swap', 'Remove']) {
      expect(text, `"${action}" survived the collapse`).toContain(action)
    }
    // Contrast is not in the menu because it is on the colour itself: the
    // drawn AA chip (D:1032), free for everyone.
    await page.keyboard.press('Escape')
    await expect(page.locator('.plb-col').first().locator('.plb-aa')).toContainText(/:1 with (light|dark) text/)
    await ctx.close()
  })

  test('the role of a swatch is readable at every width, in both themes', async ({ browser }) => {
    // `.plb-role` was `display:none` below 769px. The role is the SLOT — it is
    // what the exports, the tint scales and the UI preview key off — and the
    // name above it describes the colour, not the job.
    const THEMES = ['light', 'dark']
    budget(THEMES.length * WIDTHS.length)
    for (const theme of THEMES) {
      for (const width of WIDTHS) {
        const { ctx, page } = await at(browser, width, { theme })
        await go(page, '/create/palette')
        await expect(page.locator('.plb-col')).toHaveCount(5)
        await settled(page)
        const board = await page.evaluate(readBoard)

        expect(board.columns, `${width}px ${theme}: the board painted`).toBe(5)
        const roles = board.perColumn.map((c) => c.roleText)
        // POSITIVE CONTROL: prove the roles are real strings before asserting
        // they are shown. An empty `.plb-role` is invisible AND has no text.
        expect(roles.every((r) => r && r.length > 1), `${width}px ${theme}: roles carry text (${roles})`).toBe(true)
        for (const [index, col] of board.perColumn.entries()) {
          expect(col.roleShown, `${width}px ${theme}, column ${index}: role "${col.roleText}" is painted`).toBe(true)
        }
        await ctx.close()
      }
    }
  })

  test('the page is named as a page, not as a hex value', async ({ browser }) => {
    // The h1 was 15px/700 in the toolbar and `.plb-hex` is 15px/700 on every
    // swatch, so the page's own name was set identically to a colour value.
    budget(WIDTHS.length)
    for (const width of WIDTHS) {
      const { ctx, page } = await at(browser, width)
      await go(page, '/create/palette')
      await expect(page.locator('.plb-col')).toHaveCount(5)
      await settled(page)
      const board = await page.evaluate(readBoard)

      expect(board.columns, `${width}px: the board painted`).toBe(5)
      // POSITIVE CONTROL: both sizes have to be real numbers before a
      // comparison between them says anything. A missing node reads null, and
      // `null > null` is false, which would fail loudly rather than silently.
      expect(board.h1, `${width}px: the page has an h1 in its heading area`).not.toBeNull()
      expect(board.hexSize, `${width}px: a swatch hex painted`).toBeGreaterThan(0)

      expect(board.h1.tag).toBe('H1')
      expect(board.h1.text).toBe('Palette Generator')
      // A screenshot had "Palette Generator" struck out of
      // this page. A workspace does not spend a display heading restating the
      // route's own name, and this one pushed the board below the fold on a
      // phone. The h1 stays in the document because `.plb-board` is
      // aria-labelledby it — hiding it visually must not take the board's
      // accessible name away — but it must not PAINT while the lede is empty.
      expect(board.heroPainted, `${width}px: no heading area paints while the lede is empty`).toBe(false)
      expect(board.h1.display, `${width}px: sr-only, never display:none`).not.toBe('none')
      expect(board.h1.width, `${width}px: the h1 is visually clipped`).toBeLessThanOrEqual(2)
      await ctx.close()
    }
  })

  test('signed in at the free cap, the board keeps its shape at 390 and 1280', async ({ browser }) => {
    // The swatch row's controls must not depend on who is looking. The save
    // menu and the refusal state mount extra markup at the cap.
    for (const width of [390, 1280]) {
      const { ctx, page } = await at(browser, width)
      await signIn(page, { plan: 'free', projects: 3 })
      await go(page, '/create/palette')
      await expect(page.locator('.plb-col')).toHaveCount(5)
      await settled(page)
      const board = await page.evaluate(readBoard)

      expect(board.columns, `${width}px signed in: the board painted`).toBe(5)
      expect(board.h1.text, `${width}px signed in`).toBe('Palette Generator')
      for (const [index, col] of board.perColumn.entries()) {
        expect(col.roleShown, `${width}px signed in, column ${index}`).toBe(true)
        expect(col.undersized, `${width}px signed in, column ${index}`).toEqual([])
        if (width < 768) expect(col.tools.length, `${width}px signed in, column ${index}`).toBe(2)
      }
      expect(board.overflowX, `${width}px signed in`).toBeLessThanOrEqual(0)
      await ctx.close()
    }
  })

  test('hovering "Add colour" does not resize the swatches', async ({ browser }) => {
    // `.plb-add` animated `flex-basis` 92px -> 116px and `.plb-col` is
    // `flex:1 1 0`, so the 24px came out of the board: measured at 1280x900,
    // every column went 238px -> 233px and slid left under the pointer.
    // Reduced motion is checked alongside because a viewer who has asked for
    // less motion must not be the only one who gets a still board.
    for (const reducedMotion of ['no-preference', 'reduce']) {
      const { ctx, page } = await at(browser, 1280, { reducedMotion })
      await go(page, '/create/palette')
      await expect(page.locator('.plb-col')).toHaveCount(5)
      await settled(page)

      const widths = () => page.evaluate(() =>
        [...document.querySelectorAll('.plb-col')].map((c) => Math.round(c.getBoundingClientRect().width)))

      const rest = await widths()
      // POSITIVE CONTROL: real, non-zero column widths, or "unchanged" is a
      // comparison of two empty arrays.
      expect(rest.length, `${reducedMotion}: five columns measured`).toBe(5)
      expect(Math.min(...rest), `${reducedMotion}: the columns have width`).toBeGreaterThan(50)

      await page.locator('.plb-add').hover()
      await settled(page)
      expect(await widths(), `${reducedMotion}: hovering the add rail moved the board`).toEqual(rest)
      await ctx.close()
    }
  })
})

test.describe('the contrast checker says nothing it cannot stand behind', () => {
  test('the live preview is a picture, and none of its text is in the heading outline', async ({ browser }) => {
    for (const theme of ['light', 'dark']) {
      const { ctx, page } = await at(browser, 1280, { theme })
      await go(page, '/create/contrast')
      await expect(page.locator('.cc-frame')).toBeVisible()
      await expect(page.locator('.cc-frame [role="img"] .cs-t').first()).toBeVisible()
      await settled(page)

      const read = await page.evaluate(() => ({
        headings: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => h.textContent.trim()),
        specimenTags: [...document.querySelectorAll('.cc-frame .cs-t')].map((e) => e.tagName),
        inViewHeadings: document.querySelectorAll('.cc-frame [role="img"] :is(h1,h2,h3,h4,h5,h6)').length,
        specimenText: [...document.querySelectorAll('.cc-frame')].map((e) => e.innerText).join(' '),
        body: document.body.innerText,
      }))

      // POSITIVE CONTROL. Every assertion under this line is an absence, and a
      // page that never rendered has an empty body that satisfies all of them.
      expect(read.headings.length, `${theme}: the page has a heading`).toBeGreaterThanOrEqual(1)
      expect(read.specimenTags.length, `${theme}: the preview's text rows painted`).toBeGreaterThanOrEqual(4)
      expect(read.specimenText.length, `${theme}: the preview has text in it`).toBeGreaterThan(60)

      // The preview is not a section of this document: its page title is a picture of
      // a heading, not an h2. The legend's own heading is the page's, so it is listed.
      expect(read.specimenTags, `${theme}: no preview row is a heading`).not.toContain('H2')
      expect(read.inViewHeadings, `${theme}: no heading inside the preview`).toBe(0)
      expect(read.headings, `${theme}: the outline is the page's own`).toEqual(['Contrast Checker'])
      // The pairs are a view now: opened, its heading joins the outline and still nothing from the preview does.
      await openContrastPairs(page)
      expect(await page.evaluate(() => [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => h.textContent.trim())), `${theme}: the outline with the pairs view open`)
        .toEqual(['Contrast Checker', 'Pairs to check'])

      // The claim that was retired, and the tagline beside it.
      expect(read.body, `${theme}`).not.toContain('Free while in beta')
      expect(read.body, `${theme}`).not.toContain('Ship a palette you can defend')
      await ctx.close()
    }
  })

  // The page must name its content: the preview is a named image, the side card
  // (the ratio and the tests) is a named complementary landmark, and the two
  // colour fields sit in their own named group in the main column, above the
  // preview and outside the side card.
  test('the preview and the instrument are both named', async ({ browser }) => {
    const { ctx, page } = await at(browser, 1440)
    await go(page, '/create/contrast')
    await expect(page.locator('.cc-frame')).toBeVisible()
    const instrument = page.getByRole('complementary', { name: 'Contrast result' })
    const specimen = page.getByRole('img', { name: /^Text sizes preview in your colours, (light|dark) theme$/ })
    await expect(instrument).toHaveCount(1)
    await expect(specimen).toHaveCount(1)
    const fields = page.getByRole('group', { name: 'Colours to check' })
    await expect(fields).toHaveCount(1)
    await expect(fields.getByRole('textbox', { name: 'Text colour' })).toHaveCount(1)
    await expect(fields.getByRole('textbox', { name: 'Background colour' })).toHaveCount(1)
    await expect(instrument.locator('.cc-ratio-num')).toHaveCount(1)
    await expect(instrument.locator('.cc-check')).toHaveCount(5)
    await expect(instrument.locator('#cc-fg')).toHaveCount(0)
    await expect(specimen.locator('.cs-t').first()).toBeVisible()
    // The fields come first: above the specimen in the page.
    const [fieldsTop, specimenTop] = await Promise.all([fields, specimen].map((l) => l.evaluate((e) => e.getBoundingClientRect().top)))
    expect(fieldsTop, 'the colour fields sit above the preview').toBeLessThan(specimenTop)
    await ctx.close()
  })

  // Every button on the checker is a pill, or a circle when it is square;
  // the fields keep their own radius. The colour swatch triggers and the
  // suggested pairs are samples and cards, not buttons, and keep theirs.
  test('the checker\'s buttons are pills and its fields are not', async ({ browser }) => {
    const { ctx, page } = await at(browser, 1440)
    await go(page, '/create/contrast')
    await expect(page.locator('.cc-ratio-verdict')).toBeVisible()
    const radii = await page.evaluate(() => [...document.querySelectorAll('.cc button, .cc input')]
      .filter((el) => el.getBoundingClientRect().width > 0)
      .map((el) => {
        const r = el.getBoundingClientRect()
        return { tag: el.tagName, cls: String(el.className), r: parseFloat(getComputedStyle(el).borderTopLeftRadius), w: r.width, h: r.height }
      }))
    // POSITIVE CONTROL: swap, the Text/Background pair, both fields, the pairs.
    expect(radii.length).toBeGreaterThan(8)
    // A palette swatch is its chip with the role name under it. The legend chips are multi-line toggle cards, like the pair cards, not
    // action buttons. They show on the first view now that it is Interface.
    const buttons = radii.filter((x) => x.tag === 'BUTTON' && !/cpk-trigger|cc-pair|cc-lg-chip|cc-swatch/.test(x.cls))
    expect(buttons.length, 'no buttons were measured').toBeGreaterThan(2)
    expect(buttons.filter((x) => x.r + 0.5 < Math.min(x.w, x.h) / 2), 'buttons that are not pills').toEqual([])
    expect(radii.filter((x) => x.tag === 'INPUT' && x.r >= 20 && x.w > x.h + 4), 'fields drawn as pills').toEqual([])
    await ctx.close()
  })
})

// The stop row's lock and remove buttons were 26px with a 34px pseudo-element
// hit area, because in the old two-up grid a real 44px squeezed the hex field.
// The list is one column now and they take a real 44px under a coarse pointer.
test.describe('the gradient stop row under a thumb', () => {
  test('every stop control is 44px on a phone', async ({ browser }) => {
    const { ctx, page } = await at(browser, 390)
    await go(page, '/create/gradient')
    // The stop rows are in the Controls sheet on a phone (a no-op from 768 up).
    await openGradientControls(page)
    await expect(page.locator('.grd-stop')).toHaveCount(3)
    const read = await page.evaluate(() => ({
      coarse: matchMedia('(pointer: coarse)').matches,
      boxes: [...document.querySelectorAll('.grd-stop-lock, .grd-stop-x, .grd-stop-swatch')]
        .map((el) => { const b = el.getBoundingClientRect(); return { cls: String(el.className), w: Math.round(b.width), h: Math.round(b.height) } }),
    }))
    expect(read.coarse, 'the context must present a coarse pointer').toBe(true)
    expect(read.boxes.length, 'three stops x three controls').toBe(9)
    expect(read.boxes.filter((b) => b.w < 44 || b.h < 44), 'stop controls under 44px').toEqual([])
    await ctx.close()
  })

  // The angle wheel, its number field, the Tints button and the Explore button
  // are new targets on the same page: each takes a real 44px under a coarse
  // pointer, and the field is 16px so iOS does not zoom when it is focused.
  test('the angle wheel, angle field, Tints button and Explore button are 44px on a phone', async ({ browser }) => {
    const { ctx, page } = await at(browser, 390)
    await go(page, '/create/gradient')
    await openGradientControls(page)
    await expect(page.locator('.grd-stop')).toHaveCount(3)
    // The angle disclosure and the presets menu are outside the sheet, so it closes for them.
    await closeGradientControls(page)
    // On a phone the wheel and its field sit behind "Angle and interpolation".
    const disclosure = page.getByRole('button', { name: 'Angle and interpolation' })
    await expect(disclosure).toHaveAttribute('aria-expanded', 'false')
    await disclosure.click()
    await expect(disclosure).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('.grd-wheel')).toBeVisible()
    // The Tints button is in the Controls sheet on a phone, the Explore button in the Presets dialog, and each
    // modal makes the other inert: read the wheel, the field and Tints with the sheet open, then Explore.
    const measure = (sels) => page.evaluate((list) => ({
      coarse: matchMedia('(pointer: coarse)').matches,
      boxes: list.map((sel) => {
        const el = document.querySelector(sel)
        const b = el?.getBoundingClientRect()
        return { sel, found: !!el, w: Math.round(b?.width ?? 0), h: Math.round(b?.height ?? 0), font: el ? parseFloat(getComputedStyle(el).fontSize) : 0 }
      }),
    }), sels)
    await openGradientControls(page)
    const inSheet = await measure(['.grd-wheel', '.grd-angle-input', '.grd-tints-btn'])
    await closeGradientControls(page)
    await openPresets(page)
    const inPresets = await measure(['.grd-explore-cta'])
    const read = { coarse: inSheet.coarse && inPresets.coarse, boxes: [...inSheet.boxes, ...inPresets.boxes] }
    expect(read.coarse, 'the context must present a coarse pointer').toBe(true)
    expect(read.boxes.filter((b) => !b.found), 'every target must exist on the page').toEqual([])
    expect(read.boxes.filter((b) => b.w < 44 || b.h < 44), 'targets under 44px').toEqual([])
    expect(read.boxes.find((b) => b.sel === '.grd-angle-input').font, 'the angle field must be 16px or more').toBeGreaterThanOrEqual(16)
    await ctx.close()
  })
})

// Each palette column's name, hex and role sit centred on the column, so the
// five label stacks share one centre line whatever the length of a name. And a
// phone reaches lock / copy / more only through the column's 32px tools, which
// a coarse pointer now gets at 44.
test.describe('the palette board, read and pressed', () => {
  test('from 769px every column’s label stack is centred on its column', async ({ browser }) => {
    const { ctx, page } = await at(browser, 1440)
    await go(page, '/create/palette')
    await expect(page.locator('.plb-col')).toHaveCount(5)
    await settled(page)
    const cols = await page.locator('.plb-col').evaluateAll((els) => els.map((col) => {
      const c = col.getBoundingClientRect()
      const name = col.querySelector('.plb-name')
      // The text's own ink box, so a centred block of full column width can't pass.
      const r = document.createRange(); r.selectNodeContents(name)
      const t = r.getBoundingClientRect()
      return { off: Math.abs((t.left + t.right) / 2 - (c.left + c.right) / 2), align: getComputedStyle(name).textAlign, narrower: t.width < c.width - 24 }
    }))
    expect(cols.length).toBe(5)
    for (const c of cols) {
      expect(c.align, 'name is centred').toBe('center')
      expect(c.narrower, 'the name is shorter than its column, so centring is visible').toBe(true)
      expect(c.off, 'the name sits on the column centre line').toBeLessThanOrEqual(2)
    }
    await ctx.close()
  })

  test('a phone gets 44px column tools', async ({ browser }) => {
    const { ctx, page } = await at(browser, 390)
    await go(page, '/create/palette')
    await expect(page.locator('.plb-col')).toHaveCount(5)
    const boxes = await page.locator('.plb-col .plb-tool').evaluateAll((els) => els
      .filter((el) => el.getBoundingClientRect().width > 0)
      .map((el) => { const b = el.getBoundingClientRect(); return { label: el.getAttribute('aria-label'), w: Math.round(b.width), h: Math.round(b.height) } }))
    expect(boxes.length, 'visible column tools').toBeGreaterThanOrEqual(10)
    expect(boxes.filter((b) => b.w < 44 || b.h < 44), 'column tools under 44px').toEqual([])
    await ctx.close()
  })
})
