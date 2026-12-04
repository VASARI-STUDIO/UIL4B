// The pure rules behind the checker's opening pair, its pair order, the column an
// applied fix writes to, and the HCT prompt's ramp. The browser spec is
// tests/user-sim/478-contrast-apply-and-opening.spec.js.
//
// MUTATIONS: worstFailingPair returns the highest failing ratio        -> "worst failing"
//            failuresFirstGroups returns groupPairs(pairs)             -> "failing pairs lead"
//            columnOfColour reads the hand-off role only               -> "column by colour"
//            hctToneRamp uses a fixed hue                              -> "ramp keeps the hue"
import test from 'node:test'
import assert from 'node:assert/strict'
import { failuresFirstGroups, worstFailingPair } from '../../src/utils/contrastStrip.js'
import { columnOfColour } from '../../src/utils/contrastFixes.js'
import { hctToneRamp } from '../../src/utils/hctToneRamp.js'
import { hexToHct } from '../../src/utils/colors.js'

const pair = (fg, bg, ratio) => ({ fg, bg, ratio, fgRole: null, bgRole: null })

test('worst failing pair is the lowest ratio under 4.5, or null', () => {
  const list = [pair('#111111', '#FFFFFF', 18), pair('#AAAAAA', '#FFFFFF', 2.3), pair('#888888', '#FFFFFF', 3.5)]
  assert.equal(worstFailingPair(list).ratio, 2.3)
  assert.equal(worstFailingPair([pair('#111111', '#FFFFFF', 18)]), null)
  assert.equal(worstFailingPair([]), null)
})

test('failing pairs lead, worst first, then the passing pairs by job', () => {
  const list = [pair('#111111', '#FFFFFF', 18), pair('#888888', '#FFFFFF', 3.5), pair('#AAAAAA', '#FFFFFF', 2.3)]
  const groups = failuresFirstGroups(list)
  assert.equal(groups[0].job, 'fail')
  assert.deepEqual(groups[0].pairs.map((p) => p.ratio), [2.3, 3.5])
  assert.ok(groups.slice(1).every((g) => g.pairs.every((p) => p.ratio >= 4.5)))
  assert.equal(failuresFirstGroups([list[0]])[0].job !== 'fail', true)
})

test('column by colour: a palette colour is found without a role, white is not', () => {
  const colours = ['#1E3A8A', '#F59E0B', '#0F766E', '#F7F7F4', '#0B1220']
  assert.equal(columnOfColour(colours, '#f59e0b'), 1)
  assert.equal(columnOfColour(colours, '#FFFFFF'), -1)
  assert.equal(columnOfColour(colours, '#9CA3AF'), -1)
  assert.equal(columnOfColour(['#112233', '#112233'], '#112233', 'secondary'), 1)
})

test('the ramp keeps the colour\'s hue and marks one step', () => {
  const ramp = hctToneRamp('#14224A')
  assert.equal(ramp.steps.length, 10)
  assert.equal(ramp.steps.filter((s) => s.current).length, 1)
  const [hue] = hexToHct('#14224A')
  const [stepHue] = hexToHct(ramp.steps.find((s) => s.tone === 40).hex)
  assert.ok(Math.abs(stepHue - hue) < 12, `hue ${stepHue} stays near ${hue}`)
  assert.equal(hctToneRamp('nope'), null)
})
