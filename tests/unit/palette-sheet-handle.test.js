// The phone sheet's Expand and Collapse handle is a touch target of at least 44px.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { stripCss } from '../helpers/strip-comments.js'

const css = stripCss(fs.readFileSync(path.join(process.cwd(), 'src/styles/pages/palette-builder.css'), 'utf8'))

test('the sheet handle is at least 44px tall on a phone', () => {
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /\.plb-sx-handle$/.test(m[1].trim()) && /display:\s*grid/.test(m[2]))
  assert.equal(rules.length, 1, 'the phone handle rule was found')
  const height = /height:\s*(\d+)px/.exec(rules[0][2])
  assert.ok(height && Number(height[1]) >= 44, `handle height is ${height && height[1]}px`)
})
