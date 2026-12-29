import test from 'node:test'
import assert from 'node:assert/strict'
import { fitShape, linePieces, pullLine, readShape, shapeOf } from '../../src/utils/tintLine.js'
import { tintRampForHex } from '../../src/utils/tintRamp.js'
import { parseTintWorking } from '../../src/utils/tintWorking.js'
import { openedRamp, tintSavePatch } from '../../src/utils/projectTints.js'

const COLOURS = ['#2563EB', '#F59E0B', '#FFFFFF', '#000000', '#FEFEFE', '#0A0A0A', '#777777', '#D7E3FF']
const Ls = (ramp) => ramp.map((t) => t.L)
const falls = (line) => line.every((L, i) => i === 0 || L <= line[i - 1] + 1e-9)

test('wherever a step is dragged, your colour stays exact and no step passes another', () => {
  for (const hex of COLOURS) for (const steps of [9, 11, 13]) {
    const ramp = tintRampForHex(hex, steps)
    const k = ramp.findIndex((t) => t.label === '500')
    for (let i = 0; i < steps; i++) for (const want of [-1, 0, 0.3, 0.55, 0.8, 1, 2]) {
      const line = pullLine(Ls(ramp), k, i, want)
      assert.ok(falls(line), `${hex} ${steps} step ${i} to ${want}`)
      assert.equal(line[k], ramp[k].L)
      const drawn = tintRampForHex(hex, steps, 0, { shape: shapeOf(line, hex, steps, 0, {}) })
      assert.equal(drawn[k].hex, hex)
      assert.ok(falls(Ls(drawn)))
    }
  }
})

test('the ramp is drawn where it was dragged to, and the steps beside it follow', () => {
  for (const spacing of ['perceived', 'linear']) for (const curve of [0, 1, 2]) {
    const opts = { spacing, lightness: 12 }
    const before = Ls(tintRampForHex('#2563EB', 11, curve, opts))
    const line = pullLine(before, 5, 2, before[2] + 0.04)
    const after = Ls(tintRampForHex('#2563EB', 11, curve, { ...opts, shape: shapeOf(line, '#2563EB', 11, curve, opts) }))
    assert.ok(Math.abs(after[2] - before[2] - 0.04) < 0.002)
    assert.ok(after[3] > before[3] && after[3] - before[3] < 0.03)
    assert.deepEqual(after.slice(5), before.slice(5))
  }
})

test('no shape gives the ramp it always gave', () => {
  assert.deepEqual(tintRampForHex('#2563EB', 11, 0, { shape: null }), tintRampForHex('#2563EB'))
  assert.equal(shapeOf(Ls(tintRampForHex('#2563EB')), '#2563EB', 11, 0, {}), null)
})

test('a shape carries to another number of steps and another place for your colour', () => {
  const shape = [0, 0.1, 0.2, 0.1, 0, 0, 0, -0.1, 0, 0, 0]
  assert.equal(fitShape(shape, 5, 11, 5), shape)
  assert.equal(fitShape(null, 5, 9, 4), null)
  for (const [steps, k] of [[9, 4], [13, 6], [11, 0], [11, 10], [11, 3]]) {
    const next = fitShape(shape, 5, steps, k)
    if (next) { assert.equal(next.length, steps); assert.equal(next[k], 0); assert.ok(next.every(Number.isFinite)) }
  }
})

test('the line is one joined curve that passes through every step', () => {
  const line = Ls(tintRampForHex('#2563EB'))
  const widths = line.map((_, i) => (i === 5 ? 2.1 : 1))
  const nums = linePieces(line, widths).map((d) => d.match(/-?[\d.]+/g).map(Number))
  nums.forEach((n, i) => {
    assert.equal(n[0], 0)
    assert.equal(n[6], 50)
    assert.ok(Math.abs(n[7] - (97 - line[i] * 94)) < 0.01)
    assert.equal(n[12], 100)
    if (i) assert.ok(Math.abs(n[1] - nums[i - 1][13]) < 0.02, 'joins the cell before it')
  })
})

test('a shape is kept for the tab and with a saved project, and a broken one is dropped', () => {
  const shape = [0, 0, 0.05, 0.02, 0, 0, 0, 0, 0, 0, 0]
  const record = (s) => JSON.stringify({ basis: 'B', sources: [{ hex: '#2563EB', at: '500', shape: s }], steps: 11, curve: 0, lightness: 0, saturation: 100 })
  assert.deepEqual(parseTintWorking(record(shape), 'B').sources[0].shape, shape)
  for (const bad of [[1], 'x', shape.map(() => 99), shape.map(() => null)]) assert.equal('shape' in parseTintWorking(record(bad), 'B').sources[0], false)
  assert.equal(readShape(undefined, 11), null)
  const scale = tintRampForHex('#2563EB', 11, 0, { shape }).map((t) => t.hex)
  const { patch } = tintSavePatch({}, { hex: '#2563EB', scale, curve: 0, tune: { spacing: 'perceived', lightness: 0, saturation: 100, shape }, hasPalette: false })
  assert.deepEqual(openedRamp(patch).tune.shape, shape)
})
