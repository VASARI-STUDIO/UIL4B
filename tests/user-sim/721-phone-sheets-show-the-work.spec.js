// On a phone, a sheet of controls leaves the thing it changes in sight, and never hides its own main button.
import { test, expect } from './base.js'
import { go, watch, tintCells, tintRamp } from './helpers.js'

test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true })

const box = async (locator) => { const b = await locator.boundingBox(); return { ...b, bottom: b.y + b.height, right: b.x + b.width } }
/** Is the middle of the control the thing a finger would meet there? */
const onTop = (locator) => locator.evaluate((el) => {
  const r = el.getBoundingClientRect()
  return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
})

// Seen to fail: let the phone's Adjust panel cover the scale.
test('Tint: the ramp changes in view while its controls are open', async ({ page }) => {
  watch(page, 'someone adjusting tints on a phone')
  await go(page, '/create/tint')
  const cells = tintCells(page)
  await expect(cells).toHaveCount(11)
  // The two bottom bar buttons do not touch.
  const adjust = await box(page.locator('#tn-adjust'))
  const next = await box(page.getByRole('button', { name: 'Copy or save' }))
  expect(next.x - adjust.right).toBeGreaterThanOrEqual(8)
  await page.locator('#tn-adjust').tap()
  const panel = page.locator('.tn .tf-panel')
  await expect(panel).toBeVisible()
  const bar = await box(page.locator('.pnav'))
  const top = (await box(panel)).y
  expect(top, 'the panel stays below the site bar').toBeGreaterThanOrEqual(bar.bottom)
  for (const cell of await cells.all()) expect((await box(cell)).bottom, 'a step runs under the panel').toBeLessThanOrEqual(top + 1)
  const colours = async () => (await tintRamp(page)).join()
  const before = await colours()
  await panel.getByRole('slider', { name: 'Lightness' }).press('ArrowRight')
  await expect.poll(colours).not.toBe(before)
})

// Seen to fail: show `.tsc-use` while the sheet is open, or put the sheet's least height back to 300px.
for (const [width, height] of [[390, 701], [390, 664], [390, 645], [390, 600], [320, 600]]) test(`Type Scale at ${width}x${height}: the largest step is in view above the open settings`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  watch(page, 'someone choosing a ratio on a phone')
  await go(page, '/create/type-scale')
  await page.locator('.tsc-dock-ratio').tap()
  const sheet = page.locator('.tsc-sheet')
  await expect(sheet).toBeVisible()
  await expect.poll(async () => {
    const row = await box(page.locator('.tsc-row').first())
    return (await box(sheet)).y - row.y
  }, { message: 'how much of the first step shows' }).toBeGreaterThanOrEqual(48)
  // Its sample is whole, not cut through the last line.
  await sheet.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  await page.waitForTimeout(400)
  const sample = await box(page.locator('.tsc-row-text--heading').first())
  expect(sample.y + sample.height, 'the sample ends above the sheet').toBeLessThanOrEqual((await box(sheet)).y)
})

// Seen to fail: pass `portal={inMenu}` alone to the seed's picker in PaletteBuilder.jsx.
test('Palette: every control of the seed picker clears the bar under it', async ({ page }) => {
  watch(page, 'someone picking a seed colour on a phone')
  await go(page, '/create/palette')
  await page.locator('.plb-seedchip').first().tap()
  const copy = page.locator('.cpk-copy')
  await expect(copy).toBeVisible()
  await expect.poll(() => onTop(copy), { message: 'Copy is not covered' }).toBe(true)
  await expect.poll(() => onTop(page.locator('.cpk-swatch').first()), { message: 'the first swatch is not covered' }).toBe(true)
})

// Seen to fail: take `position: sticky` off the report form's actions.
test('Report: Send stays in view, and the last field still scrolls clear of it', async ({ page }) => {
  watch(page, 'someone reporting a piece on a phone')
  await go(page, '/community')
  await page.getByRole('button', { name: /^Actions for / }).first().tap()
  await page.getByRole('menuitem', { name: 'Report', exact: true }).tap()
  const form = page.getByRole('dialog', { name: 'Report content' })
  const send = form.getByRole('button', { name: 'Send report' })
  await expect.poll(() => onTop(send), { message: 'Send is on screen' }).toBe(true)
  await expect.poll(async () => (await box(send)).bottom).toBeLessThanOrEqual(664)
  const mail = form.locator('.rp-link')
  await form.locator('.fb-body').evaluate((el) => { el.scrollTop = el.scrollHeight })
  await expect.poll(() => onTop(mail), { message: 'the last line is clear of the buttons' }).toBe(true)
})

// Seen to fail: put the message back under the reasons in ContentReportDialog.jsx.
test('Report: sending it empty shows what is missing, at 320x600', async ({ page }) => {
  watch(page, 'someone sending a report with nothing chosen')
  await page.setViewportSize({ width: 320, height: 600 })
  await go(page, '/community')
  await page.getByRole('button', { name: /^Actions for / }).first().tap()
  await page.getByRole('menuitem', { name: 'Report', exact: true }).tap()
  const form = page.getByRole('dialog', { name: 'Report content' })
  await form.getByRole('button', { name: 'Send report' }).tap()
  const message = form.locator('#rp-reason-error')
  await expect.poll(() => onTop(message), { message: 'the message is on screen' }).toBe(true)
  const m = await box(message)
  expect(m.bottom).toBeLessThanOrEqual((await box(form.getByRole('button', { name: 'Send report' }))).y)
})
