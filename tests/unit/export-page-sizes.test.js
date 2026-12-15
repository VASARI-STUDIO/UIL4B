import test from 'node:test'
import assert from 'node:assert/strict'
import { requestThemeExport } from '../../src/utils/exportThemeRequest.js'
import { EXPORT_THEMES, themeHasPage } from '../../src/data/exportThemes.js'
import { themeRequestProblem } from '../../api/_lib/exportThemeRoute.js'
test('the client sends page only when the caller passes one', async () => {
  const sent = []
  const sdk = { auth: { currentUser: { getIdToken: async () => 'tok' } } }
  const fetchImpl = async (url, init) => { sent.push(JSON.parse(init.body)); return { ok: false, status: 400, json: async () => ({ code: 'unknown_page' }), headers: { get: () => '' } } }
  const base = { theme: '45-uil4b', row: 'slides', format: 'pdf', design: {}, projectName: 'Kerbside' }
  await requestThemeExport(base, { loadAuth: async () => sdk, fetchImpl })
  const res = await requestThemeExport({ ...base, page: 'a4-portrait' }, { loadAuth: async () => sdk, fetchImpl })
  assert.ok(!Object.hasOwn(sent[0], 'page'))
  assert.equal(sent[1].page, 'a4-portrait')
  assert.equal(res.code, 'unknown')
})

test('each kit accepts the two launched sizes and refuses unsupported page sizes', () => {
  for (const t of EXPORT_THEMES) {
    for (const page of ['16x9', 'a4-portrait']) {
      assert.equal(themeHasPage(t.id, page), true)
      assert.equal(themeRequestProblem({ theme: t.id, row: 'slides', format: 'pdf', page }), null)
    }
    for (const page of ['a4-landscape', 'nope', ['16x9'], '__proto__']) {
      assert.equal(themeRequestProblem({ theme: t.id, row: 'slides', format: 'pdf', page }).code, 'unknown_page')
    }
  }
})

test('the request body carries the chosen page shape for a PDF and for PNG pages, so an A4 file is not made 16:9', async () => {
  const sdk = { auth: { currentUser: { getIdToken: async () => 'tok' } } }
  const refusal = { ok: false, status: 400, json: async () => ({ code: 'unknown_page' }), headers: { get: () => '' } }
  for (const format of ['pdf', 'png']) {
    let body = null
    const fetchImpl = async (_url, init) => { body = JSON.parse(init.body); return refusal }
    await requestThemeExport({ theme: '45-uil4b', row: 'slides', format, design: {}, projectName: 'Kerbside', page: 'a4-portrait' }, { loadAuth: async () => sdk, fetchImpl })
    assert.equal(body.page, 'a4-portrait', `${format} request page`)
    assert.equal(body.format, format)
  }
})
