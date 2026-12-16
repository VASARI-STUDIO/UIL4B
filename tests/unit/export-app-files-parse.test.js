// The app-ready files a kit zip carries (Figma variables, Adobe .ase) read back with a reader written here from the byte layout, not
// from the writers' helpers. Two things the existing kit-app-exports check does not hold:
//   1. a real Toolbook zip (built through renderThemeExport, the download's own path): the Figma JSON shape and variable count, and the
//      ASE header, block count, group balance, colour model and float count, and UTF-16 names ending in a null;
//   2. the CMYK swatch path: a palette that carries CMYK values gives CMYK swatches in 0..1, one per brand colour. No real kit sets
//      `cmyk` on its colours today (EXP-06), so the real zip has no CMYK group; this test drives the writer with CMYK supplied.
// Seen to fail: in appExports.js aseBuild write `v / 100` as `v` for CMYK (values to 100: the range check names it), or drop the group-end
// block (the balance check names it).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inflateRawSync } from 'node:zlib'
import { renderThemeExport } from '../../api/_lib/exportThemeRoute.js'
import { downloadList, listCovers } from '../../api/_lib/exportThemes/v2/brandData.js'
import { appModel, adobeFiles } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/site/appExports.js'

function unzip(buf) {
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])), n = buf.readUInt16LE(end + 10), out = {}
  let p = buf.readUInt32LE(end + 16)
  for (let i = 0; i < n; i++) {
    const comp = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42)
    const name = buf.toString('utf8', p + 46, p + 46 + nl)
    p += 46 + nl + el + cl
    if (name.endsWith('/')) continue
    const s = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28)
    out[name.split('/').slice(1).join('/')] = inflateRawSync(buf.subarray(s, s + comp))
  }
  return out
}

const MODEL_FLOATS = { 'CMYK': 4, 'RGB ': 3, 'LAB ': 3, 'Gray': 1 }
function readAse(buf) {
  assert.equal(buf.toString('ascii', 0, 4), 'ASEF', 'header')
  assert.deepEqual([buf.readUInt16BE(4), buf.readUInt16BE(6)], [1, 0], 'version 1.0')
  const declared = buf.readUInt32BE(8), colours = []
  let p = 12, blocks = 0, depth = 0, group = ''
  const name = (q) => {
    const len = buf.readUInt16BE(q); let s = ''
    for (let i = 0; i < len; i++) s += String.fromCharCode(buf.readUInt16BE(q + 2 + i * 2))
    assert.equal(s.slice(-1), '\0', 'name ends in a null')
    return { s: s.slice(0, -1), end: q + 2 + len * 2 }
  }
  while (p < buf.length) {
    const type = buf.readUInt16BE(p), len = buf.readUInt32BE(p + 2), body = p + 6
    assert.ok(body + len <= buf.length, 'block stays inside the file')
    blocks += 1
    if (type === 0xC001) { const { s, end } = name(body); assert.equal(end, body + len); depth += 1; group = s }
    else if (type === 0xC002) { assert.equal(len, 0); depth -= 1; group = '' }
    else if (type === 0x0001) {
      const { s, end } = name(body), model = buf.toString('ascii', end, end + 4), n = MODEL_FLOATS[model]
      assert.ok(n, `known colour model, got ${model}`)
      assert.equal(end + 4 + n * 4 + 2, body + len, `${s}: ${n} floats then a type`)
      colours.push({ group, name: s, model, values: Array.from({ length: n }, (_, i) => buf.readFloatBE(end + 4 + i * 4)) })
    } else assert.fail(`unknown block ${type.toString(16)}`)
    p = body + len
  }
  assert.equal(blocks, declared, 'declared block count')
  assert.equal(depth, 0, 'groups balanced')
  return colours
}

const walk = (o, out = []) => {
  for (const [k, v] of Object.entries(o)) {
    if (k.startsWith('$')) continue
    if (v && typeof v === 'object' && '$type' in v) out.push(v)
    else if (v && typeof v === 'object') walk(v, out)
  }
  return out
}

test('a real Toolbook zip holds Figma variables that import and an ASE that reads back', async () => {
  const design = { palette: { base: '#2F6B4F', harmony: 'auto', colors: ['#2F6B4F', '#1B1F1C', '#F4F1EA'] }, fonts: { heading: { family: 'Young Serif', weight: 400, category: 'serif' }, body: { family: 'Commissioner', weight: 400, category: 'sans-serif' } } }
  const { zip } = await renderThemeExport({ theme: '45-uil4b', row: 'slides', format: 'html', design, projectName: 'Plain Co', freeEdition: false })
  const files = unzip(zip)
  const prim = walk(JSON.parse(files['figma/primitives.tokens.json'].toString('utf8')))
  assert.ok(prim.length > 20, `primitives hold variables (${prim.length})`)
  for (const t of prim) {
    assert.ok(['color', 'number', 'fontFamily', 'fontWeight'].includes(t.$type), `type ${t.$type}`)
    assert.ok(t.$value !== undefined && t.$value !== null && t.$value !== '', 'a value')
    if (typeof t.$value === 'number') assert.ok(Number.isFinite(t.$value))
    if (t.$type === 'color') assert.ok(t.$value.components.length === 3 && t.$value.components.every((v) => v >= 0 && v <= 1))
  }
  const ase = readAse(files['adobe/plain-co-palette.ase'])
  assert.ok(ase.length > 20)
  assert.ok(ase.every((c) => c.values.every((v) => v >= 0 && v <= 1) && c.name.length > 0))
  assert.ok(ase.filter((c) => c.group !== 'CMYK').every((c) => c.model === 'RGB '), 'every group but CMYK is RGB')
  assert.deepEqual([...new Set(ase.map((c) => c.group))], ['Brand', 'Roles light', 'Roles dark', 'Tints', 'CMYK'])
  assert.equal(ase.filter((c) => c.model === 'CMYK').length, ase.filter((c) => c.group === 'Brand').length, 'CMYK count matches the brand colours')
})

test('CMYK swatches come out as CMYK, four floats in 0..1, one per brand colour', () => {
  const theme = {
    brand: { name: 'Plain Co' },
    colours: [{ name: 'Malachite', hex: '#2F6B4F', cmyk: [57, 0, 26, 58] }, { name: 'Parchment', hex: '#F4F1EA', cmyk: [0, 1, 4, 4] }, { name: 'Graphite', hex: '#1B1F1C', cmyk: [0, 0, 0, 100] }],
    roles: { light: {}, dark: {} },
  }
  const ase = readAse(adobeFiles(appModel(theme), 'Plain Co')['adobe/plain-co-palette.ase'])
  const cmyk = ase.filter((c) => c.model === 'CMYK')
  assert.equal(cmyk.length, 3)
  assert.deepEqual(cmyk.map((c) => c.name), ['Malachite CMYK', 'Parchment CMYK', 'Graphite CMYK'])
  for (const c of cmyk) { assert.equal(c.values.length, 4); assert.ok(c.values.every((v) => v >= 0 && v <= 1), `${c.name} in 0..1`) }
  assert.ok(Math.abs(cmyk[0].values[0] - 0.57) < 1e-6 && Math.abs(cmyk[2].values[3] - 1) < 1e-6)
})

const KITS = ['38-foundry', '42-fieldwork', '43-daybook', '45-uil4b']
const DESIGN = { palette: { base: '#2F6B4F', harmony: 'auto', colors: ['#2F6B4F', '#1B1F1C', '#F4F1EA'] }, fonts: { heading: { family: 'Young Serif', weight: 400, category: 'serif' }, body: { family: 'Commissioner', weight: 400, category: 'sans-serif' } } }
const kitZip = async (theme) => unzip((await renderThemeExport({ theme, row: 'slides', format: 'html', design: DESIGN, projectName: 'Plain Co', freeEdition: false })).zip)

for (const id of KITS) {
  test(`${id}: the real zip's ASE has a CMYK group, one swatch per brand colour, and the README says what it is`, async () => {
    const files = await kitZip(id)
    const ase = readAse(files['adobe/plain-co-palette.ase'])
    const brand = ase.filter((c) => c.group === 'Brand'), cmyk = ase.filter((c) => c.model === 'CMYK')
    assert.ok(brand.length > 0)
    assert.equal(cmyk.length, brand.length, 'one CMYK swatch per brand colour')
    assert.ok(cmyk.every((c) => c.group === 'CMYK' && c.values.length === 4 && c.values.every((v) => v >= 0 && v <= 1)))
    assert.deepEqual(cmyk.map((c) => c.name), brand.map((c) => `${c.name} CMYK`))
    assert.ok(ase.filter((c) => c.group !== 'CMYK').every((c) => c.model === 'RGB '), 'the other groups stay RGB')
    const readme = files['README.txt'].toString('utf8')
    assert.match(readme, /CMYK/)
    assert.match(readme, /not a press proof/)
    assert.match(readme, /\.aco is RGB only/)
  })
  test(`${id}: every file in the zip is named by the files list, by a link or a group`, async () => {
    const files = await kitZip(id), list = downloadList(Object.keys(files).filter((p) => p !== 'index.html'))
    const loose = Object.keys(files).filter((p) => !listCovers(list, p))
    assert.deepEqual(loose, [], 'zip entries the list does not cover')
    for (const g of list) for (const l of g.links) assert.ok(files[l.href], `${l.href} is in the zip`)
  })
  test(`${id}: the real site's list opens with Read first, has one logo group, and no link label is long`, async () => {
    const files = await kitZip(id), html = files['index.html'].toString('utf8')
    const list = downloadList(Object.keys(files).filter((p) => p !== 'index.html'))
    assert.equal(list[0].group, 'Read first')
    assert.deepEqual(list[0].links.map((l) => l.href), ['README.txt', 'INSTALL FONTS FIRST.txt'])
    assert.ok(!list.some((g) => g.group === 'Logos, every version'), 'no separate every-version group')
    assert.equal(list.filter((g) => /^Logos?\b/.test(g.group)).length, 1)
    assert.ok(list.find((g) => g.group === 'Logos, outlined').covers.includes('logos/'))
    for (const g of list) for (const l of g.links) assert.ok(l.label.length <= 32, `${l.label} is short enough for a phone`)
    // the page itself carries the list: Read first is in its data, ahead of the logos
    assert.ok(html.includes('Read first') && html.indexOf('Read first') < html.indexOf('Logos, outlined'), 'the site data starts with Read first')
  })
  test(`${id}: the page's own link filter keeps every link in its data, so the drawn page links both root files`, async () => {
    const files = await kitZip(id), html = files['index.html'].toString('utf8')
    const data = JSON.parse(/<script type="application\/json" id="brand">([\s\S]*?)<\/script>/.exec(html)[1])
    // the page script runs every href through HREF before drawing an anchor; take that function from the shipped page and apply it
    const src = /const HREF = (v => [^\n]*?);\n/.exec(html)
    assert.ok(src, 'the page has its HREF filter')
    const HREF = new Function(`return ${src[1]}`)()
    assert.equal(data.files[0].group, 'Read first')
    for (const g of data.files) for (const l of g.links) assert.notEqual(HREF(l.href), '', `${l.href} would be blanked, so its link would not be drawn`)
    const drawn = data.files[0].links.map((l) => HREF(l.href))
    assert.deepEqual(drawn, ['README.txt', 'INSTALL%20FONTS%20FIRST.txt'])
    // nothing broader than those two names gets through
    for (const bad of ['../README.txt', 'OTHER.txt', 'README.txt/x', 'index.html', 'INSTALL FONTS FIRST.txt ', '/README.txt']) assert.equal(HREF(bad), '', `${bad} stays blocked`)
  })
}
