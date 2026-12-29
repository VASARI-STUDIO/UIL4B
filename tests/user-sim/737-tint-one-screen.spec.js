// /create/tint on one screen: the scale, your colour and the bottom bar are all in
// view without scrolling the page, and the things a person does to the scale work.
import { test, expect } from './base.js'
import { go, watch, tintCells, tintRamp, tintYours, tintHexField, tintStepButton, tintOption } from './helpers.js'

const open = async (page, width, height) => {
  watch(page, `someone using Tint at ${width}x${height}`)
  await page.setViewportSize({ width, height })
  await go(page, '/create/tint')
  await expect(tintCells(page)).toHaveCount(11)
}
const pageOverflow = (page) => page.evaluate(() => ({
  down: document.documentElement.scrollHeight - innerHeight,
  across: document.documentElement.scrollWidth - innerWidth,
}))
const whole = async (locator, what) => {
  await expect(locator, what).toBeVisible()
  await expect(locator, what).toBeInViewport({ ratio: 1 })
}
const contrastOfYours = (page) => tintYours(page).locator(page.viewportSize().width < 768 ? '.tn-r2' : '.tn-use strong')

for (const [width, height] of [[390, 600], [390, 664], [768, 600], [768, 1024], [1440, 600], [1440, 900]]) {
  test(`${width}x${height}: no page scroll, and your colour, its contrast and the controls are in view`, async ({ page }) => {
    await open(page, width, height)
    const over = await pageOverflow(page)
    expect(over.down).toBeLessThanOrEqual(0)
    expect(over.across).toBeLessThanOrEqual(0)
    await whole(tintHexField(page), 'your hex')
    await whole(contrastOfYours(page), 'its contrast')
    if (width < 768) await whole(page.locator('#tn-adjust'), 'Adjust')
    else await whole(page.getByRole('slider', { name: 'Lightness' }), 'the controls')
    await whole(page.getByRole('button', { name: 'Copy or save' }), 'Copy or save')
  })
}

for (const [width, height] of [[390, 664], [1440, 900]]) {
  test(`${width}x${height}: choosing another step leaves focus on the step chooser`, async ({ page }) => {
    await open(page, width, height)
    await tintStepButton(page).click()
    await page.getByRole('listbox').getByRole('option', { name: '300', exact: true }).click()
    await expect(page.getByRole('listbox')).toBeHidden()
    await expect(tintYours(page)).toHaveAttribute('data-step', '300')
    await expect(page.locator('#tn-pickstep')).toBeFocused()
  })
}

test('typing changes your step, and a wrong hex says so and leaves the scale alone', async ({ page }) => {
  await open(page, 1440, 900)
  const field = tintHexField(page)
  await field.fill('36F')
  await expect.poll(async () => (await tintRamp(page))[5]).toBe('#3366FF')
  const ramp = await tintRamp(page)
  await field.fill('zz9')
  await expect(page.getByRole('alert').filter({ hasText: 'Use a code like #3366FF or 36F.' })).toBeVisible()
  expect(await tintRamp(page)).toEqual(ramp)
  await field.blur()
  await expect(field).toHaveValue('#3366FF')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('Put yours here moves your colour to that step', async ({ page }) => {
  await open(page, 1440, 900)
  const mine = await tintHexField(page).inputValue()
  const put = page.getByRole('button', { name: 'Put your colour at 300' })
  await put.focus()
  await page.keyboard.press('Enter')
  await expect(tintYours(page)).toHaveAttribute('data-step', '300')
  expect((await tintRamp(page))[3]).toBe(mine)
})

for (const [hex, side, step] of [['#FFFFFF', 'light', '50'], ['#000000', 'dark', '950']]) {
  test(`a colour too ${side} for step 500 offers Move it to ${step}`, async ({ page }) => {
    await open(page, 390, 664)
    await tintHexField(page).fill(hex)
    await expect(page.getByText(`Too ${side} for step 500.`)).toBeVisible()
    const move = page.getByRole('button', { name: `Move it to ${step}`, exact: true })
    await whole(move, 'the offer')
    await move.click()
    await expect(tintYours(page)).toHaveAttribute('data-step', step)
    await expect(page.getByText(`Too ${side} for step`)).toHaveCount(0)
  })
}

test('Undo puts a removed colour back in its place, on its step, and selected', async ({ page }) => {
  await open(page, 390, 664)
  const add = page.getByRole('button', { name: 'Add a colour' })
  await add.click()
  await add.click()
  const colours = page.getByRole('radiogroup', { name: 'Your colours' }).getByRole('radio')
  await expect(colours).toHaveCount(3)
  const names = () => colours.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))
  const order = await names()
  await colours.nth(1).click()
  await tintStepButton(page).click()
  await page.getByRole('option', { name: '300', exact: true }).click()
  await expect(tintYours(page)).toHaveAttribute('data-step', '300')
  await page.getByRole('button', { name: 'More', exact: true }).click()
  await page.getByRole('menuitem', { name: `Remove ${order[1]}` }).click()
  await expect(colours).toHaveCount(2)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(colours).toHaveCount(3)
  expect(await names()).toEqual(order)
  await expect(colours.nth(1)).toHaveAttribute('aria-checked', 'true')
  await expect(tintHexField(page)).toHaveValue(order[1])
  await expect(tintYours(page)).toHaveAttribute('data-step', '300')
})

test('the step sheet on a phone copies the step', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await open(page, 390, 600)
  const hex = (await tintRamp(page))[2]
  await page.getByRole('button', { name: /^Step 200, / }).click()
  await page.getByRole('button', { name: `Copy ${hex}` }).click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(hex)
})

for (const [width, height] of [[768, 1024], [1280, 900], [1440, 900]]) {
  test(`${width}: the picker leaves the scale uncovered and closes back to the pencil`, async ({ page }) => {
    await open(page, width, height)
    const pencil = page.getByRole('button', { name: 'Pick your colour' })
    await pencil.click()
    const picker = page.getByRole('dialog', { name: 'Pick your colour' })
    await expect(picker).toBeVisible()
    // How far the panel and the scale overlap sideways: nothing, once the scale has narrowed.
    await expect.poll(async () => {
      const [a, b] = [await picker.boundingBox(), await page.locator('.tn-scale').boundingBox()]
      return Math.round(Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
    }).toBeLessThanOrEqual(0)
    // Under the tool bar and inside the window.
    const p = await picker.boundingBox()
    const bar = await page.getByRole('group', { name: 'Tint actions' }).boundingBox()
    expect(p.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1)
    expect(p.y + p.height).toBeLessThanOrEqual(height)
    expect(p.x + p.width).toBeLessThanOrEqual(width)
    await picker.getByRole('button', { name: 'Close' }).click()
    await expect(picker).toHaveCount(0)
    await expect(pencil).toBeFocused()
  })
}

// The field has no text content, so it needs its own check that the code is not clipped.
for (const [width, height] of [[320, 600], [390, 664]]) {
  test(`${width}x${height}: your whole hex shows in its field`, async ({ page }) => {
    await open(page, width, height)
    await expect.poll(() => tintHexField(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  })
}

test('the settings survive a reload', async ({ page }) => {
  await open(page, 1440, 900)
  await tintHexField(page).fill('#7A1F3D')
  await tintOption(page, 'Curve', 'Soft ends').click()
  await tintOption(page, 'Spacing', 'Linear').click()
  await page.getByRole('slider', { name: 'Lightness' }).focus()
  await page.keyboard.press('ArrowRight')
  const ramp = await tintRamp(page)
  await page.reload()
  await expect.poll(() => tintRamp(page)).toEqual(ramp)
  await expect(tintOption(page, 'Curve', 'Soft ends')).toHaveAttribute('aria-checked', 'true')
  await expect(tintOption(page, 'Spacing', 'Linear')).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('slider', { name: 'Lightness' })).toHaveValue('1')
})

for (const [width, height] of [[320, 568], [390, 600]]) {
  test(`${width}x${height} at 200% text: nothing is cut and every button can be reached`, async ({ page }) => {
    await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '200%' }))
    await open(page, width, height)
    expect((await pageOverflow(page)).across).toBeLessThanOrEqual(0)
    // Text wider than its own box, anywhere on the tool.
    const cut = await page.locator('.tn').evaluate((root) => [...root.querySelectorAll('button, input, .tn-step, .tn-hexp, .tn-r2 span')]
      .filter((el) => el.checkVisibility() && !el.closest('.sr-only') && el.textContent.trim() && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1)
      .map((el) => `${el.className} "${el.textContent.trim()}" ${el.scrollWidth}>${el.clientWidth}`))
    expect(cut).toEqual([])
    for (const button of [page.getByRole('button', { name: 'Add a colour' }), page.getByRole('button', { name: 'More', exact: true }), page.locator('#tn-adjust'), page.getByRole('button', { name: 'Copy or save' })]) {
      await whole(button, 'a toolbar or bottom bar button')
    }
    for (const own of [tintHexField(page), page.getByRole('button', { name: 'Pick your colour' })]) {
      await own.scrollIntoViewIfNeeded()
      await whole(own, 'your own step')
    }
  })
}

for (const width of [320, 360, 390, 480, 640, 768, 900, 1024, 1280, 1440, 1920]) {
  test(`${width}px: the tool bar is one row, on screen, with More and Copy or save`, async ({ page }) => {
    await open(page, width, 900)
    const bar = page.getByRole('group', { name: 'Tint actions' })
    const row = await bar.evaluate((el) => {
      const kids = [...el.children].map((c) => c.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0)
      const mids = kids.map((r) => r.top + r.height / 2)
      return { spread: Math.max(...mids) - Math.min(...mids), right: Math.max(...kids.map((r) => r.right)), height: el.getBoundingClientRect().height }
    })
    expect(row.spread).toBeLessThanOrEqual(4)
    expect(row.right).toBeLessThanOrEqual(width)
    expect(row.height).toBeLessThan(72)
    await whole(bar.getByRole('link', { name: 'Back to all tools' }), 'the way back')
    await whole(bar.getByRole('button', { name: 'More', exact: true }), 'More')
    // On a phone Copy or save is in the bottom bar, and only there.
    const save = page.getByRole('button', { name: 'Copy or save' })
    await expect(save).toHaveCount(1)
    await whole(save, 'Copy or save')
    await expect(bar.getByRole('button', { name: 'Copy or save' })).toHaveCount(width < 768 ? 0 : 1)
  })
}

// Is the middle of the control what a finger would meet there?
const onTop = (locator) => locator.evaluate((el) => {
  const r = el.getBoundingClientRect()
  return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
})

for (const width of [390, 360]) {
  test.describe(`the phone bottom bar at ${width}`, () => {
    test.use({ viewport: { width, height: 780 }, hasTouch: true, isMobile: true })

    test('sits above the tab bar, is 44px tall, and a toast clears it', async ({ page }) => {
      await open(page, width, 780)
      const save = page.getByRole('button', { name: 'Copy or save' })
      const adjust = page.locator('#tn-adjust')
      const tabs = page.locator('.pnav-tabs')
      const top = (await tabs.boundingBox()).y
      for (const button of [adjust, save]) {
        const b = await button.boundingBox()
        expect(b.height).toBeGreaterThanOrEqual(44)
        expect(b.y + b.height).toBeLessThanOrEqual(top)
        expect(await onTop(button)).toBe(true)
      }
      await page.evaluate(() => window.dispatchEvent(new CustomEvent('uil4b:toast', { detail: { message: 'Copied to the clipboard', type: 'success' } })))
      const toast = page.locator('.toast.show')
      await expect(toast).toBeVisible()
      await expect.poll(async () => {
        const t = await toast.boundingBox()
        return Math.round(t.y + t.height - (await save.boundingBox()).y)
      }).toBeLessThanOrEqual(0)
    })

    test("the tab bar's Menu sheet covers it", async ({ page }) => {
      await open(page, width, 780)
      const save = page.getByRole('button', { name: 'Copy or save' })
      expect(await onTop(save)).toBe(true)
      await page.locator('.pnav-tabs').getByRole('button', { name: 'You', exact: true }).tap()
      await expect(page.locator('.pnav-sheet')).toBeVisible()
      await expect.poll(() => onTop(save)).toBe(false)
    })
  })
}

test('a copy the browser refuses is never called copied', async ({ page }) => {
  watch(page, 'designer whose browser blocks the clipboard')
  await page.addInitScript(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('blocked')) })
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/tint')
  await page.getByRole('button', { name: /^Copy 700/ }).click({ position: { x: 40, y: 40 } })
  await expect(page.getByText('Failed to copy')).toBeVisible()
  // Read once: the label lasts a second, so a check that waits would miss it.
  expect(await page.locator('.tn-scale').textContent()).not.toContain('Copied')
})

test('a wrong code at 320 by 600 keeps its field and message in view', async ({ page }) => {
  watch(page, 'someone on a small phone who mistypes a code')
  await page.setViewportSize({ width: 320, height: 600 })
  await go(page, '/create/tint')
  await expect(page.locator('#tn-hex')).toBeInViewport({ ratio: 1 })
  await page.locator('#tn-hex').fill('#12')
  await page.locator('#tn-hex').press('Enter')
  await expect(page.locator('.tn-say')).toBeVisible()
  await expect(page.locator('#tn-hex')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.tn-say')).toBeInViewport({ ratio: 1 })
})

for (const [width, height] of [[768, 1024], [1440, 900]]) {
  test(`${width}: the step list shows every step without scrolling`, async ({ page }) => {
    watch(page, `designer moving a colour at ${width}px`)
    await page.setViewportSize({ width, height })
    await go(page, '/create/tint')
    await page.locator('#tn-pickstep').click()
    const list = page.locator('#tn-pickstep-list')
    await expect(list.getByRole('option')).toHaveCount(11)
    expect(await list.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
  })
}

for (const [width, height] of [[320, 600], [390, 664]]) {
  test(`${width}: pressing your own step shows both contrast figures`, async ({ page }) => {
    await open(page, width, height)
    // Pressed on its contrast line, clear of the controls that sit in the tile.
    const line = await tintYours(page).locator('.tn-r2').boundingBox()
    await page.mouse.click(line.x + line.width / 2, line.y + line.height / 2)
    const details = page.locator('.tn-one')
    await expect(details).toContainText('White text')
    await expect(details).toContainText('Black text')
    await expect(details.getByRole('button', { name: 'Put yours here' })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page.locator('#tn-step-500')).toBeFocused()
  })
}

// A real press, not fill(): fill() works even when something lies over the field.
for (const [width, height] of [[320, 600], [360, 640], [389, 664], [390, 664], [768, 1024], [1440, 900]]) {
  test(`${width}: pressing your code lets you type a new one`, async ({ page }) => {
    await open(page, width, height)
    for (const steps of ['11', '13']) {
      if (steps === '13') {
        if (width < 768) await page.locator('#tn-adjust').click()
        await tintOption(page, 'Steps', '13').click()
        if (width < 768) await page.keyboard.press('Escape')
        await expect(tintCells(page)).toHaveCount(13)
      }
      await expect(tintHexField(page)).toBeInViewport({ ratio: 1 })
      const box = await tintHexField(page).boundingBox()
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      await expect(tintHexField(page)).toBeFocused()
      await expect(page.locator('.tn-one')).toHaveCount(0)
      await page.keyboard.press('Control+a')
      await page.keyboard.type(steps === '11' ? '#AA3300' : '#2563EB')
      await page.keyboard.press('Enter')
      await expect(tintYours(page)).toHaveAttribute('style', steps === '11' ? /#AA3300/i : /#2563EB/i)
    }
  })
}

test('your colour field is read out with both contrast figures', async ({ page }) => {
  await open(page, 1440, 900)
  await expect(tintHexField(page)).toHaveAccessibleDescription(/White text [\d.]+:1.*Black text [\d.]+:1/)
})

test('Reset, Move it, Remove and Undo leave the keyboard somewhere useful', async ({ page }) => {
  await open(page, 1440, 900)
  const press = async (button) => { await button.focus(); await page.keyboard.press('Enter') }
  await page.getByRole('slider', { name: 'Lightness' }).press('ArrowRight')
  await press(page.getByRole('button', { name: 'Reset lightness' }))
  await expect(page.getByRole('slider', { name: 'Lightness' })).toBeFocused()
  await tintHexField(page).fill('#FEFEFE')
  await press(page.getByRole('button', { name: 'Move it to 50' }))
  await expect(page.locator('#tn-pickstep')).toBeFocused()
  await page.getByRole('button', { name: 'Add a colour' }).click()
  await press(page.locator('.tn-stripmore').getByRole('button'))
  await press(page.getByRole('menuitem', { name: 'Remove this colour' }))
  await expect(page.locator('#tn-pickstep')).toBeFocused()
  await press(page.getByRole('button', { name: 'Undo' }))
  await expect(page.locator('#tn-pickstep')).toBeFocused()
})

test('320 at 200% text: the Copy or save menu keeps its words whole', async ({ page }) => {
  await open(page, 320, 600)
  // The page measures this line to learn that the phone has enlarged its text.
  await page.locator('.tn-probe').evaluate((el) => el.style.setProperty('font-size', '32px', 'important'))
  await expect(page.locator('.tn-large')).toBeVisible()
  await page.getByRole('button', { name: 'Copy or save' }).click()
  const names = page.getByRole('menu').locator('.v3m-l')
  await expect(names).toHaveCount(4)
  // The menu's own sizes are in px, so they are doubled here as a phone's text setting would.
  const cut = await names.evaluateAll((els) => {
    els.forEach((el) => el.style.setProperty('font-size', '34px', 'important'))
    return els.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent)
  })
  expect(cut).toEqual([])
})
