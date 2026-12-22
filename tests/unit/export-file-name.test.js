// EVERY EXPORTED FILE IS NAMED `{project}-{artefact}.{ext}`, FROM ONE HELPER.
//
// Five naming schemes grew up side by side (`uil4b-palette.png`, `lumen-tokens.css`,
// `design-system-ui-kit.html`...). utils/exportFileName.js is now the only place a
// name is made, and these tests pin its rules and that no call site went round it.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileName, kitPageFileName, projectSlug, UNTITLED, PROJECT_SLUG_MAX } from '../../src/utils/exportFileName.js'
import { CODE_FILES } from '../../src/utils/codeFiles.js'
import { EXPORT_FORMATS } from '../../src/config/exportFormats.js'

const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8')

test('a name is the project, the artefact and the extension', () => {
  assert.equal(fileName('Lumen', 'ui-kit', 'html'), 'lumen-ui-kit.html')
  assert.equal(fileName('Lumen Studio', 'style-guide', 'png'), 'lumen-studio-style-guide.png')
  assert.equal(fileName('Lumen', 'palette', 'png'), 'lumen-palette.png')
  assert.equal(fileName('Lumen', 'gradient', 'svg'), 'lumen-gradient.svg')
})

test('the token files keep the dot, and nothing is named -tokens.css', () => {
  assert.equal(fileName('Lumen', 'tokens', 'css'), 'lumen.tokens.css')
  assert.equal(fileName('Lumen', 'tokens', 'json'), 'lumen.tokens.json')
  for (const name of ['Lumen', '', null, 'A B']) assert.doesNotMatch(fileName(name, 'tokens', 'css'), /-tokens\.css$/)
})

test('no project is `untitled`, never the product', () => {
  for (const empty of ['', '   ', null, undefined, '---', '日本語']) {
    assert.equal(projectSlug(empty), UNTITLED, JSON.stringify(empty))
    assert.equal(fileName(empty, 'ui-kit', 'html'), 'untitled-ui-kit.html')
  }
  assert.equal(UNTITLED, 'untitled')
  assert.doesNotMatch(fileName('', 'palette', 'png'), /uil4b/)
})

test('a project name is made safe for a file system', () => {
  assert.equal(projectSlug('  Harbour & Co.  '), 'harbour-co')
  assert.equal(projectSlug('../../etc/passwd'), 'etc-passwd')
  assert.equal(projectSlug('A/B\\C:D*E?F"G<H>I|J'), 'a-b-c-d-e-f-g-h-i-j')
  const long = projectSlug('x'.repeat(200))
  assert.equal(long.length, PROJECT_SLUG_MAX)
  assert.doesNotMatch(projectSlug(`${'a'.repeat(PROJECT_SLUG_MAX - 1)} b`), /-$/, 'a cut never leaves a trailing hyphen')
})

test('an accented letter keeps its base letter in the slug, whichever way it is typed', () => {
  assert.equal(projectSlug('Café & Co.'), 'cafe-co')
  assert.equal(projectSlug('Café & Co.'), 'cafe-co', 'e followed by a combining acute')
  assert.equal(projectSlug('Zoë Ångström'), 'zoe-angstrom')
  assert.equal(fileName('Café & Co.', 'ui-kit-06-studio', 'zip'), 'cafe-co-ui-kit-06-studio.zip')
})

test('a malformed artefact or extension throws rather than writing a stray name', () => {
  for (const bad of ['', 'UI Kit', 'ui_kit', '-kit', 'kit-', '../x', null]) assert.throws(() => fileName('Lumen', bad, 'html'), /artefact/, String(bad))
  for (const bad of ['', '.html', 'h.tml', 'HTML', null]) assert.throws(() => fileName('Lumen', 'ui-kit', bad), /extension/, String(bad))
})





// ── no call site went round the helper ──────────────────────────────────────

const walk = (dir) => fs.readdirSync(path.join(process.cwd(), dir), { withFileTypes: true }).flatMap((e) => {
  const rel = `${dir}/${e.name}`
  if (e.isDirectory()) return walk(rel)
  return /\.(js|jsx|html)$/.test(e.name) && !e.name.endsWith('.generated.js') ? [rel] : []
})

test('src/ holds no download named for the product and no -tokens.css suffix', () => {
  const offenders = []
  for (const file of walk('src')) {
    const text = read(file)
    // The admin spreadsheets are the product's own records, not a user's export.
    if (file.endsWith('pages/Admin.jsx') || file.endsWith('pages/Settings.jsx')) continue
    for (const m of text.matchAll(/a\.download\s*=\s*[`'"]uil4b-/g)) offenders.push(`${file}: ${m[0]}`)
    for (const m of text.matchAll(/['"`]-tokens\.(css|json)['"`]/g)) offenders.push(`${file}: ${m[0]}`)
  }
  assert.deepEqual(offenders, [])
})

test('the tools save through fileName', () => {
  for (const [file, artefact] of [
    ['src/pages/GradientGenerator.jsx', "'gradient', 'svg'"],
    ['src/pages/TintTool.jsx', "stem, 'css'"],
  ]) assert.ok(read(file).includes(`fileName(design?.name, ${artefact})`), `${file} does not name ${artefact} through fileName`)
})

// Palette, Tints and Semantic Colour draw a kit page: they open the sheet and never name a PNG themselves.
// The file is named once, by kitPageFileName in the sheet's hook (<brand-or-tool>-<page>-<kit>.png).
test('the colour tools name their page PNG through the kit page sheet, not a file name of their own', () => {
  for (const [file, tool] of [['src/pages/PaletteBuilder.jsx', 'palette'], ['src/pages/TintTool.jsx', 'tints'], ['src/pages/ColorStudio.jsx', 'semantic']]) {
    const page = read(file)
    assert.match(page, new RegExp(`<KitPageSheet tool="${tool}"`), `${file} no longer opens the kit page sheet`)
    assert.doesNotMatch(page, /\.download\s*=|fileName\([^)]*'png'\)/, `${file} names a PNG of its own again`)
  }
  assert.match(read('src/hooks/useKitPageExport.js'), /save\(png, kitPageFileName\(/, 'the hook does not name the file with kitPageFileName')
})

test('the export runner names every file through the helper', () => {
  const runner = read('src/hooks/useExportRunner.js')
  assert.doesNotMatch(runner, /\bslug\b/, 'the runner still builds a slug of its own')
  assert.doesNotMatch(runner, /\$\{slug\}/)
  assert.match(runner, /formatFileName\(fileProject, format, \{ saved: true \}\)/)
  assert.match(runner, /themedZipName\(fileProject, format, theme\)/, 'the themed zip is not named from the project name')
})

test("a kit page PNG is named for the project, the page and the kit, and an unnamed project's page is not said twice", () => {
  assert.equal(kitPageFileName({ projectName: 'Crème & Söhne Café', pageId: 'palette', theme: '05-uil4b' }), 'creme-sohne-cafe-palette-toolbook.png')
  assert.equal(kitPageFileName({ projectName: '', pageId: 'palette', theme: '05-uil4b' }), 'untitled-palette-toolbook.png')
  assert.equal(kitPageFileName({ projectName: '', pageId: 'colour-roles', theme: '38-foundry' }), 'untitled-colour-roles-foundry.png')
})
