// The brand line and about text typed in the export menu, the website's no-line headline, and the monogram's whole letters.
//
// Seen to fail:
//   1. THE LINE TRAVELS. Break: drop `line` from readIdentity, documentDesign or ownWords. The first two tests fail.
//   2. NO FILLER. Break: take NO_LINE out of siteData. The headline test finds "Your main line goes here."
//   3. WHOLE LETTERS. Break: set `nz: false` on the monogram, or put the ring back as rr twice. The letter test finds the letter cut.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { initWasm, Resvg } from '@resvg/resvg-wasm'
import { readIdentity, IDENTITY_LINE_MAX } from '../../src/utils/kitIdentity.js'
import { documentDesign } from '../../src/utils/exportDocument.js'
import { loadEngine, siteBrand } from '../../api/_lib/exportThemeRoute.js'
import { renderV2Export } from '../../api/_lib/exportThemes/v2/index.js'
import { monogram } from '../../api/_lib/exportThemes/v2/brandData.js'

const DESIGN = {
  palette: { base: '#2F6B4F', harmony: 'auto', colors: ['#2F6B4F', '#1B1F1C', '#F4F1EA'] },
  fonts: { heading: { family: 'Young Serif', weight: 400, category: 'serif' }, body: { family: 'Commissioner', weight: 400, category: 'sans-serif' } },
}
const KITS = ['45-uil4b', '38-foundry', '42-fieldwork', '43-daybook']
const siteJson = async (theme, design, name) => {
  const E = await loadEngine()
  const brand = siteBrand(E.projectToBrand({ design, projectName: name }))
  const { files } = await renderV2Export({ theme, format: 'html', brand, design, page: '16x9', free: false })
  return JSON.parse(/<script type="application\/json" id="brand">([\s\S]*?)<\/script>/.exec(files['index.html'])[1])
}

test('the brand line is kept to 60 characters and goes with the design to the server', () => {
  const design = { identity: { line: `  Bread   for the street ${'x'.repeat(80)}`, description: 'About us' } }
  const { line } = readIdentity(design)
  assert.equal(line.length, IDENTITY_LINE_MAX)
  assert.ok(line.startsWith('Bread for the street'))
  assert.equal(documentDesign(design).identity.line, line)
  assert.equal(documentDesign(design).identity.description, 'About us')
  assert.equal(documentDesign({}).identity, undefined)
})

test('the typed line and about reach the book and the website of every kit', async () => {
  const E = await loadEngine()
  const identity = { line: 'Bread for the street', description: 'A bakery on a corner, open at six.' }
  const brand = E.projectToBrand({ design: { ...DESIGN, identity }, projectName: 'Corner Co' })
  assert.equal(brand.lines.primary, identity.line)
  assert.equal(brand.description, identity.description)
  assert.ok(brand.ownCopy.includes('lines.primary'))
  for (const theme of KITS) {
    const data = await siteJson(theme, { ...DESIGN, identity }, 'Corner Co')
    assert.equal(data.line.join(' '), identity.line, theme)
    assert.equal(data.about, identity.description, theme)
  }
})

test('a website with no brand line says the name, never the filler', async () => {
  for (const theme of KITS) {
    const data = await siteJson(theme, DESIGN, 'Corner Co')
    assert.deepEqual(data.line, ['Corner Co'], theme)
    assert.ok(!JSON.stringify(data).includes('main line goes here'), theme)
  }
})

test('the monogram letter is whole in two variable fonts: nothing is cut where its strokes cross', async () => {
  // The kit's own logo PNGs (api/_lib/library/glyphPng.js) start this renderer when an earlier test builds a kit; it can be started once per process.
  try { await initWasm(readFileSync('node_modules/@resvg/resvg-wasm/index_bg.wasm')) } catch (e) { if (!/Already initialized/.test(String(e?.message))) throw e }
  const ink = (d, rule) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="128" height="128"><path fill="#000" fill-rule="${rule}" d="${d}"/></svg>`
    const px = new Resvg(svg, { background: '#fff' }).render().pixels
    let n = 0
    for (let i = 0; i < px.length; i += 4) if (px[i] < 128) n += 1
    return n
  }
  let overlapped = 0
  for (const family of ['Anybody', 'BricolageGrotesque']) {
    const file = family === 'Anybody' ? 'Anybody-50-700.woff2' : 'BricolageGrotesque-36-700.woff2'
    for (const ch of ['T', 'A', 'N', 'W', 'e']) {
      const theme = { brand: { name: `${ch}ox` }, dir: new URL('../../api/_lib/exportThemes/fonts/', import.meta.url), fonts: { display: `'${family}', sans-serif`, files: [{ family, weight: 700, file }] }, type: { displayWeight: 700 } }
      const m = monogram(theme)
      assert.ok(m.crop, `${family} ${ch}: the letter was drawn`)
      assert.equal(m.nz, true, `${family} ${ch}: the page must fill the mark with the non-zero rule`)
      assert.equal(m.crop.nz, true)
      // Cut = pixels the even-odd rule loses and the non-zero rule keeps. Under the rule the page uses, the ring is still a ring.
      if (ink(m.crop.d, 'nonzero') > ink(m.crop.d, 'evenodd')) overlapped += 1
      const whole = ink(m.d, 'nonzero'), ringOnly = ink(m.d.split('M').slice(1, 3).map((s) => `M${s}`).join(''), 'nonzero')
      assert.ok(whole > ringOnly, `${family} ${ch}: the letter is inked`)
      assert.ok(ringOnly > 0 && ringOnly < 128 * 128 / 4, `${family} ${ch}: the inside of the ring is a hole`)
    }
  }
  assert.ok(overlapped > 0, 'at least one of these letters has crossing strokes, so the test can see a cut')
})

test('a project with no words sends no filler sentence to any website, and no voice section', async () => {
  for (const theme of KITS) {
    const data = await siteJson(theme, DESIGN, 'Corner Co')
    assert.deepEqual(data.voice, [], theme)
    assert.deepEqual(data.words, [], theme)
    assert.ok(!/own words|Writing rule|Write this|Not this|goes here|Trait \d|second line|third line/i.test(JSON.stringify(data)), theme)
  }
})
