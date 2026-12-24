// The Export menu's page wall (src/utils/exportWall.js): the CSS and boxes for a kit's book in one frame.
//
// Seen to fail:
//  1. NO OVERLAP. Break: let the lead span 1 row in plan() (span for rows only). Two boxes then overlap and the overlap test fails.
//  2. LEAD IS FIRST AND TWO WIDE. Break: delete the push(lead) line. The lead is no longer first.
//  3. EVERY PAGE ONCE. Break: remove the `seen` check. A page named twice in `order` appears twice.
//  4. ONE PAGE. Break: ignore `one`. The single-page test sees the whole wall.
//  5. NUMBERS ONLY IN THE CSS. Break: pass a string for width, and css is empty rather than carrying it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { wallLayout } from '../../src/utils/exportWall.js'
import { pageCorners } from '../../src/components/export/kitWall.js'
import { KIT_MENU, bookFor, KIT_SHAPES } from '../../src/config/exportKitMenu.js'

const W = KIT_SHAPES['16x9']
const overlap = (a, b) => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01

test('the wall at 1032 px: lead first and two wide, every page once, no two boxes overlap', () => {
  const order = [5, 10, 16, 2, 3, 4, 6]
  const w = wallLayout({ count: 22, size: W, columns: 3, width: 1032, order, lead: 4 })
  assert.equal(w.boxes.length, 22)
  assert.equal(new Set(w.boxes.map((b) => b.n)).size, 22)
  assert.equal(w.boxes[0].n, 4)
  const cell = w.boxes[1].w
  assert.ok(Math.abs(w.boxes[0].w - (2 * cell + 12)) < 0.02)
  assert.deepEqual(w.boxes.slice(1, 7).map((b) => b.n), [5, 10, 16, 2, 3, 6])
  for (let i = 0; i < w.boxes.length; i++) for (let j = i + 1; j < w.boxes.length; j++) assert.ok(!overlap(w.boxes[i], w.boxes[j]), `${w.boxes[i].n} and ${w.boxes[j].n}`)
  // 3 whole columns and a peek of the fourth
  assert.ok(Math.abs(w.boxes[0].x - 24) < 0.01)
  assert.ok(w.boxes.some((b) => b.x + b.w > 1032), 'the next column shows a little')
  assert.ok(w.height > 0)
  assert.match(w.css, /section\.pg\[data-n="4"\]\{left:24px;top:4px;transform:scale\(/)
})

test('a phone, 358 px, two columns, no peek: nothing runs past the right edge', () => {
  const w = wallLayout({ count: 22, size: W, columns: 2, width: 358, order: [6, 10, 20], lead: 4, pad: 16, peek: 0 })
  assert.equal(w.boxes.length, 22)
  assert.ok(w.boxes.every((b) => b.x >= 15.99 && b.x + b.w <= 358 - 16 + 0.02), JSON.stringify(w.boxes.find((b) => b.x + b.w > 342)))
  assert.equal(w.boxes[0].w, w.boxes[0].w)
  assert.ok(Math.abs(w.boxes[0].w - (358 - 32)) < 0.02, 'the lead spans both columns')
})

test('A4 pages are taller than wide and the wall height follows the rows', () => {
  const a4 = wallLayout({ count: 28, size: KIT_SHAPES['a4-portrait'], columns: 3, width: 1032, lead: 5 })
  assert.ok(a4.boxes[1].h > a4.boxes[1].w)
  assert.ok(Math.abs(a4.boxes[1].h / a4.boxes[1].w - 1123 / 794) < 0.01)
  const wide = wallLayout({ count: 28, size: W, columns: 3, width: 1032, lead: 5 })
  assert.ok(a4.height > wide.height)
})

test('a page named twice or out of range in order is dealt once; the rest follow in book order', () => {
  const w = wallLayout({ count: 6, size: W, columns: 2, width: 600, order: [3, 3, 9, 0, 2], lead: 1 })
  assert.deepEqual(w.boxes.map((b) => b.n), [1, 3, 2, 4, 5, 6])
})

test('one page, or a spread, is shown alone at the width the stage allows; the others are hidden', () => {
  const one = wallLayout({ count: 22, size: W, columns: 3, width: 800, one: 7, pad: 0 })
  assert.deepEqual(one.boxes.map((b) => b.n), [7])
  assert.equal(one.boxes[0].w, 800)
  assert.ok(Math.abs(one.height - 450) < 0.02)
  assert.match(one.css, /section\.pg\[data-n="8"\]\{display:none\}/)
  const two = wallLayout({ count: 22, size: KIT_SHAPES['a4-portrait'], columns: 3, width: 900, one: [4, 5], pad: 0, gap: 0 })
  assert.deepEqual(two.boxes.map((b) => b.n), [4, 5])
  assert.equal(two.boxes[1].x, 450)
})

test('odd input gives an empty wall, and the css holds numbers only', () => {
  assert.deepEqual(wallLayout({ count: 0, size: W, columns: 3, width: 1000 }), { css: '', height: 0, boxes: [] })
  assert.deepEqual(wallLayout({ count: 5, size: W, columns: 3, width: '1000px; x{}' }), { css: '', height: 0, boxes: [] })
  assert.deepEqual(wallLayout({ count: 5, size: null, columns: 3, width: 1000 }).boxes, [])
  assert.deepEqual(wallLayout(undefined).boxes, [])
  const w = wallLayout({ count: 5, size: W, columns: Number.NaN, width: 700, gap: Infinity })
  assert.ok(!/NaN|Infinity|undefined/.test(w.css))
})

test('every kit and book in the config can be laid out at both widths', () => {
  for (const k of KIT_MENU) for (const b of ['sample', 'own']) for (const shape of Object.values(KIT_SHAPES)) {
    // a customer's book is picked by page id: lay out the fullest one, every named page, as numbers
    const bk = b === 'own' ? bookFor(k, Object.keys(k.own.names)) : k.sample
    const n = bk.names.length
    assert.ok(bk.lead >= 1 && bk.lead <= n, `${k.id} ${b} lead`)
    for (const list of [bk.three, bk.loud, bk.first]) assert.ok(list.every((p) => p >= 1 && p <= n), `${k.id} ${b} picks`)
    for (const [width, columns, pad, peek] of [[1032, 3, 24, 0.42], [358, 2, 16, 0]]) {
      const w = wallLayout({ count: n, size: shape, columns, width, order: [...bk.loud, ...bk.first], lead: bk.lead, pad, peek })
      assert.equal(w.boxes.length, n)
      assert.equal(w.boxes[0].n, bk.lead)
    }
  }
})

test('the live pages keep the same drawn corner at every size', () => {
  const size = { w: 1280, h: 720 }
  const css = pageCorners([{ n: 3, w: 640 }, { n: 5, w: 320 }], size, 10)
  assert.match(css, /data-n="3"\]\{clip-path:inset\(0 round 20px\)\}/)
  assert.match(css, /data-n="5"\]\{clip-path:inset\(0 round 40px\)\}/)
})
