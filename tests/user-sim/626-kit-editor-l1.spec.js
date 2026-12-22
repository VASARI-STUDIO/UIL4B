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
const openEdit = async (panel, kit = 'Toolbook', { a4 = false } = {}) => {
  await card(panel, kit).click()
  if (a4) await panel.getByRole('button', { name: 'A4 tall' }).click()
  await panel.getByRole('button', { name: 'Edit words and pages' }).click()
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
const shown = (page) => frame(page).locator('[data-slot="palette.text-b"]').first()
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

async function pickColour(page, panel, name, hex) {
  await panel.getByRole('button', { name: `${name} colour`, exact: true }).click()
  const box = page.getByRole('dialog', { name: `${name} colour` })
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
  const field = panel.getByLabel('Colour name · Fills')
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
  const linesOf = (node) => { const r = document.createRange(); r.selectNodeContents(node); return [...r.getClientRects()].filter((x) => x.width > 0 && x.height > 0) }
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
    // "Text" has the smallest limit of this project's five fields (17).
    const field = panel.getByLabel('Colour name · Text')
    const limits = await panel.locator('.xk-ed .xk-fd').filter({ hasText: 'Colour name' }).locator('.xk-ct').allInnerTexts()
    expect(Math.min(...limits.map((t) => Number(t.split('/')[1])))).toBe(17)
    const name = 'Deep Harbour Mist'
    await field.fill(`${name} and more`)
    await expect(field).toHaveValue(name)
    // Read the server's redraw, not the echo into the old page.
    await expect.poll(() => previews.at(-1)?.html.includes(name), { timeout: 15_000 }).toBe(true)
    await expect(panel.locator('.xk-ef-box iframe.is-pending')).toHaveCount(0)
    await expect.poll(async () => (await measureSlot(page, 'palette.text-b3')).text).toBe(name)
    await page.screenshot({ path: test.info().outputPath('626-longest-name.png') })
    const m = await measureSlot(page, 'palette.text-b3')
    expect(m.lines).toBeLessThanOrEqual(2)
    expect(m.hits).toEqual([])
    expect(m.clipped).toBe(false)
  })
}

for (const [slot, label] of [['palette.text-b2', 'Panels'], ['palette.text-b6', null]]) {
  test(`a 20-letter single word on Toolbook ${slot} does not touch other text`, async ({ page }) => {
    test.setTimeout(90_000)
    const { panel, previews } = await setup(page, { colors: SEVEN })
    const field = label ? panel.getByLabel(`Colour name · ${label}`) : panel.locator(`#xk-f-${slot.replace(/[^a-zA-Z0-9-]/g, '_')}`)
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
  const click = { tag: 'uil4b-kit-stage', t: 'click', id: 'palette.text-b' }
  // One task later than a message posted before it, so "nothing happened" is read after delivery.
  const settle = () => page.evaluate(() => new Promise((done) => { window.addEventListener('message', function on() { window.removeEventListener('message', on); setTimeout(done, 50) }); window.postMessage('settle', '*') }))

  await send(page, click) // the app's own window, not the page's frame
  for (const bad of [
    { ...click, t: 'open' }, // unknown type
    { ...click, tag: 'other' },
    { ...click, id: ['palette.text-b'] }, // wrong shape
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
    await pickColour(page, panel, 'Panels', NEW)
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
    await expect(panel.getByRole('button', { name: 'Panels colour', exact: true }).locator('.xk-chip')).toHaveCSS('background-color', 'rgb(40, 96, 122)')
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
  await pickColour(page, panel, 'Panels', NEW)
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
  await pickColour(page, panel, 'Panels', NEW)
  await expect(panel).toContainText('Unsaved colour change')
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
  const swatch = panel.getByRole('button', { name: 'Panels colour', exact: true })
  const box = page.getByRole('dialog', { name: 'Panels colour' })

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
