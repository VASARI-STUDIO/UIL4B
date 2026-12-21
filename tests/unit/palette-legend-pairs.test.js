// The Kettlebird scene's colour bridge and the footer legend built from it:
//   sceneGround, sceneVars  (tool-previews/palette/sceneVars.js)
//   legendFromRoles, worstText  (tool-previews/palette/legendFromRoles.js)
//
// What has to hold:
//   1. sceneGround is the Subtle washed 60% toward white in the light set, else the derived canvas.
//   2. sceneVars sets every --pv-* name the Kettlebird CSS reads, to hex values the roles back, with the brand-as-text colour
//      clearing 4.5:1 on the ground it sits on.
//   3. Each legend chip's swatch, hex and ratio all describe ONE colour: the colour the scene paints (the lifted text colour for
//      Primary, the can's fill for Secondary and Accent, the swapped fill when a can is swapped).
//   4. worstText is the weakest of those same pairs, so the status line and the chips cannot disagree.
//
// Seen to fail (make each break, watch the named test fail, restore):
//   1  sceneGround: change `0.88` to `0.5`: "sceneGround washes ..." fails
//   2  legendFromRoles: use `roles.primary` for the Primary chip's colour: "Primary chip: ..." fails
//   3  legendFromRoles pairFor: use `roles.accent` where the can is swapped: "a swapped can ..." fails
//   4  worstText: sort descending: "worstText is the lowest ..." fails
import test from 'node:test'
import assert from 'node:assert/strict'
import { contrastRatio } from '../../src/utils/colors.js'
import { brandAsText, canRoles, derivePaletteRoles } from '../../src/utils/palettePreviewRoles.js'
import { sceneGround, sceneVars } from '../../src/components/tool-previews/palette/sceneVars.js'
import { legendFromRoles, worstText, liftNote } from '../../src/components/tool-previews/palette/legendFromRoles.js'

const TEAL = ['#20838d', '#2994c7', '#5b89d7', '#8a9fea', '#0f3a4a']
const PALE = ['#f6e58d', '#f9ebb0', '#fbe6a2', '#f3f0c0', '#fdf5d0']
// Primary #C43D29 and Accent slot #C84030 are one family, so the Accent can is swapped for a spare colour.
const TWINS = ['#C43D29', '#F2C14E', '#C84030', '#F4F6F5', '#1A2421']
const HEX = /^#[0-9a-f]{6}$/i
const floor1 = (r) => Math.floor(r * 10 + 1e-9) / 10

const SETS = { TEAL, PALE, TWINS }
const rolesFor = (colours, mode) => derivePaletteRoles(colours, { mode })

test('sceneGround washes the Subtle 88% toward white in the light set, and is the canvas otherwise', () => {
  // Hand-worked: black washed 88% toward white is 0.88 x 255 = 224.4, so 224 = 0xe0 on each channel.
  const light = { mode: 'light', unset: [], subtle: '#000000', primary: '#ff0000', canvas: '#123456' }
  assert.equal(sceneGround(light), '#e0e0e0')
  assert.equal(sceneGround({ ...light, mode: 'dark' }), '#123456', 'dark set uses the canvas')
  assert.equal(sceneGround({ ...light, unset: ['subtle'] }), '#123456', 'an unset Subtle uses the canvas')
  assert.equal(sceneGround({ ...light, subtle: '#ff0000' }), '#123456', 'a Subtle equal to the Primary uses the canvas')
})

test('sceneVars sets every name the Kettlebird CSS reads, as hex, with the brand text clearing 4.5:1 on the page', () => {
  for (const [name, set] of Object.entries(SETS)) {
    for (const mode of ['light', 'dark']) {
      const roles = rolesFor(set, mode)
      const vars = sceneVars(roles)
      for (const k of ['--pv-ground', '--pv-surface', '--pv-field', '--pv-line', '--pv-ink', '--pv-deep', '--pv-on-deep',
        '--pv-primary-text', '--pv-field-tint', '--pv-field-on-deep', '--pv-can-1', '--pv-can-1-ink', '--pv-can-2', '--pv-can-3-ink']) {
        assert.match(vars[k], HEX, `${name} ${mode} ${k}`)
      }
      assert.equal(vars['--pv-ground'], sceneGround(roles), `${name} ${mode} ground`)
      assert.equal(vars['--pv-ink'], roles.text)
      assert.equal(vars['--pv-line'], roles.border)
      assert.ok(contrastRatio(vars['--pv-primary-text'], vars['--pv-ground']) >= 4.5 - 1e-9, `${name} ${mode} primary text on the page`)
      assert.ok(contrastRatio(vars['--pv-on-deep'], vars['--pv-deep']) >= 4.5 - 1e-9, `${name} ${mode} ink on the deep band`)
      for (const n of [1, 2, 3]) assert.ok(contrastRatio(vars[`--pv-can-${n}-ink`], vars[`--pv-can-${n}`]) >= 4.5 - 1e-9, `${name} ${mode} can ${n} mark`)
    }
  }
})

test('sceneVars: in the dark set the deep band is darker than the page, so the ticker still separates from it', () => {
  const vars = sceneVars(rolesFor(TEAL, 'dark'))
  assert.ok(contrastRatio(vars['--pv-deep'], '#000000') < contrastRatio(vars['--pv-ground'], '#000000'), 'the band is nearer black than the page')
  assert.notEqual(vars['--pv-deep'], vars['--pv-ground'])
})

test('Primary chip: swatch, hex and the ratio shown are one colour, the lifted text colour on the page', () => {
  for (const [name, set] of Object.entries(SETS)) {
    const roles = rolesFor(set, 'light')
    const chip = legendFromRoles(roles).find((e) => e.key === 'primary')
    const text = brandAsText(roles.primary, [sceneGround(roles)])
    assert.equal(chip.colour, text.hex, `${name} swatch`)
    assert.equal(chip.hex, text.hex, `${name} hex`)
    assert.equal(chip.ratio, `text ${floor1(contrastRatio(chip.hex, sceneGround(roles))).toFixed(1)}:1`, `${name} the ratio is measured on the colour shown`)
  }
  // The pale Primary is lifted, so the chip is NOT the user's own hex: that is the case the old swatch got wrong.
  const pale = rolesFor(PALE, 'light')
  assert.notEqual(legendFromRoles(pale).find((e) => e.key === 'primary').hex.toLowerCase(), PALE[0].toLowerCase())
})

test('Secondary and Accent chips: the colour is the can fill and the ratio is its mark ink on that fill', () => {
  const roles = rolesFor(TEAL, 'light')
  const { cans } = canRoles(roles)
  for (const role of ['secondary', 'accent']) {
    const chip = legendFromRoles(roles).find((e) => e.key === role)
    const can = cans.find((c) => c.role === role)
    assert.equal(chip.hex, can.fill)
    assert.equal(chip.colour, can.fill)
    assert.equal(chip.ratio, `fill ${floor1(contrastRatio(can.ink, can.fill)).toFixed(1)}:1`)
  }
})

test('a swapped can shows the swapped fill on its chip, not the slot colour the scene did not paint', () => {
  const roles = rolesFor(TWINS, 'light')
  const { cans, swaps } = canRoles(roles)
  assert.ok(swaps.length > 0, 'precondition: this palette swaps a can')
  const swapped = cans.find((c) => c.swapped)
  const chip = legendFromRoles(roles).find((e) => e.key === swapped.role)
  assert.equal(chip.hex, swapped.fill)
  assert.notEqual(chip.hex.toLowerCase(), roles[swapped.role].toLowerCase(), 'not the slot colour')
  assert.equal(chip.swatch, undefined, 'a chip colours its swatch by colour')
})

test('legendFromRoles lists the five slots then Status, carries the where-text, and gives Deep and Subtle no ratio', () => {
  const roles = rolesFor(TEAL, 'light')
  const where = { primary: 'a', secondary: 'b', accent: 'c', deep: 'd', subtle: 'e', status: 'f' }
  const legend = legendFromRoles(roles, where)
  assert.deepEqual(legend.map((e) => e.key), ['primary', 'secondary', 'accent', 'deep', 'subtle', 'status'])
  assert.deepEqual(legend.map((e) => e.where), ['a', 'b', 'c', 'd', 'e', 'f'])
  assert.deepEqual(legend.map((e) => e.name), ['Primary', 'Secondary', 'Accent', 'Deep', 'Subtle', 'Status, 3'])
  assert.equal(legend.find((e) => e.key === 'deep').ratio, null)
  assert.equal(legend.find((e) => e.key === 'subtle').ratio, null)
  assert.equal(legend.find((e) => e.key === 'deep').hex, roles.deep)
  assert.match(legend[5].swatch, new RegExp(`^conic-gradient\\(${roles.success.fill}`))
  for (const e of legend.slice(0, 3)) assert.match(e.ratio, /^(text|fill) \d+\.\d:1$/)
})

test('worstText is the lowest of the pairs the chips show, and its sentence names that pair', () => {
  for (const [name, set] of Object.entries(SETS)) {
    for (const mode of ['light', 'dark']) {
      const roles = rolesFor(set, mode)
      const shown = legendFromRoles(roles).slice(0, 3).map((e) => ({ key: e.key, kind: e.ratio.split(' ')[0], n: parseFloat(e.ratio.split(' ')[1]) }))
      const lowest = Math.min(...shown.map((s) => s.n))
      const w = worstText(roles)
      assert.equal(parseFloat(w.text), lowest, `${name} ${mode} the status ratio is the lowest chip ratio`)
      assert.equal(w.fails, w.ratio < 4.5)
      const row = shown.find((s) => s.key === w.key)
      assert.equal(w.sentence, row.kind === 'text' ? `${w.name} ${w.text} as text` : `Text on ${w.name} ${w.text}`)
    }
  }
})

test('worstText over one key reads only that key, and the Primary is measured as the lifted colour, not the raw slot', () => {
  const roles = rolesFor(TEAL, 'light')
  const only = worstText(roles, ['accent'])
  assert.equal(only.key, 'accent')
  assert.match(only.sentence, /^Text on Accent \d+\.\d:1$/)
  assert.equal(worstText(roles, ['primary']).sentence, `Primary ${worstText(roles, ['primary']).text} as text`)
  // A grey mid-tone page gives the brand text no ground it can pass on from the user's own colour: the lifted
  // colour is what is measured, so the ratio is the lifted pair's, never the raw slot's.
  const pale = rolesFor(PALE, 'light')
  const rawPrimary = contrastRatio(pale.primary, sceneGround(pale))
  assert.ok(rawPrimary < 4.5, 'precondition: the raw pale Primary would fail as text')
  assert.ok(worstText(pale, ['primary']).ratio >= 4.5 - 1e-9, 'the lifted Primary is what the status reads')
})

// liftNote: the plain line for a Primary the scene lifted for text.
// Seen to fail: in liftNote, drop the `!t.adjusted` guard and "a dark enough Primary gives no note" fails; print
// `t.ratio` instead of the contrastRatio of `roles.primary` and "a pale Primary" fails on the ratio.
test('a pale Primary gives the lift note with the real lifted hex, the as-picked ratio and the ground', () => {
  for (const primary of ['#F2D16B', '#9FD8F0']) {
    const roles = rolesFor([primary, '#C43D29', '#2A4D8F', '#1A2421', '#F4F6F5'], 'light')
    const ground = sceneGround(roles)
    const lifted = brandAsText(roles.primary, [ground])
    assert.ok(lifted.adjusted, `${primary} is lifted`)
    const raw = floor1(contrastRatio(roles.primary, ground))
    const name = ground.toLowerCase() === '#ffffff' ? 'white' : ground.toLowerCase()
    assert.equal(liftNote(roles, {}), `Primary is lifted to ${lifted.hex.toLowerCase()} for text; as picked it's ${raw.toFixed(1)}:1 on ${name}`)
    assert.ok(raw < 4.5)
  }
})

test('a dark enough Primary gives no lift and no note; a scene that does not set Primary as text gives none', () => {
  const dark = rolesFor(['#0F3A4A', '#2994C7', '#5B89D7', '#8A9FEA', '#F4F6F5'], 'light')
  assert.equal(brandAsText(dark.primary, [sceneGround(dark)]).adjusted, false)
  assert.equal(liftNote(dark, {}), null)
  const pale = rolesFor(['#F2D16B', '#C43D29', '#2A4D8F', '#1A2421', '#F4F6F5'], 'light')
  assert.equal(liftNote(pale, { textRoles: ['secondary'] }), null)
})
