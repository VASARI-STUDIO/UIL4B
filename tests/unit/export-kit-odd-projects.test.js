// Projects at the edges: a see-through white PNG logo, a name that is one very long word, one font drawn by two stand-ins.
//
// MUTATIONS (each turns a test here red):
//   1. logoPicture.js stops setting `pale`, or logo.js draws a pale picture without its dark plate
//   2. fit.js `wrap` stops breaking a word that is wider than the line
//   3. v2/index.js names only the first role's stand-in font
//   4. sites/42-fieldwork.html goes back to a fixed size for the line on the billboard, or one unsized line on the van
//   5. pages7.js sets the two gradient labels on one line whatever their length
//   7. flatLogo.js or allWhite reads a drawing of any length, or loses the lookbehinds that keep a long run of letters linear
//   8. appExports.js or brandData.js gives the free kit the groups the Pro files hold
//   6. the name fitter in brandData.js measures a piece waiting in the sideways strip against the window
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { crc32, deflateSync, inflateRawSync } from 'node:zlib'
import { buildKit, zipEntries } from '../../scripts/kit-zip-trees.mjs'
import { flatLogo } from '../../api/_lib/exportThemes/v2/flatLogo.js'
import { loadEngine, renderKitWhole } from '../../api/_lib/exportThemeRoute.js'
import { pictureLogo } from '../../api/_lib/exportThemes/v2/logoPicture.js'
import { allWhite, layout } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/logo.js'
import { measure, wrap } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/fit.js'

const chunk = (kind, body) => {
  const out = Buffer.alloc(12 + body.length)
  out.writeUInt32BE(body.length); out.write(kind, 4, 'latin1'); body.copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length)
  return out
}
// a 40 px square with a clear border; every row uses the "up" filter so the reader has to undo it
const png = (r, g, b, border = 0) => {
  const S = 40, rows = Array.from({ length: S }, (_, y) => Array.from({ length: S }, (_, x) => (x > 5 && x < 34 && y > 5 && y < 34 ? [r, g, b, 255] : [0, 0, 0, border])).flat())
  const raw = rows.flatMap((row, y) => [2, ...row.map((v, i) => (v - (y ? rows[y - 1][i] : 0)) & 255)])
  const head = Buffer.alloc(13); head.writeUInt32BE(S); head.writeUInt32BE(S, 4); head[8] = 8; head[9] = 6
  const file = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(Buffer.from(raw))), chunk('IEND', Buffer.alloc(0))])
  return pictureLogo({ logo: { src: `data:image/png;base64,${file.toString('base64')}` } })
}
const mark = (image, fg) => layout({ theme: { colours: [{ hex: '#F3F0E8' }, { hex: '#12263A' }], logo: { type: 'symbol', image } }, T: { ink: fg } }, 'symbol', { h: 100, fg }).html
const plate = (html) => (/<rect[^>]*fill="([^"]+)"/.exec(html) || [])[1]

test('1. a white see-through PNG is known, and stands on the dark colour on light pages only', () => {
  const white = png(255, 255, 255)
  assert.equal(white.pale, true)
  assert.equal(plate(mark(white, '#12263A')), '#12263A')
  assert.equal(plate(mark(white, '#F3F0E8')), undefined)
})

test('1b. a dark or an opaque picture is drawn as before', () => {
  for (const image of [png(20, 30, 40), png(255, 255, 255, 255)]) {
    assert.equal(image.pale, undefined)
    assert.equal(plate(mark(image, '#12263A')), undefined)
    assert.equal(plate(mark(image, '#F3F0E8')), '#F3F0E8')
  }
})

test('2. a word wider than its line is broken to fit; ordinary words are not', () => {
  const word = 'Antidisestablishmentarianismmanufacturing', lines = wrap(`The ${word}`, null, 16, 120)
  assert.equal(lines.join('').replace('The', ''), word)
  for (const l of lines) assert.ok(measure(l, null, 16) <= 120, l)
  assert.deepEqual(wrap('Neighbourhoods', null, 16, 40), ['Neighbourhoods'])
})

test('3. one font drawn by two stand-ins names both', async () => {
  const E = await loadEngine()
  const design = { palette: { base: '#085FAB', colors: ['#085FAB', '#C9563C', '#E9C46A', '#F3F0E8', '#12263A'] }, fonts: { heading: { family: 'Playfair Display' }, body: { family: 'Playfair Display' } } }
  const { html } = await renderKitWhole({ theme: '45-uil4b', what: 'site', design, projectName: 'Harbour', free: false, plan: { id: 'pro' } }, E)
  const [, a, b] = /Shown in ([A-Z][\w ]+) and ([A-Z][\w ]+)\. Your font is Playfair Display\./.exec(html) || []
  assert.ok(a && b && a !== b, 'both fonts drawn are named')
})

test('4. every piece of the Fieldwork website that carries the line scales it', () => {
  const page = readFileSync(new URL('../../api/_lib/exportThemes/fonts/v2/sites/42-fieldwork.html', import.meta.url), 'utf8')
  const sizes = [...page.matchAll(/<p class="d" style="font-size:([^;"]+)[^>]*>\$\{lines\}/g)].map((m) => m[1])
  assert.equal(sizes.length, 4)
  for (const s of sizes) assert.match(s, /\* fit\}cqw/)
})

test('4b. a long name on the van takes two sized lines, a short one stays on one', () => {
  const page = readFileSync(new URL('../../api/_lib/exportThemes/fonts/v2/sites/42-fieldwork.html', import.meta.url), 'utf8')
  const code = /const side = [\s\S]*?toFixed\(1\);/.exec(page)
  assert.ok(code, 'the van sizes its name')
  const [side, size] = new Function(`${code[0]}; return [side, sideSize]`)()
  assert.deepEqual(side('Harbour & Co'), ['Harbour & Co'])
  for (const name of ['Brûlée & Crème Étoilée Pâtisserie Française de Montréal Ltée', 'Antidisestablishmentarianismmanufacturing']) {
    const all = side(name)
    assert.equal(all.join(' '), name)
    for (const l of all) assert.ok(l.length * 0.6 * size(all) <= 235, l)
  }
})

test('5. the two gradient labels on the Fieldwork assets page never share a line they cannot both fit', async () => {
  const E = await loadEngine()
  const { html } = await renderKitWhole({ theme: '42-fieldwork', what: 'book', design: { palette: { base: '#1F4E79', colors: ['#1F4E79', '#E9C46A', '#F4F6F8', '#060809', '#C8553D'] } }, projectName: 'Harbour & Co', free: false, plan: { id: 'pro' } }, E)
  const page = html.slice(html.indexOf('data-id="assets"'))
  const top = (label) => { const at = page.indexOf(label); assert.ok(at > 0, label); return Number(/.*top:([\d.]+)px/s.exec(page.slice(0, at))[1]) }
  assert.ok(Math.abs(top(' #1F4E79<') - top('Ink #060809<')) >= 14)
})

test('6. a piece off screen in a sideways strip is measured against the strip, not the window', async () => {
  const E = await loadEngine()
  const { html } = await renderKitWhole({ theme: '42-fieldwork', what: 'site', design: {}, projectName: 'Brûlée & Crème Étoilée Pâtisserie Française', free: false, plan: { id: 'pro' } }, E)
  const code = /const room=e=>\{[\s\S]*?\};\n/.exec(html)[0]
  const strip = { scrollLeft: 0, scrollWidth: 5000, offsetWidth: 1200, getBoundingClientRect: () => ({ left: 0, right: 1200, width: 1200 }) }
  const piece = { offsetWidth: 400, parentElement: strip, getBoundingClientRect: () => ({ left: 3000, right: 3400, width: 400 }) }
  const room = new Function('innerWidth', 'document', 'getComputedStyle', `${code}return room`)(1200, { body: {} }, (b) => ({ overflowX: b === strip ? 'auto' : 'visible', display: 'block', paddingRight: '0', borderRightWidth: '0' }))
  assert.equal(room(piece), 3400)
})

test('7. a very long logo drawing never holds the export up', () => {
  for (const n of [40000, 200000]) for (const svg of [`<svg><g transform="${'a'.repeat(n)}"></g></svg>`, `<svg><g ${'a'.repeat(n)}></g></svg>`, `<svg><style>${'a'.repeat(n)}</style><path fill="#fff"/></svg>`]) {
    const start = performance.now()
    flatLogo(svg); allWhite(svg)
    assert.ok(performance.now() - start < 400, `${n} letters took ${Math.round(performance.now() - start)} ms`)
  }
})

test('8. the free kit holds the same groups of code as before: no brand, tint or status groups in tokens.json, no ramps in the website', async () => {
  const tint = { scale: ['#FFFFFF', '#085FAB', '#000000'], from: '#085FAB' }
  const design = { palette: { base: '#085FAB', colors: ['#085FAB', '#C9563C', '#F3F0E8', '#12263A'] }, tints: tint }
  const read = async (free) => {
    const { zip } = await buildKit('45-uil4b', { free, design })
    const file = (re) => { const e = zipEntries(zip).find((x) => re.test(x.name)), from = e.off + 30 + zip.readUInt16LE(e.off + 26) + zip.readUInt16LE(e.off + 28), raw = zip.subarray(from, from + e.comp); return (zip.readUInt16LE(e.off + 8) ? inflateRawSync(raw) : raw).toString('utf8') }
    return { colour: Object.keys(JSON.parse(file(/(^|\/)code\/tokens\.json$/)).colour), tints: JSON.parse(/id="brand">([\s\S]*?)<\/script>/.exec(file(/index\.html$/))[1]).tints.length }
  }
  assert.deepEqual(await read(true), { colour: ['light', 'dark'], tints: 0 })
  const pro = await read(false)
  assert.ok(pro.colour.includes('brand') && pro.tints > 0)
})

test('9. a detailed logo the app accepts does not hold the free kit up', async () => {
  const pt = (r, t) => `${(60 + r * Math.cos(t)).toFixed(3)} ${(60 + r * Math.sin(t)).toFixed(3)}`
  const rays = Array.from({ length: 395 }, (_, i) => { const a = (i / 395) * 2 * Math.PI; return `<path d="M${pt(34, a - 0.08)}L${pt(56, a)}L${pt(34, a + 0.08)}Z"/>` }).join('')
  const kit = async (inner) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><g fill="#B4451F"><circle cx="60" cy="60" r="26"/>${inner}</g></svg>`
    const design = { palette: { base: '#B4451F', colors: ['#B4451F', '#1B1F1C', '#F4F1EA'] }, logo: { src: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}` } }
    // the work done, not the wait: other test files share the machine
    const start = process.cpuUsage()
    await buildKit('45-uil4b', { free: true, design })
    const { user, system } = process.cpuUsage(start)
    return (user + system) / 1000
  }
  await kit('')
  const plain = await kit(''), detailed = await kit(rays)
  assert.ok(detailed < plain * 18 + 1000, `plain ${Math.round(plain)} ms, detailed ${Math.round(detailed)} ms`)
})
