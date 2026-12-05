// Theme 37, Market Day: the book is one year of a stall's season calendar. Every page is twelve month columns of 100 px (x = 40 + 100 (m - 1)); a Wattle field fills the
// months that are in season, top to bottom, and a Paper price card stands at its foot saying what is in, who grew it, how far it came and what it costs. The field moves once
// per section (FIELDS). Every text colour comes from tones(ground), measured against the ground it sits on, so any palette builds. Brand copy goes through ctx.esc() or
// ghost() only; nothing here slices or splits a brand string. The demo brand's own words live in showcase.js only.
import { ratio, hexToRgb, rgbToHex } from '../../engine/color.js';
import { copy } from './showcase.js';

// ---- the book ----
// ground: the opener's ground, a role of groundsOf: paper, board or price.
export const SECTIONS = [
  { n: 1, name: 'Brand', open: 'open-brand', ground: 'paper', pages: [['who', 'Who we are'], ['voice', 'Voice'], ['words', 'Words']] },
  { n: 2, name: 'Logo', open: 'open-logo', ground: 'board', pages: [['mark', 'The mark'], ['versions', 'Versions'], ['space', 'Space and size'], ['misuse', 'Misuse']] },
  { n: 3, name: 'Colour', open: 'open-colour', ground: 'price', pages: [['palette', 'Palette'], ['tints', 'Tints'], ['pairs', 'Pairs'], ['values', 'Values']] },
  { n: 4, name: 'Type', open: 'open-type', ground: 'board', pages: [['faces', 'Typefaces'], ['scale', 'Scale'], ['hierarchy', 'In use'], ['type-rules', 'Type rules']] },
  { n: 5, name: 'Layout', open: 'open-layout', ground: 'board', pages: [['grid', 'Grid'], ['compositions', 'Compositions']] },
  { n: 6, name: 'In use', open: 'open-use', ground: 'price', pages: [['digital', 'Digital'], ['print', 'Print'], ['social', 'Social']] },
  { n: 7, name: 'Close', open: 'open-close', ground: 'paper', pages: [['summary', 'On one page'], ['contact', 'Contact']] },
];
export const FULL = ['cover', 'contents', ...SECTIONS.flatMap((s) => [s.open, ...s.pages.map((p) => p[0])])];
// The Free edition: a fixed shorter list, chosen from the plan in the route (ctx.skeleton), never from a request.
export const SKELETON = ['cover', 'mark', 'palette', 'faces', 'pairs', 'values', 'summary'];
export const brandOrder = (ctx) => (ctx.skeleton ? SKELETON : FULL);
export const fullFolio = (id) => FULL.indexOf(id) + 1;
export const pad = (n, w = 2) => String(n).padStart(w, '0');
export const sectionOf = (id) => SECTIONS.find((s) => s.open === id || s.pages.some((p) => p[0] === id));
export const titleOf = (id) => {
  if (id === 'cover') return 'Cover'; if (id === 'contents') return 'Contents';
  for (const s of SECTIONS) { if (s.open === id) return s.name; const p = s.pages.find((q) => q[0] === id); if (p) return p[1]; }
  return id;
};

// ---- the season: one field per run of pages. `to` is the last page number it holds; months are 1 (Jan) to 12 (Dec). ----
export const FIELDS = [
  { to: 2, months: [1, 2] }, { to: 6, months: [2, 3, 4] }, { to: 11, months: [4, 5, 6, 7] }, { to: 16, months: [8] },
  { to: 21, months: [9, 10] }, { to: 24, months: [10, 11] }, { to: 28, months: [11, 12] }, { to: 31, months: [12, 1, 2] },
];
export const fieldIndex = (n) => FIELDS.findIndex((f) => n <= f.to);
export const mx = (m) => 40 + 100 * (m - 1);
export const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
// the field's runs of columns as [x0, x1], left to right
export function runsOf(months) {
  const ms = [...months].sort((a, b) => a - b), out = [];
  for (const m of ms) { const last = out[out.length - 1]; if (last && last.m1 === m - 1) { last.m1 = m; last.x1 = mx(m) + 100; } else out.push({ m0: m, m1: m, x0: mx(m), x1: mx(m) + 100 }); }
  return out;
}
// the widest run of columns without the field (linear, Jan to Dec): where an opener lists its pages
export function freeRun(months) {
  const free = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((m) => !months.includes(m));
  const runs = runsOf(free);
  return runs.sort((a, b) => (b.x1 - b.x0) - (a.x1 - a.x0))[0];
}

// ---- colour ----
export const mix = (a, b, t) => { const A = hexToRgb(a), B = hexToRgb(b); return rgbToHex(A.map((v, i) => v + (B[i] - v) * t)); };
// The brand's four colours by role of use, whatever roles the project gave them: price (the action colour), board (text, the darkest), paper (the ground, the lightest),
// wattle (the field: the mark or highlight colour, else what is left, else paper nudged to the price colour).
export function groundsOf(ctx) {
  const cs = ctx.colours, lum = (h) => ratio(h, '#000000');
  const by = (...roles) => (cs.find((c) => roles.includes(c.role)) || {}).hex;
  const price = by('action') || cs[0].hex;
  const rest = cs.map((c) => c.hex).filter((h) => h !== price).sort((a, b) => lum(a) - lum(b));
  const board = by('text') || rest[0] || '#1c1c1c', paper = by('ground') || rest[rest.length - 1] || '#f2f2f2';
  const wattle = by('mark', 'highlight') || rest.find((h) => h !== board && h !== paper) || mix(paper, price, 0.5);
  return { price, board, paper, wattle };
}
// The tones a page draws in on one ground. ink: full text. quiet: ghost ink for small type (5.0:1 or more). soft: ghost ink for type of 24 px and up (3.4:1 or more).
// hair: a 1 px rule. wash: a faint field.
export function tones(ctx, ground) {
  const G = groundsOf(ctx);
  const cands = [G.board, G.paper];
  let ink = cands.find((c) => ratio(c, ground) >= 7) || cands.slice().sort((a, b) => ratio(b, ground) - ratio(a, ground))[0];
  if (ratio(ink, ground) < 4.5) { const best = ['#ffffff', '#000000'].sort((a, b) => ratio(b, ground) - ratio(a, ground))[0]; if (ratio(best, ground) > ratio(ink, ground)) ink = best; }
  const find = (min) => { for (let f = 0.3; f <= 1.001; f += 0.02) { const c = mix(ground, ink, f); if (ratio(c, ground) >= min) return c; } return ink; };
  return { ground, ink, quiet: find(5.0), soft: find(3.4), hair: mix(ground, ink, 0.2), wash: mix(ground, ink, 0.08), sig: G.price, dark: ratio(ground, '#000000') < ratio(ground, '#FFFFFF') };
}
export const onTone = (ctx, fg, bg, min = 4.5) => (ratio(fg, bg) >= min ? fg : tones(ctx, bg).ink);
export const varsOf = (t) => `--g:${t.ground};--ink:${t.ink};--quiet:${t.quiet};--soft:${t.soft};--hair:${t.hair};--wash:${t.wash};--sig:${t.sig}`;

// ---- drawing ----
export const n1 = (v) => Math.round(v * 10) / 10;
export const at = (x, y, w, h, inner, { cls = '', style = '' } = {}) => `<div class="a ${cls}" style="left:${n1(x)}px;top:${n1(y)}px;${w != null ? `width:${n1(w)}px;` : ''}${h != null ? `height:${n1(h)}px;` : ''}${style}">${inner}</div>`;
export const hr = (x, y, w, c = 'var(--ink)', t = 1) => `<div class="a" style="left:${n1(x)}px;top:${n1(y)}px;width:${n1(w)}px;height:${t}px;background:${c}"></div>`;
export const vr = (x, y, h, c = 'var(--hair)', t = 1) => `<div class="a" style="left:${n1(x)}px;top:${n1(y)}px;width:${t}px;height:${n1(h)}px;background:${c}"></div>`;
export const fill = (x, y, w, h, c, extra = '') => `<div class="a" style="left:${n1(x)}px;top:${n1(y)}px;width:${n1(w)}px;height:${n1(h)}px;background:${c};${extra}"></div>`;
export const svgAt = (x, y, w, h, inner, cls = '') => `<svg class="a ${cls}" style="left:${n1(x)}px;top:${n1(y)}px" width="${n1(w)}" height="${n1(h)}" viewBox="0 0 ${n1(w)} ${n1(h)}" aria-hidden="true">${inner}</svg>`;
// a rectangle of colour with its own tones for the text inside it
export const field = (ctx, x, y, w, h, ground, inner = '', style = '') => `<div class="a" style="left:${n1(x)}px;top:${n1(y)}px;width:${n1(w)}px;height:${n1(h)}px;background:${ground};${varsOf(tones(ctx, ground))};color:var(--ink);overflow:hidden;${style}">${inner}</div>`;

// The mark for now: three berries on one stem, in a 160 box. berry and stem are colours.
export function berries(size, berry, stem) {
  const k = size / 160;
  return `<g transform="scale(${k})"><path d="M80 158 C80 136 79 112 78 84 M79 128 L48 98 M78 98 L112 90 M78 84 L82 44" fill="none" stroke="${stem}" stroke-width="5" stroke-linecap="round"/>`
    + `<circle cx="46" cy="94" r="26" fill="${berry}"/><circle cx="114" cy="84" r="30" fill="${berry}"/><circle cx="83" cy="36" r="24" fill="${berry}"/></g>`;
}

// The display face measured: width of a string at a size (tracking included), cap height, and where the baseline falls in a line box of line-height 1.
export function measure(ctx) {
  const face = ctx.faces.find((f) => f.role === 'display' && f.style !== 'italic' && f.weight === ctx.weights.heading) || ctx.faces.find((f) => f.role === 'display');
  const font = ctx.loadFont(face.stem), upm = font.unitsPerEm;
  const cap = ((font.tables.os2 && font.tables.os2.sCapHeight) || 0.7 * upm) / upm;
  const width = (s, size, track = -0.01) => [...String(s)].reduce((a, ch) => a + font.charToGlyph(ch).advanceWidth * size / upm, 0) + track * size * [...String(s)].length;
  const fit = (s, w, max, track = -0.01) => Math.min(max, (w / Math.max(width(s, 100, track), 1)) * 100);
  const hh = font.tables.hhea || {}, asc = (hh.ascender ?? font.ascender) / upm, desc = Math.abs((hh.descender ?? font.descender) / upm);
  const base = (1 - (asc + desc)) / 2 + asc;
  return { cap, width, fit, base };
}
// a display word with its baseline on an exact y
export const word = (M, x, base, text, size, { w, cls = '', style = '' } = {}) =>
  at(x, base - size * M.base, w, size, text, { cls: `d ${cls}`, style: `font-size:${n1(size)}px;${style}` });
// a body or H1 line box whose first baseline sits on y: line-height lh, size px
export const baseTop = (base, size, lh) => base - (lh - size) / 2 - size * 0.8;

// A display word that crosses the field: cut into slices at the field's edges, each slice an overflow-hidden box with the word inside it, set in the ink of what lies under it
// (the ground's ink off the field, the field's ink on it). Every slice is measured on a flat colour, and only the first is read aloud.
export function across(ctx, M, x, base, raw, size, ground, runs, track = -0.02) {
  const G = groundsOf(ctx), W = M.width(raw, size, track), E = ctx.esc(raw);
  const cuts = [...new Set([0, 1280, ...runs.flatMap((r) => [r.x0, r.x1])])].sort((a, b) => a - b);
  const top = base - size * M.base;
  let out = '', first = true;
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i], b = cuts[i + 1];
    if (b <= x || a >= x + W + 8) continue;
    const inside = runs.some((r) => a >= r.x0 && b <= r.x1);
    const ink = tones(ctx, inside ? G.wattle : ground).ink;
    out += at(a, top - size * 0.1, b - a, size * 1.3, `<span class="d" style="position:absolute;left:${n1(x - a)}px;top:${n1(size * 0.1)}px;font-size:${n1(size)}px;letter-spacing:${track}em;color:${ink}"${first ? '' : ' aria-hidden="true"'}>${E}</span>`, { style: 'overflow:hidden' });
    first = false;
  }
  return out;
}

// ---- slots ----
// A slot set as the content would be set: when the project has not written the field, a ghost line (`text`) with the engine's "what, how long and an example" under it
// as one mono note. When the project has written it, its own words.
export function ghost(ctx, value, path, text, opts = {}) {
  const h = ctx.esc(value);
  if (!ctx.placeholders || ctx.placeholders.label(h) === h) return h;
  const en = ctx.placeholders.entries.find((x) => x.path === path);
  if (!en) return h;
  const E = ctx.esc;
  return `<span class="ph-b" data-ph="${path}"><span class="ph-w">${E(text || en.what)}</span><span class="ph-m">${text && text !== en.what && opts.what !== false ? `${E(en.what)} ` : ''}${E(en.length)}.${en.first && opts.example !== false ? ` Example: ${E(en.example)}` : ''}</span></span>`;
}
export const isGhost = (ctx, value) => !!ctx.placeholders && ctx.placeholders.label(ctx.esc(value)) !== ctx.esc(value);
// a line the project has no field for, set as ghost type with one mono note under it
export const ghostRule = (ctx, line, note) => `<span class="ph-b"><span class="ph-w">${ctx.esc(line)}</span>${note ? `<span class="ph-m">${ctx.esc(note)}</span>` : ''}</span>`;
export const PHOTO_NOTE = 'Your photograph. Example: a stall at first light, hands mid-task.';
// the customer's own name, or the showcase's: the cover and the foot set it where the logo will go
export const nameOf = (ctx) => String((typeof ctx.real === 'function' ? ctx.real(copy(ctx, 'name')) : copy(ctx, 'name')) || '');
export const isSlot = (ctx) => ctx.edition === 'slot';

// ---- the price card ----
// Paper, square, flat. x field + 12 to field end - 12 (the first run of the field), the foot on y 664. Food in the display face, grower and region, the distance in mono, the price
// in Price red. Slot: one ghost line. Min height 128.
// A field one month wide (100 px) would crush the card, so the card keeps NARROW_W (220) and hangs out past the field's right edge (or its left, near the page's right edge);
// where that part of it lies on a Paper ground it gets a hairline so its edge reads. The page keeps the hung part of the foot clear.
// box: { x, w, minH } moves or resizes the card along the field's foot, for a page whose role asks for it; the default is the field's first run.
export const NARROW_W = 220;
export function priceCard(ctx, fi, { note = '', box = null, ground = null } = {}) {
  const G = groundsOf(ctx), run = runsOf(FIELDS[fi].months)[0], t = tones(ctx, G.paper), E = ctx.esc;
  const narrow = !box && run.x1 - run.x0 < 160, w = (box && box.w) || (narrow ? NARROW_W : run.x1 - run.x0 - 24);
  let x = (box && box.x) ?? run.x0 + 12;
  if (narrow && x + w > 1240) x = run.x1 - 12 - w;
  const minH = (box && box.minH) || 136;
  const price = onTone(ctx, G.price, G.paper, 4.5);
  let inner;
  if (isSlot(ctx)) {
    inner = `<div><span class="ph-b"><span class="ph-w" style="font:400 24px/28px var(--display)">${E(note ? "What's in, one line." : "What's in")}</span>${note ? `<span class="ph-m">${E(note)}</span>` : ''}</span></div>`;
  } else {
    const c = (k) => E(copy(ctx, `page.card.${fi}.${k}`, ''));
    inner = `<div><div class="cf">${c('food')}</div><div class="cg">${c('grower')}</div><div class="m" style="margin-top:8px;white-space:normal">${c('km')}</div></div><div class="cp" style="color:${price}">${c('price')}</div>`;
  }
  const edge = narrow && ground && ground === G.paper ? `box-shadow:inset 0 0 0 1px ${tones(ctx, G.paper).hair};` : '';
  return `<div class="a card" style="left:${x}px;bottom:56px;width:${w}px;min-height:${minH}px;background:${G.paper};${edge}${varsOf(t)}">${inner}</div>`;
}

// ---- head and foot ----
function head(ctx, id, ground, months) {
  const G = groundsOf(ctx), tg = tones(ctx, ground), tw = tones(ctx, G.wattle);
  return MONTHS.map((m, i) => {
    const on = months.includes(i + 1);
    return at(mx(i + 1) + 12, 12, 88, 16, `<span class="lb" style="color:${on ? tw.ink : tg.quiet}">${m}</span>`);
  }).join('');
}
function foot(ctx, id, ground, runs) {
  const G = groundsOf(ctx), n = fullFolio(id), sec = sectionOf(id), free = !!ctx.skeleton;
  const bg = (x0, x1) => (runs.some((r) => x0 < r.x1 && x1 > r.x0) ? G.wattle : ground);
  const top = baseTop(700, 11, 16);
  const cell = (x, w, align, html, onField, keep) => {
    const over = bg(x, x + w) === G.wattle;
    if (over && !keep) return ''; // under the card's columns the foot text is skipped
    return at(x, top, w, 16, html.replace('{ink}', tones(ctx, over ? G.wattle : ground).ink), { style: `text-align:${align}` });
  };
  const brand = free ? 'Made with UI L4B' : copy(ctx, 'page.foot.brand', `${nameOf(ctx)}. Brand guidelines.`);
  const label = id === 'cover' ? 'Cover' : id === 'contents' ? 'Contents' : sec ? sec.name : '';
  return cell(40, 280, 'left', `<span class="ft" style="color:{ink}">${ctx.esc(brand)}</span>`, false, free)
    + cell(640, 280, 'left', `<span class="ft" style="color:{ink}">${ctx.esc(label)}</span>`, false, false)
    + cell(1140, 100, 'right', `<span class="m" style="color:{ink};font-size:11px">${pad(n)}</span>`, false, true);
}

export const portrait = (ctx) => !!ctx.size && ctx.size.h > ctx.size.w;

// A page: ground, the field, the body, then the head, foot and card. photo: true when the body is a photograph y 40 to 672 (the field then shows only in the head and foot).
// `over` is drawn last.
export function page(ctx, id, ground, body, { over = '', card = true, cardNote = '', cardBox = null, grow = false } = {}) {
  const n = fullFolio(id), fi = fieldIndex(n), F = FIELDS[fi], G = groundsOf(ctx), runs = runsOf(F.months);
  const t = tones(ctx, ground);
  const fld = runs.map((r) => fill(r.x0, 0, r.x1 - r.x0, 720, G.wattle, grow ? 'transform-origin:top' : '').replace('class="a"', `class="a${grow ? ' grow' : ''}"`)).join('');
  const rule = ground === G.paper ? hr(40, 39, 1200, onTone(ctx, G.price, G.paper, 3), 2) : '';
  return `<section class="pg md" data-page="${id}" style="${varsOf(t)}">${fld}${body}${rule}${head(ctx, id, ground, F.months)}${foot(ctx, id, ground, runs)}${card ? priceCard(ctx, fi, { note: cardNote, box: cardBox, ground }) : ''}${over}</section>`;
}

export function css(ctx, photoCss) {
  const B = ctx.brand, d = B.fonts.display, b = B.fonts.body, W = ctx.weights;
  return `.pg.md{--mono:'Space Mono',monospace;--display:'${d.family}',serif;--body:'${b.family}',sans-serif;
background:var(--g);color:var(--ink);font-family:var(--body);font-size:16px;line-height:24px;-webkit-font-smoothing:antialiased;font-kerning:normal;isolation:isolate;overflow:hidden}
.pg.md :where(h1,h2,h3,p,div,span){margin:0;padding:0}
.pg.md .a{position:absolute;box-sizing:border-box;min-width:0}
.pg.md svg{display:block;overflow:visible}
.pg.md .m{font:400 12px/16px var(--mono);letter-spacing:0;color:var(--ink);font-variant-numeric:tabular-nums;white-space:nowrap}
.pg.md .q{color:var(--quiet)}
.pg.md .lb{font:600 11px/16px var(--body);letter-spacing:.08em;text-transform:uppercase;color:var(--ink);white-space:nowrap}
.pg.md .ft{font:400 11px/16px var(--body);letter-spacing:.02em;white-space:nowrap}
.pg.md .d{font-family:var(--display);font-weight:${W.heading};color:var(--ink);line-height:1;white-space:nowrap;letter-spacing:-.02em}
.pg.md .h1{font-family:var(--display);font-weight:${W.heading};font-size:48px;line-height:1.05;letter-spacing:-.01em;color:var(--ink);white-space:normal}
.pg.md .h2{font-family:var(--display);font-weight:${W.heading};font-size:28px;line-height:1.15;letter-spacing:0;color:var(--ink);white-space:normal}
.pg.md .b{font:${W.regular || 400} 16px/24px var(--body);color:var(--ink);text-wrap:pretty;max-width:60ch}
.pg.md .cap{font:400 13px/18px var(--body);color:var(--ink)}
.pg.md .big{font-family:var(--display);font-weight:${W.heading};letter-spacing:-.01em;color:var(--ink);white-space:normal;text-wrap:balance}
.pg.md .card{display:flex;flex-direction:column;justify-content:space-between;padding:12px;color:var(--ink);z-index:2}
.pg.md .cf{font:400 24px/28px var(--display);color:var(--ink)}
.pg.md .cg{font:400 13px/18px var(--body);color:var(--ink);margin-top:4px}
.pg.md .cp{font:400 24px/28px var(--display);margin-top:12px}
.pg.md .ph-b{display:block;width:auto;border:0;padding:0;text-align:inherit}
.pg.md .ph-w{display:block;color:var(--quiet);font:inherit;letter-spacing:inherit;text-wrap:pretty;margin:0}
.pg.md .h1 .ph-w,.pg.md .big .ph-w,.pg.md .d .ph-w,.pg.md .h2 .ph-w{color:var(--soft)}
.pg.md .ph-m{display:block;margin-top:8px;font:400 12px/16px var(--mono);letter-spacing:0;color:var(--ink);white-space:normal;text-transform:none;font-weight:400;text-decoration:none;max-width:60ch}
.pg.md .nt{font:400 12px/16px var(--mono);color:var(--ink);white-space:normal}
@keyframes md-grow{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0 0 0 0)}}
@media screen and (prefers-reduced-motion:no-preference){.pg.md .grow{animation:md-grow 600ms cubic-bezier(.23,1,.32,1) both}}
${photoCss}`;
}
