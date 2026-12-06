// Regression coverage for a batch of reported palette + gradient bugs.
//
// Each block names the bug it guards, because each of these shipped once and
// the reason they shipped is that nothing measured the RENDERED result. These
// tests measure the rendered result.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openGradient, rail, handles, stopHandle, selectStop, showTab, controls, stopSwatch, tintsButton } from './gradient-controls.js'


/* ── 1 · The adjust tracks preview the palette they would produce ─────────────
 * The drawn Adjust bar (D:1037-1044) paints each slider as a 20px gradient
 * pill (the 24px control around it is taller; the focus ring is drawn on the
 * pill itself, see 143-palette-colour-values-css-sheet-adjust) with an ink
 * 15px thumb centred in it, edged in the raised ground. The earlier "lens"
 * thumb, which sampled the track colour into its centre, went with that
 * redraw; what these tests keep is that the tracks are painted from the
 * palette, follow each other, never rebuild under their own thumb, and that
 * the thumb stays visible at both ends of any track. */

const setRange = (locator, value) => locator.evaluate((el, v) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  setter.call(el, v)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}, value)
const trackOf = (page, id) => page.locator(`#${id}`).evaluate((el) => el.style.getPropertyValue('--tl-track'))

test.describe('Palette Builder · global-adjust slider tracks', () => {
  test('the track is painted from the palette, and does not rebuild under its own drag', async ({ page }) => {
    watch(page, 'designer tuning a palette')
    await go(page, '/create/palette')

    const hue = page.getByRole('slider', { name: 'Hue adjustment' })
    await expect(hue).toBeVisible()
    await expect.poll(() => trackOf(page, 'plb-h'), 'the track is painted').toContain('linear-gradient')
    const atZero = await trackOf(page, 'plb-h')

    // Drag the slider (driven through the input's own value + input event,
    // which is exactly what a drag emits). No track is ever a function of its
    // own value, so the bar under an active thumb is stable for the whole drag.
    await setRange(hue, '40')
    await expect(hue).toHaveValue('40')
    await page.waitForTimeout(200)
    expect(await trackOf(page, 'plb-h'), 'the track itself does not rebuild while dragging').toBe(atZero)
  })

  test('BATCH 4: dragging one slider repaints the other three tracks', async ({ page }) => {
    watch(page, 'designer pulling hue and reading the other three bars')
    await go(page, '/create/palette')

    const hue = page.getByRole('slider', { name: 'Hue adjustment' })
    await expect(hue).toBeVisible()

    // Changing the hue slider to orange must recolour the other sliders' tracks
    // too. The tracks were memoised on the base
    // palette alone, so three of the four bars previewed a palette that had
    // already been replaced on screen.
    await expect.poll(() => trackOf(page, 'plb-s')).toContain('linear-gradient')
    const before = { s: await trackOf(page, 'plb-s'), b: await trackOf(page, 'plb-b'), temp: await trackOf(page, 'plb-temp') }

    await setRange(hue, '45')
    await expect(hue).toHaveValue('45')

    // The stops are rebuilt from a deferred value, so give React the frame it
    // is explicitly allowed to take before reading.
    for (const key of ['s', 'b', 'temp']) {
      await expect
        .poll(() => trackOf(page, `plb-${key}`), `the ${key} track follows the hue slider`)
        .not.toBe(before[key])
    }
  })

  test('the thumb stays visible against the lightest and darkest track colours, in both themes', async ({ page }) => {
    watch(page, 'designer checking the handle against extreme track colours')
    await go(page, '/create/palette')
    await expect(page.getByRole('slider', { name: 'Tone adjustment' })).toBeVisible()

    // Chrome does not expose ::-webkit-slider-thumb through getComputedStyle,
    // so read the authored rules. The thumb is a round 15px disc filled with
    // --range-thumb and edged with 2px of --range-thumb-edge; those two tokens
    // are the ink and the raised ground, so one of them always contrasts with
    // a light track and the other with a dark one.
    const thumbRules = await page.evaluate(() => {
      const out = []
      for (const sheet of document.styleSheets) {
        let rules
        try { rules = sheet.cssRules } catch { continue }
        for (const rule of rules || []) {
          if (rule.selectorText && /tl-slider/.test(rule.selectorText) && /slider-thumb/.test(rule.selectorText)) {
            out.push({ selector: rule.selectorText, css: rule.style.cssText })
          }
        }
      }
      return out
    })
    const base = thumbRules.filter(r => /background/.test(r.css))
    expect(base.length, 'the thumb is styled').toBeGreaterThanOrEqual(1)
    for (const rule of base) {
      expect(rule.css, `${rule.selector}: ink core`).toMatch(/background(?:-color)?:\s*var\(--range-thumb\)/)
      expect(rule.css, `${rule.selector}: ground edge`).toMatch(/border:\s*2px solid var\(--range-thumb-edge\)/)
      expect(rule.css, `${rule.selector}: round`).toMatch(/border-radius:\s*(?:999px|50%)/)
    }
    expect(base.some(r => /slider-thumb/.test(r.selector) && /width:\s*15px/.test(r.css) && /height:\s*15px/.test(r.css)), 'the WebKit thumb is 15px').toBe(true)

    // The core and the edge must contrast with each other in both themes: that is what keeps the
    // thumb readable on the lightest and darkest stops of a track.
    for (const theme of ['light', 'dark']) {
      const ratio = await page.evaluate((t) => {
        const root = document.documentElement
        const was = root.getAttribute('data-theme')
        root.setAttribute('data-theme', t)
        const probe = document.createElement('i')
        document.body.appendChild(probe)
        const lum = (token) => {
          probe.style.background = `var(${token})`
          const [r, g, b] = getComputedStyle(probe).backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number)
            .map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
          return 0.2126 * r + 0.7152 * g + 0.0722 * b
        }
        const a = lum('--range-thumb'), b = lum('--range-thumb-edge')
        probe.remove()
        if (was === null) root.removeAttribute('data-theme'); else root.setAttribute('data-theme', was)
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      }, theme)
      expect(ratio, `${theme}: thumb core against its edge`).toBeGreaterThanOrEqual(7)
    }
  })

  test('a SnapSlider with no track colour is untouched — other consumers keep the platform thumb', async ({ page }) => {
    watch(page, 'designer using the type scale sliders')
    // Type Scale drives plain SnapSliders — no gradient, so no custom thumb.
    await go(page, '/create/type-scale')
    await expect(page.locator('.snapv').first()).toBeVisible()
    const plain = await page.evaluate(() => {
      const all = [...document.querySelectorAll('.snapv')]
      return {
        total: all.length,
        withGradient: all.filter(el => el.classList.contains('snapv--grad')).length,
        anyTrack: all.some(el => el.style.getPropertyValue('--snapv-track')),
        anyHandleColour: all.some(el => el.style.getPropertyValue('--snapv-handle')),
      }
    })
    expect(plain.total).toBeGreaterThan(0)
    expect(plain.withGradient, 'these sliders were never given a track').toBe(0)
    expect(plain.anyTrack).toBe(false)
    expect(plain.anyHandleColour, 'no gradient means no custom thumb').toBe(false)
  })
})

/* ── 2 · Every toolbar control can be read ────────────────────────────────────
 * The hover-reveal labels went with the drawn toolbar (D:947-1015), whose
 * buttons carry their words (collapsed to icons below 768px) and whose undo /
 * redo are icon squares. The guarantee kept: no control on the row is a blank
 * chip — each has a name, and one that shows no words explains itself on
 * hover. */

test.describe('Palette Builder · toolbar controls', () => {
  for (const width of [1440, 390]) {
    test(`every control on the row has a name, and an icon-only one a tooltip, at ${width}px`, async ({ page }) => {
      watch(page, 'keyboard user in the toolbar')
      await page.setViewportSize({ width, height: 900 })
      await go(page, '/create/palette')
      const bar = page.locator('.plb [data-tool-toolbar]')
      await expect(bar).not.toHaveClass(/is-measuring/)
      const rows = await bar.locator('button:visible, a:visible').evaluateAll((els) => els.map((el) => {
        const words = [...el.querySelectorAll('.tl-btn-label, .plb-seedchip-hex, .tl-select-k, .tl-select-v')]
          .filter((n) => n.getBoundingClientRect().width > 0)
          .map((n) => n.textContent.trim()).join(' ')
        return { name: el.getAttribute('aria-label') || el.textContent.trim(), words, title: el.getAttribute('title') || '' }
      }))
      expect(rows.length, 'the row has controls').toBeGreaterThan(3)
      for (const r of rows) {
        expect(r.name, 'a control with no name').not.toBe('')
        if (!r.words) expect(r.title, `"${r.name}" shows no words and has no tooltip`).not.toBe('')
      }
    })
  }
})

/* ── 3 · Adding a gradient stop is one press-and-drag gesture ─────────────────
 * Was: stops were created on the rail's CLICK, i.e. on pointer-up, so pressing
 * and dragging showed nothing at all until release and the new stop could not
 * be fine-tuned in the same gesture. */

test.describe('Gradient Generator · adding and fine-tuning a stop', () => {
  test('pressing the rail creates a visible handle that drags in the same gesture', async ({ page }) => {
    watch(page, 'designer placing a gradient stop')
    await openGradient(page)

    const bar = rail(page)
    await expect(bar).toBeVisible()
    await bar.scrollIntoViewIfNeeded()
    const before = await handles(page).count()

    const box = await bar.boundingBox()
    const y = box.y + box.height / 2
    const startX = box.x + box.width * 0.3

    await page.mouse.move(startX, y)
    await page.mouse.down()

    // THE regression: the handle must exist and be visible from the press, not
    // appear only once the gesture ends.
    await expect(handles(page)).toHaveCount(before + 1)
    // The live position readout (.gu-tip) belongs to the handle being dragged, so it is the one that has it.
    const readout = bar.locator('.gu-tip')
    await expect(readout).toHaveCount(1)
    await expect(readout).toBeVisible()
    const dragged = bar.getByRole('option').filter({ has: page.locator('.gu-tip') })
    await expect(dragged).toBeVisible()
    const atPress = await readout.textContent()

    // Fine-tune within the same gesture.
    await page.mouse.move(box.x + box.width * 0.72, y, { steps: 12 })
    await expect(readout).toBeVisible()
    await expect.poll(async () => readout.textContent()).not.toBe(atPress)
    const atEnd = Number((await readout.textContent()).replace('%', ''))
    expect(atEnd).toBeGreaterThan(60)
    expect(atEnd).toBeLessThanOrEqual(100)

    await page.mouse.up()
    await expect(handles(page)).toHaveCount(before + 1, { timeout: 3000 })
    await expect(bar.locator('.gu-tip'), 'the readout goes with the drag').toHaveCount(0)

    // Releasing must NOT add a second stop — the old click-to-add path is gone. Every handle's own name says how many there are.
    await expect(handles(page).first()).toHaveAccessibleName(new RegExp(`^Stop \\d+ of ${before + 1},`))
  })

  // The page does not give a new stop the focus (Rail.jsx onDown calls preventDefault on the press, which keeps the
  // focus where it was), so this fails today: kept as the promise, reported as a defect.
  test('a newly added stop takes focus so the arrow keys nudge it straight away', async ({ page }) => {
    watch(page, 'keyboard-first designer')
    await openGradient(page)

    const bar = rail(page)
    await expect(bar).toBeVisible()
    await bar.scrollIntoViewIfNeeded()
    const box = await bar.boundingBox()
    const y = box.y + box.height / 2
    await page.mouse.click(box.x + box.width * 0.4, y)

    const focused = await page.evaluate(() => ({ role: document.activeElement?.getAttribute('role'), inRail: !!document.activeElement?.closest('[role="listbox"]') }))
    expect(focused, 'the new handle owns focus').toEqual({ role: 'option', inRail: true })
  })

  test('the arrow keys nudge the focused stop, one step or ten with Shift, and the Position field follows', async ({ page }) => {
    watch(page, 'keyboard-first designer nudging a stop')
    await openGradient(page, { stops: '1F4B8E-0_E0B33A-40_3FA9A0-100' })

    const label = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') || '')
    const at = async () => Number(/(\d+) percent$/.exec(await label())?.[1])
    await selectStop(page, 2)
    expect(await at()).toBe(40)

    await page.keyboard.press('ArrowRight')
    expect(await at()).toBe(41)
    await page.keyboard.press('Shift+ArrowRight')
    expect(await at()).toBe(51)
    await page.keyboard.press('ArrowLeft')
    expect(await at()).toBe(50)

    // The keyboard user reads the same number the dragger does: the readout shows only while dragging, so the
    // selected stop's Position field is where it is read.
    await showTab(page, 'Colours')
    await expect(controls(page).getByRole('spinbutton', { name: 'Position in percent' })).toHaveValue('50')
  })

  test('a touch drag moves the stop instead of scrolling the page away', async ({ page }) => {
    watch(page, 'designer on a touch screen')
    await openGradient(page)
    await expect(handles(page).first()).toBeVisible()
    // touch-action:none on the rail and handles is what stops the page scroller
    // claiming the gesture. Without it a touch drag never reaches the tool.
    const actions = await page.evaluate(() => ({
      rail: getComputedStyle(document.querySelector('.gu-rail')).touchAction,
      handle: getComputedStyle(document.querySelector('.gu-rail [role="option"]')).touchAction,
    }))
    expect(actions.rail).toBe('none')
    expect(actions.handle).toBe('none')
  })
})

/* ── 5 · The gradient tool no longer offers "Submit for review" ───────────────
 * Submitting moved to the account (Save or share, then the community queue
 * from the gallery). The old toolbar item, its dialog and the browser-held
 * queue write are gone; the sign-in and save paths are covered by
 * 169-gradient-save-share.spec.js. */

test.describe('Gradient Generator · no Submit for review', () => {
  test('the toolbar has no Submit for review button and nothing is queued in the browser', async ({ page }) => {
    watch(page, 'designer looking for the old submit button')
    await go(page, '/create/gradient')
    // Positive control: the toolbar rendered and its primary is the new one,
    // so the absences below are not "the page never loaded".
    await expect(page.getByRole('button', { name: 'Save or share' })).toBeVisible()

    await expect(page.getByRole('button', { name: /submit for review/i })).toHaveCount(0)
    await expect(page.getByRole('menuitem', { name: /submit for review/i })).toHaveCount(0)
    await expect(page.getByRole('dialog', { name: 'Submit a gradient for review' })).toHaveCount(0)
    await expect.poll(() => page.evaluate(() => localStorage.getItem('vs-gradient-submissions'))).toBeNull()
  })
})

/* ── 6 · The swatch picks the selected stop, a right-click on a handle does nothing ──
 * The page has one swatch ("Pick a colour") for the selected stop, so a stop is chosen on the rail first
 * (a handle's focus or press selects it). A right-click on a handle is not an "add a stop" press and not a
 * drag; the tints are opened from the Tints button. */

test.describe('Gradient Generator · stop swatches and right-click', () => {
  test('the swatch opens the picker for the selected stop and changes only that stop', async ({ page }) => {
    watch(page, 'designer recolouring the middle stop')
    await openGradient(page, { stops: '1F4B8E-0_E0B33A-50_3FA9A0-100' })
    const labels = async () => Promise.all([1, 2, 3].map((n) => stopHandle(page, n).getAttribute('aria-label')))
    const before = await labels()

    await selectStop(page, 2)
    await showTab(page, 'Colours')
    await stopSwatch(page).click()
    await expect(page.locator('.cpk-pop')).toBeVisible()
    await page.locator('.cpk-hex').fill('#FF0000')
    await page.locator('.cpk-hex').press('Enter')

    await expect(stopHandle(page, 2)).toHaveAccessibleName('Stop 2 of 3, #FF0000, 50 percent')
    const after = await labels()
    expect(after[0], 'stop 1 untouched').toBe(before[0])
    expect(after[2], 'stop 3 untouched').toBe(before[2])
    await expect(stopHandle(page, 2)).toHaveAttribute('aria-selected', 'true')
  })

  test('a right-click on a rail handle adds no stop, moves none and opens nothing; Tints opens from its button', async ({ page }) => {
    watch(page, 'designer right-clicking a stop on the rail')
    await openGradient(page, { stops: '1F4B8E-0_E0B33A-50_3FA9A0-100' })
    await expect(handles(page)).toHaveCount(3)
    const handle = stopHandle(page, 2)
    const labelBefore = await handle.getAttribute('aria-label')
    await handle.scrollIntoViewIfNeeded()

    await handle.click({ button: 'right' })
    await expect(page.getByRole('menu', { name: /^Tints of stop/ }), 'a right-click opens no menu').toHaveCount(0)
    await expect(handles(page), 'a right-click is not an add-a-stop press').toHaveCount(3)
    await expect(handle, 'a right-click is not a drag').toHaveAttribute('aria-label', labelBefore)

    await selectStop(page, 2)
    await showTab(page, 'Colours')
    await tintsButton(page, { pro: false }).click()
    await expect(page.getByRole('menu', { name: /^Tints of stop 2,/ })).toBeVisible()
    await expect(handles(page)).toHaveCount(3)
  })
})
