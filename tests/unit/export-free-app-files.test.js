// EXP-44: the Free Toolbook zip leaves out the app-ready files (Figma variables, Tokens Studio, Adobe .ase and .aco); Pro keeps them.
// Built through the download's own path (renderThemeExport, freeEdition), then every zip entry and every link on the page is read back.
//
// MUTATION: in api/_lib/exportThemes/v2/brandData.js buildKitSite, drop the `if (free)` sweep (or make PRO_ONLY_PATH never match)
//   -> "the Free zip holds none of the four app-ready kinds" and "every link in the Free site opens a file in the zip" go red.
import test from 'node:test'
import assert from 'node:assert/strict'
import { inflateRawSync } from 'node:zlib'
import { buildKit, zipEntries, KITS } from '../../scripts/kit-zip-trees.mjs'

function unzip(buf) {
  const files = {}
  for (const e of zipEntries(buf)) {
    if (e.name.endsWith('/')) continue
    const nl = buf.readUInt16LE(e.off + 26), xl = buf.readUInt16LE(e.off + 28), start = e.off + 30 + nl + xl
    files[e.name.split('/').slice(1).join('/')] = inflateRawSync(buf.subarray(start, start + e.comp))
  }
  return files
}
const dataOf = (files) => JSON.parse(files['index.html'].toString('utf8').match(/<script type="application\/json" id="brand">([\s\S]*?)<\/script>/)[1].replace(/\\u003c/gi, '<'))
const APP_READY = /^(?:figma\/.+|adobe\/.+\.(?:ase|aco))$/

const built = {}
for (const kit of KITS) built[kit] = { free: unzip((await buildKit(kit, { free: true })).zip), pro: unzip((await buildKit(kit)).zip) }

for (const kit of KITS) {
  test(`${kit}: the Free zip holds none of the four app-ready kinds`, () => {
    const names = Object.keys(built[kit].free)
    assert.deepEqual(names.filter((n) => APP_READY.test(n)), [])
    assert.ok(!names.some((n) => /tokens-studio|\.tokens\.json$|\.ase$|\.aco$/.test(n)))
  })
  test(`${kit}: the Free zip keeps the book, logos, fonts and code tokens`, () => {
    const names = Object.keys(built[kit].free)
    for (const re of [/^index\.html$/, /^logos\/svg\//, /^logos\/png\//, /^fonts\/[^/]+\.woff2$/, /^fonts\/desktop\/.+\.ttf$/, /^code\/tokens\.json$/, /^README\.txt$/]) assert.ok(names.some((n) => re.test(n)), `${re} is in the Free zip`)
  })
  test(`${kit}: every link in the Free site opens a file in the zip, and the page says what comes with Pro`, () => {
    const files = built[kit].free, data = dataOf(files)
    const hrefs = data.files.flatMap((g) => g.links.map((l) => l.href))
    assert.ok(hrefs.length > 5)
    assert.deepEqual(hrefs.filter((h) => !(h in files)), [])
    assert.ok(!hrefs.some((h) => APP_READY.test(h)))
    assert.match(data.proFiles?.note || '', /Pro/)
    assert.ok(!data.files.some((g) => /figma|adobe/i.test(g.group)))
  })
  test(`${kit}: the Free README names no folder the zip lacks`, () => {
    const readme = built[kit].free['README.txt'].toString('utf8')
    assert.ok(!/^figma\/|^adobe\//m.test(readme), 'no figma/ or adobe/ line')
    assert.match(readme, /come with Pro/i)
  })
  test(`${kit}: the Pro zip is unchanged (Figma, Tokens Studio, .ase and .aco, all listed)`, () => {
    const files = built[kit].pro, names = Object.keys(files), data = dataOf(files)
    for (const n of ['figma/primitives.tokens.json', 'figma/light.tokens.json', 'figma/dark.tokens.json', 'figma/tokens-studio.json', 'figma/HOW-TO-figma.txt']) assert.ok(n in files, n)
    assert.equal(names.filter((n) => /^adobe\/.+\.(?:ase|aco)$/.test(n)).length, 2)
    assert.equal(data.proFiles ?? null, null)
    const hrefs = data.files.flatMap((g) => g.links.map((l) => l.href))
    assert.ok(hrefs.some((h) => /^figma\//.test(h)) && hrefs.some((h) => /\.aco$/.test(h)))
    assert.match(files['README.txt'].toString('utf8'), /^figma\//m)
  })
}
test('Free and Pro differ by exactly the app-ready files', () => {
  const k = KITS[0], free = new Set(Object.keys(built[k].free)), pro = Object.keys(built[k].pro)
  assert.deepEqual(pro.filter((n) => !free.has(n)).sort(), pro.filter((n) => APP_READY.test(n)).sort())
})
