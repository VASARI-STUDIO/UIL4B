// TWO TABS ON ONE ACCOUNT: saved projects live in one localStorage key that both
// tabs write, so a tab must never write back a list older than what is stored.
//
// Both pages share one browser context. The signed-in test double keeps its
// account store per page, so what the two tabs share here is this browser's storage.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { savePanel, toProjectStep, newProjectField } from './save-panel.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const LOST_CHANGES_NOTE = 'Some changes couldn’t be saved in this browser and haven’t reached your account. If you continue, they will be lost.'

const EMAIL = 'free.user@uil4b.test'
const UID = 'test-uid-free'
const AT = '2026-09-01T09:00:00.000Z'
const project = (n, name) => ({ id: `seed-${n}`, name, design: structuredClone(DEFAULT_DESIGN), createdAt: AT, updatedAt: AT })
// The account's own copy of a project, so every reload pulls it back unless a delete was noted.
const onAccount = (...list) => Object.fromEntries(list.map((p) => [`users/${UID}/projects/${p.id}`, { project: p, updatedAt: p.updatedAt, deletedAt: null }]))

async function twoTabs(browser, opts = {}, { deafB = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const tabs = []
  for (const name of ['tab 1', 'tab 2']) {
    const page = await ctx.newPage()
    watch(page, `a designer with two tabs open (${name})`)
    // A tab that has not been told yet: the other tab's storage event never reaches the app.
    if (deafB && name === 'tab 2') {
      await page.addInitScript(() => window.addEventListener('storage', (e) => e.stopImmediatePropagation(), true))
    }
    await signIn(page, { plan: 'free', ...opts })
    tabs.push(page)
  }
  for (const page of tabs) {
    await go(page, '/projects')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  }
  return { ctx, a: tabs[0], b: tabs[1] }
}

/** Move inside the app, so the tab keeps what it already holds in memory. */
const visit = (page, path) => page.evaluate((to) => {
  window.history.pushState({}, '', to)
  window.dispatchEvent(new PopStateEvent('popstate'))
}, path)

const stored = (page) => page.evaluate((email) => (JSON.parse(localStorage.getItem('vs-projects') || '{}')[email] || [])
  .map((p) => ({ name: p.name, archived: !!p.archived })), EMAIL)
const names = async (page) => (await stored(page)).map((p) => p.name).sort()
const shows = (page, name) => page.getByRole('link', { name }).first()

async function openSaveMenu(page) {
  await visit(page, '/create/palette')
  const menu = savePanel(page)
  if (!(await menu.isVisible())) await page.getByRole('button', { name: 'Save or share' }).click()
  await expect(menu).toBeVisible()
  return menu
}
async function typeAndSave(menu, name) {
  await (await newProjectField(menu.page())).fill(name)
  await menu.getByRole('button', { name: 'Save', exact: true }).click()
}
async function saveNew(page, name) {
  await typeAndSave(await openSaveMenu(page), name)
  await expect.poll(() => names(page), { message: `${name} is stored` }).toContain(name)
}

async function openProject(page, id, name) {
  await visit(page, `/projects/${id}`)
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}
async function action(page, name, item) {
  await page.getByRole('button', { name: `Actions for ${name}` }).first().click()
  await page.getByRole('menuitem', { name: item }).click()
}
async function rename(page, from, to) {
  await action(page, from, 'Rename')
  const field = page.getByRole('textbox', { name: 'Project name' })
  await field.fill(to)
  await field.press('Enter')
  await expect.poll(() => names(page)).toContain(to)
}
async function remove(page, id, name) {
  await openProject(page, id, name)
  await action(page, name, 'Delete…')
  await page.getByRole('textbox', { name: `Type the project name to confirm deleting ${name}` }).fill(name)
  await page.getByRole('button', { name: 'Permanently delete' }).click()
  await expect.poll(() => names(page)).not.toContain(name)
}
async function reloadBoth(...pages) {
  for (const page of pages) {
    await go(page, '/projects')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  }
}

test.describe('two tabs, one set of saved projects', () => {
  test('1. a save in each tab, with no reload, shows in both and after a reload', async ({ browser }) => {
    const { ctx, a, b } = await twoTabs(browser)
    await saveNew(a, 'From tab one')
    await saveNew(b, 'From tab two')

    for (const page of [a, b]) {
      expect(await names(page)).toEqual(['From tab one', 'From tab two'])
      await visit(page, '/projects')
      await expect(shows(page, 'From tab one')).toBeVisible()
      await expect(shows(page, 'From tab two')).toBeVisible()
    }
    await reloadBoth(a, b)
    for (const page of [a, b]) {
      await expect(shows(page, 'From tab one')).toBeVisible()
      await expect(shows(page, 'From tab two')).toBeVisible()
    }
    await ctx.close()
  })

  for (const deafB of [false, true]) {
    test(`2. a project deleted in tab 1 stays deleted when tab 2 saves and renames${deafB ? ' before hearing of it' : ''}`, async ({ browser }) => {
      const gone = project(1, 'Thrown away')
      const { ctx, a, b } = await twoTabs(browser, { projects: [gone], docs: onAccount(gone) }, { deafB })
      await remove(a, gone.id, gone.name)
      await saveNew(b, 'Kept')
      const id = await b.evaluate((email) => JSON.parse(localStorage.getItem('vs-projects'))[email].find((p) => p.name === 'Kept').id, EMAIL)
      await openProject(b, id, 'Kept')
      await rename(b, 'Kept', 'Kept and renamed')
      expect(await names(b)).toEqual(['Kept and renamed'])

      await reloadBoth(a, b)
      for (const page of [a, b]) {
        await expect(shows(page, 'Kept and renamed')).toBeVisible()
        await expect(page.getByRole('link', { name: gone.name })).toHaveCount(0)
        expect(await names(page)).toEqual(['Kept and renamed'])
      }
      await ctx.close()
    })

    test(`3. the free cap counts the other tab's saves and deletes${deafB ? ' before tab 2 hears of them' : ''}`, async ({ browser }) => {
      const two = [project(1, 'One'), project(2, 'Two')]
      const { ctx, a, b } = await twoTabs(browser, { projects: two }, { deafB })
      await saveNew(a, 'Three')
      const menu = await openSaveMenu(b)
      // A tab that has heard of the save offers no field at the cap. A deaf one still offers
      // it, and the press is what gets refused.
      if (deafB) await typeAndSave(menu, 'Four')
      else await toProjectStep(b)
      await expect(menu).toContainText('Your 3 projects are saved')
      if (!deafB) await expect(menu.getByLabel('New project')).toHaveCount(0)
      expect(await names(b)).toEqual(['One', 'Three', 'Two'])

      await remove(a, 'seed-1', 'One')
      await typeAndSave(menu, 'Four')
      await expect.poll(() => names(b)).toEqual(['Four', 'Three', 'Two'])
      await ctx.close()
    })
  }

  test('4a. the open Save menu stops offering a project deleted in the other tab, and saving as new works', async ({ browser }) => {
    const x = project(1, 'Doomed')
    const { ctx, a, b } = await twoTabs(browser, { projects: [x] })
    const menu = await openSaveMenu(b)
    await toProjectStep(b)
    await expect(menu.getByRole('button', { name: 'Doomed' })).toBeVisible()
    await remove(a, x.id, x.name)

    await expect(menu.getByRole('button', { name: 'Doomed' })).toHaveCount(0)
    await typeAndSave(menu, 'Fresh copy')
    await expect.poll(() => names(b)).toEqual(['Fresh copy'])
    await ctx.close()
  })

  test('4b. pressing a deleted project before tab 2 hears of it does not say "Updated"', async ({ browser }) => {
    const x = project(1, 'Doomed')
    const { ctx, a, b } = await twoTabs(browser, { projects: [x] }, { deafB: true })
    const menu = await openSaveMenu(b)
    await toProjectStep(b)
    await remove(a, x.id, x.name)
    await menu.getByRole('button', { name: 'Doomed' }).click()
    await expect(b.getByText('That project was deleted, so it wasn’t updated.', { exact: false }).first()).toBeVisible()
    await expect(b.getByText('Updated: Doomed')).toHaveCount(0)
    expect(await names(b)).toEqual([])
    await typeAndSave(await openSaveMenu(b), 'Fresh copy')
    await expect.poll(() => names(b)).toEqual(['Fresh copy'])
    await ctx.close()
  })

  for (const deafB of [false, true]) {
    test(`5. a rename in tab 1 and an archive in tab 2 both survive${deafB ? ' when tab 2 has not heard of the rename' : ''}`, async ({ browser }) => {
      const x = project(1, 'Shared')
      const { ctx, a, b } = await twoTabs(browser, { projects: [x] }, { deafB })
      await openProject(a, x.id, x.name)
      await openProject(b, x.id, x.name)
      await rename(a, 'Shared', 'Shared, renamed')
      await action(b, deafB ? 'Shared' : 'Shared, renamed', 'Archive')

      await expect.poll(() => stored(b)).toEqual([{ name: 'Shared, renamed', archived: true }])
      await reloadBoth(a, b)
      expect(await stored(a)).toEqual([{ name: 'Shared, renamed', archived: true }])
      await ctx.close()
    })
  }

  for (const deafB of [false, true]) {
    test(`6. after sign-out in tab 1, tab 2 does not write the old projects back${deafB ? ' even before it hears of it' : ''}`, async ({ browser }) => {
      const old = [project(1, 'Private one'), project(2, 'Private two')]
      const { ctx, a, b } = await twoTabs(browser, { projects: old }, { deafB })
      await a.getByRole('button', { name: 'Account and settings' }).click()
      await a.locator('#pnav-account-pop').getByRole('button', { name: 'Sign out', exact: true }).click()
      await expect.poll(() => names(a), { message: 'sign-out cleared this browser' }).toEqual([])

      await visit(b, '/create/palette')
      await visit(b, '/projects')
      await openSaveMenu(b)
      await b.keyboard.press('Escape')
      expect(await names(b)).toEqual([])
      // A write made from tab 2, which the double still counts as signed in.
      await saveNew(b, 'Written afterwards')
      expect(await names(b)).toEqual(['Written afterwards'])
      await ctx.close()
    })
  }

  test('7. tab 2 keeps a save its storage refused when tab 1 writes', async ({ browser }) => {
    const x = project(1, 'Shared')
    const { ctx, a, b } = await twoTabs(browser, { projects: [x] })
    await refuseProjectWrites(b)
    await typeAndSave(await openSaveMenu(b), 'Only in tab two')
    await visit(b, '/projects')
    await expect(shows(b, 'Only in tab two'), 'held in the tab').toBeVisible()
    expect(await names(b), 'control: storage really refused it').toEqual(['Shared'])

    await openProject(a, x.id, x.name)
    await rename(a, 'Shared', 'Renamed in tab one')
    await expect(shows(b, 'Renamed in tab one')).toBeVisible()
    await expect(shows(b, 'Only in tab two'), 'tab 2 keeps its project').toBeVisible()
    await ctx.close()
  })

  test('8. after one save, writes stop within a minute', async ({ browser }) => {
    test.setTimeout(120_000)
    const { ctx, a, b } = await twoTabs(browser)
    for (const page of [a, b]) {
      await page.evaluate(() => {
        window.__localWrites = 0
        const set = Storage.prototype.setItem
        Storage.prototype.setItem = function counted(key, value) {
          if (key === 'vs-projects' || key === 'vs-project-tombstones') window.__localWrites += 1
          return set.call(this, key, value)
        }
      })
    }
    const count = () => Promise.all([a, b].map((p) => p.evaluate(() => ({
      account: (window.__UIL4B_TEST_WRITES__ || []).filter((path) => path.includes('/projects/')).length,
      local: window.__localWrites,
    }))))
    await saveNew(a, 'One save')
    // Fixed waits: the claim is that nothing more happens, so there is no condition to wait for.
    await a.waitForTimeout(20_000)
    const early = await count()
    await a.waitForTimeout(40_000)
    const late = await count()
    expect(early[0].account, 'control: the save was sent').toBeGreaterThan(0)
    expect(late, 'no tab is still writing').toEqual(early)
    console.log('two-tab write counts', JSON.stringify(late))
    await ctx.close()
  })
})

/** This browser refuses to store the saved projects, in this tab only. */
const refuseProjectWrites = (page) => page.evaluate(() => {
  const set = Storage.prototype.setItem
  Storage.prototype.setItem = function refusing(key, value) {
    if (key === 'vs-projects') throw new DOMException('full', 'QuotaExceededError')
    return set.call(this, key, value)
  }
})

// Changes that are neither stored nor on the account are lost on leaving, so
// leaving has to be a choice, and staying has to keep them.
test.describe('"Stay signed in" when leaving would lose changes', () => {
  for (const from of ['the account menu', 'Settings', 'an account switch']) {
    test(`from ${from}: still signed in, and the work is still there`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      const page = await ctx.newPage()
      watch(page, 'a designer on a full disk whose account refuses writes')
      await signIn(page, { plan: 'free', projects: [project(1, 'Stored')], deny: [{ path: '/projects/', ops: ['set'] }] })
      // A second account this browser remembers, to switch to.
      await page.addInitScript(() => localStorage.setItem('vs-accounts', JSON.stringify([{ uid: 'other', email: 'other@uil4b.test', displayName: 'Other', photoURL: '' }])))
      await go(page, '/projects')
      await refuseProjectWrites(page)
      await typeAndSave(await openSaveMenu(page), 'Only in this tab')

      let alert
      if (from === 'the account menu') {
        await visit(page, '/projects')
        await page.getByRole('button', { name: 'Account and settings' }).click()
        await page.locator('#pnav-account-pop').getByRole('button', { name: 'Sign out', exact: true }).click()
        alert = page.locator('.pnav-signout-alert[role="alert"]')
      } else if (from === 'an account switch') {
        await visit(page, '/projects')
        await page.getByRole('button', { name: 'Account and settings' }).click()
        await page.locator('#pnav-account-pop .pnav-pop-acct').filter({ hasText: 'other@uil4b.test' }).click()
        alert = page.locator('.pnav-signout-alert[role="alert"]')
      } else {
        await visit(page, '/settings')
        await page.locator('#settab-account').click()
        await page.locator('#set-account').getByRole('button', { name: 'Log out', exact: true }).click()
        alert = page.locator('.settings-sync-alert')
      }
      await expect(alert).toContainText(LOST_CHANGES_NOTE)
      await alert.getByRole('button', { name: from === 'Settings' ? 'Stay logged in' : 'Stay signed in' }).click()

      await expect(alert).toHaveCount(0)
      expect(await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signedIn)).toBe(true)
      await visit(page, '/projects')
      await expect(shows(page, 'Only in this tab')).toBeVisible()
      await expect(shows(page, 'Stored')).toBeVisible()
      await ctx.close()
    })
  }
})
