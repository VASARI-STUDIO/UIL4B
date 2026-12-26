// Project covers: the drawing stays in its frame and stays readable, and a person's text can only
// ever be text.
import test from 'node:test'
import assert from 'node:assert/strict'
import { LAYOUTS, coverPlan, coverView, layoutOf, ratio } from '../../src/components/workspace/coverArt.js'

const view = (patch) => ({ id: 'a', name: 'Juniper Row', colours: ['#6B2E4F', '#F7EAF0', '#D9A22B'], fonts: ['Sora', 'Inter'], scale: null, ...patch })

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

test('a project keeps its layout when it is renamed, and different projects get different ones', () => {
  assert.equal(layoutOf(view({ name: 'Renamed' })), layoutOf(view()))
  assert.deepEqual([...new Set(['a', 'b', 'c'].map((id) => layoutOf(view({ id }))))].sort(), [...LAYOUTS].sort())
  assert.equal(layoutOf(view({ id: 'sample', layout: 'letter' })), 'letter')
})
