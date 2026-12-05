// Foundry page layouts: every content page is an app screen (PLAN 2.1 and 4). A rail of the section's pages sits in c 0-2 (x 48 to 332),
// the content sits in white panels in c 3-11 (x 348 to 1232), a pill carries the folio, no head hairline, no foot hairline.
// A4 has no room for a rail: the lockup and breadcrumb sit in a top bar and the panels run the full measure.
import { kit, frame, t, rect, hr, pill, button, logo, logoHtml, logoIn, kv, esc, textOn } from '../../08_v2_book/lib/blocks.js';
import { pages as pageList } from '../../08_v2_book/lib/pagelist.js';
import { contrast, ratioText, oklchText, ramp, verdict, oklch } from '../../08_v2_book/lib/tones.js';
import { C as C0, tk, sharePct, onFill } from './tokens.js';
import { col as sheet, rule, money as moneyOf } from '../../08_v2_book/lib/rules.js';
import { fitDisplay, fitName, faceFor } from '../../08_v2_book/lib/brand/fit.js';
// BL1a2: C is Quarterday's own colour set. A customer's book (theme.source) draws the same pages in its own colours: the sample ink,
// ground, hairline and highlight become the brand's. index.js calls setBrandColours(theme) before every page, divider and hook.
let C = C0;
export function setBrandColours(theme) {
  if (!theme.source) { C = C0; return; }
  const K = tk(theme);
  C = { ...C0, ledger: K.ink, paper: K.paper, line: K.line, marker: K.marker, fern: K.money };
}

// the theme's own titles (theme.pagelist.TITLES, read through pages(theme)); the rail has 244 px, so a few long ones are cut here
const RAIL_NAME = { system: 'Colour tokens', 'type-use': 'The invoice list', imagery: 'Pictures', social: 'Store listing and posts' };
const titleOf = (theme, id) => pageList(theme).TITLES[id] || id;
const railName = (theme, id) => RAIL_NAME[id] || titleOf(theme, id);
const range = (x) => (x.from === x.to ? `${x.from}` : `${x.from} to ${x.to}`);
const dk = (P) => P.T.dark;
const LINE = (P) => (dk(P) ? sheet(P.theme, 'Ledger 600') : C.line);
const pnl = (P, x, y, w, h, o = {}) => rect(P, { x, y, w, h, bg: o.bg || (dk(P) ? P.theme.panels.dark : P.theme.panels.light), bd: o.bd || LINE(P), r: o.r ?? 12, st: o.st, cls: o.cls });
const edge = (hex, ground = '#FFFFFF') => (contrast(hex, ground) < 1.3 ? C.line : null);
const marker = () => ''; // the left-side bar is retired: the lime marker is only ever a highlight behind words
const hl = (P, text, word) => esc(text).replace(esc(word), (m) => `<span data-role="highlight" style="background:${tk(P.theme).marker};color:${tk(P.theme).markerInk};padding:0 4px">${m}</span>`);
// radius names as the book prints them, one name per object: a card that holds a screen is 26, swatches and specimens are 12
const RADIUS = [['chip', 8], ['swatch', 12], ['card', 26], ['pill', 999]];
const RADIUS_NOTE = 'Cards that hold a screen are 26. Swatches and specimens are 12.';
const INV = [['Harlow Joinery', '12 Sep', '$2,400.00'], ['Mende Studio', '03 Sep', '$860.00'], ['Okoro Print', '26 Aug', '$920.00']];

// ---------------------------------------------------------------- the shell: lockup, breadcrumb, rail, folio pill
// Head is 72 high on both sizes. Line 1 is the section, line 2 the page number and title (the one ink-weight text), the strip is four 40 x 4 pills, one per section.
const SEG = 40, GAP = 8;
// fill of segment i (0 to 3) in px: earlier sections full, this one by pages read (opener 0), later empty; front matter all empty, Reference all full
function stripFill(ctx, i) {
  const n = ctx.secN, sec = ctx.sections.find((x) => x.n === n);
  if (n === 0) return 0;
  if (n > 4) return SEG;
  if (i + 1 < n) return SEG;
  if (i + 1 > n || !sec) return 0;
  const pages = sec.ids.filter((id) => !id.startsWith('open-')), k = pages.indexOf(ctx.id) + 1;
  return k > 0 ? Math.round((SEG * k) / pages.length) : 0;
}
// BL1a2: a customer's name can be long ("Northbridge Community Legal Centre"). The head fits it to the room left of the section label:
// one line at 16 or 12 (the kit's two label sizes), else two lines at 12, else three. On A4 the label and title move right of the lockup when it is wider
// than the default, and the title is fitted to the room left of the progress strip. Returns the lockup html, the label column and the fitted title.
function brandHead(P, title, hasNo, sx0, stripX) {
  const th = P.theme, g = P.g, mh = 26, gap = 7, track = (s) => th.type.track(s), room = g.a4 ? 160 : sx0 - 24 - g.margin - mh - gap, name = th.brand.name;
  const fit = (n, sizes) => fitDisplay(th, name, room, sizes, { maxLines: n });
  let r = fit(1, [16, 12]);
  if (r.wrapped) r = fit(2, [12]);
  if (!r.fits) r = fit(3, [12]);
  const lh = r.lines.length > 1 ? 1.08 : 1, fg = P.T.ink;
  const nm = `<span style="font-family:${th.fonts.display};font-weight:${th.type.displayWeight};${th.type.wordmarkStyle ? `font-style:${th.type.wordmarkStyle};` : ''}font-size:${r.size}px;line-height:${lh};letter-spacing:${track(r.size)}em;color:${fg};white-space:nowrap">${r.lines.map(esc).join('<br>')}</span>`;
  const lock = `<div class="a lg" style="left:${g.margin}px;top:${g.a4 ? 24 : 23}px"><span style="display:inline-flex;align-items:center;gap:${gap}px">${th.hooks.mark(mh, fg, fg, 'hd')}${nm}</span></div>`;
  const sx = Math.max(sx0, Math.ceil(g.margin + mh + gap + r.width) + 24), tx = hasNo ? sx + 36 : sx, tw = stripX - 16 - tx;
  const tf = fitName(title, faceFor(th, 'body', 500), tw, [16, 12], { maxLines: 2 });
  return { lock, sx, tx, title: tf };
}
function head(P, ctx) {
  const g = P.g, a4 = g.a4, x0 = g.right - (4 * SEG + 3 * GAP), open = ctx.id.startsWith('open-'); let s = '', sx = a4 ? 200 : 348;
  const no = ctx.free ? String(ctx.folio) : open ? `${ctx.secN}.0` : ctx.secNo, title = open ? 'Contents' : ctx.title;
  let tx = no ? sx + 36 : sx, tf = null;
  if (P.theme.source) { const b = brandHead(P, title, !!no, sx, x0); s += b.lock; sx = b.sx; tx = b.tx; tf = b.title; }
  else s += logo(P, 'lockup', { x: g.margin, y: a4 ? 24 : 23, h: 26, fg: P.T.ink });
  s += t(P, { x: sx, y: 16, size: 12, c: 'quiet', h: ctx.free ? 'Free edition' : ctx.secName || 'Front' });
  if (no) s += t(P, { f: 'm', x: sx, y: 36, size: 12, c: 'quiet', h: no });
  if (tf && tf.wrapped) s += t(P, { x: tx, y: 26, size: tf.size, line: 16, wt: 500, html: tf.lines.map(esc).join('<br>') });
  else s += t(P, { x: tx, y: 32, size: tf ? tf.size : 16, wt: 500, h: title });
  if (ctx.free) {
    // seven steps for seven pages: the page you are on and every page before it are filled
    const fs = 22, fg = 5, fx0 = g.right - (7 * fs + 6 * fg);
    for (let i = 0; i < 7; i++) {
      const x = fx0 + i * (fs + fg);
      s += rect(P, { x, y: 24, w: fs, h: 4, r: 999, bg: LINE(P) });
      if (i < ctx.folio) s += rect(P, { x, y: 24, w: fs, h: 4, r: 999, bg: P.T.ink });
      s += t(P, { f: 'm', x, y: 32, size: 12, c: ctx.folio === i + 1 ? 'ink' : 'quiet', h: String(i + 1) });
    }
    return s;
  }
  for (let i = 0; i < 4; i++) {
    const x = x0 + i * (SEG + GAP), fill = stripFill(ctx, i);
    s += rect(P, { x, y: 24, w: SEG, h: 4, r: 999, bg: LINE(P) });
    if (fill) s += rect(P, { x, y: 24, w: fill, h: 4, r: 999, bg: P.T.ink });
    s += t(P, { f: 'm', x, y: 32, size: 12, c: ctx.secN === i + 1 ? 'ink' : 'quiet', h: String(i + 1) });
  }
  return s;
}
function chrome(P, ctx, o, theme) {
  const g = P.g, a4 = g.a4;
  let s = head(P, ctx);
  s += t(P, { x: g.margin, base: a4 ? 1100 : 700, size: 12, c: 'quiet', h: `${theme.brand.name} Visual guidelines` });
  s += pill(P, { x: g.right - 68, y: a4 ? 1088 : 684, w: 68, h: 24, label: `${ctx.folio} / ${ctx.total}` });
  s += credit(P, ctx);
  return s;
}
// the Free edition's credit: Label 12/16 in the quiet ink on the foot line, centred between the title and the folio pill (the cover passes its own right edge)
export function credit(P, ctx, right) {
  if (!ctx.free) return '';
  const g = P.g, base = g.a4 ? 1100 : 700;
  return right != null
    ? t(P, { right, base, size: 12, c: 'quiet', h: 'Made with UI L4B' })
    : t(P, { x: g.w / 2 - 100, w: 200, ta: 'center', base, size: 12, c: 'quiet', h: 'Made with UI L4B' });
}
function app(theme, size, ctx, build, o = {}) {
  const P = kit(theme, size, ctx, o.dark ? theme.darkGround : theme.ground), g = P.g, a4 = g.a4;
  const B = a4 ? { x: 40, y: 96, w: 714, h: 952 } : { x: 48, y: 96, w: 1184, h: 552 };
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

const toastW = (text) => Math.round(text.length * 8.1) + 48; // a toast hugs its one line: 24 each side, Geist 500 at 16 px runs about 8.1 px a character
const voice = page((P, B, a4, ctx, theme) => {
  const V = theme.brand.voice, g = P.g, K = tk(theme); let s = '';
  const cw = a4 ? B.w : g.span(6), ch = a4 ? 150 : Math.floor((B.h - 3 * 16) / 4); // 16:9: four cards and three gaps end on the right panel's foot
  // each rule card carries its own example as a toast, drawn as p19 draws it: Ledger, radius 26, Paper text 16/24/500, no ring, one line
  V.forEach((v, i) => {
    const y = B.y + i * (ch + 16);
    s += pnl(P, B.x, y, cw, ch);
    s += t(P, { x: B.x + 24, y: y + 20, size: 12, c: 'quiet', h: v.t });
    s += t(P, { f: 'm', right: B.x + cw - 24, base: y + 32, size: 12, c: 'quiet', h: String(i + 1).padStart(2, '0') });
    const ty = y + (a4 ? 56 : 44), th = 64, tw = Math.min(cw - 48, toastW(v.ex));
    s += rect(P, { x: B.x + 24, y: ty, w: tw, h: th, r: 26, bg: K.ink });
    s += t(P, { x: B.x + 48, y: ty + 20, size: 16, line: 24, wt: 500, c: K.paper, h: v.ex });
  });
  const rows = [['Placement', 'Top right, 16 in'], ['Length', 'One line'], ['Lasts', '4 seconds'], ['Action or error', 'Stays until dismissed'], ['Voice', 'Say what we did'], ['Type', 'Strong 16 / 24 / 600']];
  if (a4) {
    const ry = B.y + 4 * (ch + 16);
    s += pnl(P, B.x, ry, B.w, 264) + t(P, { x: B.x + 24, y: ry + 20, size: 12, c: 'quiet', h: 'The toast' });
    return s + kv(P, { x: B.x + 24, y: ry + 48, w: B.w - 48, rows });
  }
  // 16:9, right column (584): the spec table sits on Paper, and under it the app screen with one toast pinned top right, 16 in
  const rx = B.x + g.span(6) + 16, rw = g.span(6), K2 = tk(theme), ay = B.y + 232, ah = B.h - 232, tw = toastW(theme.brand.toasts[1].m);
  s += t(P, { x: rx, y: B.y, size: 12, c: 'quiet', h: 'The toast' }) + kv(P, { x: rx, y: B.y + 24, w: rw, rows });
  s += pnl(P, rx, ay, rw, ah, { r: 26, bg: '#FFFFFF' });
  s += t(P, { x: rx + 24, y: ay + 24, size: 12, c: 'quiet', h: 'This quarter' }) + t(P, { f: 'd', x: rx + 24, y: ay + 48, size: 48, line: 48, c: K2.pos, st: 'font-variant-numeric:tabular-nums', h: '$4,180' });
  INV.forEach(([n, , a], i) => {
    const ly = ay + 136 + i * 48;
    s += hr(P, rx + 24, ly, rw - 48, C.line) + t(P, { x: rx + 24, y: ly + 12, h: n }) + t(P, { right: rx + rw - 24, y: ly + 12, st: 'font-variant-numeric:tabular-nums', h: a });
  });
  s += hr(P, rx + 24, ay + 136 + 3 * 48, rw - 48, C.line);
  const tx = rx + rw - 16 - tw;
  s += rect(P, { x: tx, y: ay + 16, w: tw, h: 64, r: 26, bg: K.ink }) + t(P, { x: tx + 24, y: ay + 36, size: 16, line: 24, wt: 500, c: K.paper, h: theme.brand.toasts[1].m });
  return s;
}, { panel: false });

const words = page((P, B, a4, ctx, theme) => {
  // both sizes carry a seventh row, the quarter as the trader's calendar names it; on 16:9 the Because column is wide enough that no row wraps
  const quarter = { write: 'The September quarter, July to September', not: 'Q1 FY27', why: 'The trader\'s calendar, not the tax office\'s.' };
  const W_ = [...theme.brand.words.slice(0, 6), quarter], X = B.x + 32, W = B.w - 64, cw = a4 ? 200 : 260, pitch = a4 ? 225 : 280, rh = a4 ? 100 : Math.floor((B.h - 84) / W_.length); let s = '';
  // A4: the card is sized to its rows, and the last pair is shown in its real setting below it (the toast, as written and as not written)
  if (a4) {
    const K = tk(theme), cardH = 56 + W_.length * rh + 28, ty = B.y + cardH + 24, tw = Math.floor((B.w - 24) / 2), bad = theme.brand.words[theme.brand.words.length - 1].not; // the $312 pair stays the A4 "In the app" example
    s += pnl(P, B.x, B.y, B.w, cardH, { r: 26 }) + t(P, { x: B.x, y: ty, size: 12, c: 'quiet', h: 'In the app' });
    s += rect(P, { x: B.x, y: ty + 24, w: tw, h: 64, r: 26, bg: K.ink, cls: 'ring' }) + t(P, { x: B.x + 24, y: ty + 24 + 20, size: 16, wt: 500, c: K.paper, h: theme.brand.toasts[0].m });
    s += rect(P, { x: B.x + tw + 24, y: ty + 24, w: tw, h: 64, r: 26, bg: '#FFFFFF', bd: K.line }) + t(P, { x: B.x + tw + 48, y: ty + 24 + 20, size: 16, wt: 500, c: 'quiet', h: bad });
    s += t(P, { x: B.x, y: ty + 96, size: 12, c: 'quiet', h: 'Write this' }) + t(P, { x: B.x + tw + 24, y: ty + 96, size: 12, c: 'quiet', h: 'Not this' });
  }
  ['Write', 'Not', 'Because'].forEach((h, j) => { s += t(P, { x: X + (a4 ? j * pitch : [0, 360, 620][j]), y: B.y + 28, size: 12, c: 'quiet', h }); });
  W_.forEach((r, i) => {
    const y = B.y + 56 + i * rh;
    s += hr(P, X, y, W, C.line);
    [r.write, r.not, r.why].forEach((txt, j) => { s += body(P, { x: X + (a4 ? j * pitch : [0, 360, 620][j]), y: y + 16, w: a4 ? cw : [340, 240, 480][j], wt: j === 0 ? 500 : 400, c: j === 1 ? 'quiet' : 'ink', h: txt }); });
  });
  if (a4) s += hr(P, X, B.y + 56 + W_.length * rh, W, C.line);
  return s;
}, { panelA4: false });

// ---------------------------------------------------------------- 2 Logo
const mark = page((P, B, a4, ctx, theme) => {
  const M = theme.markGrid, H = 384, X = B.x + 32, W = B.w - 64; let s = '';
  const mx = a4 ? X : B.x + B.w - 32 - H, my = a4 ? B.y + 64 : B.y + 84, tx = X, ty = a4 ? my + H + 64 : B.y + 32;
  // The circle (radius 28 plus half the 1.75 stroke, in a 64-unit box) is scaled so its outer edge lands on the grid's outer lines, not 20 px inside them
  const k = 64 / 57.75, Hs = H * k, off = (Hs - H) / 2, cx = mx + H / 2, gap = Math.round((2.25 / 57.75) * H);
  for (let i = 0; i <= M.n; i++) { const p = (H / M.n) * i; s += rect(P, { x: mx, y: my + p, w: H, h: 1, bg: C.line }) + rect(P, { x: mx + p, y: my, w: 1, h: H, bg: C.line }); }
  s += logo(P, 'symbol', { x: mx - off, y: my - off, h: Hs, fg: C.ledger });
  // the gap between the quarters, measured: the clear width between the outlines (2.25 of 64 units), drawn as a dimension above the circle
  s += rect(P, { x: cx - gap / 2 - 1, y: my - 18, w: 1, h: 18, bg: C.ledger }) + rect(P, { x: cx + gap / 2, y: my - 18, w: 1, h: 18, bg: C.ledger }) + rect(P, { x: cx - gap / 2, y: my - 10, w: gap, h: 1, bg: C.ledger });
  s += t(P, { f: 'm', x: cx - 80, w: 160, ta: 'center', y: my - 40, size: 12, c: 'ink', h: `Gap ${(M.n * 2.25 / 57.75).toFixed(2)} unit, ${gap} px` });
  s += t(P, { x: tx, y: ty, w: a4 ? W : 584, size: 24, line: 32, h: theme.brand.markNote });
  const mrh = 48, ky = a4 ? ty + 128 : my + H - 5 * mrh; // wide: the last row sits on the grid's bottom edge
  s += kv(P, { x: tx, y: ky, w: a4 ? W : 584, rh: mrh, rows: [['Grid', `${M.n} x ${M.n}`], ['Unit', `${H / M.n} px at ${H} px`], ['Stroke', '1.75 of 64 units'], ['Smallest size', '16 px, 5 mm'], ['On Ledger', 'Paper outline, Lime or Paper fill']] });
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
  // x is a quarter of the symbol's height: 20 px on the 80 px symbol (24 on the 96 px one). Every outline is a real 1 px border, never a shadow.
  const X = B.x + 32, W = B.w - 64, hh = a4 ? 96 : 80, xx = hh / 4, y1 = B.y + 32, LN = LINE(P); let s = '';
  const sq = (pos, n) => `<div class="a" style="${pos};width:${n}px;height:${n}px;background:${P.T.wash};display:flex;align-items:center;justify-content:center;font:12px ${theme.fonts.mono};color:${P.T.quiet}">x</div>`;
  const box = (x, y, inner, n, iw, ih) => `<div class="a" style="left:${x}px;top:${y}px;box-sizing:content-box;padding:${n}px;border:1px solid ${LN}">${sq('left:0;top:0', n)}${sq('right:0;top:0', n)}${sq('left:0;bottom:0', n)}${sq('right:0;bottom:0', n)}<div style="box-sizing:content-box;width:${iw}px;height:${ih}px;border:1px solid ${LN};display:flex;align-items:center">${inner}</div></div>`;
  s += box(X, y1, logoHtml(P, 'lockup', { h: hh, fg: C.ledger, id: 'sp' }), xx, hh * 5, hh);
  const cy = y1 + hh + 2 * xx + 4 + 16;
  s += body(P, { x: X, y: cy, w: a4 ? W : 480, h: theme.brand.spaceRule });
  const tx = a4 ? X : B.x + B.w - 32 - 260, tw = a4 ? W : 260, ty = a4 ? cy + 96 : y1;
  s += t(P, { x: tx, y: ty, size: 12, c: 'quiet', h: 'Minimum sizes, true size' });
  const rows = [['Symbol, screen', '16 px'], ['Symbol, print', '5 mm'], ['Lockup, screen', '24 px tall'], ['Lockup, print', '8 mm tall']];
  s += kv(P, { x: tx, y: ty + 24, w: tw, rows });
  const sy = a4 ? ty + 24 + 4 * 32 + 56 : B.y + 328, sh = a4 ? 136 : 104, q = sh / 4;
  s += hr(P, X, sy - 24, W, C.line);
  s += box(X, sy, logoHtml(P, 'symbol', { h: sh, fg: C.ledger, id: 'sps' }), q, sh, sh);
  s += body(P, { x: X + sh + 2 * q + 4 + 32, y: sy, w: a4 ? W - sh - 2 * q - 36 : 340, h: theme.brand.spaceSymbol });
  const my = a4 ? sy + sh + 2 * q + 4 + 40 : B.y + B.h - 96 - 32 + 0;
  s += t(P, { x: tx, y: a4 ? my : sy, size: 12, c: 'quiet', h: 'True size' });
  const by = (a4 ? my : sy) + 32;
  s += logo(P, 'symbol', { x: tx, y: by, h: 16, fg: C.ledger, id: 's16' }) + logo(P, 'symbol', { x: tx + 48, y: by, h: 24, fg: C.ledger, id: 's24' }) + logo(P, 'lockup', { x: tx + 104, y: by, h: 24, fg: C.ledger, id: 'l24' });
  [[0, '16 px'], [48, '24 px'], [104, 'Lockup, 24 px tall']].forEach(([dx, lb]) => { s += t(P, { f: 'm', x: tx + dx, y: by + 36, size: 12, c: 'quiet', h: lb }); });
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
  const tokenOf = (c) => `--${c.token || c.name.toLowerCase()}`;
  // a swatch is a specimen, not a use: Lime's card is wrapped so the share bar carries the page's one Lime
  // the swatch runs to the card's edge, so its two outer corners are the card's own 12 (11 inside the hairline) and the card reads as 12, not as a rounder frame around a smaller chip
  const swatch = (c, o) => { const r = rect(P, { ...o, bg: c.hex, bd: edge(c.hex), st: `border-radius:${a4 ? '11px 0 0 11px' : '11px 11px 0 0'}` }); return c.hex.toLowerCase() === theme.marker.toLowerCase() ? `<div data-rule-demo="swatch">${r}</div>` : r; };
  if (!a4) {
    // six equal cards divide the 1184: (1184 - 5 x 16) / 6 = 184
    const cw = (B.w - (cs.length - 1) * 16) / cs.length;
    cs.forEach((c, i) => {
      const x = B.x + i * (cw + 16), y = 96;
      s += pnl(P, x, y, cw, 360, { r: 12 });
      s += swatch(c, { x: x + 1, y: y + 1, w: cw - 2, h: 175 });
      s += t(P, { x: x + 16, y: y + 188, size: 16, wt: 500, h: c.name });
      s += t(P, { x: x + 16, y: y + 212, w: cw - 32, size: 12, c: 'quiet', html: rule(theme, `job.${c.name}`) });
      s += t(P, { f: 'm', x: x + 16, y: y + 280, size: 12, h: tokenOf(c) });
      s += t(P, { f: 'm', x: x + 16, y: y + 300, size: 12, h: c.hex.toUpperCase() });
      s += t(P, { f: 'm', x: x + 16, y: y + 320, size: 12, c: 'quiet', h: hueChroma(c.hex) });
    });
  } else {
    cs.forEach((c, i) => {
      const y = 96 + i * 128;
      s += pnl(P, B.x, y, B.w, 116, { r: 12 });
      s += swatch(c, { x: B.x + 1, y: y + 1, w: 207, h: 114 });
      s += t(P, { x: B.x + 232, y: y + 10, size: 16, wt: 500, h: c.name });
      s += t(P, { x: B.x + 232, y: y + 32, size: 12, c: 'quiet', html: rule(theme, `job.${c.name}`) });
      s += t(P, { f: 'm', x: B.x + 232, y: y + 56, size: 12, h: tokenOf(c) });
      s += t(P, { f: 'm', x: B.x + 232, y: y + 74, size: 12, h: c.hex.toUpperCase() });
      s += t(P, { f: 'm', x: B.x + 232, y: y + 92, size: 12, c: 'quiet', h: hueChroma(c.hex) });
    });
  }
  const sy = a4 ? 920 : 472, sh = a4 ? 128 : 176, X = B.x + 32, W = B.w - 64;
  s += pnl(P, B.x, sy, B.w, sh);
  const sliver = cs.find((c) => sharePct(c.share, tot) === '<1%') || [...cs].sort((a, b) => a.share - b.share)[0]; // a project's palette may have no sub-1% colour, so the smallest share stands in. Lime: too thin to hold a label, so its share and its note ride the heading row
  s += t(P, { x: X, y: sy + (a4 ? 14 : 20), size: 12, c: 'quiet', h: 'Share of use' });
  // the Free edition has no section openers, so its note is the sheet's own sentence; the full book names the opener exception
  s += t(P, ctx.free ? { right: X + W, y: sy + (a4 ? 14 : 20), size: 12, c: 'quiet', html: `${esc(sliver.name)} ${esc(sharePct(sliver.share, tot))}. ${rule(theme, 'highlight')}` } : { right: X + W, y: sy + (a4 ? 14 : 20), size: 12, c: 'quiet', h: `${sliver.name} ${sharePct(sliver.share, tot)}: at most one highlight a page, openers excepted` });
  let bx = X; const rowEnd = [0, 0]; // right end of the last name on each label row; a name that would touch the last one drops to row 2
  [...cs].sort((a, b) => b.share - a.share).forEach((c, i, arr) => {
    const last = i === arr.length - 1, w = last ? X + W - bx : Math.round((c.share / tot) * W), pct = sharePct(c.share, tot), thin = w < 16;
    // the share sits inside its segment, like a stacked bar in the app's own report; the name sits under it
    const by = sy + (a4 ? 36 : 52), bh = a4 ? 36 : 64, nw = c.name.length * 6.8, row = bx < rowEnd[0] + 8 && bx >= rowEnd[1] + 8 ? 1 : 0; rowEnd[row] = bx + nw;
    s += rect(P, { x: bx, y: by, w, h: bh, bg: c.hex, bd: edge(c.hex), r: i === 0 ? 8 : 0, st: 'border-radius:0' + (i === 0 ? ';border-top-left-radius:8px;border-bottom-left-radius:8px' : last ? ';border-top-right-radius:8px;border-bottom-right-radius:8px' : '') });
    if (!thin) {
      s += t(P, { f: 'm', x: bx + (w < 48 ? 8 : 12), base: by + bh / 2 + 4, size: 12, c: textOn(c.hex, theme.inkDark, theme.inkLight), h: pct });
      s += t(P, { x: bx, y: by + bh + 10 + row * 16, size: 12, h: c.name });
    }
    bx += w;
  });
  return s;
}, { panel: false });

const system = page((P, B, a4, ctx, theme) => {
  const R = theme.roles, FROM = theme.rules.roles, pans = [['Light', R.light, theme.panels.light, FROM.light], ['Dark', R.dark, theme.panels.dark, FROM.dark]];
  const rows = [['surface', 'Surface', 'surface'], ['raised', 'Raised', 'raised'], ['sunken', 'Sunken', 'sunken'], ['text', 'Text', 'text'], ['textSoft', 'Text soft', 'text-soft'], ['quiet', 'Quiet', 'quiet'], ['border', 'Border', 'border'], ['focus', 'Focus', 'focus'], ['action', 'Action', 'action'], ['actionLabel', 'Action label', 'action-label'], ['success', 'Success', 'success'], ['warning', 'Warning', 'warning'], ['danger', 'Danger', 'danger']];
  const against = { text: 'surface', textSoft: 'surface', quiet: 'surface', success: 'surface', warning: 'surface', danger: 'surface', actionLabel: 'action' };
  let s = '';
  pans.forEach(([name, roles, bg, from], i) => {
    const flat = i === 0, pw = a4 ? B.w : 584, px = a4 ? B.x : B.x + i * (584 + 16), ph = a4 ? 464 : 552, py = a4 ? 96 + i * (ph + 24) : 96, pad = flat ? 0 : 24, rh = a4 ? 28 : 36, rx = px + pw - pad - (a4 ? 80 : 88);
    // every grey here is a step of the scales: quiet and hairline are Paper 700 and Paper 300 on light, Paper 400 and Ledger 600 on dark
    const Tn = textOn(bg, theme.inkDark, theme.inkLight), quiet = Tn === theme.inkDark ? sheet(theme, 'Paper 700') : sheet(theme, 'Paper 400'), hair = Tn === theme.inkDark ? sheet(theme, 'Paper 300') : sheet(theme, 'Ledger 600');
    const fromX = px + pad + (a4 ? 300 : 236);
    if (!flat) s += rect(P, { x: px, y: py, w: pw, h: ph, bg, bd: edge(bg, P.ground) || sheet(theme, 'Ledger 600'), r: 26 }); // the light table sits on Paper, only the dark one is a panel
    s += t(P, { x: px + pad, y: py + 24, size: 12, c: quiet, h: `${name} theme` });
    s += t(P, { x: fromX, y: py + 24, size: 12, c: quiet, h: 'From' });
    s += t(P, { right: rx, y: py + 24, size: 12, c: quiet, h: 'Contrast' }) + t(P, { right: px + pw - pad, y: py + 24, size: 12, c: quiet, h: 'Value' });
    rows.forEach(([k, label, token], j) => {
      const y = py + 56 + j * rh, hex = roles[k], mid = y + rh / 2 + 5;
      s += hr(P, px + pad, y, pw - 2 * pad, hair);
      s += rect(P, { x: px + pad, y: y + (rh - 16) / 2, w: 16, h: 16, bg: hex, r: 4, bd: hair });
      if (a4) {
        s += t(P, { x: px + pad + 28, base: mid, size: 12, c: Tn, h: label });
        s += t(P, { f: 'm', x: px + pad + 160, base: mid, size: 12, c: quiet, h: `--${token}` });
      } else { // 434 wide has no room for four columns on one line: the token sits under its name
        s += t(P, { x: px + pad + 28, base: y + 14, size: 12, c: Tn, h: label });
        s += t(P, { f: 'm', x: px + pad + 28, base: y + 30, size: 12, c: quiet, h: `--${token}` });
      }
      s += t(P, { f: 'm', x: fromX, base: mid, size: 12, c: quiet, h: from[k] });
      if (against[k]) s += t(P, { f: 'm', right: rx, base: mid, size: 12, c: quiet, h: ratioText(hex, roles[against[k]]) });
      s += t(P, { f: 'm', right: px + pw - pad, base: mid, size: 12, c: Tn, h: hex.toUpperCase() });
    });
  });
  return s;
}, { panel: false });

const tints = page((P, B, a4, ctx, theme) => {
  // Draws only the sheet's own steps (rules.colours with an `of`), hex inside each swatch, token names packed under the steps that use them.
  const RS = theme.rules, base = RS.colours.filter((c) => c.of == null), of = (n) => RS.colours.filter((c) => c.of === n);
  const scales = base.filter((c) => of(c.name).length), flat = base.filter((c) => !of(c.name).length && theme.colours.some((x) => x.name === c.name && x.token));
  const TOK = { textSoft: 'text-soft', actionLabel: 'action-label' }, toks = {};
  // every role token carries its theme: L (light) or D (dark), because most tokens are a different step in each theme
  const seen = {};
  ['light', 'dark'].forEach((m) => Object.entries(RS.roles[m]).forEach(([k, step]) => { const n = `--${TOK[k] || k} ${m === 'light' ? 'L' : 'D'}`; seen[step] = seen[step] || []; if (!seen[step].includes(n)) seen[step].push(n); }));
  Object.entries(seen).forEach(([step, ns]) => { toks[step] = ns; });
  theme.colours.filter((c) => c.token).forEach((c) => { toks[c.name] = [`--${c.token}`]; });
  // wide: ten steps in one row under a header of step numbers. A4: five a row, the step number inside the swatch (the pitch is too short for ten)
  const lab = a4 ? 72 : 56, X = B.x + (a4 ? 24 : 20), per = a4 ? 5 : 10, gx = X + lab, pitch = (B.w - (a4 ? 48 : 40) - lab) / per, cw = pitch - (a4 ? 8 : 6), sh = 32;
  let s = '', y = B.y + (a4 ? 24 : 44);
  if (!a4) of(scales[0].name).forEach((c, i) => { s += t(P, { f: 'm', x: gx + i * pitch, y: B.y + 16, size: 12, c: 'quiet', h: c.name.split(' ').pop() }); });
  const swatch = (c, x, yy, num) => {
    const tc = textOn(c.hex, theme.inkDark, theme.inkLight);
    let r = rect(P, { x, y: yy, w: cw, h: sh, bg: c.hex, bd: edge(c.hex), r: 8 });
    if (num) r += t(P, { f: 'm', x: x + 10, y: yy + 8, size: 12, c: tc, h: num }) + t(P, { f: 'm', right: x + cw - 10, y: yy + 8, size: 12, c: tc, h: c.hex.toUpperCase() });
    else r += t(P, { f: 'm', x: a4 ? x + 10 : x, w: a4 ? undefined : cw, ta: a4 ? undefined : 'center', y: yy + 8, size: 12, c: tc, h: c.hex.toUpperCase() });
    return r;
  };
  const block = (name, steps, numbers) => {
    let h0 = 0;
    for (let k = 0; k < steps.length; k += per) {
      const ch = steps.slice(k, k + per), n = Math.max(0, ...ch.map((c) => (toks[c.name] || []).length)), yy = y + h0;
      if (k === 0) s += t(P, { x: X, y: yy + 8, size: 12, wt: 500, h: name });
      ch.forEach((c, i) => {
        const x = gx + i * pitch;
        s += swatch(c, x, yy, numbers && a4 ? c.name.split(' ').pop() : null);
        (toks[c.name] || []).forEach((tn, j) => { s += t(P, a4 ? { f: 'm', x, y: yy + sh + 6 + j * 16, size: 12, c: 'quiet', h: tn } : { f: 'm', x: x + cw / 2 - 60, w: 120, ta: 'center', y: yy + sh + 6 + j * 16, size: 12, c: 'quiet', h: tn }); }); // wide: centred under the swatch, so two long names side by side keep clear of each other
      });
      h0 += sh + (n ? 6 + 16 * n : 0) + 10;
    }
    return h0;
  };
  scales.forEach((c) => { y += block(c.name, of(c.name), true) + (a4 ? 14 : 0); });
  // Lime has no scale: one swatch, and the note sits beside it in the empty row
  flat.forEach((c) => { const y0 = y; y += block(c.name, [c], false); s += t(P, { x: gx + pitch + 8, y: y0 + 8, w: B.x + B.w - (a4 ? 24 : 20) - (gx + pitch + 8), size: 12, c: 'quiet', h: `${theme.brand.tintNote} L is the light theme, D the dark theme.` }); });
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
  const cs = theme.colours, n = cs.length, X = B.x + 32, W = B.w - 64, x0 = X + (a4 ? 72 : 80), gap = 8, top = B.y + 72, cw = Math.floor((W - (a4 ? 72 : 80) - (n - 1) * gap) / n);
  const rh = Math.floor((B.h - 72 - 16 - (n - 1) * gap) / n); let s = '';
  const isLime = (c) => c.hex.toLowerCase() === theme.marker.toLowerCase();
  // the reading key sits above the grid, where the eye starts
  s += t(P, { x: X, y: B.y + 20, size: 12, c: 'quiet', h: 'Text colour down, ground across' });
  cs.forEach((c, j) => { s += t(P, { x: x0 + j * (cw + gap), y: B.y + 48, w: cw, size: 12, c: 'quiet', h: c.name }); });
  cs.forEach((fgc, i) => {
    const y = top + i * (rh + gap);
    s += t(P, { x: X, y: y + 8, w: 72, size: 12, c: 'quiet', h: fgc.name });
    cs.forEach((bgc, j) => {
      const x = x0 + j * (cw + gap), same = i === j, r = contrast(fgc.hex, bgc.hex), tn = textOn(bgc.hex, theme.inkDark, theme.inkLight);
      let cell = rect(P, { x, y, w: cw, h: rh, bg: bgc.hex, bd: edge(bgc.hex), r: 8 });
      if (same) cell += t(P, { x: x + 12, y: y + 12, size: 12, c: tn, h: 'Same colour' });
      else {
        cell += t(P, { f: 'd', x: x + 12, y: y + (a4 ? 8 : 4), size: 24, line: 32, ls: 0, c: fgc.hex, h: 'Aa' });
        cell += t(P, { f: 'm', x: x + 12, base: y + rh - 28, size: 12, c: tn, h: ratioText(fgc.hex, bgc.hex) });
        cell += t(P, { x: x + 12, base: y + rh - 12, w: cw - 16, size: 12, c: tn, h: verdict(r) });
      }
      // a pair is a specimen, not a use of the colour: the Lime row and column are wrapped so the highlight count stays at the page's own
      s += isLime(fgc) || isLime(bgc) ? `<div data-rule-demo="pair">${cell}</div>` : cell;
    });
  });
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
  s += t(P, { f: 'b', x: L, y: ty + 96, size: 24, line: 32, wt: 600, ls: -0.02, c: K.money, h: '$4,180' }) + t(P, { x: L + 96, y: ty + 100, size: 16, c: 'quiet', h: 'set aside' });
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
  // two columns, Geist and Geist Mono side by side, each with its own character set (no pills: both are in use, so a label says nothing)
  const F = theme.faceInfo, X = B.x + 32, W = B.w - 64, gap = a4 ? 24 : 20, cw = (W - gap) / F.length, ns = a4 ? 40 : 56, nl = a4 ? 48 : 64; let s = '';
  const mono = (f) => f.family.includes('Mono'), monoSample = theme.uiType.find((u) => u.f === 'm');
  if (!a4) { // 16:9: two content-height columns of 584 straight on Paper, each ending in its own weights table at 16 px
    const cw2 = (B.w - 16) / 2, ws = [[400, 'Regular'], [500, 'Medium'], [600, 'Strong']];
    F.forEach((f, i) => {
      const x = B.x + i * (cw2 + 16), m = mono(f); let y = 96;
      s += t(P, { f: m ? 'm' : 'd', x, y, w: cw2, size: 56, line: 64, wt: m ? 400 : 500, ls: m ? -0.02 : undefined, h: f.family });
      s += t(P, { x, y: y + 72, w: cw2, size: 12, c: 'quiet', html: `${esc(f.role)}. Weights ${esc(f.weights)}.<br>${esc(f.source)}. ${esc(f.licence)}.` });
      y += 120; s += hr(P, x, y, cw2, C.line);
      s += t(P, { f: m ? 'm' : 'b', x, y: y + 16, w: cw2, size: 16, line: 24, h: m ? monoSample.sample : theme.brand.faceSample });
      y += 64; s += t(P, { x, y, size: 12, c: 'quiet', h: 'Characters' });
      const chars = m ? theme.chars.slice(2) : theme.chars; // Mono carries the figures and signs it sets; the letters are Geist's
      chars.forEach((c, j) => { s += t(P, { f: m ? 'm' : 'b', x, y: y + 24 + j * 36, size: 20, line: 28, ls: m ? 0 : 0.04, h: c }); });
      y += 24 + chars.length * 36 + 16; s += hr(P, x, y, cw2, C.line) + t(P, { x, y: y + 16, size: 12, c: 'quiet', h: m ? 'Sizes, 12 / 16 / 400' : 'Weights, 16 px' });
      // Mono has the one weight, so its table is the three kinds of value it sets; the last lines say when to reach for it
      const rowsW = m ? [[400, 'Hex', '#F5F5F2'], [400, 'Date', '28 Oct'], [400, 'Token', '--surface']] : ws.map(([wt, name]) => [wt, name, 'Lodge by 28 October']);
      rowsW.forEach(([wt, name, sample], j) => { const ry = y + 44 + j * 40; s += t(P, { f: m ? 'm' : 'b', x, y: ry + (m ? 4 : 0), size: m ? 12 : 16, line: m ? 16 : 24, wt, h: sample }) + t(P, { f: 'm', right: x + cw2, y: ry + 6, size: 12, c: 'quiet', h: m ? name : `${name} ${wt}` }); });
      if (m) { const py = y + 44 + rowsW.length * 40 + 8; s += hr(P, x, py, cw2, C.line) + t(P, { x, y: py + 16, w: cw2, size: 12, c: 'quiet', h: 'Geist for words and amounts. Mono for hex, size, token and time.' }); }
    });
    return s;
  }
  if (a4) s += pnl(P, B.x, B.y, B.w, B.h, { r: 26 });
  F.forEach((f, i) => {
    const x = X + i * (cw + gap), m = mono(f); let y = B.y + 24;
    if (i) s += rect(P, { x: x - gap / 2, y: B.y + 24, w: 1, h: B.h - 48, bg: C.line });
    s += t(P, { f: m ? 'm' : 'd', x, y, w: cw, size: ns, line: nl, wt: m ? 400 : 500, ls: m ? -0.02 : undefined, h: f.family });
    y += nl + 8;
    s += t(P, { x, y, w: cw, size: 12, c: 'quiet', html: `${esc(f.role)}. Weights ${esc(f.weights)}.<br>${esc(f.source)}. ${esc(f.licence)}.` });
    y += 48;
    if (a4) { s += t(P, { f: m ? 'm' : 'd', x, y, w: cw, size: 120, line: 144, wt: m ? 400 : 500, ls: -0.02, h: 'Aa' }); y += 168; }
    s += hr(P, x, y, cw, C.line);
    s += t(P, { f: m ? 'm' : 'b', x, y: y + 16, w: cw, size: 16, line: 24, h: m ? monoSample.sample : theme.brand.faceSample });
    y += 16 + 48 + 24;
    s += t(P, { x, y, size: 12, c: 'quiet', h: 'Characters' });
    theme.chars.forEach((c, j) => { s += t(P, { f: m ? 'm' : 'b', x, y: y + 24 + j * (a4 ? 32 : 36), size: a4 ? 16 : 20, line: a4 ? 24 : 28, ls: m ? 0 : 0.04, h: c }); });
    if (a4) { // A4 has the height for the weights: each one set in the same sentence, its name under it
      const wy = y + 24 + theme.chars.length * 32 + 16, ws = m ? [[400, 'Regular']] : theme.weightNames;
      s += hr(P, x, wy, cw, C.line) + t(P, { x, y: wy + 16, size: 12, c: 'quiet', h: 'Weights' });
      ws.forEach(([wt, name], j) => { s += t(P, { f: m ? 'm' : 'b', x, y: wy + 48 + j * 72, w: cw, size: 16, line: 24, wt, h: m ? '$4,180.00   28 Oct' : 'Every quarter, sorted.' }) + t(P, { f: 'm', x, y: wy + 48 + j * 72 + 28, size: 12, c: 'quiet', h: `${name} ${wt}` }); });
    }
  });
  return s;
}, { panel: false });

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
  const U = theme.uiType, X = B.x + 32, W = B.w - 64, pitch = a4 ? 128 : 72; let s = '';
  U.forEach((u, i) => {
    const y = B.y + (a4 ? 16 : 12) + i * pitch;
    if (i) s += hr(P, X, y, W, C.line);
    s += t(P, { f: u.f || 'b', x: X, y: y + (a4 ? 16 : Math.round((pitch - u.line) / 2)), size: u.size, line: u.line, wt: u.weight, ls: u.ls ?? 0, cls: 'ladder', h: u.sample });
    const sx = a4 ? X : X + 596, sy = a4 ? y + 84 : y + 24;
    s += t(P, { f: 'm', x: sx, y: sy, size: 12, h: `${u.name}   ${u.size} / ${u.line} / ${u.weight}` });
    s += t(P, { x: sx, y: sy + 20, w: a4 ? W : 224, size: 12, c: 'quiet', ...(u.use === theme.rules.say.mono ? { html: rule(theme, 'mono') } : { h: u.use }) });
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
  const D = theme.brand.deviceNote; let s = '';
  if (!a4) {
    // 16:9: the 1:1 plate sits in a panel of columns 1 to 7 (it never scales, annotations included); the text takes columns 8 to 12 on Paper
    const tx = B.x + 700, tw = B.w - 700, dy = 96 + 280;
    s += pnl(P, B.x, 96, 684, 504, { r: 26 }) + theme.hooks.device(P, { x: B.x + 32, y: 96 + 32, w: 620, h: 440 });
    s += t(P, { x: tx, y: 96, size: 12, c: 'quiet', h: 'What it is' }) + body(P, { x: tx, y: 120, w: tw, h: D.what });
    s += t(P, { x: tx, y: 96 + 136, size: 12, c: 'quiet', h: 'Where it goes' }) + body(P, { x: tx, y: 96 + 160, w: tw, h: D.where });
    s += t(P, { x: tx, y: dy, size: 12, c: 'quiet', h: 'Do' });
    D.dos.forEach((d, i) => { s += body(P, { x: tx, y: dy + 24 + i * 40, w: tw, ...(d === theme.rules.say.highlight ? { html: rule(theme, 'highlight') } : { h: d }) }); });
    return s;
  }
  s += pnl(P, B.x, B.y, B.w, B.h, { r: 26 });
  const X = B.x + 32, tw = B.w - 64;
  s += t(P, { x: X, y: B.y + 32, size: 12, c: 'quiet', h: 'What it is' }) + body(P, { x: X, y: B.y + 56, w: tw, h: D.what });
  const wy = a4 ? B.y + 168 : B.y + 168;
  s += t(P, { x: X, y: wy, size: 12, c: 'quiet', h: 'Where it goes' }) + body(P, { x: X, y: wy + 24, w: tw, h: D.where });
  const dy = a4 ? wy + 112 : wy + 112;
  s += t(P, { x: X, y: dy, size: 12, c: 'quiet', h: 'Do' });
  D.dos.forEach((d, i) => { s += body(P, { x: X, y: dy + 24 + i * (a4 ? 32 : 56), w: tw, ...(d === theme.rules.say.highlight ? { html: rule(theme, 'highlight') } : { h: d }) }); });
  const ix = a4 ? B.x + 32 : B.x + 332, iy = a4 ? B.y + 424 : B.y + 32, iw = a4 ? B.w - 64 : B.w - 332 - 32, ih = a4 ? 488 : 488;
  s += theme.hooks.device(P, { x: ix, y: iy, w: iw, h: 440 });
  return s;
}, { panel: false });

// Layout grid: a real page (the brand line, the standfirst, the This quarter screen, three figures) drawn at full size, scaled down and laid over the book's own columns,
// so the grid is seen holding content. The columns sit on top at half strength; the head and foot lines are ink.
const gridPage = (P, K, B, a4, ctx) => {
  const g = P.g; let m = '';
  for (let y = g.headY + 32; y < g.footY; y += 32) m += rect(P, { x: g.margin, y, w: g.inner, h: 1, bg: sheet(B, 'Paper 200') });
  m += logo(P, 'lockup', { x: g.margin, y: a4 ? 24 : 23, h: 26, fg: K.ink, id: 'gl' });
  m += t(P, { f: 'd', x: g.margin, y: a4 ? 112 : 104, w: a4 ? g.inner : g.span(6), size: 48, line: 56, html: B.brand.lineHtml });
  const lw = a4 ? g.span(4) : g.span(6), ly = a4 ? 248 : 152; // 16:9: the standfirst sits on column 7, its second line on the headline's last line
  m += t(P, { x: a4 ? g.margin : g.col(6), y: ly, w: lw, size: 24, line: 32, h: B.brand.typeUse.standfirst });
  if (a4) m += body(P, { x: g.margin, y: ly + 88, w: lw, h: B.brand.typeUse.body }); // at 0.47:1 the paragraph and the foot figures would set under 8 px, so the 16:9 miniature leaves them out
  m += B.hooks.digital(P, a4 ? { x: g.col(0), y: 480, w: g.inner } : { x: g.col(0), y: 280, w: g.inner, h: 368, wide: true });
  const sy = a4 ? 920 : 560;
  (a4 ? [['Invoiced', '$24,900'], ['Set aside', '$4,180'], ['Next BAS', '28 Oct']] : []).forEach(([k, v], i) => {
    const x = g.col(i * 2), w = g.span(2);
    m += hr(P, x, sy, w, K.line) + t(P, { x, y: sy + 16, size: 12, c: 'quiet', h: k }) + t(P, { x, y: sy + 36, size: 24, line: 32, h: v });
  });
  for (let c = 0; c < g.cols; c++) m += rect(P, { x: g.margin + g.step * c, y: 0, w: g.colW, h: g.h, bg: sheet(B, 'Paper 300'), st: 'opacity:.4;mix-blend-mode:multiply' });
  m += rect(P, { x: 0, y: g.headY, w: g.w, h: 2, bg: K.ink }) + rect(P, { x: 0, y: g.footY, w: g.w, h: 2, bg: K.ink });
  return m;
};
// Space and radius: the 8 px spacing steps as squares of their own size, and the four corner radii on 64 px boxes, along the foot of the page
const spaceRadius = (P, K, x, y, w) => {
  const half = Math.round(w * 0.5); let s = t(P, { x, y, size: 12, c: 'quiet', h: 'Space, 8 px steps' }) + t(P, { x: x + half, y, size: 12, c: 'quiet', h: 'Radius' });
  [8, 16, 24, 32, 40, 48].forEach((n, i) => { const px = x + i * 56; s += rect(P, { x: px, y: y + 24 + 48 - n, w: n, h: n, bg: K.ink }) + t(P, { f: 'm', x: px, y: y + 24 + 48 + 8, size: 12, h: String(n) }); });
  RADIUS.forEach(([k, n], i) => { const px = x + half + i * 88; s += rect(P, { x: px, y: y + 24, w: 64, h: 64, r: n, bd: K.ink }) + t(P, { f: 'm', x: px, y: y + 24 + 64 + 8, size: 12, h: `${k} ${n}` }); });
  return s;
};
const grid = page((P, B, a4, ctx, theme) => {
  const g = P.g, K = tk(theme), k = a4 ? 0.7 : 0.5, sw = Math.round(g.w * k), sh = Math.round(g.h * k), sx = a4 ? g.col(0) : B.x, sy = 96; let s = '';
  const inner = `<div class="a" style="left:0;top:0;width:${g.w}px;height:${g.h}px;transform:scale(${k});transform-origin:0 0">${gridPage(P, K, theme, a4, ctx)}</div>`;
  if (a4) s += rect(P, { x: sx, y: sy, w: sw, h: sh, bg: K.paper, bd: K.line, r: 26, st: 'overflow:hidden', html: inner });
  const sp = [['Size', `${g.w} x ${g.h}`], ['Margin', `${g.margin} px`], ['Columns', `${g.cols} x ${g.colW}`], ['Gutter', `${g.gutter} px`], ['Baseline', `${g.baseline} px`], ['Head line', `y ${g.headY}`], ['Foot line', `y ${g.footY}`]];
  if (!a4) {
    // 16:9: the 12 columns at 1:1 across the page (margin 48, 12 x 84, gutter 16, margin 48), the page at 0.47:1 under it, and the measures, space steps and radius beside it
    const band = sheet(theme, 'Paper 300'), ly = 184, my = 256, ink = (x, w) => rect(P, { x, y: ly - 4, w, h: 2, bg: K.ink }), lab = (x, w, h) => t(P, { f: 'm', x, w, ta: 'center', y: ly + 4, size: 12, h });
    for (let c = 0; c < g.cols; c++) s += rect(P, { x: g.margin + g.step * c, y: 96, w: g.colW, h: 80, bg: band });
    s += ink(0, g.margin) + ink(g.margin + g.colW, g.gutter) + lab(0, g.margin, String(g.margin)) + lab(g.margin, g.colW, String(g.colW)) + lab(g.margin + g.colW - 8, g.gutter + 16, String(g.gutter));
    s += t(P, { x: g.margin, y: ly + 40, size: 12, c: 'quiet', h: `Margin ${g.margin}, ${g.cols} columns of ${g.colW}, gutter ${g.gutter}, margin ${g.margin}. ${g.cols} x ${g.colW} + ${g.cols - 1} x ${g.gutter} = ${g.inner}, drawn at 1:1.` });
    s += rect(P, { x: sx, y: my, w: sw, h: sh, bg: K.paper, bd: K.line, r: 26, st: 'overflow:hidden', html: inner });
    s += t(P, { x: sx, y: my + sh + 8, size: 12, c: 'quiet', h: `An app screen, ${g.w} x ${g.h}, on the same columns, at ${Math.round(k * 100) / 100}:1.` });
    const rx = sx + sw + 32, rw = B.x + B.w - rx, bx = rx;
    s += kv(P, { x: rx, y: my, w: rw, rows: sp.filter(([a]) => ['Size', 'Baseline', 'Head line', 'Foot line'].includes(a)) });
    s += t(P, { x: bx, y: my + 152, size: 12, c: 'quiet', h: 'Space, 8 px steps' });
    [8, 16, 24, 32, 40, 48].forEach((n, i) => { const px = bx + i * 56; s += rect(P, { x: px, y: my + 176 + 48 - n, w: n, h: n, bg: K.ink }) + t(P, { f: 'm', x: px, y: my + 176 + 48 + 8, size: 12, h: String(n) }); });
    s += t(P, { x: bx, y: my + 272, size: 12, c: 'quiet', h: 'Radius' }) + t(P, { x: bx + 64, y: my + 272, w: rw - 64, size: 12, c: 'quiet', h: RADIUS_NOTE });
    RADIUS.forEach(([nm, n], i) => { const px = bx + i * 88; s += rect(P, { x: px, y: my + 296, w: 64, h: 64, r: n, bd: K.ink }) + t(P, { f: 'm', x: px, y: my + 296 + 64 + 8, size: 12, h: `${nm} ${n}` }); });
    return s;
  }
  s += t(P, { x: sx, y: sy + sh + 8, size: 12, c: 'quiet', h: `An app screen, ${g.w} x ${g.h}, on the 12-column grid, at ${Math.round(k * 100) / 100}:1. Shaded bands are the columns.` });
  const rx = sx + sw + 16, rw = g.right - rx;
  sp.forEach(([a, b], i) => { const y = sy + i * 64; s += hr(P, rx, y, rw, C.line) + t(P, { x: rx, y: y + 12, size: 12, c: 'quiet', h: a }) + t(P, { f: 'm', x: rx, y: y + 32, size: 12, h: b }); });
  s += spaceRadius(P, K, g.col(0), sy + sh + 40, g.inner);
  s += t(P, { x: g.col(0) + Math.round(g.inner * 0.5), y: sy + sh + 40 + 24 + 64 + 32, w: Math.round(g.inner * 0.5), size: 12, c: 'quiet', h: RADIUS_NOTE });
  const ly = sy + sp.length * 64 + 16;
  s += rect(P, { x: rx, y: ly + 2, w: 24, h: 16, bg: '#DAD8CF' }) + t(P, { x: rx + 32, y: ly + 1, size: 12, c: 'quiet', h: 'Column' });
  s += rect(P, { x: rx, y: ly + 42, w: 24, h: 1, bg: C.line }) + t(P, { x: rx + 32, y: ly + 33, size: 12, c: 'quiet', h: 'Baseline' });
  s += rect(P, { x: rx, y: ly + 73, w: 24, h: 2, bg: K.ink }) + t(P, { x: rx + 32, y: ly + 65, size: 12, c: 'quiet', h: 'Head, foot' });
  return s;
}, { panel: false });

const imagery = page((P, B, a4) => {
  const g = P.g;
  const tiles = a4 ? [{ x: g.col(0), y: 96, w: g.inner, h: 440 }, { x: g.col(0), y: 600, w: g.span(3), h: 392 }, { x: g.col(3), y: 600, w: g.span(3), h: 392 }]
    : [{ x: 48, y: 96, w: g.span(9), h: 520 }, { x: 948, y: 96, w: g.span(3), h: 224 }, { x: 948, y: 384, w: g.span(3), h: 232 }];
  return P.theme.hooks.imagery(P, tiles).join('');
}, { panel: false });

const digital = page((P) => P.theme.hooks.digital(P), { panel: false });

const print = page((P, B, a4, ctx, theme) => {
  const g = P.g, K = tk(theme); let s = '';
  // the A6 statement sits on the page ground at true size (559 x 397 = 148 x 105 mm), folded at half height; no grey field behind it
  const iw = a4 ? B.w : B.w - 16 - 256, W6 = 559, H6 = 397, x6 = a4 ? B.x + Math.round((iw - W6) / 2) : B.x, y6 = a4 ? 112 : 96;
  s += theme.hooks.print(P, { x: x6, y: y6, fold: true });
  const dy = y6 + H6 + 24;
  s += hr(P, x6, dy, W6, K.quiet) + rect(P, { x: x6, y: dy - 4, w: 1, h: 9, bg: K.quiet }) + rect(P, { x: x6 + W6 - 1, y: dy - 4, w: 1, h: 9, bg: K.quiet });
  s += t(P, { f: 'm', x: x6, y: dy + 8, w: W6, size: 12, ta: 'center', c: 'quiet', h: '148 mm wide, 105 mm high' });
  s += t(P, { x: x6, y: dy + 32, w: W6, size: 12, c: 'quiet', h: theme.brand.settings.statement });
  const rows = [['Size', 'A6 landscape, 148 x 105 mm'], ['Stock', '120 gsm uncoated'], ['Colour', 'Ledger on Paper, one colour'], ['Bleed', 'None'], ['Margin', '8 mm all round'], ['Finish', 'Matt, no varnish']];
  if (!a4) {
    // 16:9: the sheet keeps its true size in columns 1 to 6 (the fold label needs the gutter); the spec is a table on Paper in columns 8 to 12, key left, value right-aligned to the edge
    const sx = B.x + 700, sw = 484;
    s += t(P, { x: sx, y: 96, size: 12, c: 'quiet', h: 'Print spec' });
    rows.forEach(([k, v], i) => { const y = 128 + i * 72; s += hr(P, sx, y, sw, C.line) + t(P, { x: sx, y: y + 24, size: 12, c: 'quiet', h: k }) + t(P, { f: 'm', right: sx + sw, y: y + 24, size: 12, h: v }); });
    return s + hr(P, sx, 128 + rows.length * 72, sw, C.line);
  }
  const sx = B.x, sy = 608, sw = B.w, sh = 1048 - sy;
  s += pnl(P, sx, sy, sw, sh);
  s += t(P, { x: sx + 24, y: sy + 24, size: 12, c: 'quiet', h: 'Print spec' });
  rows.forEach(([k, v], i) => {
    const y = sy + 56 + i * 60;
    s += hr(P, sx + 24, y, sw - 48, C.line) + t(P, { x: sx + 24, y: y + 10, size: 12, c: 'quiet', h: k }) + t(P, { f: 'm', x: sx + 24, y: y + 30, size: 12, w: sw - 48, h: v });
  });
  return s;
}, { panel: false });

// ---------------------------------------------------------------- 6 In use
const social = page((P, B, a4, ctx, theme) => {
  const bd = theme.brand, g = P.g, fwP = a4 ? 380 : 416, fwL = a4 ? 380 : B.w - 16 - fwP, fw = fwP, k = (fwP - 32) / 384, hdr = a4 ? 56 : 52, fh = a4 ? hdr + 384 * k + 56 : 552, ih = a4 ? hdr : 92; let s = '';
  const post1 = rect(P, { x: 0, y: 0, w: 384, h: 384, bg: C.ledger, r: 12, html: logo(P, 'symbol', { x: 32, y: 32, h: 32, fg: C.paper }) + t(P, { f: 'd', x: 32, base: 384 - 32 - 56, size: 48, line: 56, lines: 3, w: 320, c: C.paper, html: `Every quarter, already <span style="background:${C.marker};color:#0F0F10;padding:0 6px">sorted.</span>` }) });
  const K = tk(theme);
  [0, 1].forEach((i) => {
    const fw = i === 0 ? fwL : fwP, x = a4 ? B.x : i === 0 ? B.x : B.x + fwL + 16, y = a4 ? 96 + i * (fh + 16) : 96; // the post is drawn at its true 384, never scaled up
    s += pnl(P, x, y, fw, fh, { r: 26 });
    if (i === 0) {
      // the app store listing: icon, name, the second supporting line and the one pill, then the app screen cropped as a store screenshot is
      s += rect(P, { x: x + 16, y: y + 16, w: 72, h: 72, r: 18, bg: K.ink }) + logo(P, 'symbol', { x: x + 32, y: y + 32, h: 40, fg: K.paper, id: 'sl' });
      s += t(P, { x: x + 104, y: y + 24, size: 16, wt: 500, h: bd.name }) + t(P, { x: x + 104, y: y + 52, w: fw - 104 - 112, size: 12, c: 'quiet', h: bd.supports[1].t });
      s += button(P, { x: x + fw - 16 - 72, y: y + 36, label: bd.settings.store, kind: 'primary', w: 72, h: 32 });
      s += hr(P, x + 16, y + 104, fw - 32, LINE(P));
      // three store screenshots at 1290 by 2796, drawn on a 260 x 563 canvas so the type is 1.5 times larger against the screen (16 px reads about 11 px, 12 px about 8); wide shows all three inside the card
      const sw2 = fw - 32, top = a4 ? 120 : 128, sh = a4 ? fh - 120 - 56 : 392, sww = Math.round((sh * 1290) / 2796), ks = sww / 260, cw2 = 228;
      const rowAt = (j, ry) => hr(P, 16, ry, cw2, K.line) + t(P, { x: 16, y: ry + 8, size: 16, h: INV[j][0] }) + t(P, { f: 'm', x: 16, y: ry + 32, size: 12, c: 'quiet', h: INV[j][1] }) + t(P, { x: 144, w: 100, ta: 'right', y: ry + 8, size: 16, st: 'font-variant-numeric:tabular-nums', h: INV[j][2] });
      const home = t(P, { x: 16, y: 40, size: 16, wt: 500, h: 'July to September' }) + moneyFig(P, theme, { x: 16, y: 68, c: K.money, h: '$4,180' })
        + [0, 1, 2].map((j) => rowAt(j, 144 + j * 64)).join('') + hr(P, 16, 144 + 3 * 64, cw2, K.line) + button(P, { x: 16, y: 144 + 3 * 64 + 24, label: 'Lodge BAS', kind: 'primary', w: 128 }) + button(P, { x: 16, y: 144 + 3 * 64 + 80, label: 'See invoices', kind: 'ring', w: 144 });
      const list = t(P, { f: 'd', x: 16, y: 40, size: 28, line: 32, wt: 500, h: 'Invoices' })
        + [0, 1, 2].map((j) => rowAt(j, 96 + j * 64)).join('') + hr(P, 16, 96 + 3 * 64, cw2, K.line)
        + rect(P, { x: 16, y: 563 - 16 - 64, w: 164, h: 64, r: 26, bg: K.ink }) + t(P, { x: 40, y: 563 - 16 - 64 + 20, size: 16, wt: 500, c: K.paper, h: 'Set aside $312' });
      const shots = [home, list, logo(P, 'symbol', { x: 16, y: 16, h: 32, fg: K.paper, id: 'ss' }) + (a4 ? '' : t(P, { f: 'd', x: 16, y: 104, w: 212, size: 48, line: 52, wt: 500, c: K.paper, h: 'Tax set aside from every invoice.' }))].map((inner, j) => rect(P, { x: j * (sww + 16), y: 0, w: sww, h: sh, r: 12, bg: j === 2 ? K.ink : K.raised, bd: K.line, st: 'overflow:hidden', html: rect(P, { x: 0, y: 0, w: 260, h: 563, st: `transform:scale(${ks});transform-origin:0 0`, html: inner }) })).join('');
      s += rect(P, { x: x + 16, y: y + top, w: sw2, h: sh, st: 'overflow:hidden', html: shots });
      if (a4) {
        s += t(P, { x: x + 16, y: y + fh - 44, w: fw - 32, size: 12, c: 'quiet', h: bd.supports[1].use });
        s += t(P, { f: 'm', x: x + 16, y: y + fh - 28, size: 12, c: 'quiet', h: 'Icon 1024 x 1024 px, screenshots 1290 x 2796 px' });
      } else {
        // the notes stand in the free column beside the three screens
        const nx = x + 16 + 3 * sww + 2 * 16 + 24, nw = x + fw - 16 - nx;
        s += t(P, { x: nx, y: y + top, w: nw, size: 12, c: 'quiet', h: bd.supports[1].use }) + t(P, { f: 'm', x: nx, y: y + top + 80, w: nw, size: 12, c: 'quiet', h: 'Icon 1024 x 1024 px. Screenshots 1290 x 2796 px.' });
      }
      return;
    }
    s += logo(P, 'symbol', { x: x + 16, y: y + 14, h: 28, fg: C.ledger });
    s += t(P, { x: x + 52, y: y + 12, size: 12, wt: 500, h: theme.brand.name.toLowerCase().replace(/[^a-z0-9]+/g, '') }) + t(P, { x: x + 52, y: y + 28, size: 12, c: 'quiet', h: 'Sponsored' });
    s += rect(P, { x: x + 16, y: y + ih, w: 384, h: 384, st: `transform:scale(${k});transform-origin:0 0`, html: post1 });
    s += t(P, { x: x + 16, y: y + ih + 384 * k + 12, w: fw - 32, size: 12, c: 'quiet', h: bd.line });
    const spec = k < 1 ? `Post, 1:1, 1080 x 1080 px, shown at ${Math.round(k * 100)}%` : '1080 x 1080 px. At most one highlight per post.';
    s += t(P, { f: 'm', x: x + 16, y: y + ih + 384 * k + 30, w: fw - 32, size: 12, c: 'quiet', h: spec });
  });
  const rows = [['Listing', 'Icon, name, one line, one pill'], ['Icon', 'The symbol on Ledger'], ['Post', 'Square, 1:1, 1080 x 1080 px'], ['Highlight', 'One per post'], ['Headline', 'Display, 135 px on a 1080 px post, three lines at most'], ['Ground', 'Ledger or white']];
  if (a4) {
    const sx = B.x + fw + 16, sw = B.w - fw - 16;
    s += pnl(P, sx, 96, sw, 2 * fh + 16);
    s += t(P, { x: sx + 24, y: 120, size: 12, c: 'quiet', h: 'Listing and post spec' });
    rows.forEach(([kk, v], i) => { const y = 152 + i * 72; s += hr(P, sx + 24, y, sw - 48, C.line) + t(P, { x: sx + 24, y: y + 10, size: 12, c: 'quiet', h: kk }) + t(P, { f: 'm', x: sx + 24, y: y + 30, w: sw - 48, size: 12, h: v }); });
    return s;
  }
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

// Index: the quarter mark is the contents. Each of the four quarters carries one section's number and name, the first quarter filled (the one sorted);
// the six rows beside it list every part with its pages: the front matter, the four quarters, the Reference. The year runs clockwise, so do the quarters:
// section 1 top right, 2 bottom right, 3 bottom left, 4 top left. No sidebar: the mark starts on the margin.
const contentsNew = page((P, B, a4, ctx, theme) => {
  const g = P.g, K = tk(theme), mh = a4 ? 440 : 520, mx = a4 ? B.x + Math.round((B.w - mh) / 2) : B.x, my = a4 ? 200 : 104, q = Math.round(mh / 5); let s = '';
  const quarters = ctx.sections.filter((x) => x.n <= 4);
  s += rect(P, { x: mx, y: my, w: mh, h: mh, html: `<div class="a lg" style="left:0;top:0">${theme.hooks.mark(mh, K.ink, K.marker, 'ix', [0])}</div>` });
  const cx = mx + mh / 2, cy = my + mh / 2, spots = [[cx + q - 50, cy - q - 24], [cx + q - 50, cy + q - 24], [cx - q - 50, cy + q - 24], [cx - q - 50, cy - q - 24]];
  quarters.forEach((x) => {
    const [px, py] = spots[x.n - 1], on = x.n === 1, ink = on ? K.markerInk : 'ink';
    s += t(P, { f: 'm', x: px, y: py, size: 12, c: on ? K.markerInk : 'quiet', h: String(x.n).padStart(2, '0') });
    s += t(P, { x: px, y: py + 20, w: 100, size: 16, line: 20, wt: 500, c: ink, h: x.name });
  });
  const rx = a4 ? B.x : 640, rw = a4 ? B.w : B.w + B.x - 640, ry = a4 ? my + mh + 48 : 96;
  s += t(P, { x: a4 ? B.x : rx, y: 96, w: a4 ? B.w : rw, size: g.lead.size, line: g.lead.line, h: theme.brand.contentsLead });
  const front = ctx.list.indexOf('who') + 1;
  const rows = [['Front', 'Cover, Index, Read me first', `1 to ${front}`], ...ctx.sections.map((x) => [String(x.n).padStart(2, '0'), x.name, range(x)])];
  const pitch = a4 ? 48 : 64, y0 = a4 ? ry : 256;
  rows.forEach(([k, v, pg], i) => {
    const y = y0 + i * pitch, o = (pitch - 24) / 2;
    s += hr(P, rx, y, rw, LINE(P)) + t(P, { f: 'm', x: rx, y: y + o + 4, size: 12, c: 'quiet', h: k }) + t(P, { x: rx + 56, y: y + o, size: 16, wt: 500, h: v }) + t(P, { f: 'm', right: rx + rw, y: y + o + 4, size: 12, c: 'quiet', h: pg });
  });
  return s + hr(P, rx, y0 + rows.length * pitch, rw, LINE(P));
}, { rail: 'none', panel: false, full: true });

// Dividers: Ledger ground (the app's dark neutral), the word bottom-left, one real artefact from the section bleeding off the right edge
const dividerNew = page((P, B, a4, ctx, theme) => {
  const QUIET = sheet(theme, 'Paper 500'); // the dark --quiet, 8.05:1 on Ledger
  const g = P.g, K = tk(theme), sec = ctx.sections.find((x) => x.n === ctx.secN), rows = sec.ids.filter((x) => !x.startsWith('open-')), sz = g.display(144), two = sec.name.includes(' ') && sec.name.length > 8, long = sec.name.length > 12; let s = '';
  const mh = a4 ? 440 : 400, ts = long ? g.display(72) : sz;
  // the section's pages, as the old sidebar listed them: rows of 40, a hairline between, number, title, page
  const lw = a4 ? 714 : 384, lx = a4 ? 40 : 48, ly = a4 ? 1051 - rows.length * 40 : 104;
  rows.forEach((id, i) => {
    const y = ly + i * 40;
    if (i) s += hr(P, lx, y, lw, LINE(P));
    s += t(P, { f: 'm', x: lx, y: y + 12, size: 12, c: QUIET, h: `${sec.n}.${i + 1}` });
    s += t(P, { x: lx + 48, y: y + 8, size: 16, c: QUIET, h: titleOf(theme, id) });
    s += t(P, { f: 'm', right: lx + lw, y: y + 12, size: 12, c: QUIET, h: String(ctx.list.indexOf(id) + 1) });
  });
  // the four openers are the four quarters of the mark: the book fills it as you read, so section n shows n quarters filled (the first quarter is the sorted one); named as the one exception on p08, p10 and p30
  const filled = Array.from({ length: sec.n }, (_, i) => i);
  s += rect(P, { x: g.right - mh, y: a4 ? 280 : 104, w: mh, h: mh, html: `<div class="a lg" style="left:0;top:0">${theme.hooks.mark(mh, K.paper, K.marker, 'dv', filled)}</div>` });
  const nm = two ? sec.name.replace(' ', '<br>') : esc(sec.name);
  s += t(P, a4 ? { f: 'd', x: 40, y: 96, size: ts, line: ts + 8, lines: two ? 2 : 1, wt: 600, w: 714, html: nm } : { f: 'd', x: 48, base: 600, size: ts, line: ts + 8, lines: two ? 2 : 1, wt: 600, w: 740, html: nm });
  return s;
}, { dark: true, panel: false, rail: 'pages', noCur: true });

// Read me first (who + lines): name and one marked word, three facts on hairlines, then the line and its two supporting lines
const whoNew = page((P, B, a4, ctx, theme) => {
  const bd = theme.brand, g = P.g, K = tk(theme), ns = a4 ? g.display(96) : 64, sw = 559, sx = B.x + B.w - sw; let s = '';
  let sy = 0;
  s += logo(P, 'symbol', { x: B.x, y: a4 ? 108 : 104, h: a4 ? 48 : 56, fg: K.ink }) + t(P, { f: 'd', x: B.x + (a4 ? 72 : 80), y: 96, size: ns, line: ns + 8, h: bd.name });
  const lw = a4 ? B.w : sx - 24 - B.x, dy = 96 + ns + 8 + 24;
  // the one highlight on this page is "sorted." in the line below, so the description is plain
  s += t(P, { x: B.x, y: dy, w: lw, size: g.lead.size, line: g.lead.line, h: bd.description });
  const facts = [['Who it is for', bd.audience], ['Where it is used', bd.where], ['Since', bd.since]];
  if (a4) {
    const ty = dy + 2 * g.lead.line + 40, rh = 88;
    facts.forEach(([k, v], i) => { const y = ty + i * rh; s += hr(P, B.x, y, B.w, LINE(P)) + t(P, { x: B.x, y: y + 28, size: 12, c: 'quiet', h: k }) + body(P, { x: B.x + 168, y: y + 20, w: B.w - 168, h: v }); });
    s += hr(P, B.x, ty + 3 * rh, B.w, LINE(P));
    sy = ty + 3 * rh + 48;
  } else {
    let y = dy + 2 * g.lead.line + 32;
    facts.forEach(([k, v]) => { s += hr(P, B.x, y, lw, LINE(P)) + t(P, { x: B.x, y: y + 12, size: 12, c: 'quiet', h: k }) + body(P, { x: B.x, y: y + 32, w: lw, h: v }); y += 56 + 24 * Math.ceil((v.length * 7) / lw); });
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
  if (!a4) { const by = ry0 + 2 * rh2 + 24; s += pill(P, { x: lx, y: by, w: 128, h: 40, label: 'Lodge BAS', bg: C.ledger, c: C.paper, f: 'b', size: 16 }) + pill(P, { x: lx + 144, y: by, w: 144, h: 40, label: 'See invoices', size: 16 }); }
  return s;
}, { panel: false, full: true });

// Weights: each weight in its real job (a list row, a button label, the one figure), not the same words three times
// A4: each weight in its real job, the bands as tall as what they hold (a three-row invoice list, buttons and a toast, the figure), no airy gaps
// the one big figure: Display 48 on 48, Medium 500, tabular, straight from the sheet's `money` and marked data-role="money"
const moneyFig = (P, theme, o) => {
  const m = moneyOf(theme);
  return t(P, { f: 'd', size: m.size, line: m.line, wt: m.weight, ls: -0.02, st: 'font-variant-numeric:tabular-nums', ...o }).replace('<div class="t"', '<div data-role="money" class="t"');
};
// six amounts, right-aligned in Geist with tabular figures: the cents line up without mono
const AMOUNTS = ['$24,900.00', '$4,180.00', '$920.00', '$860.00', '$312.00', '$75.20'];
const amountsBlock = (P, theme, x, y, w, size, line, pitch, a4) => {
  const tab = 'font-variant-numeric:tabular-nums'; let s = '';
  s += t(P, { x, y, size: 12, c: 'quiet', h: 'Amounts' });
  s += t(P, { x, y: y + 24, w: a4 ? 300 : 280, size: 16, line: 24, html: rule(theme, 'amounts') });
  AMOUNTS.forEach((v, i) => { s += t(P, { right: x + w, y: y + 24 + i * pitch, size, line, wt: 400, st: tab, h: v }); });
  return s;
};
const weightsA4 = (P, B, theme) => {
  const Wn = theme.weightNames, K = tk(theme), hs = [212, 148, 156]; let s = '', y = 96;
  Wn.forEach(([w, name], i) => {
    const cy = y + 76;
    s += hr(P, B.x, y, B.w, LINE(P)) + t(P, { f: 'm', x: B.x, y: y + 16, size: 12, h: `${name} ${w}` }) + t(P, { x: B.x, y: y + 36, w: B.w, size: 12, c: 'quiet', h: theme.weightUse[i] });
    if (i === 0) INV.forEach(([n, d, a], j) => { const ry = cy - 8 + j * 48; s += hr(P, B.x, ry, B.w, LINE(P)) + t(P, { x: B.x, base: ry + 29, size: 16, wt: w, h: n }) + t(P, { f: 'm', x: B.x + B.w * 0.5, base: ry + 28, size: 12, c: 'quiet', h: d }) + t(P, { right: B.x + B.w, base: ry + 29, size: 16, wt: w, h: a }); });
    if (i === 1) {
      s += button(P, { x: B.x, y: cy, label: 'Lodge BAS', kind: 'primary', w: 128 }) + button(P, { x: B.x + 144, y: cy, label: 'See invoices', kind: 'outline', w: 144 });
      s += moneyFig(P, theme, { x: B.x + 336, base: cy + 36, c: K.money, h: '$4,180' }) + t(P, { x: B.x + 336 + 168, base: cy + 36, size: 16, c: 'quiet', h: 'set aside' });
    }
    if (i === 2) { // Strong: the toast and a card state headline, the two jobs the token has
      s += rect(P, { x: B.x, y: cy, w: 392, h: 64, r: 26, bg: K.ink }) + t(P, { x: B.x + 24, y: cy + 20, size: 16, wt: w, c: K.paper, h: theme.brand.toasts[0].m });
      s += t(P, { x: B.x + 424, y: cy + 20, size: 16, wt: w, h: 'Your BAS is ready.' });
    }
    y += hs[i];
  });
  s += hr(P, B.x, y, B.w, LINE(P));
  return s + amountsBlock(P, theme, B.x, y + 24, B.w, 24, 32, 40, true);
};
const weightsNew = page((P, B, a4, ctx, theme) => {
  if (a4) return weightsA4(P, B, theme);
  // 16:9: a 2 x 2 of 584 cells (Regular, Medium / Strong, Amounts); the six amounts right-align at x 1232 in a 240 column
  const Wn = theme.weightNames, K = tk(theme), cw = (B.w - 16) / 2, cx = [B.x, B.x + cw + 16], cy = [96, 336]; let s = '';
  const cell = (i, x, y) => {
    const [w, name] = Wn[i]; s += hr(P, x, y, cw, LINE(P)) + t(P, { f: 'm', x, y: y + 16, size: 12, h: `${name} ${w}` }) + t(P, { x, y: y + 36, w: cw, size: 12, c: 'quiet', h: theme.weightUse[i] }); return [w, y + 80];
  };
  let [w, y] = cell(0, cx[0], cy[0]);
  INV.forEach(([n, d, a], j) => { const ry = y + j * 48; s += hr(P, cx[0], ry, cw, LINE(P)) + t(P, { x: cx[0], base: ry + 29, size: 16, wt: w, h: n }) + t(P, { f: 'm', x: cx[0] + cw * 0.5, base: ry + 28, size: 12, c: 'quiet', h: d }) + t(P, { right: cx[0] + cw, base: ry + 29, size: 16, wt: w, h: a }); });
  s += hr(P, cx[0], y + INV.length * 48, cw, LINE(P));
  [w, y] = cell(1, cx[1], cy[0]);
  s += button(P, { x: cx[1], y, label: 'Lodge BAS', kind: 'primary', w: 128 }) + button(P, { x: cx[1] + 144, y, label: 'See invoices', kind: 'outline', w: 144 });
  s += t(P, { x: cx[1] + 336, y: y - 8, size: 16, wt: w, h: 'July to September' });
  s += moneyFig(P, theme, { x: cx[1] + 336, base: y + 56, c: K.money, h: '$4,180' }) + t(P, { x: cx[1] + 336 + 168, base: y + 56, size: 16, c: 'quiet', h: 'set aside' });
  [w, y] = cell(2, cx[0], cy[1]);
  s += rect(P, { x: cx[0], y, w: 392, h: 64, r: 26, bg: K.ink }) + t(P, { x: cx[0] + 24, y: y + 20, size: 16, wt: w, c: K.paper, h: theme.brand.toasts[0].m });
  s += t(P, { x: cx[0], y: y + 88, size: 16, wt: w, h: 'Your BAS is ready.' }) + t(P, { x: cx[0], y: y + 120, size: 16, wt: w, h: 'Lodged 21 October.' });
  return s + hr(P, cx[1], cy[1], cw, LINE(P)) + amountsBlock(P, theme, cx[1], cy[1] + 16, cw, 16, 24, 40, false);
}, { panel: false });

// On screen: the component plate at 1:1, the phone beside it, and four numbered callouts that name the parts pinned on the phone
const digitalNew = page((P, B, a4, ctx, theme) => {
  const g = P.g, pw = a4 ? 414 : g.span(5), ms = [['Search', '44 high, radius 999'], ['Figure', 'Display 48, in Fern'], ['Row', '48 high, hairline 1'], ['Pill', '40 high, radius 999']]; let s = theme.hooks.digital(P, { x: B.x, y: 96, w: pw });
  // the photo slot holds a drawn stand-in (a hand, a phone, the This quarter screen lit); a real photograph replaces it at the same size
  const cap = (x, y, w) => t(P, { x, y, w, size: 12, c: 'quiet', h: theme.brand.photos.digital });
  if (a4) {
    // callouts stand to the right of the plate, number and name over value, so the slot below takes the freed height
    const mx = B.x + pw + 32, mw = B.w - pw - 32;
    ms.forEach(([k, v], i) => { const y = 96 + 24 + i * 80; s += hr(P, mx, y, mw, C.line) + t(P, { x: mx, y: y + 16, size: 12, c: 'quiet', h: (i + 1) + ' ' + k }) + t(P, { f: 'm', x: mx, y: y + 40, size: 12, h: v }); });
    s += t(P, { x: mx, y: 96, size: 12, c: 'quiet', h: 'On the phone' }) + hr(P, mx, 96 + 24 + ms.length * 80, mw, C.line);
    return s + theme.hooks.phone(P, { x: B.x, y: 520, w: B.w, h: 512, pins: true, hand: false }) + cap(B.x, 1040, B.w);
  }
  // the plate is a specimen and stays 1:1; the phone (no hand) sits centred on a Ledger panel across columns 6 to 12, its four callouts either side, level with their pins
  const pr = { x: g.col(5), y: 96, w: g.span(7), h: 512 }, K = tk(theme), dim = sheet(theme, 'Paper 400'), kk = Math.min(1.1, (pr.h - 84) / 400), c0 = 28 + Math.round(48 * kk);
  s += t(P, { x: B.x, y: 512, w: pw, size: 12, c: 'quiet', h: `The screen at 1:1, ${pw} wide` });
  const pinY = [c0 + 14, c0 + 78, c0 + 122, c0 + 252];
  s += theme.hooks.phone(P, { ...pr, pins: true, hand: false });
  ms.forEach(([nm, v], i) => {
    const w = 188, x = i < 2 ? pr.x + 32 : pr.x + pr.w - 32 - w, y = pr.y + pinY[i] - 20, o = i < 2 ? { x } : { right: x + w };
    s += t(P, { ...o, y, size: 12, c: K.paper, h: (i + 1) + ' ' + nm }) + t(P, { f: 'm', ...o, y: y + 20, size: 12, c: dim, h: v });
  });
  return s + cap(pr.x, 616, pr.w);
}, { panel: false });

// Misuse: six faults specific to this mark, drawn from the data block
const misuseNew = page((P, B, a4, ctx, theme) => {
  const M = theme.brand.misuse, K = tk(theme), per = a4 ? 2 : 3, tw = (B.w - (per - 1) * 16) / per, th = a4 ? 224 : 192, pitch = a4 ? 304 : 264, mk = theme.hooks.mark; let s = '';
  const PINK = '#D9468F'; // a colour outside the six, drawn only inside a demo
  M.forEach((f, i) => {
    const x = B.x + (i % per) * (tw + 16), y = 96 + Math.floor(i / per) * pitch;
    const lock = (fg, ac, filled, wm) => wordmarkTile(P, theme, mk(48, fg, ac, 'm' + i, filled), wm || fg);
    let inner = lock(K.ink, K.ink, [0]), wrap = '';
    if (f.kind === 'two') inner = lock(K.ink, K.ink, [0, 1]);
    if (f.kind === 'moved') inner = lock(K.ink, K.ink, [2]);
    if (f.kind === 'stretch') wrap = 'transform:scaleX(1.55)';
    if (f.kind === 'tint') inner = lock(PINK, PINK, [0]);
    if (f.kind === 'hide') inner = lock(K.line, K.line, [0]);
    if (f.kind === 'serif') inner = `<span style="display:inline-flex;align-items:center;gap:13px">${mk(48, K.ink, K.ink, 'ms')}<span style="font:italic 400 30px Georgia,serif;color:${K.ink}">${esc(theme.brand.name)}</span></span>`;
    s += rect(P, { x, y, w: tw, h: th, bd: K.line, r: 12 });
    s += rect(P, { x, y, w: tw, h: th, st: 'display:flex;align-items:center;justify-content:center;', html: `<span data-rule-demo="dont" data-fit="${tw - 48}" style="display:block;${wrap}">${inner}</span>` });
    s += t(P, { x, y: y + th + 8, w: tw, size: 12, c: 'ink', ...(f.kind === 'tint' ? { html: rule(theme, 'markTint') } : { h: f.cap }) });
  });
  // the one exception to the mark rule, named under the grid: openers fill a Lime quarter for each section number
  const rows = Math.ceil(M.length / per);
  s += t(P, { x: B.x, y: 96 + (rows - 1) * pitch + th + 8 + 16 + 40, w: B.w, size: 12, c: 'quiet', h: theme.brand.misuseNote });
  return s;
}, { panel: false });

// Contact: Paper, no card, no buttons; the version lives in the foot
const contactNew = page((P, B, a4, ctx, theme) => {
  // The kit's own parts: the question is the toast (Ledger, radius 26, the chroma ring), "Ask Priya" is the one pill, the details are hairline rows
  const bd = theme.brand, K = tk(theme), W = B.w, first = bd.contactName.split(' ')[0]; let s = '';
  const [q1, q2] = bd.contactTitle.split(/\?\s+/), words = q2.split(' '), last = words.pop();
  const th = 208, pad = 48;
  s += rect(P, { x: B.x, y: 96, w: W, h: th, r: 26, bg: K.ink });
  s += t(P, { f: 'd', x: B.x + pad, y: 96 + pad, w: W - 2 * pad, size: a4 ? 40 : 48, line: a4 ? 48 : 56, c: K.paper, html: `${esc(q1)}?<br>${esc(words.join(' '))} <span data-role="highlight" style="background:${K.marker};color:${K.markerInk};padding:0 6px">${esc(last)}</span>` });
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
  return s + t(P, { f: 'm', right: P.g.right - 68 - 16, base: a4 ? 1100 : 700, size: 12, c: 'quiet', h: bd.version });
}, { rail: 'none', panel: false });
// Lockups, refs 5 Dec: four full-width colour bands, each carrying the lockup, the wordmark and the symbol on one palette colour,
// with the colour's name and values small at the left. The page now does the colour page's job too; grounds come from theme.colours.
const versionsNew = page((P, B, a4, ctx, theme) => {
  const K = tk(theme), keys = ['ground', 'ink', 'highlight', 'positive', 'warning'], bands = keys.map((k) => theme.colours.find((c) => c.key === k)).filter(Boolean);
  const top = B.y + 24, bh = Math.floor((B.y + B.h - top) / bands.length), R = B.x + 200, RW = B.w - 200;
  const cw = [Math.round(RW * 0.5), Math.round(RW * 0.3)]; cw.push(RW - cw[0] - cw[1]);
  const lh = a4 ? 48 : 56, wh = a4 ? 30 : 32, sh = a4 ? 40 : 40; let s = '';
  ['Lockup', 'Wordmark', 'Symbol'].forEach((l, i) => { s += t(P, { x: R + (i ? cw[0] + (i > 1 ? cw[1] : 0) : 0), y: B.y, size: 12, c: 'quiet', h: l }); });
  bands.forEach((c, i) => {
    const y = top + i * bh, fg = contrast(c.hex, C.ledger) >= contrast(c.hex, C.paper) ? C.ledger : C.paper, last = i === bands.length - 1, h = last ? B.y + B.h - y : bh;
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
// Under each card, in Geist Mono at 12: the state, the tokens it spends, the toast it produces. The card is radius 26 like every card that holds a screen.
const STATES = [
  { n: 'Setting aside', tok: ['--success', 'hairline 1'], say: 'Set aside $312 from invoice 0048' },
  { n: 'Ready to lodge', tok: ['--action', '--action-label', '--focus'], say: 'Your BAS is ready. Lodge by 28 October.' },
  { n: 'Due in 6 days', tok: ['--warning', '--marker', '--action'], say: 'Due in 6 days. Lodge by 28 October.' },
  { n: 'Lodged', tok: ['--success', '--surface'], say: 'Lodged 21 October. Nothing is late.' },
  { n: 'Bank not reached', tok: ['--danger', '--action'], say: 'We could not reach your bank. Try again.' },
];
const stateCard = (P, theme, i, x, y, w) => {
  const K = tk(theme), H = 264, px = 20, iw = w - 2 * px, ix = x + px, pw = Math.min(iw, 148), hd = { size: 24, line: 32, wt: 600, ls: -0.015 }; let s = '';
  s += rect(P, { x, y, w, h: H, r: 26, bg: '#FFFFFF', bd: C.line });
  s += t(P, { x: ix, y: y + 20, size: 12, c: 'quiet', h: 'This quarter' });
  const pill40 = (label, o = {}) => button(P, { x: ix, y: y + 196, label, w: pw, ...o });
  if (i === 0) {
    s += moneyFig(P, theme, { x: ix, y: y + 48, c: K.money, h: '$1,240' }) + body(P, { x: ix, y: y + 104, w: iw, c: 'quiet', h: 'set aside so far' });
    s += rect(P, { x: ix, y: y + 214, w: iw, h: 1, bg: C.line }) + rect(P, { x: ix, y: y + 213, w: Math.round(iw * 0.3), h: 3, bg: K.pos, r: 2 });
    s += t(P, { f: 'm', x: ix, y: y + 228, size: 12, c: 'quiet', h: '30% of $4,180' });
  }
  if (i === 1) {
    s += t(P, { x: ix, y: y + 52, w: iw, ...hd, html: 'Your BAS<br>is ready.' }) + body(P, { x: ix, y: y + 124, w: iw, html: 'Lodge by<br>28 October.' });
    s += rect(P, { x: ix - 4, y: y + 192, w: pw + 8, h: 48, r: 24, bd: theme.roles.light.focus, bw: 2 }) + pill40('Lodge BAS');
  }
  if (i === 2) {
    s += t(P, { x: ix, y: y + 52, w: iw, ...hd, c: theme.roles.light.warning, html: 'Due in<br>6 days' });
    s += body(P, { x: ix, y: y + 124, w: iw, html: `Lodge by<br><span data-role="highlight" style="background:${K.marker};color:${K.markerInk};padding:0 4px;margin:0 -4px">28 October</span>.` });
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
  s += hr(P, x, y + 24, w, C.line) + t(P, { f: 'm', x, y: y + 32, w, size: 12, c: 'quiet', html: S.tok.map((k, j) => `<span style="white-space:nowrap">${esc(k)}${j < S.tok.length - 1 ? ',' : ''}</span>`).join(' ') });
  s += hr(P, x, y + 96, w, C.line) + t(P, { f: 'm', x, y: y + 104, w, size: 12, c: 'quiet', h: `“${S.say}”` });
  return s;
};
const states = page((P, B, a4, ctx, theme) => {
  const sentence = 'The same card at each step of a BAS quarter. Only the words, one colour and the pill change.'; let s = '';
  s += t(P, { f: 'd', x: B.x, y: 96, size: 48, line: 56, h: 'One card, five steps.' });
  if (!a4) {
    const w = 224, gap = 16;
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
// then one invoice row from the app at 1:1 with two callouts. The due date carries the page's one highlight (Lime); amounts are Geist, tabular; only dates and quarters are Mono.
const MONEY = [
  ['Amount', () => 'You owe $4,180', '$4,180.00', '$4180'],
  ['Set aside', (K) => `We set aside <span style="color:${K.money}">$312</span>`, '$312.00', 'Allocated $312'],
  ['Due date', (K) => `Lodge by <span data-role="highlight" style="background:${K.marker};color:${K.markerInk};padding:0 4px;margin:0 -4px 0 0">28 October</span>`, '28 Oct', '28/10', 1],
  ['Quarter', () => 'The September quarter, July to September', 'Jul to Sep', 'Q1 FY27', 1],
  ['GST', () => 'GST $380', '380.00', 'Tax component'],
  ['Nothing owed', () => 'Nothing to pay this quarter', '$0.00', 'Zero balance'],
];
const money = page((P, B, a4, ctx, theme) => {
  const K = tk(theme), hair = LINE(P), rh = a4 ? 88 : 48, tab = 'font-variant-numeric:tabular-nums'; let s = '';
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
  MONEY.forEach(([what, say, col, not, mono], i) => {
    const ry = ty + i * rh, one = a4 && i === 3 ? 12 : 0, tx = ry + Math.round((rh - 24) / 2);
    s += hr(P, B.x, ry, B.w, hair);
    s += t(P, { x: B.x + cx[0], y: tx, w: cw[0], wt: 500, h: what });
    s += t(P, { x: B.x + cx[1], y: tx - one, w: cw[1], html: say(K) });
    s += t(P, mono ? { f: 'm', right: colR, base: tx + 18, size: 12, h: col } : { right: colR, base: tx + 18, st: tab, h: col });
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
  const K = tk(theme), hair = LINE(P), cols = theme.colours, U = theme.uiType, SP = [8, 16, 24, 32, 40, 48], RD = RADIUS; let s = '';
  const useHtml = (u) => (u === theme.rules.say.mono ? rule(theme, 'mono') : esc(u));
  const sentence = 'Colour, type, space and radius, named as the app names them. Copy from here.';
  s += t(P, { f: 'd', x: B.x, y: 96, size: 48, line: 56, h: 'Every token, one sheet.' });
  const lab = (x, y, h) => t(P, { x, y, size: 12, c: 'quiet', h });
  // a swatch is bordered when it would vanish into the Paper ground
  const sw = (x, y, hex) => { const r = rect(P, { x, y, w: 20, h: 20, bg: hex, bd: edge(hex, C.paper), r: 6 }); return hex.toLowerCase() === theme.marker.toLowerCase() ? `<div data-rule-demo="swatch">${r}</div>` : r; }; // Lime's swatch is a specimen; the share bar carries the page's one Lime
  const colourRows = cols.map((c) => [c.name, rule(theme, `job.${c.name}`), c.hex]);
  const roleLine = `--border ${theme.roles.light.border.toUpperCase()}, rules and borders`;
  const faceRows = theme.faceInfo.map((f) => [f.family, f.role, f.weights.replace(/, /g, '  ')]);
  const mono = (f) => f.includes('Mono');
  const tot = cols.reduce((n, c) => n + c.share, 0), bar = [...cols].sort((p, q) => q.share - p.share);
  const share = (x, y, w) => {
    let s2 = lab(x, y, 'Share of use'), px = 0;
    bar.forEach((c, i) => {
      const wd = i === bar.length - 1 ? w - px : Math.round((w * c.share) / tot), pct = sharePct(c.share, tot);
      s2 += rect(P, { x: x + px, y: y + 24, w: wd, h: 24, bg: c.hex, bd: edge(c.hex, C.paper) });
      // a sliver cannot hold its label: Lime's "<1%" goes on the heading row, at the bar's right end
      s2 += pct === '<1%' ? t(P, { f: 'm', right: x + w, y, size: 12, c: 'quiet', h: `${c.name} ${pct}` }) : t(P, { f: 'm', x: x + px, y: y + 56, size: 12, c: 'quiet', h: pct });
      px += wd;
    });
    return s2;
  };
  if (!a4) {
    const pit = 40, cx = [B.x, B.x + 400, B.x + 800], cw = [384, 384, 384], y0 = 200;
    s += body(P, { x: B.x + B.w - 340, y: 100, w: 340, c: 'quiet', h: sentence });
    s += lab(cx[0], 176, 'Colour') + lab(cx[1], 176, 'Type') + lab(cx[2], 176, 'Space, 8 px steps');
    colourRows.forEach(([n, role, hex], i) => {
      const y = y0 + i * pit;
      s += hr(P, cx[0], y, cw[0], hair) + sw(cx[0], y + 12, hex) + t(P, { x: cx[0] + 32, y: y + 4, size: 16, h: n }) + t(P, { x: cx[0] + 32, y: y + 26, size: 12, c: 'quiet', html: role });
      s += t(P, { f: 'm', right: cx[0] + cw[0], y: y + 8, size: 12, c: 'quiet', h: hex.toUpperCase() });
    });
    s += hr(P, cx[0], y0 + colourRows.length * pit, cw[0], hair) + t(P, { f: 'm', x: cx[0], y: y0 + colourRows.length * pit + 12, size: 12, c: 'quiet', h: roleLine });
    s += share(cx[0], y0 + colourRows.length * pit + 52, cw[0]) + t(P, { x: cx[0], y: y0 + colourRows.length * pit + 148, w: cw[0], size: 12, c: "quiet", h: theme.brand.misuseNote });
    U.forEach((u, i) => {
      const y = y0 + i * pit;
      s += hr(P, cx[1], y, cw[1], hair) + t(P, { x: cx[1], y: y + 4, size: 16, wt: 500, h: u.name }) + t(P, { f: 'm', right: cx[1] + cw[1], y: y + 8, size: 12, h: `${u.size} / ${u.line} / ${u.weight}` });
      s += t(P, { x: cx[1], y: y + 26, w: cw[1], size: 12, c: 'quiet', html: useHtml(u.use) });
    });
    const fy = y0 + U.length * pit;
    s += hr(P, cx[1], fy, cw[1], hair) + lab(cx[1], fy + 14, 'Faces');
    faceRows.forEach(([n, role, wts], i) => {
      const y = fy + 44 + i * pit;
      s += hr(P, cx[1], y, cw[1], hair) + t(P, { f: mono(n) ? 'm' : 'b', x: cx[1], y: y + 4, size: 16, wt: 500, h: n }) + t(P, { f: 'm', right: cx[1] + cw[1], y: y + 8, size: 12, h: wts }) + t(P, { x: cx[1], y: y + 26, size: 12, c: 'quiet', h: role });
    });
    s += hr(P, cx[1], fy + 44 + faceRows.length * pit, cw[1], hair) + t(P, { x: cx[1], y: fy + 44 + faceRows.length * pit + 12, w: cw[1], size: 12, c: 'quiet', html: rule(theme, 'money') });
    SP.forEach((n, i) => { const y = y0 + i * pit; s += hr(P, cx[2], y, cw[2], hair) + t(P, { f: 'm', x: cx[2], y: y + 14, size: 12, h: String(n) }) + rect(P, { x: cx[2] + 40, y: y + 16, w: n, h: 12, bg: K.ink }); });
    const ry = y0 + SP.length * pit;
    s += hr(P, cx[2], ry, cw[2], hair) + lab(cx[2], ry + 14, 'Radius');
    // four whole squares in a 2 x 2, the full border-radius on each; 26 is drawn at 64 because on 40 it would round off to the pill
    s += hr(P, cx[2], ry + 40, cw[2], hair);
    RD.forEach(([k, n], i) => {
      const px = cx[2] + (i % 2) * 192, py = ry + 56 + Math.floor(i / 2) * 76, big = n === 26, sz = big ? 64 : 40;
      s += rect(P, { x: px, y: py, w: sz, h: sz, bd: K.ink, st: `border-radius:${n}px` }) + t(P, { f: 'm', x: px + sz + 12, y: py + (big ? 8 : 12), w: 192 - sz - 20, size: 12, html: big ? `${k} ${n}<br>shown at 64` : `${k} ${n}` });
    });
    s += t(P, { x: cx[2], y: ry + 56 + 2 * 76 + 8, w: cw[2], size: 12, c: 'quiet', h: RADIUS_NOTE });
    return s;
  }
  // A4: colour runs full width, the share bar under it; type on the left below, space and radius on the right
  const pit = 40, W = B.w, X = B.x;
  s += body(P, { x: X, y: 176, w: 680, c: 'quiet', h: sentence });
  s += t(P, { x: X, y: 208, w: 680, size: 12, c: 'quiet', html: rule(theme, 'money') });
  s += lab(X, 248, 'Colour');
  colourRows.forEach(([n, role, hex], i) => {
    const y = 272 + i * pit;
    s += hr(P, X, y, W, hair) + sw(X, y + 10, hex) + t(P, { x: X + 36, y: y + 8, size: 16, h: n }) + t(P, { x: X + 240, y: y + 12, size: 12, c: 'quiet', html: role });
    s += t(P, { f: 'm', right: X + W, y: y + 12, size: 12, c: 'quiet', h: hex.toUpperCase() });
  });
  s += hr(P, X, 272 + colourRows.length * pit, W, hair) + t(P, { f: 'm', x: X, y: 272 + colourRows.length * pit + 10, size: 12, c: 'quiet', h: roleLine });
  s += share(X, 576, W) + t(P, { x: X, y: 656, w: W, size: 12, c: "quiet", h: theme.brand.misuseNote });
  const tw = 440, rx = X + tw + 40, rw = W - tw - 40;
  s += lab(X, 688, 'Type') + lab(rx, 688, 'Space, 8 px steps');
  [...U.map((u) => [u.name, `${u.size} / ${u.line} / ${u.weight}`, useHtml(u.use), false]), ...faceRows.map(([n, role, wts]) => [n, wts, esc(role), mono(n)])].forEach(([n, v, use, m], i) => {
    const y = 712 + i * pit;
    s += hr(P, X, y, tw, hair) + t(P, { f: m ? 'm' : 'b', x: X, y: y + 8, size: 16, wt: 500, h: n }) + t(P, { f: 'm', x: X + 136, y: y + 12, size: 12, h: v }) + t(P, { right: X + tw, y: y + 12, size: 12, c: 'quiet', html: use });
  });
  s += hr(P, X, 712 + (U.length + faceRows.length) * pit, tw, hair);
  SP.forEach((n, i) => { const y = 712 + i * 28; s += hr(P, rx, y, rw, hair) + t(P, { f: 'm', x: rx, y: y + 8, size: 12, h: String(n) }) + rect(P, { x: rx + 40, y: y + 10, w: n, h: 12, bg: K.ink }); });
  s += lab(rx, 896, 'Radius');
  // one row of four whole squares with the full border-radius; 26 is drawn at 64 because on 40 it would round off to the pill
  s += hr(P, rx, 920, rw, hair);
  let qx = rx;
  RD.forEach(([k, n]) => {
    const sz = n === 26 ? 64 : 40;
    s += rect(P, { x: qx, y: 936, w: sz, h: sz, bd: K.ink, st: `border-radius:${n}px` }) + t(P, { f: 'm', x: qx, y: 936 + 64 + 8, size: 12, html: n === 26 ? `${k} ${n}<br>at 64` : `${k}<br>${n}` });
    qx += sz + (n === 26 ? 20 : 12);
  });
  s += t(P, { x: rx, y: 1048, w: rw, size: 12, c: 'quiet', h: RADIUS_NOTE });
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
  s += t(P, { f: 'd', x: X, y: cy + yFig, size: 48, line: 48, c: K.money, h: '$4,180' }) + t(P, { x: X + 184, base: cy + yFig + 36, size: 16, c: 'quiet', h: 'set aside' });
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

// assets, Assets and exports: one cell for each tool no other page shows (Gradient, Icon, Emoji, 3D, Alt text, Aspect ratio, File converter).
// Wide: unequal things get unequal cells (Icon 5 columns, Gradient 3, 3D 4; Emoji 3, Alt text 5, Aspect 4; File converter across all 12). A4: two a row, the file table across the page. Each cell is a hairline box: tool name, a drawn demo, one caption.
const assets = page((P, B, a4, ctx, theme) => {
  const K = tk(theme), mk = theme.hooks.mark, S = (n) => sheet(theme, n); let s = '';
  const gap = 16, rowHs = a4 ? [226, 226, 226, 226] : [184, 168, 168], rowH = rowHs[0], unit = a4 ? (B.w - gap) / 2 : 84;
  const cells = a4
    ? [[0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1], [0, 2, 1], [1, 2, 1], [0, 3, 2]]
    : [[0, 0, 5], [5, 0, 3], [8, 0, 4], [0, 1, 3], [3, 1, 5], [8, 1, 4], [0, 2, 12]];
  const box = ([c, r, n]) => ({ x: B.x + c * (unit + gap), y: 96 + rowHs.slice(0, r).reduce((a, h) => a + h + gap, 0), w: a4 ? (n === 2 ? B.w : unit) : n * 84 + (n - 1) * gap, h: rowHs[r] });
  // wide: the caption sits on the foot of its cell at its real line count (12 px runs about 6.4 px a character), and the demo takes what is left
  const capLines = (b, text) => (a4 ? 2 : Math.ceil((text.length * 6.4) / (b.w - 32)));
  const cap = (b, text) => t(P, { x: b.x + 16, y: a4 ? b.y + b.h - 48 : b.y + b.h - 16 - 16 * capLines(b, text), w: b.w - 32, size: 12, c: 'quiet', h: text });
  const zone = (b) => ({ x: b.x + 16, y: b.y + 48, w: b.w - 32, h: b.h - 104 });
  const zoneW = (b, text) => ({ x: b.x + 16, y: b.y + 40, w: b.w - 32, h: b.h - 40 - 16 - 16 * capLines(b, text) - 8 });
  const demos = {
    gradient: (b, z) => {
      const gk = theme.source ? theme.rules.accentKey : 'Fern', bw = Math.floor(z.w / 7), y = z.y + Math.round((z.h - 80) / 2);
      ['200', '300', '400', '500', '600', '700', '800'].forEach((n, i) => { s += rect(P, { x: z.x + i * bw, y, w: i === 6 ? z.w - 6 * bw : bw, h: 56, bg: S(`${gk} ${n}`) }); });
      s += t(P, { f: 'm', x: z.x, y: y + 64, size: 12, c: 'quiet', h: `${gk} 200` }) + t(P, { f: 'm', right: z.x + z.w, y: y + 64, size: 12, c: 'quiet', h: `${gk} 800` });
    },
    icon: (b, z) => {
      let x = z.x; const base = z.y + Math.round((z.h + 96) / 2);
      [96, 48, 24].forEach((h) => {
        const m = Math.round(h * 0.6), o = Math.round((h - m) / 2);
        s += rect(P, { x, y: base - h, w: h, h, bg: K.ink, r: Math.round(h * 0.22), html: `<div class="a" style="left:${o}px;top:${o}px">${mk(m, K.paper, K.paper, 'ic' + h)}</div>` });
        x += h + 16;
      });
    },
    emoji: (b, z) => {
      const cw = Math.floor(z.w / 3), y = z.y + Math.round((z.h - 72) / 2);
      // the three status marks are flat discs in the sheet's own colours (Fern, Marigold, Clay), never the platform's colour emoji
      const paper = S('Paper 100'), ledger = S('Ledger 800');
      const sk = (bg, d) => (theme.source ? onFill(theme, bg) : d), pF = sk(S('Fern'), paper), lM = sk(S('Marigold'), ledger), pC = sk(S('Clay'), paper);
      const glyph = [
        [S('Fern'), `<path d="M14 25l7 7 14-15" fill="none" stroke="${pF}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`],
        [S('Marigold'), `<path d="M24 13v11l7 5" fill="none" stroke="${lM}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`],
        [S('Clay'), `<path d="M24 12v14" fill="none" stroke="${pC}" stroke-width="3.5" stroke-linecap="round"/><circle cx="24" cy="35" r="2.25" fill="${pC}"/>`],
      ];
      [['Lodged'], ['Due 28 Oct'], ['Late']].forEach(([w], i) => {
        const x = z.x + i * cw;
        s += rect(P, { x, y, w: 48, h: 48, html: `<svg width="48" height="48" viewBox="0 0 48 48"><circle cx="24" cy="24" r="24" fill="${glyph[i][0]}"/>${glyph[i][1]}</svg>` });
        s += t(P, { x, y: y + 56, size: 12, wt: 500, h: w });
      });
    },
    d3: (b, z) => {
      const h = Math.min(100, z.h), w = Math.round(h * 1.2), x = z.x + Math.round((z.w - w) / 2), y = z.y + Math.round((z.h - h) / 2);
      const side = S('Ledger 700'), face = S('Paper 50'), q = S('Ledger 800');
      if (theme.source) {
        // BL1a2: a customer's coin keeps the extrusion and carries their own mark on the top face, squashed to the ellipse's perspective
        const m = mk(60, K.ink, K.ink, 'coin').replace(/\swidth="[^"]*"/, ' x="-30" width="60"').replace(/\sheight="[^"]*"/, ' y="-30" height="60"');
        s += rect(P, { x, y, w, h, html: `<svg width="${w}" height="${h}" viewBox="0 0 120 100"><path d="M8 40v16a52 26 0 0 0 104 0V40z" fill="${side}"/><ellipse cx="60" cy="40" rx="52" ry="26" fill="${face}" stroke="${K.ink}" stroke-width="1.75"/><g transform="translate(60 40) scale(1 .5)">${m}</g></svg>` });
        return;
      }
      s += rect(P, { x, y, w, h, html: `<svg width="${w}" height="${h}" viewBox="0 0 120 100"><path d="M8 40v16a52 26 0 0 0 104 0V40z" fill="${side}"/><ellipse cx="60" cy="40" rx="52" ry="26" fill="${face}" stroke="${q}" stroke-width="1.75"/><path d="M60 40h52a52 26 0 0 0-52-26z" fill="${q}"/><path d="M8 40h104M60 14v52" stroke="${q}" stroke-width="1.75" fill="none"/></svg>` });
    },
    alt: (b, z) => {
      const ts = Math.min(96, z.h), y = z.y + Math.round((z.h - ts) / 2), m = Math.round(ts * 0.5), o = Math.round((ts - m) / 2);
      s += rect(P, { x: z.x, y, w: ts, h: ts, bg: K.ink, r: 12, html: `<div class="a" style="left:${o}px;top:${o}px">${mk(m, K.paper, K.paper, 'alt')}</div>` });
      s += t(P, { f: 'm', x: z.x + ts + 16, y, w: z.w - ts - 16, size: 12, h: theme.source ? `alt="${theme.brand.name} mark."` : 'alt="Quarterday mark. A circle cut into four quarters, one filled."' });
    },
    aspect: (b, z) => {
      // three frames to scale, each named with its pixel size inside it and edged in Ledger, so none is a grey void; the story frame reads sideways
      const h = Math.min(88, z.h, Math.floor((z.w - 24) / (1 + 9 / 16 + 16 / 9))), y = z.y + Math.round((z.h - h) / 2); let x = z.x;
      const inner = (txt, v) => `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font:12px ${theme.fonts.mono};color:${K.ink}${v ? ';writing-mode:vertical-rl' : ''}">${txt}</div>`;
      [['1080 x 1080', 1, 0], ['1080 x 1920', 9 / 16, 1], ['1920 x 1080', 16 / 9, 0]].forEach(([n, r, v]) => {
        const w = Math.round(h * r);
        s += rect(P, { x, y, w, h, bg: K.sunk, bd: K.ink, r: 4, html: inner(n, v) });
        x += w + 12;
      });
    },
    convert: (b, z) => {
      if (!a4) {
        const cw = Math.floor((z.w - 32) / 3);
        [['mark.svg', 'PNG, 1024 px', 'App icon'], ['mark.svg', 'PDF', 'Print'], ['post.png', 'JPG', 'Feed']].forEach((r, i) => {
          const x = z.x + i * (cw + 16), y = z.y + Math.round((z.h - 56) / 2);
          s += hr(P, x, y, cw, K.line) + t(P, { f: 'm', x, y: y + 8, w: cw, size: 12, h: `${r[0]} to ${r[1]}` }) + t(P, { x, y: y + 32, w: cw, size: 12, c: 'quiet', h: `Used for: ${r[2]}` });
        });
        return;
      }
      const rows = [['mark.svg', 'PNG, 1024 px', 'App icon'], ['mark.svg', 'PDF', 'Print'], ['post.png', 'JPG', 'Feed']], y = z.y + Math.round((z.h - 120) / 2), c = [0, Math.round(z.w * 0.32), Math.round(z.w * 0.7)];
      ['From', 'To', 'Used for'].forEach((h, i) => { s += t(P, { x: z.x + c[i], y: y + 4, size: 12, wt: 500, c: 'quiet', h }); });
      rows.forEach((r, i) => {
        const ry = y + 24 + i * 32;
        s += hr(P, z.x, ry, z.w, K.line);
        r.forEach((v, j) => { s += t(P, { f: j < 2 ? 'm' : 'b', x: z.x + c[j], y: ry + 8, size: 12, h: v }); });
      });
      s += hr(P, z.x, y + 120, z.w, K.line);
    },
  };
  [
    ['icon', 'Icon', 'App icon, 1024 x 1024 px, shown at 96, 48 and 24.'],
    ['gradient', 'Gradient', `${theme.brand.name} has no gradients. A blend is drawn as seven hard steps.`],
    ['d3', '3D', 'The mark as a coin. Flat fills, no shading, no light source.'],
    ['emoji', 'Emoji', 'One emoji for each status, always beside the words.'],
    ['alt', 'Alt text', 'Say what the picture shows, then stop.'],
    ['aspect', 'Aspect ratio', 'Three frames drawn to scale: post, story and slide.'],
    ['convert', 'File converter', 'Draw once, then convert for each place it goes.'],
  ].forEach(([key, name, caption], i) => {
    const b = box(cells[i]);
    s += rect(P, { x: b.x, y: b.y, w: b.w, h: b.h, bd: K.line, r: 12 });
    s += t(P, { x: b.x + 16, y: b.y + 16, size: 12, wt: 500, h: name });
    demos[key](b, a4 ? zone(b) : zoneW(b, caption));
    s += cap(b, caption);
  });
  return s;
}, { panel: false });

export const divider = dividerNew;
const overrides = { states, money, summary: summaryNew, 'type-use': typeUseNew, contents: contentsNew, who: whoNew, versions: versionsNew, weights: weightsNew, digital: digitalNew, misuse: misuseNew, contact: contactNew, assets };
export const pages = { contents, who, lines, voice, words, mark, versions, space, misuse, palette, system, tints, wheel, pairs, proportion, faces, weights, scale, 'type-use': typeUse, device, grid, imagery, digital, print, social, summary, contact, ...overrides };
