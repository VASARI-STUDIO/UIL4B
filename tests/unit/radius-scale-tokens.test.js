// The radius scale is one set of named tokens, and the icon and emoji surfaces read them.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { stripCss } from '../helpers/strip-comments.js'

const read = (p) => stripCss(fs.readFileSync(path.join(process.cwd(), p), 'utf8'))

test('the four radius tokens exist with the agreed values', () => {
  const css = read('src/styles/v3-shell.css')
  const expected = { '--radius-menu': '16px', '--radius-panel': '12px', '--radius-sheet': '16px', '--radius-control': '999px' }
  for (const [name, value] of Object.entries(expected)) {
    assert.match(css, new RegExp(`${name}\\s*:\\s*${value}\\b`), `${name} is ${value}`)
  }
})

test('the icon editor, the emoji library and the download menu read the scale', () => {
  const editor = read('src/styles/pages/icon-editor.css')
  assert.match(editor, /var\(--radius-control\)/)
  assert.match(editor, /var\(--radius-panel\)/)
  assert.match(editor, /var\(--radius-sheet\)/)
  const emoji = read('src/styles/pages/icon-emoji-library.css')
  assert.match(emoji, /\.emoji-tone-pop\{[^}]*var\(--radius-menu\)/)
  assert.match(emoji, /\.lbry-filtermenu\{[^}]*var\(--radius-menu\)/)
  assert.match(emoji, /\.iel-sheet \.lbry-sheet\{[^}]*var\(--radius-sheet\)/)
  assert.match(read('src/styles/deferred/library.css'), /\.pop\.dl-menu\[data-pop-fixed="true"\]\{[^}]*var\(--radius-menu\)/)
})

test('the editor no longer restyles the download menu on every page', () => {
  assert.doesNotMatch(read('src/styles/pages/icon-editor.css'), /(^|[}\s])(\[data-theme="light"\] )?\.pop\.dl-menu\s*\{/)
})

test('the skin-tone pick is ink, not the accent blue', () => {
  assert.doesNotMatch(read('src/styles/pages/icon-emoji-library.css'), /emoji-skin-btn\.active\{[^}]*--accent/)
})
