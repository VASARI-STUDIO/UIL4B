import test from 'node:test'
import assert from 'node:assert/strict'
import { cssLineParts } from '../../src/utils/gradientCssLines.js'

const join = (line) => cssLineParts(line).map((p) => p.lead + p.text).join('')

test('a line breaks between arguments and reads back exactly', () => {
  const line = 'background: linear-gradient(160deg in oklch, #0F0F10 0%, #2A60E8 60%);'
  assert.deepEqual(cssLineParts(line).map((p) => p.text), ['background: linear-gradient(', '160deg in oklch,', '#0F0F10 0%,', '#2A60E8 60%);'])
  assert.equal(join(line), line)
})

test('commas inside brackets and lines without a function stay whole', () => {
  const line = 'background: radial-gradient(at 50% 50%, rgb(0, 0, 0) 0%, transparent 50%);'
  assert.ok(cssLineParts(line).some((p) => p.text === 'rgb(0, 0, 0) 0%,'))
  assert.equal(join(line), line)
  assert.equal(join('  color: red;'), '  color: red;')
})
