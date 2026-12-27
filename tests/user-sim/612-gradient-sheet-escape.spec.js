// GRADIENT ON A PHONE: ESCAPE IN THE CONTROLS SHEET.
//
// At 390 the controls sit in modal sheets (the Stops button, the Fill style button). In a text field in it, the first Escape
// answers the field: it cancels the change in progress, the sheet stays open and focus stays in the field.
// The second Escape closes the sheet and focus goes back to the pill that opened it. Escape on the sheet's
// close button closes it at once. A range input (the Position slider) has no change to cancel, so Escape on it
// closes the sheet straight away.
//
// MUTATION (proved red): a build from before the Escape fix (852ca4dbd) closes the sheet on the first
// Escape in the hex field and the first Escape blurs the field, so the "sheet stays open" and "focus stays in
// the field" assertions fail there.
import { test, expect } from './base.js'
import { go, watch, openGradientControls } from './helpers.js'

test.describe('Escape in the Gradient Controls sheet at 390px', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  const sheet = (page) => page.locator('.grd-sheet')
  const pill = (page) => page.locator('.grd-sheet-pill')

  const FIELDS = [
    {
      name: 'the stop hex input',
      field: (page) => sheet(page).getByRole('textbox', { name: 'Stop 1 hex' }),
      // A half-typed colour: not yet a hex, so nothing has been applied and Escape must put the old one back.
      edit: async (page, field) => { await field.fill('#12') },
      value: (field) => field.inputValue(),
      expectCancelled: async (field, before) => { await expect(field).toHaveValue(before) },
    },
  ]

  for (const f of FIELDS) {
    test(`${f.name}: the first Escape cancels the change and keeps the sheet and focus; the second closes the sheet and focus goes to the pill`, async ({ page }) => {
      watch(page, 'a designer pressing Escape in the hex field of the phone controls sheet')
      await go(page, '/create/gradient')
      await openGradientControls(page)
      const field = f.field(page)
      await expect(field).toBeVisible()
      await field.focus()
      const before = await f.value(field)
      await f.edit(page, field)
      // POSITIVE CONTROL: the edit changed what the field shows, so "cancelled" below means something.
      expect(await f.value(field), 'the edit changed the field').not.toBe(before)

      await page.keyboard.press('Escape')
      await expect(sheet(page), 'the sheet stays open after the first Escape').toBeVisible()
      await expect(field, 'focus stays in the field').toBeFocused()
      await f.expectCancelled(field, before)

      await page.keyboard.press('Escape')
      await expect(sheet(page), 'the second Escape closes the sheet').toHaveCount(0)
      await expect(pill(page), 'focus goes to the pill').toBeFocused()
    })
  }

  // The strength slider is a range input, which the sheet does not treat as a text field (isEditingField in
  // GradientGenerator.jsx), and a slider has no half-typed change to cancel: a key press has already applied it.
  // So the first Escape on it closes the sheet. This pins that, so a later change to it is deliberate.
  test('the strength slider: a key press applies at once, and Escape closes the sheet with focus on Fill style', async ({ page }) => {
    watch(page, 'a designer pressing Escape on the fill strength slider')
    await page.addInitScript(() => sessionStorage.setItem('vs-gradient-fill', 'grain'))
    await go(page, '/create/gradient')
    const fill = page.getByRole('button', { name: /^Fill style: / })
    await fill.click()
    const slider = sheet(page).getByRole('slider', { name: 'Fill style strength' })
    await slider.focus()
    const before = await slider.inputValue()
    await slider.press('ArrowLeft')
    expect(await slider.inputValue(), 'the key press moved the slider').not.toBe(before)
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toHaveCount(0)
    await expect(fill, 'focus goes to the button that opened it').toBeFocused()
  })

  test('Back closes the More menu and stays on Gradient; a sheet opened from the menu closes on Back too', async ({ page }) => {
    watch(page, 'someone pressing Back with the More menu open on a phone')
    await go(page, '/tools')
    await page.locator('main a[href="/create/gradient"]').filter({ visible: true }).first().click()
    const more = page.getByRole('button', { name: 'More', exact: true })
    const menu = page.getByRole('menu', { name: 'More' })
    await more.click()
    await expect(menu).toBeVisible()
    await page.goBack()
    await expect(menu, 'Back closes the menu').toHaveCount(0)
    await expect(page, 'and stays on the tool').toHaveURL(/\/create\/gradient/)
    await expect(more, 'focus goes to the button that opened it').toBeFocused()

    await more.click()
    await menu.getByRole('menuitem', { name: 'Presets' }).click()
    await expect(sheet(page)).toBeVisible()
    await page.goBack()
    await expect(sheet(page), 'Back closes the sheet').toHaveCount(0)
    await expect(page).toHaveURL(/\/create\/gradient/)

    await page.goBack()
    await expect(page, 'with nothing open, Back leaves the tool').toHaveURL(/\/tools$/)
  })

  test('closing Random settings gives focus back to the button that opened it', async ({ page }) => {
    watch(page, 'someone closing Random settings on a phone')
    await go(page, '/create/gradient')
    const tune = page.getByRole('button', { name: /^Random settings/ })
    for (const close of [() => page.keyboard.press('Escape'), () => page.getByRole('button', { name: 'Close controls' }).click()]) {
      await tune.click()
      await expect(sheet(page)).toBeVisible()
      await close()
      await expect(sheet(page)).toHaveCount(0)
      await expect(tune).toBeFocused()
    }
  })

  test('the colour picker offers the ten preset colours, and one press uses one', async ({ page }) => {
    watch(page, 'someone wanting a plain red without mixing it')
    await go(page, '/create/gradient')
    await openGradientControls(page)
    await page.getByRole('button', { name: 'Pick stop 1 colour' }).click()
    const presets = page.getByRole('region', { name: 'Preset colours' })
    await expect(presets.getByRole('button')).toHaveCount(10)
    await presets.getByRole('button', { name: 'Use #B3261E' }).click()
    await expect(page.getByRole('textbox', { name: 'Colour value' })).toHaveValue('#B3261E')
  })

  test('Escape on the close button closes the sheet', async ({ page }) => {
    watch(page, 'a designer pressing Escape on the sheet close button')
    await go(page, '/create/gradient')
    await openGradientControls(page)
    const close = sheet(page).getByRole('button', { name: 'Close controls' })
    await close.focus()
    await expect(close).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toHaveCount(0)
    await expect(pill(page), 'focus goes to the pill').toBeFocused()
  })

  // A Menu open inside the sheet answers the first Escape on its own: it closes and focus returns to its
  // trigger, and the sheet stays open. Only the second Escape closes the sheet.
  // BREAK: in src/components/menu/Menu.jsx drop the `useEscapeLayer(open, closeToTrigger)` call and restore the
  // old Escape keydown branch (the state of f4cced4ad~1); the first Escape then closes the sheet as well.
  test('a Colour source menu in the sheet: the first Escape closes only the menu and returns focus to its button; the second closes the sheet', async ({ page }) => {
    watch(page, 'a designer pressing Escape twice with a menu open in the phone Stops sheet')
    await go(page, '/create/gradient')
    await openGradientControls(page)
    const trigger = sheet(page).getByRole('button', { name: /^Colour source/ })
    await trigger.click()
    const menu = page.getByRole('menu').or(page.getByRole('listbox'))
    await expect(menu, 'the menu opens').toBeVisible()

    await page.keyboard.press('Escape')
    await expect(menu, 'the first Escape closes the menu').toHaveCount(0)
    await expect(sheet(page), 'the sheet stays open after the first Escape').toBeVisible()
    await expect(trigger, 'focus returns to the menu button').toBeFocused()

    await page.keyboard.press('Escape')
    await expect(sheet(page), 'the second Escape closes the sheet').toHaveCount(0)
    await expect(pill(page), 'focus goes to the pill').toBeFocused()
  })
})
