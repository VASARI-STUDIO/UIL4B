// A person's edits to a guideline kit (api/_lib/exportThemes/v2/kitEdits.js), cleaned on the server and drawn into the book.
// Seams: normaliseEdits(kit, edits, plan) for the rules, renderKitWhole (the live book) and renderThemeExport (the download) for what is drawn.
//
//   1. UNKNOWN IDS. MUTATION: in cleanText() skip the `own(reg.slots, id)` test; an invented slot id survives.
//   2. LIMITS AND CONTROL CHARACTERS. MUTATION: in cleanSlotText() drop the `.slice(0, Math.min(max, ...))`; text runs past the slot's limit.
//      MUTATION: empty the UNSAFE pattern; a NUL or a right-to-left override survives.
//   3. LOGOS AND PICTURES. MUTATION: add 'logo:evil' to LOGO_CHOICES (or skip the LOGO_CHOICES test); a swap the project has no file for survives.
//      MUTATION: in cleanAssets() skip `ownedImages.has(e.file)`; a picture the project does not own survives.
//   4. LAYOUT. MUTATION: set LAYOUT_BUILT = true; a Pro plan keeps a layout part (and a Free plan still must not).
//   5. SIZE. MUTATION: raise MAX_EDITS_CHARS to 10 MB, or MAX_TEXT_SLOTS to 1e6; an oversize request is read.
//   6. INERT TEXT. MUTATION: in applyTextEdits() write text[m[1]] without escHtml(); the injection strings come out as markup.
//   7. PAGES. MUTATION: in edited() (08_v2_book/lib/pagelist.js, patched in by scripts/kit-edit-patches.mjs) return `r` unchanged; the order, the
//      off pages, the folios and the Contents page do not move.
//   8. CREDIT. MUTATION: in applyTextEdits() drop the `free && CREDIT.test(...)` guard, or call applyTextEdits() before withCredit() in
//      guardPages(); a Free book loses its credit when the credit's own slot is edited.
//   6c. EVERY SLOT DRAWN: see the mutation above the test.
//   9. NO EDITS. MUTATION: set theme.pageEdit in v2Theme() whenever `edits` is given; an empty edit changes the pages.
//  9b. PARITY WITH THE BASELINE: see the note above the test.
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadEngine, renderKitWhole, renderThemeExport } from '../../api/_lib/exportThemeRoute.js'
import { renderKitPages, SHAPES, SIZES } from '../../scripts/kit-render-pages.mjs'
import { readFileSync, readdirSync } from 'node:fs'
import { fileTextThrough } from '../../scripts/gated-patches.mjs'
import { FIXTURE, pageHashes } from '../../scripts/kit-parity-hashes.mjs'
import { LOGO_CHOICES, MAX_EDITS_CHARS, MAX_TEXT_SLOTS, applyTextEdits, colourName, editsTooLarge, hasEdits, normaliseEdits, registryOf, slotWords } from '../../api/_lib/exportThemes/v2/kitEdits.js'

const KITS = ['38-foundry', '42-fieldwork', '43-daybook', '45-uil4b']
const FREE = { id: 'free' }, PRO = { id: 'pro' }
const COLOURS = ['#2F6B4F', '#1B1F1C', '#E9C46A', '#F4F1EA', '#C8553D']
const design = { identity: { line: 'Rowing for everyone', description: 'A rowing club on the river, open every morning.' }, palette: { base: COLOURS[0], harmony: 'auto', colors: COLOURS }, fonts: { heading: { family: 'Young Serif', weight: 400, category: 'serif' }, body: { family: 'Commissioner', weight: 400, category: 'sans-serif' } } }
const NAME = 'Tidewater Rowing'
const E = await loadEngine()
const NINE = { ...design, palette: { base: COLOURS[0], harmony: 'auto', colors: [...COLOURS, '#3A5BA0', '#8E5A9B', '#D98E04', '#777F7A'] } }

const book = (theme, kitEdits, plan = PRO, extra = {}) => renderKitWhole({ theme, what: 'book', design, projectName: NAME, size: '16x9', free: plan.id !== 'pro', kitEdits, plan, ...extra }, E)
const textOf = (html) => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')
// The text slot on the cover with the most room, so a test string fits whole
const roomySlot = (kit) => Object.entries(registryOf(kit).slots).filter(([, s]) => s.type === 'text' && s.pages.includes('cover')).sort((a, b) => b[1].limit - a[1].limit)[0]
const slotOfType = (kit, type) => Object.entries(registryOf(kit).slots).find(([, s]) => s.type === type)?.[0]

test('1. unknown slot, page and kit ids are dropped; the shape never changes', () => {
  for (const kit of KITS) {
    const [id] = roomySlot(kit)
    const n = normaliseEdits(kit, { text: { [id]: 'Hello', 'nope.nothing': 'x', __proto__: 'x', 'all.logo': 'text in a logo slot' }, pages: { order: ['cover', 'not-a-page', 7], off: ['not-a-page'] } }, FREE)
    assert.deepEqual(Object.keys(n.text), [id])
    assert.deepEqual(n.pages.order, ['cover'])
    assert.deepEqual(n.pages.off, [])
    assert.deepEqual(Object.keys(n).sort(), ['assets', 'kit', 'pages', 'text', 'v'])
  }
  for (const junk of [undefined, null, 5, 'x', [], { text: 'x' }, { text: [1], pages: 3, assets: 'x' }]) assert.equal(hasEdits(normaliseEdits('45-uil4b', junk, FREE)), false)
  assert.equal(hasEdits(normaliseEdits('99-unknown', { text: { 'cover.name': 'x' } }, PRO)), false)
})

test('2. text is cut to the slot limit, plain, and free of control characters', () => {
  for (const kit of KITS) {
    const [id, slot] = roomySlot(kit)
    const long = normaliseEdits(kit, { text: { [id]: 'W'.repeat(slot.limit + 50) } }, FREE).text[id]
    assert.equal([...long].length, slot.limit, `${kit}: cut to ${slot.limit}`)
  }
  const [id] = roomySlot('45-uil4b')
  const n = normaliseEdits('45-uil4b', { text: { [id]: 'a\u0000b‮c​d\ne\t f' } }, FREE)
  assert.equal(n.text[id], 'abcd e f')
  // a long text of two-unit characters is cut on a character, never in the middle of one
  const emoji = normaliseEdits('45-uil4b', { text: { [id]: '\u{1F600}'.repeat(500) } }, FREE).text[id]
  assert.ok(![...emoji].some((c) => c.length === 1 && /[\uD800-\uDFFF]/.test(c)))
  assert.equal(normaliseEdits('45-uil4b', { text: { [id]: '   ' } }, FREE).text[id], undefined, 'empty text is the kit default')
  assert.equal(normaliseEdits('45-uil4b', { text: { [id]: { toString: () => 'x' } } }, FREE).text[id], undefined, 'text is a string')
})

test('3. a logo swap names a logo the project has; a picture names one the project owns', () => {
  for (const kit of KITS) {
    const logo = slotOfType(kit, 'logo')
    const ok = normaliseEdits(kit, { assets: { logo: { [logo]: 'logo:mark-only' } } }, FREE)
    assert.deepEqual(ok.assets.logo, { [logo]: 'logo:mark-only' })
    for (const bad of ['logo:evil', 'https://x.test/a.svg', '../logo', 5, null]) assert.deepEqual(normaliseEdits(kit, { assets: { logo: { [logo]: bad } } }, PRO).assets.logo, {}, String(bad))
    const [text] = roomySlot(kit)
    assert.deepEqual(normaliseEdits(kit, { assets: { logo: { [text]: 'logo:primary' } } }, PRO).assets.logo, {}, 'a text slot takes no logo')
  }
  assert.ok(LOGO_CHOICES.every((x) => /^logo:[a-z-]+$/.test(x)))
  // no registry holds a picture slot yet, so the shape is checked against a registry that has one
  const reg = registryOf('45-uil4b'), key = 'social.photo'
  reg.slots[key] = { type: 'image', pages: ['social'], shapes: ['sample'] }
  try {
    const mine = { assets: { images: { [key]: { file: 'img_8f2c', focus: [0.42, 1.7] } } } }
    assert.deepEqual(normaliseEdits('45-uil4b', mine, FREE, { images: ['img_8f2c'] }).assets.images, { [key]: { file: 'img_8f2c', focus: [0.42, 1] } })
    assert.deepEqual(normaliseEdits('45-uil4b', mine, FREE).assets.images, {}, 'not owned')
    assert.deepEqual(normaliseEdits('45-uil4b', { assets: { images: { [key]: { file: '../x', focus: [0, 0] } } } }, FREE, { images: ['../x'] }).assets.images, {}, 'shape')
  } finally { delete reg.slots[key] }
})

test('4. a layout part is dropped for every plan while layout editing is not built', () => {
  const layout = { '16x9': { cover: { 'cover.name': { x: 1, y: 1 } } } }
  for (const plan of [FREE, PRO, undefined, null, { id: 'pro-from-client' }]) assert.equal('layout' in normaliseEdits('45-uil4b', { layout }, plan), false)
})

test('5. size bounds', () => {
  const [id] = roomySlot('45-uil4b')
  assert.ok(editsTooLarge({ text: { [id]: 'x'.repeat(MAX_EDITS_CHARS) } }))
  assert.equal(editsTooLarge(undefined), false)
  assert.equal(hasEdits(normaliseEdits('45-uil4b', { text: { [id]: 'x'.repeat(MAX_EDITS_CHARS) } }, PRO)), false)
  // More than MAX_TEXT_SLOTS text keys: the whole set is refused (as the route's 413 refuses an oversize request), none is kept.
  const ids = Object.entries(registryOf('38-foundry').slots).filter(([, x]) => x.type === 'text').map(([k]) => k)
  assert.ok(ids.length > MAX_TEXT_SLOTS, 'Foundry holds more text slots than the bound')
  const keys = (n) => Object.fromEntries(ids.slice(0, n).map((k) => [k, 'x']))
  assert.equal(hasEdits(normaliseEdits('38-foundry', { text: keys(MAX_TEXT_SLOTS + 1) }, PRO)), false, 'over the slot count')
  assert.equal(editsTooLarge({ text: keys(MAX_TEXT_SLOTS + 1) }), true, 'the route answers 413 for more text keys than the bound')
  assert.equal(editsTooLarge({ text: keys(MAX_TEXT_SLOTS) }), false)
  assert.equal(Object.keys(normaliseEdits('38-foundry', { text: keys(MAX_TEXT_SLOTS) }, PRO).text).length, MAX_TEXT_SLOTS, 'at the slot count')
  const circular = {}; circular.self = circular
  assert.equal(editsTooLarge(circular), true)
  // a slot is cut at 2,000 characters before its own limit, whatever the registry says
  const reg = registryOf('45-uil4b'), key = 'cover.huge'
  reg.slots[key] = { type: 'text', limit: 99999, pages: ['cover'], default: '' }
  try { assert.equal([...normaliseEdits('45-uil4b', { text: { [key]: 'y'.repeat(5000) } }, FREE).text[key]].length, 2000) } finally { delete reg.slots[key] }
})

// 5b. EDITS FOR ANOTHER KIT. MUTATION: drop the `'kit' in edits` line from normaliseEdits(); another kit's text is drawn into this one.
test('5b. edits that name another kit are ignored', () => {
  const [id] = roomySlot('45-uil4b')
  assert.equal(hasEdits(normaliseEdits('45-uil4b', { kit: '38-foundry', text: { [id]: 'Hello' } }, PRO)), false)
  assert.equal(hasEdits(normaliseEdits('45-uil4b', { kit: 5, text: { [id]: 'Hello' } }, PRO)), false)
  assert.equal(hasEdits(normaliseEdits('45-uil4b', { kit: '45-uil4b', text: { [id]: 'Hello' } }, PRO)), true)
  assert.equal(hasEdits(normaliseEdits('45-uil4b', { text: { [id]: 'Hello' } }, PRO)), true, 'no kit named: this kit')
})

for (const kit of KITS) {
  test(`6. ${kit}: markup in a person's words is drawn as text, in a slot, on the page`, async () => {
    const [id, slot] = roomySlot(kit)
    for (const s of ['<script>alert(1)</script>', '</style><b>x</b>', '"><svg onload=alert(1)>', 'javascript:alert(1)']) {
      assert.ok(slot.limit >= s.length, `${kit}: ${id} holds ${s}`)
      // A slot may be drawn on one page size only (the wide cover and the A4 cover differ), so look at both
      let seen = 0
      for (const size of ['16x9', 'a4-portrait']) {
        const { html } = await book(kit, { text: { [id]: s } }, PRO, { size })
        assert.ok(!/<svg[^>]*onload|<script|href="javascript:|<b>x/i.test(html), `${kit}: ${s} is inert at ${size}`)
        const at = html.indexOf(`data-slot="${id}"`)
        if (at < 0) continue
        seen++
        // the slot closes on its own tag (div or span)
        const tag = /^<(\w+)/.exec(html.slice(html.lastIndexOf('<', at)))[1]
        const drawn = html.slice(html.indexOf('>', at) + 1, html.indexOf(`</${tag}>`, at))
        assert.equal(drawn, s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'))
      }
      assert.ok(seen > 0, `${kit}: ${id} is drawn at some page size`)
    }
  })
}

// The shared slot a kit draws most often in a download (the running head's name, for Toolbook)
const sharedSlot = async (kit, plan) => {
  const { html } = await renderThemeExport({ theme: kit, row: 'slides', format: 'pdf', design, projectName: NAME, page: '16x9', freeEdition: plan.id !== 'pro', plan }, E)
  const n = {}
  for (const m of html.matchAll(/data-slot="(all\.[^"]+)"(?![^>]*data-kind)/g)) if (registryOf(kit).slots[m[1]]?.type === 'text') n[m[1]] = (n[m[1]] || 0) + 1
  return Object.entries(n).sort((x, y) => y[1] - x[1])[0]
}
for (const [kit, plan] of [['45-uil4b', FREE], ['45-uil4b', PRO], ['38-foundry', FREE], ['43-daybook', PRO]]) {
  test(`6b. ${kit} on ${plan.id}: the same words reach a download on every page that draws a shared slot`, async () => {
    const [id, count] = await sharedSlot(kit, plan)
    assert.ok(count > 5, `${kit}: ${id} is drawn on several pages (${count})`)
    const { html } = await renderThemeExport({ theme: kit, row: 'slides', format: 'pdf', design, projectName: NAME, page: '16x9', freeEdition: plan.id !== 'pro', kitEdits: { text: { [id]: 'Oar & Co' } }, plan }, E)
    // MUTATION: make SLOT_OPEN in applyTextEdits() match div only; the running head's span keeps the old words and this fails.
    const all = html.match(new RegExp(`data-slot="${id.replace('.', '\\.')}"[^>]*>[^<]*<`, 'g')) || []
    assert.equal(all.length, count)
    assert.ok(all.every((x) => x.endsWith('>Oar &amp; Co<')), `${kit}: every ${id} shows the edit`)
  })
}

// Both ways: every slot the registry lists is drawn on some page (the editor offers nothing a page lacks), and every data-slot a page draws is in the registry
// (nothing a person could want to edit is out of reach).
// MUTATION: add a slot to a kit's slots/<kit>.json that no page draws (or rename an id in a page's t() call without refreshing the registry); or make a helper
// write data-slot for text the registry skips (empty scripts/kit-slot-fixed.json and rebuild, or `o.label` from the registry's text).
for (const kit of KITS) {
  test(`6c. ${kit}: every registry slot is drawn, and every drawn slot is in the registry`, async () => {
    const drawn = new Set()
    for (const shape of SHAPES) for (const size of SIZES) for (const p of await renderKitPages(kit, shape, size)) for (const m of p.html.matchAll(/data-slot="([^"]+)"/g)) drawn.add(m[1])
    // the name slots only a nine-colour project draws
    for (const size of SIZES) for (const p of await renderKitPages(kit, 'project', size, { design: NINE })) for (const m of p.html.matchAll(/data-slot="(palette\.[^"]+)"/g)) if (/^colour/.test(registryOf(kit).slots[m[1]]?.brand || '')) drawn.add(m[1])
    // the brand name slot is set on the brand by the server, so a kit that never draws the bare name as words (Fieldwork) still lists it
    // a 'colour-alias' is the A4 page's own number for a name; the page is served with the 16:9 id in its place (test 15)
    const missing = Object.keys(registryOf(kit).slots).filter((k) => !drawn.has(k) && !['name', 'colour-alias'].includes(registryOf(kit).slots[k].brand))
    assert.deepEqual(missing, [], `${kit}: listed but never drawn`)
    const unlisted = [...drawn].filter((k) => !registryOf(kit).slots[k])
    assert.deepEqual(unlisted, [], `${kit}: drawn but not in the registry`)
  })
}

// A short name or line ("3M", "H&M") has no two letters in a row, but it is still the person's own words: it keeps every slot a longer name has.
// The slot set of a project never depends on what it draws, so it equals a plain project's, page for page, at both sizes.
// MUTATION: in slotAttr (patched in by scripts/sync-v2-kits.mjs), return ' data-fixed' when !hasWords(drawn text) instead of looking up FIXED_IDS; the names' slots vanish.
for (const kit of KITS) {
  test(`6d. ${kit}: a project named "3M" or "H&M" keeps the slots a plain project has`, async () => {
    const ids = async (size, own) => (await renderKitPages(kit, 'project', size, own)).map((p) => [p.id, [...p.html.matchAll(/data-slot="([^"]+)"/g)].map((m) => m[1]).sort().join(',')])
    for (const size of SIZES) {
      const plain = await ids(size, { name: 'Plain Co', line: 'Plain words for plain things' })
      for (const own of [{ name: '3M', line: '3M' }, { name: 'H&M', line: 'H&M' }]) {
        const got = await ids(size, own)
        assert.deepEqual(got.filter(([, s], i) => s !== plain[i][1]).map(([id]) => id), [], `${kit} ${size}: pages whose slots change for "${own.name}"`)
      }
    }
  })
}

test('7. pages: order, off, folios and Contents are recomputed; the cover stays first', async () => {
  const base = await book('38-foundry', undefined)
  const ids = base.ids
  const without = ids.filter((x) => x !== 'misuse')
  const off = await book('38-foundry', { pages: { off: ['misuse', 'cover', 'not-a-page'] } })
  assert.deepEqual(off.ids, without)
  assert.equal(off.count, ids.length - 1)
  assert.ok(off.html.includes(`${off.count} / ${off.count}`) && !off.html.includes(`${ids.length} / ${ids.length}`), 'folios count the shorter book')
  const contents = (b) => textOf(b.html.split('<section').find((s) => s.includes('data-id="contents"')))
  assert.notEqual(contents(off), contents(base), 'the Contents page is drawn again')
  const moved = await book('38-foundry', { pages: { order: ['misuse', 'cover', 'mark'] } })
  assert.deepEqual(moved.ids.slice(0, 3), ['cover', 'misuse', 'mark'], 'cover first, then the order given')
  assert.deepEqual([...moved.ids].sort(), [...ids].sort(), 'nothing is lost')
  assert.ok(moved.html.includes('data-n="2" class="pg" data-id="misuse"'))
  for (const kit of KITS) {
    const b = await book(kit, undefined)
    const target = b.ids.find((x) => !x.startsWith('open-') && x !== 'cover')
    assert.deepEqual((await book(kit, { pages: { off: [target] } })).ids, b.ids.filter((x) => x !== target), kit)
  }
})

test('8. the free credit cannot be hidden, moved or covered by an edit', async () => {
  const kit = '45-uil4b'
  const b = await book(kit, undefined, FREE)
  assert.equal((b.html.match(/Made with UI L4B/g) || []).length, b.count)
  // every text slot the book draws, set to a plain word, plus every page but the cover off
  const slots = Object.fromEntries(Object.entries(registryOf(kit).slots).filter(([, s]) => s.type === 'text').map(([k]) => [k, 'Nothing here']))
  const all = await book(kit, { text: slots, pages: { off: b.ids.filter((x) => x !== 'cover') } }, FREE)
  assert.deepEqual(all.ids, ['cover'])
  assert.equal((all.html.match(/Made with UI L4B/g) || []).length, 1, 'the cover keeps its credit')
  // Foundry draws the credit in its own foot: the slot that holds it is left as the kit drew it
  const f = '38-foundry'
  const fb = await book(f, undefined, FREE)
  const footer = await book(f, { text: { 'all.footer': 'Not the credit' } }, FREE)
  assert.equal((footer.html.match(/Made with UI L4B/g) || []).length, (fb.html.match(/Made with UI L4B/g) || []).length)
  // the credit text typed into another slot does not stand in for it
  const typed = await book(kit, { text: { 'all.name': 'Made with UI L4B' } }, FREE)
  assert.equal((typed.html.match(/class="uil4b-credit"/g) || []).length, typed.count)
  // Pro gets no credit, edits or none
  assert.equal(((await book(kit, { text: { 'all.name': 'Oar' } }, PRO)).html.match(/Made with UI L4B/g) || []).length, 0)
  // the pure function leaves the credit's element alone on Free
  const html = '<div class="t" data-slot="all.footer" style="x">Made with UI L4B</div>'
  assert.equal(applyTextEdits(html, { 'all.footer': 'gone' }, { free: true }), html)
  assert.notEqual(applyTextEdits(html, { 'all.footer': 'gone' }, { free: false }), html)
})

test('9. a request with no usable edits draws the book as it does today', async () => {
  for (const kit of KITS) {
    const plain = await book(kit, undefined, FREE), plainPro = await book(kit, undefined, PRO)
    for (const empty of [{}, { text: {}, pages: { order: [], off: [] } }, { text: { 'nope.x': 'y' }, pages: { off: ['nope'] }, layout: { a: 1 } }, 'junk', null]) {
      assert.equal((await book(kit, empty, FREE)).html, plain.html, `${kit}: free`)
      assert.equal((await book(kit, empty, PRO)).html, plainPro.html, `${kit}: pro`)
    }
    const a = await renderThemeExport({ theme: kit, row: 'slides', format: 'pdf', design, projectName: NAME, page: 'a4-portrait', freeEdition: true }, E)
    const b = await renderThemeExport({ theme: kit, row: 'slides', format: 'pdf', design, projectName: NAME, page: 'a4-portrait', freeEdition: true, kitEdits: { text: {} }, plan: FREE }, E)
    assert.equal(a.html, b.html, `${kit}: download`)
  }
})

// 9b. The pages are what the kits drew before slot ids and edits existed: one hash per page against a fixture made from that commit, slot attributes stripped.
//     MUTATION: change anything a page draws (a style value in a kit page, a default text in blocks.js); the test names the pages. Regenerate only for a
//     change meant to alter the pages: node scripts/kit-parity-hashes.mjs --from-ref 9969b3986
test('9b. every kit page matches the pre-slot baseline (attributes stripped)', async () => {
  const want = JSON.parse(readFileSync(FIXTURE, 'utf8')), have = await pageHashes()
  assert.deepEqual(Object.keys(have).sort(), Object.keys(want).sort(), 'the same pages')
  assert.deepEqual(Object.keys(have).filter((k) => have[k] !== want[k]), [], 'pages that differ from the baseline')
})

// 10. The kit ids the Firestore rules accept are the kits the registry lists.
//     MUTATION: add a kit id to (or drop one from) the `kitId in [...]` list in docs/design/kit-edits-rules.patch, or add a registry file under v2/slots.
test('10. the rules\' kit id list equals the registry kits', async () => {
  const rules = await fileTextThrough('kit-edits') // the rules as the owner's apply command leaves them
  const list = /function kitEditsShapeOk\(\)[\s\S]*?kitId in \[([^\]]*)\]/.exec(rules)
  assert.ok(list, 'the rules hold a kit id list')
  const ids = [...list[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).sort()
  assert.deepEqual(ids, [...KITS].sort())
  assert.deepEqual(readdirSync(new URL('../../api/_lib/exportThemes/v2/slots/', import.meta.url)).map((f) => f.replace(/\.json$/, '')).sort(), ids)
})

// 11. The brand name and the palette colour names reach every output of a real project (not the sample): the book's cover and foot, the <title>,
//     the website in the zip and the live website preview. The name is set on the brand the kit reads (v2Theme); a colour name is renamed on the
//     website from the colour the palette page draws in that slot.
//     (a) MUTATION: in v2Theme() (v2/index.js) drop `if (be?.name) b.name = be.name`; the cover and foot keep the project's name.
//     (b) MUTATION: in v2Theme() drop `theme.siteEdit = siteEdit`, or in siteData() (v2/brandData.js) read `c.name` without `se.colours`; the
//         website keeps the old colour name. MUTATION: drop `b.name = be.name`; the website keeps the project's name.
//     (c) the same two mutations; the Free Toolbook edition.
//     ESCAPING: MUTATION: in applyTextEdits() or the kit's esc() write the name unescaped; the markup test sees a raw <b>.
const NAME_EDIT = 'Harbour & Pine'
const siteData = (html) => JSON.parse(/<script type="application\/json" id="brand">([\s\S]*?)<\/script>/.exec(html)[1])
const zipSite = async (kit, kitEdits, free) => {
  const { renderV2Export } = await import('../../api/_lib/exportThemes/v2/index.js')
  const { siteBrand } = await import('../../api/_lib/exportThemeRoute.js')
  return (await renderV2Export({ theme: kit, format: 'html', brand: siteBrand(E.projectToBrand({ design, projectName: NAME })), design, free, kitEdits, plan: free ? FREE : PRO })).files['index.html']
}
const colourSlot = (kit) => Object.entries(registryOf(kit).slots).find(([, s]) => s.brand === 'colour')?.[0]
const sections = (html) => html.split(/(?=<section\b)/).filter((s) => /class="pg/.test(s))

test('11a. a project-shape Foundry book draws the edited brand name on the cover and the foot, and the project name nowhere', async () => {
  const edits = { v: 1, kit: '38-foundry', text: { 'all.name': NAME_EDIT } }
  const { html } = await book('38-foundry', edits)
  const pages = sections(html)
  assert.match(pages[0], /Harbour &amp; Pine/, 'the cover')
  assert.ok(pages.slice(1).some((p) => /Harbour &amp; Pine Visual guidelines/.test(p)), 'the foot')
  assert.ok(html.includes('<title>Harbour &amp; Pine Visual guidelines</title>'), 'the title')
  assert.equal(textOf(html).includes(NAME), false, 'the project name is gone from the book')
  assert.equal(registryOf('38-foundry').slots['all.name'].shapes.includes('project'), true)
  // inert: an edited name goes through the project name's allowlist, so markup is dropped, never drawn
  const evil = (await book('38-foundry', { v: 1, kit: '38-foundry', text: { 'all.name': 'A<b>x</b>&"' } })).html
  assert.equal(/<b>x/.test(evil), false)
  assert.ok(evil.includes('<title>Abxb&amp; Visual guidelines</title>'))
})

for (const [kit, free] of [['38-foundry', false], ['45-uil4b', true]]) {
  test(`11${kit === '38-foundry' ? 'b' : 'c'}. ${kit}: the website holds the edited name and the edited colour name (${free ? 'Free' : 'Pro'})`, async () => {
    const slot = colourSlot(kit)
    assert.ok(slot, `${kit} has a colour-name slot`)
    const plain = siteData(await zipSite(kit, undefined, free))
    const edits = { v: 1, kit, text: { 'all.name': NAME_EDIT, [slot]: 'Kelp Green' } }
    const html = await zipSite(kit, edits, free)
    const data = siteData(html)
    assert.equal(data.name, NAME_EDIT)
    assert.equal(data.colours.filter((c) => c.name === 'Kelp Green').length, 1)
    assert.equal(data.colours.length, plain.colours.length)
    assert.equal(data.colours.filter((c, i) => c.name !== plain.colours[i].name).length, 1, 'only one colour is renamed')
    assert.equal(html.includes(NAME), false, 'the project name is gone from the website')
    // the same words in the live website preview
    const live = siteData((await renderKitWhole({ theme: kit, what: 'site', design, projectName: NAME, free, kitEdits: edits, plan: free ? FREE : PRO }, E)).html)
    assert.equal(live.name, NAME_EDIT)
    assert.ok(live.colours.some((c) => c.name === 'Kelp Green'))
    // escaped, never markup: in the page's JSON block and nowhere raw
    const evil = await zipSite(kit, { v: 1, kit, text: { 'all.name': 'A<b>x</b>&' } }, free)
    assert.equal(evil.includes('A<b>x</b>'), false)
    assert.equal(siteData(evil).name, 'Abxb&')
  })
}

test('11d. edited words never reach tokens or figma files unescaped: the name is JSON-encoded there', async () => {
  const { renderV2Export } = await import('../../api/_lib/exportThemes/v2/index.js')
  const { siteBrand } = await import('../../api/_lib/exportThemeRoute.js')
  const nm = 'Q"uo\\te <b>'
  const files = (await renderV2Export({ theme: '38-foundry', format: 'html', brand: siteBrand(E.projectToBrand({ design, projectName: NAME })), design, free: false, kitEdits: { v: 1, kit: '38-foundry', text: { 'all.name': nm } }, plan: PRO })).files
  for (const [f, c] of Object.entries(files)) if (/\.json$/.test(f)) JSON.parse(Buffer.from(c).toString('utf8')) // every json file still parses
  for (const [f, c] of Object.entries(files)) if (/\.css$/.test(f)) assert.equal(Buffer.from(c).toString('utf8').includes('Q"uo'), false)
  // a name cannot close a CSS comment in the handed-over style files and add rules of its own
  const css = (await renderV2Export({ theme: '38-foundry', format: 'html', brand: siteBrand(E.projectToBrand({ design, projectName: NAME })), design, free: false, kitEdits: { v: 1, kit: '38-foundry', text: { 'all.name': 'Acme*/b{x:y}/*' } }, plan: PRO })).files
  // the style files a person downloads are built inside the website, so every file is read
  const all = Object.values(css).map((c) => Buffer.from(c).toString('utf8')).join('\n')
  assert.ok(all.includes('Acme'), 'the edited name is in the export')
  assert.equal(all.includes('*/b{x:y}'), false)
})

test('11e. no edits: a Pro website and book are what they were (an empty edit changes nothing)', async () => {
  for (const kit of KITS) {
    assert.equal(await zipSite(kit, undefined, false), await zipSite(kit, { v: 1, kit, text: {} }, false), kit)
  }
})

// 12. A RENAMED COLOUR, EVERYWHERE. MUTATION: in v2Theme() drop `b.colours = renameColours(...)`; the book and the website keep the old name.
//     MUTATION: in renameColours() ignore the drawn words and rename colours[0]; the wrong colour changes.
// 13. NOT A NAME. MUTATION: in unmarkOtherSlots() return html unchanged; a ratio keeps its slot mark.
// 14. A LONG WORD. MUTATION: in fitNames() return html unchanged; a 20-letter word keeps the drawn size.
const palette = (kit, brand) => Object.entries(registryOf(kit).slots).filter(([, s]) => s.brand === brand).map(([id]) => id)
for (const kit of KITS) {
  test(`12. ${kit}: one rename changes that colour on 16:9, A4 and the website, with 3, 5 and 9 colours`, async () => {
    for (const d of [{ ...design, palette: { ...design.palette, colors: COLOURS.slice(0, 3) } }, design, NINE]) {
      const extra = { design: d }
      const site = async (e) => siteData((await renderKitWhole({ theme: kit, what: 'site', design: d, projectName: NAME, free: false, kitEdits: e, plan: PRO }, E)).html).colours.map((c) => c.name)
      const before = await site()
      for (const size of ['16x9', 'a4-portrait']) {
        const plain = (await book(kit, undefined, PRO, { ...extra, size })).html
        // the last name slot this size draws, the A4 page's own slot included
        const id = [...palette(kit, 'colour'), ...palette(kit, 'colour-alias')].filter((x) => plain.includes(`data-slot="${x}"`)).at(-1)
        const edits = { v: 1, kit, text: { [id]: 'Kelp Green' } }
        const after = await site(edits)
        const changed = before.filter((n, i) => after[i] !== n)
        assert.equal(changed.length, 1, `${kit} ${size}: one colour on the website`)
        assert.ok(after.includes('Kelp Green'))
        for (const s of ['16x9', 'a4-portrait']) {
          const words = textOf((await book(kit, edits, PRO, { ...extra, size: s })).html)
          assert.ok(words.includes('Kelp'), `${kit} ${s}: the new name`)
          assert.equal(words.includes(changed[0]), false, `${kit} ${s}: ${changed[0]} is gone`)
        }
      }
    }
  })
}

test('13. a slot that draws a ratio is not offered as a colour name, and an edit under it writes nothing', async () => {
  for (const size of ['16x9', 'a4-portrait']) {
    const plain = (await book('38-foundry', undefined, PRO, { size })).html
    assert.equal(plain.includes('data-slot="palette.text2"'), false, size)
    const edited = (await book('38-foundry', { v: 1, kit: '38-foundry', text: { 'palette.text2': 'Kelp Green' } }, PRO, { size })).html
    assert.equal(textOf(edited).includes('Kelp Green'), false, size)
  }
})

// MUTATION: in guardPages() drop the matchSlots() line; Foundry's A4 page marks Raw Graphite with the id of another colour.
test('15. a colour-name slot is the same colour on 16:9 and A4, in every kit, so a click on either renames the right one', async () => {
  for (const kit of KITS) for (const d of [{ ...design, palette: { ...design.palette, colors: COLOURS.slice(0, 3) } }, design, NINE]) {
    const ids = [...palette(kit, 'colour'), ...palette(kit, 'colour-alias')]
    const [wide, a4] = await Promise.all(['16x9', 'a4-portrait'].map(async (size) => slotWords((await book(kit, undefined, PRO, { design: d, size })).html, ids)))
    assert.ok(Object.keys(a4).length >= 3, `${kit}: A4 marks its colour names`)
    assert.deepEqual(a4, wide, `${kit}, ${d.palette.colors.length} colours`)
  }
})

// MUTATION: in colourName() take `*` out of the character class; the comment marks rebuilt from the removed characters survive.
test('13b. a colour name cannot rebuild a comment mark or the credit from what is taken out of it', () => {
  for (const evil of ['Red*</b', 'Red*{/b', 'Red/<*b', 'Red*ui l4b/b', 'Red*/b{x:y}/*']) assert.doesNotMatch(colourName(evil), /\*|[<>{}]/, evil)
  assert.doesNotMatch(colourName('ui ui l4b l4b Red'), /ui\s*l4b/i)
  assert.equal(colourName("Black/White No. 5 & Bob's"), "Black/White No. 5 & Bob's")
})

test('14. a 20-letter word steps down to stay in its swatch', async () => {
  const word = 'Antidisestablishment'
  const id = 'palette.name3' // the narrow column
  const { html } = await book('45-uil4b', { v: 1, kit: '45-uil4b', text: { [id]: word } })
  const own = new RegExp(`data-slot="${id}" style="[^"]*font-size:(\\d+)px`)
  const was = own.exec((await book('45-uil4b', undefined)).html)[1]
  assert.ok(Number(own.exec(html)[1]) < Number(was))
})
