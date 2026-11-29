// Every mega menu hover moment plays on its row (once and hold, or a cycle for the Palette and Icons rows), on a fine
// pointer only, and none of them moves under reduced motion.
//
// The moments are CSS: the rest states in global.css, the loops and their guards in
// styles/deferred/menu-moments.css, which PillNav loads on a fine pointer. A row that is live carries
// [data-live]; the loop is an `animation` with `infinite` on a rule under that
// attribute, inside the hover-capable media query so touch gets nothing. The
// end-state rules beside it are the reduced-motion look, so each moment also needs
// the house pair of overrides (site setting, then the OS query unless the site
// setting says motion is on) that switches its animation off.
//
// Font Gallery is the one moment that is not CSS: PillNav steps the name through the
// ready faces on a timer, and menuMoments.js cuts that to one face under reduced
// motion. It is checked in the source instead.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { MOMENT_OF } from '../../src/components/nav/menuMoments.js'
import { GLOBAL_CSS } from './appStylesheets.js'

const JS_LOOPED = new Set(['font-gallery'])
const IDS = [...new Set(Object.values(MOMENT_OF))]
const CSS_IDS = IDS.filter((id) => !JS_LOOPED.has(id))

// Comments out first (the section is full of prose that mentions these words), then a
// flat list of rules with the at-rule prelude each one sits inside.
const MOMENTS_CSS = fs.readFileSync(path.join(process.cwd(), 'src/styles/deferred/menu-moments.css'), 'utf8')
const CSS = (GLOBAL_CSS + MOMENTS_CSS).replace(/\/\*[\s\S]*?\*\//g, '')
function parse(src) {
  const rules = []
  const keyframes = new Map()
  const walk = (text, atRules) => {
    let i = 0
    while (i < text.length) {
      const open = text.indexOf('{', i)
      if (open < 0) break
      // A statement at-rule (`@import x;`) before a rule is not part of that rule's head.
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
const has = (selector, id) => selector.includes(`[data-moment="${id}"]`)
const animationOf = (body) => (body.match(/(?:^|;)\s*animation\s*:\s*([^;]+)/) || [])[1] || ''

test('the menu has moments to check', () => {
  assert.ok(IDS.length >= 18, `expected all 18 distinct moments, got ${IDS.length}`)
  assert.ok(rules.length > 100, 'the stylesheet parsed into rules')
})

// Palette sweeps its rainbow and Icon Library steps through its glyphs for as long as the row is live; every other
// CSS moment plays once and holds.
const CYCLES = new Set(['palette', 'icons'])
for (const id of CSS_IDS) {
  test(`${id}: plays while the row is live, on a fine pointer only${CYCLES.has(id) ? ' (a cycle)' : ' (once, then holds)'}`, () => {
    const plays = rules.filter((r) => has(r.selector, id) && r.selector.includes('[data-live]') && (/\btransition\s*:/.test(r.body) || !/^(none)?$/.test(animationOf(r.body).trim())))
    assert.ok(plays.length, `no rule under [data-live] gives ${id} a transition or an animation`)
    for (const r of plays) {
      assert.ok(r.atRules.some((a) => a.includes('hover:hover') && a.includes('pointer:fine')), `${r.selector} is outside the hover media query`)
      for (const name of animationOf(r.body).split(',').map((a) => a.trim().split(/\s+/)[0]).filter(Boolean)) {
        assert.ok(keyframes.has(name), `${r.selector} names @keyframes ${name}, which does not exist`)
      }
      if (!CYCLES.has(id)) assert.doesNotMatch(animationOf(r.body), /\binfinite\b/, `${r.selector} loops`)
    }
    if (CYCLES.has(id)) assert.ok(plays.some((r) => /\binfinite\b/.test(animationOf(r.body))), `${id} should cycle`)
  })

  test(`${id}: switched off under reduced motion, both the site setting and the OS`, () => {
    const off = (guard, inMedia) => rules.some((r) =>
      has(r.selector, id) && r.selector.startsWith(guard) && /^\s*animation\s*:\s*none\s*;?\s*$/.test(r.body)
      && r.atRules.some((a) => a.includes('prefers-reduced-motion')) === inMedia)
    assert.ok(off('html[data-reduced-motion="true"]', false), `no html[data-reduced-motion="true"] override for ${id}`)
    assert.ok(off('html:not([data-reduced-motion="false"])', true), `no OS reduced-motion override (with the guard) for ${id}`)
  })
}

test('font-gallery: loops on a timer and holds one face under reduced motion', () => {
  const root = process.cwd()
  const nav = fs.readFileSync(path.join(root, 'src/components/PillNav.jsx'), 'utf8')
  const moments = fs.readFileSync(path.join(root, 'src/components/nav/menuMoments.js'), 'utf8')
  assert.match(nav, /setTimeout\(tick, GALLERY_STEP_MS\)/)
  assert.match(moments, /if \(reducedMotion\(\)\) return \[/)
})

test('keyframes only move what cannot cause layout (plus the Font Pair face)', () => {
  // No fill, fill-opacity, clip-path or background: the glyph stays a line icon, and the only
  // moving background is the Palette name's text sweep (background-position).
  const allowed = new Set([
    'transform', 'opacity', 'stroke-width', 'stroke-dashoffset', 'background-position',
    'animation-timing-function', 'font-family', 'font-weight', 'font-size-adjust',
  ])
  const layout = new Set(['font-family', 'font-weight', 'font-size-adjust'])
  for (const [name, body] of keyframes) {
    if (!name.startsWith('mm-')) continue
    const props = [...body.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1])
    for (const p of props) assert.ok(allowed.has(p), `@keyframes ${name} animates ${p}`)
    if (props.some((p) => layout.has(p))) assert.match(name, /^mm-pair-/, `${name} changes the typeface; only Font Pair may`)
  }
})

test('the glyph stays a line icon: no fill, box or background is painted into or behind it', () => {
  const start = CSS.indexOf('.pnav-tool-nm{display:inline-block')
  const end = CSS.indexOf('.pnav-editorial{display:flex')
  assert.ok(start > 0 && end > start)
  const section = CSS.slice(start, end)
  assert.doesNotMatch(section, /pnav-fx/, 'the .pnav-fx overlay squares are gone')
  assert.doesNotMatch(section, /fill-opacity|clip-path:\s*circle/)
  // Moment rules (keyframes are checked above): `fill:none` is the only fill allowed, and a
  // background belongs to the Palette name's text sweep alone.
  for (const r of rules) {
    if (!/\.mm-gl|data-moment/.test(r.selector) || !r.atRules.every((a) => a.startsWith('@media'))) continue
    for (const m of r.body.matchAll(/(?:^|;)\s*(fill|background[a-z-]*)\s*:\s*([^;]+)/g)) {
      if (m[1] === 'fill') assert.equal(m[2].trim(), 'none', `${r.selector} sets fill:${m[2]}`)
      else assert.ok(has(r.selector, 'palette'), `${r.selector} sets ${m[1]}`)
    }
  }
  // The icon source is the same: no moment glyph paints a fill.
  const src = fs.readFileSync(path.join(process.cwd(), 'src/components/NavIcon.jsx'), 'utf8')
  const glyphs = src.slice(src.indexOf('const MOMENT_ICONS'), src.indexOf('export default function NavIcon'))
  assert.doesNotMatch(glyphs, /\bfill="(?!none")|fillOpacity/, 'a moment glyph paints a fill')
})

test('the moments never use transition: all', () => {
  const start = CSS.indexOf('.pnav-tool-nm{display:inline-block')
  const end = CSS.indexOf('.pnav-editorial{display:flex')
  assert.ok(start > 0 && end > start)
  assert.doesNotMatch(CSS.slice(start, end), /transition\s*:\s*all/)
  assert.doesNotMatch(MOMENTS_CSS, /transition\s*:\s*all/)
})

test('PillNav loads the moments sheet after first paint, on a fine pointer only', () => {
  const nav = fs.readFileSync(path.join(process.cwd(), 'src/components/PillNav.jsx'), 'utf8')
  assert.match(nav, /if \(finePointer\(\)\) import\('\.\.\/styles\/deferred\/menu-moments\.css'\)/)
  assert.doesNotMatch(nav, /^\s*import\s+['"][^'"]*menu-moments\.css['"]/m, 'a static import would put the sheet back in the first paint')
})
