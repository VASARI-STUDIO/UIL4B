// Renders the two UI L4B application pages the homepage's third export card shows as covers (a style guide page and an icons page),
// from the same export engine and design as scripts/render-home-kit-pages.mjs.
//
//   node scripts/render-uil4b-guide-covers.mjs --out <folder for the PNGs> [--portrait id,id] [--landscape id,id]
//
// Writes <out>/p/<id>.png (A4 portrait pages) and <out>/l/<id>.png (the book's default 16:9 pages).
import { mkdirSync, readFileSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { loadEngine, renderKitWhole } from '../api/_lib/exportThemeRoute.js'
import { TTF_FAMILIES } from '../api/_lib/exportThemes/fontCatalogue.js'
import { colorName } from '../src/utils/paletteNames.js'
import { BRAND, BLUE, INK, IVORY, WHITE, BLUE_700, TYPE, COLOUR_NAMES } from '../src/components/home/uil4bKit.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt }
const out = resolve(arg('--out'))
const logo = readFileSync(join(root, 'public/brand/uil4b/ui-l4b-symbol-black.svg'), 'utf8')

const design = {
  identity: { name: BRAND, line: 'Build the kit once', description: 'A workspace for brand and UI kits.' },
  palette: { base: BLUE, harmony: 'auto', colors: [BLUE, INK, IVORY, WHITE, BLUE_700] },
  fonts: {
    heading: { family: TYPE.family, weight: TYPE.headingWeight, category: 'sans-serif' },
    body: { family: TYPE.family, weight: 400, category: 'sans-serif' },
  },
  logo: { src: `data:image/svg+xml;base64,${Buffer.from(logo).toString('base64')}` },
}
const named = (html) => Object.entries(COLOUR_NAMES).reduce((h, [hex, name]) => h.replaceAll(colorName(hex), name), html)
TTF_FAMILIES['Instrument Sans'] = { file: 'InstrumentSans', weights: [400, 500, 600] }
const engine = await loadEngine()
const browser = await chromium.launch()

for (const [size, ids, sub] of [
  ['a4-portrait', arg('--portrait', 'mark,type,colour-roles,files').split(','), 'p'],
  [undefined, arg('--landscape', 'colour-roles,type,palette').split(','), 'l'],
]) {
  const book = await renderKitWhole({ theme: arg('--theme', '45-uil4b'), what: 'book', design, projectName: BRAND, size, free: false }, engine)
  const page = await browser.newPage({ viewport: { width: book.size.w, height: book.size.h }, deviceScaleFactor: 2 })
  await page.setContent(named(book.html), { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  mkdirSync(join(out, sub), { recursive: true })
  const sections = await page.$$('section.pg')
  for (const id of ids) {
    const at = book.ids.indexOf(id)
    if (at < 0) throw new Error('page not in book: ' + book.ids.join(','))
    await sections[at].screenshot({ path: join(out, sub, `${id}.png`) })
  }
  await page.close()
}
await browser.close()
