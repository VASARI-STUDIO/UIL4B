import { test, expect } from './base.js'
import { go, signIn, openGradientControls, closeGradientControls } from './helpers.js'

const route = '/create/gradient?gs=FFDEA3-0_DD749B-40_7249A0-73_242A54-100&gt=linear&ga=128&src=link'

test('Mesh geometry survives edits, undo, reload and a shared link', async ({ page, browser }, info) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await go(page, route)
  await page.getByRole('group', { name: 'Gradient type' }).getByRole('button', { name: 'Mesh' }).click()
  const editor = page.locator('.grd-art-editor')
  const slider = editor.getByRole('slider', { name: /horizontal$/ })
  const original = await slider.inputValue()
  const map = editor.locator('.grd-art-map')
  const box = await map.boundingBox()
  await map.click({ position: { x: box.width * .58, y: box.height * .69 } })
  await expect(slider).toHaveValue('58')
  await page.keyboard.press('Control+z')
  await expect(slider).toHaveValue(original)
  await page.keyboard.press('Control+y')
  await expect(slider).toHaveValue('58')
  await editor.getByRole('slider', { name: /spread$/ }).press('ArrowLeft')
  await expect(editor.getByRole('slider', { name: /spread$/ })).toHaveValue('99')
  await expect(page.getByRole('tab', { name: 'CSS' })).toHaveAttribute('aria-selected', 'true')
  await page.reload()
  await expect(editor.getByRole('slider', { name: /spread$/ })).toHaveValue('99')
  await expect(slider).toHaveValue('58')
  await page.getByRole('button', { name: 'Save or share' }).click()
  await page.getByRole('button', { name: 'Copy link to this gradient' }).click()
  const link = await page.evaluate(() => navigator.clipboard.readText())
  expect(new URL(link).searchParams.get('gt')).toBe('mesh')
  expect(JSON.parse(new URL(link).searchParams.get('sp'))[0].size).toBe(99)
  const fresh = await browser.newContext({ viewport: { width: 390, height: 844 } })
  try {
    const phone = await fresh.newPage()
    await phone.goto(link)
    await expect(phone.getByRole('group', { name: 'Gradient type' }).getByRole('button', { name: 'Mesh' })).toHaveAttribute('aria-pressed', 'true')
    // The mesh editor is in the Controls sheet on a phone (a no-op from 768 up).
    await openGradientControls(phone)
    await expect(phone.getByRole('slider', { name: /horizontal$/ })).toHaveValue('58')
    await expect(phone.getByRole('slider', { name: /spread$/ })).toHaveValue('99')
    expect(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await phone.screenshot({ path: info.outputPath('mesh-phone.png') })
  } finally { await fresh.close() }
  await page.screenshot({ path: info.outputPath('mesh-desktop.png') })
})

test('saving a named project keeps its authored mesh geometry', async ({ page }) => {
  await signIn(page, { plan: 'free' })
  await go(page, route + '&st=mesh')
  const point = page.getByRole('button', { name: /^Select mesh point 2/ })
  await point.focus()
  await point.press('Enter')
  await page.getByRole('slider', { name: 'Point 2 spread' }).press('ArrowRight')
  await expect(page.getByRole('slider', { name: 'Point 2 spread' })).toHaveValue('101')
  await page.getByRole('button', { name: 'Save or share' }).click()
  const menu = page.getByRole('dialog', { name: 'Save, share and export this gradient' })
  await menu.getByLabel('Project name').fill('Night field')
  await menu.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(menu).toHaveCount(0)
  const artwork = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('vs-projects'))).flat()[0].design.gradient.artwork)
  expect(await page.getByRole('group', { name: 'Gradient type' }).getByRole('button', { name: 'Mesh' }).getAttribute('aria-pressed')).toBe('true')
  expect(artwork.mesh[1]).toEqual({ x: 88, y: 96, size: 101 })
})

test('a designer adds and recolours a mesh point from its inspector', async ({ page }) => {
  await go(page, route + '&st=mesh')
  const editor = page.getByRole('group', { name: 'Mesh points' })
  await editor.getByRole('button', { name: 'Add point' }).click()
  await expect(editor.getByRole('button', { name: /^Select mesh point/ })).toHaveCount(5)
  await editor.getByRole('button', { name: /Change point .* colour/ }).click()
  const dialog = page.getByRole('dialog', { name: /Change point .* colour/ })
  await dialog.getByRole('textbox', { name: 'Colour value' }).fill('#208381')
  await dialog.getByRole('textbox', { name: 'Colour value' }).press('Enter')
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
    const picker = page.getByRole('dialog', { name: 'Fill style' })
    await expect(picker.getByRole('button', { name: /^(Mesh|Orb)$/ })).toHaveCount(0)
    await picker.getByRole('button', { name: 'Done' }).click()
    await expect(page.getByRole('dialog', { name: 'Gradient preview' }), 'a mesh gradient does not open the Preview on its own').toHaveCount(0)
    for (const [name, surface] of [['Hero', '.gp-hero'], ['Social card', '.gp-social'], ['App icon', '.gp-ic'], ['Spec card', '.gp-bar']]) {
      // The mesh points are in the Controls sheet on a phone; Preview is behind it, so the sheet closes before the Preview press.
      await openGradientControls(page)
      const position = page.getByRole('slider', { name: 'Point 1 horizontal' })
      await position.press('ArrowRight')
      const x = await position.inputValue()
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
      await openGradientControls(page)
      await expect(page.getByLabel('CSS code')).toContainText('at ' + x + '% 14%')
    }
  })
}

test('the workbench keeps random settings and finish strength within keyboard reach', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, route)
  const random = page.getByRole('button', { name: 'Random settings', exact: true })
  const tray = page.getByRole('region', { name: 'Random settings' })
  await expect(tray).toHaveCount(0)
  await random.click()
  await expect(tray).toBeVisible()
  await tray.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(random).toBeFocused()
  await page.getByRole('button', { name: 'Fill style: Plain' }).click()
  await page.getByRole('button', { name: 'Fresnel lens' }).click()
  const strength = page.getByRole('slider', { name: 'Finish strength' })
  await strength.press('Home')
  await strength.press('ArrowRight')
  await expect(strength).toHaveValue('1')
  const mix = page.locator('.grd-stage .grd-finish-mix')
  await expect(mix).toHaveCSS('opacity', '0.99')
  await page.reload()
  await expect(mix).toHaveCSS('opacity', '0.99')
})
