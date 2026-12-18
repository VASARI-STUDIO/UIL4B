// Fieldwork part 2 (PLAN 2.5): faces, weights, mark, space, summary, digital, print, social. 16:9 and A4 each.
// Same rules as pages.js: modules on the grid, a colour field per module, flush left, clauses numbered by section.page.item, mono for every value.
import { logo, logoHtml } from '../../08_v2_book/lib/blocks.js';
import { faceFor, measure } from '../../08_v2_book/lib/brand/fit.js';
// the customer's mono line "0123456789 ms" at the largest size (up to 72) that holds whole in the box, measured in its own mono face
function mfit(theme, w) { const f = faceFor(theme, 'mono', 400); for (const z of [72, 64, 56, 48, 44, 40, 36, 32, 28, 24]) if (measure('0123456789 ms', f, z, 0) * (f.approx ? 1.15 : 1.05) <= w) return z; return 24; }
import { cmykText } from '../../08_v2_book/lib/tones.js';
import { rect, t, hr, kit, C, tn, meter, scaleX, clause, rows, fwFrame } from './tokens.js';
import { fieldName } from './pages4.js';

// Logos carry their own type sizes, so the audit skips them (data-nocheck).
import { logoSlot } from '../../08_v2_book/lib/blocks.js';
const lg = (P, kind, o) => logo(P, kind, o).replace('class="a lg"', 'class="a lg" data-nocheck');

// A clause with its body under it: rule, number, title, then the text at the body size.
const clauseBody = (P, o) => clause(P, o) + t(P, { id: 'text', x: o.x, y: o.y + 40, w: o.w, size: o.size ?? P.g.body.size, line: 24, c: (o.T || P.T).ink, h: o.body });

// A leader: from (x0, y0) along to xe, up or down to y1, then along to x1. A square at the start. Ink, 1 px.
function leader(P, { x0, y0, xe, x1, y1 }) {
  const c = P.T.ink;
  let s = rect(P, { x: x0 - 2, y: y0 - 2, w: 5, h: 5, bg: c });
  if (Math.abs(y1 - y0) < 1) return s + hr(P, x0, y0, x1 - x0, c);
  s += hr(P, x0, y0, xe - x0 + 1, c) + rect(P, { x: xe, y: Math.min(y0, y1), w: 1, h: Math.abs(y1 - y0) + 1, bg: c }) + hr(P, xe, y1, x1 - xe, c);
  return s;
}

/// ---------------------------------------------------------------- faces: Host Grotesk in three fitting lines and a Martian Mono specimen, a Lilac module with the weight rule as clauses
export function faces(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, T = tn(C.lilac), F = theme.faceInfo.length > 1 ? theme.faceInfo : [theme.faceInfo[0], theme.faceInfo[0]], d = theme.fonts.display, mo = theme.fonts.mono, S = theme.rules.say;
  // R5d: Host Grotesk at 96 (A4 72) in three lines that fit, one per weight; the Mono specimen at 48 (A4 32) in two lines under them.
  const src = !!theme.source;
  // a customer's display face can be wide, and its monogram counts as a size: 72 for both specimens, shorter lines
  const sz = a4 || src ? 72 : 96, pitch = a4 ? 120 : 136, msz = src ? mfit(theme, (a4 ? g.inner : g.span(8)) - 48) : a4 ? 32 : 40, mpart = a4 ? 128 : 144;
  // BF1: 8 px more under the 500 specimen (wide, unbranded) so the g and j descenders clear the rule below it.
  const x5 = !a4 && !src ? 8 : 0, off = (i) => i * pitch + (i > 1 ? x5 : 0);
  const mx = g.col(0), mw = a4 ? g.inner : g.span(8), mh = pitch * 3 + mpart + x5, my = pitch * 3 + x5;
  const rule = (y) => `<div class="a" style="left:0;top:${y}px;width:${mw}px;height:1px;background:${C.ink}"></div>`;
  const tag = (y, txt) => `<div class="t" style="left:24px;top:${y}px;white-space:nowrap;font:400 12px/16px ${mo};color:${P.T.quiet}">${txt}</div>`;
  const defs0 = src ? [['ABCDEFGHI', 400], ['abcdefghij', 500], ['0123456789', 700]] : [['ABCDEFGHIJKL', 400], ['abcdefghijklm', 500], ['0123456789', 700]];
  // a customer's display face draws only the weights it has: each line takes the nearest one and prints that number
  const have = src ? [...new Set((theme.fonts.files || []).filter((f) => f.family === F[0].family).map((f) => f.weight))] : [];
  const defs = have.length ? defs0.map(([txt, w]) => [txt, have.reduce((b, x) => (Math.abs(x - w) < Math.abs(b - w) ? x : b))]) : defs0;
  let spec = '';
  defs.forEach(([txt, wt], i) => {
    spec += rule(off(i)) + tag(off(i) + 8, `${F[0].family} ${wt}`);
    spec += `<div class="t" style="left:24px;top:${off(i) + (a4 ? 36 : 40)}px;white-space:nowrap;font:${wt} ${sz}px/${sz - (a4 ? 8 : 8)}px ${d};letter-spacing:-0.02em;color:${C.ink}">${txt}</div>`;
  });
  spec += rule(my) + tag(my + 8, `${F[1].family} 400`);
  (src ? ['0123456789 ms'] : ['0123456789 ms % #', '1,840 ms  99.982%']).forEach((txt, i) => {
    spec += `<div class="t" style="left:24px;top:${my + 32 + i * (msz + 16)}px;white-space:pre;font:400 ${msz}px/${msz + 8}px ${mo};color:${C.ink}">${txt}</div>`;
  });
  let s = rect(P, { id: 'box', x: mx, y: 96, w: mw, h: mh, bd: 'hair', st: 'overflow:hidden', html: spec });
  const fx = a4 ? g.col(0) : g.col(8), fy = a4 ? 96 + mh + 32 : 96, fw = a4 ? g.inner : g.span(4), fh = a4 ? 1048 - fy : mh;
  s += rect(P, { x: fx, y: fy, w: fw, h: fh, bg: C.lilac });
  const cx = fx + 24, cw = fw - 48, y0 = fy + (a4 ? 72 : 80), offs = a4 ? [0, 120, 224] : [0, 168, 304];
  s += t(P, { id: 'text', x: cx, y: fy + 24, w: cw, size: g.body.size, line: 24, wt: 500, c: T.ink, h: theme.brand.faceSample });
  // the weight rule (C7, C8): Host Grotesk carries the one big reading, Martian Mono the values and small readings, Regular only
  const items = [[F[0].family, `${F[0].role}. ${S.weights}`], [F[1].family, `${S.mono} ${S.monoWeight}`], theme.faceInfo.some((f) => f.note) ? ['Your fonts', theme.faceInfo.filter((f) => f.note).map((f) => f.note).join(' ')] : ['Licence', 'Both faces are under the SIL Open Font Licence 1.1.']];
  items.forEach(([title, body], i) => { s += clauseBody(P, { x: cx, y: y0 + offs[i], w: cw, no: `${ctx.secNo}.${i + 1}`, title, body, T, rc: T.ink }); });
  return fwFrame(P, s, { sz: g.body.size });
}

// ---------------------------------------------------------------- mark (2.1): a split spread. Left, the mark as its own construction, measured in X (one bar's width), with bracket
// dimension lines, crosshair corners and mono caps labels. Right, the same mark at the same size, in use on an incident report cover.
// The mark is straight bars, so there is no curve to plot. The one value that sets it is the 2 X drop from bar to bar, drawn as the 45 degree line through the bar tops.
const fillTpl = (tpl, o) => tpl.replace(/\{(\w+)\}/g, (_, k) => o[k]);
export function mark(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, T = tn(C.clay), n = theme.markGrid.n, B = theme.brand, K = B.copy.construct, A = B.artefact;
  const u = 32, H = n * u, px = g.col(0), py = 96, pw = a4 ? g.inner : g.span(6), ph = a4 ? 416 : 432, top = a4 ? 56 : 64;
  const mx = px + 112, my = py + top, ink = P.T.ink, hair = P.T.hair, lx = mx - px, ly = my - py;
  const mono = (o) => t(P, { id: 'text', f: 'm', size: 12, up: true, st: 'letter-spacing:.04em', ...o });
  const svg = (w, h, paths) => `<svg width="${w}" height="${h}" shape-rendering="crispEdges" fill="none">${paths}</svg>`;
  const hb = (x1, x2, y) => `M${x1 + .5} ${y - 4}V${y + 5}M${x2 + .5} ${y - 4}V${y + 5}M${x1} ${y + .5}H${x2 + 1}`;
  const vb = (y1, y2, x) => `M${x - 4} ${y1 + .5}H${x + 5}M${x - 4} ${y2 + .5}H${x + 5}M${x + .5} ${y1}V${y2 + 1}`;
  // ---- left: the construction drawing. Unit grid under the mark; dimensions, crosshairs and the 45 degree line over it.
  let s = rect(P, { x: px, y: py, w: pw, h: ph, bd: 'hair' });
  let grid = '';
  for (let i = 0; i <= n; i++) grid += `M${lx + i * u + .5} ${ly}V${ly + H}M${lx} ${ly + i * u + .5}H${lx + H + 1}`;
  s += rect(P, { id: 'box', x: px, y: py, w: pw, h: ph, html: svg(pw, ph, `<path d="${grid}" stroke="${hair}"/>`) });
  s += lg(P, 'symbol', { x: mx, y: my, h: H, fg: C.ink });
  const cross = (x, y) => `M${x - 10} ${y + .5}H${x + 10}M${x + .5} ${y - 10}V${y + 10}`;
  let dim = [[lx, ly], [lx + H, ly], [lx, ly + H], [lx + H, ly + H]].map(([x, y]) => cross(x, y)).join('');
  dim += vb(ly, ly + H, lx - 36) + `M${lx - 40} ${ly + .5}H${lx - 6}M${lx - 40} ${ly + H + .5}H${lx - 6}`;
  dim += hb(lx, lx + u, ly - 24) + hb(lx + u, lx + 2 * u, ly - 24) + [0, 1, 2].map((k) => `M${lx + k * u + .5} ${ly - 28}V${ly - 4}`).join('');
  dim += hb(lx, lx + H, ly + H + 28) + `M${lx + .5} ${ly + H + 4}V${ly + H + 32}M${lx + H + .5} ${ly + H + 4}V${ly + H + 32}`;
  // the 45 degree line through the bar tops belongs to Fernhook's five bars; a branded book keeps the dimensions only
  const diag = theme.source ? '' : `<path d="M${lx + u} ${ly + .5}L${lx + H} ${ly + (n - 1) * u + .5}" stroke="${ink}" stroke-dasharray="4 4"/>`;
  s += rect(P, { id: 'box-b', x: px, y: py, w: pw, h: ph, html: svg(pw, ph, `<path d="${dim}" stroke="${ink}"/>${diag}`) });
  s += mono({ x: mx + u / 2 - 40, y: my - 46, w: 80, ta: 'center', h: K.bar }) + mono({ x: mx + 2 * u + 12, y: my - 32, h: K.gap });
  s += mono({ right: mx - 44, y: my + H / 2 - 8, h: K.height });
  const wl = fillTpl(K.width, { w: H });
  s += rect(P, { x: mx + H / 2 - 56, y: my + H + 20, w: 112, h: 16, bg: C.paper }) + mono({ x: mx + H / 2 - 56, y: my + H + 20, w: 112, ta: 'center', h: wl });
  const tx = mx + H + (a4 ? 48 : 32), tw = px + pw - 16 - tx;
  s += mono({ x: tx, y: my, h: K.x[0] }) + mono({ x: tx, y: my + 16, c: P.T.quiet, h: fillTpl(K.x[1], { u }) });
  // the 45 degree note sits beside the grid, under the bar list, never on the drawing
  // BL1b2: a branded book lists the measures of any mark (height, width, unit, clear space), not Fernhook's five bar heights.
  const list = theme.source && K.rows ? K.rows : [9, 7, 5, 3, 1].map((v, i) => [`Bar ${i + 1}`, `${v} X`]);
  s += mono({ x: tx, y: my + 56 + list.length * 32 + 16, w: tw, c: P.T.quiet, h: K.diag.join('. ') + '.' });
  list.forEach(([lab, val], i) => {
    const y = my + 56 + i * 32;
    s += hr(P, tx, y + 31, tw, hair) + mono({ x: tx, base: y + 22, c: P.T.quiet, h: lab }) + mono({ right: tx + tw, base: y + 22, h: val });
  });
  // ---- right: the same mark at the same size, on a Clay cover, with its own height bracket
  const rx = a4 ? px : px + pw + 16, ry = a4 ? py + ph + 16 : py, rh = a4 ? 360 : ph, rmx = rx + 64, rmy = ry + (a4 ? 48 : top);
  s += rect(P, { x: rx, y: ry, w: pw, h: rh, bg: C.clay });
  s += mono({ x: rmx, y: ry + 16, c: T.ink, h: fillTpl(K.inUse, { h: H }) });
  s += lg(P, 'symbol', { x: rmx, y: rmy, h: H, fg: C.ink, id: 'mk2' });
  const bl = rmy - ry;
  s += rect(P, { id: 'box-c', x: rx, y: ry, w: pw, h: rh, html: svg(pw, rh, `<path d="${vb(bl, bl + H, 32)}M26 ${bl + .5}H58M26 ${bl + H + .5}H58" stroke="${ink}"/>`) });
  s += rect(P, { x: rx + 4, y: rmy + H / 2 - 8, w: 56, h: 16, bg: C.clay }) + mono({ x: rx + 4, y: rmy + H / 2 - 8, w: 56, ta: 'center', c: T.ink, h: `${H} px` });
  const tx2 = rmx + H + u, tw2 = rx + pw - 24 - tx2;
  s += mono({ x: tx2, y: rmy, c: T.ink, h: A.covers[0][1] });
  s += t(P, { id: 'text-b', f: 'd', x: tx2, y: rmy + 24, w: tw2, size: g.lead.size, line: 32, c: T.ink, h: K.title });
  s += t(P, { id: 'text-c', x: tx2, y: rmy + (H < 288 ? 64 : 104), w: tw2, size: 12, line: 16, c: T.quiet, st: 'text-wrap:balance', h: B.copy.reportLine });   // BL1b2: a smaller customer mark (H under 288) lifts the line clear of the tail
  s += meter(P, { x: tx2, bottom: rmy + H, h0: 64, width: tw2, fill: C.ink });
  s += mono({ x: tx2, y: rmy + H - 64 - 8 - Math.ceil(K.tail.length * 8.9 / tw2) * 16, w: tw2, c: T.quiet, h: K.tail });
  // ---- the four rules, one line each, along the foot
  const cy = a4 ? ry + rh + 24 : py + ph + 32;
  K.clauses.forEach(([no, title, body], i) => { s += clauseBody(P, { x: g.col(a4 ? (i % 2) * 3 : i * 3), y: a4 ? cy + Math.floor(i / 2) * 72 : cy, w: g.span(3), no, title, body }); });
  return fwFrame(P, s);
}

// ---------------------------------------------------------------- space: the clear-space diagram cut out of a Clay field, the minimum sizes as true-size columns
export function space(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, T = tn(C.clay), hh = a4 ? 152 : 180, xx = Math.round(hh / 9);
  const fx = g.col(0), fy = 96, fw = a4 ? g.inner : g.span(8), fh = a4 ? 368 : 344;
  const sq = (pos) => `<div class="a" style="${pos};width:${xx}px;height:${xx}px;background:${P.T.wash};display:flex;align-items:center;justify-content:center;font:12px/1 ${theme.fonts.mono};color:${P.T.ink}">x</div>`;
  let s = rect(P, { x: fx, y: fy, w: fw, h: fh, bg: C.clay });
  s += `<div class="a" data-nocheck${logoSlot(P)} style="left:${fx + 32}px;top:${fy + 32}px;width:max-content;padding:${xx}px;background:${C.paper}">${sq('left:0;top:0')}${sq('right:0;top:0')}${sq('left:0;bottom:0')}${sq('right:0;bottom:0')}<div style="box-shadow:0 0 0 1px ${P.T.hair};display:block">${logoHtml(P, 'lockup', { h: hh, fg: C.ink, id: 'sp' })}</div></div>`;
  s += t(P, { id: 'px-px-paper', f: 'm', x: fx + 32, y: fy + fh - 40, size: 12, c: T.ink, h: `x = ${xx} px at ${hh} px. Paper is the clear space; nothing else enters it.` });
  const items = [['2.3.1', 'Clear space', theme.brand.copy.clearSpace], ['2.3.2', 'Minimum size', theme.brand.copy.minSize]];
  const y0 = 488, cols = [['Symbol, screen', '18 px', 'symbol', 18], ['Symbol, print', '5 mm', 'symbol', 19], ['Lockup, screen', '24 px tall', 'lockup', 24], ['Lockup, print', '8 mm tall', 'lockup', 30]];
  if (!a4) items.forEach(([no, title, body], i) => { s += clauseBody(P, { x: g.col(8), y: 96 + i * 168, w: g.span(4), no, title, body }); });
  else items.forEach(([no, title, body], i) => { s += clauseBody(P, { x: g.col(i * 3), y: fy + fh + 32, w: g.span(3), no, title, body }); });
  cols.forEach(([k, v, kind, h], i) => {
    const x = a4 ? g.col((i % 2) * 3) : g.col(i * 3), y = a4 ? 672 + Math.floor(i / 2) * 152 : y0, w = g.span(3);
    s += hr(P, x, y, w, 'ink') + t(P, { id: 'text', x, y: y + 12, size: 12, wt: 500, h: k }) + t(P, { id: 'text-b', f: 'm', x, y: y + 32, size: 12, c: 'quiet', h: v });
    s += lg(P, kind, { x, y: y + 72, h, fg: C.ink, id: `sm${i}` });
  });
  s += t(P, { id: 'shown-true-size', f: 'm', x: g.col(0), y: a4 ? 984 : y0 + 136, size: 12, c: 'quiet', h: 'Shown at true size on screen.' });
  return fwFrame(P, s);
}

// ---------------------------------------------------------------- print: the site report sheet at c0-3, six annotations as clauses with leaders back to its parts
function sheet(P, x, y, w, h, L, B) {
  const g = P.g, S = tn(C.sage), pad = 24, cw = w - 2 * pad, A = B.artefact;
  let s = rect(P, { x, y, w, h, bg: C.paper, bd: 'ink' });
  s += rect(P, { x: x + 1, y: y + 1, w: w - 2, h: L.band, bg: C.sage });
  s += lg(P, 'lockup', { x: x + pad, y: y + 18, h: 28, fg: C.ink, id: 'pr' });
  s += t(P, { id: 'text', f: 'm', right: x + w - pad, base: y + L.band - 14, size: 12, c: S.ink, h: A.covers[0][1] });
  s += t(P, { id: 'text-b', f: 'd', x: x + pad, y: y + L.titleY, size: 48, line: 56, h: A.room });
  s += t(P, { id: 'text-c', x: x + pad, y: y + L.descY, w: cw, size: g.body.size, line: 24, h: B.copy.reportLine });
  s += A.slip.map(([k, v], i) => { const yy = y + L.kvY + i * 32; return hr(P, x + pad, yy + 31, cw, P.T.hair) + t(P, { id: 'text-d', x: x + pad, base: yy + 22, size: 12, c: 'quiet', h: k }) + t(P, { id: 'text-e', f: 'm', right: x + pad + cw, base: yy + 22, size: 12, c: 'ink', h: v }); }).join('');
  s += meter(P, { x: x + pad, bottom: y + L.meterBottom, h0: L.meterH, width: cw, fill: C.ink });
  s += t(P, { id: 'text-f', f: 'm', x: x + pad, y: y + L.phoneY, size: 12, c: 'ink', h: B.phone });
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
    s += t(P, { fixed: true, f: 'm', x: cx, y: Y[i] + 12, size: 12, c: T.quiet, h: `6.2.${i + 1}` }) + t(P, { id: 'text', x: cx + 56, y: Y[i] + 12, size: 12, wt: 500, h: title });
    s += t(P, { id: 'text-b', x: cx, y: Y[i] + 40, w: cw, size: g.body.size, line: 24, h: body });
  });
  s += t(P, { id: 'px-wide', f: 'm', x: sx, y: sy + sh + 8, size: 12, c: 'quiet', h: `${B.copy.printNote}, ${sw} px wide` });
  {
    // Colour in print: A4 puts three chips in a row under the sheet; 16:9 stacks them in the empty columns 9 to 11.
    const ky = a4 ? 824 : 96, cwid = a4 ? g.span(2) : g.span(3), ch = a4 ? 96 : 152, kx = a4 ? g.col(0) : g.col(9);
    s += clause(P, { x: kx, y: ky, w: a4 ? g.inner : g.span(3), no: '6.2.7', title: 'Colour in print' });
    [[C.sage, fieldName(theme, 5)], [C.ink, 'Ink'], [C.paper, 'Paper']].forEach(([hex, nm], i) => {
      const x = a4 ? g.col(i * 2) : kx, cy = a4 ? ky + 40 : ky + 40 + i * (ch + 16), Tc = tn(hex);
      s += rect(P, { x, y: cy, w: cwid, h: ch, bg: hex, bd: hex === C.paper ? 'ink' : null });
      s += t(P, { id: 'text-c', x: x + 16, y: cy + 12, size: 12, wt: 500, c: Tc.ink, h: nm });
      s += t(P, { fixed: true, f: 'm', x: x + 16, base: cy + ch - 36, size: 12, c: Tc.ink, h: hex.toUpperCase() });
      s += t(P, { fixed: true, f: 'm', x: x + 16, base: cy + ch - 16, size: 12, c: Tc.quiet, h: `CMYK ${cmykText(hex)}` });
    });
  }
  return fwFrame(P, s, { sz: g.body.size });
}
