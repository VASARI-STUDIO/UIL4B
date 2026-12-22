// Saving over a project never replaces its fonts or scale with a value nobody picked.
// Each test walks the real pages, hand-off, save hook and project store, press by press
// (helpers/type-tools.js).
//
// BREAK: in typeSave.js, return every field of the board from typeChanges, or ignore the
// draft's `picked` in openingPicks, and the "B is untouched" checks fail.
import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { openApp } from './helpers/type-tools.js'

const face = (family, weight, category = 'sans-serif') => ({ family, weight, category })
const make = (heading, body, scale) => ({
  ...structuredClone(DEFAULT_DESIGN), fonts: { heading, body }, typeScale: { ...DEFAULT_DESIGN.typeScale, ...scale },
})
const A = make(face('Sora', 700), face('Inter', 400), { base: 20, ratio: 1.5 })
const B = make(face('Poppins', 800), face('Poppins', 300), { base: 18, ratio: 1.333, lineHeight: 1.7 })
const LORA = { ...face('Lora', 700, 'serif'), variants: [400, 700] }
const typeOf = ({ fonts, typeScale }) => ({ fonts, typeScale })
const same = (design, want) => assert.deepEqual(typeOf(design), typeOf(want))
const pickFont = (app, side, font) => app.find((o) => o.label === side && o.onPickFont, side).onPickFont(font)
const pickWeight = (app, side, weight) => app.find((o) => o.label === side && o.onWeight, side).onWeight(weight)
const pickBase = (app, value) => app.find((o) => o.min === 10 && o.max === 28 && o.onChange, 'Base size').onChange(value)

test('Type Scale to Font Pair, untouched, then over B: B is untouched', () => {
  const app = openApp({ B })
  app.open('TypeScale')
  app.switchToFontPair()
  same(app.overwrite('B'), B)
  assert.match(app.toasts.at(-1), /Nothing changed/)
})

test('Type Scale to Font Pair, one font picked, then over B: only that font', () => {
  const app = openApp({ B })
  app.open('TypeScale')
  app.switchToFontPair()
  pickFont(app, 'Heading family', LORA)
  const saved = app.overwrite('B')
  assert.equal(saved.fonts.heading.family, 'Lora')
  assert.deepEqual(saved.fonts.body, B.fonts.body)
  assert.deepEqual(saved.typeScale, B.typeScale)
})

test('a scale changed by hand still travels to Font Pair and into B', () => {
  const app = openApp({ B })
  app.open('TypeScale')
  pickBase(app, 22)
  app.switchToFontPair()
  const saved = app.overwrite('B')
  assert.deepEqual(saved.typeScale, { ...B.typeScale, base: 22 })
  assert.deepEqual(saved.fonts, B.fonts)
})

test('Font Pair to Type Scale, untouched, then over B: B is untouched', () => {
  const app = openApp({ B })
  app.open('FontMatcher')
  app.choose('Build a type scale from this pair')
  app.open('TypeScale')
  same(app.overwrite('B'), B)
})

test('Font Pair to Type Scale, one font picked, then over B: only that font', () => {
  const app = openApp({ B })
  app.open('FontMatcher')
  pickFont(app, 'Heading family', LORA)
  app.choose('Build a type scale from this pair')
  app.open('TypeScale')
  const saved = app.overwrite('B')
  assert.equal(saved.fonts.heading.family, 'Lora')
  assert.deepEqual(saved.fonts.body, B.fonts.body)
  assert.deepEqual(saved.typeScale, B.typeScale)
})

for (const back of ['Undo the last change', 'Reset']) {
  test(`${back} after saving a new project, then over B: B is untouched`, () => {
    // On a phone, where Reset is in More and the families are in a sheet.
    const app = openApp({ B }, { phone: true })
    app.open('FontMatcher')
    app.find((o) => o.className === 'fpr-pill' && o.onClick, 'The heading pill').onClick()
    pickFont(app, 'Heading family', LORA)
    assert.equal(app.saveAs('P').design.fonts.heading.family, 'Lora')
    app.choose(back)
    same(app.overwrite('B'), B)
  })
}

for (const tool of ['TypeScale', 'FontMatcher']) {
  test(`${tool}: the open project was deleted, then over B: B is untouched, and a pick is still stored`, () => {
    const app = openApp({ A, B })
    app.context().loadProject('A')
    app.context().deleteProject('A')
    app.open(tool)
    same(app.overwrite('B'), B)
    const want = structuredClone(B)
    if (tool === 'FontMatcher') {
      pickFont(app, 'Body family', LORA)
      want.fonts.body = face('Lora', 400, 'serif')
    } else {
      pickBase(app, 22)
      want.typeScale.base = 22
    }
    same(app.overwrite('B'), want)
  })
}

test('a font sent from the gallery while signed out is stored after sign-in', () => {
  const app = openApp({ B }, { signedIn: false })
  app.open('FontGallery')
  app.find((o) => o.onOpen, 'A font card').onOpen(LORA)
  app.find((o) => o.onSendToPair, 'Send to Font Pair').onSendToPair(LORA)
  app.open('FontMatcher')
  app.pressSaveSignedOut()
  app.signIn()
  const saved = app.overwrite('B')
  assert.equal(saved.fonts.heading.family, 'Lora')
  assert.deepEqual(saved.fonts.body, B.fonts.body)
  assert.deepEqual(saved.typeScale, B.typeScale)
})

test('Reset scale returns to the project’s own scale and is not a pick', () => {
  const app = openApp({ A, B })
  app.context().loadProject('A')
  app.open('TypeScale')
  pickBase(app, 24)
  app.choose('Reset scale')
  same(app.overwrite('B'), B)
  same(app.overwrite('A'), A)
})

test('a font the list does not have keeps its name through a new weight and a swap', () => {
  const OWN = make(face('House Grotesk', 600), face('Lora', 400, 'serif'), {})
  const app = openApp({ OWN })
  app.context().loadProject('OWN')
  app.open('FontMatcher')
  pickWeight(app, 'Heading family', 700)
  assert.deepEqual(app.overwrite('OWN').fonts.heading, face('House Grotesk', 700))
  app.choose('Swap heading and body')
  const { fonts } = app.overwrite('OWN')
  assert.deepEqual([fonts.heading.family, fonts.body.family], ['Lora', 'House Grotesk'])
})

test('B was changed in another tab while the menu was open: that change stays beside the picked font', () => {
  const app = openApp({ B })
  app.open('FontMatcher')
  pickFont(app, 'Heading family', LORA)
  const saved = app.overwrite('B', (list) => list.map((p) => ({ ...p, design: { ...p.design, typeScale: { ...p.design.typeScale, base: 31 } } })))
  assert.equal(saved.fonts.heading.family, 'Lora')
  assert.equal(saved.typeScale.base, 31)
})

test('B was deleted in another tab while the menu was open: it stays deleted and nothing says it was updated', () => {
  const app = openApp({ B })
  app.open('FontMatcher')
  pickFont(app, 'Heading family', LORA)
  assert.equal(app.overwrite('B', () => []), undefined)
  assert.doesNotMatch(app.toasts.at(-1) ?? '', /^Updated/)
  assert.ok(app.toasts.length, 'the person is told')
})

test('the open project was saved in another tab since: its newer parts stay and only the pick goes in', () => {
  const app = openApp({ B })
  app.context().loadProject('B')
  app.open('FontMatcher')
  pickFont(app, 'Heading family', LORA)
  const newer = { colors: ['#123456', '#654321'], base: '#123456' }
  const saved = app.overwrite('B', (list) => list.map((p) => ({
    ...p, updatedAt: '2026-09-02T09:00:00.000Z', design: { ...p.design, palette: newer, typeScale: { ...p.design.typeScale, base: 31 } },
  })))
  assert.equal(saved.fonts.heading.family, 'Lora')
  assert.deepEqual(saved.palette, newer)
  assert.equal(saved.typeScale.base, 31)
  assert.match(app.toasts.at(-1), /^Updated: B\. It was changed elsewhere, so only your type changes went in/)
})

test('the open project, unchanged elsewhere, takes the whole board', () => {
  const app = openApp({ B })
  app.context().loadProject('B')
  app.open('FontMatcher')
  pickFont(app, 'Heading family', LORA)
  assert.equal(app.overwrite('B').fonts.heading.family, 'Lora')
  assert.equal(app.toasts.at(-1), 'Updated: B')
})
