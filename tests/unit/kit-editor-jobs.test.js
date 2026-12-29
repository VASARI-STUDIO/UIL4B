import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { slotWords } from '../../api/_lib/exportThemes/v2/kitEdits.js'
import { loadEngine, renderKitWhole } from '../../api/_lib/exportThemeRoute.js'
import { KITS } from '../../src/utils/kitEdits/slots.js'
import { jobOfRole } from '../../api/_lib/exportThemes/v2/colourJobs.js'
import { projectToBrand } from '../../api/_lib/exportThemes/brandFromProject.js'
import { v2Theme, V2_THEME_IDS } from '../../api/_lib/exportThemes/v2/index.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { JOB_LABELS, kitJobs, matchFields, nearestShade, readsEasily, turnedDown } from '../../src/utils/kitEdits/kitJobs.js'
import { editFor, fieldsFor, fieldValue, fileLine } from '../../src/utils/kitEdits/editorModel.js'
import { keepsOpenDesign, noteChange, replaceColour } from '../../src/utils/kitEdits/colourChange.js'

const FIVE = ['#2F6F5E', '#F2C14E', '#8FB8A8', '#F4F1EA', '#1D2B27']
const PALETTES = [FIVE.slice(0, 3), FIVE, [...FIVE, '#C2410C', '#1D4ED8', '#7E22CE', '#9F1239']]
const designOf = (colors) => ({ ...structuredClone(DEFAULT_DESIGN), palette: { base: colors[0], colors } })

test('every field label matches the job line the kit page prints, in all four kits, at 3, 5 and 9 colours', async () => {
  for (const colors of PALETTES) {
    const design = designOf(colors), jobs = kitJobs(design)
    for (const id of V2_THEME_IDS) {
      const theme = await v2Theme(id, projectToBrand({ design, projectName: 'Kerbside', date: '2027-01-01', fit: true }), design)
      for (const c of theme.colours) {
        const job = matchFields(jobs, [{ id: 'x', word: c.name, paint: c.hex }]).get('x')
        assert.ok(job, `${id} ${colors.length}: no job for ${c.hex}`)
        assert.equal(jobOfRole(job.job), c.role, `${id} ${colors.length}: ${c.hex} is labelled ${job.label}`)
      }
    }
  }
  assert.deepEqual(kitJobs(designOf(FIVE)).map((j) => j.label), ['Buttons and links', 'Text', 'Panels', 'The page', 'Highlight'])
  assert.equal(JOB_LABELS.label, 'Label')
})

// Every kit and page size: the name a kit draws for each colour field must lead to that very colour, whatever is painted behind it.
const SAME_NAME = ['#2F6F5E', '#F2C14E', '#2A6B52', '#F4F1EA', '#1D2B27'] // the first and third carry one name
test('each colour field is matched to the colour the kit draws it for, in all four kits, or to none', async () => {
  const engine = await loadEngine()
  for (const theme of KITS) {
    const reg = JSON.parse(readFileSync(new URL(`../../src/data/kitSlots/${theme}.json`, import.meta.url), 'utf8'))
    const listed = fieldsFor(theme, reg, '', 'project').colours.map((f) => f.id)
    for (const colors of [...PALETTES, SAME_NAME]) for (const size of ['16x9', 'a4']) {
      const design = designOf(colors), jobs = kitJobs(design), at = `${theme} ${size} ${colors.length}`
      const brand = await v2Theme(theme, projectToBrand({ design, projectName: 'Kerbside', date: '2027-01-01', fit: true }), design)
      const r = await renderKitWhole({ theme, what: 'book', design, projectName: 'Kerbside', size, free: false, plan: { id: 'pro' } }, engine)
      const words = slotWords(r.html, listed)
      const drawn = listed.filter((id) => words[id])
      // painted: the page's own colour behind every name, the worst a page can report
      const page = jobs.find((j) => j.job === 'ground').hex
      const matched = matchFields(jobs, drawn.map((id) => ({ id, word: words[id], paint: page })), colors)
      for (const id of drawn) {
        const truth = brand.colours.filter((c) => c.name === words[id]).map((c) => c.hex)
        const job = matched.get(id)
        assert.equal(truth.length, 1, `${at}: ${words[id]} names one colour`)
        assert.equal(job?.hex, truth[0], `${at}: ${words[id]}`)
      }
      // one name edited: it takes the one colour left over, never another field's
      const edited = matchFields(jobs, drawn.map((id, i) => ({ id, word: i ? words[id] : '', paint: page })), colors)
      if (drawn.length === colors.length) assert.equal(edited.get(drawn[0])?.hex, matched.get(drawn[0])?.hex, `${at}: edited`)
    }
  }
})

test('a field whose name matches nothing never takes a colour another field has', () => {
  const jobs = kitJobs(designOf(FIVE)), page = '#F4F1EA'
  const two = matchFields(jobs, [{ id: 'a', word: '', paint: page }, { id: 'b', word: '', paint: page }, { id: 'c', word: jobs[3].name, paint: page }], FIVE)
  assert.deepEqual([...two.keys()], ['c'])
  // two fields painted alike are not told apart, and a lone one never takes a colour already given out
  assert.equal(matchFields(jobs, [{ id: 'a', word: '', paint: page }, { id: 'b', word: '', paint: page }], FIVE).size, 0)
  assert.deepEqual([...matchFields(jobs, [{ id: 'a', word: '', paint: page }, { id: 'c', word: jobs[3].name, paint: page }], FIVE.slice(0, 4)).keys()], ['c'])
  // the job it had before stands while its name is being redrawn
  assert.equal(matchFields(jobs, [{ id: 'a', word: 'Old name', paint: page, last: 'action' }], FIVE).get('a').hex, FIVE[0])
  // two jobs of one name: the painted colour chooses, and a colour that is neither chooses nothing
  const twins = [{ key: 'action', hex: '#111111', name: 'Same' }, { key: 'panel', hex: '#222222', name: 'Same' }]
  assert.equal(matchFields(twins, [{ id: 'a', word: 'Same', paint: '#222222' }]).get('a').key, 'panel')
  assert.equal(matchFields(twins, [{ id: 'a', word: 'Same', paint: '#FFFFFF' }]).size, 0)
})

test('a picked colour the kit cannot use for the page or the text is known before it is written', () => {
  const design = designOf(FIVE), put = (from, to) => ({ ...design, palette: replaceColour(design.palette, from, to) })
  assert.equal(turnedDown(put('#F4F1EA', '#7C3AED'), 'ground')?.shade, 'light')
  assert.equal(turnedDown(put('#1D2B27', '#F2F2F2'), 'text')?.shade, 'dark')
  assert.equal(turnedDown(put('#F4F1EA', '#E2D4FB'), 'ground'), null)
  assert.equal(turnedDown(put('#2F6F5E', '#FFFFFF'), 'action'), null)
})

test('the nearest shade passes the kit rule, keeps the hue and goes no further', () => {
  for (const [job, at, chosen] of [['ground', 3, '#7C3AED'], ['text', 4, '#A78BFA']]) {
    const design = designOf(FIVE.map((c, i) => (i === at ? chosen : c)))
    assert.equal(turnedDown(design, job).index, at)
    const hex = nearestShade(design, job)
    assert.ok(hex, job)
    const fixed = designOf(design.palette.colors.map((c, i) => (i === at ? hex : c)))
    assert.equal(turnedDown(fixed, job), null)
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
    assert.ok(b > r && r > g, `${hex} kept the hue of ${chosen}`)
  }
  assert.equal(turnedDown(designOf(FIVE), 'ground'), null)
  assert.equal(nearestShade(designOf(FIVE), 'text'), '')
})

test('a field holds the kit word until the person differs from it', () => {
  assert.equal(fieldValue(undefined, '', 'Warm Alabaster', 32), 'Warm Alabaster')
  assert.equal(fieldValue('', '', 'Warm Alabaster', 32), '')
  assert.equal(fieldValue(undefined, 'Sandbar', 'Warm Alabaster', 32), 'Sandbar')
  assert.equal(editFor('Warm Alabaster', 'Warm Alabaster', 32), '')
  assert.equal(editFor('Warm Alabast', 'Warm Alabaster', 32), 'Warm Alabast')
})

test('the file line says what differs', () => {
  assert.equal(fileLine(0, false), 'No changes')
  assert.equal(fileLine(0, true), 'Colours changed')
  assert.equal(fileLine(1, true), '1 changed, with colours')
  assert.equal(fileLine(2, false), '2 changed')
  assert.equal(fileLine(0, false, true), 'Words changed')
})

test('the open design is kept only when it is that project with unsaved colour changes', () => {
  const saved = designOf(FIVE), project = { id: 'kerbside', design: saved }
  const changed = { ...designOf(['#28607A', ...FIVE.slice(1)]), source: { projectId: 'kerbside' } }
  changed.palette.colourChanges = [{ from: FIVE[0], to: '#28607A' }]
  assert.equal(keepsOpenDesign(changed, project), true)
  assert.equal(keepsOpenDesign(changed, { id: 'other', design: saved }), false)
  assert.equal(keepsOpenDesign({ ...saved, source: { projectId: 'kerbside' } }, project), false)
})

test('readability: the kit text or white at 4.5:1 is easy, just under is hard', () => {
  const design = designOf(FIVE)
  assert.equal(readsEasily(design, 'action', '#767676'), true) // white on it is 4.54
  assert.equal(readsEasily(design, 'action', '#777777'), false) // 4.48, and the dark text is lower
  assert.equal(readsEasily(design, 'text', '#767676'), false) // text is read on the page, not against white
  assert.equal(readsEasily(design, 'text', '#1D2B27'), true)
  assert.equal(readsEasily(design, 'ground', '#F4F1EA'), true)
})

test('colour fields come in the order each kit colour page draws them, on both page sizes', async () => {
  const engine = await loadEngine()
  for (const theme of KITS) {
    const reg = JSON.parse(readFileSync(new URL(`../../src/data/kitSlots/${theme}.json`, import.meta.url), 'utf8'))
    const listed = fieldsFor(theme, reg, '', 'project').colours.map((f) => f.id)
    for (const colors of PALETTES) for (const size of ['16x9', 'a4']) {
      const r = await renderKitWhole({ theme, what: 'book', design: designOf(colors), projectName: 'Kerbside', size, free: false, plan: { id: 'pro' } }, engine)
      const drawn = [...new Set([...r.html.matchAll(/data-slot="([^"]+)"/g)].map((m) => m[1]).filter((id) => listed.includes(id)))]
      assert.ok(drawn.length >= 3, `${theme} ${size}: only ${drawn.length} names drawn`)
      assert.deepEqual(drawn, listed.filter((id) => drawn.includes(id)), `${theme} ${size} ${colors.length}`)
    }
  }
})

test('putting one colour back leaves the other change alone', () => {
  let palette = designOf(FIVE).palette
  for (const [i, to] of [[0, '#28607A'], [2, '#C2410C']]) {
    const next = replaceColour(palette, palette.colors[i], to, i)
    next.colourChanges = noteChange(palette.colourChanges, palette.colors[i], to)
    palette = next
  }
  const back = replaceColour(palette, '#28607A', FIVE[0])
  assert.deepEqual(back.colors, [FIVE[0], FIVE[1], '#C2410C', FIVE[3], FIVE[4]])
  assert.deepEqual(noteChange(palette.colourChanges, '#28607A', FIVE[0]), [{ from: FIVE[2], to: '#C2410C' }])
})

test('when two places hold one colour, only the place asked for changes', () => {
  const twice = designOf([FIVE[0], FIVE[1], FIVE[0], FIVE[3], FIVE[4]]).palette
  assert.deepEqual(replaceColour(twice, FIVE[0], '#28607A', 2).colors, [FIVE[0], FIVE[1], '#28607A', FIVE[3], FIVE[4]])
})

test('changing one of two equal colours leaves its field on its own job while the page still shows the old name', () => {
  const at = (first) => designOf([first, ...FIVE.slice(1)])
  const before = kitJobs(at(FIVE[4]))
  const [action, text] = ['action', 'text'].map((key) => before.find((j) => j.key === key))
  assert.equal(action.hex, text.hex)
  const after = kitJobs(at('#28607A'))
  const row = (id, job, held) => ({ id, word: job.name, paint: '', last: job.key, held })
  const rows = (held) => [row('one', action, held), row('two', text, '')]
  const own = at('#28607A').palette.colors
  assert.equal(matchFields(after, rows('action'), own).get('one').key, 'action')
  assert.equal(matchFields(after, rows('action'), own).get('two').key, 'text')
  // Without the hold, a name the two shared would send it to the other one.
  const shared = after.find((j) => j.key === 'text').name
  assert.equal(matchFields(after, [{ id: 'one', word: shared, paint: '', last: 'action' }], own).get('one').key, 'text')
})
