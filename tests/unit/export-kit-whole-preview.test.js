// The menu's whole-kit previews behind POST /api/ai?export=live-preview: page ids guideBook (the book) and guideSite (the website).
//
// Seen to fail:
//  1. FREE IS REFUSED ON THE PRO KITS. Break: pass { preview: true } for these pages in serveExportLivePreview. Foundry, Fieldwork and Daybook
//     then answer 200 to a Free account and the refusal tests fail.
//  2. THE FREE KIT CARRIES THE CREDIT. Break: pass free: false to renderKitWhole. The credit tests fail.
//  3. THE BOOK'S PAGES ARE NUMBERED. Break: drop the data-n tagging in renderV2Book. The count and tag tests fail.
//  4. SIZES AND THEMES OUTSIDE THE TABLE are 400. Break: remove the BOOK_SIZES check; A4 landscape then reaches the engine.
import test from 'node:test'
import assert from 'node:assert/strict'
import { serveExportLivePreview } from '../../api/_lib/exportLivePreview.js'
import { KIT_MENU, KIT_SWITCHES } from '../../src/config/exportKitMenu.js'
import { KIT_PRO_PAGES } from '../../src/config/exportThemePicker.js'

const DESIGN = {
  palette: { base: '#2F6F5E', harmony: 'auto', colors: ['#2F6F5E', '#F2C14E', '#8FB8A8', '#F4F1EA', '#1D2B27'] },
  fonts: { heading: { family: 'Barlow Condensed', weight: 700, category: 'sans-serif' }, body: { family: 'Roboto', weight: 400, category: 'sans-serif' } },
}
const USERS = { 'pro-1': { subscription: { status: 'active', currentPeriodEnd: Date.now() + 10 * 86_400_000 } }, 'free-1': {} }
const res0 = () => {
  const r = { headers: {}, setHeader(k, v) { r.headers[k] = v }, status(c) { r.code = c; return r }, json(b) { r.body = b; return r } }
  return r
}
const ask = async (token, body, extra = {}) => {
  const res = res0()
  await serveExportLivePreview({ headers: { authorization: `Bearer ${token}` }, body }, res, {
    verifyIdToken: async (t) => ({ uid: t === 'pro' ? 'pro-1' : 'free-1' }),
    readUser: async (uid) => USERS[uid],
    consume: async () => ({ allowed: true, remaining: 10, retryAfter: 0 }),
    ...extra,
  })
  return res
}
const req = (theme, page, over = {}) => ({ theme, page, brand: { name: 'Tide & Co.', design: DESIGN }, ...over })
const noEngine = { projectToBrand() { throw new Error('rendered') } }
const PRO_KITS = ['38-foundry', '42-fieldwork', '43-daybook']
const TOOLBOOK = '45-uil4b'

test('1. Free is refused the whole book and the website of Foundry, Fieldwork and Daybook, and nothing is drawn', async () => {
  for (const theme of PRO_KITS) {
    for (const page of ['guideBook', 'guideSite']) {
      const r = await ask('free', req(theme, page), { engine: noEngine })
      assert.equal(r.code, 403, `${theme} ${page}`)
      assert.equal(r.body.code, 'pro_required')
      assert.ok(!('html' in r.body))
    }
  }
})

test('1b. a plan sent in the request changes nothing', async () => {
  const r = await ask('free', req('38-foundry', 'guideBook', { plan: 'pro', tier: 'pro' }), { engine: noEngine })
  assert.equal(r.code, 403)
})

test('2. Pro gets each kit\'s book with its count, page ids and size, every page numbered, no script', async () => {
  for (const theme of ['38-foundry', '42-fieldwork', '43-daybook', TOOLBOOK]) {
    const r = await ask('pro', req(theme, 'guideBook'))
    assert.equal(r.code, 200, theme)
    // a customer's book is shorter than the most the kit holds and varies with what they have filled in: the answer's own count is the truth
    const count = r.body.count
    assert.ok(count > 0 && count <= KIT_PRO_PAGES[theme], `${theme}: ${count} pages, at most ${KIT_PRO_PAGES[theme]}`)
    assert.equal(r.body.ids.length, count)
    assert.deepEqual(r.body.size, { w: 1280, h: 720 })
    assert.equal((r.body.html.match(/<section data-n="\d+"/g) || []).length, count)
    assert.ok(!/<script/i.test(r.body.html))
    assert.ok(!r.body.html.includes('Made with UI L4B'), 'Pro pages carry no credit')
    const names = KIT_MENU.find((k) => k.id === theme).own.names
    assert.deepEqual(r.body.ids.filter((id) => !names[id]), [], 'the menu config names every page of a customer book, by page id')
  }
  const a4 = await ask('pro', req('38-foundry', 'guideBook', { size: 'a4-portrait' }))
  assert.deepEqual(a4.body.size, { w: 794, h: 1123 })
})

test('3. Free gets the free kit (Toolbook) with the credit on its pages and on its website', async () => {
  const book = await ask('free', req(TOOLBOOK, 'guideBook'))
  assert.equal(book.code, 200)
  assert.ok(book.body.html.includes('uil4b-credit') || book.body.html.includes('Made with UI L4B'))
  const site = await ask('free', req(TOOLBOOK, 'guideSite'))
  assert.equal(site.code, 200)
  const json = /<script type="application\/json" id="brand">([\s\S]*?)<\/script>/.exec(site.body.html)[1]
  assert.equal(JSON.parse(json).free, true)
  const pro = await ask('pro', req(TOOLBOOK, 'guideSite'))
  assert.equal(JSON.parse(/<script type="application\/json" id="brand">([\s\S]*?)<\/script>/.exec(pro.body.html)[1]).free, false)
})

test('4. a theme that is not a kit, an unlisted size and A4 landscape are 400, never a page', async () => {
  assert.equal((await ask('pro', req('01-presentation', 'guideBook'), { engine: noEngine })).code, 400)
  assert.equal((await ask('pro', req('38-foundry', 'guideBook', { size: 'a4-landscape' }), { engine: noEngine })).code, 400)
  assert.equal((await ask('pro', req('38-foundry', 'guideBook', { size: '9x9' }), { engine: noEngine })).code, 400)
  assert.equal(KIT_SWITCHES.a4Landscape, false)
})

test('5. no token is 401 for the whole-kit pages too', async () => {
  const res = res0()
  await serveExportLivePreview({ headers: {}, body: req(TOOLBOOK, 'guideBook') }, res, { verifyIdToken: async () => ({ uid: 'x' }), readUser: async () => ({}), consume: async () => ({ allowed: true }) })
  assert.equal(res.code, 401)
})
