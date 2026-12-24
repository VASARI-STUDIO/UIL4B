// The Semantic Colour preview's legend chips and footer flag: every number is worked out from the
// role maths, printed floored to one decimal, and moves when the user's roles move. Also guards the
// retired scene copy: no invented brand is left anywhere in src/.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { semanticPairs, stateTokens, rr } from '../../src/utils/semanticRoleModel.js'
import { roleLegend, roleFlag } from '../../src/components/tool-previews/semantic/frame.js'

const states = (baseStep, extra = {}) => ({ states: { success: 1, warning: 0, error: 0, info: 0, infoHue: 'blue', baseStep, ...extra } })
const chips = (design, mode) => roleLegend(semanticPairs(design, mode), stateTokens(design, mode), (r) => r)

test('changing the base step changes the legend chip ratios and the flag', () => {
  const a = chips(states('500'), 'light')
  const b = chips(states('600'), 'light')
  assert.equal(a.length, 4)
  assert.notDeepEqual(a.map((c) => c.ratio), b.map((c) => c.ratio))
  assert.notDeepEqual(a.map((c) => c.swatch), b.map((c) => c.swatch))
  for (const c of a) assert.match(c.ratio, /^(× )?text \d+\.\d:1$/)
})

test('a chip prints the text-on-page ratio, floored, with × when it is under its threshold', () => {
  const m = semanticPairs(states('500'), 'dark')[2]
  assert.equal(roleLegend([m], stateTokens(states('500'), 'dark'), () => '#B3261E')[0].ratio, (() => { const p = m.pairs.filter((x) => x.id.startsWith('text-')).sort((a, b) => a.ratio - b.ratio)[0]; return `${p.ratio < p.needs ? '× ' : ''}text ${rr(p.ratio)}` })())
})

test('the floor holds: 4.46 reads 4.4, never 4.5, in a flag', () => {
  assert.equal(rr(4.46), '4.4:1')
  const m = { role: 'warning', label: 'Warning', measurable: true, failing: 1, pairs: [{ id: 'text-wash', label: 'Text on wash', ratio: 4.46, needs: 4.5, result: 'fail' }] }
  const f = roleFlag([m], 'light')
  assert.equal(f.tone, 'error')
  assert.match(f.text, /Warning text on wash is 4\.4:1, needs 4\.5:1/)
})

test('the flag says all pass, and names a role that could not be measured', () => {
  const pass = { role: 'success', label: 'Success', measurable: true, failing: 0, pairs: [{ ratio: 7, needs: 4.5, result: 'pass' }] }
  assert.deepEqual(roleFlag([pass], 'dark'), { tone: 'ok', text: 'Easy to read in dark' })
  const lost = { role: 'info', label: 'Information', measurable: false, failing: 0, pairs: [] }
  assert.match(roleFlag([pass, lost], 'light').text, /Information couldn't be measured/)
})

test('the retired scene names are gone from src/', () => {
  const bad = /Northcote Coffee Roasters|Rostra|Tidewell|Bread & Salt/
  const hits = []
  const walk = (dir) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n)
      if (statSync(p).isDirectory()) walk(p)
      else if (/\.(jsx?|css|json)$/.test(n) && bad.test(readFileSync(p, 'utf8'))) hits.push(p)
    }
  }
  walk(new URL('../../src', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
  assert.deepEqual(hits, [])
})

test('a preset is named by its colour in the picker, never by a company', async () => {
  const { presetColourName, pickerPresets } = await import('../../src/components/semantic/config.js')
  for (const role of ['success', 'warning', 'error', 'info']) {
    for (const hue of ['blue', 'purple']) {
      const unique = new Map(pickerPresets(role, hue).map((p) => [p.shades[5].toLowerCase(), p.name]).reverse())
      const names = [...unique.values()].map((n) => presetColourName(role, hue, n))
      assert.deepEqual(names.filter((n) => /Apple|Material|Tailwind/.test(n)), [], `${role} ${hue}`)
      assert.equal(new Set(names).size, names.length, `${role} ${hue} has two presets with one name`)
    }
  }
})
