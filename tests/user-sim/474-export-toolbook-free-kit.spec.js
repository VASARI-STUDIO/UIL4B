// THE FREE GUIDELINE KIT (TOOLBOOK) FROM THE EXPORT DIALOG, FREE AND PRO, END TO END.
//
// A signed-in account opens a saved project, opens Export and picks Guidelines in Toolbook. The document route is answered by the real
// server code (api/_lib/exportDocument.js) with the account's plan read from its user document, so the edition is the one production draws:
//   - Free: Toolbook is the free kit, so the whole book exports, PDF and HTML, with the "Made with UI L4B" credit and no Pro prompt.
//   - Pro: the same book with no credit.
// Optional: UIL4B_SHOTS=<dir> saves the first printed page and the website's index page of each plan as PNGs.
//
// Seen to fail: set FREE_KIT back to null in src/data/exportThemes.js (the Free case shows the kit prompt and the route answers
// pro_required); drop the credit from a Free v2 export in api/_lib/exportThemes/v2/index.js (the Free PDF has no credit).
import JSZip from 'jszip'
import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { serveExportDocument } from '../../api/_lib/exportDocument.js'
import { KIT_PRO_PAGES } from '../../src/config/exportThemePicker.js'
import { chooseFormat, exportPanel, primaryButton } from './export-rows.js'
import { printedDoc } from './export-theme-mock.js'

const KIT = { id: '45-uil4b', name: 'Toolbook', most: KIT_PRO_PAGES['45-uil4b'] }
const SHOTS = process.env.UIL4B_SHOTS || ''
const ACCOUNTS = {
  pro: { subscription: { status: 'active', interval: 'monthly', currentPeriodEnd: Date.now() + 10 * 86_400_000 } },
  free: {},
}

function savedProject() {
  const design = structuredClone(DEFAULT_DESIGN)
  design.palette.colors = ['#2F6F5E', '#F2C14E', '#8FB8A8', '#F4F1EA', '#1D2B27']
  const now = new Date().toISOString()
  return { id: 'tidewater', name: 'Tidewater', design, createdAt: now, updatedAt: now }
}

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
  // Export is live once the tool itself has arrived.
  await expect(page.locator('.pjv-go')).toHaveCount(0)
  await expect(page.locator('.pnav-export.is-live').first()).toBeVisible()
  await page.getByRole('button', { name: /^Export/ }).first().click()
  const panel = exportPanel(page)
  await expect(panel).toBeVisible()
  await panel.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
  return { panel, answers }
}

const pageCount = (html) => (html.match(/<section\b[^>]*\bclass="(?:[^"]*\s)?pg[\s"]/g) || []).length
const zipOf = async (download) => JSZip.loadAsync(await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c)))

for (const plan of ['free', 'pro']) {
  test(`${plan}: Toolbook guidelines export as the whole book, no longer than the kit holds, PDF and HTML, ${plan === 'free' ? 'with' : 'without'} the credit`, async ({ page }, info) => {
    test.setTimeout(180_000)
    watch(page, `${plan} account exporting Toolbook guidelines`)
    const { panel, answers } = await openExport(page, plan)
    await chooseFormat(panel, 'guidelines', KIT.name)
    await expect(panel.locator('.xk-gate'), 'the free kit shows no Pro prompt').toHaveCount(0)
    await expect(primaryButton(panel), 'the button exports, it does not offer Pro').not.toHaveText(/\bpro\b|upgrade|trial/i)

    // PDF: the print window holds the route's document.
    const [popup] = await Promise.all([page.waitForEvent('popup'), primaryButton(panel).click()])
    await expect(printedDoc(popup).locator('section.pg').first()).toBeVisible({ timeout: 30_000 })
    const pdf = answers.at(-1)
    const bookPages = pageCount(pdf.body.html)
    expect(bookPages, 'the book has pages').toBeGreaterThan(7)
    expect(bookPages, 'no more than the kit holds').toBeLessThanOrEqual(KIT.most)
    await expect(printedDoc(popup).locator('section.pg')).toHaveCount(bookPages)
    expect(pdf.status).toBe(200)
    expect(pdf.body.theme).toBe(KIT.id)
    expect(pageCount(pdf.body.html)).toBe(bookPages)
    expect(/Made with UI L4B/i.test(pdf.body.html), plan === 'free' ? 'a Free export carries the credit' : 'a Pro export carries no credit').toBe(plan === 'free')
    expect(pdf.body.html).toContain('Tidewater')
    if (SHOTS) {
      await popup.setViewportSize({ width: 1400, height: 900 })
      await printedDoc(popup).locator('section.pg').nth(1).screenshot({ path: path.join(SHOTS, `toolbook-${plan}-pdf-page2.png`) })
    }
    await popup.close()
    expect(page.url(), 'never sent to the plans page').not.toMatch(/\/plans/)

    // HTML: the kit's website as a zip.
    await chooseFormat(panel, 'guidelines-html')
    const [site] = await Promise.all([page.waitForEvent('download'), primaryButton(panel).click()])
    expect(site.suggestedFilename()).toBe(`tidewater-brand-guidelines-toolbook.zip`)
    expect(answers.at(-1).status).toBe(200)
    const siteZip = await zipOf(site)
    const index = Object.keys(siteZip.files).find((f) => /(^|\/)index\.html$/.test(f))
    expect(index, 'the website has an index').toBeTruthy()
    const indexHtml = await siteZip.file(index).async('string')
    expect(indexHtml).toContain('Tidewater')
    if (SHOTS) {
      const dir = info.outputPath('site')
      for (const [name, f] of Object.entries(siteZip.files)) {
        if (f.dir) continue
        fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true })
        fs.writeFileSync(path.join(dir, name), await f.async('nodebuffer'))
      }
      const view = await page.context().newPage()
      await view.setViewportSize({ width: 1440, height: 900 })
      await view.goto('file:///' + path.join(dir, index).replace(/\\/g, '/'))
      await view.waitForTimeout(800)
      await view.screenshot({ path: path.join(SHOTS, `toolbook-${plan}-html-index.png`) })
      await view.close()
    }
  })
}

// Removed: the guidelines opening on the free kit in the templates grid. Guidelines are not a file in this popup any more.
