// The premium style-guide export.
//
// This is a paid deliverable, so the bar is not "it produced a file" — it is
// that the file is correct, self-contained, and honest about what it measured.
// A style guide that states a wrong contrast ratio is worse than none: someone
// will ship against it.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  contrast, grade, inkFor, readDesign, typeLadder,
} from '../../src/utils/styleGuideExport.js'

const DESIGN = {
  palette: { base: '#0051FF', colors: ['#0051FF', '#4C8DFF', '#A9C7FF', '#0B1B3A'] },
  fonts: { heading: { family: 'Inter', weight: 700 }, body: { family: 'Inter', weight: 400 } },
  typeScale: { base: 16, ratio: 1.25, lineHeight: 1.5 },
}
const _AT = new Date('2026-08-12T00:00:00Z')

test('contrast matches the WCAG reference values', () => {
  assert.equal(contrast('#000000', '#FFFFFF'), 21)
  assert.equal(contrast('#FFFFFF', '#000000'), 21, 'the ratio is symmetric')
  assert.equal(contrast('#777777', '#777777'), 1)
  // The canonical 4.5:1 boundary colour on white.
  assert.ok(Math.abs(contrast('#767676', '#FFFFFF') - 4.54) < 0.05)
})

test('grades follow WCAG 1.4.3 boundaries exactly', () => {
  assert.equal(grade(21), 'AAA')
  assert.equal(grade(7), 'AAA')
  assert.equal(grade(6.99), 'AA')
  assert.equal(grade(4.5), 'AA')
  assert.equal(grade(4.49), 'AA Large')
  assert.equal(grade(3), 'AA Large')
  assert.equal(grade(2.99), 'Fail')
})

test('the recommended ink is always the higher-contrast of the two', () => {
  for (const hex of ['#0051FF', '#FFFFFF', '#000000', '#A9C7FF', '#0B1B3A', '#808080']) {
    const { ink, ratio } = inkFor(hex)
    const other = ink === '#000000' ? '#FFFFFF' : '#000000'
    assert.ok(ratio >= contrast(hex, other), `${hex}: picked the worse ink`)
    assert.equal(ratio, contrast(hex, ink), `${hex}: the stated ratio must be the one measured`)
  }
})











test('the type ladder is the modular scale it claims to be', () => {
  const ladder = typeLadder(readDesign(DESIGN))
  assert.equal(ladder.find(s => s.name === 'Body').px, 16)
  for (const step of ladder) {
    assert.equal(step.px, Math.round(16 * Math.pow(1.25, step.exp) * 10) / 10, `${step.name} is off the scale`)
  }
  for (let i = 1; i < ladder.length; i++) {
    assert.ok(ladder[i].px < ladder[i - 1].px, `${ladder[i].name} is not smaller than ${ladder[i - 1].name}`)
  }
})
