// TYPE SCALE'S FONTS ON A PHONE.
//
// 1. Fonts has its own tab in the settings sheet. Heading and body both show whole, with no scroll, on short
//    phones too, and the sample stays in view above. When the font list can't load, its notice comes after them.
// 2. A family's name opens the font browser, and the choice shows in the row and in the scale.
// 3. The weight chip opens the weights inside the sheet's view.
//    Copy CSS in the bottom bar copies while the sheet is open.
// 4. Where a tab does run past the sheet's foot, it fades there; Fonts, which fits, does not.
//
// BREAK: put `.tsc-fonts` back in the Settings tab, or the notice back above the rows (1); drop the name button's onClick (2); drop the tray's
// scrollIntoView (3); drop `ref={scrollCue}`, or the effect that measures each tab again (4).
import fs from 'node:fs'
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 664 } })

const CATALOGUE = JSON.parse(fs.readFileSync(new URL('../../public/data/font-catalogue.json', import.meta.url), 'utf8'))
const sheet = (page) => page.locator('#tsc-sheet')
const openFonts = async (page, list = true) => {
  await page.route('**/api/fonts', (r) => (list ? r.fulfill({ json: CATALOGUE }) : r.abort()))
  await go(page, '/create/type-scale')
  await page.locator('.tl-dock .tsc-dock-ratio').tap()
  await sheet(page).getByRole('button', { name: 'Fonts', exact: true }).tap()
  await expect(sheet(page).getByRole('group', { name: 'Heading family' })).toBeVisible()
}
const whole = (page, selector) => page.locator(selector).evaluateAll((els) => {
  const body = document.querySelector('.tsc-sheet-body').getBoundingClientRect()
  return els.map((el) => { const r = el.getBoundingClientRect(); return r.top >= body.top - 1 && r.bottom <= body.bottom + 1 && r.height >= 44 })
})

for (const [width, height] of [[390, 664], [390, 600], [320, 568]]) {
  test(`${width}x${height}: both families show whole, with nothing to scroll`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    watch(page, 'someone looking for the fonts on a phone')
    await openFonts(page)
    expect(await whole(page, '.tsc-fr button')).toEqual([true, true, true, true])
    const body = page.locator('.tsc-sheet-body')
    expect(await body.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0)
    await expect(body).toHaveAttribute('data-more', 'false')
    const row = await page.locator('.tsc-row').first().boundingBox()
    expect((await sheet(page).boundingBox()).y - row.y, 'the sample shows above the sheet').toBeGreaterThanOrEqual(48)
  })
}

test('when the font list cannot load, both families still show and the notice follows them', async ({ page }) => {
  watch(page, 'someone looking for the fonts with a bad connection')
  await openFonts(page, false)
  await expect(page.locator('.tsc-fonts .typ-notice')).toBeAttached()
  expect(await whole(page, '.tsc-fr button')).toEqual([true, true, true, true])
  await expect(page.locator('.tsc-sheet-body')).toHaveAttribute('data-more', 'true')
})

test('the name opens the browser, and the choice shows in the row and the scale', async ({ page }) => {
  watch(page, 'someone changing the heading font on a phone')
  await openFonts(page)
  await sheet(page).getByRole('button', { name: /^Browse heading family/ }).tap()
  const dialog = page.locator('.fbd-dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByLabel('Search font families').fill('Merriweather')
  await dialog.locator('.fbd-card', { hasText: 'Merriweather' }).first().locator('.fbd-tile').click()
  if (await dialog.isVisible()) await dialog.getByRole('button', { name: /^(Use|Done|Choose)/ }).first().click()
  await expect(dialog).toHaveCount(0)
  await expect(sheet(page).getByRole('button', { name: /^Browse heading family, Merriweather, Serif, \d+ weights$/ })).toBeVisible()
  await expect(page.locator('.tsc-row-text--heading').first()).toHaveCSS('font-family', /Merriweather/)
})

const pick = async (page, slot, family) => {
  await sheet(page).getByRole('button', { name: new RegExp(`^Browse ${slot} family`) }).tap()
  const dialog = page.locator('.fbd-dialog')
  await dialog.getByLabel('Search font families').fill(family)
  await dialog.locator('.fbd-card', { hasText: family }).first().locator('.fbd-tile').click()
  await expect(dialog).toHaveCount(0)
}
for (const [width, height] of [[390, 664], [320, 568]]) {
  test(`${width}x${height}: long names and nine weights stay whole too`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    watch(page, 'someone using fonts with long names on a phone')
    await openFonts(page)
    await pick(page, 'heading', 'Atkinson Hyperlegible Mono')
    await pick(page, 'body', 'Big Shoulders Inline')
    expect(await whole(page, '.tsc-fr button')).toEqual([true, true, true, true])
    const body = page.locator('.tsc-sheet-body')
    expect(await body.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0)
    await sheet(page).getByRole('button', { name: /^Body weight/ }).tap()
    await expect(page.locator('.tsc-fr-opt')).toHaveCount(9)
    expect(await whole(page, '.tsc-fr:has(.tsc-fr-tray) button')).not.toContain(false)
    // The weights are put away with the tab, and the other family is back.
    await sheet(page).getByRole('button', { name: 'Settings', exact: true }).tap()
    await sheet(page).getByRole('button', { name: 'Fonts', exact: true }).tap()
    await expect(page.locator('.tsc-fr-tray')).toHaveCount(0)
    expect(await whole(page, '.tsc-fr button')).toEqual([true, true, true, true])
  })
}

test('Copy CSS in the bottom bar copies with the sheet open, and the sheet stays', async ({ page, context }) => {
  watch(page, 'someone copying from the open settings')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openFonts(page)
  await page.locator('.tl-dock .tsc-copy-primary').tap()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('--text-base')
  await expect(sheet(page)).toBeVisible()
})

test('the weights open in view, and picking one keeps the tab', async ({ page }) => {
  watch(page, 'someone changing a weight on a phone')
  await openFonts(page)
  await sheet(page).getByRole('button', { name: /^Body weight/ }).tap()
  expect(await whole(page, '.tsc-fr-tray button')).not.toContain(false)
  // At the end of the scroll, so the fade is not over the weights.
  await expect(page.locator('.tsc-sheet-body')).toHaveAttribute('data-more', 'false')
  await page.locator('.tsc-fr-tray').getByRole('option', { name: '500' }).tap()
  await expect(sheet(page).getByRole('button', { name: 'Body weight: 500' })).toBeFocused()
})

test('a tablet has room for both in Settings, so it has no Fonts tab', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 })
  watch(page, 'someone looking for the fonts on a tablet')
  await go(page, '/create/type-scale')
  await page.locator('[aria-controls="tsc-sheet"]:visible').first().tap()
  await expect(sheet(page).getByRole('group', { name: 'Heading family' })).toBeVisible()
  await expect(sheet(page).getByRole('button', { name: 'Fonts', exact: true })).toHaveCount(0)
  await expect(sheet(page).getByRole('button', { name: 'Fine tuning', exact: true })).toBeVisible()
})

test('opening Fine tuning brings its controls into the sheet', async ({ page }) => {
  watch(page, 'someone opening the fine tuning on a phone')
  await go(page, '/create/type-scale')
  await page.locator('.tl-dock .tsc-dock-ratio').tap()
  await sheet(page).getByRole('button', { name: 'Fine tuning', exact: true }).tap()
  await expect.poll(async () => {
    const body = await page.locator('.tsc-sheet-body').boundingBox()
    const first = await page.locator('#tsc-tuning legend, #tsc-tuning .tsc-slider-row').first().boundingBox()
    return body.y + body.height - first.y
  }).toBeGreaterThan(60)
})

test('Settings fades where it runs on', async ({ page }) => {
  watch(page, 'someone looking for the preview text on a phone')
  await go(page, '/create/type-scale')
  await page.locator('.tl-dock .tsc-dock-ratio').tap()
  await expect(page.locator('.tsc-sheet-body')).toHaveAttribute('data-more', 'true')
  const label = await page.locator('.tsc-words-field label').boundingBox()
  const body = await page.locator('.tsc-sheet-body').boundingBox()
  expect(label.y, 'the next setting starts to show').toBeLessThan(body.y + body.height - 6)
})
