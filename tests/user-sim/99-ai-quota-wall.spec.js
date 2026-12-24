// The AI allowance at the wall: when it resets, said truthfully, and where
// Free goes from there.
//
// Before: "It resets at midnight." The server's day is UTC (api/ai.js keys the
// bucket on the function's clock), so that was 10 am in Brisbane. And the wall
// offered no way to the plans page, the one moment someone on Free wants it.
//
// The daily count is seeded in this browser's usage tracker, which the meter
// reads until the first server response, so no /api/ai call is needed.
import { test, expect } from './base.js'
import { go, signIn } from './helpers.js'
import { AI_LIMITS } from '../../src/config/plans.js'

async function exhaustToday(page, used) {
  await page.addInitScript((n) => {
    const d = new Date()
    const key = `vs-usage-alt-text-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    localStorage.setItem(key, String(n))
  }, used)
}

test('Free at the daily wall: the reset in UTC, and a way to the plans', async ({ page }) => {
  await signIn(page, { plan: 'free' })
  await exhaustToday(page, AI_LIMITS.free.daily)
  await go(page, '/create/alt-text')

  const msg = page.locator('.quota-msg--out')
  await expect(msg).toContainText(/^Your next \d+ AI generations arrive (today|tomorrow) at /)
  await expect(msg).not.toContainText('midnight')
  const proLine = page.locator('.quota-msg:not(.quota-msg--out)')
  await expect(proLine).toContainText(`Pro gives you ${AI_LIMITS.pro.daily} a day.`)
  // One Pro control for the meter: the page's button or the link, under one name.
  const plans = page.getByRole('link', { name: 'See what Pro adds' }).filter({ visible: true })
  for (const size of [{ width: 390, height: 664 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(size)
    await expect(plans, `Pro controls at ${size.width}`).toHaveCount(1)
    await expect(plans).toHaveAttribute('href', '/plans')
  }
})

test('Pro at the wall is told when it resets, and is not sold the plan they have', async ({ page }) => {
  await signIn(page, { plan: 'pro' })
  await exhaustToday(page, AI_LIMITS.pro.daily)
  await go(page, '/create/alt-text')

  await expect(page.locator('.quota-msg')).toContainText(/^Your next \d+ AI generations arrive (today|tomorrow) at /)
  await expect(page.locator('.quota-link')).toHaveCount(0)
})
