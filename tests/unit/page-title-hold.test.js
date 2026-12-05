// The tab title has one owner, the route effect. A page that must set its own
// title holds it through holdPageTitle; the route effect asks resolveRouteTitle
// for what to write, and a release puts the route's title back.
import test from 'node:test'
import assert from 'node:assert/strict'
import { holdPageTitle, resolveRouteTitle } from '../../src/utils/pageTitle.js'

globalThis.document = { title: '' }

test('the route title is shown when no page holds one', () => {
  assert.equal(resolveRouteTitle('Privacy | UI L4B'), 'Privacy | UI L4B')
})

test('a held title wins over the route title, including on later route changes', () => {
  resolveRouteTitle('Project | UI L4B')
  const release = holdPageTitle('Project not found | UI L4B')
  assert.equal(document.title, 'Project not found | UI L4B')
  assert.equal(resolveRouteTitle('Project | UI L4B'), 'Project not found | UI L4B')
  assert.equal(resolveRouteTitle('Other | UI L4B'), 'Project not found | UI L4B')
  release()
})

test('releasing the hold puts the latest route title back', () => {
  resolveRouteTitle('Project | UI L4B')
  const release = holdPageTitle('Project not found | UI L4B')
  resolveRouteTitle('Plans | UI L4B')
  release()
  assert.equal(document.title, 'Plans | UI L4B')
  assert.equal(resolveRouteTitle('Plans | UI L4B'), 'Plans | UI L4B')
})

test('a release that was already replaced by a newer hold changes nothing', () => {
  const first = holdPageTitle('First')
  const second = holdPageTitle('Second')
  first()
  assert.equal(document.title, 'Second')
  assert.equal(resolveRouteTitle('Route'), 'Second')
  second()
  assert.equal(resolveRouteTitle('Route'), 'Route')
})

