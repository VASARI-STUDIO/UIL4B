import { closeGradientControls } from './helpers.js'
// On a phone the Controls sheet is a modal that makes the toolbar, the Random settings tray and the angle
// and interpolation bar inert, so these two close it first; a caller that wants the panel opens it again.
// Open the same toolbar controls a designer uses before exercising the advanced settings.
export async function openRandomSettings(page) {
  await closeGradientControls(page)
  if (await page.locator('.grd-tune-tray').isVisible()) return
  const action = page.getByRole('button', { name: 'Random settings', exact: true })
  if (!await action.isVisible()) await page.locator('[data-tl-more] button').first().click()
  await action.click()
}

export async function openGeometry(page) {
  await closeGradientControls(page)
  const disclosure = page.getByRole('button', { name: 'Angle and interpolation' })
  if (await disclosure.isVisible() && await disclosure.getAttribute('aria-expanded') === 'false') await disclosure.click()
}
