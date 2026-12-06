// Full Scale batch FS-E (RESTYLE_PLAN.md, ART_DIRECTION.md section 7 rows 13, 15 and 16): voice, words and the new device page, on the 80 px module grid of pages12.js.
// Everything is drawn from the brand's own data (th.brand.line, th.brand.voice, th.brand.words, th.hooks.mark); nothing is invented.
// pages.js spreads PAGES after pages12.js. Helpers that pages12.js does not export (strip, the Strip's anchor, the chrome with its own sheet colours) are copied here.
import { t, num, rect, esc, page, C, contrast, mix, CREDIT } from './tokens.js';
import { faceFor, wrap } from '../../08_v2_book/lib/brand/fit.js';
import { GRID, ORDER, BAND, crop, coverage, field, locator, fieldColours, markModel, markHtml, runHead, folio } from './pages12.js';

export const PAGES = {};
const nc = (h) => `<div data-nocheck style="position:absolute;left:0;top:0;width:0;height:0">${h}</div>`;   // drawn art is not a type size of the page
// title, lead, body, label: ART_DIRECTION section 5 (the A4 label is 12, the audit's floor)
const TYPE = { wide: { title: 44, tl: 46, lead: 20, ll: 27, body: 15, bl: 22, lab: 12, lh: 16 }, a4: { title: 36, tl: 38, lead: 18, ll: 24, body: 13, bl: 20, lab: 12, lh: 16 } };
const T = (P, o) => t(P, { f: 'b', line: Math.round(o.size * 1.3), ...o });
const dispWt = (th) => (th.source ? th.type.displayWeight : 500);
const dispLs = (th, s) => (th.source ? th.type.track(s) : -0.03);
const hair = (P, x, y, w, h, c) => rect(P, { x, y, w, h, bg: c || C.hair, cls: 'hl' });
const section = (g, ctx, bg, ink, body) => `<section class="pg" data-id="${ctx.id}" style="width:${g.w}px;height:${g.h}px;background:${bg};color:${ink}">${body}</section>`;
const partName = (ctx) => (ctx.sections || []).find((s) => s.n === ctx.secN)?.name || '';
const credit = (P, ctx, x, y, colour) => (ctx.free ? T(P, { x, y, size: 12, line: 16, wt: 500, c: colour, h: CREDIT }) : '');
const footY = (a4) => (a4 ? 1123 - 90.8 / 2 : GRID.wide.h - GRID.wide.m / 2) - 8;

// lines a text takes at a size in a width (body face; a customer's approximate face is measured 13% wide)
const nLines = (th, text, size, w, wt = 400) => { const f = faceFor(th, 'body', wt); return text ? wrap(text, f, size, w * 0.92 * (f.approx ? 0.87 : 1), 0).length : 0; };   // 8% in hand: a wrap that comes out one line short would overlap the next block
const STOP = /^(and|or|the|a|an|of|to|for|in|on|with|that|is|are|by|as|who|which|can|will|from|into|your|their|it|its|at|but)$/i;
// text cut on a word so it holds in n lines; a cut never ends on a joining word
function clipLines(th, text, size, w, n, wt = 400) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  let cut = false;
  while (words.length > 1 && nLines(th, words.join(' '), size, w, wt) > n) { words.pop(); cut = true; }
  while (cut && words.length > 1 && STOP.test(words[words.length - 1].replace(/[,;:.]+$/, ''))) words.pop();
  if (cut && words.length) words[words.length - 1] = words[words.length - 1].replace(/[,;:]+$/, '');
  return words.join(' ');
}
// a display-face line (the title, or the primary line): the line count at a size
const dLines = (th, text, size, w) => { const f = faceFor(th, 'display', dispWt(th)); return wrap(text, f, size, w / (f.approx ? 1.15 : 1), dispLs(th, size)).length; };
const title = (P, th, text, x, y, w, Ty) => T(P, { f: 'd', x, y, w, size: Ty.title, line: Ty.tl, wt: dispWt(th), ls: dispLs(th, Ty.title), c: C.ink, h: text, st: dLines(th, text, Ty.title, w) === 1 ? 'white-space:nowrap;' : '' });

// ============================================================ voice (row 15)
// 16:9: an Accent field on the left (6 modules, full height) holds the primary line at 44 in rows 1 to 4; the sheet holds the title and the principles as a ruled list.
// A4: the Field is rows 0 to 5 across the page; the sheet under it holds the title and the list.
PAGES.voice = page((P, g, ctx, th) => {
  const a4 = g.a4, k = a4 ? 'a4' : 'wide', G = GRID[k], Ty = TYPE[k], m = G.m, cl = fieldColours();
  const vs = (th.brand.voice || []).filter((v) => v.t).slice(0, 4), primary = th.brand.line || '';
  const fW = a4 ? G.w : 6 * m, fH = a4 ? 6 * m : G.h, lx = m, lw = a4 ? G.w - 2 * m : fW - m - 40;
  let body = rect(P, { x: 0, y: 0, w: fW, h: fH, bg: cl.field });
  body += runHead(P, th, G, { part: partName(ctx), c: cl.text });
  // the primary line: a label, then the line at the title size (44 at 16:9), in rows 1 to 4
  const size = dLines(th, primary, Ty.title, lw) > 6 ? Ty.title - 8 : Ty.title;
  body += T(P, { x: lx, y: m + 16, size: 12, line: 16, wt: 500, c: cl.text, h: 'Primary line' });
  body += T(P, { f: 'd', x: lx, y: m + 48, w: lw, size, line: Math.round(size * 1.05), wt: dispWt(th), ls: dispLs(th, size), c: cl.text, h: primary });
  // the sheet: the title, then the principles, one example each
  const sx = a4 ? m : 7 * m, sw = G.w - sx - m, ty = a4 ? fH + 40 : 97, y0 = a4 ? ty + Ty.tl + 36 : 200, yEnd = a4 ? 13 * m : G.h - m;
  body += title(P, th, ctx.title, sx, ty, sw, Ty);
  const n = Math.max(vs.length, 1), rh = (yEnd - y0) / n;
  vs.forEach((v, i) => {
    const ry = y0 + i * rh, pl = Math.min(2, nLines(th, v.t, Ty.lead, sw, 600)), ey = ry + 16 + pl * Ty.ll + 6, avail = Math.floor((ry + rh - 12 - ey) / Ty.bl);
    body += hair(P, sx, ry, sw, 1);
    body += T(P, { x: sx, y: ry + 16, w: sw, size: Ty.lead, line: Ty.ll, wt: 600, c: C.ink, h: v.t });
    if (v.ex && avail >= 1) body += T(P, { x: sx, y: ey, w: sw, size: Ty.body, line: Ty.bl, wt: 400, c: C.t1, h: `“${clipLines(th, v.ex, Ty.body, sw, Math.min(3, avail))}”` });
  });
  // chrome: the folio on the sheet; the Free credit on the field (16:9) or the sheet (A4)
  body += folio(P, ctx, G, C.t2);
  body += a4 ? credit(P, ctx, m, footY(true), C.t2) : credit(P, ctx, lx, footY(false), cl.text);
  return section(g, ctx, C.bone, C.ink, body);
}, 'bone');

// ============================================================ words (row 16)
// 16:9: the title on Bone, then a Field column (8 modules, rows 2 to the foot) holding "We write" and each reason, and the sheet beside it holding "Not". Each pair is one ruled row; the reason sits at 12 under it.
// A4: the same split on column 5. The write and not lines are set at the title size when every one holds on one line, else at the lead size.
PAGES.words = page((P, g, ctx, th) => {
  const a4 = g.a4, k = a4 ? 'a4' : 'wide', G = GRID[k], Ty = TYPE[k], m = G.m, cl = fieldColours();
  const rows = (th.brand.words || []).filter((w) => w.write).slice(0, 5), n = Math.max(rows.length, 1);
  const fx = 0, fw = a4 ? 5 * m : 8 * m, fy = 2 * m, wx = m, ww = fw - m - 40, nx = a4 ? 6 * m : 9 * m, nw = G.w - nx - m;
  const r0 = fy + 56, rEnd = a4 ? 13 * m : G.h - m, rh = (rEnd - r0) / n;
  const line = cl.mark;   // the rule between pairs on the field: the mark's own colour
  // the size: the largest of title, lead and body at which every pair and its reason fit the row (the title size only on one line)
  const dN = (text, size, w, wt) => { const f = faceFor(th, 'display', wt); return text ? wrap(text, f, size, (w * 0.92) / (f.approx ? 1.15 : 1), dispLs(th, size)).length : 0; };
  const pairLines = (z) => Math.max(...rows.map((r) => Math.max(dN(r.write, z, ww, 500), dN(r.not || '', z, nw, 400))));
  const cands = [[Ty.title, Ty.tl], [Ty.lead, Ty.ll], [Ty.body, Ty.bl]];
  const [z, zl] = cands.find(([cz, czl], q) => { const L = pairLines(cz); return (q > 0 || L === 1) && 14 + L * czl + 8 + Ty.lh + 10 <= rh; }) || cands[2];
  let body = rect(P, { x: fx, y: fy, w: fw, h: G.h - fy, bg: cl.field });
  body += runHead(P, th, G, { part: partName(ctx), c: C.ink, c2: C.t3 });
  body += title(P, th, ctx.title, m, a4 ? 1.35 * m : 97, G.w - 2 * m, Ty);
  body += T(P, { x: wx, y: fy + 20, size: 12, line: 16, wt: 500, c: cl.text, h: 'We write' }) + T(P, { x: nx, y: fy + 20, size: 12, line: 16, wt: 500, c: C.t2, h: 'Not' });
  rows.forEach((r, i) => {
    const ry = r0 + i * rh, wl = dN(r.write, z, ww, 500), nl = dN(r.not || '', z, nw, 400), hl = Math.max(wl, nl) * zl;
    const wy = ry + 14 + hl + 8, avail = Math.floor((ry + rh - 10 - wy) / Ty.lh);
    body += hair(P, wx, ry, ww, 1, line) + hair(P, nx, ry, nw, 1, C.hair);
    body += T(P, { f: 'd', x: wx, y: ry + 14, w: ww, size: z, line: zl, wt: 500, ls: dispLs(th, z), c: cl.text, h: r.write });
    body += T(P, { f: 'd', x: nx, y: ry + 14, w: nw, size: z, line: zl, wt: 400, ls: dispLs(th, z), c: C.t2, h: r.not || '' });
    if (r.why && avail >= 1) body += T(P, { x: wx, y: wy, w: ww, size: 12, line: Ty.lh, wt: 400, c: cl.text, h: clipLines(th, r.why, 12, ww, Math.min(2, avail)) });
  });
  body += folio(P, ctx, G, C.t2) + credit(P, ctx, wx, footY(a4), cl.text);
  return section(g, ctx, C.bone, C.ink, body);
}, 'bone');

// ============================================================ device (row 13, new): the Field and the Strip, drawn from the brand's own mark in three ruled columns
// 16:9: three columns ruled on column lines: the mark with its nine anchors, one Field with its locator, the Strip at four real heights.
// A4: the same three, stacked as ruled bands, each with its words on the left and its drawing on the right.
const STRIP_H = [16, 180, 1080, 2160];
const STRIP_LABEL = [['16 px', 'Browser tab'], ['180 px', 'App icon'], ['1,080 px', 'Square post'], ['2,160 px', '4K screen']];
const bandDist = (v) => (v < BAND[0] ? BAND[0] - v : v > BAND[1] ? v - BAND[1] : 0);
// the one anchor the page uses: the first candidate (in the Field's order) where the Field's crop and the Strip's two cropped cells (1,080 and 2,160 px) all ink 35 to 65%; else the nearest
function pickAnchor(M, G, F, cell) {
  const b = M.bbox; let best = 0, bestD = Infinity;
  for (let i = 0; i < ORDER.length; i++) {
    const [c, r] = ORDER[i]; let worst = bandDist(coverage(M, crop(M, G, F, i, 1), F)), sum = worst;
    for (const h of [STRIP_H[2], STRIP_H[3]]) {
      const s = h / b.h, ox = cell.w / 2 - ((b.w * (2 * c + 1)) / 6) * s, oy = cell.h / 2 - ((b.h * (2 * r + 1)) / 6) * s;
      const d = bandDist(coverage(M, { s, ox, oy }, cell)); worst = Math.max(worst, d); sum += d;
    }
    if (sum < bestD) { best = i; bestD = sum; }
    if (worst === 0) break;
  }
  return best;
}
// where the mark sits in one Strip cell: whole and centred when it fits; else the point of the mark (the anchor's, or the nearest to it) that leaves 30 to 70% of the cell inked,
// so every cell keeps part of the mark or its curve. The cell's windows are small, so each cell finds its own point, always on the one mark.
const CELLP = new WeakMap();
function cellPlace(th, M, h, cell, pref, key) {
  const memo = CELLP.get(th) || {}; CELLP.set(th, memo);
  if (memo[key]) return memo[key];
  const b = M.bbox, s = h / b.h, mw = b.w * s;
  if (mw <= cell.w && h <= cell.h) return (memo[key] = { left: (cell.w - mw) / 2, top: (cell.h - h) / 2 });
  const lo = 0.3, hi = 0.7, dist = (v) => (v < lo ? lo - v : v > hi ? v - hi : 0);
  let best = null;
  for (let iy = 1; iy <= 9; iy++) for (let ix = 1; ix <= 9; ix++) {
    const fx = ix / 10, fy = iy / 10, ox = cell.w / 2 - fx * mw, oy = cell.h / 2 - fy * h, d = dist(coverage(M, { s, ox, oy }, cell)) * 10 + Math.hypot(fx - pref[0], fy - pref[1]);
    if (!best || d < best.d) best = { d, left: ox, top: oy };
  }
  return (memo[key] = { left: best.left, top: best.top });
}
PAGES.device = page((P, g, ctx, th) => {
  const a4 = g.a4, k = a4 ? 'a4' : 'wide', G = GRID[k], Ty = TYPE[k], m = G.m, cl = fieldColours(), M = markModel(th), b = M.bbox;
  // geometry of the three parts: tx, ty, tw = the words (head label, then caption); the art box
  const top = 2 * m, gap = 2;
  const parts = a4
    ? [0, 3, 6.5].map((r, i) => ({ top: top + r * m, tx: m, tw: 3 * m - 20, ax: 4 * m, ay: top + r * m + 20, aw: G.w - 5 * m, ah: [3, 3.5, 4.5][i] * m - 40, n: 7 }))
    : [{ tx: 80, tw: 220, ax: 80, aw: 220 }, { tx: 340, tw: 240, ax: 340, aw: 240 }, { tx: 620, tw: 580, ax: 620, aw: 580 }].map((p, i) => ({ ...p, top, ay: 320, ah: i === 2 ? 280 : 320, n: 6 }));
  const fw = 3 * m, fh = 3 * m, cw = (parts[2].aw - 3 * gap) / 4, ch = a4 ? parts[2].ah - 36 : parts[2].ah;
  const ai = pickAnchor(M, G, { w: fw, h: fh }, { w: cw, h: ch }), [ac, ar, aname] = ORDER[ai];
  let body = '';
  // ruled columns (16:9) or ruled bands (A4)
  if (a4) parts.forEach((p) => { body += hair(P, m, p.top, G.w - 2 * m, 1); });
  else body += hair(P, 80, top, 1120, 1) + hair(P, 320, top, 1, 480) + hair(P, 600, top, 1, 480);
  const heads = ['The mark', 'The Field', 'The Strip'];
  const caps = [
    'The mark\u2019s box is split into a 3 by 3 grid, and each cell’s centre is an anchor. x is the box height divided by 8.',
    'A block of whole modules in one colour, with the mark cut from it around one anchor. The locator frames the crop.',
    'The same mark at four real heights, side by side. The larger sizes show a crop. Each label gives the height and where the mark is used at it.',
  ];
  parts.forEach((p, i) => {
    body += T(P, { x: p.tx, y: p.top + 16, size: 12, line: 16, wt: 500, c: C.ink, h: heads[i] });
    body += T(P, { x: p.tx, y: p.top + 40, w: p.tw, size: Ty.body, line: Ty.bl, wt: 400, c: C.t1, h: clipLines(th, caps[i], Ty.body, p.tw, p.n) });
  });
  // 1. the mark in the field colour with its 3 x 3 thirds and nine anchors, the one in use ringed
  const p1 = parts[0], mw = Math.min(p1.aw, ((p1.ah - 32) * b.w) / b.h), mh = (mw * b.h) / b.w, mx = p1.ax + (p1.aw - mw) / 2, my = p1.ay, gl = mix(C.bone, C.ink, 0.3);
  let art = rect(P, { x: mx, y: my, w: mw, h: mh, html: `<div style="position:absolute;left:0;top:0;line-height:0">${markHtml(th, M, mh, cl.field, 'dvm')}</div>` });
  art += rect(P, { x: mx, y: my, w: mw, h: mh, bd: gl, bw: 1, st: 'box-sizing:border-box;' });
  for (let q = 1; q < 3; q++) art += hair(P, mx + (mw * q) / 3, my, 1, mh, gl) + hair(P, mx, my + (mh * q) / 3, mw, 1, gl);
  ORDER.forEach(([c, r], i) => {
    const cx = mx + (mw * (2 * c + 1)) / 6, cy = my + (mh * (2 * r + 1)) / 6;
    art += i === ai ? rect(P, { x: cx - 12, y: cy - 12, w: 24, h: 24, bg: C.bone, bd: C.ink, bw: 2, r: 12, st: 'box-sizing:border-box;' }) + rect(P, { x: cx - 4, y: cy - 4, w: 8, h: 8, bg: C.ink, r: 4 })
      : rect(P, { x: cx - 5, y: cy - 5, w: 10, h: 10, bg: C.ink, r: 5 });
  });
  body += nc(art) + T(P, { x: mx, y: my + mh + 16, w: mw, size: 12, line: 16, wt: 500, c: C.ink, h: `Anchor in use: ${aname}` });
  // 2. one Field of whole modules at x = 1 module, its anchor at the centre, with its locator and the x label
  const p2 = parts[1], fa = { ...crop(M, G, { w: fw, h: fh }, ai, 1) };
  const fld = field(P, th, { x: p2.ax, y: p2.ay, w: fw, h: fh, a: fa, id: 'dvf', m, nx: 1 });
  body += fld.html + rect(P, { x: p2.ax, y: p2.ay, w: fw, h: fh, bd: mix(C.bone, C.ink, 0.3), bw: 1, st: 'box-sizing:border-box;' });
  // the locator, the one place it is drawn: a panel of the field colour joined to the Field (under it at 16:9, beside it on A4), the whole mark in a quiet tone with the crop framed on it
  body += a4 ? locator(P, th, { x: p2.ax + fw, y: p2.ay, w: 2 * m, h: fh, a: fa, fw, fh, nx: 1, m, mh: 72, stack: true, id: 'dvl' })
    : locator(P, th, { x: p2.ax, y: p2.ay + fh, w: fw, h: m, a: fa, fw, fh, nx: 1, m, mh: 48, id: 'dvl' });
  // 3. the Strip: the same mark around the same anchor at four real heights, a 12 px label under each cell
  const p3 = parts[2], cells = [0, 1, 2, 3].map((n) => ({ x: p3.ax + n * (cw + gap), y: p3.ay, w: cw, h: ch }));
  const pref = [(2 * ac + 1) / 6, (2 * ar + 1) / 6];
  body += nc(cells.map((cell, n) => {
    const at = cellPlace(th, M, STRIP_H[n], cell, pref, `${k}${n}`);
    return rect(P, { x: cell.x, y: cell.y, w: cell.w, h: cell.h, bg: cl.field, st: 'overflow:hidden;', html: `<div style="position:absolute;left:${at.left}px;top:${at.top}px;line-height:0">${markHtml(th, M, STRIP_H[n], cl.mark, `dvs${n}`)}</div>` });
  }).join(''));
  cells.forEach((cell, n) => {
    body += rect(P, { x: cell.x, y: cell.y, w: cell.w, h: cell.h, bd: mix(C.bone, C.ink, 0.3), bw: 1, st: 'box-sizing:border-box;' });
    body += T(P, { x: cell.x, y: cell.y + cell.h + 8, size: 12, line: 16, wt: 500, c: C.ink, html: num(P, STRIP_LABEL[n][0]) }) + T(P, { x: cell.x, y: cell.y + cell.h + 24, size: 12, line: 16, wt: 500, c: C.t1, h: STRIP_LABEL[n][1] });
  });
  // chrome
  body += runHead(P, th, G, { part: partName(ctx), c: C.ink, c2: C.t3 });
  body += title(P, th, ctx.title, m, a4 ? 1.35 * m : 97, G.w - 2 * m, Ty);
  body += folio(P, ctx, G, C.t2) + credit(P, ctx, m, footY(a4), C.t2);
  return section(g, ctx, C.bone, C.ink, body);
}, 'bone');
