// Toolbook, Full Scale 1 (ART_DIRECTION.md sections 2 to 5, build step 1): the cover, the four part openers and the back cover, on an 80 px module grid.
// The device is the Field (the brand's own mark cropped huge by a field of whole modules) and the Strip (the same mark at four real heights).
// Everything is drawn from th.hooks.mark and the brand's own colours and contact fields; the sample uses UI L4B's mark, a customer uses theirs or the monogram.
// pages.js spreads PAGES last, so these ids win over the older placeholders. Owned by one builder at a time.
import { t, num, rect, esc, page, C, contrast, mix, CREDIT, MARK_PATHS } from './tokens.js';
import { faceFor, wrap, measure } from '../../08_v2_book/lib/brand/fit.js';
import { svgBox } from '../../08_v2_book/lib/brand/logo.js';
import { pages as pageLists } from '../../08_v2_book/lib/pagelist.js';

export const PAGES = {};
const nc = (h) => `<div data-nocheck style="position:absolute;left:0;top:0;width:0;height:0">${h}</div>`;   // drawn art is not a type size of the page

// ---- grid tokens: 80 px module, 16 x 9 at 16:9; 794 / 10 = 79.4 px module, 10 x 14 on A4 (row 13 takes the 11.4 px remainder, so it is 90.8 tall)
export const GRID = {
  wide: { w: 1280, h: 720, m: 80, cols: 16, rows: 9, rowH: () => 80 },
  a4: { w: 794, h: 1123, m: 79.4, cols: 10, rows: 14, rowH: (r) => (r === 13 ? 90.8 : 79.4) },
};
// the type scale (section 5). A4 label is 12, not the spec's 11: the book's audit refuses text under 12 px.
const TYPE = { wide: { disp: 104, body: 15, label: 12, lead: 20 }, a4: { disp: 88, body: 13, label: 12, lead: 18 } };
const BAND = [0.35, 0.65];   // the Field's coverage band: how much of the field the mark inks
const NX = 2;                // x is two modules in a Field (160 px at 16:9)
const STRIP_H = [16, 180, 1080, 2160];
const STRIP_LABEL = [['16 px', 'Browser tab'], ['180 px', 'App icon'], ['1,080 px', 'Square post'], ['2,160 px', '4K screen']];
// the nine candidates (3 x 3 thirds of the mark's box): [column, row, name], in the order they are tried
const ORDER = [[1, 1, 'centre'], [1, 2, 'bottom-middle'], [2, 0, 'top-right'], [0, 2, 'bottom-left'], [0, 0, 'top-left'], [1, 0, 'top-middle'], [0, 1, 'middle-left'], [2, 1, 'middle-right'], [2, 2, 'bottom-right']];
const OPENERS = ['open-mark', 'open-colour', 'open-expression', 'open-in-use'];
const OPEN_TITLE = { 'open-mark': 'The mark', 'open-colour': 'Colour and type', 'open-expression': 'Expression', 'open-in-use': 'In use' };

// ---- the mark as a shape: flattened outlines, so coverage can be counted in plain JS (the page build is synchronous)
function arcTo(out, x1, y1, rx, ry, phi, fa, fs, x2, y2) {
  if (!rx || !ry) { out.push([x2, y2]); return; }
  rx = Math.abs(rx); ry = Math.abs(ry);
  const p = (phi * Math.PI) / 180, cp = Math.cos(p), sp = Math.sin(p), dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const x1p = cp * dx + sp * dy, y1p = -sp * dx + cp * dy, lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
  const num2 = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p, den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  let co = Math.sqrt(Math.max(0, num2 / den)); if (fa === fs) co = -co;
  const cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx, cx = cp * cxp - sp * cyp + (x1 + x2) / 2, cy = sp * cxp + cp * cyp + (y1 + y2) / 2;
  const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const a0 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let da = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!fs && da > 0) da -= 2 * Math.PI; if (fs && da < 0) da += 2 * Math.PI;
  const n = Math.max(4, Math.ceil(Math.abs(da) / (Math.PI / 16)));
  for (let i = 1; i <= n; i++) { const a = a0 + (da * i) / n; out.push([cp * rx * Math.cos(a) - sp * ry * Math.sin(a) + cx, sp * rx * Math.cos(a) + cp * ry * Math.sin(a) + cy]); }
}
function flatten(d) {   // an SVG path (M L H V C S Q T A Z, absolute or relative) as closed polylines
  const tk = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) || [], polys = [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, cur = null, lcx = 0, lcy = 0, lastC = '';
  const nx = () => parseFloat(tk[i++]), go = (px, py) => { cur.push([px, py]); x = px; y = py; };
  const bez = (pts) => { for (let k = 1; k <= 12; k++) { const u = k / 12, a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, c = 3 * (1 - u) * u * u, e = u ** 3; cur.push([a * pts[0][0] + b * pts[1][0] + c * pts[2][0] + e * pts[3][0], a * pts[0][1] + b * pts[1][1] + c * pts[2][1] + e * pts[3][1]]); } };
  while (i < tk.length) {
    if (/[a-zA-Z]/.test(tk[i])) cmd = tk[i++]; else if (cmd === 'M') cmd = 'L'; else if (cmd === 'm') cmd = 'l';
    const rel = cmd === cmd.toLowerCase(), K = cmd.toUpperCase(), ox = rel ? x : 0, oy = rel ? y : 0;
    if (K === 'M') { cur = []; polys.push(cur); const px = nx() + ox, py = nx() + oy; go(px, py); sx = px; sy = py; }
    else if (K === 'L') go(nx() + ox, nx() + oy);
    else if (K === 'H') go(nx() + ox, y);
    else if (K === 'V') go(x, nx() + oy);
    else if (K === 'C' || K === 'S') {
      const c1 = K === 'C' ? [nx() + ox, nx() + oy] : (lastC === 'C' || lastC === 'S' ? [2 * x - lcx, 2 * y - lcy] : [x, y]), c2 = [nx() + ox, nx() + oy], e = [nx() + ox, nx() + oy];
      bez([[x, y], c1, c2, e]); lcx = c2[0]; lcy = c2[1]; x = e[0]; y = e[1];
    } else if (K === 'Q' || K === 'T') {
      const c = K === 'Q' ? [nx() + ox, nx() + oy] : (lastC === 'Q' || lastC === 'T' ? [2 * x - lcx, 2 * y - lcy] : [x, y]), e = [nx() + ox, nx() + oy];
      bez([[x, y], [x + (2 / 3) * (c[0] - x), y + (2 / 3) * (c[1] - y)], [e[0] + (2 / 3) * (c[0] - e[0]), e[1] + (2 / 3) * (c[1] - e[1])], e]); lcx = c[0]; lcy = c[1]; x = e[0]; y = e[1];
    } else if (K === 'A') { const rx = nx(), ry = nx(), ph = nx(), fa = nx(), fs = nx(), ex = nx() + ox, ey = nx() + oy; arcTo(cur, x, y, rx, ry, ph, fa, fs, ex, ey); x = ex; y = ey; }
    else if (K === 'Z') { x = sx; y = sy; cur = [[x, y]]; polys.push(cur); }
    else break;
    lastC = K;
  }
  return polys.filter((p) => p.length > 2);
}
// a model: { bbox, ink(u, v), est } in the mark's own units. ink() is the nonzero winding test over every outline.
function fromPolys(polys) {
  const E = []; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys) for (let k = 0; k < p.length; k++) {
    const a = p[k], b = p[(k + 1) % p.length]; E.push(a[0], a[1], b[0], b[1]);
    x0 = Math.min(x0, a[0]); y0 = Math.min(y0, a[1]); x1 = Math.max(x1, a[0]); y1 = Math.max(y1, a[1]);
  }
  const ink = (px, py) => { let w = 0; for (let k = 0; k < E.length; k += 4) { const ax = E[k], ay = E[k + 1], bx = E[k + 2], by = E[k + 3], s = (bx - ax) * (py - ay) - (px - ax) * (by - ay); if (ay <= py) { if (by > py && s > 0) w++; } else if (by <= py && s < 0) w--; } return w !== 0; };
  return { bbox: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, ink, est: false };
}
const MODELS = new WeakMap();
function markModel(th) {
  if (MODELS.has(th)) return MODELS.get(th);
  let m;
  if (!th.source) m = fromPolys(MARK_PATHS.flatMap(flatten));
  else if (th.logo?.type === 'symbol' && th.logo.svg) {
    const polys = [], svg = th.logo.svg;
    for (const r of svg.matchAll(/<(path|rect|circle|polygon)\b([^>]*?)\/?>/gi)) {
      const k = r[1].toLowerCase(), a = r[2], at = (n) => (a.match(new RegExp(`\\s${n}\\s*=\\s*["']([^"']*)["']`)) || [])[1];
      if (/fill\s*=\s*["']none["']/.test(a)) continue;
      if (k === 'path' && at('d')) polys.push(...flatten(at('d')));
      else if (k === 'rect') { const rx = +at('x') || 0, ry = +at('y') || 0, rw = +at('width'), rh = +at('height'); polys.push([[rx, ry], [rx + rw, ry], [rx + rw, ry + rh], [rx, ry + rh]]); }
      else if (k === 'circle') { const cx = +at('cx') || 0, cy = +at('cy') || 0, rr = +at('r'); polys.push(Array.from({ length: 48 }, (_, q) => [cx + rr * Math.cos((q * Math.PI) / 24), cy + rr * Math.sin((q * Math.PI) / 24)])); }
      else if (k === 'polygon' && at('points')) { const nn = at('points').trim().split(/[\s,]+/).map(Number); polys.push(Array.from({ length: nn.length >> 1 }, (_, q) => [nn[2 * q], nn[2 * q + 1]])); }
    }
    const good = polys.filter((p) => p.length > 2 && p.every((q) => q.every(Number.isFinite)));
    if (good.length) m = fromPolys(good);
    else { const b = svgBox(svg); m = { bbox: { x: b.x, y: b.y, w: b.w, h: b.h }, ink: (u, v) => (Math.floor(u / 3) + Math.floor(v / 3)) % 2 === 0, est: true }; }
  } else {
    // the neutral monogram (logo.js: 64 unit box, a 3 stroke rounded square and one letter): the ring is exact, the letter is a density estimate
    const rr = (u, v, a, b, r) => { const cx = Math.min(Math.max(u, a + r), b - r), cy = Math.min(Math.max(v, a + r), b - r); return u >= a && u <= b && v >= a && v <= b && (u - cx) ** 2 + (v - cy) ** 2 <= r * r; };
    m = { bbox: { x: 0.5, y: 0.5, w: 63, h: 63 }, est: true, ink: (u, v) => (rr(u, v, 0.5, 63.5, 15.5) && !rr(u, v, 3.5, 60.5, 12.5)) || (u > 20 && u < 44 && v > 17 && v < 46 && (Math.floor(u * 1.5) + Math.floor(v * 1.5)) % 5 < 2) };
  }
  MODELS.set(th, m);
  return m;
}
// the mark from the brand's hook, re-boxed to the ink's own bounding box so that x = height / 8 is the mark's, not its file's
function markHtml(th, M, h, fg, id) {
  const b = M.bbox, w = (h * b.w) / b.h;
  return th.hooks.mark(h, fg, fg, id).replace(/<svg[^>]*>/i, (o) => o.replace(/\swidth="[^"]*"/, ` width="${w}"`).replace(/\sheight="[^"]*"/, ` height="${h}"`).replace(/viewBox="[^"]*"/, `viewBox="${b.x} ${b.y} ${b.w} ${b.h}"`));
}

// ---- colours of a field, read after usePalette has refilled C. field = their action colour when it holds 3:1 against the ground, else their ink.
function fieldColours(kind) {
  const field = kind === 'ink' ? C.ink : contrast(C.accent, C.bone) >= 3 ? C.accent : C.ink, mark = C.bone;
  if (contrast(mark, field) < 3) throw new Error(`pages12: the mark on the field is ${contrast(mark, field).toFixed(2)}:1, under 3:1`);
  const text = contrast(C.bone, field) >= 4.5 ? C.bone : contrast(C.ink, field) >= 4.5 ? C.ink : contrast(C.bone, field) >= contrast(C.ink, field) ? C.bone : C.ink;
  const hi = C.hi && contrast(C.hi, field) >= 3 ? C.hi : mark;   // Hi (when the brand has one) frames the locator, once a page
  return { field, mark, text, hi };
}

// ---- the Field: the anchor picker. Coverage = the share of the field the mark inks, rasterised at 1/4 scale (a 4 px step).
const fieldRect = (G) => (G === GRID.wide ? { x: 720, y: 0, w: 560, h: 720 } : { x: 0, y: 0, w: 794, h: 9 * G.m });
function crop(M, G, F, i, nx = NX) {   // the mark placed so that x = nx modules (NX, or a page's own) and the anchor sits at the field's centre, snapped to a module line
  const b = M.bbox, s = (nx * G.m * 8) / b.h, [c, r] = ORDER[i], ax = ((b.w * (2 * c + 1)) / 6) * s, ay = ((b.h * (2 * r + 1)) / 6) * s;
  return { s, ox: Math.round((F.w / 2 - ax) / G.m) * G.m, oy: Math.round((F.h / 2 - ay) / G.m) * G.m };
}
function coverage(M, c, F) {
  const b = M.bbox; let hit = 0, all = 0;
  for (let py = 2; py < F.h; py += 4) for (let px = 2; px < F.w; px += 4) { all++; if (M.ink((px - c.ox) / c.s + b.x, (py - c.oy) / c.s + b.y)) hit++; }
  return hit / all;
}
const ANCH = new WeakMap();
// four openers, four different anchors: opener k tries candidate k first, then on to the end of the order, then the ones before it; the first inside the band wins, else the nearest to it
function anchorsFor(th, a4) {
  const key = a4 ? 'a4' : 'wide', M = markModel(th), G = GRID[key], F = fieldRect(G);
  if (!ANCH.has(th)) ANCH.set(th, {});
  const memo = ANCH.get(th);
  if (memo[key]) return memo[key];
  // A4 gets a second and third scale to try (x = 1.5 and 1 modules): its field is nearly square, and at x = 2 a straight stroke can fill it as a blank rectangle
  const NXS = a4 ? [NX, 1.5, 1] : [NX], alls = NXS.map((nx) => ORDER.map((_, i) => { const c = crop(M, G, F, i, nx); return { i, nx, name: ORDER[i][2], ...c, cov: coverage(M, c, F) }; }));
  const dist = (v) => (v < BAND[0] ? BAND[0] - v : v > BAND[1] ? v - BAND[1] : 0), used = new Set(), out = [];
  for (let k = 0; k < 4; k++) {
    const seqs = alls.map((all) => [...all.slice(k), ...all.slice(0, k)].filter((a) => !used.has(a.i)));
    const pick = seqs.map((seq) => seq.find((a) => dist(a.cov) === 0)).find(Boolean) || seqs.flat().reduce((best, a) => (dist(a.cov) < dist(best.cov) ? a : best));
    used.add(pick.i); out.push(pick);
  }
  return (memo[key] = out);
}

// ---- type blocks
const T = (P, o) => t(P, { f: 'b', line: Math.round(o.size * 1.3), ...o });
function displayFit(th, text, sizes, w, maxLines) {
  // the largest step at which the title holds in maxLines (a title wraps at 104 before it shrinks to 72)
  const face = faceFor(th, 'display', dispWt(th)), ww = w / (face.approx ? 1.15 : 1);
  // a size only holds when the longest word fits the span whole (wrap would split it mid-word otherwise)
  const words = String(text).split(/\s+/).filter(Boolean), longest = (size) => Math.max(...words.map((x) => measure(x, face, size, dispLs(th, size))));
  for (const size of sizes) { if (longest(size) > ww) continue; const lines = wrap(text, face, size, ww, dispLs(th, size)); if (lines.length <= maxLines) return { size, lines }; }
  const size = sizes[sizes.length - 1];
  return { size, lines: wrap(text, face, size, ww, dispLs(th, size)).slice(0, maxLines) };
}
const STEPS = (Ty) => [Ty.disp, 88, 72, 60].filter((v, i, a) => v <= Ty.disp && a.indexOf(v) === i);   // display sizes tried in turn: 104 (A4 88), 88, 72, 60
const dispWt = (th) => (th.source ? th.type.displayWeight : 500);
const dispLs = (th, s) => (th.source ? th.type.track(s) : -0.045);
const pad2 = (n, total) => String(n).padStart(String(total).length, '0');

// ---- the new chrome: running head (name and part, top-left), folio (mono, bottom-right), Free credit. A page passes the colours of the ground each sits on.
function runHead(P, th, G, o) {   // o: x, part, c (name), c2 (part), size
  const row = G.m / 2, size = o.size || 12;
  return T(P, { x: o.x ?? G.m, y: row - 8 - (size > 12 ? 1 : 0), size, line: 16, wt: 500, c: o.c, html: `<span>${esc(th.brand.name)}</span>${o.part ? `<span style="color:${o.c2 || o.c};font-weight:400">${esc(o.part)}</span>` : ''}`, st: 'display:flex;gap:16px;white-space:nowrap;' });
}
// the running head's box on a page (page coordinates), measured: the name, a 16 px gap and the part, at 12 px, with 16 px of margin each side
function headBox(th, G, part) {
  const face = faceFor(th, 'body', 500), k = face.approx ? 1.15 : 1, wd = (s) => measure(s, face, 12, 0) * k;
  return { x: 0, y: 0, w: G.m + wd(th.brand.name) + (part ? 16 + wd(part) : 0) + 16, h: G.m };
}
const folio = (P, ctx, G, colour, right = G.w - G.m) => t(P, { f: 'm', right, y: (G === GRID.wide ? G.h - G.m / 2 : 1123 - 90.8 / 2) - 8, size: 12, line: 16, wt: 400, c: colour, h: `${pad2(ctx.folio, ctx.total)} / ${ctx.total}` });
const credit = (P, ctx, x, y, colour, right) => (ctx.free ? T(P, { ...(right != null ? { right } : { x }), y, size: 12, line: 16, wt: 500, c: colour, h: CREDIT }) : '');

// ---- the Field: one rectangle of whole modules, the mark cropped by its edges, and its locator (the whole mark at 48 px with the crop drawn on it)
function field(P, th, o) {   // o: x, y, w, h, kind, a (an anchor from anchorsFor or crop), id; m (the module, by width when absent), nx (x in modules, NX when absent)
  const M = markModel(th), cl = fieldColours(o.kind), b = M.bbox, a = o.a;
  const art = rect(P, { x: o.x, y: o.y, w: o.w, h: o.h, bg: cl.field, st: 'overflow:hidden;', html: `<div style="position:absolute;left:${a.ox}px;top:${a.oy}px;line-height:0">${markHtml(th, M, b.h * a.s, cl.mark, o.id)}</div>` });
  // keep: boxes (page coordinates) where the page sets its own text on the field (the folio, the running head). Where the crop's ink reaches a box, a plate of the field colour clears it,
  // so the text always has the field under it and never the mark.
  // A box wholly inside the ink needs no plate: the text takes the field colour instead (inkAll[i]), the pair the mark and field already hold at 3:1.
  const inkAll = [], plates = (o.keep || []).map((q) => {
    let hit = 0, all = 0;
    for (let py = q.y; py <= q.y + q.h; py += 4) for (let px = q.x; px <= q.x + q.w; px += 4) {
      if (px < o.x || px > o.x + o.w || py < o.y || py > o.y + o.h) continue;
      all++; if (M.ink((px - o.x - a.ox) / a.s + b.x, (py - o.y - a.oy) / a.s + b.y)) hit++;
    }
    inkAll.push(all > 0 && hit === all);
    return hit > 0 && hit < all ? rect(P, { x: q.x, y: q.y, w: q.w, h: q.h, bg: cl.field }) : '';
  }).join('');
  return { html: nc(art + plates), cl, inkAll };
}
// the locator, drawn only on the device page where it is explained: a panel of the field colour, the whole mark in a quiet tone and the crop's region framed on it (Hi when the brand has one).
// o: x, y, w, h (the panel), a (the Field's crop), fw, fh (the Field's size), nx, m (to name x), mh (the mark's height here), stack (label under the mark, else beside it)
function locator(P, th, o) {
  const M = markModel(th), cl = fieldColours('accent'), b = M.bbox, a = o.a, k = o.mh / b.h, mw = b.w * k;
  const ghost = cl.mark, px = 16, py = o.stack ? 16 : (o.h - o.mh) / 2;
  const frame = rect(P, { x: o.x + px + (-a.ox / a.s) * k, y: o.y + py + (-a.oy / a.s) * k, w: (o.fw / a.s) * k, h: (o.fh / a.s) * k, bd: cl.hi, bw: 2, st: 'box-sizing:border-box;' });
  const art = rect(P, { x: o.x, y: o.y, w: o.w, h: o.h, bg: cl.field }) + `<div style="position:absolute;left:${o.x + px}px;top:${o.y + py}px;line-height:0;opacity:0.5">${markHtml(th, M, o.mh, ghost, o.id + 'l')}</div>${frame}`;
  const label = t(P, { f: 'm', x: o.stack ? o.x + px : o.x + px + mw + 16, y: o.stack ? o.y + py + o.mh + 16 : o.y + o.h / 2 - 8, size: 12, line: 16, wt: 400, c: cl.text, h: `x = ${Math.round(o.nx * o.m)} px` });
  return nc(art) + label;
}

// ---- the Strip: the same mark at four real heights around one anchor, cells separated by a 2 px gap of the field colour.
// cells: [{ x, y, w, h }] (the crop windows); heights: px; the mark's anchor sits at each window's centre.
function strip(P, th, o) {   // o: cells, heights, ai (anchor index), fg, bg, id
  const M = markModel(th), b = M.bbox, [c, r] = ORDER[o.ai];
  return nc(o.cells.map((cell, n) => {
    const s = o.heights[n] / b.h, ax = ((b.w * (2 * c + 1)) / 6) * s, ay = ((b.h * (2 * r + 1)) / 6) * s;
    return rect(P, { x: cell.x, y: cell.y, w: cell.w, h: cell.h, bg: o.bg, st: 'overflow:hidden;', html: `<div style="position:absolute;left:${cell.w / 2 - ax}px;top:${cell.h / 2 - ay}px;line-height:0">${markHtml(th, M, o.heights[n], o.fg, `${o.id}s${n}`)}</div>` });
  }).join(''));
}
// the Strip's anchor: the first candidate (in the Field's order) whose two crop cells, the 1,080 and 2,160 px ones, both ink 35 to 65% of their window; else the nearest
const SANCH = new WeakMap();
function stripAnchor(th, a4, cell) {
  const key = a4 ? 'a4' : 'wide', memo = SANCH.get(th) || {}; SANCH.set(th, memo);
  if (memo[key] != null) return memo[key];
  const M = markModel(th), b = M.bbox, dist = (v) => (v < BAND[0] ? BAND[0] - v : v > BAND[1] ? v - BAND[1] : 0);
  let best = 0, bestD = Infinity;
  for (let i = 0; i < ORDER.length; i++) {
    const [c, r] = ORDER[i]; let worst = 0;
    for (const h of [STRIP_H[2], STRIP_H[3]]) {
      const s = h / b.h, ox = cell.w / 2 - ((b.w * (2 * c + 1)) / 6) * s, oy = cell.h / 2 - ((b.h * (2 * r + 1)) / 6) * s;
      worst = Math.max(worst, dist(coverage(M, { s, ox, oy }, { w: cell.w, h: cell.h })));
    }
    if (worst < bestD) { best = i; bestD = worst; }
    if (worst === 0) break;
  }
  return (memo[key] = best);
}
const stripLabel = (P, n, x, y, colour) => t(P, { x, y, size: 12, line: 16, wt: 500, c: colour, html: `${num(P, STRIP_LABEL[n][0])} ${esc(STRIP_LABEL[n][1])}` });

const section = (P, ctx, g, bg, ink, body) => `<section class="pg" data-id="${ctx.id}" style="width:${g.w}px;height:${g.h}px;background:${bg};color:${ink}">${body}</section>`;
const ctxTitle = (th, ctx) => (pageLists(th).TITLES[ctx.id] || OPEN_TITLE[ctx.id] || ctx.title);

// ---- cover and back cover: a full-bleed field, the Strip, and the title (cover) or the contact (back)
function coverOrBack(P, g, ctx, th, back) {
  const k = g.a4 ? 'a4' : 'wide', G = GRID[k], Ty = TYPE[k], cl = fieldColours('accent'), heights = back ? [...STRIP_H].reverse() : STRIP_H, labels = back ? [3, 2, 1, 0] : [0, 1, 2, 3];
  let body = '', cells = [];
  if (!g.a4) {   // 4 cells of 4 x 9 modules; rows 0 and 8 stay clear (running head and labels), so the crops fill rows 1 to 7
    cells = [0, 1, 2, 3].map((n) => ({ x: n * 320 + 1, y: 80, w: 318, h: 560 }));
    body += strip(P, th, { cells, heights, ai: stripAnchor(th, false, cells[0]), fg: cl.mark, bg: cl.field, id: 'c' + ctx.folio });
    // the two small cells (16 and 180 px) are nearly all field colour, so their edges are drawn: a hairline in the mark colour on each module line they own
    const x0 = back ? 640 : 0, hl = (x, y, w, h) => rect(P, { x, y, w, h, bg: cl.mark, cls: 'hl' });
    body += hl(x0, 80, 640, 1) + hl(x0, 639, 640, 1) + hl(x0 + 319.5, 80, 1, 560) + hl(back ? 639 : 639.5, 80, 1, 560);
    labels.forEach((n, i) => { body += stripLabel(P, n, i * 320 + 20, 672, cl.text); });
    body += T(P, { x: G.m, y: 40 - 10, size: Ty.body, line: 20, wt: 500, c: cl.text, h: th.brand.name });
    if (back) body += credit(P, ctx, 0, 32, cl.text, G.w - G.m);
    else body += t(P, { right: G.w - G.m, y: 32, size: 12, line: 16, wt: 400, c: cl.text, html: `${ctx.free ? `<span>${esc(CREDIT)}</span>` : ''}<span>${esc(th.brand.version)}</span>`, st: 'display:flex;gap:24px;white-space:nowrap;' });
  } else {       // 4 rows of 10 x 2.5 modules in the top 10 rows; the first 2 modules of each row carry its label
    const rh = (10 * G.m) / 4;
    cells = [0, 1, 2, 3].map((n) => ({ x: 2 * G.m, y: n * rh + 1, w: G.w - 2 * G.m, h: rh - 2 }));
    body += strip(P, th, { cells, heights, ai: stripAnchor(th, true, cells[0]), fg: cl.mark, bg: cl.field, id: 'c' + ctx.folio });
    const y0 = back ? 2 * rh : 0, hl = (x, y, w, h) => rect(P, { x, y, w, h, bg: cl.mark, cls: 'hl' });   // edges of the two small rows, as on 16:9
    body += hl(2 * G.m, y0 + 1, G.w - 2 * G.m, 1) + hl(2 * G.m, y0 + rh - 0.5, G.w - 2 * G.m, 1) + hl(2 * G.m, y0 + 2 * rh - 2, G.w - 2 * G.m, 1) + hl(2 * G.m, y0 + 1, 1, 2 * rh - 2);
    labels.forEach((n, i) => { body += stripLabel(P, n, 20, i * rh + rh - 36, cl.text); });
    const fy = 1123 - 90.8 / 2 - 8;   // row 13 holds the name and the version (row 0 is the Strip's)
    body += T(P, { x: G.m, y: fy, size: 12, line: 16, wt: 500, c: cl.text, html: `<span>${esc(th.brand.name)}</span>${back ? '' : `<span style="font-weight:400">${esc(th.brand.version)}</span>`}`, st: 'display:flex;gap:16px;white-space:nowrap;' });
    body += credit(P, ctx, 0, fy, cl.text, G.w - G.m);
  }
  if (!back) {   // the title: two lines of display, left at the margin, over the nearly empty cells; the last baseline sits on row 8 (y 640) at 16:9
    const w = g.a4 ? G.w - 2 * G.m : 560, d = displayFit(th, ctxTitle(th, ctx), STEPS(Ty), w, 2), line = Math.round(d.size * 0.95), base = g.a4 ? 13 * G.m - 20 : 640;
    body += t(P, { f: 'd', x: G.m, base, lines: d.lines.length, w: w + 40, size: d.size, line, wt: dispWt(th), ls: dispLs(th, d.size), c: cl.text, html: d.lines.map(esc).join('<br>'), st: 'white-space:nowrap;' });
  } else {       // the contact, at lead size, over the two nearly empty cells (the 180 px and 16 px marks sit above it)
    const rows = [th.brand.site, th.brand.email, th.brand.phone].map((v) => String(v || '').trim()).filter(Boolean), lh = Math.round(Ty.lead * 1.4);
    const x = g.a4 ? G.m : 660, y0 = g.a4 ? 11 * G.m - 4 : 500;
    rows.forEach((v, i) => { body += T(P, { x, y: y0 + i * lh, size: Ty.lead, line: lh, wt: 400, c: cl.text, h: v }); });
  }
  return section(P, ctx, g, cl.field, cl.text, body);
}

// ---- openers: a Bone sheet with the part title and its pages, and a Field (7 x 9 modules at 16:9, rows 0 to 8 on A4) carrying the mark on its own anchor
function opener(P, g, ctx, th) {
  const k = g.a4 ? 'a4' : 'wide', G = GRID[k], Ty = TYPE[k], idx = OPENERS.indexOf(ctx.id), a = anchorsFor(th, g.a4)[idx], F = fieldRect(G);
  const cl = fieldColours(ctx.id === 'open-in-use' ? 'ink' : 'accent'), title = ctxTitle(th, ctx), sheetInk = C.ink, quiet = C.t2;   // the sheet is Stone (Dylan, 6 Dec: the field edge must always read); Text 2 holds 4.5:1 on Stone, Text 3 does not
  const f = field(P, th, { ...F, kind: ctx.id === 'open-in-use' ? 'ink' : 'accent', a, id: 'o' + ctx.folio });
  const w = g.a4 ? G.w - 2 * G.m : 560, d = displayFit(th, title, STEPS(Ty), w, 2), line = Math.round(d.size * 0.95);
  const top = g.a4 ? 10 * G.m - ((d.lines.length - 1) * G.m) / 2 : 4 * G.m - (d.lines.length - 1) * G.m;
  let body = f.html;
  d.lines.forEach((l, i) => { body += t(P, { f: 'd', x: G.m, y: top + i * line, size: d.size, line, wt: dispWt(th), ls: dispLs(th, d.size), c: sheetInk, h: l, st: 'white-space:nowrap;' }); });
  // the part's pages (the part nav): number in mono, then the page title
  const sec = (ctx.sections || []).find((s) => s.n === ctx.secN), ids = sec ? sec.ids.filter((x) => !x.startsWith('open-')) : [], TT = pageLists(th).TITLES;
  const y0 = g.a4 ? 12 * G.m : 6 * G.m, rh = g.a4 ? 20 : 24, nx = g.a4 ? G.m + 36 : G.m + 48;
  ids.slice(0, 5).forEach((id, i) => {
    const n = ctx.list.indexOf(id) + 1;
    body += t(P, { f: 'm', x: G.m, y: y0 + i * rh, size: Ty.body, line: rh, wt: 400, c: quiet, h: pad2(n, ctx.total) });
    body += t(P, { x: nx, y: y0 + i * rh, size: Ty.body, line: rh, wt: 400, c: sheetInk, h: TT[id] || id, st: `max-width:${(g.a4 ? G.w - G.m : 640) - nx}px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;` });
  });
  // chrome: the running head sits on the sheet at 16:9 and on the field on A4; the folio sits on the sheet
  body += g.a4 ? rect(P, { x: 0, y: 0, w: 4 * G.m, h: G.m, bg: cl.field }) + runHead(P, th, G, { part: title, c: cl.text, c2: cl.text }) : runHead(P, th, G, { part: title, c: sheetInk, c2: quiet });
  body += folio(P, ctx, G, quiet, g.a4 ? G.w - G.m : 8 * G.m);   // the folio always sits on the sheet (at 16:9 at the sheet's right margin), so the mark can never reach it
  const cy = g.a4 ? 1123 - 90.8 / 2 - 8 : 672;
  body += credit(P, ctx, G.m, cy, quiet);
  return section(P, ctx, g, C.stone, sheetInk, body);
}

PAGES.cover = page((P, g, ctx, th) => coverOrBack(P, g, ctx, th, false));
PAGES.contact = page((P, g, ctx, th) => coverOrBack(P, g, ctx, th, true));
for (const id of OPENERS) PAGES[id] = page(opener);
export const _debug = { markModel, anchorsFor, fieldColours };
// shared with the Full Scale page files (pages13.js onward): the grid, the type scale, the chrome, the Field and the crop maths
export { TYPE, ORDER, BAND, NX, T, nc, headBox, runHead, folio, credit, field, locator, crop, coverage, fieldColours, markModel, markHtml, displayFit, dispWt, dispLs, pad2, section, ctxTitle };
