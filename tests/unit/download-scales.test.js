// The Download menu can list only some PNG scales, so its PNG row follows the editor's chosen size.
import test from 'node:test'
import assert from 'node:assert/strict'
import { DOWNLOAD_FORMATS, formatsForScales, offeredFormat } from '../../src/utils/iconDownload.js'

test('no scales listed means every format', () => {
  assert.deepEqual(formatsForScales(undefined), DOWNLOAD_FORMATS)
})

test('[1] keeps SVG and the 1x PNG only', () => {
  assert.deepEqual(formatsForScales([1]).map(f => f.id), ['svg', 'png1'])
})

test('a remembered scale that is not offered steps to the largest offered one', () => {
  assert.equal(offeredFormat('png4', 24, [1]).px, 24)
  assert.equal(offeredFormat('png2', 24, [1]).id, 'png1')
  assert.equal(offeredFormat('svg', 24, [1]).id, 'svg')
})

test('an offered scale is left alone', () => {
  assert.equal(offeredFormat('png2', 24, [1, 2]).px, 48)
  assert.equal(offeredFormat('png2', 24, undefined).px, 48)
})
