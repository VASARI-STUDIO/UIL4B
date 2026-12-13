// POST /api/ai?export=glyph is the only way a PNG of an icon, or an emoji art file,
// is produced for the browser, and it is Pro only. serveGlyphExport is the whole
// decision with the token check, the user document and the upstream injected, so
// every refusal runs here without Firebase or the network.
//
// The rule under test: a caller who is not a verified Pro account gets a status and
// an error code, the upstream is NEVER asked, and a Pro claim in the request is
// ignored because the plan is read from the user document.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { serveGlyphExport, sizeRoot, MAX_SVG_CHARS } from '../../api/_lib/library/glyphExport.js'
import { stripJs } from '../helpers/strip-comments.js'

// What a PNG file says about itself: the 8-byte signature, then IHDR's width and height.
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
function pngInfo(base64) {
  const bytes = Buffer.from(base64, 'base64')
  return { signature: bytes.subarray(0, 8), width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}

function fakeRes() {
  const res = {
    statusCode: null, body: null, headers: {},
    setHeader(name, value) { res.headers[name] = value },
    status(code) { res.statusCode = code; return res },
    json(body) { res.body = body; return res },
  }
  return res
}

const post = (body, authorization = 'Bearer good-token', method = 'POST') => ({
  method,
  headers: authorization === null ? {} : { authorization },
  query: { export: 'glyph' },
  body,
})

const verifyAs = (decoded) => async (token) => {
  assert.equal(token, 'good-token')
  return decoded
}
const userDocs = (docs) => async (uid) => docs[uid]

const FREE_USER = { uid: 'free-1', email: 'free@example.com', email_verified: true }
const PRO_USER = { uid: 'pro-1', email: 'pro@example.com', email_verified: true }
const LIAR = { uid: 'liar-1', email: 'liar@example.com', email_verified: true }
const docs = {
  'free-1': {},
  'pro-1': { lifetimeEntitlement: { active: true } },
  // Fields a client could write must never grant Pro.
  'liar-1': { plan: 'pro', isPro: true, subscription: { status: 'canceled' } },
}

const ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#111111" stroke-width="2"><path d="M5 12h14"/></svg>'

function upstream(body = { prefix: 'noto', icons: { 'waving-hand': { body: '<path d="M1 1h2"/>' } }, width: 128, height: 128 }) {
  const calls = []
  const fetchImpl = async (url) => {
    calls.push(url)
    return { ok: true, status: 200, json: async () => body }
  }
  return { calls, fetchImpl }
}
const NEVER = () => assert.fail('the upstream must not be asked for a caller who has not passed the Pro check')

const BODIES = [
  { kind: 'icon-png', svg: ICON, px: 96 },
  { kind: 'emoji', prefix: 'noto', name: 'waving-hand', format: 'svg' },
  { kind: 'emoji', prefix: 'noto', name: 'waving-hand', format: 'png', px: 256 },
]

test('signed out is 401 for every kind, and nothing is verified, read or fetched', async () => {
  for (const body of BODIES) {
    const res = fakeRes()
    await serveGlyphExport(post(body, null), res, {
      verifyIdToken: async () => assert.fail('no token, so nothing to verify'),
      readUser: async () => assert.fail('no token, so no user read'),
      fetchImpl: NEVER,
    })
    assert.equal(res.statusCode, 401, body.kind)
    assert.equal(res.body.svg, undefined)
    assert.equal(res.headers['Cache-Control'], 'private, no-store')
  }
})

test('a token that fails verification is 401 and never Pro', async () => {
  const res = fakeRes()
  await serveGlyphExport(post(BODIES[0]), res, {
    verifyIdToken: async () => { throw new Error('auth/id-token-expired') },
    readUser: async () => assert.fail('an unverified caller must not reach the user read'),
    fetchImpl: NEVER,
  })
  assert.equal(res.statusCode, 401)
})

test('a Free account is 403 for every kind, with no markup and no upstream request', async () => {
  for (const body of BODIES) {
    const res = fakeRes()
    await serveGlyphExport(post(body), res, { verifyIdToken: verifyAs(FREE_USER), readUser: userDocs(docs), fetchImpl: NEVER })
    assert.equal(res.statusCode, 403, body.kind)
    assert.equal(res.body.svg, undefined)
    assert.equal(res.headers.Vary, 'Authorization')
  }
})

test('a forged Pro flag in the request, the body or the headers changes nothing', async () => {
  for (const body of BODIES) {
    const res = fakeRes()
    const req = post({ ...body, isPro: true, plan: 'pro', pro: true, tier: 'paid' })
    req.headers['x-plan'] = 'pro'
    req.query = { export: 'glyph', isPro: 'true', plan: 'pro' }
    await serveGlyphExport(req, res, { verifyIdToken: verifyAs(FREE_USER), readUser: userDocs(docs), fetchImpl: NEVER })
    assert.equal(res.statusCode, 403, body.kind)
  }
})

test('plan fields written to the user document do not grant Pro', async () => {
  const res = fakeRes()
  await serveGlyphExport(post(BODIES[0]), res, { verifyIdToken: verifyAs(LIAR), readUser: userDocs(docs), fetchImpl: NEVER })
  assert.equal(res.statusCode, 403)
})

test('an account whose plan cannot be read is refused, not let through', async () => {
  const res = fakeRes()
  await serveGlyphExport(post(BODIES[0]), res, {
    verifyIdToken: verifyAs(PRO_USER),
    readUser: async () => { throw new Error('firestore down') },
    fetchImpl: NEVER,
  })
  assert.equal(res.statusCode, 500)
  assert.equal(res.body.svg, undefined)
})

test('a Pro account gets a real PNG of the icon at the size asked, drawn on the server', async () => {
  const res = fakeRes()
  await serveGlyphExport(post({ kind: 'icon-png', svg: ICON, px: 96 }), res, { verifyIdToken: verifyAs(PRO_USER), readUser: userDocs(docs), fetchImpl: NEVER })
  assert.equal(res.statusCode, 200)
  assert.equal(res.body.svg, undefined, 'the browser is not handed markup to draw')
  const png = pngInfo(res.body.png)
  assert.deepEqual(png.signature, PNG_SIGNATURE)
  assert.deepEqual([png.width, png.height], [96, 96])
  assert.deepEqual([res.body.px, res.body.width, res.body.height], [96, 96, 96])
})

test('the PNG keeps a non-square icon in proportion, and refuses one that would draw past the size cap', async () => {
  const wide = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 20"><path d="M2 10h36" stroke="#111111" stroke-width="2"/></svg>'
  let res = fakeRes()
  await serveGlyphExport(post({ kind: 'icon-png', svg: wide, px: 80 }), res, { verifyIdToken: verifyAs(PRO_USER), readUser: userDocs(docs), fetchImpl: NEVER })
  assert.equal(res.statusCode, 200)
  assert.deepEqual([pngInfo(res.body.png).width, pngInfo(res.body.png).height], [80, 40])
  const thin = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 100"><path d="M0 0h1v100z"/></svg>'
  res = fakeRes()
  await serveGlyphExport(post({ kind: 'icon-png', svg: thin, px: 2048 }), res, { verifyIdToken: verifyAs(PRO_USER), readUser: userDocs(docs), fetchImpl: NEVER })
  assert.equal(res.statusCode, 400)
  assert.equal(res.body.png, undefined)
})

test('scripts and handlers are dropped before the server draws, and a renderer that cannot load is a 500 with no file', async () => {
  const dirty = ICON.replace('<path', '<script>alert(1)</script><path onload="x()"')
  let seen = ''
  let res = fakeRes()
  await serveGlyphExport(post({ kind: 'icon-png', svg: dirty, px: 96 }), res, {
    verifyIdToken: verifyAs(PRO_USER), readUser: userDocs(docs), fetchImpl: NEVER,
    renderPng: async (markup) => { seen = markup; return null },
  })
  assert.ok(seen && !/script|onload/i.test(seen), seen)
  assert.match(seen, /^<svg\b[^>]*\swidth="96"[^>]*\sheight="96"/)
  res = fakeRes()
  await serveGlyphExport(post({ kind: 'icon-png', svg: ICON, px: 96 }), res, {
    verifyIdToken: verifyAs(PRO_USER), readUser: userDocs(docs), fetchImpl: NEVER,
    renderPng: async () => { throw new Error('wasm did not load') },
  })
  assert.equal(res.statusCode, 500)
  assert.deepEqual(res.body, { code: 'render_unavailable' })
})

test('icon requests with a bad size, no markup, too much markup or not-SVG are 400', async () => {
  for (const body of [
    { kind: 'icon-png', svg: ICON, px: 0 },
    { kind: 'icon-png', svg: ICON, px: 4096 },
    { kind: 'icon-png', svg: ICON, px: 12.5 },
    { kind: 'icon-png', svg: ICON, px: '96' },
    { kind: 'icon-png', px: 96 },
    { kind: 'icon-png', svg: 'x'.repeat(MAX_SVG_CHARS + 1), px: 96 },
    { kind: 'icon-png', svg: '<html><body>no</body></html>', px: 96 },
    { kind: 'nope' },
    {},
  ]) {
    const res = fakeRes()
    await serveGlyphExport(post(body), res, { verifyIdToken: verifyAs(PRO_USER), readUser: userDocs(docs), fetchImpl: NEVER })
    assert.equal(res.statusCode, 400, JSON.stringify(body).slice(0, 60))
  }
})

test('a Pro account gets emoji art with the set credit inside, fetched from the allowlisted host only', async () => {
  const up = upstream()
  const res = fakeRes()
  await serveGlyphExport(post(BODIES[1]), res, { verifyIdToken: verifyAs(PRO_USER), readUser: userDocs(docs), fetchImpl: up.fetchImpl })
  assert.equal(res.statusCode, 200)
  assert.deepEqual(up.calls, ['https://api.iconify.design/noto.json?icons=waving-hand'])
  assert.match(res.body.svg, /<!-- Noto Emoji/)
  assert.match(res.body.svg, /Licence: Apache 2\.0 \(https:\/\/www\.apache\.org\/licenses\/LICENSE-2\.0\)/)
  assert.equal(res.body.file, 'waving-hand-noto.svg')
})

test('emoji art is sanitised like an icon, and the credit is written back after it', async () => {
  const dirty = { prefix: 'noto', icons: { 'waving-hand': { body: '<script>alert(1)</script><image href="https://evil.example/x.png"/><path onload="x()" d="M1 1h2" fill="#fc3"/>' } }, width: 128, height: 128 }
  const res = fakeRes()
  await serveGlyphExport(post(BODIES[1]), res, { verifyIdToken: verifyAs(PRO_USER), readUser: userDocs(docs), fetchImpl: upstream(dirty).fetchImpl })
  assert.equal(res.statusCode, 200)
  assert.ok(!/script|onload|<image|evil\.example/i.test(res.body.svg.replace(/<!--[\s\S]*?-->/, '')), res.body.svg)
  assert.match(res.body.svg, /<path\b[^>]*d="M1 1h2"/)
  assert.match(res.body.svg, /<!-- Noto Emoji/)
  assert.match(res.body.svg, /Licence: Apache 2\.0/)
})

test('emoji art the sanitiser refuses is a 502, never served unchecked', async () => {
  const huge = { prefix: 'noto', icons: { 'waving-hand': { body: `<path d="M1 1h2"/>${'<path d="M1 1h2"/>'.repeat(3100)}` } }, width: 128, height: 128 }
  const res = fakeRes()
  await serveGlyphExport(post(BODIES[1]), res, { verifyIdToken: verifyAs(PRO_USER), readUser: userDocs(docs), fetchImpl: upstream(huge).fetchImpl })
  assert.equal(res.statusCode, 502)
  assert.equal(res.body.svg, undefined)
})

test('the emoji PNG is a real PNG drawn on the server, and defaults to 512px', async () => {
  const res = fakeRes()
  const art = { prefix: 'noto', icons: { 'waving-hand': { body: '<circle cx="64" cy="64" r="40" fill="#fc3"/>' } }, width: 128, height: 128 }
  await serveGlyphExport(post({ kind: 'emoji', prefix: 'noto', name: 'waving-hand', format: 'png' }), res, { verifyIdToken: verifyAs(PRO_USER), readUser: userDocs(docs), fetchImpl: upstream(art).fetchImpl })
  assert.equal(res.statusCode, 200)
  assert.equal(res.body.svg, undefined)
  const png = pngInfo(res.body.png)
  assert.deepEqual(png.signature, PNG_SIGNATURE)
  assert.deepEqual([png.width, png.height, res.body.px], [512, 512, 512])
  assert.equal(res.body.file, 'waving-hand-noto.png')
})

test('emoji requests cannot steer the upstream: unknown set, odd names and bad formats are 400', async () => {
  for (const body of [
    { kind: 'emoji', prefix: 'lucide', name: 'waving-hand', format: 'svg' },
    { kind: 'emoji', prefix: 'noto/../x', name: 'waving-hand', format: 'svg' },
    { kind: 'emoji', prefix: 'noto', name: 'a,b', format: 'svg' },
    { kind: 'emoji', prefix: 'noto', name: '../etc', format: 'svg' },
    { kind: 'emoji', prefix: 'noto', name: 'Waving-Hand', format: 'svg' },
    { kind: 'emoji', prefix: 'noto', name: 'waving-hand', format: 'gif' },
    { kind: 'emoji', prefix: 'noto', name: 'waving-hand', format: 'png', px: 99999 },
  ]) {
    const res = fakeRes()
    await serveGlyphExport(post(body), res, { verifyIdToken: verifyAs(PRO_USER), readUser: userDocs(docs), fetchImpl: NEVER })
    assert.equal(res.statusCode, 400, JSON.stringify(body))
  }
})

test('an emoji the set does not draw is 404, and a failing upstream is 502', async () => {
  let res = fakeRes()
  await serveGlyphExport(post(BODIES[1]), res, { verifyIdToken: verifyAs(PRO_USER), readUser: userDocs(docs), fetchImpl: upstream({ prefix: 'noto', icons: {}, not_found: ['waving-hand'] }).fetchImpl })
  assert.equal(res.statusCode, 404)
  res = fakeRes()
  await serveGlyphExport(post(BODIES[1]), res, { verifyIdToken: verifyAs(PRO_USER), readUser: userDocs(docs), fetchImpl: async () => { throw new Error('offline') } })
  assert.equal(res.statusCode, 502)
})

test('a GET is refused even for a Pro account', async () => {
  const res = fakeRes()
  await serveGlyphExport(post(BODIES[0], 'Bearer good-token', 'GET'), res, { verifyIdToken: verifyAs(PRO_USER), readUser: userDocs(docs), fetchImpl: NEVER })
  assert.equal(res.statusCode, 405)
})

test('sizeRoot replaces the width and height and keeps a non-square box in proportion', () => {
  assert.equal(
    sizeRoot('<svg xmlns="x" width="9" height="9" viewBox="0 0 40 20"><g/></svg>', 80),
    '<svg xmlns="x" viewBox="0 0 40 20" width="80" height="40"><g/></svg>',
  )
  assert.equal(sizeRoot('<g/>', 80), null)
})

test('api/ai.js routes export=glyph to the handler, as a POST, and no thirteenth function exists', () => {
  const code = stripJs(fs.readFileSync(new URL('../../api/ai.js', import.meta.url), 'utf8'))
  assert.match(code, /req\.method === 'POST' && req\.query\?\.export === 'glyph'[\s\S]{0,200}glyphExport\.js/)
  assert.match(code, /serveGlyphExport\(req, res, \{[\s\S]{0,300}readUser/)
  const routes = fs.readdirSync(new URL('../../api/', import.meta.url)).filter((f) => f.endsWith('.js'))
  assert.ok(routes.length <= 12)
})
