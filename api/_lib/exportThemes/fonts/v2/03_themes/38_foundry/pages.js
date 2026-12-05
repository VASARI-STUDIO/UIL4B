// Foundry page layouts: every content page is an app screen (PLAN 2.1 and 4). A rail of the section's pages sits in c 0-2 (x 48 to 332),
// the content sits in white panels in c 3-11 (x 348 to 1232), a pill carries the folio, no head hairline, no foot hairline.
// A4 has no room for a rail: the lockup and breadcrumb sit in a top bar and the panels run the full measure.
import { kit, frame, t, rect, hr, pill, button, logo, logoHtml, logoIn, kv, esc, textOn } from '../../08_v2_book/lib/blocks.js';
import { pages as pageList } from '../../08_v2_book/lib/pagelist.js';
import { contrast, ratioText, oklchText, ramp, verdict, oklch } from '../../08_v2_book/lib/tones.js';
import { C, tk } from './tokens.js';

// the theme's own titles (theme.pagelist.TITLES, read through pages(theme)); the rail has 244 px, so a few long ones are cut here
const RAIL_NAME = { system: 'Colour tokens', 'type-use': 'The invoice list', imagery: 'Pictures', social: 'Store listing and posts' };
const titleOf = (theme, id) => pageList(theme).TITLES[id] || id;
const railName = (theme, id) => RAIL_NAME[id] || titleOf(theme, id);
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
    // the current row is marked by tone and weight alone: full ink at 500, the rest quiet; never a bar, chip, fill or dot
    s += t(P, { f: 'm', x: 52, base: y + 23, size: 12, c: cur ? 'ink' : 'quiet', h: `${sec.n}.${i + 1}` });
    s += t(P, { x: 88, base: y + 24, size: 16, wt: cur ? 500 : 400, c: cur ? 'ink' : 'quiet', h: railName(P.theme, id) });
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
  if (o.panel !== false && !(a4 && o.panelA4 === false)) s += pnl(P, B.x, B.y, B.w, B.h, { r: 26 });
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
    s += t(P, { x: 84, base: y + 22, size: 12, h: titleOf(P.theme, id) });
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
  const bd = theme.brand, g = P.g, K = tk(theme), X = B.x + 32, W = B.w - 64, ds = g.display(96), S = bd.settings; let s = '';
  const rh = a4 ? 96 : 112, y0 = a4 ? B.y + 56 + 2 * (ds + 8) + 40 : B.y + 296, cardH = a4 ? y0 + 2 * rh + 32 - B.y : B.h;
  s += pnl(P, B.x, B.y, B.w, cardH, { r: 26 });
  s += t(P, { x: X, y: B.y + 32, size: 12, c: 'quiet', h: 'Primary line' });
  s += t(P, { f: 'd', x: X, y: B.y + 56, w: W, size: ds, line: ds + 8, html: bd.lineHtml });
  bd.supports.forEach((x, i) => {
    const y = y0 + i * rh;
    s += hr(P, X, y, W, C.line);
    if (a4) { s += t(P, { x: X, y: y + 16, size: 12, c: 'quiet', h: `Supporting line ${i + 1}` }); s += t(P, { x: X, y: y + 40, w: W, size: 24, line: 32, h: x.t }); }
    else { s += t(P, { x: X, y: y + 24, size: 12, c: 'quiet', h: `Supporting line ${i + 1}` }); s += t(P, { x: X + 176, y: y + 16, w: 440, size: 24, line: 32, h: x.t }); s += t(P, { right: X + W, base: y + 32, size: 12, c: 'quiet', h: x.use }); }
  });
  s += hr(P, X, y0 + 2 * rh, W, C.line);
  if (a4) {
    // each supporting line in its real setting: the website hero strip, then the app store listing
    const c1 = B.y + cardH + 24, hy = c1 + 24, hh = 232, c2 = hy + hh + 24, ay = c2 + 24, ah = 136;
    s += t(P, { x: B.x, y: c1, size: 12, c: 'quiet', h: bd.supports[0].use }) + pnl(P, B.x, hy, B.w, hh, { r: 12 });
    s += rect(P, { x: B.x + B.w - 181, y: hy + 1, w: 180, h: hh - 2, r: 11, st: 'overflow:hidden;border-top-left-radius:0;border-bottom-left-radius:0', html: `<div class="a lg" style="left:0;top:0">${theme.hooks.mark(hh - 2, K.ink, K.ink, 'hs')}</div>` });
    s += logo(P, 'lockup', { x: B.x + 24, y: hy + 20, h: 26, fg: K.ink });
    s += t(P, { f: 'd', x: B.x + 24, y: hy + 80, size: 24, line: 32, h: bd.line }) + t(P, { x: B.x + 24, y: hy + 120, size: 16, c: 'quiet', h: bd.supports[0].t });
    s += button(P, { x: B.x + 24, y: hy + 168, label: S.hero, kind: 'primary', w: 128 });
    s += t(P, { x: B.x, y: c2, size: 12, c: 'quiet', h: bd.supports[1].use }) + pnl(P, B.x, ay, B.w, ah, { r: 12 });
    s += rect(P, { x: B.x + 24, y: ay + 24, w: 88, h: 88, r: 20, bg: K.ink }) + logo(P, 'symbol', { x: B.x + 44, y: ay + 44, h: 48, fg: K.paper });
    s += t(P, { x: B.x + 128, y: ay + 32, size: 16, wt: 500, h: bd.name }) + t(P, { x: B.x + 128, y: ay + 60, size: 16, c: 'quiet', h: bd.supports[1].t });
    s += button(P, { x: B.x + B.w - 24 - 88, y: ay + 48, label: S.store, kind: 'primary', w: 88 });
  }
  return s;
}, { panel: false });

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
  const W_ = a4 ? theme.brand.words : theme.brand.words.slice(0, 6), X = B.x + 32, W = B.w - 64, cw = a4 ? 200 : 260, pitch = a4 ? 225 : 280, rh = a4 ? 100 : Math.floor((B.h - 84) / W_.length); let s = '';
  // A4: the card is sized to its rows, and the last pair is shown in its real setting below it (the toast, as written and as not written)
  if (a4) {
    const K = tk(theme), cardH = 56 + W_.length * rh + 28, ty = B.y + cardH + 24, tw = Math.floor((B.w - 24) / 2), bad = W_[W_.length - 1].not;
    s += pnl(P, B.x, B.y, B.w, cardH, { r: 26 }) + t(P, { x: B.x, y: ty, size: 12, c: 'quiet', h: 'In the app' });
    s += rect(P, { x: B.x, y: ty + 24, w: tw, h: 64, r: 26, bg: K.ink, cls: 'ring' }) + t(P, { x: B.x + 24, y: ty + 24 + 20, size: 16, wt: 500, c: K.paper, h: theme.brand.toasts[0].m });
    s += rect(P, { x: B.x + tw + 24, y: ty + 24, w: tw, h: 64, r: 26, bg: '#FFFFFF', bd: K.line }) + t(P, { x: B.x + tw + 48, y: ty + 24 + 20, size: 16, wt: 500, c: 'quiet', h: bad });
    s += t(P, { x: B.x, y: ty + 96, size: 12, c: 'quiet', h: 'Write this' }) + t(P, { x: B.x + tw + 24, y: ty + 96, size: 12, c: 'quiet', h: 'Not this' });
  }
  ['Write', 'Not', 'Because'].forEach((h, j) => { s += t(P, { x: X + j * pitch, y: B.y + 28, size: 12, c: 'quiet', h }); });
  W_.forEach((r, i) => {
    const y = B.y + 56 + i * rh;
    s += hr(P, X, y, W, C.line);
    [r.write, r.not, r.why].forEach((txt, j) => { s += body(P, { x: X + j * pitch, y: y + 16, w: cw, wt: j === 0 ? 500 : 400, c: j === 1 ? 'quiet' : 'ink', h: txt }); });
  });
  s += hr(P, X, B.y + 56 + W_.length * rh, W, C.line);
  return s;
}, { panelA4: false });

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

// ---------------------------------------------------------------- Tokens
// Five colours: the swatches, the share-of-use bar, and each colour's hue and chroma (the numbers the retired colour wheel carried)
const hueChroma = (hex) => { const o = oklch(hex); return `${Math.round(o.h)} deg   C ${o.c.toFixed(2)}`; };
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
      s += t(P, { f: 'm', x: x + 12, y: y + 320, size: 12, c: 'quiet', h: hueChroma(c.hex) });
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
      s += t(P, { f: 'm', x: B.x + 232, y: y + 120, size: 12, c: 'quiet', h: hueChroma(c.hex) });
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
  const R = a4 ? { x: B.x + 40, y: B.y + 332, w: B.w - 80, h: 616 } : { x: B.x + 336, y: B.y + 16, w: B.w - 336 - 16, h: 520 };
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
  // the Paper field is the page itself: a This quarter screen drawn on it, so the 55% is shown and the other colours stay small
  const K = tk(theme), L = B.x + 24, Wm = fw - 48, ty = 96;
  s += t(P, { x: L, y: ty + 64, size: 16, wt: 600, h: 'July to September' });
  s += t(P, { f: 'b', x: L, y: ty + 96, size: 24, line: 32, wt: 600, ls: -0.02, c: K.pos, h: '$4,180' }) + t(P, { x: L + 96, y: ty + 100, size: 16, c: 'quiet', h: 'set aside' });
  const rowsP = a4 ? [...INV, ['Lindqvist Studio', '19 Aug', '$640.00']] : INV; // A4 has the height for a fourth row
  rowsP.forEach(([n, d, a], i) => { const ry = ty + 152 + i * 40; s += hr(P, L, ry, Wm, C.line) + t(P, { x: L, base: ry + 26, size: 16, h: n }) + t(P, { f: 'm', x: L + Wm * 0.5, base: ry + 25, size: 12, c: 'quiet', h: d }) + t(P, { right: L + Wm, base: ry + 26, size: 16, h: a }); });
  s += hr(P, L, ty + 152 + rowsP.length * 40, Wm, C.line);
  s += button(P, { x: L, y: ty + 176 + rowsP.length * 40, label: 'Lodge BAS', kind: 'primary', w: 128 }) + button(P, { x: L + 144, y: ty + 176 + rowsP.length * 40, label: 'See invoices', kind: 'outline', w: 144 });
  s += t(P, { f: 'd', x: B.x + 24, base: 96 + fh - 24, size: P.g.display(96), line: 104, c: T0(first), h: pct(first) });
  const gap = 8, rx = a4 ? B.x : B.x + fw + 16, rw = a4 ? B.w : B.w - fw - 16, top = a4 ? 96 + fh + 24 : 96, hAll = a4 ? 1048 - top : 552, avail = hAll - gap * (rest.length - 1); let y = top;
  rest.forEach((c, i) => {
    const h = i === rest.length - 1 ? top + hAll - y : Math.max(a4 ? 40 : 32, Math.round((c.share / restTot) * avail));
    s += rect(P, { x: rx, y, w: rw, h, bg: c.hex, bd: edge(c.hex, P.ground), r: 12 });
    s += t(P, { f: 'm', x: rx + 16, base: y + h / 2 + 4, size: 12, c: T0(c), h: `${pct(c)}  ${c.name}` });
    // Ledger is the ink and the actions: on A4 its tall field carries the mark in Paper, so the area is used and not just filled
    if (a4 && i === 0 && h >= 120) s += logo(P, 'symbol', { x: rx + rw - 16 - 80, y: y + h - 16 - 80, h: 80, fg: K.paper, id: 'pp' });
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

// A4: the blocks of type sit 32 apart and the freed height goes to the invoice table at full row size (48, nine rows)
const INV8 = [...INV, ['Lindqvist Studio', '19 Aug', '$640.00'], ['Tran Ceramics', '14 Aug', '$9,615.50'], ['Pell and Dunn', '08 Aug', '$75.20'], ['Wicks Bakery', '29 Jul', '$2,018.40'], ['Ashby Cycles', '17 Jul', '$312.00'], ['Okafor Stone', '02 Jul', '$1,450.00']];
const typeUseA4 = (P, B, theme) => {
  const U = theme.brand.typeUse, X = B.x + 32, tw = B.w - 64; let s = '', y = B.y + 32; const items = [];
  s += t(P, { f: 'd', x: X, y, size: 48, line: 48, h: U.heading }); items.push(['Heading', '48 / 48 / 500']); y += 48 + 32;
  s += t(P, { x: X, y, w: tw, size: 24, line: 32, h: U.standfirst }); items.push(['Standfirst', '24 / 32 / 400']); y += 32 + 32;
  s += body(P, { x: X, y, w: tw, h: U.body }); items.push(['Body', '16 / 24 / 400']); y += 48 + 32;
  s += t(P, { x: X, y, w: tw, size: 12, c: 'quiet', h: U.caption }); items.push(['Caption', '12 / 16 / 400']); y += 16 + 32;
  s += kv(P, { x: X, y, w: tw, rows: items }); y += items.length * 32 + 32;
  s += t(P, { x: X, y, size: 12, c: 'quiet', h: 'Tabular figures' }); y += 24;
  INV8.forEach(([n, d, a], i) => {
    const ry = y + i * 48;
    s += hr(P, X, ry, tw, C.line) + t(P, { x: X, base: ry + 29, size: 16, h: n }) + t(P, { f: 'm', x: X + tw * 0.5, base: ry + 28, size: 12, c: 'quiet', h: d }) + t(P, { right: X + tw, base: ry + 29, size: 16, h: a });
  });
  return s + hr(P, X, y + INV8.length * 48, tw, C.line);
};
const typeUse = page((P, B, a4, ctx, theme) => {
  if (a4) return typeUseA4(P, B, theme);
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

// Layout grid: a real page (the brand line, the standfirst, the This quarter screen, three figures) drawn at full size, scaled down and laid over the book's own columns,
// so the grid is seen holding content. The columns sit on top at half strength; the head and foot lines are ink.
const gridPage = (P, K, B, a4, ctx) => {
  const g = P.g; let m = '';
  for (let y = g.headY + 32; y < g.footY; y += 32) m += rect(P, { x: g.margin, y, w: g.inner, h: 1, bg: '#E7E5DC' });
  m += logo(P, 'lockup', { x: g.margin, y: a4 ? 24 : 23, h: 26, fg: K.ink, id: 'gl' });
  m += t(P, { f: 'd', x: g.margin, y: a4 ? 112 : 104, w: a4 ? g.inner : g.span(6), size: 48, line: 56, html: B.brand.lineHtml });
  const lw = a4 ? g.span(4) : g.span(5), ly = a4 ? 248 : 232;
  m += t(P, { x: g.margin, y: ly, w: lw, size: 24, line: 32, h: B.brand.typeUse.standfirst });
  m += body(P, { x: g.margin, y: ly + 88, w: lw, h: B.brand.typeUse.body });
  m += B.hooks.digital(P, a4 ? { x: g.col(0), y: 480, w: g.inner } : { x: g.col(7), y: 104, w: g.span(5) });
  const sy = a4 ? 920 : 560;
  [['Invoiced', '$24,900'], ['Set aside', '$4,180'], ['Next BAS', '28 Oct']].forEach(([k, v], i) => {
    const x = g.col(i * 2), w = g.span(2);
    m += hr(P, x, sy, w, K.line) + t(P, { x, y: sy + 16, size: 12, c: 'quiet', h: k }) + t(P, { x, y: sy + 36, size: 24, line: 32, h: v });
  });
  m += t(P, { x: g.margin, base: g.footBase, size: 12, c: 'quiet', h: `${B.brand.name} Visual guidelines` }) + pill(P, { x: g.right - 68, y: a4 ? 1088 : 684, w: 68, h: 24, label: `${ctx.folio} / ${ctx.total}` });
  for (let c = 0; c < g.cols; c++) m += rect(P, { x: g.margin + g.step * c, y: 0, w: g.colW, h: g.h, bg: '#CFCDC2', st: 'opacity:.4;mix-blend-mode:multiply' });
  m += rect(P, { x: 0, y: g.headY, w: g.w, h: 2, bg: K.ink }) + rect(P, { x: 0, y: g.footY, w: g.w, h: 2, bg: K.ink });
  return m;
};
// Space and radius: the 8 px spacing steps as squares of their own size, and the four corner radii on 64 px boxes, along the foot of the page
const spaceRadius = (P, K, x, y, w) => {
  const half = Math.round(w * 0.5); let s = t(P, { x, y, size: 12, c: 'quiet', h: 'Space, 8 px steps' }) + t(P, { x: x + half, y, size: 12, c: 'quiet', h: 'Radius' });
  [8, 16, 24, 32, 48].forEach((n, i) => { const px = x + i * 64; s += rect(P, { x: px, y: y + 24 + 48 - n, w: n, h: n, bg: K.ink }) + t(P, { f: 'm', x: px, y: y + 24 + 48 + 8, size: 12, h: String(n) }); });
  [['chip', 8], ['card', 12], ['panel', 26], ['pill', 999]].forEach(([k, n], i) => { const px = x + half + i * 88; s += rect(P, { x: px, y: y + 24, w: 64, h: 64, r: n, bd: K.ink }) + t(P, { f: 'm', x: px, y: y + 24 + 64 + 8, size: 12, h: `${k} ${n}` }); });
  return s;
};
const grid = page((P, B, a4, ctx, theme) => {
  const g = P.g, K = tk(theme), k = a4 ? 0.7 : 0.467, sw = Math.round(g.w * k), sh = Math.round(g.h * k), sx = a4 ? g.col(0) : B.x, sy = 96; let s = '';
  const inner = `<div class="a" style="left:0;top:0;width:${g.w}px;height:${g.h}px;transform:scale(${k});transform-origin:0 0">${gridPage(P, K, theme, a4, ctx)}</div>`;
  s += rect(P, { x: sx, y: sy, w: sw, h: sh, bg: K.paper, bd: K.line, r: 12, st: 'overflow:hidden', html: inner });
  s += t(P, { x: sx, y: sy + sh + 8, size: 12, c: 'quiet', h: `The book's own grid at ${Math.round(k * 100) / 100}:1. Shaded bands are the columns.` });
  const sp = [['Size', `${g.w} x ${g.h}`], ['Margin', `${g.margin} px`], ['Columns', `${g.cols} x ${g.colW}`], ['Gutter', `${g.gutter} px`], ['Baseline', `${g.baseline} px`], ['Head line', `y ${g.headY}`], ['Foot line', `y ${g.footY}`]];
  if (!a4) {
    // the seven measures stand to the right of the page; space and radius run along the foot
    const rx = sx + sw + 32, rw = B.x + B.w - rx;
    s += kv(P, { x: rx, y: sy, w: rw, rows: sp });
    s += spaceRadius(P, K, B.x, sy + sh + 56, B.w);
    return s;
  }
  const rx = sx + sw + 16, rw = g.right - rx;
  sp.forEach(([a, b], i) => { const y = sy + i * 64; s += hr(P, rx, y, rw, C.line) + t(P, { x: rx, y: y + 12, size: 12, c: 'quiet', h: a }) + t(P, { f: 'm', x: rx, y: y + 32, size: 12, h: b }); });
  s += spaceRadius(P, K, g.col(0), sy + sh + 40, g.inner);
  const ly = sy + sp.length * 64 + 16;
  s += rect(P, { x: rx, y: ly + 2, w: 24, h: 16, bg: '#DAD8CF' }) + t(P, { x: rx + 32, y: ly + 1, size: 12, c: 'quiet', h: 'Column' });
  s += rect(P, { x: rx, y: ly + 42, w: 24, h: 1, bg: C.line }) + t(P, { x: rx + 32, y: ly + 33, size: 12, c: 'quiet', h: 'Baseline' });
  s += rect(P, { x: rx, y: ly + 73, w: 24, h: 2, bg: K.ink }) + t(P, { x: rx + 32, y: ly + 65, size: 12, c: 'quiet', h: 'Head, foot' });
  return s;
}, { panel: false });

const imagery = page((P, B, a4) => {
  const g = P.g;
  const tiles = a4 ? [{ x: g.col(0), y: 96, w: g.inner, h: 440 }, { x: g.col(0), y: 600, w: g.span(3), h: 392 }, { x: g.col(3), y: 600, w: g.span(3), h: 392 }]
    : [{ x: 348, y: 96, w: g.span(6), h: 520 }, { x: 948, y: 96, w: g.span(3), h: 224 }, { x: 948, y: 384, w: g.span(3), h: 232 }];
  return P.theme.hooks.imagery(P, tiles).join('');
}, { panel: false });

const digital = page((P) => P.theme.hooks.digital(P), { panel: false });

const print = page((P, B, a4, ctx, theme) => {
  const g = P.g, K = tk(theme); let s = '';
  // the A6 statement sits on the page ground at true size (559 x 397 = 148 x 105 mm), folded at half height; no grey field behind it
  const iw = a4 ? B.w : B.w - 16 - 256, W6 = 559, H6 = 397, x6 = a4 ? B.x + Math.round((iw - W6) / 2) : B.x + 12, y6 = a4 ? 112 : 96;
  s += theme.hooks.print(P, { x: x6, y: y6, fold: true });
  const dy = y6 + H6 + 24;
  s += hr(P, x6, dy, W6, K.quiet) + rect(P, { x: x6, y: dy - 4, w: 1, h: 9, bg: K.quiet }) + rect(P, { x: x6 + W6 - 1, y: dy - 4, w: 1, h: 9, bg: K.quiet });
  s += t(P, { f: 'm', x: x6, y: dy + 8, w: W6, size: 12, ta: 'center', c: 'quiet', h: '148 mm wide, 105 mm high' });
  s += t(P, { x: x6, y: dy + 32, w: W6, size: 12, c: 'quiet', h: theme.brand.settings.statement });
  const sx = a4 ? B.x : B.x + iw + 16, sy = a4 ? 608 : 96, sw = a4 ? B.w : B.w - iw - 16, sh = a4 ? 1048 - sy : 552;
  s += pnl(P, sx, sy, sw, sh);
  s += t(P, { x: sx + 24, y: sy + 24, size: 12, c: 'quiet', h: 'Print spec' });
  const rows = [['Size', 'A6 landscape, 148 x 105 mm'], ['Stock', '120 gsm uncoated'], ['Colour', 'Ledger on Paper, one colour'], ['Fern', 'The figure only'], ['Bleed', '3 mm, none needed here'], ['Margin', '8 mm all round'], ['Finish', 'Matt, no varnish']];
  rows.forEach(([k, v], i) => {
    const y = sy + 56 + i * (a4 ? 54 : 64);
    s += hr(P, sx + 24, y, sw - 48, C.line) + t(P, { x: sx + 24, y: y + 10, size: 12, c: 'quiet', h: k }) + t(P, { f: 'm', x: sx + 24, y: y + 30, size: 12, w: sw - 48, h: v });
  });
  return s;
}, { panel: false });

// ---------------------------------------------------------------- 6 In use
const social = page((P, B, a4, ctx, theme) => {
  const bd = theme.brand, g = P.g, fw = a4 ? 380 : Math.floor((B.w - 16) / 2), k = (fw - 32) / 384, hdr = a4 ? 56 : 52, fh = hdr + 384 * k + (a4 ? 56 : 48); let s = '';
  const post1 = rect(P, { x: 0, y: 0, w: 384, h: 384, bg: C.ledger, r: 12, html: logo(P, 'symbol', { x: 32, y: 32, h: 32, fg: C.paper }) + t(P, { f: 'd', x: 32, base: 384 - 32 - 56, size: 48, line: 56, lines: 3, w: 320, c: C.paper, html: `Every quarter, already <span style="background:${C.marker};color:#0F0F10;padding:0 6px">sorted.</span>` }) });
  const K = tk(theme);
  [0, 1].forEach((i) => {
    const x = a4 ? B.x : B.x + i * (fw + 16), y = a4 ? 96 + i * (fh + 16) : 96;
    s += pnl(P, x, y, fw, fh, { r: 26 });
    if (i === 0) {
      // the app store listing: icon, name, the second supporting line and the one pill, then the app screen cropped as a store screenshot is
      s += rect(P, { x: x + 16, y: y + 16, w: 72, h: 72, r: 18, bg: K.ink }) + logo(P, 'symbol', { x: x + 32, y: y + 32, h: 40, fg: K.paper, id: 'sl' });
      s += t(P, { x: x + 104, y: y + 24, size: 16, wt: 500, h: bd.name }) + t(P, { x: x + 104, y: y + 52, w: fw - 104 - 112, size: 12, c: 'quiet', h: bd.supports[1].t });
      s += button(P, { x: x + fw - 16 - 72, y: y + 36, label: bd.settings.store, kind: 'primary', w: 72, h: 32, size: 12 });
      s += hr(P, x + 16, y + 104, fw - 32, LINE(P));
      const sw2 = fw - 32, nr = a4 ? 2 : 3;
      let shot = t(P, { x: 16, y: 16, size: 16, wt: 600, h: 'July to September' }) + t(P, { f: 'b', x: 16, base: 96, size: 48, line: 56, wt: 600, ls: -0.02, c: K.pos, h: '$4,180' });
      INV.slice(0, nr).forEach(([n, d, a], j) => { const ry = 112 + j * 40; shot += hr(P, 16, ry, sw2 - 32, K.line) + t(P, { x: 16, base: ry + 26, size: 16, h: n }) + t(P, { x: 16, w: sw2 - 32, ta: 'right', base: ry + 26, size: 16, h: a }); });
      shot += button(P, { x: 16, y: 112 + nr * 40 + 16, label: 'Lodge BAS', kind: 'primary', w: 104, h: 32, size: 12 });
      s += rect(P, { x: x + 16, y: y + 120, w: sw2, h: fh - 120 - 56, r: 12, bg: K.raised, bd: K.line, st: 'overflow:hidden', html: shot });
      s += t(P, { x: x + 16, y: y + fh - 44, w: fw - 32, size: 12, c: 'quiet', h: bd.supports[1].use });
      s += t(P, { f: 'm', x: x + 16, y: y + fh - 28, size: 12, c: 'quiet', h: 'Icon 1024 x 1024 px, screenshots 1290 x 2796 px' });
      return;
    }
    s += logo(P, 'symbol', { x: x + 16, y: y + 14, h: 28, fg: C.ledger });
    s += t(P, { x: x + 52, y: y + 12, size: 12, wt: 500, h: 'quarterday' }) + t(P, { x: x + 52, y: y + 28, size: 12, c: 'quiet', h: 'Sponsored' });
    s += rect(P, { x: x + 16, y: y + hdr, w: 384, h: 384, st: `transform:scale(${k});transform-origin:0 0`, html: post1 });
    s += t(P, { x: x + 16, y: y + hdr + 384 * k + 12, w: fw - 32, size: 12, c: 'quiet', h: bd.line });
    const spec = `Post, 1:1, 1080 x 1080 px${k < 1 ? `, shown at ${Math.round(k * 100)}%` : ''}`;
    s += t(P, { f: 'm', x: x + 16, y: y + hdr + 384 * k + 30, size: 12, c: 'quiet', h: spec });
  });
  const rows = [['Listing', 'Icon, name, one line, one pill'], ['Icon', 'The symbol on Ledger'], ['Post', 'Square, 1:1, 1080 x 1080 px'], ['Marker', 'One per post'], ['Headline', 'Display 48, two lines at most'], ['Ground', 'Ledger or white']];
  if (a4) {
    const sx = B.x + fw + 16, sw = B.w - fw - 16;
    s += pnl(P, sx, 96, sw, 2 * fh + 16);
    s += t(P, { x: sx + 24, y: 120, size: 12, c: 'quiet', h: 'Listing and post spec' });
    rows.forEach(([kk, v], i) => { const y = 152 + i * 72; s += hr(P, sx + 24, y, sw - 48, C.line) + t(P, { x: sx + 24, y: y + 10, size: 12, c: 'quiet', h: kk }) + t(P, { f: 'm', x: sx + 24, y: y + 30, w: sw - 48, size: 12, h: v }); });
    return s;
  }
  const py = 96 + fh + 16;
  ['Icon on Ledger', 'Post, 1:1', 'One marker', 'Headline at 48'].forEach((l, i) => { s += pill(P, { x: B.x + i * 168, y: py, w: 152, h: 32, label: l }); });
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

// Index: the quarter mark is the contents. Each of the four quarters carries one section (name and page range), the first quarter filled;
// the two parts outside the quarters (the front matter, the Reference) sit on hairlines beside it. A quarter whose section the edition lacks stays empty.
const contentsNew = page((P, B, a4, ctx, theme) => {
  const g = P.g, K = tk(theme), mh = 440, mx = a4 ? B.x + Math.round((B.w - mh) / 2) : B.x + 24, my = a4 ? 200 : 104, q = 88; let s = '';
  const quarters = ctx.sections.filter((x) => x.n <= 4), ref = ctx.sections.find((x) => x.n > 4);
  s += rect(P, { x: mx, y: my, w: mh, h: mh, html: `<div class="a lg" style="left:0;top:0">${theme.hooks.mark(mh, K.ink, K.marker, 'ix', [0])}</div>` });
  // quarter i of the mark (top right, top left, bottom left, bottom right) is section i + 1
  const cx = mx + mh / 2, cy = my + mh / 2, spots = [[cx + q - 50, cy - q - 40], [cx - q - 50, cy - q - 40], [cx - q - 50, cy + q - 48], [cx + q - 50, cy + q - 48]];
  quarters.forEach((x) => {
    const [px, py] = spots[x.n - 1], on = x.n === 1, ink = on ? K.markerInk : 'ink';
    s += t(P, { f: 'm', x: px, y: py, size: 12, c: on ? K.markerInk : 'quiet', h: String(x.n).padStart(2, '0') });
    s += t(P, { x: px, y: py + 20, w: 100, size: 16, line: 20, wt: 500, c: ink, h: x.name });
    s += t(P, { x: px, y: py + (x.name.length > 12 ? 64 : 44), size: 12, c: on ? K.markerInk : 'quiet', h: `Pages ${range(x)}` });
  });
  const rx = a4 ? B.x : B.x + mh + 72, rw = a4 ? B.w : B.w - mh - 72, ry = a4 ? my + mh + 48 : 96;
  if (!a4) s += t(P, { x: rx, y: ry, w: rw, size: g.lead.size, line: g.lead.line, h: theme.brand.contentsLead });
  else s += t(P, { x: B.x, y: 96, w: B.w, size: g.lead.size, line: g.lead.line, h: theme.brand.contentsLead });
  const front = ctx.list.indexOf('who') + 1;
  const rows = [['Front', 'Cover, Index, Read me first', `1 to ${front}`]];
  if (ref) rows.push([String(ref.n).padStart(2, '0'), ref.name, range(ref)]);
  const y0 = a4 ? ry : ry + 160, pitch = 64;
  rows.forEach(([k, v, pg], i) => {
    const y = y0 + i * pitch;
    s += hr(P, rx, y, rw, LINE(P)) + t(P, { f: 'm', x: rx, y: y + 24, size: 12, c: 'quiet', h: k }) + t(P, { x: rx + 56, y: y + 20, size: 16, wt: 500, h: v }) + t(P, { f: 'm', right: rx + rw, y: y + 24, size: 12, c: 'quiet', h: pg });
  });
  return s + hr(P, rx, y0 + rows.length * pitch, rw, LINE(P));
}, { rail: 'none', panel: false });

// Dividers: Ledger ground (the app's dark neutral), the word bottom-left, one real artefact from the section bleeding off the right edge
const dividerNew = page((P, B, a4, ctx, theme) => {
  const g = P.g, K = tk(theme), sec = ctx.sections.find((x) => x.n === ctx.secN), rows = sec.ids.filter((x) => !x.startsWith('open-')), sz = g.display(144), two = sec.name.includes(' ') && sec.name.length > 8, long = sec.name.length > 12; let s = '';
  const mh = a4 ? 384 : 440;
  if (a4) rows.forEach((id, i) => { const y = 96 + mh + 32 + i * 36; s += hr(P, 40, y + 35, 330, LINE(P)) + t(P, { f: 'm', x: 40, base: y + 22, size: 12, c: 'quiet', h: String(ctx.list.indexOf(id) + 1).padStart(2, '0') }) + t(P, { x: 84, base: y + 22, size: 12, h: titleOf(theme, id) }); });
  // the four openers are the four quarters of the mark: the book fills it as you read, so section n shows n quarters filled (the first quarter is the sorted one)
  const filled = Array.from({ length: sec.n }, (_, i) => i);
  s += rect(P, { x: g.right - mh, y: a4 ? 96 : 104, w: mh, h: mh, html: `<div class="a lg" style="left:0;top:0">${theme.hooks.mark(mh, K.paper, K.marker, 'dv', filled)}</div>` });
  s += t(P, { f: 'd', x: a4 ? 40 : 348, base: a4 ? 1000 : 600, size: long ? g.display(72) : sz, line: (long ? g.display(72) : sz) + 8, lines: two ? 2 : 1, wt: 600, w: a4 ? 714 : 584, html: two ? sec.name.replace(' ', '<br>') : esc(sec.name) });
  return s;
}, { dark: true, panel: false, rail: 'pages', noCur: true });

// Read me first (who + lines): name and one marked word, three facts on hairlines, then the line and its two supporting lines
const whoNew = page((P, B, a4, ctx, theme) => {
  const bd = theme.brand, g = P.g, K = tk(theme), ns = a4 ? g.display(96) : 64, sw = 559, sx = B.x + B.w - sw; let s = '';
  let sy = 0;
  s += logo(P, 'symbol', { x: B.x, y: a4 ? 108 : 104, h: a4 ? 48 : 56, fg: K.ink }) + t(P, { f: 'd', x: B.x + (a4 ? 72 : 80), y: 96, size: ns, line: ns + 8, h: bd.name });
  const lw = a4 ? B.w : sx - 24 - B.x, dy = 96 + ns + 8 + 24;
  s += t(P, { x: B.x, y: dy, w: lw, size: g.lead.size, line: g.lead.line, html: hl(P, bd.description, bd.descriptionMark) });
  const facts = [['Who it is for', bd.audience], ['Where it is used', bd.where], ['Since', bd.since]];
  if (a4) {
    const ty = dy + 2 * g.lead.line + 40, rh = 88;
    facts.forEach(([k, v], i) => { const y = ty + i * rh; s += hr(P, B.x, y, B.w, LINE(P)) + t(P, { x: B.x, y: y + 28, size: 12, c: 'quiet', h: k }) + body(P, { x: B.x + 168, y: y + 20, w: B.w - 168, h: v }); });
    s += hr(P, B.x, ty + 3 * rh, B.w, LINE(P));
    sy = ty + 3 * rh + 48;
  } else {
    let y = dy + 4 * g.lead.line + 24;
    facts.forEach(([k, v], i) => { s += hr(P, B.x, y, lw, LINE(P)) + t(P, { x: B.x, y: y + 12, size: 12, c: 'quiet', h: k }) + body(P, { x: B.x, y: y + 32, w: lw, h: v }); y += [116, 92, 68][i]; });
    s += hr(P, B.x, y, lw, LINE(P));
  }
  // The line and its two supporting lines (the old Lines page): wide, in the right column; A4, under the facts
  const lx = a4 ? B.x : sx, lw2 = a4 ? B.w : sw, ds = a4 ? ns : 64, ly = a4 ? sy : 192;
  s += t(P, { f: 'd', x: lx, y: ly, w: lw2, size: ds, line: ds + 8, html: bd.lineHtml });
  const ry0 = ly + 2 * (ds + 8) + 32, rh2 = 104;
  bd.supports.forEach((x, i) => {
    const y = ry0 + i * rh2;
    s += hr(P, lx, y, lw2, LINE(P)) + t(P, { x: lx, y: y + 16, size: 12, c: 'quiet', h: `Supporting line ${i + 1}` }) + t(P, { x: lx, y: y + 40, w: lw2, size: g.lead.size, line: g.lead.line, h: x.t }) + t(P, { x: lx, y: y + 80, size: 12, c: 'quiet', h: x.use });
  });
  s += hr(P, lx, ry0 + 2 * rh2, lw2, LINE(P));
  if (!a4) { const by = ry0 + 2 * rh2 + 24; s += pill(P, { x: lx, y: by, w: 128, h: 40, label: 'Lodge BAS', bg: C.ledger, c: C.paper }) + pill(P, { x: lx + 144, y: by, w: 144, h: 40, label: 'See invoices' }); }
  return s;
}, { panel: false });

// Weights: each weight in its real job (a list row, a button label, the one figure), not the same words three times
// A4: each weight in its real job, the bands as tall as what they hold (a three-row invoice list, buttons and a toast, the figure), no airy gaps
const weightsA4 = (P, B, theme) => {
  const Wn = theme.weightNames, K = tk(theme), fs = P.g.display(96), hs = [212, 220, 196]; let s = '', y = 96;
  Wn.forEach(([w, name], i) => {
    const cy = y + 76;
    s += hr(P, B.x, y, B.w, LINE(P)) + t(P, { f: 'm', x: B.x, y: y + 16, size: 12, h: `${name} ${w}` }) + t(P, { x: B.x, y: y + 36, w: B.w, size: 12, c: 'quiet', h: theme.weightUse[i] });
    if (i === 0) INV.forEach(([n, d, a], j) => { const ry = cy - 8 + j * 48; s += hr(P, B.x, ry, B.w, LINE(P)) + t(P, { x: B.x, base: ry + 29, size: 16, wt: w, h: n }) + t(P, { f: 'm', x: B.x + B.w * 0.5, base: ry + 28, size: 12, c: 'quiet', h: d }) + t(P, { right: B.x + B.w, base: ry + 29, size: 16, wt: w, h: a }); });
    if (i === 1) {
      s += button(P, { x: B.x, y: cy, label: 'Lodge BAS', kind: 'primary', w: 128 }) + button(P, { x: B.x + 144, y: cy, label: 'See invoices', kind: 'outline', w: 144 });
      s += rect(P, { x: B.x, y: cy + 56, w: 392, h: 64, r: 26, bg: K.ink, cls: 'ring' }) + t(P, { x: B.x + 24, y: cy + 56 + 20, size: 16, wt: w, c: K.paper, h: theme.brand.toasts[0].m });
    }
    if (i === 2) {
      const base = cy + 32 + (fs + 8) / 2 + 0.35 * fs;
      s += t(P, { x: B.x, y: cy, size: 16, wt: w, h: 'July to September' }) + t(P, { f: 'b', x: B.x, base, size: fs, line: fs + 8, wt: w, ls: -0.02, c: K.pos, h: '$4,180' }) + t(P, { x: B.x + Math.round(fs * 3.45), base, size: 16, c: 'quiet', h: 'set aside' });
    }
    y += hs[i];
  });
  s += hr(P, B.x, y, B.w, LINE(P));
  const cy = y + 24;
  s += t(P, { x: B.x, y: cy, size: 12, c: 'quiet', h: 'Characters' });
  theme.chars.forEach((c, i) => { s += t(P, { x: B.x, y: cy + 24 + i * 48, size: 24, line: 32, ls: 0.04, h: c }); });
  // tabular digits stacked in a column: every digit takes one width, so the cents line up
  s += t(P, { x: B.x + B.w - 224, y: cy, size: 12, c: 'quiet', h: 'Tabular digits, stacked' });
  ['$24,900.00', '$4,180.00', '$860.00'].forEach((v, i) => { s += t(P, { right: B.x + B.w, y: cy + 24 + i * 48, size: 24, line: 32, wt: 500, st: 'font-variant-numeric:tabular-nums', h: v }); });
  return s;
};
const weightsNew = page((P, B, a4, ctx, theme) => {
  if (a4) return weightsA4(P, B, theme);
  const Wn = theme.weightNames, g = P.g, K = tk(theme), rh = a4 ? 224 : 136, fs = g.display(96); let s = '';
  Wn.forEach(([w, name], i) => {
    const y = 96 + i * rh, dx = a4 ? B.x : B.x + 220, dw = a4 ? B.w : B.w - 220, dy = a4 ? y + 80 : y + 16;
    s += hr(P, B.x, y, B.w, LINE(P)) + t(P, { f: 'm', x: B.x, y: y + 16, size: 12, h: `${name} ${w}` }) + t(P, { x: B.x, y: y + 36, w: a4 ? B.w : 190, size: 12, c: 'quiet', h: theme.weightUse[i] });
    if (i === 0) { const ry = a4 ? y + 80 : y + 44; s += hr(P, dx, ry, dw, LINE(P)) + t(P, { x: dx, base: ry + 29, size: 16, wt: w, h: INV[0][0] }) + t(P, { f: 'm', x: dx + dw * 0.5, base: ry + 28, size: 12, c: 'quiet', h: INV[0][1] }) + t(P, { right: dx + dw, base: ry + 29, size: 16, wt: w, h: INV[0][2] }) + hr(P, dx, ry + 48, dw, LINE(P)); }
    if (i === 1) { const by = a4 ? y + 80 : y + 48; s += button(P, { x: dx, y: by, label: 'Lodge BAS', kind: 'primary', w: 128 }) + button(P, { x: dx + 144, y: by, label: 'See invoices', kind: 'outline', w: 144 }); }
    if (i === 2) { const base = dy + (fs + 8) / 2 + 0.35 * fs; s += t(P, { f: 'b', x: dx, base, size: fs, line: fs + 8, wt: w, ls: -0.02, c: K.pos, h: '$4,180' }) + t(P, { x: dx + Math.round(fs * 3.45), base, size: 16, c: 'quiet', h: 'set aside' }); }
  });
  s += hr(P, B.x, 96 + Wn.length * rh, B.w, LINE(P));
  const cy = 96 + Wn.length * rh + 24;
  s += t(P, { x: B.x, y: cy, size: 12, c: 'quiet', h: 'Characters' });
  theme.chars.slice(0, a4 ? 4 : 3).forEach((c, i) => { s += t(P, { x: B.x, y: cy + 24 + i * (a4 ? 40 : 24), size: a4 ? 24 : 16, line: a4 ? 32 : 24, ls: 0.04, h: c }); });
  // tabular digits stacked in a column: every digit takes one width, so the cents line up
  s += t(P, { x: B.x + B.w - 224, y: cy, size: 12, c: 'quiet', h: 'Tabular digits, stacked' });
  ['$24,900.00', '$4,180.00', '$860.00'].forEach((v, i) => { s += t(P, { right: B.x + B.w, y: cy + 24 + i * 24, size: 16, line: 24, wt: 500, st: 'font-variant-numeric:tabular-nums', h: v }); });
  return s;
}, { panel: false });

// On screen: the component plate at 1:1, the phone in a hand beside it, and four numbered callouts that name the parts pinned on the phone
const digitalNew = page((P, B, a4, ctx, theme) => {
  const g = P.g, pw = a4 ? 414 : g.span(5), ms = [['Search', '44 high, radius 999'], ['Figure', 'Display 48, in Fern'], ['Row', '48 high, hairline 1'], ['Pill', '40 high, radius 999']]; let s = theme.hooks.digital(P, { x: B.x, y: 96, w: pw });
  // the photo slot holds a drawn stand-in (a hand, a phone, the This quarter screen lit); a real photograph replaces it at the same size
  const cap = (x, y, w) => t(P, { x, y, w, size: 12, c: 'quiet', h: theme.brand.photos.digital });
  if (a4) {
    // callouts stand to the right of the plate, number and name over value, so the slot below takes the freed height
    const mx = B.x + pw + 32, mw = B.w - pw - 32;
    ms.forEach(([k, v], i) => { const y = 96 + 24 + i * 80; s += hr(P, mx, y, mw, C.line) + t(P, { x: mx, y: y + 16, size: 12, c: 'quiet', h: (i + 1) + ' ' + k }) + t(P, { f: 'm', x: mx, y: y + 40, size: 12, h: v }); });
    s += t(P, { x: mx, y: 96, size: 12, c: 'quiet', h: 'On the phone' }) + hr(P, mx, 96 + 24 + ms.length * 80, mw, C.line);
    return s + theme.hooks.phone(P, { x: B.x, y: 520, w: B.w, h: 512, pins: true }) + cap(B.x, 1040, B.w);
  }
  // 2 by 2 under the plate, the same two columns the plate's width gives
  ms.forEach(([k, v], i) => { const x = B.x + (i % 2) * 254, y = 528 + Math.floor(i / 2) * 64; s += hr(P, x, y, 230, C.line) + t(P, { x, y: y + 12, size: 12, c: 'quiet', h: (i + 1) + ' ' + k }) + t(P, { f: 'm', x, y: y + 34, size: 12, h: v }); });
  return s + theme.hooks.phone(P, { x: g.col(8), y: 96, w: g.span(4), h: 512, pins: true }) + cap(g.col(8), 616, g.span(4));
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
  // The kit's own parts: the question is the toast (Ledger, radius 26, the chroma ring), "Ask Priya" is the one pill, the details are hairline rows
  const bd = theme.brand, K = tk(theme), W = B.w, first = bd.contactName.split(' ')[0]; let s = '';
  const [q1, q2] = bd.contactTitle.split(/\?\s+/), words = q2.split(' '), last = words.pop();
  const th = 208, pad = 48;
  s += rect(P, { x: B.x, y: 96, w: W, h: th, r: 26, bg: K.ink, cls: 'ring' });
  s += t(P, { f: 'd', x: B.x + pad, y: 96 + pad, w: W - 2 * pad, size: 48, line: 56, c: K.paper, html: `${esc(q1)}?<br>${esc(words.join(' '))} <span style="background:${K.marker};color:${K.markerInk};padding:0 6px">${esc(last)}</span>` });
  const py = 96 + th + 32;
  s += button(P, { x: B.x, y: py, label: `Ask ${first}`, kind: 'primary', w: 144, h: 48 });
  s += t(P, { x: B.x + 168, y: py + 12, size: 16, c: 'quiet', h: `${bd.contactName}, ${bd.contactRole}` });
  const y0 = py + 48 + 40;
  [['Email', bd.email], ['Phone', bd.phone], ['Website', bd.site]].forEach(([k, v], i) => {
    const ry = y0 + i * 64;
    s += hr(P, B.x, ry, W, LINE(P)) + t(P, { x: B.x, base: ry + 38, size: 16, c: 'quiet', h: k }) + t(P, { x: B.x + (a4 ? 160 : 240), base: ry + 38, size: 16, h: v });
  });
  s += hr(P, B.x, y0 + 3 * 64, W, LINE(P));
  // A4 closes on the cover's quarter mark, cropped by the right edge, so the page ends as it began
  if (a4) { const mh = 360, vis = Math.round(mh * 0.8); s += rect(P, { x: P.g.w - vis, y: 1040 - mh, w: vis, h: mh, st: 'overflow:hidden', html: `<div class="a lg" style="left:0;top:0">${theme.hooks.mark(mh, K.ink, K.ink, 'ct')}</div>` }); }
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

// Stage 2 builds these two. Until then each is a plain page that says so, so the order and the count are already right.
const comingSoon = (what) => page((P, B, a4, ctx, theme) => t(P, { f: 'd', x: B.x, y: 96, w: B.w, size: P.g.display(48), line: P.g.display(48) + 8, h: ctx.title }) + t(P, { x: B.x, y: 96 + P.g.display(48) + 32, w: a4 ? B.w : P.g.span(6), size: 16, line: 24, c: 'quiet', h: `This page is coming in stage 2 of the restructure. It will show ${what}.` }), { panel: false });
// The quarter in five states: the app's This quarter card, same size every time, one step of a real BAS quarter each. Hairline, no shadow.
// Under each card, in Geist Mono at 12: the state, the tokens it spends, the toast it produces. Radius 34 = the toast's 26 plus its 8 px inset.
const STATES = [
  { n: 'Setting aside', tok: '--fern, hairline 1', say: 'Set aside $312 from invoice 0048' },
  { n: 'Ready to lodge', tok: '--ledger, --paper, focus ring --fern', say: 'Your BAS is ready. Lodge by 28 October.' },
  { n: 'Due soon', tok: '--marigold, --ledger, --paper', say: 'Due in 6 days. Lodge by 28 October.' },
  { n: 'Lodged', tok: '--fern, --paper', say: 'Lodged 21 October. Nothing is late.' },
  { n: 'Bank not reached', tok: '--clay, --ledger, --paper', say: 'We could not reach your bank. Try again.' },
];
const stateCard = (P, theme, i, x, y, w) => {
  const K = tk(theme), H = 264, px = 20, iw = w - 2 * px, ix = x + px, pw = Math.min(iw, 148), hd = { size: 24, line: 32, wt: 600, ls: -0.015 }; let s = '';
  s += rect(P, { x, y, w, h: H, r: 34, bg: '#FFFFFF', bd: C.line });
  s += t(P, { x: ix, y: y + 20, size: 12, c: 'quiet', h: 'This quarter' });
  const pill40 = (label, o = {}) => button(P, { x: ix, y: y + 196, label, w: pw, ...o });
  if (i === 0) {
    s += t(P, { x: ix, y: y + 52, ...hd, c: K.pos, h: '$1,240' }) + body(P, { x: ix, y: y + 92, w: iw, c: 'quiet', h: 'set aside so far' });
    s += rect(P, { x: ix, y: y + 214, w: iw, h: 1, bg: C.line }) + rect(P, { x: ix, y: y + 213, w: Math.round(iw * 0.3), h: 3, bg: K.pos, r: 2 });
    s += t(P, { f: 'm', x: ix, y: y + 228, size: 12, c: 'quiet', h: '30% of $4,180' });
  }
  if (i === 1) {
    s += t(P, { x: ix, y: y + 52, w: iw, ...hd, html: 'Your BAS<br>is ready.' }) + body(P, { x: ix, y: y + 124, w: iw, html: 'Lodge by<br>28 October.' });
    s += rect(P, { x: ix - 4, y: y + 192, w: pw + 8, h: 48, r: 24, bd: theme.roles.light.focus, bw: 2 }) + pill40('Lodge BAS');
  }
  if (i === 2) {
    s += t(P, { x: ix, y: y + 52, w: iw, ...hd, html: 'Due in<br>6 days' });
    s += body(P, { x: ix, y: y + 124, w: iw, html: `Lodge by<br><span style="background:${K.hi};color:${K.markerInk};padding:0 4px;margin:0 -4px">28 October</span>.` });
    s += pill40('Lodge BAS');
  }
  if (i === 3) {
    s += rect(P, { x: ix, y: y + 52, w: 32, h: 32, r: 16, bg: K.pos, html: `<svg width="32" height="32" viewBox="0 0 32 32"><path d="M9 16.5l4.5 4.5L23 11" fill="none" stroke="${K.paper}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>` });
    s += body(P, { x: ix, y: y + 100, w: iw, h: 'Lodged 21 October. Nothing is late.' });
    s += pill40('See invoices', { kind: 'outline' });
  }
  if (i === 4) {
    s += rect(P, { x: x + 8, y: y + 44, w: w - 16, h: w > 200 ? 96 : 136, r: 26, bg: K.warn });
    s += t(P, { x: ix + 8, y: y + 64, w: iw - 16, size: 16, line: 24, wt: 500, c: textOn(K.warn, theme.inkDark, theme.inkLight), h: 'We could not reach your bank. Try again.' });
    s += pill40('Try again');
  }
  return s;
};
const stateNote = (P, i, x, y, w) => {
  const S = STATES[i]; let s = '';
  s += t(P, { f: 'm', x, y, size: 12, c: 'quiet', h: String(i + 1) }) + t(P, { f: 'm', x: x + 16, y, size: 12, h: S.n });
  s += hr(P, x, y + 24, w, C.line) + t(P, { f: 'm', x, y: y + 32, w, size: 12, c: 'quiet', h: S.tok });
  s += hr(P, x, y + 88, w, C.line) + t(P, { f: 'm', x, y: y + 96, w, size: 12, c: 'quiet', h: `“${S.say}”` });
  return s;
};
const states = page((P, B, a4, ctx, theme) => {
  const sentence = 'The same card at each step of a BAS quarter. Only the words, one colour and the pill change.'; let s = '';
  s += t(P, { f: 'd', x: B.x, y: 96, size: 48, line: 56, h: 'One card, five steps.' });
  if (!a4) {
    const w = 164, gap = 16;
    s += body(P, { x: B.x + B.w - 308, y: 100, w: 308, c: 'quiet', h: sentence });
    STATES.forEach((_, i) => { const x = B.x + i * (w + gap); s += stateCard(P, theme, i, x, 184, w) + stateNote(P, i, x, 464, w); });
    return s;
  }
  const w = 222, gap = 24;
  [[0, 176, 0], [1, 176, 1], [2, 176, 2], [3, 616, 0], [4, 616, 1]].forEach(([i, y, c]) => { const x = B.x + c * (w + gap); s += stateCard(P, theme, i, x, y, w) + stateNote(P, i, x, y + 280, w); });
  s += body(P, { x: B.x + 2 * (w + gap), y: 616, w, c: 'quiet', h: sentence });
  return s;
}, { panel: false });
// Money, dates and quarters: how every figure is written. A ruled table (what, in a sentence, in a column, not this), hairlines only,
// then one invoice row from the app at 1:1 with two callouts. The due date carries the page's one Marigold highlight.
const MONEY = [
  ['Amount', () => 'You owe $4,180', '$4,180.00', '$4180'],
  ['Set aside', (K) => `We set aside <span style="color:${K.pos}">$312</span>`, '$312.00', 'Allocated $312'],
  ['Due date', (K) => `Lodge by <span style="background:${K.hi};color:${K.markerInk};padding:0 4px;margin:0 -4px 0 0">28 October</span>`, '28 Oct', '28/10'],
  ['Quarter', () => 'The September quarter, July to September', 'Jul to Sep', 'Q1 FY27'],
  ['GST', () => 'GST $380', '380.00', 'Tax component'],
  ['Nothing owed', () => 'Nothing to pay this quarter', '$0.00', 'Zero balance'],
];
const money = page((P, B, a4, ctx, theme) => {
  const K = tk(theme), hair = LINE(P), rh = a4 ? 88 : 44, tab = 'font-variant-numeric:tabular-nums'; let s = '';
  s += t(P, { f: 'd', x: B.x, y: 96, size: 48, line: 56, h: 'Every figure, one way.' });
  const sentence = 'A sole trader reads these numbers to pay tax. Write them the same way everywhere.'; let ty;
  if (a4) { s += body(P, { x: B.x, y: 176, w: 520, c: 'quiet', h: sentence }); ty = 264; }
  else { s += body(P, { x: B.x + B.w - 340, y: 100, w: 340, c: 'quiet', h: sentence }); ty = 176; }
  // columns: x offset and width; the third is right-aligned, so the cents stack
  const cx = a4 ? [0, 120, 370, 564] : [0, 140, 480, 672], cw = a4 ? [112, 240, 170, 150] : [132, 332, 160, 212], colR = B.x + cx[2] + cw[2];
  ['What', 'In a sentence', 'In a column', 'Not this'].forEach((h, i) => {
    s += t(P, i === 2 ? { right: colR, y: ty, size: 12, c: 'quiet', h } : { x: B.x + cx[i], y: ty, size: 12, c: 'quiet', h });
  });
  ty += 24;
  MONEY.forEach(([what, say, col, not], i) => {
    const ry = ty + i * rh, one = a4 && i === 3 ? 12 : 0, tx = ry + Math.round((rh - 24) / 2);
    s += hr(P, B.x, ry, B.w, hair);
    s += t(P, { x: B.x + cx[0], y: tx, w: cw[0], wt: 500, h: what });
    s += t(P, { x: B.x + cx[1], y: tx - one, w: cw[1], html: say(K) });
    s += t(P, { f: 'm', right: colR, y: tx, st: tab, h: col });
    s += t(P, { x: B.x + cx[3], y: tx, w: cw[3], c: 'quiet', h: not });
  });
  const ey = ty + MONEY.length * rh;
  s += hr(P, B.x, ey, B.w, hair);
  // the app's invoice row at 1:1: 48 high, name left, date in Geist Mono at 12, amount right in tabular figures
  const iy = ey + 32, ry = iy + 24, rw = 440, [n, d, amt] = INV[0];
  s += t(P, { x: B.x, y: iy, size: 12, c: 'quiet', h: 'From the app, at 1:1' });
  s += hr(P, B.x, ry, rw, hair) + t(P, { x: B.x, base: ry + 29, h: n }) + t(P, { f: 'm', x: B.x + rw * 0.5, base: ry + 28, size: 12, c: 'quiet', h: d });
  s += t(P, { right: B.x + rw, base: ry + 29, st: tab, h: amt }) + hr(P, B.x, ry + 48, rw, hair);
  [['Digits share one width', 16], ['Cents only in columns', 34]].forEach(([say, dy]) => {
    s += hr(P, B.x + rw + 8, ry + dy, 32, hair) + t(P, { f: 'm', x: B.x + rw + 56, y: ry + dy - 8, size: 12, h: say });
  });
  return s;
}, { panel: false });

// ================================================================ Q3 (5 Dec): the token sheet and the annotated invoice list
// summary, Token sheet: every colour, type, space and radius token on one page. Hairline rows on one 44 px grid (40 on A4), no panels.
const summaryNew = page((P, B, a4, ctx, theme) => {
  const K = tk(theme), hair = LINE(P), cols = theme.colours, U = theme.uiType, SP = [8, 16, 24, 32, 48], RD = [['chip', 8], ['card', 12], ['panel', 26], ['pill', 999]]; let s = '';
  const sentence = 'Colour, type, space and radius, named as the app names them. Copy from here.';
  s += t(P, { f: 'd', x: B.x, y: 96, size: 48, line: 56, h: 'Every token, one sheet.' });
  const lab = (x, y, h) => t(P, { x, y, size: 12, c: 'quiet', h });
  // a swatch is bordered when it would vanish into the Paper ground
  const sw = (x, y, hex) => rect(P, { x, y, w: 20, h: 20, bg: hex, bd: edge(hex, C.paper), r: 6 });
  const colourRows = [...cols.map((c) => [c.name, c.role, c.hex]), ['Marker', 'One highlight, behind words', theme.marker], ['Hairline', 'Rules and borders', theme.roles.light.border]];
  const faceRows = theme.faceInfo.map((f) => [f.family, f.role, f.weights.replace(/, /g, '  ')]);
  const mono = (f) => f.includes('Mono');
  const tot = cols.reduce((n, c) => n + c.share, 0);
  const share = (x, y, w) => {
    let s2 = lab(x, y, 'Share of use'), px = 0;
    cols.forEach((c, i) => {
      const wd = i === cols.length - 1 ? w - px : Math.round((w * c.share) / tot);
      s2 += rect(P, { x: x + px, y: y + 24, w: wd, h: 24, bg: c.hex, bd: edge(c.hex, C.paper) }) + t(P, { f: 'm', x: x + px, y: y + 56, size: 12, c: 'quiet', h: String(c.share) });
      px += wd;
    });
    return s2;
  };
  if (!a4) {
    const pit = 44, cx = [B.x, B.x + 324, B.x + 648], cw = [292, 292, 236], y0 = 200;
    s += body(P, { x: B.x + B.w - 340, y: 100, w: 340, c: 'quiet', h: sentence });
    s += lab(cx[0], 176, 'Colour') + lab(cx[1], 176, 'Type') + lab(cx[2], 176, 'Space, 8 px steps');
    colourRows.forEach(([n, role, hex], i) => {
      const y = y0 + i * pit;
      s += hr(P, cx[0], y, cw[0], hair) + sw(cx[0], y + 12, hex) + t(P, { x: cx[0] + 32, y: y + 4, size: 16, h: n }) + t(P, { x: cx[0] + 32, y: y + 26, size: 12, c: 'quiet', h: role });
      s += t(P, { f: 'm', right: cx[0] + cw[0], y: y + 8, size: 12, c: 'quiet', h: hex.toUpperCase() });
    });
    s += hr(P, cx[0], y0 + colourRows.length * pit, cw[0], hair);
    s += share(cx[0], y0 + colourRows.length * pit + 20, cw[0]);
    U.forEach((u, i) => {
      const y = y0 + i * pit;
      s += hr(P, cx[1], y, cw[1], hair) + t(P, { x: cx[1], y: y + 4, size: 16, wt: 500, h: u.name }) + t(P, { f: 'm', right: cx[1] + cw[1], y: y + 8, size: 12, h: `${u.size} / ${u.line} / ${u.weight}` });
      s += t(P, { x: cx[1], y: y + 26, w: cw[1], size: 12, c: 'quiet', h: u.use });
    });
    const fy = y0 + U.length * pit;
    s += hr(P, cx[1], fy, cw[1], hair) + lab(cx[1], fy + 14, 'Faces');
    faceRows.forEach(([n, role, wts], i) => {
      const y = fy + 44 + i * pit;
      s += hr(P, cx[1], y, cw[1], hair) + t(P, { f: mono(n) ? 'm' : 'b', x: cx[1], y: y + 4, size: 16, wt: 500, h: n }) + t(P, { f: 'm', right: cx[1] + cw[1], y: y + 8, size: 12, h: wts }) + t(P, { x: cx[1], y: y + 26, size: 12, c: 'quiet', h: role });
    });
    SP.forEach((n, i) => { const y = y0 + i * pit; s += hr(P, cx[2], y, cw[2], hair) + t(P, { f: 'm', x: cx[2], y: y + 14, size: 12, h: String(n) }) + rect(P, { x: cx[2] + 40, y: y + 16, w: n, h: 12, bg: K.ink }); });
    const ry = y0 + SP.length * pit;
    s += hr(P, cx[2], ry, cw[2], hair) + lab(cx[2], ry + 14, 'Radius');
    RD.forEach(([k, n], i) => {
      const y = ry + 44 + i * pit;
      s += hr(P, cx[2], y, cw[2], hair) + rect(P, { x: cx[2], y: y + 2, w: 40, h: 40, bd: K.ink, st: `border-radius:${Math.min(n, 40)}px 0 0 0` }) + t(P, { f: 'm', x: cx[2] + 56, y: y + 14, size: 12, h: `${k} ${n}` });
    });
    return s;
  }
  // A4: colour runs full width, the share bar under it; type on the left below, space and radius on the right
  const pit = 40, W = B.w, X = B.x;
  s += body(P, { x: X, y: 176, w: 680, c: 'quiet', h: sentence });
  s += lab(X, 248, 'Colour');
  colourRows.forEach(([n, role, hex], i) => {
    const y = 272 + i * pit;
    s += hr(P, X, y, W, hair) + sw(X, y + 10, hex) + t(P, { x: X + 36, y: y + 8, size: 16, h: n }) + t(P, { x: X + 240, y: y + 12, size: 12, c: 'quiet', h: role });
    s += t(P, { f: 'm', right: X + W, y: y + 12, size: 12, c: 'quiet', h: hex.toUpperCase() });
  });
  s += hr(P, X, 272 + colourRows.length * pit, W, hair);
  s += share(X, 576, W);
  const tw = 440, rx = X + tw + 40, rw = W - tw - 40;
  s += lab(X, 688, 'Type') + lab(rx, 688, 'Space, 8 px steps');
  [...U.map((u) => [u.name, `${u.size} / ${u.line} / ${u.weight}`, u.use, false]), ...faceRows.map(([n, role, wts]) => [n, wts, role, mono(n)])].forEach(([n, v, use, m], i) => {
    const y = 712 + i * pit;
    s += hr(P, X, y, tw, hair) + t(P, { f: m ? 'm' : 'b', x: X, y: y + 8, size: 16, wt: 500, h: n }) + t(P, { f: 'm', x: X + 136, y: y + 12, size: 12, h: v }) + t(P, { right: X + tw, y: y + 12, size: 12, c: 'quiet', h: use });
  });
  s += hr(P, X, 712 + (U.length + faceRows.length) * pit, tw, hair);
  SP.forEach((n, i) => { const y = 712 + i * 32; s += hr(P, rx, y, rw, hair) + t(P, { f: 'm', x: rx, y: y + 8, size: 12, h: String(n) }) + rect(P, { x: rx + 40, y: y + 10, w: n, h: 12, bg: K.ink }); });
  s += lab(rx, 896, 'Radius');
  RD.forEach(([k, n], i) => {
    const y = 920 + i * 32;
    s += hr(P, rx, y, rw, hair) + rect(P, { x: rx, y: y + 3, w: 26, h: 26, bd: K.ink, st: `border-radius:${Math.min(n, 26)}px 0 0 0` }) + t(P, { f: 'm', x: rx + 40, y: y + 8, size: 12, h: `${k} ${n}` });
  });
  return s;
}, { panel: false });

// type-use, The invoice list, annotated: the app's list screen at 1:1 on a white card, every line of type with a hairline callout to its token.
const typeUseNew = page((P, B, a4, ctx, theme) => {
  const K = tk(theme), hair = LINE(P), U = theme.uiType, tok = (n) => U.find((u) => u.name === n), tab = 'font-variant-numeric:tabular-nums';
  const spec = (n) => { const u = tok(n); return `${n} ${u.size} / ${u.line} / ${u.weight}`; };
  const cw = a4 ? 440 : 480, pad = a4 ? 32 : 24, cx = B.x, cy = a4 ? 232 : 176, rows = a4 ? INV8 : [...INV, INV8[3]], rh = 48;
  // vertical plan inside the card (relative to its top)
  const yLab = pad, yTitle = a4 ? 64 : 48, yFig = a4 ? 112 : 96, yHead = a4 ? 200 : 168, yRows = yHead + 24, yPill = yRows + rows.length * rh + 24;
  const ch = yPill + 40 + pad; let s = '';
  s += t(P, { f: 'd', x: B.x, y: 96, size: 48, line: 56, h: 'One list, five tokens.' });
  const sentence = 'The list as the app draws it. Every line of type names its token.';
  s += a4 ? body(P, { x: B.x, y: 176, w: 560, c: 'quiet', h: sentence }) : body(P, { x: B.x + B.w - 340, y: 100, w: 340, c: 'quiet', h: sentence });
  s += pnl(P, cx, cy, cw, ch, { r: 26 });
  const X = cx + pad, W = cw - 2 * pad;
  s += t(P, { x: X, y: cy + yLab, size: 12, wt: 500, c: 'quiet', h: 'This quarter' });
  s += t(P, { f: 'd', x: X, y: cy + yTitle, size: 28, line: 32, h: 'July to September' });
  s += t(P, { f: 'd', x: X, y: cy + yFig, size: 48, line: 48, c: K.pos, h: '$4,180' }) + t(P, { x: X + 184, base: cy + yFig + 36, size: 16, c: 'quiet', h: 'set aside' });
  s += t(P, { x: X, y: cy + yHead, size: 12, wt: 500, c: 'quiet', h: 'Invoices' });
  rows.forEach(([n, d, am], i) => {
    const ry = cy + yRows + i * rh;
    s += hr(P, X, ry, W, hair) + t(P, { x: X, base: ry + 29, size: 16, h: n }) + t(P, { f: 'm', x: X + Math.round(W * 0.5), base: ry + 28, size: 12, c: 'quiet', h: d }) + t(P, { right: X + W, base: ry + 29, size: 16, st: tab, h: am });
  });
  s += hr(P, X, cy + yRows + rows.length * rh, W, hair);
  s += button(P, { x: X, y: cy + yPill, label: 'Lodge BAS', kind: 'primary', w: 128 });
  // callouts: a dot on the card edge at the line's height, a hairline out to the note
  const x0 = cx + cw + (a4 ? 32 : 40), nw = B.x + B.w - x0, bd = tok('Body');
  const notes = [
    [yLab + 8, spec('Label'), 'Heads: This quarter, Invoices'],
    [yTitle + 16, spec('Title'), 'Card heading'],
    [yFig + 24, spec('Display'), 'The one big figure, in Fern'],
    [yRows + 24, spec('Body'), 'Client names'],
    [yRows + rh + 24, spec('Mono'), 'Dates, a value'],
    [yRows + 2 * rh + 24, spec('Body'), 'Amounts, digits one width'],
  ];
  notes.forEach(([dy, name, use]) => {
    const y = cy + dy;
    s += rect(P, { x: cx + cw - 4, y: y - 4, w: 8, h: 8, r: 4, bg: K.ink }) + hr(P, cx + cw + 4, y, x0 - 8 - (cx + cw + 4), K.quiet);
    if (a4) s += t(P, { f: 'm', x: x0, y: y - 16, size: 12, h: name }) + t(P, { x: x0, y, size: 12, c: 'quiet', w: nw, h: use });
    else s += t(P, { f: 'm', x: x0, y: y - 8, size: 12, h: name }) + t(P, { x: x0 + 168, y: y - 8, size: 12, c: 'quiet', w: nw - 168, h: use });
  });
  // the foot note sits on the pill's line
  s += hr(P, x0, cy + yPill, nw, hair) + t(P, { x: x0, y: cy + yPill + 12, w: nw, size: 12, c: 'quiet', h: 'Geist 400, 500 and 600. Geist Mono 400, for values only.' });
  return s;
}, { panel: false });

export const divider = dividerNew;
const overrides = { states, money, summary: summaryNew, 'type-use': typeUseNew, contents: contentsNew, who: whoNew, versions: versionsNew, weights: weightsNew, digital: digitalNew, misuse: misuseNew, contact: contactNew };
export const pages = { contents, who, lines, voice, words, mark, versions, space, misuse, palette, system, tints, wheel, pairs, proportion, faces, weights, scale, 'type-use': typeUse, device, grid, imagery, digital, print, social, summary, contact, ...overrides };
