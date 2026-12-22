// Small layout and wording faults on the Community, Credits and Learn pages.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

test('the upload form says uploads are not open before the first field', () => {
  const src = read('src/components/community/ShareDialogs.jsx')
  const form = src.slice(src.indexOf('const take = (picked)'), src.indexOf('function SentStep'))
  assert.ok(form.indexOf('Image uploads are not open yet') < form.indexOf('className="cm-drop"'))
})

test('searching the credits hides the intro and section text', () => {
  assert.match(read('src/pages/Credits.jsx'), /searching \? ' is-searching'/)
  assert.match(read('src/styles/pages/credits.css'), /\.crd\.is-searching :is\(\.pv-lede,[^)]*\) \{ display: none; \}/)
})

test('a community piece leaves no tall gap above the footer', () => {
  assert.match(read('src/styles/pages/community.css'), /\.cm-detail \{ padding-bottom: 32px; \}/)
})

test('the Learn topic chips stay on one row', () => {
  assert.doesNotMatch(read('src/styles/pages/surface.css'), /\.lidx-topics \{[^}]*flex-wrap: wrap/)
})

test('the contrast result column is as wide as its word on a phone', () => {
  assert.doesNotMatch(read('src/styles/pages/learn-contrast.css'), /minmax\(0,1fr\) 56px/)
})

test('the theme guide makes no size claim about surface steps', () => {
  assert.doesNotMatch(read('src/data/learn/themeSystems.jsx'), /order of magnitude/)
})

test('a guide with no matching tool is not offered one on the Learn page', () => {
  assert.match(read('src/components/LearnGuideIndex.jsx'), /filter\(\(a\) => a\.topic !== 'Psychology'\)/)
})
