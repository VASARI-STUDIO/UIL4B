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
