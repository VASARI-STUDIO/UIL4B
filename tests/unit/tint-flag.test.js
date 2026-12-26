// The Tint preview's footer flag is worked out from the ramp as drawn: change the source colour
// (its hue) and the flag's ratio changes, and every printed ratio is floored to one decimal.
//
// Seen to fail (break it, watch the named test fail, restore):
//   1  in tintFlag change the Math.floor in ratioFloor to Math.round: "ratios are floored" fails
//   2  in tintFlag always return the ok flag: "changing the source colour changes the flag" fails
//   3  in previewColours drop the `mirror(label)` mapping: "the dark mapping" fails
import test from 'node:test'
import assert from 'node:assert/strict'
import { buildRamp } from '../../src/utils/tintRamp.js'
import { tintFlag, previewColours, ratioFloor } from '../../src/utils/tintPreview.js'
import { contrastRatio } from '../../src/utils/colors.js'

// A light ramp pushed to its limit, so the body text step falls under 4.5:1 on the page.
const ramp = (hue) => buildRamp(hue, 0.12, 11, 0, { lightness: 50 })

test('changing the source colour changes the flag and its ratio', () => {
  const a = tintFlag(ramp(200), 11)
  const b = tintFlag(ramp(90), 11)
  assert.equal(a.tone, 'error')
  assert.equal(b.tone, 'error')
  assert.notEqual(a.text, b.text)
  assert.match(a.text, /^Text step 700 is \d+\.\d:1 on the page, needs 4\.5:1$/)
})

test('a passing ramp says so, and the flag follows the theme', () => {
  const ok = tintFlag(buildRamp(200, 0.12, 11, 0), 11)
  assert.deepEqual(ok, { tone: 'ok', text: 'Text, headings and the button label pass' })
  assert.equal(tintFlag(ramp(200), 11, true).tone, 'ok')
  assert.equal(tintFlag(buildRamp(200, 0.12, 11, 0, { lightness: -50 }), 11, true).tone, 'error')
})

test('ratios are floored to one decimal', () => {
  const r = ramp(200)
  const { hex } = previewColours(r, 11)
  const raw = contrastRatio(hex.text, hex.page)
  assert.equal(ratioFloor(hex.text, hex.page), `${(Math.floor(raw * 10) / 10).toFixed(1)}:1`)
  assert.ok(Number(ratioFloor(hex.text, hex.page).split(':')[0]) <= raw)
  assert.ok(tintFlag(r, 11).text.includes(ratioFloor(hex.text, hex.page)))
})

test('the dark mapping takes the mirrored step and keeps the button', () => {
  const r = buildRamp(200, 0.12, 11, 0)
  const light = previewColours(r, 11)
  const dark = previewColours(r, 11, true)
  assert.equal(dark.steps.page, '950')
  assert.equal(dark.steps.head, '100')
  assert.equal(dark.steps.text, '300')
  assert.equal(dark.steps.button, light.steps.button)
  assert.equal(dark.hex.button, light.hex.button)
  assert.notEqual(dark.hex.page, light.hex.page)
})

test('the flag passes only when every text pair the page paints reaches 4.5:1', () => {
  const pairs = [['text', 'page'], ['text', 'card'], ['head', 'page'], ['head', 'card'], ['darkInk', 'dark'], ['darkSub', 'dark'], ['buttonInk', 'button']]
  let cardOnly = 0
  for (let hue = 0; hue < 360; hue += 30) for (const count of [9, 11, 13]) for (const lightness of [-50, 0, 25, 50]) for (const dark of [false, true]) {
    const r = buildRamp(hue, 0.12, count, 0, { lightness })
    const { hex } = previewColours(r, count, dark)
    const short = pairs.filter(([ink, on]) => contrastRatio(hex[ink], hex[on]) < 4.5)
    assert.equal(tintFlag(r, count, dark).tone, short.length ? 'error' : 'ok', `${hue} ${count} ${lightness} ${dark}`)
    if (short.length && !short.some(([, on]) => on === 'page')) cardOnly += 1
  }
  // The page alone would pass these, so the loop really reaches the card.
  assert.ok(cardOnly > 0)
})
