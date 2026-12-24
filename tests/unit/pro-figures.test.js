import { test } from 'node:test'
import assert from 'node:assert/strict'
import { proFigures } from '../../src/utils/proFigures.js'
import { PRO_ROWS, PRO_VALUE } from '../../src/config/planFacts.js'
import { AI_LIMITS } from '../../src/config/plans.js'

const strong = (text) => proFigures(text).filter((run) => run.strong).map((run) => run.text)

test('the figures Pro gives are lifted, and the ones Free gives are not', () => {
  assert.deepEqual(strong('30 generations a day and 300 a month, up from 5 and 40.'), ['30', '300'])
  assert.deepEqual(strong('Any export size from 8 to 1024px, Sharp and Crisp line styles.'), ['8 to 1024px'])
  assert.deepEqual(strong('All 101 palettes, 37 of them brand palettes, and 100 gradients.'), ['All 101', '37', '100'])
  assert.deepEqual(strong('Unlimited'), ['Unlimited'])
  assert.deepEqual(strong('No “Made with UI L4B” line on any file you hand over.'), [], 'the 4 in the name is not a figure')
  assert.deepEqual(strong('Removed'), [])
})

test('splitting never changes a word of the plan lines', () => {
  const lines = [
    ...PRO_ROWS.flatMap((row) => [row.title, row.sub, row.phoneSub]),
    ...PRO_VALUE.flatMap((group) => group.rows.map((row) => row.pro)),
  ]
  assert.ok(lines.length > 20)
  for (const line of lines) assert.equal(proFigures(line).map((run) => run.text).join(''), line)
})

test('the AI row lifts the enforced Pro limits', () => {
  const row = PRO_ROWS.find((r) => r.id === 'ai')
  assert.deepEqual(strong(row.sub), [String(AI_LIMITS.pro.daily), String(AI_LIMITS.pro.monthly)])
})
