// A kit page prints a sentence for what each colour is for. The tools name a colour's role with a key (action, text, panel, ground,
// highlight, label), and a page that printed the key would read "action." in place of a line.
//
// MUTATIONS (each turns the tests named red):
//   1. v2/index.js stops passing the role through jobOfRole (role: c.role)  -> "no kit's palette page prints a role key as a colour's job"
//   2. colourJobs.js drops the `action` entry                                -> "every role a tool gives a colour reads as a sentence"
//   3. colourJobs.js returns a one-word role as it is                        -> "a one-word role the tools do not know reads as the plain line, never as the word"
//   4. Daybook tokens.js stampOf returns a second line, 'VALID TO', for a project brand     -> "a Daybook page for a project prints the ISSUED stamp and no VALID TO"
//   5. Daybook pages1.js Tint and shade strips go back to C.straw / C.rust                          -> "the Daybook Tint and shade strips follow the Tints tool's scale"
//   6. brandFromProject.js lists only d.palette.slice(5) as extras again                          -> "every colour the person chose is on each kit's palette page"
//   7. brandFromProject.js names an extra colour "Alternative n" again                              -> same test (the extras carry a colour name)
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { renderThemeKitPage, loadEngine } from '../../api/_lib/exportThemeRoute.js'
import { projectToBrand } from '../../api/_lib/exportThemes/brandFromProject.js'
import { jobOfRole } from '../../api/_lib/exportThemes/v2/colourJobs.js'
import { kitPageFor } from '../../src/config/kitToolPages.js'
import { tintPageDesign } from '../../src/utils/projectTints.js'
import { tintRampForHex } from '../../src/utils/tintRamp.js'

mock.method(console, 'warn', () => {})
mock.method(console, 'error', () => {})
const E = await loadEngine()

const KITS = ['45-uil4b', '38-foundry', '42-fieldwork', '43-daybook']
const TOOLS = ['palette', 'tints', 'semantic']
// A tool-shaped palette: the five colours the Palette tool hands over, which the brand reads as action, text, panel, ground and highlight.
const design = { palette: { base: '#026492', harmony: 'auto', colors: ['#DDE3EA', '#026492', '#002C43', '#5C91E4', '#30B5FF'] }, fonts: { heading: { family: 'Barlow Condensed', weight: 700, category: 'sans-serif' }, body: { family: 'Inter', weight: 400, category: 'sans-serif' } }, typeScale: { base: 16, ratio: 1.25, lineHeight: 1.5 } }
const pageOf = async (theme, tool) => (await renderThemeKitPage({ theme, pageId: kitPageFor(tool, theme), design, projectName: 'Probe', free: false }, E)).html
const KEYS = ['action', 'text', 'panel', 'ground', 'highlight', 'label', 'alternative', 'primary', 'secondary', 'accent', 'surface', 'subtle', 'border']

test('every role a tool gives a colour reads as a sentence of three words or more', () => {
  for (const role of KEYS) {
    const job = jobOfRole(role)
    assert.ok(job.split(/\s+/).length >= 3, `${role}: ${job}`)
    assert.ok(job.toLowerCase() !== role, role)
  }
  assert.equal(jobOfRole('action'), 'Buttons, links and the one thing to do next.')
  assert.equal(jobOfRole('Text'), 'Text, lines and the mark.')
  assert.equal(jobOfRole('panel'), 'Panels and the second surface.')
})

test('a person’s own written line is kept; a one-word role the tools do not know reads as the plain line, never as the word', () => {
  assert.equal(jobOfRole('Used on buttons and links.'), 'Used on buttons and links.')
  for (const role of ['hover', 'Brand', '', null, undefined]) assert.equal(jobOfRole(role), 'A supporting colour, used sparingly.', String(role))
})

test('no kit’s palette page prints a role key as a colour’s job', async () => {
  for (const theme of KITS) {
    const html = await pageOf(theme, 'palette')
    for (const key of KEYS) assert.doesNotMatch(html, new RegExp(`>\\s*${key}\\.?\\s*<`, 'i'), `${theme}: ">${key}<" is on the page`)
    // Toolbook prints a job without its full stop, and gives the text colour the kit added a short one
    const line = (role) => (theme !== '45-uil4b' ? jobOfRole(role) : role === 'text' ? 'Text and lines' : jobOfRole(role).replace(/\.$/, ''))
    for (const role of ['action', 'text', 'panel']) assert.ok(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').includes(line(role)), `${theme}: no line for ${role}`)
  }
})

test('the tints and semantic pages of each kit print no role key either', async () => {
  for (const theme of KITS) for (const tool of ['tints', 'semantic']) {
    const html = await pageOf(theme, tool)
    // Toolbook's tints page says what each step is good for, and one step is for Text
    const keys = ['action', 'text', 'panel', 'highlight', 'label', 'alternative'].filter((k) => !(k === 'text' && theme === '45-uil4b' && tool === 'tints'))
    for (const key of keys) assert.doesNotMatch(html, new RegExp(`>\\s*${key}\\.?\\s*<`, 'i'), `${theme} ${tool}: ">${key}<"`)
  }
  assert.deepEqual(TOOLS.length, 3)
})

test('a Daybook page for a project prints the ISSUED stamp and no VALID TO', async () => {
  for (const tool of TOOLS) {
    const html = await pageOf('43-daybook', tool)
    const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
    assert.doesNotMatch(text, /VALID TO/, `${tool}: a valid-to line with nothing after it`)
    if (tool === 'semantic') continue   // that page carries no corner stamp
    assert.match(text, /ISSUED [A-Z]{3} \d{4}/, `${tool}: no issued line`)
    assert.match(html, /viewBox="0 0 176 32"/, `${tool}: the stamp box is not sized to its one line`)
  }
})

// The Tints tool alone: a ramp, and no palette of the person's own.
const tintsPage = async (hex) => (await renderThemeKitPage({ theme: '43-daybook', pageId: kitPageFor('tints', '43-daybook'), design: tintPageDesign({ palette: { colors: [] } }, hex, tintRampForHex(hex, 9).map((s) => s.hex)), projectName: 'Probe', free: false }, E)).html
const hexesOf = (html) => new Set((html.match(/#[0-9A-Fa-f]{6}/g) || []).map((x) => x.toUpperCase()))

test('the Daybook Tint and shade strips follow the Tints tool’s scale, not a fixed blue', async () => {
  const A = hexesOf(await tintsPage('#D96060')), B = hexesOf(await tintsPage('#60D960'))
  const FIXED = ['#6D9BFF', '#EEF3FF', '#022C85', '#040E23']
  for (const hs of [A, B]) for (const f of FIXED) assert.ok(!hs.has(f), `fixed sample colour ${f} is on the page`)
  assert.ok(A.has('#D96060') && B.has('#60D960'), 'the Mid step is the first strip’s first swatch')
  assert.ok([...A].some((h) => !B.has(h)) && [...B].some((h) => !A.has(h)), 'two bases give two sets of strip colours')
})

test('every colour the person chose is on each kit’s palette page, even one the five slots could not use', async () => {
  const chosen = ['#DDE3EA', '#026492', '#002C43', '#5C91E4', '#30B5FF']   // the fourth is too dark for a canvas, the fifth cannot carry text
  for (const theme of KITS) {
    const html = (await renderThemeKitPage({ theme, pageId: kitPageFor('palette', theme), design: { palette: { base: chosen[1], colors: chosen } }, projectName: 'Probe', free: false }, E)).html.toUpperCase()
    for (const hex of chosen) assert.ok(html.includes(hex), `${theme}: ${hex} is missing`)
  }
  const brand = projectToBrand({ design: { palette: { base: chosen[1], colors: chosen } }, projectName: 'Probe' })
  const extras = brand.colours.filter((c) => c.role === 'alternative')
  assert.deepEqual(extras.map((c) => c.hex), ['#5C91E4', '#30B5FF'])
  for (const c of extras) assert.ok(c.name && !/^Alternative/.test(c.name), `an extra reads "${c.name}", not its colour name`)
  assert.equal(new Set(brand.colours.map((c) => c.name)).size, brand.colours.length, 'no two colours share a name')
})
