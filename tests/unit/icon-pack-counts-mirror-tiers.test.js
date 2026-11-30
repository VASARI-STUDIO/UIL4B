// The copied icon-set counts must match the pack table they stand in for.
import test from 'node:test'
import assert from 'node:assert/strict'
import { ICON_PACK_TIERS } from '../../src/data/iconPackTiers.js'
import { ICON_PACK_TOTAL, ICON_PACK_FREE } from '../../src/data/iconPackCounts.js'

test('the icon-set counts on the home page match the pack table', () => {
  const rows = Object.values(ICON_PACK_TIERS)
  assert.equal(ICON_PACK_TOTAL, rows.length, 'update ICON_PACK_TOTAL in src/data/iconPackCounts.js')
  assert.equal(ICON_PACK_FREE, rows.filter((p) => p.tier !== 'paid').length, 'update ICON_PACK_FREE in src/data/iconPackCounts.js')
})
