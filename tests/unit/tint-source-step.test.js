// The source colour is a step of its own ramp: the typed hex, unchanged, on step
// 500 unless another step is chosen. Everything here goes through
// tintRampForHex, and the order of the steps is judged by WCAG luminance worked
// out below, not by the ramp's own lightness numbers.
import test from 'node:test'
import assert from 'node:assert/strict'

import { tintRampForHex, TINT_LABELS } from '../../src/utils/tintRamp.js'
import { tintFix } from '../../src/utils/contrastFixes.js'

const COUNTS = [9, 11, 13]
const CURVES = [0, 1, 2]
const SPACINGS = ['perceived', 'linear']
const LIGHTNESS = [-50, 0, 50]
const SATURATION = [0, 100, 150]
const SOURCES = ['#2563EB', '#249EAF', '#F2C14E', '#14224A', '#FFFDE7', '#0A0A0A', '#808080', '#FFFF00', '#0000FF']
const EXTREMES = ['#FFFFFF', '#000000']

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

function* settings() {
  for (const steps of COUNTS) for (const curve of CURVES) for (const spacing of SPACINGS) {
    for (const lightness of LIGHTNESS) for (const saturation of SATURATION) yield { steps, curve, spacing, lightness, saturation }
  }
}

const describe = (hex, at, s) => `${hex} at ${at}, ${JSON.stringify(s)}`

test('the typed hex is the chosen step exactly, on every step, count, curve, spacing and slider setting', () => {
  const wrong = []
  for (const { steps, curve, spacing, lightness, saturation } of settings()) {
    for (const hex of [...SOURCES, ...EXTREMES]) {
      for (const at of TINT_LABELS[steps]) {
        const ramp = tintRampForHex(hex, steps, curve, { at, spacing, lightness, saturation })
        assert.equal(ramp.length, steps)
        const got = ramp.find((r) => r.label === at).hex
        if (got !== hex) wrong.push(`${describe(hex, at, { steps, curve, spacing, lightness, saturation })}: ${got}`)
      }
    }
  }
  assert.deepEqual(wrong.slice(0, 5), [], `${wrong.length} ramps moved the source colour`)
})

test('the source sits on 500 when no step is named, whatever form the hex is typed in', () => {
  for (const typed of ['#2563eb', '2563EB', ' #2563EB ']) {
    assert.equal(tintRampForHex(typed).find((r) => r.label === '500').hex, '#2563EB', typed)
  }
  assert.equal(tintRampForHex('#36F').find((r) => r.label === '500').hex, '#3366FF')
})

test('a step this count does not have falls back to 500', () => {
  for (const [steps, missing] of [[9, '950'], [11, '975'], [11, 'nope'], [13, '1000']]) {
    assert.ok(!TINT_LABELS[steps].includes(missing), `${missing} must be absent from ${steps} steps`)
    const ramp = tintRampForHex('#249EAF', steps, 0, { at: missing })
    assert.equal(ramp.find((r) => r.label === '500').hex, '#249EAF', `${steps} steps, at ${missing}`)
    assert.deepEqual(ramp, tintRampForHex('#249EAF', steps, 0))
  }
})

test('no setting ever puts a lighter step after a darker one', () => {
  const reversed = []
  for (const { steps, curve, spacing, lightness, saturation } of settings()) {
    for (const hex of [...SOURCES, ...EXTREMES]) {
      for (const at of TINT_LABELS[steps]) {
        const ramp = tintRampForHex(hex, steps, curve, { at, spacing, lightness, saturation })
        for (let i = 1; i < ramp.length; i++) {
          if (luminance(ramp[i].hex) > luminance(ramp[i - 1].hex)) {
            reversed.push(`${describe(hex, at, { steps, curve, spacing, lightness, saturation })}: ${ramp[i - 1].hex} then ${ramp[i].hex}`)
          }
        }
      }
    }
  }
  assert.deepEqual(reversed.slice(0, 5), [], `${reversed.length} reversals`)
})

test('with the source on 500 and the sliders at rest, every step is darker than the one before', () => {
  for (const steps of COUNTS) for (const curve of CURVES) for (const spacing of SPACINGS) {
    for (const hex of SOURCES) {
      const ramp = tintRampForHex(hex, steps, curve, { spacing })
      for (let i = 1; i < ramp.length; i++) {
        assert.ok(luminance(ramp[i].hex) < luminance(ramp[i - 1].hex), `${hex} ${steps} steps, curve ${curve}, ${spacing}: ${ramp[i - 1].hex} then ${ramp[i].hex}`)
      }
    }
  }
})

test('pure white and black repeat on the side that has nowhere to go, and only there', () => {
  const white = tintRampForHex('#FFFFFF').map((r) => r.hex)
  assert.deepEqual(white.slice(0, 6), Array(6).fill('#FFFFFF'))
  assert.equal(new Set(white.slice(5)).size, 6)
  const black = tintRampForHex('#000000').map((r) => r.hex)
  assert.deepEqual(black.slice(5), Array(6).fill('#000000'))
  assert.equal(new Set(black.slice(0, 6)).size, 6)
})

test('every contrast fix offered from the ramp really passes, and is the closest step that does', () => {
  const levels = [0, 51, 102, 153, 204, 255]
  const grid = []
  for (const r of levels) for (const g of levels) for (const b of levels) {
    grid.push(`#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase())
  }
  const grounds = ['#FFFFFF', '#000000', '#767676', '#F5F5F5', '#14224A', '#F2C14E']
  let offered = 0
  for (const hex of grid) {
    const steps = tintRampForHex(hex).map((r) => r.hex)
    for (const ground of grounds) for (const goal of [3, 4.5, 7]) {
      const fix = tintFix(hex, ground, goal)
      const passing = steps.filter((s) => s !== hex && ratio(s, ground) >= goal)
      if (!fix) {
        assert.deepEqual(passing, [], `${hex} on ${ground} at ${goal}: a passing step was not offered`)
        continue
      }
      offered += 1
      assert.ok(ratio(fix.hex, ground) >= goal, `${hex} on ${ground}: ${fix.hex} is ${ratio(fix.hex, ground).toFixed(3)}, under ${goal}`)
      assert.ok(Math.abs(fix.ratio - ratio(fix.hex, ground)) < 0.001, 'the ratio shown is the ratio of the colour offered')
      const move = (h) => Math.abs(ratio(h, '#000000') - ratio(hex, '#000000'))
      assert.ok(passing.every((s) => move(fix.hex) <= move(s) + 1e-9), `${hex} on ${ground} at ${goal}: a closer step than ${fix.hex} passes`)
    }
  }
  assert.ok(offered > 1000, `only ${offered} fixes were offered, so the sweep proves little`)
})
