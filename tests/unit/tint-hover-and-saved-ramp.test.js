// Two rules for what a kit and its downloads take from a tint ramp.
//   1. The primary button's hover is never the button's own fill, also when the
//      typed colour sits on 600, the step the hover is read from.
//   2. A saved ramp counts only while `tints.from` records the active colour.
//      Without that record, or with another colour in it, downloads derive the
//      ramp from the colour.
//   Break: in hoverStep keep the usual step whenever the label reads on it
//   (rule 1); in exportRampOf drop the tintsCurrent condition (rule 2).
import test from 'node:test'
import assert from 'node:assert/strict'

import { tintRampForHex } from '../../src/utils/tintRamp.js'
import { interfaceRoles, kitPalette, kitSemantic } from '../../src/utils/systemRoles.js'
import { darkInterfaceRoles } from '../../src/utils/semanticModes.js'
import { designTokens } from '../../src/utils/designTokens.js'
import { swatchGroups } from '../../src/utils/swatchFiles.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const designOf = (hex, tints) => ({
  ...DEFAULT_DESIGN,
  palette: { base: hex, harmony: 'auto', colors: [hex] },
  tints: { ...DEFAULT_DESIGN.tints, scale: undefined, from: undefined, ...tints },
})
const rolesOf = (design) => interfaceRoles(kitPalette(design), kitSemantic(design))
// What the Tint tool saves with "Your colour: <step>".
const savedAt = (hex, at) => ({ scale: tintRampForHex(hex, 11, 0, { at }).map((s) => s.hex.toLowerCase()), from: hex })

const HOVER_CASES = [
  ['#2563EB with "Your colour: 600"', designOf('#2563EB', savedAt('#2563EB', '600'))],
  ['#2563EB with no saved ramp', designOf('#2563EB')],
  ['a black primary', designOf('#000000')],
  ['a black primary with "Your colour: 600"', designOf('#000000', savedAt('#000000', '600'))],
]

for (const [name, design] of HOVER_CASES) {
  test(`${name}: the hover differs from the button's fill, light and dark`, () => {
    const light = rolesOf(design)
    const fill = kitPalette(design).find((slot) => slot.id === 'pine').hex
    const dark = darkInterfaceRoles(kitPalette(design), design.states)
    assert.notEqual(light.primaryHover.toUpperCase(), fill.toUpperCase(), 'light')
    assert.notEqual(dark.primaryHover.toUpperCase(), dark.primary.toUpperCase(), 'dark')
  })
}

// Eleven colours no ramp of the primary would produce, so any use of them shows.
const FOREIGN = Array.from({ length: 11 }, (_, i) => `#ff00${(i + 16).toString(16)}`)
const downloads = (design) => ({
  tokens: designTokens(design).map((t) => [t.path.join('.'), t.value]),
  swatches: swatchGroups(design),
  roles: rolesOf(design),
})
const carriesForeign = (file) => JSON.stringify(file).toLowerCase().includes('#ff00')

test('a saved ramp recorded as made from the active colour is what the downloads carry', () => {
  const files = downloads(designOf('#249EAF', { scale: FOREIGN, from: '#249EAF' }))
  assert.ok(carriesForeign(files.tokens), 'token file')
  assert.ok(carriesForeign(files.swatches), 'swatch file')
  assert.ok(carriesForeign(files.roles), 'system roles')
})

for (const [name, from] of [['no record of its colour', undefined], ['another colour recorded', '#C2410C']]) {
  test(`a saved ramp with ${name} is in no token, swatch or system role download`, () => {
    const files = downloads(designOf('#249EAF', { scale: FOREIGN, from }))
    assert.deepEqual(files, downloads(designOf('#249EAF')))
  })
}
