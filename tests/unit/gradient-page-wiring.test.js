// The use-first gradient page's wiring that needs no browser: the one activation export,
// the order the wrapper seeds the opening state in, the hand-off keys it drops from the
// address bar, and the Tailwind availability rule the export surfaces share.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { hasTailwind } from '../../src/components/gradient/exportActions.js'

const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8').replace(/\r\n/g, '\n')
const page = read('src/pages/GradientUseFirst.jsx')

test('the page reports an export to the activation hook in exactly one place', () => {
  assert.equal(page.match(/onExport\?\.\(/g).length, 1)
  // The host's copy writes the clipboard and counts the export; the page treats only
  // a true result as copied, and with no host writes the clipboard itself.
  assert.match(page, /export default function GradientUseFirst\(\{ onCopy, onExport = onCopy,/)
  assert.match(page, /if \(!onExport\) return copyText\(text\)\r?\n\s*return \(await onExport\?\.\(text\)\) === true/)
})

test('the wrapper seeds a hand-off first, then ?preset=, then the saved gradient', () => {
  const seed = page.slice(page.indexOf('const seed = useCallback'), page.indexOf('[opening])'))
  const at = (needle) => seed.indexOf(needle)
  assert.ok(at('stateFromHandoff(') > -1 && at('stateFromPreset(') > -1 && at('stateFromSaved(') > -1)
  assert.ok(at('stateFromHandoff(') < at('stateFromPreset('), 'a hand-off wins over a preset')
  assert.ok(at('stateFromPreset(') < at('stateFromSaved('), 'a preset wins over the saved gradient')
})

test('the hand-off keys dropped from the address bar are exactly the documented list', () => {
  const list = page.match(/const HANDOFF_PARAMS = \[([^\]]*)\]/)[1].split(',').map((s) => s.trim().replace(/'/g, ''))
  assert.deepEqual(list, ['preset', 'tab', 'gs', 'gt', 'ga', 'gn', 'gi', 'gc', 'src', 'st', 'sp'])
})

const stop = (id, c, p) => ({ id, c, p, a: 1 })
const linear = { type: 'linear', angle: 90, cx: 50, cy: 50, shape: 'ellipse', reach: 'farthest-corner', blend: 'oklch', stops: [stop('a', '#0E2A24', 0), stop('b', '#3E6B4A', 100)], points: [], base: '#000000', softness: 60, grain: 'off', name: 'Kelp' }

test('Tailwind is offered for a plain linear gradient, withheld for grain and for a mesh', () => {
  assert.equal(hasTailwind(linear, 'css'), true)
  assert.equal(hasTailwind({ ...linear, grain: 'fine' }, 'css'), false)
  const mesh = { ...linear, type: 'mesh', stops: [], points: [{ id: 'p1', c: '#E9E4D6', x: 20, y: 25 }, { id: 'p2', c: '#B9C2B4', x: 80, y: 20 }, { id: 'p3', c: '#7E9A86', x: 70, y: 80 }], base: '#5C6F63' }
  assert.equal(hasTailwind(mesh, 'css'), false)
})

test('a palette staged by the library or the Palette Builder seeds the page after a link hand-off and is consumed once', () => {
  const seed = page.slice(page.indexOf('const seed = useCallback'), page.indexOf('[opening])'))
  assert.ok(seed.indexOf('stateFromHandoff(') < seed.indexOf('stateFromColours(opening.draft.colors'), 'a link hand-off wins over a staged palette')
  assert.ok(seed.indexOf('stateFromColours(') < seed.indexOf('stateFromPreset('), 'a staged palette wins over a preset')
  assert.match(page, /draft: readGradientDraft\(\)/)
  assert.match(page, /if \(opening\.draft\) consumeGradientDraft\(\)/)
})
