// Fixes to drawn kit pages, applied after the slot and edit patches (scripts/sync-v2-kits.mjs), so the next sync keeps them.
// [file under the copy, what to find, what to put]
import { readFileSync } from 'node:fs'

const BOLD = '03_themes/38_foundry/bold.js'
const MARK_END = "theme.hooks.mark(S, ink, ink, 'bm')}</div>`);"

// A page file with no source in the kits folder: the committed copy is its source, so a sync writes it back as it is.
const ownPage = (file) => [file, null, readFileSync(new URL(`../api/_lib/exportThemes/fonts/v2/${file}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')]
const T45 = '03_themes/45_uil4b'
const P14 = `${T45}/pages14.js`
const exported = (find) => [P14, find, `export ${find}`]

export const FIX_PATCHES = [
  // Toolbook palette page: drawn in pages19.js, which takes its chrome helpers from pages14.js
  ownPage(`${T45}/pages19.js`),
  // Toolbook's tool-only pages (status colours), in no book list; drawn with pages19.js's helpers
  ownPage(`${T45}/pages20.js`),
  [P14, /\/\/ =+ palette\n[\s\S]*?(?=\/\/ =+ colour-roles)/, ''],
  [P14, 'const nc = (h) =>', 'export { markModel };\nexport const nc = (h) =>'],
  exported('function runHead('), exported('const folio = (P, ctx, G, colour, inset = G.m)'), exported('const section = (g, ctx'),
  exported('const partName = (ctx)'), exported('const markAt = (P, th'), exported('function titleBlock('),
  [`${T45}/pages.js`, 'plain, cover, palette, GROUNDS', 'plain, cover, GROUNDS'],
  [`${T45}/pages.js`, "import { PAGES as P18 } from './pages18.js';   // files", "import { PAGES as P18 } from './pages18.js';   // files\nimport { PAGES as P19 } from './pages19.js';   // palette"],
  [`${T45}/pages.js`, "cover, palette, 'colour-roles'", "cover, 'colour-roles'"],
  [`${T45}/pages.js`, '...P18, ...BOLD_PAGES', '...P18, ...P19, ...BOLD_PAGES'],
  [`${T45}/pages.js`, "import { PAGES as P19 } from './pages19.js';   // palette", "import { PAGES as P19 } from './pages19.js';   // palette\nimport { PAGES as P20 } from './pages20.js';   // tool-only pages"],
  [`${T45}/pages.js`, '...P19, ...BOLD_PAGES', '...P19, ...P20, ...BOLD_PAGES'],
  [`${T45}/index.js`, "css: () => '.t{text-wrap:pretty}',", `css: () => '.t{text-wrap:pretty}'
    // the outlined tag on a colour the kit added to the person's own; drawn by CSS, so no name's text holds it
    + '.added{text-align:left;padding-left:10px}.added-start{padding-left:0}'
    + '.added::after{content:"Added by the kit";display:inline-block;padding:0 7px;border:1px solid currentColor;border-radius:4px;font-family:inherit;font-size:13px;line-height:18px;font-weight:500;white-space:nowrap}',`],
  // Foundry mark page: the page number sits on its own patch of the page's ground, whatever part of the mark is behind it
  [BOLD, 'export const mark = page(firstColour, (P, g, theme, K) => {', 'export const mark = page(firstColour, (P, g, theme, K, ctx) => {'],
  [BOLD, MARK_END, `${MARK_END}\n  if (!ctx.single) s += rect(P, { fixed: true, x: g.right - 68, y: a4 ? 1088 : 684, w: 68, h: 24, r: 999, bg: P.ground });`],
  // Foundry grid page: the field label is read through the column overlay, so it takes the ink
  ['03_themes/38_foundry/pages.js', "size: 12, c: 'quiet', h: 'Email' }) + rect(P, { x: bx + 32", "size: 12, c: 'ink', h: 'Email' }) + rect(P, { x: bx + 32"],
  // File names: a brand name's accents become plain letters, not gaps
  ["03_themes/45_uil4b/pages3.js", "import { tx, t, rect, esc, sc, frame, page, panel, contrast, toolLabel, CONTENT_TOP, C, DEVICE, SCALE, ICON } from './tokens.js';",
    "import { plainLetters } from '../../../../../../../src/config/kitLetters.js';\nimport { tx, t, rect, esc, sc, frame, page, panel, contrast, toolLabel, CONTENT_TOP, C, DEVICE, SCALE, ICON } from './tokens.js';"],
  ["03_themes/45_uil4b/pages3.js", "const slug = (s) => String(s).toLowerCase().replace",
    "const slug = (s) => plainLetters(s).replace"],
  ["03_themes/45_uil4b/pages9.js", "import { readdirSync } from 'node:fs';",
    "import { plainLetters } from '../../../../../../../src/config/kitLetters.js';\nimport { readdirSync } from 'node:fs';"],
  ["03_themes/45_uil4b/pages9.js", "const slugOf = (s) => String(s).toLowerCase().replace",
    "const slugOf = (s) => plainLetters(s).replace"],
  ["08_v2_book/lib/site/facts.js", "import { esc } from '../blocks.js';",
    "import { plainLetters } from '../../../../../../../../src/config/kitLetters.js';\nimport { esc } from '../blocks.js';"],
  ["08_v2_book/lib/site/facts.js", "export const slug = (s) => String(s).toLowerCase().replace",
    "export const slug = (s) => plainLetters(s).replace"],
]
