// THE EDITOR SHOWS ONLY THE CONTROLS THE OPEN ICON'S ARTWORK CAN USE.
//
// What a person relies on:
//   1. A line icon drawn at 1.5px opens at Regular reading 1.5px, not a forced 2; Custom shows 1.5 in the field.
//   2. A fill icon has no Stroke and no Line style section (not dimmed: absent), and is told why in
//      one sentence.
//   3. An icon with outlined and filled parts keeps the line controls and says only the outlined
//      parts change.
//   4. A filled style (Heroicons solid; the same code path as Tabler's -filled, whose Styles tiles do not show under the fixture) whose pack has a line style offers "Open the <Label> style", and pressing it
//      opens that line icon, with its Stroke control.
//
// The artwork is hand-written under tests/user-sim/fixtures/iconify/samples and chosen per icon
// name, so the kind of each drawing is known. Expected numbers and sentences are written out by hand.
//
// MUTATIONS (each run against this spec and seen red, then restored):
//   iconCapabilities.js kindOf: `if (strokeN > 0) return 'stroke'` placed before the multicolour and
//     mixed tests                                        -> items 3 and 2 (the mixed note is gone)
//   IconLibrary.jsx: render the Stroke section for every kind (`isStroke &&` removed)
//                                                        -> item 2
import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from './base.js'
import { go, pickIconPack, signIn, watch } from './helpers.js'
import { FIXTURE_DIR, ICONIFY_HOSTS, ICONIFY_STUB_HEADER, isLiveIconify } from './iconify-stub.js'

test.skip(isLiveIconify(), 'the artwork is served from the fixture so the kind of drawing is known')

const SAMPLES = path.join(FIXTURE_DIR, 'samples')
const sample = (name) => fs.readFileSync(path.join(SAMPLES, `${name}.svg`), 'utf8')
const CORS = { 'access-control-allow-origin': '*', [ICONIFY_STUB_HEADER]: '1' }
const NOTE_FILL = 'This icon is drawn with fills, so it has no line to change.'
const NOTE_SHAPES = 'Phosphor draws its lines as shapes. Pick Light or Bold for a different weight.'
const NOTE_MIXED = 'Only the outlined parts of this icon change.'

/** Serve each glyph .svg by pack and name: `pick(pack, name)` returns a sample name. */
async function serveByName(page, pick) {
  await page.route((u) => ICONIFY_HOSTS.includes(u.hostname) && /^\/[^/]+\/[^/]+\.svg$/.test(u.pathname), async (route) => {
    const [pack, file] = new URL(route.request().url()).pathname.slice(1).split('/')
    const body = sample(pick(pack, file.replace(/\.svg$/, '')))
    await route.fulfill({ status: 200, contentType: 'image/svg+xml; charset=utf-8', headers: CORS, body }).catch(() => {})
  })
}

async function openIcon(page, cell, pick, term = cell.split('|')[1]) {
  watch(page, 'a designer opening an icon to restyle it')
  await page.setViewportSize({ width: 1440, height: 900 })
  await serveByName(page, pick)
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/icons')
  await pickIconPack(page, cell.split('|')[0])
  await page.getByLabel('Search icons').first().fill(term)
  const target = page.locator(`.ic[data-ic="${cell}"]`)
  await expect(target).toBeVisible({ timeout: 20_000 })
  await target.click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20_000 })
}

const width = (page) => page.getByRole('textbox', { name: 'Stroke width in pixels' })
const lineStyle = (page) => page.getByRole('radiogroup', { name: 'Corners' })

const weight = (page) => page.getByRole('radiogroup', { name: 'Weight' })
const weightValue = (page) => page.locator('#ied-sec-stroke .ied-val')
// The number field sits behind the Weight control's Custom segment; open it when it is not showing.
async function openWidth(page) {
  const custom = weight(page).getByRole('radio', { name: 'Custom', exact: true })
  if ((await custom.getAttribute('aria-checked')) !== 'true') await custom.click()
  return width(page)
}

test('a line icon drawn at 1.5px opens at Regular with 1.5px, and Reset returns to it', async ({ page }) => {
  await openIcon(page, 'heroicons|arrow-right|', () => 'stroke-line-1p5-24')
  await expect(weightValue(page)).toHaveText('1.5px', { timeout: 20_000 })
  await expect(weight(page).getByRole('radio', { name: 'Regular', exact: true }), 'as drawn is Regular').toHaveAttribute('aria-checked', 'true')
  await expect(width(page), 'the slider stays away until Custom').toHaveCount(0)
  await expect(await openWidth(page)).toHaveValue('1.5')
  await width(page).fill('4')
  await width(page).press('Enter')
  await expect(width(page)).toHaveValue('4')
  await expect(weightValue(page)).toHaveText('4px')
  await page.getByRole('button', { name: /^Reset/ }).first().click()
  await expect(weightValue(page)).toHaveText('1.5px')
})

test('a line icon drawn at 2px still opens at 2px', async ({ page }) => {
  await openIcon(page, 'lucide|arrow-right|', () => 'stroke-line-24')
  await expect(weightValue(page)).toHaveText('2px', { timeout: 20_000 })
  await expect(await openWidth(page)).toHaveValue('2')
})

test('a fill icon has no Stroke or Line style section and says why once', async ({ page }) => {
  await openIcon(page, 'ph|arrow-right|', () => 'fill-disc-256')
  await expect(page.locator('#ied-stroke-note')).toHaveText(NOTE_SHAPES, { timeout: 20_000 })
  await expect(page.getByText(NOTE_SHAPES), 'said once').toHaveCount(1)
  await expect(width(page)).toHaveCount(0)
  await expect(page.getByRole('slider')).toHaveCount(0)
  await expect(page.getByRole('radiogroup', { name: 'Stroke scaling' })).toHaveCount(0)
  await expect(lineStyle(page), 'hidden, not dimmed').toHaveCount(0)
  await expect(page.locator('.ied').getByText('Corners', { exact: true })).toHaveCount(0)
})

test('an icon with outlined and filled parts keeps the line controls and names what changes', async ({ page }) => {
  await openIcon(page, 'lucide|arrow-right|', () => 'mixed-tri-24')
  await expect(weight(page)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(NOTE_MIXED)).toHaveCount(1)
  await expect(page.getByText(NOTE_FILL)).toHaveCount(0)
  await expect(lineStyle(page)).toBeVisible()
})

test('a filled style offers its pack line style as a Styles tile that opens it', async ({ page }) => {
  test.setTimeout(60_000)
  // The grid lists Heroicons' Regular (line) icons; the solid one is reached from the Styles tiles.
  await openIcon(page, 'heroicons|star|', (_pack, name) => (name.endsWith('-solid') ? 'fill-disc-256' : 'stroke-line-1p5-24'))
  await expect(weightValue(page)).toHaveText('1.5px', { timeout: 20_000 })
  await expect(page.locator('.ied-sty-tile')).toHaveCount(2, { timeout: 20_000 })
  await page.locator('.ied-sty-tile:not([aria-pressed="true"])').first().click()
  await expect(page.locator('.ied-title')).toHaveText('star-solid', { timeout: 20_000 })
  await expect(page.locator('#ied-stroke-note')).toHaveText(NOTE_FILL, { timeout: 20_000 })
  await expect(width(page)).toHaveCount(0)
  // The way back is the line style's own tile in Styles; there is no second link to it.
  await expect(page.getByRole('button', { name: /^Open the .+ style$/ })).toHaveCount(0)
  await page.locator('.ied-sty-tile:not([aria-pressed="true"])').first().click()
  await expect(page.locator('.ied-title')).toHaveText('star', { timeout: 20_000 })
  await expect(weightValue(page)).toHaveText('1.5px', { timeout: 20_000 })
  await expect(page.getByRole('button', { name: /^Open the .+ style$/ }), 'a line icon has no such button').toHaveCount(0)
})
