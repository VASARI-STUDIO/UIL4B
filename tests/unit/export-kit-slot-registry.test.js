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
//     MUTATION: remove the 'Harlow Joinery' entry from SHARED_TEXT in slotOf (08_v2_book/lib/blocks.js) and Foundry's invoice rows fail.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { KITS } from '../../scripts/kit-render-pages.mjs'
import { buildRegistry, registryText, registryFile } from '../../scripts/kit-slot-registry.mjs'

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
