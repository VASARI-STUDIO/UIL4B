import { test } from 'node:test'
import assert from 'node:assert/strict'
import { jobOfRole } from '../../api/_lib/exportThemes/v2/colourJobs.js'
import { projectToBrand } from '../../api/_lib/exportThemes/brandFromProject.js'
import { v2Theme, V2_THEME_IDS } from '../../api/_lib/exportThemes/v2/index.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { JOB_LABELS, jobOfField, kitJobs, nearestShade, turnedDown } from '../../src/utils/kitEdits/kitJobs.js'
import { editFor, fieldValue, fileLine } from '../../src/utils/kitEdits/editorModel.js'
import { keepsOpenDesign } from '../../src/utils/kitEdits/colourChange.js'

const FIVE = ['#2F6F5E', '#F2C14E', '#8FB8A8', '#F4F1EA', '#1D2B27']
const PALETTES = [FIVE.slice(0, 3), FIVE, [...FIVE, '#C2410C', '#1D4ED8', '#7E22CE', '#9F1239']]
const designOf = (colors) => ({ ...structuredClone(DEFAULT_DESIGN), palette: { base: colors[0], colors } })

test('every field label matches the job line the kit page prints, in all four kits, at 3, 5 and 9 colours', async () => {
  for (const colors of PALETTES) {
    const design = designOf(colors), jobs = kitJobs(design)
    for (const id of V2_THEME_IDS) {
      const theme = await v2Theme(id, projectToBrand({ design, projectName: 'Kerbside', date: '2027-01-01', fit: true }), design)
      for (const c of theme.colours) {
        const job = jobOfField(jobs, c.hex, c.name)
        assert.ok(job, `${id} ${colors.length}: no job for ${c.hex}`)
        assert.equal(jobOfRole(job.job), c.role, `${id} ${colors.length}: ${c.hex} is labelled ${job.label}`)
      }
    }
  }
  assert.deepEqual(kitJobs(designOf(FIVE)).map((j) => j.label), ['Buttons and links', 'Text', 'Panels', 'The page', 'Highlight'])
  assert.equal(JOB_LABELS.label, 'Label')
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
  assert.equal(fileLine(0, false), 'No changes yet')
  assert.equal(fileLine(0, true), 'Colours changed')
  assert.equal(fileLine(1, true), '1 page changed · Colours changed')
  assert.equal(fileLine(2, false), '2 pages changed')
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
