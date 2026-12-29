// THE KIT EDITOR, END TO END: type a colour name, turn a page off, export, reload, and reach everything on a phone.
//
// Path: a saved project's tool page -> Export -> a kit -> "Edit words and pages". Both export routes are answered by the real handlers
// (export-live.js), so what the frame, the thumbnails and the files show is what the server draws.
//
// MUTATIONS (each must fail the step named after it):
//   - EditStage: stop posting echoText / drop the server redraw       -> "the frame's page shows Sandbar"
//   - useEditor.togglePage: call store.setPageOn with the wrong flag  -> "the tab, the strip and the pager agree"
//   - store.write: skip storage.setItem                               -> "the edits survive a reload"
//   - useKitEdits / live-preview body: leave kitEdits out of the document request -> "the zip carries Sandbar"
//   - CSS: .xk[data-kit-editing] .xk-ft{display:none} on a phone      -> "at 390 the tabs and the foot are reachable"
//   - readingOf: swap the two readability answers                     -> "the picker says whether the kit's text reads"
//   - putBackName / putBack: do nothing                              -> "put back returns the name and the old colour"
//   - useShade: take no shade                                        -> "the nearest shade fixes it"
//   - ColourSave: count every change in "+n"                         -> "counts the others"
//   - useColourEdit.write: skip forgetColourNames                    -> "carry the new name"
//   - kitJobs JOB_LABELS: swap Text and Panels                       -> "label matches the job the page prints"
//   - CSS: a phone picker sheet 92vh tall                            -> "words, the picker, Pages and the keyboard"
// Viewport shots only (fullPage turns touch off in mobile contexts).
import { execFileSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import JSZip from 'jszip'
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { chooseKit, exportPanel, kitCard, primaryButton } from './export-rows.js'
import { serveExportRoutes } from './export-live.js'

const FIVE = ['#2F6F5E', '#F2C14E', '#8FB8A8', '#F4F1EA', '#1D2B27']
const SEVEN = [...FIVE, '#B4533C', '#3E5C8A']
const PAGE_COLOUR = 'Colour name · The page'
// FIVE[0] is the colour every kit uses for buttons and links.
const ACTION = 'buttons and links'

function savedProject(colors = FIVE) {
  const design = structuredClone(DEFAULT_DESIGN)
  design.palette.colors = colors
  const now = new Date().toISOString()
  return { id: 'kerbside', name: 'Kerbside', design, createdAt: now, updatedAt: now }
}

/** Press Export wherever the page is and wait for the popup to finish opening. */
async function openPopup(page) {
  await page.getByRole('button', { name: /^Export/ }).first().click()
  const panel = exportPanel(page)
  // The popup is a lazy chunk: under several workers it can take longer than the default wait.
  await expect(panel).toBeVisible({ timeout: 20_000 })
  await panel.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
  return panel
}
async function openProjectTool(page) {
  await go(page, '/projects/kerbside')
  await page.locator('.pjv-go').first().click()
  await expect(page).not.toHaveURL(/\/projects\//)
}
async function openExport(page) {
  await openProjectTool(page)
  return openPopup(page)
}
// A kit with edits reads "Edited <name>".
const card = (panel, kit) => kitCard(panel, `(?:Edited\\s*)?${kit}`)
// A phone has one Edit button: the kit's own words and pages open from inside it.
const openKitWords = async (panel) => {
  const words = panel.getByRole('button', { name: 'Edit words and pages' })
  const content = panel.getByRole('button', { name: 'Edit content', exact: true })
  await expect(words.or(content).first()).toBeVisible()
  if (!(await words.count())) await content.click()
  await words.click()
}
const openEdit = async (panel, kit = 'Toolbook', { a4 = false } = {}) => {
  await card(panel, kit).click()
  if (a4) await panel.getByRole('button', { name: 'A4', exact: true }).click()
  await openKitWords(panel)
  await expect(panel.getByRole('tab', { name: /^Words/ })).toBeVisible()
}
async function setup(page, { colors = FIVE, kit = 'Toolbook', a4 = false, label } = {}) {
  watch(page, label || 'the kit editor')
  const routes = await serveExportRoutes(page)
  await signIn(page, { plan: 'pro', projects: [savedProject(colors)] })
  const panel = await openExport(page)
  await openEdit(panel, kit, { a4 })
  await drawn(page)
  return { panel, ...routes }
}

const frame = (page) => page.frameLocator('.xk-ef-box iframe:not(.is-pending)')
const drawn = (page) => expect(frame(page).locator('[data-slot]').first()).toBeAttached({ timeout: 20_000 })
const shown = (page) => frame(page).locator('[data-slot="palette.name"]').first()
/** The "n / total" the page on screen draws, as "n/total"; '' while there is none. */
const drawnNumber = (page) => frame(page).locator('body').evaluate((body) => {
  const m = /(\d+)\s*\/\s*(\d+)/.exec(body.innerText)
  return m ? `${Number(m[1])}/${Number(m[2])}` : ''
}).catch(() => '')
const counts = async (panel) => {
  const t = await panel.getByRole('tab', { name: /^Pages/ }).innerText()
  const m = /(\d+)\/(\d+)/.exec(t)
  return { on: Number(m[1]), all: Number(m[2]) }
}
const pageRows = (panel) => panel.locator('.xk-pl .xk-pnm').allInnerTexts().then((t) => t.map((s) => s.replace(/^\d+\s+/, '')))
const stripNames = (panel) => panel.locator('.xk-strip .xk-tc').allInnerTexts().then((t) => t.map((s) => s.replace(/^\d+\s+/, '')))
const noSidewaysScroll = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)

const stored = (page) => page.evaluate(() => ({
  open: JSON.parse(localStorage.getItem('vs-current-design') || 'null'),
  saved: Object.values(JSON.parse(localStorage.getItem('vs-projects') || '{}'))[0]?.[0]?.design || null,
}))
const upper = (list) => list.map((c) => c.toUpperCase())

const swatchOf = (panel, job) => panel.getByRole('button', { name: `Change the ${job} colour`, exact: true })
const pickerOf = (page, job) => page.getByRole('dialog', { name: new RegExp(`^(The )?${job.replace(/^the /, '')} colour$`, 'i') })
async function pickColour(page, panel, job, hex) {
  await swatchOf(panel, job).click()
  const box = pickerOf(page, job)
  await box.getByLabel('Colour value').fill(hex)
  await box.getByLabel('Colour value').press('Enter')
  await page.keyboard.press('Escape')
  await expect(box).toHaveCount(0)
}

async function zipText(page, panel) {
  await panel.getByRole('button', { name: 'Back to export options' }).click()
  await chooseKit(panel, '(?:Edited\\s*)?Toolbook', 'guidelines-html')
  const [download] = await Promise.all([page.waitForEvent('download'), primaryButton(page).click()])
  const zip = await JSZip.loadAsync(await readFile(await download.path()))
  let text = ''
  for (const f of Object.values(zip.files)) if (!f.dir && /\.(html|css|json|svg|txt)$/i.test(f.name)) text += await f.async('string')
  return text
}

test('the kit editor: edit, switch a page off, reload, export, phone', async ({ page }) => {
  test.setTimeout(90_000)
  let { panel } = await setup(page, { label: 'the kit editor end to end' })

  await test.step('the frame\'s page shows Sandbar', async () => {
    await panel.getByLabel(PAGE_COLOUR).fill('Sandbar')
    await expect(shown(page)).toHaveText('Sandbar', { timeout: 15_000 })
  })

  let before
  await test.step('the tab, the strip and the pager agree', async () => {
    await panel.getByRole('tab', { name: /^Pages/ }).click()
    before = await counts(panel)
    expect(before.on).toBe(before.all)
    await panel.getByRole('switch', { name: /in the book$/ }).last().click()
    const after = await counts(panel)
    expect(after.on).toBe(before.on - 1)
    await expect(panel.locator('.xk-strip').getByRole('button', { name: /, off$/ })).toHaveCount(1)
    await expect(panel.getByRole('status').filter({ hasText: /is off\. \d+ pages\.$/ })).toHaveCount(1)
  })

  await test.step('the edits survive a reload', async () => {
    await page.reload()
    panel = await openExport(page)
    await openEdit(panel)
    await expect(panel.getByLabel(PAGE_COLOUR)).toHaveValue('Sandbar')
    await panel.getByRole('tab', { name: /^Pages/ }).click()
    expect((await counts(panel)).on).toBe(before.on - 1)
    await panel.getByRole('tab', { name: /^Words/ }).click()
  })

  await test.step('at 390 the tabs and the foot are reachable', async () => {
    await page.setViewportSize({ width: 390, height: 844 })
    const tabs = panel.getByRole('tab', { name: /^Pages/ })
    await expect(tabs).toBeVisible()
    expect((await tabs.boundingBox()).height).toBeGreaterThanOrEqual(44)
    const pager = panel.locator('.xk-pager')
    await expect(pager).toContainText(`of ${before.on - 1}`)
    const foot = primaryButton(page)
    await expect(foot).toBeVisible()
    const box = await foot.boundingBox()
    expect(box.y + box.height).toBeLessThanOrEqual(844)
    expect(box.height).toBeGreaterThanOrEqual(44)
    await page.screenshot({ path: test.info().outputPath('626-phone-390.png') })
    await page.setViewportSize({ width: 1440, height: 900 })
  })

  await test.step('the zip carries Sandbar', async () => {
    expect(await zipText(page, panel)).toContain('Sandbar')
  })
})

test('page numbers: the drawn page, the title, the tab, "Shows on" and the phone pager agree after a page is off', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page)
  const title = panel.locator('.xk-ebar .xk-ecap b')
  await expect(title).toHaveText('8 Colours')
  await expect.poll(() => drawnNumber(page)).toBe('8/18')

  await panel.getByRole('tab', { name: /^Pages/ }).click()
  const started = Date.now()
  await panel.getByRole('switch', { name: 'The mark in the book', exact: true }).click()
  // The app's own numbers follow at once; the drawn one waits for the redraw.
  await expect(title).toHaveText('7 Colours')
  await expect(panel.getByRole('tab', { name: /^Pages/ })).toContainText('17/18')
  await expect.poll(() => drawnNumber(page), { timeout: 15_000, intervals: [50] }).toBe('7/17')
  const lag = Date.now() - started
  test.info().annotations.push({ type: 'old-number-ms', description: String(lag) })
  console.log(`page number: the old number stayed up for ${lag} ms`)
  await expect(panel.locator('.xk-strip').getByRole('button', { name: '7 Colours', exact: true })).toHaveAttribute('aria-current', 'true')

  await panel.getByRole('tab', { name: /^Words/ }).click()
  await expect(panel.locator('.xk-ed')).toContainText('Shows on: 17 pages')

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(panel.locator('.xk-pager')).toContainText('7 Colours')
  await expect(panel.locator('.xk-pager')).toContainText('7 of 17')
  await expect.poll(() => drawnNumber(page), { timeout: 15_000 }).toBe('7/17')
})

const pdftotext = (() => { try { execFileSync('pdftotext', ['-v'], { stdio: 'ignore' }); return true } catch (e) { return e.code !== 'ENOENT' } })()

test('page numbers: the exported PDF has one sheet per page that is on, numbered to match', async ({ page, context }) => {
  test.skip(!pdftotext, 'pdftotext (poppler) is not on this machine')
  test.setTimeout(90_000)
  const { panel, documents } = await setup(page)
  await panel.getByRole('tab', { name: /^Pages/ }).click()
  await panel.getByRole('switch', { name: 'The mark in the book', exact: true }).click()
  await expect.poll(() => drawnNumber(page), { timeout: 15_000 }).toBe('7/17')
  await panel.getByRole('button', { name: 'Back to export options' }).click()
  await chooseKit(panel, '(?:Edited\\s*)?Toolbook', 'guidelines')
  await primaryButton(page).click()
  await expect.poll(() => documents.length, { timeout: 30_000 }).toBeGreaterThan(0)

  const sheet = await context.newPage()
  await sheet.emulateMedia({ media: 'print' })
  await sheet.setContent(documents.at(-1).html, { waitUntil: 'load' })
  await sheet.evaluate(() => document.fonts.ready)
  const file = test.info().outputPath('book.pdf')
  await writeFile(file, await sheet.pdf({ preferCSSPageSize: true, printBackground: true }))
  const sheets = execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8', maxBuffer: 1 << 24 }).split('\f').slice(0, -1)
  expect(sheets).toHaveLength(17)
  // The cover carries no number; every other sheet's number is its own place out of 17.
  const numbers = sheets.map((s) => { const m = /(\d\d)\s*\/\s*(\d\d)/.exec(s); return m ? `${Number(m[1])}/${Number(m[2])}` : '' })
  expect(numbers.slice(1)).toEqual(Array.from({ length: 16 }, (_, i) => `${i + 2}/17`))
  expect(sheets[6]).toContain('Warm Alabaster')
})

test('pages move with Alt and an arrow key, and by dragging a row', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page)
  await panel.getByRole('tab', { name: /^Pages/ }).click()
  const start = await pageRows(panel)
  const [cover, a, b, c] = start
  const grip = (name) => panel.getByRole('button', { name: `Move ${name}. Press Alt and Up or Down.`, exact: true })

  await grip(a).press('Alt+ArrowDown')
  expect((await pageRows(panel)).slice(0, 4)).toEqual([cover, b, a, c])
  expect((await stripNames(panel)).slice(0, 4)).toEqual([cover, b, a, c])
  await expect(grip(a)).toBeFocused()
  await grip(a).press('Alt+ArrowUp')
  expect(await pageRows(panel)).toEqual(start)
  // Nothing goes above the cover.
  await grip(a).press('Alt+ArrowUp')
  expect(await pageRows(panel)).toEqual(start)

  const from = await grip(a).boundingBox()
  const to = await grip(c).boundingBox()
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2 + 2, { steps: 12 })
  await page.mouse.up()
  expect((await pageRows(panel)).slice(0, 4)).toEqual([cover, b, c, a])
  expect((await stripNames(panel)).slice(0, 4)).toEqual([cover, b, c, a])
  await panel.getByRole('button', { name: 'Undo', exact: true }).click()
  expect(await pageRows(panel)).toEqual(start)
})

for (const [width, height] of [[390, 844], [768, 1024]]) {
  test(`at ${width} the Pages tab moves and switches pages without sideways scrolling`, async ({ page }) => {
    test.setTimeout(90_000)
    const { panel } = await setup(page)
    await page.setViewportSize({ width, height })
    await panel.getByRole('tab', { name: /^Pages/ }).click()
    const start = await pageRows(panel)
    const [cover, a, b] = start
    await panel.getByRole('button', { name: `Move ${a}. Press Alt and Up or Down.`, exact: true }).press('Alt+ArrowDown')
    expect((await pageRows(panel)).slice(0, 3)).toEqual([cover, b, a])
    const sw = panel.getByRole('switch', { name: `${a} in the book`, exact: true })
    await sw.click()
    await expect(sw).toHaveAttribute('aria-checked', 'false')
    await expect(panel.getByRole('tab', { name: /^Pages/ })).toContainText('17/18')
    const last = panel.locator('.xk-pl li').last()
    await last.scrollIntoViewIfNeeded()
    await expect(last).toBeInViewport()
    const foot = await primaryButton(page).boundingBox()
    expect(foot.y + foot.height).toBeLessThanOrEqual(height)
    await noSidewaysScroll(page)
    await page.screenshot({ path: test.info().outputPath(`626-pages-${width}.png`) })
  })
}

test('phone keyboard up: the window shrinks to what is left, the foot steps aside and the field stays in view', async ({ page }) => {
  test.setTimeout(90_000)
  // Chromium has no on-screen keyboard here, so the visual viewport is stood in for and shrunk by hand.
  await page.addInitScript(() => {
    const vv = new EventTarget()
    let height = null
    Object.defineProperties(vv, {
      height: { get: () => height ?? window.innerHeight },
      width: { get: () => window.innerWidth },
      offsetTop: { get: () => 0 }, offsetLeft: { get: () => 0 }, pageTop: { get: () => 0 }, pageLeft: { get: () => 0 }, scale: { get: () => 1 },
    })
    Object.defineProperty(window, 'visualViewport', { get: () => vv })
    window.__keyboard = (h) => { height = h; vv.dispatchEvent(new Event('resize')) }
  })
  const { panel } = await setup(page)
  await page.setViewportSize({ width: 390, height: 844 })
  const field = panel.getByLabel('Colour name · Buttons and links')
  await field.focus()
  await page.evaluate(() => window.__keyboard(480))
  const win = panel.locator('xpath=self::*[@data-kit-editing] | .//*[@data-kit-editing]').first()
  await expect(win).toHaveAttribute('data-kb', '')
  await expect(primaryButton(page)).toBeHidden()
  await expect.poll(async () => Math.round((await win.boundingBox()).height)).toBe(480)
  // Inside the list that still scrolls. Where that sits against a real keyboard is the browser's own panning, not measured here.
  await expect.poll(async () => { const b = await field.boundingBox(); const l = await panel.locator('.xk-pk').boundingBox(); return b.y >= l.y - 1 && b.y + b.height <= l.y + l.height + 1 }).toBe(true)
  await page.screenshot({ path: test.info().outputPath('626-keyboard-390.png') })
  await page.evaluate(() => window.__keyboard(null))
  await expect(primaryButton(page)).toBeVisible()
})

// Lines of words a slot draws, and every other line of words on the same page that they run into.
const measureSlot = (page, id) => frame(page).locator(`[data-slot="${id}"]`).first().evaluate((el) => {
  // A line's box holds blank space over and under its letters, more in large type, so each is cut to the band the letters fill.
  const linesOf = (node) => { const r = document.createRange(); r.selectNodeContents(node); return [...r.getClientRects()].filter((x) => x.width > 0 && x.height > 0).map((x) => ({ left: x.left, right: x.right, top: x.top + x.height * 0.15, bottom: x.bottom - x.height * 0.15 })) }
  const own = linesOf(el)
  const tops = [...new Set(own.map((r) => Math.round(r.top)))]
  const sheet = el.closest('.pg')
  const walk = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT)
  const hits = []
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.nodeValue.trim() || el.contains(n)) continue
    for (const o of linesOf(n)) {
      // Two text boxes touching by a pixel or two is line spacing, not a collision.
      if (own.some((r) => Math.min(r.right, o.right) - Math.max(r.left, o.left) > 1 && Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top) > 2)) hits.push(n.nodeValue.trim())
    }
  }
  let clipped = false
  for (let n = el; n && n !== sheet; n = n.parentElement) {
    if (getComputedStyle(n).overflow !== 'visible' && (n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1)) clipped = true
  }
  return { text: el.textContent.trim(), lines: tops.length, hits, clipped }
})

for (const a4 of [false, true]) {
  test(`the longest allowed colour name on the narrowest swatch draws whole, on at most two lines (${a4 ? 'A4' : '16:9'})`, async ({ page }) => {
    test.setTimeout(90_000)
    const { panel, previews } = await setup(page, { a4 })
    const limits = await panel.locator('.xk-ed .xk-fd').filter({ hasText: 'Colour name' }).locator('.xk-ct').allInnerTexts()
    const least = Math.min(...limits.map((t) => Number(t.split('/')[1])))
    // Every name has the same limit, so the tightest place is the swatch the page draws narrowest: the text colour's.
    const field = panel.getByLabel('Colour name · Text', { exact: true })
    const slot = (await field.getAttribute('id')).replace('xk-f-', '').replace('_', '.')
    const name = 'Deep Harbour Mistwater Evenings'.slice(0, least).replace(/ $/, 's')
    expect(name.length, 'the test name fills the whole limit').toBe(least)
    await field.fill(`${name} and more`)
    await expect(field).toHaveValue(name)
    // Read the server's redraw, not the echo into the old page.
    await expect.poll(() => previews.at(-1)?.html.includes(name), { timeout: 15_000 }).toBe(true)
    await expect(panel.locator('.xk-ef-box iframe.is-pending')).toHaveCount(0)
    await expect.poll(async () => (await measureSlot(page, slot)).text).toBe(name)
    await page.screenshot({ path: test.info().outputPath('626-longest-name.png') })
    const m = await measureSlot(page, slot)
    expect(m.lines).toBeLessThanOrEqual(2)
    expect(m.hits).toEqual([])
    expect(m.clipped).toBe(false)
  })
}

for (const slot of ['palette.name2', 'palette.name6']) {
  test(`a 20-letter single word on Toolbook ${slot} does not touch other text`, async ({ page }) => {
    test.setTimeout(90_000)
    const { panel, previews } = await setup(page, { colors: SEVEN })
    const field = panel.locator(`#xk-f-${slot.replace('.', '_')}`)
    await field.fill('Antidisestablishment')
    await expect(field).toHaveValue('Antidisestablishment')
    await expect.poll(() => previews.at(-1)?.html.includes('Antidisestablishment'), { timeout: 15_000 }).toBe(true)
    await expect(panel.locator('.xk-ef-box iframe.is-pending')).toHaveCount(0)
    await expect.poll(async () => (await measureSlot(page, slot)).text).toBe('Antidisestablishment')
    await page.screenshot({ path: test.info().outputPath('626-long-word.png') })
    expect((await measureSlot(page, slot)).hits).toEqual([])
  })
}

test('the strip and the Pages tab picture the project\'s own pages, and change after an edit', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page)
  const strip = panel.locator('.xk-strip').getByRole('button', { name: /^8 Colours/ }).frameLocator('iframe').last().locator('.pg:visible')
  await expect(strip).toContainText('Kerbside', { timeout: 15_000 })
  await expect(strip).not.toContainText('Sandbar')
  await panel.getByLabel(PAGE_COLOUR).fill('Sandbar')
  await expect(strip).toContainText('Sandbar', { timeout: 15_000 })
  await panel.getByRole('tab', { name: /^Pages/ }).click()
  const row = panel.locator('.xk-pl li').filter({ hasText: /8 Colours/ }).frameLocator('iframe').last().locator('.pg:visible')
  await expect(row).toContainText('Sandbar', { timeout: 15_000 })
  await expect(row).toContainText('Kerbside')
})

test('messages from another window, of an unknown type or the wrong shape are ignored', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page)
  const field = panel.getByLabel(PAGE_COLOUR)
  const title = panel.getByRole('heading', { name: 'Edit Toolbook' })
  await title.focus()
  const send = (where, message) => where.evaluate(([m, inFrame]) => (inFrame ? window.parent : window).postMessage(m, '*'), [message, where !== page])
  const inner = await (await panel.locator('.xk-ef-box iframe:not(.is-pending)').elementHandle()).contentFrame()
  const click = { tag: 'uil4b-kit-stage', t: 'click', id: 'palette.name' }
  // One task later than a message posted before it, so "nothing happened" is read after delivery.
  const settle = () => page.evaluate(() => new Promise((done) => { window.addEventListener('message', function on() { window.removeEventListener('message', on); setTimeout(done, 50) }); window.postMessage('settle', '*') }))

  await send(page, click) // the app's own window, not the page's frame
  for (const bad of [
    { ...click, t: 'open' }, // unknown type
    { ...click, tag: 'other' },
    { ...click, id: ['palette.name'] }, // wrong shape
    { ...click, id: 'palette.nothing' },
    { tag: 'uil4b-kit-stage', t: 'swatches', list: 'all' },
  ]) await send(inner, bad)
  await settle()
  await expect(title).toBeFocused()
  await expect(panel.locator('.xk-ed')).toBeVisible()
  // The same channel does work, so the silence above means refused.
  await send(inner, click)
  await expect(field).toBeFocused()
})

test('Foundry A4 with five colours: clicking a colour name on the page focuses that name\'s field, and typing renames only it', async ({ page }) => {
  test.setTimeout(120_000)
  const { panel, previews } = await setup(page, { kit: 'Foundry', a4: true })
  const names = frame(page).locator('.pg:visible [data-slot^="palette."]')
  const all = () => names.evaluateAll((els) => els.filter((el) => /[a-z]{3}/i.test(el.textContent) && !/\d(\.\d+)?\s*:\s*1|#[0-9a-f]{6}/i.test(el.textContent)).map((el) => ({ id: el.getAttribute('data-slot'), text: el.textContent.trim() }))).catch(() => []) // a redraw swaps the frame
  await expect.poll(async () => (await all()).length, { timeout: 15_000 }).toBeGreaterThan(0)
  const before = await all()
  const wrong = []
  for (const n of before) {
    await panel.getByRole('heading', { name: 'Edit Foundry' }).focus()
    await frame(page).locator(`.pg:visible [data-slot="${n.id}"]`).first().click()
    await expect(panel.locator('.xk-ed input:focus')).toHaveCount(1)
    const got = await panel.locator('.xk-ed input:focus').evaluate((el) => el.value || el.placeholder)
    if (got !== n.text) wrong.push(`clicked "${n.text}" (${n.id}), field shows "${got}"`)
  }
  expect(wrong).toEqual([])

  for (const n of before) {
    await panel.getByRole('heading', { name: 'Edit Foundry' }).focus()
    await frame(page).locator(`.pg:visible [data-slot="${n.id}"]`).first().click()
    const word = `Zed ${n.id.split('.')[1]}`.slice(0, 12)
    await panel.locator('.xk-ed input:focus').fill(word)
    await expect.poll(() => previews.at(-1)?.html.includes(word), { timeout: 15_000 }).toBe(true)
    await expect(panel.locator('.xk-ef-box iframe.is-pending')).toHaveCount(0)
    await expect.poll(async () => (await all()).map((x) => x.text).sort()).toEqual(before.map((x) => (x.id === n.id ? word : x.text)).sort())
    await panel.getByRole('button', { name: 'Undo', exact: true }).click()
    await expect.poll(async () => (await all()).map((x) => x.text).sort(), { timeout: 15_000 }).toEqual(before.map((x) => x.text).sort())
  }
})

// ---- changing a colour from its field ---------------------------------------------------------------------------------------
const NEW = '#28607A'
const WITH_NEW = [NEW, ...FIVE.slice(1)]

for (const route of ['/create/palette', '/create/semantic-color', '/create/tint', '/create/gradient', '/create/contrast', '/projects/kerbside']) {
  test(`a colour changed in the editor over ${route} stays after the window closes, the others unchanged`, async ({ page }) => {
    test.setTimeout(90_000)
    watch(page, `colour change over ${route}`)
    await serveExportRoutes(page)
    await signIn(page, { plan: 'pro', projects: [savedProject()] })
    await openProjectTool(page)
    await go(page, route)
    let panel = await openPopup(page)
    await openEdit(panel)
    await drawn(page)
    await pickColour(page, panel, ACTION, NEW)
    await expect.poll(async () => upper((await stored(page)).open.palette.colors)).toEqual(WITH_NEW)

    await page.keyboard.press('Escape')
    if (await panel.isVisible()) await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    // A tool that holds its own copy of the palette would write the old colour back on a short delay: give it that long.
    await page.waitForTimeout(1500)
    expect(upper((await stored(page)).open.palette.colors)).toEqual(WITH_NEW)

    panel = await openPopup(page)
    await openEdit(panel)
    await drawn(page)
    await expect(swatchOf(panel, ACTION).locator('.xk-chip')).toHaveCSS('background-color', 'rgb(40, 96, 122)')
    expect(upper((await stored(page)).open.palette.colors)).toEqual(WITH_NEW)
    expect(upper((await stored(page)).saved.palette.colors)).toEqual(FIVE)
  })
}

test('Undo in the Palette tool takes back a colour changed in the editor', async ({ page }) => {
  test.setTimeout(90_000)
  watch(page, 'colour change then undo in Palette')
  await serveExportRoutes(page)
  await signIn(page, { plan: 'pro', projects: [savedProject()] })
  await openProjectTool(page)
  await go(page, '/create/palette')
  const panel = await openPopup(page)
  await openEdit(panel)
  await drawn(page)
  await pickColour(page, panel, ACTION, NEW)
  // The tool records its history after a quiet spell.
  await page.waitForTimeout(1500)
  await page.keyboard.press('Escape')
  if (await panel.isVisible()) await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await page.locator('body').press('Control+z')
  await expect.poll(async () => upper((await stored(page)).open.palette.colors)).toEqual(FIVE)
})

test('Save to the project writes only the changed colour, and the exported file holds it', async ({ page }) => {
  test.setTimeout(90_000)
  watch(page, 'save a colour change to the project')
  await serveExportRoutes(page)
  await signIn(page, { plan: 'pro', projects: [savedProject()] })
  await openProjectTool(page)
  // A second unsaved change on the open design: another heading font.
  const fonts = await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('vs-current-design'))
    const key = Object.keys(d.fonts).find((k) => typeof d.fonts[k] === 'string')
    d.fonts[key] = 'Lora'
    localStorage.setItem('vs-current-design', JSON.stringify(d))
    return { key }
  })
  await go(page, '/create/type-scale')
  expect((await stored(page)).open.fonts[fonts.key]).toBe('Lora')
  const panel = await openPopup(page)
  await openEdit(panel)
  await drawn(page)
  const savedBefore = (await stored(page)).saved
  await pickColour(page, panel, ACTION, NEW)
  await expect(panel).toContainText('Colour not saved yet')
  expect((await stored(page)).saved).toEqual(savedBefore)
  await panel.getByRole('button', { name: 'Save to Kerbside' }).click()
  await expect(panel).toContainText('Saved to Kerbside.')
  const after = (await stored(page)).saved
  expect(upper(after.palette.colors)).toEqual(WITH_NEW)
  expect({ ...after, palette: null }).toEqual({ ...savedBefore, palette: null })
  expect((await stored(page)).open.fonts[fonts.key]).toBe('Lora')

  const text = (await zipText(page, panel)).toUpperCase()
  expect(text).toContain(NEW)
  expect(text).not.toContain(FIVE[0])
})

test('a dragged pick is one Undo step, and the swatch works from the keyboard', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page)
  const swatch = swatchOf(panel, ACTION)
  const box = pickerOf(page, ACTION)

  await swatch.focus()
  await page.keyboard.press('Enter')
  await expect(box).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(box).toHaveCount(0)
  await expect(swatch).toBeFocused()

  await swatch.click()
  const pad = await box.getByRole('slider', { name: 'Saturation and brightness' }).boundingBox()
  await page.mouse.move(pad.x + pad.width * 0.5, pad.y + pad.height * 0.5)
  await page.mouse.down()
  for (const at of [0.6, 0.7, 0.8]) await page.mouse.move(pad.x + pad.width * at, pad.y + pad.height * 0.4, { steps: 5 })
  await page.mouse.up()
  await page.keyboard.press('Escape')
  const changed = upper((await stored(page)).open.palette.colors)
  expect(changed[0]).not.toBe(FIVE[0])
  expect(changed.slice(1)).toEqual(FIVE.slice(1))

  const undo = panel.getByRole('button', { name: 'Undo', exact: true })
  await undo.click()
  expect(upper((await stored(page)).open.palette.colors)).toEqual(FIVE)
  await expect(undo).toHaveAttribute('aria-disabled', 'true')
})

// ---- putting back, how a colour reads, the refusal, the unsaved line --------------------------------------------------------
const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`
const fieldOf = (panel, label) => panel.getByLabel(`Colour name · ${label}`, { exact: true })
const openColours = async (page) => upper((await stored(page)).open.palette.colors)

test('put back returns the name and the old colour, each as one Undo step', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page)
  const undo = panel.getByRole('button', { name: 'Undo', exact: true })

  const name = fieldOf(panel, 'Panels')
  const kitWord = await name.inputValue()
  expect(kitWord).not.toBe('')
  await name.fill('Sandbar')
  await name.blur()
  await panel.getByRole('button', { name: `Put back ${kitWord}`, exact: true }).click()
  await expect(name).toHaveValue(kitWord)
  await undo.click()
  await expect(name).toHaveValue('Sandbar')

  await pickColour(page, panel, ACTION, NEW)
  await panel.getByRole('button', { name: 'Put back the old colour', exact: true }).click()
  await expect.poll(() => openColours(page)).toEqual(FIVE)
  await expect(panel.getByRole('button', { name: 'Put back the old colour', exact: true })).toHaveCount(0)
  await undo.click()
  await expect.poll(() => openColours(page)).toEqual(WITH_NEW)
})

test('the picker says whether the kit\'s text reads on the colour', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page)
  await swatchOf(panel, ACTION).click()
  const box = pickerOf(page, ACTION)
  const value = box.getByLabel('Colour value')
  // White on #767676 is 4.54:1; on #777777 it is 4.48:1 and the kit's dark text is lower still.
  for (const [hex, words] of [['#767676', 'Easy to read'], ['#777777', 'Hard to read'], ['#767676', 'Easy to read']]) {
    await value.fill(hex)
    await value.press('Enter')
    await expect(box.locator('.xk-read')).toHaveText(words)
  }
})

test('a page colour that is too dark is explained in the picker, and the nearest shade fixes it', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page)
  await swatchOf(panel, 'page').click()
  const box = pickerOf(page, 'page')
  const value = box.getByLabel('Colour value')
  await value.fill('#7C3AED')
  await value.press('Enter')
  await expect(box).toContainText('The page needs a light colour, so this one can’t be used.')
  // the refused colour is shown in the picker and never applied
  expect(await openColours(page)).toEqual(FIVE)
  await expect(panel.getByText('Colour not saved yet')).toHaveCount(0)
  await box.getByRole('button', { name: 'Use the nearest light shade', exact: true }).click()
  // Hand-checked: the lightest-necessary tint of #7C3AED the kit accepts as a page.
  await expect(value).toHaveValue(/^#?E2D4FB$/i)
  await expect(box).not.toContainText('so this one can’t be used')
  await expect(box.locator('.xk-read')).toHaveText('Easy to read')
  await expect.poll(async () => (await openColours(page))[3]).toBe('#E2D4FB')
})

test('the unsaved line shows the old and new colour, and counts the others', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page)
  await pickColour(page, panel, ACTION, NEW)
  const one = panel.getByRole('img', { name: `${FIVE[0]} is now ${NEW}`, exact: true })
  await expect(one.locator('span').nth(0)).toHaveCSS('background-color', rgb(FIVE[0]))
  await expect(one.locator('span').nth(1)).toHaveCSS('background-color', rgb(NEW))
  await expect(one.locator('b')).toHaveCount(0)
  // Opened from the keyboard: one click here is lost to the layout fault that has its own test below.
  await swatchOf(panel, 'panels').press('Enter')
  const box = pickerOf(page, 'panels')
  await box.getByLabel('Colour value').fill('#C2410C')
  await box.getByLabel('Colour value').press('Enter')
  await page.keyboard.press('Escape')
  await expect(panel.getByRole('img', { name: `${FIVE[0]} is now ${NEW}, and 1 more`, exact: true }).locator('b')).toHaveText('+1 more')
})

test('after Escape closes a picker, one click on a colour square further down opens its picker', async ({ page }) => {
  test.setTimeout(60_000)
  const { panel } = await setup(page)
  await swatchOf(panel, ACTION).click()
  await expect(pickerOf(page, ACTION)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(swatchOf(panel, ACTION)).toBeFocused()
  await swatchOf(panel, 'panels').click()
  await expect(pickerOf(page, 'panels')).toBeVisible()
})

test('after a colour change the field and the page both carry the new name', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel, previews } = await setup(page)
  const field = fieldOf(panel, 'Buttons and links')
  const slot = (await field.getAttribute('id')).replace('xk-f-', '').replace('_', '.')
  const onPage = () => frame(page).locator(`.pg:visible [data-slot="${slot}"]`).first().innerText().then((t) => t.trim()).catch(() => '')
  const old = await field.inputValue()
  await expect.poll(onPage).toBe(old)
  const drawsBefore = previews.length
  await pickColour(page, panel, ACTION, '#C2410C')
  await expect.poll(() => previews.length, { timeout: 15_000 }).toBeGreaterThan(drawsBefore)
  await expect(panel.locator('.xk-busy')).toHaveCount(0)
  await expect(panel.locator('.xk-ef-box iframe.is-pending')).toHaveCount(0)
  await expect.poll(onPage).not.toBe(old)
  const now = await onPage()
  await expect(field).toHaveValue(now)
  // A late report from the replaced page would put the old name back.
  await page.waitForTimeout(1500)
  await expect(field).toHaveValue(now)
})

// Where each kit prints a colour's job sentence, counted from its hex line in the page's own reading order (read off each page).
// Toolbook's largest colour, the page here, has its sentence under the contrast line.
const JOB_AT = { Toolbook: -1, Foundry: -1, Fieldwork: -1, Daybook: -2 }
const jobAt = (kit, label) => (kit === 'Toolbook' && label === 'The page' ? 2 : JOB_AT[kit])
const bare = (s) => String(s).replace(/\.$/, '')
const SENTENCE = {
  'The page': 'The ground most pages sit on.',
  'Buttons and links': 'Buttons, links and the one thing to do next.',
  Text: 'Text, lines and the mark.',
  Panels: 'Panels and the second surface.',
  Highlight: 'The one highlight on a page.',
}
for (const kit of Object.keys(JOB_AT)) {
  test(`${kit}: every colour field's label matches the job the page prints beside its hex`, async ({ page }) => {
    test.setTimeout(90_000)
    const { panel } = await setup(page, { kit })
    await panel.locator('.xk-ed p.xk-hp').filter({ hasText: 'Colour names show on' }).locator('button.xk-link').click()
    const words = () => frame(page).locator('.pg:visible').first().evaluate((pg) => {
      const out = [], walk = document.createTreeWalker(pg, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.nodeValue.trim()) out.push(n.nodeValue.trim())
      return out
    }).catch(() => [])
    await expect.poll(async () => (await words()).includes(FIVE[0]), { timeout: 15_000 }).toBe(true)
    const texts = await words()
    const fields = await panel.locator('.xk-ed .xk-fd').filter({ hasText: 'Colour name' }).evaluateAll((els) => els.map((el) => {
      const c = getComputedStyle(el.querySelector('.xk-chip')).backgroundColor.match(/\d+/g).slice(0, 3)
      return { label: el.querySelector('label').textContent.replace('Colour name · ', ''), hex: `#${c.map((v) => Number(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase() }
    }))
    expect(fields.map((f) => f.label).sort()).toEqual(Object.keys(SENTENCE).sort())
    for (const f of fields) {
      const at = texts.indexOf(f.hex)
      expect(at, `${f.hex} is printed on the page`).toBeGreaterThanOrEqual(0)
      expect(bare(texts[at + jobAt(kit, f.label)]), `${f.label} ${f.hex}`).toBe(bare(SENTENCE[f.label]))
    }
  })
}

test('Fieldwork: picking in the field that names the buttons colour changes that colour and no other', async ({ page }) => {
  test.setTimeout(90_000)
  // Toolbook's name for FIVE[0], so the same colour is found on Fieldwork by the words in its field.
  const { panel } = await setup(page, { kit: 'Fieldwork' })
  const fields = panel.locator('.xk-ed .xk-fd').filter({ hasText: 'Colour name' })
  await expect.poll(() => fields.locator('input').evaluateAll((els) => els.map((el) => el.value))).toContain('Muted Botanica')
  const at = (await fields.locator('input').evaluateAll((els) => els.map((el) => el.value))).indexOf('Muted Botanica')
  await fields.nth(at).getByRole('button', { name: /^Change the .+ colour$/ }).click()
  const box = page.getByRole('dialog', { name: / colour$/ })
  await box.getByLabel('Colour value').fill(NEW)
  await box.getByLabel('Colour value').press('Enter')
  await expect.poll(() => openColours(page)).toEqual(WITH_NEW)
})

// ---- phones with the browser's bars up -------------------------------------------------------------------------------------
const stubViewport = (page) => page.addInitScript(() => {
  const vv = new EventTarget()
  let height = null
  Object.defineProperties(vv, {
    height: { get: () => height ?? window.innerHeight },
    width: { get: () => window.innerWidth },
    offsetTop: { get: () => 0 }, offsetLeft: { get: () => 0 }, pageTop: { get: () => 0 }, pageLeft: { get: () => 0 }, scale: { get: () => 1 },
  })
  Object.defineProperty(window, 'visualViewport', { get: () => vv })
  window.__keyboard = (h) => { height = h; vv.dispatchEvent(new Event('resize')) }
})

/** Whole inside the screen, and the thing a finger at its middle would hit. */
const reachable = (locator) => locator.evaluate((el) => {
  const b = el.getBoundingClientRect()
  const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)
  return b.width > 0 && b.top >= -1 && b.bottom <= window.innerHeight + 1 && Boolean(hit) && (el === hit || el.contains(hit))
})
// Boxes in the window that cut content off with no way to scroll to it.
const clippedBoxes = (panel) => panel.locator('.xk-ed, .xk-ed *').evaluateAll((els) => els.filter((el) => {
  const s = getComputedStyle(el)
  return el.clientHeight > 1 && el.scrollHeight > el.clientHeight + 2 && s.overflowY === 'hidden'
}).map((el) => el.className))

for (const height of [844, 664, 600]) {
  test(`at 390x${height} words, the picker, Pages and the keyboard are all usable`, async ({ page }) => {
    test.setTimeout(120_000)
    let crashed = 0
    page.on('crash', () => { crashed += 1 })
    await stubViewport(page)
    const { panel } = await setup(page)
    await page.setViewportSize({ width: 390, height })
    const shot = (name) => page.screenshot({ path: test.info().outputPath(`626-${name}-390x${height}.png`) })
    const pagePicture = panel.locator('.xk-ef-box')

    await expect.poll(() => reachable(primaryButton(page))).toBe(true)
    await drawn(page)
    await shot('words')
    const lastField = panel.locator('.xk-ed .xk-fd input, .xk-ed .xk-fd textarea').last()
    await lastField.scrollIntoViewIfNeeded()
    await expect.poll(() => reachable(lastField)).toBe(true)
    expect(await clippedBoxes(panel)).toEqual([])

    const swatch = swatchOf(panel, ACTION)
    await swatch.scrollIntoViewIfNeeded()
    await swatch.click()
    const box = pickerOf(page, ACTION)
    await expect(box).toBeVisible()
    await box.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
    await shot('picker')
    await expect.poll(() => reachable(box.getByLabel('Colour value'))).toBe(true)
    await expect.poll(() => reachable(box.getByRole('button', { name: 'Done', exact: true }))).toBe(true)
    // The page being edited is whole and above the picker.
    const pic = await pagePicture.boundingBox()
    const top = (await box.boundingBox()).y
    test.info().annotations.push({ type: 'page-and-picker', description: `page ${Math.round(pic.y)}-${Math.round(pic.y + pic.height)}, picker from ${Math.round(top)}` })
    expect(pic.y).toBeGreaterThanOrEqual(0)
    expect(pic.y + pic.height).toBeLessThanOrEqual(top + 1)
    await box.getByRole('button', { name: 'Done', exact: true }).click()
    await expect(box).toHaveCount(0)
    await expect.poll(() => reachable(primaryButton(page))).toBe(true)

    await panel.getByRole('tab', { name: /^Pages/ }).click()
    await shot('pages')
    await expect.poll(() => reachable(primaryButton(page))).toBe(true)
    const lastRow = panel.locator('.xk-pl li').last()
    await lastRow.scrollIntoViewIfNeeded()
    await expect(lastRow).toBeInViewport({ ratio: 0.9 })
    expect(await clippedBoxes(panel)).toEqual([])
    await noSidewaysScroll(page)

    await panel.getByRole('tab', { name: /^Words/ }).click()
    const field = fieldOf(panel, 'Buttons and links')
    await field.focus()
    const left = height - 300
    await page.evaluate((h) => window.__keyboard(h), left)
    const win = panel.locator('xpath=self::*[@data-kit-editing] | .//*[@data-kit-editing]').first()
    await expect.poll(async () => Math.round((await win.boundingBox()).height)).toBe(left)
    await field.scrollIntoViewIfNeeded()
    await expect.poll(async () => { const b = await field.boundingBox(); const w = await win.boundingBox(); return b.y >= w.y - 1 && b.y + b.height <= w.y + w.height + 1 }).toBe(true)
    await shot('keyboard')
    await page.evaluate(() => window.__keyboard(null))
    await expect.poll(() => reachable(primaryButton(page))).toBe(true)
    await drawn(page)
    expect(crashed).toBe(0)
  })
}

// ---- while the server is redrawing ------------------------------------------------------------------------------------------
/** Hold the live preview's requests until `open()` is called, so the page on screen is the old one, recoloured. */
async function holdPreviews(page) {
  let open
  let gate = null
  let held = 0
  await page.route((url) => url.pathname === '/api/ai' && url.searchParams.get('export') === 'live-preview', async (route) => { if (gate) held += 1; await gate; await route.fallback() })
  return { hold: () => { gate = new Promise((done) => { open = done }) }, open: () => open(), held: () => held }
}
/** Every colour the page on screen paints, one entry per element and property, in reading order. */
const paints = (page) => frame(page).locator('body').evaluate((body) => {
  const sheet = [...body.querySelectorAll('.pg')].find((el) => el.getClientRects().length)
  return [sheet, ...sheet.querySelectorAll('*')].flatMap((el, i) => {
    const s = getComputedStyle(el)
    const out = {}
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) out.color = s.color
    out.backgroundColor = s.backgroundColor
    out.backgroundImage = s.backgroundImage
    if (el.ownerSVGElement) { out.fill = s.fill; out.stroke = s.stroke }
    if (parseFloat(s.borderTopWidth) > 0) out.borderTopColor = s.borderTopColor
    return Object.entries(out).map(([p, v]) => [`${i} ${el.tagName} ${el.getAttribute('class') || ''} ${p}`, v])
  })
})
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')

/**
 * Drag in the buttons colour's picker with the redraw held, then let the server's page arrive. The server's page says which paints
 * belong to the changed colour, so it is what the dragged page is measured against.
 */
async function dragThenRedraw(page, { kit, colors }) {
  test.setTimeout(120_000)
  const { panel } = await setup(page, { kit, colors })
  // Registered after the export routes, so it is asked first.
  const server = await holdPreviews(page)
  const before = await paints(page)
  server.hold()
  await swatchOf(panel, ACTION).click()
  const pad = await pickerOf(page, ACTION).getByRole('slider', { name: 'Saturation and brightness' }).boundingBox()
  await page.mouse.move(pad.x + pad.width * 0.5, pad.y + pad.height * 0.5)
  await page.mouse.down()
  // Kept dark: a much lighter buttons colour makes the kit change its text colour too, and the page gains a colour.
  for (const at of [0.62, 0.64, 0.66]) await page.mouse.move(pad.x + pad.width * at, pad.y + pad.height * 0.6, { steps: 5 })
  const chosen = (await openColours(page))[0]
  expect(chosen).not.toBe(colors[0])
  // The message to the frame is one task behind the store.
  await page.waitForFunction(() => new Promise((done) => setTimeout(() => done(true), 100)))
  const dragged = await paints(page)
  await frame(page).locator('body').evaluate((b) => { b.dataset.old = '1' })
  await page.mouse.up()
  server.open()
  await expect(frame(page).locator('body:not([data-old]) .pg').first()).toBeAttached({ timeout: 30_000 })
  await expect(panel.locator('.xk-busy')).toHaveCount(0, { timeout: 30_000 })
  await expect(panel.locator('.xk-ef-box iframe.is-pending')).toHaveCount(0)
  const arrived = await paints(page)
  expect(dragged.map(([k]) => k)).toEqual(before.map(([k]) => k))
  expect(arrived.map(([k]) => k)).toEqual(before.map(([k]) => k))
  const changes = (i) => before[i][1] !== arrived[i][1]
  const was = (i) => before[i][1].includes(channels(colors[0]))
  const list = (rows) => rows.map(([key, , i]) => `${key}: ${before[i][1]} -> dragged ${dragged[i][1]}, server ${arrived[i][1]}`)
  const rows = before.map(([key, v], i) => [key, v, i])
  return {
    belonging: rows.filter(([, , i]) => was(i) && changes(i)).length,
    notFollowing: list(rows.filter(([, , i]) => was(i) && changes(i) && dragged[i][1] !== arrived[i][1])),
    othersRecoloured: list(rows.filter(([, , i]) => !changes(i) && dragged[i][1] !== before[i][1])),
    finalHoldsOld: rows.filter(([, , i]) => was(i) && changes(i) && arrived[i][1].includes(channels(colors[0]))).length,
  }
}

for (const kit of ['Toolbook', 'Foundry', 'Fieldwork', 'Daybook']) {
  test(`${kit}: the page follows a colour being dragged, only that colour, and ends as the server draws it`, async ({ page }) => {
    const r = await dragThenRedraw(page, { kit, colors: FIVE })
    expect(r.belonging).toBeGreaterThan(0)
    expect.soft(r.notFollowing, 'painted in the dragged colour, but did not follow the drag').toEqual([])
    expect.soft(r.othersRecoloured, 'recoloured by the drag, but the server keeps them').toEqual([])
    expect(r.finalHoldsOld).toBe(0)
  })
}

// Buttons and links, and Text, both hold FIVE[4]. The page number in the foot is set in the Text colour.
test('dragging the buttons colour leaves words in a text colour of the same hex alone', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page, { colors: [FIVE[4], ...FIVE.slice(1)] })
  // Registered after the export routes, so it is asked first.
  const server = await holdPreviews(page)
  const number = frame(page).locator('.pg:visible').getByText('08 / 18', { exact: true })
  await expect(number).toHaveCSS('color', `rgb(${channels(FIVE[4])})`)
  server.hold()
  await pickColour(page, panel, ACTION, NEW)
  await expect.poll(() => server.held()).toBeGreaterThan(0)
  await expect(number).toHaveCSS('color', `rgb(${channels(FIVE[4])})`, { timeout: 1000 })
  server.open()
  // The redraw swaps the frame, so a read can land on the page being replaced.
  await expect.poll(async () => (await paints(page).catch(() => [])).some(([, v]) => v.includes(channels(NEW))), { timeout: 30_000 }).toBe(true)
})

test('the colour fields keep their job labels and squares while the page redraws', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page, { kit: 'Fieldwork' })
  // Registered after the export routes, so it is asked first.
  const server = await holdPreviews(page)
  const squares = panel.getByRole('button', { name: /^Change the .+ colour$/ })
  await expect(squares).toHaveCount(5)
  server.hold()
  await pickColour(page, panel, ACTION, NEW)
  // The redraw has been asked for and is being held.
  await expect.poll(() => server.held()).toBeGreaterThan(0)
  expect(await squares.count()).toBe(5)
  server.open()
})

// ---- one click after Escape, on a phone -------------------------------------------------------------------------------------
test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('after Escape closes a picker, one tap on another colour square opens that square\'s picker', async ({ page }) => {
    test.setTimeout(90_000)
    const { panel } = await setup(page)
    await swatchOf(panel, ACTION).tap()
    await expect(pickerOf(page, ACTION)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(pickerOf(page, ACTION)).toHaveCount(0)
    await swatchOf(panel, 'panels').tap()
    await expect(pickerOf(page, 'panels')).toBeVisible()
  })
})

// ---- the first draw and the redraw: held, failed, asked again ---------------------------------------------------------------
const isLive = (url) => url.pathname === '/api/ai' && url.searchParams.get('export') === 'live-preview'
/** The editor opened with every live preview held or answered 503, as `server.mode` says ('hold', 'fail' or 'pass'). */
async function openUndrawn(page, mode) {
  watch(page, 'the kit editor before its first draw')
  await serveExportRoutes(page)
  let open
  const gate = new Promise((done) => { open = done })
  const server = { mode, release: () => { server.mode = 'pass'; open() } }
  await page.route(isLive, async (route) => {
    if (server.mode === 'fail') return route.fulfill({ status: 503, json: { error: 'x' } })
    if (server.mode === 'hold') await gate
    await route.fallback()
  })
  await signIn(page, { plan: 'pro', projects: [savedProject()] })
  await openProjectTool(page)
  // Not openPopup: it waits for every animation to finish, and the loading ones run for as long as the draw is held.
  await page.getByRole('button', { name: /^Export/ }).first().click()
  const panel = exportPanel(page)
  await expect(panel).toBeVisible({ timeout: 20_000 })
  await openEdit(panel)
  return { panel, server }
}
const colourSquares = (panel) => panel.getByRole('button', { name: /^Change the .+ colour$/ })
const colourNames = (panel) => panel.getByRole('textbox', { name: /^Colour name/ })
const fiveLabelled = async (panel) => {
  await expect(colourSquares(panel)).toHaveCount(5, { timeout: 30_000 })
  await expect(colourNames(panel)).toHaveCount(5)
}

test('while the first draw is held the list says it is loading and names no field, then shows five labelled squares', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel, server } = await openUndrawn(page, 'hold')
  await expect(panel.getByText('Loading your colours…')).toBeVisible()
  await expect(colourNames(panel)).toHaveCount(0)
  server.release()
  await fiveLabelled(panel)
  await expect(panel.getByText('Loading your colours…')).toHaveCount(0)
})

test('a first draw that fails says so, fills no field with the sample\'s words, and Try again brings the colours', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel, server } = await openUndrawn(page, 'fail')
  await expect(panel.getByText('Your colours didn’t load.')).toBeVisible({ timeout: 30_000 })
  await expect(panel.getByText('This page didn’t load, so this is a sample.')).toBeVisible()
  const values = await panel.locator('input, textarea').evaluateAll((els) => els.map((el) => el.value))
  expect(values.filter((v) => v.includes('UI L4B'))).toEqual([])
  server.mode = 'pass'
  await panel.getByRole('button', { name: 'Try again' }).first().click()
  await fiveLabelled(panel)
  await expect(panel.getByText('Your colours didn’t load.')).toHaveCount(0)
})

test('a redraw that fails keeps the five labelled squares, offers Try again and recovers', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page)
  await fiveLabelled(panel)
  let failing = true
  // Registered after the export routes, so it is asked first.
  await page.route(isLive, (route) => (failing ? route.fulfill({ status: 503, json: { error: 'x' } }) : route.fallback()))
  await panel.getByLabel(PAGE_COLOUR).fill('Sandbar')
  const note = panel.getByText('This page didn’t redraw.')
  await expect(note).toBeVisible({ timeout: 30_000 })
  await fiveLabelled(panel)
  failing = false
  await panel.getByRole('button', { name: 'Try again' }).click()
  await expect(shown(page)).toHaveText('Sandbar', { timeout: 30_000 })
  await expect(note).toHaveCount(0)
})

for (const [width, height] of [[320, 568], [390, 664], [768, 1024]]) {
  test(`at ${width} by ${height} the box being typed in stays whole when the page doesn't redraw`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width, height })
    const { panel } = await setup(page)
    await page.route(isLive, (route) => route.fulfill({ status: 503, json: { error: 'x' } }))
    const field = panel.getByLabel(PAGE_COLOUR)
    await field.fill('Sandbar')
    await expect(panel.getByText('This page didn’t redraw.')).toBeVisible({ timeout: 30_000 })
    await expect(field).toBeFocused()
    const box = await field.boundingBox()
    expect(box.y + box.height).toBeLessThanOrEqual((await panel.locator('.xk-ft').boundingBox()).y - 4)
  })
}

test('a page turned off, then on again while the redraw is held, stays in the Pages count', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page)
  // Registered after the export routes, so it is asked first.
  const server = await holdPreviews(page)
  await panel.getByRole('tab', { name: /^Pages/ }).click()
  const before = await counts(panel)
  const last = panel.getByRole('switch', { name: /in the book$/ }).last()
  await last.click()
  await expect.poll(async () => (await counts(panel)).on).toBe(before.on - 1)
  // A new name while the page is off: turning it on is then a book not yet drawn, not one the client remembers.
  await expect(panel.locator('.xk-busy')).toHaveCount(0, { timeout: 30_000 })
  await panel.getByRole('tab', { name: /^Words/ }).click()
  await panel.getByLabel(PAGE_COLOUR).fill('Sandbar')
  await expect(shown(page)).toHaveText('Sandbar', { timeout: 30_000 })
  await expect(panel.locator('.xk-busy')).toHaveCount(0, { timeout: 30_000 })
  await expect(panel.locator('.xk-ef-box iframe.is-pending')).toHaveCount(0)
  await panel.getByRole('tab', { name: /^Pages/ }).click()
  server.hold()
  await last.click()
  await expect.poll(() => server.held()).toBeGreaterThan(0)
  await expect(last).toBeChecked()
  expect(await counts(panel)).toEqual(before)
  server.open()
  await expect(panel.locator('.xk-busy')).toHaveCount(0, { timeout: 30_000 })
  expect(await counts(panel)).toEqual(before)
})

for (const height of [600, 664]) {
  test.describe(`on a ${height} high phone`, () => {
    test.use({ viewport: { width: 390, height }, hasTouch: true, isMobile: true })
    test(`at 390x${height} the first colour field and the whole colour value box are on screen`, async ({ page }) => {
      test.setTimeout(90_000)
      const { panel } = await setup(page)
      await fiveLabelled(panel)
      await test.step('the first colour field is above the foot, unscrolled', async () => {
        await expect.poll(() => reachable(colourNames(panel).first())).toBe(true)
        const field = await colourNames(panel).first().boundingBox()
        const foot = await panel.locator('.xk-ft').boundingBox()
        expect(field.y + field.height).toBeLessThanOrEqual(foot.y + 1)
      })
      for (const [step, job, hex] of [['in the picker', ACTION, null], ['with a refused colour', 'page', '#101010']]) {
        await test.step(`the colour value box is whole ${step}`, async () => {
          await swatchOf(panel, job).tap()
          const box = pickerOf(page, job)
          const value = box.getByLabel('Colour value')
          await expect(box).toBeVisible()
          if (hex) {
            const before = (await box.innerText()).length
            await value.fill(hex)
            await value.press('Enter')
            // The refusal adds its explanation to the picker.
            await expect.poll(async () => (await box.innerText()).length).toBeGreaterThan(before)
          }
          await box.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
          await expect(value).toBeInViewport({ ratio: 1 })
          await expect.poll(() => reachable(value)).toBe(true)
          await page.keyboard.press('Escape')
          await expect(box).toHaveCount(0)
        })
      }
    })
  })
}

test.describe('on a tall tablet', () => {
  test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true })
  test('at 768x1024 the open picker does not cover the page picture', async ({ page }) => {
    test.setTimeout(90_000)
    const { panel } = await setup(page)
    await swatchOf(panel, ACTION).tap()
    const box = pickerOf(page, ACTION)
    await expect(box).toBeVisible()
    await box.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
    const pic = await panel.locator('.xk-ef-box').boundingBox()
    const pick = await box.boundingBox()
    const across = Math.min(pic.x + pic.width, pick.x + pick.width) - Math.max(pic.x, pick.x)
    const down = Math.min(pic.y + pic.height, pick.y + pick.height) - Math.max(pic.y, pick.y)
    expect(Math.max(0, across - 1) * Math.max(0, down - 1), 'picture covered by the picker').toBe(0)
    expect(pic.y).toBeGreaterThanOrEqual(0)
  })
})

// ---- undo after the window closes -------------------------------------------------------------------------------------------
// The kit editor's history outlives its window, so moving on has to happen without a reload.
const visit = (page, url) => page.evaluate((to) => { window.history.pushState({}, '', to); window.dispatchEvent(new PopStateEvent('popstate')) }, url)
const openPalette = async (page) => upper((await stored(page)).open.palette.colors)
const undoButton = (panel) => panel.getByRole('button', { name: 'Undo', exact: true })

async function closeExport(page, panel) {
  // Escape leaves the editor first, then the window.
  await page.keyboard.press('Escape')
  await expect(panel.getByRole('tab', { name: /^Words/ })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
}
async function setupUnsaved(page) {
  watch(page, 'undo after the window closes')
  await serveExportRoutes(page)
  await signIn(page, { plan: 'pro', projects: [] })
  await go(page, '/create/palette')
  const panel = await openPopup(page)
  await openEdit(panel)
  await drawn(page)
  return panel
}
async function randomise(page) {
  const was = await openPalette(page)
  await page.getByRole('button', { name: 'Randomise', exact: true }).click()
  await expect.poll(() => openPalette(page)).not.toEqual(was)
  // The tool writes the design after a quiet spell; wait until it holds still.
  let last = ''
  await expect.poll(async () => { const now = String(await openPalette(page)); const same = now === last; last = now; return same }, { intervals: [800] }).toBe(true)
  return openPalette(page)
}
async function reopenAndUndo(page) {
  const panel = await openPopup(page)
  await openEdit(panel)
  await drawn(page)
  if (await undoButton(panel).isEnabled()) await undoButton(panel).click()
  // A wrong write would reach the design by way of the tool's own delayed save.
  await page.waitForTimeout(1500)
  return panel
}

test('Undo after reopening leaves a palette changed in the tool as it is', async ({ page }) => {
  test.setTimeout(90_000)
  const panel = await setupUnsaved(page)
  await pickColour(page, panel, ACTION, NEW)
  await expect.poll(async () => (await openPalette(page))[0]).toBe(NEW)
  await closeExport(page, panel)
  const newer = await randomise(page)
  await reopenAndUndo(page)
  expect(await openPalette(page)).toEqual(newer)
})

test('Undo in a different unsaved design does not bring the first design\'s colour into it', async ({ page }) => {
  test.setTimeout(120_000)
  const panel = await setupUnsaved(page)
  await pickColour(page, panel, ACTION, NEW)
  await expect.poll(async () => (await openPalette(page))[0]).toBe(NEW)
  await closeExport(page, panel)
  await visit(page, '/projects')
  await page.getByRole('button', { name: /new project/i }).first().click()
  await expect(page).not.toHaveURL(/\/projects/)
  await visit(page, '/create/palette')
  const second = await randomise(page)
  await reopenAndUndo(page)
  expect(await openPalette(page)).toEqual(second)
})

test('Undo still takes back words after the window is closed and reopened', async ({ page }) => {
  test.setTimeout(90_000)
  let { panel } = await setup(page)
  const before = await panel.getByLabel(PAGE_COLOUR).inputValue()
  await panel.getByLabel(PAGE_COLOUR).fill('Sandbar')
  await panel.getByLabel(PAGE_COLOUR).blur()
  await pickColour(page, panel, ACTION, NEW)
  await closeExport(page, panel)
  panel = await openPopup(page)
  await openEdit(panel)
  await drawn(page)
  await expect(panel.getByLabel(PAGE_COLOUR)).toHaveValue('Sandbar')
  await undoButton(panel).click()
  // The colour fields leave the list until the page is redrawn, so this waits as long as a redraw.
  await expect(panel.getByLabel(PAGE_COLOUR)).toHaveValue(before, { timeout: 20_000 })
  expect(await openColours(page)).toEqual(WITH_NEW)
})

// ---- Escape, the keyboard and screen readers --------------------------------------------------------------------------------
test('Escape with "How this works" open closes only the note and returns to its button', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page)
  const how = panel.getByRole('button', { name: 'How this works', exact: true })
  await how.click()
  await expect(panel.getByRole('note')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(panel.getByRole('note')).toHaveCount(0)
  await expect(panel.getByRole('tab', { name: /^Words/ })).toBeVisible()
  await expect(how).toBeFocused()
})

test('a second Undo is announced again', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page)
  for (const [label, word] of [[PAGE_COLOUR, 'Sandbar'], ['Colour name · Panels', 'Driftwood']]) {
    await panel.getByLabel(label, { exact: true }).fill(word)
    await panel.getByLabel(label, { exact: true }).blur()
  }
  const said = panel.getByRole('status').filter({ hasText: 'Undone.' })
  await undoButton(panel).click()
  await expect(said).toHaveCount(1)
  const first = await said.textContent()
  await undoButton(panel).click()
  // A live region only speaks when its text changes.
  await expect.poll(() => said.textContent()).not.toBe(first)
})

test('the arrow keys, Home and End move between the Words and Pages tabs', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page)
  const words = panel.getByRole('tab', { name: /^Words/ })
  const pages = panel.getByRole('tab', { name: /^Pages/ })
  await words.focus()
  for (const [key, to] of [['ArrowRight', pages], ['ArrowLeft', words], ['End', pages], ['Home', words]]) {
    await page.keyboard.press(key)
    await expect(to).toBeFocused()
    await expect(to).toHaveAttribute('aria-selected', 'true')
  }
})

// ---- where focus goes when a control removes itself -------------------------------------------------------------------------
const noTextBox = async (page, after) => expect.soft(await page.evaluate(() => document.activeElement?.matches('textarea, input:not([type="checkbox"]):not([type="button"])') || false), `a text box has focus after ${after}`).toBe(false)
/** Focus is on the field's colour square or its section's heading. */
const besideField = (field) => field.evaluate((el) => {
  const at = document.activeElement
  return (at?.matches('.xk-chip-b') && at.closest('.xk-fd') === el.closest('.xk-fd')) || at === el.closest('section')?.querySelector('h3')
})

for (const [device, use] of [
  ['with a mouse at 1440', { viewport: { width: 1440, height: 900 } }],
  ['on touch at 390', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }],
  ['on touch at 768', { viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true }],
]) {
  test.describe(`focus ${device}`, () => {
    test.use(use)
    const touch = Boolean(use.hasTouch)

    test('stays in the editor after each control that removes itself', async ({ page }) => {
      test.setTimeout(150_000)
      const { panel } = await setup(page)
      const soft = expect.configure({ soft: true, timeout: 3000 })
      const check = async (after, target) => {
        await soft(target, `focus after ${after}`).toBeFocused()
        if (touch) await noTextBox(page, after)
      }
      const checkBack = async (after, field) => {
        if (!touch) return check(after, field)
        await soft.poll(() => besideField(field), { message: `focus after ${after}` }).toBe(true)
        await noTextBox(page, after)
      }

      await test.step('nearest shade', async () => {
        await swatchOf(panel, 'page').click()
        const box = pickerOf(page, 'page')
        await box.getByLabel('Colour value').fill('#7C3AED')
        await box.getByLabel('Colour value').press('Enter')
        await box.getByRole('button', { name: 'Use the nearest light shade', exact: true }).click()
        await check('the nearest shade', touch ? box.getByRole('button', { name: 'Done', exact: true }) : box.locator('.cpk-hex'))
        await page.keyboard.press('Escape')
        await expect(box).toHaveCount(0)
      })
      await test.step('put back the name', async () => {
        const name = fieldOf(panel, 'Panels')
        const word = await name.inputValue()
        await name.fill('Sandbar')
        await name.blur()
        await panel.getByRole('button', { name: `Put back ${word}`, exact: true }).click()
        await checkBack('putting the name back', name)
      })
      await test.step('put back the old colour', async () => {
        await pickColour(page, panel, ACTION, NEW)
        // The buttons colour's own field: the page colour changed above has a "Put back" of its own.
        const fd = swatchOf(panel, ACTION).locator('xpath=ancestor::*[contains(concat(" ", @class, " "), " xk-fd ")]')
        const id = await fd.locator('.xk-fi').getAttribute('id')
        await fd.getByRole('button', { name: 'Put back the old colour', exact: true }).click()
        await checkBack('putting the colour back', panel.locator(`[id="${id}"]`))
      })
      await test.step('save colour', async () => {
        await pickColour(page, panel, ACTION, '#7A2862')
        await panel.getByRole('button', { name: 'Save to Kerbside' }).click()
        await check('saving the colour', panel.locator('.xk-cs [data-note]'))
      })
      const reset = panel.getByRole('button', { name: 'Reset page', exact: true })
      if (use.viewport.width >= 768) {
        await test.step('reset page', async () => {
          await panel.getByLabel(PAGE_COLOUR).fill('Sandbar')
          await panel.getByLabel(PAGE_COLOUR).blur()
          await reset.click()
          await check('Reset page', panel.locator('.xk-th[aria-current="true"], .xk-pn[aria-current="true"]').first())
        })
      }
      if (use.viewport.width >= 768) {
        await test.step('"Shows on: N pages"', async () => {
          await panel.locator('.xk-ed .xk-link').filter({ hasText: /^[1-9]\d* pages?$/ }).first().click()
          await check('"Shows on"', panel.locator('.xk-pr[data-marked] .xk-pn').first())
        })
        await test.step('clear the marks', async () => {
          const first = panel.locator('.xk-pr .xk-pn').filter({ hasText: await panel.locator('.xk-pr[data-marked] .xk-pnm').first().innerText() }).first()
          await panel.getByRole('button', { name: 'Clear', exact: true }).click()
          await check('Clear', first)
        })
      }
      await test.step('add words', async () => {
        await panel.getByRole('tab', { name: /^Pages/ }).click()
        await panel.locator('.xk-add').first().click()
        // The page added here is About: its field is the one the person pressed the button to fill.
        await check('Add words', touch ? panel.locator('[data-onpage] h3').first() : panel.getByLabel('About the brand', { exact: true }))
      })
    })
  })
}

// ---- words that don't load ---------------------------------------------------------------------------------------------------
test('words that fail to load say so, and Try again brings them', async ({ page }) => {
  test.setTimeout(90_000)
  watch(page, 'the kit editor without its words')
  await serveExportRoutes(page)
  const slots = /\/assets\/(38-foundry|42-fieldwork|43-daybook|45-uil4b)-[^/]*\.js$/
  let blocked = 0
  await page.route(slots, (route) => { blocked += 1; return route.abort() })
  await signIn(page, { plan: 'pro', projects: [savedProject()] })
  await openProjectTool(page)
  // The first failed file reloads the page once (the app's rule for a new deploy), which closes the window.
  const reloaded = page.waitForEvent('load')
  await page.getByRole('button', { name: /^Export/ }).first().click()
  await reloaded
  // Not openPopup: it waits for every animation to finish, and a loading one may still be running.
  await page.getByRole('button', { name: /^Export/ }).first().click()
  const panel = exportPanel(page)
  await expect(panel).toBeVisible({ timeout: 20_000 })
  // Not openEdit: without the words there are no tabs to wait for.
  await card(panel, 'Toolbook').click()
  await openKitWords(panel)
  await expect(panel.getByText('Your words didn’t load.')).toBeVisible({ timeout: 15_000 })
  expect(blocked).toBeGreaterThan(0)
  await page.unroute(slots)
  await panel.locator('.xk-ed').getByRole('button', { name: 'Try again', exact: true }).click()
  await expect(panel.getByLabel(PAGE_COLOUR)).toBeVisible({ timeout: 20_000 })
  await expect(panel.getByText('Your words didn’t load.')).toHaveCount(0)
})

// ---- touch areas -------------------------------------------------------------------------------------------------------------
const TOUCH = { 'save line button': '.xk-sv-line .xk-quiet', 'Clear': '.xk-mk .xk-quiet', 'text link': '.xk-hp .xk-link', 'grip': 'button.xk-grip', 'strip arrow': '.xk-sa' }
/** For each shown control: how tall and wide the area that hits it is, through its middle, and which neighbours' middles it takes. */
const hitAreas = (panel, selectors) => panel.evaluate((root, wanted) => {
  const out = []
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.className).trim().slice(0, 40)
  const at = (x, y) => document.elementFromPoint(x, y)
  for (const [kind, selector] of wanted) {
    const all = [...root.querySelectorAll(selector)].filter((el) => el.getClientRects().length && !el.disabled && getComputedStyle(el).visibility !== 'hidden')
    // The first and last of a long list stand for the rest.
    for (const el of new Set([all[0], all.at(-1)].filter(Boolean))) {
      el.scrollIntoView({ block: 'center', inline: 'nearest' })
      const r = el.getBoundingClientRect()
      const x = r.x + r.width / 2, y = r.y + r.height / 2
      const run = (dx, dy) => { let n = 0; while (n < 80 && el.contains(at(x + dx * (n + 0.5), y + dy * (n + 0.5)))) n += 1; return n }
      const taken = [...root.querySelectorAll('button, a[href], input, textarea')].filter((other) => {
        if (other === el || el.contains(other) || other.contains(el) || !other.getClientRects().length) return false
        const b = other.getBoundingClientRect()
        const [ox, oy] = [b.x + b.width / 2, b.y + b.height / 2]
        // Only the area beyond what is drawn counts: the strip's arrows sit over the thumbnails that scroll beneath them.
        const drawnOver = ox >= r.left && ox <= r.right && oy >= r.top && oy <= r.bottom
        return !drawnOver && el.contains(at(ox, oy))
      }).map(name)
      out.push({ kind, name: name(el), height: run(0, -1) + run(0, 1), width: run(-1, 0) + run(1, 0), taken })
    }
  }
  return out
}, Object.entries(selectors))

for (const width of [390, 768]) {
  test.describe(`touch areas at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 1024 }, hasTouch: true, isMobile: true })

    test('are 44 high and wide and take no neighbour\'s middle', async ({ page }) => {
      test.setTimeout(120_000)
      const { panel } = await setup(page)
      expect(await page.evaluate(() => window.matchMedia('(pointer: coarse)').matches)).toBe(true)
      await pickColour(page, panel, ACTION, NEW)
      const found = await hitAreas(panel, TOUCH)
      // The grips are on the Pages tab; the marks, and so Clear, need a "Shows on" link to more than one page.
      if (width >= 768) {
        await panel.locator('.xk-ed .xk-link').filter({ hasText: /^[1-9]\d* pages?$/ }).first().click()
        await expect(panel.locator('.xk-mk')).toBeVisible()
      } else await panel.getByRole('tab', { name: /^Pages/ }).click()
      found.push(...await hitAreas(panel, TOUCH))
      console.log(`touch areas at ${width}: ${JSON.stringify(found)}`)
      for (const kind of ['save line button', 'text link', 'grip', ...(width >= 768 ? ['Clear'] : [])]) expect.soft(found.map((f) => f.kind), `no ${kind} was measured`).toContain(kind)
      expect.soft(found.filter((f) => f.height < 44 || f.width < 44), 'under 44').toEqual([])
      expect.soft(found.filter((f) => f.taken.length), 'covers a neighbour\'s middle').toEqual([])
    })
  })
}

// ---- the zoomed page on a phone ----------------------------------------------------------------------------------------------
test('an edited kit keeps its large picture, and the picked tab is the light pill the rest of Export uses', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page, { label: 'an edited kit card' })
  await expect(panel.getByRole('tab', { name: /^Words/ })).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await panel.getByLabel(PAGE_COLOUR).fill('Sandbar')
  await expect(shown(page)).toHaveText('Sandbar', { timeout: 15_000 })
  await panel.getByRole('button', { name: 'Back to export options' }).click()
  await expect(card(panel, 'Toolbook').getByText('Edited')).toBeVisible()
  const high = async (kit) => Math.round((await card(panel, kit).locator('.xk-im').boundingBox()).height)
  expect(await high('Toolbook')).toBe(await high('Foundry'))
  // The "Edited" tag sits over the card's pictures: it never takes a picture's place or size, at any layout of the card.
  const lead = async (kit) => { const r = await card(panel, kit).locator('.xk-im img').first().boundingBox(); return r && [r.width, r.height].map(Math.round) }
  for (const [width, height] of [[1440, 900], [1280, 800], [768, 1024], [390, 664]]) {
    await page.setViewportSize({ width, height })
    await expect.poll(() => lead('Toolbook'), { message: `the picture at ${width}` }).toEqual(await lead('Foundry'))
    const tag = await card(panel, 'Toolbook').getByText('Edited').boundingBox()
    expect(tag.height, `the tag at ${width}`).toBeLessThan(30)
    expect(tag.width, `the tag at ${width}`).toBeLessThan(70)
  }
})

test.describe('the zoomed page', () => {
  test('has no label over it on a phone: the field below names the word', async ({ page }) => {
    test.setTimeout(90_000)
    const { panel } = await setup(page, { label: 'the zoomed page without a label' })
    await panel.getByLabel(PAGE_COLOUR).fill('Sandbar')
    await expect(shown(page)).toHaveText('Sandbar', { timeout: 15_000 })
    await expect(panel.getByRole('button', { name: 'Show the whole page' })).toBeAttached()
    await expect(frame(page).getByText('Colour name, The page', { exact: false })).toHaveCount(0)
  })
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('keeps "Show the whole page" outside the picture, where a screen reader can reach it', async ({ page }) => {
    test.setTimeout(90_000)
    const { panel } = await setup(page)
    await panel.getByLabel(PAGE_COLOUR).focus()
    const unzoom = panel.getByRole('button', { name: 'Show the whole page', exact: true })
    await expect(unzoom).toBeVisible()
    // What is inside role="img" is presentational by the ARIA rules; Chromium's own tree does not enforce it, so ask the page.
    expect(await unzoom.evaluate((el) => el.parentElement.closest('[role="img"]') === null)).toBe(true)
  })
})

test.describe('the editor with larger text on a phone on its side and on a tablet', () => {
  test.use({ hasTouch: true, isMobile: true })
  for (const [width, height, percent] of [[844, 390, 115], [768, 1024, 115], [844, 390, 200], [768, 1024, 200]]) {
    test(`at ${width}x${height} and ${percent}% the page never sits below the main button`, async ({ page }) => {
      test.setTimeout(90_000)
      await page.setViewportSize({ width, height })
      const { panel } = await setup(page, { label: 'the editor with larger text' })
      await page.addStyleTag({ content: `.xk, .xk * { -webkit-text-size-adjust: ${percent}% !important; text-size-adjust: ${percent}% !important }` })
      await expect(panel).toHaveAttribute('data-large', percent === 115 ? 'some' : 'more')
      await expect.poll(async () => {
        const [back, stage, save, words] = await Promise.all([panel.getByRole('button', { name: 'Back to export options' }), panel.locator('.xk-ev'), panel.getByRole('button', { name: 'Export PDF', exact: true }), panel.getByRole('tab', { name: /^Words/ })].map((l) => l.boundingBox()))
        // Slightly larger text keeps the button on screen, with the page beside the words on a phone on its side and above them on a tablet.
        // Much larger: page, words, button, from the top.
        return percent === 115 ? (width === 844 ? stage.x > words.x + words.width : stage.y + stage.height <= words.y) && save.y + save.height <= height + 1 : back.y < stage.y && stage.y < words.y && words.y < save.y
      }).toBe(true)
    })
  }
})

test.describe('the editor on a phone with larger text', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })
  for (const percent of [115, 200]) {
    test(`at ${percent}% nothing passes the sides, the words and Export PDF can be reached, and Pages opens at its top`, async ({ page }) => {
      test.setTimeout(90_000)
      const { panel } = await setup(page, { label: 'the editor with larger text' })
      await page.addStyleTag({ content: `.xk, .xk * { -webkit-text-size-adjust: ${percent}% !important; text-size-adjust: ${percent}% !important }` })
      await expect(panel).toHaveAttribute('data-large', percent === 115 ? 'some' : 'more')
      const field = panel.getByLabel(PAGE_COLOUR)
      await field.scrollIntoViewIfNeeded()
      await expect(field).toBeInViewport({ ratio: 1 })
      const save = panel.getByRole('button', { name: 'Export PDF', exact: true })
      await save.scrollIntoViewIfNeeded()
      await expect(save).toBeInViewport({ ratio: 1 })
      await expect(panel.getByRole('button', { name: 'Back to export options' })).toBeInViewport({ ratio: 1 })
      const pages = panel.getByRole('tab', { name: /^Pages/ })
      await pages.click()
      await expect(pages).toBeInViewport({ ratio: 1 })
      await expect.poll(() => panel.locator('.xk-b').evaluate((el) => el.scrollTop)).toBe(0)
      const off = await panel.locator('button, label, h2, h3').evaluateAll((els) => els.filter((e) => e.getClientRects().length && !e.closest('.xk-sl')).filter((e) => { const b = e.getBoundingClientRect(); return b.width > 2 && (b.left < -1 || b.right > window.innerWidth + 1) }).map((e) => e.innerText))
      expect(off).toEqual([])
      const over = await panel.locator('.xk-pr').evaluateAll((rows) => rows.filter((r) => { const n = document.createRange(); n.selectNodeContents(r.querySelector('.xk-pn')); const a = n.getBoundingClientRect(); const b = r.lastElementChild.getBoundingClientRect(); return a.right > b.left + 1 && a.bottom > b.top + 1 && a.top < b.bottom - 1 }).map((r) => r.innerText))
      expect(over, 'no name runs under its switch').toEqual([])
    })
  }
})

const fullLine = (panel) => panel.locator('.xk-fd .xk-hp').filter({ hasText: /^Only the first \d+ characters fit\.$/ })

test.describe('the editor by touch on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

  test('the "pages" line under the brand name works by Tab and by tap', async ({ page }) => {
    test.setTimeout(90_000)
    const { panel } = await setup(page)
    const name = panel.getByRole('textbox', { name: 'Brand name', exact: true })
    const link = panel.locator('.xk-fd', { has: page.getByRole('textbox', { name: 'Brand name', exact: true }) }).getByRole('button', { name: /^\d+ pages$/ })
    await name.focus()
    await page.keyboard.press('Tab')
    await expect(link).toBeFocused()
    await name.tap()
    await link.tap()
    await expect(panel.getByRole('tab', { name: /^Pages/ })).toHaveAttribute('aria-selected', 'true')
  })

  test('a page moves with two taps, and keeps the focus', async ({ page }) => {
    test.setTimeout(90_000)
    const { panel } = await setup(page)
    await panel.getByRole('tab', { name: /^Pages/ }).tap()
    const [cover, a, b] = await pageRows(panel)
    await expect(panel.locator('.xk-pt')).not.toContainText('Alt')
    await panel.getByRole('button', { name: `Move ${a}`, exact: true }).tap()
    await expect(panel.getByRole('button', { name: 'Move up', exact: true })).toHaveAttribute('aria-disabled', 'true')
    const down = panel.getByRole('button', { name: 'Move down', exact: true })
    expect((await down.boundingBox()).height).toBeGreaterThanOrEqual(44)
    await down.tap()
    expect((await pageRows(panel)).slice(0, 3)).toEqual([cover, b, a])
    await expect(down).toBeFocused()
    await expect(panel.locator('.xk-ed > .xk-sr')).toContainText(`${a} moved to 3 of`)
    await page.keyboard.press('Escape')
    await expect(down).toHaveCount(0)
    await expect(panel.getByRole('button', { name: `Move ${a}`, exact: true })).toBeFocused()
  })

  test('"Reset page" is there on a phone, and its message takes the reset back', async ({ page }) => {
    test.setTimeout(90_000)
    const { panel } = await setup(page)
    const field = panel.getByLabel(PAGE_COLOUR)
    await field.fill('Sandbar')
    await field.blur()
    await panel.getByRole('button', { name: 'Reset page', exact: true }).tap()
    await expect(field).not.toHaveValue('Sandbar')
    await panel.locator('.xk-undo').getByRole('button', { name: 'Undo', exact: true }).tap()
    await expect(field).toHaveValue('Sandbar')
  })

  for (const [width, height] of [[320, 568], [390, 664], [844, 390]]) {
    test(`at ${width} by ${height} the move buttons open on screen, and Pages opens at its top`, async ({ page }) => {
      test.setTimeout(90_000)
      await page.setViewportSize({ width, height })
      const { panel } = await setup(page)
      const list = panel.locator('.xk-pk')
      await list.evaluate((el) => { el.scrollTop = 600 })
      expect(await list.evaluate((el) => el.scrollTop)).toBeGreaterThan(50)
      await panel.getByRole('tab', { name: /^Pages/ }).tap()
      await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBe(0)
      const [, , , row] = await pageRows(panel)
      await panel.getByRole('button', { name: `Move ${row}`, exact: true }).tap()
      await expect.poll(() => page.evaluate(() => {
        const box = document.querySelector('.xk-mv button').getBoundingClientRect()
        const top = document.querySelector('.xk-tabs').getBoundingClientRect().bottom
        return box.height > 0 && box.top >= top && box.bottom <= document.querySelector('.xk-ft').getBoundingClientRect().top
      })).toBe(true)
    })
  }

  test('a tap on the reset message does not hold it on screen', async ({ page }) => {
    test.setTimeout(90_000)
    const { panel } = await setup(page)
    const field = panel.getByLabel(PAGE_COLOUR)
    await field.fill('Sandbar')
    await field.blur()
    await panel.getByRole('button', { name: 'Reset page', exact: true }).tap()
    const note = panel.locator('.xk-undo')
    await expect(note).toBeVisible()
    await note.evaluate((el) => {
      for (const type of ['pointerover', 'pointerenter']) el.dispatchEvent(new PointerEvent(type, { bubbles: type === 'pointerover', pointerType: 'touch' }))
    })
    await expect(note).toHaveCount(0, { timeout: 12_000 })
  })

  test('on its side the first word box is on screen when the editor opens', async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width: 844, height: 390 })
    const { panel } = await setup(page)
    const box = await panel.getByRole('textbox', { name: 'Brand name', exact: true }).boundingBox()
    const foot = await panel.locator('.xk-ft').boundingBox()
    expect(box.y + box.height).toBeLessThanOrEqual(foot.y)
  })

  test('nothing of the list shows above the pinned tabs', async ({ page }) => {
    test.setTimeout(90_000)
    const { panel } = await setup(page)
    const covered = await panel.locator('.xk-pk').evaluate((list) => {
      list.scrollTop = 160
      const box = list.getBoundingClientRect()
      return [1, 3, 6].every((dy) => Boolean(document.elementFromPoint(box.left + box.width / 2, box.top + dy)?.closest('.xk-tabs')))
    })
    expect(covered).toBe(true)
  })
})

test('Escape leaves a word box first, then the editor, and focus returns to the button that opened it', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page)
  const field = panel.getByLabel(PAGE_COLOUR)
  await field.fill('Sandbar')
  await field.press('Escape')
  await expect(field).not.toBeFocused()
  await expect(field).toHaveValue('Sandbar')
  await page.keyboard.press('Escape')
  await expect(panel.getByRole('tab', { name: /^Words/ })).toHaveCount(0)
  const edit = panel.getByRole('button', { name: 'Edit words and pages' })
  await expect(edit).toBeFocused()
  // The same by mouse, with "Back to export options".
  await edit.click()
  await panel.getByRole('button', { name: 'Back to export options' }).click()
  await expect(edit).toBeFocused()
})

test('"Reset all" says what it did, with an Undo that brings the words back', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page)
  await panel.getByLabel(PAGE_COLOUR).fill('Sandbar')
  await panel.getByRole('tab', { name: /^Pages/ }).click()
  await panel.getByRole('button', { name: /^Reset all edits/ }).click()
  const note = panel.locator('.xk-undo')
  await expect(note).toContainText('All edits cleared. Undo brings them back.')
  await note.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(note).toHaveCount(0)
  await panel.getByRole('tab', { name: /^Words/ }).click()
  await expect(panel.getByLabel(PAGE_COLOUR)).toHaveValue('Sandbar')
})

test('a full box says so on screen', async ({ page }) => {
  test.setTimeout(90_000)
  const { panel } = await setup(page)
  await expect(fullLine(panel)).toHaveCount(0)
  await panel.getByLabel(PAGE_COLOUR).fill('x'.repeat(80))
  await expect(fullLine(panel)).toBeVisible()
})

// ---- small screens and the way out --------------------------------------------------------------------------------------------
test('leaving after a file is made puts the focus on its message, not the page behind', async ({ page }) => {
  test.setTimeout(90_000)
  watch(page, 'leaving after an export')
  await serveExportRoutes(page)
  await signIn(page, { plan: 'pro', projects: [savedProject()] })
  await openProjectTool(page)
  const panel = await openPopup(page)
  await openEdit(panel)
  await drawn(page)
  await panel.locator('.xk-ft .xk-primary').click()
  await expect(panel.locator('.xk-ft .xk-primary')).toHaveText('Done', { timeout: 30_000 })
  await panel.getByRole('button', { name: 'Back to export options' }).click()
  await expect(page.locator('#xk-run-h')).toBeFocused()
})

for (const [width, height] of [[667, 375], [844, 390], [320, 568], [390, 600]]) {
  test(`at ${width} by ${height} a colour field is whole while its colour waits to be saved`, async ({ page }) => {
    test.setTimeout(90_000)
    watch(page, `short screen ${width}`)
    await page.setViewportSize({ width, height })
    await serveExportRoutes(page)
    await signIn(page, { plan: 'pro', projects: [savedProject()] })
    await openProjectTool(page)
    const panel = await openPopup(page)
    await openEdit(panel)
    await drawn(page)
    await pickColour(page, panel, ACTION, NEW)
    if (await page.locator('.xk-cpk').count()) await page.keyboard.press('Escape')
    await expect(page.locator('.xk-cpk')).toHaveCount(0)
    await expect(panel.getByText('Colour not saved yet')).toBeVisible()
    await panel.getByLabel('Colour name · Buttons and links').click()
    await expect.poll(() => page.evaluate(() => {
      const box = document.activeElement.getBoundingClientRect()
      const top = document.querySelector('.xk-tabs').getBoundingClientRect().bottom
      const foot = document.querySelector('.xk-ft').getBoundingClientRect().top
      return document.activeElement.matches('.xk-fi') && box.top - top >= 20 && foot - box.bottom >= 4
    })).toBe(true)
  })
}

test.describe('phones, by touch', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })

  test('at 360 by 740 the words keep room to work in before and after a file is made', async ({ page }) => {
    test.setTimeout(90_000)
    const { panel } = await setup(page)
    const room = () => page.evaluate(() => document.querySelector('.xk-ft').getBoundingClientRect().top - document.querySelector('.xk-tabs').getBoundingClientRect().bottom)
    await expect.poll(room).toBeGreaterThan(240)
    await panel.locator('.xk-ft .xk-primary').click()
    await expect(panel.locator('.xk-ft .xk-primary')).toHaveText('Done', { timeout: 30_000 })
    await expect.poll(room).toBeGreaterThan(240)
  })

  test('the hue bar in the colour picker is a finger high', async ({ page }) => {
    const { panel } = await setup(page)
    await swatchOf(panel, 'buttons and links').click()
    await expect.poll(async () => (await page.locator('.xk-cpk .cpk-hue').boundingBox())?.height).toBeGreaterThanOrEqual(44)
    await expect.poll(() => page.locator('.xk-cpk').getByLabel('Colour value').evaluate((el) => { const r = el.getBoundingClientRect(); return r.bottom <= innerHeight && document.elementFromPoint(r.x + r.width / 2, r.bottom - 3) === el })).toBe(true)
  })
})

test.describe('a small phone on its side', () => {
  test.use({ viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true })

  test('"How this works" opens with every line in view', async ({ page }) => {
    const { panel } = await setup(page)
    await panel.getByRole('button', { name: 'How this works', exact: true }).click()
    await expect.poll(() => page.locator('.xk-pop').evaluate((pop) => {
      const r = pop.getBoundingClientRect()
      const seen = (y) => pop.contains(document.elementFromPoint(r.x + r.width / 2, y))
      return r.top >= document.querySelector('.xk-tabs').getBoundingClientRect().bottom && seen(r.top + 3) && seen(r.top + 20) && seen(r.bottom - 3)
    })).toBe(true)
  })
})

for (const [width, height] of [[667, 375], [844, 390]]) {
  test.describe(`a phone on its side, ${width} by ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true })

    test('the colour picker opens with the whole hue bar on screen and hides no half of the tabs', async ({ page }) => {
      const { panel } = await setup(page)
      await swatchOf(panel, 'buttons and links').click()
      await expect.poll(() => page.locator('.xk-cpk').evaluate((sheet) => {
        const hue = sheet.querySelector('.cpk-hue').getBoundingClientRect()
        const tabs = document.querySelector('.xk-tabs').getBoundingClientRect()
        const top = sheet.getBoundingClientRect().top
        return hue.height >= 44 && hue.bottom <= innerHeight && (top <= tabs.top || top >= tabs.bottom)
      })).toBe(true)
    })
  })
}

// Larger text, the way a phone's own text setting draws it.
const largerText = async (page, panel, percent) => {
  await page.addStyleTag({ content: `.xk, .xk * { -webkit-text-size-adjust: ${percent}% !important; text-size-adjust: ${percent}% !important }` })
  await expect(panel).toHaveAttribute('data-large', percent === 115 ? 'some' : 'more')
}
const onScreen = (locator) => expect.poll(() => locator.evaluate((el) => {
  const r = el.getBoundingClientRect()
  const at = (x, y) => el.contains(document.elementFromPoint(x, y))
  return r.top >= 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && at(r.x + r.width / 2, r.top + 3) && at(r.x + r.width / 2, r.bottom - 3)
})).toBe(true)

for (const [width, height] of [[320, 568], [667, 375], [844, 390]]) {
  test.describe(`slightly larger text at ${width} by ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true })

    test('the first box, the help note and Export are whole, with a colour waiting to be saved', async ({ page }) => {
      test.setTimeout(90_000)
      const { panel } = await setup(page)
      await largerText(page, panel, 115)
      await onScreen(panel.getByLabel('Brand name', { exact: true }))
      await pickColour(page, panel, ACTION, NEW)
      if (await page.locator('.xk-cpk').count()) await page.keyboard.press('Escape')
      await expect(panel.getByText('Colour not saved yet')).toBeVisible()
      if (width !== 667) await onScreen(panel.locator('.xk-ft .xk-primary'))
      await panel.getByRole('button', { name: 'How this works', exact: true }).click()
      await onScreen(page.locator('.xk-pop'))
    })
  })
}

test.describe('much larger text on a small phone', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true })

  test('the move buttons stay on screen, the switch stays in its column, and the help note opens in view', async ({ page }) => {
    const { panel } = await setup(page)
    await largerText(page, panel, 200)
    await panel.getByRole('tab', { name: /^Pages/ }).click()
    const at = () => panel.locator('.xk-sw').first().evaluate((el) => Math.round(el.getBoundingClientRect().left))
    const before = await at()
    await panel.locator('.xk-grip').nth(1).click()
    await onScreen(panel.getByRole('button', { name: 'Move down' }))
    expect(await at()).toBe(before)
    await panel.getByRole('button', { name: 'How this works', exact: true }).click()
    await expect(page.locator('.xk-pop')).toBeInViewport({ ratio: 0.9 })
  })
})

test('in forced colours the picker keeps its colours', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  const { panel } = await setup(page)
  await swatchOf(panel, 'buttons and links').click()
  const picker = page.locator('.xk-cpk')
  await expect(picker.locator('.cpk-pad')).toHaveCSS('forced-color-adjust', 'none')
  await expect(picker.locator('.cpk-hue')).toHaveCSS('forced-color-adjust', 'none')
  const seen = await picker.locator('.cpk-preset-chip').evaluateAll((all) => new Set(all.map((el) => getComputedStyle(el).backgroundColor)).size)
  expect(seen, 'each colour of the palette is drawn').toBeGreaterThan(3)
})

test.describe('slightly larger text on a tablet held upright', () => {
  test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true })

  test('the page stays above the words, with its own thumbnail whole', async ({ page }) => {
    const { panel } = await setup(page)
    await largerText(page, panel, 115)
    await expect.poll(() => page.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect()
      const now = box('.xk-th[aria-current="true"] .xk-thi'); const strip = box('.xk-strip')
      return box('.xk-st').width > 700 && box('.xk-st').bottom <= box('.xk-tabs').top && now.left >= strip.left + 44 && now.right <= strip.right - 44
    })).toBe(true)
    await onScreen(panel.locator('.xk-ft .xk-primary'))
    await onScreen(panel.getByLabel('Brand name', { exact: true }))
    await panel.getByRole('button', { name: 'How this works', exact: true }).click()
    await onScreen(page.locator('.xk-pop'))
  })
})

test('in forced colours only the switch with the focus has a ring', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  const { panel } = await setup(page)
  await panel.getByRole('tab', { name: /^Pages/ }).click()
  const on = panel.locator('.xk-sw[aria-checked="true"]')
  await expect(on.first()).toHaveCSS('outline-style', 'none')
  await panel.locator('.xk-grip:not(:disabled)').first().focus()
  await page.keyboard.press('Tab')
  for (let i = 0; i < 3 && !(await on.first().evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab')
  await expect(on.first()).toBeFocused()
  await expect(on.first()).toHaveCSS('outline-style', 'solid')
})

test('with a mouse, a page thumbnail, a switch and "How this works" each answer', async ({ page }) => {
  const { panel } = await setup(page)
  const changes = async (locator, prop, part = '') => {
    const read = () => locator.evaluate((el, [p, sel]) => getComputedStyle(sel ? el.querySelector(sel) : el)[p], [prop, part])
    await page.mouse.move(0, 0)
    const before = await read()
    await locator.hover()
    await expect.poll(read).not.toBe(before)
  }
  await changes(panel.locator('.xk-th:not([aria-current="true"])').nth(7), 'outlineStyle', '.xk-thi')
  await changes(panel.getByRole('button', { name: 'How this works', exact: true }), 'textDecorationThickness')
  await panel.getByRole('tab', { name: /^Pages/ }).click()
  await changes(panel.locator('.xk-sw[aria-checked="true"]').first(), 'opacity', 'span')
})

for (const [width, height] of [[320, 568], [390, 664]]) {
  test.describe(`a failed export with much larger text at ${width} by ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true })

    test('what went wrong and "Try again" are on screen', async ({ page }) => {
      test.setTimeout(90_000)
      const { panel } = await setup(page, { label: 'an export that fails' })
      await largerText(page, panel, 200)
      await page.route((url) => url.pathname === '/api/ai' && url.searchParams.get('export') === 'document', (route) => route.fulfill({ status: 503, json: { error: 'x' } }))
      await panel.locator('.xk-ft .xk-primary').click()
      await expect(panel.locator('.xk-msg.err')).toBeVisible({ timeout: 30_000 })
      await onScreen(panel.locator('.xk-msg.err'))
      await onScreen(panel.getByRole('button', { name: 'Try again', exact: true }))
    })
  })
}

test.describe('the smallest phone', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true })

  test('the picker shows the palette colours under its tools', async ({ page }) => {
    const { panel } = await setup(page)
    await panel.getByRole('button', { name: /^Change the .+ colour$/ }).nth(1).click()
    const swatch = page.locator('.xk-cpk .cpk-presets .cpk-preset-chip').first()
    await expect(swatch).toBeAttached()
    await expect.poll(() => swatch.evaluate((el) => innerHeight - el.getBoundingClientRect().top)).toBeGreaterThan(20)
  })

  test('with slightly larger text, Pages shows its first page whole', async ({ page }) => {
    const { panel } = await setup(page)
    await largerText(page, panel, 115)
    await panel.getByRole('tab', { name: /^Pages/ }).click()
    await onScreen(panel.locator('.xk-pr').first())
  })
})

test.describe('a phone on its side', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })

  test('no tag sits away from its word once a failed redraw makes the page smaller', async ({ page }) => {
    test.setTimeout(90_000)
    const { panel } = await setup(page, { label: 'a redraw that fails' })
    await page.route(isLive, (route) => route.fulfill({ status: 503, json: { error: 'x' } }))
    await panel.getByLabel(PAGE_COLOUR).fill('Sandbar')
    await expect(panel.getByText('This page didn’t redraw.')).toBeVisible({ timeout: 30_000 })
    await expect(panel.locator('.xk-ecap')).toContainText('Editing: Colour name, The page')
    await expect(frame(page).getByText('Colour name, The page · Website')).toBeHidden()
  })

  test('with much larger text no page name breaks inside a word', async ({ page }) => {
    const { panel } = await setup(page)
    await largerText(page, panel, 200)
    await expect.poll(() => panel.locator('.xk-tc').evaluateAll((els) => els.filter((el) => {
      const node = [...el.childNodes].filter((n) => n.nodeType === 3)
      return node.some((n) => [...n.data.matchAll(/[^\s]+/g)].some((m) => {
        const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length)
        return new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size > 1
      }))
    }).map((el) => el.textContent))).toEqual([])
  })
})

test.describe('marks and small buttons on a phone', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true })

  test('with much larger text the tick after an export keeps its shape', async ({ page }) => {
    test.setTimeout(90_000)
    const { panel } = await setup(page)
    await largerText(page, panel, 200)
    await panel.locator('.xk-ft .xk-primary').click()
    const tick = panel.locator('.xk-msg.ok svg')
    await expect(tick).toBeVisible({ timeout: 30_000 })
    for (const mark of [tick, panel.locator('.xk-kept > svg')]) {
      const box = await mark.boundingBox()
      expect(Math.abs(box.width - box.height)).toBeLessThan(1)
      expect(box.width).toBeGreaterThan(11)
    }
  })

  for (const [width, height] of [[320, 568], [390, 664], [768, 1024], [667, 375], [844, 390]]) {
    test(`every button is a finger high in every state at ${width} by ${height}`, async ({ page }) => {
      test.setTimeout(120_000)
      await page.setViewportSize({ width, height })
      const { panel } = await setup(page, { label: 'every button, with an export that fails once' })
      const low = {}
      const measure = async (state, root = panel) => {
        const found = await root.locator('button:visible').evaluateAll((els) => els.map((el) => {
          const before = getComputedStyle(el, '::before')
          const reach = before.content === 'none' || before.position !== 'absolute' ? 0 : parseFloat(before.height) || 0
          return [el.textContent.trim() || el.getAttribute('aria-label'), Math.round(Math.max(el.getBoundingClientRect().height, reach))]
        }).filter(([, h]) => h < 44))
        if (found.length) low[state] = found
      }
      await panel.getByLabel(PAGE_COLOUR).fill('Sandbar')
      await measure('a name typed')
      await pickColour(page, panel, ACTION, NEW)
      if (await page.locator('.xk-cpk').count()) { await measure('the picker', page.locator('.xk-cpk')); await page.keyboard.press('Escape') }
      await expect(panel.getByText('Colour not saved yet')).toBeVisible()
      await measure('a colour to save')
      await panel.getByRole('button', { name: 'How this works', exact: true }).click()
      await measure('the help note')
      await page.keyboard.press('Escape')
      await expect(panel).toBeVisible()
      await panel.getByRole('tab', { name: /^Pages/ }).click()
      await panel.locator('button.xk-grip:not([disabled])').first().click()
      await measure('moving a page')
      let failing = true
      await page.route((url) => url.pathname === '/api/ai' && url.searchParams.get('export') === 'document', (route) => (failing ? route.fulfill({ status: 503, json: { error: 'x' } }) : route.fallback()))
      await panel.locator('.xk-ft .xk-primary').click()
      await expect(panel.locator('.xk-msg.err')).toBeVisible({ timeout: 30_000 })
      await measure('an export that failed')
      failing = false
      await panel.locator('.xk-ft .xk-primary').click()
      await expect(panel.getByRole('button', { name: 'Get another file', exact: true })).toBeVisible({ timeout: 30_000 })
      await measure('an export that worked')
      await panel.getByRole('button', { name: /^Reset all edits/ }).click()
      await expect(panel.getByRole('contentinfo').getByText(/All edits cleared/)).toBeVisible()
      await measure('all edits cleared')
      expect(low).toEqual({})
    })
  }
})

for (const [what, leave] of [
  ['signs out', () => window.__UIL4B_TEST_AUTH__.signOutNow()],
  ['changes to another account', () => window.__UIL4B_TEST_AUTH__.switchTo({ uid: 'test-uid-other', email: 'other.user@uil4b.test' })],
]) {
  test(`with the editor open, a person who ${what} elsewhere leaves none of their words on the screen`, async ({ page }) => {
    test.setTimeout(90_000) // the next account's pages are drawn by this test's own process, which is slow on a busy machine
    const { panel } = await setup(page, { label: 'an account that leaves' })
    await panel.getByLabel(PAGE_COLOUR).fill('Zebrawood')
    await expect(shown(page)).toHaveText('Zebrawood', { timeout: 20_000 })
    const seen = async () => {
      const texts = await Promise.all(page.frames().map((f) => f.evaluate(() => [document.body?.innerText || '', ...[...document.querySelectorAll('input,textarea')].map((el) => el.value)].join(' ')).catch(() => '')))
      return texts.join(' ').includes('Zebrawood')
    }
    expect(await seen()).toBe(true)
    // Timed inside the page: drawing the next account's pages keeps this test's own process busy for seconds.
    await page.evaluate(() => {
      const before = [...document.querySelectorAll('iframe')]
      window.__left = new Promise((done) => {
        window.__countLeft = () => setTimeout(() => done({
          words: [document.body.innerText, ...[...document.querySelectorAll('input,textarea')].map((el) => el.value)].join(' ').includes('Zebrawood'),
          oldPages: before.filter((el) => el.isConnected).length,
        }), 1000)
      })
    })
    await page.evaluate(`window.__countLeft(); (${leave})()`)
    expect(await page.evaluate(() => window.__left)).toEqual({ words: false, oldPages: 0 })
    await expect.poll(seen, { timeout: 40_000 }).toBe(false)
    await page.waitForTimeout(1500)
    expect(await seen()).toBe(false)
  })
}

for (const [width, height] of [[390, 664], [844, 390], [768, 1024], [1440, 900]]) {
  test(`at ${width}x${height}, Back closes the colour picker, keeps the editor, and returns to the colour`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const { panel } = await setup(page, { label: 'a person who goes Back from a colour' })
    const square = panel.getByRole('button', { name: /^Change the .+ colour$/ }).nth(1)
    await square.click()
    await expect(page.locator('.xk-cpk')).toBeVisible()
    await page.goBack()
    await expect(page.locator('.xk-cpk')).toHaveCount(0)
    await expect(panel.getByRole('tab', { name: /^Words/ })).toBeVisible()
    await expect(square).toBeFocused()
    await page.waitForTimeout(300)
    await expect(square).toBeFocused()
  })
}

test('signed out with the editor open, the colours say to log in', async ({ page }) => {
  const { panel } = await setup(page, { label: 'a person signed out while editing' })
  await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signOutNow())
  await expect(panel.getByText('Log in to change your colours.')).toBeVisible()
  await expect(panel.getByText(/once the page with them is drawn/)).toHaveCount(0)
})

for (const [width, height] of [[320, 568], [390, 664], [768, 1024], [1440, 900]]) {
  test(`at ${width}x${height}, one Back leaves the editor for Export after an edit`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width, height })
    const { panel } = await setup(page, { label: 'a person who goes Back from the editor' })
    const words = panel.getByRole('tab', { name: /^Words/ })
    const steps = () => page.evaluate(() => window.history.length)
    const before = await steps()
    await panel.getByLabel(PAGE_COLOUR).fill('Zebrawood')
    await expect(shown(page)).toHaveText('Zebrawood', { timeout: 20_000 })
    await page.waitForTimeout(1500)
    expect(await steps()).toBe(before)
    await page.goBack()
    await expect(words).toHaveCount(0)
    await expect(panel).toBeVisible()
  })
}
