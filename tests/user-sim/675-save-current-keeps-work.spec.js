// "Save current" on a project page, and "Overwrite with current design" in its menu.
//
// Both write the working design over a saved project, and the page does not show
// that design. So an empty one must change nothing, a part it does not hold must
// keep its saved version, and replacing real work is asked first and can be undone.
//
// Every test reads what is stored, not only what the page says.
import { test, expect } from './base.js'
import { chooseMenuOption, go, watch, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const EMAIL = 'free.user@uil4b.test'
const UID = 'test-uid-free'
const AT = '2026-09-01T09:00:00.000Z'
const design = (patch) => ({ ...structuredClone(DEFAULT_DESIGN), ...patch })
const palette = (...colors) => ({ palette: { ...DEFAULT_DESIGN.palette, base: colors[0], colors } })
const fonts = (family) => ({ fonts: { heading: { family, weight: 700, category: 'sans-serif' }, body: { family: 'Lora', weight: 400, category: 'serif' } } })
const HARBOUR = { id: 'p1', name: 'Harbour', createdAt: AT, updatedAt: AT, design: design({ ...palette('#0F5C5B', '#F2A65A', '#14211F'), ...fonts('Manrope') }) }
const PIER = { id: 'p2', name: 'Pier', createdAt: AT, updatedAt: '2026-08-01T09:00:00.000Z', design: design(palette('#2F5D3A', '#C96F3B')) }
const onAccount = Object.fromEntries([HARBOUR, PIER].map((p) => [`users/${UID}/projects/${p.id}`, { project: p, updatedAt: p.updatedAt, deletedAt: null }]))

/** Signed in with two projects, and `board` as the working design when one is given. */
async function start(page, { board, account = false } = {}) {
  await signIn(page, { plan: 'free', projects: [HARBOUR, PIER], ...(account ? { docs: onAccount } : null) })
  if (!board) return
  await page.addInitScript((value) => {
    if (sessionStorage.getItem('board-seeded')) return
    sessionStorage.setItem('board-seeded', '1')
    localStorage.setItem('vs-current-design', JSON.stringify(value))
  }, board)
}
const saved = (page, id = 'p1') => page.evaluate(([email, pid]) => {
  const d = JSON.parse(localStorage.getItem('vs-projects') || '{}')[email].find((p) => p.id === pid).design
  return { colours: d.palette.colors, heading: d.fonts.heading.family, ratio: d.typeScale.ratio }
}, [EMAIL, id])
const visit = (page, path) => page.evaluate((to) => {
  window.history.pushState({}, '', to)
  window.dispatchEvent(new PopStateEvent('popstate'))
}, path)
const shows = (page, name) => expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
const save = (page) => page.getByRole('button', { name: 'Save current' }).click()
const question = (page) => page.getByRole('dialog', { name: 'Save over Harbour?' })
/** The press has been answered; the stored project is checked before the words. */
const answered = (page) => expect(page.locator('.toast.show')).toBeVisible()
const toast = (page, text) => page.locator('.toast').filter({ hasText: text })

// A hidden toast is only faded out, which still counts as visible, so ask for the shown one.
const shown = (page, text) => page.locator('.toast.show').filter({ hasText: text })

const WAS = { colours: ['#0F5C5B', '#F2A65A', '#14211F'], heading: 'Manrope', ratio: 1.25 }
const PIER_WAS = { colours: ['#2F5D3A', '#C96F3B'], heading: 'Inter', ratio: 1.25 }
const NEW_COLOURS = design(palette('#7A1FA2', '#FFC107'))
const NEW_SCALE = design({ typeScale: { ...DEFAULT_DESIGN.typeScale, base: 18, ratio: 1.5 } })

test.describe('with nothing on the board', () => {
  const ways = [
    ['opened from the dashboard', 'Harbour', 'p1', WAS, async (page) => { await go(page, '/projects'); await page.locator('main a[href="/projects/p1"]').first().click() }],
    ['opened from another project', 'Pier', 'p2', PIER_WAS, async (page) => { await go(page, '/projects/p1'); await shows(page, 'Harbour'); await page.locator('main a[href="/projects/p2"]').first().click() }],
    ['opened from a link', 'Harbour', 'p1', WAS, (page) => go(page, '/projects/p1')],
    ['reloaded', 'Pier', 'p2', PIER_WAS, async (page) => { await go(page, '/projects/p2'); await shows(page, 'Pier'); await page.reload() }],
  ]
  for (const [how, name, id, was, open] of ways) {
    test(`Save current changes nothing on a project ${how}`, async ({ page }) => {
      watch(page, `a designer pressing Save current on a project ${how}`)
      await start(page)
      await open(page)
      await shows(page, name)
      await save(page)
      await answered(page)
      expect(await saved(page, id)).toEqual(was)
      await expect(toast(page, `so “${name}” is still as you saved it`)).toBeVisible()
      await expect(page.getByRole('button', { name: 'Nothing to save' })).toBeVisible()
      await page.reload()
      await shows(page, name)
      expect(await saved(page, id)).toEqual(was)
    })
  }

  test('Overwrite with current design changes nothing', async ({ page }) => {
    watch(page, 'a designer pressing Overwrite in the menu')
    await start(page)
    await go(page, '/projects/p1')
    await page.getByRole('button', { name: 'Actions for Harbour' }).click()
    await page.getByRole('menuitem', { name: 'Overwrite with current design' }).click()
    await answered(page)
    expect(await saved(page)).toEqual(WAS)
    await expect(toast(page, 'so “Harbour” is still as you saved it')).toBeVisible()
  })
})

test('a part the project never had is added without a question, and the rest stays', async ({ page }) => {
  watch(page, 'a designer with only a type scale on the board')
  await start(page, { board: NEW_SCALE })
  await go(page, '/projects/p1')
  await save(page)
  await answered(page)
  expect(await saved(page)).toEqual({ ...WAS, ratio: 1.5 })
  await expect(toast(page, 'Saved over “Harbour”. Its palette and font pair stayed.')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

for (const [width, height] of [[1440, 900], [390, 664]]) {
  test(`replacing a saved part is asked first at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    watch(page, 'a designer whose board holds another palette')
    await start(page, { board: NEW_COLOURS })
    await go(page, '/projects/p1')
    await save(page)
    const ask = question(page)
    await expect(ask).toHaveAccessibleDescription(/will replace the saved palette\./)
    await expect(ask).toContainText('The font pair will stay as saved.')
    await expect(ask.getByRole('button', { name: 'Cancel' })).toBeFocused()
    for (const button of await ask.getByRole('button').all()) {
      await expect(button).toBeInViewport({ ratio: 1 })
      // Polled: the dialog scales up as it opens.
      await expect.poll(async () => (await button.boundingBox()).height).toBeGreaterThanOrEqual(44)
    }
    await page.keyboard.press('Escape')
    await expect(ask).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Save current' })).toBeFocused()
    expect(await saved(page), 'Escape saves nothing').toEqual(WAS)

    await save(page)
    await ask.getByRole('button', { name: 'Replace and save' }).click()
    await expect.poll(() => saved(page)).toEqual({ ...WAS, colours: ['#7A1FA2', '#FFC107'] })
  })
}

test('Undo after moving to another page puts the project back, and it stays after a reload', async ({ page }) => {
  watch(page, 'a designer who notices after leaving the page')
  await start(page, { board: NEW_COLOURS, account: true })
  await go(page, '/projects/p1')
  await save(page)
  await question(page).getByRole('button', { name: 'Replace and save' }).click()
  await expect(toast(page, 'Saved over “Harbour”')).toBeVisible()
  await page.getByRole('link', { name: 'All projects' }).click()
  await expect(page).toHaveURL(/\/projects$/)
  await toast(page, 'Saved over “Harbour”').getByRole('button', { name: 'Undo' }).click()
  await expect(shown(page, '“Harbour” is back as it was')).toBeVisible()
  expect(await saved(page)).toEqual(WAS)
  const board = await page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design')).palette.colors)
  expect(board, 'the unsaved palette is back on the board').toEqual(['#7A1FA2', '#FFC107'])
  // The account gets the restored version, so no other device keeps the replaced one.
  await expect.poll(() => page.evaluate((path) => window.__UIL4B_TEST_STORE__.get(path)?.project?.design?.palette?.colors, `users/${UID}/projects/p1`), { timeout: 10_000 }).toEqual(WAS.colours)
  await go(page, '/projects/p1')
  await shows(page, 'Harbour')
  expect(await saved(page)).toEqual(WAS)
})

test('offline, a save and its Undo both hold in this browser', async ({ page, context }) => {
  watch(page, 'a designer on a train')
  await start(page, { board: NEW_COLOURS })
  await go(page, '/projects/p1')
  await context.setOffline(true)
  await save(page)
  await question(page).getByRole('button', { name: 'Replace and save' }).click()
  await expect.poll(async () => (await saved(page)).colours).toEqual(['#7A1FA2', '#FFC107'])
  await toast(page, 'Saved over “Harbour”').getByRole('button', { name: 'Undo' }).click()
  await expect.poll(() => saved(page)).toEqual(WAS)
  await context.setOffline(false)
  await page.reload()
  await shows(page, 'Harbour')
  expect(await saved(page)).toEqual(WAS)
})

test('a newer change from a second tab is neither emptied by a save nor lost to an Undo', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const [a, b] = [await ctx.newPage(), await ctx.newPage()]
  for (const page of [a, b]) {
    watch(page, 'a designer with the project open in two tabs')
    await start(page, page === a ? { board: NEW_COLOURS } : {})
    await go(page, '/projects/p1')
    await shows(page, 'Harbour')
  }
  await save(a)
  await question(a).getByRole('button', { name: 'Replace and save' }).click()
  await expect.poll(async () => (await saved(b)).colours).toEqual(['#7A1FA2', '#FFC107'])
  // The second tab stores a newer scale on the same project.
  await b.evaluate((email) => {
    const all = JSON.parse(localStorage.getItem('vs-projects'))
    const p = all[email].find((x) => x.id === 'p1')
    p.design.typeScale.ratio = 1.618
    p.updatedAt = new Date().toISOString()
    localStorage.setItem('vs-projects', JSON.stringify(all))
  }, EMAIL)
  await toast(a, 'Saved over “Harbour”').getByRole('button', { name: 'Undo' }).click()
  await expect(shown(a, 'has changed since, so it was left as it is now')).toBeVisible()
  expect(await saved(a)).toEqual({ colours: ['#7A1FA2', '#FFC107'], heading: 'Manrope', ratio: 1.618 })
  await ctx.close()
})

test('Overwrite existing in a tool keeps the parts the tool does not hold', async ({ page }) => {
  watch(page, 'a designer saving a scale over a project from Type Scale')
  await start(page, { board: NEW_SCALE })
  await go(page, '/create/type-scale')
  await page.getByRole('button', { name: 'Save to a project' }).first().click()
  await page.getByRole('button', { name: 'Harbour', exact: true }).click()
  await expect(toast(page, 'Updated: Harbour')).toBeVisible()
  expect(await saved(page)).toEqual({ ...WAS, ratio: 1.5 })
  await visit(page, '/projects/p1')
  await shows(page, 'Harbour')
})

test('a part the project gained after it was opened survives Overwrite existing', async ({ page }) => {
  watch(page, 'a designer whose other tab added a scale to the open project')
  await start(page)
  await go(page, '/projects/p2')
  await page.getByRole('link', { name: 'Open in Palette Builder' }).first().click()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design') || '{}').source?.projectId)).toBe('p2')
  await page.evaluate((email) => {
    const all = JSON.parse(localStorage.getItem('vs-projects'))
    const p = all[email].find((x) => x.id === 'p2')
    p.design.fonts.heading.family = 'Sora'
    p.updatedAt = new Date().toISOString()
    localStorage.setItem('vs-projects', JSON.stringify(all))
  }, EMAIL)
  await visit(page, '/create/type-scale')
  await page.getByRole('button', { name: 'Save to a project' }).first().click()
  await page.getByRole('button', { name: 'Pier', exact: true }).click()
  // Nothing was changed in the tool, so there is nothing to put over the other tab's work.
  await expect(shown(page, 'Nothing changed here yet, so Pier stays as it is')).toBeVisible()
  expect(await saved(page, 'p2')).toEqual({ ...PIER_WAS, heading: 'Sora' })
  await page.keyboard.press('Escape')
  await chooseMenuOption(page, page.getByLabel('Scale ratio'), '1.5')
  await page.getByRole('button', { name: 'Save to a project' }).first().click()
  await page.getByRole('button', { name: 'Pier', exact: true }).click()
  await expect(shown(page, 'Updated: Pier. It was changed elsewhere, so only your type changes went in')).toBeVisible()
  expect(await saved(page, 'p2')).toEqual({ ...PIER_WAS, heading: 'Sora', ratio: 1.5 })
})

test('a board value the project did not take stays on the board', async ({ page }) => {
  watch(page, 'a designer with heavier Inter weights and a new scale')
  const heavy = { heading: { ...DEFAULT_DESIGN.fonts.heading, weight: 900 }, body: DEFAULT_DESIGN.fonts.body }
  await start(page, { board: { ...NEW_SCALE, fonts: heavy } })
  await go(page, '/projects/p1')
  await save(page)
  await answered(page)
  expect(await saved(page)).toEqual({ ...WAS, ratio: 1.5 })
  const weight = () => page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design')).fonts.heading.weight)
  expect(await weight()).toBe(900)
  await page.reload()
  await shows(page, 'Harbour')
  expect(await weight()).toBe(900)
})

test('a long name with no spaces leaves Undo and the question on a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  watch(page, 'a designer who names projects like files')
  const name = 'harbour_street_dental_rebrand_final_v2_approved_2026_print'
  await signIn(page, { plan: 'free', projects: [{ ...HARBOUR, name }] })
  await page.addInitScript((value) => localStorage.setItem('vs-current-design', JSON.stringify(value)), NEW_COLOURS)
  await go(page, '/projects/p1')
  await save(page)
  const title = page.getByRole('dialog').getByRole('heading')
  expect(await title.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), 'the whole title shows').toBe(true)
  await page.getByRole('button', { name: 'Replace and save' }).click()
  const undo = shown(page, 'Saved over').getByRole('button', { name: 'Undo' })
  await expect(undo).toBeInViewport({ ratio: 1 })
  await undo.click()
  await expect(shown(page, 'is back as it was')).toBeVisible()
  expect(await saved(page)).toEqual(WAS)
})

test('a second Overwrite existing keeps a saved weight the tool does not show', async ({ page }) => {
  watch(page, 'a designer pressing Overwrite existing twice')
  const heavy = { ...DEFAULT_DESIGN.fonts, heading: { ...DEFAULT_DESIGN.fonts.heading, weight: 900 } }
  await signIn(page, { plan: 'free', projects: [{ ...HARBOUR, design: design({ typeScale: { ...DEFAULT_DESIGN.typeScale, ratio: 1.333 }, fonts: heavy }) }] })
  await page.addInitScript((value) => localStorage.setItem('vs-current-design', JSON.stringify(value)), NEW_SCALE)
  await go(page, '/create/type-scale')
  const weight = () => page.evaluate((email) => JSON.parse(localStorage.getItem('vs-projects'))[email][0].design.fonts.heading.weight, EMAIL)
  for (const press of ['first', 'second']) {
    await page.getByRole('button', { name: 'Save to a project' }).first().click()
    await page.getByRole('button', { name: 'Harbour', exact: true }).click()
    await expect(shown(page, 'Updated: Harbour')).toBeVisible()
    expect(await weight(), press).toBe(900)
    await page.getByRole('button', { name: 'Dismiss' }).click()
  }
})
