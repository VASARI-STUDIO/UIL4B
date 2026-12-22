// /projects: find a tool or paste a colour, the tools, then the saved projects as covers.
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

const field = (page) => page.getByRole('textbox', { name: 'Find a tool or project, or paste a colour' })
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
  test('a search highlights the tool and the project, and Enter opens the first tool', async ({ page }) => {
    watch(page, 'a designer typing a word that is both a tool and a project')
    await open(page, { size: { width: 1440, height: 900 } })
    await field(page).fill('gradient')
    await expect(tool(page, 'gradient')).toHaveClass(/ws-held/)
    await expect(tool(page, 'emoji')).toHaveClass(/ws-dim/)
    await expect(card(page, 'p-blank')).toHaveClass(/ws-hit/)
    await expect(card(page, 'p-half')).not.toHaveClass(/ws-hit/)
    await expect(page.locator('.ws-count')).toHaveText('1 tool, 1 project found')
    await field(page).press('Enter')
    await expect(page).toHaveURL(/\/create\/gradient/)
  })

  test('a search that only matches a project moves it first, and Enter opens it', async ({ page }) => {
    watch(page, 'a designer looking for one project by name')
    await open(page, { size: { width: 1440, height: 900 } })
    await field(page).fill('harbour')
    await expect(card(page, 'p-half')).toHaveClass(/ws-hit/)
    await expect(page.locator('.ws-covers li[data-project]').first()).toHaveAttribute('data-project', 'p-half')
    await field(page).press('Enter')
    await expect(page).toHaveURL(/\/projects\/p-half$/)
  })

  for (const [id, path] of [['palette', /\/create\/palette/], ['contrast', /contrast/], ['gradient', /gradient/], ['tint', /tint/]]) {
    test(`a pasted hex opens ${id} with that colour`, async ({ page }) => {
      watch(page, `a designer pasting a colour and opening ${id}`)
      await open(page, { size: { width: 1440, height: 900 } })
      await field(page).fill(HEX)
      await expect(page.locator('.ws-count')).toHaveText('4 tools take this colour')
      await tool(page, id).locator('a').click()
      await expect(page).toHaveURL(path)
      await expect.poll(() => page.evaluate((hex) => {
        const bare = hex.slice(1).toLowerCase()
        const held = [...document.querySelectorAll('#main input, #main textarea')].map((n) => n.value)
        return `${held.join(' ')} ${document.querySelector('#main').innerText}`.toLowerCase().includes(bare)
      }, HEX), { message: `${id} shows ${HEX}`, timeout: 15_000 }).toBe(true)
    })
  }
})

test.describe('the search screen on a phone', () => {
  test.use(PHONE)

  const sheet = (page) => page.getByRole('dialog', { name: 'Search' })
  const opened = async (page) => {
    await open(page)
    await field(page).tap()
    await expect(sheet(page)).toBeVisible()
  }

  test('keeps focus inside it while tabbing both ways', async ({ page }) => {
    watch(page, 'a keyboard user on a phone-sized screen')
    await opened(page)
    const inside = () => page.evaluate(() => !!document.activeElement?.closest('.ws-shelf'))
    await field(page).focus()
    await page.keyboard.press('Shift+Tab')
    expect(await inside(), 'Shift+Tab from the first control wraps').toBe(true)
    await page.keyboard.press('Tab')
    await expect(field(page), 'and Tab from the last comes back to the first').toBeFocused()
    for (let i = 0; i < 40; i += 1) {
      await page.keyboard.press('Tab')
      expect(await inside(), `focus left the search screen after ${i + 1} tabs`).toBe(true)
    }
  })

  for (const [how, close] of [
    ['Done', (page) => page.getByRole('button', { name: 'Done', exact: true }).tap()],
    ['Escape', (page) => page.keyboard.press('Escape')],
    ['Back', (page) => page.goBack()],
  ]) {
    test(`closes with ${how} and stays on the page`, async ({ page }) => {
      watch(page, `a thumb leaving the search screen with ${how}`)
      await opened(page)
      await close(page)
      await expect(sheet(page)).toHaveCount(0)
      await expect(page).toHaveURL(/\/projects$/)
      await expect(page.locator('.ws-tools')).toBeVisible()
    })
  }
})

test.describe('pinning, renaming, archiving and covers', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('a pinned tool is still pinned, and first, after a reload', async ({ page }) => {
    watch(page, 'a designer pinning the emoji tool')
    await open(page)
    await page.getByRole('button', { name: 'Choose pinned tools' }).click()
    await tool(page, 'emoji').getByRole('button', { name: /^Pin / }).click()
    await page.reload()
    await expectRendered(page, '/projects')
    await expect(page.locator('.ws-tools li[data-tool]').first()).toHaveAttribute('data-tool', 'emoji')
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
      await expect(card(page, 'p-half').locator('.ws-cap b')).toHaveText('Quay Street')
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
    await expect(card(page, 'p-half').locator('.ws-cap b')).toHaveText('Harbour Rebrand')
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
    await page.getByRole('button', { name: 'New project. All 3 free projects are used' }).click()
    const limit = page.getByTestId('project-create-refusal')
    await expect(limit).toContainText('You’re using all 3 free projects')
    await expect(limit.getByRole('link', { name: 'See plans' })).toHaveAttribute('href', '/plans')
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

  test('the cap dialog opens on See plans, and the delete list opens on its first project', async ({ page }) => {
    watch(page, 'a keyboard user at the free cap')
    await open(page)
    await page.getByRole('button', { name: 'New project. All 3 free projects are used' }).click()
    const dialog = page.getByTestId('project-create-refusal')
    await expect(dialog.getByRole('link', { name: 'See plans' })).toBeFocused()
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

  test('signed-out samples are captioned Spread, Type and Colour blocks', async ({ page }) => {
    watch(page, 'a visitor looking at the samples')
    await go(page, '/projects')
    await expect(page.locator('.ws-work .ws-cap b')).toHaveText(['Spread', 'Type', 'Colour blocks'])
  })

  test('with no projects the tile is one button, with a solid New project inside it', async ({ page }) => {
    watch(page, 'a new account')
    await open(page, { projects: [] })
    const tile = page.locator('.ws-slot button')
    await expect(tile).toHaveCount(1)
    await expect(tile.locator('.ws-solid')).toHaveText('New project')
    await expect(page.locator('.ws-slot button button, .ws-slot button a')).toHaveCount(0)
  })
})

test.describe('the project menu and renaming on a phone', () => {
  test.use(PHONE)

  test('the menu names the project, has a Close, and starts on the first real row', async ({ page }) => {
    watch(page, 'a thumb opening a project menu')
    await open(page)
    await card(page, 'p-half').locator('.ws-more').tap()
    const menu = page.getByRole('menu')
    await expect(menu.getByText('Harbour Rebrand', { exact: true })).toBeVisible()
    const close = menu.getByRole('menuitem', { name: 'Close' })
    await expect(close).toBeVisible()
    await expect(close).not.toBeFocused()
    await expect.poll(() => page.evaluate(() => document.activeElement?.closest('[role="menu"]') && document.activeElement.getAttribute('aria-label')))
      .toMatch(/^Use #/)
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
    await expect(card(page, 'p-half').locator('.ws-cap b')).toHaveText('Harbour Rebrand')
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
    await expect(strip, 'the failure did reach the strip, so hiding it is what is measured').toHaveCount(1)
    await expect(strip).toHaveCSS('display', 'none')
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
    await expect(page.locator('.ws-wait')).toHaveCount(3)
    await expect(page.locator('.ws-slot'), 'no empty New project tile').toHaveCount(0)
    await expect(page.locator('.ws-work').getByText('Sample'), 'no samples').toHaveCount(0)
    await expect(page.getByText(/free projects used/), 'no count').toHaveCount(0)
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
        for (const sel of ['.ws h1', '.ws-field input', '.ws-tools li:first-child a', '.ws-ph h2']) {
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
      const small = await page.evaluate(() => [...document.querySelectorAll('.ws a, .ws button, .ws input')]
        .filter((el) => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden')
        .map((el) => {
          // The search input's target is the field drawn round it.
          const r = (el.matches('input') ? el.closest('.ws-field') : el).getBoundingClientRect()
          return { el: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }
        })
        .filter((r) => r.w < 44 || r.h < 44))
      expect(small).toEqual([])
    })
  })
})
