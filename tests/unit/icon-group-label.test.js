import test from 'node:test'
import assert from 'node:assert/strict'
import { groupIconLabels, iconLabel } from '../../src/utils/iconGroupLabel.js'

test('iconLabel turns a slug into words', () => {
  assert.equal(iconLabel('arrow-up-right'), 'Arrow up right')
  assert.equal(iconLabel('undo-2'), 'Undo 2')
  assert.equal(iconLabel('chevrons-up-down'), 'Chevrons up down')
  assert.equal(iconLabel(''), '')
  assert.equal(iconLabel(undefined), '')
})

test('groupIconLabels drops a variant number unless the plain name is in the group', () => {
  const labels = groupIconLabels(['undo-2', 'redo', 'redo-2', 'navigation-2'])
  assert.equal(labels.get('undo-2'), 'Undo')
  assert.equal(labels.get('redo'), 'Redo')
  assert.equal(labels.get('redo-2'), 'Redo 2')
  assert.equal(labels.get('navigation-2'), 'Navigation')
})
