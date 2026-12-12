// The use-first gradient page's stop actions: the colour field in the Colour group sets
// the selected stop, the Tints button opens that stop's tint ramp, and the ramp's rows
// apply for Pro accounts and raise the Pro prompt for free ones.
//
// The rendered behaviour (the menu position, focus return) needs a browser, so these read
// the sources and the ramp the menu offers.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { tintRampForHex } from '../../src/utils/tintRamp.js'

const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8').replace(/\r\n/g, '\n')

test('the colour swatch in the Colour group opens the shared picker and sets the selected stop through setColour', () => {
  const src = read('src/components/gradient/Panel.jsx')
  assert.match(src, /import ColorPickerPop from '\.\.\/ColorPickerPop'/)
  assert.match(src, /<ColorPickerPop portal value=\{it\.c\.toLowerCase\(\)\} ariaLabel="Pick a colour"[^>]*onChange=\{\(hex\) => actions\.setColour\(it\.id, hex\.toUpperCase\(\)\)\}/)
})

test('the Tints button opens the menu for the selected stop, says whether it is open, and carries its Pro tag for a free account', () => {
  const src = read('src/components/gradient/Panel.jsx')
  assert.match(src, /<button[^>]*aria-haspopup="menu" aria-expanded=\{tintOpen === it\.id\} onClick=\{\(e\) => onTints\(e, it\)\}>\s*Tints\{!isPro && <span className="gu-pro">Pro<\/span>\}/)
})

test('the page opens the tint menu anchored on that button, and a tint goes through setColour', () => {
  const page = read('src/pages/GradientUseFirst.jsx')
  assert.match(page, /anchor: e\.currentTarget/)
  assert.match(page, /<StopTintMenu[\s\S]*?anchor=\{tint\.anchor\}[\s\S]*?returnTo=\{tint\.anchor\}/)
  assert.match(page, /onApply=\{\(hex, label\) => \{\s*setTint\(null\)[\s\S]*?if \(trying\) \{ tryTint\(tint, hex, label\); return \}\s*actions\.setColour\(tint\.id, hex\)/)
})

test('a right-button press on a handle is not the start of a drag', () => {
  const rail = read('src/components/gradient/Rail.jsx')
  assert.match(rail, /if \(e\.button > 0\) return/)
})

test('a free account tries a tint: it shows, the stop returns, then the tints prompt opens', () => {
  const page = read('src/pages/GradientUseFirst.jsx')
  // The menu shows the real ramp to every account; a Free press is a try, never a dead end.
  assert.match(page, /<StopTintMenu[\s\S]*?\sisPro\s+focusFirst/)
  assert.match(page, /const trying = !isPro && !!onPro/)
  const fn = page.slice(page.indexOf('const tryTint = '), page.indexOf('const watchBaseRoll'))
  assert.match(fn, /actions\.setColour\(target\.id, hex, `tint:/)
  assert.match(fn, /putBack\(u, before, at\)/)
  assert.match(fn, /promptSoon\('tints', \{ state: tinted, use: u, label \}\)/)
  assert.match(page, /tints: \{\s*gate: 'gradient-stop-tints',/)
})

test('the menu offers eleven tints, light to dark, each a valid six-digit hex', () => {
  const ramp = tintRampForHex('#7C3AED', 11)
  assert.equal(ramp.length, 11)
  assert.deepEqual(ramp.map((t) => t.label), ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'])
  for (const t of ramp) assert.match(t.hex, /^#[0-9a-f]{6}$/i, t.label)
  assert.ok(ramp[0].L > ramp[10].L, 'the ramp should run from light to dark')
})

test('the page stylesheet does not use transition: all', () => {
  assert.doesNotMatch(read('src/styles/pages/gradient-use.css'), /transition:\s*all/)
})
