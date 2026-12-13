// The dark interface colours must meet the threshold they are chosen for, or say
// they do not. The fixed fallbacks they used (step 300 for the action fill, 400
// for the focus ring) could sit below 4.5:1 and 3:1 with nothing saying so.
//
// MUTATION: put `|| '300'` back after the fill step in darkInterfaceRoles and
// the first case fails (the fill is step 300 at a lower ratio than the best step).
import test from 'node:test'
import assert from 'node:assert/strict'
import { darkInterfaceRoles, pickStep, TINT_STEPS } from '../../src/utils/semanticModes.js'
import { kitPalette } from '../../src/utils/systemRoles.js'
import { contrastRatio } from '../../src/utils/colors.js'
import { contrast } from '../../src/utils/styleGuideExport.js'

const PAGE = '#111214'

// A palette whose action scale never reaches 4.5:1 on the dark page: every step
// is a dark grey, the lightest at step 50.
function darkScalePalette() {
  const scale = Object.fromEntries(TINT_STEPS.map((s, i) => {
    const v = (0x3a - i * 3).toString(16).padStart(2, '0')
    return [s, `#${v}${v}${v}`]
  }))
  return [
    { id: 'ink', hex: PAGE, scale },
    { id: 'pine', hex: '#3A3A3A', scale },
    { id: 'chalk', hex: '#F4F4F0', scale },
    { id: 'lilac', hex: '#888888', scale },
    { id: 'citron', hex: '#999999', scale },
  ]
}

test('1 · a scale with no step that reaches 4.5:1 returns the best step and says it does not meet', () => {
  const palette = darkScalePalette()
  const roles = darkInterfaceRoles(palette, undefined)
  const scale = palette[1].scale
  const best = Math.max(...TINT_STEPS.map((s) => contrast(scale[s], roles.background)))
  assert.ok(best < 4.5, 'the fixture must not reach 4.5:1')
  assert.equal(roles.meets.primary, false)
  assert.equal(contrast(roles.primary, roles.background), best)
})

test('2 · pickStep returns the nearest step that holds the minimum, else the best one', () => {
  const scale = { 50: '#FFFFFF', 100: '#EEEEEE', 200: '#999999', 300: '#555555' }
  const hit = pickStep(scale, '200', '#000000', 4.5)
  assert.equal(hit.meets, true)
  assert.ok(hit.ratio >= 4.5)
  const miss = pickStep({ 50: '#222222', 100: '#333333' }, '100', '#000000', 4.5)
  assert.equal(miss.meets, false)
  assert.equal(miss.step, '100')
  assert.equal(miss.ratio, contrast('#333333', '#000000'))
})

test('3 · over 200 seeded palettes every dark pair meets its threshold or carries meets: false', () => {
  let seed = 20261205
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }
  const hex = () => '#' + [0, 0, 0].map(() => Math.floor(rnd() * 256).toString(16).padStart(2, '0')).join('')
  let flagged = 0
  for (let i = 0; i < 200; i++) {
    const design = { palette: { colors: [hex(), hex(), hex(), hex(), hex()] } }
    const roles = darkInterfaceRoles(kitPalette(design), design.states)
    const fill = contrastRatio(roles.primary, roles.background)
    const ring = contrastRatio(roles.focus, roles.background)
    if (!roles.meets.primary) flagged++
    assert.ok(roles.meets.primary || fill < 4.5, `palette ${i}: fill ${fill} is flagged only when it fails`)
    assert.ok(roles.meets.primary === false || fill >= 4.5, `palette ${i}: fill ${fill.toFixed(2)} is under 4.5 but not flagged`)
    assert.ok(roles.meets.focus === false || ring >= 3, `palette ${i}: ring ${ring.toFixed(2)} is under 3 but not flagged`)
  }
  assert.ok(flagged >= 0)
})
