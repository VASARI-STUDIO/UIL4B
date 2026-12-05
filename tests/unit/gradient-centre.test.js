// The radial and conic centre: how it reaches the CSS, Tailwind, SVG and the
// share link, and that a gradient saved or linked without one reads as centred.
import test from 'node:test'
import assert from 'node:assert/strict'
import { gradientCss, gradientToolUrl, decodeGradientParams, gradientItemCss } from '../../src/data/gradientGallery.js'
import { gradientCssIn, gradientCssText, gradientSvg, radialGradientShape } from '../../src/utils/gradientExport.js'
import { DEFAULT_CENTRE, cleanCentre, isDefaultCentre, centreFromParam, centreParam } from '../../src/utils/gradientCentre.js'
import { designTokens, buildTokensCss } from '../../src/utils/designTokens.js'

const STOPS = [{ color: '#ff0000', position: 0 }, { color: '#0000ff', position: 100 }]
const AT = { x: 30, y: 40 }

test('a radial gradient without a centre, or centred, is written exactly as before', () => {
  assert.equal(gradientCss('Radial', 0, STOPS), 'radial-gradient(#FF0000 0%, #0000FF 100%)')
  assert.equal(gradientCss('Radial', 0, STOPS, undefined, 'srgb', DEFAULT_CENTRE), 'radial-gradient(#FF0000 0%, #0000FF 100%)')
  assert.equal(gradientCssIn('Radial', 0, STOPS, 'oklch'), 'radial-gradient(in oklch, #FF0000 0%, #0000FF 100%)')
})

test('a radial centre is named in the CSS, in sRGB and in OKLCH', () => {
  assert.equal(gradientCss('Radial', 0, STOPS, undefined, 'srgb', AT), 'radial-gradient(at 30% 40%, #FF0000 0%, #0000FF 100%)')
  assert.equal(gradientCssIn('Radial', 0, STOPS, 'oklch', undefined, AT), 'radial-gradient(at 30% 40% in oklch, #FF0000 0%, #0000FF 100%)')
  const text = gradientCssText('Radial', 0, STOPS, 'oklch', undefined, AT).split('\n')
  assert.equal(text[0], 'background: radial-gradient(at 30% 40%, #FF0000 0%, #0000FF 100%);')
  assert.match(text[1], /at 30% 40% in oklch/)
})

test('a conic centre replaces the fixed 50% 50%', () => {
  assert.equal(gradientCss('Conic', 90, STOPS), 'conic-gradient(from 90deg at 50% 50%, #FF0000 0%, #0000FF 100%)')
  assert.equal(gradientCss('Conic', 90, STOPS, undefined, 'srgb', AT), 'conic-gradient(from 90deg at 30% 40%, #FF0000 0%, #0000FF 100%)')
  assert.equal(gradientCssIn('Conic', 90, STOPS, 'oklch', undefined, AT), 'conic-gradient(from 90deg at 30% 40% in oklch, #FF0000 0%, #0000FF 100%)')
})

test('a linear gradient ignores the centre', () => {
  assert.equal(gradientCss('Linear', 45, STOPS, undefined, 'srgb', AT), gradientCss('Linear', 45, STOPS))
})

test('the gallery item CSS (Tailwind and token exports build on it) carries the centre', () => {
  assert.match(gradientItemCss({ type: 'Radial', angle: 0, stops: STOPS, centre: AT }), /at 30% 40%/)
  assert.doesNotMatch(gradientItemCss({ type: 'Radial', angle: 0, stops: STOPS }), /\bat\b/)
})

test('the SVG radial moves with the centre and is unchanged at the middle', () => {
  assert.equal(gradientSvg('Radial', 0, STOPS), gradientSvg('Radial', 0, STOPS, 'srgb', DEFAULT_CENTRE))
  const svg = gradientSvg('Radial', 0, STOPS, 'srgb', { x: 0, y: 100 })
  assert.match(svg, /cx="0" cy="400"/)
  const shape = radialGradientShape(600, 400, { x: 25, y: 50 })
  assert.equal(shape.cx, 150)
  assert.equal(shape.cy, 200)
  // The farthest side from x=150 is 450 away; the corner is sqrt2 further.
  assert.ok(Math.abs(shape.r - 450 * Math.SQRT2) < 1e-9)
  assert.ok(Math.abs(shape.scaleY - (200 / 450)) < 1e-9)
})

test('the centre is cleaned: whole numbers, clamped, the middle when unreadable', () => {
  assert.deepEqual(cleanCentre({ x: 130, y: -5 }), { x: 100, y: 0 })
  assert.deepEqual(cleanCentre({ x: 33.6, y: '20' }), { x: 34, y: 20 })
  assert.deepEqual(cleanCentre(undefined), DEFAULT_CENTRE)
  assert.deepEqual(cleanCentre({ x: 'a' }), DEFAULT_CENTRE)
  assert.equal(isDefaultCentre(null), true)
  assert.equal(isDefaultCentre(AT), false)
})

test('the share link carries the centre only when it is not the middle', () => {
  const base = { type: 'Radial', angle: 0, stops: STOPS }
  assert.doesNotMatch(gradientToolUrl(base), /gc=/)
  assert.doesNotMatch(gradientToolUrl({ ...base, centre: DEFAULT_CENTRE }), /gc=/)
  assert.match(gradientToolUrl({ ...base, centre: AT }), /&gc=30-40/)
  assert.equal(centreParam(AT), '30-40')
  assert.equal(centreParam(DEFAULT_CENTRE), '')
})

test('back-compat: a link or saved gradient with no centre opens centred', () => {
  const old = new URLSearchParams('gs=FF0000-0_0000FF-100&gt=radial&ga=0')
  const decoded = decodeGradientParams(old)
  assert.equal(decoded.centre, undefined)
  assert.deepEqual(cleanCentre(decoded.centre), DEFAULT_CENTRE)
  const fresh = decodeGradientParams(new URLSearchParams('gs=FF0000-0_0000FF-100&gt=conic&ga=0&gc=30-40'))
  assert.deepEqual(fresh.centre, AT)
  assert.equal(centreFromParam('junk'), null)
  assert.equal(centreFromParam('999-5').x, 100)
})

test('the saved gradient token and the CSS variable file keep the centre', () => {
  const design = {
    palette: { colors: ['#1F4B8E', '#3FA9A0'] },
    gradient: { type: 'Radial', angle: 0, stops: STOPS, artwork: { centre: AT } },
  }
  const token = designTokens(design).find((t) => t.type === 'gradient')
  assert.deepEqual(token.value.centre, AT)
  assert.match(buildTokensCss(design, { watermark: false }), /radial-gradient\(at 30% 40%,/)
  const plain = { ...design, gradient: { ...design.gradient, artwork: null } }
  assert.doesNotMatch(buildTokensCss(plain, { watermark: false }), /radial-gradient\(at/)
})
