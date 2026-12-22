// "Save to project" on the Tint tool: what the saved copy keeps, shows,
// downloads and reopens.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyDesignPatch } from '../../src/utils/designPatch.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { deriveTints, exportRampOf, keptRamps, openedRamp, tintScaleOf, tintSavePatch, tintsFor } from '../../src/utils/projectTints.js'
import { tintRampForHex } from '../../src/utils/tintRamp.js'
import { designTokens } from '../../src/utils/designTokens.js'
import { swatchGroups } from '../../src/utils/swatchFiles.js'
import { buildCSSVars } from '../../src/utils/exportBuilder.js'

const ORANGE = '#F97316'
const BLUE = '#2A60E8'
const ramp = (hex, steps = 11, curve = 0, at = '500') => tintRampForHex(hex, steps, curve, { at }).map((s) => s.hex)
const blueProject = () => ({ ...DEFAULT_DESIGN, palette: { ...DEFAULT_DESIGN.palette, base: BLUE, colors: [BLUE] }, tints: tintsFor(BLUE) })
const save = (design, opts) => {
  const { kind, patch } = tintSavePatch(design, { hex: ORANGE, hasPalette: true, ownTints: design.tints, ...opts })
  return { kind, saved: applyDesignPatch(design, patch) }
}

test('a blank project takes the saved colour as its first, with its ramp and step', () => {
  const scale = ramp(ORANGE, 13, 0, '300')
  const { kind, saved } = save(DEFAULT_DESIGN, { scale, hasPalette: false })
  assert.equal(kind, 'first')
  assert.deepEqual(saved.palette.colors, [ORANGE])
  assert.deepEqual(tintScaleOf(saved), scale)
  assert.deepEqual(openedRamp(saved), { steps: 13, at: '300', scale })
  const primary = designTokens(saved).find((t) => t.path.join('/') === 'color/primary/$root')
  assert.equal(primary.value, ORANGE.toLowerCase())
})

test('another colour is kept beside the palette and the ramp saved before', () => {
  const hand = ramp(BLUE, 9)
  const before = { ...blueProject(), tints: { ...tintsFor(BLUE), scale: hand } }
  // Typing the colour has already written its ramp over the working copy.
  const working = { ...before, tints: tintsFor(ORANGE) }
  const scale = ramp(ORANGE, 9)
  const { kind, saved } = save(working, { scale, ownTints: before.tints })
  assert.equal(kind, 'kept')
  assert.deepEqual(saved.palette, before.palette)
  assert.deepEqual(tintScaleOf(saved), hand)
  assert.deepEqual(keptRamps(saved).map((r) => [r.from, r.scale]), [[ORANGE, scale]])
  assert.deepEqual(openedRamp(saved), { steps: 9, at: '500', scale, from: ORANGE })
  const tokens = designTokens(saved).filter((t) => t.path[1] === 'tint-f97316')
  assert.equal(tokens.length, 10)
  assert.equal(swatchGroups(saved).find((g) => g.group === `Saved tints – ${ORANGE}`).swatches.length, 9)
  assert.match(buildCSSVars(saved), new RegExp(`--tint-f97316-500: ${ORANGE};`))
})

test('a kept palette colour downloads its saved ramp, and an own-colour save reopens on its own', () => {
  const two = blueProject()
  two.palette = { ...two.palette, colors: [BLUE, ORANGE] }
  const scale = ramp(ORANGE, 13)
  const { saved } = save(two, { scale })
  assert.deepEqual(exportRampOf(saved, ORANGE), scale)
  assert.equal(designTokens(saved).some((t) => t.path[1] === 'tint-f97316'), false)
  const again = save(saved, { hex: BLUE, scale: ramp(BLUE, 9) })
  assert.equal(again.kind, 'own')
  assert.deepEqual(openedRamp(again.saved), { steps: 9, at: '500', scale: ramp(BLUE, 9) })
  assert.equal(keptRamps(again.saved).length, 1)
})

test('High contrast is remembered; a ramp saved without a curve opens as Even', () => {
  const scale = ramp(BLUE, 11, 2)
  const { saved } = save(blueProject(), { hex: BLUE, scale, curve: 2 })
  assert.equal(openedRamp(saved).curve, 2)
  const old = { ...blueProject(), tints: { scale, from: BLUE } }
  assert.deepEqual(openedRamp(old), { steps: 11, at: '500', scale })
  assert.equal(tintsFor(BLUE, saved.tints).curve, 0)
})

test('saving the same colour again replaces its ramp, whatever the case of its hex', () => {
  const first = save(blueProject(), { scale: ramp(ORANGE, 9) }).saved
  const again = save(first, { hex: ORANGE.toLowerCase(), scale: ramp(ORANGE, 13), curve: 2 }).saved
  assert.deepEqual(keptRamps(again).map((r) => [r.from, r.scale.length, r.curve]), [[ORANGE.toLowerCase(), 13, 2]])
})

test('a project saved before kept ramps existed, or holding a damaged one, still reads', () => {
  const old = { ...blueProject(), tints: { scale: ramp(BLUE, 11), from: BLUE } }
  assert.deepEqual(keptRamps(old), [])
  assert.deepEqual(exportRampOf(old, BLUE), ramp(BLUE, 11))
  assert.deepEqual(exportRampOf(old, ORANGE), ramp(ORANGE, 11).map((c) => c.toLowerCase()))
  const damaged = { ...old, keptTints: { open: ORANGE, ramps: [null, { from: 'red', scale: ramp(ORANGE, 9) }, { from: ORANGE, scale: ['#fff'] }] } }
  assert.deepEqual(keptRamps(damaged), [])
  assert.deepEqual(openedRamp(damaged), { steps: 11, at: '500', scale: ramp(BLUE, 11) })
})

test('a kept ramp outlives its colour being taken out of the palette', () => {
  const two = blueProject()
  two.palette = { ...two.palette, colors: [BLUE, ORANGE] }
  const scale = ramp(ORANGE, 9)
  const { saved } = save(two, { scale })
  const removed = { ...saved, palette: { ...saved.palette, colors: [BLUE] } }
  assert.equal(designTokens(removed).filter((t) => t.path[1] === 'tint-f97316').length, 10)
  assert.deepEqual(swatchGroups(removed).find((g) => g.group === `Saved tints – ${ORANGE}`).swatches.map((s) => s.hex), scale.map((c) => c.toUpperCase()))
})

test('a kept colour made active shows the same ramp on the page as in the download', () => {
  const two = blueProject()
  two.palette = { ...two.palette, colors: [BLUE, ORANGE] }
  const scale = ramp(ORANGE, 13)
  const { saved } = save(two, { scale })
  const swapped = { ...saved, palette: { ...saved.palette, activeIdx: 1 } }
  assert.deepEqual(exportRampOf(swapped, ORANGE), scale)
  assert.deepEqual(tintScaleOf(swapped), scale)
})

test('a kept colour made active stays on its saved ramp through later saves', () => {
  const two = blueProject()
  two.palette = { ...two.palette, colors: [BLUE, ORANGE] }
  const scale = ramp(ORANGE, 13, 2)
  const swapped = { ...save(two, { scale, curve: 2 }).saved }
  swapped.palette = { ...swapped.palette, activeIdx: 1 }
  assert.equal(deriveTints(swapped).curve, 2)
  const other = save(swapped, { hex: '#16A34A', scale: ramp('#16A34A', 9) }).saved
  assert.deepEqual(tintScaleOf(other), scale)
  assert.deepEqual(exportRampOf(other, ORANGE), scale)
})

test('kept ramps stop at 24, the oldest dropped and the open one kept', () => {
  let design = blueProject()
  const hexes = Array.from({ length: 26 }, (_, i) => `#F9${(16 + i).toString(16)}16`)
  for (const hex of hexes) design = save(design, { hex, scale: ramp(hex, 9) }).saved
  assert.deepEqual(keptRamps(design).map((r) => r.from), hexes.slice(2))
  assert.equal(design.keptTints.open, hexes[25])
})

