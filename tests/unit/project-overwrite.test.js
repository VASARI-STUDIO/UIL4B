// Saving the working design over a saved project: a part the board does not hold
// must never empty the saved one, and what would change is named.
import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { fillGaps, listNames, planOverwrite } from '../../src/utils/projectOverwrite.js'
import { tintsFor } from '../../src/utils/projectTints.js'

const make = (patch) => ({ ...structuredClone(DEFAULT_DESIGN), ...patch })
const palette = (...colors) => ({ base: colors[0], colors, extraColors: [], activeIdx: 0, harmony: 'auto' })
const fonts = (heading, body) => ({ heading: { family: heading, weight: 700 }, body: { family: body, weight: 400 } })
const scale = (base, ratio) => ({ ...DEFAULT_DESIGN.typeScale, base, ratio })
const FULL = make({
  palette: palette('#0F5C5B', '#F2A65A'), tints: tintsFor('#0F5C5B'), fonts: fonts('Manrope', 'Lora'), typeScale: scale(18, 1.333),
  states: { ...DEFAULT_DESIGN.states, success: 2 }, logo: { src: 'data:image/png;base64,AA' }, identity: { name: 'Harbour', tagline: 'Open late' },
  gradient: { stops: [{ color: '#0F5C5B', position: 0 }, { color: '#F2A65A', position: 100 }], angle: 90, type: 'Linear' },
  keptTints: { ramps: [{ from: '#F2A65A', scale: tintsFor('#F2A65A').scale }], open: null },
})

test('a blank board changes nothing', () => {
  for (const board of [make(), {}, undefined, make({ source: { projectId: 'x' }, identity: { name: '' }, logo: null })]) {
    const plan = planOverwrite(FULL, board)
    assert.equal(plan.empty, true)
    assert.equal(plan.unchanged, true)
    assert.deepEqual(plan.design, FULL)
    assert.deepEqual(plan.replaced, [])
  }
})

test('one part on the board replaces that part and keeps every other', () => {
  const cases = [
    ['palette', { palette: palette('#112233', '#445566'), tints: tintsFor('#112233') }, 'palette'],
    ['fonts', { fonts: fonts('Sora', 'Inter') }, 'font pair'],
    ['typeScale', { typeScale: scale(16, 1.5) }, 'type scale'],
    ['states', { states: { ...DEFAULT_DESIGN.states, error: 3 } }, 'semantic colours'],
    ['logo', { logo: { src: 'data:image/png;base64,BB' } }, 'logo'],
    ['gradient', { gradient: { stops: [{ color: '#000000', position: 0 }, { color: '#ffffff', position: 100 }], angle: 0, type: 'Linear' } }, 'gradient'],
  ]
  for (const [key, patch, name] of cases) {
    const plan = planOverwrite(FULL, make(patch))
    assert.deepEqual(plan.replaced, [name], key)
    assert.ok(!plan.kept.includes(name), key)
    assert.deepEqual(plan.design[key], patch[key], key)
    for (const other of Object.keys(FULL)) {
      if (other === key || (key === 'palette' && other === 'tints')) continue
      assert.deepEqual(plan.design[other], FULL[other], `${key} changed ${other}`)
    }
  }
})

test('filling a part the project never had replaces nothing', () => {
  const saved = make({ palette: palette('#0F5C5B', '#F2A65A') })
  const plan = planOverwrite(saved, make({ fonts: fonts('Sora', 'Inter') }))
  assert.deepEqual([plan.replaced, plan.kept, plan.empty, plan.unchanged], [[], ['palette'], false, false])
  assert.deepEqual(plan.design.palette, saved.palette)
})

test('the same work twice is no change', () => {
  const plan = planOverwrite(FULL, { ...FULL, source: { projectId: 'x' } })
  assert.deepEqual([plan.replaced, plan.empty, plan.unchanged], [[], false, true])
  assert.equal('source' in plan.design, false)
})

test('a new palette does not carry the old colour ramp, and the same palette keeps a drawn one', () => {
  const next = planOverwrite(FULL, make({ palette: palette('#112233', '#445566') }))
  assert.notEqual(next.design.tints.from, '#0F5C5B')
  const drawn = { ...FULL, tints: { ...FULL.tints, scale: [...FULL.tints.scale].reverse() } }
  const same = planOverwrite(drawn, make({ palette: FULL.palette }))
  assert.deepEqual(same.design.tints, drawn.tints)
  assert.deepEqual(same.replaced, [])
})

test('a brand detail left blank keeps the saved one', () => {
  const plan = planOverwrite(FULL, make({ identity: { name: 'Pier', tagline: '' } }))
  assert.deepEqual(plan.design.identity, { name: 'Pier', tagline: 'Open late' })
  assert.deepEqual(plan.replaced, ['brand details'])
})

test('a default kept on purpose is a part, on either side', () => {
  const kept = make({ chosen: { fonts: true } })
  assert.equal(planOverwrite(kept, make()).design.chosen.fonts, true)
  const plan = planOverwrite(FULL, kept)
  assert.deepEqual(plan.replaced, ['font pair'])
  assert.equal(plan.design.fonts.heading.family, 'Inter')
})

test('a smaller saved value is named when it would change', () => {
  const heavy = { heading: { family: 'Inter', weight: 900 }, body: { family: 'Inter', weight: 300 } }
  const saved = make({ fonts: heavy, typeScale: { ...DEFAULT_DESIGN.typeScale, lineHeight: 1.8 }, states: { ...DEFAULT_DESIGN.states, baseStep: 700 } })
  const plan = planOverwrite(saved, make({ chosen: { fonts: true, 'type-scale': true, semantic: true } }))
  assert.deepEqual(plan.replaced, ['type scale', 'font pair', 'semantic colours'])
  const added = make({ palette: { ...palette('#0F5C5B', '#F2A65A'), extraColors: ['#FF0000'] } })
  assert.deepEqual(planOverwrite(added, make({ palette: palette('#0F5C5B', '#F2A65A') })).replaced, ['palette'])
})

test('a board value the project did not take is reported', () => {
  const heavy = { heading: { family: 'Inter', weight: 900 }, body: { family: 'Inter', weight: 300 } }
  const plan = planOverwrite(FULL, make({ fonts: heavy, typeScale: scale(16, 1.5) }))
  assert.deepEqual(plan.design.fonts, FULL.fonts)
  assert.equal(plan.left, true)
  assert.equal(planOverwrite(FULL, make({ typeScale: scale(16, 1.5) })).left, false)
  assert.equal(planOverwrite(FULL, FULL).left, false)
})

test('a tool’s starting value fills a gap but never replaces a saved part', () => {
  const board = make({ typeScale: scale(16, 1.5) })
  const shown = { ...board, fonts: fonts('Instrument Sans', 'Inter'), chosen: { fonts: true, 'type-scale': true } }
  const over = (saved, own = board) => planOverwrite(saved, fillGaps(saved, own, shown, ['fonts'])).design
  assert.equal(over(FULL).fonts.heading.family, 'Manrope')
  assert.equal(over(FULL).typeScale.ratio, 1.5)
  assert.equal(over(make({ palette: FULL.palette })).fonts.heading.family, 'Instrument Sans')
  assert.equal(over(FULL, make({ fonts: shown.fonts })).fonts.heading.family, 'Instrument Sans', 'picked on the board')
})

test('names read as a sentence', () => {
  assert.equal(listNames([]), '')
  assert.equal(listNames(['palette']), 'palette')
  assert.equal(listNames(['palette', 'logo', 'gradient']), 'palette, logo and gradient')
})
