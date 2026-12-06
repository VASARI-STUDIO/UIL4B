// /create/gradient: three editor corrections, at 1440 and 390.
//
//   1. The stop's "Hex colour" field takes six digits with or without the #, and shows the
//      stop's colour as #RRGGBB in capitals once you leave it. Text that is not a hex marks
//      the field invalid, leaves the stop's last colour alone, and leaving the field puts
//      that colour back.
//   2. A stop added by pressing the rail takes the colour the gradient's own blend has at that
//      point, so the gradient looks the same after the add. The expected colour is the
//      browser's own `color-mix(in oklch, ...)`, not a value read back from the page's code.
//   3. A tile in Start from reads as pressed for the preset that was applied, and only that
//      one, and stops reading as pressed once the gradient has been changed.
//
// Retired with the old page: a 3-digit hex expanding on Enter or blur, pasted text with spaces
// round it (the field holds seven characters), the "Use a hex like #2F6BFF" line and Escape
// reverting the field (the field marks itself invalid and reverts on leaving), the "Add a stop"
// button (pressing the rail adds one), and a tile dropping its pressed state for a changed angle,
// space or type (there is one tile test for a changed colour).
//
// MUTATIONS (each turns the tests named red):
//   Panel.jsx HexField onChange: `norm` does not add the #   -> "six digits without a # ..."
//   Panel.jsx HexField onBlur: drop `setDraft(null)`         -> "text that is not a hex ..."
//   Panel.jsx HexField aria-invalid: always false             -> "text that is not a hex ..."
//   useGradientState.js addStop: mix with `st.blend` ignored (always 'srgb')
//                                                             -> "a stop added in Perceived ..."
//   Panel.jsx StartFrom tile: aria-pressed={true}              -> "applying a preset presses its tile and no other"
//   useGradientState.js applyPreset / setColour: keep `name` after an edit
//                                                             -> "a pressed tile lets go once a stop colour is changed"
import { test, expect } from './base.js'
import { watch } from './helpers.js'
import { controls, handles, hexField, openGradient, rail, showTab } from './gradient-controls.js'

// Citrus: Perceived, #FFD84D to #F0436A.
const CITRUS = 'FFD84D-0_F0436A-100'

const blendPill = (page, name) => controls(page).getByRole('group', { name: 'Blend' }).getByRole('button', { name, exact: true })
const tile = (page, name) => controls(page).getByRole('button', { name, exact: true })
const selectStop = (page, n) => rail(page).locator(`[aria-label^="Stop ${n} of "]`).focus()

/** [r, g, b] the browser gives `color-mix(in <space>, a, b)`, `pct` percent of the way from a to b. */
const browserMix = (page, space, a, b, pct) => page.evaluate(([sp, c1, c2, p]) => {
  const probe = document.createElement('span')
  probe.style.color = `color-mix(in ${sp}, ${c1} ${100 - p}%, ${c2} ${p}%)`
  document.body.appendChild(probe)
  const mixed = getComputedStyle(probe).color
  probe.remove()
  const cv = document.createElement('canvas')
  cv.width = 1
  cv.height = 1
  const cx = cv.getContext('2d')
  cx.fillStyle = mixed
  cx.fillRect(0, 0, 1, 1)
  return [...cx.getImageData(0, 0, 1, 1).data.slice(0, 3)]
}, [space, a, b, pct])

const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const within = (got, want, tol) => Math.max(...got.map((v, i) => Math.abs(v - want[i]))) <= tol

/** Press the middle of the rail and return the new stop's { hex, p }, read from its own label. */
async function addStopInMiddle(page) {
  const box = await rail(page).boundingBox()
  await rail(page).click({ position: { x: box.width / 2, y: box.height / 2 } })
  await expect(handles(page)).toHaveCount(3)
  const label = await rail(page).locator('[aria-label^="Stop 2 of 3"]').getAttribute('aria-label')
  const m = /^Stop 2 of 3, (#[0-9A-F]{6}), (\d+) percent$/.exec(label)
  expect(m, label).not.toBeNull()
  return { hex: m[1], p: Number(m[2]) }
}

for (const [width, height, touch] of [[1440, 900, false], [390, 844, true]]) {
  test.describe(`gradient editor corrections at ${width}px`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
    test.beforeEach(async ({ page }) => { watch(page, 'a designer typing hex values and adding stops') })

    // 1 · the hex field

    test('six digits without a # are accepted, and the field shows #RRGGBB in capitals once you leave it', async ({ page }) => {
      await openGradient(page, { use: 'hero' })
      await showTab(page, 'Colours')
      const field = hexField(page)
      await field.fill('2f6bff')
      await expect(field).toHaveAttribute('aria-invalid', 'false')
      await expect(handles(page).first()).toHaveAttribute('aria-label', /^Stop 1 of 2, #2F6BFF, 0 percent$/)
      await field.press('Tab')
      await expect(field).toHaveValue('#2F6BFF')
    })

    test('six digits with a # are accepted in any case and the stop takes capitals', async ({ page }) => {
      await openGradient(page, { use: 'hero' })
      await showTab(page, 'Colours')
      await hexField(page).fill('#e0784e')
      await expect(hexField(page)).toHaveAttribute('aria-invalid', 'false')
      await expect(handles(page).first()).toHaveAttribute('aria-label', /^Stop 1 of 2, #E0784E, 0 percent$/)
    })

    test("text that is not a hex marks the field invalid, keeps the stop's colour, and leaving puts the colour back", async ({ page }) => {
      await openGradient(page, { use: 'hero' })
      await showTab(page, 'Colours')
      const field = hexField(page)
      await expect(field).toHaveValue('#1F4B8E')
      await field.fill('#12345')
      await expect(field).toHaveAttribute('aria-invalid', 'true')
      await expect(handles(page).first(), 'the stop has not changed').toHaveAttribute('aria-label', /^Stop 1 of 2, #1F4B8E, 0 percent$/)
      await field.press('Tab')
      await expect(field, 'leaving an invalid field restores the last valid colour').toHaveValue('#1F4B8E')
      await expect(field).toHaveAttribute('aria-invalid', 'false')

      await field.fill('#NOTHEX')
      await expect(field).toHaveAttribute('aria-invalid', 'true')
      await field.press('Tab')
      await expect(field).toHaveValue('#1F4B8E')
      await expect(handles(page).first()).toHaveAttribute('aria-label', /^Stop 1 of 2, #1F4B8E, 0 percent$/)
    })

    // 2 · a new stop's colour

    test("a stop added in Perceived takes the OKLCH ramp's colour, not the sRGB blend", async ({ page }) => {
      await openGradient(page, { use: 'css', space: 'oklch', stops: CITRUS, angle: 90 })
      await showTab(page, 'Shape')
      await expect(blendPill(page, 'Perceived')).toHaveAttribute('aria-pressed', 'true')
      const { hex, p } = await addStopInMiddle(page)
      const added = rgbOf(hex)
      const oklch = await browserMix(page, 'oklch', '#FFD84D', '#F0436A', p)
      const srgb = await browserMix(page, 'srgb', '#FFD84D', '#F0436A', p)
      expect(within(added, oklch, 2), `new stop ${added} is the browser's OKLCH mix ${oklch}`).toBe(true)
      expect(within(added, srgb, 8), `and it is not the sRGB blend ${srgb}`).toBe(false)
    })

    test('a stop added in Standard takes the sRGB blend', async ({ page }) => {
      await openGradient(page, { use: 'css', space: 'oklch', stops: CITRUS, angle: 90 })
      await showTab(page, 'Shape')
      await blendPill(page, 'Standard').click()
      await expect(blendPill(page, 'Standard')).toHaveAttribute('aria-pressed', 'true')
      const { hex, p } = await addStopInMiddle(page)
      expect(within(rgbOf(hex), await browserMix(page, 'srgb', '#FFD84D', '#F0436A', p), 2)).toBe(true)
    })

    // 3 · the preset tile

    test('applying a preset presses its tile and no other', async ({ page }) => {
      await openGradient(page, { use: 'css' })
      await showTab(page, 'Colours')
      await expect(controls(page).locator('.gu-tile[aria-pressed="true"]'), 'a hand-off is no preset').toHaveCount(0)
      await tile(page, 'Spinifex').click()
      await expect(tile(page, 'Spinifex')).toHaveAttribute('aria-pressed', 'true')
      await expect(controls(page).locator('.gu-tile[aria-pressed="true"]')).toHaveCount(1)
      await tile(page, 'Wattle').click()
      await expect(tile(page, 'Wattle')).toHaveAttribute('aria-pressed', 'true')
      await expect(tile(page, 'Spinifex')).toHaveAttribute('aria-pressed', 'false')
      await expect(controls(page).locator('.gu-tile[aria-pressed="true"]')).toHaveCount(1)
    })

    test('a pressed tile lets go once a stop colour is changed', async ({ page }) => {
      await openGradient(page, { use: 'css' })
      await showTab(page, 'Colours')
      await tile(page, 'Spinifex').click()
      await expect(tile(page, 'Spinifex')).toHaveAttribute('aria-pressed', 'true')
      await selectStop(page, 1)
      await hexField(page).fill('#0A0F2D')
      await expect(handles(page).first()).toHaveAttribute('aria-label', /#0A0F2D/)
      await expect(tile(page, 'Spinifex'), 'the gradient is no longer the preset').toHaveAttribute('aria-pressed', 'false')
    })
  })
}

test.describe('adding a stop leaves the scene as it was, at 1440px', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  test.beforeEach(async ({ page }) => { watch(page, 'a designer adding a stop to a Perceived gradient') })

  test('no pixel of the scene moves by more than 8 levels in a channel', async ({ page }) => {
    await openGradient(page, { use: 'hero', space: 'oklch', stops: CITRUS, angle: 90 })
    // .gu-scene draws no box of its own (display: contents); the stage box holds it.
    const stage = page.locator('.gu-stagebox')
    const before = await stage.screenshot({ animations: 'disabled' })
    await addStopInMiddle(page)
    const after = await stage.screenshot({ animations: 'disabled' })
    const largest = await page.evaluate(async ([a, b]) => {
      const read = async (b64) => {
        const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
        const cv = new OffscreenCanvas(bmp.width, bmp.height)
        const cx = cv.getContext('2d')
        cx.drawImage(bmp, 0, 0)
        return cx.getImageData(0, 0, bmp.width, bmp.height).data
      }
      const [p, q] = [await read(a), await read(b)]
      if (p.length !== q.length) return 1
      let worst = 0
      for (let i = 0; i < p.length; i += 4) {
        worst = Math.max(worst, Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2]))
      }
      return worst
    }, [before.toString('base64'), after.toString('base64')])
    // The Citrus midpoint lies outside sRGB, so its hex stop is the clamped colour and the
    // ramp beside it moves by up to 7 levels. A blend in sRGB moves it by about 54.
    expect(largest, 'the largest move in any channel of any pixel').toBeLessThanOrEqual(8)
  })
})
