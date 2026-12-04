// Foundry page layouts: every content page is an app screen (PLAN 2.1 and 4). A rail of the section's pages sits in c 0-2 (x 48 to 332),
// the content sits in white panels in c 3-11 (x 348 to 1232), a pill carries the folio, no head hairline, no foot hairline.
// A4 has no room for a rail: the lockup and breadcrumb sit in a top bar and the panels run the full measure.
import { kit, frame, t, rect, hr, pill, logo, logoHtml, logoIn, kv, esc, textOn } from '../../08_v2_book/lib/blocks.js';
import { TITLES } from '../../08_v2_book/lib/pagelist.js';
import { contrast, ratioText, oklchText, ramp, verdict, oklch } from '../../08_v2_book/lib/tones.js';
import { C, tk } from './tokens.js';

const RAIL_NAME = { space: 'Clear space and size', words: 'Write this, not this' };
const railName = (id) => RAIL_NAME[id] || TITLES[id];
const range = (x) => (x.from === x.to ? `${x.from}` : `${x.from} to ${x.to}`);
const dk = (P) => P.T.dark;
const LINE = (P) => (dk(P) ? '#2A2B31' : C.line);
const pnl = (P, x, y, w, h, o = {}) => rect(P, { x, y, w, h, bg: o.bg || (dk(P) ? '#111215' : '#FFFFFF'), bd: o.bd || LINE(P), r: o.r ?? 12, st: o.st, cls: o.cls });
const edge = (hex, ground = '#FFFFFF') => (contrast(hex, ground) < 1.3 ? C.line : null);
const marker = () => ''; // the left-side bar is retired: the lime marker is only ever a highlight behind words
const hl = (P, text, word) => esc(text).replace(esc(word), (m) => `<span style="background:${tk(P.theme).marker};color:${tk(P.theme).markerInk};padding:0 4px">${m}</span>`);
const INV = [['Harlow Joinery', '12 Sep', '$2,400.00'], ['Mende Studio', '03 Sep', '$860.00'], ['Okoro Print', '26 Aug', '$1,120.00']];

// ---------------------------------------------------------------- the shell: lockup, breadcrumb, rail, folio pill
function rail(P, ctx, o) {
  const sec = ctx.sections.find((x) => x.n === ctx.secN), hair = LINE(P); let s = '';
  if (o.rail === 'sections' || !sec) return ''; // the rail holds the mark only; the contents page lists the sections once
  s += t(P, { x: 48, y: 96, size: 12, c: 'quiet', h: sec.name });
  const rows = sec.ids.filter((id) => !id.startsWith('open-'));
  rows.forEach((id, i) => {
    const y = 124 + i * 36, cur = !o.noCur && id === ctx.id;
    // the current row is a full-row tint with heavier text, as the app marks a selected row; never a bar or chip
    if (cur) s += rect(P, { x: 40, y: y + 2, w: 292, h: 32, r: 8, bg: P.T.wash });
    s += t(P, { f: 'm', x: 52, base: y + 23, size: 12, c: 'quiet', h: `${sec.n}.${i + 1}` });
    s += t(P, { x: 88, base: y + 24, size: 16, wt: cur ? 500 : 400, c: cur ? 'ink' : 'soft', h: railName(id) });
  });
  return s;
}
function chrome(P, ctx, o, theme) {
  const g = P.g, a4 = g.a4; let s = '';
  const crumb = ctx.id.startsWith('open-') ? ctx.secName : ctx.secName && ctx.secName !== ctx.title ? `${ctx.secName} / ${ctx.title}` : ctx.title;
  if (!a4) s += rect(P, { x: 340, y: 0, w: 1, h: 720, bg: LINE(P) });
  s += logo(P, 'lockup', { x: g.margin, y: a4 ? 24 : 23, h: 26, fg: P.T.ink });
  s += a4 ? t(P, { right: g.right, base: 46, size: 12, c: 'quiet', h: crumb }) : t(P, { x: 348, base: 60, size: 12, c: 'quiet', h: crumb });
  if (!a4) s += rail(P, ctx, o);
  const fx = a4 ? 40 : 348;
  s += t(P, { x: fx, base: a4 ? 1100 : 700, size: 12, c: 'quiet', h: `${theme.brand.name} Visual guidelines` });
  s += pill(P, { x: g.right - 68, y: a4 ? 1088 : 684, w: 68, h: 24, label: `${ctx.folio} / ${ctx.total}` });
  return s;
}
function app(theme, size, ctx, build, o = {}) {
  const P = kit(theme, size, ctx, o.dark ? theme.darkGround : theme.ground), g = P.g, a4 = g.a4;
  const B = a4 ? { x: 40, y: 96, w: 714, h: 952 } : { x: 348, y: 96, w: 884, h: 552 };
  let s = chrome(P, ctx, o, theme);
  if (o.panel !== false) s += pnl(P, B.x, B.y, B.w, B.h, { r: 26 });
  s += build(P, B, a4, ctx, theme);
  const html = frame(P, s, { head: false, foot: false });
  return o.ladder ? html.replace('<section class="pg"', '<section data-ladder="1" class="pg"') : html;
}
const page = (build, o) => (theme, size, ctx) => app(theme, size, ctx, build, o);
const body = (P, o) => t(P, { size: 16, line: 24, ...o });

// ---------------------------------------------------------------- contents
const contents = page((P, B, a4, ctx, theme) => {
  const g = P.g, bd = theme.brand, bottom = a4 ? 1048 : 648, py = 176, X = B.x + 32, W = B.w - 64; let s = '';
  s += rect(P, { x: B.x, y: 96, w: B.w, h: 44, r: 22, bg: '#FFFFFF', st: `box-shadow:inset 0 0 0 1px ${C.line}` });
  s += t(P, { x: B.x + 20, base: 123, size: 16, c: 'quiet', h: 'Search the guidelines' });
  s += pnl(P, B.x, py, B.w, bottom - py, { r: 26 });
  s += t(P, { f: 'd', x: X, y: py + 32, size: 48, line: 56, h: 'Contents' });
  s += t(P, { x: X, y: py + 104, w: a4 ? W : g.span(6), size: g.lead.size, line: g.lead.line, h: bd.contentsLead });
  const tiles = ctx.sections.map((x) => ({ no: String(x.n).padStart(2, '0'), name: x.name, sub: `Pages ${range(x)}`, key: x.key }));
  tiles.push({ dl: true });
  const cols = a4 ? 2 : 4, tw = (W - (cols - 1) * 16) / cols, nr = Math.ceil(tiles.length / cols), th = a4 ? 136 : 96, dy = (th - 96) / 2, ty0 = bottom - 32 - nr * th - (nr - 1) * 16;
  tiles.forEach((x, i) => {
    const tx = X + (i % cols) * (tw + 16), ty = ty0 + Math.floor(i / cols) * (th + 16);
    if (x.dl) { s += pill(P, { x: tx, y: ty + (th - 40) / 2, w: tw, h: 40, label: 'Download PDF', f: 'b' }); return; }
    s += rect(P, { x: tx, y: ty, w: tw, h: th, bg: C.paper, bd: C.line, r: 12 });
    if (x.key === theme.markerSection) s += marker(P, tx, ty + 16 + dy);
    s += t(P, { f: 'm', x: tx + 16, y: ty + 16 + dy, size: 12, c: 'quiet', h: x.no });
    s += t(P, { x: tx + 16, y: ty + 36 + dy, size: 16, wt: 500, h: x.name });
    s += t(P, { x: tx + 16, y: ty + 68 + dy, size: 12, c: 'quiet', h: x.sub });
  });
  return s;
}, { rail: 'sections', markKey: 'colour', panel: false });

// ---------------------------------------------------------------- dividers (dark): the section's pages in the rail, the name at 144
const dividerOld = page((P, B, a4, ctx) => {
  const g = P.g, sec = ctx.sections.find((x) => x.n === ctx.secN), rows = sec.ids.filter((x) => !x.startsWith('open-')); let s = '';
  const sz = g.display(144), two = sec.name.includes(' ') && sec.name.length > 8, lbl = `Section ${sec.n} of 7`;
  const lw = Math.round(lbl.length * 7.4 + 28);
  s += pill(P, { x: g.right - lw, y: 96, w: lw, h: 32, label: lbl, ring: true });
  if (a4) rows.forEach((id, i) => {
    const y = 96 + i * 36;
    s += hr(P, 40, y + 35, 500, LINE(P));
    s += t(P, { f: 'm', x: 40, base: y + 22, size: 12, c: 'quiet', h: String(ctx.list.indexOf(id) + 1).padStart(2, '0') });
    s += t(P, { x: 84, base: y + 22, size: 12, h: TITLES[id] });
  });
  s += t(P, { f: 'd', x: a4 ? 40 : 348, base: a4 ? 1000 : 600, size: sz, line: sz + 8, lines: two ? 2 : 1, wt: 600, w: a4 ? 714 : 884, html: two ? sec.name.replace(' ', '<br>') : esc(sec.name) });
  s += t(P, { f: 'm', x: a4 ? 40 : 348, y: a4 ? 800 : 104, size: 12, c: 'quiet', h: `${rows.length} pages, ${sec.from + 1} to ${sec.to}` });
  return s;
}, { dark: true, panel: false, rail: 'pages', noCur: true });

// ---------------------------------------------------------------- 1 Brand
const who = page((P, B, a4, ctx, theme) => {
  const bd = theme.brand, g = P.g, X = B.x + 32, W = B.w - 64; let s = '';
  s += logo(P, 'symbol', { x: X, y: B.y + 32, h: 48, fg: C.ledger });
  s += t(P, { f: 'd', x: X + 68, y: B.y + 28, size: 48, line: 56, h: bd.name });
  s += t(P, { x: X, y: B.y + 112, w: a4 ? W : g.span(6), size: g.lead.size, line: g.lead.line, h: bd.description });
  const ty = a4 ? B.y + 240 : B.y + 216, rh = a4 ? 96 : 72;
  [['Who it is for', bd.audience], ['Where it is used', 'The website, the app and the printed quarter statement.'], ['Since', 'The first quarter of 2024.']].forEach(([k, v], i) => {
    const y = ty + i * rh;
    s += hr(P, X, y, W, C.line);
    s += t(P, { x: X, y: y + 24, size: 12, c: 'quiet', h: k });
    s += body(P, { x: a4 ? X + 168 : X + 260, y: y + 16, w: a4 ? W - 168 : W - 260, h: v });
  });
  s += hr(P, X, ty + 3 * rh, W, C.line);
  const by = a4 ? ty + 3 * rh + 40 : B.y + B.h - 72;
  s += pill(P, { x: X, y: by, w: 128, h: 40, label: 'Lodge BAS', bg: C.ledger, c: C.paper });
  s += pill(P, { x: X + 144, y: by, w: 144, h: 40, label: 'See invoices' });
  if (a4) {
    s += t(P, { x: X, y: by + 96, size: 12, c: 'quiet', h: 'Hairline rows, as the app lists them' });
    INV.forEach(([n, d, a], i) => {
      const ry = by + 120 + i * 48;
      s += hr(P, X, ry, W, C.line) + t(P, { x: X, base: ry + 29, size: 16, h: n }) + t(P, { f: 'm', x: X + 300, base: ry + 28, size: 12, c: 'quiet', h: d }) + t(P, { right: X + W, base: ry + 29, size: 16, h: a });
    });
  }
  return s;
});

const lines = page((P, B, a4, ctx, theme) => {
  const bd = theme.brand, g = P.g, X = B.x + 32, W = B.w - 64, ds = g.display(96); let s = '';
  s += t(P, { x: X, y: B.y + 32, size: 12, c: 'quiet', h: 'Primary line' });
  s += t(P, { f: 'd', x: X, y: B.y + 56, w: W, size: ds, line: ds + 8, html: bd.lineHtml });
  const y0 = a4 ? B.y + 56 + 2 * (ds + 8) + 40 : B.y + 296, rh = a4 ? 248 : 112;
  bd.supports.forEach((x, i) => {
    const y = y0 + i * rh;
    s += hr(P, X, y, W, C.line);
    s += t(P, { x: X, y: y + 24, size: 12, c: 'quiet', h: `Supporting line ${i + 1}` });
    if (a4) { s += t(P, { x: X, y: y + 80, w: W, size: 24, line: 32, h: x.t }); s += t(P, { x: X, y: y + 160, size: 12, c: 'quiet', h: x.use }); }
    else { s += t(P, { x: X + 176, y: y + 16, w: 440, size: 24, line: 32, h: x.t }); s += t(P, { right: X + W, base: y + 32, size: 12, c: 'quiet', h: x.use }); }
  });
  s += hr(P, X, y0 + 2 * rh, W, C.line);
  return s;
});

const voice = page((P, B, a4, ctx, theme) => {
  const V = theme.brand.voice, g = P.g; let s = '';
  const cw = a4 ? B.w : g.span(6), ch = a4 ? 150 : 124;
  V.forEach((v, i) => {
    const y = B.y + i * (ch + 16);
    s += pnl(P, B.x, y, cw, ch);
    s += t(P, { x: B.x + 24, y: y + 20, size: 12, c: 'quiet', h: v.t });
    s += t(P, { f: 'm', right: B.x + cw - 24, base: y + 32, size: 12, c: 'quiet', h: String(i + 1).padStart(2, '0') });
    s += t(P, { x: B.x + 24, y: y + 48, w: cw - 48, size: 24, line: 32, h: v.ex });
  });
  const rx = a4 ? B.x : B.x + g.span(6) + 16, rw = a4 ? B.w : B.w - g.span(6) - 16, ry = a4 ? B.y + 4 * (ch + 16) : B.y, rh = a4 ? 1048 - ry : B.h;
  s += pnl(P, rx, ry, rw, rh);
  s += t(P, { x: rx + 24, y: ry + 20, size: 12, c: 'quiet', h: 'The same voice as a toast' });
  const toasts = [{ m: 'Set aside $312 from invoice 0048', ring: true }, { m: 'Lodge by 28 October', mk: true }, { m: 'We could not reach your bank. Try again.', warn: true }];
  const tw = a4 ? (rw - 48 - 32) / 3 : rw - 48;
  toasts.forEach((x, i) => {
    const tx = a4 ? rx + 24 + i * (tw + 16) : rx + 24, ty = a4 ? ry + 56 : ry + 56 + i * 104, th = 88;
    s += rect(P, { x: tx, y: ty, w: tw, h: th, r: 26, bg: x.ring ? C.ledger : C.paper, bd: x.ring ? null : C.line, cls: x.ring ? 'ring' : '' });
    if (x.warn) s += rect(P, { x: tx + 20, y: ty + 20, w: 8, h: 8, r: 4, bg: C.clay });
    if (x.mk) s += marker(P, tx + 16, ty + 16);
    s += t(P, { x: tx + 20 + (x.warn || x.mk ? 12 : 0), y: ty + 14, w: tw - 40 - (x.warn || x.mk ? 12 : 0), size: 16, line: 24, wt: 500, c: x.ring ? C.paper : C.ledger, h: x.m });
  });
  if (!a4) s += kv(P, { x: rx + 24, y: ry + 56 + 3 * 104 + 24, w: rw - 48, rows: [['Placement', 'Top right'], ['Length', 'One line'], ['Lasts', '4 seconds'], ['Voice', 'Say what we did']] });
  return s;
}, { panel: false });

const words = page((P, B, a4, ctx, theme) => {
  const W_ = theme.brand.words, X = B.x + 32, W = B.w - 64, cw = a4 ? 200 : 260, pitch = a4 ? 225 : 280, rh = a4 ? 148 : 84; let s = '';
  ['Write', 'Not', 'Because'].forEach((h, j) => { s += t(P, { x: X + j * pitch, y: B.y + 28, size: 12, c: 'quiet', h }); });
  W_.forEach((r, i) => {
    const y = B.y + 56 + i * rh;
    s += hr(P, X, y, W, C.line);
    [r.write, r.not, r.why].forEach((txt, j) => { s += body(P, { x: X + j * pitch, y: y + 16, w: cw, wt: j === 0 ? 500 : 400, c: j === 1 ? 'quiet' : 'ink', h: txt }); });
  });
  s += hr(P, X, B.y + 56 + W_.length * rh, W, C.line);
  return s;
});

// ---------------------------------------------------------------- 2 Logo
const mark = page((P, B, a4, ctx, theme) => {
  const M = theme.markGrid, H = 384, X = B.x + 32, W = B.w - 64; let s = '';
  const mx = a4 ? X : B.x + B.w - 32 - H, my = a4 ? B.y + 32 : B.y + 84, tx = X, ty = a4 ? my + H + 64 : B.y + 32;
  for (let i = 0; i <= M.n; i++) { const p = (H / M.n) * i; s += rect(P, { x: mx, y: my + p, w: H, h: 1, bg: C.line }) + rect(P, { x: mx + p, y: my, w: 1, h: H, bg: C.line }); }
  s += logo(P, 'symbol', { x: mx, y: my, h: H, fg: C.ledger });
  s += t(P, { x: tx, y: ty, w: a4 ? W : 360, size: 24, line: 32, h: theme.brand.markNote });
  const ky = ty + (a4 ? 128 : 136), mrh = a4 ? 48 : 40;
  s += kv(P, { x: tx, y: ky, w: a4 ? W : 360, rh: mrh, rows: [['Grid', `${M.n} x ${M.n}`], ['Unit', `${H / M.n} px at ${H} px`], ['Stroke', '1.75 of 64 units'], ['Smallest size', '16 px, 5 mm']] });
  s += t(P, { x: tx, y: ky + 4 * mrh + 24, size: 12, c: 'quiet', h: M.note });
  return s;
});

const versions = page((P, B, a4, ctx, theme) => {
  const vg = theme.versionGrounds, grounds = [{ n: 'Light', ...vg.light }, { n: 'Dark', ...vg.dark }, { n: 'Brand', ...vg.brand }];
  const X = B.x + 32, W = B.w - 64, tw = (W - 32) / 3, th = (B.h - 64 - 32) / 3; let s = '';
  ['symbol', 'wordmark', 'lockup'].forEach((k, r) => grounds.forEach((gr, c) => {
    const x = X + c * (tw + 16), y = B.y + 32 + r * (th + 16);
    s += rect(P, { x, y, w: tw, h: th, bg: gr.bg, bd: edge(gr.bg), r: 12 });
    s += logoIn(P, k, { x, y, w: tw, h: th, fg: gr.fg, ac: gr.ac || gr.fg, id: `v${r}${c}`, lh: k === 'symbol' ? 56 : k === 'wordmark' ? 36 : a4 ? 32 : 40 });
    s += t(P, { x: x + 12, y: y + 10, size: 12, c: textOn(gr.bg, theme.inkDark, theme.inkLight), h: `${k[0].toUpperCase() + k.slice(1)}, ${gr.n.toLowerCase()}` });
  }));
  return s;
});

const space = page((P, B, a4, ctx, theme) => {
  const X = B.x + 32, W = B.w - 64, hh = a4 ? 112 : 88, xx = Math.round(hh * 0.62 * 0.72), y1 = B.y + 32; let s = '';
  const sq = (pos, n) => `<div class="a" style="${pos};width:${n}px;height:${n}px;background:${P.T.wash};display:flex;align-items:center;justify-content:center;font:12px ${theme.fonts.mono};color:${P.T.quiet}">x</div>`;
  const box = (x, y, inner, n) => `<div class="a" style="left:${x}px;top:${y}px;width:max-content;padding:${n}px;box-shadow:inset 0 0 0 1px ${C.line}">${sq('left:0;top:0', n)}${sq('right:0;top:0', n)}${sq('left:0;bottom:0', n)}${sq('right:0;bottom:0', n)}<div style="box-shadow:0 0 0 1px ${C.line};display:block">${inner}</div></div>`;
  s += box(X, y1, logoHtml(P, 'lockup', { h: hh, fg: C.ledger, id: 'sp' }), xx);
  const cy = y1 + hh + 2 * xx + 16;
  s += body(P, { x: X, y: cy, w: a4 ? W : 480, h: theme.brand.spaceRule });
  const tx = a4 ? X : B.x + B.w - 32 - 260, tw = a4 ? W : 260, ty = a4 ? cy + 96 : y1;
  s += t(P, { x: tx, y: ty, size: 12, c: 'quiet', h: 'Minimum sizes, true size' });
  const rows = [['Symbol, screen', '16 px'], ['Symbol, print', '5 mm'], ['Lockup, screen', '24 px tall'], ['Lockup, print', '8 mm tall']];
  s += kv(P, { x: tx, y: ty + 24, w: tw, rows });
  const sy = a4 ? ty + 24 + 4 * 32 + 56 : B.y + 296, sh = a4 ? 136 : 104, q = sh / 4;
  s += hr(P, X, sy - 24, W, C.line);
  s += box(X, sy, logoHtml(P, 'symbol', { h: sh, fg: C.ledger, id: 'sps' }), q);
  s += body(P, { x: X + sh + 2 * q + 32, y: sy, w: a4 ? W - sh - 2 * q - 32 : 340, h: theme.brand.spaceSymbol });
  const my = a4 ? sy + sh + 2 * q + 40 : B.y + B.h - 96 - 32 + 0;
  s += t(P, { x: tx, y: a4 ? my : sy, size: 12, c: 'quiet', h: 'True size' });
  const by = (a4 ? my : sy) + 32;
  s += logo(P, 'symbol', { x: tx, y: by, h: 16, fg: C.ledger, id: 's16' }) + logo(P, 'symbol', { x: tx + 48, y: by, h: 19, fg: C.ledger, id: 's19' }) + logo(P, 'lockup', { x: tx + 104, y: by, h: 24, fg: C.ledger, id: 'l24' });
  return s;
});

const misuse = page((P, B, a4, ctx, theme) => {
  const M = theme.misuse, X = B.x + 32, W = B.w - 64, per = a4 ? 2 : 3, tw = (W - (per - 1) * 16) / per, th = a4 ? 224 : 192, pitch = a4 ? 324 : 264; let s = '';
  const faults = [
    { cap: 'Do not stretch or squash it.', wrap: 'transform:scaleX(1.55)' },
    { cap: 'Do not recolour it outside the palette.', fg: M.wrong, ac: M.wrong2 },
    { cap: 'Do not rotate it.', wrap: 'transform:rotate(-14deg)' },
    { cap: 'Do not crowd it with other marks.', crowd: true },
    { cap: 'Do not set it on a ground that hides it.', hide: true },
    { cap: 'Do not redraw the wordmark in another face.', serif: true },
  ];
  const faint = '#E6E6E1';
  faults.forEach((f, i) => {
    const x = X + (i % per) * (tw + 16), y = B.y + 32 + Math.floor(i / per) * pitch;
    s += rect(P, { x, y, w: tw, h: th, bg: C.paper, bd: C.line, r: 12 });
    let inner = logoHtml(P, 'lockup', { h: 48, fg: f.hide ? faint : f.fg || C.ledger, ac: f.hide ? faint : f.ac || C.ledger, id: 'm' + i });
    if (f.serif) inner = `<span style="display:inline-flex;align-items:center;gap:13px">${theme.hooks.mark(48, C.ledger, C.ledger, 'ms')}<span style="font:italic 400 30px Georgia,serif;color:${C.ledger}">${esc(theme.brand.name)}</span></span>`;
    if (f.crowd) inner = `<span style="display:inline-flex;align-items:center;gap:6px;font:500 14px ${theme.fonts.body};color:#66665F">${theme.hooks.mark(24, '#66665F', '#66665F', 'mc')}${logoHtml(P, 'lockup', { h: 48, fg: C.ledger, id: 'mk' })}</span>`;
    s += rect(P, { x, y, w: tw, h: th, st: 'display:flex;align-items:center;justify-content:center;', html: `<span data-fit="${tw - 48}" style="display:block;${f.wrap || ''}">${inner}</span>` });
    s += t(P, { x, y: y + th + 8, w: tw, size: 12, c: 'ink', h: f.cap });
  });
  return s;
});

// ---------------------------------------------------------------- 3 Colour
const palette = page((P, B, a4, ctx, theme) => {
  const cs = theme.colours, tot = cs.reduce((a, c) => a + c.share, 0); let s = '';
  const tokenOf = (c) => `--${c.name.toLowerCase()}`;
  if (!a4) {
    const cw = 164;
    cs.forEach((c, i) => {
      const x = B.x + i * (cw + 16), y = 96;
      s += pnl(P, x, y, cw, 360);
      s += rect(P, { x: x + 8, y: y + 8, w: cw - 16, h: 200, bg: c.hex, bd: edge(c.hex), r: 8 });
      s += t(P, { x: x + 12, y: y + 222, size: 16, wt: 500, h: c.name });
      s += t(P, { x: x + 12, y: y + 246, size: 12, c: 'quiet', h: c.role });
      s += t(P, { f: 'm', x: x + 12, y: y + 280, size: 12, h: tokenOf(c) });
      s += t(P, { f: 'm', x: x + 12, y: y + 300, size: 12, h: c.hex.toUpperCase() });
      s += t(P, { f: 'm', x: x + 12, y: y + 320, size: 12, c: 'quiet', h: oklchText(c.hex) });
    });
  } else {
    cs.forEach((c, i) => {
      const y = 96 + i * 164;
      s += pnl(P, B.x, y, B.w, 152);
      s += rect(P, { x: B.x + 8, y: y + 8, w: 200, h: 136, bg: c.hex, bd: edge(c.hex), r: 8 });
      s += t(P, { x: B.x + 232, y: y + 20, size: 16, wt: 500, h: c.name });
      s += t(P, { x: B.x + 232, y: y + 44, size: 12, c: 'quiet', h: c.role });
      s += t(P, { f: 'm', x: B.x + 232, y: y + 80, size: 12, h: tokenOf(c) });
      s += t(P, { f: 'm', x: B.x + 232, y: y + 100, size: 12, h: c.hex.toUpperCase() });
      s += t(P, { f: 'm', x: B.x + 232, y: y + 120, size: 12, c: 'quiet', h: oklchText(c.hex) });
    });
  }
  const sy = a4 ? 920 : 472, sh = a4 ? 128 : 176, X = B.x + 32, W = B.w - 64;
  s += pnl(P, B.x, sy, B.w, sh);
  s += t(P, { x: X, y: sy + (a4 ? 14 : 20), size: 12, c: 'quiet', h: 'Share of use' });
  let bx = X; const rowEnd = [0, 0]; // right end of the last name on each label row; a name that would touch the last one drops to row 2
  [...cs].sort((a, b) => b.share - a.share).forEach((c, i, arr) => {
    const w = i === arr.length - 1 ? X + W - bx : Math.round((c.share / tot) * W);
    // the share sits inside its segment, like a stacked bar in the app's own report; the name sits under it
    const by = sy + (a4 ? 36 : 52), bh = a4 ? 36 : 64, nw = c.name.length * 6.8, row = bx < rowEnd[0] + 8 && bx >= rowEnd[1] + 8 ? 1 : 0; rowEnd[row] = bx + nw;
    s += rect(P, { x: bx, y: by, w, h: bh, bg: c.hex, bd: edge(c.hex), r: i === 0 ? 8 : 0, st: 'border-radius:0' + (i === 0 ? ';border-top-left-radius:8px;border-bottom-left-radius:8px' : i === arr.length - 1 ? ';border-top-right-radius:8px;border-bottom-right-radius:8px' : '') });
    s += t(P, { f: 'm', x: bx + (w < 48 ? 8 : 12), base: by + bh / 2 + 4, size: 12, c: textOn(c.hex, theme.inkDark, theme.inkLight), h: `${Math.round((c.share / tot) * 100)}%` });
    s += t(P, { x: bx, y: by + bh + 10 + row * 16, size: 12, h: c.name });
    bx += w;
  });
  return s;
}, { panel: false });

const system = page((P, B, a4, ctx, theme) => {
  const R = theme.roles, pans = [['Light', R.light, theme.panels.light], ['Dark', R.dark, theme.panels.dark]];
  const rows = [['surface', 'Surface', 'surface'], ['raised', 'Raised', 'raised'], ['sunken', 'Sunken', 'sunken'], ['text', 'Text', 'text'], ['textSoft', 'Text soft', 'text-soft'], ['quiet', 'Quiet', 'quiet'], ['border', 'Border', 'border'], ['focus', 'Focus', 'focus'], ['action', 'Action', 'action'], ['actionLabel', 'Action label', 'action-label'], ['success', 'Success', 'success'], ['warning', 'Warning', 'warning'], ['danger', 'Danger', 'danger']];
  const against = { text: 'surface', textSoft: 'surface', quiet: 'surface', success: 'surface', warning: 'surface', danger: 'surface', actionLabel: 'action' };
  let s = '';
  pans.forEach(([name, roles, bg], i) => {
    const pw = a4 ? B.w : 434, px = a4 ? B.x : B.x + i * (434 + 16), ph = a4 ? 464 : 552, py = a4 ? 96 + i * (ph + 24) : 96, pad = 24, rh = a4 ? 28 : 36;
    const Tn = textOn(bg, theme.inkDark, theme.inkLight), quiet = Tn === theme.inkDark ? '#55554F' : '#B4B3AC', hair = Tn === theme.inkDark ? '#DAD8CF' : '#2F3138';
    s += rect(P, { x: px, y: py, w: pw, h: ph, bg, bd: edge(bg, P.ground) || (i ? '#2A2B31' : C.line), r: 26 });
    s += t(P, { x: px + pad, y: py + pad, size: 12, c: quiet, h: `${name} theme` });
    s += t(P, { right: px + pw - pad, y: py + pad, size: 12, c: quiet, h: 'Contrast' });
    rows.forEach(([k, label, token], j) => {
      const y = py + 56 + j * rh, hex = roles[k];
      s += hr(P, px + pad, y, pw - 2 * pad, hair);
      s += rect(P, { x: px + pad, y: y + (rh - 16) / 2, w: 16, h: 16, bg: hex, r: 4, bd: hair });
      s += t(P, { x: px + pad + 28, base: y + rh / 2 + 5, size: 12, c: Tn, h: label });
      s += t(P, { f: 'm', x: px + pad + (a4 ? 160 : 120), base: y + rh / 2 + 5, size: 12, c: quiet, h: `--${token}` });
      if (against[k]) s += t(P, { f: 'm', right: px + pw - pad - (a4 ? 80 : 64), base: y + rh / 2 + 5, size: 12, c: quiet, h: ratioText(hex, roles[against[k]]) });
      s += t(P, { f: 'm', right: px + pw - pad, base: y + rh / 2 + 5, size: 12, c: Tn, h: hex.toUpperCase() });
    });
  });
  return s;
}, { panel: false });

const tints = page((P, B, a4, ctx, theme) => {
  const cs = theme.colours, X = B.x + 32, W = B.w - 64, pitch = W / 10, cw = pitch - 8, rp = a4 ? 164 : 92, ch = a4 ? 48 : 32; let s = '';
  [50, 100, 200, 300, 400, 500, 600, 700, 800, 900].forEach((st, i) => { s += t(P, { f: 'm', x: X + i * pitch, y: B.y + 28, size: 12, c: 'quiet', h: String(st) }); });
  cs.forEach((c, r) => {
    const y = B.y + (a4 ? 60 : 52) + r * rp;
    s += t(P, { x: X, y, size: 16, wt: 500, h: c.name });
    ramp(c.hex).steps.forEach((st, i) => {
      s += rect(P, { x: X + i * pitch, y: y + 28, w: cw, h: ch, bg: st.hex, bd: edge(st.hex), r: 8 });
      if (st.base) s += rect(P, { x: X + i * pitch, y: y + 28 + ch + 2, w: cw, h: 2, bg: C.ledger });
      s += t(P, { f: 'm', x: X + i * pitch, y: y + 28 + ch + 8, size: 12, c: st.base ? 'ink' : 'quiet', h: a4 ? st.hex.slice(1) : st.hex });
    });
  });
  s += t(P, { x: X, y: B.y + B.h - 36, size: 12, c: 'quiet', h: theme.brand.tintNote });
  return s;
});

const wheel = page((P, B, a4, ctx, theme) => {
  const bd = theme.brand, X = B.x + 32, W = B.w - 64; let s = '';
  const cs = theme.colours.map((c) => ({ ...c, o: oklch(c.hex) }));
  s += t(P, { x: X, y: B.y + 32, w: a4 ? W : 264, size: 24, line: 32, h: bd.harmony });
  const ly = a4 ? B.y + 104 : B.y + 200, pitch = a4 ? 32 : 40;
  cs.forEach((c, i) => {
    const y = ly + i * pitch;
    if (!a4) s += hr(P, X, y, 264, C.line);
    s += t(P, { x: X, y: y + (a4 ? 4 : 10), size: 16, h: c.name });
    s += t(P, { f: 'm', x: a4 ? X + 160 : X + 112, y: y + (a4 ? 8 : 14), size: 12, c: 'quiet', h: `${Math.round(c.o.h)} deg   C ${c.o.c.toFixed(2)}` });
  });
  if (!a4) s += hr(P, X, ly + cs.length * pitch, 264, C.line);
  const R = a4 ? { x: B.x + 40, y: B.y + 348, w: B.w - 80, h: 560 } : { x: B.x + 336, y: B.y + 16, w: B.w - 336 - 16, h: 520 };
  s += theme.hooks.wheel(P, R, cs);
  return s;
});

const pairs = page((P, B, a4, ctx, theme) => {
  const cs = theme.colours, n = cs.length, X = B.x + 32, W = B.w - 64, x0 = X + (a4 ? 72 : 80), cw = Math.floor((W - (a4 ? 72 : 80) - (n - 1) * 8) / n), rh = a4 ? 120 : 80; let s = '';
  cs.forEach((c, j) => { s += t(P, { x: x0 + j * (cw + 8), y: B.y + 28, w: cw, size: 12, c: 'quiet', h: c.name }); });
  cs.forEach((fgc, i) => {
    const y = B.y + 56 + i * (rh + 8);
    s += t(P, { x: X, y: y + 8, w: 72, size: 12, c: 'quiet', h: fgc.name });
    cs.forEach((bgc, j) => {
      const x = x0 + j * (cw + 8), same = i === j, r = contrast(fgc.hex, bgc.hex), tn = textOn(bgc.hex, theme.inkDark, theme.inkLight);
      s += rect(P, { x, y, w: cw, h: rh, bg: bgc.hex, bd: edge(bgc.hex), r: 8 });
      if (same) { s += t(P, { x: x + 12, y: y + 12, size: 12, c: tn, h: 'Same colour' }); return; }
      s += t(P, { f: 'd', x: x + 12, y: y + 8, size: 24, line: 32, ls: 0, c: fgc.hex, h: 'Aa' });
      s += t(P, { f: 'm', x: x + 12, base: y + rh - 28, size: 12, c: tn, h: ratioText(fgc.hex, bgc.hex) });
      s += t(P, { x: x + 12, base: y + rh - 12, w: cw - 16, size: 12, c: tn, h: verdict(r) });
    });
  });
  s += t(P, { x: X, y: B.y + B.h - 36 + (a4 ? 0 : 0), size: 12, c: 'quiet', h: 'Text colour down, ground across' });
  return s;
});

const proportion = page((P, B, a4, ctx, theme) => {
  const cs = [...theme.colours].sort((a, b) => b.share - a.share), tot = cs.reduce((a, c) => a + c.share, 0), first = cs[0], rest = cs.slice(1), restTot = rest.reduce((a, c) => a + c.share, 0); let s = '';
  const pct = (c) => `${Math.round((c.share / tot) * 100)}%`;
  const fw = a4 ? B.w : P.g.span(6), fh = a4 ? 520 : 552, T0 = (c) => textOn(c.hex, theme.inkDark, theme.inkLight);
  s += rect(P, { x: B.x, y: 96, w: fw, h: fh, bg: first.hex, bd: edge(first.hex, P.ground), r: 12 });
  s += t(P, { f: 'm', x: B.x + 24, y: 120, size: 12, c: T0(first), h: first.name });
  s += t(P, { f: 'd', x: B.x + 24, base: 96 + fh - 24, size: P.g.display(96), line: 104, c: T0(first), h: pct(first) });
  const gap = 8, rx = a4 ? B.x : B.x + fw + 16, rw = a4 ? B.w : B.w - fw - 16, top = a4 ? 96 + fh + 24 : 96, hAll = a4 ? 1048 - top : 552, avail = hAll - gap * (rest.length - 1); let y = top;
  rest.forEach((c, i) => {
    const h = i === rest.length - 1 ? top + hAll - y : Math.max(a4 ? 40 : 32, Math.round((c.share / restTot) * avail));
    s += rect(P, { x: rx, y, w: rw, h, bg: c.hex, bd: edge(c.hex, P.ground), r: 12 });
    s += t(P, { f: 'm', x: rx + 16, base: y + h / 2 + 4, size: 12, c: T0(c), h: `${pct(c)}  ${c.name}` });
    y += h + gap;
  });
  return s;
}, { panel: false });

// ---------------------------------------------------------------- 4 Type
const faces = page((P, B, a4, ctx, theme) => {
  const F = theme.faceInfo, ds = P.g.display(96), X = B.x + 32, W = B.w - 64, rh = a4 ? 232 : 160; let s = '';
  F.forEach((f, i) => {
    const y = B.y + 16 + i * rh, mono = f.family.includes('Mono');
    if (i) s += hr(P, X, y, W, C.line);
    s += t(P, { f: mono ? 'm' : 'd', x: X, y: y + 8, size: ds, line: ds + 8, wt: mono ? 400 : 500, ls: mono ? -0.02 : undefined, h: f.family });
    s += t(P, { x: X, y: y + ds + 24, size: 12, c: 'quiet', h: `${f.role}. Weights ${f.weights}. ${f.source}. ${f.licence}.` });
    s += pill(P, { x: X + W - 72, y: y + 16, w: 72, h: 28, label: 'In use' });
  });
  const sy = B.y + 16 + F.length * rh + (a4 ? 32 : 16);
  s += hr(P, X, sy - 16, W, C.line);
  s += t(P, { x: X, y: sy + 8, w: W, size: 24, line: 32, h: theme.brand.faceSample });
  s += t(P, { x: X, y: sy + (a4 ? 80 : 64), size: 12, c: 'quiet', h: 'Characters' });
  theme.chars.slice(0, a4 ? 4 : 3).forEach((c, i) => { s += t(P, { x: X, y: sy + (a4 ? 104 : 88) + i * (a4 ? 40 : 24), size: a4 ? 24 : 16, line: a4 ? 32 : 24, ls: 0.04, h: c }); });
  return s;
});

const weights = page((P, B, a4, ctx, theme) => {
  const Wn = theme.weightNames, ds = P.g.display(96), X = B.x + 32, W = B.w - 64; let s = '';
  const sel = Wn.length - 1, seg = 148, gw = seg * Wn.length;
  s += rect(P, { x: B.x, y: 96, w: gw, h: 40, r: 20, bd: C.line, bg: '#FFFFFF' });
  s += rect(P, { x: B.x + seg * sel, y: 96, w: seg, h: 40, r: 20, bg: C.ledger });
  Wn.forEach((w, i) => { s += t(P, { x: B.x + seg * i, y: 104, w: seg, size: 16, wt: 500, ta: 'center', c: i === sel ? C.paper : C.ledger, h: `${w[1]} ${w[0]}` }); });
  const p1y = 152, p1h = a4 ? 2 * (ds + 8) + 120 : 296;
  s += pnl(P, B.x, p1y, B.w, p1h, { r: 26 });
  s += t(P, { f: 'm', x: X, y: p1y + 24, size: 12, c: 'quiet', h: `${Wn[sel][1]} ${Wn[sel][0]}, ${ds} / ${ds + 8}` });
  s += t(P, { f: 'd', x: X, y: p1y + 48, w: W, size: ds, line: ds + 8, wt: Wn[sel][0], html: 'Every quarter,<br>already sorted.' });
  const p2y = p1y + p1h + 16, p2h = a4 ? 24 + 24 + 4 * 40 + 8 : 648 - p2y;
  s += pnl(P, B.x, p2y, B.w, p2h);
  s += t(P, { x: X, y: p2y + 24, size: 12, c: 'quiet', h: 'Characters' });
  theme.chars.forEach((c, i) => { s += t(P, { x: X, y: p2y + 48 + i * (a4 ? 40 : 24), size: a4 ? 24 : 16, line: a4 ? 32 : 24, ls: 0.04, h: c }); });
  if (a4) {
    // every weight side by side, so the selected one is read against the others
    const p3y = p2y + p2h + 16, p3h = 1048 - p3y;
    s += pnl(P, B.x, p3y, B.w, p3h);
    s += t(P, { x: X, y: p3y + 24, size: 12, c: 'quiet', h: 'Side by side' });
    Wn.forEach((w, i) => {
      const y = p3y + 56 + i * Math.floor((p3h - 72) / Wn.length);
      s += hr(P, X, y, W, C.line) + t(P, { f: 'm', x: X, y: y + 16, size: 12, c: 'quiet', h: `${w[1]} ${w[0]}` }) + t(P, { f: 'd', x: X + 168, y: y + 8, size: 24, line: 32, wt: w[0], h: 'Every quarter, sorted.' });
    });
  }
  return s;
}, { panel: false });

const scale = page((P, B, a4, ctx, theme) => {
  const U = theme.uiType, X = B.x + 32, W = B.w - 64, pitch = a4 ? 148 : 88; let s = '';
  U.forEach((u, i) => {
    const y = B.y + (a4 ? 16 : 12) + i * pitch;
    if (i) s += hr(P, X, y, W, C.line);
    s += t(P, { f: u.f || 'b', x: X, y: y + (a4 ? 16 : Math.round((pitch - u.line) / 2)), size: u.size, line: u.line, wt: u.weight, ls: u.ls ?? 0, cls: 'ladder', h: u.sample });
    const sx = a4 ? X : X + 596, sy = a4 ? y + 84 : y + 24;
    s += t(P, { f: 'm', x: sx, y: sy, size: 12, h: `${u.name}   ${u.size} / ${u.line} / ${u.weight}` });
    s += t(P, { x: sx, y: sy + 20, w: a4 ? W : 224, size: 12, c: 'quiet', h: u.use });
  });
  return s;
}, { ladder: true });

const typeUse = page((P, B, a4, ctx, theme) => {
  const U = theme.brand.typeUse, X = B.x + 32, tw = a4 ? B.w - 64 : 540; let s = '';
  let y = B.y + 32; const items = [], ex = a4 ? 24 : 0;
  s += t(P, { f: 'd', x: X, y, size: 48, line: 48, h: U.heading }); items.push(['Heading', '48 / 48 / 500', y + 24]); y += 88 + ex;
  s += t(P, { x: X, y, w: tw, size: 24, line: 32, h: U.standfirst }); items.push(['Standfirst', '24 / 32 / 400', y + 16]); y += 64 + 32 + ex;
  s += body(P, { x: X, y, w: tw, h: U.body }); items.push(['Body', '16 / 24 / 400', y + 12]); y += 24 * (a4 ? 4 : 3) + 24 + ex;
  s += t(P, { x: X, y, w: tw, size: 12, c: 'quiet', h: U.caption }); items.push(['Caption', '12 / 16 / 400', y + 8]); y += 48 + ex;
  if (!a4) items.forEach(([n, v, yy]) => { s += hr(P, X + tw + 16, yy, 32, C.line) + t(P, { f: 'm', x: X + tw + 64, y: yy - 8, size: 12, h: `${n}  ${v}` }); });
  else s += kv(P, { x: X, y: y + 8, w: tw, rows: items.map(([n, v]) => [n, v]) });
  const ty = a4 ? y + 8 + 4 * 32 + 48 : B.y + 360;
  s += hr(P, X, ty - 16, B.w - 64, C.line);
  s += t(P, { x: X, y: ty, size: 12, c: 'quiet', h: 'Tabular figures' });
  INV.forEach(([n, d, a], i) => {
    const ry = ty + 24 + i * 40, w = B.w - 64;
    s += hr(P, X, ry, w, C.line) + t(P, { x: X, base: ry + 26, size: 16, h: n }) + t(P, { f: 'm', x: X + w * 0.5, base: ry + 25, size: 12, c: 'quiet', h: d }) + t(P, { right: X + w, base: ry + 26, size: 16, h: a });
  });
  s += hr(P, X, ty + 24 + 3 * 40, B.w - 64, C.line);
  return s;
});

// ---------------------------------------------------------------- 5 Graphic system
const device = page((P, B, a4, ctx, theme) => {
  const D = theme.brand.deviceNote, X = B.x + 32, tw = a4 ? B.w - 64 : 284; let s = '';
  s += t(P, { x: X, y: B.y + 32, size: 12, c: 'quiet', h: 'What it is' }) + body(P, { x: X, y: B.y + 56, w: tw, h: D.what });
  const wy = a4 ? B.y + 168 : B.y + 168;
  s += t(P, { x: X, y: wy, size: 12, c: 'quiet', h: 'Where it goes' }) + body(P, { x: X, y: wy + 24, w: tw, h: D.where });
  const dy = a4 ? wy + 112 : wy + 112;
  s += t(P, { x: X, y: dy, size: 12, c: 'quiet', h: 'Do' });
  D.dos.forEach((d, i) => { s += body(P, { x: X, y: dy + 24 + i * (a4 ? 32 : 56), w: tw, h: d }); });
  const ix = a4 ? B.x + 32 : B.x + 332, iy = a4 ? B.y + 424 : B.y + 32, iw = a4 ? B.w - 64 : B.w - 332 - 32, ih = a4 ? 488 : 488;
  s += theme.hooks.device(P, { x: ix, y: iy, w: iw, h: 440 });
  return s;
});

const grid = page((P, B, a4) => {
  const g = P.g, sw = g.span(a4 ? 4 : 6), k = sw / g.w, sh = Math.round(g.h * k), sx = g.col(a4 ? 0 : 3), sy = 96; let s = '';
  s += rect(P, { x: sx, y: sy, w: sw, h: sh, bg: '#FFFFFF', bd: C.line, r: 12, st: 'overflow:hidden' });
  for (let c = 0; c < g.cols; c++) s += rect(P, { x: sx + (g.margin + g.step * c) * k, y: sy, w: g.colW * k, h: sh, bg: '#EDECE6' });
  for (let y = g.headY + 32; y < g.footY; y += 32) s += rect(P, { x: sx + g.margin * k, y: sy + y * k, w: g.inner * k, h: 1, bg: C.line });
  s += rect(P, { x: sx, y: sy + g.headY * k, w: sw, h: 1, bg: C.ledger }) + rect(P, { x: sx, y: sy + g.footY * k, w: sw, h: 1, bg: C.ledger });
  s += t(P, { x: sx, y: sy + sh + 12, size: 12, c: 'quiet', h: `The book's own grid at ${Math.round(k * 1000) / 1000}:1. Shaded bands are the columns.` });
  const tx = a4 ? g.col(4) : g.col(9), tw = a4 ? g.span(2) : g.span(3), th = a4 ? sh : 552;
  s += pnl(P, tx, sy, tw, th);
  s += t(P, { x: tx + 20, y: sy + 20, size: 12, c: 'quiet', h: 'Page' });
  s += kv(P, { x: tx + 20, y: sy + 44, w: tw - 40, rows: [['Size', `${g.w} x ${g.h}`], ['Margin', `${g.margin} px`], ['Columns', `${g.cols} x ${g.colW}`], ['Gutter', `${g.gutter} px`], ['Baseline', `${g.baseline} px`], ['Head line', `y ${g.headY}`], ['Foot line', `y ${g.footY}`]], rh: a4 ? 36 : 40 });
  const ty = sy + sh + (a4 ? 56 : 48), tiles = []; // the three stat cards repeated numbers the spec table already prints
  const per = a4 ? 3 : 3, ttw = a4 ? g.span(2) : g.span(2), step = a4 ? 244 : 200;
  tiles.forEach(([k2, v], i) => {
    const x = a4 ? g.col(0) + i * 244 : g.col(3) + i * step, w = a4 ? 226 : 184;
    s += pnl(P, x, ty, w, a4 ? 112 : 112);
    s += t(P, { x: x + 16, y: ty + 16, size: 12, c: 'quiet', h: k2 });
    s += t(P, { f: 'd', x: x + 16, y: ty + 40, size: 48, line: 56, h: v });
  });
  return s;
}, { panel: false });

const imagery = page((P, B, a4) => {
  const g = P.g;
  const tiles = a4 ? [{ x: g.col(0), y: 96, w: g.inner, h: 440 }, { x: g.col(0), y: 600, w: g.span(3), h: 392 }, { x: g.col(3), y: 600, w: g.span(3), h: 392 }]
    : [{ x: 348, y: 96, w: g.span(6), h: 520 }, { x: 948, y: 96, w: g.span(3), h: 224 }, { x: 948, y: 384, w: g.span(3), h: 232 }];
  return P.theme.hooks.imagery(P, tiles).join('');
}, { panel: false });

const digital = page((P) => P.theme.hooks.digital(P), { panel: false });

const print = page((P, B, a4) => {
  const g = P.g; let s = '';
  const iw = a4 ? B.w : B.w - 16 - 256, ih = a4 ? 480 : 552;
  s += rect(P, { x: B.x, y: 96, w: iw, h: ih, bg: '#ECEBE5', r: 12 });
  s += P.theme.hooks.print(P, { x: B.x + Math.round((iw - 559) / 2), y: 96 + Math.round((ih - 397) / 2) });
  const sx = a4 ? B.x : B.x + iw + 16, sy = a4 ? 96 + ih + 24 : 96, sw = a4 ? B.w : B.w - iw - 16, sh = a4 ? 1048 - sy : 552;
  s += pnl(P, sx, sy, sw, sh);
  s += t(P, { x: sx + 24, y: sy + 24, size: 12, c: 'quiet', h: 'Print spec' });
  const rows = [['Size', 'A6 landscape, 148 x 105 mm'], ['Stock', '120 gsm uncoated'], ['Colour', 'Ledger on Paper, one colour'], ['Fern', 'The figure only'], ['Bleed', '3 mm, none needed here'], ['Margin', '8 mm all round'], ['Finish', 'Matt, no varnish']];
  rows.forEach(([k, v], i) => {
    const y = sy + 56 + i * (a4 ? 56 : 64);
    s += hr(P, sx + 24, y, sw - 48, C.line) + t(P, { x: sx + 24, y: y + 10, size: 12, c: 'quiet', h: k }) + t(P, { f: 'm', x: sx + 24, y: y + 30, size: 12, w: sw - 48, h: v });
  });
  return s;
}, { panel: false });

// ---------------------------------------------------------------- 6 In use
const social = page((P, B, a4, ctx, theme) => {
  const bd = theme.brand, g = P.g, fw = a4 ? 380 : Math.floor((B.w - 16) / 2), k = (fw - 32) / 384, hdr = a4 ? 56 : 52, fh = hdr + 384 * k + (a4 ? 56 : 48); let s = '';
  const post1 = rect(P, { x: 0, y: 0, w: 384, h: 384, bg: C.ledger, r: 12, html: logo(P, 'symbol', { x: 32, y: 32, h: 32, fg: C.paper }) + t(P, { f: 'd', x: 32, base: 384 - 32 - 56, size: 48, line: 56, lines: 3, w: 320, c: C.paper, html: `Every quarter, already <span style="background:${C.marker};color:#0F0F10;padding:0 6px">sorted.</span>` }) });
  const post2 = rect(P, { x: 0, y: 0, w: 384, h: 384, bg: '#FFFFFF', bd: C.line, r: 12, html: t(P, { x: 32, y: 32, size: 12, c: 'quiet', h: 'This quarter' }) + t(P, { f: 'b', x: 32, base: 160, size: 48, line: 56, wt: 600, ls: -0.02, c: C.fern, h: '$4,180' }) + t(P, { x: 32, y: 384 - 32 - 96, w: 320, size: 24, line: 32, h: 'Your BAS is due on 28 October. Your set-aside is ready.' }) });
  [post1, post2].forEach((post, i) => {
    const x = a4 ? B.x : B.x + i * (fw + 16), y = a4 ? 96 + i * (fh + 16) : 96;
    s += pnl(P, x, y, fw, fh, { r: 26 });
    s += logo(P, 'symbol', { x: x + 16, y: y + 14, h: 28, fg: C.ledger });
    s += t(P, { x: x + 52, y: y + 12, size: 12, wt: 500, h: 'quarterday' }) + t(P, { x: x + 52, y: y + 28, size: 12, c: 'quiet', h: 'Sponsored' });
    s += rect(P, { x: x + 16, y: y + hdr, w: 384, h: 384, st: `transform:scale(${k});transform-origin:0 0`, html: post });
    s += t(P, { x: x + 16, y: y + hdr + 384 * k + 12, w: fw - 32, size: 12, c: 'quiet', h: i ? 'This quarter, $4,180 set aside.' : bd.line });
    const spec = `Post ${i + 1}, 1:1, 1080 x 1080 px${k < 1 ? `, shown at ${Math.round(k * 100)}%` : ''}`;
    s += t(P, { f: 'm', x: x + 16, y: y + hdr + 384 * k + 30, size: 12, c: 'quiet', h: spec });
  });
  const rows = [['Format', 'Square, 1:1'], ['Size', '1080 x 1080 px'], ['Marker', 'One per post'], ['Headline', 'Display 48, two lines at most'], ['Ground', 'Ledger or white'], ['Avatar', 'The symbol']];
  if (a4) {
    const sx = B.x + fw + 16, sw = B.w - fw - 16;
    s += pnl(P, sx, 96, sw, 2 * fh + 16);
    s += t(P, { x: sx + 24, y: 120, size: 12, c: 'quiet', h: 'Feed spec' });
    rows.forEach(([kk, v], i) => { const y = 152 + i * 72; s += hr(P, sx + 24, y, sw - 48, C.line) + t(P, { x: sx + 24, y: y + 10, size: 12, c: 'quiet', h: kk }) + t(P, { f: 'm', x: sx + 24, y: y + 30, w: sw - 48, size: 12, h: v }); });
    return s;
  }
  const py = 96 + fh + 16;
  ['Square, 1:1', 'One marker', 'Headline at 48', 'Two lines at most'].forEach((l, i) => { s += pill(P, { x: B.x + i * 168, y: py, w: 152, h: 32, label: l }); });
  return s;
}, { panel: false });

const summary = page((P, B, a4, ctx, theme) => {
  const bd = theme.brand, pw = a4 ? B.w : 434; let s = '';
  const hs = a4 ? [176, 254, 232, 238] : [264, 264, 264, 264], ph = a4 ? 0 : 264;
  const at = (i) => ({ x: a4 ? B.x : B.x + (i % 2) * (pw + 16), y: a4 ? 96 + hs.slice(0, i).reduce((a, b) => a + b + 16, 0) : 96 + Math.floor(i / 2) * (ph + 24), ph: hs[i] });
  let p = at(0);
  s += pnl(P, p.x, p.y, pw, p.ph) + logo(P, 'lockup', { x: p.x + 24, y: p.y + 24, h: 40, fg: C.ledger });
  s += t(P, { f: 'd', x: p.x + 24, y: p.y + (a4 ? 80 : 96), w: pw - 48, size: 24, line: 32, wt: 500, html: bd.lineHtml.replace(/<br>/g, ' ').replace('margin:0 -8px', 'margin:0') });
  s += t(P, { f: 'm', x: p.x + 24, y: p.y + p.ph - 40, size: 12, c: 'quiet', h: bd.version });
  p = at(1);
  s += pnl(P, p.x, p.y, pw, p.ph) + t(P, { x: p.x + 24, y: p.y + 20, size: 12, c: 'quiet', h: 'Colours' });
  theme.colours.forEach((c, i) => {
    const y = p.y + 52 + i * 38;
    s += hr(P, p.x + 24, y, pw - 48, C.line) + rect(P, { x: p.x + 24, y: y + 8, w: 22, h: 22, bg: c.hex, bd: edge(c.hex), r: 6 });
    s += t(P, { x: p.x + 60, base: y + 25, size: 16, h: c.name }) + t(P, { f: 'm', right: p.x + pw - 24, base: y + 24, size: 12, c: 'quiet', h: c.hex.toUpperCase() });
  });
  p = at(2);
  s += pnl(P, p.x, p.y, pw, p.ph) + t(P, { x: p.x + 24, y: p.y + 20, size: 12, c: 'quiet', h: 'Typefaces' });
  theme.faceInfo.forEach((f, i) => {
    const y = p.y + 52 + i * 88, mono = f.family.includes('Mono');
    s += hr(P, p.x + 24, y, pw - 48, C.line) + t(P, { f: mono ? 'm' : 'd', x: p.x + 24, y: y + 12, size: 24, line: 32, wt: mono ? 400 : 500, ls: 0, h: f.family });
    s += t(P, { x: p.x + 24, y: y + 52, size: 12, c: 'quiet', h: `${f.role}, ${f.weights}` });
  });
  p = at(3);
  s += pnl(P, p.x, p.y, pw, p.ph) + t(P, { x: p.x + 24, y: p.y + 20, size: 12, c: 'quiet', h: 'Three rules' });
  bd.rules.forEach((r, i) => {
    const y = p.y + 52 + i * (a4 ? 62 : 70);
    s += hr(P, p.x + 24, y, pw - 48, C.line);
    s += `<div class="a" style="left:${p.x + 24}px;top:${y + 14}px"><svg width="20" height="20" viewBox="0 0 20 20"><circle cx="10" cy="10" r="9.25" fill="none" stroke="${C.ledger}" stroke-width="1.5"/><path d="M5.5 10.5l3 3 6-6.5" fill="none" stroke="${C.ledger}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg></div>`;
    s += body(P, { x: p.x + 56, y: y + 10, w: pw - 80, h: r });
  });
  return s;
}, { rail: 'sections', panel: false });

const contact = page((P, B, a4, ctx, theme) => {
  const bd = theme.brand, g = P.g, X = B.x + 32, W = B.w - 64; let s = '';
  s += t(P, { f: 'd', x: X, y: B.y + 32, w: W, size: 64, line: 72, h: 'Questions about the brand?' });
  s += kv(P, { x: X, y: a4 ? B.y + 208 : B.y + 208, w: a4 ? W : 560, rh: 48, rows: [['Ask', `${bd.contactName}, ${bd.contactRole}`], ['Email', bd.email], ['Phone', bd.phone], ['Website', bd.site]] });
  const by = B.y + B.h - 72;
  s += rect(P, { x: X, y: by, w: 176, h: 40, r: 20, bg: C.paper }) + t(P, { x: X, y: by + 8, w: 176, size: 16, wt: 500, ta: 'center', c: C.ledger, h: `Email ${bd.contactName.split(' ')[0]}` });
  s += rect(P, { x: X + 192, y: by, w: 144, h: 40, r: 20, bd: '#3A3B42' }) + t(P, { x: X + 192, y: by + 8, w: 144, size: 16, wt: 500, ta: 'center', h: 'Call' });
  s += t(P, { f: 'm', right: X + W, base: by + 24, size: 12, c: 'quiet', h: bd.version });
  return s;
}, { dark: true });

// ================================================================ Foundry polish 1 Dec: replacements for the weakest pages
// Photo or mockup slot: a framed, labelled field the finished photograph drops into
const slot = (P, x, y, w, h, note) => { const K = tk(P.theme); return rect(P, { x, y, w, h, bg: K.sunk, bd: K.line, r: 12 }) + t(P, { f: 'm', x: x + 16, y: y + 16, size: 12, c: 'quiet', w: w - 32, h: note }); };
const wordmarkTile = (P, theme, mk, fg) => `<span style="display:inline-flex;align-items:center;gap:13px">${mk}${logoHtml(P, 'wordmark', { h: 38, fg })}</span>`;

// Contents: the seven sections once, as a list on hairlines (no search, no download, no cards)
const contentsNew = page((P, B, a4, ctx, theme) => {
  const g = P.g, n = ctx.sections.length, y0 = a4 ? 232 : 216, pitch = a4 ? 96 : Math.floor((648 - y0) / n), sz = g.display(48); let s = '';
  s += t(P, { x: B.x, y: 96, w: a4 ? B.w : g.span(7), size: g.lead.size, line: g.lead.line, h: theme.brand.contentsLead });
  ctx.sections.forEach((x, i) => {
    const y = y0 + i * pitch, bl = y + pitch / 2;
    s += hr(P, B.x, y, B.w, LINE(P));
    s += t(P, { f: 'm', x: B.x, base: bl + 4, size: 12, c: 'quiet', h: String(x.n).padStart(2, '0') });
    s += t(P, { f: 'd', x: B.x + 56, base: bl + 17, size: sz, line: 56, wt: 600, h: x.name });
    s += t(P, { f: 'm', right: B.x + B.w, base: bl + 4, size: 12, c: 'quiet', h: range(x) });
  });
  return s + hr(P, B.x, y0 + n * pitch, B.w, LINE(P));
}, { rail: 'none', panel: false });

// Dividers: Ledger ground (the app's dark neutral), the word bottom-left, one real artefact from the section bleeding off the right edge
const dividerNew = page((P, B, a4, ctx, theme) => {
  const g = P.g, K = tk(theme), sec = ctx.sections.find((x) => x.n === ctx.secN), rows = sec.ids.filter((x) => !x.startsWith('open-')), sz = g.display(144), two = sec.name.includes(' ') && sec.name.length > 8;
  const A = a4 ? { x: 400, y: 0, w: 394, h: 620 } : { x: 948, y: 0, w: 332, h: 664 }, F = theme.fonts.display; let s = '';
  const bleed = (css, html) => `<div data-bleed class="a" style="${css};white-space:nowrap">${html}</div>`;
  if (a4) rows.forEach((id, i) => { const y = 96 + i * 36; s += hr(P, 40, y + 35, 330, LINE(P)) + t(P, { f: 'm', x: 40, base: y + 22, size: 12, c: 'quiet', h: String(ctx.list.indexOf(id) + 1).padStart(2, '0') }) + t(P, { x: 84, base: y + 22, size: 12, h: TITLES[id] }); });
  const hi = theme.colours.find((c) => c.key === 'highlight');
  const art = {
    brand: () => rect(P, { ...A, bg: K.marker, st: 'overflow:hidden', html: bleed(`left:24px;top:${A.h / 2 - 48}px;font:600 96px/96px ${F};letter-spacing:-0.02em;color:${K.markerInk}`, esc(theme.brand.markWord)) }),
    logo: () => rect(P, { ...A, st: 'overflow:hidden', html: `<div class="a" style="left:-300px;top:${A.h / 2 - 300}px">${theme.hooks.mark(600, K.paper, K.paper, 'dv')}</div>` }),
    colour: () => rect(P, { ...A, bg: hi.hex }) + t(P, { f: 'm', x: A.x + 24, base: A.y + A.h - 24, size: 12, c: textOn(hi.hex, theme.inkDark, theme.inkLight), h: `${hi.name}  ${hi.hex.toUpperCase()}  ${hi.share}%` }),
    type: () => rect(P, { ...A, st: 'overflow:hidden', html: bleed(`left:-30px;top:${A.h / 2 - 330}px;font:600 520px/520px ${F};letter-spacing:-0.04em;color:${K.paper}`, 'Aa') }),
    graphic: () => rect(P, { x: A.x, y: A.h / 2 - 100, w: 480, h: 200, r: 999, cls: 'ring ring-xl' }) + t(P, { f: 'd', x: A.x + 56, base: A.h / 2 + 2, size: 40, line: 48, wt: 500, c: K.paper, h: 'Lodge BAS' }),
    use: () => rect(P, { x: A.x + 24, y: 96, w: 284, h: 700, r: 44, bg: K.raised }) + t(P, { x: A.x + 48, y: 136, size: 12, c: K.quiet, h: 'This quarter' }) + t(P, { f: 'b', x: A.x + 48, base: 212, size: 48, line: 56, wt: 600, ls: -0.02, c: K.pos, h: '$4,180' }) +
      INV.map(([n, d, a], i) => hr(P, A.x + 48, 256 + i * 56, 236, K.line) + t(P, { x: A.x + 48, base: 256 + i * 56 + 34, size: 16, c: K.text, h: n }) + t(P, { right: A.x + 284, base: 256 + i * 56 + 34, size: 16, c: K.text, h: a })).join(''),
  };
  s += (art[sec.key] || (() => ''))();
  s += t(P, { f: 'd', x: a4 ? 40 : 348, base: a4 ? 1000 : 600, size: sz, line: sz + 8, lines: two ? 2 : 1, wt: 600, w: a4 ? 714 : 584, html: two ? sec.name.replace(' ', '<br>') : esc(sec.name) });
  return s;
}, { dark: true, panel: false, rail: 'pages', noCur: true });

// The brand: name and one marked word, three facts on hairlines (no button pair)
const whoNew = page((P, B, a4, ctx, theme) => {
  const bd = theme.brand, g = P.g, K = tk(theme), ds = g.display(96); let s = '';
  s += logo(P, 'symbol', { x: B.x, y: 108, h: a4 ? 48 : 72, fg: K.ink }) + t(P, { f: 'd', x: B.x + (a4 ? 72 : 96), y: 96, size: ds, line: ds + 8, h: bd.name });
  s += t(P, { x: B.x, y: a4 ? 232 : 240, w: a4 ? B.w : g.span(7), size: g.lead.size, line: g.lead.line, html: hl(P, bd.description, bd.descriptionMark) });
  const ty = a4 ? 400 : 392, rh = a4 ? 96 : 80;
  [['Who it is for', bd.audience], ['Where it is used', bd.where], ['Since', bd.since]].forEach(([k, v], i) => {
    const y = ty + i * rh;
    s += hr(P, B.x, y, B.w, LINE(P)) + t(P, { x: B.x, y: y + 24, size: 12, c: 'quiet', h: k }) + body(P, { x: a4 ? B.x + 168 : B.x + 260, y: y + 16, w: a4 ? B.w - 168 : B.w - 260, h: v });
  });
  return s + hr(P, B.x, ty + 3 * rh, B.w, LINE(P));
}, { panel: false });

// Weights: three stacked lines, each with its use (no tab bar)
const weightsNew = page((P, B, a4, ctx, theme) => {
  const Wn = theme.weightNames, g = P.g, sz = g.display(64), rh = a4 ? 168 : 136, line = theme.brand.line.replace('Every quarter, a', 'A'); let s = '';
  Wn.forEach(([w, name], i) => {
    const y = 96 + i * rh;
    s += hr(P, B.x, y, B.w, LINE(P)) + t(P, { f: 'm', x: B.x, y: y + 16, size: 12, h: `${name} ${w}` }) + t(P, { x: B.x, y: y + 36, w: a4 ? B.w : 190, size: 12, c: 'quiet', h: theme.weightUse[i] });
    s += t(P, { f: 'd', x: a4 ? B.x : B.x + 220, y: a4 ? y + 64 : y + 16, size: sz, line: sz + 8, wt: w, h: line });
  });
  s += hr(P, B.x, 96 + Wn.length * rh, B.w, LINE(P));
  const cy = 96 + Wn.length * rh + 24;
  s += t(P, { x: B.x, y: cy, size: 12, c: 'quiet', h: 'Characters' });
  theme.chars.slice(0, a4 ? 4 : 3).forEach((c, i) => { s += t(P, { x: B.x, y: cy + 24 + i * (a4 ? 40 : 24), size: a4 ? 24 : 16, line: a4 ? 32 : 24, ls: 0.04, h: c }); });
  return s;
}, { panel: false });

// On screen: the screen plate and a framed photo slot, measures as two hairline columns
const digitalNew = page((P, B, a4, ctx, theme) => {
  const g = P.g, pw = a4 ? B.w : g.span(5), ms = [['Search', '44, radius 999'], ['Row', '48, hairline 1'], ['Pill', '40, radius 999'], ['Ring', '1.5 px at 140 deg']]; let s = theme.hooks.digital(P, { x: B.x, y: 96, w: pw });
  if (a4) { s += kv(P, { x: B.x, y: 520, w: B.w, rows: ms }); return s + slot(P, B.x, 672, B.w, 376, theme.brand.photos.digital); }
  s += kv(P, { x: B.x, y: 520, w: 230, rows: ms.slice(0, 2) }) + kv(P, { x: B.x + 254, y: 520, w: 230, rows: ms.slice(2) });
  return s + slot(P, g.col(8), 96, g.span(4), 512, theme.brand.photos.digital);
}, { panel: false });

// Misuse: six faults specific to this mark, drawn from the data block
const misuseNew = page((P, B, a4, ctx, theme) => {
  const M = theme.brand.misuse, K = tk(theme), per = a4 ? 2 : 3, tw = (B.w - (per - 1) * 16) / per, th = a4 ? 224 : 192, pitch = a4 ? 304 : 264, mk = theme.hooks.mark; let s = '';
  M.forEach((f, i) => {
    const x = B.x + (i % per) * (tw + 16), y = 96 + Math.floor(i / per) * pitch;
    const lock = (fg, ac, filled, wm) => wordmarkTile(P, theme, mk(48, fg, ac, 'm' + i, filled), wm || fg);
    let inner = lock(K.ink, K.ink, [0]), wrap = '';
    if (f.kind === 'two') inner = lock(K.ink, K.ink, [0, 3]);
    if (f.kind === 'moved') inner = lock(K.ink, K.ink, [2]);
    if (f.kind === 'stretch') wrap = 'transform:scaleX(1.55)';
    if (f.kind === 'tint') inner = lock(K.warn, K.pos, [0]);
    if (f.kind === 'hide') inner = lock(K.line, K.line, [0]);
    if (f.kind === 'serif') inner = `<span style="display:inline-flex;align-items:center;gap:13px">${mk(48, K.ink, K.ink, 'ms')}<span style="font:italic 400 30px Georgia,serif;color:${K.ink}">${esc(theme.brand.name)}</span></span>`;
    s += rect(P, { x, y, w: tw, h: th, bd: K.line, r: 12 });
    s += rect(P, { x, y, w: tw, h: th, st: 'display:flex;align-items:center;justify-content:center;', html: `<span data-fit="${tw - 48}" style="display:block;${wrap}">${inner}</span>` });
    s += t(P, { x, y: y + th + 8, w: tw, size: 12, c: 'ink', h: f.cap });
  });
  return s;
}, { panel: false });

// Contact: Paper, no card, no buttons; the version lives in the foot
const contactNew = page((P, B, a4, ctx, theme) => {
  const bd = theme.brand, g = P.g, sz = g.display(64); let s = t(P, { f: 'd', x: B.x, y: 96, w: a4 ? B.w : g.span(7), size: sz, line: sz + 8, wt: 600, h: bd.contactTitle });
  const y0 = a4 ? 336 : 304;
  [`${bd.contactName}, ${bd.contactRole}`, bd.email, bd.phone, bd.site].forEach((v, i) => { s += hr(P, B.x, y0 + i * 64, a4 ? B.w : g.span(7), LINE(P)) + t(P, { x: B.x, y: y0 + i * 64 + 16, size: g.lead.size, line: g.lead.line, h: v }); });
  s += hr(P, B.x, y0 + 4 * 64, a4 ? B.w : g.span(7), LINE(P));
  return s + t(P, { f: 'm', x: a4 ? 406 : 648, base: a4 ? 1100 : 700, size: 12, c: 'quiet', h: bd.version });
}, { rail: 'none', panel: false });
// Lockups, refs 5 Dec: four full-width colour bands, each carrying the lockup, the wordmark and the symbol on one palette colour,
// with the colour's name and values small at the left. The page now does the colour page's job too; grounds come from theme.colours.
const versionsNew = page((P, B, a4, ctx, theme) => {
  const K = tk(theme), keys = ['ground', 'ink', 'highlight', 'positive'], bands = keys.map((k) => theme.colours.find((c) => c.key === k)).filter(Boolean);
  const top = B.y + 24, bh = Math.floor((B.y + B.h - top) / bands.length), R = B.x + 200, RW = B.w - 200;
  const cw = [Math.round(RW * 0.5), Math.round(RW * 0.3)]; cw.push(RW - cw[0] - cw[1]);
  const lh = a4 ? 48 : 56, wh = a4 ? 30 : 32, sh = a4 ? 40 : 40; let s = '';
  ['Lockup', 'Wordmark', 'Symbol'].forEach((l, i) => { s += t(P, { x: R + (i ? cw[0] + (i > 1 ? cw[1] : 0) : 0), y: B.y, size: 12, c: 'quiet', h: l }); });
  bands.forEach((c, i) => {
    const y = top + i * bh, fg = textOn(c.hex, theme.inkDark, theme.inkLight), last = i === bands.length - 1, h = last ? B.y + B.h - y : bh;
    const rad = (i === 0 ? 'border-top-left-radius:12px;border-top-right-radius:12px;' : '') + (last ? 'border-bottom-left-radius:12px;border-bottom-right-radius:12px;' : '');
    s += rect(P, { x: B.x, y, w: B.w, h, bg: c.hex, bd: edge(c.hex, P.ground), st: rad });
    const ty = y + Math.round(h / 2) - 36;
    s += t(P, { x: B.x + 20, y: ty, size: 16, wt: 500, c: fg, h: c.name });
    s += t(P, { f: 'm', x: B.x + 20, y: ty + 28, size: 12, c: fg, h: c.hex.toUpperCase() });
    s += t(P, { f: 'm', x: B.x + 20, y: ty + 48, size: 12, c: fg, h: `--${c.name.toLowerCase()}` });
    // left-aligned to their column heads; each is centred on the band's middle line by its own height (wordmark type is 0.78 of its h)
    const mid = y + h / 2;
    s += logo(P, 'lockup', { x: R, y: Math.round(mid - lh / 2), h: lh, fg, id: `vb${i}l` });
    s += logo(P, 'wordmark', { x: R + cw[0], y: Math.round(mid - (wh * 0.78) / 2), h: wh, fg, id: `vb${i}w` });
    s += logo(P, 'symbol', { x: R + cw[0] + cw[1], y: Math.round(mid - sh / 2), h: sh, fg, id: `vb${i}s` });
  });
  return s;
}, { panel: false });

export const divider = dividerNew;
const overrides = { contents: contentsNew, who: whoNew, versions: versionsNew, weights: weightsNew, digital: digitalNew, misuse: misuseNew, contact: contactNew };
export const pages = { contents, who, lines, voice, words, mark, versions, space, misuse, palette, system, tints, wheel, pairs, proportion, faces, weights, scale, 'type-use': typeUse, device, grid, imagery, digital, print, social, summary, contact, ...overrides };
