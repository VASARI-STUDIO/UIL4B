// /create/tint "Save to project": the saved colour is in the project it names, on a blank design and beside an
// existing palette, and the project page draws it.
//
// Seen to fail: without tintSavePatch in saveTints (both cases: the project page shows no ramp of the typed colour).
import { test, expect } from './base.js'
import { go, watch, signIn, openTintControls, openProjectFromDashboard } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { tintRampForHex } from '../../src/utils/tintRamp.js'
import { tintsFor } from '../../src/utils/projectTints.js'

const OWN = '#2A60E8'
const TYPED = '#F97316'
const hexes = (hex) => tintRampForHex(hex, 11).map((s) => s.hex.toLowerCase())
const stored = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), key)
const drawn = (strip) => strip.locator('span').evaluateAll((els) => els.map((el) => `#${getComputedStyle(el).backgroundColor.match(/\d+/g).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`))

async function saveTyped(page, design, message) {
  await signIn(page, {})
  await page.addInitScript((d) => {
    if (sessionStorage.getItem('tint-seeded')) return
    sessionStorage.setItem('tint-seeded', '1')
    localStorage.setItem('vs-current-design', d)
  }, JSON.stringify(design))
  await go(page, '/create/tint')
  await openTintControls(page)
  await page.getByRole('textbox', { name: 'Base colour 1 hex' }).fill(TYPED)
  // Escape in the hex field answers the field first, so the sheet is closed by its own button.
  if (page.viewportSize().width < 768) await page.getByRole('button', { name: 'Close controls' }).click()
  // Saving before the account has loaded asks a member to sign up.
  await expect(page.getByRole('button', { name: 'Account and settings' })).toBeVisible()
  await page.locator('.tl-export-btn').click()
  await page.getByRole('menuitem', { name: 'Save to project', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save tints to a project' })
  await dialog.getByRole('textbox', { name: 'Project name' }).fill('Kept tints')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText(message)).toBeVisible()
  const saved = Object.values(await stored(page, 'vs-projects'))[0][0].design
  await go(page, '/projects')
  await openProjectFromDashboard(page, 'Kept tints')
  return saved
}

for (const [width, height] of [[390, 664], [1440, 900]]) {
  test.describe(`Tint save at ${width}`, () => {
    test.use({ viewport: { width, height } })

    test('a blank design gets the typed colour as its palette, with its ramp', async ({ page }) => {
      watch(page, `new designer saving a tint at ${width}px`)
      const saved = await saveTyped(page, DEFAULT_DESIGN, `Saved to Kept tints. ${TYPED} is its first colour, with these tints.`)
      expect(saved.palette.colors).toEqual([TYPED])
      await expect(page.locator('.pjv-pal').first()).toHaveAccessibleName(`Palette: ${TYPED}`)
      await expect(page.locator('.pjv-tn')).toHaveCount(1)
      expect(await drawn(page.locator('.pjv-tn'))).toEqual(hexes(TYPED))
    })

    test('a colour outside the palette is kept beside the project ramp and reopens', async ({ page }) => {
      watch(page, `designer keeping a second ramp at ${width}px`)
      const design = { ...DEFAULT_DESIGN, palette: { base: OWN, harmony: 'auto', colors: [OWN] }, tints: tintsFor(OWN) }
      const saved = await saveTyped(page, design, `Saved to Kept tints. Tints of ${TYPED} kept; the palette is unchanged.`)
      expect(saved.palette.colors).toEqual([OWN])
      expect(saved.tints.from).toBe(OWN)
      const strips = page.locator('.pjv-tn')
      await expect(strips).toHaveCount(2)
      expect(await drawn(strips.nth(0))).toEqual(hexes(OWN))
      expect(await drawn(strips.nth(1))).toEqual(hexes(TYPED))

      await page.locator('a.pjv-go').first().click()
      await expect.poll(async () => (await stored(page, 'vs-current-design')).keptTints?.open).toBe(TYPED)
      await go(page, '/create/tint')
      await expect(page.locator('.tt-cell[data-yours="true"]')).toHaveAttribute('title', `500 · ${TYPED}`)
      await page.waitForTimeout(700)
      expect((await stored(page, 'vs-current-design')).tints.from).toBe(OWN)
    })
  })
}

test('at the free limit the save is refused, and neither the projects nor the working design change', async ({ page }) => {
  watch(page, 'free designer saving a tint with no project slot left')
  await signIn(page, { projects: 3 })
  await go(page, '/create/tint')
  await openTintControls(page)
  await page.getByRole('textbox', { name: 'Base colour 1 hex' }).fill(TYPED)
  // Saving before the account has loaded asks a member to sign up.
  await expect(page.getByRole('button', { name: 'Account and settings' })).toBeVisible()
  await page.locator('.tl-export-btn').click()
  await page.getByRole('menuitem', { name: 'Save to project', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save tints to a project' })
  await dialog.getByRole('textbox', { name: 'Project name' }).fill('One too many')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(dialog.getByTestId('project-save-refusal')).toContainText('3 projects')
  expect(Object.values(await stored(page, 'vs-projects'))[0]).toHaveLength(3)
  expect((await stored(page, 'vs-current-design'))?.keptTints).toBeUndefined()
})
