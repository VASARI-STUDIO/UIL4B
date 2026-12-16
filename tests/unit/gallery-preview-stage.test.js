// The Discover gallery dialog's numbers come from the community item's own colours: the palette
// legend and flag, and the gradient the text check reads. Pure functions, no browser.
import test from 'node:test'
import assert from 'node:assert/strict'
import { paletteStage, gradientStage } from '../../src/components/library/galleryStage.js'
import { textCheck, flagText } from '../../src/utils/gradientTextCheck.js'

const SAGE = ['#2F5D50', '#8FB9A8', '#F2EDE4', '#D9A441', '#1F2A30']
const NEON = ['#FFFF00', '#FFF700', '#FFFFE0', '#FFFACD', '#FFFFF0']

const ratios = (legend) => legend.map((r) => r.ratio ?? null)

test('the palette legend follows the palette handed in', () => {
  const a = paletteStage(SAGE, false)
  const b = paletteStage(NEON, false)
  assert.ok(a.legend.length > 3)
  assert.notDeepEqual(ratios(a.legend), ratios(b.legend))
  assert.notDeepEqual(a.legend.map((r) => r.colour), b.legend.map((r) => r.colour))
})

test('the footer flag names a colour that fails as text, and only then', () => {
  const pale = paletteStage(NEON, false)
  assert.match(pale.flag ?? '', /as text$/)
  const ok = paletteStage(['#1F2A30', '#F2EDE4', '#2F5D50', '#D9A441', '#8FB9A8'], false)
  assert.ok(ok.flag === null || /as text$/.test(ok.flag))
  assert.notEqual(pale.flag, ok.flag)
})

test('dark and light derive different tokens from the same palette', () => {
  assert.notDeepEqual(paletteStage(SAGE, true).t, paletteStage(SAGE, false).t)
})

const gradient = (stops, extra = {}) => ({ id: 'g', name: 'Test', type: 'Linear', angle: 135, stops, ...extra })
const HERO_BOX = { x: 0.08, y: 0.3, w: 0.5, h: 0.3 }

test('the gradient model carries the item stops, paint and CSS', () => {
  const g = gradientStage(gradient([
    { color: '#0B1D3A', position: 100 },
    { color: '#1B4B8F', position: 0 },
  ]))
  assert.deepEqual(g.stops.map((s) => s.position), [0, 100])
  assert.match(g.paint, /^linear-gradient\(135deg, #1B4B8F 0%, #0B1D3A 100%\)$/)
  assert.match(g.cssCode, /^background: linear-gradient\(135deg/)
  assert.equal(g.mesh, null)
})

test('the hero text check flag follows the gradient', () => {
  const deep = gradientStage(gradient([{ color: '#0B1D3A', position: 0 }, { color: '#1B4B8F', position: 100 }]))
  const light = gradientStage(gradient([{ color: '#FDE68A', position: 0 }, { color: '#FFFFFF', position: 100 }]))
  const a = textCheck(deep, HERO_BOX, 1.78)
  const b = textCheck(light, HERO_BOX, 1.78)
  assert.equal(a.ok, true)
  assert.equal(b.ok, false)
  assert.notEqual(flagText(a), flagText(b))
  assert.match(flagText(b), /needs 4\.5:1$/)
})
