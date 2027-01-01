// THE ICON EDITOR'S SETTINGS ARE SET APART BY A GAP, NOT HAIRLINES. The line controls are in spec 180.
//
// HOW TO SEE IT FAIL (src/styles/pages/icon-editor.css): give a section a border-top, or drop the gap.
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
  await expect(page.locator('.ied-ln-b').first()).toBeVisible({ timeout: 20_000 })
  return { ctx, page }
}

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
