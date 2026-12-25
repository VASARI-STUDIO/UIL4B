// Draws the homepage showcase's pages from the export engine itself: today's guideline kits, each filled in with one of the
// sample brands. Every page takes the path a project's own export takes (renderKitWhole), so it is what the kit really makes.
//
//   node scripts/render-home-showcase.mjs --out <folder> [--all] [--only <slot id>]
//
// Writes <out>/<slot id>/<page id>.png for the pages src/components/home/showcaseImages.js lists (--all: every page of the book).
// scripts/shrink-home-showcase.py turns the PNGs into the sizes the homepage loads.
import { mkdirSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { loadEngine, renderKitWhole } from '../api/_lib/exportThemeRoute.js'
import { TTF_FAMILIES } from '../api/_lib/exportThemes/fontCatalogue.js'
import { BRANDS } from '../api/_lib/exportThemes/brands/index.js'
import { loadBrand } from '../api/_lib/exportThemes/engine/brand.js'
import { makeLogo } from '../api/_lib/exportThemes/engine/logo.js'
import { SHOWCASE_KINDS, SHOWCASE_SLOTS } from '../src/components/home/showcaseImages.js'
import { colorName } from '../src/utils/paletteNames.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined }
const out = resolve(root, arg('--out'))
const all = process.argv.includes('--all')
const only = arg('--only')

const engine = await loadEngine()

/** A sample brand as a project: its name, line, colours, typefaces and mark, and nothing a project could not hold. */
function projectOf(slug) {
  const { data } = BRANDS[slug]
  const ctx = loadBrand(data, engine.loaders)
  const { display, body } = data.fonts
  // The engine measures from the families it holds as .ttf, by name.
  for (const f of [display, body]) TTF_FAMILIES[f.family] ??= { file: f.file.replace(new RegExp(`-${f.weights[0]}$`), ""), weights: f.weights }
  const lead = data.colours.find((c) => c.role === 'action')
  const colours = [lead, ...data.colours.filter((c) => c !== lead)]
  return {
    colours,
    design: {
      identity: { name: data.name, line: data.lines.primary, description: data.description },
      palette: { base: lead.hex, harmony: 'auto', colors: colours.map((c) => c.hex) },
      fonts: {
        heading: { family: display.family, weight: display.weights[0], category: 'sans-serif' },
        body: { family: body.family, weight: 400, category: 'sans-serif' },
      },
      logo: { src: `data:image/svg+xml;base64,${Buffer.from(makeLogo(ctx).svg('symbol')).toString('base64')}` },
    },
  }
}

const browser = await chromium.launch()
for (const slot of SHOWCASE_SLOTS) {
  if (only && slot.id !== only) continue
  const { design, colours } = projectOf(slot.brandId)
  const book = await renderKitWhole({ theme: slot.kitId, what: 'book', design, projectName: design.identity.name, size: slot.page, free: slot.tier === 'free' }, engine)
  // The engine names a colour from its hex; the sample brand has its own name for it.
  const html = colours.reduce((h, c) => h.replaceAll(colorName(c.hex), c.name), book.html)
  const page = await browser.newPage({ viewport: { width: book.size.w, height: book.size.h }, deviceScaleFactor: 1.5 })
  await page.setContent(html, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  const sections = await page.$$('section.pg')
  if (sections.length !== book.ids.length) throw new Error('page count mismatch')
  const want = all ? book.ids : SHOWCASE_KINDS.map((k) => slot.pages[k.id])
  const dir = join(out, slot.id)
  mkdirSync(dir, { recursive: true })
  for (const id of new Set(want)) {
    const i = book.ids.indexOf(id)
    if (i < 0) throw new Error(`${slot.id}: no page ${id} in ${book.ids.join(',')}`)
    await sections[i].screenshot({ path: join(dir, `${id}.png`) })
  }
  await page.close()
  console.log(slot.id, book.ids.join(' '))
}
await browser.close()
