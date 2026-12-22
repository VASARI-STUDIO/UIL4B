// The status colours chosen in Semantic Colour and the ramps kept in Tints are in every file of every kit, with the same values in each:
// the book, the website and its downloads, the Figma variables, the Tokens Studio file, the Adobe swatches and tokens.json.
//
// MUTATIONS (each turns a test here red):
//   1. exportDocument.js documentDesign drops `states`, `tints` or `keptTints`
//   2. v2/index.js stops passing `tintRamps` to the kits
//   3. appExports.js goes back to mixes of each colour with white, or drops the `status` group
//   4. a kit's status page reads the text shade in place of the chosen colour
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { inflateRawSync } from 'node:zlib'
import { buildKit, zipEntries, KITS, DESIGN } from '../../scripts/kit-zip-trees.mjs'
import { loadEngine, renderThemeExport } from '../../api/_lib/exportThemeRoute.js'
import { v2Theme, renderV2Export } from '../../api/_lib/exportThemes/v2/index.js'
import { projectToBrand } from '../../api/_lib/exportThemes/brandFromProject.js'
import { buildDoc } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/doc.js'
import { documentDesign } from '../../src/utils/exportDocument.js'
import { tintRampForHex } from '../../src/utils/tintRamp.js'
import { tintLabelsFor } from '../../src/utils/tintLabels.js'
import { SEMANTIC_STEPS, semanticShades } from '../../src/data/semanticPresets.js'

mock.method(console, 'warn', () => {})
mock.method(console, 'error', () => {})
const E = await loadEngine()
const MAIN = '#2E7BB8', SECOND = '#C8553D', GONE = '#7A3E9D'
// Each scale is moved off what the app would make by itself, so a hit can only have come from the project.
const nudged = (hex, n) => tintRampForHex(hex, n).map((s, i) => (s.hex.toUpperCase() === hex ? hex : `${s.hex.slice(0, 5)}${(i + 16).toString(16)}`.toUpperCase()))
const STATES = { success: { custom: 170 }, warning: 4, error: { custom: 350 }, info: { custom: 300 } }
const CHOSEN = Object.fromEntries(Object.entries(semanticShades(STATES)).map(([k, row]) => [k, row[SEMANTIC_STEPS.indexOf('500')].toUpperCase()]))

const unzip = (zip) => Object.fromEntries(zipEntries(zip).map((e) => {
  const from = e.off + 30 + zip.readUInt16LE(e.off + 26) + zip.readUInt16LE(e.off + 28), raw = zip.subarray(from, from + e.comp)
  return [e.name, zip.readUInt16LE(e.off + 8) ? inflateRawSync(raw) : raw]
}))

for (const n of [9, 11, 13]) {
  const main = nudged(MAIN, n), second = nudged(SECOND, 9), gone = nudged(GONE, 11)
  const design = documentDesign({
    ...DESIGN, palette: { base: MAIN, harmony: 'auto', colors: [MAIN, '#1B1F1C', '#F4F1EA', SECOND] }, states: STATES,
    tints: { scale: main, from: MAIN }, keptTints: { ramps: [{ from: SECOND, scale: second }, { from: GONE, scale: gone }] },
  })
  for (const kit of KITS) {
    test(`${kit}, ${n} steps: the app files, the website and tokens.json hold every kept ramp and chosen status colour`, async () => {
      const files = unzip((await buildKit(kit, { design })).zip)
      const names = Object.keys(files), text = (re) => { const f = names.filter((x) => re.test(x)); assert.ok(f.length, `${re} is in the zip`); return f.map((x) => files[x].toString('utf8')).join('\n').toUpperCase() }
      const wanted = [...main, ...second, ...gone, ...Object.values(CHOSEN)]
      for (const [what, re] of [['the Figma variables', /figma\/primitives\.tokens\.json$/], ['Tokens Studio', /tokens-studio\.json$/], ['tokens.json', /(^|\/)tokens\.json$/], ['the website', /index\.html$/]]) {
        const all = text(re)
        for (const hex of wanted) assert.ok(all.includes(hex), `${what}: ${hex}`)
      }
      const json = JSON.parse(files[names.find((x) => /(^|\/)tokens\.json$/.test(x))].toString('utf8')).colour
      const own = Object.values(json.tint).find((r) => r['500'] === MAIN)
      assert.deepEqual(own, Object.fromEntries(tintLabelsFor(n).map((l, i) => [l, main[i]])), 'each step under its own name')
      assert.deepEqual(json.status, { success: CHOSEN.success, warning: CHOSEN.warning, error: CHOSEN.error, information: CHOSEN.info })
      const ase = files[names.find((x) => x.endsWith('.ase'))]
      for (const label of ['Status', 'Tints']) assert.ok(ase.includes(Buffer.from(label, 'utf16le').swap16()), `the Adobe swatches have a ${label} group`)
    })
  }
}

test('every page that shows a status colour shows the chosen one, and a page of steps shows all of them', async () => {
  const main = nudged(MAIN, 13)
  const design = documentDesign({ ...DESIGN, palette: { base: MAIN, harmony: 'auto', colors: [MAIN, '#1B1F1C', '#F4F1EA', SECOND] }, states: STATES, tints: { scale: main, from: MAIN } })
  const STATUS = { '45-uil4b': ['colour-roles'], '38-foundry': ['pairs'], '42-fieldwork': ['pairs'], '43-daybook': ['status', 'rules'] }
  const STEPS = { '38-foundry': 'tints', '42-fieldwork': 'tints', '43-daybook': 'tone-scale' }
  for (const kit of KITS) for (const size of ['wide', 'a4']) {
    const theme = await v2Theme(kit, E.projectToBrand({ design, projectName: 'Harbour', fit: true }), design)
    const html = buildDoc(theme, { size, edition: 'pro' }).html
    const page = (id) => { const at = html.indexOf(`data-id="${id}"`), end = html.indexOf('data-id="', at + 9); assert.ok(at > 0, `${kit} has ${id}`); return html.slice(at, end < 0 ? undefined : end).toUpperCase() }
    for (const id of STATUS[kit]) for (const [role, hex] of Object.entries(CHOSEN)) {
      if (id === 'rules' && role === 'info') continue // the rules sheet lists three
      assert.ok(page(id).includes(`BACKGROUND:${hex}`), `${kit} ${size} ${id}: ${role} ${hex}`)
    }
    if (STEPS[kit]) for (const hex of main) assert.ok(page(STEPS[kit]).includes(`BACKGROUND:${hex}`), `${kit} ${size}: step ${hex}`)
  }
})

// MUTATION: drop `theme.deliver` in v2/index.js; the free page lists figma/ and adobe/, and both kits list fonts and files the zip lacks.
const brace = (s) => { const m = /\{([^}]*)\}/.exec(s); return m ? m[1].split(',').flatMap((x) => brace(s.replace(m[0], x))) : [s] }
const glob = (s) => new RegExp(`(^|/)${s.replace(/[.+()]/g, '\\$&').replace(/\*/g, '[^/]*')}$`)
const OTHER_FONTS = { heading: { family: 'Playfair Display', weight: 700, category: 'serif' }, body: { family: 'Inter', weight: 400, category: 'sans-serif' } }
for (const [kit, free] of [['45-uil4b', true], ['45-uil4b', false], ['43-daybook', false]]) {
  test(`${kit}, ${free ? 'free' : 'Pro'}: every file its files page lists is in the zip`, async () => {
    for (const fonts of [DESIGN.fonts, OTHER_FONTS]) {
      const design = { ...DESIGN, fonts }
      const zip = zipEntries((await buildKit(kit, { free, design })).zip).map((e) => e.name.slice(e.name.indexOf('/') + 1))
      for (const page of ['16x9', 'a4-portrait']) {
        const { html } = await renderThemeExport({ theme: kit, row: 'slides', format: 'pdf', design, projectName: 'Plain Co', freeEdition: free, page }, E)
        const at = html.indexOf('data-id="files"'), end = html.indexOf('data-id="', at + 9)
        // a name broken over two lines is one name
        const words = html.slice(at, end < 0 ? undefined : end).replace(/<br>/g, '').split(/<[^>]+>/).map((x) => x.trim())
        const names = words.filter((x) => /^[\w*{},/.-]+\.(svg|png|pdf|json|ase|aco|woff2|ttf|txt)$/.test(x))
        assert.ok(names.length > 8, `${kit} ${page}: ${names.length} names read`)
        for (const name of names.flatMap(brace)) assert.ok(zip.some((x) => glob(name).test(x)), `${kit} ${page}: ${name} is listed and not in the zip`)
      }
    }
  })
}

// Seen to fail: name the web font file from the family the page sets it under again (faceOf in brandData.js).
test('a stand-in font is shipped under its own name, and the person is told where to get theirs', async () => {
  const design = { palette: { base: '#2B63EB', harmony: 'auto', colors: ['#2B63EB', '#0F0F10', '#F5F5F2'] }, fonts: { heading: { family: 'Playfair Display', weight: 400, category: 'serif' }, body: { family: 'Commissioner', weight: 400, category: 'sans-serif' } } }
  for (const theme of ['45-uil4b', '38-foundry', '42-fieldwork', '43-daybook']) {
    const { files } = await renderV2Export({ theme, format: 'html', brand: projectToBrand({ design, projectName: 'Probe' }), design, page: '16x9', free: theme === '45-uil4b' })
    assert.ok(files['fonts/YoungSerif-400.woff2'], `${theme}: the file is named for the font in it`)
    assert.ok(!Object.keys(files).some((f) => /playfair/i.test(f)), `${theme}: no file claims to be Playfair Display`)
    assert.match(String(files['fonts/FONTS.txt']), /Young Serif {2,}SIL/, theme)
    assert.doesNotMatch(String(files['fonts/FONTS.txt']), /Playfair/, theme)
    assert.match(String(files['INSTALL FONTS FIRST.txt']), /Playfair Display: get it from https/, theme)
  }
})
