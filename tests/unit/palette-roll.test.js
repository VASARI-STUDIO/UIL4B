// Randomise variety. rollPalette is the engine behind Space and the Randomise
// button, so these tests measure what a person sees over a run of presses:
// palettes that differ from the last few, hues all round the wheel, and more
// than one tonal shape. The same harness is pointed at the old Auto engine as a
// negative control, so a threshold that cannot fail would be caught here.
import test from 'node:test'
import assert from 'node:assert/strict'
import { autoTonalPalette, hexToHct } from '../../src/utils/colors.js'
import {
  AUTO_TEMPLATE_IDS, HISTORY_WINDOW, mulberry32, paletteDistance, rollPalette,
} from '../../src/utils/paletteRoll.js'

const ROLLS = 50
const PRO_HARMONY_IDS = ['analogous', 'complement', 'triadic', 'split', 'tetradic', 'custom']

function run(opts, seed = 1, n = ROLLS) {
  const rng = mulberry32(seed)
  const history = []
  for (let i = 0; i < n; i++) history.push(rollPalette({ ...opts, history, rng }))
  return history
}

function measure(rolls) {
  const d = (i, j) => paletteDistance(rolls[i].colors, rolls[j].colors)
  let windowMin = Infinity
  for (let i = 0; i < rolls.length; i++) {
    for (let j = Math.max(0, i - (HISTORY_WINDOW - 1)); j < i; j++) windowMin = Math.min(windowMin, d(i, j))
  }
  const steps = []
  for (let i = 1; i < rolls.length; i++) steps.push(d(i, i - 1))
  steps.sort((a, b) => a - b)
  const bins = new Set(rolls.map(r => Math.floor(hexToHct(r.colors[0])[0] / 30)))
  let longestRun = 0, run = 0, prev
  for (const r of rolls) {
    run = r.template === prev ? run + 1 : 1
    prev = r.template
    longestRun = Math.max(longestRun, run)
  }
  return {
    windowMin,
    medianStep: steps[Math.floor(steps.length / 2)],
    hueBins: bins.size,
    templates: new Set(rolls.map(r => r.template)).size,
    longestRun,
  }
}

function passes(m) {
  return m.windowMin >= 12 && m.medianStep >= 25 && m.hueBins >= 10 && m.templates >= 4 && m.longestRun <= 3
}

test('the same seed and history give the same palette', () => {
  const a = run({ isPro: false }, 7, 12)
  const b = run({ isPro: false }, 7, 12)
  assert.deepEqual(a.map(r => r.colors), b.map(r => r.colors))
  const history = a.slice(0, 5)
  const x = rollPalette({ history, rng: mulberry32(99) })
  const y = rollPalette({ history, rng: mulberry32(99) })
  assert.deepEqual(x, y)
})

test('50 free Auto rolls clear the variety thresholds', () => {
  const m = measure(run({ isPro: false }))
  assert.ok(m.windowMin >= 12, `rolls within 8 of each other stay at least 12 apart (${m.windowMin.toFixed(1)})`)
  assert.ok(m.medianStep >= 25, `consecutive rolls differ by a median of at least 25 (${m.medianStep.toFixed(1)})`)
  assert.ok(m.hueBins >= 10, `the primary hue lands in at least 10 of 12 bins (${m.hueBins})`)
  assert.ok(m.templates >= 4, `at least 4 tonal shapes appear (${m.templates})`)
  assert.ok(m.longestRun <= 3, `no shape repeats more than 3 times in a row (${m.longestRun})`)
})

test('50 Pro Auto rolls clear the variety thresholds', () => {
  assert.ok(passes(measure(run({ isPro: true }))))
})

test('the thresholds fail on the old Auto engine (negative control)', () => {
  const old = Array.from({ length: ROLLS }, () => ({ colors: autoTonalPalette(), template: 'classic' }))
  const m = measure(old)
  assert.equal(passes(m), false, 'the old engine must not pass')
  assert.ok(m.templates < 4 && m.longestRun > 3, 'the old engine has one shape')
})

test('the new engine beats the old one on step size by at least 40 percent', () => {
  const old = Array.from({ length: ROLLS }, () => ({ colors: autoTonalPalette(), template: 'classic' }))
  const before = measure(old).medianStep
  const after = measure(run({ isPro: false })).medianStep
  assert.ok(after >= before * 1.4, `median step ${after.toFixed(1)} against ${before.toFixed(1)} before`)
})

test('free rolls never use a Pro harmony, whatever system is asked for', () => {
  for (const system of ['auto', 'monochromatic', ...PRO_HARMONY_IDS]) {
    for (const r of run({ isPro: false, system }, 3, 30)) {
      assert.equal(r.harmony, null, `free ${system} roll named a harmony`)
    }
  }
  for (const r of run({ isPro: false }, 5, 30)) {
    assert.ok(AUTO_TEMPLATE_IDS.includes(r.template), `${r.template} is an Auto shape`)
  }
})

test('Pro Auto rolls name a harmony some of the time, never the same twice running', () => {
  const rolls = run({ isPro: true }, 1, 60)
  const named = rolls.filter(r => r.harmony)
  assert.ok(named.length >= 10, `harmonies appeared (${named.length})`)
  assert.ok(named.every(r => PRO_HARMONY_IDS.includes(r.harmony)))
  for (let i = 1; i < rolls.length; i++) {
    if (rolls[i].harmony) assert.notEqual(rolls[i].harmony, rolls[i - 1].harmony)
  }
})

test('a roll is five valid colours', () => {
  for (const r of run({ isPro: true }, 2, 20)) {
    assert.equal(r.colors.length, 5)
    for (const c of r.colors) assert.match(c, /^#[0-9a-f]{6}$/i)
  }
})
