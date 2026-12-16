// The Contrast preview's checks (src/components/tool-previews/contrast/checks.js): every shown
// ratio and every pass or fail comes from the one ratio the page passes in, and the printed number
// is floored to one decimal so a failing 4.46 never reads "4.5:1".
import test from 'node:test'
import assert from 'node:assert/strict'
import { contrastRatio } from '../../src/utils/colors.js'
import {
  floorRatio, ratioLabel, TEXT_ROWS, textResult, partResult, textFlag, formFlag, textLegend, formLegend,
} from '../../src/components/tool-previews/contrast/checks.js'

test('the printed ratio is floored to one decimal, never rounded up', () => {
  assert.equal(floorRatio(4.46), 4.4)
  assert.equal(ratioLabel(4.46), '4.4:1')
  assert.equal(ratioLabel(4.4999), '4.4:1')
  assert.equal(ratioLabel(2.99), '2.9:1')
  assert.equal(ratioLabel(3), '3.0:1')
  assert.equal(ratioLabel(4.5), '4.5:1')
  assert.equal(ratioLabel(7), '7.0:1')
  // a float that lands a hair under a tenth keeps it
  assert.equal(ratioLabel(2.9999999999999996), '3.0:1')
})

test('at 4.46 the floor rule holds in every note and flag, and the body text fails', () => {
  const body = textResult(TEXT_ROWS[1], 4.46)
  assert.equal(body.pass, false)
  assert.equal(body.result, 'Fails at 4.4:1')
  assert.match(textFlag(4.46).text, /4\.4:1/)
  assert.doesNotMatch(textFlag(4.46).text, /4\.5:1, |at 4\.5/)
  assert.match(formFlag(4.46).text, /Text fails at 4\.4:1/)
  assert.equal(partResult('Edges', 3, 4.46).result, 'Pass at 4.4:1')
})

test('each size needs its own threshold, at the edges of 3 and 4.5', () => {
  const [large, body, bold] = TEXT_ROWS
  const pass = (ratio) => [large, body, bold].map((r) => textResult(r, ratio).pass)
  assert.deepEqual(pass(2.99), [false, false, false])
  assert.deepEqual(pass(3.0), [true, false, true])
  assert.deepEqual(pass(4.46), [true, false, true])
  assert.deepEqual(pass(4.5), [true, true, true])
  assert.deepEqual(pass(7.0), [true, true, true])
  assert.equal(textResult(bold, 3).need, '18.66 px bold, needs 3:1')
  assert.equal(textResult(body, 3).need, '16 px regular, needs 4.5:1')
})

test('the flags change with the ratio band', () => {
  assert.deepEqual(textFlag(7.1), { tone: 'ok', text: 'Passes at every size, 7.1:1' })
  assert.deepEqual(textFlag(3.8), { tone: 'error', text: '16 px fails at 3.8:1, needs 4.5:1' })
  assert.deepEqual(textFlag(2.4), { tone: 'error', text: 'Fails at every size, 2.4:1. Even 24 px needs 3:1' })
  assert.deepEqual(formFlag(6.1), { tone: 'ok', text: 'Every part passes, 6.1:1' })
  assert.equal(formFlag(3.6).text, 'Text fails at 3.6:1, needs 4.5:1. Edges and the ring pass')
  assert.equal(formFlag(2.2).text, 'Every part fails at 2.2:1. Edges need 3:1, text 4.5:1')
})

test('changing the pair changes every shown ratio and pass or fail', () => {
  const pairs = [['#000000', '#FFFFFF'], ['#8A8A8A', '#FFFFFF'], ['#BDBDBD', '#FFFFFF']]
  const seen = pairs.map(([fg, bg]) => {
    const ratio = contrastRatio(fg, bg)
    return {
      notes: TEXT_ROWS.map((r) => textResult(r, ratio)),
      parts: [partResult('Text', 4.5, ratio), partResult('Edges', 3, ratio)],
      flags: [textFlag(ratio), formFlag(ratio)],
    }
  })
  // every pair gives a different set of printed ratios
  const printed = seen.map((s) => s.notes[0].result)
  assert.equal(new Set(printed).size, pairs.length)
  // black on white passes everything, the mid grey splits, the pale grey fails everything
  assert.ok(seen[0].notes.every((n) => n.pass) && seen[0].parts.every((p) => p.pass))
  assert.deepEqual(seen[1].notes.map((n) => n.pass), [true, false, true])
  assert.deepEqual(seen[1].parts.map((p) => p.pass), [false, true])
  assert.ok(seen[2].notes.every((n) => !n.pass) && seen[2].parts.every((p) => !p.pass))
  assert.deepEqual(seen.map((s) => s.flags[0].tone), ['ok', 'error', 'error'])
})

test('the legend carries the foreground colour and what each chip needs', () => {
  const t = textLegend('#112233')
  assert.deepEqual(t.map((c) => c.key), ['large', 'body', 'bold'])
  assert.deepEqual(t.map((c) => c.ratio), ['needs 3:1', 'needs 4.5:1', 'needs 3:1'])
  assert.ok(t.every((c) => c.swatch === '#112233'))
  assert.deepEqual(formLegend('#112233').map((c) => c.key), ['text', 'edge'])
})
