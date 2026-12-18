// voice, words and the new device page, on the 80 px module grid of pages12.js.
// Everything is drawn from the brand's own data (th.brand.line, th.brand.voice, th.brand.words, th.hooks.mark); nothing is invented.
// pages.js spreads PAGES after pages12.js. Helpers that pages12.js does not export (strip, the Strip's anchor, the chrome with its own sheet colours) are copied here.
import { t, num, rect, esc, page, C, contrast, mix, CREDIT } from './tokens.js';
import { faceFor, wrap } from '../../08_v2_book/lib/brand/fit.js';
import { GRID, ORDER, BAND, crop, coverage, field, fieldColours, markModel, markHtml, cropMark, runHead, folio, _debug } from './pages12.js';

export const PAGES = {};
const nc = (h) => `<div data-nocheck style="position:absolute;left:0;top:0;width:0;height:0">${h}</div>`;   // drawn art is not a type size of the page
// title, lead, body, label (the A4 label is 12, the audit's floor)
const TYPE = { wide: { title: 44, tl: 46, lead: 20, ll: 27, body: 15, bl: 22, lab: 12, lh: 16 }, a4: { title: 36, tl: 38, lead: 18, ll: 24, body: 13, bl: 20, lab: 12, lh: 16 } };
const T = (P, o) => t(P, { id: 'text', f: 'b', line: Math.round(o.size * 1.3), ...o });
const dispWt = (th) => (th.source ? th.type.displayWeight : 500);
const dispLs = (th, s) => (th.source ? th.type.track(s) : -0.03);
const hair = (P, x, y, w, h, c) => rect(P, { x, y, w, h, bg: c || C.hair, cls: 'hl' });
const section = (g, ctx, bg, ink, body) => `<section class="pg" data-id="${ctx.id}" style="width:${g.w}px;height:${g.h}px;background:${bg};color:${ink}">${body}</section>`;
const partName = (ctx) => (ctx.sections || []).find((s) => s.n === ctx.secN)?.name || '';
const credit = (P, ctx, x, y, colour) => (ctx.free ? T(P, { fixed: true, x, y, size: 12, line: 16, wt: 500, c: colour, h: CREDIT }) : '');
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
const title = (P, th, text, x, y, w, Ty) => T(P, { id: 'text', f: 'd', x, y, w, size: Ty.title, line: Ty.tl, wt: dispWt(th), ls: dispLs(th, Ty.title), c: C.ink, h: text, st: dLines(th, text, Ty.title, w) === 1 ? 'white-space:nowrap;' : '' });

// ============================================================ voice (row 15)
// 16:9: a block of Accent field (6 modules wide, as many rows as the primary line needs) holds the primary line at 44; under it on Bone sit the support lines. The sheet holds the title and the principles as a ruled list.
// A4: the Field is as many rows as the line needs across the page; the sheet under it holds the title, the principles, then the support lines anchored to the foot.
// the support lines (th.brand.supports), laid out as a block: a label row (the use printed once when every line shares it), then one ruled item each. Items that would pass the limit are dropped whole.
function supportLayout(th, o) {   // o: x, w, Ty, pad (the gap after an item), limit (the lowest y an item may end on, from the block's top), top (when the block's top is known)
  const { Ty } = o, list = (th.brand.supports || []).filter((v) => v.t), uses = list.map((v) => String(v.use || '').trim()), shared = uses.length > 0 && uses[0] && uses.every((u) => u === uses[0]) ? uses[0] : '';
  const items = []; let cur = 32;   // the label row, then the first item 32 px below its top
  for (let i = 0; i < list.length; i++) {
    const L = nLines(th, list[i].t, Ty.lead, o.w), use = shared ? '' : uses[i], h = 12 + L * Ty.ll + (use ? 20 : 0);
    if (o.limit != null && o.top + cur + h > o.limit) break;
    items.push({ at: cur, L, use, text: list[i].t }); cur += h + o.pad;
  }
  return { items, shared, H: items.length ? cur - o.pad : 0 };
}
function supportBlock(P, th, o, lay, y) {   // y: the top of the label row
  if (!lay.items.length) return '';
  let h = T(P, { id: 'support-lines-font', x: o.x, y, size: 12, line: 16, wt: 500, c: C.t2, html: `<span>Support lines</span>${lay.shared ? `<span style="color:${C.t3};font-weight:400">${esc(lay.shared)}</span>` : ''}`, st: 'display:flex;gap:16px;white-space:nowrap;' });
  lay.items.forEach((it) => {
    const iy = y + it.at;
    h += hair(P, o.x, iy, o.w, 1) + T(P, { id: 'it-text', x: o.x, y: iy + 12, w: o.w, size: o.Ty.lead, line: o.Ty.ll, wt: 400, c: C.ink, h: it.text, st: 'text-wrap:balance;' });   // a two-line support line breaks in the middle, not after one word
    if (it.use) h += T(P, { id: 'it-use', x: o.x, y: iy + 12 + it.L * o.Ty.ll + 4, size: 12, line: 16, wt: 400, c: C.t2, h: it.use });
  });
  return h;
}
PAGES.voice = page((P, g, ctx, th) => {
  const a4 = g.a4, k = a4 ? 'a4' : 'wide', G = GRID[k], Ty = TYPE[k], m = G.m, cl = fieldColours();
  const vs = (th.brand.voice || []).filter((v) => v.t).slice(0, 4), primary = th.brand.line || '';
  const lx = m, lw = a4 ? G.w - 2 * m : 6 * m - m - 40;
  // the primary line, then the Field sized to it: the line's last baseline plus 40, in whole modules (at least 4 rows at 16:9, 3 on A4)
  // an approximate display face (no font file to measure) is estimated about 25% wide, so a line that draws on one A4 line is counted as two; the A4 count gives that face the width back
  // (a wrong count costs little: the A4 Field is 3 rows at least, and two lines of 36 still fit in it)
  const dl = (text, sz) => (a4 && faceFor(th, 'display', dispWt(th)).approx ? dLines(th, text, sz, lw * 1.44) : dLines(th, text, sz, lw));
  const size = dLines(th, primary, Ty.title, lw) > 6 ? Ty.title - 8 : Ty.title, pl0 = dl(primary, size), lineEnd = m + 48 + pl0 * Math.round(size * 1.05);
  const fW = a4 ? G.w : 6 * m, fH = Math.max(a4 ? 3 : 4, Math.ceil((lineEnd + 40) / m)) * m;
  let body = rect(P, { x: 0, y: 0, w: fW, h: fH, bg: cl.field });
  body += runHead(P, th, G, { part: partName(ctx), c: cl.text });
  body += T(P, { id: 'primary-line', x: lx, y: m + 16, size: 12, line: 16, wt: 500, c: cl.text, h: 'Primary line' });
  body += T(P, { id: 'primary', f: 'd', x: lx, y: m + 48, w: lw, size, line: Math.round(size * 1.05), wt: dispWt(th), ls: dispLs(th, size), c: cl.text, h: primary });
  // the sheet: the title, then the principles, one example each
  const sx = a4 ? m : 7 * m, sw = G.w - sx - m, ty = a4 ? fH + 40 : 97, y0 = a4 ? ty + Ty.tl + 36 : 200, yEnd = a4 ? 13 * m : G.h - m;
  body += title(P, th, ctx.title, sx, ty, sw, Ty);
  // the support lines: 16:9 under the field on Bone; A4 on the sheet, anchored to the foot (block bottom at 13 modules less 16)
  const so = a4 ? { x: m, w: G.w - 2 * m, Ty, pad: 16 } : { x: m, w: lw, Ty, pad: 20, limit: G.h - m, top: fH + 40 };
  let lay = supportLayout(th, so), sTop = a4 ? 13 * m - 16 - lay.H : fH + 40;
  const n = Math.max(vs.length, 1);
  if (a4) while (lay.items.length > 1 && sTop - 40 - y0 < n * 80) { lay = { ...lay, items: lay.items.slice(0, -1) }; lay.H = lay.items.length ? lay.items.reduce((h, it) => Math.max(h, it.at + 12 + it.L * Ty.ll + (it.use ? 20 : 0)), 0) : 0; sTop = 13 * m - 16 - lay.H; }
  body += supportBlock(P, th, so, lay, sTop);
  const region = (a4 ? sTop - 40 : yEnd) - y0;
  // each principle: the line (bold, 1 or 2 lines) and its example at the lead size (up to 2 lines); a row is as tall as its content plus 40, never stretched past that
  const exOf = (v) => (v.ex ? `“${clipLines(th, v.ex, Ty.lead, sw, 2)}”` : ''), plOf = (v) => Math.min(2, nLines(th, v.t, Ty.lead, sw, 600)), elOf = (v) => (exOf(v) ? nLines(th, exOf(v), Ty.lead, (sw * 1.12) / 0.92) : 0);   // the example is last in its row and the 40 px under it holds a line the estimate misses, so the 8% margin comes off and the width gets 12% (the estimate runs about 15% wide on a lead-size line)
  const rowMax = Math.max(0, ...vs.map((v) => 16 + plOf(v) * Ty.ll + (elOf(v) ? 6 + elOf(v) * Ty.ll : 0))), rh = Math.min(region / n, rowMax + (a4 ? 88 : 40));
  vs.forEach((v, i) => {
    const ry = y0 + i * rh, pl = plOf(v), ey = ry + 16 + pl * Ty.ll + 6, avail = Math.floor((ry + rh - 12 - ey) / Ty.ll);
    body += hair(P, sx, ry, sw, 1);
    body += T(P, { id: 'text', x: sx, y: ry + 16, w: sw, size: Ty.lead, line: Ty.ll, wt: 600, c: C.ink, h: v.t });
    if (v.ex && avail >= 1) body += T(P, { fixed: true, x: sx, y: ey, w: sw, size: Ty.lead, line: Ty.ll, wt: 400, c: C.t1, h: `“${clipLines(th, v.ex, Ty.lead, sw, Math.min(2, avail))}”` });
  });
  // chrome: the folio and the Free credit sit on Bone
  body += folio(P, ctx, G, C.t2);
  body += credit(P, ctx, m, footY(a4), C.t2);
  return section(g, ctx, C.bone, C.ink, body);
}, 'bone');

// ============================================================ anchors for p13 and p15: a coverage-and-feature test
// A crop is rasterised at a 4 px step. It must ink 35 to 65% (the Field's band) and show a feature of the mark: the gap between the strokes or a curve.
// The candidates are the mark's own gap anchors (as the openers find them), then the nine thirds. A monogram (an estimated model) cannot be judged this way, so those pages keep their earlier pick.
const rast = (M, c, F) => {
  const b = M.bbox, W = Math.ceil((F.w - 2) / 4), H = Math.ceil((F.h - 2) / 4);
  return { W, H, gr: Array.from({ length: H }, (_, j) => Array.from({ length: W }, (_, i) => !!M.ink((2 + 4 * i - c.ox) / c.s + b.x, (2 + 4 * j - c.oy) / c.s + b.y))) };
};
const cover = (R) => R.gr.reduce((n, row) => n + row.filter(Boolean).length, 0) / (R.W * R.H);
function gapIn(line, lo, hi, minInk) {   // ink, then a field run of lo to hi px, then ink (each ink run minInk long), on one scan line at a 4 px step
  const n = line.length; let i = 0;
  while (i < n && !line[i]) i++;
  while (i < n) {
    let j = i; while (j < n && line[j]) j++;
    if (j >= n) return false;
    let k = j; while (k < n && !line[k]) k++;
    if (k >= n) return false;
    let e = k; while (e < n && line[e]) e++;
    if ((k - j) * 4 >= lo && (k - j) * 4 <= hi && (j - i) * 4 >= minInk && (e - k) * 4 >= minInk) return true;
    i = k;
  }
  return false;
}
const gapPx = (R, x, minInk = 0.25 * x) => {   // px of scan (rows and columns) crossing a gap of 0.5 to 4 x
  let n = 0;
  R.gr.forEach((row) => { if (gapIn(row, 0.5 * x, 4 * x, minInk)) n++; });
  for (let i = 0; i < R.W; i++) if (gapIn(R.gr.map((row) => row[i]), 0.5 * x, 4 * x, minInk)) n++;
  return n * 4;
};
function curveShare(R) {   // the share of edge samples whose direction is more than 15 degrees off both axes: a curve or a diagonal, not a plain rectangle
  const { gr, W, H } = R, g = (i, j) => (i < 0 || j < 0 || i >= W || j >= H ? 0 : gr[j][i] ? 1 : 0); let tot = 0, off = 0;
  for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
    if (!gr[j][i] || (gr[j][i - 1] && gr[j][i + 1] && gr[j - 1][i] && gr[j + 1][i])) continue;
    const gx = g(i + 1, j - 1) + 2 * g(i + 1, j) + g(i + 1, j + 1) - g(i - 1, j - 1) - 2 * g(i - 1, j) - g(i - 1, j + 1), gy = g(i - 1, j + 1) + 2 * g(i, j + 1) + g(i + 1, j + 1) - g(i - 1, j - 1) - 2 * g(i, j - 1) - g(i + 1, j - 1);
    if (!gx && !gy) continue;
    tot++; const a = (Math.abs(Math.atan2(gy, gx)) * 180) / Math.PI, d = Math.min(a % 90, 90 - (a % 90));
    if (d > 15) off++;
  }
  return tot ? off / tot : 0;
}
const sliverPx = (M, c, F) => {   // along any field edge, samples with ink 0.5 px in and none 20 px in (a hairline or a sliver of the mark)
  const b = M.bbox, ink = (px, py) => M.ink((px - c.ox) / c.s + b.x, (py - c.oy) / c.s + b.y); let worst = 0;
  const edge = (n, at) => { let q = 0; for (let k = 2; k < n; k += 4) { const [a0, a1] = at(k); if (ink(...a0) && !ink(...a1)) q++; } worst = Math.max(worst, q * 4); };
  edge(F.h, (y) => [[0.5, y], [20, y]]); edge(F.h, (y) => [[F.w - 0.5, y], [F.w - 20, y]]); edge(F.w, (x) => [[x, 0.5], [x, 20]]); edge(F.w, (x) => [[x, F.h - 0.5], [x, F.h - 20]]);
  return worst;
};
const ANCL = new WeakMap();
function anchorList(M) {   // the mark's gap anchors (bounded field runs of 0.5 to 4 x between two strokes, in the 3 x 3 cell they fall in), then the nine thirds
  if (ANCL.has(M)) return ANCL.get(M);
  const b = M.bbox, xu = b.h / 8, step = b.h / 100, nu = Math.ceil(b.w / step), nv = Math.ceil(b.h / step), pts = [], lo = 0.5 * xu, hi = 4 * xu, minInk = 0.25 * xu;
  const runs = (line) => { const out = [], n = line.length; let i = 0; while (i < n && !line[i]) i++; while (i < n) { let j = i; while (j < n && line[j]) j++; if (j >= n) break; let k = j; while (k < n && !line[k]) k++; if (k >= n) break; let e = k; while (e < n && line[e]) e++; if ((k - j) * step >= lo && (k - j) * step <= hi && (j - i) * step >= minInk && (e - k) * step >= minInk) out.push([j, k]); i = k; } return out; };
  for (let vi = 0; vi < nv; vi++) { const v = b.y + (vi + 0.5) * step; for (const [j, k] of runs(Array.from({ length: nu }, (_, ui) => !!M.ink(b.x + (ui + 0.5) * step, v)))) pts.push([b.x + ((j + k) / 2) * step, v]); }
  for (let ui = 0; ui < nu; ui++) { const u = b.x + (ui + 0.5) * step; for (const [j, k] of runs(Array.from({ length: nv }, (_, vi) => !!M.ink(u, b.y + (vi + 0.5) * step)))) pts.push([u, b.y + ((j + k) / 2) * step]); }
  const bins = ORDER.map(() => []);
  for (const p of pts) bins[ORDER.findIndex((o) => o[0] === Math.min(2, Math.floor(((p[0] - b.x) / b.w) * 3)) && o[1] === Math.min(2, Math.floor(((p[1] - b.y) / b.h) * 3)))].push(p);
  const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1], out = [];
  bins.forEach((bin, i) => { if (bin.length >= 5) out.push({ i, gap: true, name: 'gap ' + ORDER[i][2], au: med(bin.map((p) => p[0])), av: med(bin.map((p) => p[1])) }); });
  ORDER.forEach(([c, r, name], i) => out.push({ i, gap: false, name, au: b.x + (b.w * (2 * c + 1)) / 6, av: b.y + (b.h * (2 * r + 1)) / 6 }));
  if (M.est) out.splice(0, out.length - ORDER.length);   // an estimated model: thirds only
  ANCL.set(M, out);
  return out;
}
function cropOn(M, G, F, a, nx) {   // the mark at x = nx modules with the anchor at the field's centre, snapped to a module line (as crop() does)
  const b = M.bbox, s = (nx * G.m * 8) / b.h;
  return { s, ox: Math.round((F.w / 2 - (a.au - b.x) * s) / G.m) * G.m, oy: Math.round((F.h / 2 - (a.av - b.y) * s) / G.m) * G.m };
}
// the Field band on p15 (A4): the first x (2, 1.5, 1 modules) and anchor that passes, ranked: inside the band, a feature in view, away from the four openers' anchors, no sliver at an edge, both gap and curve in view, nearest the middle of the band
function pickBand(M, G, F, used) {
  const b = M.bbox, m = G.m; let best = null;
  for (const nx of [2, 1.5, 1]) for (const a of anchorList(M)) {
    const c = cropOn(M, G, F, a, nx), R = rast(M, c, F), cv = cover(R), gp = gapPx(R, nx * m), cu = curveShare(R);
    const near = used.some((u) => Math.abs(a.au - u.au) < b.w / 6 && Math.abs(a.av - u.av) < b.h / 6);
    const key = [bandDist(cv) > 0 ? 1 : 0, gp >= m || cu >= 0.15 ? 0 : 1, near ? 1 : 0, sliverPx(M, c, F) >= m ? 1 : 0, gp >= m && cu >= 0.15 ? 0 : 1, Math.abs(cv - 0.5)];
    if (!best || key.some((v, q) => (key.slice(0, q).every((w, r) => w === best.key[r]) && v < best.key[q]))) best = { ...c, nx, key, name: a.name, cov: cv };
  }
  return best;
}

// ============================================================ words (row 16)
// 16:9: the title on Bone, then a Field column (8 modules, from the row the pairs need to the foot) holding "We write" and each reason, and the sheet beside it holding "Not". Each pair is one ruled row, sized to its words.
// A4: the same split on column 5. When the pairs fit above row 8 the column ends there, one Bone module follows, and a full-width Field band carries the mark to the foot; else the column runs to the foot.
const WORDS_BAND_ORDER = (th, M, G, F, skip) => {   // the band's crop: x = 2, 1.5 then 1 module, each tried on every anchor but the Expression opener's; the first inside the coverage band, else the nearest
  let best = null;
  for (const nx of [2, 1.5, 1]) for (let i = 0; i < ORDER.length; i++) {
    if (i === skip) continue;
    const c = crop(M, G, F, i, nx), d = bandDist(coverage(M, c, F));
    if (d === 0) return { ...c, nx };
    if (!best || d < best.d) best = { ...c, nx, d };
  }
  return best;
};
PAGES.words = page((P, g, ctx, th) => {
  const a4 = g.a4, k = a4 ? 'a4' : 'wide', G = GRID[k], Ty = TYPE[k], m = G.m, cl = fieldColours();
  const rows = (th.brand.words || []).filter((w) => w.write).slice(0, 5), n = Math.max(rows.length, 1);
  const fw = a4 ? 5 * m : 8 * m, wx = m, ww = fw - m - 40, nx = a4 ? 6 * m : 9 * m, nw = G.w - nx - m;
  const line = cl.mark;   // the rule between pairs on the field: the mark's own colour
  const dN = (text, size, w, wt) => { const f = faceFor(th, 'display', wt); return text ? wrap(text, f, size, (w * 0.92) / (f.approx ? 1.15 : 1), dispLs(th, size)).length : 0; };
  // the size: [pair size, its line, the reason's size, its line]. The first step at which every pair and its reason fit above the foot (the title size only when every line holds in 2)
  const STEPS_W = [[Ty.title, Ty.tl, Ty.body, Ty.bl], [Ty.lead, Ty.ll, Ty.body, Ty.bl], [Ty.lead, Ty.ll, 12, Ty.lh], [Ty.body, Ty.bl, 12, Ty.lh]];
  // each row is as tall as its own content: 14, the write line and the reason 8 under it (or the Not line, if taller), 14
  const metrics = ([z, zl, wz, wlh]) => rows.map((r) => {
    const wl = dN(r.write, z, ww, 500), nl = dN(r.not || '', z, nw, 400), whyL = r.why ? Math.min(2, nLines(th, r.why, wz, ww)) : 0;
    return { r, wl, nl, whyL, h: 14 + Math.max(wl * zl + (whyL ? 8 + whyL * wlh : 0), nl * zl) + 14 };
  });
  const total = (mt) => mt.reduce((s2, x) => s2 + x.h, 0);
  const search = (avail) => STEPS_W.findIndex((st, q) => { const mt = metrics(st); return (q > 0 || mt.every((x) => x.wl <= 2 && x.nl <= 2)) && total(mt) <= avail; });
  const r0def = 2 * m + 56;
  let q, band = false, fy = 2 * m, rowEnd = a4 ? 13 * m : G.h - m, colEnd = G.h;
  if (a4) {
    q = search(13 * m - r0def);   // no bottom Field band on A4, the mark crop under the pairs had no label
  } else q = search(G.h - m - r0def);
  if (q < 0) q = STEPS_W.length - 1;
  const [z, zl, wz, wlh] = STEPS_W[q], mt = metrics(STEPS_W[q]), sum = total(mt);
  if (!a4 && sum <= G.h - m - r0def) fy = Math.max(2 * m, Math.floor((G.h - m - sum - 56) / m) * m);   // the field starts as low as the pairs allow, on a module line
  if (band) { colEnd = Math.min(8 * m, Math.ceil((fy + 56 + sum + 16) / m) * m); rowEnd = colEnd - 16; }
  const r0 = fy + 56, free = rowEnd - r0 - sum, each = free > 0 ? (band ? Math.min(free / n, 16) : !a4 ? Math.min(free / n, 10) : free / n) : 0, equal = (rowEnd - r0) / n;   // too many pairs for the foot: equal rows and the reasons clip
  let body = rect(P, { x: 0, y: fy, w: fw, h: (band ? colEnd : G.h) - fy, bg: cl.field });
  let f = null, bandTop = 0;
  if (band) {   // one Bone module under the column, then the Field band to the foot, bleeding left, right and bottom
    bandTop = colEnd + m;
    const F = { w: G.w, h: G.h - bandTop }, M = markModel(th), openers = _debug.anchorsFor(th, true);
    // the band picks its own anchor (coverage and feature test, away from the openers'), so a change to the openers' picks cannot flatten it; a monogram keeps the older walk
    const c = M.est ? WORDS_BAND_ORDER(th, M, G, F, openers[2].i) : pickBand(M, G, F, openers);
    f = field(P, th, { x: 0, y: bandTop, w: F.w, h: F.h, a: c, id: 'wdb', m, nx: c.nx, keep: [{ x: G.w - m - 72, y: 1061, w: 80, h: 28 }, ...(ctx.free ? [{ x: m - 8, y: 1061, w: 150, h: 28 }] : [])] });
    body += f.html;
  }
  body += runHead(P, th, G, { part: partName(ctx), c: C.ink, c2: C.t3 });
  body += title(P, th, ctx.title, m, a4 ? 1.35 * m : 97, G.w - 2 * m, Ty);
  body += T(P, { id: 'we-write', x: wx, y: fy + 20, size: 12, line: 16, wt: 500, c: cl.text, h: 'We write' }) + T(P, { id: 'not', x: nx, y: fy + 20, size: 12, line: 16, wt: 500, c: C.t2, h: 'Not' });
  let ry = r0;
  mt.forEach((x, i) => {
    const h = free > 0 ? x.h + each : equal, wy = ry + 14 + x.wl * zl + 8;
    body += hair(P, wx, ry, ww, 1, line) + hair(P, nx, ry, nw, 1, C.hair);
    body += T(P, { id: 'not-b', f: 'd', x: nx, y: ry + 14, w: nw, size: z, line: zl, wt: 400, ls: dispLs(th, z), c: C.t2, h: x.r.not || '' });
    const lines = free > 0 ? x.whyL : Math.min(x.whyL, Math.floor((ry + h - 10 - wy) / wlh));
    // the reason is set in the same block as its write line, 8 px under the line's last row, whatever the line count turns out to be on the page
    const why = x.r.why && lines >= 1 ? `<div style="margin-top:8px;font-family:${P.theme.fonts.body};font-size:${wz}px;line-height:${wlh}px;font-weight:400;letter-spacing:0;text-wrap:pretty">${esc(clipLines(th, x.r.why, wz, ww, lines))}</div>` : '';
    body += T(P, { id: 'esc-write-why', f: 'd', x: wx, y: ry + 14, w: ww, size: z, line: zl, wt: 500, ls: dispLs(th, z), c: cl.text, html: esc(x.r.write) + why });
    ry += h;
  });
  // chrome: on the band (A4) the folio and credit take the colour the plate or the ink leaves them; else the folio is on Bone and the credit on the field column
  if (band) body += folio(P, ctx, G, f.inkAll[0] ? f.cl.field : f.cl.text) + credit(P, ctx, wx, footY(true), f.inkAll[1] ? f.cl.field : f.cl.text);
  else body += folio(P, ctx, G, C.t2) + credit(P, ctx, wx, footY(a4), cl.text);
  return section(g, ctx, C.bone, C.ink, body);
}, 'bone');

// ============================================================ device (row 13, new): the Field and the Strip, drawn from the brand's own mark in three ruled columns
// 16:9: three columns ruled on column lines: the mark with its nine anchors, one Field with its locator, the Strip at four real heights.
// A4: the same three, stacked as ruled bands, each with its words on the left and its drawing on the right.
const STRIP_H = [16, 180, 1080, 2160];
const STRIP_LABEL = [['16 px', 'Browser tab'], ['180 px', 'App icon'], ['1,080 px', 'Square post'], ['2,160 px', '4K screen']];
const bandDist = (v) => (v < BAND[0] ? BAND[0] - v : v > BAND[1] ? v - BAND[1] : 0);
// the one anchor the page uses: the first candidate (in the Field's order) where the Field's crop and the Strip's two cropped cells (1,080 and 2,160 px) all ink 35 to 65%; else the nearest
function pickAnchor(M, G, F, cell, sk = 1) {
  const b = M.bbox; let best = 0, bestD = Infinity;
  for (let i = 0; i < ORDER.length; i++) {
    const [c, r] = ORDER[i]; let worst = bandDist(coverage(M, crop(M, G, F, i, 1), F)), sum = worst;
    for (const h of [STRIP_H[2], STRIP_H[3]]) {
      const s = (h * sk) / b.h, ox = cell.w / 2 - ((b.w * (2 * c + 1)) / 6) * s, oy = cell.h / 2 - ((b.h * (2 * r + 1)) / 6) * s;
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
  if (mw <= cell.w && h <= cell.h) return (memo[key] = { left: (cell.w - mw) / 2, top: (cell.h - h) / 2, d: 0 });
  const lo = 0.3, hi = 0.7, dist = (v) => (v < lo ? lo - v : v > hi ? v - hi : 0);
  let best = null;
  for (let iy = 1; iy <= 9; iy++) for (let ix = 1; ix <= 9; ix++) {
    const fx = ix / 10, fy = iy / 10, ox = cell.w / 2 - fx * mw, oy = cell.h / 2 - fy * h, c = { s, ox, oy };
    // a crop with the mark's gap in view (field between two strokes, each at least 8 px wide) is preferred over a bare edge: it costs 2 less
    const d = dist(coverage(M, c, cell)) * 10 + Math.hypot(fx - pref[0], fy - pref[1]) + (M.est || gapPx(rast(M, c, cell), h / 8, 8) >= 16 ? 0 : 2);
    if (!best || d < best.d) best = { d, left: ox, top: oy };
  }
  return (memo[key] = { left: best.left, top: best.top, d: best.d });
}
// the locator for this page: pages12.js's locator, drawn solid (no opacity, so no off-palette tint) with a frame of two nested 2 px rings, Hi outside and the field colour inside,
// so the crop reads where it crosses the Bone mark and where it crosses the field. No colour is added: both are the brand's own.
function locatorSolid(P, th, o) {
  const M = markModel(th), cl = fieldColours('accent'), b = M.bbox, a = o.a, k = o.mh / b.h, mw = b.w * k;
  const px = 16, py = o.stack ? 16 : (o.h - o.mh) / 2;
  const fx = o.x + px + (-a.ox / a.s) * k, fy = o.y + py + (-a.oy / a.s) * k, fw = (o.fw / a.s) * k, fh = (o.fh / a.s) * k;
  const frame = rect(P, { x: fx, y: fy, w: fw, h: fh, bd: cl.hi, bw: 2, st: 'box-sizing:border-box;' }) + rect(P, { x: fx + 2, y: fy + 2, w: fw - 4, h: fh - 4, bd: cl.field, bw: 2, st: 'box-sizing:border-box;' });
  const art = rect(P, { x: o.x, y: o.y, w: o.w, h: o.h, bg: cl.field }) + `<div style="position:absolute;left:${o.x + px}px;top:${o.y + py}px;line-height:0">${markHtml(th, M, o.mh, cl.mark, o.id + 'l')}</div>${frame}`;
  const label = t(P, { id: 'px', f: 'm', x: o.stack ? o.x + px : o.x + px + mw + 16, y: o.stack ? o.y + py + o.mh + 16 : o.y + o.h / 2 - 8, size: 12, line: 16, wt: 400, c: cl.text, h: `x = ${Math.round((o.nx * o.m) / 40) * 40} px` });
  return nc(art) + label;
}
// the anchor p13 draws: for a measured mark, the candidate (gap anchors first, then the thirds) whose Field crop (x = 1 module) and two cropped Strip cells all ink inside the band and show the gap,
// so the three crops show the gap and the flare and differ in scale, not the same bare arc; a monogram keeps pickAnchor's pick. Returns an anchor { name, au, av, gap, i }.
function pickDevice(th, M, G, F, cell, sk, key) {
  const list = anchorList(M);
  if (M.est) return list[pickAnchor(M, G, F, cell, sk)];
  const b = M.bbox; let best = null;
  list.forEach((a) => {
    const R = rast(M, cropOn(M, G, F, a, 1), F), pref = [(a.au - b.x) / b.w, (a.av - b.y) / b.h];
    const cost = bandDist(cover(R)) * 10 + (gapPx(R, G.m) >= G.m / 2 ? 0 : 1) + [STRIP_H[2], STRIP_H[3]].reduce((s2, h, q) => s2 + cellPlace(th, M, h * sk, cell, pref, `${key}${q + 2}${a.name}`).d, 0);
    if (!best || cost < best.cost - 1e-9) best = { a, cost };
  });
  return best.a;
}
const SK = [0.5, 0.4, 0.3, 0.25];   // the scale the Strip is drawn at: the first that shows the 16 px and 180 px marks whole in their cells
const fmt = (n) => String(Math.round(n * 100) / 100);
const stripCap = (pct) => `The same mark at four real heights, side by side, drawn here at ${pct}%. The two small sizes show the whole mark, the two large ones a crop. Each label gives the real height and where the mark is used at it.`;
PAGES.device = page((P, g, ctx, th) => {
  const a4 = g.a4, k = a4 ? 'a4' : 'wide', G = GRID[k], Ty = TYPE[k], m = G.m, cl = fieldColours(), M = markModel(th), b = M.bbox;
  // geometry of the three parts: tx, ty, tw = the words (head label, then caption); the art box
  const top = 2 * m, gap = 2, cap1 = 'The mark\u2019s box is split into a 3 by 3 grid, and each cell’s centre is an anchor. x is the box height divided by 8.';
  let parts;
  if (a4) {   // the Strip band runs full width under its words, to a fixed foot at 13 modules less 48
    const p3top = top + 6.5 * m, tw3 = G.w - 2 * m, ay3 = p3top + 40 + Math.min(3, nLines(th, stripCap(40), Ty.body, tw3)) * Ty.bl + 16;
    parts = [0, 3].map((r, i) => ({ top: top + r * m, tx: m, tw: 3 * m - 20, ax: 4 * m, ay: top + r * m + 20, aw: G.w - 5 * m, ah: [3, 3.5][i] * m - 40, n: 7 }))
      .concat([{ top: p3top, tx: m, tw: tw3, ax: m, aw: tw3, ay: ay3, ah: 13 * m - 48 - ay3, n: 3 }]);
  } else {
    parts = [{ tx: 80, tw: 220, ax: 80, aw: 220 }, { tx: 340, tw: 240, ax: 340, aw: 240 }, { tx: 620, tw: 580, ax: 620, aw: 580 }].map((p, i) => ({ ...p, top, ay: 320, ah: i === 2 ? 280 : 320, n: 6 }));
  }
  const fw = 3 * m, fh = 3 * m, cw = (parts[2].aw - 3 * gap) / 4, ch = parts[2].ah;
  // the Strip's scale: the 16 px and 180 px marks must sit whole in their cells with 12 px clear each side
  const sk = SK.find((q) => (180 * q * b.w) / b.h <= cw - 24 && 180 * q <= ch - 24) || 0.25, pct = Math.round(sk * 100), SH = STRIP_H.map((h) => h * sk);
  const anc = pickDevice(th, M, G, { w: fw, h: fh }, { w: cw, h: ch }, sk, k), aname = anc.name;
  let body = '';
  // ruled columns (16:9) or ruled bands (A4)
  if (a4) parts.forEach((p) => { body += hair(P, m, p.top, G.w - 2 * m, 1); });
  else body += hair(P, 80, top, 1120, 1) + hair(P, 320, top, 1, 480) + hair(P, 600, top, 1, 480);
  const heads = ['The mark', 'The Field', 'The Strip'];
  const caps = [
    anc.gap ? 'The mark’s box is split into a 3 by 3 grid. Each cell’s anchor is its centre or its gap. x is the box height divided by 8.' : cap1,
    'A block of whole modules in one colour, with the mark cut from it around one anchor. The locator frames the crop.',
    stripCap(pct),
  ];
  const capText = parts.map((p, i) => (i === 0 && anc.gap ? caps[0] : clipLines(th, caps[i], Ty.body, p.tw, p.n)));   // the gap caption is fixed text and fits 4 lines; the line estimator runs about 25% wide for this face and would cut it
  parts.forEach((p, i) => {
    body += T(P, { id: 'heads', x: p.tx, y: p.top + 16, size: 12, line: 16, wt: 500, c: C.ink, h: heads[i] });
    body += T(P, { id: 'captext', x: p.tx, y: p.top + 40, w: p.tw, size: Ty.body, line: Ty.bl, wt: 400, c: C.t1, h: capText[i] });
  });
  // 1. the mark in the field colour with its 3 x 3 thirds and nine anchors, the one in use ringed
  const p1 = parts[0], mw = Math.min(p1.aw, ((p1.ah - 32) * b.w) / b.h), mh = (mw * b.h) / b.w, mx = p1.ax + (p1.aw - mw) / 2, my = p1.ay, gl = mix(C.bone, C.ink, 0.3);
  let art = rect(P, { id: 'mark', x: mx, y: my, w: mw, h: mh, html: `<div style="position:absolute;left:0;top:0;line-height:0">${markHtml(th, M, mh, cl.field, 'dvm')}</div>` });
  art += rect(P, { x: mx, y: my, w: mw, h: mh, bd: gl, bw: 1, st: 'box-sizing:border-box;' });
  for (let q = 1; q < 3; q++) art += hair(P, mx + (mw * q) / 3, my, 1, mh, gl) + hair(P, mx, my + (mh * q) / 3, mw, 1, gl);
  ORDER.forEach(([c, r], i) => {
    const cx = mx + (mw * (2 * c + 1)) / 6, cy = my + (mh * (2 * r + 1)) / 6, dot = M.ink(b.x + (b.w * (2 * c + 1)) / 6, b.y + (b.h * (2 * r + 1)) / 6) ? cl.mark : C.ink;   // a dot on the mark takes the mark's own light colour
    art += !anc.gap && i === anc.i ? '' : rect(P, { x: cx - 5, y: cy - 5, w: 10, h: 10, bg: dot, r: 5 });
  });
  { const ax = mx + ((anc.au - b.x) / b.w) * mw, ay = my + ((anc.av - b.y) / b.h) * mh;   // the anchor in use, ringed (a gap anchor sits at its gap, a third at its cell's centre)
    art += rect(P, { x: ax - 12, y: ay - 12, w: 24, h: 24, bg: C.bone, bd: C.ink, bw: 2, r: 12, st: 'box-sizing:border-box;' }) + rect(P, { x: ax - 4, y: ay - 4, w: 8, h: 8, bg: C.ink, r: 4 }); }
  // the facts of the mark under its words (16:9: under the drawing; A4: under the caption in the text column)
  const fx = a4 ? m : mx, fy0 = a4 ? p1.top + 40 + nLines(th, capText[0], Ty.body, p1.tw) * Ty.bl + 16 : my + mh + 16;
  const fact = (i, label, val) => T(P, { id: 'label', x: fx, y: fy0 + i * 20, size: 12, line: 16, wt: 500, c: C.t2, h: label }) + T(P, { id: 'val', f: 'm', x: fx + 96, y: fy0 + i * 20, size: 12, line: 16, wt: 400, c: C.ink, h: val });
  body += nc(art) + fact(0, 'Anchor', aname) + fact(1, 'Box', `${fmt(b.w)} x ${fmt(b.h)}`) + fact(2, 'x', fmt(b.h / 8));
  // 2. one Field of whole modules at x = 1 module, its anchor at the centre, with its locator and the x label
  const p2 = parts[1], fa = cropOn(M, G, { w: fw, h: fh }, anc, 1);
  const fld = field(P, th, { x: p2.ax, y: p2.ay, w: fw, h: fh, a: fa, id: 'dvf', m, nx: 1 });
  body += fld.html + rect(P, { x: p2.ax, y: p2.ay, w: fw, h: fh, bd: mix(C.bone, C.ink, 0.3), bw: 1, st: 'box-sizing:border-box;' });
  // the locator, the one place it is drawn: a panel of the field colour joined to the Field (under it at 16:9, beside it on A4), the whole mark solid with the crop framed on it
  body += a4 ? locatorSolid(P, th, { x: p2.ax + fw, y: p2.ay, w: 2 * m, h: fh, a: fa, fw, fh, nx: 1, m, mh: 72, stack: true, id: 'dvl' })
    : locatorSolid(P, th, { x: p2.ax, y: p2.ay + fh, w: fw, h: m, a: fa, fw, fh, nx: 1, m, mh: 64, id: 'dvl' });
  // 3. the Strip: the same mark around the same anchor at four real heights drawn at sk, a 12 px label under each cell
  const p3 = parts[2], cells = [0, 1, 2, 3].map((n) => ({ x: p3.ax + n * (cw + gap), y: p3.ay, w: cw, h: ch }));
  const pref = [(anc.au - b.x) / b.w, (anc.av - b.y) / b.h];
  body += nc(cells.map((cell, n) => {
    const at = cellPlace(th, M, SH[n], cell, pref, `${k}${n}${aname}`);
    return rect(P, { id: 'mark-b', x: cell.x, y: cell.y, w: cell.w, h: cell.h, bg: cl.field, st: 'overflow:hidden;', html: `<div style="position:absolute;left:${at.left}px;top:${at.top}px;line-height:0">${cropMark(th, M, SH[n], cl.mark, `dvs${n}`)}</div>` });
  }).join(''));
  cells.forEach((cell, n) => {
    body += rect(P, { x: cell.x, y: cell.y, w: cell.w, h: cell.h, bd: mix(C.bone, C.ink, 0.3), bw: 1, st: 'box-sizing:border-box;' });
    body += T(P, { id: 'num-strip-label', x: cell.x, y: cell.y + cell.h + 8, size: 12, line: 16, wt: 500, c: C.ink, html: num(P, STRIP_LABEL[n][0]) }) + T(P, { id: 'strip-label', x: cell.x, y: cell.y + cell.h + 24, size: 12, line: 16, wt: 500, c: C.t1, h: STRIP_LABEL[n][1] });
  });
  // chrome
  body += runHead(P, th, G, { part: partName(ctx), c: C.ink, c2: C.t3 });
  body += title(P, th, ctx.title, m, a4 ? 1.35 * m : 97, G.w - 2 * m, Ty);
  body += folio(P, ctx, G, C.t2) + credit(P, ctx, m, footY(a4), C.t2);
  return section(g, ctx, C.bone, C.ink, body);
}, 'bone');
