// /create/tint — the typed colour is a step of its own ramp: step 500 unless
// "Your colour" moves it. Every place that shows the ramp must show the same
// hexes: the cells, the copied CSS, the Preview view and Palette's tints popover.
import { test, expect } from './base.js'
import { go, watch, openTintControls, tintStepButton, tintHexField, tintCells, tintYours, closeTintControls, tintExport, tintOption, tintRamp } from './helpers.js'

const trigger = (page) => tintStepButton(page)
const hexInput = (page) => tintHexField(page)
const cells = (page) => tintCells(page)
const yours = (page) => tintYours(page)

/** The selected scale on screen, as { step: HEX }. */
async function ramp(page) {
  await cells(page).first().waitFor()
  return Object.fromEntries(await cells(page).evaluateAll((els) => els.map((el) => [el.dataset.step, el.style.getPropertyValue('--c').trim().toUpperCase()])))
}

/** The custom properties of a copied `:root` block, as { name: HEX }. */
const cssVars = (css) => Object.fromEntries(
  [...css.matchAll(/--tint-([\d-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2].toUpperCase()]),
)

async function copied(page, press) {
  await page.evaluate(() => navigator.clipboard.writeText(''))
  await press()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('--tint-')
  return cssVars(await page.evaluate(() => navigator.clipboard.readText()))
}


/** Choose the step the colour sits on with the keyboard alone, from the current one. */
async function moveByKeyboard(page, to) {
  const button = trigger(page)
  await button.focus()
  await page.keyboard.press('Enter')
  const list = page.getByRole('listbox')
  await expect.poll(() => page.evaluate(() => !!document.activeElement.closest('[role="listbox"]'))).toBe(true)
  const steps = await list.getByRole('option').allTextContents()
  const from = steps.indexOf(await list.getByRole('option', { selected: true }).textContent())
  const by = steps.indexOf(to) - from
  for (let i = 0; i < Math.abs(by); i++) await page.keyboard.press(by < 0 ? 'ArrowUp' : 'ArrowDown')
  await page.keyboard.press('Enter')
  await expect(list).toBeHidden()
}

for (const [width, height] of [[390, 844], [1440, 900]]) {
  test.describe(`Tint: your colour is a step, at ${width}`, () => {
    test.beforeEach(async ({ page }) => {
      watch(page, `designer matching a brand colour at ${width}px`)
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
      await page.setViewportSize({ width, height })
      await go(page, '/create/tint')
    })

    test('the typed colour is step 500 until it is moved', async ({ page }) => {
      await hexInput(page).fill('#249EAF')
      await expect(trigger(page)).toHaveAccessibleName(/^Your colour is step 500\. Change step/)
      await expect(yours(page)).toHaveCount(1)
      await expect(yours(page)).toHaveAttribute('data-step', '500')
      await expect(yours(page)).toContainText('Your colour')
    })

    test('the keyboard moves the colour to another step, and focus stays on the control', async ({ page }) => {
      await hexInput(page).fill('#249EAF')
      const before = await ramp(page)

      await moveByKeyboard(page, '300')
      await expect(trigger(page)).toHaveAccessibleName(/^Your colour is step 300\. Change step/)
      await expect(trigger(page)).toBeFocused()
      await expect(yours(page)).toHaveCount(1)
      await expect(yours(page)).toHaveAttribute('data-step', '300')
      await expect(hexInput(page)).toHaveValue('#249EAF')
      const after = await ramp(page)
      expect(after['300']).toBe('#249EAF')
      expect(after['500'], '500 is no longer the typed colour').not.toBe('#249EAF')
      expect(after).not.toEqual(before)

      // Escape shuts the list and changes nothing.
      await page.keyboard.press('Enter')
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('Escape')
      await expect(page.getByRole('listbox')).toBeHidden()
      await expect(trigger(page)).toHaveAccessibleName(/^Your colour is step 300\. Change step/)
    })

    test('the copied CSS and the Preview view carry the hexes on screen', async ({ page }) => {
      await hexInput(page).fill('#249EAF')
      await moveByKeyboard(page, '600')
      const shown = await ramp(page)
      expect(shown['600']).toBe('#249EAF')

      const css = await copied(page, () => tintExport(page, 'Copy CSS'))
      expect(css).toEqual(shown)

      await closeTintControls(page)
      await page.getByRole('button', { name: 'Preview', exact: true }).click()
      const lines = page.getByRole('listitem').filter({ hasText: /^(Page background|Card|Headings|Body text|Button|Footer)\b/ })
      await expect(lines).toHaveCount(6)
      const named = [...(await lines.allTextContents()).join(' ').matchAll(/step (\d+), (#[0-9a-f]{6})/gi)]
      expect(named.length, 'the preview names its steps and hexes').toBeGreaterThanOrEqual(7)
      for (const [, step, hex] of named) expect(hex.toUpperCase(), `preview step ${step}`).toBe(shown[step])
    })

    test('three sources keep their own colour and step', async ({ page }) => {
      const sources = [['#249EAF', '300'], ['#F2C14E', '500'], ['#14224A', '800']]
      for (let i = 0; i < sources.length; i++) {
        if (i) await page.getByRole('button', { name: 'Add a colour' }).click()
        await hexInput(page, i + 1).fill(sources[i][0])
        await hexInput(page, i + 1).focus()
        if (sources[i][1] !== '500') await moveByKeyboard(page, sources[i][1])
      }

      const all = {}
      for (let i = 0; i < sources.length; i++) {
        const [hex, step] = sources[i]
        const choice = page.getByRole('radio', { name: hex, exact: true })
        if ((await choice.getAttribute('aria-checked')) !== 'true') await choice.click()
        await expect(trigger(page)).toHaveAccessibleName(new RegExp(`^Your colour is step ${step}\\. Change step`))
        await expect(yours(page)).toHaveAttribute('data-step', step)
        await expect(hexInput(page)).toHaveValue(hex)
        const shown = await ramp(page)
        // The phone keeps this row in the toolbar's More; wider screens beside your colour.
        await page.getByRole('button', { name: width < 768 ? 'More' : `More for ${hex}`, exact: true }).click()
        const css = await copied(page, () => page.getByRole('menuitem', { name: 'Copy this scale as CSS' }).click())
        expect(css).toEqual(Object.fromEntries(Object.entries(shown).map(([k, v]) => [`${i + 1}-${k}`, v])))
        Object.assign(all, css)
      }

      const together = await copied(page, () => tintExport(page, 'Copy CSS'))
      expect(together).toEqual(all)
    })

    test('a step the new count does not have goes back to 500, and stays there', async ({ page }) => {
      const count = async (n) => {
        await openTintControls(page)
        await tintOption(page, 'Steps', String(n)).click()
        await closeTintControls(page)
      }
      await hexInput(page).fill('#249EAF')

      await moveByKeyboard(page, '300')
      await count(9)
      await expect(cells(page)).toHaveCount(9)
      await expect(trigger(page), '9 steps has a 300').toHaveAccessibleName(/^Your colour is step 300\. Change step/)

      await count(11)
      await expect(cells(page)).toHaveCount(11)
      await moveByKeyboard(page, '950')
      await count(9)
      await expect(trigger(page)).toHaveAccessibleName(/^Your colour is step 500\. Change step/)
      await expect(yours(page)).toHaveAttribute('data-step', '500')

      await count(11)
      await expect(cells(page)).toHaveCount(11)
      await expect(trigger(page)).toHaveAccessibleName(/^Your colour is step 500\. Change step/)
    })

    test('pure white says step 500 is too light and offers 50, and an ordinary colour says nothing', async ({ page }) => {
      const note = page.getByText('Too light for step 500.', { exact: false })
      await hexInput(page).fill('#249EAF')
      await expect(yours(page)).toHaveAttribute('data-step', '500')
      await expect(note).toHaveCount(0)
      await hexInput(page).fill('#FFFFFF')
      await expect(note).toBeVisible()
      await page.getByRole('button', { name: 'Move it to 50', exact: true }).click()
      await expect(yours(page)).toHaveAttribute('data-step', '50')
      await expect(note).toHaveCount(0)
    })
  })

  test(`at ${width}, Palette's tints popover shows the ramp the Tint tool opens with`, async ({ page }) => {
    watch(page, `palette visitor checking tints at ${width}px`)
    await page.setViewportSize({ width, height })
    await go(page, '/create/palette')
    const col = page.locator('.plb-col').nth(2)
    await expect(page.locator('.plb-col')).toHaveCount(5)
    if (width < 700) {
      await col.getByRole('button', { name: /more/i }).click()
      await page.getByRole('menu', { name: 'Colour actions', exact: true })
        .getByRole('menuitem', { name: 'View tints', exact: true }).click()
    } else {
      await col.locator('.plb-ramp').click()
    }
    const pop = col.locator('.plb-tintpop')
    await expect(pop.locator('.plb-tint-row')).toHaveCount(11)
    const tones = await pop.locator('.plb-tint-tone').allTextContents()
    const hexes = await pop.locator('.plb-tint-hex').allTextContents()
    const popover = Object.fromEntries(tones.map((t, i) => [t, hexes[i].toUpperCase()]))

    await pop.getByRole('button', { name: 'Open in Tint Generator' }).click()
    await expect(cells(page)).toHaveCount(11)
    await expect(yours(page)).toHaveAttribute('data-step', '500')
    expect(await ramp(page)).toEqual(popover)
  })
}
