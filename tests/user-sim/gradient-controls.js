import { closeGradientControls } from './helpers.js'
// Random settings and Shape are reached by name. From 768 wide, Random settings takes the side panel's place (the
// stop rows come back with Done); on a phone each is a sheet, so the Stops sheet closes first.
const settings = (page) => page.getByRole('group', { name: 'Random settings', exact: true })
  .or(page.getByRole('dialog').filter({ has: page.locator('.grd-gen') }))

export async function openRandomSettings(page) {
  await closeGradientControls(page)
  if (await page.locator('.grd-gen').isVisible()) return
  await page.getByRole('toolbar', { name: 'Gradient' }).getByRole('button', { name: /^Random settings(, on)?$/ }).click()
  await page.locator('.grd-gen').waitFor()
}

export async function closeRandomSettings(page) {
  if (!await page.locator('.grd-gen').isVisible()) return
  if (await page.locator('.grd-sheet').count()) { await closeGradientControls(page); return }
  await settings(page).getByRole('button', { name: 'Done', exact: true }).click()
  await page.locator('.grd-gen').waitFor({ state: 'detached' })
}

// Angle, centre and colour blend: in the side panel from 768, in the Shape sheet on a phone.
export async function openGeometry(page) {
  await closeRandomSettings(page)
  const shape = page.getByRole('button', { name: /^Shape, / })
  await closeGradientControls(page)
  if (!await shape.isVisible()) return
  await shape.click()
  await page.locator('.grd-sheet').waitFor()
}

// The width and height a finger can really press, through the control's middle. A small drawn control
// carries a hidden target that may grow to one side only, so each direction is walked on its own.
export const pressableSize = (locator) => locator.evaluate((el) => {
  el.scrollIntoView({ block: 'center', inline: 'nearest' })
  const b = el.getBoundingClientRect()
  const x = b.x + b.width / 2
  const y = b.y + b.height / 2
  const reach = (dx, dy) => {
    let d = 0
    while (d < 60 && el.contains(document.elementFromPoint(x + dx * (d + 0.5), y + dy * (d + 0.5)))) d += 0.5
    return d
  }
  return [Math.round(reach(-1, 0) + reach(1, 0)), Math.round(reach(0, -1) + reach(0, 1))]
})
