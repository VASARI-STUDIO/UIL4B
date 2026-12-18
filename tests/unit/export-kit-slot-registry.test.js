// The committed slot registry of each v2 kit (api/_lib/exportThemes/v2/slots/<kit>.json) is what the pages draw today.
//  1. CURRENT: building the registry again in memory gives the committed file, byte for byte.
//     MUTATION: change a default text in a kit page (a t() call's h:) and the test names the kit; run `node scripts/kit-slot-registry.mjs` to refresh.
//  2. SHAPE: every slot has a type (text | logo | image), the pages that draw it and, for text, a limit of at least its own default.
//     MUTATION: in capacity() (scripts/kit-slot-registry.mjs) return limit: 1 and the limit check fails.
//  3. SHARED: the footer and the logo are each one slot listing many pages.
//     MUTATION: give the footer's t() call a page-local id and "all.footer" disappears.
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
    assert.ok(r.slots['all.footer'] && r.slots['all.footer'].pages.length > 5, 'the footer is one slot on many pages')
  })
}
