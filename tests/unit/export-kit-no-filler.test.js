// A customer's book holds only what their project has said: no filler sentence, no sample company's name, and the
// live preview's `ids` are the pages drawn. Four kits, 16:9 and A4, an empty project and one with a line and an about.
import test from 'node:test'
import assert from 'node:assert/strict'
import { serveExportLivePreview } from '../../api/_lib/exportLivePreview.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const ACC = { subscription: { status: 'active', interval: 'monthly', currentPeriodEnd: Date.now() + 10 * 86400000 } }
const FILLER = /Write this in your own words|Your main line\s*goes here|A (?:second|third) line|Writ\s*i?\s*ng rule \d|Write this \d|Not this \d|Trait \d|Your (?:name|title|city|phone number)|[\w@.-]*\.example|until a mark is supplied|Add the year|goes here|Button label|Heading goes|Subject line goes/i
const SAMPLE_NAMES = /Quarterday|Fernhook|Cold Prove|North Hobart|Toolbook/i
const KITS = ['45-uil4b', '38-foundry', '42-fieldwork', '43-daybook']
const CASES = { empty: undefined, filled: { line: 'Bread for the street', description: 'A bakery on a corner, open at six.' } }

async function preview(theme, size, identity) {
  const d = structuredClone(DEFAULT_DESIGN)
  d.palette.colors = ['#2F6F5E', '#F2C14E', '#8FB8A8', '#F4F1EA', '#1D2B27']
  let body
  const res = { setHeader() {}, status() { return res }, json(b) { body = b; return res }, send(b) { body = b; return res } }
  const design = { palette: d.palette, fonts: d.fonts, typeScale: d.typeScale, identity }
  await serveExportLivePreview(
    { headers: { authorization: 'Bearer x' }, method: 'POST', body: { theme, page: 'guideBook', size, brand: { name: 'Tidewater', design } } },
    res,
    { verifyIdToken: async () => ({ uid: 't', email_verified: true }), readUser: async () => ACC, consume: async () => ({ allowed: true, ok: true }) },
  )
  return body
}
const textOf = (html) => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

for (const theme of KITS) for (const size of ['16x9', 'a4-portrait']) for (const [tag, identity] of Object.entries(CASES)) {
  test(`${theme} ${size} ${tag}: no filler, no sample name, ids match the pages`, async () => {
    const body = await preview(theme, size, identity)
    assert.ok(body?.html, 'html')
    const secs = body.html.split(/(?=<section data-n=)/).slice(1)
    assert.equal(body.ids.length, secs.length, 'ids match the sections drawn')
    assert.equal(body.count, secs.length, 'count matches the sections drawn')
    for (const id of ['voice', 'words', 'contact']) assert.ok(!body.ids.includes(id), `${id} is left out`)
    secs.forEach((sec, i) => {
      const text = textOf(sec)
      assert.equal(text.match(FILLER), null, `${body.ids[i]} filler`)
      assert.equal(text.match(SAMPLE_NAMES), null, `${body.ids[i]} sample name`)
    })
  })
}

test('a filled project holds more pages than an empty one', async () => {
  for (const theme of KITS) {
    const [a, b] = [await preview(theme, '16x9', CASES.empty), await preview(theme, '16x9', CASES.filled)]
    assert.ok(b.count > a.count, theme)
  }
})
