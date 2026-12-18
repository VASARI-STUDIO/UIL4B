import test from 'node:test'
import assert from 'node:assert/strict'
import { serveExportDocument } from '../../api/_lib/exportDocument.js'
import { serveExportPreview } from '../../api/_lib/exportPreview.js'
import { requestExportDocument, documentDesign, withPrintBootstrap, reservePrintWindow, showInPrintWindow, releasePrintWindow } from '../../src/utils/exportDocument.js'
const DESIGN = {
  palette: { base: '#1F4B8E', harmony: 'analogous', colors: ['#1F4B8E', '#2E7BB8', '#3FA9A0', '#C7D9E8', '#0D2540'] },
  fonts: { heading: { family: 'Space Grotesk', weight: 700 }, body: { family: 'Inter', weight: 400 } },
  typeScale: { base: 16, ratio: 1.25, lineHeight: 1.55 },
}

const sdkFor = (getIdToken) => async () => ({ auth: { currentUser: getIdToken ? { getIdToken } : null } })
const reply = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => body })
const sent = { format: 'guidelines', design: DESIGN, projectName: 'Harbour' }

test('the client sends only the design fields the documents read, with the account token', async () => {
  const seen = []
  const fetchImpl = async (url, init) => { seen.push({ url, init }); return reply(200, { ok: true, format: 'guidelines', html: '<html></html>' }) }
  const out = await requestExportDocument({ ...sent, design: { ...DESIGN, name: 'x', states: { success: 2 }, tints: { scale: ['#FAF0FF'], lumBias: 1 } } }, { loadAuth: sdkFor(async () => 'tok'), fetchImpl })
  assert.deepEqual(out, { status: 'ok', html: '<html></html>' })
  assert.equal(seen[0].url, '/api/ai?export=document')
  assert.equal(seen[0].init.headers.Authorization, 'Bearer tok')
  const body = JSON.parse(seen[0].init.body)
  assert.equal(body.format, 'guidelines')
  assert.equal(body.design.states, undefined, 'the whole-kit request carries no status roles')
  assert.equal(body.design.tints, undefined, 'the whole-kit request carries no tints')
  const withTool = documentDesign({ ...DESIGN, states: { success: 2 }, tints: { scale: ['#FAF0FF'], lumBias: 1 } }, { withTool: true })
  assert.deepEqual(withTool.states, { success: 2 }, 'the kit-page request sends the chosen status roles')
  assert.deepEqual(withTool.tints, { scale: ['#FAF0FF'] }, 'and only the scale of the tints')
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

test('signed out never reaches the network', async () => {
  let hit = false
  const out = await requestExportDocument(sent, { loadAuth: sdkFor(null), fetchImpl: async () => { hit = true } })
  assert.deepEqual(out, { status: 'signed-out' })
  assert.equal(hit, false)
})

test('a 401 retries once on a fresh token, and a second 401 is signed out', async () => {
  const tokens = []
  const getIdToken = async (force) => { const t = force ? 'fresh' : 'cached'; tokens.push(t); return t }
  const answers = [reply(401, {}), reply(200, { ok: true, format: 'guidelines', html: '<p>ok</p>' })]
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
  assert.deepEqual(await run(async () => reply(200, { ok: true, format: 'book', html: '<p></p>' })), { status: 'error' }, 'a 200 for another format')
  assert.deepEqual(await run(async () => reply(200, { ok: true, format: 'guidelines' })), { status: 'error' }, 'a 200 with no document')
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


const response = () => ({ headers: {}, setHeader(k,v) { this.headers[k]=v }, status(n) { this.code=n; return this }, json(body) { this.body=body; return this } })
test('retired document formats return a clean 400 before reading the account plan', async () => {
  for (const format of ['book', 'book-png', 'book-html', 'app-bundle', 'semantic-sheet', 'tailwind-v3', 'ios-swift', 'guidelines', 'not-a-format', '__proto__']) {
    const res = response()
    await serveExportDocument({ headers: { authorization: 'Bearer token' }, body: { format } }, res, {
      verifyIdToken: async () => ({ uid: 'person' }),
      readUser: async () => { throw new Error('must not read the plan for an unknown format') },
    })
    assert.equal(res.code, 400, format)
    assert.equal(res.body.code, 'unknown_format', format)
    assert.equal(res.headers['Cache-Control'], 'private, no-store')
  }
})
test('the retired raster preview endpoint returns a clean 400 for old and unknown requests', async () => {
  for (const query of [{}, { theme: '01-presentation', row: 'book', n: '1' }, { theme: '45-uil4b', row: 'slides', n: '1' }]) {
    const res = response()
    await serveExportPreview({ query }, res)
    assert.equal(res.code, 400)
    assert.equal(res.body.code, 'unknown_format')
  }
})
