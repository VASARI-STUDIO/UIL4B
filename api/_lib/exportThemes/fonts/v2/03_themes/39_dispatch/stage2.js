// Dispatch restructure, stage 2: the three pages that are new in the Earthed book. `quote` and `invoice` are one A4 sheet each, drawn on the Conduit ground
// from the job card's header cells and the docket's ruled table; `van` is the van drawing split from `space`, three elevations to one scale.
// Copy: theme.brand.rs.paper (the amounts are fictional: a switchboard upgrade and two power points, AUD, GST included) and theme.brand.rs.van.
import { t, hr, rect, logo, esc } from '../../08_v2_book/lib/blocks.js';
import { C, D, QUIET, ew, stopSq } from './tokens.js';
import { mk, cell, mono, bigCaps, fit, INK, STOCK } from './pages.js';
import { HAIR } from './restyle.js';
import { vanView, VAN } from './fixtures.js';

const art = (h) => h.replace('class="a lg"', 'data-nocheck class="a lg"');
const money = (n) => { const [a, b] = n.toFixed(2).split('.'); return `$${a.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${b}`; };
// a numbered tag: the callouts on the right of a sheet carry the same number
const tag = (P, x, y, n, dark) => rect(P, { x, y, w: 20, h: 20, bg: dark ? C.docket : INK, st: 'display:flex;align-items:center;justify-content:center;', html: `<span style="font:12px ${P.theme.fonts.mono};color:${dark ? INK : C.docket}">${n}</span>` });

// ---------------------------------------------------------------- the sheet: header, job cells, cable run, ruled table, totals, the line, one closing row
function sheet(P, theme, x, y, W, H, key) {
  const PP = theme.brand.rs.paper, Q = PP[key], B = theme.brand, a4 = P.g.a4, quote = key === 'quote';
  const pad = 16, ix = x + pad, iw = W - 2 * pad, ex = ix + iw, hh = a4 ? 52 : 44, rh = a4 ? 44 : 40, cb = a4 ? 72 : 52, gap = a4 ? 8 : 6, actH = a4 ? 56 : 48, totH = a4 ? 52 : 44, gstH = a4 ? 24 : 22;
  const items = PP.items, sum = items.reduce((a, i) => a + i.price, 0), gst = Math.round((sum / 11) * 100) / 100, A = {};
  let s = rect(P, { x, y, w: W, h: H, bg: STOCK, bd: INK });
  // header: the lockup, the document word, the licence and phone
  s += art(logo(P, 'lockup', { x: ix, y: y + Math.round((hh - 24) / 2), h: 24, fg: INK, ac: INK, id: 'pp' + key }));
  s += bigCaps(P, { right: ex, y: y + 6, size: 16, line: 16, h: Q.word }) + t(P, { f: 'm', right: ex, y: y + 24, size: 12, c: QUIET, h: `${B.licence} · ${B.phone}` });
  s += hr(P, x, y + hh, W, INK);
  // job cells: two rows, the job and the site, then when, how long it holds, who
  const y1 = y + hh, y2 = y1 + rh, y3 = y2 + rh, w1 = Math.round(iw * 0.4), val = (cx, cy, v) => mono(P, cx + 8, cy + (a4 ? 20 : 19), v, { c: INK });
  const job = [[PP.job[0], B.rs.code], [PP.job[1], B.rs.fromTo[0][1]]];
  s += cell(P, ix, y1, ix + w1, y2, { label: job[0][0] }) + val(ix, y1, job[0][1]) + cell(P, ix + w1, y1, ex, y2, { label: job[1][0] }) + val(ix + w1, y1, job[1][1]);
  const w3 = Math.round(iw / 3);
  Q.row.forEach(([k, v], i) => { const a = ix + i * w3, b = i === 2 ? ex : a + w3; s += cell(P, a, y2, b, y3, { label: k }) + val(a, y2, v); });
  A.header = y1 + rh;
  // cable run: board to oven circuit, one 2 px line with two steps
  const yc = y3 + gap, mid = a4 ? 44 : 32, up = a4 ? 22 : 18, f = theme.fonts.mono, L = (px, py, an, str) => `<text x="${px}" y="${py}" text-anchor="${an}" font-family="${f}" font-size="12" fill="${QUIET}">${esc(str)}</text>`;
  const x1 = Math.round(iw * 0.3), x2 = Math.round(iw * 0.7);
  const run = `<rect x="0" y="${mid - 5}" width="10" height="10" fill="${C.asphalt}"/><path d="M10 ${mid} H${x1} V${mid - up} H${x2} V${mid} H${iw - 30}" fill="none" stroke="${C.asphalt}" stroke-width="2"/>`
    + `<rect x="${iw - 30}" y="${mid - 10}" width="30" height="20" fill="none" stroke="${C.asphalt}" stroke-width="2"/><rect x="${iw - 24}" y="${mid - 4}" width="8" height="8" fill="${C.asphalt}"/><rect x="${iw - 12}" y="${mid - 4}" width="8" height="8" fill="${C.asphalt}"/>`
    + L(0, cb - 2, 'start', PP.run.from) + L(iw, cb - 2, 'end', PP.run.to) + L(Math.round((x1 + x2) / 2), mid - up - 6, 'middle', PP.run.len);
  s += rect(P, { x: ix, y: yc, w: iw, h: cb, html: `<svg width="${iw}" height="${cb}" viewBox="0 0 ${iw} ${cb}">${run}</svg>` });
  A.cable = yc + cb / 2;
  // bottom up: the closing row, the line, the totals; the table takes what is left
  const actY = y + H - 12 - actH, lineY = actY - 8 - 32, totY = lineY - 8 - totH, gstY = totY - gstH, ty = yc + cb + gap, rowsTop = ty + 20, rowH = Math.floor((gstY - rowsTop) / items.length);
  s += hr(P, x + pad, ty, iw, INK) + hr(P, x + pad, ty + 20, iw, INK);
  s += mono(P, ix, ty + 2, PP.heads[0]) + mono(P, ix + 28, ty + 2, PP.heads[1]) + t(P, { f: 'm', right: ex, y: ty + 2, size: 12, c: QUIET, h: PP.heads[2] });
  items.forEach((it, i) => {
    const ry = rowsTop + i * rowH, fs = a4 ? 16 : 12, fl = a4 ? 24 : 16, top = ry + Math.max(6, Math.floor((rowH - fl - 22) / 2));
    if (i) s += hr(P, ix, ry, iw, HAIR);
    s += mono(P, ix, top + (a4 ? 4 : 0), String(i + 1).padStart(2, '0'), { c: QUIET }) + t(P, { x: ix + 28, y: top, w: iw - 28 - 80, size: fs, line: fl, c: INK, h: quote ? it.quote : it.done });
    s += t(P, { f: 'm', right: ex, y: top + (a4 ? 4 : 0), size: 12, c: INK, h: money(it.price) });
    s += mono(P, ix + 28, top + fl + 6, `${it.t[0]} TO ${it.t[1]}${!quote && it.read ? '  ' + it.read : ''}`, { c: QUIET });
  });
  A.figures = rowsTop + (rowH * items.length) / 2;
  s += hr(P, ix, gstY, iw, INK) + mono(P, ix, gstY + 4, PP.gst) + t(P, { f: 'm', right: ex, y: gstY + 4, size: 12, c: INK, h: money(gst) });
  s += hr(P, ix, totY, iw, HAIR) + mono(P, ix, totY + Math.round((totH - 16) / 2), PP.total) + bigCaps(P, { right: ex, y: totY + Math.round((totH - 32) / 2), size: 24, line: 32, h: money(sum) });
  A.total = totY + totH / 2;
  s += t(P, { f: 'm', x: ix, y: lineY, w: iw, size: 12, line: 16, c: QUIET, h: Q.line });
  s += cell(P, ix, actY, ex, actY + actH, { label: Q.act }) + mono(P, ix + 8, actY + (a4 ? 26 : 22), Q.actText, { c: INK });
  if (quote) s += stopSq(P, ex - 24, actY + actH / 2, C.signal, 16);   // the only Signal on the page
  A.act = actY + actH / 2;
  return { s, A, sum, gst };
}

// ---------------------------------------------------------------- the job line as a strip: where this sheet sits (cur), Signal on the sign-off when sig
function strip(P, theme, x, y, w, h, cur, sig, caption) {
  const STOPS = theme.brand.rs.stops, n = STOPS.length, x0 = x + 40, x1 = x + w - 40, ly = y + 68, pitch = (x1 - x0) / (n - 1);
  let s = rect(P, { x, y, w, h, bg: C.asphalt }) + mono(P, x + 16, y + 14, caption, { c: D.quiet }) + rect(P, { x: x0, y: ly - 1, w: x1 - x0, h: 2, bg: C.line });
  STOPS.forEach(([tm, ev], i) => {
    const cx = x0 + i * pitch, on = i === cur, c = on ? (sig ? C.signal : D.ink) : C.line;
    s += stopSq(P, cx, ly, c, on ? 16 : 8) + t(P, { f: 'm', x: cx - 24, w: 48, ta: 'center', y: ly + 20, size: 12, c: D.ink, h: tm });
    s += t(P, { x: cx - pitch / 2 + 4, w: pitch - 8, ta: 'center', y: ly + 44, size: 16, line: 24, wt: 500, c: on ? D.ink : D.quiet, h: ev });
  });
  return s;
}

// The quote and the invoice share one layout: the sheet on the left, then the figure, four numbered callouts and the job line strip
const paper = (key) => mk((P, { g, a4, X }, ctx, theme) => {
  const PP = theme.brand.rs.paper, Q = PP[key], quote = key === 'quote';
  const sx = g.col(0), sy = 96, SW = a4 ? 470 : 384, SH = a4 ? 740 : 544, rx = a4 ? sx + SW + 24 : X(5), rw = g.right - rx;
  const { s: sh, A, sum, gst } = sheet(P, theme, sx, sy, SW, SH, key);
  let s = sh;
  const at = quote ? [A.header, A.cable, A.figures, A.act] : [A.header, A.figures, A.total, null];
  at.forEach((ay, i) => { if (ay != null) s += tag(P, sx + SW - 10, Math.round(ay - 10), i + 1); });
  // the figure: the total, big on 16:9
  const fz = fit(money(sum), rw, a4 ? [g.display(64), 24] : [g.display(64), 48, 24]);
  if (!a4) {
    s += bigCaps(P, { x: rx, y: sy, size: fz, line: fz + 8, h: money(sum) }) + mono(P, rx, sy + fz + 16, `${PP.aud}  ${money(gst)}`, { c: QUIET });
  }
  // callouts
  const cw = a4 ? rw : Math.floor((rw - 32) / 2), top = a4 ? sy : sy + fz + 56, pitch = a4 ? Math.floor(SH / 4) : 120;
  Q.callouts.forEach(([head, text], i) => {
    const cx = a4 ? rx : rx + (i % 2) * (cw + 32), cy = a4 ? top + i * pitch : top + Math.floor(i / 2) * pitch;
    s += hr(P, cx, cy, cw, INK) + tag(P, cx, cy + 12, i + 1, false) + mono(P, cx + 32, cy + 14, head, { c: QUIET });
    s += t(P, { x: cx + 32, y: cy + 36, w: cw - 32, size: 16, line: 24, c: INK, h: text });
  });
  // the job line strip: the quote is stop 1 of 5; the invoice closes the line at 10:14
  const ph = 150, py = a4 ? sy + SH + 32 : sy + SH - ph, px = a4 ? sx : rx, pw = a4 ? g.inner : rw, cur = quote ? 0 : 3;
  s += strip(P, theme, px, py, pw, ph, cur, !quote, Q.strip);
  if (!quote) s += tag(P, px + pw - 36, py + 12, 4, true);
  return s;
});
export const quote = paper('quote');
export const invoice = paper('invoice');

// ---------------------------------------------------------------- van: three elevations to one scale, a spec column
export const van = mk((P, { g, a4, X }, ctx, theme) => {
  const B = theme.brand, rs = B.rs, V = rs.van, S = rs.space.van, STOPS = rs.stops, s0 = a4 ? 0.13 : 0.11;
  const o = { name: B.name, rows: rs.lines.rows, phone: B.phone, licence: B.licence, stops: STOPS.map(([tm]) => tm), sig: STOPS.findIndex(([, ev]) => ev === rs.signalStop), labels: { seam: S.seam, handle: S.handle, sill: S.sill, x: 'X' }, fs: a4 ? 14 : 12 };
  const x0 = g.col(0), lockW = Math.round((VAN.lock * 1.28 + ew(B.name, Math.round(0.62 * VAN.lock))) / 10) * 10;
  const left = vanView(P, 'left', s0, o), right = vanView(P, 'right', s0, o), rear = vanView(P, 'rear', s0, { ...o, labels: { ...o.labels, x: '', handle: '' } });
  const at = a4 ? { l: 108, r: 416, d: 724, rx: x0, lab: [96, 404, 712] } : { l: 112, r: 388, d: 112, rx: x0 + left.w + 40, lab: [96, 372, 96] };
  let s = mono(P, x0, at.lab[0], V.views[0], { c: QUIET }) + rect(P, { x: x0, y: at.l, w: left.w, h: left.h, html: left.svg });
  s += mono(P, x0, at.lab[1], V.views[1], { c: QUIET }) + rect(P, { x: x0, y: at.r, w: right.w, h: right.h, html: right.svg });
  s += mono(P, at.rx, at.lab[2], V.views[2], { c: QUIET }) + rect(P, { x: at.rx, y: at.d, w: rear.w, h: rear.h, html: rear.svg });
  // the scale bar: 1 m, drawn at the same scale as the vans
  const bw = Math.round(1000 * s0), bx = a4 ? x0 + rear.w + 40 : at.rx, by = a4 ? 1016 : 588;
  s += rect(P, { x: bx, y: by, w: bw / 2, h: 8, bg: INK }) + rect(P, { x: bx + bw / 2, y: by, w: bw / 2 + 1, h: 8, bd: INK });
  [['0', 0], ['500', bw / 2], ['1000 MM', bw]].forEach(([l, dx], i) => { s += t(P, { f: 'm', x: bx + dx - (i === 0 ? 0 : i === 1 ? 10 : 28), y: by + 14, size: 12, c: QUIET, h: l }); });
  s += mono(P, bx, by - 24, V.scale, { c: QUIET });
  // the spec column
  const sx = a4 ? x0 + rear.w + 40 : X(9), sw = a4 ? g.right - sx : g.span(3), sy = a4 ? 724 : 96, rp = a4 ? 68 : 120;
  V.spec.forEach(([k, v], i) => {
    const y = sy + i * rp;
    s += hr(P, sx, y, sw, INK) + mono(P, sx, y + 10, k, { c: QUIET }) + t(P, { x: sx, y: y + 30, w: sw, size: 16, line: 24, c: INK, h: v.replace('{w}', lockW.toLocaleString('en-AU')) });
  });
  return s;
});
