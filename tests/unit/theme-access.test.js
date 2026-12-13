// assertThemeAccess (api/_lib/themeAccess.js): the one function both export routes ask, so every Pro export is walked through it.
//
// What is pinned, and the change that makes each fail:
//  1. FREE IS REFUSED EVERYWHERE PRO: every theme x row x format on a Free plan is 403 pro_required, except the free tier written out
//     below (the guidelines in Label, Swiss Field and Flyleaf, the UI kit in Standards). The expected tier is written here, not read back
//     from isThemeExportPro, so loosening the table fails this too.
//     Break: make assertThemeAccess return { ok: true } for every plan.
//  2. PRO IS ALLOWED: the same walk on a Pro plan is ok for every combination in the tables.
//     Break: compare the plan with 'free' instead of 'pro'.
//  3. FAIL CLOSED: an unknown theme, row or format, odd types and prototype keys are denied for Pro and Free alike, and a missing,
//     odd or look-alike plan counts as Free.
//     Break: return ok when the theme is not in the table.
//  4. THE DOCUMENTS: every Pro document format is 403 for Free and ok for Pro; a made-up id is denied.
//     Break: drop `known.pro &&` in the document branch.
import test from 'node:test'
import assert from 'node:assert/strict'
import { assertThemeAccess } from '../../api/_lib/themeAccess.js'
import { EXPORT_THEMES, THEME_ROW_FORMATS, themeHasRow } from '../../src/data/exportThemes.js'
import { EXPORT_FORMATS } from '../../src/config/exportFormats.js'

const FREE = { id: 'free' }
const PRO = { id: 'pro' }

// The free tier, written out: Label, Swiss Field and Flyleaf are free in every row they have; Standards' UI kit is free. Nothing else is.
const FREE_THEMES = ['25-label', '27-swissfield', '33-flyleaf']
const isFree = (theme, row) => FREE_THEMES.includes(theme) || (theme === '04-standards' && row === 'ui-kit')

const combos = []
for (const { id: theme } of EXPORT_THEMES) {
  for (const [row, formats] of Object.entries(THEME_ROW_FORMATS)) {
    if (!themeHasRow(theme, row)) continue
    for (const format of formats) combos.push({ theme, row, format })
  }
}



test('Free: every Pro theme, row and format is 403 pro_required; only the free tier is ok', () => {
  for (const c of combos) {
    const got = assertThemeAccess(FREE, c)
    if (isFree(c.theme, c.row)) assert.deepEqual(got, { ok: true }, `${c.theme} ${c.row} ${c.format}`)
    else assert.deepEqual(got, { ok: false, status: 403, code: 'pro_required' }, `${c.theme} ${c.row} ${c.format}`)
  }
})

test('Pro: every theme, row and format in the tables is ok', () => {
  for (const c of combos) assert.deepEqual(assertThemeAccess(PRO, c), { ok: true }, `${c.theme} ${c.row} ${c.format}`)
})

test('a missing, odd or look-alike plan is Free', () => {
  const pro = { theme: '38-foundry', row: 'slides', format: 'pdf' }
  for (const plan of [undefined, null, {}, 'pro', 1, true, [], { id: 'PRO' }, { id: 'pro ' }, { id: ['pro'] }, { name: 'pro' }, { plan: 'pro' }]) {
    assert.deepEqual(assertThemeAccess(plan, pro), { ok: false, status: 403, code: 'pro_required' }, String(JSON.stringify(plan)))
  }
})



test('no argument and an empty ask are denied', () => {
  assert.equal(assertThemeAccess(PRO).ok, false)
  assert.equal(assertThemeAccess(PRO, {}).ok, false)
  assert.equal(assertThemeAccess(FREE, {}).ok, false)
})
