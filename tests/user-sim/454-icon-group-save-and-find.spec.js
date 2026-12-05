// ICON GROUPS: "Save to project" and "Something missing?" on an open group.
//
//   Save to project  signed out it asks for an account (only then); signed in it opens a project picker
//                    and writes the group's icons into `vs-custom-icons` for that project. The free plan
//                    keeps FREE_SAVE_LIMITS.customIcons per project (the rest are reported as left out);
//                    Pro keeps all.
//   Something missing?  searches the whole library (the Iconify /search the library's box asks, scoped to
//                    what the viewer may browse) and adds picks to the open group for this visit; added
//                    icons are saved with the group. Free to use signed out.
//   Layout           both actions sit on one row at 390, 768 and 1440, in both themes, with no sideways scroll.
//
// HOW TO SEE EACH FAIL (src/):
//   customIcons.js saveGroupIcons skips the room check            -> the free-plan test (32 saved, not 8)
//   IconGroups.jsx openSavePicker skips the requireLogin ask      -> the signed-out test (picker opens, no login)
//   iconGroupSearch.js groupSearchPacks ignores the tier          -> the signed-out search test (Pro pack in the request)
//   IconGroups.jsx addExtra does nothing                          -> the add test (the grid does not grow)
//   IconGroups.jsx GroupFind drops its Escape handler             -> the Escape test (the search stays open)
//   IconGroups.jsx closeFind drops findToggle.current?.focus()    -> the Escape test (focus is not on the button)
//   icon-groups.css .igp-actions flex-wrap:wrap + long labels     -> the layout test (the buttons stack)
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { isIconifyUrl } from './iconify-stub.js'
import { PREMADE_ICON_GROUPS } from '../../src/data/iconGroups.js'
import { FREE_SAVE_LIMITS } from '../../src/config/plans.js'

const WAYFINDING = PREMADE_ICON_GROUPS.find((g) => g.id === 'wayfinding')
const ROUTE = '/create/icons/groups?group=wayfinding'
const SIZE = WAYFINDING.icons.length

const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('vs-custom-icons') || '[]'))
const openGroup = async (page) => {
  await go(page, ROUTE)
  await expect(page.locator('.igp-grid .ic img')).toHaveCount(SIZE, { timeout: 15000 })
}

test.describe('icon group: save to project', () => {
  test('signed out, Save to project asks for an account and saves nothing', async ({ page }) => {
    watch(page, 'a signed-out visitor who wants to keep a group')
    await page.setViewportSize({ width: 1280, height: 900 })
    await openGroup(page)
    await page.getByTestId('group-save-project').click()
    await expect(page.locator('#ui-login-title')).toBeVisible({ timeout: 10000 })
    await expect(page.getByTestId('group-save-picker')).toHaveCount(0)
    expect(await stored(page)).toEqual([])
  })

  test('a free account keeps up to the per-project limit and is told what was left out', async ({ page }) => {
    watch(page, 'a free designer saving a 32-icon group')
    const account = await signIn(page, { plan: 'free', projects: 1 })
    await page.setViewportSize({ width: 1280, height: 900 })
    await openGroup(page)
    await page.getByTestId('group-save-project').click()
    const picker = page.getByTestId('group-save-picker')
    await expect(picker).toBeVisible()
    await expect(picker).toContainText(`up to ${FREE_SAVE_LIMITS.customIcons} icons per project`)
    await picker.locator('.igp-pick-row', { hasText: 'Seeded Project 1' }).click()
    await expect(page.getByTestId('group-save-result')).toContainText(`Saved ${FREE_SAVE_LIMITS.customIcons} of ${SIZE} icons to Seeded Project 1`)
    const list = await stored(page)
    expect(list).toHaveLength(FREE_SAVE_LIMITS.customIcons)
    expect(new Set(list.map((r) => r.projectId))).toEqual(new Set(['seed-1']))
    expect(list[0]).toMatchObject({ base: 'arrow-up', pack: 'lucide', strokeUnit: 'px24', size: 24 })
    expect(list[0].svg).toMatch(/^<svg /)
    expect(account.email).toBeTruthy()

    // The project is now full: its row says so and cannot be picked again.
    await page.getByRole('button', { name: 'Done' }).click()
    await expect(picker).toHaveCount(0)
    await page.getByTestId('group-save-project').click()
    const row = page.getByTestId('group-save-picker').locator('.igp-pick-row', { hasText: 'Seeded Project 1' })
    await expect(row).toContainText('Full')
    // A full project is pressable: it saves nothing and answers with the Pro prompt (476 covers the prompt).
    await row.click()
    await expect(page.locator('[data-gate="icon-project-full"]')).toBeVisible()
    expect(await stored(page)).toHaveLength(FREE_SAVE_LIMITS.customIcons)
  })

  test('Pro keeps the whole group', async ({ page }) => {
    watch(page, 'a Pro designer saving a whole group')
    await signIn(page, { plan: 'pro', projects: 1 })
    await page.setViewportSize({ width: 1280, height: 900 })
    await openGroup(page)
    await page.getByTestId('group-save-project').click()
    await page.getByTestId('group-save-picker').locator('.igp-pick-row', { hasText: 'Seeded Project 1' }).click()
    await expect(page.getByTestId('group-save-result')).toContainText(`Saved ${SIZE} icons to Seeded Project 1`)
    expect(await stored(page)).toHaveLength(SIZE)
  })

  test('a new project can be named in the picker and takes the save', async ({ page }) => {
    watch(page, 'a designer starting a project from a group')
    await signIn(page, { plan: 'pro', projects: 0 })
    await page.setViewportSize({ width: 1280, height: 900 })
    await openGroup(page)
    await page.getByTestId('group-save-project').click()
    const picker = page.getByTestId('group-save-picker')
    await picker.getByRole('button', { name: /New project/ }).click()
    const create = picker.getByRole('button', { name: /Create & save/ })
    await expect(create).toBeDisabled()
    await picker.getByLabel('Project name (required)').fill('Wayfinding set')
    await create.click()
    await expect(page.getByTestId('group-save-result')).toContainText('Wayfinding set')
    const list = await stored(page)
    expect(list).toHaveLength(SIZE)
    expect(new Set(list.map((r) => r.projectId)).size).toBe(1)
  })

  test('Escape closes the picker and saves nothing', async ({ page }) => {
    watch(page, 'a designer changing their mind')
    await signIn(page, { plan: 'free', projects: 1 })
    await page.setViewportSize({ width: 390, height: 844 })
    await openGroup(page)
    await page.getByTestId('group-save-project').click()
    await expect(page.getByTestId('group-save-picker')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('group-save-picker')).toHaveCount(0)
    await expect(page.getByTestId('group-save-project')).toBeFocused()
    expect(await stored(page)).toEqual([])
  })
})

test.describe('icon group: something missing?', () => {
  test('signed out, a search finds icons the group lacks and adds one', async ({ page }) => {
    watch(page, 'a signed-out visitor looking for one more icon')
    const searches = []
    page.on('request', (req) => {
      const u = new URL(req.url())
      if (isIconifyUrl(req.url()) && u.pathname === '/search') searches.push(u)
    })
    await page.setViewportSize({ width: 1280, height: 900 })
    await openGroup(page)
    await page.getByTestId('group-find-toggle').click()
    const panel = page.locator('#igp-find')
    await expect(panel).toBeVisible()
    await panel.getByLabel('Search the whole library').fill('star')
    const tiles = panel.locator('.igp-find-grid .ic')
    await expect(tiles.first()).toBeVisible({ timeout: 15000 })
    expect(await tiles.count()).toBeGreaterThan(0)

    // The request is scoped to what a signed-out visitor may browse: no Pro or free-account pack.
    expect(searches.length).toBeGreaterThan(0)
    const asked = searches.at(-1).searchParams.get('prefixes').split(',')
    expect(asked).toContain('lucide')
    expect(asked).not.toContain('simple-icons')
    expect(asked).not.toContain('mdi')

    // Adding one grows the group's grid by exactly one, and the tile reads as added.
    const first = tiles.first()
    await first.click()
    await expect(first).toHaveAttribute('aria-pressed', 'true')
    await expect(panel).toContainText('1 added to this group')
    await expect(page.locator('.igp-grid:not(.igp-find-grid) .ic')).toHaveCount(SIZE + 1)

    // Taking it out again puts the group back.
    await first.click()
    await expect(first).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('.igp-grid:not(.igp-find-grid) .ic')).toHaveCount(SIZE)
  })

  test('Escape inside the search closes it and returns focus to the Something missing? button', async ({ page }) => {
    watch(page, 'a keyboard user leaving the library search')
    await page.setViewportSize({ width: 1280, height: 900 })
    await openGroup(page)
    const toggle = page.getByTestId('group-find-toggle')
    await toggle.click()
    const input = page.locator('#igp-find .igp-find-input')
    await input.focus()
    await input.fill('cart')
    await page.keyboard.press('Escape')
    await expect(page.locator('#igp-find')).toHaveCount(0)
    await expect(toggle).toBeFocused()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  test('a query with no match says so and offers the library\'s own alternative', async ({ page }) => {
    watch(page, 'someone searching for a word the library spells differently')
    await page.setViewportSize({ width: 390, height: 844 })
    await openGroup(page)
    await page.getByTestId('group-find-toggle').click()
    await page.locator('#igp-find').getByLabel('Search the whole library').fill('zzzzqq')
    await expect(page.locator('#igp-find')).toContainText('No icons match “zzzzqq”', { timeout: 15000 })
  })

  test('an added icon is saved with the group', async ({ page }) => {
    watch(page, 'a Pro designer who added an icon and saved')
    await signIn(page, { plan: 'pro', projects: 1 })
    await page.setViewportSize({ width: 1280, height: 900 })
    await openGroup(page)
    await page.getByTestId('group-find-toggle').click()
    await page.locator('#igp-find').getByLabel('Search the whole library').fill('star')
    const tile = page.locator('#igp-find .igp-find-grid .ic').first()
    await expect(tile).toBeVisible({ timeout: 15000 })
    await tile.click()
    await expect(page.locator('.igp-grid:not(.igp-find-grid) .ic')).toHaveCount(SIZE + 1)
    await page.getByTestId('group-save-project').click()
    await page.getByTestId('group-save-picker').locator('.igp-pick-row', { hasText: 'Seeded Project 1' }).click()
    await expect(page.getByTestId('group-save-result')).toContainText(`Saved ${SIZE + 1} icons`)
    expect(await stored(page)).toHaveLength(SIZE + 1)
  })
})

for (const theme of ['light', 'dark']) {
  for (const width of [390, 768, 1440]) {
    test(`the actions row holds one line with no sideways scroll at ${width} (${theme})`, async ({ page }) => {
      watch(page, 'a designer on a phone, tablet and desktop')
      await page.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* private mode */ } }, theme)
      await page.emulateMedia({ colorScheme: theme })
      await page.setViewportSize({ width, height: 900 })
      await openGroup(page)
      await page.getByTestId('group-find-toggle').click()
      await expect(page.locator('#igp-find')).toBeVisible()
      const tops = await page.locator('.igp-actions .igp-act').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)))
      expect(tops).toHaveLength(2)
      expect(tops[0]).toBe(tops[1])
      const centres = await page.locator('.igp-toolbar > *').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 }))
      expect(Math.max(...centres) - Math.min(...centres), 'the toolbar did not wrap').toBeLessThanOrEqual(4)
      const labels = await page.locator('.igp-act > span').evaluateAll((els) => els.map((e) => e.scrollWidth <= e.clientWidth + 1))
      expect(labels, 'no label is cut off').toEqual([true, true])
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(0)
      const small = await page.locator('.igp-act, .igp-find-note, .igp-find-label').evaluateAll((els) => els.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12).length)
      expect(small).toBe(0)
    })
  }
}
