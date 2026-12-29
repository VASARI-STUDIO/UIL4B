import { test, expect } from './base.js'
import { go, signIn, closeGradientControls } from './helpers.js'
import { openGeometry } from './gradient-controls.js'
import { newProjectField, savePanel } from './save-panel.js'

const route = '/create/gradient?gs=FFDEA3-0_DD749B-40_7249A0-73_242A54-100&gt=linear&ga=128&src=link'
// A mesh point is its handle on the picture; its numbers are fields in the panel (the Shape sheet on a phone).
const handle = (page, n) => page.getByRole('slider', { name: new RegExp('^Point ' + n + ', #') })
const field = (page, caption, n = 1) => page.getByRole('textbox', { name: `${caption}, point ${n}`, exact: true })

// On a phone the code is behind More.
async function showCss(page) {
  const code = page.getByLabel('CSS code')
  if (await code.isVisible()) return code
  await page.locator('.grd-pbar').getByRole('button', { name: 'More', exact: true }).click()
  await page.getByRole('menuitem', { name: 'See the code' }).click()
  await expect(code).toBeVisible()
  return code
}

test('Mesh geometry survives edits, undo, reload and a shared link', async ({ page, browser }, info) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await go(page, route)
  await page.getByRole('group', { name: 'Gradient type' }).getByRole('button', { name: 'Mesh' }).click()
  const across = field(page, 'Across')
  const spread = field(page, 'Spread')
  const original = await across.inputValue()
  // Drag the first point across the picture.
  const stage = await page.locator('.grd-stage').boundingBox()
  await handle(page, 1).hover()
  await page.mouse.down()
  await page.mouse.move(stage.x + stage.width * .58, stage.y + stage.height * .69, { steps: 8 })
  await page.mouse.up()
  await expect(across).toHaveValue('58%')
  await page.keyboard.press('Control+z')
  await expect(across).toHaveValue(original)
  await page.keyboard.press('Control+y')
  await expect(across).toHaveValue('58%')
  await page.getByRole('slider', { name: 'Spread, point 1' }).press('ArrowLeft')
  await expect(spread).toHaveValue('99%')
  await expect(page.getByRole('tab', { name: 'CSS' })).toHaveAttribute('aria-selected', 'true')
  await page.reload()
  await expect(spread).toHaveValue('99%')
  await expect(across).toHaveValue('58%')
  await page.getByRole('button', { name: 'Save or share' }).click()
  await savePanel(page).getByRole('button', { name: 'Copy link', exact: true }).click()
  await expect(savePanel(page).getByRole('button', { name: 'Link copied' })).toBeVisible()
  const link = await page.evaluate(() => navigator.clipboard.readText())
  expect(new URL(link).searchParams.get('gt')).toBe('mesh')
  expect(JSON.parse(new URL(link).searchParams.get('sp'))[0].size).toBe(99)
  const fresh = await browser.newContext({ viewport: { width: 390, height: 844 } })
  try {
    const phone = await fresh.newPage()
    await phone.goto(link)
    await expect(phone.getByRole('button', { name: 'Shape, Mesh', exact: true })).toBeVisible()
    // The point's numbers are in the Shape sheet on a phone.
    await openGeometry(phone)
    await expect(field(phone, 'Across')).toHaveValue('58%')
    await expect(field(phone, 'Spread')).toHaveValue('99%')
    expect(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await phone.screenshot({ path: info.outputPath('mesh-phone.png') })
  } finally { await fresh.close() }
  await page.screenshot({ path: info.outputPath('mesh-desktop.png') })
})

test('saving a named project keeps its authored mesh geometry', async ({ page }) => {
  await signIn(page, { plan: 'free' })
  await go(page, route + '&st=mesh')
  await handle(page, 2).focus()
  await page.getByRole('slider', { name: 'Spread, point 2' }).press('ArrowRight')
  await expect(field(page, 'Spread', 2)).toHaveValue('101%')
  await page.getByRole('button', { name: 'Save or share' }).click()
  await (await newProjectField(page)).fill('Night field')
  await savePanel(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(savePanel(page).getByRole('button', { name: 'Saved to Night field', exact: true })).toBeVisible()
  const artwork = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('vs-projects'))).flat()[0].design.gradient.artwork)
  expect(await page.getByRole('group', { name: 'Gradient type' }).getByRole('button', { name: 'Mesh' }).getAttribute('aria-pressed')).toBe('true')
  expect(artwork.mesh[1]).toEqual({ x: 88, y: 96, size: 101 })
})

test('a designer adds and recolours a mesh point from its inspector', async ({ page }) => {
  await go(page, route + '&st=mesh')
  const panel = page.getByRole('complementary', { name: 'Gradient controls' })
  const rows = panel.locator('.grd-st')
  await expect(rows).toHaveCount(4)
  await panel.getByRole('button', { name: 'Add a stop' }).click()
  await expect(rows).toHaveCount(5)
  await expect(page.getByRole('slider', { name: /^Point \d, #/ })).toHaveCount(5)
  await panel.getByRole('button', { name: 'Pick stop 2 colour' }).click()
  const value = panel.getByRole('textbox', { name: 'Colour value' })
  await value.fill('#208381')
  await value.press('Enter')
  await panel.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(page.getByLabel('CSS code')).toContainText('#208381')
})


for (const width of [390, 1440]) {
  test(`authored mesh reaches the hero, social card, app icon and spec card at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await go(page, route.replace('gt=linear', 'gt=mesh'))
    // Loading a mesh must not open the Preview dialog on its own.
    await expect(page.getByRole('dialog', { name: 'Gradient preview' })).toHaveCount(0)
    const trigger = page.getByRole('button', { name: 'Fill style: Plain' })
    await trigger.click()
    const picker = page.getByRole('group', { name: 'Fill style', exact: true })
    await expect(picker.getByRole('button', { name: 'Fresnel lens' })).toBeVisible()
    await expect(picker.getByRole('button', { name: /^(Mesh|Orb)$/ })).toHaveCount(0)
    if (width < 768) await closeGradientControls(page)
    else await picker.getByRole('button', { name: 'Done' }).click()
    await expect(picker).toHaveCount(0)
    await expect(page.getByRole('dialog', { name: 'Gradient preview' }), 'a mesh gradient does not open the Preview on its own').toHaveCount(0)
    for (const [name, surface] of [['Hero', '.gp-hero'], ['Social card', '.gp-social'], ['App icon', '.gp-ic'], ['Spec card', '.gp-bar']]) {
      // The point's numbers are in the Shape sheet on a phone; Preview is behind it, so the sheet closes before the Preview press.
      await openGeometry(page)
      const position = field(page, 'Across')
      const before = await position.inputValue()
      await position.press('ArrowUp')
      await expect(position).not.toHaveValue(before)
      const x = parseInt(await position.inputValue(), 10)
      const paint = await page.locator('.grd-stage > .grd-canvas').evaluate(el => getComputedStyle(el).backgroundImage)
      await closeGradientControls(page)
      await page.getByRole('button', { name: 'Preview', exact: true }).click()
      const dialog = page.getByRole('dialog', { name: 'Gradient preview' })
      await expect(dialog).toBeVisible()
      const tab = dialog.getByRole('tab', { name: new RegExp('^' + name) })
      if (await tab.count()) await tab.click()
      else {
        // On a phone the scenes sit behind the picker sheet.
        await dialog.locator('.ps-pick').click()
        await dialog.getByRole('dialog', { name: 'Previews' }).getByRole('tab', { name: new RegExp('^' + name) }).click()
      }
      await expect(dialog.locator(surface).first()).toHaveCSS('background-image', new RegExp('at ' + x + '% 14%'))
      await expect(dialog.locator(surface).first()).toHaveCSS('background-image', paint)
      await dialog.getByRole('button', { name: 'Close preview' }).first().click()
      await expect(dialog).toHaveCount(0)
      await expect(await showCss(page)).toContainText('at ' + x + '% 14%')
      await closeGradientControls(page)
    }
  })
}

test('the workbench keeps random settings and finish strength within keyboard reach', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, route)
  const random = page.getByRole('button', { name: 'Random settings', exact: true })
  const tray = page.getByRole('group', { name: 'Random settings', exact: true })
  await expect(tray).toHaveCount(0)
  await random.click()
  await expect(tray).toBeVisible()
  await tray.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(random).toBeFocused()
  await page.getByRole('button', { name: 'Fill style: Plain' }).click()
  await page.getByRole('button', { name: 'Fresnel lens' }).click()
  const strength = page.getByRole('slider', { name: 'Fill style strength' })
  await strength.press('Home')
  await strength.press('ArrowRight')
  await expect(strength).toHaveValue('1')
  const mix = page.locator('.grd-stage .grd-finish-mix')
  await expect(mix).toHaveCSS('opacity', '0.99')
  await page.reload()
  await expect(mix).toHaveCSS('opacity', '0.99')
})
