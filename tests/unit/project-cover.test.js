// Project covers: the drawing stays in its frame and stays readable, a person's text can only
// ever be text, and a cover choice survives a sync.
import test from 'node:test'
import assert from 'node:assert/strict'
import { KIND, LAYOUTS, coverPlan, coverView, kindOf, ratio } from '../../src/components/workspace/coverArt.js'
import { mergeProjects, projectListsEqual } from '../../src/utils/projectSync.js'

const view = (patch) => ({ id: 'a', name: 'Juniper Row', colours: ['#6B2E4F', '#F7EAF0', '#D9A22B'], fonts: ['Sora', 'Inter'], scale: null, cover: null, ...patch })

test('the field is the lightest colour and the rest are blocks', () => {
  const plan = coverPlan(view())
  assert.equal(plan.field, '#F7EAF0')
  assert.equal(plan.ink, '#6B2E4F')
  assert.deepEqual(plan.blocks, ['#6B2E4F', '#D9A22B'])
})

test('the name is at least 4.5 to 1 on its field, whatever the colours', () => {
  const sets = [['#FFFF00'], ['#777777'], ['#000000'], ['#FFFFFF'], ['#D9A22B', '#E8E0C8'], ['#101010', '#202020'], ['#4C7A3F', '#7A5BD0']]
  for (const colours of sets) {
    const { field, ink } = coverPlan(view({ colours }))
    assert.ok(ratio(field, ink) >= 4.5, `${colours} gives ${ink} on ${field}`)
  }
})

test('no saved colours leaves a neutral cover with the name', () => {
  const plan = coverPlan(view({ colours: [] }))
  assert.equal(plan.field, null)
  assert.deepEqual(plan.blocks, [])
  assert.equal(plan.name, 'Juniper Row')
})

test('a name over 28 characters is set smaller', () => {
  assert.equal(coverPlan(view({ name: 'x'.repeat(28) })).long, false)
  assert.equal(coverPlan(view({ name: 'x'.repeat(29) })).long, true)
})

test('a cover names the fonts a person set, once each, and none when none are set', () => {
  assert.equal(coverPlan(view()).pair, 'Sora, Inter')
  assert.equal(coverPlan(view({ fonts: ['Inter', 'Inter'] })).pair, 'Inter')
  assert.equal(coverPlan(view({ fonts: null })).pair, '')
  assert.equal(coverPlan(view({ fonts: ['a";}', 'Inter'] })).pair, 'Inter')
})

test('a hostile font family and colour are dropped', () => {
  const plan = coverPlan(view({ fonts: ['a";}', 'Inter'], colours: ['url(x)', '#123456'] }))
  assert.equal(plan.font, null)
  assert.equal(plan.field, '#123456')
})

const design = (patch) => ({ palette: { colors: ['#112233', '#445566'] }, fonts: { heading: { family: 'Sora' }, body: { family: 'Inter' } }, typeScale: { base: 16, ratio: 1.25 }, ...patch })

test('an untouched default is not drawn as the person’s own', () => {
  const blank = coverView({ id: 'n', name: 'New' })
  assert.deepEqual(blank.colours, [])
  assert.equal(blank.fonts, null)
  assert.equal(coverView({ id: 'm', name: 'Mine', design: design() }).name, 'Mine')
})

test('every stored choice draws as one of the three layouts, and an unknown one falls back', () => {
  for (const cover of Object.keys(KIND)) assert.ok(kindOf(view({ cover })) in LAYOUTS, cover)
  assert.equal(kindOf(view({ cover: 'nonsense' })), kindOf(view()))
  assert.equal(kindOf(view({ name: 'Renamed' })), kindOf(view()))
})

const T1 = '2026-01-01T00:00:00.000Z'
const T2 = '2026-01-02T00:00:00.000Z'
const T3 = '2026-01-03T00:00:00.000Z'
const project = (updatedAt, extra) => ({ id: 'a', name: 'A', updatedAt, ...extra })
const both = (x, y) => [mergeProjects([x], [y]).list[0], mergeProjects([y], [x]).list[0]]

test('the later cover and the later icon each win on their own stamp', () => {
  const one = project(T1, { cover: 'crop', coverAt: T3, icon: 'bolt', iconAt: T1 })
  const two = project(T1, { cover: 'page', coverAt: T2, icon: 'moon', iconAt: T2 })
  for (const merged of both(one, two)) {
    assert.deepEqual([merged.cover, merged.coverAt, merged.icon, merged.iconAt], ['crop', T3, 'moon', T2])
  }
})

test('a later edit elsewhere does not throw away a newer cover choice', () => {
  const chosen = project(T1, { cover: 'crop', coverAt: T3 })
  const edited = project(T2, { name: 'Renamed' })
  for (const merged of both(chosen, edited)) assert.deepEqual([merged.name, merged.cover, merged.coverAt], ['Renamed', 'crop', T3])
})

test('going back to the automatic cover is a choice too', () => {
  for (const merged of both(project(T1, { cover: 'crop', coverAt: T1 }), project(T1, { cover: null, coverAt: T2 }))) {
    assert.equal(merged.cover, null)
  }
})

test('equal covers merge without a change, and a changed one is noticed', () => {
  const a = project(T1, { cover: 'crop', coverAt: T2 })
  assert.equal(mergeProjects([a], [{ ...a }]).list[0], a)
  assert.equal(projectListsEqual([a], [{ ...a }]), true)
  assert.equal(projectListsEqual([a], [{ ...a, coverAt: T3 }]), false)
})
