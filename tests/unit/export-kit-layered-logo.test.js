// A logo with one part drawn on top of another keeps both parts on every ground: a letter on a badge is never repainted into the badge.
import test from 'node:test'
import assert from 'node:assert/strict'
import { drawPaints } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/logo.js'
import { bandWindow, fromPolys, paintLayers } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/shape.js'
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
// A white letter on a gradient badge became a solid disc, and a gradient lost on its ground was painted flat black.
test('a gradient badge keeps its letter and is never flattened to one colour', async () => {
  const { asSupplied, markArt, pieces, repeat, supplied, wholeMark } = await import('../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/shape.js')
  const { manyPaints } = await import('../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/logo.js')
  const badge = (kind, a, b, letter) => `${open}<defs><${kind}Gradient id="g"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></${kind}Gradient></defs><circle cx="60" cy="60" r="56" fill="url(#g)"/><path fill="${letter}" d="M38 30H56V74H86V90H38Z"/></svg>`
  for (const [svg, ground, letter] of [[badge('radial', '#F97316', '#7C2D12', '#FFFFFF'), '#F97316', '#FFFFFF'], [badge('linear', '#BE185D', '#1E3A8A', '#FDE047'), '#BE185D', '#FDE047']]) {
    const th = { brand: { name: 'Ledger Lane' }, logo: { type: 'symbol', mono: false, svg }, colours: [{ hex: ground }, { hex: '#FFF7ED' }], fonts: {}, type: {} }
    assert.equal(manyPaints(svg), true)
    assert.equal(markArt(th).own, true)
    assert.equal(pieces(th), null, 'one part lies on another, so it is never cut in one colour')
    for (const html of [wholeMark(th, 300, 300, '#000000', ground, 'a').html, repeat(th, 300, 300, '#000000', ground, 'b'), supplied(th, 300, 300, '#000000', ground, 'c')]) {
      assert.match(html, /<circle[^>]*fill="url\(#/, 'the gradient is still a gradient')
      assert.match(html, new RegExp(`<path[^>]*fill="${letter}"`, 'i'), 'the letter keeps its colour')
    }
  }
  const flat = { brand: { name: 'Ledger Lane' }, logo: { type: 'symbol', mono: true, svg: `${open}<circle cx="60" cy="60" r="56" fill="#1D4ED8"/><path fill="#FFFFFF" d="M38 30H56V74H86V90H38Z"/></svg>` }, colours: [], fonts: {}, type: {} }
  assert.equal(pieces(flat), null, 'a white letter on one flat colour is a part on top of another too')
  assert.equal(asSupplied(flat, '#1D4ED8'), false)
})
// Toolbook sized a wordmark set as words from the one bar beside it, and a moved shape from where it was before the move.
test('Toolbook measures a logo of words, or of moved parts, whole', async () => {
  const { markModel } = await import('../../api/_lib/exportThemes/fonts/v2/03_themes/45_uil4b/pages12.js')
  const box = (vb, body) => { const { x, y, w, h } = markModel({ source: true, brand: { name: 'Ledger Lane' }, logo: { type: 'symbol', mono: false, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${body}</svg>` } }).bbox; return [x, y, w, h].map(Math.round) }
  assert.deepEqual(box('0 0 800 60', '<text x="0" y="40" font-size="40" fill="#0F172A">LEDGER</text><rect x="0" y="48" width="800" height="8" fill="#DC2626"/>'), [0, 0, 800, 60])
  assert.deepEqual(box('0 0 120 120', '<g transform="translate(60 60)"><rect x="-50" y="-50" width="100" height="100" fill="#065F46"/></g>'), [10, 10, 100, 100])
})
// One machine's last digit is not another's: the kit pages were drawn a hair apart on Windows and Linux.
test('outlines are kept to a millionth of a unit', async () => {
  const { flatten, svgPolys } = await import('../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/shape.js')
  const kept = (polys) => polys.flat(2).every((v) => v === Math.round(v * 1e6) / 1e6)
  assert.ok(kept(flatten('M0 0C10 20 30.3 40.7 50 60Q70 80 90 13A20 20 0 0 1 12 17Z')))
  assert.ok(kept(svgPolys(`${open}<g transform="rotate(33)"><circle cx="60" cy="60" r="33.3"/><rect x="3" y="4" width="50" height="20" rx="7"/></g></svg>`)))
})
const TRIANGLE = (defs) => `${open}<defs>${defs}</defs><path fill="url(#g)" d="M60 6L114 108H6Z"/></svg>`
const STOPS = '<stop offset="0" stop-color="#2563EB"/><stop offset="1" stop-color="#10B981"/>'
for (const [name, defs] of [
  ['hex stops', `<linearGradient id="g">${STOPS}</linearGradient>`],
  ['stops linked from another gradient', `<linearGradient id="g" xlink:href="#a" x1="0" x2="1"/><linearGradient id="a">${STOPS}</linearGradient>`],
  ['rgb stops', '<linearGradient id="g"><stop offset="0" stop-color="rgb(37, 99, 235)"/><stop offset="1" style="stop-color:rgb(16,185,129)"/></linearGradient>'],
  ['named stops', '<radialGradient id="g"><stop offset="0" stop-color="teal"/><stop offset="1" stop-color="navy"/></radialGradient>'],
]) {
  test(`a logo that is one gradient shape is never filled with one ink: ${name}`, () => {
    for (const ground of ['#2563EB', '#10B981', '#FFFFFF', '#000000']) {
      const out = drawPaints(TRIANGLE(defs), { vb: { x: 0, y: 0, w: 120, h: 120 }, w: 120, h: 120, fg: '#111111', ground, uid: 'x' })
      assert.match(out, /<path\b[^>]*fill="url\(#/, `flattened on ${ground}`)
    }
  })
}
// Whole pages, with logos of extreme shapes. MUTATION for each is in its message.
const page = async (theme, id, size, vb, body) => {
  const { renderKitWhole } = await import('../../api/_lib/exportThemeRoute.js')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${body}</svg>`, colors = ['#0F172A', '#DC2626', '#F8FAFC']
  const design = { identity: { name: 'Ledger Lane', line: 'Books kept straight.', description: 'A bookkeeper in Geelong.' }, palette: { base: colors[0], harmony: 'auto', colors }, fonts: { heading: { family: 'Archivo', weight: 700, category: 'sans-serif' }, body: { family: 'Inter', weight: 400, category: 'sans-serif' } }, logo: { src: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}` } }
  const book = await renderKitWhole({ theme, what: 'book', design, projectName: 'Ledger Lane', size, free: false })
  const at = book.ids.indexOf(id), all = book.html.match(/<section\b[\s\S]*?<\/section>/g)
  assert.ok(at >= 0, `${theme} has no page ${id}`)
  return { html: all[at], w: book.size.w }
}
const word = (n) => [`0 0 ${n * 60} 60`, Array.from({ length: n }, (_, i) => `<path fill="#0F172A" d="M${i * 60} 4H${i * 60 + 16}V42H${i * 60 + 48}V56H${i * 60}Z"/>`).join('')]
const TALL = ['0 0 30 240', '<rect x="5" y="0" width="20" height="240" fill="#7C2D12"/><circle cx="15" cy="30" r="12" fill="#FDBA74"/>']
const boxes = (html) => [...html.matchAll(/left:(-?[\d.]+)px;top:(-?[\d.]+)px;width:([\d.]+)px;height:([\d.]+)px/g)].map((m) => m.slice(1).map(Number))
test('Foundry: the size samples of a very wide logo stay clear of the panel beside them', async () => {
  for (const n of [4, 8, 13, 34]) {
    const { html } = await page('38-foundry', 'mark', '16x9', ...word(n)), at = boxes(html), panel = at.find(([, , w, h]) => w > 500 && h === 560)
    assert.ok(panel, 'the large panel is on the page')
    const samples = at.filter(([, y, , h]) => y > 150 && y < 440 && h <= 140)
    if (n < 34) assert.ok(samples.length, `${n} letters: no samples found`)
    for (const [x, , w] of samples) assert.ok(x + w <= panel[0], `${n} letters: a sample ends at ${x + w}, the panel starts at ${panel[0]}`)
  }
})
test('Fieldwork: a very wide or very tall logo stands whole on two fields, never a line on one of five', async () => {
  for (const size of ['16x9', 'a4-portrait']) for (const logo of [word(8), word(20), TALL]) {
    const { html } = await page('42-fieldwork', 'imagery', size, ...logo)
    assert.equal(boxes(html).filter(([x, , w, h]) => w * h > 200000 && x >= 0).length, 2, `${size} ${logo[0]}`)
  }
})
test('a word whose letters are the same size keeps every letter', async () => {
  const { letters, pieces } = await import('../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/shape.js')
  const [vb, body] = word(4), th = { brand: { name: 'Ledger Lane' }, logo: { type: 'symbol', mono: true, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${body}</svg>` }, colours: [], fonts: {}, type: {} }
  assert.equal(pieces(th).word, true)
  assert.equal(letters(th).length, 4)
})
test('Daybook: a wide logo is whole inside the band on the A4 cover', async () => {
  for (const n of [4, 8, 20]) {
    const { html, w } = await page('43-daybook', 'cover', 'a4-portrait', ...word(n)), art = html.match(/<svg width="(\d+)" height="\d+" viewBox="0 0 \1 \d+"[^>]*><path fill="[^"]+" d="([^"]+)"/)
    assert.ok(art, 'the band draws the logo')
    const xs = [...art[2].matchAll(/[ML](-?[\d.]+) /g)].map((m) => +m[1])
    assert.ok(Math.min(...xs) >= 0 && Math.max(...xs) <= +art[1] && +art[1] <= w, `${n} letters run from ${Math.min(...xs)} to ${Math.max(...xs)} of ${art[1]}`)
  }
})
test('a logo that is only a gradient keeps it on the pages that show the logo large', async () => {
  const { asSupplied, losesColour } = await import('../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/shape.js')
  const { gradients, manyPaints } = await import('../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/logo.js')
  const body = (defs) => `<defs>${defs}</defs><path fill="url(#g)" d="M60 6L114 108H6Z"/>`
  for (const defs of [`<linearGradient id="g">${STOPS}</linearGradient>`, `<linearGradient id="g" xlink:href="#a"/><linearGradient id="a">${STOPS}</linearGradient>`, '<linearGradient id="g"><stop offset="0" stop-color="rgb(37, 99, 235)"/><stop offset="1" stop-color="rgb(16, 185, 129)"/></linearGradient>']) {
    const svg = `${open}${body(defs)}</svg>`, th = { brand: { name: 'Ledger Lane' }, logo: { type: 'symbol', mono: false, svg }, colours: [], fonts: {}, type: {} }
    assert.equal(gradients(svg).g, '#1B8EB6')
    assert.equal(manyPaints(svg), true)
    assert.equal(losesColour(th, '#1B8EB6'), true)
    assert.equal(asSupplied(th, '#1B8EB6'), true)
  }
  for (const id of ['cover', 'window']) {
    const { html } = await page('43-daybook', id, '16x9', '0 0 120 120', body(`<linearGradient id="g">${STOPS}</linearGradient>`))
    // the triangle cut in one ink is a path of three points; the kit's own tag is not
    assert.deepEqual(html.match(/<path\b[^>]*fill="#[^"]+"[^>]*d="M[\d.]+ [\d.]+(?:L[\d.]+ [\d.]+){2}Z"/g) || [], [], `${id}: the shape is filled with one ink`)
    assert.match(html, /fill="url\(#/)
  }
})
test('a logo that cannot be measured is sized by its own shape, not by a letter of the name', async () => {
  const { shapeOf } = await import('../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/shape.js')
  const { html } = await page('38-foundry', 'mark', '16x9', '0 0 240 60', '<text x="0" y="46" font-family="Arial" font-size="48" font-weight="700" fill="#0F172A">LEDGERLANE</text>')
  const sizes = [...html.matchAll(/>(\d+) px</g)].map((m) => +m[1]), at = boxes(html)
  assert.ok(sizes.length >= 2)
  for (const z of sizes) assert.ok(at.some(([, , w, h]) => h >= z && h <= z * 1.5 && w >= z * 3.5), `${z} px: the sample is not as wide as the logo`)
  assert.deepEqual(shapeOf({ brand: { name: 'L' }, logo: { type: 'lockup', image: { src: 'x', w: 300, h: 100 } }, fonts: { display: 'Inter', body: 'Inter' }, type: { displayWeight: 700, track: () => 0 } }), { w: 300, h: 100 })
})

test('the quick row reader says the same as the point by point one, and a repeated search gives the same window', () => {
  const ring = Array.from({ length: 40 }, (_, i) => [50 + 40 * Math.cos((i * Math.PI) / 20), 50 + 40 * Math.sin((i * Math.PI) / 20)])
  const m = fromPolys([ring, [[30, 30], [70, 30], [70, 70], [30, 70]].reverse(), [[110, 10], [130, 10], [130, 90], [110, 90]]])
  const on = new Uint8Array(80)
  for (let v = 4; v < 96; v += 1.7) {
    on.fill(0)
    m.line(-12, 160, v, 80, on, 0)
    for (let p = 0; p < 80; p++) assert.equal(on[p] === 1, m.ink(-12 + (p + 0.5) * 2, v), `row ${v}, point ${p}`)
  }
  const cuts = [[0.3, 0.54, 0.73, 0.88], [0.12, 0.27, 0.46, 0.7]], ask = () => bandWindow({ ...m, own: true, key: 'ring' }, 1280, 620, cuts)
  const first = ask()
  first.x = 1e9   // a page that changes its answer must not change the kept one
  assert.deepEqual({ ...ask(), at: 0 }, { ...bandWindow({ ...m, own: true }, 1280, 620, cuts), at: 0 })
})
