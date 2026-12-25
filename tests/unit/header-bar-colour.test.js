// The bar takes the page's colour: no line under it, the current page on a stone shape, and the shared
// chroma ring is on search, Log in and the account disc only.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { stripCss } from '../helpers/strip-comments.js'
import { opensOnCard } from '../../src/components/nav/barGround.js'

const read = (p) => fs.readFileSync(p, 'utf8')
const bar = stripCss(read('src/styles/nav-bar.css'))
const global = stripCss(read('src/styles/global.css'))
const actions = read('src/components/nav/HeaderActions.jsx')

test('a 56px bar in the page colour, solid, with no line underneath', () => {
  assert.match(bar, /\.pnav\.pnav\{--ground:var\(--bg-0\);background:var\(--ground\);border-bottom:0;transition:none!important\}/)
  assert.match(bar, /\.pnav\.pnav\.is-card\{--ground:var\(--card\)\}/)
  assert.match(global, /:root\{--nav-h:56px\}/)
  assert.doesNotMatch(global, /\.pnav\.pnav\{[^}]*(?:border-bottom:1px|background:var\(--bar\))/)
})

test('the current page is a stone shape behind the word, not a mark under it', () => {
  assert.match(bar, /\.pnav-dest\.is-active::after,\.pnav-dest\.is-open::after\{[^}]*inset:0;border-radius:12px;background:var\(--bar\)/)
  assert.match(bar, /\[data-theme="dark"\] :is\(\.pnav-dest\.is-active,\.pnav-dest\.is-open\)::after\{background:var\(--bh\)\}/)
  assert.doesNotMatch(bar, /polygon\(0 0,34% 0/)
  assert.doesNotMatch(global, /\.pnav-dest\.is-active \.pnav-dest-link::before/)
})

test('the bar knows which pages open on the card colour', () => {
  for (const path of ['/create/palette', '/create/type-scale', '/create/font-gallery', '/seo']) assert.equal(opensOnCard(path), true, path)
  for (const path of ['/', '/plans', '/projects', '/tools', '/create/contrast', '/create/icons', '/create/icons/groups', '/create/semantic-color', '/create/emoji', '/create/nothing-here']) assert.equal(opensOnCard(path), false, path)
})

test('the shared ring is on search, Log in and the account disc, never a menu item', () => {
  assert.doesNotMatch(bar, /conic-gradient|hsl\(/)
  assert.doesNotMatch(bar, /\.pnav-dest[^{},]*::before/)
  assert.match(global, /\.ui-ring,\.pnav-ring,[^{]*::before\{/)
  for (const name of ['pnav-find', 'pnav-loginpill', 'pnav-av']) {
    assert.match(actions, new RegExp(`${name}[ a-z-]* pnav-ring|${name} pnav-ring`), name)
  }
  assert.doesNotMatch(actions, /pnav-export[^\n]*pnav-ring/)
  assert.match(bar, /\.is-pro \.pnav-ring::before\{[^}]*--chroma-w:2px/)
})
