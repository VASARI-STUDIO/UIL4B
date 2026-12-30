// A logo with one part drawn on top of another keeps both parts on every ground: a letter on a badge is never repainted into the badge.
import test from 'node:test'
import assert from 'node:assert/strict'
import { drawPaints } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/logo.js'
import { paintLayers } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/shape.js'
import { contrast } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/tones.js'

const open = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">'
const BADGE = `${open}<circle cx="60" cy="60" r="56" fill="#1D4ED8"/><path fill="#FACC15" d="M38 30H56V74H86V90H38Z"/></svg>`
const LEAF = `${open}<path fill="#14532D" d="M60 8C88 28 98 56 60 112C22 56 32 28 60 8Z"/><path fill="#F4B942" d="M12 40C34 40 48 58 52 96C28 90 12 70 12 40Z"/><path fill="#F4B942" d="M108 40C86 40 72 58 68 96C92 90 108 70 108 40Z"/></svg>`
const APART = `${open}<rect x="4" y="4" width="40" height="112" fill="#12161F"/><circle cx="90" cy="60" r="24" fill="#F2A900"/></svg>`
const fills = (svg, ground, fg) => [...drawPaints(svg, { vb: { x: 0, y: 0, w: 120, h: 120 }, w: 120, h: 120, fg, ground, uid: 'x' }).matchAll(/<(?:path|circle|rect)\b[^>]*?\bfill="(#[0-9a-f]{6})"/gi)].map((m) => m[1].toUpperCase())

for (const [name, svg] of [['a letter on a badge', BADGE], ['leaves over a leaf', LEAF]]) {
  for (const [ground, fg] of [['#FFFFFF', '#111111'], ['#F8FAFC', '#1D4ED8'], ['#E5E7EB', '#111111'], ['#000000', '#FFFFFF'], ['#1D4ED8', '#FFFFFF'], ['#14532D', '#F4B942'], ['#FACC15', '#111111']]) {
    test(`${name} keeps both parts on ${ground}`, () => {
      const [under, upper] = fills(svg, ground, fg)
      assert.ok(contrast(under, upper) >= 1.5, `${under} and ${upper} run together`)
    })
  }
}
test('a logo that reads on a light page keeps its own colours there', () => {
  assert.deepEqual(fills(BADGE, '#F8FAFC', '#1D4ED8'), ['#1D4ED8', '#FACC15'])
  assert.deepEqual(fills(LEAF, '#E5E7EB', '#111111'), ['#14532D', '#F4B942', '#F4B942'])
})
test('parts that only stand side by side are not read as layered', () => {
  assert.equal(paintLayers(APART).over.length, 0)
  assert.equal(paintLayers(BADGE).over.length, 1)
})
test('a drawing that cannot be measured is read as layered, so nothing is lost', () => {
  assert.equal(paintLayers(`${open}<use href="#a" fill="#1D4ED8"/><text fill="#FACC15">L</text></svg>`).over.length, 1)
})
const STAR = `${open}<circle cx="60" cy="60" r="56" fill="#111827"/><circle cx="60" cy="60" r="40" fill="#DC2626"/><path fill="#FDE68A" d="M60 30L69 51L92 52L74 67L80 90L60 77L40 90L46 67L28 52L51 51Z"/></svg>`
test('a pale part that sits on another part, never on the page, keeps its own colour', () => {
  for (const ground of ['#FFFFFF', '#FAFAF9', '#FFFBEB']) assert.deepEqual(fills(STAR, ground, '#111827'), ['#111827', '#DC2626', '#FDE68A'])
})
const GRADIENT = `${open}<defs><linearGradient id="g"><stop offset="0" stop-color="#BE185D"/><stop offset="1" stop-color="#1E3A8A"/></linearGradient></defs><circle cx="60" cy="60" r="56" fill="url(#g)"/><path fill="#FDE047" d="M38 30H56V74H86V90H38Z"/></svg>`
test('a gradient badge keeps its gradient and its letter', () => {
  for (const [ground, fg] of [['#FFF1F2', '#111111'], ['#FFFFFF', '#1E3A8A'], ['#FDE047', '#111111'], ['#111111', '#FFFFFF']]) {
    const out = drawPaints(GRADIENT, { vb: { x: 0, y: 0, w: 120, h: 120 }, w: 120, h: 120, fg, ground, uid: 'x' })
    const [disc, letter] = [...out.matchAll(/<(?:path|circle)\b[^>]*?\bfill="([^"]+)"/g)].map((m) => m[1])
    assert.notEqual(disc, letter)
    assert.match(letter, /^#/)
    if (disc.startsWith('url')) { assert.equal(disc, 'url(#x-g)'); assert.ok(contrast('#6E2974', letter) >= 1.5) } else assert.ok(contrast(disc, letter) >= 1.5)
  }
})
test('a gradient badge is drawn whole, never cut from one colour', async () => {
  const { pieces } = await import('../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/shape.js')
  assert.equal(pieces({ brand: { name: 'Ledger Lane' }, logo: { svg: GRADIENT, mono: false }, fonts: {}, type: {} }), null)
})
// A logo the pages can't cut (fine lines, or a picture) was swapped for the first letter of the name on covers and Graphics pages.
const FINE = `${open}<circle cx="60" cy="60" r="55" fill="#0F172A"/><circle cx="60" cy="60" r="44" fill="none" stroke="#FACC15" stroke-width="3"/><path fill="none" stroke="#67E8F9" stroke-width="3" d="M40 35V85H82"/></svg>`
const DOT = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
test('a logo of fine lines, or a picture, stands as supplied and is never swapped for a letter', async () => {
  const { asSupplied, markArt, repeat, supplied } = await import('../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/shape.js')
  const { letterCell } = await import('../../api/_lib/exportThemes/fonts/v2/03_themes/45_uil4b/pages12.js')
  const theme = (logo) => ({ brand: { name: 'Ledger Lane' }, logo: { type: 'symbol', mono: false, svg: null, ...logo }, colours: [{ hex: '#0F172A' }, { hex: '#F8FAFC' }], fonts: { display: 'Inter', body: 'Inter' }, type: { displayWeight: 700, track: () => 0 } })
  for (const [th, own] of [[theme({ svg: FINE }), /<circle[^>]*r="44"/], [theme({ image: { src: `data:image/png;base64,${DOT}`, w: 40, h: 40 } }), /<image href="data:image\/png/]]) {
    assert.equal(asSupplied(th), true)
    for (const html of [supplied(th, 300, 300, '#FFFFFF', '#0F172A', 'a'), repeat(th, 300, 300, '#FFFFFF', '#0F172A', 'b'), letterCell(th, [{ w: 600, h: 500 }], [2160], 0, '#FFFFFF', '#0F172A', 'c')]) assert.match(html, own)
  }
  assert.equal(asSupplied(theme({ svg: BADGE })), false)
  assert.equal(markArt(theme({ svg: BADGE })).own, true)
})
test('a pattern holds whole marks only', async () => {
  const { repeat } = await import('../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/shape.js')
  const th = { brand: { name: 'Ledger Lane' }, logo: { type: 'symbol', mono: false, svg: BADGE }, colours: [], fonts: {}, type: {} }
  const at = [...repeat(th, 400, 300, '#111111', '#FFFFFF', 'r').matchAll(/<svg x="(-?\d+)" y="(-?\d+)"[^>]*? width="([\d.]+)"/g)]
  assert.ok(at.length > 4)
  for (const [, x, , w] of at) assert.ok(+x >= 0 && +x + +w <= 400.5, `${x} + ${w}`)
})
