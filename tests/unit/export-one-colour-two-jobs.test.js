// A brand whose buttons and text are the same colour has one swatch on Toolbook's colour page. Its name and its job must be the same
// colour's: named for the second one it read "Raw Terrazzo 2" with no "Raw Terrazzo" on the page, and the kit editor took it for Text.
// MUTATION: v2/index.js allColours builds `known` in list order -> red.
import test from 'node:test'
import assert from 'node:assert/strict'
import { projectToBrand } from '../../api/_lib/exportThemes/brandFromProject.js'
import { v2Theme } from '../../api/_lib/exportThemes/v2/index.js'
import { kitJobs, matchFields } from '../../src/utils/kitEdits/kitJobs.js'

test('one colour with two jobs is named for the job the page prints', async () => {
  const colors = ['#1D2B27', '#F2C14E', '#8FB8A8', '#F4F1EA', '#1D2B27'], font = (weight) => ({ family: 'Inter', weight, category: 'sans-serif' })
  const design = { palette: { base: colors[0], harmony: 'auto', colors }, fonts: { heading: font(700), body: font(400) } }
  const theme = await v2Theme('45-uil4b', projectToBrand({ design, projectName: 'Probe' }), design)
  const one = theme.allColours.filter((c) => c.hex === '#1D2B27')
  assert.equal(one.length, 1)
  assert.doesNotMatch(one[0].name, / \d+$/)
  assert.match(one[0].role, /^Buttons/)
  const [job] = matchFields(kitJobs(design), [{ id: 'f', word: one[0].name, paint: one[0].hex, last: '' }], colors).values()
  assert.equal(job.job, 'action')
})
