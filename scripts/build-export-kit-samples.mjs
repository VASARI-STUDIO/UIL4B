// Builds the Export menu's sample websites: public/previews/kits/<kit>.html, one self-contained page per guideline kit. Each is the
// customer's website for that kit with UI L4B as the customer (scripts/export-templates/uil4b-project.mjs), drawn by the same
// renderV2SitePreview the export route's preview uses, so the escaping, the page's CSP hash and the inlined fonts are the app's own.
// The page works inside a sandboxed frame with no network.
//
//   node scripts/build-export-kit-samples.mjs [--kit <slug>]
//
// The sample pictures (public/export-kits/<kit>/<shape>/pNN.webp) come from scripts/export-templates/generate.mjs.

import { writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderV2SitePreview } from '../api/_lib/exportThemes/v2/index.js'
import { KIT_MENU } from '../src/config/exportKitMenu.js'
import { uil4bBrand, UIL4B_DESIGN } from './export-templates/uil4b-project.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const kitArg = process.argv.indexOf('--kit')
const onlyKit = kitArg > 0 ? process.argv[kitArg + 1] : null
const brand = uil4bBrand()

for (const kit of KIT_MENU) {
  if (onlyKit && kit.slug !== onlyKit) continue
  const { html: page } = await renderV2SitePreview({ theme: kit.id, brand, design: UIL4B_DESIGN, free: false })
  // A sample, not a page to find: /previews/ stays framable on the live site, and search engines stay out.
  const html = page.replace('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"')
  mkdirSync(join(root, 'public/previews/kits'), { recursive: true })
  writeFileSync(join(root, 'public/previews/kits', `${kit.slug}.html`), html)
  console.log(kit.slug, `${(html.length / 1024).toFixed(0)} KB`)
}
