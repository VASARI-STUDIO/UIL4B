// The Tidemark House and Kettlebird Trade scenes each declare the fills that touch (their `touches`
// lists). Run through separateFills, no pair may be one family, in six palettes and both modes.
// To see it fail: make tidemarkTouches/tradeTouches return the raw pairs (skip separateFills) and run again.
import test from 'node:test'
import assert from 'node:assert/strict'
import { derivePaletteRoles, sameFamily } from '../../src/utils/palettePreviewRoles.js'
import { tidemarkTouches } from '../../src/components/tool-previews/palette/tidemark/tidemarkVars.js'
import { tradeTouches } from '../../src/components/tool-previews/palette/trade/tradeVars.js'

const SAMPLE = ['#C43D29', '#F2C14E', '#2F6F5E', '#F4F6F5', '#1A2421']
const NEON = ['#39FF14', '#FF10F0', '#00F0FF', '#FFFF33', '#7DF9FF']
const THREE = ['#1F3A5F', '#E8A33D', '#5B8C5A']
const EIGHT = ['#264653', '#2A9D8F', '#E9C46A', '#F4A261', '#E76F51', '#6D597A', '#B56576', '#355070']
// Two palettes whose Slow days tint and Deep band land in one family when left raw (found by search; dark mode in both).
const COLLIDE_A = ['#0b14bf', '#2f3135', '#8d714a', '#6c9e0b', '#6ca7b0']
const COLLIDE_B = ['#2ebf77', '#939f8e', '#90345b', '#100d12', '#e056c5']
const PALETTES = { SAMPLE, NEON, THREE, EIGHT, COLLIDE_A, COLLIDE_B }

for (const [scene, touches] of [['Tidemark', tidemarkTouches], ['Trade', tradeTouches]]) {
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
