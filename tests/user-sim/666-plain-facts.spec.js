// Plain facts on Help, Info and the served /tools page.
import { test, expect } from './base.js'
import { go } from './helpers.js'
import { TOOLS_LEAD } from '../../src/data/toolsLead.js'

test('the served /tools HTML has the heading and intro the app shows', async ({ request }) => {
  // Mutation: put the old typed heading back in scripts/shell-copy.mjs.
  const html = await (await request.get('/tools/index.html')).text()
  expect(html).toContain('<h1 class="boot-h1">Tools</h1>')
  expect(html).toContain(TOOLS_LEAD)
})

test('Help counts one export document in the singular', async ({ page }) => {
  await go(page, '/learn/help')
  await page.locator('#hlf-q').fill('export document')
  // Mutation: print `${n} export documents` whatever n is.
  await expect(page.locator('.hlr-jobs')).not.toContainText(/adds 1 export documents/)
  await expect(page.locator('.hlr-jobs')).toContainText(/export document/)
})

test('Info troubleshooting gives a phone step', async ({ page }) => {
  await go(page, '/info')
  // Mutation: restore the keyboard-only hard refresh line.
  await expect(page.locator('main')).toContainText('On a phone, tap your browser')
})

test('Help says which tool needs sign-in', async ({ page }) => {
  await go(page, '/learn/help#help-save')
  // Mutation: restore "No. Every tool opens signed out." as the account answer.
  await expect(page.locator('#help-save')).toContainText('Alt Text asks you to sign in because it uses AI.')
})
