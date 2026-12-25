// The chromatic outline on outline-only buttons: its hues are the colour
// band's, its hover lives behind a hover-capable pointer, and it stands still
// under reduced motion and disappears under forced colours.
// tests/user-sim/99-chromatic-outline.spec.js checks the same on the page.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { stripCss } from '../helpers/strip-comments.js'

const read = (p) => fs.readFileSync(path.join(process.cwd(), p), 'utf8')
const css = stripCss(read('src/styles/global.css'))

test('the ring keeps its chromatic hues in order and closes the colour wheel', () => {
  const expected = ['hsl(8 58% 56%)', 'hsl(22 60% 57%)', 'hsl(36 62% 58%)', 'hsl(48 58% 56%)', 'hsl(62 44% 52%)', 'hsl(84 34% 48%)', 'hsl(104 30% 45%)', 'hsl(134 28% 44%)', 'hsl(160 30% 44%)', 'hsl(182 32% 45%)', 'hsl(200 38% 50%)', 'hsl(216 40% 55%)', 'hsl(238 32% 56%)', 'hsl(262 28% 54%)', 'hsl(288 26% 52%)', 'hsl(312 32% 54%)', 'hsl(332 40% 56%)', 'hsl(350 48% 56%)', 'hsl(8 58% 56%)']
  const conic = /--chroma-stops:(hsl\([^)]*\)(?:,hsl\([^)]*\))*)\}/.exec(css)
  assert.ok(conic, 'the chromatic ring colours were not found in global.css')
  assert.match(css, /conic-gradient\(from var\(--chroma-angle\),var\(--chroma-stops\)\)/, 'the ring does not use them')
  assert.deepEqual(conic[1].match(/hsl\([^)]*\)/g), expected)
})

test('nothing loops: the old spin is gone and the ring turns once', () => {
  assert.doesNotMatch(css, /chroma-spin/, 'the infinite chroma-spin is still declared or used')
  assert.doesNotMatch(css, /::before\{[^}]*animation:[^}]*infinite/, 'a ring rule still loops')
  assert.match(css, /:hover:not\(:disabled\):not\(\[aria-disabled="true"\]\)::before\{opacity:\.92;--chroma-w:1\.5px;--chroma-angle:140deg;transition:opacity 320ms cubic-bezier\(\.25,1,\.5,1\) 40ms,--chroma-w 360ms cubic-bezier\(\.25,1,\.5,1\) 40ms,--chroma-angle 560ms cubic-bezier\(\.45,\.05,\.3,1\) 40ms\}/,
    'hover no longer fades in, thickens and turns once')
  assert.match(css, /@property --chroma-w\{syntax:'<length>';inherits:false;initial-value:\.5px\}/, 'the ring does not start at .5px')
  // Leaving: the width and angle reset only after the 280ms fade-out.
  assert.match(css, /opacity 280ms cubic-bezier\(\.25,1,\.5,1\),--chroma-w 0s linear 280ms,--chroma-angle 0s linear 280ms/)
})

test('hover shows the ring only where the pointer can hover; keyboard focus wears the ink outline and the ring', () => {
  const hoverRules = [...css.matchAll(/([^{}]*):hover[^{}]*::before\{[^}]*--chroma-w:1\.5px[^}]*\}/g)]
  assert.ok(hoverRules.length >= 1, 'no hover rule thickens the ring')
  for (const m of hoverRules) {
    const before = css.slice(0, m.index)
    const media = before.lastIndexOf('@media')
    const opens = before.slice(media).split('{').length - 1
    const closes = before.slice(media).split('}').length - 1
    assert.ok(media >= 0 && opens > closes, 'a hover ring rule sits outside any media query')
    assert.match(before.slice(media), /^@media \(hover:hover\) and \(pointer:fine\)\{/, 'the hover ring is not gated on a hover-capable pointer')
    // The 40ms intent delay on all three properties.
    assert.equal((m[0].match(/ 40ms/g) || []).length, 3, 'hover does not wait 40ms on opacity, width and angle')
  }
  // Keyboard focus wears the global ink outline AND the ring (nav PR 4, "Chroma ring on :focus-visible"):
  // the ring is shown at any pointer, so a phone with a keyboard or switch gets it, and it sits outside the hover media gate.
  const focusRule = css.match(/([^{}]*):focus-visible:not\(:disabled\):not\(\[aria-disabled="true"\]\)::before\{[^}]*opacity:\.92;--chroma-w:1\.5px;--chroma-angle:140deg[^}]*\}/)
  assert.ok(focusRule, 'keyboard focus does not show the 1.5px ring')
  const beforeFocus = css.slice(0, focusRule.index)
  const lastMedia = beforeFocus.lastIndexOf('@media')
  assert.ok(lastMedia < 0 || beforeFocus.slice(lastMedia).split('{').length - 1 <= beforeFocus.slice(lastMedia).split('}').length - 1, 'the focus ring rule sits inside a media query')
  assert.match(css, /:focus-visible\{outline:var\(--focus-w,2px\) solid var\(--focus-ink,var\(--t0\)\);outline-offset:var\(--focus-offset,2px\)\}/, 'the ink outline is gone from keyboard focus')
  assert.match(css, /@media \(hover:none\)\{[^@]*:active[^@]*::before\{opacity:\.92;[^}]*transition:none\}/, 'touch has no press flash')
})

test('reduced motion keeps a still 1.5px ring in both spellings; forced colours drop it', () => {
  assert.match(css, /html\[data-reduced-motion="true"\] :is\([^)]*\.tl-btn\)::before\{--chroma-w:1\.5px;--chroma-angle:140deg;transition:opacity 120ms linear!important\}/)
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{\s*html:not\(\[data-reduced-motion="false"\]\) :is\([^)]*\.tl-btn\)::before\{--chroma-w:1\.5px;--chroma-angle:140deg;transition:opacity 120ms linear!important\}/)
  assert.match(css, /@media \(forced-colors:active\)\{\s*:is\([^)]*\.tl-btn\)::before\{content:none\}/)
  assert.match(css, /@property --chroma-angle\{syntax:'<angle>'/)
})

test('go arrows turn in place in 320ms and never travel; Next leans 3px', () => {
  // These two sheets are written one declaration per line; fold whitespace so the rules read the same either way.
  const flat = (p) => stripCss(read(p)).replace(/\s+/g, ' ')
  const home = flat('src/styles/pages/home-tokens.css')
  const hoverOnly = '@media \\(hover: ?hover\\) and \\(pointer: ?fine\\) ?\\{[^@]*?'
  assert.match(home, /\.mi-go ?\{[^}]*transition: ?transform 320ms cubic-bezier\(\.25, ?1, ?\.5, ?1\)/)
  assert.match(home, new RegExp(`${hoverOnly}:hover > \\.mi-go ?\\{ ?transform: ?rotate\\(45deg\\)`), 'a diagonal go arrow does not turn 45deg on hover')
  assert.match(home, new RegExp(`${hoverOnly}:hover > \\.mi-go--r, :hover > \\.mi-go--e ?\\{ ?transform: ?rotate\\(-45deg\\)`), 'a right go arrow does not turn -45deg on hover')
  assert.match(home, /:focus-visible > \.mi-go ?\{ ?transform: ?rotate\(45deg\)/, 'keyboard focus does not turn the go arrow')
  assert.match(home, new RegExp(`${hoverOnly}:hover > \\.mi-nx ?\\{ ?transform: ?translateX\\(3px\\)`), 'Next does not lean 3px on hover')
  assert.match(home, /\.mi-nx ?\{ ?transition: ?transform 180ms/)
  assert.match(home, /:active > \.mi-nx ?\{[^}]*transition-duration: ?100ms/)
  assert.doesNotMatch(home, /\.mi-go[^{]*\{[^}]*translate/, 'a go arrow travels')
  assert.match(home, /html\[data-reduced-motion="true"\] :is\(\.mi-go, \.mi-nx\) ?\{ ?transition: ?none; ?transform: ?none !important/)
  assert.match(home, /@media \(prefers-reduced-motion: ?reduce\) ?\{ ?html:not\(\[data-reduced-motion="false"\]\) :is\(\.mi-go, \.mi-nx\) ?\{ ?transition: ?none/)
  const spectrum = flat('src/styles/pages/spectrum.css')
  assert.match(spectrum, /\.sp-pill-icon ?\{[^}]*transition: ?transform 320ms cubic-bezier\(\.25, ?1, ?\.5, ?1\)/)
})

test('filled buttons are left out of the ring', () => {
  const sel = /:is\((\.btn:not\([^{]*?\)),\.ui-pill-out/.exec(css)
  assert.ok(sel, 'the ring selector was not found')
  for (const filled of ['.btn-accent', '.btn-primary', '.btn-inverse', '.btn-ghost']) {
    assert.ok(sel[1].includes(`:not(${filled})`), `${filled} is not excluded from the ring`)
  }
})
