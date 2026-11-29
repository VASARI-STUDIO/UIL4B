// Which gallery icons count as editable: the pack-level hint the grid shows before any artwork has
// loaded (iconCapabilities.js `galleryEditable`). The editor itself reads the artwork.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { COLORED_PACKS } from '../../src/utils/iconEditable.js'
import { EDITABLE_PACKS, galleryEditable } from '../../src/utils/iconCapabilities.js'
import { matchesRegular } from '../../src/data/iconRegularRules.js'

const STROKE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 4h16"/></svg>'
const FILLED_SVG = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 4h16v16H4z"/></svg>'
const editable = (icon) => galleryEditable(icon, matchesRegular)

test('a missing icon is not editable', () => {
  assert.equal(editable(null), false)
  assert.equal(editable(undefined), false)
})

test('a Logo.dev brand logo is never editable', () => {
  assert.equal(editable({ logo: true, name: 'github', pack: 'logodev' }), false)
  assert.equal(editable({ logo: true, cdn: true, pack: 'lucide', name: 'x' }), false)
})

test('a saved or pasted icon is editable when its own markup draws with a stroke', () => {
  assert.equal(editable({ custom: true, svg: STROKE_SVG, isStroke: false, name: 'Custom (a 1)' }), true)
  assert.equal(editable({ custom: true, svg: FILLED_SVG, isStroke: true, name: 'Custom (a 2)' }), false)
  assert.equal(editable({ svg: STROKE_SVG, name: 'custom-icon' }), true)
  assert.equal(editable({ svg: FILLED_SVG, name: 'custom-icon' }), false)
})

test('a coloured pack is never editable, and is not on the editable list', () => {
  assert.equal(editable({ cdn: true, pack: 'logos', name: 'github-icon' }), false)
  assert.equal(editable({ cdn: true, pack: 'flag', name: 'de' }), false)
  assert.equal(editable({ cdn: true, pack: 'twemoji', name: 'grinning-face' }), false)
  for (const pack of COLORED_PACKS) assert.equal(EDITABLE_PACKS.includes(pack), false, `${pack} is in both lists`)
})

test('a line pack is editable, except the variants its Regular weight leaves out', () => {
  assert.equal(editable({ cdn: true, pack: 'lucide', name: 'arrow-right' }), true)
  assert.equal(editable({ cdn: true, pack: 'tabler', name: 'home' }), true)
  assert.equal(editable({ cdn: true, pack: 'tabler', name: 'home-filled' }), false)
  assert.equal(editable({ cdn: true, pack: 'heroicons', name: 'home' }), true)
  assert.equal(editable({ cdn: true, pack: 'heroicons', name: 'home-solid' }), false)
  assert.equal(editable({ cdn: true, pack: 'iconoir', name: 'home-solid' }), false)
})

test('a pack outside the list is not editable from its name alone', () => {
  assert.equal(editable({ cdn: true, pack: 'ph', name: 'house' }), false)
  assert.equal(editable({ cdn: true, pack: 'mdi', name: 'home' }), false)
  assert.equal(editable({ cdn: true, pack: 'material-symbols', name: 'home' }), false)
})

test('a built-in icon is editable unless it is a solid one', () => {
  assert.equal(editable({ name: 'arrow', d: 'M0 0' }), true)
  assert.equal(editable({ name: 'star', d: 'M0 0', filled: true }), false)
})

test('the page takes its pack lists and decisions from the helpers, not its own copy', () => {
  const page = readFileSync(new URL('../../src/pages/IconLibrary.jsx', import.meta.url), 'utf8')
  assert.doesNotMatch(page, /const (?:COLORED|STROKE|EDITABLE)_PACKS = new Set/)
  assert.match(page, /from '\.\.\/utils\/iconEditable'/)
  assert.match(page, /from '\.\.\/utils\/iconCapabilities'/)
  assert.doesNotMatch(page, /cdnPackIsStroke|isGalleryEditable|detectPastedStroke/)
})
