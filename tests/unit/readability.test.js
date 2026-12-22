import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gradeLevel } from '../../src/utils/readability.js'

test('text with no sentence endings gets no grade level', () => {
  assert.equal(gradeLevel(3000, 1.4), null)
})

test('ordinary sentences are graded', () => {
  assert.equal(gradeLevel(15, 1.5).toFixed(2), '7.96')
})

test('the content analyser uses that grade and says when there is none', () => {
  const src = readFileSync('src/components/seo/ContentAnalyzer.jsx', 'utf8')
  assert.match(src, /grade = gradeLevel\(/)
  assert.match(src, /result\.grade === null/)
})
