// /projects: the header search, one row of tools, then the saved projects as covers.
import { test, expect } from './base.js'
import { go, watch, signIn, expectRendered } from './helpers.js'
import { DAY, MINUTE, ago, complete, half, blank } from './fixtures/dashboard-projects.js'

const UID = 'test-uid-free'
const HEX = '#2B6CB0'
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }

const three = () => [complete('p-done', 'Violet Lime', ago(10 * MINUTE)), half('p-half', 'Harbour Rebrand'), blank('p-blank', 'Gradient Studio')]

async function open(page, { plan = 'free', projects = three(), size, ...session } = {}) {
  if (size) await page.setViewportSize(size)
  await signIn(page, { plan, projects, ...session })
  await go(page, '/projects')
  await expectRendered(page, '/projects')
}

const field = (page) => page.getByRole('combobox')
const openSearch = async (page) => {
  await page.locator('.pnav-find').click()
  await expect(field(page)).toBeFocused()
}
const results = (page, group) => page.getByRole('group', { name: group, exact: true }).getByRole('option')
const allTools = (page) => page.getByRole('button', { name: /^All \d+ tools$/ })
const card = (page, id) => page.locator(`.ws li[data-project="${id}"]`)
const tool = (page, id) => page.locator(`.ws-tools li[data-tool="${id}"]`)
const menuItem = async (page, id, label) => {
  await card(page, id).locator('.ws-more').click()
  await page.getByRole('menuitem', { name: label, exact: true }).click()
}
const stored = (page) => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('vs-projects') || '{}'))[0] || [])
const storedName = async (page, id) => (await stored(page)).find((p) => p.id === id)?.name
// How far the page reaches past the screen. The root's scroll width alone says nothing where an ancestor clips,
// so every part of the page is measured too.
const sideScroll = (page) => page.evaluate(() => {
  const root = document.documentElement
  const right = Math.max(...[...document.querySelectorAll('.ws, .ws *')]
    .filter((el) => el.getClientRects().length && !el.closest('svg, .ws-sr'))
    .map((el) => el.getBoundingClientRect().right))
  return Math.max(root.scrollWidth - root.clientWidth, Math.floor(right - root.clientWidth))
})

test.describe('finding', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('a search finds both a tool and a project of that name', async ({ page }) => {
    watch(page, 'a designer typing a word that is both a tool and a project')
    await open(page)
    await openSearch(page)
    await field(page).fill('gradient')
    await expect(results(page, 'Projects')).toContainText(['Gradient Studio'])
    const cover = await results(page, 'Projects').first().locator('.cover-art').boundingBox()
    expect(cover.width, 'the project shows its cover').toBeGreaterThanOrEqual(56)
    expect(cover.height, 'the project shows its cover').toBeGreaterThanOrEqual(30)
    await expect(results(page, 'Tools').first()).toContainText('Gradient')
    await expect(results(page, 'Projects').filter({ hasText: 'Harbour Rebrand' })).toHaveCount(0)
  })

  test('Enter on a tool name opens the tool, not a project that shares the word', async ({ page }) => {
    watch(page, 'a designer typing a tool name and pressing Enter')
    await open(page)
    await openSearch(page)
    await field(page).fill('gradient')
    await expect(results(page, 'Tools').first()).toBeVisible()
    await field(page).press('Enter')
    await expect(page).toHaveURL(/\/create\/gradient/)
  })

  test('a search that only matches a project lists it, and Enter opens it', async ({ page }) => {
    watch(page, 'a designer looking for one project by name')
    await open(page)
    await openSearch(page)
    await field(page).fill('harbour')
    await expect(results(page, 'Projects')).toContainText(['Harbour Rebrand'])
    await field(page).press('Enter')
    await expect(page).toHaveURL(/\/projects\/p-half$/)
  })

  for (const [id, name, path] of [['palette', 'Palette', /\/create\/palette/], ['contrast', 'Contrast', /contrast/], ['gradient', 'Gradient', /gradient/], ['tint', 'Tint', /tint/]]) {
    test(`a pasted hex opens ${id} with that colour`, async ({ page }) => {
      watch(page, `a designer pasting a colour and opening ${id}`)
      await open(page)
      await openSearch(page)
      await field(page).fill(HEX)
      await expect(results(page, `Open ${HEX} in`), 'the four tools that take a colour').toHaveCount(4)
      await results(page, `Open ${HEX} in`).filter({ hasText: name }).first().click()
      await expect(page).toHaveURL(path)
      await expect.poll(() => page.evaluate((hex) => {
        const bare = hex.slice(1).toLowerCase()
        const held = [...document.querySelectorAll('#main input, #main textarea')].map((n) => n.value)
        return `${held.join(' ')} ${document.querySelector('#main').innerText}`.toLowerCase().includes(bare)
      }, HEX), { message: `${id} shows ${HEX}`, timeout: 15_000 }).toBe(true)
    })
  }
})

test.describe('one row of tools', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('All tools opens the rest and moves focus to the seventh, and Show fewer gives it back', async ({ page }) => {
    watch(page, 'a keyboard user looking for another tool')
    await open(page)
    const tiles = page.locator('.ws-tools li')
    await expect(tiles).toHaveCount(7)
    expect(new Set(await tiles.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)))).size, 'one row').toBe(1)
    await allTools(page).press('Enter')
    await expect(page.locator('.ws-tools li[data-tool]')).toHaveCount(14)
    await expect(page.locator('.ws-tools li[data-tool]>a').nth(6)).toBeFocused()
    await page.getByRole('button', { name: 'Show fewer' }).click()
    await expect(tiles).toHaveCount(7)
    await expect(allTools(page)).toBeFocused()
  })

  // MUTATION: put the ring's frame back round a cover: a cover shows the project's own colours, so its line is neutral.
  for (const [what, link] of [['a tool picture', '.ws-tools li[data-tool="palette"]>a'], ['a cover', '.ws li[data-project="p-half"]>a']]) {
    test(`${what} answers the pointer, with no underline`, async ({ page }) => {
      watch(page, `a designer pointing at ${what}`)
      await open(page)
      if (what === 'a cover') {
        await expect(page.locator(`${link} .pnav-ring`)).toHaveCount(0)
        const line = () => page.locator(`${link} .cover-art`).evaluate((el) => getComputedStyle(el).outlineColor)
        const rest = await line()
        await page.locator(link).hover()
        await expect.poll(line).not.toBe(rest)
      } else {
        const ring = () => page.locator(`${link} .pnav-ring`).evaluate((el) => Number(getComputedStyle(el, '::before').opacity))
        expect(await ring(), 'no ring at rest').toBe(0)
        await page.locator(link).hover()
        await expect.poll(ring).toBeGreaterThan(0.8)
      }
      const underlined = await page.locator(link).evaluate((a) => [a, ...a.querySelectorAll('*')]
        .filter((el) => getComputedStyle(el).textDecorationLine !== 'none').map((el) => el.className))
      expect(underlined).toEqual([])
    })
  }

  test('a project edited a day ago says yesterday', async ({ page }) => {
    watch(page, 'a designer back the next day')
    await open(page)
    await expect(card(page, 'p-half').locator('.ws-cap small')).toHaveText('Edited yesterday')
    await expect(card(page, 'p-half').locator('a')).toHaveAttribute('aria-label', 'Harbour Rebrand, edited yesterday')
  })
})

test.describe('the All tools list on a phone', () => {
  test.use(PHONE)

  const sheet = (page) => page.getByRole('dialog', { name: 'All tools' })
  const opened = async (page) => {
    await open(page)
    await allTools(page).tap()
    await expect(sheet(page)).toBeVisible()
  }

  test('keeps focus inside it while tabbing both ways', async ({ page }) => {
    watch(page, 'a keyboard user on a phone-sized screen')
    await opened(page)
    const done = sheet(page).getByRole('button', { name: 'Done', exact: true })
    const inside = () => page.evaluate(() => !!document.activeElement?.closest('.ws-sheet'))
    await expect(done).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    expect(await inside(), 'Shift+Tab from the first control wraps').toBe(true)
    await expect(done).not.toBeFocused()
    await page.keyboard.press('Tab')
    await expect(done, 'and Tab from the last comes back to the first').toBeFocused()
    for (let i = 0; i < 40; i += 1) {
      await page.keyboard.press('Tab')
      expect(await inside(), `focus left the list after ${i + 1} tabs`).toBe(true)
    }
  })

  for (const [how, close] of [
    ['Done', (page) => page.getByRole('button', { name: 'Done', exact: true }).tap()],
    ['Escape', (page) => page.keyboard.press('Escape')],
    ['Back', (page) => page.goBack()],
  ]) {
    test(`closes with ${how}, stays on the page and gives focus back`, async ({ page }) => {
      watch(page, `a thumb leaving the tool list with ${how}`)
      await opened(page)
      await close(page)
      await expect(sheet(page)).toHaveCount(0)
      await expect(page).toHaveURL(/\/projects$/)
      await expect(allTools(page)).toBeFocused()
    })
  }
})

test.describe('the first covers on a short phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

  test('two covers and their names show above the tab bar', async ({ page }) => {
    watch(page, 'a designer opening their workspace on a phone')
    await open(page)
    await expect(card(page, 'p-done')).toBeVisible()
    const bar = await page.locator('nav.pnav-tabs').boundingBox()
    for (const id of ['p-done', 'p-half']) {
      const name = card(page, id).locator('.cv-field b')
      await expect(name).toBeVisible()
      for (const part of [name, card(page, id).locator('.cover-art')]) {
        const box = await part.boundingBox()
        expect(box.y).toBeGreaterThanOrEqual(0)
        expect(box.y + box.height).toBeLessThanOrEqual(bar.y)
      }
    }
  })
})

test.describe('pinning, renaming, archiving and covers', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('a pinned tool is still pinned, and first, after a reload', async ({ page }) => {
    watch(page, 'a designer pinning the emoji tool')
    await open(page)
    await allTools(page).click()
    await page.getByRole('button', { name: 'Choose pinned tools' }).click()
    await tool(page, 'emoji').getByRole('button', { name: /^Pin / }).click()
    await page.reload()
    await expectRendered(page, '/projects')
    await expect(page.locator('.ws-tools li[data-tool]').first()).toHaveAttribute('data-tool', 'emoji')
    await allTools(page).click()
    await page.getByRole('button', { name: 'Choose pinned tools' }).click()
    await expect(tool(page, 'emoji').getByRole('button', { name: /^Pin / })).toHaveAttribute('aria-pressed', 'true')
  })

  for (const [how, leave] of [
    ['Enter', (page) => page.keyboard.press('Enter')],
    ['leaving the box', (page) => page.getByRole('heading', { level: 1 }).click()],
  ]) {
    test(`a new name is saved on ${how}`, async ({ page }) => {
      watch(page, `a designer renaming a project, then ${how}`)
      await open(page)
      await menuItem(page, 'p-half', 'Rename')
      const box = page.getByRole('textbox', { name: 'Project name' })
      await expect(box).toBeFocused()
      await box.fill('Quay Street')
      await leave(page)
      await expect(box).toHaveCount(0)
      await expect(card(page, 'p-half').locator('.cv-field b')).toHaveText('Quay Street')
      expect(await storedName(page, 'p-half')).toBe('Quay Street')
    })
  }

  test('Escape throws the typed name away', async ({ page }) => {
    watch(page, 'a designer changing their mind about a name')
    await open(page)
    await menuItem(page, 'p-half', 'Rename')
    const box = page.getByRole('textbox', { name: 'Project name' })
    await box.fill('Quay Street')
    await box.press('Escape')
    await expect(box).toHaveCount(0)
    await expect(card(page, 'p-half').locator('.cv-field b')).toHaveText('Harbour Rebrand')
    expect(await storedName(page, 'p-half')).toBe('Harbour Rebrand')
  })

  test('archive can be undone, and an archived project can be restored', async ({ page }) => {
    watch(page, 'a designer putting a project away and bringing it back')
    await open(page)
    const live = page.locator('.ws-work > ul.ws-covers li[data-project="p-half"]')
    const archivedButton = page.getByRole('button', { name: 'Archived (1)' })

    await menuItem(page, 'p-half', 'Archive')
    await expect(live).toHaveCount(0)
    await expect(archivedButton).toBeVisible()
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(live).toBeVisible()
    await expect(archivedButton).toHaveCount(0)

    await menuItem(page, 'p-half', 'Archive')
    await archivedButton.click()
    await expect(page.getByRole('list', { name: 'Archived projects' }).locator('li[data-project="p-half"]')).toBeVisible()
    await menuItem(page, 'p-half', 'Restore')
    await expect(live).toBeVisible()
    await expect(archivedButton).toHaveCount(0)
  })

  test('at the free cap, New project offers a delete that needs the name typed', async ({ page }) => {
    watch(page, 'a Free designer with three projects asking for a fourth')
    await open(page)
    await page.getByRole('button', { name: 'New project. Your 3 projects are saved' }).click()
    const limit = page.getByTestId('project-create-refusal')
    await expect(limit).toContainText('Your 3 projects are saved')
    await expect(limit.getByRole('link', { name: 'Get Pro' })).toHaveAttribute('href', '/plans')
    await limit.getByRole('button', { name: 'Delete a project' }).click()
    await limit.getByRole('button', { name: 'Delete Harbour Rebrand' }).click()

    const confirm = page.getByRole('button', { name: 'Permanently delete' })
    const typed = page.getByLabel('Type the project name to confirm deleting Harbour Rebrand')
    await expect(confirm).toBeDisabled()
    await typed.fill('Harbour')
    await expect(confirm, 'part of the name is not enough').toBeDisabled()
    await typed.fill('Harbour Rebrand')
    await confirm.click()
    await expect(card(page, 'p-half')).toHaveCount(0)
    await expect(card(page, 'p-done')).toBeVisible()
    expect((await stored(page)).map((p) => p.id).sort()).toEqual(['p-blank', 'p-done'])
  })

  test('the cap dialog opens on Get Pro, and the delete list opens on its first project', async ({ page }) => {
    watch(page, 'a keyboard user at the free cap')
    await open(page)
    await page.getByRole('button', { name: 'New project. Your 3 projects are saved' }).click()
    const dialog = page.getByTestId('project-create-refusal')
    await expect(dialog.getByRole('link', { name: 'Get Pro' })).toBeFocused()
    await dialog.getByRole('button', { name: 'Delete a project' }).click()
    const first = dialog.getByRole('button').filter({ hasText: 'Violet Lime' })
    await expect(first).toBeFocused()
  })

  test('a chosen cover is still chosen after a reload', async ({ page }) => {
    watch(page, 'a designer changing a project cover')
    await open(page)
    const dialog = page.locator('dialog.ws-kindly')
    await menuItem(page, 'p-done', 'Change cover')
    const kinds = dialog.locator('.ws-kinds button')
    await expect(kinds.first()).toBeVisible()
    const chosen = await kinds.evaluateAll((els) => els.findIndex((el) => el.getAttribute('aria-pressed') !== 'true'))
    await kinds.nth(chosen).click()
    await dialog.getByRole('button', { name: 'Done' }).click()
    await expect(dialog).toHaveCount(0)
    await page.reload()
    await expectRendered(page, '/projects')
    await menuItem(page, 'p-done', 'Change cover')
    await expect(kinds.nth(chosen)).toHaveAttribute('aria-pressed', 'true')
    await expect(dialog.locator('button[aria-pressed="true"]')).toHaveCount(1)
  })
})

test.describe('changing one project', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  const KEPT = 'Some changes couldn’t be saved in this browser. Keep this tab open until they reach your account.'

  // MUTATION: call toast() instead of sayProjectKept() in Projects.jsx: "Name saved" shows over a refused write.
  test('a change this browser could not store is never called saved', async ({ page }) => {
    watch(page, 'a designer whose browser storage is full')
    await open(page)
    await page.evaluate(() => {
      const set = Storage.prototype.setItem
      Storage.prototype.setItem = function refusing(key, value) {
        if (key === 'vs-projects') throw new DOMException('full', 'QuotaExceededError')
        return set.call(this, key, value)
      }
    })
    await menuItem(page, 'p-half', 'Rename')
    await page.locator('#ws-rename').fill('Harbour Two')
    await page.locator('#ws-rename').press('Enter')
    await expect(page.getByText(KEPT).first()).toBeVisible()
    await expect(page.getByText('Name saved')).toHaveCount(0)
    await menuItem(page, 'p-done', 'Archive')
    await expect(page.getByText('Violet Lime archived')).toHaveCount(0)
  })

  test('rename, archive and Undo touch only the project they were used on', async ({ page }) => {
    watch(page, 'a designer tidying one of three projects')
    await open(page)
    const others = async (id) => JSON.stringify((await stored(page)).filter((p) => p.id !== id).sort((a, b) => (a.id < b.id ? -1 : 1)))
    const before = await others('p-half')
    await menuItem(page, 'p-half', 'Rename')
    await page.locator('#ws-rename').fill('Harbour Two')
    await page.locator('#ws-rename').press('Enter')
    await expect.poll(() => storedName(page, 'p-half')).toBe('Harbour Two')
    await menuItem(page, 'p-half', 'Archive')
    await expect(card(page, 'p-half')).toHaveCount(0)
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(card(page, 'p-half')).toBeVisible()
    expect((await stored(page)).find((p) => p.id === 'p-half').archived).toBeFalsy()
    expect(await others('p-half')).toBe(before)
  })
})

test.describe('two tabs open', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  const writeElsewhere = (other, id, patch) => other.evaluate(([id, patch]) => {
    const all = JSON.parse(localStorage.getItem('vs-projects'))
    for (const key of Object.keys(all)) all[key] = all[key].map((p) => (p.id === id ? { ...p, ...patch, updatedAt: new Date(Date.now() + 1000).toISOString() } : p))
    localStorage.setItem('vs-projects', JSON.stringify(all))
  }, [id, patch])
  // A tab on a page that saves nothing, so only the change under test is written.
  const elsewhere = async (page) => {
    const other = await page.context().newPage()
    await go(other, '/terms')
    return other
  }

  // MUTATION: in ProjectCard.jsx pass the box's value on even when nobody typed: the old name is written back.
  test('a rename box nobody typed in does not write the old name back', async ({ page }) => {
    watch(page, 'someone who opened Rename and changed their mind')
    await open(page)
    const other = await elsewhere(page)
    await menuItem(page, 'p-half', 'Rename')
    const box = page.locator('#ws-rename')
    await expect(box).toHaveValue('Harbour Rebrand')
    await writeElsewhere(other, 'p-half', { name: 'Harbour Two' })
    await page.waitForTimeout(300)
    await box.press('Enter')
    await expect(box).toHaveCount(0)
    await expect(page.getByText('Name saved')).toHaveCount(0)
    expect(await storedName(page, 'p-half')).toBe('Harbour Two')
  })

  // MUTATION: make Undo call archiveProject() with no check: it archives the project a second time.
  test('Undo does nothing once another tab has put the project back', async ({ page }) => {
    watch(page, 'a designer with the dashboard open twice')
    await open(page)
    const other = await elsewhere(page)
    await menuItem(page, 'p-half', 'Archive')
    await expect(card(page, 'p-half')).toHaveCount(0)
    await writeElsewhere(other, 'p-half', { archived: false })
    await expect(card(page, 'p-half')).toBeVisible()
    await page.getByRole('button', { name: 'Undo' }).click()
    await page.waitForTimeout(300)
    await expect(card(page, 'p-half')).toBeVisible()
    expect((await stored(page)).find((p) => p.id === 'p-half').archived).toBeFalsy()
  })
})

test.describe('renaming on a short phone', () => {
  test.use({ viewport: { width: 390, height: 600 }, hasTouch: true, isMobile: true })

  test('the whole box sits above the phone bar', async ({ page }) => {
    watch(page, 'a thumb renaming the last project on a short phone')
    await open(page)
    await menuItem(page, 'p-blank', 'Rename')
    const box = page.getByRole('textbox', { name: 'Project name' })
    await expect(box).toBeFocused()
    const clear = () => page.evaluate(() => {
      const form = document.querySelector('.ws-ren').getBoundingClientRect()
      const bar = document.querySelector('nav.pnav-tabs').getBoundingClientRect()
      return form.top >= 0 && form.bottom <= bar.top
    })
    await expect.poll(clear, { message: 'the box and its hint are between the top of the screen and the bar' }).toBe(true)
    // Held, not passed through on the way somewhere else.
    await page.waitForTimeout(500)
    expect(await clear()).toBe(true)
  })
})

test.describe('recent exports, samples and the first project', () => {
  const EXPORTS = [['e1', 'violet-lime-tokens.css', 'CSS', 2048], ['e2', 'hero.webp', 'WEBP', 3 * 1024 * 1024]]

  test('an export row shows its file type as text, and a size without a trailing .0', async ({ page }) => {
    watch(page, 'a designer who has exported files and saved no project')
    await page.addInitScript((rows) => {
      localStorage.setItem('vs-design-analytics', JSON.stringify({ toolOpens: { 'palette-generator': 1, palette: 1 } }))
      localStorage.setItem('vs-recent-exports', JSON.stringify(rows.map(([id, filename, format, bytes]) => (
        { id, tool: 'palette', toolLabel: 'Palette Builder', format, filename, bytes, at: Date.now() - 300_000, projectId: null }))))
    }, EXPORTS)
    await open(page, { projects: [] })
    await expect(page.getByRole('heading', { name: 'Recent exports' })).toBeVisible()
    const rows = page.locator('.ws-files li')
    await expect(rows).toHaveCount(2)
    for (const [i, [, , format]] of EXPORTS.entries()) {
      await expect.poll(() => rows.nth(i).locator('.ws-type').innerText(), { message: 'the type, as it reads' }).toBe(format)
      await expect(rows.nth(i).locator('a > .ws-pic svg'), 'no tool picture').toHaveCount(0)
    }
    await expect(rows.nth(0)).toContainText('2 KB')
    await expect(rows.nth(1)).toContainText('3 MB')
    await expect(page.locator('.ws-files')).not.toContainText('.0 ')
  })

  test('on a phone, exports leave room for the first project, and a long name can be read', async ({ page }) => {
    watch(page, 'someone on a phone who has exported files and saved no project')
    const names = ['fernway-type-scale-with-a-long-descriptive-name.css', 'hero.webp', 'mark.svg', 'tokens.json']
    await page.addInitScript((list) => {
      localStorage.setItem('vs-design-analytics', JSON.stringify({ toolOpens: { palette: 1 } }))
      localStorage.setItem('vs-recent-exports', JSON.stringify(list.map((filename, i) => (
        { id: `e${i}`, tool: 'palette', toolLabel: 'Palette Builder', format: 'CSS', filename, bytes: 2048, at: Date.now() - 300_000, projectId: null }))))
    }, names)
    await page.setViewportSize({ width: 390, height: 664 })
    await open(page, { projects: [] })
    const rows = page.locator('.ws-files li')
    await expect(rows).toHaveCount(1)
    const press = await page.getByRole('button', { name: 'New project' }).boundingBox()
    const bar = await page.locator('nav.pnav-tabs').boundingBox()
    expect(press.y + press.height, 'New project is on the first screen').toBeLessThanOrEqual(bar.y)
    expect(await rows.first().locator('.ws-nm').evaluate((el) => el.scrollHeight - el.clientHeight), 'the name is whole').toBeLessThanOrEqual(1)
    await expect(rows.first().locator('.ws-when')).toBeVisible()
    await page.getByRole('button', { name: 'Show all 4 exports' }).click()
    await expect(rows).toHaveCount(4)
    await expect(rows.nth(1).locator('a')).toBeFocused()
  })

  test('restoring a project keeps the keyboard in the archived list', async ({ page }) => {
    watch(page, 'someone bringing two old projects back by keyboard')
    const at = new Date().toISOString()
    await open(page, { plan: 'pro', projects: [{ id: 'live', name: 'Live one', updatedAt: at }, { id: 'old-1', name: 'Old one', archived: true, updatedAt: at }, { id: 'old-2', name: 'Old two', archived: true, updatedAt: at }] })
    await page.getByRole('button', { name: 'Archived (2)' }).click()
    await page.getByRole('button', { name: 'More for Old one' }).click()
    await page.getByRole('menuitem', { name: 'Restore' }).click()
    await expect(page.getByRole('button', { name: 'More for Old two' })).toBeFocused()
  })

  test('tool names are whole when the reader doubles their text', async ({ page }) => {
    watch(page, 'someone with large text on a phone')
    await page.setViewportSize({ width: 390, height: 664 })
    await open(page)
    await page.addStyleTag({ content: 'html{font-size:200%!important}.ws .ws-tile .ws-nm{font-size:26px!important;line-height:36px!important}' })
    const cut = await page.locator('.ws-tile .ws-nm span').evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent))
    expect(cut).toEqual([])
  })

  test('on a phone, the Projects heading stays put when the free count arrives', async ({ page }) => {
    watch(page, 'someone opening their dashboard on a slow connection')
    await page.setViewportSize({ width: 390, height: 664 })
    await page.addInitScript(() => localStorage.setItem('vs-session-hint', '1'))
    await signIn(page, { plan: 'free', projects: 1, authDelay: 3000 })
    await go(page, '/projects')
    const heading = page.locator('#ws-h2')
    await expect(page.getByText('Loading your projects')).toBeAttached()
    await expect(heading).toHaveText('Projects')
    const before = (await heading.boundingBox()).y
    await expect(page.locator('.ws-plan')).toContainText('1 of 3', { timeout: 15_000 })
    expect(Math.abs((await heading.boundingBox()).y - before)).toBeLessThanOrEqual(1)
  })

  test('a project with no colours is not offered a cover to change', async ({ page }) => {
    watch(page, 'someone who has only named a project')
    await open(page, { projects: [{ id: 'p-name', name: 'Only a name', updatedAt: new Date().toISOString() }] })
    await page.getByRole('button', { name: 'More for Only a name' }).click()
    await expect(page.getByRole('menuitem', { name: 'Rename' })).toBeVisible()
    await expect(page.getByRole('menuitem', { name: 'Change cover' })).toHaveCount(0)
  })

  // MUTATION: give .tool-art a fixed width or height.
  test('a tool picture fills its tile and is never cut off, from phone to desktop', async ({ page }) => {
    watch(page, 'someone resizing the window')
    await go(page, '/projects')
    for (const width of [390, 512, 600, 720, 767, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      await expect(async () => {
        const over = await page.locator('.ws-tools .ws-pic').evaluateAll((els) => els.map((el) => {
          const art = el.querySelector('.tool-art')
          return art ? art.getBoundingClientRect().height / el.getBoundingClientRect().height : 0
        }))
        expect(Math.min(...over), `at ${width}`).toBeGreaterThan(0.99)
        expect(Math.max(...over), `at ${width}`).toBeLessThanOrEqual(1.01)
      }).toPass({ timeout: 5000 })
    }
  })

  // MUTATION: remove the holdKeys effect from PillNav: the first letters are lost.
  for (const wait of [0, 1200]) {
    test(`search keeps what is typed while it loads${wait ? ', on a slow line' : ''}, and an early Enter opens nothing`, async ({ page }) => {
      watch(page, 'a fast typist')
      await page.route(/CommandPalette[^/]*\.js/, async (route) => { await new Promise((done) => setTimeout(done, wait)); await route.continue() })
      await go(page, '/projects')
      await page.keyboard.press('Control+k')
      await page.keyboard.type('contx', { delay: 40 })
      await page.keyboard.press('Backspace')
      if (wait) await page.keyboard.press('Enter')
      await page.keyboard.type('rast', { delay: 40 })
      await expect(field(page)).toHaveValue('contrast')
      await expect(page).toHaveURL(/\/projects$/)
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(/\/create\/contrast/)
    })
  }

  test('signed-out samples are captioned by their typeface', async ({ page }) => {
    watch(page, 'a visitor looking at the samples')
    await go(page, '/projects')
    await expect(page.locator('.ws-work .ws-cap b')).toHaveText(['Round sans', 'Soft serif', 'Wide sans'])
    await expect(page.locator('.ws-work .ws-cap small')).toHaveText(['Sample', 'Sample', 'Sample'])
  })

  test('with no projects the tile is one button, with a solid New project inside it', async ({ page }) => {
    watch(page, 'a new account')
    await open(page, { projects: [] })
    const tile = page.locator('.ws-slot button')
    await expect(tile).toHaveCount(1)
    await expect(tile).toHaveClass(/ws-solid/)
    await expect(tile).toHaveText('New project')
    await expect(page.locator('.ws-slot')).toContainText('Keep a name, colours and fonts together')
    await expect(page.locator('.ws-slot button button, .ws-slot button a')).toHaveCount(0)
  })
})

test.describe('the project menu beside its button', () => {
  for (const size of [{ width: 768, height: 700 }, { width: 1440, height: 640 }]) {
    test(`it opens against the button and never over it, ${size.width}`, async ({ page }) => {
      watch(page, 'a designer pressing the three dots twice by accident')
      await open(page, { plan: 'pro', size, projects: Array.from({ length: 8 }, (_, i) => half(`p-${i}`, `Project ${i}`)) })
      for (const [id, place] of [['p-0', 'start'], ['p-7', 'end']]) {
        const dots = card(page, id).locator('.ws-more')
        await dots.evaluate((el, block) => el.scrollIntoView({ block }), place)
        await dots.click()
        const menu = page.getByRole('menu')
        await expect(menu).toBeVisible()
        // Measured once the opening movement has ended.
        await menu.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
        const b = await dots.boundingBox()
        const m = await menu.boundingBox()
        const gap = Math.max(m.y - (b.y + b.height), b.y - (m.y + m.height))
        expect(gap, `${id}: the menu covers its own button`).toBeGreaterThanOrEqual(0)
        expect(gap, `${id}: the menu is away from its button`).toBeLessThanOrEqual(12)
        await page.keyboard.press('Escape')
        await expect(menu).toHaveCount(0)
      }
    })
  }

  test('for Pro, the number beside Projects is the number of covers under it', async ({ page }) => {
    watch(page, 'a Pro designer who archived a project')
    await open(page, { plan: 'pro', projects: [half('p-a', 'One'), half('p-b', 'Two'), { ...half('p-c', 'Three'), archived: true }] })
    await expect(page.locator('.ws-num')).toHaveText('2')
  })

  // BREAK: put the soft hyphen (00AD) back in Cover.jsx.
  test('a very long word in a name can break, and no hyphen is added to the name', async ({ page }) => {
    watch(page, 'a designer whose client has one very long name')
    await open(page, { projects: [half('p-a', 'Donaudampfschifffahrtsgesellschaft')] })
    const shown = await card(page, 'p-a').locator('.cv-field b').textContent()
    expect(shown).toContain('\u200B')
    expect(shown).not.toMatch(/[-\u00AD]/)
  })
})

test.describe('a long list and pinning, by keyboard and pointer', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('Show all fills whole rows first, then puts focus on the first new project', async ({ page }) => {
    watch(page, 'a keyboard user opening a long list')
    await open(page, { plan: 'pro', projects: Array.from({ length: 14 }, (_, i) => half(`p-${i}`, `Project ${i}`)) })
    await expect(page.locator('.ws-covers > li')).toHaveCount(12)
    const more = page.getByRole('button', { name: 'Show all 14 projects' })
    await more.focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('.ws-covers > li')).toHaveCount(14)
    await expect(page.locator('.ws-covers > li').nth(12).locator('a')).toBeFocused()
  })

  test('a tool stays put while pinning, stands out, and moves to the front when it is done', async ({ page }) => {
    watch(page, 'a designer choosing the tools they use most')
    await open(page)
    await allTools(page).click()
    await page.getByRole('button', { name: 'Choose pinned tools' }).click()
    const ids = () => page.locator('.ws-tools > li').evaluateAll((els) => els.map((el) => el.dataset.tool))
    const before = await ids()
    await tool(page, 'emoji').getByRole('button', { name: /^Pin / }).click()
    expect(await ids(), 'nothing moves under the pointer').toEqual(before)
    await expect(tool(page, 'emoji').locator('.tool-art')).toHaveCSS('opacity', '1')
    await expect(tool(page, 'gradient').locator('.tool-art')).toHaveCSS('opacity', '0.35')
    await page.getByRole('button', { name: 'Done pinning' }).click()
    expect((await ids())[0]).toBe('emoji')
  })
})

test.describe('small things on a phone', () => {
  test.use(PHONE)

  test('a tapped tool or cover does not leave an underline behind', async ({ page }) => {
    watch(page, 'a thumb tapping around the page')
    await open(page)
    // A tap leaves :hover on the link, so no hover rule for the underline may sit behind the hover query.
    for (const link of [tool(page, 'palette').locator('a'), card(page, 'p-half').locator('a').first()]) {
      await link.hover()
      expect(await link.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe('none')
    }
  })
})

test.describe('the project menu and renaming on a phone', () => {
  test.use(PHONE)

  test('the menu names the project, has a Close, and takes focus with no colour chosen', async ({ page }) => {
    watch(page, 'a thumb opening a project menu')
    await open(page)
    await card(page, 'p-half').locator('.ws-more').tap()
    const menu = page.getByRole('menu')
    await expect(menu.getByText('Harbour Rebrand', { exact: true })).toBeVisible()
    const close = menu.getByRole('menuitem', { name: 'Close' })
    await expect(close).toBeVisible()
    await expect(menu).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(close).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(menu.getByRole('menuitem', { name: /^Use #/ }).first()).toBeFocused()
    await close.tap()
    await expect(menu).toHaveCount(0)
  })

  test('rename says to tap away, and Cancel puts the old name back', async ({ page }) => {
    watch(page, 'a thumb changing their mind about a name')
    await open(page)
    await card(page, 'p-half').locator('.ws-more').tap()
    await page.getByRole('menuitem', { name: 'Rename', exact: true }).tap()
    await expect(page.getByText('Tap away to save.')).toBeVisible()
    await page.getByRole('textbox', { name: 'Project name' }).fill('Quay Street')
    await page.getByRole('button', { name: 'Cancel' }).tap()
    await expect(page.locator('.ws-ren')).toHaveCount(0)
    await expect(card(page, 'p-half').locator('.cv-field b')).toHaveText('Harbour Rebrand')
    expect(await storedName(page, 'p-half')).toBe('Harbour Rebrand')
  })
})

test.describe('what the page shows', () => {
  test('a list that did not load has one Try again, and the sync strip still shows elsewhere', async ({ page }) => {
    watch(page, 'a designer on a new device whose projects were refused')
    // Writes are refused too, so a later save cannot clear the failure and take the strip with it.
    await signIn(page, { plan: 'free', projects: [], deny: ['sync/projects'] })
    await go(page, '/projects')
    await expect(page.locator('.ws-fail')).toBeVisible({ timeout: 10_000 })
    const strip = page.locator('.sync-notice[data-sync-channel="projects"]')
    await expect(strip).toHaveCount(0)
    await expect(page.getByRole('button', { name: /try again|retry/i })).toHaveCount(1)
    await page.locator('.ws-tools li[data-tool="palette"] a').first().click()
    await expect(page).toHaveURL(/\/create\/palette/)
    await expect(strip, 'every other page still says the projects did not load').toBeVisible()
  })

  test('while the list loads there is no empty state and no count', async ({ page }) => {
    watch(page, 'a Free designer on a new device, the list still on its way')
    const list = three().map((p) => ({ ...p, updatedAt: ago(DAY) }))
    await signIn(page, {
      plan: 'free',
      projects: [],
      docs: { [`users/${UID}/sync/projects`]: { list, v: 1, _updatedAt: Date.now() - DAY } },
      slowReads: [{ path: 'sync/projects', ms: 6000 }],
    })
    await go(page, '/projects')
    await expect(page.getByText('Loading your projects')).toBeAttached()
    await expect(page.locator('.ws-wait')).toHaveCount(4)
    await expect(page.locator('.ws-slot'), 'no empty New project tile').toHaveCount(0)
    await expect(page.locator('.ws-work').getByText('Sample'), 'no samples').toHaveCount(0)
    await expect(page.getByText(/free (projects )?used/), 'no count').toHaveCount(0)
    await expect(card(page, 'p-done')).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('.ws-wait')).toHaveCount(0)
  })

  for (const width of [390, 1440]) {
    test(`with all three free projects the title and tools are painted, not covered, at ${width}`, async ({ page }) => {
      watch(page, `a Free designer at the cap at ${width}`)
      await open(page, { size: { width, height: 900 } })
      await expect(card(page, 'p-done')).toBeVisible()
      const covered = await page.evaluate(() => {
        const bad = []
        for (const sel of ['.ws h1', '.pnav-find', '.ws-tools li:first-child a', '.ws-ph h2']) {
          const el = document.querySelector(sel)
          const r = el.getBoundingClientRect()
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          if (!el.contains(hit)) bad.push(`${sel} at ${Math.round(r.top)} of ${innerHeight} is under ${hit?.outerHTML.slice(0, 120)}`)
        }
        for (const el of document.querySelectorAll('.ws, .ws > *')) {
          const { position } = getComputedStyle(el)
          if (position === 'fixed' || position === 'absolute') bad.push(`${el.className || el.tagName} is ${position}`)
        }
        return bad
      })
      expect(covered).toEqual([])
    })
  }

  for (const width of [320, 390, 768, 1024, 1440]) {
    test(`no side scroll at ${width}, with a long project name`, async ({ page }) => {
      watch(page, `a designer at ${width}`)
      const long = 'Northern Harbour Restoration Cooperative Winter Campaign Identity'
      await open(page, { size: { width, height: 800 }, projects: [complete('p-long', long, ago(MINUTE)), half()] })
      await expect(card(page, 'p-long')).toBeVisible()
      expect(await sideScroll(page)).toBeLessThanOrEqual(0)
    })

    test(`no side scroll signed out at ${width}`, async ({ page }) => {
      watch(page, `a visitor at ${width}`)
      await page.setViewportSize({ width, height: 800 })
      await go(page, '/projects')
      await expect(page.getByRole('heading', { level: 1, name: 'Design tools' })).toBeVisible()
      expect(await sideScroll(page)).toBeLessThanOrEqual(0)
    })
  }

  test.describe('touch targets on a phone', () => {
    test.use(PHONE)

    test('every control on the page is at least 44px each way', async ({ page }) => {
      watch(page, 'a thumb on the projects page')
      await open(page)
      await expect(card(page, 'p-done')).toBeVisible()
      const small = await page.evaluate(() => [...document.querySelectorAll('.ws a, .ws button')]
        .filter((el) => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden')
        .map((el) => {
          const r = el.getBoundingClientRect()
          return { el: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }
        })
        .filter((r) => r.w < 44 || r.h < 44))
      expect(small).toEqual([])
    })
  })
})
