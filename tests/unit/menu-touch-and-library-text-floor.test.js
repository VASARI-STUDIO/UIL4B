import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Menu rows are 44px or taller on a coarse pointer, and the icon library's small
// text (name under a tile, filter count badge, tab subtitle) is 12px or more.

const read = (p) => readFileSync(p, 'utf8')

const rulesFor = (css, selectorPattern) => {
  const out = []
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (selectorPattern.test(m[1])) out.push({ selector: m[1].trim(), body: m[2] })
  }
  return out
}

test('v3-menus.css lifts menu rows to 44px under a coarse pointer', () => {
  const css = read('src/styles/v3-menus.css')
  const block = /@media\s*\(pointer:\s*coarse\)\s*\{([\s\S]*?)\n\}/.exec(css)
  assert.ok(block, 'a (pointer: coarse) block exists')
  const token = /--menu-row-h\s*:\s*(\d+)px/.exec(block[1])
  assert.ok(token && parseInt(token[1], 10) >= 44, 'the shared row token is 44px or more')
  const compact = /\.v3m-i--compact\s*\{[^}]*min-height\s*:\s*(\d+)px/.exec(block[1])
  assert.ok(compact && parseInt(compact[1], 10) >= 44, 'the compact row is 44px or more')
})

test('the fine-pointer row stays 36px', () => {
  assert.match(read('src/styles/v3-menus.css'), /^\s*:root\{\s*\n?\s*--menu-row-h:36px/m)
})

test('icon library small text sets 12px or more', () => {
  const low = []
  let seen = 0
  const check = (file, pattern) => {
    for (const r of rulesFor(read(file), pattern)) {
      const size = /font-size\s*:\s*([\d.]+)px/.exec(r.body)
      if (!size) continue
      seen++
      if (parseFloat(size[1]) < 12) low.push(`${file}: ${r.selector} ${size[0]}`)
    }
  }
  check('src/styles/deferred/library.css', /\.ic-name/)
  check('src/styles/global.css', /\.lbry-filter-count|\.lib-switch-btn small/)
  check('src/styles/deferred/library.css', /\.lib-switch-btn small/)
  assert.ok(seen >= 4, 'the name, count badge and tab subtitle rules are found')
  assert.deepEqual(low, [])
})
