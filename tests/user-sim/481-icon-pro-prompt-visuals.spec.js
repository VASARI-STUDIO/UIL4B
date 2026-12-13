// THE ICON PRO PROMPTS SHOW WHAT PRO ADDS: A PICTURE OF THE FEATURE BESIDE WHAT FREE HAS.
//
//   - Custom size: the five free sizes as real icons, then "any size, 8 to 1024px" with a size drawn.
//   - PNG export: one SVG file card, then PNG 1x, 2x and 4x cards.
//   - Mixed ends and corners: a 3x3 of the icon, the free cells marked, the rest carrying the Pro lock.
//   - Nothing in the picture is under 12px type, and at 390 it stays inside the prompt.
//
// HOW TO SEE EACH FAIL (src/pages/IconLibrary.jsx, src/styles/pages/icon-editor.css):
//   drop 'custom-size' from the `visual` list in tryPro         -> "custom size" (the pair of icons replaces the picture)
//   map ICON_SIZE_PRESETS to a single item in ProVisual         -> "custom size" (five free sizes)
//   drop one entry from PNG_SCALES                              -> "PNG export" (three PNG cards)
//   drop the `.on` class from free cells in the ends grid       -> "line ends and corners" (marked cells)
//   set `.vz-mono` to `font-size:11px`                          -> "no text in the pictures is under 12px"
//   widen `.vz-file` to `width:120px`                           -> "at 390 the picture stays inside the prompt"
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PERSONA = 'a Free viewer pressing a Pro control in the icon editor'

async function openEditor(browser, width = 1440, height = 900) {
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width, height } })
  const page = await ctx.newPage()
  watch(page, PERSONA)
  await go(page, '/create/icons')
  const cell = page.locator('.ig .ic').first()
  await expect(cell).toBeVisible({ timeout: 20_000 })
  await cell.click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.ied-tile svg').first()).toBeVisible({ timeout: 20_000 })
  return { ctx, page }
}

const dialog = (page, key) => page.locator(`.pg-dialog[data-gate="icon-try-${key}"]`)

async function pressCustom(page) {
  await page.getByRole('radiogroup', { name: 'Export size' }).getByRole('radio', { name: /^Custom/ }).click()
}
async function pressPng(page) {
  await page.getByRole('button', { name: 'Download formats', exact: true }).click()
  await page.getByRole('menuitemradio').filter({ hasText: /^PNG 24px/ }).click()
}
async function pressMixedPair(page) {
  await page.getByRole('button', { name: /^Ends and corners/ }).click()
  await page.getByRole('radiogroup', { name: 'Ends across, corners down' }).getByRole('radio', { name: 'Square ends, round corners, Pro' }).click()
}

test('custom size: five free sizes as icons, then any size drawn', async ({ browser }) => {
  const { ctx, page } = await openEditor(browser)
  await pressCustom(page)
  const vz = dialog(page, 'custom-size').locator('.vz-size')
  await expect(vz).toBeVisible()
  await expect(vz.locator('.vz-row .vz-item img')).toHaveCount(5)
  const widths = await vz.locator('.vz-row .vz-item img').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)))
  expect(widths, 'free sizes are drawn at their own pixel sizes').toEqual([16, 20, 24, 32, 48])
  await expect(vz.locator('.vz-item--drawn img')).toBeVisible()
  await expect(vz).toContainText('Any size, 8 to 1024px')
  await ctx.close()
})

test('PNG export: an SVG card against PNG 1x, 2x and 4x', async ({ browser }) => {
  const { ctx, page } = await openEditor(browser)
  await pressPng(page)
  const vz = dialog(page, 'export-png').locator('.vz-files')
  await expect(vz.locator('.vz-file')).toHaveCount(4)
  await expect(vz.locator('.vz-file').first()).toContainText('SVG')
  await expect(vz.locator('.vz-file.is-pro')).toHaveText([/PNG 1x/, /PNG 2x/, /PNG 4x/])
  await ctx.close()
})

test('line ends and corners: a 3x3 with the free cells marked and the rest Pro', async ({ browser }) => {
  const { ctx, page } = await openEditor(browser)
  await pressMixedPair(page)
  const vz = dialog(page, 'line-ends-corners').locator('.vz-ends')
  await expect(vz).toBeVisible()
  await expect(vz.locator('.vz-mini > div')).toHaveCount(9)
  const marked = await vz.locator('.vz-mini > div.on').count()
  const pro = await vz.locator('.vz-mini > div.is-pro').count()
  expect(marked, 'at least the default pairing is marked free').toBeGreaterThan(0)
  expect(marked + pro).toBe(9)
  await expect(vz.locator('.vz-mini > div.is-pro .vz-lock')).toHaveCount(pro)
  await ctx.close()
})

test('no text in the pictures is under 12px', async ({ browser }) => {
  const { ctx, page } = await openEditor(browser)
  await pressPng(page)
  await expect(dialog(page, 'export-png').locator('.vz-file').first()).toBeVisible()
  const sizes = await dialog(page, 'export-png').locator('.vz-file b, .vz-file .vz-mono').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)))
  expect(sizes.length).toBeGreaterThan(0)
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12)
  await ctx.close()
})

test('at 390 the picture stays inside the prompt', async ({ browser }) => {
  const { ctx, page } = await openEditor(browser, 390, 844)
  await page.getByRole('button', { name: 'Download formats', exact: true }).click()
  await page.getByRole('menuitemradio').filter({ hasText: /^PNG/ }).first().click()
  const dlg = dialog(page, 'export-png')
  await expect(dlg).toBeVisible()
  const vz = dlg.locator('.vz-files')
  await expect(vz).toBeVisible()
  const [box, host] = await Promise.all([vz.boundingBox(), dlg.boundingBox()])
  expect(box.x).toBeGreaterThanOrEqual(host.x)
  expect(box.x + box.width).toBeLessThanOrEqual(host.x + host.width + 1)
  await ctx.close()
})
