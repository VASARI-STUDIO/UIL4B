// src/data/semanticPresets.js holds the semantic ramps the token export
// resolves. The Semantic Colour tool (src/components/semantic) resolves the same saved
// selections, so every ramp here must be one the tool offers, in the same
// order within its role — otherwise an exported file would carry colours the
// tool never showed.
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { read, stripComments, assertStripperWorks } from './helpers/source-text.js'
import {
  STATE_PRESETS, INFO_PURPLE, SEMANTIC_ROLES, resolveStateShades, readSemanticStates, semanticShades,
} from '../../src/data/semanticPresets.js'

const CONFIG = 'src/components/semantic/config.js'
const SEMANTIC_DIR = 'src/components/semantic'

test('the stripper works, so the source read below can be trusted', () => {
  assertStripperWorks(assert)
})

test('every ramp the Semantic Colour tool offers is one of these, with no copy of its own', () => {
  // The page used to carry its own ramp literals, so this test matched them against
  // the shared module. The page now reads the shared lists, so what must hold is that
  // nothing under components/semantic holds a second copy that could drift.
  const config = stripComments(read(CONFIG))
  assert.match(config, /import \{[^}]*\bSTATE_PRESETS\b[^}]*\} from '\.\.\/\.\.\/data\/semanticPresets(\.js)?'/, 'config.js does not take STATE_PRESETS from the shared module')
  assert.match(config, /import \{[^}]*\bINFO_PURPLE\b[^}]*\} from '\.\.\/\.\.\/data\/semanticPresets(\.js)?'/, 'config.js does not take INFO_PURPLE from the shared module')
  assert.match(config, /state === 'info' && infoHue === 'purple' \? INFO_PURPLE : STATE_PRESETS\[state\]/, 'presetsFor no longer returns the shared lists')
  for (const file of fs.readdirSync(SEMANTIC_DIR, { recursive: true })) {
    if (!/.jsx?$/.test(file)) continue
    const src = stripComments(read(path.join('src/components/semantic', file)))
    assert.doesNotMatch(src, /shades:\s*\[/, `${file} holds its own ramp literal`)
  }
  // The lists the page offers are the ones that resolve: a preset's own ramp comes back.
  const lists = [...SEMANTIC_ROLES.map((r) => STATE_PRESETS[r]), INFO_PURPLE]
  for (const list of lists) assert.ok(list.length >= 6, 'a preset list lost entries')
  for (const r of SEMANTIC_ROLES) {
    STATE_PRESETS[r].forEach((p, i) => assert.deepEqual(resolveStateShades(r, i), p.shades, `${r} preset ${i}`))
  }
})

test('four roles, ten steps each; pending is not one of them', () => {
  assert.deepEqual([...SEMANTIC_ROLES], ['success', 'warning', 'error', 'info'])
  const all = semanticShades({ pending: 2 })
  assert.deepEqual(Object.keys(all), ['success', 'warning', 'error', 'info'])
  for (const r of SEMANTIC_ROLES) assert.equal(all[r].length, 10)
})

test('selections resolve: preset index, custom hue, purple Information, fallbacks', () => {
  assert.deepEqual(resolveStateShades('success', 2), STATE_PRESETS.success[2].shades)
  assert.deepEqual(resolveStateShades('info', 1, 'purple'), INFO_PURPLE[1].shades)
  assert.deepEqual(resolveStateShades('info', 1), STATE_PRESETS.info[1].shades)
  assert.deepEqual(resolveStateShades('warning', 99), STATE_PRESETS.warning[0].shades)
  assert.deepEqual(resolveStateShades('error', 'x'), STATE_PRESETS.error[0].shades)
  const custom = resolveStateShades('success', { custom: 150 })
  assert.equal(custom.length, 10)
  assert.ok(custom.every((h) => /^#[0-9a-f]{6}$/i.test(h)))
  assert.deepEqual(readSemanticStates({ info: 3, infoHue: 'purple', pending: 1 }),
    { roles: { success: 1, warning: 0, error: 0, info: 3 }, infoHue: 'purple', baseStep: '500' })
  assert.equal(readSemanticStates({ infoHue: 'green' }).infoHue, 'blue')
})

// The Base step is stored with the roles: it is the step each role exports as
// its plain `--color-<role>` name, so it has to survive a save and a reload.
test('the Base step is read from the saved states, defaults to 500, and ignores anything else', () => {
  assert.equal(readSemanticStates({ baseStep: '600' }).baseStep, '600')
  assert.equal(readSemanticStates({ baseStep: '400' }).baseStep, '400')
  assert.equal(readSemanticStates(undefined).baseStep, '500')
  assert.equal(readSemanticStates({}).baseStep, '500')
  for (const junk of ['700', 600, null, 'x', {}, '']) {
    assert.equal(readSemanticStates({ baseStep: junk }).baseStep, '500', `junk ${JSON.stringify(junk)}`)
  }
})
