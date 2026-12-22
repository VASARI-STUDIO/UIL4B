// A brand with one colour gets its page and text colours made from it. The tint
// ramp puts that colour on step 500; the automatic page and text come from the
// page scale and must not move with it. Fixed values for three brands.
//   Break: take the canvas from the primary's own ramp in kitPalette
//   (page['50'] -> kitScale(design, primary)['50']).
import test from 'node:test'
import assert from 'node:assert/strict'

import { interfaceRoles, kitPalette, kitSemantic } from '../../src/utils/systemRoles.js'
import { darkInterfaceRoles } from '../../src/utils/semanticModes.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const BRANDS = [
  { primary: '#2563EB', page: '#F4F7FE', text: '#05070A' },
  { primary: '#0A7562', page: '#BCE6DE', text: '#050A09' },
  { primary: '#249EAF', page: '#F4FAFB', text: '#06090A' },
]

for (const { primary, page, text } of BRANDS) {
  test(`${primary}: the automatic page and text colours, light and dark`, () => {
    const design = { ...DEFAULT_DESIGN, palette: { base: primary, harmony: 'auto', colors: [primary] } }
    const palette = kitPalette(design)
    const light = interfaceRoles(palette, kitSemantic(design))
    const dark = darkInterfaceRoles(palette, design.states)
    assert.deepEqual(
      { page: light.background, text: light.onSurface, darkPage: dark.background, darkText: dark.onSurface },
      { page, text, darkPage: text, darkText: page },
    )
  })
}
