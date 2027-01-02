// What a prerendered page asks for first: its sheets before its scripts, and the mono face only where it shows.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { monoWhereShown } from '../../scripts/preload-extras.mjs'
import { stylesheetsBeforeScripts } from '../../scripts/home-shell.mjs'

const source = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')
const mono = (html) => html.match(/<link[^>]*geist-mono-latin\.woff2[^>]*>/g) || []

test('a phone is not told to fetch the mono face for a first screen without it', () => {
  assert.match(mono(monoWhereShown(source, '/create/palette'))[0], /media="\(min-width:1100px\)"/)
  assert.match(mono(monoWhereShown(source, '/create/gradient'))[0], /media="\(min-width:600px\)"/)
  assert.equal(mono(monoWhereShown(source, '/create/palette')).length, 1)
})

test('a page that shows mono on a phone, or one nobody has checked, keeps it early', () => {
  for (const route of ['/', '/create/tint', '/create/contrast', '/create/type-scale', '/create/semantic-color', '/not-a-page']) {
    assert.equal(monoWhereShown(source, route), source, route)
  }
})

test('a head with no mono preload to narrow stops the build', () => {
  assert.throws(() => monoWhereShown('<head></head>', '/create/palette'), /has no Geist Mono preload/)
})

test('the header shows its mono shortcut from the width the preload waits for', () => {
  const css = readFileSync(new URL('../../src/styles/nav-bar.css', import.meta.url), 'utf8')
  const at = css.indexOf('.pnav-find-kbd{display:block')
  assert.ok(at > 0)
  assert.equal(css.slice(0, at).match(/@media\(min-width:(\d+)px\)/g).at(-1), '@media(min-width:1100px)')
})

test('the sheets go ahead of the entry script and keep their order', () => {
  const html = '<head><script type="module" src="/assets/index-a.js"></script>\n<link rel="modulepreload" href="/assets/b.js">\n<link rel="stylesheet" href="/assets/one.css">\n<link rel="stylesheet" href="/assets/two.css">\n</head>'
  const out = stylesheetsBeforeScripts(html)
  const order = ['one.css', 'two.css', 'index-a.js', 'b.js'].map((f) => out.indexOf(f))
  assert.deepEqual(order, [...order].sort((a, b) => a - b))
})
