// One tool count. /tools, /plans, the landing, /learn/help and the dashboard all say how many
// tools there are; planFacts.js TOOL_COUNT is the only place that is worked out.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { TOOL_COUNT } from '../../src/config/planFacts.js'
import { toolGroups } from '../../src/data/toolGroups.js'
import { LIVE_TOOLS as HELP_LIVE_TOOLS } from '../../src/data/helpStart.js'
import { liveToolCount } from '../../src/components/userhome/workspace.js'
import { TOOL_COUNT as LANDING_COUNT } from '../../src/components/spectrum/spectrumFacts.js'

const read = (p) => fs.readFileSync(path.join(process.cwd(), p), 'utf8')

test('the count is the number of tools /tools lists (beta included, hidden left out)', () => {
  // /tools renders toolGroups({ betaGroup: true }). Mutation: filter out beta again and this reads 13.
  const listed = toolGroups({ betaGroup: true }).flatMap((g) => g.tools)
  assert.equal(TOOL_COUNT, listed.length)
  assert.equal(TOOL_COUNT, 14)
  assert.ok(!listed.some((t) => t.id === 'brand-starter'), 'a hidden tool is counted')
})

test('every other count agrees with it', () => {
  assert.equal(LANDING_COUNT, TOOL_COUNT)
  assert.equal(liveToolCount(), TOOL_COUNT)
  assert.equal(HELP_LIVE_TOOLS.length, TOOL_COUNT, '/learn/help counts differently')
})

test('no other file keeps its own live-and-not-beta filter', () => {
  for (const f of [
    'src/components/spectrum/spectrumFacts.js', 'src/components/userhome/workspace.js',
    'src/components/HelpJobDemos.jsx', 'src/components/SystemProofs.jsx', 'src/data/helpStart.js',
  ]) {
    const src = read(f).replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ')
    assert.ok(!/!t\.beta/.test(src), `${f} filters beta tools out of its own count`)
  }
})
