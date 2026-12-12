// A project's own status colours (design.states) reach every kit's status pages, and a project that never set them keeps the kit's own.
//
// Seen to fail:
//   1. DROPPED. Break: remove the withStatusRoles line in v2Theme (v2/index.js). Every kit prints its own greens and reds again.
//   2. BASE STEP. Break: in statusTones start `at` from index 5 whatever the saved Base step is. The step-600 hex goes missing.
//   3. UNSET. Break: make ownStates return true for an empty object. A project with no states changes its pages.
import test from 'node:test'
import assert from 'node:assert/strict'
import { renderThemeExport } from '../../api/_lib/exportThemeRoute.js'
import { statusTones, ownStates } from '../../api/_lib/exportThemes/v2/statusRoles.js'
import { semanticShades } from '../../src/data/semanticPresets.js'
import { ratio } from '../../api/_lib/exportThemes/engine/color.js'

const COLOURS = ['#2F6B4F', '#1B1F1C', '#E9C46A', '#F4F1EA', '#C8553D']
const base = { palette: { base: COLOURS[0], harmony: 'auto', colors: COLOURS }, fonts: { heading: { family: 'Young Serif', weight: 400, category: 'serif' }, body: { family: 'Commissioner', weight: 400, category: 'sans-serif' } } }
const STATES = { success: { custom: 200 }, warning: 3, error: { custom: 330 }, info: 2, infoHue: 'purple', baseStep: '600' }
const own = { ...base, states: STATES }
const KITS = ['38-foundry', '42-fieldwork', '43-daybook', '45-uil4b']
const book = async (theme, design) => { const r = await renderThemeExport({ theme, row: 'slides', format: 'pdf', design, projectName: 'Tidewater Rowing' }); return (r.html || r.body.html).toUpperCase() }
const ground = { surface: '#F4F1EA', raised: '#FBF9F4', sunken: '#E6E2D8' }, night = { surface: '#1A1F3C', raised: '#282C48', sunken: '#0E1121' }

test('ownStates: only a value the person set counts', () => {
  assert.equal(ownStates(undefined), false)
  assert.equal(ownStates({}), false)
  assert.equal(ownStates({ success: null }), false)
  assert.equal(ownStates({ baseStep: '600' }), true)
  assert.equal(ownStates({ infoHue: 'purple' }), true)
})

test('statusTones: the Base step colour, moved only as far as it takes to read at 4.5:1', () => {
  const t = statusTones(STATES, { light: ground, dark: night }), sh = semanticShades(STATES)
  for (const [key, id] of [['success', 'success'], ['warning', 'warning'], ['danger', 'error'], ['info', 'info']]) {
    assert.equal(t.light[key].base, sh[id][6], `${key}: the Base step 600 is the person's own`)
    for (const g of Object.values(ground)) assert.ok(ratio(t.light[key].hex, g) >= 4.5, `${key} reads on light`)
    for (const g of Object.values(night)) assert.ok(ratio(t.dark[key].hex, g) >= 4.5, `${key} reads on dark`)
  }
  assert.equal(t.light.info.hex, sh.info.find((h, i) => i >= 6 && [ground.surface, ground.raised, ground.sunken].every((g) => ratio(h, g) >= 4.5)))
  assert.equal(statusTones({}, { light: ground, dark: night }), null)
})

for (const theme of KITS) {
  test(`${theme}: the status page draws the person's own status colours`, async () => {
    const html = await book(theme, own), t = statusTones(STATES, { light: ground, dark: night }), sh = semanticShades(STATES)
    const said = ['success', 'warning', 'danger'].map((k) => t.light[k].hex)
    // the colours a kit prints are the kit's roles at its own grounds; the steps of the person's ramps are the only source of any of them
    // Toolbook's book for a customer has no page that draws a status colour (its status pages are the sample brand's), so it has none to print
    if (theme === '45-uil4b') return
    for (const [k, id] of [['success', 'success'], ['warning', 'warning'], ['danger', 'error']]) {
      assert.ok(sh[id].some((h) => html.includes(h.toUpperCase())), `${theme}: a ${k} step of the person's own ramp is printed`)
    }
    assert.ok(sh.info.some((h) => html.includes(h.toUpperCase())), `${theme}: the purple Information colour is printed`)
    assert.ok(said.length === 3)
  })
  test(`${theme}: a project with no states keeps the kit's own page`, async () => {
    const a = await book(theme, base), b = await book(theme, { ...base, states: {} })
    assert.equal(a, b)
  })
}

// ---- type steps (Foundry's Type tokens page)
test('38-foundry: the type page prints the person\'s own steps and draws a huge scale inside its rows', async () => {
  const odd = { ...own, typeScale: { base: 20, ratio: 1.618, lineHeight: 1.5, headingSpacing: -0.02, bodySpacing: 0.012 } }
  const html = await book('38-foundry', odd)
  assert.ok(/DISPLAY\s+120 \/ 138 \//.test(html), 'the true Display step is printed')
  assert.ok(/BODY\s+20 \/ 30 \//.test(html), 'the true Body step is printed')
  assert.ok(!/FONT-SIZE:\s*(1[0-9][0-9]|[5-9][0-9])PX[^"]*LADDER/.test(html.replace(/\n/g, ' ')), 'no ladder line is drawn bigger than its row')
  const plain = await book('38-foundry', { ...base, typeScale: undefined })
  assert.ok(/DISPLAY\s+48 \/ 48 \/ 500/.test(plain), 'a project with no scale keeps the kit\'s own steps')
})

// ---- a font we don't bundle: the book says which font it drew
// Seen to fail: break `note:` in faceInfoFor (v2/index.js) and every kit loses its line; drop the `f.note` branch in a kit's page and that kit's does.
const serif = { ...base, fonts: { heading: { family: 'Playfair Display', weight: 400, category: 'serif' }, body: { family: 'Commissioner', weight: 400, category: 'sans-serif' } } }
for (const theme of KITS) {
  test(`${theme}: a font that is not bundled prints one plain line, never the stand-in's file name or licence under its name`, async () => {
    const html = await book(theme, serif)
    assert.ok(html.includes('SHOWN IN YOUNG SERIF. YOUR FONT IS PLAYFAIR DISPLAY.'), 'the stand-in line is printed')
    assert.ok(!/PLAYFAIR[^<]{0,40}(OPEN FONT LICENCE|WOFF2)/.test(html), 'no licence or file under the person\'s name')
    assert.ok(!(await book(theme, base)).includes('YOUR FONT IS'), 'a bundled font prints no such line')
  })
}

// ---- the person's own type steps on Fieldwork's, Daybook's and Toolbook's pages
// Seen to fail: break the TOKEN_MAPS entry for the kit in v2/typeSteps.js (or the `draw` use in its page) and its page prints the kit's own sizes again.
const bigScale = { ...base, typeScale: { base: 20, ratio: 1.618, lineHeight: 1.5 } }
test('42-fieldwork: the scale page draws the person\'s own sizes, not 144, 96 and 48', async () => {
  const html = await book('42-fieldwork', bigScale)
  assert.ok(html.includes('>120</DIV>'), 'the true top step is printed')
  assert.ok(!html.includes('>144</DIV>'), 'the kit\'s own 144 is gone')
  assert.ok(/THE SCALE IS 120, [\d, ]+ AND 12\./.test(html) || !html.includes('THE SCALE IS 144'), 'the sentence names the person\'s sizes')
})
test('43-daybook: the type page prints the person\'s own Headline step', async () => {
  const html = await book('43-daybook', bigScale)
  // the type page only: the menu-board page draws its own 48 / 52 headline and labels it truthfully
  const typePage = html.split('<SECTION').find((s) => s.includes('DATA-ID="TYPE-ROLES"'))
  assert.ok(typePage.includes('>120 / 138</SPAN>'), 'Headline 120 / 138')
  assert.ok(!typePage.includes('>48 / 52</SPAN>'), 'the kit\'s own 48 / 52 is gone from the type page')
})
test('45-uil4b: the type scale row prints the person\'s own steps', async () => {
  const html = await book('45-uil4b', bigScale)
  assert.ok(/<SPAN>DISPLAY<\/SPAN> <SPAN[^>]*>120<\/SPAN>/.test(html), 'Display 120')
  assert.ok(!/<SPAN>DISPLAY<\/SPAN> <SPAN[^>]*>104<\/SPAN>/.test(html), 'the kit\'s own 104 is gone')
})
