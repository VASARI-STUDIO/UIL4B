// A page still reading a person's projects keeps them only while that visit lasts.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const AT = '2026-09-01T09:00:00.000Z'
const HARBOUR = { id: 'harbour', name: 'Harbour', design: structuredClone(DEFAULT_DESIGN), createdAt: AT, updatedAt: AT }
const account = { 'users/test-uid-free/projects/harbour': { project: HARBOUR, updatedAt: AT, deletedAt: null } }
const kept = (page) => page.evaluate(() => localStorage.getItem('vs-projects') || '')

async function twoTabs(browser, projects) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const [reading, other] = [await ctx.newPage(), await ctx.newPage()]
  watch(reading, 'someone with two tabs open (still loading)')
  watch(other, 'someone with two tabs open (signing out)')
  await signIn(other, { plan: 'free', docs: account })
  await go(other, '/projects')
  await signIn(reading, { plan: 'free', docs: account, projects, slowReads: [{ path: '/sync/projects', ms: 9000 }] })
  return { ctx, reading, other }
}

for (const [device, projects] of [['with', [HARBOUR]], ['without', undefined]]) {
  test(`a browser ${device} saved projects is left empty`, async ({ browser }) => {
    const { ctx, reading, other } = await twoTabs(browser, projects)
    await go(reading, '/projects')
    // The other tab sends what the first one put in storage, so nothing of its own is waiting.
    await other.waitForTimeout(3500)
    await other.evaluate(() => window.__UIL4B_TEST_AUTH__.signOutNow())
    await expect.poll(() => kept(other)).not.toContain('Harbour')
    // The read answers now.
    await reading.waitForTimeout(7000)
    expect(await kept(other)).not.toContain('Harbour')
    await reading.evaluate(() => window.__UIL4B_TEST_AUTH__.signOutNow())
    await reading.waitForTimeout(4000)
    expect(await kept(other)).not.toContain('Harbour')
    await ctx.close()
  })
}

test('a tab that is still signed in shows its projects a moment later', async ({ page }) => {
  watch(page, 'someone still signed in')
  await signIn(page, { plan: 'free', docs: account, slowReads: [{ path: '/sync/projects', ms: 2000 }] })
  await go(page, '/projects')
  await page.evaluate(() => localStorage.setItem('vs-signed-out', 'elsewhere'))
  await expect(page.getByRole('link', { name: 'Harbour' }).first()).toBeVisible({ timeout: 15000 })
})

const PROMPTS = [{ id: 'mine', title: 'Harbour prompt', text: 'Harbour at dusk', category: 'Images' }]
const synced = { 'users/test-uid-free/sync/data': { 'vs-prompts': PROMPTS, _stamps: { 'vs-prompts': 5 } } }

for (const late of [300, 900]) {
  test(`signing out in one tab, and ${late} ms later in the other, keeps the account's prompts`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const [first, second] = [await ctx.newPage(), await ctx.newPage()]
    watch(first, 'someone with two tabs open')
    for (const page of [first, second]) {
      await signIn(page, { plan: 'free', docs: synced })
      await go(page, '/projects')
    }
    const prompts = (page) => page.evaluate(() => localStorage.getItem('vs-prompts') || '')
    await expect.poll(() => prompts(second)).toContain('Harbour prompt')
    await second.evaluate(() => window.__UIL4B_TEST_AUTH__.signOutNow())
    await first.waitForTimeout(late)
    await first.evaluate(() => window.__UIL4B_TEST_AUTH__.signOutNow())
    await first.waitForTimeout(1500)
    expect(await prompts(first)).not.toContain('Harbour prompt')
    await first.evaluate(() => window.__UIL4B_TEST_AUTH__.signInNow())
    await expect.poll(() => prompts(first)).toContain('Harbour prompt')
    await first.waitForTimeout(3000)
    expect(JSON.stringify(await first.evaluate(() => window.__UIL4B_TEST_STORE__.get('users/test-uid-free/sync/data')))).toContain('Harbour prompt')
    await ctx.close()
  })
}
