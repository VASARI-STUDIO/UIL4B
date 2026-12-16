// The hero loop's Export step draws the Export dialog's own kits, so the two cannot drift apart.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { KIT_MENU } from '../../src/config/exportKitMenu.js'
import { EXPORT_KIT_ROWS, EXPORT_SWITCH, EXPORT_TITLE, PANEL_LABEL, PHONE_PANEL_LABEL } from '../../src/components/home/hero-loop/loopData.js'
import { stackedRows, splitRows } from '../../src/components/home/hero-loop/loopVals.js'

const DIR = new URL('../../src/components/home/hero-loop/', import.meta.url)

test('the loop lists the dialog kits, in its order, the free one untagged', () => {
  assert.deepEqual(EXPORT_KIT_ROWS.map(([n]) => n), KIT_MENU.map((k) => k.name))
  assert.deepEqual(EXPORT_KIT_ROWS, [['Toolbook', ''], ['Foundry', 'Pro'], ['Fieldwork', 'Pro'], ['Daybook', 'Pro']])
  assert.deepEqual(EXPORT_SWITCH, ['16:9', 'A4 tall', 'Web'])
})

test('no removed export format is named anywhere in the loop', () => {
  for (const f of ['loopData.js', 'loopVals.js', 'loopValsPhone.js', 'LoopLarge.jsx', 'LoopStandard.jsx', 'LoopTablet.jsx', 'LoopPhone.jsx']) {
    const src = readFileSync(new URL(f, DIR), 'utf8')
    assert.doesNotMatch(src, /UI kit|Style guide|App-ready|ui-kit\.html|\['Slides'|\['Book'|\['Code'/, f)
  }
})

test('the free row stands apart from the Pro run, and the switch opens room under it only', () => {
  const stacked = stackedRows({ row: 40, gap: 4, run: 16, shift: 36 })
  assert.deepEqual(stacked(0, false), [0, 0])
  assert.equal(stacked(1, false)[1], 60)
  assert.equal(stacked(1, true)[1] - stacked(1, false)[1], 36)
  assert.equal(stacked(0, true)[1], 0)
  const split = splitRows({ row: 26, x: 336 })
  assert.deepEqual([0, 1, 2, 3].map((i) => split(i)), [[0, 0], [336, 0], [336, 26], [336, 52]])
})

test('the panel title is the dialog\'s and the screen-reader names speak of kits, not a book', () => {
  assert.equal(EXPORT_TITLE, 'Export your brand')
  assert.match(readFileSync(new URL('../../src/components/export/ExportKitMenu.jsx', import.meta.url), 'utf8'), /'Export your brand'/)
  for (const label of [PANEL_LABEL, PHONE_PANEL_LABEL]) {
    assert.doesNotMatch(label, /\bbook\b/i)
    for (const [name] of EXPORT_KIT_ROWS) assert.ok(label.includes(name), name)
  }
})
