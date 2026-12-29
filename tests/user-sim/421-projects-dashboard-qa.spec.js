// /projects: a failed read, long project names, the search's name and the unsaved brand kit.
//
// MUTATION (make the change, the named test goes red, put it back):
//   src/pages/Projects.jsx `failed`: drop the `|| unchecked` term  -> "a failed read stays failed ..."
//   cover.css: clamp `.cv-field b` to one line with an ellipsis -> "a long project name ..."
//   CommandPalette.jsx: drop the input's aria-label                -> "the search is named ..."
//   src/pages/Projects.jsx: remove `<ParkedLine />`                -> "an unsaved parked kit ..."
import { test, expect } from './base.js'
import { go, watch, signIn, expectRendered } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { DAY, MINUTE, ago, complete, half, many } from './fixtures/dashboard-projects.js'

const UID = 'test-uid-free'
const PARKED = 'vs-previous-design'

function remoteProject(id, name, age) {
  return {
    id,
    name,
    design: { palette: { colors: ['#101010', '#2B6CB0', '#F0F0F0'] } },
    createdAt: ago((age + 5) * DAY),
    updatedAt: ago(age * DAY),
  }
}

const ACCOUNT = [remoteProject('r1', 'Offcut', 1), remoteProject('r2', 'Shallow End', 2), remoteProject('r3', 'Tenner', 3)]

test.describe('a projects read that failed', () => {
  test('a failed read stays failed after the sync error clears, and never reads as 0 of 3', async ({ page }) => {
    test.setTimeout(120_000)
    watch(page, 'a Free designer with three projects on a new device, the list refused, an auto-save then goes through')
    // The page says the failed read itself, so the sync notice must not show at any moment.
    await page.addInitScript(() => {
      window.__sawSyncNotice = false
      new MutationObserver(() => {
        if (document.querySelector('[data-testid="sync-notice"]')) window.__sawSyncNotice = true
      }).observe(document, { childList: true, subtree: true })
    })
    await signIn(page, {
      plan: 'free',
      projects: [],
      docs: { [`users/${UID}/sync/projects`]: { list: ACCOUNT, v: 1, _updatedAt: Date.now() - DAY } },
      deny: [{ path: 'sync/projects', ops: ['get'] }],
    })
    const started = Date.now()
    await go(page, '/projects')
    const failed = page.getByRole('alert').filter({ hasText: /Your projects didn.t load/ })
    await expect(failed).toBeVisible({ timeout: 10_000 })
    // The push after the failed read is not denied, so it reaches the account and clears the sync error.
    await expect.poll(() => page.evaluate((path) => window.__UIL4B_TEST_STORE__.get(path)?._updatedAt || 0, `users/${UID}/sync/projects`), { message: 'the auto-save reached the account', timeout: 15_000 }).toBeGreaterThan(started)
    await page.waitForTimeout(500)
    expect(await page.evaluate(() => window.__sawSyncNotice), 'the notice repeated what the page says').toBe(false)

    await expect(failed, 'the failed sheet went with the sync error').toBeVisible()
    await expect(page.getByText(/free projects used/), 'no project count is claimed').toHaveCount(0)
    await expect(page.locator('.ws-slot'), 'the empty-account tile is not drawn').toHaveCount(0)
    await expect(page.locator('.ws-work').getByText('Sample'), 'no samples are drawn').toHaveCount(0)
    await expect(page.locator('.ws li[data-project]')).toHaveCount(0)
    await expect(page.locator('.ws [data-new]'), 'no way to start a project').toHaveCount(0)
  })
})

// 2
test('a long project name is shown in full at 390px', async ({ page }) => {
  watch(page, 'a designer with a very long project name')
  const long = 'Northern Harbour Restoration Cooperative Winter Campaign'
  await page.setViewportSize({ width: 390, height: 844 })
  await signIn(page, { plan: 'free', projects: [complete('p-long', long, ago(MINUTE)), half()] })
  await go(page, '/projects')
  const name = page.locator('.ws li[data-project="p-long"] .cv-field b')
  await expect(name).toHaveText(long)
  const cut = await name.evaluate((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
  expect(cut, 'the name is not clipped').toBe(false)
  const inside = await name.evaluate((el) => el.getBoundingClientRect().bottom <= el.closest('.cv-field').getBoundingClientRect().bottom + 1)
  expect(inside, 'nor cut off by the cover round it').toBe(true)
})

test('the search is named, at 390, 768 and 1440px', async ({ page }) => {
  watch(page, 'a Pro designer with a dozen projects')
  await signIn(page, { plan: 'pro', projects: many(12) })
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    const button = page.locator('.pnav-find')
    await expect(button, `the search at ${width}px`).toBeVisible()
    await button.click()
    const field = page.getByRole('combobox', { name: 'Search tools and projects' })
    await expect(field, `it says what it is for at ${width}px`).toHaveAttribute('placeholder', 'Search tools and projects')
  }
})

test('an unsaved parked kit is drawn on /projects with Continue, Save as project and Discard', async ({ page }) => {
  watch(page, 'a Free designer who started a new kit over unsaved work')
  const design = { ...DEFAULT_DESIGN, identity: { ...(DEFAULT_DESIGN.identity || {}), name: 'Lantern Press' } }
  await page.addInitScript(({ key, value }) => {
    try {
      if (sessionStorage.getItem('__t421_seeded') === '1') return
      sessionStorage.setItem('__t421_seeded', '1')
      localStorage.setItem(key, JSON.stringify(value))
    } catch { /* a blocked store is the app's problem */ }
  }, { key: PARKED, value: { design, parkedAt: Date.now() - 5 * MINUTE } })
  await signIn(page, { plan: 'free', projects: [complete('p-done', 'Violet Lime', ago(10 * MINUTE)), half()] })
  await go(page, '/projects')
  await expectRendered(page, '/projects')

  const group = page.getByRole('group', { name: 'Unsaved brand kit' })
  await expect(group, 'the toast says it is in Your workspace, so it is drawn there').toBeVisible()
  await expect(page.getByTestId('parked-line')).toContainText('Unsaved brand kit (Lantern Press), put aside')
  for (const action of ['Continue', 'Save as project', 'Discard']) {
    const button = group.getByRole('button', { name: action })
    await expect(button).toBeVisible()
    expect((await button.boundingBox()).height, `${action} is too small to press`).toBeGreaterThanOrEqual(44)
    expect(await button.evaluate((el) => getComputedStyle(el).textDecorationLine), `${action} reads as plain text`).toBe('underline')
  }
})

test('every sample says Sample under its own name', async ({ page }) => {
  watch(page, 'a new visitor deciding whether these brands are theirs')
  await go(page, '/projects')
  const samples = page.locator('.ws-work .cover-art')
  await expect(samples.first()).toBeVisible()
  await expect(page.locator('.ws-cap small', { hasText: /^Sample$/ })).toHaveCount(await samples.count())
})

for (const width of [390, 768, 1024, 1440]) {
  test(`tool pictures are whole and a very long name is read in full, ${width}`, async ({ page }) => {
    watch(page, 'a designer with a long client name')
    await page.setViewportSize({ width, height: 900 })
    const long = 'The Port Fairy and Belfast Coast summer festival of the arts and the sea 2027'
    await signIn(page, { plan: 'pro', projects: [complete('p-long', long, ago(MINUTE)), complete('p-word', 'Donaudampfschifffahrtsgesellschaft', ago(DAY))] })
    await go(page, '/projects')
    const names = page.locator('.cv-field b')
    await expect(names).toHaveCount(2)
    for (const box of await names.evaluateAll((els) => els.map((el) => ({ text: el.textContent, over: el.scrollHeight - el.clientHeight, wide: el.scrollWidth - el.clientWidth })))) {
      expect(box.over, `${box.text} is cut at the foot`).toBeLessThanOrEqual(1)
      expect(box.wide, `${box.text} is cut at the side`).toBeLessThanOrEqual(1)
    }
    const cut = await page.locator('.ws .tool-art i, .ws .tool-art img').evaluateAll((els) => els.filter((el) => {
      const pic = el.getBoundingClientRect(), frame = el.closest('.tool-art').parentElement.getBoundingClientRect()
      return pic.width > frame.width + 0.5 || pic.height > frame.height + 0.5
    }).length)
    expect(cut, 'tool pictures past their frame').toBe(0)
    const [title, tool] = [await page.locator('.ws h1').boundingBox(), await page.locator('.ws .ws-pic').first().boundingBox()]
    expect(Math.abs(title.x - tool.x), 'title and tools share the left edge').toBeLessThanOrEqual(1)
    if (width === 768) expect(title.x).toBe(24)
  })
}

for (const width of [360, 390, 1440]) {
  test(`Change cover shows each choice as the page will: names whole, ${width}`, async ({ page }) => {
    watch(page, 'a designer choosing how a client is drawn')
    await page.setViewportSize({ width, height: 800 })
    await signIn(page, { plan: 'pro', projects: [complete('p-f', 'Fernway Nursery', ago(MINUTE))] })
    await go(page, '/projects')
    await page.getByRole('button', { name: 'More for Fernway Nursery' }).click()
    await page.getByRole('menuitem', { name: 'Change cover' }).click()
    const names = page.locator('.ws-kinds .cv-field b')
    await expect(names).toHaveCount(3)
    for (const n of await names.evaluateAll((els) => els.map((el) => {
      const text = el.firstChild, words = el.textContent.split(' ')
      let at = 0
      const split = words.some((w) => { const r = document.createRange(); r.setStart(text, at); r.setEnd(text, at + w.length); at += w.length + 1; return new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size > 1 })
      return { split, over: el.scrollHeight - el.clientHeight }
    }))) {
      expect(n.split, 'a word is broken across two lines').toBe(false)
      expect(n.over, 'the name is cut').toBeLessThanOrEqual(1)
    }
  })
}

test('on a computer, Rename leaves the page where it is when the box is on screen', async ({ page }) => {
  watch(page, 'a designer renaming a project')
  await page.setViewportSize({ width: 1440, height: 900 })
  await signIn(page, { plan: 'pro', projects: many(8) })
  await go(page, '/projects')
  await page.getByRole('button', { name: /^More for/ }).first().click()
  const rename = await page.getByRole('menuitem', { name: 'Rename' }).boundingBox()
  const before = await page.evaluate(() => window.scrollY)
  await page.mouse.click(rename.x + 20, rename.y + 20)
  await expect(page.locator('#ws-rename')).toBeFocused()
  await page.waitForTimeout(400)
  expect(await page.evaluate(() => window.scrollY)).toBe(before)
})

test('a cover answers a press', async ({ page }) => {
  watch(page, 'someone opening a project')
  await signIn(page, { plan: 'pro', projects: many(2) })
  await go(page, '/projects')
  await page.locator('.ws-cover > a').first().hover()
  await page.mouse.down()
  await expect(page.locator('.ws-cover .cover-art').first()).toHaveCSS('transform', 'matrix(0.98, 0, 0, 0.98, 0, 0)')
  await page.mouse.move(2, 2)
  await page.mouse.up()
})
