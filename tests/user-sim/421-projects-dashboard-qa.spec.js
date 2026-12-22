// /projects: a failed read, long project names, the field's name and the unsaved brand kit.
//
// MUTATION (make the change, the named test goes red, put it back):
//   src/pages/Projects.jsx `failed`: drop the `|| unchecked` term  -> "a failed read stays failed ..."
//   workspace.css: clamp `.ws .ws-cap b` to one line with an ellipsis -> "a long project name ..."
//   Finder.jsx: drop the input's aria-label                        -> "the field is named ..."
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
    // The sync notice is recorded as it appears, so "it cleared" is told apart from "it never showed".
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
    await go(page, '/projects')
    const failed = page.getByRole('alert').filter({ hasText: /Your projects didn.t load/ })
    await expect(failed).toBeVisible({ timeout: 10_000 })
    await expect.poll(() => page.evaluate(() => window.__sawSyncNotice), { message: 'the read failure reached the sync notice' }).toBe(true)
    // The push after the failed read is not denied, so it succeeds and the notice goes.
    await expect(page.locator('[data-testid="sync-notice"]'), 'the auto-save did not clear the sync error').toHaveCount(0, { timeout: 15_000 })

    await expect(failed, 'the failed sheet went with the sync error').toBeVisible()
    await expect(page.getByText(/free projects used/), 'no project count is claimed').toHaveCount(0)
    await expect(page.locator('.ws-slot'), 'the empty-account tile is not drawn').toHaveCount(0)
    await expect(page.locator('.ws-work').getByText('Sample'), 'no samples are drawn').toHaveCount(0)
    await expect(page.locator('.ws li[data-project]')).toHaveCount(0)
    await expect(page.locator('.ws [data-new]'), 'no way to start a project').toHaveCount(0)
  })
})

// 2
test.describe('Open project as a text link on a narrow phone', () => {
  const FREE = () => [complete('p-done', 'Violet Lime', ago(10 * MINUTE)), half()]

  for (const width of [320, 340, 359]) {
    test(`Open project at ${width}px is a 24px target on a mouse`, async ({ page }) => {
      watch(page, `a designer on a ${width}px window`)
      await page.setViewportSize({ width, height: 800 })
      await signIn(page, { plan: 'free', projects: FREE() })
      await go(page, '/projects')
      await expectRendered(page, '/projects')
      await openSheet(page)
      const link = sheetOf(page, 'Violet Lime, latest project').locator('.db-opent')
      await expect(link, 'the text link stands in for the hidden head button').toBeVisible()
      const box = await link.boundingBox()
      expect(box.height, `Open project at ${width}px`).toBeGreaterThanOrEqual(24)
    })
  }

  test('Open project at 320px on touch is a 44px target', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 320, height: 700 }, hasTouch: true, isMobile: true, locale: 'en-AU' })
    try {
      const page = await context.newPage()
      watch(page, 'a thumb on a 320px phone')
      await signIn(page, { plan: 'free', projects: FREE() })
      await go(page, '/projects')
      await expectRendered(page, '/projects')
      await openSheet(page)
      const box = await sheetOf(page, 'Violet Lime, latest project').locator('.db-opent').boundingBox()
      expect(box.height, 'Open project on touch').toBeGreaterThanOrEqual(44)
    } finally {
      await context.close()
    }
  })
})

// 3
// The name takes the whole row on a phone, clamped to two lines; the full name stays in the heading's title.
test('a lead name too long for two lines is clamped to two at 390px, with the full name in its title', async ({ page }) => {
  // At 390px the name has the whole row (about 340px); this one needs three lines, so the clamp keeps two.
  const NAME = 'Harbour Lights Studio Collection Autumn Winter Showcase Edition'
  watch(page, 'a designer on a 390px phone')
  await page.setViewportSize({ width: 390, height: 844 })
  await signIn(page, { plan: 'free', projects: [complete('p-lights', NAME, ago(10 * MINUTE)), half()] })
  await go(page, '/projects')
  await expectRendered(page, '/projects')
  await openSheet(page)
  const sheet = sheetOf(page, `${NAME}, latest project`)
  const name = sheet.getByRole('heading', { level: 2 })
  await expect(name).toHaveText(NAME)
  await expect(name, 'the full name is on the heading').toHaveAttribute('title', NAME)
  // Measure the clamped box, then the same box with the clamp lifted: the difference is the hidden lines.
  const shape = await name.evaluate((el) => {
    const clamped = el.getBoundingClientRect().height
    el.style.webkitLineClamp = 'none'
    const free = el.getBoundingClientRect().height
    el.style.webkitLineClamp = ''
    return { lines: Math.round(clamped / parseFloat(getComputedStyle(el).lineHeight)), hidden: free - clamped }
  })
  expect(shape.lines, 'clamped to two lines').toBe(2)
  expect(shape.hidden, 'the clamp hides the rest of the name, which the title carries').toBeGreaterThan(1)
})

// 4
test('a long project name is shown in full at 390px', async ({ page }) => {
  watch(page, 'a designer with a very long project name')
  const long = 'Northern Harbour Restoration Cooperative Winter Campaign'
  await page.setViewportSize({ width: 390, height: 844 })
  await signIn(page, { plan: 'free', projects: [complete('p-long', long, ago(MINUTE)), half()] })
  await go(page, '/projects')
  const name = page.locator('.ws li[data-project="p-long"] .ws-cap b')
  await expect(name).toHaveText(long)
  const cut = await name.evaluate((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
  expect(cut, 'the name is not clipped').toBe(false)
})

test('the field is named, at 390, 768 and 1440px', async ({ page }) => {
  watch(page, 'a Pro designer with a dozen projects')
  await signIn(page, { plan: 'pro', projects: many(12) })
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    const field = page.getByRole('textbox', { name: 'Find a tool or project, or paste a colour' })
    await expect(field, `the field at ${width}px`).toBeVisible()
    await expect(field, `it says what it is for at ${width}px`).toHaveAttribute('placeholder', /colour/)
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
    await expect(group.getByRole('button', { name: action })).toBeVisible()
  }
})
