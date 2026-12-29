// /create/tint: the Lightness and Saturation sliders, the Spacing switch and the contrast
// figures printed on the scale.
//
// What this holds, from a person's side of the screen:
//   1. Left alone, the tool makes the ramp it always made (fixed hexes, written
//      down from that ramp, not worked out by the code under test).
//   2. Each slider changes the ramp, in the right direction, and Lightness never
//      moves the first or last step. Reset returns a slider to its default.
//   3. Linear and Perceived differ in the steps between and match at both ends,
//      and Linear sits lighter. The oracle is WCAG relative luminance, computed
//      here from the hexes on screen.
//   4. Every step shows the better text colour first and the other one too, each
//      with a ratio and a grade that agree with WCAG worked out here from the hex.
//   5. On a phone a tap opens the step sheet: both rows in words, and nothing is
//      copied until Copy is pressed. Targets reach 44px.
import { test, expect } from './base.js'
import { go, watch, openTintControls, closeTintControls, tintCells, tintRamp, tintOption, tintHexField } from './helpers.js'

// The default ramp for #2563EB: 11 steps, Even curve, sliders at rest. The
// source colour is step 500 (index 5) and no control moves it.
const BLUE_EVEN_11 = ['#F0F5FF', '#C6DAFF', '#9CBEFF', '#71A1FF', '#4681FE', '#2563EB', '#194FC8', '#0D3CA6', '#032A85', '#001865', '#000647']
const LIGHTER_50 = ['#F0F5FF', '#E8F0FF', '#CEDFFF', '#A4C4FF', '#689BFF', '#2563EB', '#1E55CE', '#1545AF', '#0A338E', '#001E6B', '#000647']
const DARKER_50 = ['#F0F5FF', '#92B7FF', '#6A9CFF', '#5187F6', '#3A74F0', '#2563EB', '#164CC4', '#0837A1', '#002580', '#001562', '#000647']
const GREY_11 = ['#F5F5F5', '#D9D9D9', '#BEBEBE', '#A3A3A3', '#898989', '#2563EB', '#5C5C5C', '#494949', '#363636', '#242424', '#141414']

// ── Oracles, written here and not imported from the code under test ─────────
const bytes = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const spread = (hex) => Math.max(...bytes(hex)) - Math.min(...bytes(hex))
const luminance = (hex) => {
  const [r, g, b] = bytes(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratioOn = (hex, pole) => {
  const a = luminance(hex)
  const b = pole === 'white' ? 1 : 0
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}
const gradeWord = (ratio) => (ratio >= 7 ? 'Passes AAA' : ratio >= 4.5 ? 'Passes AA' : ratio >= 3 ? 'Large text only' : 'Fails')
// The ratio is shown cut down to one decimal, never rounded up.
const shown = (ratio) => `${(Math.floor(ratio * 10 + 1e-9) / 10).toFixed(1)}:1`
// ── Page helpers ────────────────────────────────────────────────────────────
const ramp = (page) => tintRamp(page)
const sliderValue = (page, name) => page.locator('.tn-sl').filter({ has: page.getByRole('slider', { name, exact: true }) }).locator('.tn-top > span')
const checked = (page, name) => page.getByRole('radio', { name, exact: true }).getAttribute('aria-checked')

async function openTint(page, who) {
  watch(page, who)
  await go(page, '/create/tint')
  await openTintControls(page)
  await expect(tintCells(page)).toHaveCount(11, { timeout: 20000 })
}

// ── 1 and 2: the sliders ────────────────────────────────────────────────────
test.describe('the Lightness and Saturation sliders', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('left alone, the tool makes the ramp it always made', async ({ page }) => {
    await openTint(page, 'someone opening the tint tool')
    expect(await ramp(page)).toEqual(BLUE_EVEN_11)
    // The sliders open at their neutral positions, and say so.
    await expect(page.getByRole('slider', { name: 'Lightness', exact: true })).toHaveValue('0')
    await expect(sliderValue(page, 'Lightness')).toHaveText('0')
    await expect(page.getByRole('slider', { name: 'Saturation', exact: true })).toHaveValue('100')
    await expect(sliderValue(page, 'Saturation')).toHaveText('100%')
    expect(await checked(page, 'Perceived')).toBe('true')
    expect(await checked(page, 'Linear')).toBe('false')
    // The old Hue and Chroma sliders are gone.
    await expect(page.getByRole('slider', { name: 'Hue', exact: true })).toHaveCount(0)
    await expect(page.getByRole('slider', { name: 'Chroma', exact: true })).toHaveCount(0)
  })

  test('Lightness runs from -50 to +50, lifts or lowers the middle, and never moves the ends', async ({ page }) => {
    await openTint(page, 'a designer who wants a lighter scale')
    const light = page.getByRole('slider', { name: 'Lightness', exact: true })
    await expect(light).toHaveAttribute('min', '-50')
    await expect(light).toHaveAttribute('max', '50')

    await light.focus()
    await page.keyboard.press('End')
    await expect(sliderValue(page, 'Lightness')).toHaveText('+50')
    expect(await ramp(page)).toEqual(LIGHTER_50)

    await page.keyboard.press('Home')
    await expect(sliderValue(page, 'Lightness')).toHaveText('−50')
    expect(await ramp(page)).toEqual(DARKER_50)

    // Every other step between the ends sits lighter at +50 than at -50; the ends do not move.
    for (const i of [1, 2, 3, 4, 6, 7, 8, 9]) expect(luminance(LIGHTER_50[i]), `step ${i}`).toBeGreaterThan(luminance(DARKER_50[i]))
    expect(LIGHTER_50[5], 'the source colour does not move').toBe(DARKER_50[5])
    expect(LIGHTER_50[0]).toBe(DARKER_50[0])
    expect(LIGHTER_50[10]).toBe(DARKER_50[10])
  })

  test('Saturation runs from 0 to 150%: 0 is grey, and more saturation means more colour', async ({ page }) => {
    await openTint(page, 'a designer who wants a quieter scale')
    const sat = page.getByRole('slider', { name: 'Saturation', exact: true })
    await expect(sat).toHaveAttribute('min', '0')
    await expect(sat).toHaveAttribute('max', '150')

    await sat.focus()
    await page.keyboard.press('Home')
    await expect(sliderValue(page, 'Saturation')).toHaveText('0%')
    const grey = await ramp(page)
    expect(grey).toEqual(GREY_11)
    for (const h of grey.filter((_, i) => i !== 5)) expect(spread(h), `${h} is not neutral`).toBeLessThanOrEqual(1)

    // Part-way, a step beside the source carries more colour than grey and less than at 100%.
    for (let i = 0; i < 50; i++) await page.keyboard.press('ArrowRight')
    await expect(sliderValue(page, 'Saturation')).toHaveText('50%')
    const half = await ramp(page)
    expect(spread(half[4])).toBeGreaterThan(spread(grey[4]))
    expect(spread(half[4])).toBeLessThan(spread(BLUE_EVEN_11[4]))
    expect(half[5]).toBe(BLUE_EVEN_11[5])

    await page.keyboard.press('End')
    await expect(sliderValue(page, 'Saturation')).toHaveText('150%')
    const vivid = await ramp(page)
    expect(vivid).not.toEqual(BLUE_EVEN_11)
    expect(spread(vivid[4])).toBeGreaterThan(spread(BLUE_EVEN_11[4]))
    expect(vivid[5]).toBe(BLUE_EVEN_11[5])
  })

  test('Reset puts a slider back at its default, and the ramp with it', async ({ page }) => {
    await openTint(page, 'someone who went too far and wants to start again')
    const light = page.getByRole('slider', { name: 'Lightness', exact: true })
    const sat = page.getByRole('slider', { name: 'Saturation', exact: true })
    await light.focus()
    await page.keyboard.press('End')
    await sat.focus()
    await page.keyboard.press('Home')
    expect(await ramp(page)).not.toEqual(BLUE_EVEN_11)

    await page.getByRole('button', { name: 'Reset lightness' }).click()
    await expect(sliderValue(page, 'Lightness')).toHaveText('0')
    await page.getByRole('button', { name: 'Reset saturation' }).click()
    await expect(sliderValue(page, 'Saturation')).toHaveText('100%')
    expect(await ramp(page)).toEqual(BLUE_EVEN_11)
    await expect(page.getByRole('button', { name: /^Reset / })).toHaveCount(0)
  })

  test('the sliders shape every scale, and leave the source colours as they were', async ({ page }) => {
    await openTint(page, 'someone tinting two colours')
    await page.getByRole('button', { name: 'Add a colour' }).click()
    const field = tintHexField(page)
    const before = await field.inputValue()
    const secondBefore = await ramp(page)

    await page.getByRole('slider', { name: 'Saturation', exact: true }).focus()
    await page.keyboard.press('Home')
    const secondGrey = await ramp(page)
    for (const h of secondGrey.filter((_, i) => i !== 5)) expect(spread(h), `${h} is not neutral on scale 2`).toBeLessThanOrEqual(1)
    expect(secondGrey[5], 'step 500 of scale 2 stays its source').toBe(before.toUpperCase())
    expect(secondGrey).not.toEqual(secondBefore)

    await expect(field, 'a slider does not edit the source colour').toHaveValue(before)

    await page.getByRole('radio', { name: '#2563EB', exact: true }).click()
    expect(await ramp(page)).toEqual(GREY_11)
    await expect(field).toHaveValue('#2563EB')
  })
})

// ── 3: the Spacing switch ───────────────────────────────────────────────────
test.describe('the Perceived / Linear Spacing switch', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('Linear changes the steps between and keeps both ends; Linear sits lighter', async ({ page }) => {
    await openTint(page, 'someone comparing the two spacings')
    const perceived = await ramp(page)
    expect(perceived).toEqual(BLUE_EVEN_11)

    await page.getByRole('radio', { name: 'Linear', exact: true }).click()
    expect(await checked(page, 'Linear')).toBe('true')
    expect(await checked(page, 'Perceived')).toBe('false')
    const linear = await ramp(page)

    expect(linear[0], 'the first step is the same').toBe(perceived[0])
    expect(linear.at(-1), 'the last step is the same').toBe(perceived.at(-1))
    expect(linear[5], 'the source colour is the same in both').toBe(perceived[5])
    for (const i of [1, 2, 3, 4, 6, 7, 8, 9]) {
      expect(linear[i], `step ${i} should differ`).not.toBe(perceived[i])
      expect(luminance(linear[i]), `step ${i} should sit lighter in Linear`).toBeGreaterThan(luminance(perceived[i]))
    }

    // Linear is spaced evenly in light on each side of the source: luminance steps
    // down by about the same amount each time, where Perceived does not.
    const drops = (list) => list.slice(1).map((h, i) => luminance(list[i]) - luminance(h))
    const lin = drops(linear)
    const per = drops(perceived)
    const spreadOf = (d) => Math.max(...d) - Math.min(...d)
    for (const [side, from, to] of [['above', 0, 5], ['below', 5, 10]]) {
      expect(spreadOf(lin.slice(from, to)), `Linear steps ${side} the source are not evenly spaced in light`).toBeLessThan(0.02)
      expect(spreadOf(per.slice(from, to)), `Perceived steps ${side} the source should be spaced unevenly in light`).toBeGreaterThan(0.02)
    }

    // And back.
    await page.getByRole('radio', { name: 'Perceived', exact: true }).click()
    expect(await ramp(page)).toEqual(perceived)
  })

  test('the switch works with the other controls: curve, step count and lightness', async ({ page }) => {
    await openTint(page, 'someone combining the controls')
    await page.getByRole('radio', { name: 'Linear', exact: true }).click()
    await page.getByRole('radio', { name: '9', exact: true }).click()
    await expect(page.locator('.tn-scale .tn-c')).toHaveCount(9)
    const linear9 = await ramp(page)
    await page.getByRole('radio', { name: 'Perceived', exact: true }).click()
    const perceived9 = await ramp(page)
    expect(linear9[0]).toBe(perceived9[0])
    expect(linear9.at(-1)).toBe(perceived9.at(-1))
    expect(linear9[5], 'the source colour is the same in both').toBe(perceived9[5])
    expect(linear9.every((h, i) => [0, 5, 8].includes(i) || h !== perceived9[i])).toBe(true)

    await page.getByRole('radio', { name: 'Linear', exact: true }).click()
    await page.getByRole('slider', { name: 'Lightness', exact: true }).focus()
    await page.keyboard.press('End')
    const lighter = await ramp(page)
    expect(lighter[0]).toBe(linear9[0])
    expect(lighter.at(-1)).toBe(linear9.at(-1))
    expect(luminance(lighter[4])).toBeGreaterThan(luminance(linear9[4]))
  })
})

// ── 4: the figures on the steps ─────────────────────────────────────────────
// The better pole's ratio and grade sit in .tn-use, the other in .tn-lo.
const SHORT = { 'Passes AAA': 'AAA', 'Passes AA': 'AA', 'Large text only': 'Large only', Fails: 'Fails' }
const wanted = (hex) => {
  const rows = ['white', 'black'].map((pole) => ({ pole: pole === 'white' ? 'White' : 'Black', ratio: ratioOn(hex, pole) })).sort((a, b) => b.ratio - a.ratio)
  return rows.map((r) => ({ ...r, figure: shown(r.ratio), grade: gradeWord(r.ratio) }))
}
async function figuresAgree(page) {
  const hexes = await ramp(page)
  for (const [i, hex] of hexes.entries()) {
    const cell = tintCells(page).nth(i)
    const [best, other] = wanted(hex)
    const step = await cell.getAttribute('data-step')
    await expect(cell.locator('.tn-use .tn-who'), step).toHaveText(`${best.pole} text`)
    await expect(cell.locator('.tn-use strong'), step).toHaveText(best.figure.slice(0, -2))
    await expect(cell.locator('.tn-use em'), step).toHaveText(SHORT[best.grade])
    await expect(cell.locator('.tn-use svg'), step).toBeVisible()
    await expect(cell.locator('.tn-lo'), step).toHaveText(`${other.pole} ${other.figure.slice(0, -2)} ${SHORT[other.grade]}`)
    // Read aloud, the step says the same two rows. Your own step is named by its field.
    if (!(await cell.evaluate((el) => el.classList.contains('tn-yours')))) {
      await expect(cell.getByRole('button', { name: `Copy ${step}, ${hex}. ${best.pole} text ${best.figure}, ${best.grade}. ${other.pole} text ${other.figure}, ${other.grade}. Lightness` })).toHaveCount(1)
    }
    // The words are drawn in whichever of black or white reads better on the step.
    const ink = await cell.locator('.tn-use strong').evaluate((el) => getComputedStyle(el).color.match(/\d+/g).slice(0, 3).map(Number))
    expect(ink.reduce((a, b) => a + b) > 384 ? 'White' : 'Black', `step ${step} ink`).toBe(best.pole)
  }
}

for (const theme of ['light', 'dark']) {
  test(`every step's ratios, grades and ink agree with WCAG, and follow a slider (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('vs-t', t), theme)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openTint(page, `someone reading contrast off the scale in ${theme}`)
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await figuresAgree(page)
    await page.getByRole('slider', { name: 'Lightness', exact: true }).focus()
    await page.keyboard.press('End')
    expect(await ramp(page)).toEqual(LIGHTER_50)
    await figuresAgree(page)
  })
}

test('the Spacing group says what the choice means', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openTint(page, 'someone wondering what Spacing does')
  const note = page.locator('.tn-g').filter({ has: page.getByRole('radiogroup', { name: 'Spacing' }) }).locator('small')
  await expect(note).toHaveText('even to the eye')
  await expect(note).toBeInViewport({ ratio: 1 })
  await tintOption(page, 'Spacing', 'Linear').click()
  await expect(note).toHaveText('even in light')
})

// ── 5: a phone ──────────────────────────────────────────────────────────────
test.describe('the step sheet on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('a tap opens both rows without copying; Copy copies; Close returns to the step', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    watch(page, 'someone on a phone checking one step')
    await go(page, '/create/tint')
    await page.evaluate(() => navigator.clipboard.writeText('untouched'))
    const step = page.getByRole('button', { name: /^Step 200, / })
    await step.tap()
    const sheet = page.locator('.tn .tf-panel')
    const hex = BLUE_EVEN_11[2]
    const rows = sheet.locator('dl > div')
    await expect(rows).toHaveCount(2)
    for (const [i, row] of wanted(hex).entries()) {
      await expect(rows.nth(i)).toContainText(`${row.pole} text`)
      await expect(rows.nth(i)).toContainText(row.figure)
      await expect(rows.nth(i)).toContainText(SHORT[row.grade])
    }
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('untouched')
    const copy = sheet.getByRole('button', { name: `Copy ${hex}` })
    for (const target of [copy, sheet.getByRole('button', { name: 'Put yours here' }), sheet.getByRole('button', { name: 'Close' })]) {
      const box = await target.boundingBox()
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(43.5)
    }
    await copy.tap()
    await expect(sheet.getByRole('button', { name: 'Copied' })).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(hex)
    await sheet.getByRole('button', { name: 'Close' }).tap()
    await expect(sheet).toHaveCount(0)
    await expect(step).toBeFocused()
  })

  test('the controls are 44px targets', async ({ page }) => {
    await openTint(page, 'someone using Tint with a thumb')
    const targets = page.locator('.tn-adj input[type="range"], .tn-adj [role="radio"]')
    await expect(targets).toHaveCount(2 + 3 + 3 + 2)
    for (const target of await targets.all()) {
      const box = await target.boundingBox()
      expect(box.height, await target.evaluate((el) => el.textContent || el.id)).toBeGreaterThanOrEqual(43.5)
    }
    await closeTintControls(page)
    for (const target of [page.locator('#tn-adjust'), tintHexField(page), page.getByRole('button', { name: 'Pick your colour' })]) {
      const box = await target.boundingBox()
      expect(box.height).toBeGreaterThanOrEqual(43.5)
    }
  })
})

test('What AA and AAA mean is in More', async ({ page }) => {
  watch(page, 'someone who does not know the grades')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/tint')
  await page.getByRole('button', { name: 'More', exact: true }).click()
  await page.getByRole('menuitem', { name: 'What AA and AAA mean' }).click()
  const panel = page.getByRole('dialog', { name: 'What AA and AAA mean' })
  await expect(panel).toContainText('4.5')
  await expect(panel).toContainText('AAA')
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
})
