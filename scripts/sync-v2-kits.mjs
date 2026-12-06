#!/usr/bin/env node
// Copies the v2 guideline kits (the book library and its themes) into api/_lib/exportThemes/fonts/v2, which the export route serves
// through api/_lib/exportThemes/v2/index.js. They read fonts and pictures from disk, and the font folder is the one the function bundle carries. Run it again after the kits change; it replaces the copied folders whole.
//
//   node scripts/sync-v2-kits.mjs --from <kits folder>
//
// <kits folder> holds 08_v2_book/lib, 03_themes/<theme> and 05_board/16_kit_images_2026_12_01/<theme>. Backups (*.pre-*), renders,
// logs and shell scripts are not copied. The patches below make the copy run inside the app; each must match exactly once, so a
// change to the source that moves one stops the sync rather than shipping an unpatched file.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

export const V2_THEME_FOLDERS = ['38_foundry', '39_dispatch', '40_doorlist', '41_harvest', '42_fieldwork', '43_daybook']
const IMAGES = '05_board/16_kit_images_2026_12_01'
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'api', '_lib', 'exportThemes', 'fonts', 'v2')

// Code, fonts, licences and pictures only.
const KEEP = /\.(m?js|woff2?|ttf|otf|txt|webp|png|jpe?g|svg)$/i
const SKIP = /\.pre-|^_out$|^0\d_contact_sheet|\.(log|prompt\.txt|run\.out|shot\.txt)$|(^|[\\/])README/i

// [file under the copy, what to find, what to put]
const PATCHES = [
  // opentype.js from the app's own dependencies, not a checkout path
  ['08_v2_book/lib/brand/fit.js', /const NODE_MODULES = '[^']*';\n/, ''],
  ['08_v2_book/lib/brand/fit.js', "createRequire(NODE_MODULES + 'x.js')", 'createRequire(import.meta.url)'],
  ['08_v2_book/lib/site/downloads.js', /const UIL4B = '[^']*';/, 'const UIL4B = import.meta.url;'],
  // a face whose substitution tables opentype.js cannot read sets the wordmark as text instead of failing the whole site
  ['08_v2_book/lib/site/downloads.js', 'const wm = wordmark(theme, font, name, size, x0, H, fg)',
    'const wm = (() => { try { return wordmark(theme, font, name, size, x0, H, fg); } catch { return wordmark(theme, null, name, size, x0, H, fg); } })()'],
  // Dispatch sets its line as two sentences; a project's line of one sentence sets the second row empty instead of "undefined"
  ['03_themes/39_dispatch/restyle.js', /const lineOf = \(B\) => (B\.line\.split\([^\n]*\));/,
    "const lineOf = (B) => { const p = $1; return p.length > 1 ? p : [p[0], '']; };"],
  // The project's name is user text: escaped wherever a kit writes it into markup (the document title, the logo files, the covers)
  ['08_v2_book/lib/doc.js', "import { defaults } from './pages.js';", "import { defaults } from './pages.js';\nimport { esc } from './blocks.js';"],
  ['08_v2_book/lib/doc.js', '<title>${theme.brand.name} Visual guidelines</title>', '<title>${esc(theme.brand.name)} Visual guidelines</title>'],
  ['08_v2_book/lib/site/downloads.js', "import { slug } from './facts.js';", "import { slug } from './facts.js';\nimport { esc } from '../blocks.js';"],
  ['08_v2_book/lib/site/downloads.js', 'fill="${fg}">${text}</text>` };', 'fill="${fg}">${esc(text)}</text>` };'],
  ['08_v2_book/lib/site/downloads.js', "sym.replace('<svg ', `<svg role=\"img\" aria-label=\"${label}\" `)", "sym.replace('<svg ', `<svg role=\"img\" aria-label=\"${esc(label)}\" `)"],
  ['08_v2_book/lib/site/downloads.js', '`<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}" width=', '`<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(label)}" width='],
  ['03_themes/40_doorlist/index.js', 'base: 345, size: 272, line: 272, c: C.stock, html: `<span data-bleed>${nm.slice(0, k)}</span>`', 'base: 345, size: 272, line: 272, c: C.stock, html: `<span data-bleed>${esc(nm.slice(0, k))}</span>`'],
  ['03_themes/40_doorlist/index.js', 'base: 556, size: 272, line: 272, c: C.stock, html: `<span data-bleed>${nm.slice(k)}</span>`', 'base: 556, size: 272, line: 272, c: C.stock, html: `<span data-bleed>${esc(nm.slice(k))}</span>`'],
  ['03_themes/40_doorlist/index.js', 'base: 440, size: 208, line: 208, c: C.stock, html: `<span data-bleed>${nm.slice(0, k)}</span>`', 'base: 440, size: 208, line: 208, c: C.stock, html: `<span data-bleed>${esc(nm.slice(0, k))}</span>`'],
  ['03_themes/40_doorlist/index.js', 'base: 648, size: 208, line: 208, c: C.stock, html: `<span data-bleed>${nm.slice(k)}</span>`', 'base: 648, size: 208, line: 208, c: C.stock, html: `<span data-bleed>${esc(nm.slice(k))}</span>`'],
  ['03_themes/42_fieldwork/pages.js', 'html: `${theme.brand.name}<br>Visual guidelines`', 'html: `${esc(theme.brand.name)}<br>Visual guidelines`'],
  // A kit whose every page is in a section (Daybook opens on its cover inside section 1) has no front matter: the site leaves that group out
  ['08_v2_book/lib/site/shell.js', "const groups = [{ key: 'front', n: '', name: 'Front', pages: front, from: front[0].folio, to: front[front.length - 1].folio },",
    "const groups = [...(front.length ? [{ key: 'front', n: '', name: 'Front', pages: front, from: front[0].folio, to: front[front.length - 1].folio }] : []),"],
  // Dispatch's proportion page sets two shares big by colour name; a project's colours have their own names, so it sets the two largest
  ['03_themes/39_dispatch/restyle2.js', 'const c = cs.find((q) => q.name === n), y = 264 + i * 160;',
    'const c = cs.find((q) => q.name === n) || cs[i], y = 264 + i * 160; if (!c) return; n = c.name;'],
]
// The product name as it is written in visible copy.
const CREDIT = [[/Made with UI L4B/g, 'Made with UI L4B'], [/MADE WITH UIL4B/g, 'MADE WITH UI L4B']]

function copyTree(from, to, ok = () => true) {
  if (!existsSync(from)) return 0
  let n = 0
  for (const name of readdirSync(from)) {
    const src = join(from, name)
    if (SKIP.test(name)) continue
    if (statSync(src).isDirectory()) { n += copyTree(src, join(to, name), ok); continue }
    if (!KEEP.test(name) || !ok(name)) continue
    mkdirSync(to, { recursive: true })
    cpSync(src, join(to, name))
    n++
  }
  return n
}

function patch(file, find, put) {
  const p = join(OUT, file)
  const src = readFileSync(p, 'utf8')
  const hits = typeof find === 'string' ? src.split(find).length - 1 : (src.match(new RegExp(find.source, find.flags.replace('g', '') + 'g')) || []).length
  if (hits !== 1) throw new Error(`patch for ${file} matched ${hits} times; check the source`)
  writeFileSync(p, src.replace(find, put))
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.js$/.test(name)) out.push(p)
  }
  return out
}

function main() {
  const at = process.argv.indexOf('--from')
  const from = at > 0 ? process.argv[at + 1] : process.env.V2_KITS_FROM
  if (!from || !existsSync(join(from, '08_v2_book', 'lib'))) {
    console.error('usage: node scripts/sync-v2-kits.mjs --from <folder holding 08_v2_book, 03_themes and 05_board>')
    process.exit(1)
  }
  for (const sub of ['08_v2_book', '03_themes', '05_board']) rmSync(join(OUT, sub), { recursive: true, force: true })
  let n = copyTree(join(from, '08_v2_book', 'lib'), join(OUT, '08_v2_book', 'lib'))
  for (const t of V2_THEME_FOLDERS) {
    n += copyTree(join(from, '03_themes', t), join(OUT, '03_themes', t))
    // the kit image folder, for a theme that reads it (masters are the sources of the webp files, not served)
    if (walk(join(OUT, '03_themes', t)).some((p) => readFileSync(p, 'utf8').includes(IMAGES.split('/')[1]))) {
      n += copyTree(join(from, IMAGES, t), join(OUT, IMAGES, t), (name) => !/\.png$/i.test(name))
    }
  }
  for (const [file, find, put] of PATCHES) patch(file, find, put)
  for (const p of walk(OUT)) {
    const src = readFileSync(p, 'utf8')
    const next = CREDIT.reduce((s, [a, b]) => s.replace(a, b), src)
    if (next !== src) writeFileSync(p, next)
  }
  // No path into a checkout may survive in the copy.
  for (const p of walk(OUT)) if (/['"`][A-Z]:[\\/]/.test(readFileSync(p, 'utf8'))) throw new Error(`absolute path left in ${relative(OUT, p)}`)
  console.log(`copied ${n} files into ${relative(process.cwd(), OUT)}`)
}

main()
