// The Export menu's kit config (src/config/exportKitMenu.js) must agree with the kits it draws.
//  1. COUNTS: each kit's sample (Toolbook: its own sample book; the others: a customer's book with UI L4B as the customer) and own page names are as many as the kit's real pages (sample: the kit's own pagelist; own: what the
//     route draws for a customer's project). Break: add or drop one name in a kit's `names`.
//  2. OPENERS: a name that ends ", opener" sits on a real opener page (id starts "open-") and no other name does.
//     Break: move one name in `names` by a place.
//  3. WALL PICKS: lead, three, loud and first are real page numbers, with no page twice in a list.
//     Break: set a lead past the page count.
//  4. SWITCHES OFF: custom size, variations and A4 landscape are all off, and the shape tiles draw no landscape or custom tile.
//     Break: set any KIT_SWITCHES value to true, or add an a4-landscape key to KIT_SHAPES.
import test from 'node:test'
import assert from 'node:assert/strict'
import { KIT_MENU, KIT_SWITCHES, KIT_SHAPES, bookFor } from '../../src/config/exportKitMenu.js'
import { KIT_PRO_PAGES } from '../../src/config/exportThemePicker.js'
import { pages as pageList } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/pagelist.js'
import { v2Theme, v2PageCounts } from '../../api/_lib/exportThemes/v2/index.js'
import { uil4bBrand, UIL4B_DESIGN } from '../../scripts/export-templates/uil4b-project.mjs'
import { loadEngine } from '../../api/_lib/exportThemeRoute.js'

const FOLDER = { '45-uil4b': '45_uil4b', '38-foundry': '38_foundry', '42-fieldwork': '42_fieldwork', '43-daybook': '43_daybook' }
const DESIGN = { palette: { base: '#2F6B4F', harmony: 'auto', colors: ['#2F6B4F', '#1B1F1C', '#E9C46A', '#F4F1EA', '#C8553D'] }, fonts: { heading: { family: 'Young Serif', weight: 400, category: 'serif' }, body: { family: 'Commissioner', weight: 400, category: 'sans-serif' } } }

// Toolbook's sample is its own sample book. The other three are a customer's book with UI L4B as the customer, as the picture and
// site generators draw them (scripts/export-templates/uil4b-project.mjs).
const sampleIds = async (kit) => kit.slug !== 'toolbook' ? pageList(await v2Theme(kit.id, uil4bBrand(), UIL4B_DESIGN)).PRO : pageList((await import(`../../api/_lib/exportThemes/fonts/v2/03_themes/${FOLDER[kit.id]}/index.js`)).default).PRO
const ownIds = async (kit) => {
  const brand = (await loadEngine()).projectToBrand({ design: DESIGN, projectName: 'Tidewater Rowing' })
  return pageList(await v2Theme(kit.id, brand, DESIGN)).PRO
}

test('the menu has the four kits, each once, with a slug and a name', () => {
  assert.deepEqual(KIT_MENU.map((k) => k.slug), ['toolbook', 'foundry', 'fieldwork', 'daybook'])
  assert.deepEqual(KIT_MENU.map((k) => k.id), ['45-uil4b', '38-foundry', '42-fieldwork', '43-daybook'])
})

for (const kit of KIT_MENU) {
  test(`${kit.name}: a name for every real page, in the sample book and in a customer's`, async () => {
    const sample = await sampleIds(kit)
    const own = await ownIds(kit)
    assert.equal(kit.sample.names.length, sample.length, `${kit.name} sample: ${kit.sample.names.length} names, ${sample.length} pages`)
    // A customer's book is shorter than the sample and varies with what they have filled in, so its names are keyed by page id: every page
    // the route draws has one.
    assert.deepEqual(own.filter((id) => !kit.own.names[id]), [], `${kit.name} own: pages the route draws that have no name`)
    assert.ok(own.length <= KIT_PRO_PAGES[kit.id], `${kit.name} own: ${own.length} drawn pages`)
    assert.equal(bookFor(kit, own).names.length, own.length, 'bookFor gives one name per drawn page')
    assert.equal((await v2PageCounts(kit.id)).pro, KIT_PRO_PAGES[kit.id], 'the most pages the route can draw is the picker\'s table')
  })

  test(`${kit.name}: ", opener" names sit on opener pages and only there`, async () => {
    const ids = await sampleIds(kit)
    kit.sample.names.forEach((name, i) => {
      assert.equal(name.endsWith(', opener'), /^open-/.test(ids[i]), `${kit.name} sample page ${i + 1}: "${name}" is page "${ids[i]}"`)
    })
    for (const [id, name] of Object.entries(kit.own.names)) {
      assert.equal(name.endsWith(', opener'), /^open-/.test(id), `${kit.name} own page "${id}": "${name}"`)
    }
  })

  test(`${kit.name}: the wall picks are real page numbers, none twice in a list`, () => {
    for (const book of ['sample', 'own']) {
      const { lead, three, loud, first, names } = kit[book]
      const real = book === 'own' ? (id) => typeof id === 'string' && Object.hasOwn(names, id) : (n) => Number.isInteger(n) && n >= 1 && n <= names.length
      assert.ok(real(lead), `${book} lead ${lead}`)
      for (const [label, list] of [['three', three], ['loud', loud], ['first', first]]) {
        assert.ok(list.every(real), `${book} ${label}: ${list} past ${Object.keys(names).length || names.length} pages`)
        assert.equal(new Set(list).size, list.length, `${book} ${label} names a page twice`)
      }
      assert.equal(three.length, 3, `${book}: a phone shows three pages`)
    }
  })
}

test('the launch switches are all off, and the menu offers no custom, variation or A4 landscape shape', () => {
  assert.deepEqual({ ...KIT_SWITCHES }, { customSize: false, variations: false, a4Landscape: false })
  assert.deepEqual(Object.keys(KIT_SHAPES), ['16x9', 'a4-portrait'])
})
