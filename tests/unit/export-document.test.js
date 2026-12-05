// The Pro documents are built on the server, and only for a Pro account.
//
// Three things have to hold, and each test below can be made to fail:
//
//  1. THE SERVER REFUSES. Signed-out, invalid-token and Free callers get no
//     document, for every Pro format in the export table, and the generator is
//     never even loaded for them. A forged `isPro` flag, a `plan: 'pro'` field on
//     the user document or in the request body changes nothing.
//  2. THE SERVER SERVES. A Pro account (and a verified admin email) gets the real
//     document, built by the real generator, for every Pro format.
//  3. THE BROWSER CANNOT BUILD THEM. Neither generator is reachable from the
//     app's entry, statically or lazily, so there is nothing in the bundle to call.
//
// To see each fail: delete the `plan.id !== 'pro'` check in
// api/_lib/exportDocument.js (1), add a Pro format to src/config/exportFormats.js
// with no BUILDERS entry (2), or `import('../utils/designSystemBook')` from any file
// the app reaches (3).
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { serveExportDocument, BUILDERS, MAX_DESIGN_CHARS, MAX_COLOURS } from '../../api/_lib/exportDocument.js'
import { proOnlyFormats, EXPORT_FORMATS } from '../../src/config/exportFormats.js'
import {
  requestExportDocument, documentDesign, withPrintBootstrap, reservePrintWindow, showInPrintWindow, releasePrintWindow,
} from '../../src/utils/exportDocument.js'

// The Pro documents the server builds as HTML. The other Pro formats are files: the app-ready bundle
// answers with a zip, the book's page images and the semantic sheet with draw operations, and the
// framework and native code groups with text files. They have their own section below (no template
// and a different body).
const FILE_FORMATS = ['app-bundle', 'book-png', 'tailwind-v3', 'ios-swift', 'semantic-sheet']
const serverPro = () => proOnlyFormats().filter((f) => !FILE_FORMATS.includes(f.id))

const DESIGN = {
  palette: { base: '#1F4B8E', harmony: 'analogous', colors: ['#1F4B8E', '#2E7BB8', '#3FA9A0', '#C7D9E8', '#0D2540'] },
  fonts: { heading: { family: 'Space Grotesk', weight: 700 }, body: { family: 'Inter', weight: 400 } },
  typeScale: { base: 16, ratio: 1.25, lineHeight: 1.55 },
}

const USERS = {
  'pro-1': { subscription: { status: 'active', currentPeriodEnd: Date.now() + 10 * 86_400_000 } },
  'free-1': {},
  'ended-1': { subscription: { status: 'canceled' } },
  // Fields a client might forge on its own document; none of them is a plan.
  'liar-1': { plan: 'pro', isPro: true, subscription: { status: 'canceled' } },
}

function fakeDeps(extra = {}) {
  const calls = { read: [], built: 0 }
  return {
    calls,
    deps: {
      verifyIdToken: async (token) => {
        if (token === 'tok-pro') return { uid: 'pro-1' }
        if (token === 'tok-free') return { uid: 'free-1' }
        if (token === 'tok-ended') return { uid: 'ended-1' }
        if (token === 'tok-liar') return { uid: 'liar-1' }
        if (token === 'tok-admin') return { uid: 'free-1', email: 'admin@example.test', email_verified: true }
        const err = new Error('bad token')
        err.code = 'auth/argument-error'
        throw err
      },
      readUser: async (uid) => { calls.read.push(uid); return USERS[uid] },
      ...extra,
    },
  }
}

function fakeRes() {
  const res = {
    headers: {},
    setHeader(k, v) { res.headers[k] = v },
    status(code) { res.code = code; return res },
    json(body) { res.body = body; return res },
  }
  return res
}

const ask = async (token, body, deps) => {
  const res = fakeRes()
  await serveExportDocument({ headers: token ? { authorization: `Bearer ${token}` } : {}, body }, res, deps)
  return res
}

// A builder table that records whether a generator was ever loaded.
function spyBuilders() {
  const loaded = []
  const table = {}
  for (const f of serverPro()) {
    table[f.id] = async () => { loaded.push(f.id); return () => `<html>${f.id}</html>` }
  }
  return { loaded, table }
}

test('every Pro format has a server builder, and the builders are exactly the Pro formats', () => {
  const pro = [...serverPro().map((f) => f.id), ...FILE_FORMATS].sort()
  assert.ok(pro.length >= 4, 'the export table lost its Pro documents')
  for (const id of FILE_FORMATS) {
    const f = EXPORT_FORMATS.find((x) => x.id === id)
    assert.ok(f && f.live && f.pro, `${id} is no longer a live Pro format, so the server table is stale`)
  }
  assert.deepEqual(Object.keys(BUILDERS).sort(), pro,
    'a Pro format with no server builder cannot be exported, and a builder for a non-Pro format would be dead code')
})

for (const format of serverPro().map((f) => f.id)) {
  test(`${format}: a signed-out caller gets 401 and no document`, async () => {
    const { deps } = fakeDeps()
    const res = await ask(null, { format, design: DESIGN }, deps)
    assert.equal(res.code, 401)
    assert.equal(res.body.html, undefined)
    assert.equal(res.headers['Cache-Control'], 'private, no-store')
  })

  test(`${format}: a bad token gets 401 and no document`, async () => {
    const { deps } = fakeDeps()
    const res = await ask('nope', { format, design: DESIGN }, deps)
    assert.equal(res.code, 401)
    assert.equal(res.body.html, undefined)
  })

  test(`${format}: a Free account gets 403, and the generator is never loaded`, async () => {
    const { loaded, table } = spyBuilders()
    const { deps } = fakeDeps({ builders: table })
    const res = await ask('tok-free', { format, design: DESIGN }, deps)
    assert.equal(res.code, 403)
    assert.equal(res.body.code, 'pro_required')
    assert.equal(res.body.html, undefined, 'a refused request carries no document')
    assert.deepEqual(loaded, [], 'the Pro generator ran for an account that is not Pro')
  })

  test(`${format}: a lapsed account gets 403`, async () => {
    const { deps } = fakeDeps()
    assert.equal((await ask('tok-ended', { format, design: DESIGN }, deps)).code, 403)
  })

  test(`${format}: forged plan fields on the user record or in the body do not open it`, async () => {
    const { deps } = fakeDeps()
    const res = await ask('tok-liar', { format, design: DESIGN, plan: 'pro', isPro: true, grant: true }, deps)
    assert.equal(res.code, 403)
    assert.equal(res.body.html, undefined)
  })

  test(`${format}: a Pro account gets the real document from the real generator`, async () => {
    const { deps } = fakeDeps()
    const res = await ask('tok-pro', { format, projectName: 'Harbour', design: DESIGN }, deps)
    assert.equal(res.code, 200)
    assert.equal(res.body.ok, true)
    assert.equal(res.body.format, format)
    assert.match(res.body.html, /^<!doctype html>/i)
    assert.match(res.body.html, /Harbour/, 'the project name reaches the document')
    assert.match(res.body.html, /#1F4B8E/i, 'the palette reaches the document')
    assert.ok(!/<script/i.test(res.body.html), 'the served document carries no script')
  })
}

test('a verified admin email gets the document; an unverified one does not', async () => {
  // The allowlist is read from ADMIN_EMAILS on every call, so the test sets its own
  // and puts the old value back: the answer no longer depends on the machine's env.
  const before = process.env.ADMIN_EMAILS
  process.env.ADMIN_EMAILS = 'admin@example.test'
  try {
    const { deps } = fakeDeps()
    const verified = await ask('tok-admin', { format: 'book', design: DESIGN }, deps)
    assert.equal(verified.code, 200, 'a verified email on the allowlist is Pro, whatever the account record says')
    assert.equal(verified.body.ok, true)
    assert.equal(verified.headers.Vary, 'Authorization', 'the answer depends on who asked, so a cache must key on the token')

    // The same address, unverified: the allowlist alone is not enough.
    const unverified = fakeDeps({
      verifyIdToken: async () => ({ uid: 'free-1', email: 'admin@example.test', email_verified: false }),
    })
    const refused = await ask('t', { format: 'book', design: DESIGN }, unverified.deps)
    assert.equal(refused.code, 403)
    assert.equal(refused.body.html, undefined)

    // A verified email that is not on the list is just a Free account.
    const stranger = fakeDeps({
      verifyIdToken: async () => ({ uid: 'free-1', email: 'anyone@example.test', email_verified: true }),
    })
    assert.equal((await ask('t', { format: 'book', design: DESIGN }, stranger.deps)).code, 403)
  } finally {
    if (before === undefined) delete process.env.ADMIN_EMAILS
    else process.env.ADMIN_EMAILS = before
  }
})

test('every response carries Vary: Authorization, refusals included', async () => {
  const { deps } = fakeDeps()
  for (const [token, body] of [[null, { format: 'book' }], ['tok-free', { format: 'book' }], ['tok-pro', { format: 'nope' }]]) {
    assert.equal((await ask(token, body, deps)).headers.Vary, 'Authorization')
  }
})

test('only Pro documents are served here: free, unbuilt and made-up ids all get the same 400', async () => {
  const { deps } = fakeDeps()
  const freeIds = EXPORT_FORMATS.filter((f) => f.live && !f.pro).map((f) => f.id)
  for (const format of [...freeIds, 'tailwind', 'nope', '', 7, null, undefined, '__proto__', 'constructor']) {
    const res = await ask('tok-pro', { format, design: DESIGN }, deps)
    assert.equal(res.code, 400, `format ${String(format)} was not refused`)
    assert.equal(res.body.code, 'unknown_format')
  }
})

test('auth is checked before the format, so a stranger cannot probe the table', async () => {
  const { deps } = fakeDeps()
  assert.equal((await ask(null, { format: 'nope' }, deps)).code, 401)
})

test('an auth outage is a 503, not a 401, so a paying user is not sent to buy Pro', async () => {
  const outage = fakeDeps({
    verifyIdToken: async () => { const e = new Error('Error fetching public keys for Google certs'); e.code = 'auth/argument-error'; throw e },
  })
  const res = await ask('tok-pro', { format: 'book', design: DESIGN }, outage.deps)
  assert.equal(res.code, 503)
  assert.equal(res.body.code, 'auth_unavailable')
  const broken = fakeDeps({
    verifyIdToken: async () => { throw new Error('boom') },
    credentialProblem: () => 'missing key',
  })
  assert.equal((await ask('tok-pro', { format: 'book', design: DESIGN }, broken.deps)).code, 500)
})

test('a failed plan lookup is a 500 and no document', async () => {
  const { deps } = fakeDeps({ readUser: async () => { throw new Error('firestore down') } })
  const res = await ask('tok-pro', { format: 'book', design: DESIGN }, deps)
  assert.equal(res.code, 500)
  assert.equal(res.body.html, undefined)
})

test('an oversized design is refused with 413, after the plan check', async () => {
  const { deps } = fakeDeps()
  const huge = { ...DESIGN, logo: { src: 'x'.repeat(MAX_DESIGN_CHARS + 1) } }
  assert.equal((await ask('tok-pro', { format: 'book', design: huge }, deps)).code, 413)
  assert.equal((await ask('tok-free', { format: 'book', design: huge }, deps)).code, 403, 'a Free caller learns nothing about size limits')
})

// A builder table that records the template each build was asked for.
function templateSpy() {
  const loaded = []
  const built = []
  const table = {}
  for (const f of serverPro()) {
    table[f.id] = async () => {
      loaded.push(f.id)
      return (d, o) => { built.push({ format: f.id, template: o.template }); return `<html>${f.id}</html>` }
    }
  }
  return { loaded, built, table }
}

const DEFAULT_TEMPLATES = { book: 'specification', guidelines: 'presentation' }
// Every live id per Pro format (src/config/exportTemplates.js, listed by hand here so a stray live flag is caught).
const LIVE_TEMPLATES = { book: ['specification', 'monograph', 'atlas'], guidelines: ['presentation', 'poster', 'grid'] }

test('a missing, null or empty template is the format\'s default, and the reply says which', async () => {
  assert.deepEqual(Object.keys(DEFAULT_TEMPLATES).sort(), serverPro().map((f) => f.id).sort(), 'a Pro format has no default named here')
  for (const [format, expected] of Object.entries(DEFAULT_TEMPLATES)) {
    for (const body of [{}, { template: undefined }, { template: null }, { template: '' }]) {
      const { built, table } = templateSpy()
      const { deps } = fakeDeps({ builders: table })
      const res = await ask('tok-pro', { format, design: DESIGN, ...body }, deps)
      assert.equal(res.code, 200, `${format} ${JSON.stringify(body)}`)
      assert.equal(res.body.template, expected, `${format}: the reply names the template that was used`)
      assert.deepEqual(built, [{ format, template: expected }], `${format}: the generator is handed the resolved id`)
    }
  }
})

test('a live template id is served and echoed back', async () => {
  for (const [format, id] of Object.entries(DEFAULT_TEMPLATES)) {
    const { built, table } = templateSpy()
    const { deps } = fakeDeps({ builders: table })
    const res = await ask('tok-pro', { format, design: DESIGN, template: id }, deps)
    assert.equal(res.code, 200)
    assert.equal(res.body.template, id)
    assert.equal(built[0].template, id)
  }
})

test('every live template id is served and echoed back, and an id live for the other format is not', async () => {
  for (const [format, ids] of Object.entries(LIVE_TEMPLATES)) {
    for (const id of ids) {
      const { built, table } = templateSpy()
      const { deps } = fakeDeps({ builders: table })
      const res = await ask('tok-pro', { format, design: DESIGN, template: id }, deps)
      assert.equal(res.code, 200, `${format} ${id}`)
      assert.equal(res.body.template, id, `${format} ${id}`)
      assert.deepEqual(built, [{ format, template: id }], `${format} ${id}`)
    }
  }
  const other = { book: 'poster', guidelines: 'atlas' }
  for (const [format, template] of Object.entries(other)) {
    const { deps } = fakeDeps({ builders: templateSpy().table })
    assert.equal((await ask('tok-pro', { format, design: DESIGN, template }, deps)).code, 400, `${format} ${template}`)
  }
})

test('the real generators serve their default template and say so', async () => {
  const { deps } = fakeDeps()
  for (const [format, expected] of Object.entries(DEFAULT_TEMPLATES)) {
    const res = await ask('tok-pro', { format, projectName: 'Harbour', design: DESIGN, template: expected }, deps)
    assert.equal(res.code, 200)
    assert.equal(res.body.template, expected)
    assert.match(res.body.html, /^<!doctype html>/i)
  }
})

test('a template that is not live for the format is a 400 unknown_template and no generator loads', async () => {
  const bad = [
    'nope', 'Specification', ' specification', 'specification ', 'poster', 'presentation', 'studio',
    'grid', 'monograph', 'atlas', 'Poster', 'grid ', ' poster',
    'constructor', '__proto__', 'toString', 'hasOwnProperty',
    { id: 'specification' }, { toString: () => 'specification' }, 7, 0, true, false, ['specification'], [],
  ]
  for (const format of Object.keys(DEFAULT_TEMPLATES)) {
    for (const template of bad) {
      // Each id above is live for the format that owns it, and only that one.
      if (LIVE_TEMPLATES[format].includes(template)) continue
      const { loaded, table } = templateSpy()
      const { deps } = fakeDeps({ builders: table })
      const res = await ask('tok-pro', { format, design: DESIGN, template }, deps)
      const label = `${format} ${JSON.stringify(template)}`
      assert.equal(res.code, 400, label)
      assert.equal(res.body.code, 'unknown_template', label)
      assert.equal(res.body.html, undefined, label)
      assert.deepEqual(loaded, [], `${label}: a generator ran for a template it should have refused`)
    }
  }
})

test('the template is checked after the plan: Free gets 403 and learns nothing, signed-out gets 401', async () => {
  for (const template of ['nope', { a: 1 }, 7, ['book']]) {
    const { loaded, table } = templateSpy()
    const { deps } = fakeDeps({ builders: table })
    const free = await ask('tok-free', { format: 'book', design: DESIGN, template }, deps)
    assert.equal(free.code, 403, JSON.stringify(template))
    assert.equal(free.body.code, 'pro_required')
    assert.equal(free.body.html, undefined)
    const ended = await ask('tok-ended', { format: 'guidelines', design: DESIGN, template }, deps)
    assert.equal(ended.code, 403)
    const out = await ask(null, { format: 'book', design: DESIGN, template }, deps)
    assert.equal(out.code, 401)
    assert.deepEqual(loaded, [], 'no generator is loaded for a caller who is not Pro')
  }
})

test('CONTROL: the same request with a good template is served, so the 400s above are about the template', async () => {
  const { table } = templateSpy()
  const { deps } = fakeDeps({ builders: table })
  assert.equal((await ask('tok-pro', { format: 'book', design: DESIGN, template: 'nope' }, deps)).code, 400)
  assert.equal((await ask('tok-pro', { format: 'book', design: DESIGN, template: 'specification' }, deps)).code, 200)
})

test('more than MAX_COLOURS colours is a 400 too_many_colours, before any generator loads and after the plan check', async () => {
  // MAX_DESIGN_CHARS bounds the request, not the document: 5,000 colours make a 17 MB book.
  assert.equal(MAX_COLOURS, 200)
  const colours = (n) => Array.from({ length: n }, (_, i) => `#${(i + 1).toString(16).padStart(6, '0').toUpperCase()}`)
  const { loaded, table } = spyBuilders()
  const { deps } = fakeDeps({ builders: table })

  const over = { ...DESIGN, palette: { ...DESIGN.palette, colors: colours(MAX_COLOURS + 1) } }
  for (const format of serverPro().map((f) => f.id)) {
    const res = await ask('tok-pro', { format, design: over }, deps)
    assert.equal(res.code, 400, `${format}: ${MAX_COLOURS + 1} colours were not refused`)
    assert.equal(res.body.code, 'too_many_colours')
    assert.equal(res.body.html, undefined)
  }
  assert.deepEqual(loaded, [], 'a generator ran for a palette it should have refused')

  // The same cap on the gradient's stops, which the book also lays out one by one.
  const stops = colours(MAX_COLOURS + 1).map((color, i) => ({ color, position: i }))
  const overStops = { ...DESIGN, gradient: { stops } }
  const res = await ask('tok-pro', { format: 'book', design: overStops }, deps)
  assert.equal(res.code, 400)
  assert.equal(res.body.code, 'too_many_colours')

  // Junk entries count too: padding with non-colours must not dodge the cap.
  const junk = { ...DESIGN, palette: { colors: Array.from({ length: MAX_COLOURS + 1 }, () => 'x') } }
  assert.equal((await ask('tok-pro', { format: 'book', design: junk }, deps)).code, 400)

  // After the plan check, so a Free caller learns nothing about the limit.
  assert.equal((await ask('tok-free', { format: 'book', design: over }, deps)).code, 403)

  // CONTROL: exactly MAX_COLOURS is served, so the 400 above is the cap and not a broken request.
  const exact = { ...DESIGN, palette: { ...DESIGN.palette, colors: colours(MAX_COLOURS) } }
  const fine = await ask('tok-pro', { format: 'book', design: exact }, deps)
  assert.equal(fine.code, 200)
  assert.deepEqual(loaded, ['book'])
})

test('a missing project name falls back, and a long one is cut', async () => {
  const seen = []
  const { deps } = fakeDeps({ builders: { book: async () => (d, o) => { seen.push(o.projectName); return '<html></html>' }, guidelines: async () => () => '<html></html>' } })
  await ask('tok-pro', { format: 'book', design: DESIGN }, deps)
  await ask('tok-pro', { format: 'book', design: DESIGN, projectName: 'n'.repeat(500) }, deps)
  assert.equal(seen[0], 'Design System')
  assert.equal(seen[1].length, 200)
})

test('a generator that throws is a 500 with no partial document', async () => {
  const { deps } = fakeDeps({ builders: { book: async () => () => { throw new Error('bad') }, guidelines: async () => () => '' } })
  const res = await ask('tok-pro', { format: 'book', design: DESIGN }, deps)
  assert.equal(res.code, 500)
  assert.equal(res.body.html, undefined)
})

/* ── 3 · the browser has no generator ─────────────────────────────────────── */

// The generators and the template modules they pick from. A template is the layout of
// the paid document, so one the app can reach would ship it just as the generator would.
const GENERATORS = [
  'src/utils/designSystemBook.js', 'src/utils/brandGuidelines.js',
  // The app bundle and the book's page layout are Pro builders too: the browser gets only the paths list and the painter.
  'src/utils/appBundle.js', 'api/_lib/bookPages.js', 'api/_lib/exportDocument.js',
  'src/utils/exportTemplates/book/index.js', 'src/utils/exportTemplates/book/specification.js',
  'src/utils/exportTemplates/guidelines/index.js', 'src/utils/exportTemplates/guidelines/presentation.js',
  'src/utils/exportTemplates/guidelines/poster.js', 'src/utils/exportTemplates/guidelines/grid.js', 'src/utils/exportTemplates/guidelines/notes.js',
].map((p) => path.resolve(p))

// Every file the app's entry can reach, following static AND dynamic imports.
function reachableFrom(entry) {
  const seen = new Set()
  const stack = [path.resolve(entry)]
  const resolve = (from, spec) => {
    const base = path.resolve(path.dirname(from), spec)
    for (const c of [base, `${base}.js`, `${base}.jsx`, path.join(base, 'index.js'), path.join(base, 'index.jsx')]) {
      if (fs.existsSync(c) && fs.statSync(c).isFile()) return c
    }
    return null
  }
  while (stack.length) {
    const file = stack.pop()
    if (seen.has(file)) continue
    seen.add(file)
    if (!/\.jsx?$/.test(file)) continue
    const src = fs.readFileSync(file, 'utf8')
    for (const m of src.matchAll(/(?:from\s*|import\s*\(\s*|import\s+)['"](\.{1,2}\/[^'"]+)['"]/g)) {
      const hit = resolve(file, m[1])
      if (hit) stack.push(hit)
    }
  }
  return seen
}

test('neither Pro generator is reachable from the app entry, so neither ships to the browser', () => {
  const reach = reachableFrom('src/main.jsx')
  assert.ok(reach.size > 200, `the import walk found only ${reach.size} files, so it has gone blind`)
  assert.ok(reach.has(path.resolve('src/components/export/ExportDialog.jsx')), 'the walk no longer reaches the export dialog')
  assert.ok(reach.has(path.resolve('src/hooks/useExportRunner.js')), 'the walk no longer reaches the export engine')
  for (const g of GENERATORS) {
    assert.ok(fs.existsSync(g), `${g} moved; update this test`)
    assert.ok(!reach.has(g), `${path.basename(g)} is in the client bundle again: anyone can call it and skip the Pro check`)
  }
  // Nothing under api/ is client code at all.
  const apiFiles = [...reach].filter((p) => p.startsWith(path.resolve('api') + path.sep))
  assert.deepEqual(apiFiles, [], 'the app imports server code')
})

test('CONTROL: the walk does find a lazily imported module', () => {
  const reach = reachableFrom('src/main.jsx')
  assert.ok(reach.has(path.resolve('src/utils/styleGuideRaster.js')), 'dynamic imports are not being followed')
})

// The import walk above reads source text, so it cannot see an import written
// another way (import.meta.glob, a computed specifier) or one a build plugin adds.
// The built files are the truth: no shipped script may contain a line only a
// generator's output has. Skips when there is no build, like the other dist tests.
const DIST = path.join(process.cwd(), process.env.DIST_DIR || 'dist')
const builtAssets = path.join(DIST, 'assets')
const noBuild = !fs.existsSync(builtAssets) && 'run a build first (see DIST_DIR)'

// Text that each generator writes into its document and that nothing else in the app has.
const MARKERS = [
  { file: 'src/utils/designSystemBook.js', text: ' | Design System</title>' },
  { file: 'src/utils/exportTemplates/guidelines/presentation.js', text: '<section class="sl sl-cover" style=' },
  { file: 'src/utils/exportTemplates/guidelines/poster.js', text: '<header class="pn-top">' },
  { file: 'src/utils/exportTemplates/guidelines/grid.js', text: '<span class="mh-name">' },
  { file: 'src/utils/exportTemplates/book/specification.js', text: '<span class="cv-mark">Design system</span>' },
  { file: 'src/utils/appBundle.js', text: '# Import into Procreate' },
  { file: 'api/_lib/bookPages.js', text: 'Made with UI L4B · uil4b.com' },
]

test('CONTROL: each bundle marker is really in its generator', () => {
  for (const m of MARKERS) {
    assert.ok(fs.readFileSync(m.file, 'utf8').includes(m.text), `${m.file} no longer contains ${JSON.stringify(m.text)}; pick a new marker`)
  }
})

test('the built bundle carries neither generator, whichever way it was imported', { skip: noBuild }, () => {
  const scripts = fs.readdirSync(builtAssets).filter((f) => /\.(m?js|html)$/.test(f))
  assert.ok(scripts.length > 5, `only ${scripts.length} built scripts found in ${builtAssets}; the scan has gone blind`)
  for (const f of scripts) {
    const code = fs.readFileSync(path.join(builtAssets, f), 'utf8')
    for (const m of MARKERS) {
      assert.ok(!code.includes(m.text), `${f} contains the text of ${m.file}: that generator is in the browser bundle`)
    }
  }
})

/* ── the browser half ─────────────────────────────────────────────────────── */

const sdkFor = (getIdToken) => async () => ({ auth: { currentUser: getIdToken ? { getIdToken } : null } })
const reply = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => body })
const sent = { format: 'book', design: DESIGN, projectName: 'Harbour' }

test('the client sends only the design fields the documents read, with the account token', async () => {
  const seen = []
  const fetchImpl = async (url, init) => { seen.push({ url, init }); return reply(200, { ok: true, format: 'book', html: '<html></html>' }) }
  const out = await requestExportDocument({ ...sent, design: { ...DESIGN, name: 'x', states: { a: 1 } } }, { loadAuth: sdkFor(async () => 'tok'), fetchImpl })
  assert.deepEqual(out, { status: 'ok', html: '<html></html>' })
  assert.equal(seen[0].url, '/api/ai?export=document')
  assert.equal(seen[0].init.headers.Authorization, 'Bearer tok')
  const body = JSON.parse(seen[0].init.body)
  assert.equal(body.format, 'book')
  assert.equal(body.design.states, undefined)
  assert.equal(body.design.name, undefined)
  assert.deepEqual(Object.keys(documentDesign(null)).sort(), ['fonts', 'gradient', 'identity', 'logo', 'palette', 'typeScale'])
})

test('of the identity only the description is sent: trimmed, folded, capped at 280, and absent when blank', () => {
  const long = 'x'.repeat(400)
  assert.deepEqual(documentDesign({ identity: { name: 'Harbour', description: '  A calm\n  harbour.  ', extra: 1 } }).identity, { description: 'A calm harbour.' })
  assert.equal(documentDesign({ identity: { description: long } }).identity.description.length, 280)
  for (const identity of [undefined, null, 'text', { description: '   ' }, { description: 7 }, { name: 'Only a name' }]) {
    assert.equal(documentDesign({ identity }).identity, undefined, JSON.stringify(identity))
  }
})

test('a description sent to the server reaches the Grid cover, escaped, and nothing else of the identity does', async () => {
  const { deps } = fakeDeps()
  const description = 'Calm <b>water</b> & "light"'
  const res = await ask('tok-pro', {
    format: 'guidelines', template: 'grid', projectName: 'Harbour',
    design: { ...DESIGN, identity: { name: 'SECRET-NAME', description, extra: 'SECRET-EXTRA' } },
  }, deps)
  assert.equal(res.code, 200)
  assert.ok(res.body.html.includes('<p class="cv-stand">Calm &lt;b&gt;water&lt;/b&gt; &amp; &quot;light&quot;</p>'), 'the escaped description is the cover standfirst')
  assert.ok(!res.body.html.includes('<b>water</b>'), 'the description is never raw markup')
  assert.ok(!res.body.html.includes('SECRET-'), 'only the description is read from the identity')
  const capped = await ask('tok-pro', { format: 'guidelines', template: 'grid', design: { ...DESIGN, identity: { description: `${'a'.repeat(280)}OVER` } } }, deps)
  assert.ok(capped.body.html.includes(`<p class="cv-stand">${'a'.repeat(280)}</p>`) && !capped.body.html.includes('OVER'), 'capped at 280 on the server too')
  const none = await ask('tok-pro', { format: 'guidelines', template: 'grid', design: DESIGN }, deps)
  assert.ok(!none.body.html.includes('cv-stand">'), 'no description, no standfirst')
})

test('signed out never reaches the network', async () => {
  let hit = false
  const out = await requestExportDocument(sent, { loadAuth: sdkFor(null), fetchImpl: async () => { hit = true } })
  assert.deepEqual(out, { status: 'signed-out' })
  assert.equal(hit, false)
})

test('a 401 retries once on a fresh token, and a second 401 is signed out', async () => {
  const tokens = []
  const getIdToken = async (force) => { const t = force ? 'fresh' : 'cached'; tokens.push(t); return t }
  const answers = [reply(401, {}), reply(200, { ok: true, format: 'book', html: '<p>ok</p>' })]
  const ok = await requestExportDocument(sent, { loadAuth: sdkFor(getIdToken), fetchImpl: async () => answers.shift() })
  assert.equal(ok.status, 'ok')
  assert.deepEqual(tokens, ['cached', 'fresh'])
  const twice = await requestExportDocument(sent, { loadAuth: sdkFor(async () => 't'), fetchImpl: async () => reply(401, {}) })
  assert.deepEqual(twice, { status: 'signed-out' })
})

test('403 is pro-required; 5xx, a network failure and a malformed 200 are errors, never a document', async () => {
  const run = (fetchImpl) => requestExportDocument(sent, { loadAuth: sdkFor(async () => 't'), fetchImpl })
  assert.deepEqual(await run(async () => reply(403, {})), { status: 'pro-required' })
  assert.deepEqual(await run(async () => reply(503, {})), { status: 'error' })
  assert.deepEqual(await run(async () => { throw new Error('offline') }), { status: 'error' })
  assert.deepEqual(await run(async () => reply(200, { ok: true, format: 'guidelines', html: '<p></p>' })), { status: 'error' }, 'a 200 for another format')
  assert.deepEqual(await run(async () => reply(200, { ok: true, format: 'book' })), { status: 'error' }, 'a 200 with no document')
})

test('413 and 400 too_many_colours get their own statuses; any other 400 stays a plain error', async () => {
  const run = (fetchImpl) => requestExportDocument(sent, { loadAuth: sdkFor(async () => 't'), fetchImpl })
  assert.deepEqual(await run(async () => reply(413, { code: 'design_too_large' })), { status: 'too-large' })
  assert.deepEqual(await run(async () => reply(413, null)), { status: 'too-large' }, 'the platform\'s own 413 carries no JSON')
  assert.deepEqual(await run(async () => reply(400, { code: 'too_many_colours' })), { status: 'too-many-colours' })
  assert.deepEqual(await run(async () => reply(400, { code: 'unknown_format' })), { status: 'error' })
  assert.deepEqual(await run(async () => ({ status: 400, ok: false, json: async () => { throw new Error('not json') } })), { status: 'error' })
})

test('the print bootstrap is added to a copy, once, before the closing body tag', () => {
  const html = '<html><body><p>x</p></body></html>'
  const out = withPrintBootstrap(html)
  assert.match(out, /window\.print\(\)/)
  assert.equal(out.match(/<script>/g).length, 1)
  assert.ok(out.indexOf('<script>') < out.indexOf('</body>'))
  assert.ok(!/<script/.test(html), 'the original is untouched')
})

test('the reserved print window: opened, shown into, released', () => {
  const win = { closed: false, location: { href: '' }, close() { this.closed = true } }
  assert.equal(reservePrintWindow(() => win), win)
  assert.equal(reservePrintWindow(() => null), null)
  assert.equal(showInPrintWindow(win, 'blob:x', () => assert.fail('a live reserved window needs no second window')), win)
  assert.equal(win.location.href, 'blob:x')
  releasePrintWindow(win)
  assert.equal(win.closed, true)
  const fresh = { id: 'fresh' }
  assert.equal(showInPrintWindow(win, 'blob:y', () => fresh), fresh, 'a closed reserved window falls back to a fresh one')
  assert.equal(showInPrintWindow(null, 'blob:z', () => null), null, 'both blocked: the caller downloads the file')
})

test('the gradient goes to the server as colours and positions only, without the tool\'s lock flags', () => {
  const sent = documentDesign({
    gradient: {
      stops: [{ color: '#112233', position: 0, lockColour: true, lockPosition: false }, { color: '#445566', position: 100, lockColour: false, lockPosition: true }],
      angle: 90, type: 'Linear',
    },
  }).gradient
  assert.deepEqual(sent, { stops: [{ color: '#112233', position: 0 }, { color: '#445566', position: 100 }], angle: 90, type: 'Linear' })
  assert.equal(documentDesign({}).gradient, undefined, 'no gradient stays no gradient')
})

/* ── the two Pro files: app-bundle (a zip) and book-png (draw operations) ─── */

const METRICS = { fonts: { '400|Inter': { w: { a: 0.5, b: 0.55, ' ': 0.25 }, d: 0.2 }, '700|Space Grotesk': { w: { a: 0.6 } } } }
const DAY = '2026-11-16'

// A table whose builders record the design and options they were given.
function fileSpy() {
  const loaded = []
  const seen = []
  const book = { pages: [{ ops: [] }], fonts: [], paper: '#fff', contents: [], page: { width: 1, height: 1 }, scale: 1 }
  const table = {
    'app-bundle': async () => { loaded.push('app-bundle'); return async (d, o) => { seen.push({ format: 'app-bundle', d, o }); return 'QUJD' } },
    'book-png': async () => { loaded.push('book-png'); return (d, o) => { seen.push({ format: 'book-png', d, o }); return book } },
    'tailwind-v3': async () => { loaded.push('tailwind-v3'); return (d, o) => { seen.push({ format: 'tailwind-v3', d, o }); return { 'tailwind-v3': 'a', scss: 'b' } } },
    'ios-swift': async () => { loaded.push('ios-swift'); return (d, o) => { seen.push({ format: 'ios-swift', d, o }); return { 'ios-swift': 'a', 'android-xml': 'b' } } },
    'semantic-sheet': async () => { loaded.push('semantic-sheet'); return (d, o) => { seen.push({ format: 'semantic-sheet', d, o }); return { ops: [{ op: 'rect' }] } } },
  }
  return { loaded, seen, table }
}

const FILE_EXTRAS = {
  'app-bundle': { date: DAY, name: 'Harbour' },
  'book-png': { metrics: METRICS, missingFonts: [], date: DAY },
  'tailwind-v3': { scope: 'system' },
  'ios-swift': { scope: 'system' },
  'semantic-sheet': {},
}
const fileBody = (format, extra = {}) => ({ format, projectName: 'Harbour', design: DESIGN, ...(FILE_EXTRAS[format] || {}), ...extra })
// One field each format reads and refuses when it is malformed. The semantic sheet reads nothing but the design.
const BAD_FIELD = {
  'app-bundle': { date: 'yesterday' },
  'book-png': { date: 'yesterday' },
  'tailwind-v3': { scope: 'nope' },
  'ios-swift': { scope: 'nope' },
}

for (const format of FILE_FORMATS) {
  test(`${format}: signed-out and bad-token callers get 401 and no file`, async () => {
    const { deps } = fakeDeps()
    for (const token of [null, 'nope']) {
      const res = await ask(token, fileBody(format), deps)
      assert.equal(res.code, 401)
      assert.equal(res.body.zip, undefined)
      assert.equal(res.body.pages, undefined)
      assert.equal(res.body.files, undefined)
      assert.equal(res.body.ops, undefined)
    }
  })

  test(`${format}: a Free, lapsed or forged account gets 403 with no file, and the builder is never loaded`, async () => {
    const { loaded, table } = fileSpy()
    const { deps } = fakeDeps({ builders: table })
    for (const token of ['tok-free', 'tok-ended', 'tok-liar']) {
      const res = await ask(token, { ...fileBody(format), plan: 'pro', isPro: true }, deps)
      assert.equal(res.code, 403, token)
      assert.equal(res.body.code, 'pro_required')
      assert.equal(res.body.zip, undefined, 'a refused request carries no zip')
      assert.equal(res.body.pages, undefined, 'a refused request carries no draw operations')
      assert.equal(res.body.files, undefined, 'a refused request carries no code files')
      assert.equal(res.body.ops, undefined, 'a refused request carries no sheet operations')
      assert.equal(res.body.ok, undefined)
    }
    assert.deepEqual(loaded, [], 'a Pro builder ran for an account that is not Pro')
  })

  if (BAD_FIELD[format]) test(`${format}: a malformed body is refused only after the plan check, so Free learns nothing`, async () => {
    const { loaded, table } = fileSpy()
    const { deps } = fakeDeps({ builders: table })
    const bad = { ...fileBody(format), ...BAD_FIELD[format] }
    assert.equal((await ask('tok-free', bad, deps)).code, 403)
    const res = await ask('tok-pro', bad, deps)
    assert.equal(res.code, 400)
    assert.equal(res.body.code, 'bad_options')
    assert.deepEqual(loaded, [], 'the builder ran for a body it should have refused')
    // CONTROL: the same request with good fields is served.
    assert.equal((await ask('tok-pro', fileBody(format), deps)).code, 200)
  })

  test(`${format}: the shared limits hold (colours, size)`, async () => {
    const { loaded, table } = fileSpy()
    const { deps } = fakeDeps({ builders: table })
    const colours = Array.from({ length: MAX_COLOURS + 1 }, (_, i) => `#${(i + 1).toString(16).padStart(6, '0')}`)
    const over = await ask('tok-pro', fileBody(format, { design: { ...DESIGN, palette: { colors: colours } } }), deps)
    assert.equal(over.code, 400)
    assert.equal(over.body.code, 'too_many_colours')
    const huge = await ask('tok-pro', fileBody(format, { design: { ...DESIGN, logo: { src: 'x'.repeat(MAX_DESIGN_CHARS + 1) } } }), deps)
    assert.equal(huge.code, 413)
    assert.deepEqual(loaded, [])
  })
}

test('an unknown file format and the free formats are still the same 400', async () => {
  const { deps } = fakeDeps()
  for (const format of ['app-bundle-zip', 'book-pdf', 'png', 'book-png ', 'BOOK-PNG', 'tailwind', 'Tailwind-v3', 'semantic-sheet ', 'ios', 'android-xml']) {
    const res = await ask('tok-pro', fileBody(format), deps)
    assert.equal(res.code, 400, format)
    assert.equal(res.body.code, 'unknown_format')
  }
})

test('book-png: malformed metrics are a 400 bad_metrics, never a build', async () => {
  const { loaded, table } = fileSpy()
  const { deps } = fakeDeps({ builders: table })
  const one = (w) => ({ fonts: { '400|Inter': { w } } })
  const bad = [
    'wide', 7, [], { fonts: [] }, { fonts: 'x' }, {},
    { fonts: { Inter: { w: { a: 0.5 } } } },                         // key without a weight
    { fonts: { '400|In<ter>': { w: { a: 0.5 } } } },                 // family outside the safe set
    { fonts: { '400|Inter': { w: [] } } },
    { fonts: { '400|Inter': {} } },
    one({ ab: 0.5 }),                                                // not one character
    one({ a: '0.5' }), one({ a: -1 }), one({ a: 5 }), one({ a: null }),
    { fonts: { '400|Inter': { w: { a: 0.5 }, d: 3 } } },
    { fonts: Object.fromEntries(Array.from({ length: 33 }, (_, i) => [`${(i % 9) + 1}00|F${i}`, { w: { a: 0.5 } }])) },
    one(Object.fromEntries(Array.from({ length: 401 }, (_, i) => [String.fromCodePoint(0x4e00 + i), 0.5]))),
  ]
  for (const metrics of bad) {
    const res = await ask('tok-pro', fileBody('book-png', { metrics }), deps)
    assert.equal(res.code, 400, JSON.stringify(metrics).slice(0, 80))
    assert.equal(res.body.code, 'bad_metrics')
    assert.equal(res.body.pages, undefined)
  }
  // The byte cap: well-formed per face, but enormous in total.
  const chars = (n) => Object.fromEntries(Array.from({ length: n }, (_, j) => [String.fromCodePoint(0x4e00 + j), 0.123456789012345]))
  const wide = { fonts: Object.fromEntries(Array.from({ length: 32 }, (_, i) => [`${(i % 9) + 1}00|Face ${i}`, { w: chars(400) }])) }
  assert.equal((await ask('tok-pro', fileBody('book-png', { metrics: wide }), deps)).code, 400)
  assert.deepEqual(loaded, [])
  // No metrics at all is allowed (the layout estimates), and so is null.
  for (const metrics of [undefined, null]) {
    assert.equal((await ask('tok-pro', fileBody('book-png', { metrics }), deps)).code, 200)
  }
  // missingFonts must be a short array of short strings.
  for (const missingFonts of ['Inter', [1], Array.from({ length: 17 }, () => 'a'), ['x'.repeat(81)]]) {
    assert.equal((await ask('tok-pro', fileBody('book-png', { missingFonts }), deps)).code, 400)
  }
})

test('book-png: a Pro account gets plain-JSON draw operations from the real layout, deterministically', async () => {
  const { deps } = fakeDeps()
  const res = await ask('tok-pro', fileBody('book-png'), deps)
  assert.equal(res.code, 200)
  assert.equal(res.body.ok, true)
  assert.equal(res.body.format, 'book-png')
  assert.equal(res.body.html, undefined)
  assert.deepEqual(res.body.page, { width: 724, height: 1024 })
  assert.equal(res.body.scale, 2)
  assert.ok(res.body.pages.length >= 5, 'a book has a cover and more')
  for (const p of res.body.pages) assert.ok(Array.isArray(p.ops) && p.ops.length > 0, 'a page without operations')
  assert.deepEqual(JSON.parse(JSON.stringify(res.body)), res.body, 'the answer is plain JSON data')
  assert.match(JSON.stringify(res.body.pages), /Harbour/, 'the project name reaches the pages')
  assert.match(JSON.stringify(res.body.pages), /#1F4B8E/i, 'the palette reaches the pages')

  const again = await ask('tok-pro', fileBody('book-png'), deps)
  assert.deepEqual(again.body, res.body, 'the same request lays out the same pages')

  // The metrics are used: very wide letters wrap the text differently.
  const wide = { fonts: { '400|Inter': { w: Object.fromEntries([...'abcdefghijklmnopqrstuvwxyz '].map((c) => [c, 1.2])) } } }
  const other = await ask('tok-pro', fileBody('book-png', { metrics: wide }), deps)
  assert.equal(other.code, 200)
  assert.notEqual(JSON.stringify(other.body.pages), JSON.stringify(res.body.pages), 'the table was ignored')
})

test('book-png: the watermark is only drawn when the caller asks', async () => {
  const { deps } = fakeDeps()
  const plain = JSON.stringify((await ask('tok-pro', fileBody('book-png'), deps)).body.pages)
  const marked = JSON.stringify((await ask('tok-pro', fileBody('book-png', { watermark: true }), deps)).body.pages)
  assert.notEqual(plain, marked)
})

test('app-bundle: a Pro account gets a base64 zip of the real bundle, named by the date and project sent', async () => {
  const { deps } = fakeDeps()
  const res = await ask('tok-pro', fileBody('app-bundle'), deps)
  assert.equal(res.code, 200)
  assert.equal(res.body.ok, true)
  assert.equal(res.body.format, 'app-bundle')
  assert.equal(res.body.html, undefined)
  assert.match(res.body.zip, /^[A-Za-z0-9+/]+=*$/)
  const { default: JSZip } = await import('jszip')
  const zip = await JSZip.loadAsync(res.body.zip, { base64: true })
  const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir).sort()
  const { appBundlePaths } = await import('../../src/utils/appBundlePaths.js')
  assert.deepEqual(names, appBundlePaths('Harbour', { date: DAY }).sort(), 'the zip holds exactly the paths the free preview shows')
  const readme = await zip.file(names.find((n) => n.endsWith('/README.md'))).async('string')
  assert.match(readme, /Harbour/)
  assert.match(readme, /2026-11-16/)
  assert.match(readme, /#1F4B8E/i, 'the palette reaches the bundle')
  // The binary swatch files survive the base64 round trip.
  const ase = await zip.file(names.find((n) => n.endsWith('.ase'))).async('uint8array')
  assert.equal(String.fromCharCode(...ase.slice(0, 4)), 'ASEF')
})

test('app-bundle: tints and states are cleaned before the builder sees them', async () => {
  const { seen, table } = fileSpy()
  const { deps } = fakeDeps({ builders: table })
  const design = {
    ...DESIGN,
    tints: { lumBias: 0.4, satDecay: 'lots', oled: 'yes', extra: 1 },
    states: { success: 2, warning: { custom: 40 }, error: { custom: Infinity }, info: 'x', infoHue: 'green', other: 3 },
  }
  assert.equal((await ask('tok-pro', fileBody('app-bundle', { design }), deps)).code, 200)
  const got = seen.at(-1)
  assert.deepEqual(got.d.tints, { lumBias: 0.4, satDecay: undefined, oled: undefined })
  assert.deepEqual(got.d.states, { infoHue: 'blue', success: 2, warning: { custom: 40 } })
  assert.equal(got.o.type, 'base64')
  assert.equal(got.o.date, DAY)
  assert.equal(got.o.name, 'Harbour')

  // A garbage name is a 400; a long one is cut.
  assert.equal((await ask('tok-pro', fileBody('app-bundle', { name: { a: 1 } }), deps)).code, 400)
  await ask('tok-pro', fileBody('app-bundle', { name: 'n'.repeat(500) }), deps)
  assert.equal(seen.at(-1).o.name.length, 200)
})

test('the file formats ignore a template, and the reply carries none', async () => {
  const { deps } = fakeDeps()
  for (const format of FILE_FORMATS) {
    const res = await ask('tok-pro', fileBody(format, { template: 'nope' }), deps)
    assert.equal(res.code, 200, format)
    assert.equal(res.body.template, undefined, format)
  }
})

test('tailwind-v3 and ios-swift: a Pro account gets every file of the group from the real generator, for either scope', async () => {
  const { deps } = fakeDeps()
  const groups = { 'tailwind-v3': ['tailwind-v3', 'scss', 'tokens-studio'], 'ios-swift': ['ios-swift', 'android-xml', 'android-compose'] }
  for (const [format, ids] of Object.entries(groups)) {
    const res = await ask('tok-pro', fileBody(format), deps)
    assert.equal(res.code, 200, format)
    assert.equal(res.body.ok, true)
    assert.equal(res.body.format, format)
    assert.equal(res.body.html, undefined)
    assert.deepEqual(Object.keys(res.body.files).sort(), [...ids].sort(), `${format}: one file per format id of the group`)
    for (const [id, text] of Object.entries(res.body.files)) assert.ok(typeof text === 'string' && text.length > 0, `${format}/${id} is empty`)
    assert.match(Object.values(res.body.files).join('\n'), /1F4B8E/i, `${format}: the palette reaches the files`)
    assert.deepEqual(JSON.parse(JSON.stringify(res.body)), res.body, 'the answer is plain JSON data')
    const semantic = await ask('tok-pro', fileBody(format, { scope: 'semantic' }), deps)
    assert.equal(semantic.code, 200, `${format} semantic scope`)
    assert.deepEqual(Object.keys(semantic.body.files).sort(), [...ids].sort())
  }
})

test('tailwind-v3 and ios-swift: the scope is passed to the builder, defaults to system, and anything else is a 400 after the plan check', async () => {
  for (const format of ['tailwind-v3', 'ios-swift']) {
    const { seen, loaded, table } = fileSpy()
    const { deps } = fakeDeps({ builders: table })
    assert.equal((await ask('tok-pro', fileBody(format, { scope: undefined }), deps)).code, 200)
    assert.equal(seen.at(-1).o.scope, 'system', `${format}: no scope is the whole system`)
    assert.equal((await ask('tok-pro', fileBody(format, { scope: 'semantic' }), deps)).code, 200)
    assert.equal(seen.at(-1).o.scope, 'semantic')
    const before = seen.length
    for (const scope of ['', 'all', 'System', null, 7, ['semantic'], { a: 1 }]) {
      const res = await ask('tok-pro', fileBody(format, { scope }), deps)
      assert.equal(res.code, 400, `${format} ${JSON.stringify(scope)}`)
      assert.equal(res.body.code, 'bad_options')
    }
    assert.equal(seen.length, before, 'a builder ran for a scope it should have refused')
    assert.equal(loaded.length, 2)
  }
})

test('semantic-sheet: a Pro account gets plain-JSON draw operations from the real layout, and the project name reaches them', async () => {
  const { deps } = fakeDeps()
  const res = await ask('tok-pro', fileBody('semantic-sheet'), deps)
  assert.equal(res.code, 200)
  assert.equal(res.body.ok, true)
  assert.equal(res.body.format, 'semantic-sheet')
  assert.equal(res.body.html, undefined)
  assert.ok(Array.isArray(res.body.ops) && res.body.ops.length > 20, 'a sheet is many operations')
  assert.deepEqual(JSON.parse(JSON.stringify(res.body)), res.body, 'the answer is plain JSON data')
  assert.match(JSON.stringify(res.body.ops), /Harbour/)
  // It reads nothing from the body but the design and the name, so a stray field is no reason to refuse.
  assert.equal((await ask('tok-pro', fileBody('semantic-sheet', { date: 'yesterday', scope: 'nope' }), deps)).code, 200)
  const other = await ask('tok-pro', fileBody('semantic-sheet', { projectName: 'Quarry' }), deps)
  assert.match(JSON.stringify(other.body.ops), /Quarry/)
  assert.doesNotMatch(JSON.stringify(other.body.ops), /Harbour/)
})

test('semantic-sheet: the tint and state settings are cleaned before the builder sees them, like the bundle\'s', async () => {
  const { seen, table } = fileSpy()
  const { deps } = fakeDeps({ builders: table })
  const design = { ...DESIGN, tints: { lumBias: 0.4, satDecay: 'lots', oled: 'yes' }, states: { success: 2, infoHue: 'green', other: 3 } }
  assert.equal((await ask('tok-pro', fileBody('semantic-sheet', { design }), deps)).code, 200)
  assert.deepEqual(seen.at(-1).d.tints, { lumBias: 0.4, satDecay: undefined, oled: undefined })
  assert.deepEqual(seen.at(-1).d.states, { infoHue: 'blue', success: 2 })
})

test('the project name reaches the file builders with control characters turned to spaces, and a name of nothing else falls back', async () => {
  const [FF, LS, NUL] = [12, 8232, 0].map((c) => String.fromCharCode(c))
  const { seen, table } = fileSpy()
  const { deps } = fakeDeps({ builders: table })
  for (const format of ['tailwind-v3', 'ios-swift', 'semantic-sheet']) {
    await ask('tok-pro', fileBody(format, { projectName: `Har${FF}bour${LS}${NUL}x` }), deps)
    assert.equal(seen.at(-1).o.projectName, 'Har bour x', `${format}: a control character reached the builder`)
    await ask('tok-pro', fileBody(format, { projectName: `${FF}${LS}${FF}` }), deps)
    assert.equal(seen.at(-1).o.projectName, 'Design System', `${format}: a name of control characters alone falls back`)
    await ask('tok-pro', fileBody(format, { projectName: 'Harbour' }), deps)
    assert.equal(seen.at(-1).o.projectName, 'Harbour', `${format}: an ordinary name is untouched`)
  }
})

test('a file builder that throws or returns nothing is a 500 with no file', async () => {
  for (const [format, build] of [
    ['app-bundle', async () => { throw new Error('x') }], ['app-bundle', async () => ''], ['book-png', () => ({ pages: [] })],
    ['tailwind-v3', () => { throw new Error('x') }], ['tailwind-v3', () => ({})], ['tailwind-v3', () => ({ a: '' })], ['ios-swift', () => ({ a: 7 })], ['ios-swift', () => null],
    ['semantic-sheet', () => ({ ops: [] })], ['semantic-sheet', () => ({})], ['semantic-sheet', () => { throw new Error('x') }],
  ]) {
    const { deps } = fakeDeps({ builders: { [format]: async () => build } })
    const res = await ask('tok-pro', fileBody(format), deps)
    assert.equal(res.code, 500, format)
    assert.equal(res.body.code, 'build_failed')
    assert.equal(res.body.zip, undefined)
    assert.equal(res.body.files, undefined)
    assert.equal(res.body.ops, undefined)
  }
})

/* ── the browser half of the files ────────────────────────────────────────── */

test('requestExportFile: sends the extras and the token, and reads an ok answer for each format', async () => {
  const { requestExportFile, fileDesign } = await import('../../src/utils/exportFiles.js')
  const calls = []
  const bundleAnswer = { ok: true, format: 'app-bundle', zip: 'QUJD' }
  const bookAnswer = { ok: true, format: 'book-png', pages: [{ ops: [] }], fonts: [], paper: '#fff', contents: [], page: { width: 1, height: 1 }, scale: 2 }
  const fetchImpl = async (url, init) => { calls.push({ url, init }); return reply(200, calls.length === 1 ? bundleAnswer : bookAnswer) }
  const loadAuth = sdkFor(async () => 'tok')
  const bundle = await requestExportFile({ format: 'app-bundle', design: { ...DESIGN, tints: { oled: true }, states: { success: 1 } }, projectName: 'Harbour', extra: { date: DAY, name: 'Harbour' } }, { loadAuth, fetchImpl })
  assert.deepEqual(bundle, { status: 'ok', zip: 'QUJD' })
  const sentBody = JSON.parse(calls[0].init.body)
  assert.equal(calls[0].url, '/api/ai?export=document')
  assert.equal(calls[0].init.headers.Authorization, 'Bearer tok')
  assert.equal(sentBody.date, DAY)
  assert.deepEqual(sentBody.design.tints, { oled: true })
  assert.deepEqual(sentBody.design.states, { success: 1 })
  const book = await requestExportFile({ format: 'book-png', design: DESIGN, projectName: 'Harbour', extra: { metrics: METRICS } }, { loadAuth, fetchImpl })
  assert.equal(book.status, 'ok')
  assert.equal(book.book.pages.length, 1)
  assert.equal(book.book.scale, 2)
  assert.deepEqual(JSON.parse(calls[1].init.body).metrics, METRICS)
  // Tints and states go with the app bundle, the code files and the semantic sheet, not the book.
  assert.equal('tints' in fileDesign({ ...DESIGN, tints: {} }, 'book-png'), false)
  for (const format of ['app-bundle', 'tailwind-v3', 'ios-swift', 'semantic-sheet']) {
    assert.deepEqual(fileDesign({ ...DESIGN, tints: { oled: true }, states: { success: 1 } }, format).tints, { oled: true }, format)
    assert.deepEqual(fileDesign({ ...DESIGN, tints: { oled: true }, states: { success: 1 } }, format).states, { success: 1 }, format)
  }
})

test('requestExportFile: files and ops are read for the code groups and the sheet, and only when the 200 is for that format', async () => {
  const { requestExportFile } = await import('../../src/utils/exportFiles.js')
  const run = (format, body, extra) => requestExportFile({ format, design: DESIGN, projectName: 'x', extra }, { loadAuth: sdkFor(async () => 'tok'), fetchImpl: async () => reply(200, body) })
  const files = { 'tailwind-v3': 'module.exports = {}', scss: '$a: #fff;' }
  assert.deepEqual(await run('tailwind-v3', { ok: true, format: 'tailwind-v3', files }), { status: 'ok', files })
  assert.deepEqual(await run('ios-swift', { ok: true, format: 'ios-swift', files: { 'ios-swift': 'import SwiftUI' } }), { status: 'ok', files: { 'ios-swift': 'import SwiftUI' } })
  const ops = [{ op: 'rect' }]
  assert.deepEqual(await run('semantic-sheet', { ok: true, format: 'semantic-sheet', ops }), { status: 'ok', ops })

  // Never a file: wrong format, not ok, missing, empty, or the wrong shape.
  const error = { status: 'error' }
  assert.deepEqual(await run('tailwind-v3', { ok: true, format: 'ios-swift', files }), error, 'a 200 for the other code group')
  assert.deepEqual(await run('tailwind-v3', { ok: false, format: 'tailwind-v3', files }), error)
  assert.deepEqual(await run('tailwind-v3', { ok: true, format: 'tailwind-v3' }), error)
  assert.deepEqual(await run('tailwind-v3', { ok: true, format: 'tailwind-v3', files: {} }), error)
  assert.deepEqual(await run('tailwind-v3', { ok: true, format: 'tailwind-v3', files: { a: '' } }), error, 'an empty file')
  assert.deepEqual(await run('tailwind-v3', { ok: true, format: 'tailwind-v3', files: { a: 7 } }), error, 'a file that is not text')
  assert.deepEqual(await run('ios-swift', { ok: true, format: 'ios-swift', files: ['a'] }), error, 'an array is not a file map')
  assert.deepEqual(await run('ios-swift', { ok: true, format: 'ios-swift', files: 'text' }), error)
  assert.deepEqual(await run('semantic-sheet', { ok: true, format: 'semantic-sheet', ops: [] }), error, 'a sheet with nothing on it')
  assert.deepEqual(await run('semantic-sheet', { ok: true, format: 'semantic-sheet', ops: 'x' }), error)
  assert.deepEqual(await run('semantic-sheet', { ok: true, format: 'semantic-sheet' }), error)
  assert.deepEqual(await run('semantic-sheet', { ok: true, format: 'book-png', ops }), error, 'a 200 for another format')

  // The scope the caller picks goes to the server as a body field.
  let sent
  await requestExportFile({ format: 'tailwind-v3', design: DESIGN, projectName: 'x', extra: { scope: 'semantic' } }, {
    loadAuth: sdkFor(async () => 'tok'), fetchImpl: async (u, init) => { sent = JSON.parse(init.body); return reply(200, { ok: true, format: 'tailwind-v3', files }) },
  })
  assert.equal(sent.scope, 'semantic')
  assert.equal(sent.format, 'tailwind-v3')
})

test('requestExportFile: the same statuses as the documents, and a wrong-shaped 200 is never a file', async () => {
  const { requestExportFile, fileRefusal, zipBlob } = await import('../../src/utils/exportFiles.js')
  const run = (format, fetchImpl, token = async () => 'tok') => requestExportFile({ format, design: DESIGN, projectName: 'x' }, { loadAuth: sdkFor(token), fetchImpl })
  const answer = (status, body) => async () => reply(status, body)
  assert.equal((await requestExportFile({ format: 'book-png', design: DESIGN }, { loadAuth: sdkFor(null) })).status, 'signed-out')
  assert.equal((await run('book-png', answer(403, {}))).status, 'pro-required')
  assert.equal((await run('book-png', answer(413, {}))).status, 'too-large')
  assert.equal((await run('book-png', answer(400, { code: 'too_many_colours' }))).status, 'too-many-colours')
  assert.equal((await run('book-png', answer(400, { code: 'bad_metrics' }))).status, 'error')
  assert.equal((await run('app-bundle', answer(500, {}))).status, 'error')
  assert.equal((await run('app-bundle', async () => { throw new Error('offline') })).status, 'error')
  assert.equal((await run('app-bundle', answer(200, { ok: true, format: 'book-png', zip: 'QUJD' }))).status, 'error', 'a 200 for another format')
  assert.equal((await run('app-bundle', answer(200, { ok: true, format: 'app-bundle' }))).status, 'error')
  assert.equal((await run('book-png', answer(200, { ok: true, format: 'book-png', pages: [] }))).status, 'error')
  // A 401 retries once on a fresh token.
  let n = 0
  const seq = async () => reply(++n === 1 ? 401 : 200, { ok: true, format: 'app-bundle', zip: 'QUJD' })
  assert.equal((await run('app-bundle', seq)).status, 'ok')
  assert.equal((await run('app-bundle', answer(401, {}))).status, 'signed-out')

  assert.equal(fileRefusal({ status: 'ok' }, 'book'), null)
  assert.match(fileRefusal({ status: 'pro-required' }, 'book'), /Pro plan.*book/)
  assert.match(fileRefusal({ status: 'signed-out' }, 'app bundle'), /signed out.*app bundle/)
  assert.match(fileRefusal({ status: 'too-large' }, 'book'), /too large/)
  assert.match(fileRefusal({ status: 'too-many-colours' }, 'book'), /200 max/)
  assert.match(fileRefusal({ status: 'error' }, 'book'), /connection/)

  // zipBlob returns the bytes that were encoded.
  const blob = zipBlob(Buffer.from([80, 75, 3, 4, 255]).toString('base64'))
  assert.equal(blob.type, 'application/zip')
  assert.deepEqual([...new Uint8Array(await blob.arrayBuffer())], [80, 75, 3, 4, 255])
})
