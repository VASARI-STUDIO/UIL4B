import test from 'node:test'
import assert from 'node:assert/strict'
import { readTypedColour, stillTyping } from '../../src/utils/typedColour.js'

const names = (n) => ({ navy: '#000080' })[n] || null
const read = (v) => readTypedColour(v, names)

test('a hex, a function or a name all read as the same six-digit hex', () => {
  for (const [typed, hex] of [['#1a2b3c', '#1A2B3C'], ['abc', '#AABBCC'], ['rgb(0, 0, 0)', '#000000'], ['rgb(255 0 0)', '#FF0000'],
    ['hsl(0 100% 50%)', '#FF0000'], [' navy ', '#000080']]) assert.deepEqual(read(typed), { hex }, typed)
})

test('a value it cannot use says which kind of problem it is', () => {
  for (const v of ['', '#12', 'zzz', 'rgb(1 2)', 'rgb(300 0 0)']) assert.deepEqual(read(v), { reason: 'unreadable' }, v)
  for (const v of ['transparent', 'rgb(0 0 0 / 50%)', '#11223344']) assert.deepEqual(read(v), { reason: 'transparent' }, v)
})

test('nothing is called wrong while a function or a name is half typed', () => {
  for (const v of ['rgb', 'rgb(12, 3', 'hsl(', 'crims', 'oklch(50% 0.1', '#1a', '#1a2b', '#1a2b3', '1a2b3', '#1a2b3c4']) assert.ok(stillTyping(v), v)
  for (const v of ['#6B72Z', 'nope!', 'rgb(1 2)']) assert.ok(!stillTyping(v), v)
})
