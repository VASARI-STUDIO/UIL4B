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

test('the colour field in the Colour group sets the selected stop through setColour', () => {
  const src = read('src/components/gradient/Panel.jsx')
  assert.match(src, /type="color"[^>]*aria-label="Pick a colour"[^>]*onChange=\{\(e\) => actions\.setColour\(it\.id, e\.target\.value\)\}/)
})

test('the Tints button opens the menu for the selected stop and carries its Pro tag for a free account', () => {
  const src = read('src/components/gradient/Panel.jsx')
  assert.match(src, /<button[^>]*aria-haspopup="menu" onClick=\{\(e\) => onTints\(e, it\)\}>\s*Tints\{!isPro && <span className="gu-pro">Pro<\/span>\}/)
})

test('the page opens the tint menu anchored on that button, and a tint goes through setColour', () => {
  const page = read('src/pages/GradientUseFirst.jsx')
  assert.match(page, /anchor: e\.currentTarget/)
  assert.match(page, /<StopTintMenu[\s\S]*?anchor=\{tint\.anchor\}[\s\S]*?returnTo=\{tint\.anchor\}/)
  assert.match(page, /onApply=\{\(hex, label\) => \{ actions\.setColour\(tint\.id, hex\)/)
})

test('a right-button press on a handle is not the start of a drag', () => {
  const rail = read('src/components/gradient/Rail.jsx')
  assert.match(rail, /if \(e\.button > 0\) return/)
})

test('the tints menu locks for a free account and gates on press', () => {
  const menu = read('src/components/tool/StopTintMenu.jsx')
  // A free account sees every tint as a locked Pro row; pressing one gates, never applies.
  assert.match(menu, /pro: !isPro,/)
  assert.match(menu, /value: isPro \? t\.hex\.toUpperCase\(\) : LOCKED_HEX,/)
  assert.match(menu, /onSelect: \(\) => \{ if \(isPro\) onApply\(t\.hex\.toUpperCase\(\), t\.label\); else onGate\(\) \}/)
  const page = read('src/pages/GradientUseFirst.jsx')
  assert.match(page, /gate: 'gradient-stop-tints'/)
  assert.match(page, /onGate=\{\(\) => \{ setTint\(null\); onPro\?\.\('tints'\) \}\}/)
  assert.match(page, /isPro=\{isPro\}/)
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
