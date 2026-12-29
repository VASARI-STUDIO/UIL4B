// A person's saved settings and projects stay in their account whatever clears this browser, with a second tab open.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const ME = 'users/test-uid-free/sync/data'
const NEXT = 'users/test-uid-next/sync/data'
const prompt = (title) => [{ id: title, title, text: title, category: 'Images' }]
const AT = '2026-09-01T09:00:00.000Z'
const WHARF = 'users/test-uid-free/projects/wharf'
const docs = {
  [WHARF]: { project: { id: 'wharf', name: 'Wharf', design: structuredClone(DEFAULT_DESIGN), createdAt: AT, updatedAt: AT }, updatedAt: AT, deletedAt: null },
  [ME]: { 'vs-prompts': prompt('Harbour'), 'vs-community-handle': 'harbour', _stamps: { 'vs-prompts': 5, 'vs-community-handle': 5 }, _updatedAt: 5 },
  [NEXT]: { 'vs-prompts': prompt('Quay'), _stamps: { 'vs-prompts': 5 }, _updatedAt: 5 },
}
const account = (page, path = ME) => page.evaluate((p) => window.__UIL4B_TEST_STORE__.get(p), path)
const here = (page) => page.evaluate(() => localStorage.getItem('vs-prompts') || '')

async function tabs(browser, second = '/projects') {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const [one, two] = [await ctx.newPage(), await ctx.newPage()]
  watch(one, 'someone with two tabs open')
  watch(two, 'someone with two tabs open, in the second')
  for (const [page, path] of [[one, '/projects'], [two, second]]) {
    await signIn(page, { plan: 'free', docs })
    await go(page, path)
  }
  await expect.poll(() => here(two)).toContain('Harbour')
  await one.waitForTimeout(1500)
  return { ctx, one, two }
}
async function accountKept(...pages) {
  for (const page of pages) {
    const doc = await account(page)
    expect(JSON.stringify(doc['vs-prompts'])).toContain('Harbour')
    expect(doc['vs-community-handle']).toBe('harbour')
    const project = await account(page, WHARF)
    expect(project.project?.name).toBe('Wharf')
    expect(project.deletedAt ?? null).toBeNull()
  }
}

test('Clear this browser', async ({ browser }) => {
  const { ctx, one, two } = await tabs(browser, '/settings?section=data')
  const button = two.getByRole('button', { name: 'Clear this browser', exact: true })
  await button.click()
  await two.getByRole('button', { name: 'Clear this browser', exact: true }).first().click()
  await expect(two.getByText('Local data cleared')).toBeVisible()
  await two.waitForTimeout(6000)
  await accountKept(one, two)
  await expect.poll(() => here(two)).toContain('Harbour')
  await ctx.close()
})

test('the browser clears its own storage', async ({ browser }) => {
  const { ctx, one, two } = await tabs(browser)
  await two.evaluate(() => localStorage.clear())
  await two.waitForTimeout(4000)
  await accountKept(one, two)
  // With nothing stored a page asks for the account only where it is needed, as Settings does.
  await go(two, '/settings')
  await expect.poll(() => here(two), { timeout: 20000 }).toContain('Harbour')
  await two.waitForTimeout(2500)
  await accountKept(one, two)
  await ctx.close()
})

test('switching account', async ({ browser }) => {
  const { ctx, one, two } = await tabs(browser)
  const change = (page) => page.evaluate(() => window.__UIL4B_TEST_AUTH__.switchTo({ uid: 'test-uid-next', email: 'next.person@uil4b.test' }))
  await change(two)
  await one.waitForTimeout(1500)
  await change(one)
  await one.waitForTimeout(5000)
  await accountKept(one, two)
  for (const page of [one, two]) expect(JSON.stringify([await account(page, NEXT), await here(page)])).not.toMatch(/harbour/i)
  await expect.poll(() => here(two)).toContain('Quay')
  await ctx.close()
})

test('deleting the account in one tab sends no settings from the other', async ({ browser }) => {
  const { ctx, one, two } = await tabs(browser, '/settings?section=account')
  await two.route('**/api/delete-account', (route) => route.fulfill({ json: { ok: true } }))
  const settings = () => one.evaluate(() => window.__UIL4B_TEST_WRITES__.filter((path) => /sync\/(data|library)$/.test(path)).length)
  const sent = await settings()
  const section = two.locator('#set-account')
  await section.getByRole('button', { name: 'Delete account' }).click()
  await section.getByLabel(/I understand/).check()
  await section.getByLabel('Confirm your password').fill('typed-pass-1')
  await section.getByRole('button', { name: 'Permanently delete' }).click()
  await expect.poll(() => here(two)).not.toContain('Harbour')
  await one.waitForTimeout(2500)
  expect(await settings()).toBe(sent)
  await accountKept(one)
  await ctx.close()
})

test('clearing recent icons still reaches the account', async ({ page }) => {
  const recent = [{ key: 'local:heart', action: 'copy', ts: 5, cdn: false, name: 'heart', d: 'M0 0h24' }]
  await signIn(page, { plan: 'free', docs: { [ME]: { ...docs[ME], 'vs-recent-icons': recent, _stamps: { ...docs[ME]._stamps, 'vs-recent-icons': 5 } } } })
  await go(page, '/create/icons')
  await page.getByRole('button', { name: /^Clear (recent icons|all recently copied icons)$/ }).first().click()
  await expect.poll(async () => (await account(page))['vs-recent-icons'], { timeout: 8000 }).toEqual([])
})
