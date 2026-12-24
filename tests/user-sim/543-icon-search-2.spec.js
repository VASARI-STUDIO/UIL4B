// ICON SEARCH 2.0: ONE TILE PER GLYPH, THE TRY ROW, AND SUGGESTIONS WHEN NOTHING MATCHES.
//
// /create/icons, signed out. The Iconify service is the committed fixture
// (tests/user-sim/fixtures/iconify/search.json), which carries snowflake in four of the five
// sample packs (lucide, tabler, iconoir, ph) and lucide's pencil and pencil-line.
//
//   * "cold"       expands to snowflake; the same glyph from four packs is ONE tile with a +3 badge
//   * "pencil"     lucide's pencil and pencil-line are different drawings in one pack, so both show
//   * the Try row  each chip fills the field and runs that search
//   * a no-result  search offers a Try row of real searches under the message
//
// MUTATIONS (each should fail the named test):
//   * collapseGlyphs in src/utils/iconWeightCollapse.js returns ids unchanged -> "cold shows one snowflake tile"
//   * styleKey in the same file drops the `-line` suffix inside one pack      -> "pencil and pencil-line both show"
//   * the onClick of .ig-try-chip does nothing                                -> "a Try chip runs its search"
//   * delete the data-testid="ig-empty-suggest" block                         -> "a search with no match offers suggestions"
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const field = (page) => page.getByLabel('Search icons').first()
const cells = (page) => page.locator('.ig .ic')

async function open(page) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/icons')
  await expect(cells(page).first()).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.ig-skel')).toHaveCount(0, { timeout: 20_000 })
}

test.describe('icon search 2.0', () => {
  test('cold shows one snowflake tile carrying an alternatives count in its editor, not a wall of snowflakes', async ({ page }) => {
    watch(page, 'a designer who searches for cold')
    await open(page)
    await field(page).fill('cold')
    await expect(cells(page).first()).toHaveAttribute('aria-label', /Customise snowflake/, { timeout: 20_000 })
    const snow = page.locator('.ig .ic[aria-label*="Customise snowflake"]')
    await expect(snow).toHaveCount(1)
    await expect(page.locator('.ic-alts')).toHaveCount(0)
    await snow.click()
    await expect(page.locator('#ied-alts-label')).toHaveText('3 other styles')
  })

  test('lucide pencil and pencil-line both show', async ({ page }) => {
    watch(page, 'a designer who searches for pencil')
    await open(page)
    await field(page).fill('pencil')
    await expect(page.locator('.ig .ic[aria-label*="Customise pencil-line"]').first()).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('.ig .ic[aria-label*="Customise pencil"]:not([aria-label*="pencil-"])').first()).toBeVisible()
  })

  test('a Try chip runs its search', async ({ page }) => {
    watch(page, 'a designer who does not know what to type')
    await open(page)
    const row = page.getByTestId('ig-try')
    await expect(row).toBeVisible()
    await row.getByRole('button', { name: 'home', exact: true }).click()
    await expect(field(page)).toHaveValue('home')
    await expect(cells(page).first()).toHaveAttribute('aria-label', /Customise home\b/, { timeout: 20_000 })
    await expect(row).toHaveCount(0)
  })

  test('a search with no match offers suggestions that run', async ({ page }) => {
    watch(page, 'a designer who types nonsense')
    await open(page)
    await field(page).fill('qzxvw')
    const suggest = page.getByTestId('ig-empty-suggest')
    await expect(suggest).toBeVisible({ timeout: 20_000 })
    expect(await cells(page).count()).toBe(0)
    await suggest.getByRole('button', { name: 'home', exact: true }).click()
    await expect(field(page)).toHaveValue('home')
    await expect(cells(page).first()).toHaveAttribute('aria-label', /Customise home\b/, { timeout: 20_000 })
  })

  test('Clear search brings the icons back and returns to the field', async ({ page }) => {
    watch(page, 'a designer giving up on a word')
    await open(page)
    await field(page).fill('qzxvw')
    await page.locator('.ig-none-clear').click()
    await expect(field(page)).toHaveValue('')
    await expect(field(page)).toBeFocused()
    await expect(cells(page).first()).toBeVisible({ timeout: 20_000 })
  })

  for (const [width, height] of [[390, 664], [390, 600]]) {
    // MUTATION: put the 80px padding back on .ig-none, or show the empty count row above it -> this fails.
    test(`nothing found at ${width}x${height}: message, suggestions with icons and the way back clear the tab bar`, async ({ page }) => {
      watch(page, 'a designer searching on a phone')
      await page.setViewportSize({ width, height })
      await go(page, '/create/icons?q=qzxvw')
      const suggest = page.getByTestId('ig-empty-suggest')
      await expect(suggest).toBeVisible({ timeout: 20_000 })
      const chips = suggest.getByRole('button')
      expect(await chips.count()).toBe(6)
      expect(await chips.locator('svg path').count(), 'each suggestion carries its icon').toBe(6)
      const clear = await page.locator('.ig-none-clear').boundingBox()
      const bar = await page.locator('.pnav-tabs').boundingBox()
      expect(clear.y + clear.height, 'the last control sits above the tab bar').toBeLessThanOrEqual(bar.y)
    })
  }
})
