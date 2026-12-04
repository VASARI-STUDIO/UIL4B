// Opening a saved project on /create/semantic-color shows that project, with its
// Base step, and does not write the previous project's roles over it.
//
// MUTATION: take `remountTool()` out of the Load button's handler (or stop
// persisting `baseStep` in design.states): the "opens project A" assertions go
// red, because the page keeps the roles and Base step of the project before it.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'

const role = (page, id) => page.locator(`[data-role="${id}"]`)
const pressed = (loc) => expect(loc).toHaveAttribute('aria-pressed', 'true')

async function saveAs(page, name) {
  await page.getByRole('button', { name: 'Add to project' }).click()
  const panel = page.getByRole('dialog', { name: 'Add current design to project' })
  await panel.getByRole('textbox', { name: 'Project name' }).fill(name)
  await panel.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(panel).toBeHidden()
}

async function load(page, name) {
  await page.getByRole('button', { name: 'Add to project' }).click()
  const panel = page.getByRole('dialog', { name: 'Add current design to project' })
  // The panel lists each project twice: to overwrite, then to load. Load is the last.
  await panel.getByRole('button', { name, exact: true }).last().click()
}

test('loading a saved project shows its roles and Base step, not the previous project', async ({ page }) => {
  watch(page, 'a designer switching between two saved status-colour projects')
  await signIn(page, { plan: 'free', projects: 0 })
  await go(page, '/create/semantic-color')

  // Project A: Error is Rose, Base step 600.
  await role(page, 'error').getByRole('button', { name: 'Rose', exact: true }).click()
  await page.getByRole('button', { name: 'Step 600' }).click()
  await saveAs(page, 'Project A')

  // Project B: the defaults.
  await role(page, 'error').getByRole('button', { name: 'Red', exact: true }).click()
  await page.getByRole('button', { name: 'Step 500' }).click()
  await saveAs(page, 'Project B')

  await load(page, 'Project A')
  await pressed(role(page, 'error').getByRole('button', { name: 'Rose', exact: true }))
  await pressed(page.getByRole('button', { name: 'Step 600' }))

  await load(page, 'Project B')
  await pressed(role(page, 'error').getByRole('button', { name: 'Red', exact: true }))
  await pressed(page.getByRole('button', { name: 'Step 500' }))
})

test('the Base step survives a reload of the saved project', async ({ page }) => {
  watch(page, 'a designer coming back to a saved status-colour project')
  await signIn(page, { plan: 'free', projects: 0 })
  await go(page, '/create/semantic-color')
  await page.getByRole('button', { name: 'Step 600' }).click()
  await saveAs(page, 'Project A')
  await page.getByRole('button', { name: 'Step 400' }).click()
  await page.reload()
  await load(page, 'Project A')
  await pressed(page.getByRole('button', { name: 'Step 600' }))
})
