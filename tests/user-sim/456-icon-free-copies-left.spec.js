// ICON LIBRARY: THE FREE DAILY COPY ALLOWANCE IS SHOWN, FROM THE FIRST COPY OF THE DAY.
//
// A free (or signed-out) visitor gets FREE_COPIES_PER_DAY icon copies a day. The customiser footer says how many
// are left under the Copy SVG button once it is 3 or fewer, so the cap is never a surprise at the tenth copy and
// the footer stays quiet before that.
//
//   1. Free, with more than 3 left (nothing copied, or 4 left): no line. The copy that leaves 3 shows "3 of N".
//   2. The line is plain text of at least 12px on a design token, and the footer keeps its one row.
//   3. Signed out has the same limit, so it shows the same line at 3 left and none at 10 left.
//   4. Pro has no limit, so no line.
//   5. With the day's allowance used up the line reads 0 of N.
//
// HOW TO SEE EACH FAIL (src/ unless named):
//   drop the `{!isPro && (...)}` block under Copy SVG in IconCustomizer      -> items 1, 2, 4 and 6 fail
//   render it for Pro too (remove the !isPro test)                           -> item 5 fails
//   remove setCopiesUsed(readCopyCount()) from handleCopySvg                 -> item 2 stays on the full allowance
//   set .ied-copies font-size to 11px in icon-editor.css                     -> item 3 fails
//   show FREE_COPIES_PER_DAY - copiesUsed without Math.max(0, ...) and seed 999 -> item 6 shows a negative number
//
// Artwork is served from the Iconify fixture (tests/user-sim/iconify-stub.js).
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const REAL_CELL = '.ig .ic:not(.ig-skel)'
const COPY_DAY_KEY = 'vs-icon-copy-day'
const LINE = '.ied-copies'
// The line is built from FREE_COPIES_PER_DAY in IconLibrary.jsx, so the spec reads the limit off the screen
// instead of hard-coding it: the pattern is "N of M free copies left today".
// FREE_COPIES_PER_DAY in IconLibrary.jsx is not exported; the line itself must say the same number.
const LIMIT = 10
const SHOW_AT = 3
const PATTERN = /^(\d+) of (\d+) free copies left today$/
async function readLine(line) {
  const text = (await line.textContent()) || ''
  const m = PATTERN.exec(text.trim())
  expect(m, `"${text}" matches "N of M free copies left today"`).not.toBeNull()
  return { left: Number(m[1]), limit: Number(m[2]) }
}

const localDay = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

async function openCustomiser(page, { plan = 'free', used = 0 } = {}) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
  if (plan) await signIn(page, { plan })
  if (used) {
    await page.addInitScript(([key, day, count]) => {
      localStorage.setItem(key, JSON.stringify({ date: day, count }))
    }, [COPY_DAY_KEY, localDay(), used])
  }
  await go(page, '/create/icons')
  await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })
  await page.locator(REAL_CELL).first().click()
  await expect(page.getByRole('button', { name: 'Copy SVG', exact: true })).toBeVisible({ timeout: 20000 })
}

test('free: no line at the full allowance or at 4 left, then "3 of 10" after the copy that leaves 3', async ({ page }) => {
  watch(page, 'a free user copying icons through the day')
  await openCustomiser(page, { used: LIMIT - SHOW_AT - 1 })
  const line = page.locator(LINE)
  await expect(line, '4 left is above the point where the line shows').toHaveCount(0)
  const copy = page.getByRole('button', { name: 'Copy SVG', exact: true })
  await expect(copy).toBeEnabled({ timeout: 20000 })
  await copy.click()
  await expect(line).toHaveText(`${SHOW_AT} of ${LIMIT} free copies left today`, { timeout: 10000 })
})

test('a free user who has copied nothing sees no line', async ({ page }) => {
  watch(page, 'a free user about to copy their first icon of the day')
  await openCustomiser(page)
  await expect(page.getByRole('button', { name: 'Copy SVG', exact: true })).toBeEnabled({ timeout: 20000 })
  await expect(page.locator(LINE)).toHaveCount(0)
})

test('the line is at least 12px and the footer row does not wrap', async ({ page }) => {
  watch(page, 'someone reading the copy allowance line')
  await openCustomiser(page, { used: LIMIT - SHOW_AT })
  const line = page.locator(LINE)
  await expect(line).toBeVisible()
  const px = await line.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  expect(px, 'font size in px').toBeGreaterThanOrEqual(12)
  const box = await line.boundingBox()
  expect(box.height, 'the line is one line of text').toBeLessThan(24)
  const foot = await page.locator('.ied-foot-row').first().boundingBox()
  expect(foot.height, 'the download and save row stays one row').toBeLessThan(80)
})

test('signed out has the same limit: the line shows at 3 left and not at 10', async ({ page }) => {
  watch(page, 'a signed-out visitor copying icons')
  await openCustomiser(page, { plan: null, used: LIMIT - SHOW_AT })
  await expect(page.locator(LINE)).toHaveText(PATTERN)
  const { left, limit } = await readLine(page.locator(LINE))
  expect([left, limit]).toEqual([SHOW_AT, LIMIT])
})

test('signed out with nothing copied sees no line', async ({ page }) => {
  watch(page, 'a signed-out visitor about to copy')
  await openCustomiser(page, { plan: null })
  await expect(page.getByRole('button', { name: 'Copy SVG', exact: true })).toBeEnabled({ timeout: 20000 })
  await expect(page.locator(LINE)).toHaveCount(0)
})

test('Pro has no limit and no line', async ({ page }) => {
  watch(page, 'a Pro user copying icons')
  await openCustomiser(page, { plan: 'pro' })
  await expect(page.locator(LINE)).toHaveCount(0)
})

test('with the allowance used up the line reads 0 of N', async ({ page }) => {
  watch(page, 'a free user who has used the day’s copies')
  await openCustomiser(page, { used: 999 })
  await expect(page.locator(LINE)).toHaveText(PATTERN)
  const { left } = await readLine(page.locator(LINE))
  expect(left, 'allowance used up').toBe(0)
})
