// Builds the Export menu's sample websites: public/previews/kits/<kit>.html, one self-contained page per guideline kit, drawn from the
// kit's sample brand (a plain object in brand-sample.js) by the same assemble() the customer's page goes through, so the escaping and the
// page's CSP hash are the app's own. Fonts are inlined, so the page works inside a sandboxed frame with no network.
//
//   node scripts/build-export-kit-samples.mjs --from <folder holding 01_toolbook ... 04_daybook, each with brand-sample.js>
//
// The sample pictures (public/export-kits/<kit>/<shape>/pNN.webp) come from scripts/shrink-export-kit-samples.py.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { assemble } from '../api/_lib/exportThemes/v2/brandData.js'
import { KIT_MENU } from '../src/config/exportKitMenu.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const from = process.argv[process.argv.indexOf('--from') + 1]
if (!from || from.startsWith('--')) { console.error('usage: --from <folder with the four brand-sample.js folders>'); process.exit(1) }
const FOLDER = { toolbook: '01_toolbook', foundry: '02_foundry', fieldwork: '03_fieldwork', daybook: '04_daybook' }
const KIT_DIR = { '45-uil4b': '45_uil4b', '38-foundry': '38_foundry', '42-fieldwork': '42_fieldwork', '43-daybook': '43_daybook' }

for (const kit of KIT_MENU) {
  const sandbox = { window: {} }
  vm.runInNewContext(readFileSync(join(from, FOLDER[kit.slug], 'brand-sample.js'), 'utf8'), sandbox)
  const data = sandbox.window.BRANDS.sample
  const fontDir = join(root, 'api/_lib/exportThemes/fonts/v2/03_themes', KIT_DIR[kit.id], 'fonts')
  const inline = (font) => font && Array.isArray(font.files) && font.files.forEach((f) => {
    const name = String(f.src).split('/').pop()
    f.src = `data:font/woff2;base64,${readFileSync(join(fontDir, name)).toString('base64')}`
  })
  inline(data.font)
  inline(data.font?.text)
  // A sample, not a page to find: /previews/ stays framable on the live site, and search engines stay out.
  const html = assemble(readFileSync(join(root, 'api/_lib/exportThemes/fonts/v2/sites', `${kit.id}.html`), 'utf8'), data)
    .replace('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"')
  mkdirSync(join(root, 'public/previews/kits'), { recursive: true })
  writeFileSync(join(root, 'public/previews/kits', `${kit.slug}.html`), html)
  console.log(kit.slug, `${(html.length / 1024).toFixed(0)} KB`)
}
