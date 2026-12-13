// Opening a saved project on /create/semantic-color shows that project, with its
// Base step, and does not write the previous project's roles over it.
//
// Save and Open live in the toolbar's More menu; each opens a panel ("Save to a
// project", "Open a project"). The stored design is polled rather than read once, so
// a value is never read in the same tick as the click that wrote it.
//
// MUTATION: stop persisting `baseStep` in design.states (useSemanticRoles.js): the "opens project A"
// assertions go red, because the page keeps the Base step of the project before it. (Taking `remountTool()`
// out of `open` in ProjectPanel.jsx is not caught: the page also adopts an arriving design by itself.)
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'

const role = (page, id) => page.locator(`[data-role="${id}"]`)
const hue = (page, id, name) => role(page, id).getByRole('button', { name, exact: true })
const base = (page, step) => page.locator('.stc-base').getByRole('button', { name: step, exact: true })
const pressed = (loc) => expect(loc).toHaveAttribute('aria-pressed', 'true')

// The working design the page writes through, as stored: Error's hue index and the Base step.
const stored = (page) => page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('vs-current-design') || '{}').states || {}
  return { error: s.error, baseStep: s.baseStep }
})

async function openPanel(page, item, title) {
  await page.locator('.tl-more-btn').click()
  await page.locator('.tl-pop, .tl-sheet').getByRole('button', { name: item, exact: true }).click()
  const panel = page.getByRole('dialog', { name: title })
  await expect(panel).toBeVisible()
  return panel
}

async function saveAs(page, name) {
  const panel = await openPanel(page, 'Save', 'Save to a project')
  await panel.getByRole('textbox', { name: 'Project name' }).fill(name)
  await panel.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(panel).toBeHidden()
}

async function open(page, name) {
  const panel = await openPanel(page, 'Open', 'Open a project')
  await panel.getByRole('button', { name: new RegExp(`^${name}`) }).click()
  await expect(panel).toBeHidden()
}

test('opening a saved project shows its roles and Base step, not the previous project', async ({ page }) => {
  watch(page, 'a designer switching between two saved status-colour projects')
  await signIn(page, { plan: 'free', projects: 0 })
  await go(page, '/create/semantic-color')

  // Project A: Error is Rose, Base step 600.
  await hue(page, 'error', 'Rose').click()
  await base(page, '600').click()
  await expect.poll(() => stored(page), 'the working design holds A before it is saved').toEqual({ error: 1, baseStep: '600' })
  await saveAs(page, 'Project A')

  // Project B: Error is Red, Base step 400.
  await hue(page, 'error', 'Red').click()
  await base(page, '400').click()
  await expect.poll(() => stored(page), 'the working design holds B before it is saved').toEqual({ error: 0, baseStep: '400' })
  await saveAs(page, 'Project B')

  await open(page, 'Project A')
  await expect.poll(() => stored(page), 'opening A replaces the working design').toEqual({ error: 1, baseStep: '600' })
  await pressed(hue(page, 'error', 'Rose'))
  await pressed(base(page, '600'))

  await open(page, 'Project B')
  await expect.poll(() => stored(page), 'opening B replaces the working design').toEqual({ error: 0, baseStep: '400' })
  await pressed(hue(page, 'error', 'Red'))
  await pressed(base(page, '400'))

  // And back to A: opening a project must not have written B's values over A's record.
  await open(page, 'Project A')
  await expect.poll(() => stored(page), 'A still holds its own values after B was opened').toEqual({ error: 1, baseStep: '600' })
  await pressed(base(page, '600'))
})

test('the Base step survives a reload of the page, then opening the saved project', async ({ page }) => {
  watch(page, 'a designer coming back to a saved status-colour project')
  await signIn(page, { plan: 'free', projects: 0 })
  await go(page, '/create/semantic-color')
  await base(page, '600').click()
  await expect.poll(() => stored(page)).toMatchObject({ baseStep: '600' })
  await saveAs(page, 'Project A')

  await base(page, '400').click()
  await expect.poll(() => stored(page), 'the edit after the save is stored').toMatchObject({ baseStep: '400' })
  await page.reload()
  await pressed(base(page, '400'))

  await open(page, 'Project A')
  await expect.poll(() => stored(page), 'opening the saved project restores its Base step').toMatchObject({ baseStep: '600' })
  await pressed(base(page, '600'))
})
