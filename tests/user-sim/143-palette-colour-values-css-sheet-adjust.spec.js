// Palette Builder polish, walked as a person walks it:
//
//   1. A colour's "..." menu has "Values": the panel shows six notations, each a
//      button that puts exactly that text on the clipboard.
//   2. On a phone Save or share has "Show CSS", which opens a bottom-sheet dialog
//      (focus inside, Escape and a tap on the backdrop close it). From tablet
//      width Save or share copies the CSS ("Copy CSS variables"). The Adjust bar
//      carries no CSS button.
//   3. The four Adjust all sliders are one size at every width, all four show on a
//      phone, and a focused one shows a ring round its thumb.
//
// The colours are fixed by the URL, so every expected string is a hand-worked
// literal (see tests/unit/colour-formats.test.js for the working).
//
// MUTATIONS (each verified red by hand, then restored):
//   · colourFormats.js: print HSB's lightness as its saturation  -> 1 and 2 red.
//   · PaletteBuilder.jsx: drop useModalDialog from PaletteCssSheet  -> the focus
//     and Escape cases go red.
//   · palette-new.css: drop the `.pal-sliders` grid  -> the equal-width cases go red.
//   · palette-new.css: drop the thumb's focus outline  -> the ring case goes red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { editPanel, openAdjustAll } from './palette-helpers.js'

const BOARD = '/create/palette?c=14224A,249EAF,F2C14E,2563EB,C0392B'

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

/** A context at an exact width (touch metrics on a phone), clipboard allowed, on the fixed board. */
async function at(browser, width, height = 900) {
  const ctx = await browser.newContext(width < 700
    ? { viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: IOS_UA }
    : { viewport: { width, height } })
  await ctx.addInitScript(() => { try { localStorage.setItem('vs-t', 'light') } catch { /* private mode */ } })
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
  const page = await ctx.newPage()
  watch(page, `palette visitor at ${width}px`)
  await go(page, BOARD)
  await expect(page.locator('.pal-col')).toHaveCount(5)
  return { ctx, page }
}

const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText())

/** Open swatch `i`'s "..." menu from the keyboard and choose "Values". */
async function openColourValues(page, i) {
  await page.locator('.pal-col').nth(i).locator('[data-pal="more"]').focus()
  await page.keyboard.press('Enter')
  const menu = page.locator('.pal-menu--colour')
  await expect(menu).toBeVisible()
  await menu.getByRole('menuitem', { name: 'Values', exact: true }).click()
  const panel = editPanel(page)
  await expect(panel).toBeVisible()
  return panel
}

// swatch 3 and swatch 0 of BOARD. OKLCH is checked by its lightness only, plus
// that the copy button hands over what the row shows; its chroma and hue are
// pinned (to the true values) in tests/unit/colour-formats.test.js.
const SWATCH_3 = {
  hex: '#2563EB',
  rows: [
    ['HEX', '#2563EB'],
    ['RGB', 'rgb(37, 99, 235)'],
    ['HSL', 'hsl(221, 83%, 53%)'],
    ['HSB', 'hsb(221, 84%, 92%)'],
    ['CMYK', 'cmyk(84%, 58%, 0%, 8%)'],
    ['OKLCH', /^oklch\(54\.6% \d(\.\d+)? \d+(\.\d)?\)$/],
  ],
}
const SWATCH_0 = {
  hex: '#14224A',
  rows: [
    ['HEX', '#14224A'],
    ['RGB', 'rgb(20, 34, 74)'],
    ['HSL', 'hsl(224, 57%, 18%)'],
    ['HSB', 'hsb(224, 73%, 29%)'],
    ['CMYK', 'cmyk(73%, 54%, 0%, 71%)'],
    ['OKLCH', /^oklch\(26\.5% \d(\.\d+)? \d+(\.\d)?\)$/],
  ],
}

test.describe('swatch "..." menu: Colour values', () => {
  for (const [index, swatch] of [[3, SWATCH_3], [0, SWATCH_0]]) {
    test(`swatch ${index + 1} (${swatch.hex}) lists six notations, each as the hand-worked value`, async ({ browser }) => {
      const { ctx, page } = await at(browser, 1440)
      const panel = await openColourValues(page, index)
      await expect(panel.getByRole('textbox', { name: /^Hex value of / })).toHaveValue(swatch.hex)

      const rows = panel.locator('.pal-vals button')
      await expect(rows, 'six notations').toHaveCount(6)
      const shown = await rows.evaluateAll((els) => els.map((r) => [
        r.querySelector('span').textContent.trim(),
        r.querySelector('code').textContent.trim(),
      ]))
      expect(shown.map(([k]) => k), 'labels, in order').toEqual(swatch.rows.map(([k]) => k))
      shown.forEach(([k, v], n) => {
        const want = swatch.rows[n][1]
        if (want instanceof RegExp) expect(v, k).toMatch(want)
        else expect(v, k).toBe(want)
      })
      await ctx.close()
    })
  }

  test('each copy button puts that row\'s text on the clipboard', async ({ browser }) => {
    const { ctx, page } = await at(browser, 1440)
    const panel = await openColourValues(page, 3)
    const rows = panel.locator('.pal-vals button')
    await expect(rows).toHaveCount(6)

    // The clipboard is reset before each press, so a button that copies nothing
    // cannot pass on the previous button's text.
    for (let n = 0; n < 6; n += 1) {
      const row = rows.nth(n)
      const [label, text] = [
        (await row.locator('span').first().textContent()).trim(),
        (await row.locator('code').textContent()).trim(),
      ]
      await page.evaluate(() => navigator.clipboard.writeText('nothing copied yet'))
      await expect(row).toHaveAccessibleName(`Copy ${label}, ${text}`)
      await row.click()
      await expect.poll(() => clipboard(page), { message: `${label} copy button` }).toBe(text)
      // And for the five that are not OKLCH, the hand-worked literal itself.
      if (label !== 'OKLCH') expect(text).toBe(SWATCH_3.rows[n][1])
    }
    await ctx.close()
  })

  test('Done closes the panel and a second swatch opens its own values', async ({ browser }) => {
    const { ctx, page } = await at(browser, 1440)
    const first = await openColourValues(page, 3)
    await first.getByRole('button', { name: 'Done, back to all colours' }).click()
    await expect(editPanel(page)).toHaveCount(0)

    const second = await openColourValues(page, 0)
    await expect(second.getByRole('button', { name: 'Copy HEX, #14224A' })).toBeVisible()
    await expect(second, 'only one panel at a time').toHaveCount(1)
    await ctx.close()
  })
})

test.describe('Palette CSS', () => {
  /** Open Save or share and choose "Show CSS" (phone only). */
  async function showCss(page) {
    await page.getByRole('button', { name: 'Save or share' }).click()
    await page.getByRole('button', { name: 'Show CSS', exact: true }).click()
    return page.getByRole('dialog', { name: 'CSS', exact: true })
  }

  test('Adjust all has no CSS button at any width', async ({ browser }) => {
    for (const width of [390, 1440]) {
      const { ctx, page } = await at(browser, width, 844)
      await expect((await openAdjustAll(page)).getByText(/CSS/), `${width}px`).toHaveCount(0)
      await ctx.close()
    }
  })

  test('on a phone Save or share has Show CSS, which opens a dialog with focus inside, and Escape closes it', async ({ browser }) => {
    const { ctx, page } = await at(browser, 390, 844)
    await expect(page.getByRole('dialog', { name: 'CSS', exact: true }), 'closed to begin with').toHaveCount(0)
    const sheet = await showCss(page)
    await expect(sheet).toBeVisible()
    await expect(sheet).toHaveAttribute('aria-modal', 'true')
    await expect.poll(() => sheet.evaluate((el) => el.contains(document.activeElement)), { message: 'focus is inside the dialog' }).toBe(true)

    // Tab never walks out into the board behind it.
    for (let n = 0; n < 8; n += 1) {
      await page.keyboard.press('Tab')
      expect(await sheet.evaluate((el) => el.contains(document.activeElement)), `Tab ${n + 1} stays inside`).toBe(true)
    }

    // CSS is a step of the panel: Escape goes back to the first step, then closes.
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(page.locator('.sav')).toHaveAttribute('aria-label', 'Save or share')
    await page.keyboard.press('Escape')
    await expect(page.locator('.sav')).toHaveCount(0)
    await expect.poll(() => page.evaluate(() => document.activeElement?.tagName), { message: 'focus is handed back to the page, not dropped' }).not.toBe('BODY')
    await ctx.close()
  })

  test('a tap on the backdrop closes it and a tap inside does not', async ({ browser }) => {
    const { ctx, page } = await at(browser, 390, 844)
    const sheet = await showCss(page)
    await expect(sheet).toBeVisible()

    // The sheet is a bottom sheet: there is backdrop left above it to tap.
    // Measure once the slide-up has finished, or the box is still off-screen.
    await sheet.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
    const box = await sheet.boundingBox()
    expect(box.y, 'backdrop is showing above the sheet, a full tap target of it').toBeGreaterThanOrEqual(44)
    expect(Math.round(box.y + box.height), 'the sheet sits on the bottom edge').toBeGreaterThanOrEqual(840)

    await sheet.locator('h2').click()
    await expect(sheet, 'a tap inside the sheet leaves it open').toBeVisible()

    await page.mouse.click(195, Math.round(box.y / 2))
    await expect(sheet).toHaveCount(0)
    await ctx.close()
  })

  test('the sheet shows the palette CSS and its Copy CSS button copies exactly that, and says so', async ({ browser }) => {
    const { ctx, page } = await at(browser, 390, 844)
    const sheet = await showCss(page)
    await expect(sheet).toBeVisible()
    const shown = await sheet.locator('.sav-code').innerText()
    expect(shown, 'the sheet carries CSS custom properties').toMatch(/--[a-z0-9-]+\s*:\s*#[0-9A-Fa-f]{6}/)
    // All five swatches are in it, by their hex.
    for (const hex of ['14224A', '249EAF', 'F2C14E', '2563EB', 'C0392B']) expect(shown.toUpperCase(), `#${hex}`).toContain(hex)

    await page.evaluate(() => navigator.clipboard.writeText('nothing copied yet'))
    await sheet.getByRole('button', { name: 'Copy CSS' }).click()
    await expect.poll(() => clipboard(page), { message: 'the clipboard holds the CSS' }).toMatch(/--[a-z0-9-]+\s*:\s*#[0-9A-Fa-f]{6}/)
    const copied = await clipboard(page)
    expect(copied.replace(/\s+/g, ' ').trim()).toBe(shown.replace(/\s+/g, ' ').trim())
    await expect(sheet.getByRole('button', { name: 'CSS copied' })).toBeVisible()
    await ctx.close()
  })

  test('from tablet width up Save or share copies the CSS straight away, without opening it', async ({ browser }) => {
    const { ctx, page } = await at(browser, 1440)
    await page.getByRole('button', { name: 'Save or share' }).click()
    await page.evaluate(() => navigator.clipboard.writeText('nothing copied yet'))
    await page.locator('.sav').getByRole('button', { name: 'Copy CSS', exact: true }).click()
    await expect.poll(() => clipboard(page)).toMatch(/--[a-z0-9-]+\s*:\s*#[0-9A-Fa-f]{6}/)
    await expect(page.getByRole('dialog', { name: 'CSS', exact: true })).toHaveCount(0)
    await ctx.close()
  })
})

test.describe('Adjust all', () => {
  for (const [width, height] of [[1440, 900], [820, 1180], [390, 664]]) {
    test(`${width}x${height}: four sliders of one width, each with its name and value, all on screen`, async ({ page }) => {
      watch(page, 'designer comparing the four Adjust all sliders')
      await page.setViewportSize({ width, height })
      await go(page, BOARD)
      const panel = await openAdjustAll(page)
      const boxes = []
      for (const name of ['Hue', 'Saturation', 'Lightness', 'Temperature']) {
        const slider = panel.getByRole('slider', { name: `${name}, every colour` })
        await expect(slider).toBeInViewport({ ratio: 1 })
        await expect(panel.getByText(name, { exact: true })).toBeInViewport({ ratio: 1 })
        boxes.push(await slider.boundingBox())
      }
      const widths = boxes.map((b) => b.width)
      for (const w of widths) expect(w, 'a usable length').toBeGreaterThanOrEqual(90)
      expect(Math.max(...widths) - Math.min(...widths), widths.map((w) => w.toFixed(1)).join(' / ')).toBeLessThanOrEqual(1)
    })
  }

  test('moving one marks Adjust all on a phone, so a change is not forgotten', async ({ page }) => {
    watch(page, 'designer on a phone')
    await page.setViewportSize({ width: 390, height: 664 })
    await go(page, BOARD)
    const button = page.getByRole('button', { name: 'Adjust all', exact: true })
    await expect(button).not.toHaveAttribute('data-dot', 'true')
    const panel = await openAdjustAll(page)
    await panel.getByRole('slider', { name: 'Hue, every colour' }).focus()
    await page.keyboard.press('ArrowRight')
    await expect(panel.getByRole('button', { name: 'Reset', exact: true })).toBeVisible()
    await panel.getByRole('button', { name: 'Done, close Adjust all' }).click()
    await expect(button).toHaveAttribute('data-dot', 'true')
  })

  test('a focused slider shows a ring round its thumb', async ({ page }) => {
    watch(page, 'keyboard user on an Adjust all slider')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, BOARD)
    const range = page.getByRole('slider', { name: 'Hue, every colour' })
    const b = await range.boundingBox()
    // Hue starts in the middle of its range, so the thumb is there.
    const clip = { x: b.x + b.width / 2 - 24, y: b.y + b.height / 2 - 24, width: 48, height: 48 }
    const rest = await page.screenshot({ clip })
    // The last tint before the panel; one more Tab lands on Hue.
    await page.locator('.pal-ramp').last().focus()
    for (let i = 0; i < 3 && !(await range.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab')
    await expect(range).toBeFocused()
    expect(Buffer.compare(rest, await page.screenshot({ clip })), 'focus draws nothing').not.toBe(0)
  })
})
