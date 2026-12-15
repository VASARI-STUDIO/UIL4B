import test from 'node:test'
import assert from 'node:assert/strict'
import { charsPerLine } from '../../src/components/tool-previews/font-pair/measure.js'
import { lineCount, smallSteps, stepFlag } from '../../src/components/tool-previews/type-scale/flags.js'

test('line length is the paragraph width over the average letter width', () => {
  assert.equal(charsPerLine(680, 26 * 8), 85)
  assert.equal(charsPerLine(680, 26 * 9), 76)
  // A wider face fits fewer characters on the same line.
  assert.ok(charsPerLine(680, 26 * 10) < charsPerLine(680, 26 * 8))
  assert.equal(charsPerLine(0, 200), 0)
  assert.equal(charsPerLine(680, 0), 0)
})

const step = (name, previewPx, role = 'body') => ({ name, previewPx, role })

test('steps under 12 px are found, smallest first', () => {
  const steps = [step('lg', 24.27), step('base', 15), step('sm', 9.27), step('xs', 7)]
  assert.deepEqual(smallSteps(steps).map((s) => s.name), ['xs', 'sm'])
  assert.deepEqual(smallSteps([step('base', 12), step('sm', 11.99)]).map((s) => s.name), ['sm'])
})

test('the flag names the smallest step and changes with the scale', () => {
  const golden = [step('base', 15), step('sm', 9.27)]
  assert.equal(stepFlag(golden), 'sm is 9.27 px, under 12 px')
  // Change the input: a gentler ratio puts sm over the floor and the flag goes.
  assert.equal(stepFlag([step('base', 15), step('sm', 12.5)]), null)
  assert.equal(stepFlag([step('base', 15), step('sm', 9.27), step('xs', 5.73)]), 'xs is 5.73 px, under 12 px (1 more under 12 px)')
})

test('on a phone a heading over two lines is flagged', () => {
  const steps = [step('2xl', 63.54, 'heading'), step('base', 15)]
  assert.equal(stepFlag(steps, { phone: true, lines: { '2xl': 3 } }), '2xl takes 3 lines')
  assert.equal(stepFlag(steps, { phone: true, lines: { '2xl': 2 } }), null)
  assert.equal(stepFlag(steps, { phone: false, lines: { '2xl': 3 } }), null)
  assert.equal(lineCount(210, 70), 3)
  assert.equal(lineCount(0, 70), 0)
})
