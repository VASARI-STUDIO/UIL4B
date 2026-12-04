// ICON GROUPS: THE REVIEW FIXES, AS A PERSON MEETS THEM.
//
//   1. Export group says so when it cannot hand over the zip, and Try again works.
//   2. The save picker's limits are pressable and answer with the Pro prompt, not a dead row.
//   3. Copying from a group counts against the Icon Library's daily allowance and shows its limit prompt.
//   4. The stroke-weight control follows what the artwork is, not which pack it came from.
//   5. A glyph the service leaves out is reported, and Try again fetches it.
//
// The pure logic behind these is in tests/unit/icon-groups-review-fixes.test.js.
//
// MUTATIONS (src/; each turns the named test red):
//   IconGroups.jsx exportGroup: drop the catch that sets exportProblem           -> 1: no notice after a failed zip
//   IconGroups.jsx: the Refused for exportProblem passes no onRetry              -> 1: Try again does nothing
//   GroupSavePicker.jsx: New project row goes back to aria-disabled and no-op    -> 2: no prompt at the project limit
//   GroupSavePicker.jsx: a full project row goes back to `if (!full)` only        -> 2: no prompt on a full project
//   IconGroups.jsx copyIcon: remove the copyLimitReached check                   -> 3: a capped copy still writes
//   IconGroups.jsx copyIcon: remove bumpCopyCount()                              -> 3: the tally never moves
//   IconGroups.jsx: bump the tally for Pro too                                   -> 3: Pro's tally moves
//   IconGroups.jsx: strokable back to `packs.every(p in a pack list)`            -> 4: the control stays over fill artwork
//   iconGroupGlyphs.js loadGroupGlyphs: delete ASKED only `if (!ok)`             -> 5: Try again never fetches the missing name
//   IconGroups.jsx useGroupGlyphs: failed back to `!ok` alone                    -> 5: no notice for a missing glyph
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { answerIconifyBatches } from './iconify-stub.js'
import { PREMADE_ICON_GROUPS } from '../../src/data/iconGroups.js'
import { FREE_SAVE_LIMITS } from '../../src/config/plans.js'

const GROUP = PREMADE_ICON_GROUPS.find((g) => g.id === 'media')
const SIZE = GROUP.icons.length
const ROUTE = `/create/icons/groups?group=${GROUP.id}`
const COPY_DAY_KEY = 'vs-icon-copy-day'
const CELLS = '.igp-grid:not(.igp-find-grid) .ic'
const LINE_BODY = '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M5 12h14"/>'
const FILL_BODY = '<path fill="currentColor" d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z"/>'

const localDay = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const seedCopies = (page, count) => page.addInitScript(([key, day, n]) => {
  localStorage.setItem(key, JSON.stringify({ date: day, count: n }))
}, [COPY_DAY_KEY, localDay(), count])
const copiesToday = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{"count":0}').count, COPY_DAY_KEY)

const openGroup = async (page) => {
  await go(page, ROUTE)
  await expect(page.locator(`${CELLS} img`)).toHaveCount(SIZE, { timeout: 15000 })
}

/** Count and capture files handed over by an anchor with `download`. */
async function watchDownloads(page) {
  await page.evaluate(() => {
    window.__dl = []
    const real = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function patched() {
      if (this.hasAttribute('download')) window.__dl.push({ name: this.getAttribute('download') })
      return real.apply(this, arguments)
    }
  })
}

test.describe('icon groups: export failure', () => {
  test('1. a zip that cannot be built says so, and Try again hands it over', async ({ page }) => {
    watch(page, 'a designer exporting a group while the browser refuses to build the file')
    await signIn(page, { plan: 'free' })
    await page.setViewportSize({ width: 1280, height: 900 })
    await openGroup(page)
    await watchDownloads(page)
    // The browser refuses to make the download link's address, the way a full disk or a locked-down profile does.
    await page.evaluate(() => {
      window.__realCreate = URL.createObjectURL
      URL.createObjectURL = () => { throw new Error('refused') }
    })
    await page.getByRole('button', { name: 'Export group' }).click()
    const notice = page.locator('.ig-notice')
    await expect(notice).toContainText('Couldn’t build the zip file', { timeout: 15000 })
    expect(await page.evaluate(() => window.__dl.length)).toBe(0)
    // The page is usable again: the button is not stuck on busy.
    await expect(page.getByRole('button', { name: 'Export group' })).toBeEnabled()

    await page.evaluate(() => { URL.createObjectURL = window.__realCreate })
    await notice.getByRole('button', { name: 'Try again' }).click()
    await expect.poll(() => page.evaluate(() => window.__dl[0]?.name || ''), { timeout: 15000 }).toBe(`${GROUP.id}-icons.zip`)
    await expect(page.locator('.ig-notice')).toHaveCount(0)
  })
})

test.describe('icon groups: save picker limits', () => {
  test('2. at the free project limit, New project opens the Pro prompt', async ({ page }) => {
    watch(page, 'a free designer with the most projects the free plan allows')
    await signIn(page, { plan: 'free', projects: FREE_SAVE_LIMITS.projects })
    await page.setViewportSize({ width: 390, height: 844 })
    await openGroup(page)
    await page.getByTestId('group-save-project').click()
    const picker = page.getByTestId('group-save-picker')
    const row = picker.getByRole('button', { name: /New project/ })
    await expect(row).not.toHaveAttribute('aria-disabled', 'true')
    await row.click()
    await expect(page.locator('[data-gate="icon-projects"]')).toBeVisible({ timeout: 10000 })
    await expect(picker).toHaveCount(0)
  })

  test('2. a project that is full takes the press and opens the Pro prompt', async ({ page }) => {
    watch(page, 'a free designer whose project already holds the most icons the free plan keeps')
    await signIn(page, { plan: 'free', projects: 1 })
    await page.setViewportSize({ width: 1280, height: 900 })
    await openGroup(page)
    await page.getByTestId('group-save-project').click()
    await page.getByTestId('group-save-picker').locator('.igp-pick-row', { hasText: 'Seeded Project 1' }).click()
    await expect(page.getByTestId('group-save-result')).toContainText('Seeded Project 1')
    await page.getByRole('button', { name: 'Done' }).click()

    await page.getByTestId('group-save-project').click()
    const row = page.getByTestId('group-save-picker').locator('.igp-pick-row', { hasText: 'Seeded Project 1' })
    await expect(row).toContainText('Full')
    await row.click()
    await expect(page.locator('[data-gate="icon-project-full"]')).toBeVisible({ timeout: 10000 })
    // Nothing more was saved by the press.
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('vs-custom-icons') || '[]').length)
    expect(stored).toBe(FREE_SAVE_LIMITS.customIcons)
  })
})

test.describe('icon groups: the daily copy allowance', () => {
  test('3. with the day\'s copies used up, a copy writes nothing and opens the limit prompt', async ({ page }) => {
    watch(page, 'a free designer who has used the day\'s copies in the library')
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
    await seedCopies(page, 10)
    await page.setViewportSize({ width: 1280, height: 900 })
    await openGroup(page)
    await page.evaluate(() => navigator.clipboard.writeText('untouched'))
    await page.locator(CELLS).first().click()
    await expect(page.locator('[data-gate="icon-copies"]')).toBeVisible({ timeout: 10000 })
    await expect(page.locator('[data-gate="icon-copies"]')).toContainText('free copy limit')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('untouched')
    expect(await copiesToday(page)).toBe(10)
  })

  test('3. a copy from a group is counted, and the one after the last allowed copy is refused', async ({ page }) => {
    watch(page, 'a free designer copying the last icon of the day from a group')
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
    await seedCopies(page, 9)
    await page.setViewportSize({ width: 1280, height: 900 })
    await openGroup(page)
    await page.locator(CELLS).first().click()
    await expect.poll(() => copiesToday(page)).toBe(10)
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^<svg /)
    await page.locator(CELLS).nth(1).click()
    await expect(page.locator('[data-gate="icon-copies"]')).toBeVisible({ timeout: 10000 })
    expect(await copiesToday(page)).toBe(10)
  })

  test('3. Pro copies without limit and the tally does not move', async ({ page }) => {
    watch(page, 'a Pro designer copying from a group')
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
    await signIn(page, { plan: 'pro' })
    await seedCopies(page, 10)
    await page.setViewportSize({ width: 1280, height: 900 })
    await openGroup(page)
    await page.locator(CELLS).first().click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/^<svg /)
    await expect(page.locator('[data-gate="icon-copies"]')).toHaveCount(0)
    expect(await copiesToday(page)).toBe(10)
  })
})

test.describe('icon groups: the stroke control', () => {
  const STROKE = (page) => page.getByRole('group', { name: 'Stroke weight' })

  test('4. line artwork offers the weight control', async ({ page }) => {
    watch(page, 'someone opening a group of line icons')
    await answerIconifyBatches(page, () => LINE_BODY)
    await page.setViewportSize({ width: 1280, height: 900 })
    await openGroup(page)
    await expect(STROKE(page)).toBeVisible()
  })

  test('4. artwork drawn with fills has no line to change, whichever pack it came from', async ({ page }) => {
    watch(page, 'someone opening a group whose artwork arrives as filled shapes')
    await answerIconifyBatches(page, () => FILL_BODY)
    await page.setViewportSize({ width: 1280, height: 900 })
    await openGroup(page)
    await expect(STROKE(page)).toHaveCount(0)
  })
})

test.describe('icon groups: a glyph the service leaves out', () => {
  test('5. it is reported with Try again, and Try again fetches it', async ({ page }) => {
    watch(page, 'someone opening a group while the service answers without one icon')
    const leftOut = GROUP.icons[0].split(':')[1]
    let withhold = true
    const seen = await answerIconifyBatches(page, (_pack, name) => (withhold && name === leftOut ? null : LINE_BODY))
    await page.setViewportSize({ width: 1280, height: 900 })
    await go(page, ROUTE)
    await expect(page.locator(`${CELLS} img`)).toHaveCount(SIZE - 1, { timeout: 15000 })
    const notice = page.locator('.ig-notice')
    await expect(notice).toBeVisible()
    await expect(page.getByRole('button', { name: 'Export group' })).toBeEnabled()

    withhold = false
    const before = seen.length
    await notice.getByRole('button', { name: 'Try again' }).click()
    await expect(page.locator(`${CELLS} img`)).toHaveCount(SIZE, { timeout: 15000 })
    await expect(page.locator('.ig-notice')).toHaveCount(0)
    // Only what was missing was asked for again.
    const again = seen.slice(before).flatMap((r) => r.names)
    expect(again).toEqual([leftOut])
  })
})
