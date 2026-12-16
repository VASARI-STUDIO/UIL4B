// The Free tag on the kit rows follows FREE_KIT, never a kit's slug.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { FREE_KIT } from '../../src/data/exportThemes.js'
import { KIT_MENU } from '../../src/config/exportKitMenu.js'

const rail = fs.readFileSync(new URL('../../src/components/export/KitRail.jsx', import.meta.url), 'utf8')

test('KitRail reads the free kit from FREE_KIT', () => {
  assert.match(rail, /k\.id === FREE_KIT/)
  assert.doesNotMatch(rail, /slug === 'toolbook'/)
})

test('exactly one kit on the menu is the free kit', () => {
  assert.equal(KIT_MENU.filter((k) => k.id === FREE_KIT).length, 1)
})
