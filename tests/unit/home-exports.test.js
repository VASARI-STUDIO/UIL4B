// THE HOMEPAGE EXPORTS SECTION: THEME ROWS, ART, COPY AND DERIVED COUNTS.
//
// Card 2 reads the shared export-theme data.
//
// The counts and the prices are never typed in this section; they come from the
// config. The source checks below read the section's files with their comments
// stripped, so a comment that names a count is not mistaken for code.
import test from 'node:test'
import assert from 'node:assert/strict'
import { assertStripperWorks, read, stripComments } from './helpers/source-text.js'
import { exportCopy, exportRows, projectsLimit } from '../../src/components/home/homeExportsData.js'
import { PROJECTS, artCaption } from '../../src/components/home/homeExportsKit.js'
import { EXPORT_THEME_EXPORTS } from '../../src/config/exportFormats.js'
import { THEME_FACTS, numberWord } from '../../src/config/planFacts.js'
import { FREE_SAVE_LIMITS } from '../../src/config/plans.js'
import { EXPORT_TYPES } from '../../src/config/dialogExport.js'
import { } from '../../src/config/exportThemePicker.js'

const FILES = {
  jsx: 'src/components/home/HomeExports.jsx',
  data: 'src/components/home/homeExportsData.js',
  kit: 'src/components/home/homeExportsKit.js',
}
const RAW = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, read(p)]))
const CODE = Object.fromEntries(Object.entries(RAW).map(([k, s]) => [k, stripComments(s)]))

const MARK = 'ships with the export themes'

test('the stripper still works, so the source reads below can be trusted', () => {
  assertStripperWorks(assert)
})

// ── Card 2's rows ───────────────────────────────────────────────────────────







// ── Card 2's art ────────────────────────────────────────────────────────────

// The pictures are listed in HomeExports.jsx as { key, art, image }.
const OBJECTS = [...CODE.jsx.matchAll(/key: '(\w+)', art: '([\w-]+)', image: '([\w-]+)'/g)]
  .map(([, key, art, image]) => ({ key, art, image }))

// The guidelines row brings forward the paged kit book (KitBook), not a picture in this list.
const BOOK_ROW = 'brand-guidelines'

test('the art list was read from the component (three pictures, the guidelines row is the kit book)', () => {
  assert.deepEqual(OBJECTS.map((o) => o.key), ['kt', 'bk', 'ui'])
  assert.match(CODE.jsx, /<KitBook\b/, 'the guidelines row has no picture and no kit book')
})



test('the caption names the Presentation theme and sample brand', () => {
  assert.match(artCaption(), /Presentation theme/)
  assert.match(artCaption(), /sample brand/, 'the caption lost its sample-brand label')
})

// ── Card 2's copy and the footnote ──────────────────────────────────────────

test('with the themes live the copy counts the export dialog\'s own groups and tabs, not the three themed documents', () => {
  const { body } = exportCopy()
  const tabs = EXPORT_TYPES.flatMap((t) => t.categories)
  assert.ok(body.includes(`leave as ${numberWord(tabs.length)} exports in ${numberWord(EXPORT_TYPES.length)} groups`), body)
  for (const t of EXPORT_TYPES) assert.ok(body.toLowerCase().includes(t.name.toLowerCase()), `the body does not name the ${t.name} group`)
  assert.doesNotMatch(body, /three exports/)
})



// ── Card 3's pill ───────────────────────────────────────────────────────────

test('card 3 counts its projects against the real Free limit', () => {
  const limit = FREE_SAVE_LIMITS.projects
  assert.equal(projectsLimit(PROJECTS.length).pill, `${PROJECTS.length} of ${limit}`)
  assert.equal(projectsLimit(limit).full, true)
  assert.equal(projectsLimit(limit - 1).full, false)
  assert.equal(projectsLimit(limit).note, `${numberWord(limit).replace(/^./, (c) => c.toUpperCase())} projects on Free, unlimited on Pro.`)
  assert.ok(PROJECTS.length <= limit, 'the card shows more projects than a Free account can hold')
})

// ── The export-themes comment ───────────────────────────────────────────────

// True when the marker is on one of the `span` lines above the line holding `needle`.
function markedAbove(src, needle, span = 6) {
  const lines = src.split('\n')
  const at = lines.findIndex((l) => l.includes(needle))
  assert.ok(at > -1, `"${needle}" is not in the source`)
  return lines.slice(Math.max(0, at - span), at).some((l) => l.includes(MARK))
}

test('every line that depends on the export themes carries the marker comment', () => {
  const sites = [
    ['data', 'export function exportRows('],
    ['data', 'export function exportCopy('],
    ['kit', 'export function artCaption('],
    ['jsx', 'const OBJECTS = ['],
    ['jsx', '<p>{copy.body}</p>'],
    ['jsx', '<p className="hx-note">{copy.note}</p>'],
    ['jsx', '<p className="hx-cap">{artCaption()}</p>'],
  ]
  for (const [file, needle] of sites) {
    assert.ok(markedAbove(RAW[file], needle), `${FILES[file]}: "${needle}" lost its "${MARK}" comment`)
  }
})

test('the marker check can fail: the same lines without the comment are caught', () => {
  const bare = RAW.jsx.split('\n').filter((l) => !l.includes(MARK)).join('\n')
  assert.equal(markedAbove(bare, '<p>{copy.body}</p>'), false)
})

test('the component reads card 2 from the shared theme data', () => {
  assert.match(CODE.jsx, /exportRows\(\)/)
  assert.match(CODE.jsx, /exportCopy\(\)/)
  assert.match(CODE.jsx, /artCaption\(\)/)
})

// ── No typed count or price ─────────────────────────────────────────────────

// A count word or digit next to the thing it counts, or a price.
const TYPED_COUNT = /(?<![\d.])\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[ \t]+(?:themes?|exports?|projects?|pages?|tools?|icons?)\b/i
const TYPED_PRICE = /[$£€]\s?\d|\b\d+(?:\.\d+)?\s?(?:USD|AUD)\b|\/\s?(?:month|year)\b/i

test('the count and price detectors can fail', () => {
  assert.match('Choose from ten themes', TYPED_COUNT)
  assert.match('3 projects on Free', TYPED_COUNT)
  assert.match('Pro is $9 a month', TYPED_PRICE)
  assert.doesNotMatch('Choose from themes', TYPED_COUNT)
})

test('no count or price is typed in the section: the strings carry none', () => {
  for (const [file, src] of Object.entries(CODE)) {
    assert.doesNotMatch(src, TYPED_COUNT, `${FILES[file]} types a count`)
    assert.doesNotMatch(src, TYPED_PRICE, `${FILES[file]} types a price`)
  }
})



test('the homepage export row names the files the four kits produce', () => {
  const rows = exportRows()
  assert.deepEqual(rows.map(r => r.id), ['brand-guidelines'])
  assert.match(rows[0].sub, /PDF, PNG pages or a website/)
  assert.equal(rows[0].tag, 'Free in Toolbook')
})
