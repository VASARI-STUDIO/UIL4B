// The Tidemark House, Kettlebird Trade, Low Tide and Big Tuesday scenes each declare the fills that touch (their `touches`
// lists). Run through separateFills, no pair may be one family, in nine palettes and both modes.
// To see it fail: make a scene's touches function return the raw pairs (skip separateFills or apartFrom) and run again.
import test from 'node:test'
import assert from 'node:assert/strict'
import { contrastRatio } from '../../src/utils/colors.js'
import { derivePaletteRoles, sameFamily } from '../../src/utils/palettePreviewRoles.js'
import { tidemarkTouches } from '../../src/components/tool-previews/palette/tidemark/tidemarkVars.js'
import { tradeTouches } from '../../src/components/tool-previews/palette/trade/tradeVars.js'
import { lowTideTouches } from '../../src/components/tool-previews/palette/lowtide/lowtideVars.js'
import { bigTuesdayPaint, bigTuesdayTouches, bigTuesdayVars, SHELL } from '../../src/components/tool-previews/palette/bigtuesday/bigTuesdayVars.js'

const SAMPLE = ['#C43D29', '#F2C14E', '#2F6F5E', '#F4F6F5', '#1A2421']
const NEON = ['#39FF14', '#FF10F0', '#00F0FF', '#FFFF33', '#7DF9FF']
const THREE = ['#1F3A5F', '#E8A33D', '#5B8C5A']
const EIGHT = ['#264653', '#2A9D8F', '#E9C46A', '#F4A261', '#E76F51', '#6D597A', '#B56576', '#355070']
// Two palettes whose Slow days tint and Deep band land in one family when left raw (found by search; dark mode in both).
const COLLIDE_A = ['#0b14bf', '#2f3135', '#8d714a', '#6c9e0b', '#6ca7b0']
const COLLIDE_B = ['#2ebf77', '#939f8e', '#90345b', '#100d12', '#e056c5']
// Primary near the Secondary (sky and sun, field and cover), near the Deep (sea and reflection), near the Accent (cover and horizon).
const NEAR_SECONDARY = ['#C43D29', '#C84030', '#2F6F5E', '#F4F6F5', '#1A2421']
const NEAR_DEEP = ['#1F3A5F', '#E8A33D', '#5B8C5A', '#F4F6F5', '#203C60']
const NEAR_ACCENT = ['#7A2E8F', '#F6A04D', '#7B2F90']
const PALETTES = { SAMPLE, NEON, THREE, EIGHT, COLLIDE_A, COLLIDE_B, NEAR_SECONDARY, NEAR_DEEP, NEAR_ACCENT }

for (const [scene, touches] of [['Tidemark', tidemarkTouches], ['Trade', tradeTouches], ['Low Tide', lowTideTouches], ['Big Tuesday', bigTuesdayTouches]]) {
  test(`${scene}: no touching pair is one family`, () => {
    for (const [name, colours] of Object.entries(PALETTES)) {
      for (const mode of ['light', 'dark']) {
        const list = touches(derivePaletteRoles(colours, { mode }))
        assert.ok(list.length > 0, `${scene} declares touches`)
        for (const p of list) {
          // `resolved: false` means no neutral could be told apart, and the scene draws the 1px edge instead.
          assert.ok(!sameFamily(p.back, p.front) || p.resolved === false, `${scene} ${name} ${mode} ${p.id}: ${p.back} vs ${p.front}`)
        }
      }
    }
  })
}

test('Big Tuesday: the big slice and the pressed heart show on every palette, light and dark', () => {
  const PALE = ['#FDE8E4', '#FFF3C4', '#DDF4EE', '#FFFFFF', '#E3EEDC']
  const GREY = ['#8A8A8A', '#A3A09C', '#6F7276', '#F1F1F1', '#2B2B2B']
  for (const [name, colours] of Object.entries({ ...PALETTES, PALE, GREY })) {
    for (const mode of ['light', 'dark']) {
      const roles = derivePaletteRoles(colours, { mode })
      const p = bigTuesdayPaint(roles)
      assert.ok(contrastRatio(p.edge, p.cover) >= 3, `${name} ${mode}: slice edge ${p.edge} on ${p.cover}`)
      assert.ok(contrastRatio(p.dot, p.slice) >= 1.6, `${name} ${mode}: toppings ${p.dot} on ${p.slice}`)
      const heart = bigTuesdayVars(roles, [], mode)['--bt-heart']
      assert.ok(contrastRatio(heart, SHELL[mode].ground) >= 3, `${name} ${mode}: heart ${heart}`)
    }
  }
  const NAVY = bigTuesdayPaint(derivePaletteRoles(['#E4572E', '#17324D', '#F3A712', '#F2EFE9', '#0B132B'], { mode: 'light' }))
  assert.ok(contrastRatio(NAVY.rest, NAVY.field) >= 1.6, `a navy slice stands out from the rest of the pizza: ${NAVY.field} beside ${NAVY.rest}`)
  assert.ok(contrastRatio(NAVY.rest, NAVY.cover) >= 3, `and the rest still shows on the slide: ${NAVY.rest} on ${NAVY.cover}`)
  assert.equal(bigTuesdayPaint(derivePaletteRoles(GREY, { mode: 'light' })).photo, '#FFFFFF', 'a grey name goes white over the oven')
})
