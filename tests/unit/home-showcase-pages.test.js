// THE PAGE PICKER'S PLACES: every page it can show exists, is the size it says, and carries the right plan.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { KIT_MENU } from '../../src/config/exportKitMenu.js'
import { FREE_KIT } from '../../src/data/exportThemes.js'
import { DEFAULT_KIND_ID, SHOWCASE_KINDS, SHOWCASE_RUN, SHOWCASE_SLOTS, SHOWCASE_START, showcaseImage, viewerKit } from '../../src/components/home/showcaseImages.js'

/** The pixel size of a lossy or extended WebP, read from its header. */
function webpSize(file) {
  const b = fs.readFileSync(file)
  const kind = b.toString('ascii', 12, 16)
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
  if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]
  const bits = b.readUInt32LE(21)
  return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]
}

test('every page of every place is there, at the size the page reserves for it', () => {
  for (const place of SHOWCASE_SLOTS) {
    for (const { id } of SHOWCASE_KINDS) {
      for (const size of ['t', 'l']) {
        const image = showcaseImage(place, id, size)
        // Mutation: delete a file, or change a width in showcaseImages.js.
        assert.deepEqual(webpSize(`public${image.webp}`), [image.width, image.height], image.webp)
      }
    }
  }
})

test('no file is shipped that the picker cannot show', () => {
  const used = new Set(SHOWCASE_SLOTS.flatMap((p) => SHOWCASE_KINDS.flatMap(({ id }) => ['t', 'l'].map((s) => showcaseImage(p, id, s).webp))))
  const files = fs.readdirSync('public/home-showcase', { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
  assert.equal(files.length, used.size)
})

test('no page of a kit appears twice under one pill, bar the cover and the free kit\'s one type page', () => {
  for (const { id } of SHOWCASE_KINDS.filter((k) => k.id !== 'cover')) {
    const shown = SHOWCASE_SLOTS.map((p) => `${p.kit}/${p.pages[id]}`)
    // The free kit has a single page about type, so both of its brands show it, each in its own typeface.
    const again = id === 'type' ? 1 : 0
    // Mutation: give both Toolbook brands the palette page.
    assert.equal(new Set(shown).size, shown.length - again, `${id}: ${shown.join(' ')}`)
  }
  for (const p of SHOWCASE_SLOTS.filter((s) => s.tier === 'free')) {
    // Mutation: file the kit's colour opener under Typography.
    assert.equal(p.pages.type, 'type', p.id)
  }
  // Mutation: put Two Shores beside Kerbside in SHOWCASE_RUN.
  const free = SHOWCASE_RUN.flatMap((id, i) => (SHOWCASE_SLOTS.find((s) => s.brandId === id).tier === 'free' ? [i] : []))
  assert.ok(free.every((at, i) => !i || at - free[i - 1] > 1), 'the two type pages meet')
})

test('the row runs through real places once each, shows every kit, and starts where both sides have a page', () => {
  assert.equal(new Set(SHOWCASE_RUN).size, SHOWCASE_RUN.length)
  const places = SHOWCASE_RUN.map((id) => SHOWCASE_SLOTS.find((s) => s.brandId === id))
  // Mutation: misspell a brand in SHOWCASE_RUN.
  assert.ok(places.every(Boolean))
  assert.deepEqual([...new Set(places.map((p) => p.kit))].sort(), KIT_MENU.map((k) => k.name).sort())
  const start = SHOWCASE_RUN.indexOf(SHOWCASE_START)
  // Mutation: start on the first or the last brand.
  assert.ok(start > 0 && start < SHOWCASE_RUN.length - 1)
  // The line above the row says how many brands there are.
  const said = fs.readFileSync('src/components/home/HomeShowcase.jsx', 'utf8').match(/(\w+) sample brands, each/)[1]
  // Mutation: add a brand to the row and leave the line as it was.
  assert.equal(said, ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][SHOWCASE_RUN.length])
})

test('all four kits on sale are shown, in both shapes, and only the free one says Free', () => {
  const byName = new Map(KIT_MENU.map((k) => [k.name, k.id]))
  for (const place of SHOWCASE_SLOTS) {
    assert.ok(byName.has(place.kit), `${place.kit} is not a kit on sale`)
    // Mutation: mark a Pro kit free.
    assert.equal(place.tier, byName.get(place.kit) === FREE_KIT ? 'free' : 'pro', place.id)
  }
  for (const wide of [true, false]) {
    const shown = new Set(SHOWCASE_SLOTS.filter((p) => (p.ratio > 1) === wide).map((p) => p.kit))
    assert.deepEqual([...shown].sort(), [...byName.keys()].sort())
  }
  assert.equal(new Set(SHOWCASE_SLOTS.map((p) => p.brand)).size, SHOWCASE_SLOTS.length, 'each place has its own brand')
})

test('the viewer opens on the picked page and calls the brand a sample', () => {
  const kit = viewerKit(SHOWCASE_SLOTS[1], DEFAULT_KIND_ID)
  assert.equal(kit.items.length, SHOWCASE_KINDS.length)
  assert.equal(kit.items[kit.start].kind, SHOWCASE_KINDS.find((k) => k.id === DEFAULT_KIND_ID).label)
  assert.match(kit.brand, /sample brand/)
})
