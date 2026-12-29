// THE DASHBOARD'S OWN MENU, WITH THE SAME PROJECT CHANGED ON ANOTHER DEVICE: a rename or an archive made
// from a card changes only that. The saving rules are in 735 and tests/unit/project-save-parts.test.js.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const UID = 'test-uid-pro'
const PATH = (id) => `users/${UID}/projects/${id}`
const OLDER = '2026-09-01T09:00:00.000Z'
const NEWER = '2026-09-05T09:00:00.000Z'
const design = (colour) => ({ ...structuredClone(DEFAULT_DESIGN), palette: { base: colour, harmony: 'auto', colors: [colour, '#FFFFFF'] } })
const make = (id, name, colour, more) => ({ id, name, design: design(colour), createdAt: OLDER, updatedAt: OLDER, ...more })
const harbour = make('p', 'Harbour', '#112233')
const orchard = make('q', 'Orchard', '#335511')
const row = (project) => ({ project, updatedAt: project.updatedAt, deletedAt: null })
const newer = (project) => row({ ...project, design: design('#AA2255'), updatedAt: NEWER, designAt: NEWER, nameAt: OLDER, archivedAt: OLDER })

const account = (page, id = 'p') => page.evaluate((path) => window.__UIL4B_TEST_STORE__.get(path), PATH(id))
const elsewhere = (page, data) => page.evaluate(([path, value]) => window.__UIL4B_TEST_STORE__.set(path, value, false), [PATH('p'), data])
const card = (page, id = 'p') => page.locator(`.ws li[data-project="${id}"]`)
const notice = (page) => page.locator('[data-testid="sync-notice"]')
const pick = async (page, label) => {
  await card(page).locator('.ws-more').click()
  await page.getByRole('menuitem', { name: label, exact: true }).click()
}
const ACTIONS = {
  rename: {
    do: async (page) => {
      await pick(page, 'Rename')
      const field = card(page).getByRole('textbox')
      await field.fill('Wharf')
      await field.press('Enter')
    },
    done: (project) => project.name === 'Wharf',
  },
  archive: { do: (page) => pick(page, 'Archive'), done: (project) => project.archived === true },
  'a new cover': {
    do: async (page) => {
      await pick(page, 'Change cover')
      await page.getByRole('dialog').getByRole('button', { name: 'Colours below' }).click()
    },
    done: (project) => project.cover === 'fields',
  },
}

async function open(page, first = harbour, session) {
  watch(page, 'a designer with the dashboard open on two devices')
  await signIn(page, { plan: 'pro', projects: [first, orchard], docs: { [PATH('p')]: row(first), [PATH('q')]: row(orchard) }, ...session })
  await go(page, '/projects')
  await expect(card(page, 'q')).toBeVisible()
  await expect.poll(() => page.evaluate((uid) => window.__UIL4B_TEST_STORE__.get(`users/${uid}/sync/projects`)?.v, UID)).toBe(2)
}

for (const [size, viewport] of [['computer', { width: 1440, height: 900 }], ['phone', { width: 390, height: 664 }]]) {
  test.describe(`on a ${size}`, () => {
    test.use({ viewport })
    for (const [name, action] of Object.entries(ACTIONS)) {
      test(`${name} keeps the design saved on another device`, async ({ page }) => {
        await open(page)
        await elsewhere(page, newer(harbour))
        await action.do(page)
        await expect.poll(async () => action.done((await account(page)).project)).toBe(true)
        expect((await account(page)).project.design.palette.base).toBe('#AA2255')
        expect((await account(page, 'q')).project, 'the other project is as it was').toMatchObject({ name: 'Orchard', design: { palette: { base: '#335511' } } })
      })

      test(`${name} never brings back a project deleted on another device`, async ({ page }) => {
        await open(page)
        await elsewhere(page, { project: null, updatedAt: null, deletedAt: NEWER })
        await action.do(page)
        await expect(notice(page)).toContainText('was deleted on another device')
        expect((await account(page)).project ?? null).toBeNull()
        await expect(card(page)).toHaveCount(0)
        await expect(card(page, 'q')).toBeVisible()
      })
    }
  })
}

test('restoring an archived project keeps the design saved on another device', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const old = make('p', 'Harbour', '#112233', { archived: true })
  await open(page, old)
  await elsewhere(page, newer(old))
  await page.getByRole('button', { name: 'Archived (1)' }).click()
  await pick(page, 'Restore')
  await expect.poll(async () => !!(await account(page)).project.archived).toBe(false)
  expect((await account(page)).project.design.palette.base).toBe('#AA2255')
})

test('a rename made with no connection is kept here, then sent without touching the newer design', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, harbour, { deny: [{ path: '/projects/', ops: ['get'], code: 'unavailable' }] })
  await ACTIONS.rename.do(page)
  await expect(notice(page)).toHaveAttribute('data-sync-level', 'error')
  await expect(card(page)).toContainText('Wharf')
  await elsewhere(page, newer(harbour))
  await page.evaluate(() => { window.__UIL4B_TEST_HOLD__.allow(); window.dispatchEvent(new Event('online')) })
  await expect.poll(async () => (await account(page)).project.name).toBe('Wharf')
  expect((await account(page)).project.design.palette.base).toBe('#AA2255')
})
