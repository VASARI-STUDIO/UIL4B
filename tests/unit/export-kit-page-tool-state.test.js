// A tool's PNG draws the tool's own state: the Semantic Colour roles (design.states) and the Tints scale (design.tints.scale) reach the
// page the server draws, and what the server reads of them is bounded.
//
// MUTATIONS (each turns the tests named red):
//   1. exportDocument.js documentDesign drops `states`                       -> "documentDesign carries the roles and the tint scale"
//   2. exportDocument.js documentDesign drops `tints`                        -> the same test
//   3. brandFromProject.js cleanDesign stops passing `states` through         -> "edited roles change the status page of the kits that draw state colours"
//   4. a kit's tints page stops reading theme.source.tintScale (any of the
//      three edits listed in scripts/sync-v2-kits.mjs PATCHES)               -> "a custom tint scale reaches the tints page of each kit"
//   5. brandFromProject.js cleanTintScale accepts a non-hex entry            -> "a bad tint scale or role choice is dropped, not drawn"
//   6. exportKitPage.js stops mapping a contrast BrandInputError to 422 (its message pattern) -> "a role the dark ground cannot carry..."
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { renderThemeKitPage, loadEngine } from '../../api/_lib/exportThemeRoute.js'
import { requestThemeExport, requestKitPage } from '../../src/utils/exportThemeRequest.js'
import { cleanPageStates } from '../../api/_lib/exportThemes/brandFromProject.js'
import { documentDesign } from '../../src/utils/exportDocument.js'
import { kitPageFor, kitPageIsStandIn } from '../../src/config/kitToolPages.js'
import { KIT_MENU } from '../../src/config/exportKitMenu.js'
import { semanticShades } from '../../src/data/semanticPresets.js'

mock.method(console, 'warn', () => {})
mock.method(console, 'error', () => {})
const E = await loadEngine()

const base = { palette: { base: '#2E7BB8', harmony: 'auto', colors: ['#2E7BB8', '#06070A', '#F2B544', '#EEF3F8'] }, fonts: { heading: { family: 'Barlow Condensed', weight: 700, category: 'sans-serif' }, body: { family: 'Roboto', weight: 400, category: 'sans-serif' } } }
// Eleven steps no colour system would draw by itself, so a hit in the page can only have come from the request.
const SCALE = ['#FAF0FF', '#EBD2FB', '#DCB4F6', '#CD96F1', '#BE78EC', '#AF5AE7', '#9A47CF', '#8534B7', '#70219F', '#5B0E87', '#46006F']
const pageOf = async (theme, tool, design) => (await renderThemeKitPage({ theme, pageId: kitPageFor(tool, theme), design, projectName: 'Probe', free: false }, E)).html
const has = (html, hex) => html.toUpperCase().includes(hex.toUpperCase())

test('documentDesign carries the roles and the tint scale', () => {
  const out = documentDesign({ ...base, states: { success: 2, info: { custom: 120 } }, tints: { scale: SCALE, lumBias: 1 } }, { withTool: true })
  assert.deepEqual(out.states, { success: 2, info: { custom: 120 } })
  assert.deepEqual(out.tints, { scale: SCALE })
  assert.equal(documentDesign(base, { withTool: true }).tints, undefined)
})

// The whole-kit book, the site and the theme files must not carry the tool's state: roles a person set could make a kit's dark ground refuse them.
test('only the kit-page request carries the roles and the tint scale', async () => {
  const design = { ...base, states: { warning: 4 }, tints: { scale: SCALE } }
  const loadAuth = async () => ({ auth: { currentUser: { getIdToken: async () => 'token' } } })
  const bodies = []
  const fetchImpl = async (url, init) => { bodies.push(JSON.parse(init.body)); return { ok: false, status: 500, headers: { get: () => null }, json: async () => ({}) } }
  await requestThemeExport({ theme: '38-foundry', row: 'book', format: 'pdf', design, projectName: 'P' }, { loadAuth, fetchImpl })
  await requestKitPage({ theme: '38-foundry', pageId: 'pairs', design, projectName: 'P' }, { loadAuth, fetchImpl })
  assert.equal(bodies.length, 2)
  assert.equal('states' in bodies[0].design || 'tints' in bodies[0].design, false, 'the whole-kit request carries the tool state')
  assert.deepEqual(bodies[1].design.states, { warning: 4 })
  assert.deepEqual(bodies[1].design.tints, { scale: SCALE })
})

test('edited roles change the status page of the kits that draw state colours', async () => {
  const custom = { success: 3, warning: 3, error: 2, info: { custom: 280 } }
  const shades = semanticShades(custom)
  // Toolbook and Daybook map Semantic to a page that does not draw the state colours, so edited roles cannot show there (an open product question).
  const NO_STATE_COLOURS = { '45-uil4b': 'colour-roles', '43-daybook': 'pairs' }
  for (const [id, page] of Object.entries(NO_STATE_COLOURS)) assert.equal(kitPageFor('semantic', id), page, `${id}: Semantic maps to a different page now; add it to the drawn kits`)
  for (const kit of KIT_MENU.filter((k) => !NO_STATE_COLOURS[k.id])) {
    const plain = await pageOf(kit.id, 'semantic', base)
    const edited = await pageOf(kit.id, 'semantic', { ...base, states: custom })
    assert.notEqual(edited, plain, `${kit.id}: the page is the same with edited roles`)
    assert.ok(Object.values(shades).some((row) => row.some((hex) => has(edited, hex))), `${kit.id}: none of the edited role colours is on the page`)
  }
})

test('a role the dark ground cannot carry is refused with the message exportKitPage.js turns into a 422 contrast answer', async () => {
  // Warning preset 4 on the dark ground is 3.79:1 against the 4.5:1 the page needs.
  await assert.rejects(pageOf('38-foundry', 'semantic', { ...base, states: { warning: 4 } }), (e) => e.name === 'BrandInputError' && /\bContrast #[0-9A-F]{6} on #[0-9A-F]{6} is [\d.]+:1, needs/i.test(e.message))
})

test('the kit pages read the cleaned roles: an extra key on a custom role is not passed on', () => {
  const out = cleanPageStates({ success: { custom: 120, extra: 'x' }, warning: 3, baseStep: '500', infoHue: 'purple', extra: 1, error: 99 })
  assert.deepEqual(out, { success: { custom: 120 }, warning: 3, infoHue: 'purple', baseStep: '500' })
  assert.deepEqual(cleanPageStates({ baseStep: '123' }), {})
})

test('a custom tint scale reaches the tints page of each kit', async () => {
  for (const kit of KIT_MENU) {
    if (kitPageIsStandIn('tints', kit.id)) continue // Toolbook has no tints page; its colour roles page is not drawn from the scale
    const html = await pageOf(kit.id, 'tints', { ...base, tints: { scale: SCALE } })
    assert.ok(SCALE.some((hex) => has(html, hex)), `${kit.id}: no step of the custom scale is on the tints page`)
    const without = await pageOf(kit.id, 'tints', base)
    assert.ok(!SCALE.some((hex) => has(without, hex)), `${kit.id}: the probe scale appears without being asked for`)
  }
})

test('a bad tint scale or role choice is dropped, not drawn', async () => {
  const bad = { ...base, tints: { scale: ['#FAF0FF', 'red', '<script>', '#EBD2FB', '#DCB4F6'] }, states: { success: 99, warning: -1, error: 'x', info: { custom: 'a' }, infoHue: 'green', extra: 1 } }
  for (const kit of KIT_MENU) {
    const html = await pageOf(kit.id, 'tints', bad)
    assert.equal(html, await pageOf(kit.id, 'tints', base), `${kit.id}: a bad scale changed the page`)
    assert.ok(!/<script/i.test(html.replace(/<meta[^>]*Content-Security-Policy[^>]*>/i, '')), `${kit.id}: markup from the scale reached the page`)
  }
  const tooLong = { ...base, tints: { scale: Array.from({ length: 40 }, () => '#123456') } }
  assert.equal(await pageOf('38-foundry', 'tints', tooLong), await pageOf('38-foundry', 'tints', base))
})

test('Toolbook has no tints page, and says which page its Tints download is', () => {
  assert.equal(kitPageIsStandIn('tints', '45-uil4b'), true)
  assert.equal(kitPageFor('tints', '45-uil4b'), 'colour-roles')
  assert.equal(kitPageIsStandIn('tints', '38-foundry'), false)
  assert.equal(kitPageIsStandIn('palette', '45-uil4b'), false)
  assert.equal(kitPageIsStandIn('__proto__', '45-uil4b'), false)
})
