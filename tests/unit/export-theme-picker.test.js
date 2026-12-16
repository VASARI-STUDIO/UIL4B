import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PICKER_THEMES, defaultThemeId, themedFileIsPro, themedZipName, GUIDELINE_KITS } from '../../src/config/exportThemePicker.js'
import { requestThemeExport, isPrintSafe, printInWindow, PRINT_FRAME_SANDBOX, zipNameFrom, ERROR_LINES } from '../../src/utils/exportThemeRequest.js'
import { UIKIT_PAGES, GUIDE_PAGES } from '../../api/_lib/exportThemes/engine/pages.js'
import { PRINT_CSP } from '../../api/_lib/exportThemeRoute.js'
import { EXPORT_THEMES, OFFERED_THEMES } from '../../src/data/exportThemes.js'
import { pageFileName, pageSvg } from '../../src/utils/pagesRaster.js'
import { v2PageCounts, V2_THEME_IDS } from '../../api/_lib/exportThemes/v2/index.js'
import { KIT_FREE_PAGES, KIT_PRO_PAGES, countArticle, freeEditionKitLine, freeEditionKitList, freeEditionKitNames, freeInPlaceLine, freePagesOf, themeLines } from '../../src/config/exportThemePicker.js'
import { startFor, FREE_START, pickIsFree } from '../../src/config/dialogExport.js'











const PREMIUM_IDS = ['21-presentation', '22-ticket', '23-broadsheet', '24-standards', '26-notebook', '28-riso', '29-blueprint', '30-fluted', '31-contact', '32-dieline']
// Set Square is Pro, makes the guidelines only and has no UI kit or book, so it is premium for the guidelines alone.
const SET_SQUARE = '34-set-square'
const DISPATCH = '35-dispatch'  // Pro and guidelines only too
const DOORLIST = '36-doorlist'  // the same
const MARKET_DAY = '37-market-day'  // the same
const V2_IDS = ['38-foundry', '42-fieldwork', '43-daybook', '45-uil4b']  // 39-dispatch, 40-doorlist and 41-harvest are hidden
const CLASSIC_IDS = ['01-presentation', '02-poster', '03-broadsheet', '04-standards', '05-specimen', '06-studio', '07-spec', '08-monograph', '09-blueprint', '10-inuse']





const ok = (body, headers = {}) => ({ ok: true, status: 200, headers: { get: (k) => headers[k] ?? null }, json: async () => body, blob: async () => new Blob(['zip']) })
const refuse = (status, body, headers = {}) => ({ ok: false, status, headers: { get: (k) => headers[k] ?? null }, json: async () => body })
const auth = { auth: { currentUser: { getIdToken: async () => 'tok' } } }
const ask = (res) => requestThemeExport({ theme: '04-standards', row: 'ui-kit', format: 'zip', design: {}, projectName: 'P' }, { loadAuth: async () => auth, fetchImpl: async () => res })

test('each refusal is fixed copy, never the server\'s words', async () => {
  const cases = [
    [refuse(403, { code: 'pro_required', error: 'LEAK' }), 'pro-required'],
    [refuse(413, {}), 'too-large'],
    [refuse(429, { code: 'rate_limited', error: 'LEAK' }, { 'Retry-After': '30' }), 'rate-limited'],
    [refuse(400, { code: 'invalid_project', error: 'LEAK' }), 'invalid-project'],
    [refuse(400, { code: 'unknown_theme', error: 'LEAK' }), 'unknown'],
    [refuse(500, { code: 'build_failed', error: 'LEAK' }), 'build-failed'],
    [refuse(422, { code: 'contrast', error: 'LEAK' }), 'low-contrast'],
    [refuse(422, { code: 'font_missing', error: 'LEAK' }), 'font-missing'],
    [refuse(422, { error: 'LEAK' }), 'build-failed'],
  ]
  for (const [res, code] of cases) {
    const out = await ask(res)
    assert.equal(out.code, code)
    assert.ok(!out.line.includes('LEAK'))
    if (res.status === 422 && code !== 'build-failed') assert.ok(!/try again/i.test(out.line), `${code} does not say try again`)
  }
  // With a valid Retry-After the line carries no time (the button counts it); without one the fixed "in a minute" line stays.
  for (const wait of ['1', '30', '90', '600']) {
    assert.equal((await ask(refuse(429, { code: 'rate_limited' }, { 'Retry-After': wait }))).line, 'Too many exports just now.', `Retry-After ${wait}`)
  }
  assert.equal((await ask(refuse(429, { code: 'rate_limited' }))).line, ERROR_LINES['rate-limited'])
  // The wait itself rides on the result, so the dock can count it down; any other refusal carries none.
  assert.equal((await ask(refuse(429, { code: 'rate_limited' }, { 'Retry-After': '30' }))).retryAfter, 30)
  assert.equal((await ask(refuse(429, { code: 'rate_limited' }, { 'Retry-After': '9999' }))).retryAfter, undefined)
  assert.equal((await ask(refuse(429, { code: 'rate_limited' }))).retryAfter, undefined)
  assert.equal((await ask(refuse(403, { code: 'pro_required' }, { 'Retry-After': '30' }))).retryAfter, undefined)
  for (const odd of ['1e1', '0x10', '-5', '2.5', ' 7', 'Wed, 21 Oct 2026 07:28:00 GMT']) {
    assert.equal((await ask(refuse(429, { code: 'rate_limited' }, { 'Retry-After': odd }))).line, ERROR_LINES['rate-limited'], `Retry-After ${odd}`)
  }
  assert.equal((await requestThemeExport({ theme: 'x', row: 'ui-kit', format: 'zip' }, { loadAuth: async () => ({}) })).line, ERROR_LINES['signed-out'])
})

test('a zip answer carries the server\'s file name, and a refused name is a failure', async () => {
  const good = await ask(ok(null, { 'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename="lumen-ui-kit-04-standards.zip"' }))
  assert.equal(good.name, 'lumen-ui-kit-04-standards.zip')
  assert.equal(zipNameFrom('attachment; filename="../x.zip"'), '')
  assert.equal((await ask(ok(null, { 'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename="../x.zip"' }))).code, 'build-failed')
})

test('a print document is written into a window only when it holds no script and opens with the CSP', () => {
  const doc = `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="${PRINT_CSP}"><title>t</title></head><body>x</body></html>`
  assert.equal(isPrintSafe(doc), true)
  assert.equal(isPrintSafe(doc.replace('</body>', '<script>1</script></body>')), false)
  assert.equal(isPrintSafe(doc.replace('<body>', '<body onload="x()">')), false)
  assert.equal(isPrintSafe(doc.replace(/<meta[^>]*>/, '')), false)
})



test('isPrintSafe refuses a form element as well as a script, to match the server', () => {
  const doc = `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="${PRINT_CSP}"><title>t</title></head><body>x</body></html>`
  for (const bad of ['<form action="/x"></form>', '<FORM method="post">', '<form\naction="/x">', '<form>', '<script/>', '<script\nsrc="x">']) {
    assert.equal(isPrintSafe(doc.replace('x</body>', `${bad}</body>`)), false, bad)
  }
  assert.equal(isPrintSafe(doc.replace('x</body>', '<p>a formula, a transcript</p></body>')), true)
})

// A window with just enough document for printInWindow: open/write/close, title, createElement, body.appendChild.
function fakeWindow({ fonts = true } = {}) {
  const log = { written: '', title: '', frames: [], printed: 0, focused: 0, order: [] }
  const frame = {
    attrs: {}, listeners: {}, srcdoc: undefined,
    setAttribute(k, v) { this.attrs[k] = v },
    addEventListener(type, fn) { this.listeners[type] = fn },
    contentWindow: {
      document: fonts ? { fonts: { ready: Promise.resolve() } } : {},
      focus() { log.focused++; log.order.push('focus') },
      print() { log.printed++; log.order.push('print') },
    },
  }
  const doc = {
    open() { log.order.push('open') },
    write(h) { log.written += h; log.order.push('write') },
    close() { log.order.push('close') },
    set title(t) { log.title = t },
    createElement(tag) { assert.equal(tag, 'iframe'); return frame },
    body: { appendChild(el) { log.frames.push(el); log.order.push('append') } },
  }
  const win = { closed: false, document: doc, focus() { log.winFocused = true }, print() { log.winPrinted = true } }
  return { win, frame, log }
}
const PRINT_DOC = `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="${PRINT_CSP}"><title>t</title></head><body>x</body></html>`
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

test('printInWindow gives the window a script-free shell holding a sandboxed iframe whose srcdoc is the print document', () => {
  const { win, frame, log } = fakeWindow()
  assert.equal(printInWindow(win, PRINT_DOC, { title: 'harbour-brand-book' }), true)
  assert.ok(!/<script|<form|<iframe/i.test(log.written), 'the shell holds no script, form or frame of its own')
  assert.ok(!log.written.includes('Content-Security-Policy'), 'the print document is not written into the shell')
  assert.match(log.written, /background:#fff/)
  assert.match(log.written, /margin:0/)
  assert.match(log.written, /iframe\{[^}]*border:0[^}]*width:100vw[^}]*height:100vh/)
  assert.equal(log.title, 'harbour-brand-book', 'the title rule is kept on the outer document')
  assert.deepEqual(log.frames, [frame])
  assert.equal(frame.srcdoc, PRINT_DOC)
  const sandbox = frame.attrs.sandbox.split(/\s+/)
  assert.deepEqual(sandbox.sort(), ['allow-modals', 'allow-same-origin'])
  assert.ok(!frame.attrs.sandbox.includes('allow-scripts'), 'a print document never gets allow-scripts')
  assert.equal(PRINT_FRAME_SANDBOX, 'allow-same-origin allow-modals')
  assert.ok(log.order.indexOf('close') < log.order.indexOf('append'), 'the shell is closed before the frame goes in')
})

test('printInWindow prints the iframe\'s window, from this page, once it has loaded and its fonts have settled', async () => {
  const { win, frame, log } = fakeWindow()
  printInWindow(win, PRINT_DOC)
  await wait(300)
  assert.equal(log.printed, 0, 'nothing prints before the iframe loads')
  frame.listeners.load()
  await wait(50)
  assert.equal(log.printed, 0, 'and not before the fonts have settled and the short pause has passed')
  await wait(400)
  assert.equal(log.printed, 1)
  assert.equal(log.focused, 1)
  assert.deepEqual(log.order.slice(-2), ['focus', 'print'], 'focus, then print')
  assert.ok(!log.winPrinted && !log.winFocused, 'the shell window itself is never printed')
  frame.listeners.load()
  await wait(500)
  assert.equal(log.printed, 1, 'a second load does not print twice')
})

test('printInWindow prints without fonts.ready after a longer pause, and a closed window does not throw', async () => {
  const { win, frame, log } = fakeWindow({ fonts: false })
  assert.equal(printInWindow(win, PRINT_DOC), true)
  frame.listeners.load()
  await wait(600)
  assert.equal(log.printed, 1)
  const gone = fakeWindow()
  printInWindow(gone.win, PRINT_DOC)
  gone.frame.contentWindow.print = () => { throw new Error('closed') }
  gone.frame.listeners.load()
  await wait(400)
})

test('printInWindow returns false, and writes nothing, for no window, a closed window, or an unsafe document', () => {
  assert.equal(printInWindow(null, PRINT_DOC), false)
  assert.equal(printInWindow(undefined, PRINT_DOC), false)
  const closed = fakeWindow(); closed.win.closed = true
  assert.equal(printInWindow(closed.win, PRINT_DOC), false)
  assert.equal(closed.log.written, '')
  for (const bad of [PRINT_DOC.replace('x</body>', '<script>1</script></body>'), PRINT_DOC.replace('x</body>', '<form></form></body>'), '', '<p>no policy</p>']) {
    const w = fakeWindow()
    assert.equal(printInWindow(w.win, bad), false)
    assert.equal(w.log.written, '')
    assert.deepEqual(w.log.frames, [])
  }
  const broken = { closed: false, get document() { throw new Error('cross-origin') } }
  assert.equal(printInWindow(broken, PRINT_DOC), false)
})

// Break: delete `hidden: true` from a theme in src/data/exportThemes.js, or build PICKER_THEMES from EXPORT_THEMES instead of OFFERED_THEMES.


// Break: make themedFileIsPro ignore its freeKit (drop the `&& !hasFreeEdition(...)`) or make hasFreeEdition true for every kit.
test('a guideline kit is locked for a Free account unless it is the free kit; the counts and lines read each kit\'s PRO list', async () => {
  for (const file of ['guidelines', 'guidelines-html', 'guidelines-png']) {
    for (const id of V2_IDS) {
      assert.equal(themedFileIsPro(file, id, null), true, `${file} in ${id} is locked while no kit is free`)
      assert.equal(themedFileIsPro(file, id), id !== '45-uil4b', `${file} in ${id}: only Toolbook is free by default`)
      assert.equal(themedFileIsPro(file, id, id), false, `${file} in ${id} is free when it is the free kit`)
      for (const other of V2_IDS.filter((x) => x !== id)) assert.equal(themedFileIsPro(file, other, id), true, `${file} in ${other} stays locked beside the free kit ${id}`)
    }
    assert.equal(themedFileIsPro(file, '21-presentation'), true)
    assert.equal(themedFileIsPro(file, '21-presentation', '42-fieldwork'), true)
  }
  // Each kit declares its own page list; the dialog's counts are the kit's, for every kit the engine has (offered or not yet).
  assert.deepEqual(Object.keys(KIT_PRO_PAGES).sort(), [...V2_THEME_IDS].sort())
  assert.deepEqual(Object.keys(KIT_FREE_PAGES).sort(), [...V2_THEME_IDS].sort())
  for (const id of V2_THEME_IDS) {
    const { pro, free } = await v2PageCounts(id)
    assert.equal(KIT_PRO_PAGES[id], pro, `${id} Pro pages`)
    assert.equal(KIT_FREE_PAGES[id], free, `${id} FREE list`)
  }
  // Toolbook is the free kit: its book is whole (up to 19 pages, fewer with less filled in), with the credit. With no kit free (null) there is no free line. Every kit's description counts its PRO list.
  assert.equal(themeLines('guidelines', '38-foundry').desc, 'The Foundry brand guidelines: up to 25 pages, 16:9.')
  assert.equal(themeLines('guidelines', '42-fieldwork').desc, 'The Fieldwork brand guidelines: up to 25 pages, 16:9.')
  assert.equal(themeLines('guidelines', '43-daybook').desc, 'The Daybook brand guidelines: up to ' + KIT_PRO_PAGES['43-daybook'] + ' pages, 16:9.')
  assert.equal(themeLines('guidelines', '45-uil4b').desc, 'The Toolbook brand guidelines: up to 19 pages, 16:9.')
  assert.deepEqual(PICKER_THEMES.filter((t) => t.freePages !== null).map((t) => [t.id, t.freePages]), [['45-uil4b', 19]])
  assert.equal(freeEditionKitLine(), 'Free accounts get the full Toolbook brand kit.')
  assert.equal(freeEditionKitLine(null), '')
  assert.equal(freeEditionKitList(), 'the full Toolbook brand kit')
  assert.equal(freeEditionKitNames(), 'Toolbook')
  assert.equal(freeEditionKitNames(null), '')
  assert.equal(freePagesOf('45-uil4b'), 19)
  assert.equal(freePagesOf('42-fieldwork'), null)
  assert.equal(freePagesOf('45-uil4b', null), null)
  // The free kit, passed in, is the one kit a free account gets, whole.
  assert.equal(freePagesOf('42-fieldwork', '42-fieldwork'), 25)
  assert.equal(freePagesOf('38-foundry', '42-fieldwork'), null)
  assert.equal(freeEditionKitList('42-fieldwork'), 'the full Fieldwork brand kit')
  assert.equal(freeEditionKitList('39-dispatch'), '', 'a hidden kit is not offered')
  assert.equal(freeEditionKitList(null), '')
  assert.equal(freeEditionKitNames('42-fieldwork'), 'Fieldwork')
  assert.equal(freeEditionKitNames('39-dispatch'), '', 'a hidden kit is not offered')
  assert.equal(freeEditionKitNames('04-standards'), '', 'a theme that is not a kit is not the free kit')
  assert.equal(freeEditionKitLine('42-fieldwork'), 'Free accounts get the full Fieldwork brand kit.')
  assert.equal(freeEditionKitLine('38-foundry'), 'Free accounts get the full Foundry brand kit.')
  // The lock line: no kit free (null), no line; otherwise it names the free kit alone (Toolbook by default).
  assert.equal(freeInPlaceLine('guidelines'), 'Free accounts get the full Toolbook brand kit.')
  assert.equal(freeInPlaceLine('guidelines', null), '')
  assert.equal(freeInPlaceLine('guidelines', '43-daybook'), 'Free accounts get the full Daybook brand kit.')
  assert.equal(freeInPlaceLine('kit', '43-daybook'), '')
  assert.equal(freeInPlaceLine('kit'), '')
  assert.deepEqual([7, 8, 11, 12, 18, 80].map(countArticle), ['a', 'an', 'an', 'a', 'an', 'an'])
  // The free start: locked while no kit is free, free on the free kit.
  assert.equal(pickIsFree(FREE_START, '45-uil4b'), true, 'Toolbook is free by default')
  assert.equal(pickIsFree(FREE_START, '45-uil4b', null), false)
  assert.equal(pickIsFree(FREE_START, '42-fieldwork'), false)
  assert.equal(pickIsFree(FREE_START, '42-fieldwork', '42-fieldwork'), true)
  assert.equal(pickIsFree(FREE_START, '38-foundry', '42-fieldwork'), false)
  assert.deepEqual(startFor(false, FREE_START, '42-fieldwork'), { pick: FREE_START, theme: undefined })
  assert.deepEqual(startFor(false, FREE_START, '42-fieldwork', '42-fieldwork'), { pick: FREE_START, theme: '42-fieldwork' })
  assert.deepEqual(startFor(true, FREE_START, '38-foundry', '42-fieldwork'), { pick: FREE_START, theme: '38-foundry' })
  assert.equal(defaultThemeId(false, 'guidelines'), '45-uil4b')
  assert.equal(defaultThemeId(false, 'guidelines', null), GUIDELINE_KITS[0])
  assert.equal(defaultThemeId(false, 'guidelines', '42-fieldwork'), '42-fieldwork')
})



test('the PNG pages are named page-01.png and each page is well-formed SVG with the document CSS escaped', () => {
  assert.equal(pageFileName(0, 34), 'page-01.png')
  assert.equal(pageFileName(33, 34), 'page-34.png')
  assert.equal(pageFileName(0, 120), 'page-001.png')
  const svg = pageSvg({ css: '.a>.b{}', markup: '<section class="pg"></section>', width: 1280, height: 720 })
  assert.ok(svg.includes('.a&gt;.b{}') && svg.includes('width="1280"') && svg.includes('<foreignObject'))
  assert.equal(themedZipName('Lumen', 'guidelines-png', '38-foundry'), 'lumen-brand-guidelines-38-foundry-png.zip')
})

// What the dock says a downloaded zip holds. zipHolds takes the file and the theme only: the page count never depends on the plan.
// Break: make zipHolds count a page list other than the theme's own, or return a string for a file that is not a zip.
