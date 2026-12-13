// The contrast pairs file: CSV and JSON from one pair list, ratios from the books' own function.
import test from 'node:test'
import assert from 'node:assert/strict'
import { contrastPairs, buildContrastPairsCsv, buildContrastPairsJson, wcagFlags } from '../../src/utils/contrastPairs.js'
import { semanticPairs } from '../../src/utils/semanticRoleModel.js'
import { pairTally } from '../../src/utils/exportTemplates/shared.js'
import { contrast } from '../../src/utils/styleGuideExport.js'

const design = (colors) => ({ palette: { colors } })
const csvRows = (csv) => csv.trim().split('\n').slice(1).map((l) => l.split(','))
// Columns 0-8 are the pair; 9-11 are mode, role and pair, empty on a palette row and filled on a semantic one.
const paletteRows = (rows) => rows.filter((r) => r[9] === '')
const semanticRows = (rows) => rows.filter((r) => r[9] !== '')
const SEMANTIC_ROWS = 40 // 4 roles x 5 pairs x light and dark

test('known ratios: black on white is 21.00, #767676 on white 4.54 (AA), #777777 on white 4.48 (fails)', () => {
  const rows = csvRows(buildContrastPairsCsv(design(['#000000', '#767676', '#777777'])))
  const row = (fg, bg) => paletteRows(rows).find((r) => r[1] === fg && r[3] === bg)
  assert.equal(row('#000000', '#ffffff')[4], '21.00')
  assert.deepEqual(row('#000000', '#ffffff').slice(5, 9), ['pass', 'pass', 'pass', 'pass'])
  assert.equal(row('#767676', '#ffffff')[4], '4.54')
  assert.equal(row('#767676', '#ffffff')[5], 'pass')
  assert.equal(row('#767676', '#ffffff')[6], 'fail')
  assert.equal(row('#777777', '#ffffff')[4], '4.48')
  assert.deepEqual(row('#777777', '#ffffff').slice(5, 9), ['fail', 'fail', 'pass', 'fail'])
})

test('WCAG thresholds: 3 large text and UI, 4.5 text, 7 enhanced', () => {
  assert.deepEqual(wcagFlags(2.99), { aa_text: false, aaa_text: false, aa_large_ui: false, aaa_large_text: false })
  assert.deepEqual(wcagFlags(3), { aa_text: false, aaa_text: false, aa_large_ui: true, aaa_large_text: false })
  assert.deepEqual(wcagFlags(4.5), { aa_text: true, aaa_text: false, aa_large_ui: true, aaa_large_text: true })
  assert.deepEqual(wcagFlags(7), { aa_text: true, aaa_text: true, aa_large_ui: true, aaa_large_text: true })
})

test('rows: every colour on every other colour plus white and black; no colour on itself', () => {
  const colors = ['#1f4b8e', '#2e7bb8', '#f4f1ea', '#222222']
  const n = colors.length
  const all = csvRows(buildContrastPairsCsv(design(colors)))
  const rows = paletteRows(all)
  assert.equal(rows.length, n * (n - 1) + 2 * n)
  assert.equal(all.length, rows.length + SEMANTIC_ROWS, 'the semantic rows come on top of the palette rows')
  assert.ok(rows.every((r) => r[1] !== r[3]))
  assert.ok(all.every((r) => /^\d+\.\d\d$/.test(r[4])), 'two decimals on every ratio')
})

test('the header ends in mode, role and pair', () => {
  const header = buildContrastPairsCsv(design(['#1f4b8e'])).split('\n')[0].split(',')
  assert.deepEqual(header.slice(-3), ['mode', 'role', 'pair'])
  assert.equal(header.length, 12)
})

test('semantic rows: 20 in light then 20 in dark, four roles of five pairs, after every palette row', () => {
  const all = csvRows(buildContrastPairsCsv(design(['#1f4b8e', '#f4f1ea'])))
  const sem = semanticRows(all)
  assert.equal(sem.length, SEMANTIC_ROWS)
  assert.deepEqual(all.slice(-SEMANTIC_ROWS), sem, 'the semantic rows are the last 40')
  assert.deepEqual(sem.slice(0, 20).map((r) => r[9]), Array(20).fill('light'))
  assert.deepEqual(sem.slice(20).map((r) => r[9]), Array(20).fill('dark'))
  assert.deepEqual([...new Set(sem.map((r) => r[10]))], ['success', 'warning', 'error', 'info'])
  assert.deepEqual([...new Set(sem.map((r) => r[11]))].sort(), ['focus-ring', 'icon-page', 'label-fill', 'text-page', 'text-wash'])
  assert.deepEqual(sem.slice(0, 5).map((r) => r[11]).sort(), ['focus-ring', 'icon-page', 'label-fill', 'text-page', 'text-wash'])
  // The names of the sides are the state tokens, and the page is --card.
  const textPage = sem.find((r) => r[10] === 'success' && r[11] === 'text-page')
  assert.deepEqual([textPage[0], textPage[2]], ['--color-success-text', '--card'])
  const label = sem.find((r) => r[10] === 'error' && r[11] === 'label-fill')
  assert.deepEqual([label[0], label[2]], ['--color-error-on', '--color-error'])
})

test('a semantic ratio is cut down to two decimals, never rounded up into a pass', () => {
  const d = design(['#1f4b8e', '#f4f1ea'])
  const sem = contrastPairs(d).filter((p) => p.mode)
  const exact = ['light', 'dark'].flatMap((mode) => semanticPairs(d, mode).flatMap((r) => r.pairs))
  assert.equal(sem.length, exact.length)
  sem.forEach((p, i) => {
    assert.ok(p.ratio <= exact[i].ratio, `${p.mode} ${p.role} ${p.pair}: ${p.ratio} is above the measured ${exact[i].ratio}`)
    assert.ok(exact[i].ratio - p.ratio < 0.01, `${p.mode} ${p.role} ${p.pair}: cut by more than a hundredth`)
    assert.equal(p.aa_text, exact[i].ratio >= 4.5 && p.ratio >= 4.5, 'AA text agrees with the measured ratio')
  })
  // The measured ratios do carry a third decimal somewhere here, or this test proves nothing about truncation.
  assert.ok(exact.some((p) => Math.abs(p.ratio * 100 - Math.round(p.ratio * 100)) > 1e-6), 'no semantic ratio needs cutting')
})

test('agrees with the book: the same ratios, and the same count of passing pairs', () => {
  const colors = ['#1F4B8E', '#2E7BB8', '#F4F1EA', '#222222']
  const pairs = contrastPairs(design(colors)).filter((p) => !p.mode)
  for (const p of pairs) assert.equal(p.ratio, contrast(p.foreground.hex.toUpperCase(), p.background.hex.toUpperCase()))
  const tally = pairTally(colors, ['#FFFFFF', '#000000'], contrast)
  const onExtras = pairs.filter((p) => ['white', 'black'].includes(p.background.name))
  const inPalette = pairs.filter((p) => !['white', 'black'].includes(p.background.name))
  assert.equal(inPalette.filter((p) => p.aa_text).length / 2 + onExtras.filter((p) => p.aa_text).length, tally.pass)
  assert.equal(inPalette.length / 2 + onExtras.length, tally.total)
})

test('the JSON carries the same pairs and flags as the CSV', () => {
  const d = design(['#1f4b8e', '#f4f1ea'])
  const doc = JSON.parse(buildContrastPairsJson(d, { projectName: 'Lumen' }))
  const rows = csvRows(buildContrastPairsCsv(d))
  assert.equal(doc.pairs.length, rows.length)
  doc.pairs.forEach((p, i) => {
    assert.equal(p.foreground.hex, rows[i][1])
    assert.equal(p.ratio.toFixed(2), rows[i][4])
    assert.equal(p.aa_text ? 'pass' : 'fail', rows[i][5])
    // A semantic pair names its mode, role and pair, as the CSV columns do; a palette pair has none of the three.
    assert.deepEqual([p.mode ?? '', p.role ?? '', p.pair ?? ''], [rows[i][9], rows[i][10], rows[i][11]])
  })
  assert.equal(doc.pairs.filter((p) => p.mode).length, SEMANTIC_ROWS)
  assert.ok(!('mode' in doc.pairs[0]), 'a palette pair carries no mode key')
  assert.equal(doc.description, 'Lumen: contrast pairs. aa_text is 4.5:1, aaa_text 7:1, aa_large_ui 3:1 (large text and UI components), aaa_large_text 4.5:1. Pairs with a mode are the semantic roles in light and dark.')
})

test('an empty design gives no palette pairs, only the 40 semantic rows, and not an error', () => {
  const rows = csvRows(buildContrastPairsCsv(undefined))
  assert.equal(paletteRows(rows).length, 0)
  assert.equal(semanticRows(rows).length, SEMANTIC_ROWS)
  assert.equal(buildContrastPairsCsv(undefined).trim().split('\n').length, 1 + SEMANTIC_ROWS)
})
