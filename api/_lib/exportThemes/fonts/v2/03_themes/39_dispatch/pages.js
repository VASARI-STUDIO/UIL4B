// Dispatch page layouts (PLAN 2.2 and 4): every content page is a job card form. 1 px Asphalt rules close into cells, every cell carries a numbered
// field label (Plex Mono 12, capitals) in its top-left corner, and the cells run edge to edge across the live area. Head: a ruled header box
// (y 24 to 72). Foot: a ruled box that closes the form (y 672 to 704 on 16:9) with the job line, the folio and a 24 px barcode.
// Library pages (words, mark, versions, ...) keep their layout and take the same head and foot through wrapLib.
import { kit, frame, t, rect, hr, esc } from '../../08_v2_book/lib/blocks.js';
import { defaults } from '../../08_v2_book/lib/pages.js';
import { C, D, QUIET, pad2, folioTime, ew, bars } from './tokens.js';

export const INK = C.asphalt, STOCK = C.docket;
export const geo = (P) => { const g = P.g; return { g, a4: g.a4, X: (n) => (n >= g.cols ? g.right : g.col(n)), Y: (r) => (r >= g.rows ? g.liveBottom : g.row(r)) }; };
export const fit = (s, maxW, sizes) => sizes.find((z) => ew(s, z) <= maxW) ?? sizes[sizes.length - 1];

// One form cell from edge to edge (the border is shared with a neighbour that starts on the same edge)
export function cell(P, x0, y0, x1, y1, o = {}) {
  let s = rect(P, { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, bg: o.bg === undefined ? STOCK : o.bg, bd: o.bd === null ? null : o.bd || INK, st: o.st });
  if (o.label) s += t(P, { f: 'm', x: x0 + 8, y: y0 + 6, size: 12, c: o.lc || QUIET, html: (o.no ? `${o.no}&nbsp;&nbsp;` : '') + esc(o.label) });
  return s;
}
export const mono = (P, x, y, h, o = {}) => t(P, { f: 'm', x, y, size: 12, c: o.c || QUIET, h, ...o });
export const body = (P, x, y, w, h, o = {}) => t(P, { x, y, w, size: P.g.body.size, line: 24, c: INK, h, ...o });
export const lead = (P, x, y, w, h, o = {}) => t(P, { x, y, w, size: P.g.lead.size, line: P.g.lead.line, c: INK, h, ...o });
export const bigCaps = (P, o) => t(P, { f: 'd', c: INK, ...o });

// ---------------------------------------------------------------- head and foot
const secLabel = (ctx) => (ctx.secNo ? `${pad2(ctx.secN)}-${ctx.secNo.split('.')[1]}` : '00-0');
// Restyle 1 Dec: one mono line over a hairline for the head; the foot is the job line, a hairline with one 8 px stop where this page sits.
export function headBox(P) {
  const { g } = geo(P), ctx = P.ctx, B = P.theme.brand;
  const line = `${ctx.secName ? `${secLabel(ctx)} ${ctx.secName.toUpperCase()} · ` : ''}${(P.theme.titles?.[ctx.id] || ctx.title).toUpperCase()} · ${B.docNo}`;   // front matter: the title alone
  return t(P, { f: 'm', x: g.col(0), base: g.headBase, size: 12, c: INK, h: line }) + hr(P, g.col(0), g.headY, g.inner, INK);
}
export function footBox(P) {
  const { g } = geo(P), ctx = P.ctx, B = P.theme.brand, mid = ctx.free ? 'MADE WITH UI L4B' : (ctx.secName || 'FRONT').toUpperCase();
  const c = P.T.ink, sx = g.margin + Math.round(((g.inner - 8) * (ctx.folio - 1)) / Math.max(1, ctx.total - 1));
  let s = hr(P, g.col(0), g.footY, g.inner, c) + rect(P, { x: sx, y: g.footY - 4, w: 8, h: 8, bg: c });
  s += t(P, { f: 'm', x: g.col(0), base: g.footBase, size: 12, c, h: `${B.name.toUpperCase()} VISUAL GUIDELINES` });
  s += t(P, { f: 'm', x: g.footMidX, base: g.footBase, size: 12, c, h: mid });
  s += t(P, { f: 'm', right: g.right, base: g.footBase, size: 12, c, h: `PAGE ${ctx.folio} OF ${ctx.total}` });
  return s;
}
// A Dispatch-owned page: build(P, G, ctx, theme) returns the body; head and foot are added here (foot last, so it crops what runs under it)
export const mk = (build, o = {}) => (theme, size, ctx) => {
  const P = kit(theme, size, ctx, o.dark ? theme.darkGround : o.ground || theme.ground);
  return frame(P, build(P, geo(P), ctx, theme) + (o.head === false ? '' : headBox(P)) + footBox(P), { head: false, foot: false });
};
// A library page with the Dispatch head and foot swapped in. Throws if the library's head or foot shape ever changes.
export const wrapLib = (fn) => (theme, size, ctx) => {
  const html = fn(theme, size, ctx), P = kit(theme, size, ctx, theme.ground);
  const h = /^(<section[^>]*>)<div class="a hl"[^>]*><\/div><div class="t head-no"[^>]*>[^<]*<\/div><div class="t head-title"[^>]*>[^<]*<\/div>/;
  const f = /<div class="a hl"[^>]*><\/div><div class="t"[^>]*>[^<]*<\/div><div class="t"[^>]*>[^<]*<\/div><div class="t folio"[^>]*>[^<]*<\/div><\/section>$/;
  if (!h.test(html) || !f.test(html)) throw new Error(`Dispatch: cannot swap head and foot on ${ctx.id}`);
  return html.replace(h, '$1').replace(f, () => headBox(P) + footBox(P) + '</section>');
};

// ---------------------------------------------------------------- cover (kept from the first build, with the form foot)
const cover = mk((P, { g, a4 }, ctx, theme) => {
  const B = theme.brand, big = g.display(96);
  const sz = a4 ? (ew('Guidelines', g.display(144)) <= g.inner ? g.display(144) : big) : big, line = sz + 8;
  let s = bigCaps(P, { x: g.col(0), base: 160, size: sz, line, h: B.name });
  s += bigCaps(P, { x: g.col(0), base: 160 + line, size: sz, line, c: P.T.soft, h: 'Visual' });
  s += bigCaps(P, { x: g.col(0), base: 160 + 2 * line, size: sz, line, c: P.T.soft, h: 'Guidelines' });
  const bx = a4 ? g.col(3) : g.col(8), bw = a4 ? g.span(3) : g.span(4), by = a4 ? 960 : 568;
  s += bars(P, bx, by, bw, 64, B.docNo + ' ' + B.version, INK);   // the cover is the one page of the book that carries a real job barcode, with the contents
  s += mono(P, bx, by + 72, B.version, { c: INK });
  return s;
}, { head: false, ground: C.signal });

// ---------------------------------------------------------------- contents: the job sheet
const contents = mk((P, { g, a4, X }, ctx, theme) => {
  const B = theme.brand, secs = ctx.sections, n = secs.length;
  const y0 = 96, headH = a4 ? 96 : 80, colH = 24, totH = a4 ? 160 : 84, yh = y0 + headH, yr = yh + colH, rowMax = a4 ? 96 : 1e4, yb = Math.min(g.liveBottom - totH, yr + n * rowMax); // A4 rows never stretch past the Pro row height (Free has fewer sections)
  const ry = (i) => yr + Math.round(((yb - yr) * i) / n);
  let s = '';
  // header box: the document, the shipper, the code
  const hx = a4 ? [0, 3, 6] : [0, 6, 9, 12];
  s += cell(P, X(hx[0]), y0, X(hx[1]), yh, { no: '1', label: B.rs.contents.doc });
  s += bigCaps(P, { x: X(0) + 12, base: y0 + (a4 ? 78 : 68), size: g.display(48), line: g.display(48), h: B.rs.contents.title });
  if (!a4) {
    s += cell(P, X(6), y0, X(9), yh, { no: '2', label: B.rs.contents.party });
    s += t(P, { x: X(6) + 8, y: y0 + 26, size: 16, line: 24, wt: 500, c: INK, h: B.name });
    s += mono(P, X(6) + 8, y0 + 52, B.rs.contents.role);
  }
  s += cell(P, X(hx[hx.length - 2]), y0, g.right, yh, { no: a4 ? '2' : '3', label: B.rs.contents.docNo });
  s += bars(P, X(hx[hx.length - 2]) + 8, y0 + 28, g.right - X(hx[hx.length - 2]) - 16, a4 ? 40 : 36, B.docNo, INK);
  // column heads
  const cx = a4 ? [0, 1, 3, 4, 5, 6] : [0, 1, 7, 8, 10, 12], heads = B.rs.contents.heads;
  heads.forEach((h, i) => { s += cell(P, X(cx[i]), yh, X(cx[i + 1]), yr, { bg: INK, bd: INK, no: String(i + 1), label: h, lc: D.ink }); });
  // one row per section
  secs.forEach((sc, i) => {
    const a = ry(i), b = ry(i + 1), my = (a + b) / 2, count = sc.to - sc.from + 1;
    cx.slice(0, 5).forEach((c, j) => { s += cell(P, X(c), a, X(cx[j + 1]), b, { bg: STOCK }); });
    s += mono(P, X(0) + 8, my - 8, `${B.rs.contents.prefix}-${pad2(sc.n)}`, { c: INK });
    const iw = X(cx[2]) - X(cx[1]) - 24, isz = fit(sc.name, iw, [24, 16]);
    s += bigCaps(P, { x: X(1) + 12, base: my + (isz === 24 ? 9 : 6), size: isz, line: isz === 24 ? 32 : 24, h: sc.name });
    s += bigCaps(P, { x: X(cx[2]) + 12, base: my + 9, size: 24, line: 32, h: pad2(count) });
    s += mono(P, X(cx[3]) + 8, my - 8, `${pad2(sc.from)} TO ${pad2(sc.to)}`, { c: INK });
    s += bigCaps(P, { x: X(cx[4]) + 12, base: my + 9, size: 24, line: 32, h: folioTime(sc.from) });
  });
  // totals
  // totals: one rule, the note, the count (no boxes, one barcode on the page: the document number above)
  s += hr(P, X(0), yb, g.inner, INK);
  s += t(P, { x: X(0), y: yb + 16, w: a4 ? g.span(4) : g.span(7), size: 16, line: 24, c: INK, h: B.contentsLead });
  s += mono(P, g.right - 200, yb + 16, B.rs.contents.total, { c: QUIET, right: g.right });
  s += bigCaps(P, { right: g.right, y: yb + 36, size: 24, line: 32, h: pad2(ctx.total) });
  return s;
});

// ---------------------------------------------------------------- voice: the updates as a table, the job line down the TIME column
// times, heads and the note under the table are theme.brand.rs.voice
const voice = mk((P, { g, a4, X }, ctx, theme) => {
  const V = theme.brand.voice, VR = theme.brand.rs.voice;
  const cx = a4 ? [0, 1, 4, 6] : [0, 2, 7, 12], hh = 40, y0 = 96, top = y0 + hh, bot = g.liveBottom - (a4 ? 96 : 64), n = V.length;
  const ry = (i) => top + Math.round(((bot - top) * i) / n);
  let s = '';
  VR.heads.forEach((h, i) => { s += cell(P, X(cx[i]), y0, X(cx[i + 1]), top, { bg: INK, bd: INK, no: String(i + 1), label: h, lc: D.ink }); });
  const rx = X(0) + 28;
  s += rect(P, { x: rx - 1, y: top, w: 2, h: ry(n - 1) + (ry(n) - ry(n - 1)) / 2 - top, bg: INK });
  V.forEach((v, i) => {
    const a = ry(i), b = ry(i + 1), my = (a + b) / 2, last = i === n - 1;
    [0, 1, 2].forEach((j) => { s += cell(P, X(cx[j]), a, X(cx[j + 1]), b, { bg: j === 0 && last ? C.signal : STOCK }); });
    s += rect(P, { x: rx - (last ? 8 : 4), y: my - (last ? 8 : 4), w: last ? 16 : 8, h: last ? 16 : 8, bg: INK });
    s += t(P, { f: 'm', x: rx + 24, base: my + 4, size: 12, c: INK, h: VR.times[i] });
    const sw = X(cx[2]) - X(cx[1]) - 32, ss = a4 ? 22 : 24, sl = 32;
    const nl = Math.min(3, Math.ceil(ew(v.t, ss) / sw));
    s += bigCaps(P, { x: X(cx[1]) + 16, y: my - (nl * sl) / 2, w: sw, size: ss, line: sl, h: v.t });
    s += lead(P, X(cx[2]) + 16, my - (Math.ceil((v.ex.length * (a4 ? 10 : 11)) / (X(cx[3]) - X(cx[2]) - 32)) * 32) / 2, X(cx[3]) - X(cx[2]) - 32, v.ex);
  });
  if (!a4) {
    s += cell(P, X(0), bot, X(7), g.liveBottom, { no: '4', label: VR.note }) + t(P, { x: X(0) + 8, y: bot + 26, size: 16, line: 24, c: INK, h: VR.noteText });
    s += cell(P, X(7), bot, g.right, g.liveBottom, { no: '5', label: VR.rule }) + t(P, { x: X(7) + 8, y: bot + 26, size: 16, line: 24, c: INK, h: VR.ruleText });
  } else {
    s += cell(P, X(0), bot, g.right, g.liveBottom, { no: '4', label: VR.note });
    s += t(P, { x: X(0) + 8, y: bot + 30, w: g.inner - 16, size: 15, line: 24, c: INK, h: VR.noteTextA4 });
    // restyle: no barcode on the scan note
  }
  return s;
});

// ---------------------------------------------------------------- faces: a type docket
const faces = mk((P, { g, a4, X, Y }, ctx, theme) => {
  const F3 = theme.faceInfo, T = theme.fonts, B = theme.brand, ps = a4 ? g.display(400) : 240;
  const spec = [{ f: T.display, w: 800, tx: 'AG', no: 'DISPLAY' }, { f: T.body, w: 400, tx: 'Ag', no: 'TEXT' }, { f: T.mono, w: 400, tx: 'Ag', no: 'TIMES AND CODES' }];
  let s = '';
  spec.forEach((sp, i) => {
    const info = F3[i];
    const bx0 = a4 ? X(0) : X(i * 4), bx1 = a4 ? g.right : X(i * 4 + 4), by0 = a4 ? Math.round(96 + (952 * i) / 3) : 96, by1 = a4 ? Math.round(96 + (952 * (i + 1)) / 3) : 648;
    s += cell(P, bx0, by0, bx1, by1, { no: String(i + 1), label: sp.no });
    // the specimen sits in its own box and is cropped by it
    const sx = bx0 + 1, sy = by0 + 28, sw = a4 ? 350 : bx1 - bx0 - 1, sh = a4 ? by1 - by0 - 40 : 272;
    const pz = i === 0 ? Math.floor((ps * (sw - 24)) / ew('AG', ps)) : ps;
    s += rect(P, { x: sx, y: sy, w: sw, h: sh, st: 'overflow:hidden', html: `<div data-bleed class="a" style="left:${a4 ? 12 : 16}px;top:${a4 ? 4 : 8}px;white-space:nowrap;font:${sp.w} ${pz}px/${pz}px ${sp.f};letter-spacing:0;color:${INK}">${sp.tx}</div>` });
    const fx = a4 ? bx0 + 366 : bx0 + 12, fw = a4 ? bx1 - fx - 12 : bx1 - bx0 - 24, fy = a4 ? by0 + 28 : sy + sh + 16;
    s += t(P, { f: i === 0 ? 'd' : i === 2 ? 'm' : 'b', x: fx, y: fy, w: fw, size: a4 ? 15 : 16, line: 24, wt: i === 0 ? 800 : 400, ls: 0, c: INK, h: B.faceSample });
    const rows = [['FAMILY', info.family], ['WEIGHTS', info.weights], ['SOURCE', info.source], ['LICENCE', info.licence]], rh = a4 ? 44 : 44, ry0 = by1 - rows.length * rh;
    rows.forEach(([k, v], j) => {
      const yy = (a4 ? by1 - 12 - rows.length * rh : ry0) + j * rh;
      s += cell(P, fx - (a4 ? 0 : 12), yy, a4 ? bx1 - 12 : bx1, yy + rh, { no: `${i + 1}${'ABCD'[j]}`, label: k });
      s += t(P, { x: fx - (a4 ? 0 : 12) + 8, y: yy + 22, w: fw, size: 12, c: INK, wt: 500, h: v });
    });
  });
  return s;
});

// ---------------------------------------------------------------- reference pages: library layouts, Dispatch head and foot
const LIB = ['words', 'mark', 'versions', 'space', 'misuse', 'system', 'tints', 'wheel', 'pairs', 'proportion', 'scale', 'type-use', 'device', 'grid', 'imagery', 'digital'];
export const pages = { cover, contents, voice, faces };
export const libPages = () => Object.fromEntries(LIB.map((id) => [id, wrapLib(defaults[id])]));
