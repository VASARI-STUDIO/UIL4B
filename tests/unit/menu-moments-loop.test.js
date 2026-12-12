// Every mega menu hover moment plays once on its row and holds (the 29 Oct rule: no loop), and none of them moves
// under reduced motion.
//
// The moments are CSS in styles/deferred/menu-moments.css. A row that is live carries [data-live] (MenuIndex sets it
// 80ms after a fine pointer settles, or at once on keyboard focus, so touch never gets one). A moment is a
// `transition` or a finite `animation` on a rule under `.mx-row[data-moment=ID][data-live]`; the moments whose glyph
// draws a stroke (class mx-dr: Semantic, Gradient, Guide, Alt Text) share `.mx-row[data-live] .mx-dr`. Reduced
// motion is two blanket overrides (the site setting, then the OS query unless the site setting says motion is on)
// that zero every transition and animation on a live row, plus the held last frame of the two stepped moments.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { MOMENT_OF } from '../../src/components/nav/menuMoments.js'

const root = process.cwd()
const IDS = [...new Set(Object.values(MOMENT_OF))]
const MOMENTS_CSS = fs.readFileSync(path.join(root, 'src/styles/deferred/menu-moments.css'), 'utf8')
const GLYPHS = fs.readFileSync(path.join(root, 'src/components/nav/menuGlyphs.js'), 'utf8')
// Comments out first, then a flat list of rules with the at-rule prelude each one sits inside.
const CSS = MOMENTS_CSS.replace(/\/\*[\s\S]*?\*\//g, '')
function parse(src) {
  const rules = []
  const keyframes = new Map()
  const walk = (text, atRules) => {
    let i = 0
    while (i < text.length) {
      const open = text.indexOf('{', i)
      if (open < 0) break
      const before = text.slice(i, open)
      const head = before.slice(before.lastIndexOf(';') + 1).trim()
      let depth = 0
      let close = open
      for (; close < text.length; close++) {
        if (text[close] === '{') depth++
        else if (text[close] === '}' && --depth === 0) break
      }
      const body = text.slice(open + 1, close)
      if (head.startsWith('@keyframes')) keyframes.set(head.split(/\s+/)[1], body)
      else if (head.startsWith('@')) walk(body, [...atRules, head])
      else rules.push({ selector: head, body, atRules })
      i = close + 1
    }
  }
  walk(src, [])
  return { rules, keyframes }
}
const { rules, keyframes } = parse(CSS)
const has = (selector, id) => selector.split(',').some((part) => part.includes(`[data-moment=${id}]`))
const animationOf = (body) => (body.match(/(?:^|;)\s*animation\s*:\s*([^;]+)/) || [])[1] || ''
const isLive = (r) => r.selector.includes('[data-live]') && !r.selector.startsWith('html')
const moves = (r) => /\btransition\s*:/.test(r.body) || !/^(none)?$/.test(animationOf(r.body).trim())
const drawsStroke = (id) => new RegExp(`"${id}":\\s*"[^\\n]*mx-dr`).test(GLYPHS)

test('the menu has moments to check', () => {
  assert.ok(IDS.length >= 18, `expected all 18 distinct moments, got ${IDS.length}`)
  assert.ok(rules.length > 60, 'the stylesheet parsed into rules')
})

for (const id of IDS) {
  test(`${id}: plays under [data-live] and does not loop`, () => {
    const named = rules.filter((r) => has(r.selector, id) && isLive(r) && moves(r))
    const shared = drawsStroke(id) ? rules.filter((r) => /^\.mx-row\[data-live\] \.mx-dr/.test(r.selector) && moves(r)) : []
    const plays = [...named, ...shared]
    assert.ok(plays.length, `no rule under [data-live] gives ${id} a transition or an animation`)
    for (const r of plays) {
      for (const name of animationOf(r.body).split(',').map((a) => a.trim().split(/\s+/)[0]).filter(Boolean)) {
        assert.ok(keyframes.has(name), `${r.selector} names @keyframes ${name}, which does not exist`)
      }
    }
  })
}

test('no rule in the moments sheet loops', () => {
  for (const r of rules) assert.doesNotMatch(animationOf(r.body), /\binfinite\b/, `${r.selector} loops`)
})

test('reduced motion zeroes every live row, from the site setting and from the OS', () => {
  const blanket = (guard, inMedia) => rules.some((r) =>
    r.selector.startsWith(`${guard} .mx-row[data-live],`) && r.selector.includes(`${guard} .mx-row[data-live] *`)
    && /transition-duration:\s*0s\s*!important/.test(r.body) && /animation:\s*none\s*!important/.test(r.body)
    && r.atRules.some((a) => a.includes('prefers-reduced-motion')) === inMedia)
  assert.ok(blanket('html[data-reduced-motion="true"]', false), 'no site-setting override zeroes a live row')
  assert.ok(blanket('html:not([data-reduced-motion="false"])', true), 'no OS override (with the guard) zeroes a live row')
})

test('the two stepped moments hold their last frame under reduced motion', () => {
  for (const [guard, inMedia] of [['html[data-reduced-motion="true"]', false], ['html:not([data-reduced-motion="false"])', true]]) {
    for (const frame of ['[data-moment=font-gallery][data-live] .mx-f3', '[data-moment=icons][data-live] .mx-i2']) {
      const held = rules.some((r) => r.selector.includes(`${guard} .mx-row${frame}`) && /opacity:\s*1/.test(r.body) && r.atRules.some((a) => a.includes('prefers-reduced-motion')) === inMedia)
      assert.ok(held, `${guard}: ${frame} is not held at opacity 1`)
    }
  }
})

test('keyframes only move what cannot cause layout', () => {
  const allowed = new Set(['transform', 'opacity', 'color', 'stroke-dashoffset', 'background-position'])
  for (const [name, body] of keyframes) {
    for (const p of [...body.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1])) assert.ok(allowed.has(p), `@keyframes ${name} animates ${p}`)
  }
})

test('no live rule changes layout, and none uses transition: all', () => {
  assert.doesNotMatch(MOMENTS_CSS, /transition\s*:\s*all/)
  for (const r of rules) {
    if (!r.selector.includes('data-live')) continue
    assert.doesNotMatch(r.body, /(?:^|;)\s*(?:width|height|margin[a-z-]*|padding[a-z-]*|top|left|right|bottom|font-size|font-weight)\s*:/, `${r.selector} changes layout`)
  }
})

test('Font Gallery has no JS timer: it is a CSS step', () => {
  const nav = fs.readFileSync(path.join(root, 'src/components/PillNav.jsx'), 'utf8')
  assert.doesNotMatch(nav, /GALLERY_STEP_MS/, 'the old Font Gallery timer came back')
})

test('only a fine pointer settles a row live; keyboard focus does it at once', () => {
  // Source check: it proves the handlers are gated, not that a browser honours them (v3-mega drives that).
  const idx = fs.readFileSync(path.join(root, 'src/components/nav/MenuIndex.jsx'), 'utf8')
  assert.match(idx, /onPointerEnter=\{\(event\) => \{ if \(finePointer\(\) && event\.pointerType !== 'touch'\)/)
  assert.match(idx, /onFocus=\{\(\) => activate\(row, family\)\}/)
})
