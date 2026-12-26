// A page that explains a sync failure itself keeps that channel off the site-wide strip,
// without hiding the failure from anything else that reads the list.
import test from 'node:test'
import assert from 'node:assert/strict'
import { claimSyncChannel, getSyncState, reportSyncFailure, resetSyncStatus } from '../../src/utils/syncStatus.js'

test('a quiet channel leaves the strip, and another failure still shows', () => {
  resetSyncStatus()
  reportSyncFailure('projects', 'projects failed', null, { readOnly: true })
  const undo = claimSyncChannel('projects', 'said')
  assert.equal(getSyncState().first, null)
  reportSyncFailure('preferences', 'preferences failed')
  assert.equal(getSyncState().first.channel, 'preferences')
  undo()
  assert.equal(getSyncState().first.channel, 'projects')
  resetSyncStatus()
})

test('signing out still sees a quiet channel as failed', () => {
  resetSyncStatus()
  reportSyncFailure('projects', 'projects failed', null, { readOnly: true })
  claimSyncChannel('projects', 'said')
  assert.deepEqual(getSyncState().errors.map((e) => e.channel), ['projects'])
  resetSyncStatus()
})

test('a failed save still shows when the page has claimed the channel', () => {
  resetSyncStatus()
  reportSyncFailure('projects', 'a save failed')
  const undo = claimSyncChannel('projects', 'said')
  assert.equal(getSyncState().first.message, 'a save failed')
  undo()
  resetSyncStatus()
})
