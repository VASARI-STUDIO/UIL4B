// Foundry prints each colour token under the scale step that holds it, and lists the step beside the token's value. Both must be the
// brand's own colours: a token under a different colour sends a developer to the wrong one.
//
// MUTATIONS (each turns the test named red):
//   1. tokens.js brandRules returns without `roles`              -> "every token sits at a step that holds its own colour"
//   2. tokens.js uses hexOf(ink) and PAPER without withGreys()    -> "text, surfaces and lines are all on the scales"
//   3. pages.js rolesFor ignores theme.status                     -> "a chosen status colour is listed at its own step"
//   4. pages.js system uses rolesFor, not rowNames          -> "a step in the token table has the name its row has on the scales page"
//   5. pages.js coin uses S('Ledger 700')                         -> "the coin's side stays the ink's own shade"
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { renderThemeKitPage, loadEngine } from '../../api/_lib/exportThemeRoute.js'
import { projectToBrand } from '../../api/_lib/exportThemes/brandFromProject.js'
import { v2Theme } from '../../api/_lib/exportThemes/v2/index.js'

mock.method(console, 'warn', () => {})
mock.method(console, 'error', () => {})
const E = await loadEngine()
const SETS = {
  green: ['#2F6B4F', '#1B1F1C', '#F4F1EA', '#C8553D', '#E9C46A'],
  blue: ['#DDE3EA', '#026492', '#002C43', '#5C91E4', '#30B5FF'],
  night: ['#0B0F1A', '#F4F4F5', '#7C3AED', '#22D3EE'],
  pale: ['#FFFFFF', '#EDEDED', '#D9D9D9'],
}
const font = (weight) => ({ family: 'Inter', weight, category: 'sans-serif' })
const designOf = (colors, extra) => ({ palette: { base: colors[0], harmony: 'auto', colors }, fonts: { heading: font(700), body: font(400) }, ...extra })
const themeOf = (design) => v2Theme('38-foundry', projectToBrand({ design, projectName: 'Probe' }), design)
const GREYS = ['surface', 'raised', 'sunken', 'text', 'textSoft', 'quiet', 'border', 'actionLabel']

test('every token sits at a step that holds its own colour, or says it was adjusted', async () => {
  for (const [name, colors] of Object.entries(SETS)) {
    const t = await themeOf(designOf(colors)), hex = Object.fromEntries(t.rules.colours.map((c) => [c.name, c.hex.toUpperCase()]))
    for (const mode of ['light', 'dark']) for (const [key, step] of Object.entries(t.rules.roles[mode])) {
      if (step === 'Adjusted') assert.ok(!Object.values(hex).includes(t.roles[mode][key].toUpperCase()), `${name} ${mode} ${key} has a step`)
      else assert.equal(hex[step], t.roles[mode][key].toUpperCase(), `${name} ${mode} ${key} at ${step}`)
    }
  }
})

test('text, surfaces and lines are all on the scales', async () => {
  for (const [name, colors] of Object.entries(SETS)) {
    const t = await themeOf(designOf(colors))
    for (const mode of ['light', 'dark']) for (const key of GREYS) assert.match(t.rules.roles[mode][key], /^(Paper|Ledger) \d+$/, `${name} ${mode} ${key}`)
    // the button is the main colour, or the ink or ground where the main colour cannot be seen or read
    for (const mode of ['light', 'dark']) assert.match(t.rules.roles[mode].action, /^(Paper|Ledger|Accent) \d+$/, `${name} ${mode} action`)
  }
})

test('a chosen status colour is listed at its own step', async () => {
  const design = designOf(SETS.green, { states: { success: 2, warning: 4, error: 1, baseStep: 600 } }), t = await themeOf(design)
  const html = (await renderThemeKitPage({ theme: '38-foundry', pageId: 'system', design, projectName: 'Probe', free: false }, E)).html
  const words = html.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
  for (const mode of ['light', 'dark']) for (const [key, word] of [['success', 'Positive'], ['warning', 'Warning'], ['danger', 'Danger']]) assert.ok(words.includes(`${word} ${t.status[mode][key].step} `), `${mode} ${word} ${t.status[mode][key].step}`)
})

const wordsOf = async (design, pageId) => (await renderThemeKitPage({ theme: '38-foundry', pageId, design, projectName: 'Probe', free: false }, E)).html

test('a step in the token table has the name its row has on the scales page', async () => {
  // The tints belong to the third colour and the accent is the first (the main colour), so the scales page titles that row Tints.
  const design = designOf(['#2F6B4F', '#C8553D', '#E9C46A'])
  design.palette.activeIdx = 2
  const t = await themeOf(design)
  assert.equal(t.rules.accentRow, 'Tints')
  assert.ok(Object.values(t.rules.roles.dark).some((step) => /^Accent \d+$/.test(step)), 'a token is on that scale')
  const html = await wordsOf(design, 'system')
  assert.match(html, /Tints \d+/)
  assert.doesNotMatch(html, /Accent \d+/)
})

test("the coin's side stays the ink's own shade, not the dark theme's raised surface", async () => {
  const t = await themeOf(designOf(SETS.green)), step = t.rules.colours.find((c) => c.name === 'Ledger 700').hex
  assert.notEqual(t.rules.coinSide, step)
  assert.ok((await wordsOf(designOf(SETS.green), 'assets')).includes(`fill="${t.rules.coinSide}"`))
})
