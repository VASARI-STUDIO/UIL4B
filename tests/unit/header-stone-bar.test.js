// The stone bar: no line under it, the current page is a tab, and the shared
// chroma ring is on search, Log in and the account disc only.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { stripCss } from '../helpers/strip-comments.js'

const read = (p) => fs.readFileSync(p, 'utf8')
const bar = stripCss(read('src/styles/nav-bar.css'))
const global = stripCss(read('src/styles/global.css'))
const actions = read('src/components/nav/HeaderActions.jsx')

test('a 56px stone bar with no line underneath', () => {
  assert.match(global, /\[data-theme="light"\]\{[^}]*--bar:var\(--bg-3\)/)
  assert.match(global, /\[data-theme="dark"\]\{[^}]*--bar:var\(--border\)/)
  assert.match(bar, /background:var\(--bar\);border-bottom:0/)
  assert.match(global, /:root\{--nav-h:56px\}/)
  assert.doesNotMatch(global, /\.pnav\.pnav\{[^}]*border-bottom:1px/)
})

test('the current page is a tab with two feet, not a mark under the word', () => {
  assert.match(bar, /\.pnav-dest\.is-active::after[^{]*\{[^}]*inset:0 0 -6px[^}]*background:var\(--join\)/)
  assert.match(bar, /\.pnav-foot--l\{/)
  assert.match(bar, /\.pnav-foot--r\{/)
  assert.doesNotMatch(bar, /polygon\(0 0,34% 0/)
  assert.doesNotMatch(global, /\.pnav-dest\.is-active \.pnav-dest-link::before/)
})

test('the shared ring is on search, Log in and the account disc, never a menu item', () => {
  assert.doesNotMatch(bar, /conic-gradient|hsl\(/)
  assert.doesNotMatch(bar, /\.pnav-dest[^{},]*::before/)
  assert.match(global, /\.spnav-icon,\.pnav-ring,[^{]*::before\{/)
  for (const name of ['pnav-find', 'pnav-loginpill', 'pnav-av']) {
    assert.match(actions, new RegExp(`${name}[ a-z-]* pnav-ring|${name} pnav-ring`), name)
  }
  assert.doesNotMatch(actions, /pnav-export[^\n]*pnav-ring/)
  assert.match(bar, /\.is-pro \.pnav-ring::before\{[^}]*--chroma-w:2px/)
})
