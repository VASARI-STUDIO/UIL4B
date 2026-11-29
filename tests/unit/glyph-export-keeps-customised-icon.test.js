// The Pro PNG goes through the server's sanitiser before the server draws it. A
// customised icon must come back as it went in: the turn, the flip and the stroke
// edits are what the person chose, so a sanitiser that quietly dropped them would
// make the PNG disagree with the SVG.
//
// The markup below is what serializeCustomizedSvg (src/pages/IconLibrary.jsx) writes
// for each setting, written out by hand because that function needs a DOM.
import test from 'node:test'
import assert from 'node:assert/strict'
import { serveGlyphExport } from '../../api/_lib/library/glyphExport.js'

const PRO = { uid: 'pro-1', email: 'pro@example.com', email_verified: true }

/** The sanitised markup the server hands its renderer for `svg` (the renderer is a stub that keeps it). */
async function throughServer(svg, px = 96) {
  let drawn = null
  const res = {
    statusCode: null, body: null,
    setHeader() {},
    status(code) { res.statusCode = code; return res },
    json(body) { res.body = body; return res },
  }
  const req = { method: 'POST', headers: { authorization: 'Bearer good-token' }, query: { export: 'glyph' }, body: { kind: 'icon-png', svg, px } }
  await serveGlyphExport(req, res, {
    verifyIdToken: async () => PRO,
    readUser: async () => ({ lifetimeEntitlement: { active: true } }),
    fetchImpl: () => assert.fail('an icon PNG never asks the network'),
    renderPng: async (markup, size) => { drawn = markup; return { base64: 'iVBORw0KGgo', width: size, height: size } },
  })
  assert.equal(res.statusCode, 200)
  return drawn
}

const attr = (svg, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(svg)?.[1]

test('a turned and flipped icon keeps its transform group', async () => {
  const turned = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" color="#7a3fd0" fill="none" stroke="#7a3fd0">'
    + '<g transform="rotate(45 12 12) translate(12 12) scale(-1 1) translate(-12 -12)"><path d="M5 12h14" stroke-width="2"/></g></svg>'
  const out = await throughServer(turned)
  assert.equal(attr(out, 'transform'), 'rotate(45 12 12) translate(12 12) scale(-1 1) translate(-12 -12)')
  assert.match(out, /<g\b[^>]*><path\b[^>]*d="M5 12h14"/)
  assert.equal(attr(out, 'color'), '#7a3fd0')
  assert.equal(attr(out, 'viewBox'), '0 0 24 24')
})

test('a relative stroke keeps its width, cap and join in user units', async () => {
  const relative = '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#111111">'
    + '<path d="M4 12h16" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  const out = await throughServer(relative, 192)
  assert.equal(attr(out, 'stroke-width'), '1.5')
  assert.equal(attr(out, 'stroke-linecap'), 'round')
  assert.equal(attr(out, 'stroke-linejoin'), 'round')
  assert.equal(attr(out, 'width'), '192')
  assert.equal(attr(out, 'height'), '192')
  assert.ok(!/vector-effect/.test(out), 'a relative stroke does not gain a fixed-width flag')
})

test('a fixed stroke keeps non-scaling-stroke and its miter limit', async () => {
  const fixed = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="-1 -1 26 26" fill="none" stroke="#111111">'
    + '<path d="M4 12h16" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linecap="square" stroke-linejoin="miter" stroke-miterlimit="4"/></svg>'
  const out = await throughServer(fixed)
  assert.equal(attr(out, 'vector-effect'), 'non-scaling-stroke')
  assert.equal(attr(out, 'stroke-width'), '3')
  assert.equal(attr(out, 'stroke-linejoin'), 'miter')
  assert.equal(attr(out, 'stroke-miterlimit'), '4')
  assert.equal(attr(out, 'viewBox'), '-1 -1 26 26')
})
