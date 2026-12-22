#!/usr/bin/env node
// Copies the v2 guideline kits (the book library and its themes) into api/_lib/exportThemes/fonts/v2, which the export route serves
// through api/_lib/exportThemes/v2/index.js. They read fonts and pictures from disk, and the font folder is the one the function bundle carries. Run it again after the kits change; it replaces the copied folders whole.
//
//   node scripts/sync-v2-kits.mjs --from <kits folder>
//
// <kits folder> holds 08_v2_book/lib, 03_themes/<theme> and the kit images folder for each theme. Backups (*.pre-*), renders,
// logs and shell scripts are not copied. The patches below make the copy run inside the app; each must match exactly once, so a
// change to the source that moves one stops the sync rather than shipping an unpatched file.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { applySlotIds, TABLE_FILE } from './kit-slot-ids.mjs'
import { SLOT_PATCHES } from './kit-slot-patches.mjs'
import { EDIT_PATCHES } from './kit-edit-patches.mjs'
import { FIX_PATCHES } from './kit-fix-patches.mjs'

export const V2_THEME_FOLDERS = ['38_foundry', '42_fieldwork', '43_daybook', '45_uil4b']
const SITE = '08_v2_book/lib/site/'
const IMAGES = '05_board/16_kit_images_2026_12_01'
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'api', '_lib', 'exportThemes', 'fonts', 'v2')

// Code, fonts, licences and pictures only.
const KEEP = /\.(m?js|woff2?|ttf|otf|txt|webp|png|jpe?g|svg)$/i
const SKIP = /\.pre-|^_out$|^0\d_contact_sheet|\.(log|prompt\.txt|run\.out|shot\.txt)$|(^|[\\/])README/i

// [file under the copy, what to find, what to put]
export const BASE_PATCHES = [
  // One page of a kit on its own (ctx.single, a tool's PNG): no folio or page count. And the Tints tool's scale (brand.tintScale, read from
  // theme.source) replaces the scale the Foundry, Fieldwork and Daybook tints pages would compute.
  ["03_themes/38_foundry/pages.js", "s += pill(P, { x: g.right - 68, y: a4 ? 1088 : 684, w: 68, h: 24, label: `${ctx.folio} / ${ctx.total}` });", "if (!ctx.single) s += pill(P, { x: g.right - 68, y: a4 ? 1088 : 684, w: 68, h: 24, label: `${ctx.folio} / ${ctx.total}` });"],
  ["03_themes/42_fieldwork/tokens.js", "s += t(P, { f: 'm', right: g.right, base: g.footBase, size: 12, c: 'ink', h: String(ctx.folio), cls: 'folio' });", "if (!ctx.single) s += t(P, { f: 'm', right: g.right, base: g.footBase, size: 12, c: 'ink', h: String(ctx.folio), cls: 'folio' });"],
  ["03_themes/43_daybook/pages1.js", "if (!inFoot) s += lab(P, { f: 'm', right: g.right, y: 20, wt: 400, cls: 'folio', h: `${String(ctx.folio).padStart(2, '0')} / ${ctx.total}` });", "if (!inFoot && !ctx.single) s += lab(P, { f: 'm', right: g.right, y: 20, wt: 400, cls: 'folio', h: `${String(ctx.folio).padStart(2, '0')} / ${ctx.total}` });"],
  ["03_themes/43_daybook/pages1.js", "const steps = [['Lightest', C.straw100, 30], ['Light', C.straw200, 35], ['Mid', C.straw, 40], ['Deep', C.rust400, 45], ['Darkest', C.rust, 50]];", "const steps = [['Lightest', C.straw100, 30], ['Light', C.straw200, 35], ['Mid', C.straw, 40], ['Deep', C.rust400, 45], ['Darkest', C.rust, 50]].map(([nm, hex, mins], i) => [nm, th.source?.tintScale?.five[i] || hex, mins]);"],
  ["03_themes/43_daybook/pages1.js", "const ramp = Array.from({ length: 9 }, (_, i) => mix(C.straw100, C.rust, i / 8));", "const ramp = Array.from({ length: 9 }, (_, i) => th.source?.tintScale?.nine[i] || mix(C.straw100, C.rust, i / 8));"],
  ["03_themes/43_daybook/tokens.js", "if (o.folio === 'left') s += t(P, { f: 'm', x: m + (ctx.free ? 144 : 280), base: g.footBase, size: 13, line: 17, c: fi, wt: 400, h: fol, cls: 'folio' });", "if (ctx.single) { /* one page on its own has no folio */ }\n  else if (o.folio === 'left') s += t(P, { f: 'm', x: m + (ctx.free ? 144 : 280), base: g.footBase, size: 13, line: 17, c: fi, wt: 400, h: fol, cls: 'folio' });"],
  // Daybook's corner stamp for a project brand (theme.source) is the one ISSUED line: a project holds no valid-to date. The stamp is as tall as its lines (32, or 48 for two).
  ["03_themes/43_daybook/tokens.js", "return [`ISSUED ${MON[d.getMonth()]} ${d.getFullYear()}`, 'VALID TO']; }   // a project holds no valid-to date, so that line stays a blank to fill in", "return [`ISSUED ${MON[d.getMonth()]} ${d.getFullYear()}`]; }   // a project holds no valid-to date, so its stamp is the one line"],
  ["03_themes/43_daybook/tokens.js", "export function tag(P,", "// A stamp is as tall as its lines: 48 for two, 32 for one (the slot stays centred, 16 tall).\nexport const tagH = (lines) => (lines.length > 1 ? 48 : 32);\nexport function tag(P,"],
  ["03_themes/43_daybook/tokens.js", "const [l1, l2] = lines || stampOf(P.theme, P.ctx.secN), w = TAG_W * s, h = 48 * s;", "const [l1, l2] = lines || stampOf(P.theme, P.ctx.secN), H = tagH(l2 ? [l1, l2] : [l1]), w = TAG_W * s, h = H * s;"],
  ["03_themes/43_daybook/tokens.js", "viewBox=\"0 0 ${TAG_W} 48\"><path fill-rule=\"evenodd\" fill=\"${fill}\" d=\"M0 0H${TAG_W}V48H0Z M10 16H18V32H10Z\"/>${txt(l1, 16)}${txt(l2, 32)}</svg>", "viewBox=\"0 0 ${TAG_W} ${H}\"><path fill-rule=\"evenodd\" fill=\"${fill}\" d=\"M0 0H${TAG_W}V${H}H0Z M10 ${H / 2 - 8}H18V${H / 2 + 8}H10Z\"/>${txt(l1, 16)}${l2 ? txt(l2, 32) : ''}</svg>"],
  ["03_themes/43_daybook/tokens.js", "{ x: tp.x, y: tp.y });", "{ x: tp.x, y: tp.y + 48 - tagH(stampOf(P.theme, P.ctx.secN)) });   // bottom on the foot line, whatever the height"],
  ["03_themes/43_daybook/pages1.js", "stampOf, PARTS,", "stampOf, tagH, PARTS,"],
  ["03_themes/43_daybook/pages1.js", "H0 = 48 * s, front", "H0 = tagH(lines) * s, front"],
  ["03_themes/43_daybook/pages1.js", "sy0 = 16 * s, sy1 = 32 * s,", "sy0 = (H0 / s / 2 - 8) * s, sy1 = (H0 / s / 2 + 8) * s,"],
  ["03_themes/43_daybook/pages1.js", "+ txt(lines[0], 16 * s) + txt(lines[1], 32 * s) + '</svg>'", "+ txt(lines[0], 16 * s) + (lines[1] ? txt(lines[1], 32 * s) : '') + '</svg>'"],
  ["03_themes/43_daybook/pages1.js", "oy = g.h - 48 * sc + by;", "oy = g.h - tagH(stampOf(th, 1)) * sc + by;"],
  ["03_themes/43_daybook/pages5.js", "['Line one', 'The month and year this issue of the book went out.'], ['Line two', 'The part of the book the page is in, counted out of six.']]", "['Line one', 'The month and year this issue of the book went out.']]"],
  ["03_themes/43_daybook/pages5.js", "'One tag closes every page. It says when the book was issued and which part the page is in.'", "'One tag closes every page. It says when the book was issued.'"],
  // The Tints tool's scale (read from theme.source) is also what the Tint and shade strips run from: the Mid step toward light, the Darkest toward ink.
  ["03_themes/43_daybook/pages1.js", "T.map((q) => mix(C.straw, C.chalk, q))], [br ? 'Dark tone toward ink' : 'Rust toward Iron', U.map((q) => mix(C.rust, C.iron, q))]];", "T.map((q) => mix(th.source?.tintScale?.five[2] || C.straw, C.chalk, q))], [br ? 'Dark tone toward ink' : 'Rust toward Iron', U.map((q) => mix(th.source?.tintScale?.five[4] || C.rust, C.iron, q))]];"],
  ["03_themes/45_uil4b/pages12.js", "const folio = (P, ctx, G, colour, right = G.w - G.m) => t(P, { f: 'm', right, y: (G === GRID.wide ? G.h - G.m / 2 : 1123 - 90.8 / 2) - 8, size: 12, line: 16, wt: 400, c: colour, h: `${pad2(ctx.folio, ctx.total)} / ${ctx.total}` });", "const folio = (P, ctx, G, colour, right = G.w - G.m) => ctx.single ? '' : t(P, { f: 'm', right, y: (G === GRID.wide ? G.h - G.m / 2 : 1123 - 90.8 / 2) - 8, size: 12, line: 16, wt: 400, c: colour, h: `${pad2(ctx.folio, ctx.total)} / ${ctx.total}` });"],
  ["03_themes/45_uil4b/pages14.js", "const folio = (P, ctx, G, colour, inset = G.m) => t(P, { f: 'm', right: G.w - inset, y: (G === GRID.wide ? G.h - G.m / 2 : 1123 - 90.8 / 2) - 8, size: 12, line: 16, wt: 400, c: colour, h: `${pad2(ctx.folio, ctx.total)} / ${ctx.total}` });", "const folio = (P, ctx, G, colour, inset = G.m) => ctx.single ? '' : t(P, { f: 'm', right: G.w - inset, y: (G === GRID.wide ? G.h - G.m / 2 : 1123 - 90.8 / 2) - 8, size: 12, line: 16, wt: 400, c: colour, h: `${pad2(ctx.folio, ctx.total)} / ${ctx.total}` });"],
  ["03_themes/45_uil4b/tokens.js", "const y = DEVICE.footY[wide ? 'wide' : 'a4'];", "const y = DEVICE.footY[wide ? 'wide' : 'a4'];\n  if (ctx.single) return '';   // one page on its own carries no page count"],
  ["08_v2_book/lib/blocks.js", "s += t(P, { right: g.right, base: g.footBase, size: 12, c: 'quiet', h: `${ctx.folio} / ${ctx.total}`, cls: 'folio' });", "s += t(P, { right: g.right, base: g.footBase, size: 12, c: 'quiet', h: ctx.single ? '' : `${ctx.folio} / ${ctx.total}`, cls: 'folio' });"],
  ["03_themes/38_foundry/tokens.js", "...steps('Ledger', hexOf(ink)), ...steps('Paper', PAPER), ...steps(accName, hexOf(pal.accent.hex)), ...steps('Fern', hexOf(L.success)), ...steps('Clay', hexOf(L.danger)),", "...steps('Ledger', hexOf(ink)), ...steps('Paper', PAPER), ...steps(accName, theme.source?.tintScale?.ten || hexOf(pal.accent.hex)), ...steps('Fern', hexOf(L.success)), ...steps('Clay', hexOf(L.danger)),"],
  ["03_themes/42_fieldwork/pages5.js", "const y = y0 + i * pitch, sy = a4 ? y + 32 : y, R = ramp(field), lo = Math.max(0, Math.min(R.best - 3, 5)), levels = R.steps.slice(lo, lo + 5).map((x) => x.hex).reverse();", "const y = y0 + i * pitch, sy = a4 ? y + 32 : y, R = i === 0 && theme.source?.tintScale ? ((r) => ({ ...r, steps: r.steps.map((x, k) => ({ ...x, hex: theme.source.tintScale.ten[k] })) }))(ramp(field)) : ramp(field), lo = Math.max(0, Math.min(R.best - 3, 5)), levels = R.steps.slice(lo, lo + 5).map((x) => x.hex).reverse();"],
  ["03_themes/42_fieldwork/customer.js", "    ramp(c.hex).steps.forEach((st, i) => {", "    // the first colour is the one the Tints tool scales: its row is the person's own ten steps\n    ramp(c.hex).steps.map((st, i) => (r === 0 && theme.source?.tintScale ? { ...st, hex: theme.source.tintScale.ten[i] } : st)).forEach((st, i) => {"],
  // opentype.js from the app's own dependencies, not a checkout path
  ['08_v2_book/lib/brand/fit.js', /const NODE_MODULES = '[^']*';\n/, ''],
  ['08_v2_book/lib/brand/fit.js', "createRequire(NODE_MODULES + 'x.js')", 'createRequire(import.meta.url)'],
  ['08_v2_book/lib/site/downloads.js', /const UIL4B = '[^']*';/, 'const UIL4B = import.meta.url;'],
  // a face whose substitution tables opentype.js cannot read sets the wordmark as text instead of failing the whole site
  ['08_v2_book/lib/site/downloads.js', 'const wm = wordmark(theme, font, name, size, x0, H, fg)',
    'const wm = (() => { try { return wordmark(theme, font, name, size, x0, H, fg); } catch { return wordmark(theme, null, name, size, x0, H, fg); } })()'],
  // The project's name is user text: escaped wherever a kit writes it into markup (the document title, the logo files, the covers)
  ['08_v2_book/lib/doc.js', "import { defaults } from './pages.js';", "import { defaults } from './pages.js';\nimport { esc } from './blocks.js';"],
  ['08_v2_book/lib/doc.js', '<title>${theme.brand.name} Visual guidelines</title>', '<title>${esc(theme.brand.name)} Visual guidelines</title>'],
  ['08_v2_book/lib/site/downloads.js', "import { slug } from './facts.js';", "import { slug } from './facts.js';\nimport { esc } from '../blocks.js';"],
  ['08_v2_book/lib/site/downloads.js', 'fill="${fg}">${text}</text>` };', 'fill="${fg}">${esc(text)}</text>` };'],
  ['08_v2_book/lib/site/downloads.js', "sym.replace('<svg ', `<svg role=\"img\" aria-label=\"${label}\" `)", "sym.replace('<svg ', `<svg role=\"img\" aria-label=\"${esc(label)}\" `)"],
  ['08_v2_book/lib/site/downloads.js', '`<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}" width=', '`<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(label)}" width='],
  ['03_themes/42_fieldwork/pages.js', 'html: `${theme.brand.name}<br>Visual guidelines`', 'html: `${esc(theme.brand.name)}<br>Visual guidelines`'],

  // ---- The site shell (designer's review, round 0). Each kit keeps its own look: radius, fonts and colours come from the theme's
  // variables (--rbtn, --rcard, --fd, --quiet ...), never from a value of one kit. Finding numbers are the review's.
  // 1. Fieldwork's real first section is numbered 0, the same number front matter carries: tell them apart by the empty section name
  [SITE + 'shell.js', 'const front = pl.pages.filter((p) => !p.secN);', 'const front = pl.pages.filter((p) => !p.secName);'],
  [SITE + 'shell.js', 'pages: pl.pages.filter((p) => p.secN === s.n)', 'pages: pl.pages.filter((p) => p.secName && p.secN === s.n)'],
  [SITE + 'runtime.js', `mark($('#rail a[data-id="'+id+'"]')||`, `mark($('#rail li.cur a[data-id="'+id+'"]')||`],
  // 2. A section title always fits its column: the label column is a size container and the title is sized from it
  [SITE + 'base.css.js', '.slab{display:flex;flex-direction:column;gap:8px;align-items:flex-start}',
    '.slab{display:flex;flex-direction:column;gap:8px;align-items:flex-start;container-type:inline-size;min-width:0}\n.slab .rng{white-space:nowrap}\n.sh{font:inherit}'],
  [SITE + 'base.css.js', '.sname{font:500 48px/48px var(--fd);letter-spacing:${d48}em;text-decoration:none;overflow-wrap:normal}',
    '.sname{display:block;font:500 min(48px,13cqw)/1 var(--fd);letter-spacing:${d48}em;text-decoration:none;overflow-wrap:break-word}'],
  // 3. "View at full size" at every width (the slide is scaled to the column, so it is small on a tablet and a laptop too)
  [SITE + 'base.css.js', '.full{display:none;margin-top:12px}', '.full{display:inline-flex;margin:12px 0 0 -8px}'],
  [SITE + 'base.css.js', '.full{display:inline-flex}\n', ''],
  // 4 and 7. The Sections sheet keeps its reading order: brand and Close on top (sticky), the list, then Downloads and Print pinned
  // at the foot. Downloads is the pill; printing is the quiet row.
  [SITE + 'base.css.js', 'border-right:1px solid var(--hair);padding:32px 24px 24px;display:flex', 'border-right:1px solid var(--hair);padding:0 24px;display:flex'],
  [SITE + 'base.css.js', '.brand{display:flex;', '.rh{display:flex;align-items:center;justify-content:space-between;gap:8px;position:sticky;top:0;z-index:1;background:var(--g);padding:32px 0 16px;margin-bottom:-16px}\n.brand{display:flex;'],
  [SITE + 'base.css.js', '.railfoot{margin-top:auto;display:flex;flex-direction:column;gap:16px;padding-top:16px;border-top:1px solid var(--hair)}',
    '.railfoot{margin-top:auto;display:flex;flex-direction:column;gap:8px;padding:16px 0 max(24px,env(safe-area-inset-bottom));border-top:1px solid var(--hair);position:sticky;bottom:0;z-index:1;background:var(--g)}\n.railfoot .tl{justify-content:flex-start;color:var(--quiet)}\n.railfoot .dlk[aria-current]{border-color:var(--ink)}'],
  [SITE + 'base.css.js', '.railfoot{order:-1;border-top:0;padding-top:0}\n.railfoot .pri{order:-1}\n', ''],
  [SITE + 'shell.js', '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><a class="brand"', '<div class="rh"><a class="brand"'],
  [SITE + 'shell.js', '<div class="railfoot"><a class="row dlk" href="#/downloads"><span class="nm">Downloads</span></a><button class="pill pri ring" type="button" data-print>Print the book</button></div>',
    '<div class="railfoot"><a class="pill out dlk" href="#/downloads">Downloads</a><button class="tl" type="button" data-print>Print the guidelines</button></div>'],
  [SITE + 'runtime.js', "if(!t){mk.classList.add('off');return}", "if(!t||t.closest('.railfoot')){mk.classList.add('off');return}"],
  // 5. Radius from the kit's own theme; Copy and the other small actions are quiet text until hovered, with the 44px target kept on touch
  [SITE + 'base.css.js', '--fm:${F.mono};',
    '--fm:${F.mono};--rbtn:${theme.radius && theme.radius.pill != null ? theme.radius.pill : 999}px;--rcard:${theme.radius && theme.radius.card != null ? theme.radius.card : 12}px;'],
  [SITE + 'base.css.js', 'padding:0 20px;border:1px solid var(--hair);border-radius:999px;', 'padding:0 20px;border:1px solid var(--hair);border-radius:var(--rbtn);'],
  [SITE + 'base.css.js', '.ring{position:relative}',
    '.ring{position:relative}\n.tl{display:inline-flex;align-items:center;min-height:32px;padding:0 8px;border:1px solid transparent;border-radius:var(--rbtn);font:500 14px/20px var(--fb);color:var(--ink);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;text-decoration-color:var(--quiet);white-space:nowrap;transition:border-color var(--t2) var(--ease-out),color var(--t2) var(--ease-out)}\n@media(hover:hover){.tl:hover{border-color:var(--ink)}.railfoot .tl:hover{color:var(--ink)}}'],
  [SITE + 'base.css.js', '.cp{display:inline-grid;min-height:32px;padding:0 12px;border:1px solid var(--hair);border-radius:999px;',
    '.cl[hidden]{display:none}\n.cp .c1{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;text-decoration-color:var(--quiet)}\n.cp{display:inline-grid;min-height:32px;padding:0 8px;border:1px solid transparent;border-radius:var(--rbtn);'],
  [SITE + 'base.css.js', '#mark{transition:none}.pill{transition:none}}', '#mark{transition:none}.pill,.tl,.cp{transition:none}}'],
  [SITE + 'base.css.js', '.ttl .cl{margin-left:auto}', '.ttl .cl{margin-left:auto;margin-right:-8px}'],
  [SITE + 'base.css.js', '.fb{justify-self:end}', '.fb{justify-self:end}\n.fb.tl{margin-right:-8px}'],
  [SITE + 'base.css.js', '.pill,.pill.sm,.cp{min-height:44px}', '.pill,.pill.sm,.cp,.tl{min-height:44px}\n.cp,.tl{min-width:44px;justify-content:center}'],
  [SITE + 'base.css.js', 'text-decoration:none;border-radius:12px}', 'text-decoration:none;border-radius:var(--rcard)}'],
  [SITE + 'base.css.js', 'border:1px solid var(--ink);border-radius:15px;', 'border:1px solid var(--ink);border-radius:calc(var(--rcard)*1.25);'],
  [SITE + 'shell.js', '<button class="full pill" type="button">View at full size</button>', '<button class="full tl" type="button">View at full size</button>'],
  [SITE + 'facts.js', '<a class="pill out sm" href="${esc(href)}" download aria-label="${esc(aria)}">',
    '<a class="tl" href="${esc(href)}" download aria-label="${esc(aria)}">'],
  [SITE + 'facts.js', '+ ch(rgbText(c.hex)) +', '+ ch(rgbText(c.hex), cp(rgbText(c.hex), \'Copy\', `Copy RGB of ${c.name}`)) +'],
  // 6. Downloads: no rows for files that are not there, "Everything" first and the one filled button, fonts say what each file is
  [SITE + 'downloads.js', "  if (pro) missing(book, 'The book, A4', 'A4 pages for a desk printer', 'PDF');\n", ''],
  [SITE + 'downloads.js', "  if (pro) missing(logo, 'Logo, PNG', 'PNG at 512, 1024 and 2048 px wide', 'PNG');\n", ''],
  [SITE + 'downloads.js', "const book = { name: 'The book', rows: [] };", "const book = { name: 'The guidelines', rows: [] };"],
  [SITE + 'downloads.js', "name: 'Print the book',", "name: 'Print the guidelines',"],
  [SITE + 'downloads.js', 'dir = fileURLToPath(theme.dir);',
    "dir = fileURLToPath(theme.dir), fontUse = (f) => { const wn = (theme.weightNames || []).find(([w]) => w === f.weight), info = (theme.faceInfo || []).find((i) => i.family === f.family); return [wn ? wn[1] : `Weight ${f.weight}`, info ? info.role.charAt(0).toLowerCase() + info.role.slice(1) : ''].filter(Boolean).join(', '); };"],
  [SITE + 'downloads.js', "'Font file for installing or embedding',", 'fontUse(f),'],
  [SITE + 'downloads.js', "A DESIGN.md and a Claude skill, so an AI agent", "A DESIGN.md and an agent skill (Claude), so an AI agent"],
  [SITE + 'downloads.js', "fileRow(g, 'Claude skill',", "fileRow(g, 'Agent skill (Claude)',"],
  [SITE + 'downloads.js', 'groups.push(every);', 'every.rows[0].primary = true; groups.unshift(every);'],
  [SITE + 'shell.js', '<button class="fb pill out sm" type="button" data-print>Print</button>', '<button class="fb tl" type="button" data-print>Print</button>'],
  [SITE + 'shell.js', '<a class="fb pill out sm" href="${esc(r.path)}"', '<a class="fb ${r.primary ? \'pill pri ring sm\' : \'tl\'}" href="${esc(r.path)}"'],
  // 8. Landmarks and headings: the app column is the one main; section names are h2; a route change is announced; the sheet hands
  // focus to the content after a page is picked
  [SITE + 'shell.js', '<main id="book">', '<div id="book">'],
  [SITE + 'shell.js', ".join('\\n')}</main>", ".join('\\n')}</div>"],
  [SITE + 'shell.js', '<div id="app" tabindex="-1">', '<main id="app" tabindex="-1">'],
  [SITE + 'shell.js', '${dlHtml}${made}</div>', '${dlHtml}${made}</main>'],
  [SITE + 'runtime.js', 'B.dataset.v=v;closeNav();', 'B.dataset.v=v;closeNav(1);'],
  [SITE + 'runtime.js', "function closeNav(){", "function closeNav(go){"],
  [SITE + 'runtime.js', "sb.setAttribute('aria-expanded','false');sb.focus()}", "sb.setAttribute('aria-expanded','false');(go?app:sb).focus({preventScroll:true})}"],
  [SITE + 'runtime.js', ' smooth=false;\n}', " smooth=false;\n if(H.classList.contains('ready')){live.textContent='';setTimeout(()=>{live.textContent=document.title},40)}\n}"],
  [SITE + 'runtime.js', "live.textContent='Copied'}", "live.textContent=(c.getAttribute('aria-label')||'Copy').replace(/^Copy/,'Copied')}"],
  [SITE + 'shell.js', '<nav id="rail" aria-label="Sections">', '<nav id="rail" aria-label="Contents">'],
  [SITE + 'shell.js', 'aria-controls="rail">Sections</button>', 'aria-controls="rail">Contents</button>'],
  // 9. Copy link made a path on one machine when the site is opened from the folder: the button is hidden there
  [SITE + 'runtime.js', "$$('.cl').forEach(b=>{b.dataset.v=base+b.dataset.h});", "$$('.cl').forEach(b=>{if(location.protocol==='file:')b.hidden=true;else b.dataset.v=base+b.dataset.h});"],
  // 11 and 10a. One folio shows as one, a range never wraps, and the home grid leaves out the section opener (its title is the label)
  [SITE + 'shell.js', 'const range = (s) => `${s.from} to ${s.to}`;',
    'const range = (s) => (s.from === s.to ? String(s.from) : `${s.from} to ${s.to}`);\nconst folios = (s) => (s.from === s.to ? `p ${s.from}` : `pp ${s.from} to ${s.to}`);\nconst secLabel = (g) => (g.n ? `<span class="mono">${g.n}</span> ` : \'\') + esc(g.name);'],
  [SITE + 'shell.js', '<div class="slab"><span class="mono lb">${g.n}</span><a class="sname" href="#/${g.key}">${esc(g.name)}</a><span class="lb">${range(g)}</span></div>',
    '<div class="slab">${g.n ? `<span class="mono lb">${g.n}</span>` : \'\'}<h2 class="sh"><a class="sname" href="#/${g.key}">${esc(g.name)}</a></h2><span class="lb rng">${folios(g)}</span></div>'],
  [SITE + 'shell.js', '<div class="plates">${g.pages.filter((p) => p.id !== \'cover\').map((p) =>', '<div class="plates">${g.pages.filter((p) => p.id !== \'cover\' && !p.id.startsWith(\'open-\')).map((p) =>'],
  [SITE + 'shell.js', 'data-sec="${g.key}" aria-label="${esc(p.title)}"><span class="pf">', 'data-sec="${g.key}" aria-label="${esc(g.name)}: ${esc(p.title)}"><span class="pf">'],
  [SITE + 'base.css.js', '.slab{flex-direction:row;align-items:baseline;gap:16px}', '.slab{flex-direction:row;align-items:baseline;gap:16px}\n.slab .rng{margin-left:auto}'],
  // 12. The title row and the slide share an edge; the position tick sits by its row
  [SITE + 'base.css.js', '.meta{margin-top:16px;max-width:928px}', '.meta{margin-top:16px}'],
  [SITE + 'base.css.js', '.facts{margin-top:16px;border-top:1px solid var(--hair)}', '.facts{margin-top:16px;max-width:928px;border-top:1px solid var(--hair)}'],
  [SITE + 'base.css.js', '#mark{position:absolute;left:0;', '#mark{position:absolute;left:12px;'],
  // 13. The shell's own words
  [SITE + 'shell.js', '>Previous: ${groups[gi - 1].n ? Number(groups[gi - 1].n) + \' \' : \'\'}${esc(groups[gi - 1].name)}</a>',
    '><span class="lb">Previous section</span><span>${secLabel(groups[gi - 1])}</span></a>'],
  [SITE + 'shell.js', '>Next: ${Number(groups[gi + 1].n)} ${esc(groups[gi + 1].name)}</a>',
    '><span class="lb">Next section</span><span>${secLabel(groups[gi + 1])}</span></a>'],
  [SITE + 'base.css.js', '.endnav a{text-decoration:none;min-height:32px;display:inline-flex;align-items:center}',
    '.endnav a{text-decoration:none;min-height:32px;display:inline-flex;flex-direction:column;align-items:flex-start;justify-content:center}\n.endnav .nx{text-align:right;align-items:flex-end}\n.endnav .mono{color:var(--quiet)}'],

  // ---- Round 2.
  // 1. The current row is filled (the wash tone) and set a weight heavier; no bar or chip at an edge. aria-current stays on the row.
  [SITE + 'shell.js', '\n<span id="mark" class="off" aria-hidden="true"></span>', ''],
  [SITE + 'runtime.js', "mk=$('#mark'),", ''],
  [SITE + 'runtime.js', /\/\/ the one position marker: moves with transform only\nfunction place\(snap\)\{[\s\S]*?\n\}\n(?=function mark)/, '// the current row carries aria-current; the stylesheet fills it\n'],
  [SITE + 'runtime.js', ' place(snap);\n', ''],
  [SITE + 'runtime.js', '.focus();place(true)}', '.focus()}'],
  [SITE + 'base.css.js', /#mark\{position:absolute[^\n]*\n#mark\.off\{opacity:0\}\n/, ''],
  [SITE + 'base.css.js', '#mark{transition:none}.pill,.tl,.cp{transition:none}}', '.pill,.tl,.cp{transition:none}}'],
  [SITE + 'base.css.js', '.row:hover,.row[aria-current]{color:var(--ink)}',
    '.row{padding:0 8px;margin:0 -8px;border-radius:min(var(--rcard),8px)}\n.row:hover,.row[aria-current]{color:var(--ink)}\n.row[aria-current]{background:var(--wash)}\n.row[aria-current] .nm{font-weight:500}'],
  [SITE + 'systems/foundry.js', '#mark{background:${lime};width:4px;height:24px;left:12px;border-radius:0}\n', ''],
  [SITE + 'systems/foundry.js', 'const R = theme.radius, lime = theme.marker;', 'const R = theme.radius;'],
  [SITE + 'systems/foundry.js', '  marker: { w: 4, h: 24 },    // colour comes from theme.marker (lime)\n', ''],
  [SITE + 'systems/foundry.js', 'range right-aligned; one lime bar on the current row.', 'range right-aligned; the current row is filled.'],
  [SITE + 'systems/foundry.js', '.secs>li>.row{border-bottom:1px solid var(--hair)}', '.secs>li>.row{border-bottom:1px solid var(--hair);border-radius:0}'],
  [SITE + 'systems/foundry.js', '.pgs .row{padding-left:8px;border-bottom:0;min-height:32px}', '.pgs .row{padding-left:16px;border-bottom:0;min-height:32px}'],
  // 2. An edition whose section numbers are not a run from the kit's first section (Fieldwork Free starts at 04, Foundry Free skips
  // 01 and 03) shows no section numbers: the pages keep their own clause numbers, so nothing is renumbered
  [SITE + 'shell.js', "  const mark = (h) => theme.hooks.mark(h, T.ink, T.ink, 'site');",
    "  const nums = groups.filter((g) => g.n).map((g) => Number(g.n)), first = plan('pro', theme).sections[0];\n  const numbered = nums.length > 0 && first != null && nums[0] === Number(first.n) && nums.every((v, i) => v === nums[0] + i);\n  if (!numbered) for (const g of groups) g.n = '';\n  const mark = (h) => theme.hooks.mark(h, T.ink, T.ink, 'site');"],
  [SITE + 'shell.js', '<nav id="rail" aria-label="Contents">', '<nav id="rail" aria-label="Contents"${numbered ? \'\' : \' class="nn"\'}>'],
  [SITE + 'shell.js', '<span class="n">${g.n}</span><span class="nm">${esc(g.name)}</span><span class="rg">${range(g)}</span>',
    '${numbered ? `<span class="n">${g.n}</span>` : \'\'}<span class="nm">${esc(g.name)}</span><span class="rg">${range(g)}</span>'],
  [SITE + 'shell.js', '<div class="slab">${g.n ? `<span class="mono lb">${g.n}</span>` : \'\'}<h2 class="sh">',
    '<div class="slab">${numbered ? `<span class="mono lb num">${g.n}</span>` : \'\'}<h2 class="sh">'],
  [SITE + 'base.css.js', '.pgs .row{grid-template-columns:32px minmax(0,1fr)}', '.pgs .row{grid-template-columns:32px minmax(0,1fr)}\n.nn .secs>li>.row{grid-template-columns:minmax(0,1fr) auto}'],
  // 3. Section titles: larger, sized from the label column (which widens with the window), wrapping rather than clipping; Front keeps
  // the number slot, so its name lines up with the numbered rows on a tablet and phone
  [SITE + 'base.css.js', '.srow{display:grid;grid-template-columns:224px minmax(0,1fr);', '.srow{display:grid;grid-template-columns:clamp(224px,calc(15.4vw + 66px),320px) minmax(0,1fr);'],
  [SITE + 'base.css.js', '.sh{font:inherit}', '.sh{font:inherit;min-width:0}\n.slab .num:empty{display:none}'],
  [SITE + 'base.css.js', '.sname{display:block;font:500 min(48px,13cqw)/1 var(--fd);', '.sname{display:block;font:500 clamp(28px,14cqw,44px)/1.1 var(--fd);'],
  [SITE + 'base.css.js', '.slab{flex-direction:row;align-items:baseline;gap:16px}\n.slab .rng{margin-left:auto}',
    '.slab{flex-direction:row;align-items:baseline;gap:16px}\n.slab .rng{margin-left:auto}\n.slab .num{display:block;min-width:32px}\n.slab .num:empty{display:block}'],
  [SITE + 'base.css.js', '.sname{font-size:32px;line-height:36px;letter-spacing:${d32}em}', '.sname{font-size:clamp(28px,8.6vw,36px);line-height:1.1;letter-spacing:${d32}em}'],
  // 4. Colour tables: below 1024px the name sits above its values, so three values and their Copy links fit on a tablet. The Print
  // link starts at the rail's edge, like the Downloads button above it.
  [SITE + 'base.css.js', '.fx{min-height:56px}', '.fx{min-height:56px;grid-template-columns:minmax(0,1fr) auto;gap:4px 16px}\n.fk{grid-column:1/-1}'],
  [SITE + 'base.css.js', '.railfoot .tl{justify-content:flex-start;color:var(--quiet)}', '.railfoot .tl{justify-content:flex-start;align-self:flex-start;margin-left:-8px;color:var(--quiet)}'],

  // ---- Round 3.
  // 1. Full-size overlay: a bar above the slide (Fit, 100%, Close as text buttons), never over it. It opens at Fit, the slide scaled
  // to the room under the bar and centred on both axes; 100% shows it at 1280 wide and pans on both. The page behind is inert, focus
  // is held inside and returns to the control that opened it. Escape closes. No transition, so reduced motion needs no variant.
  [SITE + 'base.css.js', /#ov\{border:0;padding:0;width:100vw;[^\n]*\n#ov::backdrop[^\n]*\n#ov \.pan\{[^\n]*\n#ov \.big\{[^\n]*\n#ov \.x\{[^\n]*\n/,
    `#ov{border:0;padding:0;width:100vw;max-width:none;height:100dvh;max-height:none;background:var(--g);color:var(--ink);overflow:hidden}
#ov[open]{display:flex;flex-direction:column}
#ov::backdrop{background:var(--g)}
#ov .obar{flex:none;display:flex;flex-wrap:nowrap;align-items:center;gap:8px;min-height:56px;padding:env(safe-area-inset-top) max(8px,env(safe-area-inset-right)) 0 max(8px,env(safe-area-inset-left));border-bottom:1px solid var(--hair);white-space:nowrap}
#ov .obar button{min-width:44px;min-height:44px;padding:0 16px;border-radius:min(var(--rcard),8px);font:500 14px/20px var(--fb);color:var(--ink);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;text-decoration-color:var(--quiet)}
#ov .obar button[aria-pressed=true]{background:var(--wash);text-decoration:none}
#ov .obar .x{margin-left:auto}
@media(hover:hover){#ov .obar button:hover{text-decoration-color:var(--ink)}}
#ov .pan{flex:1;min-height:0;display:flex;padding:16px;overflow:auto;overscroll-behavior:contain}
#ov[data-m=fit] .pan{overflow:hidden}
#ov .pan:focus-visible{outline-offset:-4px}
#ov .big{flex:none;margin:auto;position:relative;overflow:hidden;width:calc(1280px*var(--ok,1));height:calc(720px*var(--ok,1));outline:1px solid var(--hair)}
#ov .big>.pg{transform:scale(var(--ok,1));transform-origin:0 0}
@media(prefers-reduced-motion:reduce){#ov,#ov *{transition:none!important;animation:none!important}}
`],
  [SITE + 'shell.js', '<dialog id="ov" aria-label="Page at full size"><button class="x pill" type="button">Close</button><div class="pan"></div></dialog>',
    '<dialog id="ov" aria-label="Page at full size"><div class="obar"><button class="fz" type="button" data-m="fit" aria-pressed="true">Fit</button><button class="z1" type="button" data-m="full" aria-pressed="false">100%</button><button class="x" type="button">Close</button></div><div class="pan" role="region" aria-label="Page at full size"></div></dialog>'],
  [SITE + 'runtime.js',
    " const f=t.closest('.full');\n if(f){const big=document.createElement('div');big.className='big';big.appendChild($('section.pg',f.closest('.pgw')).cloneNode(true));$('.pan',ov).replaceChildren(big);ov.showModal();return}\n if(t.closest('#ov .x')){ov.close();return}",
    " const f=t.closest('.full,.sbtn');\n if(f){openOv(f);return}\n const om=t.closest('#ov [data-m]');\n if(om){ovSet(om.dataset.m);return}\n if(t.closest('#ov .x')){ov.close();return}"],
  [SITE + 'runtime.js',
    "document.addEventListener('keydown',e=>{if(e.key==='Escape')closeNav()});\nov.addEventListener('close',()=>$('.pan',ov).replaceChildren());",
    `// full size overlay: Fit scales the slide to the room under the bar; 100% is 1280 wide and the pan scrolls. The page behind is inert.
let ovFrom=null,ovM='fit';
const ovBg=[app,bar,rail];
function ovScale(){const p=$('.pan',ov);ov.style.setProperty('--ok',ovM==='fit'?Math.max(.1,Math.min((p.clientWidth-32)/1280,(p.clientHeight-32)/720)):1)}
function ovSet(m){
 ovM=m;ov.dataset.m=m;
 $$('[data-m]',ov).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.m===m)));
 const p=$('.pan',ov);
 if(m==='full')p.tabIndex=0;else p.removeAttribute('tabindex');
 ovScale();p.scrollLeft=p.scrollTop=0;
}
function openOv(f){
 const a=f.closest('.pgw'),big=document.createElement('div');
 big.className='big';big.appendChild($('section.pg',a).cloneNode(true));
 $('.pan',ov).replaceChildren(big);
 ov.setAttribute('aria-label',(a.dataset.t||'Page')+', full size');
 ovFrom=f;ovBg.forEach(x=>{x.inert=true});
 ov.showModal();ovSet('fit');
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(ov.open){e.preventDefault();ov.close()}else closeNav();return}
 if(e.key==='Tab'&&ov.open){
  const k=$$('button,[tabindex="0"]',ov),a=document.activeElement;
  if(!ov.contains(a)){e.preventDefault();k[0].focus()}
  else if(e.shiftKey&&a===k[0]){e.preventDefault();k[k.length-1].focus()}
  else if(!e.shiftKey&&a===k[k.length-1]){e.preventDefault();k[0].focus()}
 }
});
ov.addEventListener('close',()=>{
 $('.pan',ov).replaceChildren();ovBg.forEach(x=>{x.inert=false});
 if(ovFrom){ovFrom.focus({preventScroll:true});ovFrom=null}
});
new ResizeObserver(()=>{if(ov.open)ovScale()}).observe($('.pan',ov));`],
  // 2. Below 1024 the slide is a button too: tapping it opens the overlay (the text link stays for desktop and the keyboard order)
  [SITE + 'shell.js', '<div class="sbox"><div class="stage">${html[p.id]}</div></div>',
    '<div class="sbox"><div class="stage">${html[p.id]}</div><button class="sbtn" type="button" aria-label="${esc(p.title)}, view at full size"></button></div>'],
  [SITE + 'shell.js', '#v-dl,.meta,.full,.endnav{display:none!important}body{display:block', '#v-dl,.meta,.full,.sbtn,#ov,.endnav{display:none!important}body{display:block'],
  [SITE + 'base.css.js', '.full{display:inline-flex;margin:12px 0 0 -8px}',
    '.full{display:inline-flex;margin:12px 0 0 -8px}\n.sbtn{display:none;position:absolute;inset:0;width:100%;height:100%;border-radius:0;cursor:zoom-in}\n.sbtn:focus-visible{outline-offset:-4px;box-shadow:inset 0 0 0 6px var(--g)}'],
  [SITE + 'base.css.js', '.endnav a{min-height:44px}\n}', '.endnav a{min-height:44px}\n.sbtn{display:block}\n}'],
  [SITE + 'base.css.js', '#rail,.bar,#scrim,#v-index,#v-dl,.meta,.full,.endnav,.made,.vh{display:none!important}', '#rail,.bar,#scrim,#v-index,#v-dl,.meta,.full,.sbtn,#ov,.endnav,.made,.vh{display:none!important}'],
  // ---- Round 4.
  // 1. Site chrome never draws a capsule: the button radius is capped at 8px (Fieldwork and Daybook stay at 0). Slide art is not touched.
  [SITE + 'base.css.js', '--rbtn:${theme.radius && theme.radius.pill != null ? theme.radius.pill : 999}px;', '--rbtn:min(${theme.radius && theme.radius.pill != null ? theme.radius.pill : 999}px,8px);'],
  [SITE + 'systems/foundry.js', '.pill{border-radius:${R.pill}px;font-weight:500}', '.pill{border-radius:var(--rbtn);font-weight:500}'],
  [SITE + 'systems/foundry.js', '.tool select{border-radius:${R.pill}px;', '.tool select{border-radius:var(--rbtn);'],
  [SITE + 'systems/foundry.js', '.tool input{border-radius:${R.pill}px;', '.tool input{border-radius:var(--rbtn);'],
  // 2. A portrait phone gets one line under the bar in Fit: the slide is about 0.28 scale there, and sideways is a bigger view
  [SITE + 'shell.js', '<button class="x" type="button">Close</button></div><div class="pan" role="region"',
    '<button class="x" type="button">Close</button></div><p class="rot lb">Turn your phone sideways for a bigger view</p><div class="pan" role="region"'],
  [SITE + 'base.css.js', '#ov .pan:focus-visible{outline-offset:-4px}\n',
    '#ov .pan:focus-visible{outline-offset:-4px}\n#ov .rot{display:none;flex:none;padding:8px 16px 0}\n@media(orientation:portrait) and (max-width:599px){#ov[data-m=fit] .rot{display:block}}\n'],
  // 3 and 5. 44px: the colour tool's select and input, and the Free credit link (pulled back so the page looks as it did at rest)
  [SITE + 'base.css.js', '.cp,.tl{min-width:44px;justify-content:center}\n',
    '.cp,.tl{min-width:44px;justify-content:center}\n.tool select,.tool input,.tool .tr{min-height:44px}\n.made{display:flex}\n.made a{display:inline-flex;align-items:center;min-height:44px;margin:-14px 0}\n'],
  // 4. A Free edition whose section numbers are hidden shows titles only: no clause numbers (2.1, 4.1, 6.1) in the rail, the sheet, the captions or the page heading
  [SITE + 'shell.js', '<span class="n">${p.secNo}</span><span class="nm">', '${numbered ? `<span class="n">${p.secNo}</span>` : \'\'}<span class="nm">'],
  [SITE + 'shell.js', 'const caption = (p) => (p.secNo ?', 'const caption = (p) => (!numbered ? `<span>${esc(p.title)}</span>` : p.secNo ?'],
  [SITE + 'shell.js', '<div class="ttl"><span class="no">${p.secNo || p.folio}</span>', '<div class="ttl">${numbered ? `<span class="no">${p.secNo || p.folio}</span>` : \'\'}'],
  [SITE + 'base.css.js', '.nn .secs>li>.row{grid-template-columns:minmax(0,1fr) auto}', '.nn .secs>li>.row{grid-template-columns:minmax(0,1fr) auto}\n.nn .pgs .row{grid-template-columns:minmax(0,1fr)}'],
  // ---- Round 5.
  // 1. Full size enlarges on a portrait phone: it opens at 100% when the slide's 720px height fits the room under the bar, else at Fill
  // (room height / 720), so the pan runs one way only. Fit-first stays for landscape and 768 and up. Fill shows only when it is below 100%.
  [SITE + 'shell.js', '<button class="z1" type="button" data-m="full"', '<button class="fl" type="button" data-m="fill" aria-pressed="false" hidden>Fill</button><button class="z1" type="button" data-m="full"'],
  [SITE + 'shell.js', '<p class="rot lb">Turn your phone sideways for a bigger view</p>',
    '<p class="rot lb"><span class="r1">Turn your phone sideways for a bigger view</span><span class="r2">Drag sideways to read. Turn your phone for a bigger view.</span></p>'],
  [SITE + 'base.css.js', '@media(orientation:portrait) and (max-width:599px){#ov[data-m=fit] .rot{display:block}}\n',
    '#ov .rot span{display:none}\n#ov .obar button[hidden]{display:none}\n@media(orientation:portrait) and (max-width:599px){#ov .rot{display:block}#ov[data-m=fit] .r1,#ov:not([data-m=fit]) .r2{display:inline}#ov[data-yf] .pan{overflow-y:hidden}}\n'],
  [SITE + 'runtime.js', "let ovFrom=null,ovM='fit';",
    "let ovFrom=null,ovM='fit',ovUser=false;\nconst ovPh=matchMedia('(orientation:portrait) and (max-width:599px)');"],
  [SITE + 'runtime.js', "function ovScale(){const p=$('.pan',ov);ov.style.setProperty('--ok',ovM==='fit'?Math.max(.1,Math.min((p.clientWidth-32)/1280,(p.clientHeight-32)/720)):1)}",
    // ovPick leaves data-m at fill, so the phone hint is showing when it measures; the caller sets the real mode after
    "function ovPick(){\n if(!ovPh.matches)return 'fit';\n ov.dataset.m='fill';\n return ($('.pan',ov).clientHeight-32)/720>=1?'full':'fill';\n}\n" +
    "function ovScale(){\n const p=$('.pan',ov),room=(p.clientHeight-32)/720,k=ovM==='fit'?Math.max(.1,Math.min((p.clientWidth-32)/1280,room)):ovM==='fill'?Math.max(.1,Math.min(1,room)):1;\n ov.style.setProperty('--ok',k);\n if(k*720+32<=p.clientHeight+1)ov.setAttribute('data-yf','');else ov.removeAttribute('data-yf');\n $('.fl',ov).hidden=!(ovPh.matches&&room<1);\n}"],
  [SITE + 'runtime.js', "if(m==='full')p.tabIndex=0;else p.removeAttribute('tabindex');", "if(m!=='fit')p.tabIndex=0;else p.removeAttribute('tabindex');"],
  [SITE + 'runtime.js', "if(om){ovSet(om.dataset.m);return}", "if(om){ovUser=true;ovSet(om.dataset.m);return}"],
  [SITE + 'runtime.js', "ov.showModal();ovSet('fit');", "ovUser=false;ov.showModal();ovSet(ovPick());"],
  [SITE + 'runtime.js', "const k=$$('button,[tabindex=\"0\"]',ov),a=document.activeElement;", "const k=$$('button,[tabindex=\"0\"]',ov).filter(x=>!x.hidden),a=document.activeElement;"],
  [SITE + 'runtime.js', "new ResizeObserver(()=>{if(ov.open)ovScale()}).observe($('.pan',ov));",
    "new ResizeObserver(()=>{\n if(!ov.open)return;\n if(!ovUser||(ovM==='fill'&&!ovPh.matches)){const w=ovPick();ov.dataset.m=ovM;if(w!==ovM){ovSet(w);return}}\n ovScale();\n}).observe($('.pan',ov));"],
  // 2. The open Contents sheet keeps Tab inside: the skip link goes inert with the page behind, and Tab and Shift+Tab wrap at the ends.
  [SITE + 'runtime.js', "function openNav(){rail.classList.add('open');B.classList.add('nav');app.inert=bar.inert=true;",
    "const navBg=[app,bar,$('.skip')];\nfunction openNav(){rail.classList.add('open');B.classList.add('nav');navBg.forEach(x=>{x.inert=true});"],
  [SITE + 'runtime.js', "B.classList.remove('nav');app.inert=bar.inert=false;", "B.classList.remove('nav');navBg.forEach(x=>{x.inert=false});"],
  [SITE + 'runtime.js', "  else if(!e.shiftKey&&a===k[k.length-1]){e.preventDefault();k[0].focus()}\n }\n});",
    "  else if(!e.shiftKey&&a===k[k.length-1]){e.preventDefault();k[0].focus()}\n }\n else if(e.key==='Tab'&&rail.classList.contains('open')){\n  const k=$$('a[href],button',rail).filter(x=>x.offsetParent),a=document.activeElement;\n  if(!rail.contains(a)){e.preventDefault();k[0].focus()}\n  else if(e.shiftKey&&a===k[0]){e.preventDefault();k[k.length-1].focus()}\n  else if(!e.shiftKey&&a===k[k.length-1]){e.preventDefault();k[0].focus()}\n }\n});"],
  // 3. Foundry's compact rail rows hold from 1024 up only; below it the phone rule's 44px rows apply.
  [SITE + 'systems/foundry.js', '.row{min-height:36px}', '@media (min-width:1024px){.row{min-height:36px}}'],
  [SITE + 'systems/foundry.js', '.pgs .row{padding-left:16px;border-bottom:0;min-height:32px}', '.pgs .row{padding-left:16px;border-bottom:0}\n@media (min-width:1024px){.pgs .row{min-height:32px}}'],

]
// The layer added on the kit copy for the slot registry and the editor: it applies to the copy as it stood before, so a re-sync from the kit
// source runs both lists and the round-trip check runs this one alone.
export const LAYER_PATCHES = [
  // ---- Slot ids (the editor's registry). t() and rect() take `id` and write it as data-slot; the page files get their ids from
  // kit-slot-ids.json, applied after these patches (see applySlotIds). Only code that reads the markup t() writes is patched here.
  ['08_v2_book/lib/blocks.js', '// Text. base = baseline y (else y = top of the line box). Without w the text does not wrap.\nexport function t(P, o) {', [
    '// Slot ids. `id` on t() and rect() names a thing a person can change: \'title\' on the cover page is "cover.title" (data-slot). An id with a dot is',
    '// shared and kept as written (\'all.footer\'). The same id drawn twice on one page is numbered after the first: title, title2, title3, in draw order.',
    '// `fixed` marks text the book works out itself (a folio, a section number): nothing to edit. `kind` (\'logo\' | \'image\') says what a rect holds.',
    '// slotProbe.log, when set, is told about every slot as it is drawn, so the registry builder can measure it; the page HTML is the same either way.',
    'const USED = new WeakMap();',
    'export const slotProbe = { log: null, raw: false, judge: null };',
    '// A slot a kit draws on many pages (the sample invoice rows, a status word) is one shared slot. SHARED_IDS names it by the slot\'s own id (kit and numbered page id),',
    '// never by the words drawn, so a person\'s text that happens to read like the sample never changes which slot an element is. slotProbe.raw turns the lookup off.',
    'const SHARED_IDS = {};',
    '// Text the book works out itself (a folio, a figure, a colour code) is fixed by its slot id, found once from the kit\'s sample render (kit-slot-fixed.mjs). What is drawn',
    '// never decides it: a project named "3M" keeps its name slots. slotProbe.judge, when set, is told of each text slot drawn and whether it holds words, to build that table.',
    'const FIXED_IDS = {};',
    'function slotOf(P, o) {',
    '  if (o.id == null) return null;',
    '  const key = P.ctx || P, seen = USED.get(key) || USED.set(key, new Map()).get(key);',
    '  const base = (String(o.id).includes(\'.\') ? String(o.id) : `${P.ctx?.id ?? \'\'}.${o.id}`);',
    '  if (o.shared || base.startsWith(\'all.\')) return base;',
    '  const k = (seen.get(base) || 0) + 1;',
    '  seen.set(base, k);',
    '  const id = k > 1 ? base + k : base;',
    '  return (!slotProbe.raw && SHARED_IDS[`${P.theme.id}|${id}`]) || id;',
    '}',
    '// Text with no words in it (a folio, a figure, a colour code, an empty box) is the book\'s own working: nothing a person would edit. Used to build FIXED_IDS only.',
    'const hasWords = (x) => /\\p{L}{2,}/u.test(String(x).replace(/<[^>]*>/g, \' \').replace(/&[a-z#0-9]+;/gi, \' \').replace(/#[0-9a-f]{3,8}\\b/gi, \' \').replace(/\\d+(?:\\.\\d+)?\\s*(?:px|pt|em|rem|ms|x|%|ch)\\b/gi, \' \'));',
    'export const slotAttr = (P, o, type) => {',
    '  const id = slotOf(P, o);',
    '  if (id == null) return o.fixed ? \' data-fixed\' : \'\';',
    '  if (type === \'text\') {',
    '    if (slotProbe.judge) slotProbe.judge({ P, id, words: hasWords(o.html ?? o.h ?? o.label ?? \'\') });',
    '    else if (FIXED_IDS[`${P.theme.id}|${id}`]) return \' data-fixed\';',
    '  }',
    '  if (slotProbe.log) slotProbe.log({ P, o, id, type });',
    '  return ` data-slot="${esc(id)}"${o.kind || type !== \'text\' ? ` data-kind="${o.kind || type}"` : \'\'}`;',
    '};',
    '',
    '// Text. base = baseline y (else y = top of the line box). Without w the text does not wrap.',
    'export function t(P, o) {'].join('\n')],
  ['08_v2_book/lib/blocks.js', 'return `<div class="t${o.cls ? \' \' + o.cls : \'\'}" style="${st}">', 'return `<div class="t${o.cls ? \' \' + o.cls : \'\'}"${slotAttr(P, o, \'text\')} style="${st}">'],
  ['08_v2_book/lib/blocks.js', 'return `<div class="a${o.cls ? \' \' + o.cls : \'\'}" style="${st}">${o.html || \'\'}</div>`;', 'return `<div class="a${o.cls ? \' \' + o.cls : \'\'}"${slotAttr(P, o, o.kind || (/class="a lg"|data-role="mark"/.test(o.html || \'\') || /^mark/.test(o.id || \'\') ? \'logo\' : /<img\\b/.test(o.html || \'\') ? \'image\' : \'text\'))} style="${st}">${o.html || \'\'}</div>`;'],
  ['08_v2_book/lib/blocks.js', 'export const logo = (P, kind, o) => `<div class="a lg" style="', 'export const logo = (P, kind, o) => `<div class="a lg"${slotAttr(P, LOGO_SLOT, \'logo\')} style="'],
  ['08_v2_book/lib/blocks.js', 'export const logoIn = (P, kind, o) => rect(P, { x: o.x,', 'export const logoIn = (P, kind, o) => rect(P, { ...LOGO_SLOT, x: o.x,'],
  ['08_v2_book/lib/blocks.js', 'export const slotAttr = (P, o, type) => {', 'const LOGO_SLOT = { id: \'all.logo\', shared: true, kind: \'logo\' };\nexport const slotAttr = (P, o, type) => {'],
  ['08_v2_book/lib/brand/logo.js', "import { esc, logoHtml as baseLogoHtml } from '../blocks.js';", "import { esc, logoHtml as baseLogoHtml, slotAttr } from '../blocks.js';\nconst LOGO_SLOT = { id: 'all.logo', shared: true, kind: 'logo' };"],
  ['08_v2_book/lib/brand/logo.js', 'export const logo = (P, kind, o) => `<div class="a lg" style="', 'export const logo = (P, kind, o) => `<div class="a lg"${slotAttr(P, LOGO_SLOT, \'logo\')} style="'],
  ['08_v2_book/lib/brand/logo.js', 'return `<div class="a" style="left:${n(o.x)}px;top:${n(o.y)}px;width:${n(o.w)}px;height:${n(o.h)}px;display:flex;', 'return `<div class="a"${slotAttr(P, LOGO_SLOT, \'logo\')} style="left:${n(o.x)}px;top:${n(o.y)}px;width:${n(o.w)}px;height:${n(o.h)}px;display:flex;'],
  // Foundry drops a customer's sample-only lines by matching the markup t() writes; the slot attribute may sit before style
  ['03_themes/38_foundry/tokens.js', 'class="t[^"]*" style="[^"]*">\\s*(?:<span style="opacity:', 'class="t[^"]*"(?: data-slot="[^"]*"| data-fixed)? style="[^"]*">\\s*(?:<span style="opacity:'],
  // A kit scale recorded as one colour's (tintScale.of) is never shown under another colour's name
  ['08_v2_book/lib/tones.js', '// Ink tones for a ground (SPEC 1.5)', "// A project's own ten steps as a ramp of `hex`; the ramp built here when there are none, or they are recorded as another colour's.\nexport function ownRamp(hex, scale) {\n  const built = ramp(hex), ten = scale && (!scale.of || scale.of.toUpperCase() === hex.toUpperCase()) ? scale.ten : null;\n  if (!ten) return built;\n  const at = ten.findIndex((h) => h.toUpperCase() === hex.toUpperCase()), best = at < 0 ? built.best : at;\n  return { steps: built.steps.map((s, i) => ({ step: s.step, hex: ten[i].toUpperCase(), base: i === best })), best };\n}\n\n// Ink tones for a ground (SPEC 1.5)"],
  ['03_themes/38_foundry/tokens.js', 'import { ramp, mix,', 'import { ramp, ownRamp, mix,'],
  ['03_themes/42_fieldwork/customer.js', "import { ramp, contrast, oklch } from '../../08_v2_book/lib/tones.js';", "import { ramp, ownRamp, contrast, oklch } from '../../08_v2_book/lib/tones.js';"],
  ['03_themes/42_fieldwork/pages5.js', 'verdict, ramp, ratioText }', 'verdict, ownRamp, ratioText }'],
  ["03_themes/38_foundry/tokens.js", "...steps('Ledger', hexOf(ink)), ...steps('Paper', PAPER), ...steps(accName, theme.source?.tintScale?.ten || hexOf(pal.accent.hex)), ...steps('Fern', hexOf(L.success)), ...steps('Clay', hexOf(L.danger)),", "...steps('Ledger', hexOf(ink)), ...steps('Paper', PAPER), ...steps(accName, ownRamp(pal.accent.hex, theme.source?.tintScale).steps.map((s) => s.hex)), ...steps('Fern', hexOf(L.success)), ...steps('Clay', hexOf(L.danger)),"],
  ["03_themes/42_fieldwork/pages5.js", "const y = y0 + i * pitch, sy = a4 ? y + 32 : y, R = i === 0 && theme.source?.tintScale ? ((r) => ({ ...r, steps: r.steps.map((x, k) => ({ ...x, hex: theme.source.tintScale.ten[k] })) }))(ramp(field)) : ramp(field), lo = Math.max(0, Math.min(R.best - 3, 5)), levels = R.steps.slice(lo, lo + 5).map((x) => x.hex).reverse();", "const y = y0 + i * pitch, sy = a4 ? y + 32 : y, R = ownRamp(field, theme.source?.tintScale), lo = Math.max(0, Math.min(R.best - 3, 5)), levels = R.steps.slice(lo, lo + 5).map((x) => x.hex).reverse();"],
  ["03_themes/42_fieldwork/customer.js", "    // the first colour is the one the Tints tool scales: its row is the person's own ten steps\n    ramp(c.hex).steps.map((st, i) => (r === 0 && theme.source?.tintScale ? { ...st, hex: theme.source.tintScale.ten[i] } : st)).forEach((st, i) => {", "    // the colour the Tints tool scales shows the person's own ten steps\n    ownRamp(c.hex, theme.source?.tintScale).steps.forEach((st, i) => {"],
]
LAYER_PATCHES.push(...SLOT_PATCHES, ...EDIT_PATCHES, ...FIX_PATCHES)
export const PATCHES = [...BASE_PATCHES, ...LAYER_PATCHES]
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

function patchIn(root, file, find, put) {
  const p = join(root, file)
  // no `find`: the whole file is ours
  if (find === null) return writeFileSync(p, put)
  const src = readFileSync(p, 'utf8')
  const hits = typeof find === 'string' ? src.split(find).length - 1 : (src.match(new RegExp(find.source, find.flags.replace('g', '') + 'g')) || []).length
  if (hits !== 1) throw new Error(`patch for ${file} matched ${hits} times; check the source: ${String(find).slice(0, 90)}`)
  writeFileSync(p, src.replace(find, typeof find === 'string' ? () => put : put))
}
/** Applies a patch list to a copy of the v2 folder at `root`. */
export function applyPatches(root, patches) { for (const [file, find, put] of patches) patchIn(root, file, find, put) }
/** Writes the slot ids from the table into the page files of the copy at `root`; a call that is not the one the table was planned for stops it. */
export function applyIds(root) {
  const table = JSON.parse(readFileSync(TABLE_FILE, 'utf8'))
  for (const file of Object.keys(table)) writeFileSync(join(root, file), applySlotIds(file, readFileSync(join(root, file), 'utf8'), table))
}

// Moves the built folders over the real ones; if a move fails the ones already moved are put back.
function swapIn(stage, out, subs) {
  const old = join(stage, '.old'), done = []
  mkdirSync(old, { recursive: true })
  try {
    for (const sub of subs) {
      if (existsSync(join(out, sub))) renameSync(join(out, sub), join(old, sub))
      done.push(sub)
      if (existsSync(join(stage, sub))) renameSync(join(stage, sub), join(out, sub))
    }
  } catch (e) {
    for (const sub of done) { rmSync(join(out, sub), { recursive: true, force: true }); if (existsSync(join(old, sub))) renameSync(join(old, sub), join(out, sub)) }
    throw e
  }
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
  // Everything is built in a folder beside the real one and swapped in only when every step has worked: a patch that no longer matches
  // leaves the working copy as it was.
  const SUBS = ['08_v2_book', '03_themes', '05_board']
  const stage = join(dirname(OUT), `.v2-stage-${process.pid}`)
  rmSync(stage, { recursive: true, force: true })
  let n = 0
  try {
    n += copyTree(join(from, '08_v2_book', 'lib'), join(stage, '08_v2_book', 'lib'))
    for (const t of V2_THEME_FOLDERS) {
      n += copyTree(join(from, '03_themes', t), join(stage, '03_themes', t))
      // the kit image folder, for a theme that reads it (masters are the sources of the webp files, not served)
      if (walk(join(stage, '03_themes', t)).some((p) => readFileSync(p, 'utf8').includes(IMAGES.split('/')[1]))) {
        n += copyTree(join(from, IMAGES, t), join(stage, IMAGES, t), (name) => !/\.png$/i.test(name))
      }
    }
    applyPatches(stage, PATCHES)
    for (const p of walk(stage)) {
      const src = readFileSync(p, 'utf8')
      const next = CREDIT.reduce((s, [a, b]) => s.replace(a, b), src)
      if (next !== src) writeFileSync(p, next)
    }
    // The slot ids go in last: the table counts the calls to draw in each page file as it stands once the patches above have run.
    applyIds(stage)
    // No path into a checkout may survive in the copy.
    for (const p of walk(stage)) if (/['"`][A-Z]:[\\/]/.test(readFileSync(p, 'utf8'))) throw new Error(`absolute path left in ${relative(stage, p)}`)
    swapIn(stage, OUT, SUBS)
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
  console.log(`copied ${n} files into ${relative(process.cwd(), OUT)}`)
}

if (process.argv[1] && process.argv[1].endsWith('sync-v2-kits.mjs')) main()
