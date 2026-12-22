// Words on the home, plans, help and share surfaces that state a count, a price or
// a list, tied to the module that owns the fact.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { priceLine, pricingSentence } from '../../scripts/site-pricing.mjs'
import { buildLlmsTxt } from '../../scripts/llms-txt.mjs'
import { resolvePlanLadder, formatMoney } from '../../src/config/planLadder.js'
import { THEME_FACTS, numberWord } from '../../src/config/planFacts.js'
import { freeEditionKitNames } from '../../src/config/exportThemePicker.js'
import { DOCUMENTED_SHORTCUTS, SEARCH_CHORD } from '../../src/config/shortcuts.js'
import { PAGE_DESCRIPTIONS } from '../../src/data/routeMetaGated.js'
import { TOOL_ENTRIES } from '../../src/data/toolIndex.js'

const read = (file) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')

test('the quoted price is what each cadence charges', () => {
  const want = resolvePlanLadder().filter((p) => p.checkoutPlan)
    .map((p) => `${formatMoney(p.total, p.currency, { qualify: true })} a ${p.months === 12 ? 'year' : 'month'}`)
  assert.equal(priceLine(), want.join(', or '))
  assert.ok(pricingSentence().includes(`Pro is ${priceLine()},`))
  assert.ok(buildLlmsTxt().includes(`- Pro, ${priceLine()}: `))
})

test('the kit counts and names follow the kit list', () => {
  assert.ok(PAGE_DESCRIPTIONS['/plans'].includes(`Pro adds ${numberWord(THEME_FACTS.proCount)} more kits`))
  assert.ok(PAGE_DESCRIPTIONS['/checkout'].includes(`all ${THEME_FACTS.countWord} kits`))
  for (const route of ['/plans', '/checkout']) assert.doesNotMatch(PAGE_DESCRIPTIONS[route], /watermark/i, route)
  assert.ok(buildLlmsTxt().includes(`adds the other ${numberWord(THEME_FACTS.proCount)} kits`))
  // The tagline and the cover caption print the derived words, not typed ones.
  for (const file of ['src/pages/Pricing.jsx', 'src/components/home/HomePlans.jsx']) {
    assert.ok(read(file).includes('Full access and all {THEME_FACTS.countWord} kits.'), file)
  }
  assert.ok(read('src/components/plans/PlanParts.jsx').includes('{freeEditionKitNames()} is free; Pro adds {THEME_FACTS.proNames}.'))
  assert.ok(freeEditionKitNames() && !THEME_FACTS.proNames.includes(freeEditionKitNames()))
})

test('the help page takes its saved-project count from the limit, and lists the header chord', () => {
  assert.ok(read('src/pages/InfoCentre.jsx').includes('and {FREE_SAVE_LIMITS.projects} saved projects.'))
  assert.ok(DOCUMENTED_SHORTCUTS.some((row) => row.keys.includes(SEARCH_CHORD)))
  assert.ok(read('src/components/PillNav.jsx').includes("(e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)"))
})

test('a gradient description names every gradient type the tool list names', () => {
  const tool = TOOL_ENTRIES.find((t) => /mesh gradients/.test(t.description))
  assert.ok(tool, 'the tool list no longer names mesh')
  for (const text of [tool.description, PAGE_DESCRIPTIONS['/create/gradient']]) {
    for (const type of ['linear', 'radial', 'conic', 'mesh']) assert.match(text.toLowerCase(), new RegExp(type), text)
  }
})
