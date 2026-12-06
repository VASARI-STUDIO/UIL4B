// THE GUIDELINE KITS FROM THE EXPORT DIALOG, FREE AND PRO, END TO END.
//
// A signed-in account opens a saved project, opens Export and picks Guidelines in Fieldwork. The document route is answered by the real
// server code (api/_lib/exportDocument.js) with the account's plan read from its user document, so the edition is the one production draws:
//   - Free: no kit is free, so Fieldwork is Pro only. The dialog shows the kit prompt (name, "35 pages", what Pro adds) in the stage's place,
//     the dock's primary says Upgrade to Pro and goes to /plans (the guidelines have no gallery pick to resume), and nothing is asked of the document route.
//   - Pro: PDF, HTML and PNG pages, each with all of the kit's pages and no credit.
// The PDF is checked in the print window the dialog opens (its iframe holds the route's document).
//
// Seen to fail: in src/components/export/ExportPreview.jsx render the stage instead of ExportKitPrompt for a locked kit (the Free case
// loses .xd-kp); in src/config/exportThemePicker.js make themedFileIsPro answer false for a kit (the Free button exports and asks the route).

import JSZip from 'jszip'
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { serveExportDocument } from '../../api/_lib/exportDocument.js'
import { KIT_PRO_EDITION_PAGES, PRO_TEMPLATE_LINE, chooseFormat, dockStatus, exportPanel, primaryButton } from './export-rows.js'
import { printedDoc } from './export-theme-mock.js'

const ACCOUNTS = {
  pro: { subscription: { status: 'active', interval: 'monthly', currentPeriodEnd: Date.now() + 10 * 86_400_000 } },
  free: {},
}
const EDITION = { pro: KIT_PRO_EDITION_PAGES.Fieldwork }

function savedProject() {
  const design = structuredClone(DEFAULT_DESIGN)
  design.palette.colors = ['#2F6F5E', '#F2C14E', '#8FB8A8', '#F4F1EA', '#1D2B27']
  const now = new Date().toISOString()
  return { id: 'tidewater', name: 'Tidewater', design, createdAt: now, updatedAt: now }
}

// The document route, answered by the real handler for this plan. Each answer is recorded.
async function serveDocuments(page, plan) {
  const answers = []
  await page.route((url) => url.pathname === '/api/ai' && url.searchParams.get('export') === 'document', async (route) => {
    const req = route.request()
    const reply = { status: 200, headers: {}, body: null, bytes: null }
    const res = { setHeader: (k, v) => { reply.headers[k] = v }, status: (c) => { reply.status = c; return res }, json: (b) => { reply.body = b; return res }, send: (b) => { reply.bytes = b; return res } }
    await serveExportDocument({ headers: req.headers(), body: req.postDataJSON() }, res, {
      verifyIdToken: async () => ({ uid: `test-${plan}`, email_verified: true }),
      readUser: async () => ACCOUNTS[plan],
      consume: async () => ({ allowed: true, remaining: 100, retryAfter: 0 }),
    })
    answers.push({ status: reply.status, body: reply.body })
    await route.fulfill({ status: reply.status, headers: reply.headers, contentType: reply.bytes ? reply.headers['Content-Type'] : 'application/json', body: reply.bytes || JSON.stringify(reply.body ?? {}) })
  })
  return answers
}

async function openExport(page, plan) {
  await page.context().addInitScript(() => { window.print = () => {} })
  const answers = await serveDocuments(page, plan)
  await signIn(page, { plan, projects: [savedProject()] })
  await go(page, '/projects/tidewater')
  await page.locator('.pjv-go').first().click()
  await page.getByRole('button', { name: /^Export/ }).first().click()
  const panel = exportPanel(page)
  await expect(panel).toBeVisible()
  await panel.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
  return { panel, answers }
}

const pageCount = (html) => (html.match(/<section\b[^>]*\bclass="(?:[^"]*\s)?pg[\s"]/g) || []).length
const zipOf = async (download) => JSZip.loadAsync(await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c)))

async function pickFieldwork(page, panel) {
  await chooseFormat(panel, 'guidelines')
  await panel.getByRole('button', { name: 'View templates' }).click()
  await panel.locator('.xd-tpl-card').filter({ hasText: 'Fieldwork' }).first().click()
}

test(`free: Fieldwork is Pro only, so the dialog shows its ${EDITION.pro}-page prompt and Upgrade to Pro, which goes to /plans`, async ({ page }) => {
  watch(page, 'a free account trying Fieldwork guidelines')
  const { panel, answers } = await openExport(page, 'free')
  await pickFieldwork(page, panel)

  const prompt = panel.locator('.xd-kp')
  await expect(prompt, 'the kit prompt stands in for the preview').toBeVisible()
  await expect(prompt.locator('.xd-kp-name')).toContainText('Fieldwork')
  await expect(prompt.locator('.xd-kp-name .xd-pro'), 'the kit is marked Pro').toBeVisible()
  await expect(prompt).toContainText(`${EDITION.pro} pages`)
  await expect(prompt, 'no shorter Free edition is promised').not.toContainText(/\b7\b|free edition/i)
  await expect(panel.locator('.xd-box'), 'no stage under the prompt').toHaveCount(0)
  await expect(panel.locator('.xd-kp button, .xd-kp a'), 'the dock holds the way on, the prompt has no button of its own').toHaveCount(0)
  await expect(dockStatus(panel)).toHaveText(PRO_TEMPLATE_LINE.guidelines)
  await expect(primaryButton(panel)).toBeEnabled()
  await expect(primaryButton(panel)).toHaveText('Upgrade to Pro')

  await primaryButton(panel).click()
  await expect(page, 'the way on is the plans page').toHaveURL(/\/plans(\?|$)/)
  expect(answers, 'a locked kit never asks the document route').toEqual([])
})

test('free: the kit prompt goes away on a theme that is not a kit, and comes back on another kit', async ({ page }) => {
  watch(page, 'a free account moving between kits and a classic theme')
  const { panel } = await openExport(page, 'free')
  await chooseFormat(panel, 'guidelines')
  for (const [name, pages] of [['Foundry', KIT_PRO_EDITION_PAGES.Foundry], ['Daybook', KIT_PRO_EDITION_PAGES.Daybook]]) {
    await panel.getByRole('button', { name: 'View templates' }).click()
    await panel.locator('.xd-tpl-card').filter({ hasText: name }).first().click()
    await expect(panel.locator('.xd-kp .xd-kp-name')).toContainText(name)
    await expect(panel.locator('.xd-kp')).toContainText(`${pages} pages`)
  }
  await panel.getByRole('button', { name: 'View templates' }).click()
  await panel.locator('.xd-tpl-card').filter({ hasText: 'Presentation' }).first().click()
  await expect(panel.locator('.xd-kp')).toHaveCount(0)
  await expect(panel.locator('.xd-box')).toHaveClass(/is-locked/)
})

test(`pro: Fieldwork guidelines download as PDF, HTML and PNG pages with ${EDITION.pro} pages`, async ({ page }) => {
  const plan = 'pro'
  test.setTimeout(180_000)
  watch(page, `${plan} account exporting Fieldwork guidelines`)
  const { panel, answers } = await openExport(page, plan)
  await pickFieldwork(page, panel)
  await expect(panel.locator('.xd-kp'), 'a Pro account sees no prompt').toHaveCount(0)
  await expect(primaryButton(panel), 'nothing is locked').toBeEnabled()
  await expect(primaryButton(panel), 'the button exports, it does not offer Pro').not.toHaveText(/\bpro\b|upgrade|trial/i)

  // PDF: the print window holds the route's document
  const [popup] = await Promise.all([page.waitForEvent('popup'), primaryButton(panel).click()])
  await expect(printedDoc(popup).locator('section.pg').first()).toBeVisible({ timeout: 30_000 })
  await expect(printedDoc(popup).locator('section.pg')).toHaveCount(EDITION.pro)
  const pdf = answers.at(-1)
  expect(pdf.status).toBe(200)
  expect(pdf.body.theme).toBe('42-fieldwork')
  expect(pageCount(pdf.body.html)).toBe(EDITION.pro)
  expect(/Made with UI L4B/i.test(pdf.body.html), 'a Pro export carries no credit').toBe(false)
  expect(pdf.body.html).toContain('Tidewater')
  await popup.close()
  expect(page.url(), 'never sent to the plans page').not.toMatch(/\/plans/)

  // HTML: the kit's website as a zip
  await chooseFormat(panel, 'guidelines-html')
  const [site] = await Promise.all([page.waitForEvent('download'), primaryButton(panel).click()])
  expect(site.suggestedFilename()).toMatch(/^tidewater-brand-guidelines-42-fieldwork\.zip$/)
  const siteZip = await zipOf(site)
  const index = Object.keys(siteZip.files).find((f) => /(^|\/)index\.html$/.test(f))
  expect(index, 'the website has an index').toBeTruthy()
  expect(await siteZip.file(index).async('string')).toContain('Tidewater')

  // PNG: one picture a page
  await chooseFormat(panel, 'guidelines-png')
  const [pngs] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), primaryButton(panel).click()])
  expect(pngs.suggestedFilename()).toMatch(/^tidewater-brand-guidelines-42-fieldwork-png\.zip$/)
  const pngZip = await zipOf(pngs)
  expect(Object.keys(pngZip.files).filter((f) => /page-\d+\.png$/.test(f))).toHaveLength(EDITION.pro)
  expect(page.url()).not.toMatch(/\/plans/)
})
