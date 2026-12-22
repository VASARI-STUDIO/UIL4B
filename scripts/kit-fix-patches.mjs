// Fixes to drawn kit pages, applied after the slot and edit patches (scripts/sync-v2-kits.mjs), so the next sync keeps them.
// [file under the copy, what to find, what to put]
const P14 = '03_themes/45_uil4b/pages14.js'
const BOLD = '03_themes/38_foundry/bold.js'
const MARK_END = "theme.hooks.mark(S, ink, ink, 'bm')}</div>`);"

export const FIX_PATCHES = [
  // Toolbook palette: a colour's line is printed whole or not at all, never cut mid sentence
  [P14, "const one = sel === 2 ? clipLines(th, sentence(job), Ty.lab, tw, 1) : '';   // a role cut to a single stray word says nothing: it is dropped",
    "const one = sel === 2 ? clipLines(th, sentence(job), Ty.lab, tw, 2) : '';   // a sentence that does not fit whole is dropped"],
  [P14, "sel === 2 ? (one.split(' ').length < 2 && one !== sentence(job) ? '' : one) : clipLines(th, job, Ty.lab, tw, 3)",
    "sel === 2 ? (one === sentence(job) ? one : '') : clipLines(th, job, Ty.lab, tw, 8)"],
  // Foundry mark page: the page number sits on its own patch of the page's ground, whatever part of the mark is behind it
  [BOLD, 'export const mark = page(firstColour, (P, g, theme, K) => {', 'export const mark = page(firstColour, (P, g, theme, K, ctx) => {'],
  [BOLD, MARK_END, `${MARK_END}\n  if (!ctx.single) s += rect(P, { fixed: true, x: g.right - 68, y: a4 ? 1088 : 684, w: 68, h: 24, r: 999, bg: P.ground });`],
  // Foundry grid page: the field label is read through the column overlay, so it takes the ink
  ['03_themes/38_foundry/pages.js', "size: 12, c: 'quiet', h: 'Email' }) + rect(P, { x: bx + 32", "size: 12, c: 'ink', h: 'Email' }) + rect(P, { x: bx + 32"],
]
