// Fieldwork part 2 (PLAN 2.5): faces, weights, mark, space, summary, digital, print, social. 16:9 and A4 each.
// Same rules as pages.js: modules on the grid, a colour field per module, flush left, clauses numbered by section.page.item, mono for every value.
import { logo, logoHtml } from '../../08_v2_book/lib/blocks.js';
import { cmykText } from '../../08_v2_book/lib/tones.js';
import { rect, t, hr, kit, C, tn, meter, scaleX, clause, rows, fwFrame } from './tokens.js';
import { fieldName } from './pages4.js';

// Logos carry their own type sizes, so the audit skips them (data-nocheck).
const lg = (P, kind, o) => logo(P, kind, o).replace('class="a lg"', 'class="a lg" data-nocheck');

// A clause with its body under it: rule, number, title, then the text at the body size.
const clauseBody = (P, o) => clause(P, o) + t(P, { x: o.x, y: o.y + 40, w: o.w, size: o.size ?? P.g.body.size, line: 24, c: (o.T || P.T).ink, h: o.body });

// A leader: from (x0, y0) along to xe, up or down to y1, then along to x1. A square at the start. Ink, 1 px.
function leader(P, { x0, y0, xe, x1, y1 }) {
  const c = P.T.ink;
  let s = rect(P, { x: x0 - 2, y: y0 - 2, w: 5, h: 5, bg: c });
  if (Math.abs(y1 - y0) < 1) return s + hr(P, x0, y0, x1 - x0, c);
  s += hr(P, x0, y0, xe - x0 + 1, c) + rect(P, { x: xe, y: Math.min(y0, y1), w: 1, h: Math.abs(y1 - y0) + 1, bg: c }) + hr(P, xe, y1, x1 - xe, c);
  return s;
}

// ---------------------------------------------------------------- faces: the specimen as three cropped rows, a Lilac module with the family table as clauses 4.1.1 to 4.1.3
export function faces(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, T = tn(C.lilac), F = theme.faceInfo, d = theme.fonts.display;
  const sz = a4 ? 120 : 144, pitch = a4 ? 168 : 184, mx = g.col(0), mw = a4 ? g.inner : g.span(8), mh = pitch * 3;
  const defs = [['Capitals', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 400], ['Lower case', 'abcdefghijklmnopqrstuvwxyz', 500], ['Figures', '0123456789 .,;:!?', 700]];
  let spec = '';
  defs.forEach(([nm, txt, wt], i) => {
    spec += `<div class="a" style="left:0;top:${i * pitch}px;width:${mw}px;height:1px;background:${C.ink}"></div>`;
    spec += `<div class="t" style="left:24px;top:${i * pitch + 12}px;white-space:nowrap;font:400 12px/16px ${theme.fonts.mono};color:${P.T.quiet}">${wt}  ${nm}</div>`;
    spec += `<div class="t" data-bleed style="left:24px;top:${i * pitch + 28}px;white-space:nowrap;font:${wt} ${sz}px/${sz + 8}px ${d};letter-spacing:-0.02em;color:${C.ink}">${txt}</div>`;
  });
  let s = rect(P, { x: mx, y: 96, w: mw, h: mh, bd: 'hair', st: 'overflow:hidden', html: spec });
  const fx = a4 ? g.col(0) : g.col(8), fy = a4 ? 96 + mh + 32 : 96, fw = a4 ? g.inner : g.span(4), fh = a4 ? 1048 - fy : 552;
  s += rect(P, { x: fx, y: fy, w: fw, h: fh, bg: C.lilac });
  const cx = fx + 24, cw = fw - 48, y0 = fy + (a4 ? 80 : 96), pt = a4 ? 104 : 152;
  s += t(P, { x: cx, y: fy + 24, w: cw, size: g.body.size, line: 24, wt: 500, c: T.ink, h: theme.brand.faceSample });
  const items = F.map((f, i) => [`4.1.${i + 1}`, f.family, `${f.role}. Weights ${f.weights}. ${f.source}.`]).concat([['4.1.3', 'Licence', 'Both faces are under the SIL Open Font Licence 1.1.']]);
  items.forEach(([no, title, body], i) => { s += clauseBody(P, { x: cx, y: y0 + i * pt, w: cw, no, title, body, T, rc: T.ink }); });
  return fwFrame(P, s);
}

// ---------------------------------------------------------------- mark: the 9 x 9 grid on a Clay field with unit axes, the rules as clauses 2.1.1 to 2.1.4
export function mark(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, T = tn(C.clay), M = theme.markGrid, H = a4 ? 504 : 432, u = H / M.n;
  const fx = g.col(0), fy = 96, fw = a4 ? g.inner : g.span(8), fh = a4 ? 600 : 552, mx = fx + (a4 ? 48 : 72), my = fy + 48;
  let s = rect(P, { x: fx, y: fy, w: fw, h: fh, bg: C.clay });
  for (let i = 0; i <= M.n; i++) {
    const p = u * i;
    s += rect(P, { x: mx, y: my + p, w: H + 1, h: 1, bg: T.hair }) + rect(P, { x: mx + p, y: my, w: 1, h: H, bg: T.hair });
    s += t(P, { f: 'm', right: mx - 14, base: my + p + 4, size: 12, c: T.ink, h: String(M.n - i) });
    if (i) s += t(P, { f: 'm', x: mx + p - 4, y: my + H + 10, size: 12, c: T.ink, h: String(i) });
  }
  s += lg(P, 'symbol', { x: mx, y: my, h: H, fg: C.ink });
  s += t(P, { f: 'm', x: mx, y: my + H + 10, size: 12, c: T.ink, h: '0' });
  const nx = mx + H + 32;
  [[`${M.n} x ${M.n} units`, T.ink], [`1 unit = ${u} px`, T.ink], [`at ${H} px`, T.quiet]].forEach(([v, c], i) => { s += t(P, { f: 'm', x: nx, y: my + i * 16, size: 12, c, h: v }); });
  const items = [['2.1.1', 'Grid', `Nine by nine units. One unit is ${u} px at ${H} px.`], ['2.1.2', 'Bars', 'Five bars, one unit wide and one apart.'], ['2.1.3', 'Heights', 'Nine, seven, five, three and one units, left to right.'], ['2.1.4', 'Colour', 'Ink, never a field.']];
  if (!a4) {
    // The empty right of the field carries the measured heights: bar, units, px.
    s += rows(P, { x: nx, y: my + 72, w: fx + fw - 24 - nx, T, rows: [9, 7, 5, 3, 1].map((v, i) => [`Bar ${i + 1}`, `${v} u, ${v * u} px`]) });
    const cx = g.col(8), cw = g.span(4);
    s += t(P, { x: cx, y: 96, w: cw, size: g.body.size, line: 24, h: theme.brand.markNote });
    items.forEach(([no, title, body], i) => { s += clauseBody(P, { x: cx, y: 264 + i * 96, w: cw, no, title, body }); });
  } else {
    s += t(P, { x: g.col(0), y: fy + fh + 32, w: g.span(5), size: g.body.size, line: 24, h: theme.brand.markNote });
    items.forEach(([no, title, body], i) => { s += clauseBody(P, { x: g.col((i % 2) * 3), y: 824 + Math.floor(i / 2) * 112, w: g.span(3), no, title, body }); });
  }
  return fwFrame(P, s);
}

// ---------------------------------------------------------------- space: the clear-space diagram cut out of a Clay field, the minimum sizes as true-size columns
export function space(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, T = tn(C.clay), hh = a4 ? 148 : 120, xx = Math.round(hh * 0.62 * 0.72);
  const fx = g.col(0), fy = 96, fw = a4 ? g.inner : g.span(8), fh = a4 ? 368 : 344;
  const sq = (pos) => `<div class="a" style="${pos};width:${xx}px;height:${xx}px;background:${P.T.wash};display:flex;align-items:center;justify-content:center;font:12px ${theme.fonts.mono};color:${P.T.ink}">x</div>`;
  let s = rect(P, { x: fx, y: fy, w: fw, h: fh, bg: C.clay });
  s += `<div class="a" data-nocheck style="left:${fx + 32}px;top:${fy + 32}px;width:max-content;padding:${xx}px;background:${C.paper}">${sq('left:0;top:0')}${sq('right:0;top:0')}${sq('left:0;bottom:0')}${sq('right:0;bottom:0')}<div style="box-shadow:0 0 0 1px ${P.T.hair};display:block">${logoHtml(P, 'lockup', { h: hh, fg: C.ink, id: 'sp' })}</div></div>`;
  s += t(P, { f: 'm', x: fx + 32, y: fy + fh - 40, size: 12, c: T.ink, h: `x = ${xx} px at ${hh} px. Paper is the clear space; nothing else enters it.` });
  const items = [['2.3.1', 'Clear space', theme.brand.copy.clearSpace], ['2.3.2', 'Minimum size', theme.brand.copy.minSize]];
  const y0 = 488, cols = [['Symbol, screen', '16 px', 'symbol', 16], ['Symbol, print', '5 mm', 'symbol', 19], ['Lockup, screen', '24 px tall', 'lockup', 24], ['Lockup, print', '8 mm tall', 'lockup', 30]];
  if (!a4) items.forEach(([no, title, body], i) => { s += clauseBody(P, { x: g.col(8), y: 96 + i * 168, w: g.span(4), no, title, body }); });
  else items.forEach(([no, title, body], i) => { s += clauseBody(P, { x: g.col(i * 3), y: fy + fh + 32, w: g.span(3), no, title, body }); });
  cols.forEach(([k, v, kind, h], i) => {
    const x = a4 ? g.col((i % 2) * 3) : g.col(i * 3), y = a4 ? 672 + Math.floor(i / 2) * 152 : y0, w = g.span(3);
    s += hr(P, x, y, w, 'ink') + t(P, { x, y: y + 12, size: 12, wt: 500, h: k }) + t(P, { f: 'm', x, y: y + 32, size: 12, c: 'quiet', h: v });
    s += lg(P, kind, { x, y: y + 72, h, fg: C.ink, id: `sm${i}` });
  });
  s += t(P, { f: 'm', x: g.col(0), y: a4 ? 984 : y0 + 136, size: 12, c: 'quiet', h: 'Shown at true size on screen.' });
  return fwFrame(P, s);
}

// ---------------------------------------------------------------- print: the site report sheet at c0-3, six annotations as clauses with leaders back to its parts
function sheet(P, x, y, w, h, L, B) {
  const g = P.g, S = tn(C.sage), pad = 24, cw = w - 2 * pad, A = B.artefact;
  let s = rect(P, { x, y, w, h, bg: C.paper, bd: 'ink' });
  s += rect(P, { x: x + 1, y: y + 1, w: w - 2, h: L.band, bg: C.sage });
  s += lg(P, 'lockup', { x: x + pad, y: y + 18, h: 28, fg: C.ink, id: 'pr' });
  s += t(P, { f: 'm', right: x + w - pad, base: y + L.band - 14, size: 12, c: S.ink, h: A.covers[0][1] });
  s += t(P, { f: 'd', x: x + pad, y: y + L.titleY, size: 48, line: 56, h: A.room });
  s += t(P, { x: x + pad, y: y + L.descY, w: cw, size: g.body.size, line: 24, h: B.copy.reportLine });
  s += A.slip.map(([k, v], i) => { const yy = y + L.kvY + i * 32; return hr(P, x + pad, yy + 31, cw, P.T.hair) + t(P, { x: x + pad, base: yy + 22, size: 12, c: 'quiet', h: k }) + t(P, { f: 'm', right: x + pad + cw, base: yy + 22, size: 12, c: 'ink', h: v }); }).join('');
  s += meter(P, { x: x + pad, bottom: y + L.meterBottom, h0: L.meterH, width: cw, fill: C.ink });
  s += t(P, { f: 'm', x: x + pad, y: y + L.phoneY, size: 12, c: 'ink', h: B.phone });
  return s;
}
export function print(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, T = P.T;
  const sx = g.col(0), sy = a4 ? 96 : 88, sw = g.span(4), sh = a4 ? 664 : 544, pad = 24;
  const L = a4 ? { band: 80, titleY: 104, descY: 200, kvY: 264, meterBottom: 560, meterH: 96, phoneY: 628 } : { band: 72, titleY: 88, descY: 180, kvY: 244, meterBottom: 464, meterH: 64, phoneY: 508 };
  const B = theme.brand;
  let s = sheet(P, sx, sy, sw, sh, L, B);
  const right = sx + sw - pad, cx = a4 ? g.col(4) : g.col(5), cw = a4 ? g.span(2) : g.span(4);
  const ty = [sy + 28, sy + L.titleY + 28, sy + L.descY + 24, sy + L.kvY + 48, sy + L.meterBottom - 4, sy + L.phoneY + 8];
  const x0 = [right, sx + pad + 204, right + 8, right + 8, right + 8, sx + pad + 112];
  const Y = a4 ? [112, 224, 336, 448, 560, 672] : [116, 204, 292, 380, 488, 576];
  const xe = a4 ? [494, 502, 508, 514, 514, 521] : [0, 0, 0, 0, 456, 480];
  const items = B.copy.printItems.map(([k, v]) => [k, v.replace('{field}', fieldName(theme, 5))]);
  items.forEach(([title, body], i) => {
    s += leader(P, { x0: x0[i], y0: ty[i], xe: xe[i], x1: cx, y1: Y[i] });
    s += t(P, { f: 'm', x: cx, y: Y[i] + 12, size: 12, c: T.quiet, h: `6.2.${i + 1}` }) + t(P, { x: cx + 56, y: Y[i] + 12, size: 12, wt: 500, h: title });
    s += t(P, { x: cx, y: Y[i] + 40, w: cw, size: g.body.size, line: 24, h: body });
  });
  s += t(P, { f: 'm', x: sx, y: sy + sh + 8, size: 12, c: 'quiet', h: `${B.copy.printNote}, ${sw} px wide` });
  {
    // Colour in print: A4 puts three chips in a row under the sheet; 16:9 stacks them in the empty columns 9 to 11.
    const ky = a4 ? 824 : 96, cwid = a4 ? g.span(2) : g.span(3), ch = a4 ? 96 : 152, kx = a4 ? g.col(0) : g.col(9);
    s += clause(P, { x: kx, y: ky, w: a4 ? g.inner : g.span(3), no: '6.2.7', title: 'Colour in print' });
    [[C.sage, fieldName(theme, 5)], [C.ink, 'Ink'], [C.paper, 'Paper']].forEach(([hex, nm], i) => {
      const x = a4 ? g.col(i * 2) : kx, cy = a4 ? ky + 40 : ky + 40 + i * (ch + 16), Tc = tn(hex);
      s += rect(P, { x, y: cy, w: cwid, h: ch, bg: hex, bd: hex === C.paper ? 'ink' : null });
      s += t(P, { x: x + 16, y: cy + 12, size: 12, wt: 500, c: Tc.ink, h: nm });
      s += t(P, { f: 'm', x: x + 16, base: cy + ch - 36, size: 12, c: Tc.ink, h: hex.toUpperCase() });
      s += t(P, { f: 'm', x: x + 16, base: cy + ch - 16, size: 12, c: Tc.quiet, h: `CMYK ${cmykText(hex)}` });
    });
  }
  return fwFrame(P, s, { sz: g.body.size });
}
