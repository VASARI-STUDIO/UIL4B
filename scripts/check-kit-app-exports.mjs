// Checks that the files a kit ships for design apps are well formed, by reading them back the way the apps do:
//   TTF   magic bytes and a real parse (opentype.js), family name against the face the kit draws
//   DTCG  every token has $type and $value, aliases resolve, colours are valid, the light and dark files hold the same names
//   TS    Tokens Studio: every token has type and value, references resolve
//   ASE   header, block lengths, balanced groups, names, colours; counts against the Figma files
//   ACO   the v1 and v2 sections hold the same colours, v2 carries the names
// It builds one kit of each type through the download's own route, then the generic site shell's list (Free and Pro).
//   node scripts/check-kit-app-exports.mjs          exit 1 on any failure
import { createRequire } from 'node:module'
import { inflateRawSync } from 'node:zlib'
import { readdirSync, readFileSync } from 'node:fs'
import { buildKit, zipEntries, KITS, DESIGN } from './kit-zip-trees.mjs'
import { loadEngine, siteBrand } from '../api/_lib/exportThemeRoute.js'
import { v2Theme } from '../api/_lib/exportThemes/v2/index.js'
import { buildDownloads } from '../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/site/downloads.js'
import { exportManifest } from '../api/_lib/exportThemes/fonts/v2/03_themes/45_uil4b/pages9.js'
import { sfntOf } from '../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/site/fontFiles.js'

const opentype = createRequire(import.meta.url)('opentype.js')
let fails = 0, passes = 0
const ok = (cond, msg) => { if (cond) passes += 1; else { fails += 1; console.log('  FAIL', msg) } }

function unzip(buf) {
  const files = {}
  for (const e of zipEntries(buf)) {
    if (e.name.endsWith('/')) continue
    const nl = buf.readUInt16LE(e.off + 26), xl = buf.readUInt16LE(e.off + 28), start = e.off + 30 + nl + xl
    files[e.name.split('/').slice(1).join('/')] = inflateRawSync(buf.subarray(start, start + e.comp))
  }
  return files
}

// ---- DTCG ----------------------------------------------------------------------------------------------------------------------
const HEX = /^#[0-9A-F]{6}$/
const tokens = (node, path = [], out = []) => {
  for (const [k, v] of Object.entries(node)) {
    if (k.startsWith('$')) continue
    if (v && typeof v === 'object' && ('$value' in v || '$type' in v)) out.push({ path: [...path, k].join('.'), tok: v })
    else if (v && typeof v === 'object') tokens(v, [...path, k], out)
    else out.push({ path: [...path, k].join('.'), tok: v })
  }
  return out
}
function checkColour(path, v) {
  ok(v && v.colorSpace === 'srgb' && Array.isArray(v.components) && v.components.length === 3 && v.components.every((x) => x >= 0 && x <= 1), `${path}: colour is srgb with three components 0 to 1`)
  ok(HEX.test(v?.hex || ''), `${path}: hex is #RRGGBB`)
  if (v?.components && HEX.test(v.hex)) {
    const want = [1, 3, 5].map((i) => parseInt(v.hex.slice(i, i + 2), 16) / 255)
    ok(want.every((x, i) => Math.abs(x - v.components[i]) < 0.001), `${path}: components match the hex`)
  }
}
function checkDtcg(files) {
  const read = (n) => JSON.parse(files[`figma/${n}.tokens.json`].toString('utf8'))
  const prim = tokens(read('primitives')), light = tokens(read('light')), dark = tokens(read('dark'))
  const byPath = new Map(prim.map((t) => [t.path, t.tok]))
  ok(prim.length > 20, `primitives hold tokens (${prim.length})`)
  for (const t of [...prim, ...light, ...dark]) {
    ok(t.tok && typeof t.tok === 'object' && '$type' in t.tok && '$value' in t.tok, `${t.path}: has $type and $value`)
    const { $type: type, $value: value } = t.tok
    if (typeof value === 'string' && /^\{.*\}$/.test(value)) {
      const target = byPath.get(value.slice(1, -1))
      ok(target !== undefined, `${t.path}: alias ${value} resolves`)
      ok(target?.$type === type, `${t.path}: alias keeps the type`)
    } else if (type === 'color') checkColour(t.path, value)
    else if (type === 'number' || type === 'fontWeight') ok(typeof value === 'number' && Number.isFinite(value), `${t.path}: a finite number`)
    else if (type === 'fontFamily') ok(typeof value === 'string' && value.length > 0 && !value.includes(','), `${t.path}: one family string`)
    else ok(false, `${t.path}: unexpected type ${type}`)
  }
  for (const t of [...light, ...dark]) ok(/^\{color\./.test(t.tok.$value), `${t.path}: a role is an alias`)
  ok(light.length > 0 && light.map((t) => t.path).join() === dark.map((t) => t.path).join(), 'light and dark hold the same token names')
  ok(['color', 'number', 'fontFamily', 'fontWeight'].every((ty) => prim.some((t) => t.tok.$type === ty)), 'primitives cover colour, number, fontFamily and fontWeight')
  ok(prim.some((t) => t.path.startsWith('space.')) && prim.some((t) => t.path.startsWith('radius.')) && prim.some((t) => t.path.startsWith('font.size.')), 'spacing, radius and type size are present')
  const hexOf = (p) => byPath.get(p).$value.hex
  const role = (list) => list.map((t) => [t.path.replace('color.role.', ''), hexOf(t.tok.$value.slice(1, -1))])
  return { brand: prim.filter((t) => t.path.startsWith('color.brand.')).map((t) => t.tok.$value.hex), tints: prim.filter((t) => t.path.startsWith('color.tint.')).map((t) => t.tok.$value.hex), light: role(light), dark: role(dark) }
}
function checkStudio(files) {
  const j = JSON.parse(files['figma/tokens-studio.json'].toString('utf8'))
  const sets = ['primitives', 'light', 'dark', 'text'], all = new Map()
  ok(sets.every((s) => j[s]) && Array.isArray(j.$themes) && j.$themes.length === 2 && j.$metadata?.tokenSetOrder?.length === 4, 'tokens-studio holds four sets and two themes')
  const walk = (n, p = []) => Object.entries(n).flatMap(([k, v]) => (v && typeof v === 'object' && 'value' in v ? [{ path: [...p, k].join('.'), tok: v }] : walk(v, [...p, k])))
  for (const s of sets) for (const t of walk(j[s])) { ok('type' in t.tok && 'value' in t.tok, `studio ${s}/${t.path}: has type and value`); if (s === 'primitives') all.set(t.path, t.tok) }
  const refs = (v) => (typeof v === 'string' ? [...v.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]) : Object.values(v).flatMap(refs))
  for (const s of sets) for (const t of walk(j[s])) for (const r of refs(t.tok.value)) ok(all.has(r), `studio ${s}/${t.path}: reference {${r}} resolves`)
  ok(walk(j.text).length > 0 && walk(j.text).every((t) => t.tok.type === 'typography'), 'text styles are typography tokens')
}

// ---- ASE and ACO ---------------------------------------------------------------------------------------------------------------
const u16 = (b, o) => b.readUInt16BE(o)
function name16(b, o, n) { let s = ''; for (let i = 0; i < n - 1; i++) s += String.fromCharCode(u16(b, o + i * 2)); ok(u16(b, o + (n - 1) * 2) === 0, 'name ends with a null'); return s }
function parseAse(b) {
  ok(b.toString('ascii', 0, 4) === 'ASEF' && u16(b, 4) === 1 && u16(b, 6) === 0, 'ASE header is ASEF 1.0')
  const n = b.readUInt32BE(8), groups = []
  let p = 12, open = null
  for (let i = 0; i < n; i++) {
    const type = u16(b, p), len = b.readUInt32BE(p + 2), body = p + 6
    if (type === 0xC001) { ok(!open, 'groups do not nest'); open = { name: name16(b, body + 2, u16(b, body)), colours: [] }; groups.push(open) }
    else if (type === 0xC002) { ok(open && len === 0, 'group end closes a group'); open = null }
    else if (type === 0x0001) {
      ok(!!open, 'colour sits inside a group')
      const nl = u16(b, body), nm = name16(b, body + 2, nl), m = body + 2 + nl * 2, model = b.toString('ascii', m, m + 4), k = model === 'CMYK' ? 4 : 3
      const vals = Array.from({ length: k }, (_, j) => b.readFloatBE(m + 4 + j * 4)), t = u16(b, m + 4 + k * 4)
      ok(len === 2 + nl * 2 + 4 + k * 4 + 2 && t === 2 && vals.every((v) => v >= 0 && v <= 1), `ASE colour "${nm}" is well formed`)
      const hex = model === 'RGB ' ? '#' + vals.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('').toUpperCase() : null
      open?.colours.push({ name: nm, model, hex, vals })
    } else ok(false, `unknown ASE block ${type.toString(16)}`)
    p = body + len
  }
  ok(!open && p === b.length, 'ASE groups balance and the file ends where the last block does')
  return groups
}
function parseAco(b) {
  const sections = []
  let p = 0
  while (p < b.length) {
    const v = u16(b, p), n = u16(b, p + 2), list = []
    ok(v === 1 || v === 2, `ACO section version ${v}`)
    p += 4
    for (let i = 0; i < n; i++) {
      ok(u16(b, p) === 0, 'ACO colour space is RGB')
      const hex = '#' + [1, 2, 3].map((j) => Math.round(u16(b, p + j * 2) / 257).toString(16).padStart(2, '0')).join('').toUpperCase()
      p += 10
      let name = null
      if (v === 2) { const l = b.readUInt32BE(p); name = name16(b, p + 4, l); p += 4 + l * 2 }
      list.push({ hex, name })
    }
    sections.push({ v, list })
  }
  return sections
}
const human = (k) => { const s = String(k).replace(/-/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1) }
function checkAdobe(files, slug, tok, label) {
  const ase = parseAse(files[`adobe/${slug}-palette.ase`]), by = Object.fromEntries(ase.map((g) => [g.name, g.colours]))
  ok(['Brand', 'Roles light', 'Roles dark', 'Tints'].every((n) => by[n]?.length), `${label}: ASE groups Brand, Roles light, Roles dark, Tints`)
  ok(by.Brand.length === tok.brand.length && by.Brand.every((c, i) => c.hex === tok.brand[i]), `${label}: ASE Brand colours match the Figma primitives (${by.Brand.length})`)
  ok(by['Roles light'].length === tok.light.length && by['Roles light'].every((c, i) => c.hex === tok.light[i][1] && c.name.toLowerCase() === human(tok.light[i][0]).toLowerCase()), `${label}: ASE light roles match the Figma light file (${by['Roles light'].length})`)
  ok(by['Roles dark'].length === tok.dark.length && by['Roles dark'].every((c, i) => c.hex === tok.dark[i][1]), `${label}: ASE dark roles match the Figma dark file`)
  // a project's colours each carry a ramp of 9, 11 or 13 steps; a kit's sample brand has four mixes with white
  const each = by.Tints.length / tok.brand.length
  ok((each === 4 || each >= 9) && by.Tints.every((c) => /^#[0-9A-F]{6}$/.test(c.hex)), `${label}: ASE has every brand colour's tints (${by.Tints.length})`)
  const flat = ase.filter((g) => g.name !== 'CMYK').flatMap((g) => g.colours.map((c) => ({ ...c, group: g.name })))
  const aco = parseAco(files[`adobe/${slug}-palette.aco`])
  ok(aco.length === 2 && aco[0].v === 1 && aco[1].v === 2, `${label}: ACO has a v1 and a v2 section`)
  ok(aco[0].list.length === flat.length && aco[1].list.length === flat.length, `${label}: ACO counts match the ASE (${flat.length})`)
  ok(aco[1].list.every((c, i) => c.hex === flat[i].hex && c.name === (flat[i].group === 'Brand' ? flat[i].name : `${flat[i].group}: ${flat[i].name}`)), `${label}: ACO v2 names and colours round-trip`)
  ok(aco[0].list.every((c, i) => c.hex === aco[1].list[i].hex), `${label}: ACO v1 and v2 colours agree`)
}

// ---- fonts ---------------------------------------------------------------------------------------------------------------------
function checkTtf(name, bytes, label) {
  const m = bytes.readUInt32BE(0)
  ok([0x00010000, 0x4f54544f].includes(m), `${label}: ${name} starts with a TTF or OTF signature`)
  try { const f = opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)), fam = (f.names.fontFamily || f.names.windows?.fontFamily || f.names.macintosh?.fontFamily)?.en; ok(f.glyphs.length > 20 && !!fam, `${label}: ${name} parses (${fam}, ${f.glyphs.length} glyphs)`); return fam } catch (e) { ok(false, `${label}: ${name} does not parse (${e.message})`) }
}

// ---- logos, the book PDF, licences ---------------------------------------------------------------------------------------------
const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
function checkLogos(files, kit) {
  const names = Object.keys(files), svgs = names.filter((n) => n.endsWith('.svg'))
  ok(svgs.length >= 6, `${kit}: the zip holds the outlined logo SVGs (${svgs.length})`)
  for (const n of svgs) {
    const t = files[n].toString('utf8')
    ok(!/<text\b/i.test(t) && !/font-family/i.test(t), `${kit}: ${n} has no <text> and no font-family`)
    ok(/viewBox="[^"]+"/.test(t) && /\bwidth="/.test(t) && /\bheight="/.test(t) && !/NaN/.test(t), `${kit}: ${n} has a viewBox, width and height and no NaN`)
    const base = n.replace(/^logos\/svg\//, '').replace(/\.svg$/, '')
    for (const px of [512, 1024, 2048]) {
      const png = files[`logos/png/${base}-${px}.png`]
      ok(png && png.subarray(0, 8).equals(SIG) && png.readUInt32BE(16) === px, `${kit}: ${base} PNG at ${px} wide`)
    }
    const pdf = files[`logos/pdf/${base}.pdf`]
    ok(pdf && pdf.toString('latin1', 0, 5) === '%PDF-' && /\/Count 1\b/.test(pdf.toString('latin1')) && !/\/Font\b/.test(pdf.toString('latin1')), `${kit}: ${base} has a one-page vector PDF with no fonts`)
  }
}
// The book's PDF is made where a Chromium is installed. When the zip has one it must parse, hold the book's pages and embed its fonts.
function checkBook(files, kit) {
  const name = Object.keys(files).find((n) => /^book\/.+\.pdf$/.test(n))
  if (!name) { console.log(`  note: ${kit}: no book PDF in the zip (no Chromium here)`); return }
  const pdf = files[name], text = pdf.toString('latin1')
  ok(text.startsWith('%PDF-') && /%%EOF\s*$/.test(text), `${kit}: the book PDF parses (header and trailer)`)
  const pages = (text.match(/\/Type\s*\/Page(?![s\w])/g) || []).length
  ok(pages >= 10, `${kit}: the book PDF has ${pages} pages`)
  const fonts = text.match(/\/Type\s*\/Font\b/g) || []
  ok(fonts.length > 0 && !/\/BaseFont\s*\/(?:Helvetica|Times|Courier)/.test(text), `${kit}: the book PDF carries fonts, none left to the viewer (${fonts.length})`)
}
function checkLicences(files, kit) {
  ok('fonts/FONTS.txt' in files && 'fonts/OFL.txt' in files, `${kit}: FONTS.txt and OFL.txt are in fonts/`)
  const map = files['fonts/FONTS.txt'].toString('utf8')
  for (const fam of ['Young Serif', 'Commissioner', 'IBM Plex Mono']) ok(new RegExp(`${fam}\\s+SIL Open Font License 1.1 \\(OFL.txt\\)`).test(map), `${kit}: FONTS.txt maps ${fam} to OFL`)
  ok(!('fonts/UFL.txt' in files) && !('fonts/LICENSE-Apache-2.0.txt' in files), `${kit}: no licence file for a licence no shipped family carries`)
  ok(/SIL OPEN FONT LICENSE Version 1\.1/.test(files['fonts/OFL.txt'].toString('utf8')), `${kit}: OFL.txt holds the licence text`)
}

// The page lists what the zip holds: every file in the page's data.files is in the zip, none points elsewhere, the groups cover the real
// folders, and each template's Downloads pane renders the list through links (a download link per file, empty groups left out).
const TEMPLATES = { '45-uil4b': '45-uil4b.html', '38-foundry': '38-foundry.html', '42-fieldwork': '42-fieldwork.html', '43-daybook': '43-daybook.html' }
function checkPage(files, kit) {
  const html = files['index.html'].toString('utf8')
  const data = JSON.parse(html.match(/<script type="application\/json" id="brand">([\s\S]*?)<\/script>/)[1].replace(/\\u003c/gi, '<'))
  const links = (data.files || []).flatMap((g) => g.links)
  ok(links.length > 0 && (data.files || []).every((g) => g.group && g.links.length), `${kit}: the page lists files, and no group is empty (${links.length} links)`)
  ok(links.every((l) => l.href in files), `${kit}: every link on the page is a file in the zip`)
  const missing = links.filter((l) => !(l.href in files)).map((l) => l.href)
  ok(!missing.length, `${kit}: no link points outside the zip ${missing.join(', ')}`)
  const has = (re) => links.some((l) => re.test(l.href))
  ok(has(/^logos\/svg\//) && has(/^logos\/png\//) && has(/^logos\/pdf\//) && has(/^figma\//) && has(/^adobe\/.+\.ase$/) && has(/^fonts\/desktop\/.+\.ttf$/) && has(/^fonts\/(?:FONTS|OFL)\.txt$/) && has(/^code\/tokens\.json$/), `${kit}: the list holds logos, figma, adobe, desktop fonts, licences and code`)
  const hasPdf = Object.keys(files).some((n) => /^book\/.+\.pdf$/.test(n))
  ok(has(/^book\//) === hasPdf, `${kit}: the book PDF is listed exactly when the zip holds one (${hasPdf})`)
  ok(hasPdf || !/brand book|book PDF|book\//i.test(files['README.txt'].toString('utf8')), `${kit}: the README claims no PDF the zip lacks`)
  // The Fonts block lists every web font file of every family, each labelled "<Family> <Weight> WOFF2", no two alike.
  const fams = [data.font, data.font?.text].filter(Boolean)
  const fontLabels = fams.flatMap((o) => (o.files || []).map((f) => ({ src: f.src, label: `${f.label.startsWith(o.family) ? f.label : `${o.family} ${f.label}`} WOFF2` })))
  ok(fams.every((o) => (o.files || []).length > 0 && o.files.every((f) => f.src in files && /^fonts\/[^/]+\.woff2$/.test(f.src))), `${kit}: every family (${fams.map((o) => o.family).join(', ')}) has its web fonts listed, each a woff2 in the zip`)
  const zipWoff = Object.keys(files).filter((n) => /^fonts\/[^/]+\.woff2$/.test(n))
  ok(zipWoff.every((n) => fontLabels.some((l) => l.src === n)), `${kit}: every web font in fonts/ is listed on the page`)
  ok(new Set(fontLabels.map((l) => l.label)).size === fontLabels.length && fontLabels.every((l) => fams.some((o) => l.label.startsWith(o.family))), `${kit}: font labels carry the family and none repeat (${fontLabels.map((l) => l.label).join('; ')})`)
  const src = readFileSync(new URL(`../api/_lib/exportThemes/fonts/v2/sites/${TEMPLATES[kit]}`, import.meta.url), 'utf8')
  ok(/files: A\(b\.files\)[^;]*HREF\(/.test(src) && src.includes('const HREF = v =>'), `${kit}: the template keeps the list and checks each href against the kit's own folders`)
  ok(/download aria-label=/.test(src) && /fileGroups\(\)/.test(src.slice(src.indexOf("Downloads</h2>"))), `${kit}: the Downloads pane renders the list as download links`)
  ok(/const fontFiles = \[F, F\.text\]/.test(src) && !/\bshort\(/.test(src) && /fontFiles\.map\(/.test(src), `${kit}: the template builds its Fonts block from every family's files`)
}

// ---- run -----------------------------------------------------------------------------------------------------------------------
for (const kit of KITS) {
  console.log(`\n${kit}`)
  const files = unzip((await buildKit(kit)).zip)
  const ttfs = Object.keys(files).filter((n) => n.startsWith('fonts/desktop/'))
  ok(ttfs.length >= 3 && 'INSTALL FONTS FIRST.txt' in files && 'README.txt' in files, `${kit}: TTFs, the install note and a README are in the zip`)
  const fams = new Set(ttfs.map((n) => checkTtf(n, files[n], kit)))
  ok(['Young Serif', 'Commissioner'].every((f) => fams.has(f)), `${kit}: the brand's own families are installable (${[...fams].join(', ')})`)
  ok(Object.keys(files).filter((n) => n.endsWith('.woff2')).every((n) => files[n].toString('ascii', 0, 4) === 'wOF2'), `${kit}: web fonts are WOFF2`)
  const tok = checkDtcg(files)
  checkStudio(files)
  checkAdobe(files, 'plain-co', tok, kit)
  ok(JSON.parse(files['code/tokens.json'].toString()).colour.light.surface, `${kit}: code/tokens.json keeps the old shape`)
  ok(/HOW-TO|import/i.test(files['figma/HOW-TO-figma.txt'].toString()), `${kit}: HOW-TO-figma.txt is present`)
  checkLogos(files, kit)
  checkBook(files, kit)
  checkPage(files, kit)
  checkLicences(files, kit)
}

console.log('\nthe site shell list (Free and Pro)')
const E = await loadEngine(), brand = siteBrand(E.projectToBrand({ design: DESIGN, projectName: 'Plain Co' }))
for (const edition of ['free', 'pro']) {
  const dl = buildDownloads(await v2Theme('38-foundry', brand, DESIGN), { edition }), f = dl.files
  ok(!!f['assets/colour/plain-co-palette.ase'], `${edition}: has the ASE`)
  ok(edition === 'pro' ? !!f['assets/colour/plain-co-palette.aco'] && !!f['assets/figma/light.tokens.json'] : !f['assets/colour/plain-co-palette.aco'] && !f['assets/figma/light.tokens.json'], `${edition}: ACO and Figma files follow the edition`)
  ok(Object.keys(f).some((n) => n.startsWith('assets/fonts/desktop/') && n.endsWith('.ttf')) && !!f['assets/INSTALL FONTS FIRST.txt'], `${edition}: desktop fonts and the install note`)
  if (edition === 'pro') {
    const rel = Object.fromEntries(Object.entries(f).map(([k, v]) => [k.replace(/^assets\//, ''), v]))
    for (const n of ['light', 'dark', 'primitives']) rel[`figma/${n}.tokens.json`] = f[`assets/figma/${n}.tokens.json`]
    rel['adobe/plain-co-palette.ase'] = f['assets/colour/plain-co-palette.ase']; rel['adobe/plain-co-palette.aco'] = f['assets/colour/plain-co-palette.aco']
    checkAdobe(rel, 'plain-co', checkDtcg(rel), 'shell pro')
  }
}

console.log('\nthe Free kit zip leaves out the app-ready files')
for (const kit of KITS) {
  const files = unzip((await buildKit(kit, { free: true })).zip), names = Object.keys(files)
  ok(!names.some((n) => /^(?:figma|adobe)\//.test(n)), `${kit} free: no figma/ or adobe/ file in the zip`)
  ok(['code/tokens.json', 'README.txt'].every((n) => n in files) && names.some((n) => n.startsWith('fonts/desktop/')) && names.some((n) => n.startsWith('logos/svg/')), `${kit} free: code tokens, fonts and logos stay`)
  const data = JSON.parse(files['index.html'].toString('utf8').match(/<script type="application\/json" id="brand">([\s\S]*?)<\/script>/)[1].replace(/\\u003c/gi, '<'))
  const dead = data.files.flatMap((g) => g.links).filter((l) => !(l.href in files)).map((l) => l.href)
  ok(!dead.length && /Pro/.test(data.proFiles?.note || ''), `${kit} free: every link resolves, and the page says the app files come with Pro ${dead.join(', ')}`)
}

console.log('\nthe book manifest and the shell list follow the PDF')
{
  const th = await v2Theme('45-uil4b', brand, DESIGN)
  const names = (m) => m.groups.map((g) => g.dir)
  const without = exportManifest(th), withPdf = exportManifest({ ...th, bookPdf: true })
  ok(['logos', 'fonts', 'figma', 'adobe', 'code'].every((d) => names(without).includes(d)), 'manifest lists logos, fonts, figma, adobe and code')
  ok(!names(without).includes('book') && names(withPdf).includes('book'), 'manifest lists the book folder only when the PDF flag is set')
  ok(without.groups.find((g) => g.dir === 'fonts').files.some((x) => /desktop/.test(x.name)) && without.groups.find((g) => g.dir === 'fonts').files.some((x) => x.name === 'FONTS.txt'), 'manifest lists desktop fonts and the licence map')
  const print = (o) => buildDownloads(th, o).groups.some((g) => g.rows.some((r) => r.print))
  ok(print({ edition: 'pro' }) && !print({ edition: 'pro', bookPdf: true }), 'the shell keeps its print row only when there is no PDF')
}

console.log('\nthe kits\' own font folders')
const themesDir = new URL('../api/_lib/exportThemes/fonts/v2/03_themes/', import.meta.url)
for (const kit of ['38_foundry', '42_fieldwork', '43_daybook', '45_uil4b']) {
  const dir = new URL(`${kit}/fonts/`, themesDir), names = readdirSync(dir)
  const webs = names.filter((n) => /\.woff2?$/.test(n)).map((n) => n.replace(/\.woff2?$/, ''))
  ok(names.some((n) => /OFL.*\.txt$/i.test(n)), `${kit}: has an OFL licence file`)
  for (const w of webs) {
    const t = names.includes(`${w}.ttf`) ? sfntOf(readFileSync(new URL(`${w}.ttf`, dir))) : null
    ok(!!t && [0x00010000, 0x4f54544f].includes(t.readUInt32BE(0)), `${kit}: ${w} has an installable TTF beside it`)
  }
}

console.log(`\n${passes} passed, ${fails} failed`)
process.exit(fails ? 1 : 0)
