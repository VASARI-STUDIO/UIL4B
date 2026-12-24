// A tool's PNG, one page of a guideline kit: the table of pages, and the gate on the document route's `pageId`.
//
// MUTATIONS (each turns the tests named red):
//   1. themeAccess.js assertKitPageAccess lets a locked kit through when signed out (return { ok: true, credit: true })
//        -> "signed out: Foundry is 401, Toolbook is the page with the credit"
//   2. themeAccess.js assertKitPageAccess answers `{ preview: true }` ok for any kit (the old preview branch)
//        -> "a preview is gated like the file: a Pro kit without Pro gets no page"
//   3. v2/index.js renderV2KitPage drops the ctx.single flag (the folio comes back)
//        -> "every tool and kit draws one page, no folio"
//   5. exportKitPage.js no longer maps the contrast BrandInputError message to 422 (its pattern stops matching) -> "a role colour the dark ground cannot carry answers 422"
//   4. kitToolPages.js isKitToolPage uses `in` instead of Object.hasOwn
//        -> "ids that are not in the table are 400"
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { assertKitPageAccess } from '../../api/_lib/themeAccess.js'
import { serveKitPage, KIT_PAGE_LIMIT, KIT_PAGE_PREVIEW_LIMIT } from '../../api/_lib/exportKitPage.js'
import { loadEngine } from '../../api/_lib/exportThemeRoute.js'
import { KIT_TOOL_PAGES, KIT_PAGE_TOOLS, kitPageFor, isKitToolPage } from '../../src/config/kitToolPages.js'
import { KIT_MENU } from '../../src/config/exportKitMenu.js'
import { FREE_KIT } from '../../src/data/exportThemes.js'
import { DEFAULT_BASE_STEP, SEMANTIC_STEPS, semanticShades } from '../../src/data/semanticPresets.js'

mock.method(console, 'warn', () => {})
mock.method(console, 'error', () => {})
const E = await loadEngine()
const FOUNDRY = '38-foundry'
const FREE = { id: 'free' }
const PRO = { id: 'pro' }
const design = { palette: { base: '#2E7BB8', harmony: 'auto', colors: ['#2E7BB8', '#06070A', '#F2B544', '#EEF3F8'] }, fonts: { heading: { family: 'Barlow Condensed', weight: 700, category: 'sans-serif' }, body: { family: 'Roboto', weight: 400, category: 'sans-serif' } } }
const pages = (html) => (html.match(/<section\b[^>]*\bclass="(?:[^"]*\s)?pg[\s"]/g) || []).length

const call = async (body, { plan = null, decoded = plan ? { uid: 'u1' } : null, allowed = true, ip = '203.0.113.9' } = {}) => {
  const out = { status: 0, body: null, headers: {} }
  const res = { setHeader: (k, v) => { out.headers[k] = v }, status(n) { out.status = n; return this }, json(b) { out.body = b; return this } }
  const seen = []
  const consume = async (arg) => { seen.push(arg); return { allowed, retryAfter: 7 } }
  await serveKitPage({ headers: { 'x-vercel-forwarded-for': ip } }, res, { body, decoded, plan, consume, engine: E })
  return { ...out, seen }
}

test('every tool page id is a page id of that kit, and nothing else is allowed', () => {
  for (const kit of KIT_MENU) {
    const known = kit.own.names
    for (const tool of KIT_PAGE_TOOLS) {
      const id = kitPageFor(tool, kit.id)
      assert.ok(id, `${tool} has a page in ${kit.id}`)
      const toolOnly = kit.id === FREE_KIT && ['status-colours', 'tint-steps'].includes(id) // drawn for a tool's PNG, in no book
      assert.ok(toolOnly || Object.hasOwn(known, id) || known.includes?.(id) || id in known, `${kit.id} has page ${id}`)
      assert.ok(isKitToolPage(kit.id, id))
    }
  }
})

test('ids that are not in the table are 400', async () => {
  for (const pageId of ['__proto__', 'constructor', 'toString', 'cover', 'faces' /* a Foundry page, not a Toolbook one */, '', 7, null]) {
    const r = await call({ theme: FREE_KIT, pageId, design })
    assert.equal(r.status, 400, String(pageId))
    assert.equal(r.body.code, 'unknown_page')
  }
  assert.equal((await call({ theme: '__proto__', pageId: 'palette', design })).status, 400)
  assert.equal((await call({ theme: 'nope', pageId: 'palette', design })).body.code, 'unknown_theme')
})

test('signed out: Foundry is 401, Toolbook is the page with the credit', async () => {
  const locked = await call({ theme: FOUNDRY, pageId: 'palette', design })
  assert.equal(locked.status, 401)
  assert.equal(locked.body.code, 'auth_required')
  assert.ok(!locked.body.html)
  const open = await call({ theme: FREE_KIT, pageId: 'palette', design })
  assert.equal(open.status, 200)
  assert.equal(open.body.credit, true)
  assert.equal(pages(open.body.html), 1)
  assert.match(open.body.html, /Made with UI L4B/)
})

test('Free: Toolbook with the credit, a Pro kit is 403 and never a fallback', async () => {
  const ok = await call({ theme: FREE_KIT, pageId: 'palette', design }, { plan: FREE })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.credit, true)
  const no = await call({ theme: FOUNDRY, pageId: 'palette', design }, { plan: FREE })
  assert.equal(no.status, 403)
  assert.equal(no.body.code, 'pro_required')
  assert.ok(!no.body.html)
})

test('Pro: every kit, no credit', async () => {
  for (const kit of KIT_MENU) {
    const r = await call({ theme: kit.id, pageId: kitPageFor('palette', kit.id), design }, { plan: PRO })
    assert.equal(r.status, 200, kit.id)
    assert.equal(r.body.credit, false)
    assert.doesNotMatch(r.body.html, /Made with UI L4B/)
  }
})

test('a preview is gated like the file: a Pro kit without Pro gets no page', async () => {
  for (const plan of [null, FREE]) {
    const r = await call({ theme: FOUNDRY, pageId: 'palette', design, preview: true }, { plan })
    assert.equal(r.status, plan ? 403 : 401)
    assert.ok(!r.body.html)
    assert.equal(pages(JSON.stringify(r.body)), 0)
  }
  const free = await call({ theme: FREE_KIT, pageId: 'palette', design, preview: true })
  assert.equal(free.status, 200)
  assert.equal(pages(free.body.html), 1)
  const pro = await call({ theme: FOUNDRY, pageId: 'palette', design, preview: true }, { plan: PRO })
  assert.equal(pro.status, 200)
  assert.equal(pro.body.credit, false)
})

test('forged plan, credit and watermark fields in the body are ignored', () => {
  assert.deepEqual(assertKitPageAccess({ id: 'free', plan: 'pro' }, { theme: FOUNDRY }).ok, false)
  return call({ theme: FOUNDRY, pageId: 'palette', design, plan: { id: 'pro' }, credit: false, watermark: false, free: false, isPro: true }).then((r) => {
    assert.equal(r.status, 401)
    return call({ theme: FREE_KIT, pageId: 'palette', design, plan: { id: 'pro' }, credit: false, watermark: false, free: false }).then((o) => {
      assert.equal(o.body.credit, true)
      assert.match(o.body.html, /Made with UI L4B/)
    })
  })
})

test('the limiter: a refusal is 429 with Retry-After, previews are counted apart, signed out is keyed by address', async () => {
  const r = await call({ theme: FREE_KIT, pageId: 'palette', design }, { allowed: false })
  assert.equal(r.status, 429)
  assert.equal(r.headers['Retry-After'], '7')
  assert.equal(r.seen[0].bucket, KIT_PAGE_LIMIT.bucket)
  assert.equal(r.seen[0].key, 'ip:203.0.113.9')
  const p = await call({ theme: FREE_KIT, pageId: 'palette', design, preview: true }, { plan: FREE })
  assert.equal(p.seen[0].bucket, KIT_PAGE_PREVIEW_LIMIT.bucket)
  assert.equal(p.seen[0].key, 'u1')
})

test('every tool and kit draws one page, no folio', async () => {
  for (const kit of KIT_MENU) {
    for (const tool of KIT_PAGE_TOOLS) {
      const r = await call({ theme: kit.id, pageId: kitPageFor(tool, kit.id), design }, { plan: PRO })
      assert.equal(r.status, 200, `${kit.id} ${tool}`)
      assert.equal(pages(r.body.html), 1, `${kit.id} ${tool}`)
      // Mono <span>s carry literal values such as a "48 / 52" size and line height (type pages), which are not folios: drop them first.
      const text = r.body.html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<span\b[^>]*>[\s\S]*?<\/span>/g, "")
      assert.doesNotMatch(text, />\s*\d{1,2}\s\/\s\d{1,2}\s*</, `${kit.id} ${tool} has no "n / total" folio`)
      assert.doesNotMatch(text, /class="[^"]*\bfolio\b[^"]*"[^>]*>\s*[^<\s]/, `${kit.id} ${tool} has no folio element with text`)
    }
  }
})

test('a status colour whose darkest step is still too light for white words is drawn on a deeper ground, not refused', async () => {
  // Warning preset 4's darkest step gives white 3.79:1, and the page needs 4.5:1.
  const refused = { ...design, states: { warning: 4 } }
  const r = await call({ theme: FOUNDRY, pageId: kitPageFor('semantic', FOUNDRY), design: refused }, { plan: PRO })
  assert.equal(r.status, 200)
  const chosen = semanticShades({ warning: 4 }).warning[SEMANTIC_STEPS.indexOf(DEFAULT_BASE_STEP)]
  assert.ok(r.body.html.toUpperCase().includes(chosen.toUpperCase()), `the chosen warning ${chosen} is on the page`)
})

// MUTATIONS for the kit edits below (each turns the test named red):
//   6. exportKitPage.js stops passing `kitEdits` to renderThemeKitPage -> "a Pro request's edited slot text is in the page it gets back"
//   7. exportKitPage.js drops the editsTooLarge check -> "edits over the bounds are 413 edits_too_large"
test("a Pro request's edited slot text is in the page it gets back", async () => {
  const KIT = '45-uil4b', page = kitPageFor('palette', KIT)
  const words = 'Edited title'
  const edits = { v: 1, kit: KIT, text: { 'palette.title': words } }
  const edited = await call({ theme: KIT, pageId: page, design, kitEdits: edits }, { plan: PRO })
  assert.equal(edited.status, 200)
  assert.ok(edited.body.html.includes(words), 'the edited words are drawn in the slot')
  assert.ok(!(await call({ theme: KIT, pageId: page, design }, { plan: PRO })).body.html.includes(words), 'no edits, no words')
  // edits that name another kit are ignored
  const other = await call({ theme: KIT, pageId: page, design, kitEdits: { ...edits, kit: FOUNDRY } }, { plan: PRO })
  assert.ok(!other.body.html.includes(words))
})

test('edits over the bounds are 413 edits_too_large', async () => {
  const text = {}
  for (let i = 0; i < 401; i++) text[`palette.s${i}`] = 'x'
  for (const kitEdits of [{ v: 1, kit: '45-uil4b', text }, { v: 1, kit: '45-uil4b', text: { 'palette.text': 'x'.repeat(40 * 1024) } }]) {
    const r = await call({ theme: '45-uil4b', pageId: kitPageFor('palette', '45-uil4b'), design, kitEdits }, { plan: PRO })
    assert.equal(r.status, 413)
    assert.equal(r.body.code, 'edits_too_large')
  }
})

test('a preview may ask for A4 behind the same gate; a file is always 16:9', async () => {
  const wide = await call({ theme: FREE_KIT, pageId: 'palette', design, preview: true })
  const tall = await call({ theme: FREE_KIT, pageId: 'palette', design, preview: true, page: 'a4-portrait' })
  assert.equal(tall.status, 200)
  assert.equal(tall.body.credit, true)
  assert.match(tall.body.html, /Made with/)
  assert.notEqual(tall.body.html, wide.body.html)
  const file = await call({ theme: FREE_KIT, pageId: 'palette', design, page: 'a4-portrait' })
  assert.equal(file.body.html, wide.body.html, 'the size is ignored for a file')
  for (const page of ['a3', '../x', 1, null, {}]) {
    assert.equal((await call({ theme: FREE_KIT, pageId: 'palette', design, preview: true, page })).status, 400)
  }
  assert.equal((await call({ theme: FOUNDRY, pageId: 'palette', design, preview: true, page: 'a4-portrait' })).status, 401)
  assert.equal((await call({ theme: FOUNDRY, pageId: 'palette', design, preview: true, page: 'a4-portrait' }, { plan: FREE })).status, 403)
})
