// What the customiser can do with an icon, read from its artwork (src/utils/iconCapabilities.js).
import test from 'node:test'
import assert from 'node:assert/strict'
import { iconCapabilities, likelyKind, lineSiblingStyle, galleryEditable, readArtwork, NOTE_FILL, NOTE_MIXED, NOTE_SHAPES, NOTE_ANIMATED } from '../../src/utils/iconCapabilities.js'

const PACK = { cdn: true, pack: 'lucide', name: 'x' }
const STROKE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 4h16"/><circle cx="12" cy="12" r="3"/></svg>'
const FILL = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 4h16v16H4z"/></svg>'
const MIXED = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 4h16"/><path fill="currentColor" stroke="none" d="M4 14h4v4H4z"/></svg>'
const DUO = '<svg viewBox="0 0 24 24"><path fill="currentColor" opacity=".4" d="M4 4h16v8H4z"/><path fill="currentColor" d="M4 14h16v6H4z"/></svg>'
const MULTI = '<svg viewBox="0 0 24 24"><path fill="#ff0000" d="M4 4h8v16H4z"/><path fill="#0000ff" d="M12 4h8v16h-8z"/></svg>'
const FLAG = '<svg viewBox="0 0 640 480"><path fill="#ff0000" d="M0 0h320v480H0z"/><path fill="#0000ff" d="M320 0h320v480H320z"/></svg>'

test('before the artwork arrives every section waits, whatever the pack', () => {
  for (const pack of ['lucide', 'ph', 'twemoji']) {
    const c = iconCapabilities({ cdn: true, pack, name: 'x' }, null)
    assert.equal(c.kind, 'unknown')
    assert.equal(c.waiting, true)
    assert.equal(c.stroke.show, false)
    assert.equal(c.lineStyle.show, false)
    assert.equal(c.colour, 'wait')
  }
})

test('a failed load stops waiting', () => {
  const c = iconCapabilities(PACK, null, { failed: true })
  assert.equal(c.waiting, false)
  assert.equal(c.colour, 'none', 'no colour row for art that never arrived')
})

test('pure stroke art shows every line control and reports its own width', () => {
  const c = iconCapabilities(PACK, STROKE)
  assert.equal(c.kind, 'stroke')
  assert.equal(c.stroke.show && c.lineStyle.show && c.endsCorners.show, true)
  assert.equal(c.nativeStroke, 1.5)
  assert.equal(c.previewKind, 'inline')
  assert.equal(c.colour, 'choose')
  assert.equal(c.note, '')
})

test('the native width is on the 24 grid whatever the viewBox', () => {
  const big = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3"><path d="M4 4h40"/></svg>'
  assert.equal(iconCapabilities(PACK, big).nativeStroke, 1.5)
})

test('a stroke with no width draws at the SVG default of 1', () => {
  const c = iconCapabilities(PACK, '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 4h16"/></svg>')
  assert.equal(c.nativeStroke, 1)
})

test('Phosphor Regular says its lines are shapes; a filled style keeps the fill note', () => {
  assert.equal(iconCapabilities({ cdn: true, pack: 'ph', name: 'arrow-right' }, FILL).note, NOTE_SHAPES)
  assert.equal(iconCapabilities({ cdn: true, pack: 'ph', name: 'arrow-right-fill' }, FILL).note, NOTE_FILL)
})

test('an animated pack says edits apply to the still frame', () => {
  assert.equal(iconCapabilities({ cdn: true, pack: 'x', name: 'y' }, { svg: FILL, animated: true }).note, NOTE_ANIMATED)
})

test('pure fill art hides the line controls and says why once', () => {
  const c = iconCapabilities(PACK, FILL)
  assert.equal(c.kind, 'fill')
  assert.equal(c.stroke.show, false)
  assert.equal(c.lineStyle.show, false)
  assert.equal(c.endsCorners.show, false)
  assert.equal(c.note, NOTE_FILL)
  assert.equal(c.previewKind, 'image')
  assert.equal(c.nativeStroke, null)
})

test('mixed art shows the line controls with a note that only the outline changes', () => {
  const c = iconCapabilities(PACK, MIXED)
  assert.equal(c.kind, 'mixed')
  assert.equal(c.stroke.show, true)
  assert.equal(c.note, NOTE_MIXED)
})

test('duotone art (fills, one on an opacity layer) has no line and no second-tone control yet', () => {
  const c = iconCapabilities(PACK, DUO)
  assert.equal(c.kind, 'duotone')
  assert.equal(c.stroke.show, false)
  assert.equal(c.secondTone.show, false)
  assert.equal(c.colourLabel, 'Original')
})

test('art that is all on one opacity layer is plain fill', () => {
  assert.equal(iconCapabilities(PACK, DUO.replace('<path fill="currentColor" d="M4 14', '<path fill="currentColor" opacity=".4" d="M4 14')).kind, 'fill')
})

test('multicolour art keeps its colours and has no colour choice or line controls', () => {
  const c = iconCapabilities({ cdn: true, pack: 'twemoji', name: 'x' }, MULTI)
  assert.equal(c.kind, 'multicolour')
  assert.equal(c.colour, 'original')
  assert.equal(c.coloured, true)
  assert.equal(c.stroke.show, false)
})

test('a 4:3 flag reports its aspect', () => {
  const c = iconCapabilities({ cdn: true, pack: 'flag', name: 'au' }, FLAG)
  assert.equal(c.kind, 'multicolour')
  assert.ok(Math.abs(c.sizes.aspect - 4 / 3) < 1e-9)
})

test('one-colour brand art offers its own colour as Original', () => {
  const c = iconCapabilities({ cdn: true, pack: 'logos', name: 'x' }, '<svg viewBox="0 0 24 24"><path fill="#e11d48" d="M4 4h16v16H4z"/></svg>')
  assert.equal(c.colour, 'brand')
  assert.equal(c.brandPaint, '#e11d48')
  assert.equal(iconCapabilities({ cdn: true, pack: 'logos', name: 'x' }, '<svg viewBox="0 0 24 24"><path fill="#e11d48" d="M4 4h16v16H4z"/></svg>', { colourChosen: true }).coloured, false)
})

test('an animated pack, or a file that animated before it was cleaned, is animated', () => {
  const a = iconCapabilities({ cdn: true, pack: 'line-md', name: 'x' }, STROKE)
  assert.equal(a.kind, 'animated')
  assert.equal(a.stroke.show, false)
  assert.equal(a.exports.animatedSvg, true)
  assert.equal(iconCapabilities(PACK, { svg: STROKE, animated: true }).kind, 'animated')
})

test('saved and pasted icons are read from their markup, not a stored flag', () => {
  const saved = iconCapabilities({ custom: true, svg: FILL, isStroke: true }, FILL)
  assert.equal(saved.kind, 'fill')
  assert.equal(saved.stroke.show, false)
  assert.equal(saved.colour, 'choose')
  assert.equal(iconCapabilities({ custom: true, svg: STROKE, isStroke: false }, STROKE).kind, 'stroke')
})

test('Logo.dev opens no editor', () => {
  const c = iconCapabilities({ logo: true }, null)
  assert.equal(c.previewKind, 'none')
  assert.equal(c.colour, 'none')
  assert.equal(c.waiting, false)
})

test('readArtwork inherits paints from ancestors and ignores defs and zero widths', () => {
  const r = readArtwork('<svg><defs><path stroke="red" d="M0 0"/></defs><g fill="none" stroke="red"><path d="M0 0"/><path stroke-width="0" d="M1 1"/></g></svg>')
  assert.equal(r.strokeN, 1)
  assert.equal(r.fillN, 0)
})

test('a scaled group reports the painted width', () => {
  const r = readArtwork('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1"><g transform="scale(2)"><path d="M0 0h4"/></g></svg>')
  assert.deepEqual([...r.widths.keys()], [2])
})

test('the Styles tiles point back to a line style only where one exists', () => {
  const tiles = [{ id: 'regular', pack: 'tabler', name: 'a' }, { id: 'fill', pack: 'tabler', name: 'a-filled', current: true }]
  assert.equal(lineSiblingStyle('tabler', tiles).id, 'regular')
  assert.equal(lineSiblingStyle('tabler', tiles.map(t => ({ ...t, current: !t.current }))), null)
  const ph = [{ id: 'regular', pack: 'ph', name: 'a' }, { id: 'fill', pack: 'ph', name: 'a-fill', current: true }]
  assert.equal(lineSiblingStyle('ph', ph), null)
  assert.equal(lineSiblingStyle('solar', [{ id: 'solar-linear', pack: 'solar', name: 'a-linear' }, { id: 'solar-bold', pack: 'solar', name: 'a-bold', current: true }]).id, 'solar-linear')
})

test('the gallery hint reads markup when it has some, else the pack and its Regular rule', () => {
  const regular = (p, n) => !/-filled$/.test(n)
  assert.equal(galleryEditable({ svg: STROKE }, regular), true)
  assert.equal(galleryEditable({ svg: FILL }, regular), false)
  assert.equal(galleryEditable({ cdn: true, pack: 'tabler', name: 'a' }, regular), true)
  assert.equal(galleryEditable({ cdn: true, pack: 'tabler', name: 'a-filled' }, regular), false)
  assert.equal(galleryEditable({ cdn: true, pack: 'ph', name: 'a' }, regular), false)
  assert.equal(galleryEditable({ logo: true }, regular), false)
})

const WHITE = '<svg viewBox="0 0 24 24"><path fill="#ffffff" d="M4 4h16v16H4z"/></svg>'
const BLACK = '<svg viewBox="0 0 24 24"><path fill="#111111" d="M4 4h16v16H4z"/></svg>'
const INK = { inkDarkMax: 0.05 }

test('a saved icon keeps its own colours when the artwork has several', () => {
  const c = iconCapabilities({ custom: true, cdn: true, pack: 'circle-flags', svg: FLAG }, FLAG, INK)
  assert.equal(c.colour, 'original')
  assert.equal(c.coloured, true)
  assert.equal(iconCapabilities({ custom: true, svg: MULTI }, MULTI, INK).colour, 'original')
})

test('a saved one-colour logo that is not near-black offers Original, until a colour is chosen', () => {
  const logo = { custom: true, cdn: true, pack: 'logos', svg: WHITE }
  const c = iconCapabilities(logo, WHITE, INK)
  assert.equal(c.colour, 'brand')
  assert.equal(c.coloured, true)
  assert.ok(c.brandPaint)
  const chosen = iconCapabilities(logo, WHITE, { ...INK, colourChosen: true })
  assert.equal(chosen.colour, 'brand')
  assert.equal(chosen.coloured, false)
})

test('a saved near-black logo, a pasted icon and a saved mono-pack icon choose their colour', () => {
  assert.equal(iconCapabilities({ custom: true, cdn: true, pack: 'logos', svg: BLACK }, BLACK, INK).colour, 'choose')
  assert.equal(iconCapabilities({ pasted: true, svg: WHITE }, WHITE, INK).colour, 'choose')
  assert.equal(iconCapabilities({ pasted: true, svg: MULTI }, MULTI, INK).colour, 'choose')
  assert.equal(iconCapabilities({ custom: true, cdn: true, pack: 'lucide', svg: WHITE }, WHITE, INK).colour, 'choose')
})

test('likelyKind guesses from the pack alone', () => {
  assert.equal(likelyKind({ cdn: true, pack: 'tabler', name: 'star' }), 'stroke')
  assert.equal(likelyKind({ cdn: true, pack: 'tabler', name: 'star-filled' }, (_p, n) => !n.endsWith('-filled')), 'fill')
  assert.equal(likelyKind({ cdn: true, pack: 'circle-flags', name: 'de' }), 'multicolour')
  assert.equal(likelyKind({ cdn: true, pack: 'ph', name: 'star' }), 'fill')
  assert.equal(likelyKind({ custom: true, cdn: true, pack: 'lucide' }), 'fill')
})

// MUTATIONS (src/utils/iconCapabilities.js):
//   NO_ENDS loses 'circle'                       -> "a drawing of circles alone has no ends, corners or line styles"
//   hasEnds becomes `lines`                      -> same test
//   pastedMulticolour is left out of `row`       -> "pasted multicolour art gets the own-colours row, pasted one-colour art keeps the choice"
const CIRCLES = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="2"/></svg>'

test('a drawing of circles alone has no ends, corners or line styles, but keeps its width', () => {
  const c = iconCapabilities(PACK, CIRCLES)
  assert.equal(c.kind, 'stroke')
  assert.equal(c.stroke.show, true)
  assert.equal(c.lineStyle.show, false)
  assert.equal(c.endsCorners.show, false)
  assert.equal(readArtwork(CIRCLES).endedN, 0)
})

test('one path beside the circles brings the ends and corners back', () => {
  const c = iconCapabilities(PACK, CIRCLES.replace('</svg>', '<path d="M4 4h4"/></svg>'))
  assert.equal(c.lineStyle.show && c.endsCorners.show, true)
})

test('pasted multicolour art gets the own-colours row, pasted one-colour art keeps the choice', () => {
  const multi = iconCapabilities({ pasted: true, svg: MULTI }, MULTI)
  assert.equal(multi.colour, 'original')
  assert.equal(multi.coloured, true)
  const one = iconCapabilities({ pasted: true, svg: FILL }, FILL)
  assert.equal(one.colour, 'choose')
})
