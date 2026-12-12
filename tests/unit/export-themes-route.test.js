// The themed exports behind POST /api/ai?export=document { theme, row, format, design, projectName }.
//
// What is pinned here, and the change that makes each fail:
//  1. THE GATE: Pro gets any row in any theme; Free gets the UI kit in the free themes only; everything else is 403 pro_required.
//     Break: make isThemeExportPro in src/data/exportThemes.js return false for 'ui-kit'.
//  2. THE ALLOWLIST: a theme, row or format outside the table is a 400 before anything is built.
//     Break: drop the isThemeRowFormat check in api/_lib/exportThemeRoute.js.
//  3. ERRORS SAY NOTHING INSIDE: a BrandInputError is a 400 with a fixed message, its code and its path; any other throw is a bare 500.
//     Break: put e.message in either response.
//  4. NAMES COME FROM THE SLUG: the zip name is built from brand.slug and the theme id, never the project name.
//     Break: build the name from projectName.
//  5. THE ZIP IS REAL: it opens, and holds the kit page and the code package.
//     Break: leave 'ui-kit.html' out of the file map.
//  6. THE TABLE MATCHES THE ENGINE: ids, names and the free tier in src/data/exportThemes.js equal each theme's own meta.
//  7. PRINT HTML IS INERT AND STANDS ALONE: in every theme, the book and the slides print rows hold no script, no inline handler,
//     no link to a file outside the document, fonts as data URLs, and the CSP meta first in the head.
//     Break: leave the CSP meta out of withCsp, or build the print book with bookDoc(ctx, T) instead of bookPrintDoc.
//  8. A BAD THEME COSTS NO ACCOUNT READ, AND AN OVERSIZE Content-Length COSTS NO LIMITER WRITE.
//     Break: move themeRequestProblem below planOf in exportDocument.js; drop declaredLength in exportThemeRoute.js.
import test from 'node:test'
import assert from 'node:assert/strict'
import JSZip from 'jszip'
import { serveExportDocument } from '../../api/_lib/exportDocument.js'
import { MAX_THEME_BODY_CHARS, PRINT_CSP } from '../../api/_lib/exportThemeRoute.js'
import { EXPORT_THEMES, THEME_ROW_FORMATS, FREE_KIT, FREE_UI_KIT_THEMES, isThemeExportPro, isV2ExportTheme, themeHasRow } from '../../src/data/exportThemes.js'

const DESIGN = {
  palette: { base: '#2F6F5E', harmony: 'auto', colors: ['#2F6F5E', '#F2C14E', '#8FB8A8', '#F4F1EA', '#1D2B27'] },
  fonts: { heading: { family: 'Barlow Condensed', weight: 700, category: 'sans-serif' }, body: { family: 'Roboto', weight: 400, category: 'sans-serif' } },
}
const USERS = { 'pro-1': { subscription: { status: 'active', currentPeriodEnd: Date.now() + 10 * 86_400_000 } }, 'free-1': {} }

function fakeRes() {
  const res = {
    headers: {},
    setHeader(k, v) { res.headers[k] = v },
    status(code) { res.code = code; return res },
    json(body) { res.body = body; return res },
    send(buf) { res.buffer = buf; return res },
  }
  return res
}

const deps = (extra = {}) => ({
  verifyIdToken: async (token) => ({ uid: token === 'tok-pro' ? 'pro-1' : 'free-1' }),
  readUser: async (uid) => USERS[uid],
  consume: async () => ({ allowed: true, remaining: 10, retryAfter: 0 }),
  ...extra,
})

const ask = async (token, body, extra) => {
  const res = fakeRes()
  await serveExportDocument({ headers: { authorization: `Bearer ${token}` }, body }, res, deps(extra))
  return res
}
const body = (over = {}) => ({ theme: '04-standards', row: 'ui-kit', format: 'zip', projectName: 'Tide & Co.', design: DESIGN, ...over })

// A free theme (guidelines-only, rows: ['slides']) is free in every row it has.
const FREE_THEMES = EXPORT_THEMES.filter((t) => t.free).map((t) => t.id)

test('the free kit is Toolbook, so the walk below names the right kit', () => { assert.equal(FREE_KIT, '45-uil4b') })

test('Free: the UI kit in the free UI kit themes, every row of a free theme and the free edition of the guidelines and style guide of a Pro theme are served, everything else is pro_required', async () => {
  for (const theme of EXPORT_THEMES.map((t) => t.id)) {
    for (const [row, formats] of Object.entries(THEME_ROW_FORMATS)) {
      if (!themeHasRow(theme, row)) continue
      for (const format of formats) {
        const stub = { projectToBrand() { throw new Error('stop here') } }
        const res = await ask('tok-free', body({ theme, row, format }), { engine: stub })
        const free = FREE_THEMES.includes(theme) || (row === 'ui-kit' && FREE_UI_KIT_THEMES.includes(theme))
        assert.equal(isThemeExportPro(row, theme), !free)
        // A v1 Pro theme's guidelines and style guide are served as the shorter Free edition; a guideline kit (v2) is served only when it
        // is the free kit (Toolbook, whole and credited); every other kit answers pro_required.
        const served = free || ((row === 'slides' || row === 'guide') && (!isV2ExportTheme(theme) || theme === '45-uil4b'))
        assert.equal(res.code, served ? 500 : 403, `${theme} ${row} ${format}`)
        if (!served) assert.equal(res.body.code, 'pro_required')
      }
    }
  }
})

test('Pro: a request for any row in any theme gets past the gate', async () => {
  for (const theme of EXPORT_THEMES.map((t) => t.id)) {
    const stub = { projectToBrand() { throw new Error('stop here') } }
    assert.equal((await ask('tok-pro', body({ theme, row: 'slides', format: 'pdf' }), { engine: stub })).code, 500)
  }
})

test('the free themes are the three guidelines-only themes: slides, and the style guide of Swiss Field and Flyleaf', () => {
  assert.deepEqual(FREE_THEMES, ['25-label', '27-swissfield', '33-flyleaf'])
  for (const theme of FREE_THEMES) {
    const has = ['slides', 'guide']
    assert.deepEqual(Object.keys(THEME_ROW_FORMATS).filter((row) => themeHasRow(theme, row)), has)
    for (const row of has) assert.equal(isThemeExportPro(row, theme), false)
  }
  assert.equal(themeHasRow('01-presentation', 'guide'), false)
  assert.equal(themeHasRow('04-standards', 'book'), true)
  assert.equal(themeHasRow('nope', 'slides'), false)
  assert.equal(themeHasRow('25-label', '__proto__'), false)
})

test('a row a theme does not have is a 400 unknown_row for everyone, before the plan check', async () => {
  for (const token of ['tok-pro', 'tok-free']) {
    for (const theme of FREE_THEMES) {
      for (const [row, format] of [['ui-kit', 'zip'], ['book', 'pdf'], ['book', 'html']]) {
        const res = await ask(token, body({ theme, row, format }))
        assert.equal(res.code, 400, `${token} ${theme} ${row}`)
        assert.equal(res.body.code, 'unknown_row')
      }
    }
  }
})

test('a free account gets the guidelines of a free theme as a real file: print HTML and the zip', async () => {
  for (const theme of FREE_THEMES) {
    const pdf = await ask('tok-free', body({ theme, row: 'slides', format: 'pdf' }))
    assert.equal(pdf.code, 200, theme)
    assert.equal(pdf.body.theme, theme)
    assert.ok(!/<script/i.test(pdf.body.html))
    assert.ok((pdf.body.html.match(/<section|class="page/g) || []).length >= 1, `${theme}: pages`)
    const zipRes = await ask('tok-free', body({ theme, row: 'slides', format: 'html' }))
    assert.equal(zipRes.code, 200, theme)
    assert.equal(zipRes.headers['Content-Type'], 'application/zip')
    assert.ok(zipRes.headers['Content-Disposition'].endsWith(`brand-guidelines-${theme}.zip"`), theme)
    const zip = await JSZip.loadAsync(zipRes.buffer)
    assert.ok(Object.keys(zip.files).some((n) => n.endsWith('/brand-guidelines.html')), `${theme}: page in the zip`)
  }
})

test('a theme, row or format outside the table is a 400 for everyone', async () => {
  for (const token of ['tok-pro', 'tok-free']) {
    for (const [over, code] of [
      [{ theme: 'nope' }, 'unknown_theme'], [{ theme: '4' }, 'unknown_theme'], [{ theme: ['04-standards'] }, 'unknown_theme'], [{ theme: '__proto__' }, 'unknown_theme'],
      [{ row: 'brand-kit' }, 'unknown_row'], [{ row: '__proto__' }, 'unknown_row'], [{ row: 'constructor' }, 'unknown_row'], [{ row: undefined }, 'unknown_row'],
      [{ format: 'png' }, 'unknown_format'], [{ row: 'ui-kit', format: 'pdf' }, 'unknown_format'], [{ format: '../x' }, 'unknown_format'], [{ format: 7 }, 'unknown_format'],
    ]) {
      const res = await ask(token, body(over))
      assert.equal(res.code, 400, JSON.stringify(over))
      assert.equal(res.body.code, code, JSON.stringify(over))
    }
  }
})

test('a body over the cap is a 413, after the plan check', async () => {
  const huge = body({ design: { ...DESIGN, logo: { src: 'x'.repeat(MAX_THEME_BODY_CHARS) } } })
  assert.equal((await ask('tok-pro', huge)).code, 413)
  assert.equal((await ask('tok-free', { ...huge, theme: '01-presentation' })).code, 403)
})

test('an oversize Content-Length is a 413 before the limiter, after the plan check', async () => {
  let consumed = 0
  const consume = async () => { consumed++; return { allowed: true } }
  const ask2 = async (token, length, over) => {
    const res = fakeRes()
    await serveExportDocument({ headers: { authorization: `Bearer ${token}`, 'content-length': length }, body: body(over) }, res, deps({ consume }))
    return res
  }
  assert.equal((await ask2('tok-pro', String(MAX_THEME_BODY_CHARS + 1))).code, 413)
  assert.equal(consumed, 0, 'the limiter was not touched')
  assert.equal((await ask2('tok-free', String(MAX_THEME_BODY_CHARS + 1), { theme: '01-presentation' })).code, 403)
  assert.equal((await ask2('tok-pro', String(MAX_THEME_BODY_CHARS))).code, 200)
  assert.equal((await ask2('tok-pro', 'not a number')).code, 200)
})

test('a theme, row or format outside the table is refused before the plan is read', async () => {
  let reads = 0
  const readUser = async (uid) => { reads++; return USERS[uid] }
  for (const over of [{ theme: 'nope' }, { row: 'brand-kit' }, { format: 'png' }]) {
    assert.equal((await ask('tok-free', body(over), { readUser })).code, 400)
  }
  assert.equal(reads, 0)
  assert.equal((await ask('tok-free', body({ theme: '01-presentation' }), { readUser })).code, 403)
  assert.equal(reads, 1, 'the plan gate still reads the plan')
})

test('a limiter that refuses is a 429 with Retry-After', async () => {
  const res = await ask('tok-pro', body(), { consume: async () => ({ allowed: false, retryAfter: 42 }) })
  assert.equal(res.code, 429)
  assert.equal(res.body.code, 'rate_limited')
  assert.equal(res.headers['Retry-After'], '42')
})

test('a BrandInputError is a 400 with a fixed message, its code and path, and none of its own text', async () => {
  const e = new Error('brand data: colours[0].hex has secret-text-here')
  e.name = 'BrandInputError'; e.code = 'brand_input'; e.path = 'colours[0].hex'; e.cause = new Error('inner-cause-text')
  const res = await ask('tok-pro', body(), { engine: { projectToBrand() { throw e } } })
  assert.equal(res.code, 400)
  assert.equal(res.body.code, 'invalid_project')
  assert.equal(res.body.path, 'colours[0].hex')
  const text = JSON.stringify(res.body)
  assert.ok(!/secret-text-here|inner-cause-text|stack|near/.test(text), text)
})

test('any other throw is a bare 500 with a fixed message', async () => {
  const e = new Error('leak <script>alert(1)</script> /srv/app/secret.js'); e.cause = new Error('inner-cause-text')
  const res = await ask('tok-pro', body(), { engine: { projectToBrand() { throw e } } })
  assert.equal(res.code, 500)
  assert.deepEqual(res.body, { error: 'The document could not be created', code: 'build_failed' })
})

// A text pair the palette cannot carry, or a font file the deploy lacks, is a 422 with its own code and nothing else in the body; the message
// (a hex pair, a file name) is logged and never sent. Break: take the e.code branch out of the catch in serveThemeExport, and both go back to 500.
for (const code of ['contrast', 'font_missing']) {
  test(`a coded ${code} error is a 422 with only its code, and its message is not sent`, async () => {
    const e = Object.assign(new Error('Contrast #D9E6E1 on #0A7562 is 4.38:1 secret-text-here'), { code })
    const res = await ask('tok-pro', body(), { engine: { projectToBrand() { throw e } } })
    assert.equal(res.code, 422)
    assert.deepEqual(res.body, { code })
  })
}

test('an error with some other code, or none, is still the bare 500 build_failed', async () => {
  for (const code of [undefined, 'ENOENT', 'brand_input', 'contrast ']) {
    const res = await ask('tok-pro', body(), { engine: { projectToBrand() { throw Object.assign(new Error('x'), code ? { code } : {}) } } })
    assert.equal(res.code, 500, String(code))
    assert.deepEqual(res.body, { error: 'The document could not be created', code: 'build_failed' })
  }
})

// The log names the theme, row and format. An uncoded throw logs its error name and the api/_lib line that threw, never its message, which can
// quote the brand's own copy; a coded refusal logs its message (a hex pair or a font stem) cut to 200 characters. Neither carries the request.
// Break: log e.message on the build-failed line again, and the first test fails on its keys.
test('the build-failed log carries the theme, row, format, error name and code line, and neither the message nor the request', async () => {
  const seen = []; const warned = []; const orig = console.error; const origW = console.warn
  console.error = (...a) => seen.push(a); console.warn = (...a) => warned.push(a)
  try { await ask('tok-pro', body({ projectName: 'Private Name Pty' }), { engine: { projectToBrand() { throw new Error('m'.repeat(500)) } } }) } finally { console.error = orig; console.warn = origW }
  assert.deepEqual(warned, [], 'an uncoded throw is not a refusal, so nothing is warned')
  const line = seen.find((a) => a[0] === 'export theme: build failed')
  assert.ok(line, 'logged')
  assert.deepEqual(Object.keys(line[1]).sort(), ['at', 'format', 'name', 'row', 'theme'])
  assert.match(line[1].at, /^$|^[\w./-]+:\d+:\d+$/, 'a file:line:column under api/_lib, or nothing')
  assert.ok(!/mmm|pro-1|Private Name|2F6F5E/.test(JSON.stringify(line)), JSON.stringify(line))
})

// The stack opens with the message, so a message that quotes api/_lib frames on lines of its own is never logged as the throw site.
// Break: read the stack from its second line again (slice(1)), or from the first "    at " line, and "spoofed/evil.js" comes back as the site.
test('a message that quotes an api/_lib frame is never logged as the throw site', async () => {
  const seen = []; const orig = console.error; console.error = (...a) => seen.push(a)
  const e = new Error('x\n    at f (api/_lib/spoofed/evil.js:1:1)\napi/_lib/spoofed/evil.js:2:2')
  try { await ask('tok-pro', body(), { engine: { projectToBrand() { throw e } } }) } finally { console.error = orig }
  const line = seen.find((a) => a[0] === 'export theme: build failed')
  assert.ok(line, 'logged')
  assert.ok(!/spoofed/.test(line[1].at), line[1].at)
  assert.match(line[1].at, /^$|^[\w./-]+:\d+:\d+$/)
})

test('a coded refusal logs a warning with its code and a message cut to 200 characters, and none of the request', async () => {
  const seen = []; const orig = console.warn; console.warn = (...a) => seen.push(a)
  try { await ask('tok-pro', body({ projectName: 'Private Name Pty' }), { engine: { projectToBrand() { throw Object.assign(new Error('c'.repeat(500)), { code: 'contrast' }) } } }) } finally { console.warn = orig }
  const line = seen.find((a) => a[0] === 'export theme: build refused')
  assert.ok(line, 'logged')
  assert.deepEqual(Object.keys(line[1]).sort(), ['code', 'format', 'message', 'row', 'theme'])
  assert.equal(line[1].code, 'contrast')
  assert.equal(line[1].message.length, 200)
  assert.ok(!/pro-1|Private Name|2F6F5E/.test(JSON.stringify(line)))
})

test('a UI kit zip is named from the slug and theme, opens, and holds the kit page and the code package', async () => {
  const res = await ask('tok-free', body({ projectName: '../../evil "name"; x' }))
  assert.equal(res.code, 200, JSON.stringify(res.body))
  assert.equal(res.headers['Content-Type'], 'application/zip')
  const disp = res.headers['Content-Disposition']
  assert.match(disp, /^attachment; filename="(?!p-)[a-z0-9-]+-ui-kit-04-standards\.zip"$/)
  assert.ok(!/\.\.|\/|\\|'/.test(disp.slice('attachment; '.length).replace(/"/g, '')), 'only the slug and theme id reach the name')
  const zip = await JSZip.loadAsync(res.buffer)
  const names = Object.keys(zip.files)
  for (const f of ['ui-kit.html', 'tokens.css', 'tokens.json', 'tailwind.css', 'components.css', 'example.html']) {
    assert.ok(names.some((n) => n.endsWith('/' + f)), `${f} missing from ${names.slice(0, 5)}`)
  }
})

test('the brand guidelines: print HTML stands alone with fonts embedded, the zip holds the page and its fonts', async () => {
  const pdf = await ask('tok-pro', body({ row: 'slides', format: 'pdf' }))
  assert.equal(pdf.code, 200)
  assert.equal(pdf.body.ok, true)
  assert.match(pdf.body.html, /^<!doctype html>/i)
  assert.match(pdf.body.html, /data:font\/woff2;base64,/)
  assert.ok(!/<script/i.test(pdf.body.html))
  const html = await ask('tok-pro', body({ row: 'slides', format: 'html' }))
  assert.match(html.headers['Content-Disposition'], /-brand-guidelines-04-standards\.zip"$/)
  const names = Object.keys((await JSZip.loadAsync(html.buffer)).files)
  assert.ok(names.some((n) => n.endsWith('/brand-guidelines.html')) && names.some((n) => n.includes('/assets/fonts/')))
})

test('the brand book: print HTML and the site zip, with the kit named from the slug', async () => {
  const pdf = await ask('tok-pro', body({ row: 'book', format: 'pdf' }))
  assert.equal(pdf.code, 200)
  assert.match(pdf.body.html, /^<!doctype html>/i)
  const site = await ask('tok-pro', body({ row: 'book', format: 'html' }))
  assert.match(site.headers['Content-Disposition'], /^attachment; filename="(?!p-)[a-z0-9-]+-brand-book-04-standards\.zip"$/)
  const names = Object.keys((await JSZip.loadAsync(site.buffer)).files)
  assert.ok(names.some((n) => /\/assets\/(?!p-)[a-z0-9-]+-brand-kit\.zip$/.test(n)), names.filter((n) => n.includes('.zip')).join())
})

// A print document is shown in the browser's print window, so it must hold nothing that runs or loads: checks on the strings,
// over every theme and both print rows, with a project name that tries to break out of its text.
test('print HTML, every theme: no script, no handler, no outside link, fonts as data URLs, the CSP meta first in the head', async () => {
  for (const theme of EXPORT_THEMES.map((t) => t.id)) {
    for (const row of ['book', 'slides'].filter((r) => themeHasRow(theme, r))) {
      const res = await ask('tok-pro', body({ theme, row, format: 'pdf', projectName: '"><script>alert(1)</script> <img src=x onerror=alert(2)>' }))
      const label = `${theme} ${row}`
      assert.equal(res.code, 200, label)
      const html = res.body.html
      assert.match(html, /^<!doctype html>/i, label)
      assert.ok(!/<script/i.test(html), `${label}: script`)
      assert.ok(!/\son[a-z]+\s*=/i.test(html), `${label}: inline handler`)
      assert.ok(!/<form/i.test(html), `${label}: form`)
      assert.ok(!/assets\//.test(html), `${label}: reference into assets/`)
      assert.ok(!/@import|<link|<iframe|<object|<embed|<base|<img/i.test(html), `${label}: element or rule that loads`)
      assert.ok(!/(?:src|href|action|poster)\s*=\s*(?!["']?(?:#|data:))/i.test(html), `${label}: link or source that is not a fragment or a data URL`)
      assert.ok(!/url\(\s*(?!["']?(?:#|data:))/i.test(html), `${label}: css url() that is not a fragment or a data URL`)
      assert.match(html, /data:font\/woff2;base64,/, label)
      assert.ok(!/url\([^)]*\.woff2/.test(html), `${label}: font by file name`)
      const head = html.slice(html.indexOf('<head>'))
      assert.ok(head.startsWith(`<head><meta http-equiv="Content-Security-Policy" content="${PRINT_CSP}">`), `${label}: CSP meta first in the head`)
      assert.equal(html.match(/Content-Security-Policy/g).length, 1, label)
    }
  }
  assert.equal(PRINT_CSP, "default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'")
})

test('the book print edition leaves out the downloads section; the site zip keeps it, with its script', async () => {
  const pdf = (await ask('tok-pro', body({ row: 'book', format: 'pdf' }))).body.html
  assert.ok(!/id="downloads"|href="#downloads"/.test(pdf))
  const zip = await JSZip.loadAsync((await ask('tok-pro', body({ row: 'book', format: 'html' }))).buffer)
  const index = await zip.file(/\/index\.html$/)[0].async('string')
  assert.match(index, /id="downloads"/)
  assert.match(index, /<script>/)
})

// The engine's own meta.tier is the engine's old default and nothing reads it: the gate is src/data/exportThemes.js alone.
// The guideline kits are drawn by api/_lib/exportThemes/v2, which lists exactly the table's kit ids.
test('the data table matches the themes: ids and names', async () => {
  const { V2_THEME_IDS } = await import('../../api/_lib/exportThemes/v2/index.js')
  assert.deepEqual(EXPORT_THEMES.filter((t) => t.v2).map((t) => t.id), [...V2_THEME_IDS])
  for (const t of EXPORT_THEMES) {
    if (t.v2) continue
    const meta = (await import(`../../api/_lib/exportThemes/themes/${t.id}/index.js`)).meta
    assert.equal(meta.id, t.id)
    assert.equal(meta.name, t.name)
  }
})

// ── Q147: the print CSP, the document gate and the limiter fail closed ─────
//     Break: take base-uri or form-action out of PRINT_CSP; drop the script or form test from withCsp; drop failOpen: false from the
//     consume call in serveThemeExport; take `|| verdict.degraded` out of the refusal.

// An engine that builds a print book from whatever html it is given, so withCsp sees exactly that document.
const printEngine = (html) => ({
  projectToBrand: () => ({ slug: 'tide' }),
  makeCtx: () => ({}),
  kitFiles: () => ({}),
  bookPrintDoc: () => html,
})
const PRINT_BODY = () => body({ theme: '03-broadsheet', row: 'book', format: 'pdf' })

test('PRINT_CSP names base-uri and form-action as none, beside the rules that were already there', () => {
  assert.match(PRINT_CSP, /(^|; )base-uri 'none'(;|$)/)
  assert.match(PRINT_CSP, /(^|; )form-action 'none'(;|$)/)
  assert.match(PRINT_CSP, /(^|; )default-src 'none'(;|$)/)
  assert.ok(!/script-src/.test(PRINT_CSP), 'no rule that lets a script run')
})

test('withCsp refuses a print document that holds a script or a form, in any case, and serves a clean one', async () => {
  const clean = '<!doctype html><html><head><title>t</title></head><body><p>Hello</p></body></html>'
  const ok = await ask('tok-pro', PRINT_BODY(), { engine: printEngine(clean) })
  assert.equal(ok.code, 200)
  assert.ok(ok.body.html.startsWith(`<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="${PRINT_CSP}">`))
  const bad = {
    'a script': clean.replace('</body>', '<script>1</script></body>'),
    'a script with attributes': clean.replace('</body>', '<SCRIPT type="text/javascript">1</SCRIPT></body>'),
    'a script with a newline after the name': clean.replace('</body>', '<script\nsrc="x"></script></body>'),
    'a self-closed script': clean.replace('</body>', '<script/></body>'),
    'a form': clean.replace('</body>', '<form action="/x"><input></form></body>'),
    'a form in capitals': clean.replace('</body>', '<FORM method="post"></FORM></body>'),
    'a form with a newline after the name': clean.replace('</body>', '<form\naction="/x"></form></body>'),
  }
  for (const [what, html] of Object.entries(bad)) {
    const res = await ask('tok-pro', PRINT_BODY(), { engine: printEngine(html) })
    assert.equal(res.code, 500, what)
    assert.equal(res.body.code, 'build_failed', what)
    assert.equal(res.body.html, undefined, `${what}: no document leaves`)
  }
  // A word that only starts like the tag is not the tag.
  const near = clean.replace('<p>Hello</p>', '<p>a transcript and a formula</p><scripture-note></scripture-note>')
  assert.equal((await ask('tok-pro', PRINT_BODY(), { engine: printEngine(near) })).code, 200)
})

test('the theme export limit is asked for with failOpen: false, keyed on the account', async () => {
  const seen = []
  const consume = async (opts) => { seen.push(opts); return { allowed: true } }
  const res = await ask('tok-pro', body(), { consume, engine: { projectToBrand() { throw new Error('stop here') } } })
  assert.equal(res.code, 500)
  assert.equal(seen.length, 1)
  assert.equal(seen[0].failOpen, false)
  assert.equal(seen[0].bucket, 'export-theme')
  assert.equal(seen[0].key, 'pro-1')
})

test('a limiter that is degraded is a refusal, even when it says allowed', async () => {
  let built = 0
  const engine = { projectToBrand() { built++; throw new Error('stop here') } }
  const res = await ask('tok-pro', body(), { consume: async () => ({ allowed: true, remaining: 30, retryAfter: 0, degraded: true }), engine })
  assert.equal(res.code, 429)
  assert.equal(res.body.code, 'rate_limited')
  assert.equal(res.headers['Retry-After'], '1')
  assert.equal(built, 0, 'nothing was built')
})

test('the real limiter, with its database down, refuses a theme export (429) and does not wave it through', async () => {
  const { consume } = await import('../../api/_lib/rateLimit.js')
  const outage = Object.assign(new Error('db down'), { code: 'unavailable' })
  const db = { collection: () => ({ doc: () => ({}) }), runTransaction: async () => { throw outage } }
  const quiet = console.error
  console.error = () => {}
  let built = 0
  let res
  try {
    res = await ask('tok-pro', body(), { consume: (opts) => consume(db, opts), engine: { projectToBrand() { built++; throw new Error('stop here') } } })
  } finally { console.error = quiet }
  assert.equal(res.code, 429)
  assert.equal(res.body.code, 'rate_limited')
  assert.equal(built, 0)
  // The same outage on a path that did not ask for failure-closed still fails open, so the difference is the flag.
  console.error = () => {}
  try { assert.equal((await consume(db, { bucket: 'b', key: 'k', limit: 1, windowMs: 1000 })).degraded, true) } finally { console.error = quiet }
})

test('a limiter that throws is a bare 500', async () => {
  const quiet = console.error
  console.error = () => {}
  let res
  try { res = await ask('tok-pro', body(), { consume: async () => { throw new Error('x') } }) } finally { console.error = quiet }
  assert.equal(res.code, 500)
  assert.equal(res.body.code, 'build_failed')
})
