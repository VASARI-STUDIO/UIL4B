// The hero loop's Icon colour sheet takes its fill from the panel's theme
// tokens. Its text and hex field draw in --hl-ink, which flips to near-black in
// the light theme, so a sheet fill fixed to a dark hex hides them there. Each
// loop size must read the fill from --hl-pop, and both theme blocks must set it
// to a fill the ink of that theme reads on.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const LOOPS = ['LoopLarge', 'LoopStandard', 'LoopTablet', 'LoopPhone']
const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8')

test('every loop size paints the colour sheet from --hl-pop, not a fixed hex', () => {
  for (const name of LOOPS) {
    const src = read(`../../src/components/home/hero-loop/${name}.jsx`)
    const at = src.indexOf('Icon colour')
    assert.ok(at > 0, `${name} has no Icon colour sheet`)
    // The sheet's own style block sits just above its title.
    const before = src.slice(Math.max(0, at - 2000), at)
    assert.match(before, /background: 'var\(--hl-pop\)'/, `${name}: the colour sheet must read var(--hl-pop)`)
    assert.doesNotMatch(src, /#18191C/i, `${name}: a fixed dark sheet fill hides the light theme's ink`)
  }
})

test('both theme blocks set --hl-pop, and light sets it from the page surface', () => {
  const css = read('../../src/styles/pages/home-hero.css')
  const dark = css.match(/\n\.hh-slot \{[^}]*--hl-frame[^}]*\}/)
  const light = css.match(/\[data-theme="light"\] \.hh-slot \{[^}]*\}/)
  assert.ok(dark && light, 'the panel token blocks moved')
  assert.match(dark[0], /--hl-pop:\s*#18191C;/i)
  assert.match(light[0], /--hl-pop:\s*var\(--bg-1\);/)
})
