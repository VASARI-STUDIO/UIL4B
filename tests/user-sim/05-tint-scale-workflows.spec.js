// /create/tint: the scale is the page. Each step shows its name, hex, lightness and
// contrast in place; the other colours sit under it and the controls below.
// Spacing and the contrast figures have their own spec (149).
import { test, expect } from './base.js'
import { go, watch, openTintControls, tintCells, tintRamp, tintHexField, tintOption, tintExport } from './helpers.js'

test.describe('Tint workflows', () => {
  test('a designer tunes a scale: steps, curve, lightness and saturation all move it', async ({ page }) => {
    watch(page, 'designer')
    await go(page, '/create/tint')

    await expect(page.getByRole('heading', { level: 1, name: 'Tint' })).toBeVisible()
    await expect(tintCells(page)).toHaveCount(11)
    // Every step draws its own lightness figure.
    await expect(page.locator('.tn-scale .tn-lv')).toHaveText(Array(11).fill(/\d+%$/))

    // STEPS: 9 / 11 / 13, with the design's labels.
    await tintOption(page, 'Steps', '13').click()
    await expect(tintCells(page)).toHaveCount(13)
    await expect(tintCells(page).first()).toHaveAttribute('data-step', '25')
    await tintOption(page, 'Steps', '9').click()
    await expect(tintCells(page)).toHaveCount(9)
    await expect(tintCells(page).last()).toHaveAttribute('data-step', '800')

    // CURVE changes the ramp.
    const ramp = () => tintRamp(page)
    const even = await ramp()
    await page.getByRole('radio', { name: 'High contrast' }).click()
    await expect(page.getByRole('radio', { name: 'High contrast' })).toHaveAttribute('aria-checked', 'true')
    expect(await ramp()).not.toEqual(even)

    // LIGHTNESS shapes the ramp and leaves the source colour alone. The ends of
    // the scale stay put; the steps between move.
    const hex = tintHexField(page)
    const before = await hex.inputValue()
    const afterCurve = await ramp()
    const lightness = page.getByRole('slider', { name: 'Lightness' })
    await lightness.focus()
    for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowRight')
    await expect(page.locator('.tn-sl').filter({ has: lightness }).locator('.tn-top > span')).toHaveText('+20')
    const lighter = await ramp()
    expect(lighter).not.toEqual(afterCurve)
    expect(lighter[0], 'the first step does not move').toBe(afterCurve[0])
    expect(lighter.at(-1), 'the last step does not move').toBe(afterCurve.at(-1))
    await expect(hex, 'lightness does not edit the source colour').toHaveValue(before)

    // SATURATION at zero makes a neutral ramp.
    const saturation = page.getByRole('slider', { name: 'Saturation' })
    await saturation.focus()
    await page.keyboard.press('Home')
    await expect(page.locator('.tn-sl').filter({ has: saturation }).locator('.tn-top > span')).toHaveText('0%')
    const grey = await ramp()
    expect(grey).not.toEqual(lighter)
    // Step 500 (the sixth) is the source colour, which no slider moves.
    expect(grey[5].toUpperCase()).toBe(before.toUpperCase())
    for (const h of grey.filter((_, i) => i !== 5)) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
      expect(Math.max(r, g, b) - Math.min(r, g, b), `${h} is not neutral at saturation 0`).toBeLessThanOrEqual(3)
    }
    await expect(hex, 'saturation does not edit the source colour').toHaveValue(before)

    await page.screenshot({ path: test.info().outputPath('tint-desktop.png'), fullPage: true })
  })

  test('a developer exports several scales with deterministic names', async ({ page }) => {
    watch(page, 'front-end developer')
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
    await go(page, '/create/tint')

    const field = tintHexField(page)
    const first = await field.inputValue()
    await page.getByRole('button', { name: 'Add a colour' }).click()
    // The new colour is the one shown, and the radios say so.
    await expect(field).not.toHaveValue(first)
    const second = await field.inputValue()
    await expect(page.getByRole('radio', { name: second, exact: true })).toHaveAttribute('aria-checked', 'true')
    await page.getByRole('radio', { name: first, exact: true }).click()
    await expect(field).toHaveValue(first)
    await expect(page.getByRole('radio', { name: first, exact: true })).toHaveAttribute('aria-checked', 'true')

    await tintExport(page, 'Copy CSS')
    const text = await page.evaluate(() => navigator.clipboard.readText())
    expect(text).toContain('--tint-1-50:')
    expect(text).toContain('--tint-2-950:')
    expect(text.match(/--tint-/g).length, 'two eleven-step scales').toBe(22)

    // One scale's own CSS, unnumbered when it is the only one.
    await page.getByRole('button', { name: `More for ${second}` }).click()
    await page.getByRole('menuitem', { name: 'Remove this colour' }).click()
    await expect(page.getByRole('radiogroup', { name: 'Your colours' })).toHaveCount(0)
    await tintExport(page, 'Copy CSS')
    const single = await page.evaluate(() => navigator.clipboard.readText())
    expect(single).toContain('--tint-50:')
    expect(single).not.toContain('--tint-1-')
  })

  test('the working surface is above the fold on a small phone, and contained', async ({ page }) => {
    watch(page, 'mobile designer')
    await page.setViewportSize({ width: 375, height: 667 })
    await go(page, '/create/tint')
    const cols = page.locator('.tn-scale')
    await expect(cols).toBeVisible()
    const box = await cols.boundingBox()
    expect(box.y + box.height, 'the scale ends above the fold on an iPhone SE').toBeLessThanOrEqual(667)
    const hasPageOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
    expect(hasPageOverflow, 'Tint should not create horizontal page overflow').toBe(false)
    await page.screenshot({ path: test.info().outputPath('tint-mobile.png'), fullPage: true })
  })

  test('an invalid source edit never blanks the scale, and reverts on blur', async ({ page }) => {
    watch(page, 'design-system engineer')
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/create/tint')

    const hex = tintHexField(page)
    const before = await tintRamp(page)
    await hex.fill('#NOTHEX')
    await expect(hex).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByRole('alert').filter({ hasText: 'Use a code like #3366FF or 36F.' })).toBeVisible()
    expect(await tintRamp(page)).toEqual(before)
    await hex.blur()
    await expect(hex).toHaveValue('#2563EB')
  })

  test('clicking a step copies it, and the step says so', async ({ page }) => {
    watch(page, 'designer copying one step')
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
    await go(page, '/create/tint')
    const cell = tintCells(page).nth(6)
    const hex = (await tintRamp(page))[6]
    await cell.getByRole('button', { name: /^Copy 600,/ }).click({ position: { x: 8, y: 8 } })
    await expect(cell.locator('.tn-hex')).toHaveText('Copied')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(hex)
  })
})
