// EXP-44 (round 2): a caller that does not say which edition it wants gets the Free kit. Pro files are never the fallback.
// Three entry points are called with no free/edition flag at all: renderThemeExport (the route's own function), renderV2Export and
// buildKitSite. Each must give the Free site: no figma/ or adobe/ entry, no Tokens Studio, .ase or .aco. Saying Pro explicitly
// (freeEdition: false / free: false) still gives every app-ready file.
//
// MUTATION: in api/_lib/exportThemes/v2/brandData.js `buildKitSite`, or index.js `renderV2Export`, or exportThemeRoute.js
//   `renderThemeExport`, put the default back to Pro (free = false / freeEdition = false) -> the "no flag" cases go red.
import test from 'node:test'
import assert from 'node:assert/strict'
import { inflateRawSync } from 'node:zlib'
import { renderThemeExport, loadEngine, siteBrand } from '../../api/_lib/exportThemeRoute.js'
import { renderV2Export, v2Theme } from '../../api/_lib/exportThemes/v2/index.js'
import { buildKitSite } from '../../api/_lib/exportThemes/v2/brandData.js'
import { zipEntries, KITS, DESIGN } from '../../scripts/kit-zip-trees.mjs'

const APP_READY = /(?:^|\/)(?:figma\/|adobe\/)|tokens-studio|\.tokens\.json$|\.ase$|\.aco$/
// code/tokens.json is the free code token file; the figma/*.tokens.json files are the Pro ones.
const proNames = (names) => names.filter((n) => APP_READY.test(n) && n !== 'code/tokens.json')

function zipNames(buf) { return zipEntries(buf).filter((e) => !e.name.endsWith('/')).map((e) => e.name.split('/').slice(1).join('/')) }
function zipIndex(buf) {
  const e = zipEntries(buf).find((x) => x.name.endsWith('/index.html')), nl = buf.readUInt16LE(e.off + 26), xl = buf.readUInt16LE(e.off + 28), s = e.off + 30 + nl + xl
  return inflateRawSync(buf.subarray(s, s + e.comp)).toString('utf8')
}
const hasProNote = (html) => /come with Pro/.test(html)

async function brandFor(name = 'Plain Co') {
  const E = await loadEngine()
  return siteBrand(E.projectToBrand({ design: DESIGN, projectName: name }))
}

for (const kit of KITS) {
  test(`${kit}: renderThemeExport with no edition flag gives the Free zip`, async () => {
    const { zip } = await renderThemeExport({ theme: kit, row: 'slides', format: 'html', design: DESIGN, projectName: 'Plain Co' })
    assert.deepEqual(proNames(zipNames(zip)), [])
    assert.ok(hasProNote(zipIndex(zip)), 'the page says the app-ready files come with Pro')
  })
  test(`${kit}: renderV2Export with no free flag gives the Free site`, async () => {
    const { files } = await renderV2Export({ theme: kit, format: 'html', brand: await brandFor(), design: DESIGN })
    assert.deepEqual(proNames(Object.keys(files)), [])
    assert.ok(hasProNote(files['index.html']))
  })
  test(`${kit}: buildKitSite with no free flag gives the Free site`, async () => {
    const brand = await brandFor(), theme = await v2Theme(kit, brand, DESIGN, { free: true })
    const site = buildKitSite({ themeId: kit, theme, brand, design: DESIGN })
    assert.deepEqual(proNames(Object.keys(site.files)), [])
    assert.ok(hasProNote(site.html))
  })
  test(`${kit}: saying Pro out loud still gives Figma, Tokens Studio, .ase and .aco`, async () => {
    const { zip } = await renderThemeExport({ theme: kit, row: 'slides', format: 'html', design: DESIGN, projectName: 'Plain Co', freeEdition: false })
    const names = zipNames(zip)
    assert.ok(names.includes('figma/tokens-studio.json'), 'Tokens Studio file')
    assert.ok(names.some((n) => /^figma\/.+\.tokens\.json$/.test(n)), 'Figma variables')
    assert.equal(names.filter((n) => /^adobe\/.+\.(?:ase|aco)$/.test(n)).length, 2, 'one .ase and one .aco')
    const brand = await brandFor(), v = await renderV2Export({ theme: kit, format: 'html', brand, design: DESIGN, free: false })
    assert.ok(Object.keys(v.files).some((n) => /\.aco$/.test(n)), 'renderV2Export free:false keeps .aco')
    assert.ok(!hasProNote(zipIndex(zip)), 'the Pro page has no "come with Pro" line')
  })
}
