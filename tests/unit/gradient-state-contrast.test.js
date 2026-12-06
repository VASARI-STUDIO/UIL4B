// Contrast over a use-first gradient state: the colour a state paints at a point,
// the worst-case ratio under a text region, and the choice of ink or paper.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  colourAtPoint, measureContrast, pickTextColour, regionFor, regionColours, TEXT_REGIONS,
} from '../../src/utils/gradientInk.js'
import { contrastRatio } from '../../src/utils/colors.js'
import { INK, PAPER } from '../../src/utils/gradientPresets.js'

const stop = (c, p, a = 1) => ({ c, p, a })
const blackToWhite = (over = {}) => ({
  type: 'linear', angle: 90, cx: 50, cy: 50, shape: 'ellipse', reach: 'farthest-corner', blend: 'srgb',
  stops: [stop('#000000', 0), stop('#FFFFFF', 100)], points: [], base: '#000000', softness: 60, wash: 100, ...over,
})

test('a left-to-right black to white gradient is black at the left edge, mid grey in the middle and white at the right', () => {
  const g = blackToWhite()
  assert.equal(colourAtPoint(g, 0, 0.5), '#000000')
  assert.equal(colourAtPoint(g, 0.5, 0.5), '#808080')
  assert.equal(colourAtPoint(g, 1, 0.5), '#FFFFFF')
})

test('a linear gradient does not change down a column when it runs across', () => {
  const g = blackToWhite()
  assert.equal(colourAtPoint(g, 0.25, 0.1), colourAtPoint(g, 0.25, 0.9))
})

test('a conic gradient reads clockwise from the top: black, quarter grey, mid grey at the right then bottom', () => {
  const g = blackToWhite({ type: 'conic', angle: 0 })
  assert.equal(colourAtPoint(g, 0.5, 0), '#000000')
  assert.equal(colourAtPoint(g, 1, 0.5), '#404040')
  assert.equal(colourAtPoint(g, 0.5, 1), '#808080')
})

test('a radial gradient is its first stop at the centre and its last stop past the reach', () => {
  const g = blackToWhite({ type: 'radial', shape: 'circle' })
  assert.equal(colourAtPoint(g, 0.5, 0.5), '#000000')
  assert.equal(colourAtPoint(g, 0, 0), '#FFFFFF')
})

test('a see-through stop is judged over the backdrop', () => {
  const g = blackToWhite({ stops: [stop('#000000', 0, 0), stop('#000000', 100, 0)] })
  assert.equal(colourAtPoint(g, 0.5, 0.5, 1, '#F1EEE8'), '#F1EEE8')
})

test('a mesh reads its own colour model at the point', () => {
  const mesh = { type: 'mesh', points: [{ c: '#E08A1E', x: 20, y: 20 }, { c: '#7A2E2A', x: 80, y: 80 }, { c: '#F1EEE8', x: 80, y: 20 }], base: '#3B1418', softness: 0 }
  assert.equal(colourAtPoint(mesh, 0.2, 0.2), '#E08A1E')
})

test('white text on a solid black region measures 21 to 1', () => {
  const g = blackToWhite({ stops: [stop('#000000', 0), stop('#000000', 100)] })
  assert.equal(measureContrast(g, [0.1, 0.1, 0.9, 0.9], '#FFFFFF'), 21)
})

test('the worst case is the lightest colour under the text: the left half of black to white', () => {
  const left = measureContrast(blackToWhite(), [0, 0, 0.5, 1], '#FFFFFF')
  assert.equal(left, contrastRatio('#FFFFFF', '#808080'))
})

test('a region that holds a whole range of colours has the ratio of its worst point', () => {
  const all = measureContrast(blackToWhite(), [0, 0, 1, 1], '#FFFFFF')
  assert.equal(all, 1)
})

test('the colour grid includes the corners of the region', () => {
  const colours = regionColours(blackToWhite(), [0, 0, 1, 1], { steps: 4 })
  assert.equal(colours.length, 25)
  assert.equal(colours[0], '#000000')
  assert.equal(colours[4], '#FFFFFF')
})

test('paper text goes on a dark gradient and ink on a light one', () => {
  const dark = blackToWhite({ stops: [stop('#0E2A24', 0), stop('#1C1E22', 100)] })
  const light = blackToWhite({ stops: [stop('#F1EEE8', 0), stop('#DCD6CB', 100)] })
  const region = [0.1, 0.1, 0.9, 0.9]
  const onDark = pickTextColour(dark, region)
  const onLight = pickTextColour(light, region)
  assert.deepEqual([onDark.col, onDark.alt], [PAPER, INK])
  assert.deepEqual([onLight.col, onLight.alt], [INK, PAPER])
  assert.ok(onDark.ratio > 7 && onLight.ratio > 7)
})

test('the picked colour carries the ratio it holds over the whole region', () => {
  const g = blackToWhite({ stops: [stop('#0E2A24', 0), stop('#3E6B4A', 100)] })
  const region = [0.1, 0.1, 0.9, 0.9]
  const picked = pickTextColour(g, region)
  assert.equal(picked.ratio, measureContrast(g, region, picked.col))
})

test('the hero reads a different region for text on the left and on the right', () => {
  assert.deepEqual(regionFor('hero', 'left'), TEXT_REGIONS.hero.left)
  assert.deepEqual(regionFor('hero', 'right'), TEXT_REGIONS.hero.right)
  assert.notDeepEqual(regionFor('hero', 'left'), regionFor('hero', 'right'))
  assert.deepEqual(regionFor('hero'), TEXT_REGIONS.hero.left)
})

test('a hero gradient dark on one side picks a different text colour for each side', () => {
  const g = blackToWhite({ stops: [stop('#1C1E22', 0), stop('#1C1E22', 45), stop('#F1EEE8', 55), stop('#F1EEE8', 100)] })
  assert.equal(pickTextColour(g, regionFor('hero', 'left'), { aspect: 16 / 9 }).col, PAPER)
  assert.equal(pickTextColour(g, regionFor('hero', 'right'), { aspect: 16 / 9 }).col, INK)
})

test('the other uses have a region, and CSS has none', () => {
  for (const use of ['app', 'post', 'icon', 'wall']) assert.equal(regionFor(use).length, 4, use)
  assert.equal(regionFor('css'), null)
})
