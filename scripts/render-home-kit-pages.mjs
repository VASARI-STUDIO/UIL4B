// Renders the homepage's kit pictures from the export engine itself, for UI L4B's own brand (src/components/home/uil4bKit.js).
// Each page is a real page of the kit's book (renderKitWhole, the path the Export menu's wall takes), screenshotted in headless
// Chromium. scripts/shrink-home-kit-pages.py turns the PNGs into the WebP sizes the homepage loads.
//
//   node scripts/render-home-kit-pages.mjs --out <folder for the PNGs> [--guide-pages cover,palette,scale] [--only guide]
//
// Writes <out>/<folder>/pNN.png for the Studio kits (Foundry, Fieldwork: 1920x1080), <out>/guide/gN.png (16:9 pages of the Toolbook kit,
// in the colours and faces the hero loop ends on),
// <out>/kit/ui-kit.png (the top of its website) and <out>/pages.json, which lists the page ids drawn.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { loadEngine, renderKitWhole } from '../api/_lib/exportThemeRoute.js'
import { TTF_FAMILIES } from '../api/_lib/exportThemes/fontCatalogue.js'
import { colorName } from '../src/utils/paletteNames.js'
import { BRAND, BLUE, INK, IVORY, WHITE, BLUE_700, TYPE, COLOUR_NAMES, LOOP_NAMES, LOOP_PALETTES } from '../src/components/home/uil4bKit.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined }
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

// The hero loop's kit: its last palette, the heading face it picks and the body face it keeps.
const loopDesign = {
  ...design,
  palette: { base: BLUE, harmony: 'auto', colors: LOOP_PALETTES.at(-1) },
  fonts: { ...design.fonts, body: { family: 'IBM Plex Sans', weight: 400, category: 'sans-serif' } },
}

// [export theme, output folder]
const KITS = [['38-foundry', 'uil4b-foundry'], ['42-fieldwork', 'uil4b-fieldwork']]
// The export names every colour from its hex ("Modernist Cerulean"); the kit calls its own colours L4B Blue, Ink, Ivory and so on, so each
// generated name is swapped for the kit's. Nothing else in the page is touched.
const named = (html) => Object.entries({ ...LOOP_NAMES, ...COLOUR_NAMES }).reduce((h, [hex, name]) => h.replaceAll(colorName(hex), name), html)
// The engine outlines and measures from the families it holds as .ttf; Instrument Sans is in its fonts folder at these weights but not in
// that list, so it would be drawn as a stand-in. Listed here for this render only.
TTF_FAMILIES['Instrument Sans'] = { file: 'InstrumentSans', weights: [400, 500, 600] }
TTF_FAMILIES['IBM Plex Sans'] ??= { file: 'IBMPlexSans', weights: [400, 500, 600] }
const engine = await loadEngine()
const browser = await chromium.launch()
const listed = {}

async function shootBook(theme, size, dir, scale, pick, of = design) {
  const book = await renderKitWhole({ theme, what: 'book', design: of, projectName: BRAND, size, free: false }, engine)
  const page = await browser.newPage({ viewport: { width: book.size.w, height: book.size.h }, deviceScaleFactor: scale })
  await page.setContent(named(book.html), { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  mkdirSync(dir, { recursive: true })
  const sections = await page.$$('section.pg')
  if (sections.length !== book.ids.length) throw new Error('page count mismatch')
  const want = pick ? pick.map((id) => book.ids.indexOf(id)) : book.ids.map((_, i) => i)
  let n = 0
  for (const i of want) {
    if (i < 0) throw new Error(`page not in book: ${book.ids.join(',')}`)
    n += 1
    await sections[i].screenshot({ path: join(dir, pick ? `g${n}.png` : `p${String(n).padStart(2, '0')}.png`) })
  }
  await page.close()
  return pick || book.ids
}

const only = arg('--only')
if (!only) for (const [theme, folder] of KITS) listed[folder] = await shootBook(theme, undefined, join(out, folder), 1.5)
const guide = (arg('--guide-pages') || 'cover,palette,type').split(',')
listed.guide = await shootBook('45-uil4b', '16x9', join(out, 'guide'), 1.5, guide, loopDesign)
if (only) { await browser.close(); console.log(listed.guide.join(' ')); process.exit(0) }

const site = await renderKitWhole({ theme: '45-uil4b', what: 'site', design, projectName: BRAND, free: false }, engine)
const sp = await browser.newPage({ viewport: { width: 870, height: 402 }, deviceScaleFactor: 2 })
await sp.setContent(named(site.html), { waitUntil: 'load' })
await sp.evaluate(() => document.fonts.ready)
mkdirSync(join(out, 'kit'), { recursive: true })
await sp.screenshot({ path: join(out, 'kit/ui-kit.png') })
await sp.close()

// The export cards: the kit website's first screen (the HTML brand book) and the heading --screen-text names (its In use section), at 1000x625 and 880x495.
const wp = await browser.newPage({ viewport: { width: 1000, height: 625 }, deviceScaleFactor: 2 })
await wp.setContent(named(site.html), { waitUntil: 'load' })
await wp.evaluate(() => document.fonts.ready)
await wp.screenshot({ path: join(out, 'kit/book-screen.png') })
if (process.argv.includes('--site-full')) await wp.screenshot({ path: join(out, 'kit/site-full.png'), fullPage: true })
const target = arg('--screen-text')
if (target) {
  const sp2 = await browser.newPage({ viewport: { width: 1200, height: 675 }, deviceScaleFactor: 2 })
  await sp2.setContent(named(site.html), { waitUntil: 'load' })
  await sp2.evaluate(() => document.fonts.ready)
  const top = await sp2.evaluate((text) => { const el = [...document.querySelectorAll('h1,h2,h3')].find((e) => e.textContent.trim() === text); return el.getBoundingClientRect().top + window.scrollY }, target)
  await sp2.screenshot({ path: join(out, 'kit/kit-screen.png'), fullPage: true, clip: { x: 0, y: Math.max(0, top - 24), width: 1200, height: 675 } })
}
await browser.close()
writeFileSync(join(out, 'pages.json'), JSON.stringify(listed, null, 1))
console.log(Object.entries(listed).map(([k, v]) => `${k}: ${v.length} pages`).join('\n'))
