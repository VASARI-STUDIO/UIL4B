// The kits use everything the person set. Items are added one per commit.
//
// Seen to fail:
//   1. DAYBOOK LABEL. Break: in 43_daybook/pages1.js make tn always 'Ink'. A band drawn in the paper colour is labelled Ink again.
//   2. FIELDWORK INFO. Break: remove the `if (R.light.info) rows.push` line in 42_fieldwork/pages4.js. The tokens table loses its Info row.
import test from 'node:test'
import assert from 'node:assert/strict'
import { renderThemeExport } from '../../api/_lib/exportThemeRoute.js'
import { ratio } from '../../api/_lib/exportThemes/engine/color.js'

const COLOURS = ['#2F6B4F', '#1B1F1C', '#E9C46A', '#F4F1EA', '#C8553D']
const base = { palette: { base: COLOURS[0], harmony: 'auto', colors: COLOURS }, fonts: { heading: { family: 'Young Serif', weight: 400, category: 'serif' }, body: { family: 'Commissioner', weight: 400, category: 'sans-serif' } } }
const odd = { ...base, states: { success: { custom: 200 }, warning: 3, error: { custom: 330 }, info: 2, infoHue: 'purple', baseStep: '600' } }
const book = async (theme, design, page) => { const r = await renderThemeExport({ theme, row: 'slides', format: 'pdf', design, projectName: 'Tidewater Rowing', page }); return r.html || r.body.html }

test('Daybook status bands name the colour really drawn, with its true ratio', async () => {
  for (const page of [undefined, 'a4-portrait']) {
    const all = await book('43-daybook', odd, page), html = all.split('<section').find((s) => s.includes('data-id="cabinet"'))
    const bands = [...html.matchAll(/left:0px;top:\d+px;width:\d+px;height:\d+px;background:(#[0-9A-Fa-f]{6})/g)].map((m) => m[1])
    const labels = [...html.matchAll(/color:(#[0-9A-Fa-f]{6});[^"]*">(Ink|Paper) text <span[^>]*>([\d.]+)<\/span>/g)]
    assert.ok(labels.length >= 4, 'four status bands carry a label')
    for (const [, c, name, r] of labels) {
      const closer = ratio(c, '#FFFFFF') < ratio(c, '#000000') ? 'Paper' : 'Ink'
      assert.equal(name, closer, `words drawn in ${c} are named ${closer}`)
      assert.ok(bands.some((b) => ratio(c, b).toFixed(1) === r), `${r} is the true ratio of ${c} on one of the bands`)
    }
  }
})

test('Fieldwork tokens table has an Info row when the person set one, and keeps its own rows otherwise', async () => {
  const withInfo = await book('42-fieldwork', odd), without = await book('42-fieldwork', base)
  assert.ok(withInfo.includes('--info'), 'the Info token is listed')
  assert.ok(!without.includes('--info'))
})

// Weights, letter spacing and the drawn font's name (the person's heading is a font we only have as a stand-in).
//   3. WEIGHTS. Break: delete the `theme.weightNames = ...` assignment in v2Theme. Foundry's weights page prints Medium 500 and Strong 600 for a face that only has 400.
//   4. SPACING. Break: make withHeadingSpacing return html untouched. The person's 0.05em never reaches a heading.
//   5. DRAWN NAME. Break: in 45_uil4b/pages14.js use c.f.fam alone. The tile names the font the person set, not the one drawn.
const typed = { ...odd, fonts: { heading: { family: 'Playfair Display', weight: 800, category: 'serif' }, body: { family: 'Barlow', weight: 500, category: 'sans-serif' } }, typeScale: { base: 20, ratio: 1.618, lineHeight: 1.5, headingSpacing: 0.05, bodySpacing: 0.012 } }

test('Foundry weights page prints only weights the drawn face has', async () => {
  // "unset" means no heading weight saved at all: base sets 400, which counts as the person's own and keeps only Young Serif's one weight
  const unset = { ...base, fonts: { ...base.fonts, heading: { family: 'Young Serif', category: 'serif' } } }
  const html = await book('38-foundry', typed), sheet = await book('38-foundry', unset)
  assert.ok(!/Medium 500|Strong 600/.test(html.split('<section').find((s) => s.includes('data-id="weights"'))), 'no weight the face cannot draw')
  assert.ok(/Medium 500/.test(sheet.split('<section').find((s) => s.includes('data-id="weights"'))), 'an unset project keeps its three weights')
})

for (const theme of ['38-foundry', '42-fieldwork', '43-daybook', '45-uil4b']) {
  test(`${theme}: heading lines take the person's letter spacing`, async () => {
    const html = await book(theme, typed)
    assert.ok(/font-family:'Playfair Display'[^"]*letter-spacing:0\.05em/.test(html), 'a display line is set at 0.05em')
    assert.ok(!/font-family:'Playfair Display'[^"]*letter-spacing:-0\.02em/.test(html), 'none keeps the kit\'s own -0.02em')
  })
}

test('Toolbook names the font drawn on a weight tile, not the stand-in\'s owner', async () => {
  const html = await book('45-uil4b', typed)
  assert.ok(html.includes('>Young Serif<'), 'the tile says Young Serif')
})

// The four downloadable websites.
//   6. SITE STATUS. Break: drop `...(status.length ? { status } : {})` in siteData. No site lists the person's Success, Warning, Error and Information.
//   7. SITE NOTE. Break: drop `if (note) font.note = note` in siteData. No site says "Shown in X. Your font is Y.".
//   8. SITE SPACING. Break: make withHeadingSpacing return the template untouched. The person's 0.05em never reaches a site's headings.
const SITES = ['38-foundry', '42-fieldwork', '43-daybook', '45-uil4b']
const standIn = { ...typed, fonts: { heading: { family: 'Fraunces', weight: 800, category: 'serif' }, body: { family: 'Barlow', weight: 500, category: 'sans-serif' } } }
const site = async (themeId, design) => {
  const { projectToBrand } = await import('../../api/_lib/exportThemes/brandFromProject.js')
  const { renderV2Export } = await import('../../api/_lib/exportThemes/v2/index.js')
  const { files } = await renderV2Export({ theme: themeId, format: 'html', brand: projectToBrand({ design, projectName: 'Tidewater Rowing' }), design })
  const html = files['index.html']
  return { html, data: JSON.parse(html.match(/<script type="application\/json" id="brand">([\s\S]*?)<\/script>/)[1]) }
}

for (const id of SITES) {
  test(`${id} site: the person's status colours are listed at their Base step, and an unset project lists none`, async () => {
    const { semanticShades, SEMANTIC_STEPS } = await import('../../src/data/semanticPresets.js')
    const { data } = await site(id, odd), shades = semanticShades(odd.states), at = SEMANTIC_STEPS.indexOf('600')
    assert.deepEqual(data.status.map((c) => c.name), ['Success', 'Warning', 'Error', 'Information'])
    assert.deepEqual(data.status.map((c) => c.hex), ['success', 'warning', 'error', 'info'].map((k) => shades[k][at].toUpperCase()))
    assert.equal((await site(id, base)).data.status, undefined)
  })
  test(`${id} site: a stand-in font is named in one plain line, and only then`, async () => {
    const { data } = await site(id, standIn)
    assert.match(data.font.note, /^Shown in .+\. Your font is Fraunces\./)
    assert.equal((await site(id, base)).data.font.note, undefined)
  })
  test(`${id} site: the person's heading letter spacing reaches the headings`, async () => {
    const { html, data } = await site(id, typed)
    assert.equal(data.font.spacing, 0.05)
    if (id !== '43-daybook') assert.ok(/\.d\{[^}]*letter-spacing:0\.05em/.test(html), 'the display class is set at 0.05em')
    assert.ok(!(await site(id, base)).html.includes('letter-spacing:0.05em'), 'an unset project keeps the kit\'s own')
  })
}

for (const id of ['38-foundry', '42-fieldwork', '45-uil4b']) {
  test(`${id} site: running text takes the body font and headings keep the heading font, only when the two differ`, async () => {
    const { html, data } = await site(id, standIn)
    assert.equal(data.font.text.family, 'Barlow')
    assert.ok(/body\{font:[^}]*var\(--text,var\(--font\)\)/.test(html), 'the body rule reads the body font')
    assert.ok(/\.d,[^{}]*\{font-family:var\(--font\),system-ui,sans-serif\}\.chars\.bodyface\{/.test(html) || /\.chars,[^{}]*\{font-family:var\(--font\)/.test(html), 'display rules are pinned to the heading font')
    assert.ok(html.includes('o.family}";src:url') || html.includes('[B.font, B.font.text]'), 'the body font file is loaded')
    assert.ok(html.includes('bodyface') && html.includes('.text.family'), 'the type section shows both families')
    // one family for both: base has two different families, so it is not a "page with one family"
    const oneFamily = { ...base, fonts: { heading: base.fonts.heading, body: { ...base.fonts.heading } } }
    const one = (await site(id, oneFamily)).html
    assert.ok(!one.includes('.chars.bodyface{font-family'), 'a page with one family is left as it was')
  })
}

test('Toolbook site: status colours are their own short row under the brand drawers, and no closed name clips', async () => {
  const { html } = await site('45-uil4b', odd)
  assert.ok(html.includes("kind]) => `<div class=\"draws${kind}\">") || html.includes('draws${kind}'), 'two rows of drawers')
  assert.ok(html.includes("[B.status, B.colours.length, ' status']"), 'status colours are their own row')
  assert.ok(html.includes("classList.toggle('turn'"), 'a name that does not fit is turned upright')
  assert.ok(/\.dr\.turn:not\(\.open\)>button\{writing-mode:vertical-rl/.test(html), 'the upright style exists')
})
