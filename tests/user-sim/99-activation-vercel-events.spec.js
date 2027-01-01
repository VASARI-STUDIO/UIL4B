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

test('each search that finds nothing is counted once the typing stops, without its words', async ({ page }) => {
  await go(page, '/discover/palettes')
  await page.locator('main').locator('input[type="search"]:visible, input[type="text"]:visible').first().pressSequentially('zzqxkw', { delay: 400 })
  expect(await named(page, 'search_empty'), 'still typing').toEqual([])
  await expect.poll(() => named(page, 'search_empty')).toEqual([{ name: 'search_empty', data: { tool: 'palette-library' } }])
  await page.locator('main').locator('input[type="search"]:visible, input[type="text"]:visible').first().fill('qqvvxx')
  await expect.poll(() => named(page, 'search_empty'), 'a second search').toHaveLength(2)
  expect(JSON.stringify(await events(page))).not.toMatch(/zzqxkw|qqvvxx/)
})

test('?analytics=off is kept in this browser and ?analytics=on forgets it', async ({ page }) => {
  const kept = () => page.evaluate(() => localStorage.getItem('vs-analytics-off'))
  await go(page, '/?analytics=off')
  expect(await kept()).toBe('1')
  await expect(page.getByText('Analytics is off in this browser.')).toBeVisible()
  await go(page, '/plans')
  expect(await kept()).toBe('1')
  await go(page, '/plans?analytics=on')
  expect(await kept()).toBeNull()
})

test('a tab already open stops when analytics is turned off', async ({ page }) => {
  await go(page, '/create/emoji')
  // The filter as it was handed to Vercel, asked as an ordinary browser would be.
  const sends = () => page.evaluate(() => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false, configurable: true })
    return window.vaq.find((q) => q[0] === 'beforeSend')[1]({ type: 'event', url: 'https://uil4b.com/u/someone?x=1' })
  })
  expect(await sends()).toEqual({ type: 'event', url: 'https://uil4b.com/u/[name]' })
  await page.evaluate(() => localStorage.setItem('vs-analytics-off', '1'))
  expect(await sends()).toBeNull()
})
