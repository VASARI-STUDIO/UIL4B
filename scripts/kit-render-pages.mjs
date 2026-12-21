// Draws every page of a v2 kit, one section of HTML per page, in the two shapes a book comes in:
//   'sample'   the kit's own sample brand, as the kit draws it with no project behind it
//   'project'  a project's brand laid over the kit (the book a customer exports)
// Shared by the slot registry builder (kit-slot-registry.mjs) and the checks that read the drawn pages.
import { loadEngine, siteBrand } from '../api/_lib/exportThemeRoute.js'
import { v2Theme } from '../api/_lib/exportThemes/v2/index.js'
import { buildDoc } from '../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/doc.js'
import { pages as pageList } from '../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/pagelist.js'
import { DESIGN, KITS } from './kit-zip-trees.mjs'

export { KITS }
export const SIZES = ['wide', 'a4']
export const SHAPES = ['sample', 'project']
const FOLDER = { '38-foundry': '38_foundry', '42-fieldwork': '42_fieldwork', '43-daybook': '43_daybook', '45-uil4b': '45_uil4b' }

const SECTION = /<section\b[^>]*\bclass="(?:[^"]*\s)?pg(?:\s[^"]*)?"[\s\S]*?(?=<section\b[^>]*\bclass="(?:[^"]*\s)?pg|<script>|<\/body>)/g

async function themeFor(kit, shape, own = {}) {
  if (shape === 'project') {
    const E = await loadEngine()
    const base = own.design || DESIGN
    const design = own.line ? { ...base, identity: { line: own.line, description: own.about ?? own.line } } : base
    const brand = siteBrand(E.projectToBrand({ design, projectName: own.name || 'Plain Co' }))
    // `colourNames`: each colour (labels left out, as the kit's brand does) gets the name it returns, so a probe can see where a name is drawn
    if (own.colourNames) { let k = 0; for (const c of brand.colours) if (c.role !== 'label') c.name = own.colourNames(k++) }
    return v2Theme(kit, brand, design)
  }
  return (await import(`../api/_lib/exportThemes/fonts/v2/03_themes/${FOLDER[kit]}/index.js`)).default
}

/** [{ id, html }] for every page of the kit, in book order, for one shape ('sample' | 'project') and size ('wide' | 'a4').
 *  `own` ({ name, line }) sets a project's own words for the 'project' shape. */
export async function renderKitPages(kit, shape, size, own) {
  const theme = await themeFor(kit, shape, own)
  const doc = buildDoc(theme, { size, edition: 'pro' })
  const ids = pageList(theme).PRO
  const sections = doc.html.match(SECTION) || []
  if (sections.length !== ids.length) throw new Error(`${kit}/${shape}/${size}: ${sections.length} sections for ${ids.length} pages`)
  const out = sections.map((html, i) => ({ id: ids[i], html }))
  out.theme = theme
  return out
}
