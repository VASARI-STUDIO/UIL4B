// The activation funnel reaches Vercel Web Analytics for a SIGNED-OUT visitor
// (src/utils/productEvents.js). The Firestore counters only ever saw accounts.
//
// Read off window.vaq, the queue <Analytics /> installs: in a local build the
// Vercel script never loads, so every track() call stays in the queue where
// this can see its name and properties.
//
// Not rendered here: sign_up (needs a real new-account event) and
// checkout_started (needs Stripe's embedded checkout). Both are held to their
// call sites by tests/unit/product-events.test.js.
import { test, expect } from './base.js'
import { chooseColourSystem } from './palette-helpers.js'
import { go } from './helpers.js'

const events = (page) => page.evaluate(() => (window.vaq || [])
  .filter((q) => q[0] === 'event')
  .map((q) => ({ name: q[1].name, data: q[1].data || null })))

const named = async (page, name) => (await events(page)).filter((e) => e.name === name)

test('a signed-out visitor: first tool use and first export, once each', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await go(page, '/create/gradient')
  expect(await named(page, 'first_tool_used'), 'arriving is not using').toEqual([])

  // The toolbar's Copy CSS button.
  const copy = page.locator('.grd .grd-bar-copy')
  await expect(copy).toBeVisible()
  await copy.click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/gradient/i)

  await expect.poll(() => named(page, 'first_tool_used')).toEqual([{ name: 'first_tool_used', data: { tool: 'gradient' } }])
  await expect.poll(() => named(page, 'first_copy_export')).toEqual([{ name: 'first_copy_export', data: { tool: 'gradient' } }])

  await copy.click()
  await page.waitForTimeout(300)
  expect(await named(page, 'first_tool_used'), 'once per browser, not per click').toHaveLength(1)
  expect(await named(page, 'first_copy_export')).toHaveLength(1)

  // No property carries anything but the allowlisted ids.
  for (const e of await events(page)) {
    for (const key of Object.keys(e.data || {})) expect(['tool', 'kind', 'plan', 'gate', 'scene']).toContain(key)
  }
})

test('a signed-out visitor meeting a Pro gate is counted with the gate id', async ({ page }) => {
  await go(page, '/create/palette')
  await chooseColourSystem(page, 'Analogous')
  await expect(page.locator('.pg-dialog')).toBeVisible()
  await expect.poll(() => named(page, 'upgrade_gate_shown'))
    .toContainEqual({ name: 'upgrade_gate_shown', data: { gate: 'palette-harmony-system' } })
})

test('using, exporting and meeting Pro are counted, and the filter is ahead of them all', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await go(page, '/create/gradient')
  await page.locator('.grd .grd-bar-copy').click()
  await page.locator('.grd .grd-bar-copy').click()
  await expect.poll(() => named(page, 'export_made')).toHaveLength(2)
  expect((await named(page, 'export_made'))[0].data).toEqual({ tool: 'gradient', kind: 'copy', plan: 'free' })
  expect(await named(page, 'tool_used')).toEqual([{ name: 'tool_used', data: { tool: 'gradient' } }])

  await go(page, '/create/palette')
  await chooseColourSystem(page, 'Analogous')
  const popup = page.locator('.pg-dialog')
  await expect(popup).toBeVisible()
  expect(await named(page, 'upgrade_gate_clicked'), 'seeing is not pressing').toEqual([])
  await popup.getByRole('link', { name: 'See all plans' }).click()
  await expect.poll(() => named(page, 'upgrade_gate_clicked'))
    .toEqual([{ name: 'upgrade_gate_clicked', data: { gate: 'palette-harmony-system' } }])
  // A queued event is only filtered if the filter is in the queue, and this browser is automated, so it drops everything.
  expect(await page.evaluate(() => {
    const first = (name) => window.vaq.findIndex((q) => q[0] === name)
    return first('beforeSend') > -1 && first('beforeSend') < first('event') && window.vaq[first('beforeSend')][1]({ type: 'event', url: location.href }) === null
  })).toBe(true)
})

test('a search that finds nothing is counted once, without its words', async ({ page }) => {
  await go(page, '/discover/palettes')
  await page.locator('main').locator('input[type="search"]:visible, input[type="text"]:visible').first().fill('zzqxkw')
  await expect.poll(() => named(page, 'search_empty')).toEqual([{ name: 'search_empty', data: { tool: 'palette-library' } }])
  expect(JSON.stringify(await events(page))).not.toContain('zzqxkw')
})

test('?analytics=off is kept in this browser and ?analytics=on forgets it', async ({ page }) => {
  const kept = () => page.evaluate(() => localStorage.getItem('vs-analytics-off'))
  await go(page, '/?analytics=off')
  expect(await kept()).toBe('1')
  await go(page, '/plans')
  expect(await kept()).toBe('1')
  await go(page, '/plans?analytics=on')
  expect(await kept()).toBeNull()
})
