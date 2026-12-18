// Patches to the copied kit files that give the helpers a slot id for the words they draw (see slotAttr in 08_v2_book/lib/blocks.js).
// sync-v2-kits.mjs runs them after its own patches and before the page files get their ids from kit-slot-ids.json.
// In the text below § stands for a backtick and ¤{ for ${, so the source reads as the code it produces.
const d = (s) => s.replaceAll('§', '`').replaceAll('¤{', '${')
const B = '08_v2_book/lib/blocks.js'
const P = (file, find, put) => [file, d(find), d(put)]

export const SLOT_PATCHES = [
  // swatch slab: the name, then each value row
  P(B, `if (o.name) s += t(P, { x: o.x + pad,`, `if (o.name) s += t(P, { id: o.id && o.id + '-name', x: o.x + pad,`),
  P(B, `rows.forEach((r, i) => { s += t(P, { x: o.x + pad,`, `rows.forEach((r, i) => { s += t(P, { id: o.id && o.id + '-row' + (i + 1), x: o.x + pad,`),
  // label / value list: each label and each value
  P(B, `s += t(P, { x: o.x, base: y + rh - 10,`, `s += t(P, { id: o.id && §¤{o.id}-label¤{i + 1}§, x: o.x, base: y + rh - 10,`),
  P(B, `s += t(P, { right: o.x + o.w, base: y + rh - 10,`, `s += t(P, { id: o.id && §¤{o.id}-value¤{i + 1}§, right: o.x + o.w, base: y + rh - 10,`),
  // figure caption
  P(B, `(o.caption ? t(P, { x: o.x, y: o.y + o.h + 8,`, `(o.caption ? t(P, { id: o.id && o.id + '-caption', x: o.x, y: o.y + o.h + 8,`),
  // button and pill labels
  P(B, `return §<div class="btn¤{kind === 'ring' ? ' ring' : ''}" style=`, `return §<div class="btn¤{kind === 'ring' ? ' ring' : ''}"¤{slotAttr(P, o, 'text')} style=`),
  P(B, `return §<div class="btn¤{ring}" style=`, `return §<div class="btn¤{ring}"¤{slotAttr(P, o, 'text')} style=`),
]

// A raw logo box a kit page writes itself takes the shared logo slot: logoSlot(P) gives the attributes.
const F = '03_themes/38_foundry/pages.js'
SLOT_PATCHES.push(
  P(B, `export const slotAttr = (P, o, type) => {`, `export const logoSlot = (P) => slotAttr(P, LOGO_SLOT, 'logo');\nexport const slotAttr = (P, o, type) => {`),
  P(F, `import { layout as brandLayout } from '../../08_v2_book/lib/brand/logo.js';`, `import { layout as brandLayout } from '../../08_v2_book/lib/brand/logo.js';\nimport { logoSlot } from '../../08_v2_book/lib/blocks.js';`),
  P(F, `§<div class="a lg" style="left:¤{g.margin}px;top:¤{g.a4 ? 24 : 23}px">¤{alone.html}`, `§<div class="a lg"¤{logoSlot(P)} style="left:¤{g.margin}px;top:¤{g.a4 ? 24 : 23}px">¤{alone.html}`),
  P(F, `: §<div class="a lg" style="left:¤{g.margin}px;top:¤{g.a4 ? 24 : 23}px"><span `, `: §<div class="a lg"¤{logoSlot(P)} style="left:¤{g.margin}px;top:¤{g.a4 ? 24 : 23}px"><span `),
  P(F, `const box = (x, y, inner, n, iw, ih) => §<div class="a" style=`, `const box = (x, y, inner, n, iw, ih) => §<div class="a"¤{logoSlot(P)} style=`),
)

// calls whose option object is chosen by a condition (t(P, cond ? {...} : {...})) take the id in both objects; a call with a computed key takes it by hand
SLOT_PATCHES.push(
  P(F, `§<div data-nocheck class="a lg" style="left:¤{lx}px;top:¤{ly}px">`, `§<div data-nocheck class="a lg"¤{logoSlot(P)} style="left:¤{lx}px;top:¤{ly}px">`),
  P(F, `t(P, ctx.free ? { right: X + W, y: sy + (a4 ? 14 : 20),`, `t(P, ctx.free ? { id: 'sliver', right: X + W, y: sy + (a4 ? 14 : 20),`),
  P(F, `: { right: X + W, y: sy + (a4 ? 14 : 20),`, `: { id: 'sliver', right: X + W, y: sy + (a4 ? 14 : 20),`),
  P(F, `t(P, a4 ? { f: 'm', x, y: yy + sh + 6 + j * 16,`, `t(P, a4 ? { id: 'token', f: 'm', x, y: yy + sh + 6 + j * 16,`),
  P(F, `: { f: 'm', x: x + cw / 2 - 60, w: 120, ta: 'center', y: yy + sh + 6 + j * 16,`, `: { id: 'token', f: 'm', x: x + cw / 2 - 60, w: 120, ta: 'center', y: yy + sh + 6 + j * 16,`),
  P(F, `t(P, a4 ? { f: 'd', x: 40, y: 96,`, `t(P, a4 ? { id: 'section', f: 'd', x: 40, y: 96,`),
  P(F, `: { f: 'd', x: 48, base: 600, size: ts,`, `: { id: 'section', f: 'd', x: 48, base: 600, size: ts,`),
  P(F, `t(P, i === 2 ? { right: colR, y: ty, size: 12, c: 'quiet', h } : { x: B.x + cx[i], y: ty, size: 12, c: 'quiet', h })`, `t(P, i === 2 ? { id: 'head' + (i + 1), right: colR, y: ty, size: 12, c: 'quiet', h } : { id: 'head' + (i + 1), x: B.x + cx[i], y: ty, size: 12, c: 'quiet', h })`),
  P(F, `t(P, mono ? { f: 'm', right: colR, base: tx + 18, size: 12, [hk]: col } : { right: colR, base: tx + 18, st: tab, [hk]: col })`, `t(P, mono ? { id: 'column', f: 'm', right: colR, base: tx + 18, size: 12, [hk]: col } : { id: 'column', right: colR, base: tx + 18, st: tab, [hk]: col })`),
  P(F, `t(P, { x: B.x + cx[3], y: tx, w: cw[3], c: 'quiet', [hk]: not })`, `t(P, { id: 'not', x: B.x + cx[3], y: tx, w: cw[3], c: 'quiet', [hk]: not })`),
  // Daybook's stamp reads the shop hours or the issue line: the book works it out
  P('03_themes/43_daybook/tokens.js', `return §<div class="a¤{cls ? ' ' + cls : ''}"¤{role ?`, `return §<div class="a¤{cls ? ' ' + cls : ''}" data-fixed¤{role ?`),
)

// Fieldwork's clear-space box is a raw logo box
SLOT_PATCHES.push(
  P('03_themes/42_fieldwork/pages2.js', `const lg = (P, kind, o) => logo(P, kind, o).replace('class="a lg"', 'class="a lg" data-nocheck');`, `import { logoSlot } from '../../08_v2_book/lib/blocks.js';\nconst lg = (P, kind, o) => logo(P, kind, o).replace('class="a lg"', 'class="a lg" data-nocheck');`),
  P('03_themes/42_fieldwork/pages2.js', `s += §<div class="a" data-nocheck style="left:¤{fx + 32}px;`, `s += §<div class="a" data-nocheck¤{logoSlot(P)} style="left:¤{fx + 32}px;`),
)

// Toolbook's running head draws the brand name and the section in one box: the name is the shared slot, the section is the page's own.
// The box itself is not a slot (the two spans inside it are), so the call is marked fixed with no id.
const RUN = ['03_themes/45_uil4b/pages12.js', '03_themes/45_uil4b/pages14.js']
const SPANS = [
  `§<span>¤{esc(th.brand.name)}</span>¤{o.part ? §<span style="color:¤{o.c2 || o.c};font-weight:400">¤{esc(o.part)}</span>§ : ''}§`,
  `§<span¤{slotAttr(P, { id: 'all.name', h: th.brand.name, x: G.m, w: 240, size: 12, wt: 500 }, 'text')}>¤{esc(th.brand.name)}</span>¤{o.part ? §<span¤{slotAttr(P, { id: 'all.section-' + String(o.part).toLowerCase().replace(/[^a-z0-9]+/g, '-'), h: o.part, x: G.m, w: 300, size: 12, wt: 400 }, 'text')} style="color:¤{o.c2 || o.c};font-weight:400">¤{esc(o.part)}</span>§ : ''}§`,
]
for (const f of RUN) SLOT_PATCHES.push(
  P(f, `function runHead(P, th, G, o) {`, `import { slotAttr } from '../../08_v2_book/lib/blocks.js';\nfunction runHead(P, th, G, o) {`),
  P(f, `html: ${SPANS[0]}`, `fixed: true, id: null, html: ${SPANS[1]}`),
)

// The shared sample slots, by slot id (see kit-slot-share.mjs)
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const SHARED = fileURLToPath(new URL('./kit-slot-shared.json', import.meta.url))
SLOT_PATCHES.push([B, 'const SHARED_IDS = {};', `const SHARED_IDS = ${existsSync(SHARED) ? JSON.stringify(JSON.parse(readFileSync(SHARED, 'utf8'))) : '{}'};`])

// Foundry's misuse boxes each draw the brand's lockup (stretched, tinted, moved): they are the shared logo slot, not words
SLOT_PATCHES.push(P(F, `s += rect(P, { x, y, w: tw, h: th, st: 'display:flex;align-items:center;justify-content:center;', html: §<span data-rule-demo="dont"`, `s += rect(P, { id: 'all.logo', shared: true, kind: 'logo', x, y, w: tw, h: th, st: 'display:flex;align-items:center;justify-content:center;', html: §<span data-rule-demo="dont"`))

// Toolbook's back page draws the name beside the version in one box: the name is the shared slot, the version its own
SLOT_PATCHES.push(P('03_themes/45_uil4b/pages12.js',
  `T(P, { x: G.m, y: fy, size: 12, line: 16, wt: 500, c: cl.text, html: §<span>¤{esc(th.brand.name)}</span>¤{back ? '' : §<span style="font-weight:400">¤{esc(th.brand.version)}</span>§}§,`,
  `T(P, { fixed: true, id: null, x: G.m, y: fy, size: 12, line: 16, wt: 500, c: cl.text, html: §<span¤{slotAttr(P, { id: 'all.name', h: th.brand.name, x: G.m, w: 240, size: 12, wt: 500 }, 'text')}>¤{esc(th.brand.name)}</span>¤{back ? '' : §<span¤{slotAttr(P, { id: 'version', h: th.brand.version, x: G.m, w: 120, size: 12, wt: 400 }, 'text')} style="font-weight:400">¤{esc(th.brand.version)}</span>§}§,`))

// The slots that carry no words in the kit's sample render (a folio, a figure, a colour code), by slot id (see kit-slot-fixed.mjs)
const FIXED = fileURLToPath(new URL('./kit-slot-fixed.json', import.meta.url))
SLOT_PATCHES.push([B, 'const FIXED_IDS = {};', `const FIXED_IDS = ${existsSync(FIXED) ? JSON.stringify(JSON.parse(readFileSync(FIXED, 'utf8'))) : '{}'};`])
