import test from 'node:test'
import assert from 'node:assert/strict'
import { iconLabel } from '../../src/utils/iconGroupLabel.js'

test('iconLabel turns a slug into words', () => {
  assert.equal(iconLabel('arrow-up-right'), 'Arrow up right')
  assert.equal(iconLabel('undo-2'), 'Undo 2')
  assert.equal(iconLabel('chevrons-up-down'), 'Chevrons up down')
  assert.equal(iconLabel(''), '')
  assert.equal(iconLabel(undefined), '')
})
