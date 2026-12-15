// THE ICON EDITOR'S SETTINGS ARE HAIRLINE SECTIONS, AND ENDS AND CORNERS IS A ROW THAT OPENS A GRID.
//
// Each setting in the inspector sits in its own section under a one-pixel rule. "Ends and corners"
// is one row; pressing it opens a three by three grid of the icon at every pairing (ends across,
// corners down). A Free viewer can press a Pro cell and gets that feature's popup; Escape closes
// the grid and returns focus to the row without closing the dialog.
//
// HOW TO SEE EACH FAIL (src/styles/pages/icon-editor.css, src/pages/IconLibrary.jsx):
//   delete the `.ied-secs>:not(.ied-jump):not(.ied-ctrow)` rule          -> "settings sit under hairlines"
//   render the grid without `hidden={!splitOpen}`                        -> "the grid is closed until the row is pressed"
//   drop the `splitOpenRef` branch from the Escape handler               -> "Escape closes the grid, not the dialog"
//   drop `data-opens-popup` from a Pro cell                              -> "arrow keys over a Pro cell do not open its popup"
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const PERSONA = 'someone setting the ends and corners of an icon'

async function open(browser, plan) {
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  watch(page, PERSONA)
  if (plan) await signIn(page, { plan })
  await go(page, '/create/icons')
  const cell = page.locator('.ig .ic').first()
  await expect(cell).toBeVisible({ timeout: 20_000 })
  await cell.click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.ied-tile svg').first()).toBeVisible({ timeout: 20_000 })
  return { ctx, page }
}

const row = (page) => page.getByRole('button', { name: /^Ends and corners/ })
const grid = (page) => page.getByRole('radiogroup', { name: 'Ends across, corners down' })

test('settings are set apart by a gap, not hairlines', async ({ browser }) => {
  const { ctx, page } = await open(browser, null)
  const gaps = await page.locator('.ied-secs > :not(.ied-jump):not(.ied-ctrow)').evaluateAll(
    (els) => els.filter(el => el.getClientRects().length > 0).map(el => { const cs = getComputedStyle(el); return { rule: cs.borderTopWidth, gap: parseFloat(cs.marginTop) } }),
  )
  expect(gaps.length, 'no sections found').toBeGreaterThan(2)
  expect(gaps.slice(1).every(g => g.gap >= 12), `a section sits too close to the one above: ${JSON.stringify(gaps)}`).toBe(true)
  expect(gaps.slice(1).every(g => g.rule === '0px'), `a section carries a rule: ${JSON.stringify(gaps)}`).toBe(true)
  await ctx.close()
})

test('the grid is closed until the row is pressed, then shows nine pairings', async ({ browser }) => {
  const { ctx, page } = await open(browser, null)
  await expect(row(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(grid(page)).toBeHidden()
  await row(page).click()
  await expect(grid(page)).toBeVisible()
  await expect(grid(page).getByRole('radio')).toHaveCount(9)
  await expect(grid(page).getByRole('radio', { name: 'Round ends, round corners' })).toHaveAttribute('aria-checked', 'true')
  await ctx.close()
})

test('a Free viewer pressing a Pro cell gets its popup and nothing changes', async ({ browser }) => {
  const { ctx, page } = await open(browser, 'free')
  await row(page).click()
  await grid(page).getByRole('radio', { name: 'Flat ends, bevel corners, Pro' }).click()
  await expect(page.getByRole('dialog', { name: 'Custom ends and corners are Pro', exact: true })).toBeVisible()
  await expect(grid(page).getByRole('radio', { name: 'Round ends, round corners' })).toHaveAttribute('aria-checked', 'true')
  await ctx.close()
})

test('arrow keys over a Pro cell move focus without opening its popup', async ({ browser }) => {
  const { ctx, page } = await open(browser, 'free')
  await row(page).click()
  await expect(grid(page)).toBeVisible()
  const start = grid(page).getByRole('radio', { name: 'Round ends, round corners' })
  await start.focus()
  await expect(start, 'the arrow key starts from a focused cell').toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(grid(page).getByRole('radio', { name: 'Square ends, round corners, Pro' })).toBeFocused()
  await expect(page.getByRole('dialog', { name: /is Pro$|are Pro$/ })).toHaveCount(0)
  await ctx.close()
})

test('Pro: a free-form pairing applies, Escape closes the grid, not the dialog', async ({ browser }) => {
  const { ctx, page } = await open(browser, 'pro')
  await row(page).click()
  await grid(page).getByRole('radio', { name: 'Flat ends, round corners' }).click()
  await expect(grid(page).getByRole('radio', { name: 'Flat ends, round corners' })).toHaveAttribute('aria-checked', 'true')
  await expect(row(page)).toContainText('Flat, round')
  await page.keyboard.press('Escape')
  await expect(row(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(row(page)).toBeFocused()
  await expect(page.locator('.ied')).toBeVisible()
  await ctx.close()
})
