// The Tidemark House, Kettlebird Trade, Low Tide and Margins scenes each declare the fills that touch (their `touches`
// lists). Run through separateFills, no pair may be one family, in nine palettes and both modes.
// To see it fail: make a scene's touches function return the raw pairs (skip separateFills or apartFrom) and run again.
import test from 'node:test'
import assert from 'node:assert/strict'
import { derivePaletteRoles, sameFamily } from '../../src/utils/palettePreviewRoles.js'
import { tidemarkTouches } from '../../src/components/tool-previews/palette/tidemark/tidemarkVars.js'
import { tradeTouches } from '../../src/components/tool-previews/palette/trade/tradeVars.js'
import { lowTideTouches } from '../../src/components/tool-previews/palette/lowtide/lowtideVars.js'
import { marginsTouches } from '../../src/components/tool-previews/palette/margins/marginsVars.js'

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

for (const [scene, touches] of [['Tidemark', tidemarkTouches], ['Trade', tradeTouches], ['Low Tide', lowTideTouches], ['Margins', marginsTouches]]) {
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
