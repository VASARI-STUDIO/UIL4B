// Regression coverage for a batch of reported palette + gradient bugs.
//
// Each block names the bug it guards, because each of these shipped once and
// the reason they shipped is that nothing measured the RENDERED result. These
// tests measure the rendered result.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'


/* ── 1 · The adjust tracks preview the palette they would produce ─────────────
 * The tracks are painted from the palette, follow each other, never rebuild
 * under their own thumb, and the thumb stays visible at both ends of any track. */

const setRange = (locator, value) => locator.evaluate((el, v) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  setter.call(el, v)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}, value)
const trackOf = (page, name) => page.getByRole('slider', { name: `${name}, every colour` }).evaluate((el) => getComputedStyle(el).getPropertyValue('--snapv-track'))

test.describe('Palette Builder · global-adjust slider tracks', () => {
  test('the track is painted from the palette, and does not rebuild under its own drag', async ({ page }) => {
    watch(page, 'designer tuning a palette')
    await go(page, '/create/palette')

    const hue = page.getByRole('slider', { name: 'Hue, every colour' })
    await expect(hue).toBeVisible()
    await expect.poll(() => trackOf(page, 'Hue'), 'the track is painted').toContain('linear-gradient')
    const atZero = await trackOf(page, 'Hue')

    // Drag the slider (driven through the input's own value + input event,
    // which is exactly what a drag emits). No track is ever a function of its
    // own value, so the bar under an active thumb is stable for the whole drag.
    await setRange(hue, '40')
    await expect(hue).toHaveValue('40')
    await page.waitForTimeout(200)
    expect(await trackOf(page, 'Hue'), 'the track itself does not rebuild while dragging').toBe(atZero)
  })

  test('BATCH 4: dragging one slider repaints the other three tracks', async ({ page }) => {
    watch(page, 'designer pulling hue and reading the other three bars')
    await go(page, '/create/palette')

    const hue = page.getByRole('slider', { name: 'Hue, every colour' })
    await expect(hue).toBeVisible()

    // Changing the hue slider to orange must recolour the other sliders' tracks
    // too. The tracks were memoised on the base
    // palette alone, so three of the four bars previewed a palette that had
    // already been replaced on screen.
    await expect.poll(() => trackOf(page, 'Saturation')).toContain('linear-gradient')
    const before = { Saturation: await trackOf(page, 'Saturation'), Lightness: await trackOf(page, 'Lightness'), Temperature: await trackOf(page, 'Temperature') }

    await setRange(hue, '45')
    await expect(hue).toHaveValue('45')

    // The stops are rebuilt from a deferred value, so give React the frame it
    // is explicitly allowed to take before reading.
    for (const key of Object.keys(before)) {
      await expect
        .poll(() => trackOf(page, key), `the ${key} track follows the hue slider`)
        .not.toBe(before[key])
    }
  })

  test('the thumb stays visible against the lightest and darkest track colours, in both themes', async ({ page }) => {
    watch(page, 'designer checking the handle against extreme track colours')
    for (const colorScheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme })
      await go(page, '/create/palette')
      // Tone runs from black to white, so its two ends are the hardest tracks there are.
      await page.locator('.pal-col [data-pal="hit"]').first().click()
      const tone = page.getByRole('slider', { name: 'Tone of Primary' })
      for (const value of ['0', '100']) {
        await setRange(tone, value)
        await expect(tone).toHaveValue(value)
        await page.mouse.move(5, 5)
        // The thumb and the track either side of it, along the middle of the slider.
        const b = await tone.boundingBox()
        const x = value === '0' ? b.x - 6 : b.x + b.width - 40
        const png = await page.screenshot({ clip: { x, y: b.y + b.height / 2, width: 46, height: 1 } })
        const spread = await page.evaluate(async (b64) => {
          const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))]))
          const cx = new OffscreenCanvas(bmp.width, 1).getContext('2d')
          cx.drawImage(bmp, 0, 0)
          const d = cx.getImageData(0, 0, bmp.width, 1).data
          const lin = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
          const l = Array.from({ length: bmp.width }, (_, i) => 0.2126 * lin(d[i * 4]) + 0.7152 * lin(d[i * 4 + 1]) + 0.0722 * lin(d[i * 4 + 2]))
          return (Math.max(...l) + 0.05) / (Math.min(...l) + 0.05)
        }, png.toString('base64'))
        expect(spread, `${colorScheme}, tone ${value}: the thumb's edge against the track`).toBeGreaterThanOrEqual(3)
      }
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
 * No control on the row is a blank
 * chip — each has a name, and one that shows no words explains itself on
 * hover. */

test.describe('Palette Builder · toolbar controls', () => {
  for (const width of [1440, 390]) {
    test(`every control on the row has a name, and an icon-only one a tooltip, at ${width}px`, async ({ page }) => {
      watch(page, 'keyboard user in the toolbar')
      await page.setViewportSize({ width, height: 900 })
      await go(page, '/create/palette')
      const bar = page.locator('.plb .pal-bar')
      await expect(bar).not.toHaveClass(/is-measuring/)
      const rows = await bar.locator('button:visible, a:visible').evaluateAll((els) => els.map((el) => {
        const words = [...el.querySelectorAll('.tl-btn-label')]
          .filter((n) => n.getBoundingClientRect().width > 0)
          .map((n) => n.textContent.trim()).join(' ')
        return { name: el.getAttribute('aria-label') || el.textContent.trim(), words, title: el.getAttribute('data-tip') || el.getAttribute('title') || '' }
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
    await go(page, '/create/gradient')

    const rail = page.locator('.grd-rail')
    await expect(rail).toBeVisible()
    await rail.scrollIntoViewIfNeeded()
    const before = await page.locator('.grd-handle').count()

    const box = await rail.boundingBox()
    const y = box.y + box.height / 2
    const startX = box.x + box.width * 0.3

    await page.mouse.move(startX, y)
    await page.mouse.down()

    // THE regression: the handle must exist and be visible from the press, not
    // appear only once the gesture ends.
    await expect(page.locator('.grd-handle')).toHaveCount(before + 1)
    const dragged = page.locator('.grd-handle.is-dragging')
    await expect(dragged).toHaveCount(1)
    await expect(dragged).toBeVisible()

    // The live position readout (the tag on the picture) is on screen while
    // dragging, so the adjustment is read rather than guessed.
    const readout = page.getByRole('button', { name: /Change colour$/ })
    await expect(readout).toBeVisible()
    const percent = async () => Number(/(\d+)%/.exec(await readout.innerText())?.[1])
    const atPress = await percent()

    // Fine-tune within the same gesture.
    await page.mouse.move(box.x + box.width * 0.72, y, { steps: 12 })
    await expect(readout).toBeVisible()
    await expect.poll(percent).not.toBe(atPress)
    const atEnd = await percent()
    expect(atEnd).toBeGreaterThan(60)
    expect(atEnd).toBeLessThanOrEqual(100)

    await page.mouse.up()
    await expect(page.locator('.grd-handle')).toHaveCount(before + 1, { timeout: 3000 })
    await expect(page.locator('.grd-handle.is-dragging')).toHaveCount(0)

    // Releasing must NOT add a second stop — the old click-to-add path is gone.
    await expect(page.getByRole('button', { name: /^Select stop \d+, #/ })).toHaveCount(before + 1)
  })

  test('a newly added stop takes focus so the arrow keys nudge it straight away', async ({ page }) => {
    watch(page, 'keyboard-first designer')
    await go(page, '/create/gradient')

    const rail = page.locator('.grd-rail')
    await expect(rail).toBeVisible()
    await rail.scrollIntoViewIfNeeded()
    const box = await rail.boundingBox()
    const y = box.y + box.height / 2
    await page.mouse.click(box.x + box.width * 0.4, y)

    const focused = await page.evaluate(() => document.activeElement?.className || '')
    expect(focused, 'the new handle owns focus').toContain('grd-handle')

    const at = () => page.evaluate(() => Number(document.activeElement?.getAttribute('aria-valuenow')))
    const start = await at()

    await page.keyboard.press('ArrowRight')
    expect(await at()).toBe(start + 1)
    await page.keyboard.press('Shift+ArrowRight')
    expect(await at()).toBe(start + 11)
    await page.keyboard.press('ArrowLeft')
    expect(await at()).toBe(start + 10)

    // The keyboard user gets the same readout the dragger does.
    await expect(page.getByRole('button', { name: /Change colour$/ })).toContainText(`${start + 10}%`)
  })

  test('a touch drag moves the stop instead of scrolling the page away', async ({ page }) => {
    watch(page, 'designer on a touch screen')
    await go(page, '/create/gradient')
    await expect(page.locator('.grd-handle').first()).toBeVisible()
    // touch-action:none on the rail and handles is what stops the page scroller
    // claiming the gesture. Without it a touch drag never reaches the tool.
    const actions = await page.evaluate(() => ({
      rail: getComputedStyle(document.querySelector('.grd-rail')).touchAction,
      handle: getComputedStyle(document.querySelector('.grd-handle')).touchAction,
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

/* ── 6 · Stop swatches pick, rail handles open the tints menu ─────────────────
 * The swatch in each stop row is a colour-picker trigger for THAT stop (it used
 * to need the stop selected first), and a right-click on a stop, in the list or
 * on the rail, is a menu gesture, not the start of a drag and not an "add a
 * stop" press. The "Select stop N, #HEX" buttons keep their names. */

test.describe('Gradient Generator · stop swatches and right-click', () => {
  const selectBtn = (page, n) => page.getByRole('button', { name: new RegExp(`^Select stop ${n}, #[0-9A-F]{6}$`) })

  test('a stop row swatch opens that stop\u2019s picker and changes only that stop', async ({ page }) => {
    watch(page, 'designer recolouring the middle stop')
    await go(page, '/create/gradient')
    const before = []
    for (let i = 0; i < 3; i++) before.push(await selectBtn(page, i + 1).getAttribute('aria-label'))

    await page.getByRole('button', { name: 'Pick stop 2 colour', exact: true }).click()
    const picker = page.getByRole('group', { name: /colour$/ }).filter({ has: page.getByRole('textbox', { name: 'Colour value' }) })
    await expect(picker).toBeVisible()
    await picker.getByRole('textbox', { name: 'Colour value' }).fill('#FF0000')
    await picker.getByRole('textbox', { name: 'Colour value' }).press('Enter')
    // The picker takes the panel's place; Done brings the stop list back.
    await picker.getByRole('button', { name: 'Done' }).click()

    await expect(selectBtn(page, 2)).toHaveAccessibleName('Select stop 2, #FF0000')
    expect(await selectBtn(page, 1).getAttribute('aria-label'), 'stop 1 untouched').toBe(before[0])
    expect(await selectBtn(page, 3).getAttribute('aria-label'), 'stop 3 untouched').toBe(before[2])
    // Opening a stop's own picker also selects it.
    await expect(selectBtn(page, 2)).toHaveAttribute('aria-pressed', 'true')
  })

  test('a right-click on a rail handle opens the tints menu, adds no stop and moves none', async ({ page }) => {
    watch(page, 'designer right-clicking a stop on the rail')
    await go(page, '/create/gradient')
    const handles = page.locator('.grd-handle')
    await expect(handles).toHaveCount(3)
    const handle = page.locator('.grd-rail').getByRole('slider', { name: /, stop 2, #/ })
    const atBefore = await handle.getAttribute('aria-valuenow')
    await handle.scrollIntoViewIfNeeded()

    await handle.click({ button: 'right' })
    await expect(page.getByRole('dialog', { name: /^Tints of / })).toBeVisible()
    await expect(handles, 'a right-click is not an add-a-stop press').toHaveCount(3)
    await expect(handle, 'a right-click is not a drag').toHaveAttribute('aria-valuenow', atBefore)
    await expect(page.getByRole('button', { name: /^Select stop \d+, #/ })).toHaveCount(3)
  })
})
