// A SAVE CHANGES ONLY THE PART THAT WAS CHANGED, seen from the screen: another device's newer design stays,
// a project deleted there stays deleted, and a save with no connection waits and is then sent.
// The merge rules themselves are in tests/unit/project-save-parts.test.js.
import { test, expect } from './base.js'
import { go, watch, signIn, projectLink } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const UID = 'test-uid-free'
const EMAIL = 'free.user@uil4b.test'
const PATH = `users/${UID}/projects/p`
const OLDER = '2026-09-01T09:00:00.000Z'
const NEWER = '2026-09-05T09:00:00.000Z'
const design = (colour) => ({ ...structuredClone(DEFAULT_DESIGN), palette: { base: colour, harmony: 'auto', colors: [colour, '#FFFFFF'] } })
const project = { id: 'p', name: 'Harbour', design: design('#112233'), createdAt: OLDER, updatedAt: OLDER }
const row = (p) => ({ project: p, updatedAt: p.updatedAt, deletedAt: null })

const onAccount = (page) => page.evaluate((path) => window.__UIL4B_TEST_STORE__.get(path), PATH)
const elsewhere = (page, data) => page.evaluate(([path, value]) => window.__UIL4B_TEST_STORE__.set(path, value, false), [PATH, data])
const here = (page, email = EMAIL) => page.evaluate((e) => JSON.parse(localStorage.getItem('vs-projects') || '{}')[e] || [], email)
const notice = (page) => page.locator('[data-testid="sync-notice"]')

async function open(page, opts) {
  watch(page, 'a designer with the same project open on two devices')
  await page.setViewportSize({ width: 1440, height: 900 })
  await signIn(page, { plan: 'free', projects: [project], docs: { [PATH]: row(project) }, ...opts })
  await go(page, '/projects')
  await expect(projectLink(page, 'Harbour')).toBeVisible()
  // The save that follows the first read.
  await expect.poll(() => page.evaluate((uid) => window.__UIL4B_TEST_STORE__.get(`users/${uid}/sync/projects`)?.v, UID)).toBe(2)
}
async function menu(page, item) {
  await projectLink(page, 'Harbour').click()
  await page.getByRole('button', { name: 'Actions for Harbour' }).first().click()
  await page.getByRole('menuitem', { name: item }).click()
}
async function rename(page) {
  await menu(page, 'Rename')
  const field = page.getByRole('textbox', { name: 'Project name' })
  await field.fill('Wharf')
  await field.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Wharf' })).toBeVisible()
}

test('a rename here keeps the design saved on another device, and shows it', async ({ page }) => {
  await open(page)
  await elsewhere(page, row({ ...project, design: design('#AA2255'), updatedAt: NEWER, designAt: NEWER, nameAt: OLDER, archivedAt: OLDER }))
  await rename(page)
  await expect.poll(async () => (await onAccount(page)).project.name).toBe('Wharf')
  expect((await onAccount(page)).project.design.palette.base).toBe('#AA2255')
  await expect.poll(async () => (await here(page))[0].design.palette.base).toBe('#AA2255')
  await expect(notice(page)).toContainText('“Wharf” was edited on another device')
  await expect(notice(page)).toHaveAttribute('data-sync-level', 'notice')
})

test('a rename here never brings back a project deleted on another device', async ({ page }) => {
  await open(page)
  await elsewhere(page, { project: null, updatedAt: null, deletedAt: NEWER })
  await rename(page)
  await expect(notice(page)).toContainText('“Wharf” was deleted on another device')
  expect(await here(page)).toEqual([])
  expect((await onAccount(page)).project).toBe(null)
})

test('a save with no connection says so, survives a reload, and is sent once when back', async ({ page }) => {
  await open(page, { deny: [{ path: '/projects/', ops: ['get'], code: 'unavailable' }] })
  await rename(page)
  await expect(notice(page)).toHaveAttribute('data-sync-level', 'error')
  await expect(notice(page)).toContainText('This device looks offline. Everything is still saved on this device.')
  expect((await onAccount(page)).project.name).toBe('Harbour')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Wharf' })).toBeVisible()
  await expect(notice(page)).toHaveAttribute('data-sync-level', 'error')
  await page.evaluate(() => {
    window.__sent = 0
    const store = window.__UIL4B_TEST_STORE__
    const set = store.set.bind(store)
    store.set = (path, ...rest) => { if (path.includes('/projects/')) window.__sent += 1; return set(path, ...rest) }
    window.__UIL4B_TEST_HOLD__.allow()
    window.dispatchEvent(new Event('online'))
  })
  await expect.poll(async () => (await onAccount(page)).project.name).toBe('Wharf')
  await expect(notice(page)).toHaveCount(0)
  await page.waitForTimeout(2500)
  expect(await page.evaluate(() => window.__sent)).toBe(1)
})

test('a save still on its way when the account changes reaches nothing of the next account', async ({ page }) => {
  await open(page, { holdWrites: ['/projects/'] })
  await rename(page)
  await expect.poll(() => page.evaluate(() => window.__UIL4B_TEST_WRITES__.filter((p) => p.includes('/projects/')).length)).toBe(1)
  await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signOutNow())
  await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signUpNow('next.person@uil4b.test'))
  await page.evaluate(() => window.__UIL4B_TEST_HOLD__.releaseWrites())
  await expect.poll(async () => (await onAccount(page)).project.name, { message: 'it reaches the account it was made on' }).toBe('Wharf')
  await page.waitForTimeout(3500)
  expect(await here(page, 'next.person@uil4b.test')).toEqual([])
  expect(await page.evaluate(() => window.__UIL4B_TEST_STORE__.list('users/test-uid-new/projects').length)).toBe(0)
  await expect(page.getByText('Wharf')).toHaveCount(0)
})
