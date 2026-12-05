// THE GUIDELINE KITS FROM THE EXPORT DIALOG, FREE AND PRO, END TO END.
//
// A signed-in account opens a saved project, opens Export, picks Guidelines in Fieldwork and downloads it as PDF, HTML and PNG pages.
// The document route is answered by the real server code (api/_lib/exportDocument.js) with the account's plan read from its user
// document, so the edition is the one production draws:
//   - Free: nothing is locked and nothing goes to /plans; the PDF is the short Free edition with the credit, the PNG zip holds
//     as many pages, and the HTML zip is the kit's website.
//   - Pro: the same three files, with all of the kit’s pages.
// The PDF is checked in the print window the dialog opens (its iframe holds the route's document).
//
// Seen to fail: in src/config/exportThemePicker.js make themedFileIsPro ignore the Free edition (return the server verdict alone).
// The Free account's Guidelines in Fieldwork lock again, and the Free cases fail on the primary button.

import JSZip from 'jszip'
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { serveExportDocument } from '../../api/_lib/exportDocument.js'
import { KIT_FREE_EDITION_PAGES, KIT_PRO_EDITION_PAGES, chooseFormat, exportPanel, primaryButton } from './export-rows.js'
import { printedDoc } from './export-theme-mock.js'

const ACCOUNTS = {
  pro: { subscription: { status: 'active', interval: 'monthly', currentPeriodEnd: Date.now() + 10 * 86_400_000 } },
  free: {},
}
const EDITION = { free: KIT_FREE_EDITION_PAGES.Fieldwork, pro: KIT_PRO_EDITION_PAGES.Fieldwork }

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

for (const plan of ['free', 'pro']) {
  test(`${plan}: Fieldwork guidelines download as PDF, HTML and PNG pages with ${EDITION[plan]} pages`, async ({ page }) => {
    test.setTimeout(180_000)
    watch(page, `${plan} account exporting Fieldwork guidelines`)
    const { panel, answers } = await openExport(page, plan)
    await chooseFormat(panel, 'guidelines')
    await panel.getByRole('button', { name: 'View templates' }).click()
    await panel.locator('.xd-tpl-card').filter({ hasText: 'Fieldwork' }).first().click()
    await expect(primaryButton(panel), 'nothing is locked').toBeEnabled()
    await expect(primaryButton(panel), 'the button exports, it does not offer Pro').not.toHaveText(/\bpro\b|upgrade|trial/i)

    // PDF: the print window holds the route's document
    const [popup] = await Promise.all([page.waitForEvent('popup'), primaryButton(panel).click()])
    await expect(printedDoc(popup).locator('section.pg').first()).toBeVisible({ timeout: 30_000 })
    await expect(printedDoc(popup).locator('section.pg')).toHaveCount(EDITION[plan])
    const pdf = answers.at(-1)
    expect(pdf.status).toBe(200)
    expect(pdf.body.theme).toBe('42-fieldwork')
    expect(pageCount(pdf.body.html)).toBe(EDITION[plan])
    expect(/Made with UI L4B/i.test(pdf.body.html), 'the Free edition carries the credit').toBe(plan === 'free')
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
    expect(Object.keys(pngZip.files).filter((f) => /page-\d+\.png$/.test(f))).toHaveLength(EDITION[plan])
    expect(page.url()).not.toMatch(/\/plans/)
  })
}
