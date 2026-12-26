// Saving over a project from a tool's save menu, and the Undo that follows.
//
// Saving back to the project a design was opened from is an ordinary save. Any
// other project is asked about before its parts are replaced. The Undo is one Tab
// away, and a later message only covers it for a moment.
import { test, expect } from './base.js'
import { chooseMenuOption, go, watch, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const EMAIL = 'free.user@uil4b.test'
const AT = '2026-09-01T09:00:00.000Z'
const design = (patch) => ({ ...structuredClone(DEFAULT_DESIGN), ...patch })
const palette = (...colors) => ({ palette: { ...DEFAULT_DESIGN.palette, base: colors[0], colors } })
const semantic = { states: { ...DEFAULT_DESIGN.states, success: 2, error: 3 } }
const HARBOUR = { id: 'p1', name: 'Harbour', createdAt: AT, updatedAt: AT, design: design({ ...palette('#0F5C5B', '#F2A65A', '#14211F'), ...semantic }) }
const PIER = { id: 'p2', name: 'Pier', createdAt: AT, updatedAt: AT, design: design(palette('#2F5D3A', '#C96F3B')) }

async function start(page, board, projects = [HARBOUR, PIER]) {
  await signIn(page, { plan: 'free', projects })
  if (!board) return
  await page.addInitScript((value) => {
    if (sessionStorage.getItem('board-seeded')) return
    sessionStorage.setItem('board-seeded', '1')
    localStorage.setItem('vs-current-design', JSON.stringify(value))
  }, board)
}
const all = (page) => page.evaluate((email) => JSON.parse(localStorage.getItem('vs-projects'))[email], EMAIL)
const saved = async (page, id) => (await all(page)).find((p) => p.id === id).design
const shown = (page, text) => page.locator('.toast.show').filter({ hasText: text })
const askFor = (page, name) => page.getByRole('dialog', { name: `Save over ${name}?` })
const openSave = (page) => page.getByRole('button', { name: /^Save/ }).filter({ visible: true }).first().click()
import { toProjectStep } from './save-panel.js'
import { column } from './palette-helpers.js'

// Palette has the shared two-step panel; Gradient keeps its own menu.
const menu = (page) => page.locator('.sav, [role="dialog"][aria-label="Save, share and export this gradient"]')

const TOOLS = [
  { tool: 'Palette', route: '/create/palette', part: 'palette', board: design(palette('#7A1FA2', '#FFC107', '#123456')), key: (d) => d.palette.colors[0].toLowerCase() },
  { tool: 'Gradient', route: '/create/gradient', part: 'palette', board: design(palette('#7A1FA2', '#FFC107', '#123456')), key: (d) => d.palette.colors[0].toLowerCase() },
]
for (const { tool, route, part, board, key } of TOOLS) {
  for (const [width, height] of [[1440, 900], [390, 664]]) {
    test(`${tool} asks before it replaces another project, at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      watch(page, 'a designer picking a project under Overwrite existing')
      await start(page, board)
      await go(page, route)
      await openSave(page)
      // Palette asks in the project's own row; Gradient asks in a pop-up.
      const shared = tool === 'Palette'
      if (shared) await toProjectStep(page)
      const pick = () => (shared
        ? menu(page).locator('.sav-pj').filter({ hasText: 'Harbour' }).click()
        : menu(page).getByRole('button', { name: 'Harbour', exact: true }).click())
      await pick()
      const ask = shared ? menu(page).getByRole('group', { name: 'Replace in Harbour' }) : askFor(page, 'Harbour')
      if (shared) await expect(ask).toContainText(`Replace the ${part} in Harbour?`)
      else await expect(ask).toHaveAccessibleDescription(new RegExp(`will replace the saved .*${part}`))
      expect(key(await saved(page, 'p1'))).toBe('#0f5c5b')
      await ask.getByRole('button', { name: 'Cancel' }).click()
      await expect(ask).toHaveCount(0)
      await expect(menu(page), 'back in the menu').toBeVisible()
      expect(key(await saved(page, 'p1'))).toBe('#0f5c5b')

      await pick()
      await ask.getByRole('button', { name: shared ? 'Replace palette' : 'Replace and save' }).click()
      await expect(shown(page, 'Saved over “Harbour”')).toBeVisible()
      // The shared panel stays open on its first step; the old menu closes.
      if (shared) {
        await expect(menu(page)).toHaveAttribute('aria-label', 'Save or share')
        await expect(ask).toHaveCount(0)
      } else await expect(menu(page)).toHaveCount(0)
      expect(key(await saved(page, 'p1'))).not.toBe('#0f5c5b')
      expect((await saved(page, 'p1')).states.success, 'a part the board has none of stays').toBe(2)
      await shown(page, 'Saved over').getByRole('button', { name: 'Undo' }).click()
      await expect(shown(page, '“Harbour” is back as it was')).toBeVisible()
      expect(key(await saved(page, 'p1'))).toBe('#0f5c5b')
    })
  }
}

test('the open project comes first, saves without a question and makes no second copy', async ({ page }) => {
  watch(page, 'a designer editing a project they opened')
  await start(page)
  await go(page, '/projects/p2')
  await page.getByRole('link', { name: 'Open in Palette Builder' }).first().click()
  await expect(page).toHaveURL(/create\/palette/)
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design') || '{}').source?.projectId)).toBe('p2')
  await page.getByRole('button', { name: 'Randomise' }).click()
  await openSave(page)
  const first = menu(page).getByRole('button', { name: 'Save to Pier' })
  await expect(first).toBeFocused()
  await toProjectStep(page)
  await expect(menu(page).locator('.sav-pj').filter({ hasText: 'Harbour' })).toBeVisible()
  await expect(menu(page).locator('.sav-pj').filter({ hasText: 'Pier' })).toHaveCount(0)
  await menu(page).getByRole('button', { name: 'Back' }).click()
  await first.click()
  await expect(shown(page, 'Updated: Pier')).toBeVisible()
  await expect(askFor(page, 'Pier')).toHaveCount(0)
  expect((await saved(page, 'p2')).palette.colors[0].toLowerCase()).not.toBe('#2f5d3a')
  expect(await all(page)).toHaveLength(2)
})

// BREAK: leave the old `source.at` on the board after an Undo and the type save drops the palette.
test('after Undo, the open project still takes the whole design from a type tool', async ({ page }) => {
  watch(page, 'a designer who undoes a save, changes the type and saves again')
  await start(page)
  await go(page, '/projects/p2')
  await page.getByRole('link', { name: 'Open in Palette Builder' }).first().click()
  await expect(page).toHaveURL(/create\/palette/)
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design') || '{}').source?.projectId)).toBe('p2')
  await page.getByRole('button', { name: 'Randomise' }).click()
  await openSave(page)
  await menu(page).getByRole('button', { name: 'Save to Pier' }).click()
  await expect(shown(page, 'Updated: Pier')).toBeVisible()
  await shown(page, 'Updated: Pier').getByRole('button', { name: 'Undo' }).click()
  await expect(shown(page, '“Pier” is back as it was')).toBeVisible()
  expect((await saved(page, 'p2')).palette.colors[0]).toBe('#2F5D3A')

  // Working on: a new palette on the board, then a new ratio.
  const onBoard = () => page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design')).palette.colors)
  // Undo leaves the first palette on the board if it got there before the save, so wait for a change, not for "not Pier's".
  const held = await onBoard()
  await page.getByRole('button', { name: 'Randomise' }).click()
  await expect.poll(onBoard).not.toEqual(held)
  const mine = await onBoard()
  await page.evaluate(() => {
    window.history.pushState({}, '', '/create/type-scale')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  await chooseMenuOption(page, page.getByLabel('Scale ratio'), '1.5')
  await page.getByRole('button', { name: 'Save to a project' }).first().click()
  await page.getByRole('button', { name: 'Pier', exact: true }).click()
  await expect(shown(page, /Updated: Pier$/), 'nobody else changed it').toBeVisible()
  const after = await saved(page, 'p2')
  expect(after.typeScale.ratio).toBe(1.5)
  expect(after.palette.colors).toEqual(mine)
})

test('a palette just drawn counts as something to save', async ({ page }) => {
  watch(page, 'a designer saving the first palette they are shown')
  await start(page)
  await go(page, '/create/palette')
  const first = await column(page, 0).getByRole('button', { name: /^Copy #[0-9A-F]{6}$/ }).textContent()
  await openSave(page)
  await toProjectStep(page)
  await menu(page).locator('.sav-pj').filter({ hasText: 'Harbour' }).click()
  await menu(page).getByRole('button', { name: 'Replace palette' }).click()
  await expect(shown(page, 'Saved over “Harbour”')).toBeVisible()
  expect((await saved(page, 'p1')).palette.colors[0].toUpperCase()).toBe(first.trim())
})

test('Semantic Colour asks too, and keeps the project’s palette', async ({ page }) => {
  watch(page, 'a designer replacing a project from Semantic Colour')
  await start(page, design({ states: { ...DEFAULT_DESIGN.states, warning: 2 } }))
  await go(page, '/create/semantic-color')
  await page.getByRole('button', { name: 'Save or share', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Save to a project', exact: true }).click()
  await page.getByRole('button', { name: /^Harbour/ }).click()
  await askFor(page, 'Harbour').getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('button', { name: /^Harbour/ }), 'the save panel is still open').toBeVisible()
  await page.getByRole('button', { name: /^Harbour/ }).click()
  await expect(askFor(page, 'Harbour')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(askFor(page, 'Harbour')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Harbour/ }), 'Escape closes the question, not the panel').toBeFocused()
  await page.keyboard.press('Enter')
  await expect(askFor(page, 'Harbour')).toHaveAccessibleDescription(/replace the saved semantic colours\..*palette will stay/)
  await askFor(page, 'Harbour').getByRole('button', { name: 'Replace and save' }).click()
  await expect(shown(page, 'Saved over “Harbour”. Its palette stayed.')).toBeVisible()
  expect((await saved(page, 'p1')).palette.colors[0]).toBe('#0F5C5B')
})

test('Undo is one Tab away and Tab goes back', async ({ page }) => {
  watch(page, 'a designer using only the keyboard')
  await start(page, design(palette('#7A1FA2', '#FFC107')))
  await go(page, '/projects/p2')
  const button = page.getByRole('button', { name: /^(Save current|Saved)$/ })
  const save = async () => {
    await button.focus()
    await page.keyboard.press('Enter')
    await page.getByRole('button', { name: 'Replace and save' }).focus()
    await page.keyboard.press('Enter')
    await expect(shown(page, 'Saved over “Pier”')).toBeVisible()
    await expect(button).toBeFocused()
  }
  await save()
  const undo = shown(page, 'Saved over').getByRole('button', { name: 'Undo' })
  await page.keyboard.press('Tab')
  await expect(undo).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(button).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(undo, 'offered once, then Tab is ordinary again').not.toBeFocused()
  await undo.focus()
  await page.keyboard.press('Enter')
  await expect(shown(page, '“Pier” is back as it was')).toBeVisible()
  expect((await saved(page, 'p2')).palette.colors[0]).toBe('#2F5D3A')
})

test('signing out in another tab closes the question and nothing is called saved', async ({ page }) => {
  await start(page, design(palette('#7A1FA2', '#FFC107')))
  await go(page, '/projects/p2')
  await page.getByRole('button', { name: 'Save current' }).click()
  await expect(askFor(page, 'Pier')).toBeVisible()
  await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signOutNow())
  await expect(askFor(page, 'Pier')).toHaveCount(0)
  await expect(page.locator('.toast.show').filter({ hasText: 'Saved over' })).toHaveCount(0)
})

test('another message covers Undo only for a moment', async ({ page }) => {
  watch(page, 'a designer who does something else before undoing')
  await start(page, design(palette('#7A1FA2', '#FFC107')))
  await go(page, '/projects/p2')
  await page.getByRole('button', { name: 'Save current' }).click()
  await page.getByRole('button', { name: 'Replace and save' }).click()
  await expect(shown(page, 'Saved over “Pier”')).toBeVisible()
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('uil4b:toast', { detail: { message: 'Renamed' } })))
  await expect(shown(page, 'Renamed')).toBeVisible()
  await shown(page, 'Saved over “Pier”').getByRole('button', { name: 'Undo' }).click()
  await expect(shown(page, '“Pier” is back as it was')).toBeVisible()
  expect((await saved(page, 'p2')).palette.colors[0]).toBe('#2F5D3A')
})
