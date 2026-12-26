// The shared "Save or share" panel. It has two steps: the first saves to the open project,
// copies and downloads; the second holds the New project field and the project list.
import { expect } from './base.js'

export const savePanel = (page) => page.locator('.sav')
const MORE = /^Save to (a|another) project$/

/** Signed in: go to the second step, unless the panel is already on it. */
export async function toProjectStep(page) {
  const panel = savePanel(page)
  const on = panel.and(page.getByRole('dialog', { name: 'Save to a project', exact: true }))
  const open = panel.getByRole('button', { name: MORE })
  await expect(on.or(panel.filter({ has: page.getByRole('button', { name: MORE }) }))).toBeVisible()
  if (!(await on.count())) await open.click()
  await expect(on).toBeVisible()
  return panel
}

/** Signed in: the New project field, on the second step. */
export async function newProjectField(page) {
  return (await toProjectStep(page)).getByLabel('New project')
}
