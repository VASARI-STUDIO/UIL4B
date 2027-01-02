import { openGeometry, startLinear } from './gradient-controls.js'
// /create/gradient: three editor corrections, at 1440 and 390.
//
//   1. The stop's hex field takes `2f6bff` (no #), pasted text with spaces round it and a
//      3-digit hex, and shows #RRGGBB in capitals. Text that is not a hex keeps the stop's
//      last colour and says why in plain words.
//   2. A stop added to an OKLCH gradient takes the colour the OKLCH ramp has at that point,
//      so the gradient looks the same after the add. The expected colour is the browser's own
//      `color-mix(in oklch, ...)`, not a value read back from the page's code.
//   3. A preset tile stops reading as pressed once the gradient differs from the preset: the
//      angle, the interpolation space, the type or the stops.
//
// House Signal is the first-visit gradient (Linear, 160deg, Perceived, stops #0F0F10 0,
// #2A60E8 60, #E9FF64 100).
//
// MUTATIONS (each turns the tests named red):
//   normaliseHex requires the #                         -> "a hex without a # ..."
//   normaliseHex does not trim                          -> "pasted text with spaces ..."
//   normaliseHex does not expand 3 digits               -> "a 3-digit hex ..."
//   blur reverts instead of committing a valid draft    -> "a 3-digit hex ..."
//   the error copy goes back to "Use a 6-digit hex"     -> "text that is not a hex ..."
//   Escape no longer reverts the field                  -> "text that is not a hex ..."
//   newStopColour mixes in sRGB whatever the space      -> "a stop added in Perceived ..."
//   presetOn ignores the angle                          -> "the preset tile drops ..."
//   presetOn ignores the interpolation space            -> "the preset tile drops ..."
//   presetOn ignores the type                           -> "the preset tile drops ..."
import { test, expect } from './base.js'
import { go, watch, openGradientControls, closeGradientControls, outsideGradientControls } from './helpers.js'
import { openPresets } from './tool-views.js'
import { PRESETS } from '../../src/data/gradientPresets.js'

test.beforeEach(({ page }) => startLinear(page))

const ROUTE = '/create/gradient'
const CITRUS = {
  type: 'Linear', angle: 90, space: 'oklch', source: 'own',
  stops: [{ color: '#FFD84D', position: 0 }, { color: '#F0436A', position: 100 }],
}

const seed = (page, gradient) => page.addInitScript((g) => {
  localStorage.setItem('vs-current-design', JSON.stringify({ gradient: g }))
}, gradient)

async function open(page) {
  await go(page, ROUTE)
  await openGradientControls(page)
  await expect(page.getByRole('heading', { level: 1, name: 'Gradient' })).toBeVisible()
  await expect(stopSelect(page, 1)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const hexField = (page, n = 1) => page.getByRole('textbox', { name: `Stop ${n} hex` })
const stopSelect = (page, n) => page.getByRole('button', { name: new RegExp(`^Select stop ${n}, #`) })
// The presets take the panel's place, so a tile's pressed state is read by opening them and closing them again.
// On a phone the Stops sheet is closed for the look and reopened.
const tile = (page, name) => page.locator('.grd-ps-tile', { hasText: name })
const closePresets = async (page) => {
  const list = page.getByRole('group', { name: 'Presets', exact: true })
  await page.keyboard.press('Escape')
  await expect(list).toBeHidden()
}
const tilePressed = (page, name, want, message) => outsideGradientControls(page, async () => {
  await openPresets(page)
  await expect(tile(page, name), message).toHaveAttribute('aria-pressed', want)
  await closePresets(page)
})
// Type, angle and colour blend are in the panel, or in the Shape sheet on a phone.
const inShape = async (page, fn) => {
  const stops = (await page.locator('.grd-sheet').count()) > 0
  await openGeometry(page)
  await fn()
  await closeGradientControls(page)
  if (stops) await openGradientControls(page)
}
const blend = (page) => page.getByRole('button', { name: /^Colour blend/ })
const chooseBlend = (page, name) => inShape(page, async () => {
  await blend(page).click()
  await page.getByRole('option', { name }).click()
  await expect(blend(page)).toContainText(name)
})
const chooseType = (page, name) => inShape(page, () => page.getByRole('group', { name: 'Gradient type' }).getByRole('button', { name, exact: true }).click())
const setAngle = (page, value) => inShape(page, () => page.getByRole('spinbutton', { name: 'Gradient angle in degrees' }).fill(value))

/** The hex of stop `n` as the stop list names it. */
const stopHex = async (page, n) => /#[0-9A-Fa-f]{6}/.exec(await stopSelect(page, n).getAttribute('aria-label'))[0].toUpperCase()

/** [r, g, b] the browser gives `color-mix(in <space>, a, b)`: the hexes' halfway point by the browser's own maths. */
const browserMid = (page, space, a, b) => page.evaluate(([sp, c1, c2]) => {
  const probe = document.createElement('span')
  probe.style.color = `color-mix(in ${sp}, ${c1}, ${c2})`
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
}, [space, a, b])

const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const within = (got, want, tol) => Math.max(...got.map((v, i) => Math.abs(v - want[i]))) <= tol

for (const [width, height, touch] of [[1440, 900, false], [390, 844, true]]) {
  test.describe(`gradient editor corrections at ${width}px`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
    test.beforeEach(async ({ page }) => { watch(page, 'a designer typing hex values and adding stops') })

    // ── 1 · the hex field ──────────────────────────────────────────────────

    test('a hex without a # is accepted and shown as #RRGGBB in capitals', async ({ page }) => {
      await open(page)
      const field = hexField(page)
      await field.fill('2f6bff')
      await expect(field).toHaveValue('#2F6BFF')
      await expect(field).toHaveAttribute('aria-invalid', 'false')
      expect(await stopHex(page, 1)).toBe('#2F6BFF')
    })

    test('pasted text with spaces round it is accepted, with or without the #', async ({ page }) => {
      await open(page)
      const field = hexField(page)
      await field.fill('  2f6bff  ')
      await expect(field).toHaveValue('#2F6BFF')
      expect(await stopHex(page, 1)).toBe('#2F6BFF')
      await field.fill('   #e0784e ')
      await field.press('Tab')
      await expect(field).toHaveValue('#E0784E')
      expect(await stopHex(page, 1)).toBe('#E0784E')
    })

    test('a 3-digit hex expands to 6 on Enter and on leaving the field', async ({ page }) => {
      await open(page)
      const field = hexField(page)
      await field.fill('#26f')
      await expect(field, 'three digits wait for Enter or blur, so typing six is never cut short').toHaveAttribute('aria-invalid', 'false')
      await field.press('Enter')
      await expect(field).toHaveValue('#2266FF')
      expect(await stopHex(page, 1)).toBe('#2266FF')

      await field.fill('f80')
      await field.press('Tab')
      await expect(field).toHaveValue('#FF8800')
      expect(await stopHex(page, 1)).toBe('#FF8800')
    })

    test('text that is not a hex keeps the stop\'s colour, says why, and Escape puts the colour back', async ({ page }) => {
      await open(page)
      const field = hexField(page)
      const before = await stopHex(page, 1)
      await field.fill('#12345')
      await expect(field).toHaveAttribute('aria-invalid', 'true')
      await expect(page.getByText('Use a hex like #2F6BFF')).toBeVisible()
      await expect(page.getByText(/oops/i)).toHaveCount(0)
      expect(await stopHex(page, 1), 'the stop has not changed').toBe(before)

      await field.press('Escape')
      await expect(field).toHaveValue(before)
      await expect(field).toHaveAttribute('aria-invalid', 'false')

      await field.fill('#NOTHEX')
      await field.press('Tab')
      await expect(field, 'leaving an invalid field restores the last valid colour').toHaveValue(before)
      expect(await stopHex(page, 1)).toBe(before)
    })

    // ── 2 · a new stop's colour ────────────────────────────────────────────

    test('a stop added in Perceived takes the OKLCH ramp\'s colour, not the sRGB blend', async ({ page }) => {
      await seed(page, CITRUS)
      await open(page)
      await inShape(page, () => expect(blend(page)).toContainText('Perceived'))

      const control = await browserMid(page, 'srgb', '#FFD84D', '#F0436A')
      expect(within(control, [248, 142, 92], 1), `the helper reads the browser's sRGB mid (${control})`).toBe(true)

      await page.getByRole('button', { name: 'Add a stop' }).click()
      await expect(stopSelect(page, 3)).toBeVisible()
      // Halfway between the two, so its row is the second.
      const added = rgbOf(await stopHex(page, 2))
      const oklchMid = await browserMid(page, 'oklch', '#FFD84D', '#F0436A')
      expect(within(added, oklchMid, 2), `new stop ${added} is the browser's OKLCH mid ${oklchMid}`).toBe(true)
      expect(within(added, control, 8), 'and it is not the sRGB blend').toBe(false)
    })

    test('a stop added in Standard takes the sRGB blend', async ({ page }) => {
      await seed(page, CITRUS)
      await open(page)
      await chooseBlend(page, 'Standard')
      await page.getByRole('button', { name: 'Add a stop' }).click()
      await expect(stopSelect(page, 3)).toBeVisible()
      const srgbMid = await browserMid(page, 'srgb', '#FFD84D', '#F0436A')
      expect(within(rgbOf(await stopHex(page, 2)), srgbMid, 2)).toBe(true)
    })

    // ── 3 · the preset tile ────────────────────────────────────────────────

    const startOnPreset = (page) => page.addInitScript((gradient) => localStorage.setItem('vs-current-design', JSON.stringify({ gradient })), PRESETS.find((p) => p.n === 'House Signal'))

    test('the preset tile drops its pressed state when the gradient stops matching it', async ({ page }) => {
      await startOnPreset(page)
      await open(page)
      await tilePressed(page, 'House Signal', 'true', 'the saved gradient is House Signal')

      await setAngle(page, '161')
      await tilePressed(page, 'House Signal', 'false', 'a different angle')
      await setAngle(page, '160')
      await tilePressed(page, 'House Signal', 'true', 'back at 160')

      await chooseBlend(page, 'Perceived')
      await tilePressed(page, 'House Signal', 'false', 'a different interpolation')
      await chooseBlend(page, 'Standard')
      await tilePressed(page, 'House Signal', 'true', 'back in Standard')

      await page.getByRole('button', { name: 'Add a stop' }).click()
      await tilePressed(page, 'House Signal', 'false', 'a different set of stops')
    })

    test('the preset tile drops its pressed state on a type change and on a changed stop colour', async ({ page }) => {
      await startOnPreset(page)
      await open(page)
      await tilePressed(page, 'House Signal', 'true')

      await chooseType(page, 'Radial')
      await tilePressed(page, 'House Signal', 'false', 'a different type')
      await chooseType(page, 'Linear')
      await tilePressed(page, 'House Signal', 'true', 'Linear again, same angle')

      await hexField(page).fill('#0F0F11')
      await tilePressed(page, 'House Signal', 'false', 'a stop one step off')
      await hexField(page).fill('#0F0F10')
      await tilePressed(page, 'House Signal', 'true')
    })

    test('applying a preset makes its tile pressed and no other', async ({ page }) => {
      await open(page)
      await outsideGradientControls(page, async () => {
        await openPresets(page)
        await tile(page, 'Rose Quartz').click()
        await expect(tile(page, 'Rose Quartz')).toHaveAttribute('aria-pressed', 'true')
        await closePresets(page)
      })
      await tilePressed(page, 'Rose Quartz', 'true')
      await tilePressed(page, 'House Signal', 'false')
      await outsideGradientControls(page, async () => {
        await openPresets(page)
        await expect(page.locator('.grd-ps-tile[aria-pressed="true"]')).toHaveCount(1)
        await closePresets(page)
      })
    })
  })
}

test.describe('adding a stop leaves the canvas as it was, at 1440px', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  test.beforeEach(async ({ page }) => { watch(page, 'a designer adding a stop to a Perceived gradient') })

  test('no pixel of the canvas moves by more than 8 levels in a channel', async ({ page }) => {
    await seed(page, CITRUS)
    await open(page)
    const canvas = page.locator('.grd-stage .grd-canvas')
    // The stop discs and the line are drawn on the picture and do move, so only the picture is shot.
    const picture = () => canvas.screenshot({
      animations: 'disabled',
      style: '.grd-stage * { visibility: hidden !important } .grd-stage .grd-canvas { visibility: visible !important }',
    })
    const before = await picture()
    await page.getByRole('button', { name: 'Add a stop' }).click()
    await expect(stopSelect(page, 3)).toBeVisible()
    const after = await picture()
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
