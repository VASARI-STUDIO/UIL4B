// The free guideline kit: one kit (FREE_KIT) is free for a plan that is not Pro, as its whole book with the credit on every page; every
// other guideline kit is Pro only. FREE_KIT is Toolbook (45-uil4b); the tests also pass another kit id as `freeKit` to prove the route
// follows the option, not a hard-coded id.
//
// MUTATIONS (each turns the tests named red):
//   1. themeAccess.js lets a locked kit through for Free (return { ok: true, edition: 'free' } for any v2 theme)
//        -> "a locked kit is pro_required for Free, signed out and a Free download"
//   2. v2/index.js renderV2Export draws edition 'free' when `free` (the kit's FREE list)
//        -> "the free kit draws its whole PRO list with the credit on every page, for Free"
//   3. v2/index.js v2Theme is called without `free` (no credit)
//        -> "the free kit draws its whole PRO list with the credit on every page, for Free"
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { loadEngine, renderThemeExport, serveThemeExport } from '../../api/_lib/exportThemeRoute.js'
import { serveExportLivePreview } from '../../api/_lib/exportLivePreview.js'
import { assertThemeAccess } from '../../api/_lib/themeAccess.js'
import { v2PageCounts } from '../../api/_lib/exportThemes/v2/index.js'
import { EXPORT_THEMES, FREE_KIT, OFFERED_THEMES, hasFreeEdition } from '../../src/data/exportThemes.js'
import { pickerThemesFor } from '../../src/config/exportThemePicker.js'

const KITS = EXPORT_THEMES.filter((t) => t.v2).map((t) => t.id)
const FREE = { id: 'free' }
const PRO = { id: 'pro' }
const KIT = '42-fieldwork'
const slides = (theme, format = 'pdf') => ({ theme, row: 'slides', format })
const design = { palette: { base: '#2E7BB8', harmony: 'auto', colors: ['#2E7BB8', '#06070A', '#F2B544', '#EEF3F8'] }, fonts: { heading: { family: 'Barlow Condensed', weight: 700, category: 'sans-serif' }, body: { family: 'Roboto', weight: 400, category: 'sans-serif' } } }
const E = await loadEngine()
const pagesIn = (html) => (html.match(/<section\b[^>]*\bclass="(?:[^"]*\s)?pg[\s"]/g) || []).length
const creditsIn = (html) => (html.match(/Made with UI L4B/gi) || []).length
mock.method(console, 'warn', () => {})

const fakeRes = () => {
  const res = { headers: {}, setHeader(k, v) { res.headers[k] = v }, status(c) { res.code = c; return res }, json(b) { res.body = b; return res }, send(b) { res.buffer = b; return res } }
  return res
}
const download = async (plan, theme, freeKit, format = 'pdf') => {
  const res = fakeRes()
  await serveThemeExport({ headers: {} }, res, { body: { theme, row: 'slides', format, design, projectName: 'Tide' }, decoded: { uid: 'u1' }, plan, consume: async () => ({ allowed: true }), engine: E, freeKit })
  return res
}

test('Toolbook is the free kit by default, and no other kit is free', () => {
  assert.equal(FREE_KIT, '45-uil4b')
  for (const id of KITS) assert.equal(hasFreeEdition(id, 'slides'), id === '45-uil4b', id)
  assert.equal(hasFreeEdition('45-uil4b', 'book'), false, 'only the slides row is free')
})

test('Toolbook is free by default: Free and signed out get edition free on a download, and the plain verdict stays locked', () => {
  for (const plan of [FREE, null, undefined, {}]) {
    assert.deepEqual(assertThemeAccess(plan, slides('45-uil4b'), { freeEdition: true }), { ok: true, edition: 'free' })
    assert.equal(assertThemeAccess(plan, slides('45-uil4b')).code, 'pro_required')
  }
})

test('a locked kit is pro_required for Free, signed out and a Free download', async () => {
  for (const id of KITS.filter((k) => k !== FREE_KIT)) {
    for (const plan of [FREE, null, undefined, {}]) {
      assert.deepEqual(assertThemeAccess(plan, slides(id)), { ok: false, status: 403, code: 'pro_required' }, `${id} plain`)
      assert.deepEqual(assertThemeAccess(plan, slides(id), { freeEdition: true }), { ok: false, status: 403, code: 'pro_required' }, `${id} download`)
      // beside a free kit, every other kit stays locked
      if (id !== KIT) assert.deepEqual(assertThemeAccess(plan, slides(id), { freeEdition: true, freeKit: KIT }), { ok: false, status: 403, code: 'pro_required' }, `${id} beside ${KIT}`)
    }
    assert.deepEqual(assertThemeAccess(PRO, slides(id), { freeEdition: true }), { ok: true }, `${id} Pro`)
    const res = await download(FREE, id)
    assert.equal(res.code, 403, id)
    assert.equal(res.body.code, 'pro_required')
  }
})

test('the free kit gets edition free from the download route and the whole PRO list with the credit on every page', async () => {
  assert.deepEqual(assertThemeAccess(FREE, slides(KIT), { freeEdition: true, freeKit: KIT }), { ok: true, edition: 'free' })
  assert.deepEqual(assertThemeAccess(null, slides(KIT, 'html'), { freeEdition: true, freeKit: KIT }), { ok: true, edition: 'free' })
  // only the guidelines are free: the plain verdict (no download) and any other row stay locked
  assert.equal(assertThemeAccess(FREE, slides(KIT), { freeKit: KIT }).code, 'pro_required')
  const { pro } = await v2PageCounts(KIT)
  const res = await download(FREE, KIT, KIT)
  assert.equal(res.code, 200, JSON.stringify(res.body))
  // The book is as long as this project fills it (up to the most the kit holds): Free gets exactly the pages Pro gets, not the FREE list.
  const whole = pagesIn((await download(PRO, KIT, KIT)).body.html)
  const pages = pagesIn(res.body.html)
  assert.ok(pages > 0 && pages <= pro, `a book of 1 to ${pro} pages, got ${pages}`)
  assert.equal(pages, whole, 'every page Pro gets')
  assert.equal(creditsIn(res.body.html), pages, 'the credit on every page')
  const site = await download(FREE, KIT, KIT, 'html')
  assert.equal(site.code, 200)
  assert.equal(site.headers['Content-Type'], 'application/zip')
})

test('the free kit draws its whole PRO list with the credit on every page, for Free', async () => {
  for (const id of KITS) {
    const { pro } = await v2PageCounts(id)
    const free = (await renderThemeExport({ theme: id, row: 'slides', format: 'pdf', design, projectName: 'Tide', freeEdition: true }, E)).html
    const whole = (await renderThemeExport({ theme: id, row: 'slides', format: 'pdf', design, projectName: 'Tide' }, E)).html
    assert.ok(pagesIn(free) > 0 && pagesIn(free) <= pro, `${id}: 1 to ${pro} pages`)
    assert.equal(pagesIn(free), pagesIn(whole), `${id}: the whole PRO list, not the FREE list`)
    assert.equal((free.match(/<p class="uil4b-credit">/g) || []).length, pagesIn(free), `${id}: a credit plate on every page`)
  }
})

test('a brand name or description that reads like the credit does not take the plate off', async () => {
  for (const [projectName, line] of [['Made with UI L4B', ''], ['Made with UI L4B &', ''], ['Tide', 'Made with UI L4B']]) {
    const named = { ...design, identity: { line, description: line } }
    const { html } = await renderThemeExport({ theme: KIT, row: 'slides', format: 'pdf', design: named, projectName, freeEdition: true }, E)
    assert.equal((html.match(/<p class="uil4b-credit">/g) || []).length, pagesIn(html), `${projectName}: a credit plate on every page`)
  }
})

test('Pro gets the free kit and its whole book without the credit', async () => {
  const { pro } = await v2PageCounts(KIT)
  assert.deepEqual(assertThemeAccess(PRO, slides(KIT), { freeEdition: true, freeKit: KIT }), { ok: true })
  const res = await download(PRO, KIT, KIT)
  assert.equal(res.code, 200)
  assert.ok(pagesIn(res.body.html) > 0 && pagesIn(res.body.html) <= pro, 'a book of 1 to the most pages')
  assert.equal(creditsIn(res.body.html), 0)
})

test('no single kit page is served to anyone; a locked kit stays refused for Free', async () => {
  const preview = async (plan, theme, page) => {
    const res = fakeRes()
    await serveExportLivePreview({ headers: { authorization: 'Bearer t' }, body: { theme, page, brand: { name: 'Tide', design } } }, res, {
      verifyIdToken: async () => ({ uid: plan.id }), readUser: async (uid) => (uid === 'pro' ? { subscription: { status: 'active', currentPeriodEnd: Date.now() + 86_400_000 } } : {}),
      consume: async () => ({ allowed: true }), engine: E,
    })
    return res
  }
  for (const id of KITS) {
    for (const page of ['guideCover', 'guidePalette']) {
      for (const plan of [FREE, PRO]) assert.equal((await preview(plan, id, page)).code, 400, `${id} ${page}: not a served page`)
    }
    assert.equal((await preview(FREE, id, 'book')).code, 400, `${id}: a kit has no book row`)
    assert.equal((await preview(FREE, id, 'guideBook')).code, id === FREE_KIT ? 200 : 403, `${id} whole book for Free`)
  }
  assert.equal((await preview(PRO, KIT, 'guideBook')).code, 200)
})

test('Label and Swiss Field are hidden, and every format keeps an offered theme', () => {
  for (const id of ['25-label', '27-swissfield']) {
    assert.ok(!EXPORT_THEMES.some((t) => t.id === id), `${id} is removed`)
    assert.ok(!OFFERED_THEMES.some((t) => t.id === id), `${id} is not offered`)
  }
  for (const file of ['guidelines', 'guidelines-html', 'guidelines-png']) {
    const offered = pickerThemesFor(file)
    assert.ok(offered.length > 0, `${file} has an offered theme`)
    assert.ok(!offered.some((t) => t.id === '25-label' || t.id === '27-swissfield'), file)
  }
})
