import { closeRandomSettings, openRandomSettings, pressableSize, startLinear, LINEAR_START } from './gradient-controls.js'
// /create/gradient: the page is the same height whatever the gradient holds, and
// every swatch in the panel is a circle.
//
// Editing a stop, a type, a format, a colour space or a finish may change what
// is inside a slot, never the slot's size. A page that grows and shrinks under
// the pointer moves the very button the person is about to press again, so each
// sequence below records the page's scrollHeight and the heights of .tl-panel
// and .tl-main (plus the parts that could cause a change: the stop window, the
// code well and the canvas slot) after every step, and any step that differs
// from the first is a finding with its name on it.
//
// The expected sizes are hand-checked from the design, not read back from the
// code: list rows are 44px on a computer (36 from six stops, six rows at most)
// and 48px on a phone; dots, swatches and tints are as drawn.
//
// MUTATIONS (each turns the tests named red):
//   .grd .grd-lst { max-height: none }            -> the list height and long-list tests
//   the Remove button live at 2 stops             -> "the Remove button ... at two stops"
//   the Add button unmounted at 12                -> "Add a stop stays drawn at twelve"
//   removeStop ends in setActiveStop(0)           -> the "removing ..." selection tests
//   the angle keep ignored by Random              -> "Radial draws no angle field ..."
import { test, expect } from './base.js'
import { chooseMenuOption, go, signIn, watch, openGradientControls, closeGradientControls } from './helpers.js'

test.beforeEach(({ page }) => startLinear(page))

const ROUTE = '/create/gradient'
const MAX_STOPS = 12

// Fine pointer at 1440; touch emulation (coarse pointer, mobile viewport) at 768
// and 390, which is where the 56px rows and the 44px buttons apply.
const SCREENS = [
  { w: 1440, h: 900, touch: false },
  { w: 768, h: 1024, touch: true },
  { w: 390, h: 844, touch: true },
]

// The side panel from 768 up; on a phone the same sections are in the one sheet.
const panelOf = (page) => page.locator('.grd-side, .grd-sheet')
const stopRows = (page) => page.locator('.grd-st')
const addButton = (panel) => panel.getByRole('button', { name: 'Add a stop', exact: true })
// The chosen row and every unkept row carry Remove.
const removeButtons = (panel) => panel.getByRole('button', { name: /^Remove stop \d+$/ })
const stopSelect = (page, n) => stopRows(page).nth(n - 1).locator('.grd-stop-select')

/**
 * The page has stopped changing shape: fonts are loaded, no CSS transition or animation is
 * running, and the document's height is the same for ten frames running. Two frames after a
 * press are not enough on a loaded runner: a transition or a late font swap can still be in
 * flight and the page is a few pixels off for a moment. Gives up after 3s and returns, so a
 * page that never stops fails on the comparison that follows, not here.
 */
const settle = (page) => page.evaluate(() => new Promise((resolve) => {
  const t0 = performance.now()
  let last = -1
  let still = 0
  const tick = async () => {
    await document.fonts.ready
    const h = document.documentElement.scrollHeight
    still = h === last && document.getAnimations().length === 0 ? still + 1 : 0
    last = h
    if (still >= 10 || performance.now() - t0 > 3000) resolve()
    else requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}))

/**
 * Wait until the stop window has stopped scrolling: its scrollTop unchanged for ten
 * frames running (about 160ms). The page scrolls the active row into view with a
 * smooth scrollTo, and `reducedMotion: 'reduce'` in test.use does not turn that
 * off here (matchMedia reads false in the page), so two frames after a pick, an
 * add or a removal the window can still be mid-animation. Reading then is reading
 * a frame of the animation; reading once it has stopped is the position a designer
 * sees. Gives up after 3s and returns the last value, so a window that never
 * stops fails on the assertion that follows, not here.
 */
const windowSettled = (page) => page.locator('.grd-lst').evaluate((el) => new Promise((resolve) => {
  const t0 = performance.now()
  let last = el.scrollTop
  let still = 0
  const tick = () => {
    still = el.scrollTop === last ? still + 1 : 0
    last = el.scrollTop
    if (still >= 10 || performance.now() - t0 > 3000) resolve(last)
    else requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}))

/** The sizes that must not move, in CSS pixels. */
const SHAPE_KEYS = ['page', 'panel', 'main', 'stage', 'frame', 'panelOff', 'paint', 'line', 'role']
/**
 * What holds still, by layout. From 1100 the panel is beside the picture and neither moves. Under it the
 * panel (tablet) or the sheet (phone) sits below the picture, which takes the rest, so the two together
 * keep one height. A tablet panel is 392 for Linear, 444 for Radial, Conic, Mesh and Select, and 484
 * when those show four rows: `panelOff` is how far the panel is from that. A phone sheet is as tall as
 * its content, up to its cap.
 */
async function shapeOf(page) {
  return page.evaluate(() => {
    const h = (sel) => {
      const el = document.querySelector(sel)
      return el ? Math.round(el.getBoundingClientRect().height * 100) / 100 : null
    }
    const wide = window.innerWidth >= 1100
    const panel = h('.grd-side')
    const under = wide ? null : h('.grd-sheet') ?? panel
    let panelOff = null
    if (!wide && panel !== null) {
      const type = document.querySelector('.grd-side .grd-tabs button.is-on')?.textContent
      const tall = type !== 'Linear' || document.querySelector('.grd-side .grd-st input.grd-ck') !== null
      const rows = document.querySelectorAll('.grd-side .grd-st').length
      panelOff = panel - (!tall ? 392 : rows >= 4 ? 484 : 444)
    }
    return {
      page: document.documentElement.scrollHeight,
      panel: wide ? panel : null,
      main: wide ? h('.tl-main') : null,
      stage: wide ? h('.grd-stage') : null,
      frame: wide ? null : Math.round(under + h('.tl-main')),
      panelOff,
      // The Colours section, its status line, and the first row's role words.
      paint: h('.grd-paint-sec'),
      line: h('.grd-sub'),
      role: h('.grd-st-role'),
    }
  })
}

/** Records the shape after each step and reports every step that differs from the first. */
function ledger(page) {
  const rows = []
  return {
    // `skip` names what that one step changes by design.
    async mark(step, { skip = [] } = {}) {
      await settle(page)
      rows.push({ step, skip, ...(await shapeOf(page)) })
    },
    get count() { return rows.length },
    first: () => rows[0],
    drift() {
      const [first, ...rest] = rows
      const out = []
      if (first.panelOff) out.push(`${first.step}: the panel is ${first.panelOff}px off its design height`)
      for (const r of rest) {
        for (const k of SHAPE_KEYS) {
          if (!r.skip.includes(k) && r[k] !== first[k]) out.push(`${r.step}: ${k} is ${r[k]}px, was ${first[k]}px at "${first.step}"`)
        }
      }
      return out
    },
  }
}

const typeButton = (page, type) => page.getByRole('group', { name: 'Gradient type' }).getByRole('button', { name: type, exact: true })
const toolbar = (page) => page.getByRole('toolbar', { name: 'Gradient' })

/**
 * Runs `fn` with the phone's Shape sheet open (type, angle and colour blend live there), then puts the
 * Stops sheet back. From 768 up those controls are in the side panel and nothing is opened.
 */
async function inShape(page, fn) {
  // The bottom row is away while a sheet is up, so ask the width, not the button.
  const phone = page.viewportSize().width < 768
  if (phone) {
    await closeGradientControls(page)
    await page.locator('.grd-m--shape').click()
    await page.locator('.grd-sheet').waitFor()
  }
  await fn()
  if (phone) {
    await closeGradientControls(page)
    await openGradientControls(page)
  }
}
const pressType = (page, type) => inShape(page, () => typeButton(page, type).click())
// Random is in the toolbar at every width, and stays usable while a phone sheet is open.
const pressRandom = (page) => toolbar(page).getByRole('button', { name: 'Random', exact: true }).click()

/** A choice in the Random settings' Colours row. With no palette, Palette is aria-disabled but still answers a press with a message. */
const coloursChoice = (page, name) => page.getByRole('radiogroup', { name: 'Colours' }).getByRole('radio', { name, exact: true })

/** A palette of thirteen colours with a ramp made from the first, as a project would hold. */
const THIRTEEN = [
  '#2F6BFF', '#E0784E', '#3FAFA0', '#0B0C0E', '#F7F7F4', '#D9B93C', '#8B5CF0',
  '#52A069', '#E894AC', '#1B3FA8', '#7A7A7A', '#B0C4DE', '#CD5C5C',
]
const RAMP = [
  '#EEF3FF', '#D9E5FF', '#B8CEFF', '#8FB0FF', '#5F8BFF', '#2F6BFF',
  '#2556D1', '#1B41A3', '#142F78', '#0D1E4F', '#071230',
]
const withFullPalette = (page) => page.addInitScript(([colors, scale]) => {
  localStorage.setItem('vs-current-design', JSON.stringify({
    palette: { base: colors[0], harmony: 'auto', extraColors: [], activeIdx: 0, colors },
    tints: { from: colors[0], scale },
    // The page starts from the project palette when there is no gradient (76d8b6b28); these tests
    // are about the palette row, so they keep a stock gradient whose stops are no palette colour.
    gradient: { type: 'linear', angle: 160, space: 'oklch', source: 'own', stops: [{ color: '#0A0F2C', position: 0 }, { color: '#27348B', position: 50 }, { color: '#6E6BFF', position: 100 }] },
  }))
}, [THIRTEEN, RAMP])
/** A twelve-stop gradient whose stop n holds palette colour n, saved as the project's gradient. */
const withTwelveStops = (page) => page.addInitScript(([colors, scale]) => {
  const stops = colors.slice(0, 12).map((color, i) => ({ color, position: Math.round((i / 11) * 100) }))
  localStorage.setItem('vs-current-design', JSON.stringify({
    palette: { base: colors[0], harmony: 'auto', extraColors: [], activeIdx: 0, colors },
    tints: { from: colors[0], scale },
    gradient: { type: 'Linear', angle: 90, stops },
  }))
}, [THIRTEEN, RAMP])
const chipNamed = (page, name) => page.locator('.grd-paint-sec').getByRole('button', { name: new RegExp(`^${name}, #`) }).first()
const hexesOf = (page) => page.locator('.grd-stop-select').evaluateAll((els) => els.map((b) => b.getAttribute('aria-label').split(', ')[1]))
const roleOf = (page, n) => stopRows(page).nth(n - 1).locator('.grd-st-role')

async function open(page) {
  await go(page, ROUTE)
  await expect(page.getByRole('heading', { level: 1, name: 'Gradient' })).toBeVisible()
  await openGradientControls(page)
  await expect(panelOf(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await settle(page)
}

/** Remove stops from the top of the list until `n` are left. */
async function reduceTo(page, n) {
  const panel = panelOf(page)
  while ((await stopRows(page).count()) > n) {
    await removeButtons(panel).first().click()
  }
  await expect(stopRows(page)).toHaveCount(n)
}

for (const screen of SCREENS) {
  test.describe(`the page keeps its height at ${screen.w}px${screen.touch ? ' (touch)' : ''}${screen.w < 768 ? ', and so does the Controls sheet' : ''}`, () => {
    test.use({
      viewport: { width: screen.w, height: screen.h },
      hasTouch: screen.touch,
      isMobile: screen.touch,
      // Instant scrolling, so a measurement is never taken mid-animation.
      reducedMotion: 'reduce',
    })

    test('adding from two stops to twelve, and removing back to two, changes nothing', async ({ page }) => {
      watch(page, 'a designer building a long ramp')
      await open(page)
      const panel = panelOf(page)
      await reduceTo(page, 2)
      const l = ledger(page)
      await l.mark('2 stops')
      for (let n = 3; n <= MAX_STOPS; n++) {
        await addButton(panel).click()
        await expect(stopRows(page)).toHaveCount(n)
        await l.mark(`${n} stops`)
      }
      for (let n = MAX_STOPS - 1; n >= 2; n--) {
        await removeButtons(panel).last().click()
        await expect(stopRows(page)).toHaveCount(n)
        await l.mark(`back to ${n} stops`)
      }
      expect(l.count).toBe(21)
      expect(l.drift(), l.drift().join('\n')).toEqual([])
    })

    test('Linear, Radial and Conic take the same space, and Radial draws no angle row', async ({ page }) => {
      watch(page, 'a designer switching gradient type')
      await open(page)
      const l = ledger(page)
      await l.mark('Linear at rest')
      const angle = page.getByRole('slider', { name: 'Gradient angle', exact: true })
        .or(page.getByRole('spinbutton', { name: 'Gradient angle in degrees' }))
        .or(page.getByRole('spinbutton', { name: 'Gradient angle in degrees' }))
      for (const type of ['Radial', 'Conic', 'Linear', 'Radial', 'Linear']) {
        await pressType(page, type)
        await l.mark(`type ${type}`)
        await inShape(page, async () => {
          if (type === 'Radial') await expect(angle, 'Radial has no angle, so no angle control is drawn').toHaveCount(0)
          else await expect(angle.first(), `the angle is drawn for ${type}`).toBeVisible()
        })
      }
      expect(l.drift(), l.drift().join('\n')).toEqual([])
    })

    test('CSS, Tailwind and SVG take the same space, even with twelve stops', async ({ page }) => {
      watch(page, 'a developer comparing export formats')
      await open(page)
      const panel = panelOf(page)
      const formats = ['Tailwind', 'SVG', 'CSS']
      // A phone keeps the code under More, in a sheet of its own.
      const phone = screen.w < 768
      const showCode = async () => {
        if (!phone) return
        await closeGradientControls(page)
        await toolbar(page).getByRole('button', { name: 'More', exact: true }).click()
        await page.getByRole('menuitem', { name: 'See the code' }).click()
        await page.locator('.grd-sheet .grd-code').waitFor()
      }
      const atStart = ledger(page)
      await showCode()
      await atStart.mark('CSS at rest')
      for (const f of formats) {
        await page.getByRole('tab', { name: f, exact: true }).click()
        await atStart.mark(`${f} at the starting stops`)
      }
      // A phone sheet is as tall as its code, which the format changes: there only the page and the frame count.
      expect(atStart.drift(), atStart.drift().join('\n')).toEqual([])
      if (phone) { await closeGradientControls(page); await openGradientControls(page) }
      while ((await stopRows(page).count()) < MAX_STOPS) await addButton(panel).click()
      await showCode()
      const atTwelve = ledger(page)
      await atTwelve.mark('12 stops')
      for (const f of formats) {
        await page.getByRole('tab', { name: f, exact: true }).click()
        await atTwelve.mark(`${f} at 12 stops`)
        expect(atTwelve.drift(), atTwelve.drift().join('\n')).toEqual([])
      }
      // The long SVG is read by scrolling the well (the sheet on a phone), not by growing it.
      await page.getByRole('tab', { name: 'SVG', exact: true }).click()
      const well = await page.locator(phone ? '.grd-sheet-body' : '.grd-code-text').evaluate((el) => ({
        scroll: el.scrollHeight, client: el.clientHeight, overflowY: getComputedStyle(el).overflowY,
      }))
      expect(well.scroll, 'twelve stops of SVG are longer than the well').toBeGreaterThan(well.client)
      expect(['auto', 'scroll']).toContain(well.overflowY)
      expect(atTwelve.drift(), atTwelve.drift().join('\n')).toEqual([])
    })

    test('Perceived and Standard interpolation take the same space', async ({ page }) => {
      watch(page, 'a designer comparing colour spaces')
      await open(page)
      const l = ledger(page)
      await l.mark('start')
      for (const s of ['Standard', 'Perceived', 'Standard', 'Perceived']) {
        await inShape(page, () => chooseMenuOption(page, page.getByRole('button', { name: 'Colour blend' }), s === 'Standard' ? 'srgb' : 'oklch'))
        await l.mark(`space ${s}`)
      }
      expect(l.drift(), l.drift().join('\n')).toEqual([])
    })

    test('Random ten times, with whatever type and stops it lands on, changes nothing', async ({ page }) => {
      watch(page, 'a designer pressing Random')
      await open(page)
      const l = ledger(page)
      await l.mark('start')
      for (let i = 1; i <= 10; i++) {
        await pressRandom(page)
        await l.mark(`Random #${i}`)
      }
      expect(l.count).toBe(11)
      // A tablet's panel has its three heights, checked by `panelOff`; the role words go with a mesh's point rows.
      expect(l.drift(), l.drift().join('\n')).toEqual([])
    })

    test('Colours: Palette with no palette answers with a toast and changes nothing', async ({ page }) => {
      watch(page, 'a designer with no palette yet')
      await open(page)
      const l = ledger(page)
      // A fresh visit holds the one seed colour, so the palette row already offers
      // the starter colours and the way to make a palette: a press has nothing to add.
      await expect(page.locator('.grd-sub').getByRole('link')).toHaveText('Make a palette')
      await l.mark('before the press')
      expect((await l.first()).paint, 'the palette row is drawn').toBeGreaterThan(0)
      expect((await l.first()).role, 'the first stop row has a role label').toBeGreaterThan(0)

      const palette = coloursChoice(page, 'Palette')
      // The Colours choices are in Random settings, which takes the panel's place (its own sheet on a phone).
      const press = async () => {
        await openRandomSettings(page)
        await palette.click({ force: true })
        await expect(palette, 'a press on Palette with no palette does not select it').toHaveAttribute('aria-checked', 'false')
        await expect(page.locator('.grd-msg').first()).toContainText('Needs a palette with two or more colours')
        await closeRandomSettings(page)
        await openGradientControls(page)
      }
      await press()
      await l.mark('pressed')
      await press()
      await l.mark('pressed again')
      expect(l.drift(), l.drift().join('\n')).toEqual([])
    })

    test('pressing palette row chips changes the stop labels and nothing\'s size', async ({ page }) => {
      watch(page, 'a designer filling stops from a full palette')
      await withFullPalette(page)
      await open(page)
      const l = ledger(page)
      await l.mark('start')
      // The seed gradient's stops are not palette colours, so the first is named by its place (Start; 254b30b6f), not 'Custom'.
      await expect(roleOf(page, 1)).toHaveText('Start')
      await expect(chipNamed(page, 'Primary 500')).toBeVisible()
      for (const [stop, chip, label] of [
        [1, 'Primary 500', 'Primary 500'],
        [2, 'Secondary 500', 'Secondary 500'],
        [3, 'Primary 300', 'Primary 300'],
        [1, 'Neutral 500', 'Neutral 500'],
        [2, 'Accent 500', 'Accent 500'],
        [3, 'Primary 950', 'Primary 950'],
      ]) {
        await page.getByRole('button', { name: new RegExp(`^Select stop ${stop}, #`) }).click()
        await chipNamed(page, chip).click()
        await expect(roleOf(page, stop), `stop ${stop} after ${chip}`).toHaveText(label)
        await l.mark(`stop ${stop} set to ${chip}`)
      }
      expect(l.count).toBe(7)
      expect(l.drift(), l.drift().join('\n')).toEqual([])
    })

    // T-A8 (spec gradient-generation-v2 §10): the row's height is decided by its
    // state and never moves in a session. Each sequence is one state, and every step
    // is a press that changes content only: the target, a colour, a lock, a status sentence.
    // The keep toggles are under the list, for the chosen stop.
    const lock = async (page, n) => {
      await stopSelect(page, n).click()
      await page.getByRole('button', { name: 'Colour, keep on Random' }).click()
    }

    test('palette state: chips, target moves, locks and every status sentence change nothing', async ({ page }) => {
      watch(page, 'a designer painting from a full palette')
      await withFullPalette(page)
      await open(page)
      const l = ledger(page)
      await l.mark('start')
      // Paint round the gradient twice: each press moves the target and rewrites the status line.
      for (const [i, name] of ['Primary 500', 'Secondary 500', 'Accent 500', 'Neutral 500', 'Primary 300', 'Surface 500'].entries()) {
        await chipNamed(page, name).click()
        await l.mark(`press ${i + 1}: ${name}`)
      }
      // Press a colour a stop already has: the "already" sentence.
      await stopSelect(page, 1).click()
      await chipNamed(page, 'Surface 500').click()
      await chipNamed(page, 'Surface 500').click()
      await l.mark('already sentence')
      // A multi-selection: its own sentence.
      await stopSelect(page, 1).click()
      await stopSelect(page, 3).click({ modifiers: ['Control'] })
      await l.mark('two stops selected')
      await chipNamed(page, 'Neutral 500').click()
      await l.mark('two stops painted')
      await stopSelect(page, 1).click()
      // Locks: one, then every stop (the longest sentence, "Every colour is locked"), then back.
      await lock(page, 2)
      await l.mark('one lock')
      await chipNamed(page, 'Primary 500').click()
      await l.mark('press with a locked stop')
      await lock(page, 1)
      await lock(page, 3)
      await expect(page.locator('#grd-paint-status')).toHaveText('Every colour is kept. Free one to paint it.')
      await expect(page.getByRole('group', { name: 'Palette colours' }).getByRole('button'), 'no colour is offered while every one is kept').toHaveCount(0)
      // The colour row is replaced by that sentence, so the Colours section is shorter by design.
      await l.mark('every colour kept', { skip: ['paint'] })
      for (const n of [1, 2, 3]) await lock(page, n)
      await l.mark('unlocked')
      // Random, which rewrites the stops and so the status line's idle text.
      for (let i = 1; i <= 5; i++) {
        await pressRandom(page)
        await l.mark(`Random #${i}`)
      }
      expect(l.count).toBe(19)
      expect(l.drift(), l.drift().join('\n')).toEqual([])
    })

    test('no palette: starter colours, target moves, locks and every sentence change nothing', async ({ page }) => {
      watch(page, 'someone with no palette starting from the starter colours')
      // A fresh visit holds one seed colour; an empty palette is the no-palette state.
      await page.addInitScript((gradient) => localStorage.setItem('vs-current-design', JSON.stringify({
        palette: { base: '#0051FF', harmony: 'auto', extraColors: [], activeIdx: 0, colors: [] },
        gradient,
      })), LINEAR_START)
      await open(page)
      await expect(page.locator('.grd-sub').getByRole('link')).toHaveText('Make a palette')
      await expect(page.getByRole('button', { name: 'Colour source' })).toContainText('Starter colours')
      const l = ledger(page)
      await l.mark('start')
      for (const name of ['Starter blue', 'Starter navy', 'Starter violet', 'Starter pink', 'Starter orange']) {
        await chipNamed(page, name).click()
        await l.mark(`starter ${name}`)
      }
      await lock(page, 2)
      await chipNamed(page, 'Starter pink').click()
      await l.mark('starter with the middle locked')
      await lock(page, 1)
      await lock(page, 3)
      await expect(page.locator('#grd-paint-status')).toHaveText('Every colour is kept. Free one to paint it.')
      await expect(page.getByRole('group', { name: 'Palette colours' }).getByRole('button'), 'no colour is offered while every one is kept').toHaveCount(0)
      // The colour row is replaced by that sentence, so the Colours section is shorter by design.
      await l.mark('every colour kept', { skip: ['paint'] })
      for (const n of [1, 2, 3]) await lock(page, n)
      await l.mark('unlocked')
      for (let i = 1; i <= 5; i++) {
        await pressRandom(page)
        await l.mark(`Random #${i}`)
      }
      expect(l.count).toBe(14)
      expect(l.drift(), l.drift().join('\n')).toEqual([])
    })

    // With one palette colour the row holds the starter colours and the way to make
    // a palette; the single colour is not a chip. Pressing through it moves nothing.
    test('one colour: the same presses change nothing either', async ({ page }) => {
      watch(page, 'someone with a one-colour palette starting from the starter colours')
      await page.addInitScript((gradient) => localStorage.setItem('vs-current-design', JSON.stringify({
        palette: { base: '#0051FF', harmony: 'auto', extraColors: [], activeIdx: 0, colors: ['#0051FF'] },
        gradient,
      })), LINEAR_START)
      await open(page)
      await expect(page.locator('.grd-sub').getByRole('link')).toHaveText('Make a palette')
      const l = ledger(page)
      await l.mark('start')
      for (const n of [1, 2, 3]) await lock(page, n)
      await expect(page.locator('#grd-paint-status')).toHaveText('Every colour is kept. Free one to paint it.')
      await expect(page.getByRole('group', { name: 'Palette colours' }).getByRole('button'), 'no colour is offered while every one is kept').toHaveCount(0)
      // The colour row is replaced by that sentence, so the Colours section is shorter by design.
      await l.mark('every colour kept', { skip: ['paint'] })
      for (const n of [1, 2, 3]) await lock(page, n)
      await chipNamed(page, 'Starter violet').click()
      await l.mark('a starter')
      await chipNamed(page, 'Starter pink').click()
      await l.mark('another starter')
      expect(l.drift(), l.drift().join('\n')).toEqual([])
    })

    test('the longest role names stay inside their row, whole in its tooltip, at twelve stops', async ({ page }) => {
      watch(page, 'a designer reading role labels')
      // The palette row shows ten colours at most, so the gradient is saved with
      // stop n already holding palette colour n: Primary, Secondary, Accent, Neutral,
      // Surface, Highlight, then Colour 7 to Colour 12.
      await withTwelveStops(page)
      await open(page)
      await expect(stopRows(page)).toHaveCount(MAX_STOPS)
      const names = ['Primary 500', 'Secondary 500', 'Accent 500', 'Neutral 500', 'Surface 500', 'Highlight 500',
        'Colour 7 500', 'Colour 8 500', 'Colour 9 500', 'Colour 10 500', 'Colour 11 500', 'Colour 12 500']
      for (let n = 1; n <= MAX_STOPS; n++) {
        await expect(roleOf(page, n)).toHaveText(names[n - 1])
        await expect(stopSelect(page, n)).toHaveAttribute('title', names[n - 1])
      }
      // The cell beside the code and position is narrow: a long name ends in an ellipsis, never past the row.
      const spilled = await page.locator('.grd-st').evaluateAll((rows) => rows.filter((r) => {
        const cell = r.querySelector('.grd-st-role')
        const past = cell.getBoundingClientRect().right > r.getBoundingClientRect().right + 0.5
        return past || (cell.scrollWidth > cell.clientWidth && getComputedStyle(cell).textOverflow !== 'ellipsis')
      }).length)
      expect(spilled, 'role names running out of their row').toBe(0)
      const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(sideways, 'no sideways scroll').toBeLessThanOrEqual(0)
    })
  })
}

// A new stop's row goes in at its place along the rail, so it is not always the last row: it is the one
// selected row, and it is whole inside what scrolls: the list from 768 up, the sheet on a phone (under
// its 52px header).
const activeInView = (page) => page.evaluate(() => {
  const on = document.querySelectorAll('.grd-stop-select[aria-pressed="true"]')
  if (on.length !== 1) return false
  const sheet = document.querySelector('.grd-sheet-body')
  const w = (sheet ?? document.querySelector('.grd-lst')).getBoundingClientRect()
  const r = on[0].closest('.grd-st').getBoundingClientRect()
  return r.top >= w.top + (sheet ? 52 : 0) - 1 && r.bottom <= w.bottom + 1
})
/** How far the list (or, on a phone, the sheet) is scrolled. */
const scrolledBy = (page) => page.evaluate(() => (document.querySelector('.grd-sheet-body') ?? document.querySelector('.grd-lst')).scrollTop)
const listBox = (page) => page.locator('.grd-lst').evaluate((w) => ({
  inner: w.clientHeight,
  content: w.scrollHeight,
  rows: [...new Set([...w.children].map((r) => r.getBoundingClientRect().height))],
}))

test.describe('the stop list is a fixed window', () => {
  for (const screen of [SCREENS[0], SCREENS[2]]) {
    test.describe(`at ${screen.w}px${screen.touch ? ' (touch)' : ''}`, () => {
      test.use({
        viewport: { width: screen.w, height: screen.h },
        hasTouch: screen.touch,
        isMobile: screen.touch,
        reducedMotion: 'reduce',
      })

      // Computer: six rows at most, 44 high up to five stops and 36 from six. Phone: every row is 48 and
      // the list never scrolls, the sheet does.
      test('the list is as tall as its rows, up to six of them, and the code keeps its room', async ({ page }) => {
        watch(page, 'a designer reading the panel')
        await open(page)
        const panel = panelOf(page)
        await reduceTo(page, 2)
        for (const n of [2, 5, 6, MAX_STOPS]) {
          while ((await stopRows(page).count()) < n) await addButton(panel).click()
          await expect(stopRows(page)).toHaveCount(n)
          const row = screen.w < 768 ? 48 : n >= 6 ? 36 : 44
          const inner = screen.w < 768 ? n * row : Math.min(n, 6) * row
          await expect.poll(() => listBox(page), { message: `the list at ${n} stops` }).toEqual({ inner, content: n * row, rows: [row] })
          // On a phone the code has its own sheet.
          if (screen.w >= 768) expect(await page.locator('.grd-code').evaluate((el) => el.getBoundingClientRect().height), `code at ${n} stops`).toBeGreaterThanOrEqual(100)
        }
      })

      test('Add a stop is an icon button, 36px square, a 44px target on a phone, at two stops and at twelve', async ({ page }) => {
        watch(page, 'a designer reading the panel')
        await open(page)
        const panel = panelOf(page)
        await reduceTo(page, 2)
        const check = async (when) => {
          expect((await addButton(panel).textContent()).trim(), `${when}: an icon, no words`).toBe('')
          if (screen.touch) {
            for (const side of await pressableSize(addButton(panel))) expect(side, when).toBeGreaterThanOrEqual(44)
          } else {
            expect(await addButton(panel).evaluate((el) => [el.getBoundingClientRect().width, el.getBoundingClientRect().height]), when).toEqual([36, 36])
          }
        }
        await check('at 2 stops')
        while ((await stopRows(page).count()) < MAX_STOPS) await addButton(panel).click()
        await check('at 12 stops')
      })

      test('a long list scrolls inside itself (the sheet, on a phone), and every row can be reached', async ({ page }) => {
        watch(page, 'a designer with a long list')
        await open(page)
        const panel = panelOf(page)
        while ((await stopRows(page).count()) < MAX_STOPS) await addButton(panel).click()
        await expect.poll(() => activeInView(page), { message: 'the newest stop is selected and in view' }).toBe(true)
        await windowSettled(page)
        const scroller = page.locator(screen.w < 768 ? '.grd-sheet-body' : '.grd-lst')
        const size = await scroller.evaluate((el) => ({ scroll: el.scrollHeight, client: el.clientHeight, overflowY: getComputedStyle(el).overflowY }))
        expect(size.scroll, 'twelve rows do not fit').toBeGreaterThan(size.client)
        expect(size.overflowY).toBe('auto')
        for (const i of [0, MAX_STOPS - 1]) {
          await stopRows(page).nth(i).scrollIntoViewIfNeeded()
          await expect(stopRows(page).nth(i)).toBeInViewport({ ratio: 0.9 })
        }
      })

      test('a stop picked on the rail is scrolled into the window, and the page stays where it was', async ({ page }) => {
        watch(page, 'a designer picking stops on the rail')
        // A short window puts the stop list below the fold, where scrolling the
        // row into view the wrong way would also drag the page.
        await page.setViewportSize({ width: screen.w, height: 560 })
        await open(page)
        const panel = panelOf(page)
        while ((await stopRows(page).count()) < MAX_STOPS) await addButton(panel).click()

        const handle = (n) => page.locator('.grd-rail [role="slider"]').nth(n - 1)
        // Select by focus without letting the browser scroll for us.
        // On a phone the open sheet is modal and the rail behind it is inert, so the stop is picked
        // on its row in the sheet instead; either way it is the selection that scrolls the window.
        const pick = (n) => (screen.w < 768
          ? stopRows(page).nth(n - 1).locator('.grd-stop-select').evaluate((el) => el.click())
          : handle(n).evaluate((el) => el.focus({ preventScroll: true })))
        const windowState = () => page.evaluate(() => {
          const sheet = document.querySelector('.grd-sheet-body')
          const win = document.querySelector('.grd-lst')
          const box = sheet ?? win
          const rows = [...win.children]
          const w = box.getBoundingClientRect()
          const rowBox = (i) => rows[i].getBoundingClientRect()
          const head = sheet ? sheet.querySelector('.grd-stops-sec > .grd-sech').offsetHeight : 0
          return {
            scrollTop: box.scrollTop,
            first: { top: rowBox(0).top - w.top - head },
            last: { top: rowBox(rows.length - 1).top - w.top - head, bottom: rowBox(rows.length - 1).bottom - w.bottom },
            winTop: w.top,
            innerH: window.innerHeight,
          }
        })

        // The scroll may be animated, so the page's highest scroll position is
        // sampled every frame from here on rather than read once at the end.
        await page.evaluate(() => {
          window.scrollTo(0, 0)
          window.__maxPageY = 0
          const tick = () => { window.__maxPageY = Math.max(window.__maxPageY, window.scrollY); requestAnimationFrame(tick) }
          tick()
          // A scroll the page snaps back before the next frame never reaches the sampler above, so each scroll event records too.
          window.addEventListener('scroll', () => { window.__maxPageY = Math.max(window.__maxPageY, window.scrollY) }, true)
        })
        const maxPageY = () => page.evaluate(() => window.__maxPageY)

        // Stop 1 first: its row comes back to the top.
        await pick(1)
        await expect.poll(async () => (await windowState()).first.top, { message: 'row 1 comes into view' }).toBeGreaterThanOrEqual(-1)
        const atTop = await windowState()
        if (screen.w < 768) {
          expect(atTop.winTop, 'the stop list sits inside the sheet, in view').toBeLessThan(atTop.innerH)
        }
        expect(atTop.last.bottom, 'the last row is past the window at the top').toBeGreaterThan(1)

        // Stop 12 next: its row moves into the window; the page does not move.
        await pick(MAX_STOPS)
        await expect.poll(async () => (await windowState()).last.bottom, { message: 'row 12 comes to the window foot' }).toBeLessThanOrEqual(1)
        const atFoot = await windowState()
        expect(atFoot.scrollTop).toBeGreaterThan(0)
        expect(atFoot.last.top, 'row 12 starts inside the window').toBeGreaterThanOrEqual(-1)
        expect(await maxPageY(), 'the page did not scroll').toBe(0)

        // And back up to stop 1 again.
        await pick(1)
        await expect.poll(async () => (await windowState()).first.top, { message: 'row 1 comes to the window top' }).toBeGreaterThanOrEqual(-1)
        expect(await maxPageY(), 'the page did not scroll').toBe(0)
      })
    })
  }
})

test.describe('the buttons that change the stop count stay drawn', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

  test('the Remove button is on every row and aria-disabled at two stops, live at three', async ({ page }) => {
    watch(page, 'a designer taking stops away')
    await open(page)
    const panel = panelOf(page)
    await reduceTo(page, 3)
    await expect(removeButtons(panel)).toHaveCount(3)
    for (const b of await removeButtons(panel).all()) await expect(b).toBeEnabled()

    await removeButtons(panel).first().click()
    await expect(stopRows(page)).toHaveCount(2)
    // Still one per row, so the row's columns do not change.
    await expect(removeButtons(panel)).toHaveCount(2)
    for (const b of await removeButtons(panel).all()) await expect(b).toHaveAttribute('aria-disabled', 'true')

    // Pressing a disabled one removes nothing.
    await removeButtons(panel).first().click({ force: true })
    await expect(stopRows(page)).toHaveCount(2)

    // Each row is the same width with two stops as with three.
    const widthAt2 = await stopRows(page).first().evaluate((el) => el.getBoundingClientRect().width)
    await addButton(panel).click()
    const widthAt3 = await stopRows(page).first().evaluate((el) => el.getBoundingClientRect().width)
    expect(widthAt2).toBe(widthAt3)
  })

  test('Add a stop stays drawn at twelve, aria-disabled, and says why', async ({ page }) => {
    watch(page, 'a designer at the stop limit')
    await open(page)
    const panel = panelOf(page)
    while ((await stopRows(page).count()) < MAX_STOPS - 1) await addButton(panel).click()
    const add = addButton(panel)
    await expect(add).toBeEnabled()
    await expect(add).toHaveAttribute('title', 'Add a stop')
    await add.click()
    await expect(stopRows(page)).toHaveCount(MAX_STOPS)

    // The same button, same name, now inert with the reason as its title.
    await expect(addButton(panel)).toHaveCount(1)
    await expect(add).toHaveAttribute('aria-disabled', 'true')
    await expect(add).toHaveAttribute('title', '12 stops is the most')
    await add.click({ force: true })
    await expect(stopRows(page)).toHaveCount(MAX_STOPS)

    // Taking one away brings the working button back.
    await removeButtons(panel).last().click()
    await expect(add).toBeEnabled()
    await expect(add).toHaveAttribute('title', 'Add a stop')
  })
})

// The stop-count limits and what removing a stop does to the selection. At twelve
// stops the Add button, and at two the Remove buttons, are aria-disabled rather than
// disabled: still focusable, so the reason can be reached, and a press does nothing.
// Playwright treats aria-disabled as not-enabled, so presses use force.
//
// Hand-checked sizes: from six stops a computer row is 36px and the list shows six of them. On a phone
// rows are 48px, the list is whole and the sheet scrolls.
test.describe('the stop-count limits and the selection when a stop is removed', () => {
  for (const screen of [SCREENS[0], SCREENS[2]]) {
    test.describe(`at ${screen.w}px${screen.touch ? ' (touch)' : ''}`, () => {
      test.use({
        viewport: { width: screen.w, height: screen.h },
        hasTouch: screen.touch,
        isMobile: screen.touch,
        reducedMotion: 'reduce',
      })

      const countOf = (panel) => panel.locator('.grd-ct')
      const grow = async (page, n) => {
        const panel = panelOf(page)
        while ((await stopRows(page).count()) < n) await addButton(panel).click()
        await expect(stopRows(page)).toHaveCount(n)
        // The newest stop is active, so the page scrolls its row into view with a smooth scrollTo that
        // is still running when the last row appears. A test that then sets scrollTop itself races that
        // animation (the count read "10–12 of 12" after the test had asked for the top, and the window
        // stopped a few pixels short). Wait for the row to be in view and the window to stop, so what
        // follows is the only thing that moves it.
        await expect.poll(() => activeInView(page), { message: 'the newest row is in view' }).toBe(true)
        await windowSettled(page)
      }
      /** Which "Select stop n" buttons are pressed (1-based), and every row's hex. */
      const selection = (page) => page.evaluate(() => {
        const btns = [...document.querySelectorAll('.grd-stop-select')]
        return {
          pressed: btns.map((b, i) => (b.getAttribute('aria-pressed') === 'true' ? i + 1 : 0)).filter(Boolean),
          hexes: btns.map((b) => b.getAttribute('aria-label').split(', ')[1]),
        }
      })
      const select = (page, n) => page.getByRole('button', { name: new RegExp(`^Select stop ${n}, #`) }).click()
      // Playwright scrolls a button into view before it clicks, and an instant scroll that lands in the
      // same frame as the page's own smooth scroll to the active row cancels that smooth scroll, leaving
      // the window a few pixels short (measured: stuck at 284 for good, 290 being the row fully in view).
      // A person never gets that pre-click jump, so reveal the button and let the window settle first,
      // and the click is the only thing that moves it.
      const remove = async (page, n) => {
        const x = panelOf(page).getByRole('button', { name: `Remove stop ${n}`, exact: true })
        await windowSettled(page)
        await x.scrollIntoViewIfNeeded()
        await windowSettled(page)
        await x.click()
      }

      test('the Stops heading counts the stops, and the rows shown when some are hidden', async ({ page }) => {
        watch(page, 'a designer with a long list')
        await open(page)
        const panel = panelOf(page)
        await reduceTo(page, 3)
        await expect(countOf(panel)).toHaveText('3')

        await grow(page, MAX_STOPS)
        // A phone shows every row, so there is only the total.
        if (screen.w < 768) return expect(countOf(panel)).toHaveText('12')
        const list = page.locator('.grd-lst')
        await list.evaluate((el) => { el.scrollTop = 0 })
        await expect(countOf(panel)).toHaveText('1–6 of 12')
        await list.evaluate((el) => { el.scrollTop = 36 * 3 })
        await expect(countOf(panel)).toHaveText('4–9 of 12')
        await list.evaluate((el) => { el.scrollTop = el.scrollHeight })
        await expect(countOf(panel)).toHaveText('7–12 of 12')
      })

      test('at twelve stops Add is aria-disabled, focusable, says why, and a press adds nothing', async ({ page }) => {
        watch(page, 'a designer at the stop limit')
        await open(page)
        const panel = panelOf(page)
        await grow(page, MAX_STOPS - 1)
        const full = addButton(panel)
        await expect(full, 'below the limit it is a live button').not.toHaveAttribute('aria-disabled', /.*/)
        await full.click()
        await expect(stopRows(page)).toHaveCount(MAX_STOPS)

        await expect(full).toHaveAttribute('aria-disabled', 'true')
        await expect(full, 'the reason is its tooltip (title)').toHaveAttribute('title', '12 stops is the most')
        await expect(full, 'aria-disabled, not the disabled attribute').not.toHaveAttribute('disabled', /.*/)
        await full.focus()
        await expect(full, 'still reachable by keyboard').toBeFocused()

        await full.click({ force: true })
        await expect(stopRows(page)).toHaveCount(MAX_STOPS)
        await full.focus()
        await page.keyboard.press('Enter')
        await page.keyboard.press('Space')
        await expect(stopRows(page)).toHaveCount(MAX_STOPS)
        await expect(removeButtons(panel)).toHaveCount(MAX_STOPS)
        await expect(full, 'the button is unchanged by the presses').toHaveAttribute('aria-disabled', 'true')
      })

      test('at two stops Remove is aria-disabled, says why, and a click or a key removes nothing', async ({ page }) => {
        watch(page, 'a designer at the stop minimum')
        await open(page)
        const panel = panelOf(page)
        await reduceTo(page, 3)
        for (const b of await removeButtons(panel).all()) {
          await expect(b, 'at three stops Remove is live').not.toHaveAttribute('aria-disabled', /.*/)
          await expect(b).toHaveAttribute('title', 'Remove')
        }
        await remove(page, 1)
        await expect(stopRows(page)).toHaveCount(2)

        const before = (await selection(page)).hexes
        for (const b of await removeButtons(panel).all()) {
          await expect(b).toHaveAttribute('aria-disabled', 'true')
          await expect(b).toHaveAttribute('title', 'Needs two stops')
          await expect(b).not.toHaveAttribute('disabled', /.*/)
        }
        const first = removeButtons(panel).first()
        await first.click({ force: true })
        await expect(stopRows(page)).toHaveCount(2)
        await first.focus()
        await expect(first, 'still reachable by keyboard').toBeFocused()
        await page.keyboard.press('Enter')
        await page.keyboard.press('Space')
        await expect(stopRows(page)).toHaveCount(2)
        await removeButtons(panel).last().click({ force: true })
        await expect(stopRows(page)).toHaveCount(2)
        expect((await selection(page)).hexes, 'the same two stops are left').toEqual(before)

        // Back to three and the reason and the aria-disabled go away.
        await addButton(panel).click()
        await expect(removeButtons(panel).first()).toHaveAttribute('title', 'Remove')
        await expect(removeButtons(panel).first()).not.toHaveAttribute('aria-disabled', /.*/)
      })

      test('removing the active middle row leaves the row that slid into its place selected', async ({ page }) => {
        watch(page, 'a designer deleting the selected stop')
        await open(page)
        await grow(page, 5)
        await select(page, 2)
        const was = await selection(page)
        expect(was.pressed).toEqual([2])
        await remove(page, 2)
        await expect(stopRows(page)).toHaveCount(4)
        await expect.poll(async () => (await selection(page)).pressed, { message: 'row 2 is still the selected one' }).toEqual([2])
        // It is the old row 3 that now sits in row 2.
        expect((await selection(page)).hexes).toEqual(was.hexes.filter((_, i) => i !== 1))
      })

      test('removing a row above the active one keeps the same stop selected, now one row up', async ({ page }) => {
        watch(page, 'a designer deleting a stop above the selected one')
        await open(page)
        await grow(page, 5)
        await select(page, 3)
        const was = await selection(page)
        expect(was.pressed).toEqual([3])
        await remove(page, 1)
        await expect(stopRows(page)).toHaveCount(4)
        await expect.poll(async () => (await selection(page)).pressed).toEqual([2])
        expect((await selection(page)).hexes[1], 'row 2 is the stop that was row 3').toBe(was.hexes[2])
      })

      test('removing a row below the active one leaves the selection where it was', async ({ page }) => {
        watch(page, 'a designer deleting a stop below the selected one')
        await open(page)
        await grow(page, 5)
        await select(page, 1)
        await remove(page, 4)
        await expect(stopRows(page)).toHaveCount(4)
        await expect.poll(async () => (await selection(page)).pressed).toEqual([1])
      })

      test('with reduced motion the list takes its new height at once, so the chosen row is scrolled to in the right place', async ({ page }) => {
        watch(page, 'a designer with reduced motion deleting the last stop on a long list')
        // The other tests here ask for it too, but it is not always on by the time the page loads.
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await open(page)
        expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true)
        await grow(page, MAX_STOPS)
        await select(page, MAX_STOPS)
        const x = panelOf(page).getByRole('button', { name: `Remove stop ${MAX_STOPS}`, exact: true })
        await windowSettled(page)
        // Read as the row goes, before a frame has passed, and again once everything has stopped.
        const now = await x.evaluate((b) => new Promise((resolve) => {
          const list = document.querySelector('.grd-lst')
          new MutationObserver(() => resolve(list.clientHeight)).observe(list, { childList: true })
          b.click()
        }))
        await windowSettled(page)
        expect(now).toBe(await page.locator('.grd-lst').evaluate((el) => el.clientHeight))
        expect(await activeInView(page), 'the selected last row is in view').toBe(true)
      })

      test('removing the active last row selects the new last row, and the list does not jump to the top', async ({ page }) => {
        watch(page, 'a designer deleting the last stop on a long list')
        await open(page)
        await grow(page, MAX_STOPS)
        await select(page, MAX_STOPS)
        await expect.poll(() => activeInView(page), { message: 'the last row is in view' }).toBe(true)
        const was = await selection(page)
        expect(was.pressed).toEqual([MAX_STOPS])
        const before = await scrolledBy(page)
        expect(before).toBeGreaterThan(0)

        await remove(page, MAX_STOPS)
        await expect(stopRows(page)).toHaveCount(MAX_STOPS - 1)
        await expect.poll(async () => (await selection(page)).pressed).toEqual([MAX_STOPS - 1])
        expect((await selection(page)).hexes[MAX_STOPS - 2]).toBe(was.hexes[MAX_STOPS - 2])
        // Still down the list, with the selected row in view.
        await expect.poll(() => activeInView(page), { message: 'the selected last row is in view' }).toBe(true)
        await windowSettled(page)
        expect(await scrolledBy(page), 'the list went back to the top').toBeGreaterThan(0)
      })

      test('removing the active row deep in a long list keeps the list and the selection in place', async ({ page }) => {
        watch(page, 'a designer deleting a selected stop in the middle of a long list')
        await open(page)
        await grow(page, MAX_STOPS)
        await select(page, 8)
        const was = await selection(page)
        expect(was.pressed).toEqual([8])
        await remove(page, 8)
        await expect(stopRows(page)).toHaveCount(MAX_STOPS - 1)
        await expect.poll(async () => (await selection(page)).pressed).toEqual([8])
        expect((await selection(page)).hexes[7], 'old row 9 slid into row 8').toBe(was.hexes[8])
        await expect.poll(() => activeInView(page), { message: 'the selected row is in view' }).toBe(true)
        await windowSettled(page)
        if (screen.w >= 768) expect(await scrolledBy(page), 'row 8 of 36px rows in a six-row list').toBeGreaterThanOrEqual(8 * 36 - 6 * 36)
      })

      // The angle is held from the padlock's "Keep on Random" menu. A Radial gradient has no angle, so
      // no angle field is drawn for it. On a phone these controls are in the Shape sheet.
      test('Radial draws no angle field; keeping the angle holds it through Random', async ({ page }) => {
        watch(page, 'a designer on a radial gradient')
        await open(page)
        // Picking a type can put the phone sheet away, so open the Shape sheet again when it has.
        const openShape = async () => {
          if (screen.w >= 768 || await page.locator('.grd-sheet--shape').count()) return
          await closeGradientControls(page)
          await page.locator('.grd-m--shape').click()
          await page.locator('.grd-sheet--shape').waitFor()
        }
        await openShape()
        const field = page.getByRole('spinbutton', { name: 'Gradient angle in degrees' })
        const pick = async (type) => { await openShape(); await typeButton(page, type).click(); await openShape() }
        const keepAngle = async (now) => {
          await panelOf(page).getByRole('button', { name: /^Keep on Random/ }).click()
          const item = page.getByRole('menuitemcheckbox', { name: 'Angle' })
          await expect(item).toHaveAttribute('aria-checked', String(!now))
          await item.click()
          await expect(item).toHaveAttribute('aria-checked', String(now))
          // Its own button closes it: on a phone Escape would take the sheet too.
          await panelOf(page).getByRole('button', { name: /^Keep on Random/ }).click()
          await expect(item).toHaveCount(0)
        }

        await expect(field).toHaveCount(1)
        await pick('Radial')
        await expect(field, 'no angle on Radial').toHaveCount(0)
        await pick('Linear')
        // Put the angle at 77, a value the roll is very unlikely to land on, then hold it.
        await field.fill('77')
        await field.press('Enter')
        await expect(field).toHaveValue('77')
        await keepAngle(true)
        for (let i = 0; i < 12; i++) {
          await pressRandom(page)
          // Radial has no angle field; only a type that draws one is read.
          if (await field.count()) await expect(field, `Random ${i + 1} kept the angle`).toHaveValue('77')
        }
        // Whatever the twelve rolls landed on, the angle underneath is still 77.
        await pick('Linear')
        await expect(field).toHaveValue('77')

        // The control: with the angle not kept, Random does move it.
        await keepAngle(false)
        let moved = false
        for (let i = 0; i < 30 && !moved; i++) {
          await pressRandom(page)
          await pick('Linear')
          moved = (await field.inputValue()) !== '77'
        }
        expect(moved, 'with the angle not kept, thirty Randoms never moved it').toBe(true)
      })
    })
  }
})

// THE FRAME (spec gradient-overhaul 7.3): at desktop sizes the editor fits one viewport
// with the page at scrollY 0. The picture has its designed size, adding a stop moves nothing,
// and the toolbar is 52 high.
//
test.describe('the editor fits one frame at desktop sizes', () => {
  test.use({ reducedMotion: 'reduce' })
  const FRAMES = [[1280, 720], [1440, 900], [1920, 1080]]
  const bottomOf = (page, sel) => page.locator(sel).first().evaluate((el) => el.getBoundingClientRect().bottom)

  for (const [w, h] of FRAMES) {
    test(`at ${w}x${h} the rail, Copy, Random, the stop list and the type pills end inside the viewport`, async ({ page }) => {
      watch(page, 'a designer on a laptop')
      await page.setViewportSize({ width: w, height: h })
      await open(page)
      await page.evaluate(() => window.scrollTo(0, 0))
      expect(await page.evaluate(() => window.scrollY)).toBe(0)
      for (const sel of ['.grd-rail', '.grd-bar-copy', '.grd-random', '.grd-stops-sec', '.grd-paint-sec', '[aria-label="Gradient type"]']) {
        const bottom = await bottomOf(page, sel)
        expect(bottom, `${sel} ends at ${Math.round(bottom)}px in a ${h}px viewport`).toBeLessThanOrEqual(h)
      }
      // Only the presets and the library lie below the frame.
      const gridBottom = await bottomOf(page, '.tl-grid')
      expect(gridBottom, 'the grid ends inside the viewport').toBeLessThanOrEqual(h)
    })

    test(`at ${w}x${h} adding a stop moves the rail by 0px`, async ({ page }) => {
      watch(page, 'a designer adding a stop')
      await page.setViewportSize({ width: w, height: h })
      await open(page)
      await reduceTo(page, 2)
      const top = () => page.locator('.grd-rail').evaluate((el) => el.getBoundingClientRect().top)
      const before = await top()
      for (let n = 3; n <= MAX_STOPS; n++) {
        await addButton(panelOf(page)).click()
        await expect(stopRows(page)).toHaveCount(n)
        expect(await top(), `the rail moved at ${n} stops`).toBe(before)
      }
    })
  }

  for (const [w, h, stage] of [[1440, 900, [1084, 728]], [768, 1024, [768, 460]]]) {
    test(`at ${w}x${h} the picture is ${stage.join('x')}`, async ({ page }) => {
      watch(page, 'a designer looking at the picture')
      await page.setViewportSize({ width: w, height: h })
      await open(page)
      await expect.poll(() => page.locator('.grd-stage').evaluate((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] })).toEqual(stage)
    })
  }

  test('the toolbar is 52px high', async ({ page }) => {
    watch(page, 'the frame arithmetic')
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page)
    expect(await page.locator('.grd-bar').evaluate((el) => el.getBoundingClientRect().height)).toBe(52)
  })
})

/** Every element matching `selector`, as "WxH rRadius", once each. */
const shapes = (page, selector) => page.locator(selector).evaluateAll((els) => ({
  count: els.length,
  kinds: [...new Set(els.map((el) => {
    const r = el.getBoundingClientRect()
    return `${Math.round(r.width)}x${Math.round(r.height)} r${getComputedStyle(el).borderTopLeftRadius}`
  }))],
}))

// The shapes as drawn: stop swatches are rounded squares at every size; colour dots are circles on a
// computer and a phone, and rounded blocks on a tablet.
test.describe('the swatches in the gradient panel have their drawn shapes', () => {
  const CHIP = { 1440: '24x24 r50%', 768: '61x36 r10px', 390: '44x44 r50%' }
  for (const screen of SCREENS) {
    test.describe(`at ${screen.w}px${screen.touch ? ' (touch)' : ''}`, () => {
      test.use({
        viewport: { width: screen.w, height: screen.h },
        hasTouch: screen.touch,
        isMobile: screen.touch,
        reducedMotion: 'reduce',
      })

      test('stop swatches use one rounded shape down a long list', async ({ page }) => {
        await open(page)
        const phone = screen.w < 768
        const face = phone ? '.grd-st .grd-sw > span' : '.grd-st .grd-sw'
        await reduceTo(page, 3)
        await expect.poll(() => shapes(page, face)).toEqual({ count: 3, kinds: [phone ? '36x36 r10px' : '30x30 r9px'] })
        while (await stopRows(page).count() < MAX_STOPS) await addButton(panelOf(page)).click()
        const long = phone ? '36x36 r10px' : screen.w >= 1100 ? '26x26 r8px' : '30x30 r9px'
        await expect.poll(() => shapes(page, face)).toEqual({ count: MAX_STOPS, kinds: [long] })
      })

      test('nine palette dots and a count, eleven shades, and the tints are one strip', async ({ page }) => {
        watch(page, 'a designer looking at the palette colours')
        await signIn(page, { plan: 'pro' })
        await withFullPalette(page)
        await open(page)
        await expect.poll(() => shapes(page, '.grd-chips[aria-label="Palette colours"] .grd-chip')).toEqual({ count: 9, kinds: [CHIP[screen.w]] })
        // Thirteen colours fill ten places: nine dots and "+4". The shades are the eleven-step ramp.
        await expect.poll(() => shapes(page, '.grd-shades .grd-chip')).toEqual({ count: 11, kinds: [CHIP[screen.w]] })
        await page.getByRole('button', { name: 'Tints', exact: true }).click()
        const tints = await shapes(page, '.grd-tn button')
        expect(tints.count, 'eleven tints').toBe(11)
        expect(tints.kinds.map((k) => k.split(' ')[1]), 'square cells, the strip is what is rounded').toEqual(['r0px'])
        await expect(page.locator('.grd-tn')).toHaveCSS('border-top-left-radius', '10px')
      })

      test('the starter colours that stand in for a missing palette have the same shape', async ({ page }) => {
        watch(page, 'a designer with no palette looking at the starter colours')
        await page.addInitScript(() => {
          localStorage.setItem('vs-current-design', JSON.stringify({
            palette: { base: '#0051FF', harmony: 'auto', extraColors: [], activeIdx: 0, colors: [] },
          }))
        })
        await open(page)
        await expect.poll(() => shapes(page, '.grd-chips .grd-chip')).toEqual({ count: 10, kinds: [CHIP[screen.w]] })
      })

      test('the picker a stop row opens has its drawn colour samples', async ({ page }) => {
        watch(page, 'a designer opening a stop colour picker')
        await open(page)
        await page.getByRole('button', { name: 'Pick stop 2 colour' }).click()
        const sample = screen.w >= 1100 ? '24x24 r50%' : screen.w >= 768 ? '32x32 r9px' : '44x44 r50%'
        await expect(page.locator('.grd-sw9 button').first()).toBeVisible()
        expect((await shapes(page, '.grd-sw9 button')).kinds).toEqual([sample])
      })
    })
  }

  test.describe('beyond the stop rows', () => {
    test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

    test('right-clicking a stop opens its eleven tints as one strip', async ({ page }) => {
      watch(page, 'a Pro designer opening the tints')
      await signIn(page, { plan: 'pro' })
      await open(page)
      await page.getByRole('button', { name: /^Select stop 2, #[0-9A-F]{6}$/ }).click({ button: 'right' })
      const pop = page.locator('.grd-tintpop')
      await expect(pop).toBeVisible()
      await expect(pop.locator('.grd-tn button')).toHaveCount(11)
      await expect(pop.locator('.grd-tn')).toHaveCSS('border-top-left-radius', '10px')
    })
  })
})

// Picking a stop scrolls the phone sheet to its editor. Removing one must not: the list used to slide behind
// the sheet's header, so the next tap landed on something else (and a press at the old place closed the sheet).
// Seen to fail: on the code before each fix (the sheet body's onClick, holdListRef, overflow-anchor).
for (const [w, h] of [[390, 844], [390, 664], [320, 568]]) {
  test.describe(`removing a stop in the phone sheet at ${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })

    test('the list stays under the finger, at three stops and when a removal is refused', async ({ page }) => {
      watch(page, 'someone removing stops on a phone')
      await open(page)
      await reduceTo(page, 3)
      const first = removeButtons(panelOf(page)).first()
      await first.scrollIntoViewIfNeeded()
      await windowSettled(page)
      const top = () => first.evaluate((el) => Math.round(el.getBoundingClientRect().top))
      // What a finger at the button's middle would press.
      const hit = () => first.evaluate((el) => {
        const r = el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
      })
      // The scroll ran a frame after the press, so let two frames pass before measuring.
      const frames = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60)))))
      const before = await top()
      for (const what of ['after a removal', 'after a refused removal']) {
        await first.tap({ force: true })
        await frames()
        await expect(stopRows(page)).toHaveCount(2)
        expect(Math.abs((await top()) - before), what).toBeLessThanOrEqual(1)
        expect(await hit(), `${what}, Remove is still what a tap there presses`).toBe(true)
      }
    })

    test('six stops with the last one selected: each tap takes the row under the finger', async ({ page }) => {
      await open(page)
      while ((await stopRows(page).count()) < 6) await addButton(panelOf(page)).click()
      await windowSettled(page)
      await page.locator('.grd-stop-select').last().tap()
      await expect(page.locator('.grd-stop-select').last()).toHaveAttribute('aria-pressed', 'true')
      await windowSettled(page)
      await page.locator('.grd-lst').evaluate((el) => { el.scrollTop = 0 })
      const first = removeButtons(panelOf(page)).first()
      await first.scrollIntoViewIfNeeded()
      await windowSettled(page)
      const hexes = () => hexesOf(page)
      const start = await hexes()
      const box = await first.boundingBox()
      for (let n = 1; n <= 3; n++) {
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
        await page.waitForTimeout(120)
        expect(await hexes(), `after ${n} taps in one place`).toEqual(start.slice(n))
      }
    })

    test('removing the bottom row, or pressing a lock, leaves a part-scrolled sheet where it is', async ({ page }) => {
      await open(page)
      while ((await stopRows(page).count()) < 6) await addButton(panelOf(page)).click()
      await windowSettled(page)
      const last = removeButtons(panelOf(page)).last()
      await last.scrollIntoViewIfNeeded()
      const sheet = () => page.locator('.grd-sheet-body').evaluate((el) => Math.round(el.scrollTop))
      await page.locator('.grd-sheet-body').evaluate((el) => { el.scrollTop += 20 })
      await windowSettled(page)
      const before = await sheet()
      const box = await last.boundingBox()
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
      await expect(stopRows(page)).toHaveCount(5)
      await page.waitForTimeout(150)
      expect(await sheet(), 'after a removal').toBe(before)
      // The keep buttons sit under the list: bring one into view first, then the press itself moves nothing.
      const lock = panelOf(page).getByRole('button', { name: 'Colour, keep on Random', exact: true })
      await lock.scrollIntoViewIfNeeded()
      const at = await sheet()
      await lock.tap()
      await page.waitForTimeout(150)
      expect(await sheet(), 'after a lock').toBe(at)
    })

    test('picking a stop still brings its colour field and position into view', async ({ page }) => {
      await open(page)
      await page.locator('.grd-stop-select').first().tap()
      for (const name of ['Stop 1 hex', 'Stop 1 position']) await expect(panelOf(page).getByRole('textbox', { name })).toBeInViewport({ ratio: 0.9 })
    })
  })
}

for (const [w, h, touch] of [[1440, 900, false], [768, 1024, true], [390, 664, true]]) {
  test.describe(`removing stops with the keyboard at ${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' })

    /** Six stops, the last one selected, so the selected row is never the one being removed. */
    async function sixStops(page, selected = 5) {
      await open(page)
      while ((await stopRows(page).count()) < 6) await addButton(panelOf(page)).click()
      await page.locator('.grd-stop-select').nth(selected).click()
      await windowSettled(page)
      return hexesOf(page)
    }
    const hexes = (page) => hexesOf(page)

    test('each Enter on Remove takes the next colour, and focus stays in view', async ({ page }) => {
      const start = await sixStops(page)
      await removeButtons(panelOf(page)).nth(1).focus()
      for (let n = 1; n <= 4; n++) {
        await page.keyboard.press('Enter')
        await expect.poll(() => hexes(page), `after ${n} presses`).toEqual([start[0], ...start.slice(n + 1)])
        const now = page.locator('.grd-st').nth(1).locator(n < 4 ? '.grd-stop-x' : '.grd-stop-select')
        await expect(now, 'focus is on the row that moved up, or its label once two are left').toBeFocused()
        await windowSettled(page)
        await expect(now).toBeInViewport({ ratio: 0.9 })
      }
      await page.keyboard.press('Enter')
      await expect(stopRows(page), 'two always stay').toHaveCount(2)
    })

    test('removing the bottom row moves focus to the new bottom row, with the first stop still selected', async ({ page }) => {
      const start = await sixStops(page, 0)
      await removeButtons(panelOf(page)).last().focus()
      for (let n = 1; n <= 2; n++) {
        await page.keyboard.press('Enter')
        await expect.poll(() => hexes(page)).toEqual(start.slice(0, 6 - n))
        await expect(removeButtons(panelOf(page)).last()).toBeFocused()
      }
      await expect(page.locator('.grd-stop-select').first()).toHaveAttribute('aria-pressed', 'true')
    })
  })
}

// A long list on a phone: the list and the Controls sheet both scroll, and rows shift as the list gets shorter.
for (const [w, h] of [[390, 664], [390, 568], [320, 568]]) {
  test.describe(`removing from a long stop list with the keyboard at ${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })

    async function twelveStops(page) {
      await open(page)
      while ((await stopRows(page).count()) < 12) await addButton(panelOf(page)).click()
      await windowSettled(page)
    }
    /** How much of the focused control shows, and whether anything covers its middle. */
    const focusShown = (page) => page.evaluate(async () => {
      const el = document.activeElement
      const shown = await new Promise((done) => { const io = new IntersectionObserver(([e]) => { io.disconnect(); done(e.intersectionRatio) }); io.observe(el) })
      const r = el.getBoundingClientRect()
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return el.matches('.grd-stop-x, .grd-stop-select') && shown >= 0.9 && (top === el || el.contains(top))
    })

    test('the focused Remove is in view after every press', async ({ page }) => {
      await twelveStops(page)
      await removeButtons(panelOf(page)).nth(7).focus()
      for (let n = 1; n <= 9; n++) {
        await page.keyboard.press('Enter')
        await expect(stopRows(page)).toHaveCount(12 - n)
        await windowSettled(page)
        await expect.poll(() => focusShown(page), `after ${n} presses`).toBe(true)
      }
    })

    test('Enter on a stop label selects it and leaves it in view; a tap still brings up its editor', async ({ page }) => {
      await twelveStops(page)
      const labels = page.locator('.grd-stop-select')
      for (const i of [7, 8, 1]) {
        await labels.nth(i).focus()
        await page.keyboard.press('Enter')
        await expect(labels.nth(i)).toHaveAttribute('aria-pressed', 'true')
        await windowSettled(page)
        await page.waitForTimeout(150) // the sheet used to scroll a frame after the press
        expect(await focusShown(page), `label ${i + 1}`).toBe(true)
      }
      await labels.nth(2).tap()
      for (const name of ['Stop 3 hex', 'Stop 3 position']) await expect(panelOf(page).getByRole('textbox', { name })).toBeInViewport()
    })

    test('deselecting a row in Select mode leaves the list where it is', async ({ page }) => {
      await twelveStops(page)
      const labels = page.locator('.grd-stop-select')
      await page.getByRole('button', { name: 'Select stops' }).click()
      for (const i of [0, 3, 7, 11]) { await labels.nth(i).focus(); await page.keyboard.press('Enter') }
      for (const i of [0, 3, 7, 11]) {
        await labels.nth(i).focus()
        await windowSettled(page)
        const before = await page.locator('.grd-lst').evaluate((el) => el.scrollTop)
        await page.keyboard.press('Space')
        await windowSettled(page)
        await page.waitForTimeout(150) // the list used to follow the new active stop a frame later
        expect(await page.locator('.grd-lst').evaluate((el) => el.scrollTop), `row ${i + 1}`).toBe(before)
        expect(await focusShown(page), `row ${i + 1} in view`).toBe(true)
      }
    })

    test('tapping rows in Select mode leaves the pressed row under the finger', async ({ page }) => {
      await twelveStops(page)
      const labels = page.locator('.grd-stop-select')
      await page.getByRole('button', { name: 'Select stops' }).click()
      for (const i of [3, 4, 11, 4, 3]) {
        await labels.nth(i).scrollIntoViewIfNeeded()
        await windowSettled(page)
        const before = await labels.nth(i).boundingBox()
        await labels.nth(i).click()
        await page.waitForTimeout(500) // the sheet and the list both used to scroll smoothly after a tap
        expect((await labels.nth(i).boundingBox()).y, `row ${i + 1}`).toBeCloseTo(before.y, 0)
      }
    })

    test('Done shows the row it focuses', async ({ page }) => {
      await twelveStops(page)
      const labels = page.locator('.grd-stop-select')
      await page.getByRole('button', { name: 'Select stops' }).click()
      for (const i of [0, 3, 7, 11, 11, 7, 3, 0]) { await labels.nth(i).focus(); await page.keyboard.press('Space') }
      await page.getByRole('button', { name: 'Done', exact: true }).focus()
      await page.keyboard.press('Enter')
      await expect.poll(() => focusShown(page)).toBe(true)
    })

    test('opening Controls again shows the active stop', async ({ page }) => {
      await twelveStops(page)
      const label = page.locator('.grd-stop-select').nth(10)
      await label.click()
      await expect(label).toHaveAttribute('aria-pressed', 'true')
      await page.locator('.grd-sheet-x').click()
      await expect(page.locator('.grd-sheet')).toHaveCount(0)
      await page.locator('.grd-sheet-pill').click()
      await windowSettled(page)
      // Whole, inside the list and the sheet, with nothing over it.
      await expect.poll(() => page.evaluate(() => {
        const el = document.querySelector('.grd-sheet .grd-stop-select[aria-pressed="true"]')
        const r = el.getBoundingClientRect()
        return [r.top + 3, r.bottom - 3].every((y) => el.contains(document.elementFromPoint(r.left + r.width / 2, y)))
      })).toBe(true)
    })

    test('the focused control is in view after a group is removed', async ({ page }) => {
      await twelveStops(page)
      await page.getByRole('button', { name: 'Select stops' }).click()
      for (const i of [1, 2, 3]) { await page.locator('.grd-stop-select').nth(i).focus(); await page.keyboard.press('Enter') }
      await panelOf(page).getByRole('button', { name: 'Delete', exact: true }).focus()
      await page.keyboard.press('Enter')
      await expect.poll(() => stopRows(page).count(), 'the group went, not one row').toBeLessThan(10)
      await windowSettled(page)
      await expect.poll(() => focusShown(page)).toBe(true)
    })
  })
}

test.describe('the picture keeps its size in a short, wide window', () => {
  // The panel used to stay under the picture there, which left a strip 12 to 100 high.
  for (const [width, height, touch] of [[768, 600, true], [844, 390, true], [961, 540, true], [1024, 600, false], [1024, 759, false], [1024, 768, false], [768, 1024, true]]) {
    test(`${width}x${height}${touch ? ' by touch' : ''}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
      const page = await context.newPage()
      await go(page, '/create/gradient')
      const stage = await page.locator('.grd-stage').boundingBox()
      expect(stage.height, 'the picture is at least half the room under the toolbars, or 200 high').toBeGreaterThanOrEqual(Math.min(200, (height - 108) / 2))
      expect(stage.width).toBeGreaterThanOrEqual(400)
      const side = await page.locator('.grd-side').boundingBox()
      expect(side.x + side.width, 'the panel is on the screen').toBeLessThanOrEqual(width + 1)
      expect(side.x >= stage.x + stage.width - 1 || side.y >= stage.y + stage.height - 1, 'the panel never covers the picture').toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)

      await page.getByRole('button', { name: 'Pick stop 1 colour' }).click()
      const last = page.getByRole('region', { name: 'Preset colours' }).getByRole('button').last()
      await last.scrollIntoViewIfNeeded()
      const box = await last.boundingBox()
      expect(box.x + box.width, 'the last preset colour is inside the panel').toBeLessThanOrEqual(side.x + side.width)
      if (touch) expect(box.width, 'colours stay big on touch').toBeGreaterThanOrEqual(32)
      await context.close()
    })
  }

  // Four Radial stops make the tallest panel: at 760 high it left the picture 104.
  test('four Radial stops at every tablet height', async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 760 })
    await go(page, '/create/gradient?gs=0F0F10-0_2A60E8-30_FF6A3D-60_E9FF64-100&gt=Radial&ga=160&src=link')
    for (const width of [768, 1024, 1099]) {
      for (const height of [700, 760, 768, 820, 899, 900, 954, 1024, 1180]) {
        await page.setViewportSize({ width, height })
        await expect.poll(async () => (await page.locator('.grd-stage').boundingBox()).height, { message: `${width}x${height}` }).toBeGreaterThanOrEqual(240)
      }
    }
  })
})

test('a message beside the picture stays off the controls', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 700 })
  await go(page, '/create/gradient?gs=0F0F10-0_2A60E8-30_FF6A3D-60_E9FF64-100&gt=Radial&ga=160&src=link')
  const message = await page.locator('.grd-msg').boundingBox()
  const side = await page.locator('.grd-side').boundingBox()
  expect(message.x).toBeGreaterThanOrEqual(0)
  expect(message.x + message.width).toBeLessThanOrEqual(side.x)
  await page.getByRole('button', { name: 'Dismiss' }).click()
  await expect(page.locator('.grd-msg')).toHaveCount(0)
})

test('a palette that starts with the new-design blue shows it once', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vs-current-design', JSON.stringify({
    palette: { base: '#0051FF', harmony: 'auto', extraColors: [], activeIdx: 0, colors: ['#0051FF', '#FF8800', '#00AA55'] },
  })))
  await go(page, '/create/gradient')
  await page.getByRole('button', { name: 'Pick stop 1 colour' }).click()
  await expect(page.getByRole('button', { name: 'Use #0051FF from your palette' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Starter colours' }).getByRole('button', { name: /#0051FF/ })).toHaveCount(0)
})

test.describe('a touch tablet gives every control 44', () => {
  // How far a press still lands on the control, both ways from its middle.
  const short = (page, selector) => page.evaluate((selector) => [...document.querySelectorAll(selector)].map((el) => {
    el.scrollIntoView({ block: 'center' })
    const r = el.getBoundingClientRect()
    const x = r.left + r.width / 2, y = r.top + r.height / 2
    const mine = (px, py) => { const hit = document.elementFromPoint(px, py); return !!hit && (hit === el || el.contains(hit)) }
    const reach = (dx, dy) => { let n = 0; while (n < 40 && mine(x + dx * (n + 1), y + dy * (n + 1))) n++; return n }
    const w = reach(1, 0) + reach(-1, 0) + 1, h = reach(0, 1) + reach(0, -1) + 1
    return w < 43 || h < 43 ? `${el.getAttribute('aria-label') || el.textContent} ${w}x${h}` : null
  }).filter(Boolean), selector)

  for (const [width, height] of [[768, 1024], [1024, 700], [1180, 820]]) {
    test(`${width}x${height}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true })
      const page = await context.newPage()
      await go(page, '/create/gradient')
      expect(await short(page, '.grd-side .grd-tg, .grd-side .menu-select-trigger, .grd-side .grd-sub a, .grd-side .grd-chips > button'), 'the panel').toEqual([])
      await page.locator('.grd-bar-more').click()
      expect(await short(page, '.grd-menu-pop .grd-menu-item'), 'the More menu').toEqual([])
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: 'Pick stop 1 colour' }).click()
      expect(await short(page, '.grd-sw9 button, .grd-pk .grd-val, .grd-pk .menu-select-trigger'), 'the colour picker').toEqual([])
      expect(await page.locator('.grd-sw9').nth(1).getByRole('button').first().getAttribute('aria-label'), 'a new design’s blue leads the starters').toBe('Use #0051FF')
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
      await context.close()
    })
  }
})
