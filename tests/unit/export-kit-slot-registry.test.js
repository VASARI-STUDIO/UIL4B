// The committed slot registry of each v2 kit (api/_lib/exportThemes/v2/slots/<kit>.json) is what the pages draw today.
//  1. CURRENT: building the registry again in memory gives the committed file, byte for byte.
//     MUTATION: change a default text in a kit page (a t() call's h:) and the test names the kit; run `node scripts/kit-slot-registry.mjs` to refresh.
//  2. SHAPE: every slot has a type (text | logo | image), the pages that draw it and, for text, a limit of at least its own default.
//     MUTATION: in capacity() (scripts/kit-slot-registry.mjs) return limit: 1 and the limit check fails.
//  3. SHARED: every kit's running footer (Toolbook: its running head, the brand name) is one slot listing many pages (more than 5).
//     MUTATION: give the footer's t() call a page-local id (Foundry: the id: 'all.footer' in 38_foundry/pages.js chrome()) and "all.footer" disappears.
//  4. LOGO: every kit has at least one logo slot.
//     MUTATION: in rect() (08_v2_book/lib/blocks.js) stop typing a box that holds a mark as a logo and a kit ends up with none.
//  5. NO COPIES: text that repeats on more than 5 pages is one shared "all." slot (or fixed), never a slot per page.
//     MUTATION: empty scripts/kit-slot-shared.json (then rebuild the registries) and Foundry's invoice rows fail.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { KITS } from '../../scripts/kit-render-pages.mjs'
import { buildRegistry, registryText, registryFile } from '../../scripts/kit-slot-registry.mjs'

const FOLDER = { '38-foundry': '38_foundry', '42-fieldwork': '42_fieldwork', '43-daybook': '43_daybook', '45-uil4b': '45_uil4b' }
//  6. BRAND NAME: MUTATION: give a bare-name t() call a page-local id in a kit page (e.g. Daybook's cover) and the name check names it.
//  7. ID STEMS: MUTATION: name a slot from a code expression (rename an id to 'text-map-esc') and the id-stem check names it.
for (const kit of KITS) {
  test(`${kit}: the committed registry is current`, async () => {
    const r = await buildRegistry(kit)
    assert.equal(readFileSync(registryFile(kit), 'utf8').replace(/\r\n/g, '\n'), registryText(r), `${kit}: run node scripts/kit-slot-registry.mjs`)
    const slots = Object.entries(r.slots)
    assert.ok(slots.length > 100, 'a kit has slots')
    for (const [id, s] of slots) {
      assert.ok(['text', 'logo', 'image'].includes(s.type), `${id}: type`)
      assert.ok(s.pages.length > 0, `${id}: pages`)
      if (s.type === 'text') assert.ok(s.limit >= [...s.default].length, `${id}: limit under its own default`)
    }
    // Toolbook draws no foot line: its running head (the brand name) is the shared slot that repeats on every page
    const running = kit === '45-uil4b' ? 'all.name' : 'all.footer'
    assert.ok(r.slots[running] && r.slots[running].pages.length > 5, `${kit}: ${running} is one slot on many pages`)
    assert.ok(slots.some(([, s]) => s.type === 'logo'), `${kit}: has a logo slot`)
    // The bare brand name is one slot, all.name, wherever a kit draws it. Foundry and Fieldwork draw the name inside their logo and longer lines only,
    // so their minimums are low (Fieldwork has none); Daybook and Toolbook draw it as words on many pages.
    const MIN_NAME = { '38-foundry': 2, '42-fieldwork': 0, '43-daybook': 8, '45-uil4b': 22 }[kit]
    assert.ok((r.slots['all.name']?.pages.length || 0) >= MIN_NAME, `${kit}: all.name on at least ${MIN_NAME} pages`)
    const brand = (await import(`../../api/_lib/exportThemes/fonts/v2/03_themes/${FOLDER[kit]}/index.js`)).default.brand.name
    const bare = slots.filter(([id, s]) => s.type === 'text' && s.default.trim() === brand && id !== 'all.name').map(([id]) => id)
    assert.deepEqual(bare, [], `${kit}: the bare brand name "${brand}" is the one slot all.name, not these`)
    // Readable ids: "<page>.<stem>" with a stem of lower-case words and numbers; no fragment of the code that drew it
    const JUNK = /(^|-)(esc|map|ln|br|join|html|ctx|th|fn|arr|idx|str|tx|props|obj)(-|\d*$)|^(sl|d)\d+/
    for (const [id] of slots) {
      assert.match(id, /^[a-z0-9-]+\.[a-z0-9]+(-[a-z0-9]+)*$/, `${id}: id shape`)
      assert.ok(!JUNK.test(id.split('.')[1]), `${id}: stem reads as code`)
    }
    // the same default text drawn on many pages through per-page slots is one thing a person would have to edit again and again
    const pagesOf = new Map()
    for (const [id, s] of slots) {
      if (s.type !== 'text' || id.startsWith('all.')) continue
      const text = s.default.trim()
      if (!pagesOf.has(text)) pagesOf.set(text, new Set())
      for (const p of s.pages) pagesOf.get(text).add(p)
    }
    const copies = [...pagesOf].filter(([, p]) => p.size > 5).map(([text, p]) => `"${text}" on ${p.size} pages`)
    assert.deepEqual(copies, [], `${kit}: text repeated on many pages needs one shared all.<name> slot`)
  })
}

// COLOUR NAMES. Every colour-name slot holds a name as long as the app gives (24), or is a swatch measured narrower and named here.
//     MUTATION: in scripts/kit-slot-registry.mjs drop the COLOUR_NAME_LIMITS line in buildRegistry() and regenerate; Toolbook's 7 fails.
const NARROW = {
  '38-foundry': { 'palette.text-b2': 19, 'palette.text-b3': 19, 'palette.text-b4': 19, 'palette.text-b5': 19, 'palette.text-b6': 19, 'palette.text-b7': 19, 'palette.text-b8': 19 },
  '42-fieldwork': {},
  '43-daybook': { 'palette.text-d3': 16, 'palette.text-d4': 16, 'palette.text-d5': 20, 'palette.text-d6': 20, 'palette.text-d7': 16, 'palette.text-d8': 16, 'palette.text-d9': 16 },
  '45-uil4b': { 'palette.text-b2': 20, 'palette.text-b3': 17, 'palette.text-b4': 17, 'palette.text-b5': 18, 'palette.text-b6': 20, 'palette.text-b7': 23, 'palette.text-b8': 17, 'palette.text-b9': 17 },
}
test('every colour-name slot is long enough to rename a colour', () => {
  for (const [kit, narrow] of Object.entries(NARROW)) {
    const reg = JSON.parse(readFileSync(new URL(`../../api/_lib/exportThemes/v2/slots/${kit}.json`, import.meta.url), 'utf8'))
    const colours = Object.entries(reg.slots).filter(([, s]) => s.brand === 'colour')
    assert.ok(colours.length >= 6, `${kit}: colour-name slots`)
    for (const [id, s] of colours) assert.ok(s.limit >= (narrow[id] ?? 24), `${kit} ${id}: limit ${s.limit}`)
  }
})
