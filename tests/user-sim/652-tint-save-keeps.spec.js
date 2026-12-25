// /create/tint "Save to project": the saved colour is in the project it names, on a blank design and beside an
// existing palette, and the project page draws it.
//
// Seen to fail: without tintSavePatch in saveTints (both cases: the project page shows no ramp of the typed colour).
import fs from 'node:fs'
import { test, expect } from './base.js'
import { go, watch, signIn, openTintControls, openProjectFromDashboard, tintOption, tintRamp, tintYours, tintHexField, tintExport } from './helpers.js'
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
  await page.getByRole('textbox', { name: /^Your colour, step \d+$/ }).fill(TYPED)
  // Escape in the hex field answers the field first, so the sheet is closed by its own button.
  if (page.viewportSize().width < 768) await page.locator('.tn .tf-panel .tf-done').click()
  // Saving before the account has loaded asks a member to sign up.
  await expect(page.getByRole('button', { name: 'Account and settings' })).toBeVisible()
  await tintExport(page, 'Save to project')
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
      await expect(tintYours(page)).toHaveAttribute('data-step', '500')
      await expect.poll(async () => (await tintRamp(page))[Math.floor((await tintRamp(page)).length / 2)]).toBeTruthy()
      await expect(tintHexField(page)).toHaveValue(TYPED)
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
  await page.getByRole('textbox', { name: /^Your colour, step \d+$/ }).fill(TYPED)
  // Saving before the account has loaded asks a member to sign up.
  await expect(page.getByRole('button', { name: 'Account and settings' })).toBeVisible()
  await tintExport(page, 'Save to project')
  const dialog = page.getByRole('dialog', { name: 'Save tints to a project' })
  await dialog.getByRole('textbox', { name: 'Project name' }).fill('One too many')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(dialog.getByTestId('project-save-refusal')).toContainText('3 projects')
  expect(Object.values(await stored(page, 'vs-projects'))[0]).toHaveLength(3)
  expect((await stored(page, 'vs-current-design'))?.keptTints).toBeUndefined()
})

const blueDesign = () => ({ ...DEFAULT_DESIGN, palette: { base: OWN, harmony: 'auto', colors: [OWN] }, tints: tintsFor(OWN) })
const accountButton = (page) => page.getByRole('button', { name: 'Account and settings' })
const saveDialog = (page) => page.getByRole('dialog', { name: 'Save tints to a project' })

async function chooseSave(page) {
  await tintExport(page, 'Save to project')
}

async function saveAs(page, name) {
  await chooseSave(page)
  await saveDialog(page).getByRole('textbox', { name: 'Project name' }).fill(name)
  await saveDialog(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(saveDialog(page)).toBeHidden()
}

test('a second save in one visit keeps the own ramp saved just before it', async ({ page }) => {
  watch(page, 'designer saving two ramps without leaving Tint')
  await signIn(page, {})
  await page.addInitScript((d) => localStorage.setItem('vs-current-design', d), JSON.stringify(blueDesign()))
  await go(page, '/create/tint')
  await expect(accountButton(page)).toBeVisible()
  await tintOption(page, 'Steps', '9').click()
  await expect(page.locator('.tn-scale .tn-c')).toHaveCount(9)
  await saveAs(page, 'First')
  await page.getByRole('textbox', { name: /^Your colour, step \d+$/ }).fill(TYPED)
  await expect(tintYours(page)).toHaveAttribute('data-step', '500')
      await expect.poll(async () => (await tintRamp(page))[Math.floor((await tintRamp(page)).length / 2)]).toBeTruthy()
      await expect(tintHexField(page)).toHaveValue(TYPED)
  await saveAs(page, 'Second')
  const second = Object.values(await stored(page, 'vs-projects'))[0].find((p) => p.name === 'Second').design
  expect(second.tints.from).toBe(OWN)
  expect(second.tints.scale.map((c) => c.toLowerCase())).toEqual(tintRampForHex(OWN, 9).map((s) => s.hex.toLowerCase()))
  expect(second.keptTints.ramps.map((r) => [r.from, r.scale.length])).toEqual([[TYPED, 9]])
})

test('a kept colour made active draws the same ramp on the project page as it copies and downloads', async ({ page, context }) => {
  watch(page, 'designer switching the active colour to one with a kept ramp')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const kept = tintRampForHex(TYPED, 13).map((s) => s.hex.toLowerCase())
  const design = { ...blueDesign(), palette: { base: OWN, harmony: 'auto', colors: [OWN, TYPED], activeIdx: 1 }, keptTints: { open: TYPED, ramps: [{ from: TYPED, scale: kept, curve: 0 }] } }
  const at = '2026-01-01T00:00:00.000Z'
  await signIn(page, { projects: [{ id: 'swapped', name: 'Swapped', design, createdAt: at, updatedAt: at }] })
  await go(page, '/projects')
  await openProjectFromDashboard(page, 'Swapped')
  const strips = page.locator('.pjv-tn')
  await expect(strips).toHaveCount(1)
  expect(await drawn(strips)).toEqual(kept)

  await page.getByRole('button', { name: 'Actions for Swapped' }).filter({ visible: true }).first().click()
  await page.getByRole('menuitem', { name: 'Copy CSS variables' }).click()
  await expect(page.locator('.toast-msg')).toHaveText('Copied')
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  const own = [...copied.matchAll(/--tint-\d+: (#[0-9a-f]{6});/gi)].map((m) => m[1].toLowerCase())
  expect(own).toEqual(kept)

  await page.locator('a.pjv-go').first().click()
  await expect.poll(async () => (await stored(page, 'vs-current-design'))?.source?.projectId).toBe('swapped')
  await go(page, '/create/tint')
  await expect(page.locator('.tn-scale .tn-c')).toHaveCount(13)
  await page.locator('.tl-export-btn').click()
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-export-item="download"]').click()])
  const file = fs.readFileSync(await download.path(), 'utf8')
  expect([...file.matchAll(/: (#[0-9a-f]{6});/gi)].map((m) => m[1].toLowerCase())).toEqual(kept)
})

test('Save pressed while a member is still loading waits for the account, then saves', async ({ page }) => {
  watch(page, 'member pressing Save before the account has arrived')
  await signIn(page, { authDelay: 4000 })
  await go(page, '/create/tint')
  await chooseSave(page)
  await expect(page.locator('.tl-export-btn'), 'the press came while the account was loading').toHaveAttribute('aria-busy', 'true')
  await expect(saveDialog(page)).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Create your free account' })).toHaveCount(0)
  await expect(page.locator('.tl-export-btn')).not.toHaveAttribute('aria-busy', 'true')
})

test('Save does not wait for ever on an account that never answers', async ({ page }) => {
  watch(page, 'member whose sign-in check stalls')
  await signIn(page, { authDelay: 60000 })
  await go(page, '/create/tint')
  await chooseSave(page)
  await expect(page.locator('.tl-export-btn')).toHaveAttribute('aria-busy', 'true')
  // After ACCOUNT_WAIT_MS (8s) the sign-up sheet is offered rather than nothing.
  await expect(page.getByRole('dialog', { name: 'Create your free account' })).toBeVisible({ timeout: 12000 })
  await expect(page.locator('.tl-export-btn')).not.toHaveAttribute('aria-busy', 'true')
})
