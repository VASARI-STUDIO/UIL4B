import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

// The small button (`.btn-s`) sets its label at 12px or more: every rule that sizes
// it in a stylesheet, and no inline style on a small button sizes it below that.

const walk = (dir, ext) => readdirSync(dir).flatMap((name) => {
  const p = path.join(dir, name)
  return statSync(p).isDirectory() ? walk(p, ext) : ext.test(name) ? [p] : []
})

test('every stylesheet rule that sizes .btn-s sets 12px or more', () => {
  const low = []
  let seen = 0
  for (const file of walk('src', /\.css$/)) {
    const css = readFileSync(file, 'utf8')
    for (const m of css.matchAll(/([^{}]*\.btn-s(?![\w-])[^{}]*)\{([^}]*)\}/g)) {
      const size = /font-size\s*:\s*([\d.]+)px/.exec(m[2])
      if (!size) continue
      seen++
      if (parseFloat(size[1]) < 12) low.push(`${file}: ${m[1].trim()} ${size[0]}`)
    }
  }
  assert.ok(seen >= 2, 'the base and phone .btn-s rules are found')
  assert.deepEqual(low, [])
})

test('no small button sets an inline font size below 12px', () => {
  const low = []
  for (const file of walk('src', /\.jsx$/)) {
    const src = readFileSync(file, 'utf8')
    for (const m of src.matchAll(/<(?:button|Link|a)\b[^>]*\bbtn-s\b[^>]*fontSize:\s*([\d.]+)/g)) {
      if (parseFloat(m[1]) < 12) low.push(`${file}: fontSize ${m[1]}`)
    }
  }
  assert.deepEqual(low, [])
})
