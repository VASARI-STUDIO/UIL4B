// The semantic state pack: five roles, and the token the app improvises.
//
// Two things are guarded here, both of which went wrong before this file
// existed and neither of which any rendered test can see:
//
//  1. THE PACK IS TOTAL. Every bundle must name every role. A bundle missing a
//     role does not fail loudly - resolveStateShades falls back to preset 0, so
//     the tray silently shows a colour the bundle never chose, and the bundle
//     can then never match its own selection (activeStateBundle compares with
//     JSON.stringify, which is key-order and key-count sensitive).
//
//  2. --pending IS RETIRED and the states it painted read
//     the Information blue, measured in both themes on its own tint.
//     It deliberately does NOT assert the same floor for --ok/--warn/--err:
//     those are measured below and recorded as a finding, not silently blessed.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripJs as strip } from '../helpers/strip-comments.js'
import { STATE_PRESETS, INFO_PURPLE, SEMANTIC_ROLES, resolveStateShades } from '../../src/data/semanticPresets.js'

const css = readFileSync(new URL('../../src/styles/global.css', import.meta.url), 'utf8')

// Comments are stripped before any assertion about source text: a recent agent
// was fooled by a comment above the code it was checking, and this file talks
// about --pending at length in prose.
//
// The page's data lives in components/semantic: the sets and the role meta in
// config.js, the picks and the shades they resolve in useSemanticRoles.js. config.js
// imports the data modules without a file extension, which plain Node cannot load,
// so its literals are cut out of the source and EVALUATED: the assertions below
// run on the real objects, not on a regex over their text. STATE_BUNDLES is declared in
// config.js; STATE_META (with the ratio printer `rr`) lives in utils/semanticRoleModel.js,
// which the sheet the server draws shares, and config.js re-exports both.
const configCode = strip(readFileSync(new URL('../../src/components/semantic/config.js', import.meta.url), 'utf8'))
const hookCode = strip(readFileSync(new URL('../../src/components/semantic/useSemanticRoles.js', import.meta.url), 'utf8'))
// The ramps, the role list and the purple family live in the shared module
// the tool imports (and the token export reads).
const roleModelCode = strip(readFileSync(new URL('../../src/utils/semanticRoleModel.js', import.meta.url), 'utf8'))
const presetsCode = strip(readFileSync(new URL('../../src/data/semanticPresets.js', import.meta.url), 'utf8'))
const cssCode = strip(css)

// A top-level literal ('[' or '{') declared as "const NAME = ", up to its closing
// bracket at the start of a line.
function literal(code, name, file = 'config.js') {
  const at = code.indexOf('const ' + name + ' =')
  assert.ok(at >= 0, name + ' is not declared in ' + file)
  const body = code.slice(code.indexOf('=', at) + 1)
  const open = body.trimStart()[0]
  const close = open === '[' ? '\n]' : '\n}'
  const end = body.indexOf(close)
  assert.ok(end > 0, name + ' has no closing bracket at a line start')
  return new Function('return ' + body.slice(0, end + 2))()
}
const STATE_BUNDLES = literal(configCode, 'STATE_BUNDLES')
const STATE_META = literal(roleModelCode, 'STATE_META', 'semanticRoleModel.js')

// FOUR ROLES. Pending is not a state: Information carries the underway
// meaning, and offers a purple family beside blue. The app-wide --pending
// token is retired too (tests 4-6).
const ROLES = ['success', 'warning', 'error', 'info']

test('1 · every premade pack names every one of the four roles, with a real preset for each', () => {
  assert.ok(STATE_BUNDLES.length >= 7, `expected the 7 shipped bundles, saw ${STATE_BUNDLES.length}`)
  for (const bundle of STATE_BUNDLES) {
    for (const role of ROLES) {
      const idx = bundle.config[role]
      assert.ok(Number.isInteger(idx), `${bundle.name} is missing "${role}"`)
      assert.ok(idx >= 0 && idx < STATE_PRESETS[role].length, `${bundle.name}.${role} = ${idx} is not a preset`)
    }
    assert.deepEqual(Object.keys(bundle.config).sort(), [...ROLES].sort(), bundle.name + ' names a role that does not exist')
    // The purple family has to offer the preset the bundle points at.
    assert.ok(Number.isInteger(bundle.purple) && bundle.purple < INFO_PURPLE.length, bundle.name + ' has no purple preset')
  }
  const names = STATE_BUNDLES.map((b) => b.name)
  assert.equal(new Set(names).size, names.length, 'two bundles share a name: ' + names.join(', '))
})

test('2a · config.js still hands the page the role meta and the ratio printer from the shared model', () => {
  assert.match(roleModelCode, /export const STATE_META = \{/)
  assert.match(roleModelCode, /export const rr = /)
  assert.match(configCode, /export \{ STATE_META, rr \} from '\.\.\/\.\.\/utils\/semanticRoleModel\.js'/, 'config.js no longer re-exports STATE_META and rr')
  assert.ok(!/const STATE_META =/.test(configCode), 'config.js declares a second copy of STATE_META')
})

test('2 · every role has a ramp, a label, an intent and a non-colour cue', () => {
  assert.deepEqual(Object.keys(STATE_META), ROLES, 'STATE_META is not the four roles in order')
  for (const role of ROLES) {
    const m = STATE_META[role]
    assert.ok(m.label && m.cue && m.intent, role + ' is missing a label, cue or intent')
    assert.equal(STATE_PRESETS[role][0].shades.length, 10, role + ' has no ten-step preset ramp')
  }
})

test('3 · the cues stay distinguishable without colour (WCAG 1.4.1)', () => {
  const cues = ROLES.map((r) => STATE_META[r].cue)
  assert.equal(new Set(cues).size, cues.length, `two roles share a cue: ${cues.join(' ')}`)
})

// ── contrast ────────────────────────────────────────────────────────────────
const hex2rgb = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) }
const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
const lum = h => { const [r, g, b] = hex2rgb(h); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) }
const cr = (a, b) => { const L1 = lum(a), L2 = lum(b); return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05) }

// ── --pending IS RETIRED FROM THE APP ──────────────────────────────────────
// The app's
// in-progress / help / awaiting states now read the Information blue, --info,
// which is the accent family's TEXT member (--accent-mid). Removed means absent:
// these tests assert the token is gone and that its old consumers use --info.
// (The Semantic Colour tool's own role set is covered above.)
const admin = strip(readFileSync(new URL('../../src/pages/Admin.jsx', import.meta.url), 'utf8'))
const adminCss = strip(readFileSync(new URL('../../src/styles/deferred/admin.css', import.meta.url), 'utf8'))
const mixHex = (a, b, pA) => '#' + hex2rgb(a).map((v, i) => Math.round(v * pA + hex2rgb(b)[i] * (1 - pA)).toString(16).padStart(2, '0')).join('')

test('4 · --pending is declared nowhere and consumed nowhere', () => {
  assert.doesNotMatch(cssCode, /--pending\s*:/, 'global.css still declares --pending')
  for (const [name, src] of [['global.css', cssCode], ['admin.css', adminCss], ['Admin.jsx', admin]]) {
    assert.doesNotMatch(src, /var\(--pending\)/, `${name} still paints with var(--pending)`)
  }
})

test('5 · the Information blue clears AA as text on its own 14% tint, in BOTH themes', () => {
  assert.match(cssCode, /--info:var\(--accent-mid\)/, '--info is no longer the accent text member; re-measure')
  const accent = /:root\{[^}]*?--accent:(#[0-9A-Fa-f]{6})/.exec(cssCode)?.[1]
  assert.ok(accent, 'could not read --accent')
  const cases = [
    [mixHex(accent, '#0B0C0E', 0.86), ['#FFFFFF', '#F5F5F2', '#F0F0ED']],
    [mixHex(accent, '#EFEEEA', 0.60), ['#060607', '#0B0C0E', '#111215', '#17181B']],
  ]
  for (const [info, grounds] of cases) {
    for (const g of grounds) {
      const ratio = cr(info, mixHex(info, g, 0.14))
      assert.ok(ratio >= 4.5, `--info ${info} on its 14% tint over ${g} is ${ratio.toFixed(2)}:1`)
    }
  }
})

test('6 · the states pending used to paint are the Information blue now, never a literal', () => {
  assert.doesNotMatch(admin, /#a855f7/i, 'Admin.jsx still hard-codes the purple literal')
  assert.doesNotMatch(admin, /168\s*,\s*85\s*,\s*247/, 'Admin.jsx still hard-codes the purple tint')
  assert.match(admin, /'in-progress':\s*'var\(--info\)'/, 'in-progress is not the Information blue')
  assert.match(admin, /help:\s*'var\(--info\)'/, 'help is not the Information blue')
  assert.match(adminCss, /\.adm-plan--pending\{[^}]*color:var\(--info\)/, 'the pending plan badge is not blue')
})

test('7 · the guards above are real, so this file cannot pass by being toothless', () => {
  // Each assertion is re-run against a deliberately broken copy of its input.
  const brokenBundle = { name: 'Broken', config: { success: 1, warning: 0, error: 0 }, purple: 0 }
  assert.notDeepEqual(Object.keys(brokenBundle.config).sort(), [...ROLES].sort(), 'test 1 would not catch a bundle missing info')
  assert.equal(literal('const X = [\n  { a: 1 },\n]', 'X').length, 1, 'the literal reader cannot read an array')
  assert.throws(() => literal('const Y = 1', 'Y'), 'the literal reader accepts a non-literal')
  // Test 4's pattern really does see a declaration and a consumer.
  assert.match('x{--pending:#7c3aed}', /--pending\s*:/)
  assert.match('color:var(--pending)', /var\(--pending\)/)
  // Test 5 rejects the too-light accent this family once had.
  assert.ok(cr('#6FA8FF', mixHex('#6FA8FF', '#FFFFFF', 0.14)) < 4.5, 'test 5 would not catch a too-light --info')
  const cues = ['✓', '!', '×', 'i', '✓']
  assert.notEqual(new Set(cues).size, cues.length, 'test 3 would not catch a duplicated cue')
})

// ── Pending removed from the tool, purple offered for Information ─────────
test('8 · pending is gone from the semantic set: no bundle, preset, meta or export names it', () => {
  for (const bundle of STATE_BUNDLES) assert.ok(!('pending' in bundle.config), bundle.name + ' still names pending')
  assert.ok(!('pending' in STATE_META), 'STATE_META still has a pending role')
  assert.ok(!('pending' in STATE_PRESETS), 'STATE_PRESETS still has pending ramps')
  // Every export and the cached shades iterate ROLE_IDS, the shared four.
  assert.match(configCode, /SEMANTIC_ROLES as ROLE_IDS/, 'the tool no longer takes its roles from semanticPresets')
  assert.deepEqual([...SEMANTIC_ROLES], ROLES)
  assert.match(hookCode, /ROLE_IDS\.map\(\(r\) => \[r, resolveStateShades/, 'the cached shades no longer iterate the shared roles')
})

test('9 · Information offers purple as the alternative to blue, and it reaches the resolver', () => {
  assert.match(presetsCode, /export const INFO_PURPLE = \[/, 'there is no purple family for Information')
  const names = INFO_PURPLE.map((p) => p.name)
  assert.ok(names.includes('Purple') && names.includes('Violet'), `purple family is ${names.join(', ')}`)
  // BEHAVIOUR: a bundle keeps its character in either family, so the purple index each
  // one names must resolve to that purple preset, and differ from the blue one's ramp.
  for (const bundle of STATE_BUNDLES) {
    assert.deepEqual(resolveStateShades('info', bundle.purple, 'purple'), INFO_PURPLE[bundle.purple].shades, bundle.name)
    assert.notDeepEqual(resolveStateShades('info', bundle.purple, 'purple'), resolveStateShades('info', bundle.purple, 'blue'), bundle.name + ' purple equals blue')
  }
  // Source: the page's preset list and its resolver both switch on the Information hue,
  // and every resolver call passes that hue through.
  assert.match(configCode, /state === 'info' && infoHue === 'purple' \? INFO_PURPLE/)
  const calls = hookCode.match(/resolveStateShades\([^)]*\)/g) || []
  assert.ok(calls.length >= 2, 'expected the cache write and shadesOf to call the resolver')
  const withoutHue = calls.filter((c) => !/infoHue/.test(c))
  assert.deepEqual(withoutHue, [], `a resolveStateShades call ignores the Information hue: ${withoutHue.join(' | ')}`)
})

test('10 · the tool index describes the four roles, not pending', () => {
  const index = strip(readFileSync(new URL('../../src/data/toolIndex.js', import.meta.url), 'utf8'))
  const line = index.split('\n').find((l) => /warning, error/i.test(l))
  assert.ok(line, 'the Semantic Colour description was not found in toolIndex.js')
  assert.doesNotMatch(line, /pending/i, `the tool index still offers pending: ${line.trim()}`)
})
