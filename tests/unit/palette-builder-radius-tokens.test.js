// The Palette Builder stylesheet draws its corners from the radius tokens, so a
// rounding preference and the sheet scale reach it. A literal px radius is only
// allowed where no token is that size; each such rule is named below.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { stripCss } from '../helpers/strip-comments.js'

const css = stripCss(fs.readFileSync(path.join(process.cwd(), 'src/styles/pages/palette-builder.css'), 'utf8'))

// Selector -> the literal it keeps. 6px is a small swatch corner, smaller than
// the smallest token.
const EXCEPTIONS = {
  '.plb .plb-match-seam': '6px',
  '.plb .plb-match-how summary': '6px',
}

// Every innermost rule block (media wrappers are skipped by the pattern).
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
  selector: m[1].trim().replace(/\s+/g, ' '),
  body: m[2],
}))
const radii = (body) => [...body.matchAll(/(?:^|[;\s])border(?:-[a-z]+){0,2}-radius\s*:\s*([^;}]+)/g)].map((m) => m[1].trim())

test('palette-builder.css has no literal px border-radius except the listed ones', () => {
  const found = []
  for (const { selector, body } of rules) {
    for (const value of radii(body)) {
      if (!/\d+(\.\d+)?px/.test(value)) continue
      found.push({ selector, value })
    }
  }
  const stray = found.filter((f) => EXCEPTIONS[f.selector] !== f.value)
  assert.deepEqual(stray, [], `literal radii outside the exceptions: ${JSON.stringify(stray)}`)
  // Each exception is still in use, so the list cannot go stale.
  for (const [selector, value] of Object.entries(EXCEPTIONS)) {
    assert.ok(found.some((f) => f.selector === selector && f.value === value), `${selector} still keeps ${value}`)
  }
})

test('the bottom sheets round their top corners with the sheet token', () => {
  // The sheets are drawn in the board's own stylesheet: the help card, Explore and History.
  const board = stripCss(fs.readFileSync(path.join(process.cwd(), 'src/styles/pages/palette-new.css'), 'utf8'))
  const sheetRules = [...board.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ body: m[2] }))
  const sheetRadii = sheetRules.flatMap((r) => radii(r.body)).filter((v) => /\b0 0$/.test(v))
  assert.ok(sheetRadii.length >= 3, 'the sheet rules were found')
  for (const v of sheetRadii) assert.equal(v, 'var(--radius-sheet) var(--radius-sheet) 0 0')
})
