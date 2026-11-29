// The customiser's Styles section: which tiles an icon gets. The page decides a weight by its own rules and
// hands them in as `matchesWeight`; a suffix rule stands in for it here.
import test from 'node:test'
import assert from 'node:assert/strict'
import { styleCandidates, resolveStyles, candidatePacks } from '../../src/utils/iconStyles.js'

const matchesWeight = (_pack, name, weight) => name.endsWith(`-${weight}`)
const ids = (list) => list.map((t) => t.id)

test('a plain name is a candidate in every suffix style, the open one flagged', () => {
  const c = styleCandidates('ph', 'arrow-right', matchesWeight)
  assert.deepEqual(c.map((t) => `${t.id}:${t.name}:${t.current}`), [
    'regular:arrow-right:true', 'fine:arrow-right-thin:false', 'light:arrow-right-light:false',
    'bold:arrow-right-bold:false', 'fill:arrow-right-fill:false', 'duo:arrow-right-duo:false',
  ])
})

test('opening the Bold name offers the same styles, Bold flagged', () => {
  const c = styleCandidates('ph', 'arrow-right-bold', matchesWeight)
  assert.deepEqual(c.filter((t) => t.current).map((t) => t.id), ['bold'])
  assert.deepEqual(ids(c), ['regular', 'fine', 'light', 'bold', 'fill', 'duo'])
})

test('IconPark draws its styles as sibling prefixes sharing one name', () => {
  const c = styleCandidates('icon-park-outline', 'home-two', matchesWeight)
  assert.deepEqual(c.map((t) => `${t.pack}:${t.name}:${t.current}`), [
    'icon-park-outline:home-two:true', 'icon-park-solid:home-two:false', 'icon-park-twotone:home-two:false',
  ])
  assert.deepEqual(candidatePacks(c).sort(), ['icon-park-outline', 'icon-park-solid', 'icon-park-twotone'])
})

test('only the styles the pack really lists become tiles, in a fixed order', () => {
  const c = styleCandidates('ph', 'arrow-right', matchesWeight)
  const tiles = resolveStyles(c, { ph: new Set(['arrow-right', 'arrow-right-fill', 'arrow-right-bold']) }, () => true)
  assert.deepEqual(ids(tiles), ['regular', 'bold', 'fill'])
  const two = resolveStyles(c, { ph: new Set(['arrow-right', 'arrow-right-fill']) }, () => true)
  assert.deepEqual(ids(two), ['regular', 'fill'])
})

test('an icon whose pack lists none of its other styles has one style, so no tiles at all', () => {
  const c = styleCandidates('ph', 'arrow-right', matchesWeight)
  assert.deepEqual(resolveStyles(c, { ph: new Set(['arrow-right']) }, () => true), [])
})

test('a style the viewer may not open is not a tile, and leaving one tile means none', () => {
  const c = styleCandidates('ph', 'arrow-right', matchesWeight)
  const names = { ph: new Set(['arrow-right', 'arrow-right-bold']) }
  assert.deepEqual(resolveStyles(c, names, () => false), [])
  assert.deepEqual(ids(resolveStyles(c, names, () => true)), ['regular', 'bold'])
})

test('a pack whose fill is plain "-filled" (Tabler) gets that name, not a "-24-filled" guess', () => {
  const rule = (_pack, name, weight) => (weight === 'fill' ? /-filled$/.test(name) : weight === 'regular' ? !/-filled$/.test(name) : false)
  const c = styleCandidates('tabler', 'star', rule)
  assert.deepEqual(c.map((t) => `${t.id}:${t.name}`), ['regular:star', 'fill:star-filled'])
  assert.deepEqual(ids(resolveStyles(c, { tabler: new Set(['star', 'star-filled']) }, () => true)), ['regular', 'fill'])
})

test('a pack that names its grid (Fluent) still gets its -24- names', () => {
  const rule = (_pack, name, weight) => (weight === 'fill' ? /-24-filled$/.test(name) : weight === 'regular' ? /-24-regular$/.test(name) : false)
  const c = styleCandidates('fluent', 'star-24-regular', rule)
  // Other weight guesses may follow; resolveStyles drops the ones the pack does not list.
  const names = c.map((t) => t.name)
  assert.ok(names.includes('star-24-regular') && names.includes('star-24-filled'), names.join(', '))
  assert.equal(names.indexOf('star-24-filled'), 1, 'the -24- fill comes before any other guess')
})
