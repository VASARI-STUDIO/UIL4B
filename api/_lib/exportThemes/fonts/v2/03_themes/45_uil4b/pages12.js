// Toolbook: the cover, the four part openers and the back cover, on an 80 px module grid.
// The device is the Field (the brand's own mark cropped huge by a field of whole modules) and the Strip (the same mark at four real heights).
// Everything is drawn from th.hooks.mark and the brand's own colours and contact fields; the sample uses UI L4B's mark, a customer uses theirs or the monogram.
// pages.js spreads PAGES last, so these ids win over the older placeholders. Owned by one builder at a time.
import { t, num, rect, esc, page, C, contrast, mix, CREDIT, MARK_PATHS } from './tokens.js';
import { faceFor, wrap, measure } from '../../08_v2_book/lib/brand/fit.js';
import { svgBox, aspectOf, layout as logoLayout } from '../../08_v2_book/lib/brand/logo.js';
import { pages as pageLists } from '../../08_v2_book/lib/pagelist.js';

export const PAGES = {};
const nc = (h) => `<div data-nocheck style="position:absolute;left:0;top:0;width:0;height:0">${h}</div>`;   // drawn art is not a type size of the page

// ---- grid tokens: 80 px module, 16 x 9 at 16:9; 794 / 10 = 79.4 px module, 10 x 14 on A4 (row 13 takes the 11.4 px remainder, so it is 90.8 tall)
export const GRID = {
  wide: { w: 1280, h: 720, m: 80, cols: 16, rows: 9, rowH: () => 80 },
  a4: { w: 794, h: 1123, m: 79.4, cols: 10, rows: 14, rowH: (r) => (r === 13 ? 90.8 : 79.4) },
};
// the type scale. A4 label is 12, not 11: the book's audit refuses text under 12 px.
const TYPE = { wide: { disp: 104, body: 15, label: 12, lead: 20 }, a4: { disp: 88, body: 13, label: 12, lead: 18 } };
const BAND = [0.35, 0.65];   // the Field's coverage band: how much of the field the mark inks
const NX = 2;                // x is two modules in a Field (160 px at 16:9)
const STRIP_H = [16, 180, 1080, 2160];
const SMALL = (h) => h <= 180;   // the 16 and 180 px cells show the whole mark, centred on its box
const A4ROWS = { 16: 2, 180: 3, 1080: 2.5, 2160: 2.5 };   // A4 Strip row heights in modules (they sum to 10)
const STRIP_LABEL = [['16 px', 'Browser tab'], ['180 px', 'App icon'], ['1,080 px', 'Square post'], ['2,160 px', '4K screen']];
// the nine candidates (3 x 3 thirds of the mark's box): [column, row, name], in the order they are tried
const ORDER = [[1, 1, 'centre'], [1, 2, 'bottom-middle'], [2, 0, 'top-right'], [0, 2, 'bottom-left'], [0, 0, 'top-left'], [1, 0, 'top-middle'], [0, 1, 'middle-left'], [2, 1, 'middle-right'], [2, 2, 'bottom-right']];
const OPENERS = ['open-mark', 'open-colour', 'open-expression', 'open-in-use'];
const OPEN_TITLE = { 'open-mark': 'Logo', 'open-colour': 'Colour and type', 'open-expression': 'Expression', 'open-in-use': 'In use' };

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
  // a point only meets the edges at its own height, so the edges are kept in bands down the mark: a detailed logo costs no more than a plain one
  const N = 256, step = (y1 - y0) / N || 1, band = (v) => Math.min(N - 1, Math.max(0, Math.floor((v - y0) / step))), bands = Array.from({ length: N }, () => []);
  for (let k = 0; k < E.length; k += 4) for (let q = band(Math.min(E[k + 1], E[k + 3])), z = band(Math.max(E[k + 1], E[k + 3])); q <= z; q++) bands[q].push(k);
  // where the outline crosses one row, left to right, with the winding to the right of each crossing; samples come row by row, so the last row is kept
  let row = NaN, xs = [], sum = [];
  const cross = (py) => {
    const hits = [];
    if (py >= y0 && py <= y1) for (const k of bands[band(py)]) {
      const ay = E[k + 1], by = E[k + 3], up = ay <= py;
      if (up !== (by <= py)) hits.push([E[k] + ((E[k + 2] - E[k]) * (py - ay)) / (by - ay), up ? 1 : -1]);
    }
    hits.sort((a, b) => a[0] - b[0]); xs = hits.map((h) => h[0]); sum = new Array(hits.length + 1).fill(0);
    for (let q = hits.length - 1; q >= 0; q--) sum[q] = sum[q + 1] + hits[q][1];
    row = py;
  };
  const ink = (px, py) => {
    if (py !== row) cross(py);
    let lo = 0, hi = xs.length;   // the first crossing to the right of the point
    while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m] > px) hi = m; else lo = m + 1; }
    return sum[lo] !== 0;
  };
  return { bbox: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, ink, est: false };
}
const MODELS = new WeakMap();
function markModel(th) {
  if (MODELS.has(th)) return MODELS.get(th);
  let m;
  if (!th.source) m = fromPolys(MARK_PATHS.flatMap(flatten));
  else if (th.logo?.svg) {
    const polys = [], svg = th.logo.svg, readable = svg.length <= 60000;   // a longer drawing is too long to read shape by shape
    if (readable) for (const r of svg.matchAll(/<(path|rect|circle|polygon)\b([^>]*?)\/?>/gi)) {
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
  } else if (th.logo?.image) {   // a picture: its whole box, in the logo's own units (logo.js draws it in a 100 unit high box); no outlines, so the ink is an estimate
    m = { bbox: { x: 0, y: 0, w: (100 * th.logo.image.w) / th.logo.image.h, h: 100 }, ink: (u, v) => (Math.floor(u / 3) + Math.floor(v / 3)) % 2 === 0, est: true };
  } else {
    // the neutral monogram (logo.js: 64 unit box, a 3 stroke rounded square and one letter): the ring is exact, the letter is a density estimate
    const rr = (u, v, a, b, r) => { const cx = Math.min(Math.max(u, a + r), b - r), cy = Math.min(Math.max(v, a + r), b - r); return u >= a && u <= b && v >= a && v <= b && (u - cx) ** 2 + (v - cy) ** 2 <= r * r; };
    m = { bbox: { x: 0.5, y: 0.5, w: 63, h: 63 }, est: true, focus: { x: 20, y: 17, w: 24, h: 29 }, ink: (u, v) => (rr(u, v, 0.5, 63.5, 15.5) && !rr(u, v, 3.5, 60.5, 12.5)) || (u > 20 && u < 44 && v > 17 && v < 46 && (Math.floor(u * 1.5) + Math.floor(v * 1.5)) % 5 < 2) };
  }
  MODELS.set(th, m);
  return m;
}
// the mark from the brand's hook, re-boxed to the ink's own bounding box so that x = height / 8 is the mark's, not its file's
function markHtml(th, M, h, fg, id) {
  const b = M.bbox, w = (h * b.w) / b.h;
  return th.hooks.mark(h, fg, fg, id).replace(/<svg[^>]*>/i, (o) => o.replace(/\swidth="[^"]*"/, ` width="${w}"`).replace(/\sheight="[^"]*"/, ` height="${h}"`).replace(/viewBox="[^"]*"/, `viewBox="${b.x} ${b.y} ${b.w} ${b.h}"`));
}

// a crop of a neutral monogram shows the letter only; the rounded tile outline is dropped, so no bar or sliver of it lands in a window. The tile stays in the locator and the app-icon cell.
function cropMark(th, M, h, fg, id) {
  const s = markHtml(th, M, h, fg, id);
  return M.focus ? s.replace(/<rect\b[^>]*\/>/i, '') : s;
}

// ---- the picker's own copy of the mark (the exported markModel is left as it was). It differs in one thing: the neutral monogram's letter, when it is an N or a P, is drawn as a polygon
// (a bold grotesque approximated from the rendered letter: cap height 26.5 of the 64 unit box, stems 4), so the picker judges curves, gaps and slivers on the letter and not on a hatch.
// Any other letter keeps the density estimate (est: true). curvy: the outlines hold an arc (a run of small turns), so the picker asks a curve of every crop; a mark of straight edges is asked for a gap instead.
const rrPoly = (a, b, r, cw) => {   // a rounded square from a to b (corner radius r), clockwise on screen when cw, else the other way
  const pts = [];
  for (const [cx, cy, a0] of [[b - r, a + r, -90], [b - r, b - r, 0], [a + r, b - r, 90], [a + r, a + r, 180]]) for (let k = 0; k <= 6; k++) { const q = ((a0 + (k * 90) / 6) * Math.PI) / 180; pts.push([cx + r * Math.cos(q), cy + r * Math.sin(q)]); }
  return cw ? pts : pts.reverse();
};
function letterPolys(ch) {
  const C0 = 26.5, y0 = 45 - C0, box = (x0, y0_, x1, y1) => [[x0, y0_], [x1, y0_], [x1, y1], [x0, y1]];
  if (ch === 'N') {
    const W = 20.5, x0 = 32 - W / 2, st = 4, dg = 5.8;
    return [box(x0, y0, x0 + st, y0 + C0), box(x0 + W - st, y0, x0 + W, y0 + C0), [[x0, y0], [x0 + dg, y0], [x0 + W, y0 + C0], [x0 + W - dg, y0 + C0]]];
  }
  if (ch === 'P') {
    const W = 19, x0 = 32 - W / 2, st = 4, ro = 7.6, cx = x0 + W - ro, cy = y0 + ro, arc = (r, from, to) => Array.from({ length: 9 }, (_, k) => { const q = ((from + ((to - from) * k) / 8) * Math.PI) / 180; return [cx + r * Math.cos(q), cy + r * Math.sin(q)]; });
    const outer = [[x0, y0], [cx, y0], ...arc(ro, -90, 90), [x0, y0 + 2 * ro]], inner = [[x0 + st, y0 + st], [x0 + st, y0 + 2 * ro - st], ...arc(ro - st, 90, -90)];
    return [box(x0, y0, x0 + st, y0 + C0), outer, inner];
  }
  return null;
}
// the ink a crop really draws. A neutral monogram's crop is the letter only (cropMark drops the tile), so its edges are the letter's, not the ring's.
function cropInk(th) {
  const M = markModel(th);
  if (!M.focus) return M.ink;
  const lp = letterPolys([...String(th.brand.name || '').trim()][0]?.toUpperCase());
  return lp ? fromPolys(lp).ink : M.ink;
}
const PMODELS = new WeakMap();
function pickModel(th) {
  if (PMODELS.has(th)) return PMODELS.get(th);
  const M = markModel(th);
  let m = M;
  if (M.focus) {
    const ch = [...String(th.brand.name || '').trim()][0]?.toUpperCase(), lp = letterPolys(ch);
    if (lp) { m = fromPolys([rrPoly(0.5, 63.5, 15.5, true), rrPoly(3.5, 60.5, 12.5, false), ...lp]); m.mono = true; m.curvy = true; m.letter = fromPolys(lp).bbox; }
    else m = { ...M, mono: true, curvy: true, letter: M.focus };
  } else {   // arcs show as runs of small turns in the flattened outlines: 8 vertices in a row turning 3 to 30 degrees
    const src = !th.source ? MARK_PATHS.flatMap(flatten) : th.logo?.svg ? [...th.logo.svg.matchAll(/<path\b[^>]*?\sd\s*=\s*["']([^"']*)["']/gi)].flatMap((r) => flatten(r[1])) : [];
    let run = 0, best = 0;
    for (const p of src) for (let k = 0; k < p.length; k++) {
      const a = p[k], b = p[(k + 1) % p.length], c = p[(k + 2) % p.length], t1 = Math.atan2(b[1] - a[1], b[0] - a[0]), t2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
      let d = (Math.abs(t2 - t1) * 180) / Math.PI; if (d > 180) d = 360 - d;
      if (d >= 3 && d <= 30) { run++; best = Math.max(best, run); } else run = 0;
    }
    m = { ...M, curvy: best >= 8 };
  }
  PMODELS.set(th, m);
  return m;
}


// ---- a wide logo drawn in its own colours (a wide picture, or a wide SVG of two or more paints) is never cropped: a crop of it shows mostly the empty plate round the artwork.
// Where the picker would crop the mark, the whole logo is drawn instead, as large as the box holds, on a panel of the ground that fits it, centred in the field. hmax caps the logo's height (the Strip's real heights).
const wholeOwn = (th) => !!(th.source && th.logo && th.logo.type === 'lockup' && (th.logo.image || th.logo.mono === false));
function wholeBox(th, w, h, hmax = Infinity) {   // html for a w x h box (positions inside it): the field colour is the box's own background
  const ar = aspectOf(th.logo), pad = Math.min(40, Math.round(Math.min(w, h) * 0.08)), padV = ar < 0.6 ? Math.max(pad, Math.round(h * 0.12)) : pad, inner = (v) => Math.max(8, Math.min(32, Math.round(v * 0.3)));
  let lh = Math.min(hmax, h - 2 * padV - 16, (w - 2 * pad - 16) / ar), p2 = inner(lh);
  lh = Math.max(4, Math.min(hmax, h - 2 * padV - 2 * p2, (w - 2 * pad - 2 * p2) / ar)); p2 = inner(lh);
  const lw = lh * ar, pw = Math.min(w - 2 * pad, lw + 2 * p2), ph = lh + 2 * p2, px = (w - pw) / 2, py = (h - ph) / 2;
  const L = logoLayout({ theme: th, T: { ink: C.ink } }, 'lockup', { whole: true, h: lh, fg: C.ink, ac: C.ink, id: 'wo', ground: C.bone });
  return `<div style="position:absolute;left:${px}px;top:${py}px;width:${pw}px;height:${ph}px;background:${C.bone}"></div><div style="position:absolute;left:${(w - L.w) / 2}px;top:${(h - L.h) / 2}px;line-height:0">${L.html}</div>`;
}

// ---- colours of a field, read after usePalette has refilled C. field = their main colour, always; the mark and words on it are whichever of their ground and ink reads better.
function fieldColours(kind) {
  const field = kind === 'ink' ? C.ink : C.accent, mark = contrast(C.bone, field) >= 4.5 ? C.bone : contrast(C.ink, field) >= contrast(C.bone, field) ? C.ink : C.bone;
  if (contrast(mark, field) < 3) throw new Error(`pages12: the mark on the field is ${contrast(mark, field).toFixed(2)}:1, under 3:1`);
  const text = contrast(C.bone, field) >= 4.5 ? C.bone : contrast(C.ink, field) >= 4.5 ? C.ink : contrast('#000000', field) >= contrast('#FFFFFF', field) ? '#000000' : '#FFFFFF';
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
const bandDist = (v) => (v < BAND[0] ? BAND[0] - v : v > BAND[1] ? v - BAND[1] : 0);
// a gap run in a line of samples (true = ink): field with ink on both sides, lo to hi long, each bounding ink run at least minInk long (all in the line's own units: pitch per sample).
// Returns [first, end) sample indices of each gap. edgeFree: the bounding ink runs may not touch either end of the line (the stricter reading, reported beside the loose one).
function gapRuns(line, pitch, lo, hi, minInk, edgeFree) {
  const out = [], n = line.length; let i = 0;
  while (i < n && !line[i]) i++;
  while (i < n) {
    let j = i; while (j < n && line[j]) j++;
    if (j >= n) break;
    let k = j; while (k < n && !line[k]) k++;
    if (k >= n) break;
    let e = k; while (e < n && line[e]) e++;
    const gap = (k - j) * pitch;
    if (gap >= lo && gap <= hi && (j - i) * pitch >= minInk && (e - k) * pitch >= minInk && !(edgeFree && (i === 0 || e >= n))) out.push([j, k]);
    i = k;
  }
  return out;
}
// the mark's own gaps (bounded field runs of 0.5 to 4 x between two strokes), found on a 100-step scan of its box in rows and columns, bucketed into the 3 x 3 thirds: one anchor per bucket of 5 or more midpoints
const GAPS = new WeakMap();
function gapAnchors(M) {
  if (GAPS.has(M)) return GAPS.get(M);
  const b = M.bbox, xu = b.h / 8, step = b.h / 100, nu = Math.ceil(b.w / step), nv = Math.ceil(b.h / step), pts = [];
  const lo = 0.5 * xu, hi = 4 * xu, minInk = 0.25 * xu;
  for (let vi = 0; vi < nv; vi++) {
    const v = b.y + (vi + 0.5) * step, line = Array.from({ length: nu }, (_, ui) => M.ink(b.x + (ui + 0.5) * step, v));
    for (const [j, k] of gapRuns(line, step, lo, hi, minInk)) pts.push([b.x + ((j + k) / 2) * step, v]);
  }
  for (let ui = 0; ui < nu; ui++) {
    const u = b.x + (ui + 0.5) * step, line = Array.from({ length: nv }, (_, vi) => M.ink(u, b.y + (vi + 0.5) * step));
    for (const [j, k] of gapRuns(line, step, lo, hi, minInk)) pts.push([u, b.y + ((j + k) / 2) * step]);
  }
  const bins = ORDER.map(() => []);
  for (const p of pts) {
    const c = Math.min(2, Math.floor(((p[0] - b.x) / b.w) * 3)), r = Math.min(2, Math.floor(((p[1] - b.y) / b.h) * 3));
    bins[ORDER.findIndex((o) => o[0] === c && o[1] === r)].push(p);
  }
  const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
  const out = [];
  bins.forEach((bin, i) => { if (bin.length >= 5) out.push({ i, name: 'gap ' + ORDER[i][2], au: med(bin.map((p) => p[0])), av: med(bin.map((p) => p[1])) }); });
  GAPS.set(M, out);
  return out;
}
// a crop with the point (au, av) of the mark at the field's centre, snapped to a module line the way crop() does
function cropAt(M, G, F, au, av, nx) {
  const b = M.bbox, s = (nx * G.m * 8) / b.h;
  return { s, ox: Math.round((F.w / 2 - (au - b.x) * s) / G.m) * G.m, oy: Math.round((F.h / 2 - (av - b.y) * s) / G.m) * G.m };
}
// the tests on one crop, from one raster at a 4 px step. Index: 0 band (35 to 65% inked), 1 split (the sheet side), 2 feature (a curve in view, or for a mark with no arc a gap), 3 focus (the monogram's letter),
// 4 hygiene (no run along an edge under 40 px, no crumb under 24 px anywhere), 5 dead field (no all-field row or column band over 2 modules), 6 head (the A4 running head's strip, 24 to 56 px, is ink-free: headClear is where ink first comes in),
// 7 locator (the 20 px inset, 48 px mark and label at the field's bottom-left, with 12 px round it, is ink-free)
const LOC = { mh: 48, inset: 20, labelW: 80, pad: 12 };
const STEP = 4;
function rasterOf(M, c, F) {   // a window F.w x F.h (field coordinates) of the mark under the crop c, sampled at the centre of each 4 px cell
  const b = M.bbox, W = Math.ceil((F.w - 2) / STEP), H = Math.ceil((F.h - 2) / STEP);
  return { W, H, gr: Array.from({ length: H }, (_, j) => Array.from({ length: W }, (_, i) => M.ink((2 + STEP * i - c.ox) / c.s + b.x, (2 + STEP * j - c.oy) / c.s + b.y))) };
}
// connected pieces of one colour (4-neighbour), their sample counts and boxes
function pieces(gr, W, H) {
  const lab = Array.from({ length: H }, () => new Int32Array(W).fill(-1)), out = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (lab[j][i] >= 0) continue;
    const v = gr[j][i], id = out.length, st = [[i, j]]; lab[j][i] = id;
    const o = { v, n: 0, x0: i, x1: i, y0: j, y1: j }; out.push(o);
    while (st.length) {
      const [x, y] = st.pop(); o.n++; o.x0 = Math.min(o.x0, x); o.x1 = Math.max(o.x1, x); o.y0 = Math.min(o.y0, y); o.y1 = Math.max(o.y1, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H && lab[ny][nx] < 0 && gr[ny][nx] === v) { lab[ny][nx] = id; st.push([nx, ny]); } }
    }
  }
  return out;
}
// the longest run of one value along a line, per run: the shortest run under limit (samples), or Infinity
function shortRun(line, limit) {
  let i = 0, worst = Infinity;
  while (i < line.length) { let j = i; while (j < line.length && line[j] === line[i]) j++; if ((j - i) * STEP < limit) worst = Math.min(worst, (j - i) * STEP); i = j; }
  return worst;
}
// a curve in view: 15 degree bins of the boundary's normal angle (a 5 x 5 window gradient); 4 neighbouring bins holding 3 or more boundary samples each is an arc
function hasCurve(gr, W, H) {
  const bins = new Array(24).fill(0);
  for (let j = 3; j < H - 3; j++) for (let i = 3; i < W - 3; i++) {
    if (!gr[j][i] || (gr[j][i - 1] && gr[j][i + 1] && gr[j - 1][i] && gr[j + 1][i])) continue;
    let gx = 0, gy = 0;
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) if (gr[j + dj][i + di]) { gx += di; gy += dj; }
    if (!gx && !gy) continue;
    bins[Math.floor((((Math.atan2(gy, gx) * 180) / Math.PI + 360 + 7.5) % 360) / 15) % 24]++;
  }
  for (let k = 0; k < 24; k++) if ([0, 1, 2, 3].every((q) => bins[(k + q) % 24] >= 3)) return true;
  return false;
}
function hygiene(gr, W, H) {
  const sliver = Math.min(shortRun(gr[0], 40), shortRun(gr[H - 1], 40), shortRun(gr.map((r) => r[0]), 40), shortRun(gr.map((r) => r[W - 1]), 40));
  let crumb = Infinity;
  for (const p of pieces(gr, W, H)) { const d = Math.min((p.x1 - p.x0 + 1) * STEP, (p.y1 - p.y0 + 1) * STEP); if (d < 24) crumb = Math.min(crumb, d); }
  return { sliver, crumb };
}
// o: { xpx (the mark's x in px, for the gap lengths), split ('left' | 'bottom' | none), loc (the locator zone), head (the head strip) }
function probe(M, c, F, o) {
  const { W, H, gr } = rasterOf(M, c, F), xpx = o.xpx;
  let hit = 0; for (const row of gr) for (const v of row) if (v) hit++;
  const cov = hit / (W * H), t1 = cov >= BAND[0] && cov <= BAND[1];
  // split: where ink touches the sheet-side edge (the field's left column at 16:9, its bottom row on A4), 75% of those scan lines hold at least a module of ink from it
  let touch = 0, long = 0;
  if (o.split === 'left') for (let j = 0; j < H; j++) { if (!gr[j][0]) continue; touch++; let n = 0; while (n < W && gr[j][n]) n++; if (n * STEP >= o.m) long++; }
  else if (o.split === 'bottom') for (let i = 0; i < W; i++) { if (!gr[H - 1][i]) continue; touch++; let n = 0; while (n < H && gr[H - 1 - n][i]) n++; if (n * STEP >= o.m) long++; }
  const t2 = touch === 0 || long / touch >= 0.75;
  // gap in view: scan lines (rows and columns) holding a gap run; 10 of them is 40 px of scan
  const lo = 0.5 * xpx, hi = 4 * xpx, minInk = 0.25 * xpx; let gl = 0, gs = 0;
  for (let j = 0; j < H; j++) { gl += gapRuns(gr[j], STEP, lo, hi, minInk).length ? 1 : 0; gs += gapRuns(gr[j], STEP, lo, hi, minInk, true).length ? 1 : 0; }
  for (let i = 0; i < W; i++) { const col = gr.map((r) => r[i]); gl += gapRuns(col, STEP, lo, hi, minInk).length ? 1 : 0; gs += gapRuns(col, STEP, lo, hi, minInk, true).length ? 1 : 0; }
  const gap = gl * STEP >= o.m / 2, curve = M.curvy ? hasCurve(gr, W, H) : false;
  const t3 = M.mono ? curve || gap : M.curvy ? curve : gap;   // a monogram's crop may show the letter's gap (the ring's curve is mostly out of view at the larger x)
  // focus: at least half of the estimated letter's box inside the window (only a mark whose letter is an estimate has one)
  let t4 = true;
  if (M.focus && M.est) {
    const f = M.focus, b = M.bbox, u0 = -c.ox / c.s + b.x, u1 = (F.w - c.ox) / c.s + b.x, v0 = -c.oy / c.s + b.y, v1 = (F.h - c.oy) / c.s + b.y;
    const iw = Math.max(0, Math.min(u1, f.x + f.w) - Math.max(u0, f.x)), ih = Math.max(0, Math.min(v1, f.y + f.h) - Math.max(v0, f.y));
    t4 = (iw * ih) / (f.w * f.h) >= 0.5;
  }
  // hygiene: an edge run (either colour) under 40 px is a sliver, a piece under 24 px across is a crumb. A monogram's letter is drawn from an approximation, so it is also tested
  // with the crop nudged 16 px each way; all five must hold.
  let { sliver, crumb } = hygiene(gr, W, H);
  if (M.mono && t1 && t3 && sliver === Infinity && crumb === Infinity) for (const [dx, dy] of [[16, 0], [-16, 0], [0, 16], [0, -16]]) { const q = rasterOf(M, { ...c, ox: c.ox + dx, oy: c.oy + dy }, F), h = hygiene(q.gr, q.W, q.H); sliver = Math.min(sliver, h.sliver); crumb = Math.min(crumb, h.crumb); }
  const t5 = sliver === Infinity && crumb === Infinity;
  // dead field: the longest band of rows (or columns) with no ink at all
  let deadR = 0, deadC = 0, r = 0;
  for (let j = 0; j < H; j++) { if (gr[j].some(Boolean)) r = 0; else { r++; deadR = Math.max(deadR, r); } }
  r = 0; for (let i = 0; i < W; i++) { if (gr.some((row) => row[i])) r = 0; else { r++; deadC = Math.max(deadC, r); } }
  const dead = Math.max(deadR, deadC) * STEP, t6d = dead <= 2 * o.m;
  // head strip (A4): how far along the running head's strip the first ink comes
  let headClear = Infinity;
  if (o.head) { outer: for (let i = 0; i < W; i++) for (let j = Math.floor((o.head.y0 - 2) / STEP); j <= Math.ceil((o.head.y1 - 2) / STEP); j++) if (gr[j]?.[i]) { headClear = 2 + i * STEP; break outer; } }
  // locator zone: ink-free
  let loc = true;
  if (o.loc) for (let j = Math.max(0, Math.floor((o.loc.y0 - 2) / STEP)); j < H && loc; j++) for (let i = Math.max(0, Math.floor((o.loc.x0 - 2) / STEP)); i < W && 2 + i * STEP <= o.loc.x1; i++) if (gr[j][i]) { loc = false; break; }
  return { cov, tests: [t1, t2, t3, t4, t5, t6d, true, loc], gapLines: gl, gapLinesStrict: gs, curve, sliver: Number.isFinite(sliver) ? sliver : 0, crumb: Number.isFinite(crumb) ? crumb : 0, dead, headClear, splitRatio: touch ? long / touch : 1 };
}
// the levels of the picker: a crop must pass every test of a level; the levels give way in turn, the locator's first (the locator is then left off that page), then dead field, then the split
const LEVELS = [[0, 1, 2, 3, 4, 5, 6, 7], [0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 6], [0, 2, 3, 4, 6], [0, 2, 4, 6], [0, 4, 6]];
const monoNx = (M) => (M.mono ? [2, 3, 4] : [NX, 1.5, 1]);   // x in modules, tried in turn; a monogram has a ring and one letter, so it needs a larger x (3 or 4 modules) to reach the band
// every candidate for the openers, tested: for each x the mark's own gap anchors first, then the nine thirds
const CANDS = new WeakMap();
function candidatesFor(th, a4) {
  const key = a4 ? 'a4' : 'wide', M = pickModel(th), G = GRID[key], F = fieldRect(G), b = M.bbox;
  if (!CANDS.has(th)) CANDS.set(th, {});
  const memo = CANDS.get(th);
  if (memo[key]) return memo[key];
  const list = [], mw = LOC.mh * (b.w / b.h), loc = { x0: LOC.inset - LOC.pad, x1: LOC.inset + mw + 16 + LOC.labelW + LOC.pad, y0: F.h - LOC.inset - LOC.mh - LOC.pad, y1: F.h };
  const head = a4 ? { y0: 24, y1: 56 } : null;
  const NUDGE = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];   // the crop as the anchor sets it, then a module either way each side: a nudged crop keeps its anchor
  const bin = (u, v) => ORDER.findIndex((o) => o[0] === Math.min(2, Math.floor(((u - b.x) / b.w) * 3)) && o[1] === Math.min(2, Math.floor(((v - b.y) / b.h) * 3)));
  for (const nx of monoNx(M)) {
    const pts = [];
    for (const g of gapAnchors(M)) pts.push(['gap', g.i, g.name, g.au, g.av]);
    ORDER.forEach(([c, r, name], i) => pts.push(['thirds', i, name, b.x + (b.w * (2 * c + 1)) / 6, b.y + (b.h * (2 * r + 1)) / 6]));
    if (M.letter) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const u = M.letter.x + (M.letter.w * (2 * c + 1)) / 6, v = M.letter.y + (M.letter.h * (2 * r + 1)) / 6; pts.push(['letter', bin(u, v), 'letter ' + ORDER[ORDER.findIndex((o) => o[0] === c && o[1] === r)][2], u, v]); }
    for (let n = 0; n < NUDGE.length; n++) for (const [kind, i, name, au, av] of pts) { const c0 = cropAt(M, G, F, au, av, nx), [dx, dy] = NUDGE[n], c = { ...c0, ox: c0.ox + dx * G.m, oy: c0.oy + dy * G.m }; list.push({ kind, i, nx, name, nudge: n, ...c, au, av, ...probe(M, c, F, { xpx: nx * G.m, m: G.m, split: a4 ? 'bottom' : 'left', loc, head }) }); }
  }
  return (memo[key] = list);
}
// the running heads of the four openers (the A4 head sits on the field): where each ends, from its measured box
function headEnds(th) {
  const G = GRID.a4, TT = pageLists(th).TITLES;
  return OPENERS.map((id) => { const hb = headBox(th, G, TT[id] || OPEN_TITLE[id]); return hb.x + hb.w; });
}
// four openers, four different anchors. Opener 0 (p03) takes the first thirds candidate (in x, then the order of the nine) that passes the most tests of the first level it can, within the x it may use
// (16:9 x = 2 modules, A4 and monograms their list); openers 1 to 3 walk the whole list from the start, skipping any whose point lies within a sixth of the mark's box of one already used.
// Each opener takes the first crop that passes a whole level; the head of an A4 opener must also clear its own running head.
function anchorsFor(th, a4) {
  const key = a4 ? 'a4' : 'wide', M = pickModel(th), b = M.bbox;
  if (!ANCH.has(th)) ANCH.set(th, {});
  const memo = ANCH.get(th);
  if (memo[key]) return memo[key];
  const list = candidatesFor(th, a4), ends = a4 ? headEnds(th) : [], nxs0 = M.mono ? [2, 3, 4] : a4 ? [NX, 1.5, 1] : [NX];
  const out = [], used = [], sep = M.mono ? 12 : 6;   // anchors apart by a sixth of the mark's box (a monogram's, a twelfth: its letter is small in it)
  
  for (let k = 0; k < 4; k++) {
    let pool = list.filter((a) => !used.some((u) => Math.abs(a.au - u.au) < b.w / sep && Math.abs(a.av - u.av) < b.h / sep));
    if (!pool.length) pool = list;
    if (k === 0) pool = pool.filter((a) => a.kind === 'thirds' && nxs0.includes(a.nx));
    const okLevel = (a, lv) => lv.every((q) => a.tests[q]) && (!a4 || lv.indexOf(6) < 0 || a.headClear >= ends[k]);
    let pick = null, level = -1;
    for (let l = 0; l < LEVELS.length && !pick; l++) { pick = pool.find((a) => okLevel(a, LEVELS[l])); level = l; }
    if (!pick) { pick = pool.reduce((best, a) => (bandDist(a.cov) < bandDist(best.cov) ? a : best)); level = LEVELS.length; }
    if (a4 && pick.headClear < ends[k]) {   // no plate behind the head; take the best crop that keeps the mark clear of it, if any does
      const clear = pool.filter((a) => a.headClear >= ends[k]);
      let alt = null, altL = -1;
      for (let l = 0; l < LEVELS.length && !alt; l++) { alt = clear.find((a) => okLevel(a, LEVELS[l])); altL = l; }
      if (!alt && clear.length) { alt = clear.reduce((best, a) => (bandDist(a.cov) < bandDist(best.cov) ? a : best)); altL = LEVELS.length; }
      if (alt) { pick = alt; level = altL; }
    }
    out.push({ ...pick, level, headOk: !a4 || pick.headClear >= ends[k], locOk: pick.tests[7] }); used.push(pick);
  }
  return (memo[key] = out);
}
// every candidate with its test results, and which opener (0 to 3) took it, for the build report
function probeTable(th, a4) {
  const picks = anchorsFor(th, a4), ends = a4 ? headEnds(th) : [];
  return candidatesFor(th, a4).map((a) => ({ kind: a.kind, i: a.i, name: a.name, nx: a.nx, nudge: a.nudge, cov: +a.cov.toFixed(3), band: a.tests[0], split: a.tests[1], feat: a.tests[2], focus: a.tests[3], hyg: a.tests[4], dead: a.tests[5], loc: a.tests[7], head: a4 ? OPENERS.map((_, k) => a.headClear >= ends[k]).join('') : '', curve: a.curve, gapLines: a.gapLines, sliver: a.sliver, crumb: a.crumb, deadPx: a.dead, picked: picks.findIndex((p) => p.kind === a.kind && p.name === a.name && p.nx === a.nx && p.nudge === a.nudge) }));
}

// ---- type blocks
const T = (P, o) => t(P, { id: 'text', f: 'b', line: Math.round(o.size * 1.3), ...o });
function displayFit(th, text, sizes, w, maxLines) {
  // the largest step at which the title holds in maxLines (a title wraps at 104 before it shrinks to 72)
  const face = faceFor(th, 'display', dispWt(th)), ww = w / (face.approx ? 1.15 : 1);
  // a size only holds when the longest word fits the span whole (wrap would split it mid-word otherwise)
  const words = String(text).split(/\s+/).filter(Boolean), longest = (size) => Math.max(...words.map((x) => measure(x, face, size, dispLs(th, size))));
  for (const size of sizes) { if (longest(size) > ww) continue; const lines = wrap(text, face, size, ww, dispLs(th, size)); if (lines.length <= maxLines) return { size, lines }; }
  const size = sizes[sizes.length - 1];
  return { size, lines: wrap(text, face, size, ww, dispLs(th, size)).slice(0, maxLines) };
}
// a title of three or more words that wrapped to two lines: the break that leaves the two lines nearest in width (both within the span), the shorter first line on a tie; no lone word
function balance2(th, text, d, w) {
  const words = String(text).split(/\s+/).filter(Boolean);
  if (words.length < 3 || d.lines.length !== 2) return d;
  const face = faceFor(th, 'display', dispWt(th)), ww = w / (face.approx ? 1.15 : 1), ls = dispLs(th, d.size);
  let best = null;
  for (let k = 1; k < words.length; k++) {
    const a = words.slice(0, k).join(' '), c = words.slice(k).join(' '), wa = measure(a, face, d.size, ls), wc = measure(c, face, d.size, ls);
    if (wa > ww || wc > ww) continue;
    const diff = Math.abs(wa - wc);
    if (!best || diff < best.diff - 1e-6 || (Math.abs(diff - best.diff) <= 1e-6 && wa < best.wa)) best = { lines: [a, c], diff, wa };
  }
  return best ? { size: d.size, lines: best.lines } : d;
}
const STEPS = (Ty) => [Ty.disp, 88, 72, 60].filter((v, i, a) => v <= Ty.disp && a.indexOf(v) === i);   // display sizes tried in turn: 104 (A4 88), 88, 72, 60
const dispWt = (th) => (th.source ? th.type.displayWeight : 500);
const dispLs = (th, s) => (th.source ? th.type.track(s) : -0.045);
const pad2 = (n, total) => String(n).padStart(String(total).length, '0');

// ---- the new chrome: running head (name and part, top-left), folio (mono, bottom-right), Free credit. A page passes the colours of the ground each sits on.
import { slotAttr } from '../../08_v2_book/lib/blocks.js';
function runHead(P, th, G, o) {   // o: x, part, c (name), c2 (part), size
  const row = G.m / 2, size = o.size || 12, stack = o.w && headBox(th, G, o.part).w - G.m - 16 > o.w;   // o.w: the room on a narrow panel; a longer name wraps in it and the part goes under
  return T(P, { x: o.x ?? G.m, y: row - 8 - (size > 12 ? 1 : 0), size, line: 16, wt: 500, c: o.c, fixed: true, id: null, html: `<span${slotAttr(P, { id: 'all.name', h: th.brand.name, x: G.m, w: 240, size: 12, wt: 500 }, 'text')}>${esc(th.brand.name)}</span>${o.part ? `<span${slotAttr(P, { id: 'all.section-' + String(o.part).toLowerCase().replace(/[^a-z0-9]+/g, '-'), h: o.part, x: G.m, w: 300, size: 12, wt: 400 }, 'text')} style="color:${o.c2 || o.c};font-weight:400">${esc(o.part)}</span>` : ''}`, st: stack ? `width:${o.w}px;display:flex;flex-direction:column;white-space:normal;` : 'display:flex;gap:16px;white-space:nowrap;' });
}
// the running head's box on a page (page coordinates), measured: the name, a 16 px gap and the part, at 12 px, with 16 px of margin each side
function headBox(th, G, part) {
  const face = faceFor(th, 'body', 500), k = face.approx ? 1.15 : 1, wd = (s) => measure(s, face, 12, 0) * k;
  return { x: 0, y: 0, w: G.m + wd(th.brand.name) + (part ? 16 + wd(part) : 0) + 16, h: G.m };
}
const folio = (P, ctx, G, colour, right = G.w - G.m) => ctx.single ? '' : t(P, { fixed: true, f: 'm', right, y: (G === GRID.wide ? G.h - G.m / 2 : 1123 - 90.8 / 2) - 8, size: 12, line: 16, wt: 400, c: colour, h: `${pad2(ctx.folio, ctx.total)} / ${ctx.total}` });
const credit = (P, ctx, x, y, colour, right) => (ctx.free ? T(P, { fixed: true, ...(right != null ? { right } : { x }), y, size: 12, line: 16, wt: 500, c: colour, h: CREDIT }) : '');

// ---- the Field: one rectangle of whole modules, the mark cropped by its edges, and its locator (the whole mark at 48 px with the crop drawn on it)
function field(P, th, o) {   // o: x, y, w, h, kind, a (an anchor from anchorsFor or crop), id; m (the module, by width when absent), nx (x in modules, NX when absent)
  const M = markModel(th), cl = fieldColours(o.kind), b = M.bbox, a = o.a;
  const art = rect(P, { id: 'box', x: o.x, y: o.y, w: o.w, h: o.h, bg: cl.field, st: 'overflow:hidden;', html: wholeOwn(th) ? wholeBox(th, o.w, o.h) : `<div style="position:absolute;left:${a.ox}px;top:${a.oy}px;line-height:0">${cropMark(th, M, b.h * a.s, cl.mark, o.id)}</div>` });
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
  // the A4 module is 79.4 px; the key names the whole module (80 px, 120 px), as the 16:9 pages do
  const label = t(P, { id: 'px', f: 'm', x: o.stack ? o.x + px : o.x + px + mw + 16, y: o.stack ? o.y + py + o.mh + 16 : o.y + o.h / 2 - 8, size: 12, line: 16, wt: 400, c: cl.text, h: `x = ${Math.round((o.nx * o.m) / 40) * 40} px` });
  return nc(art) + label;
}

// the locator on an opener's Field, in page coordinates: the whole mark solid in the mark colour, the crop's frame over it (Hi when the brand has one, else the mark colour) with a field-colour ring just inside it
// so the frame reads where it crosses the mark's own strokes, and the label beside it
function openerLocator(P, th, F, a, cl, id, xpx) {
  const M = markModel(th), b = M.bbox, mh = LOC.mh, k = mh / b.h, mw = b.w * k, x0 = F.x + LOC.inset, y0 = F.y + F.h - LOC.inset - mh;
  const fx = x0 + (-a.ox / a.s) * k, fy = y0 + (-a.oy / a.s) * k, fw = (F.w / a.s) * k, fh = (F.h / a.s) * k;
  // a customer's logo has its own colours, which can match what the crop shows behind the key: the key sits on a panel of the field colour
  const back = th.logo && (th.logo.svg || th.logo.image) ? rect(P, { x: x0 - 8, y: y0 - 8, w: mw + 16 + 88 + 8, h: mh + 16, bg: cl.field, r: 6 }) : '';
  const art = back + `<div style="position:absolute;left:${x0}px;top:${y0}px;line-height:0">${markHtml(th, M, mh, cl.mark, id + 'l')}</div>`
    + rect(P, { x: fx, y: fy, w: fw, h: fh, bd: cl.hi, bw: 1.5, st: 'box-sizing:border-box;' }) + rect(P, { x: fx + 1.5, y: fy + 1.5, w: fw - 3, h: fh - 3, bd: cl.field, bw: 1.5, st: 'box-sizing:border-box;' });
  return nc(art) + t(P, { id: 'px', f: 'm', x: x0 + mw + 16, y: y0 + mh / 2 - 8, size: 12, line: 16, wt: 400, c: cl.text, h: `x = ${Math.round(xpx / 40) * 40} px` });
}

// ---- the Strip: the same mark at four real heights around one anchor, cells separated by a 2 px gap of the field colour.
// cells: [{ x, y, w, h }] (the crop windows); heights: px; the mark's anchor sits at each window's centre.
function strip(P, th, o) {   // o: cells, heights, ai (anchor index), fg, bg, id
  const M = markModel(th), b = M.bbox, PM = pickModel(th);
  return nc(o.cells.map((cell, n) => {
    if (wholeOwn(th)) return rect(P, { id: 'box', x: cell.x, y: cell.y, w: cell.w, h: cell.h, bg: o.bg, st: 'overflow:hidden;', html: wholeBox(th, cell.w, cell.h, o.heights[n]) });
    if (cell.whole && o.heights[n] === STRIP_H[1] && !PM.mono) {   // the 180 px cell is an app icon: a 180 px tile (22% corner), Ink (or the ground when Ink is under 3:1 on the field) with the mark inside it at 60% of the tile, so the mark has clear space
      const inkTile = contrast(C.ink, o.bg) >= 3, tile = inkTile ? C.ink : o.fg, fg = inkTile ? o.fg : o.bg, bx = 108, w = Math.min(bx, (bx * b.w) / b.h), h = (w * b.h) / b.w;
      return rect(P, { id: 'box-b', x: cell.x, y: cell.y, w: cell.w, h: cell.h, bg: o.bg, st: 'overflow:hidden;', html: rect(P, { x: cell.w / 2 - 90, y: cell.h / 2 - 90, w: 180, h: 180, bg: tile, r: 40 }) + `<div style="position:absolute;left:${cell.w / 2 - w / 2}px;top:${cell.h / 2 - h / 2}px;line-height:0">${markHtml(th, M, h, fg, `${o.id}s${n}`)}</div>` });
    }
    const [c, r] = ORDER[cell.whole ? 0 : o.ai], s = o.heights[n] / b.h, pt = o.pick && o.pick[n], ax = pt ? (pt.au - b.x) * s : ((b.w * (2 * c + 1)) / 6) * s, ay = pt ? (pt.av - b.y) * s : ((b.h * (2 * r + 1)) / 6) * s;
    return rect(P, { id: 'mark', x: cell.x, y: cell.y, w: cell.w, h: cell.h, bg: o.bg, st: 'overflow:hidden;', html: `<div style="position:absolute;left:${cell.w / 2 - ax}px;top:${cell.h / 2 - ay}px;line-height:0">${cropMark(th, M, o.heights[n], o.fg, `${o.id}s${n}`)}</div>` });
  }).join(''));
}
// the Strip's anchor: the first candidate (in the Field's order) whose two crop cells, the 1,080 and 2,160 px ones, both ink 35 to 65% of their window; else the nearest
const SANCH = new WeakMap();
function stripAnchor(th, a4, cell) {   // cell: the first crop cell (the 1,080 or 2,160 px one); the memo is keyed by its size, so 16:9 and A4 each get their own
  const key = `${Math.round(cell.w)}x${Math.round(cell.h)}`, memo = SANCH.get(th) || {}; SANCH.set(th, memo);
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
// the two large cells each get their own anchor (gap anchors first, then the nine thirds, then a 6 x 6 grid): the first that inks 35 to 65% of its window, shows a curve (or for straight marks a gap),
// leaves no edge run under 40 px or crumb under 24 px, and has no all-field band over 2 modules; the second cell's anchor is at least a sixth of the mark's box from the first's. Memo keyed by the cells' sizes and heights.
const SPICK = new WeakMap();
function stripPicks(th, cells, heights) {   // cells, heights: the crop cells in drawn order; returns [{ au, av }] per crop cell
  const M = pickModel(th), b = M.bbox, key = cells.map((c, i) => `${Math.round(c.w)}x${Math.round(c.h)}@${heights[i]}`).join(','), memo = SPICK.get(th) || {}; SPICK.set(th, memo);
  if (memo[key]) return memo[key];
  const pts = [...gapAnchors(M).map((g) => [g.au, g.av])];
  ORDER.forEach(([c, r]) => pts.push([b.x + (b.w * (2 * c + 1)) / 6, b.y + (b.h * (2 * r + 1)) / 6]));
  for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) pts.push([b.x + (b.w * (2 * c + 1)) / 12, b.y + (b.h * (2 * r + 1)) / 12]);
  const lv = [[0, 2, 3, 4, 5], [0, 2, 3, 4], [0, 3, 4], [0, 4]], out = [];
  cells.forEach((cell, n) => {
    const s = heights[n] / b.h, F = { w: cell.w, h: cell.h };
    const ok = pts.filter(([u, v]) => !out.some((q) => Math.abs(u - q.au) < b.w / 6 && Math.abs(v - q.av) < b.h / 6)).map(([u, v]) => ({ au: u, av: v, ...probe(M, { s, ox: cell.w / 2 - (u - b.x) * s, oy: cell.h / 2 - (v - b.y) * s }, F, { xpx: Math.min(heights[n] / 8, 160), m: 80 }) }));
    out.push(lv.reduce((f, L) => f || ok.find((a) => L.every((q) => a.tests[q])), null) || ok.reduce((best, a) => (bandDist(a.cov) < bandDist(best.cov) ? a : best)));
  });
  return (memo[key] = out.map((a) => ({ au: a.au, av: a.av })));
}
const stripLabel = (P, n, x, y, colour) => t(P, { fixed: true, x, y, size: 12, line: 16, wt: 500, c: colour, html: `${num(P, STRIP_LABEL[n][0])} ${esc(STRIP_LABEL[n][1])}` });

const section = (P, ctx, g, bg, ink, body) => `<section class="pg" data-id="${ctx.id}" style="width:${g.w}px;height:${g.h}px;background:${bg};color:${ink}">${body}</section>`;
const ctxTitle = (th, ctx) => (pageLists(th).TITLES[ctx.id] || OPEN_TITLE[ctx.id] || ctx.title);

// ---- cover and back cover: a full-bleed field, the Strip, and the title (cover) or the contact (back)
// anchors for the crop cells of a strip, indexed by cell (the small cells have none)
function pickFor(cells, heights, th) {
  const idx = cells.map((c, i) => (c.whole ? -1 : i)).filter((i) => i >= 0), got = stripPicks(th, idx.map((i) => cells[i]), idx.map((i) => heights[i])), out = [];
  idx.forEach((i, k) => { out[i] = got[k]; });
  return out;
}
function coverOrBack(P, g, ctx, th, back) {
  const k = g.a4 ? 'a4' : 'wide', G = GRID[k], Ty = TYPE[k], cl = fieldColours('accent'), heights = back ? [...STRIP_H].reverse() : STRIP_H, labels = back ? [3, 2, 1, 0] : [0, 1, 2, 3];
  let body = '', cells = [];
  if (!g.a4) {   // 4 cells of 4 modules; the crop cells fill rows 1 to 7, the two small cells (16 and 180 px) rows 1 to 4 and show the whole mark, so the title sits clear under them
    cells = heights.map((h, n) => ({ x: n * 320 + 1, y: 80, w: 318, h: SMALL(h) ? 320 : 560, whole: SMALL(h) }));
    body += strip(P, th, { cells, heights, ai: stripAnchor(th, false, cells.find((c) => !c.whole)), pick: pickFor(cells, heights, th), fg: cl.mark, bg: cl.field, id: 'c' + ctx.folio });
    // every cell is framed in one solid hairline in the mark colour, on each edge that is not a page edge (where it crosses a crop's cream it disappears into it)
    const xs = back ? 640 : 0, xb = back ? 0 : 640, hl = (x, y, w, h) => rect(P, { x, y, w, h, bg: cl.mark, cls: 'hl' });
    body += hl(0, 80, 1280, 1) + hl(xs, 399, 640, 1) + hl(xb, 639, 640, 1) + hl(xs + 319.5, 80, 1, 320) + hl(xb + 319.5, 80, 1, 560) + hl(639.5, 80, 1, 560);
    labels.forEach((n, i) => { body += stripLabel(P, n, i * 320 + 20, cells[i].whole ? 80 + 320 - 20 - 16 : 672, cl.text); });
    body += T(P, { id: 'all.name', x: G.m, y: 40 - 10, size: Ty.body, line: 20, wt: 500, c: cl.text, h: th.brand.name });
    if (back) body += credit(P, ctx, 0, 32, cl.text, G.w - G.m);
    else body += t(P, { fixed: true, right: G.w - G.m, y: 32, size: 12, line: 16, wt: 400, c: cl.text, html: `${ctx.free ? `<span>${esc(CREDIT)}</span>` : ''}<span>${esc(th.brand.version)}</span>`, st: 'display:flex;gap:24px;white-space:nowrap;' });
  } else {       // 4 rows of 10 modules wide in the top 10 rows (16 px 2, 180 px 3, the two crops 2.5 modules tall); the first 2 modules of each row carry its label
    let top = 0;
    cells = heights.map((h) => { const rh = A4ROWS[h] * G.m, c = { x: 2 * G.m, y: top + 1, w: G.w - 2 * G.m, h: rh - 2, top, rh, whole: SMALL(h) }; top += rh; return c; });
    body += strip(P, th, { cells, heights, ai: stripAnchor(th, true, cells.find((c) => !c.whole)), pick: pickFor(cells, heights, th), fg: cl.mark, bg: cl.field, id: 'c' + ctx.folio });
    const hl = (x, y, w, h) => rect(P, { x, y, w, h, bg: cl.mark, cls: 'hl' });   // one frame for every row: a left edge, a line at the top of each row after the first, a foot (the top bleeds)
    body += hl(2 * G.m, 0, 1, 794) + cells.slice(1).map((c) => hl(2 * G.m, c.top, G.w - 2 * G.m, 1)).join('') + hl(2 * G.m, 793, G.w - 2 * G.m, 1);
    labels.forEach((n, i) => { body += stripLabel(P, n, 20, cells[i].top + cells[i].rh - 36, cl.text); });
    const fy = 1123 - 90.8 / 2 - 8;   // row 13 holds the name and the version (row 0 is the Strip's)
    body += T(P, { fixed: true, id: null, x: G.m, y: fy, size: 12, line: 16, wt: 500, c: cl.text, html: `<span${slotAttr(P, { id: 'all.name', h: th.brand.name, x: G.m, w: 240, size: 12, wt: 500 }, 'text')}>${esc(th.brand.name)}</span>${back ? '' : `<span${slotAttr(P, { id: 'version', h: th.brand.version, x: G.m, w: 120, size: 12, wt: 400 }, 'text')} style="font-weight:400">${esc(th.brand.version)}</span>`}`, st: 'display:flex;gap:16px;white-space:nowrap;' });
    body += credit(P, ctx, 0, fy, cl.text, G.w - G.m);
  }
  if (!back) {   // the title: two lines of display, left at the margin, on clear field under the small cells (80 px clear of the crops); the last baseline is y 616 at 16:9
    const w = g.a4 ? G.w - 2 * G.m : 480, d = balance2(th, ctxTitle(th, ctx), displayFit(th, ctxTitle(th, ctx), STEPS(Ty), w, 2), w), line = Math.round(d.size * 0.95), base = g.a4 ? 13 * G.m - 20 : 616;
    body += t(P, { id: 'text', f: 'd', x: G.m, base, lines: d.lines.length, w: w + 40, size: d.size, line, wt: dispWt(th), ls: dispLs(th, d.size), c: cl.text, html: d.lines.map(esc).join('<br>'), st: 'white-space:nowrap;' });
  } else {       // the contact, at lead size: 16:9 hangs its last line at y 624 under the small cells' frames (x 660); A4 starts 40 px under the Strip
    const rows = [th.brand.site, th.brand.email, th.brand.phone].map((v) => String(v || '').trim()).filter(Boolean), lh = Math.round(Ty.lead * 1.4);
    const x = g.a4 ? G.m : 660, y0 = g.a4 ? 10 * G.m + 40 : 624 - rows.length * lh;
    rows.forEach((v, i) => { body += T(P, { id: 'text-b', x, y: y0 + i * lh, size: Ty.lead, line: lh, wt: 400, c: cl.text, h: v }); });
  }
  return section(P, ctx, g, cl.field, cl.text, body);
}

// ---- openers: a Bone sheet with the part title and its pages, and a Field (7 x 9 modules at 16:9, rows 0 to 8 on A4) carrying the mark on its own anchor
function opener(P, g, ctx, th) {
  const k = g.a4 ? 'a4' : 'wide', G = GRID[k], Ty = TYPE[k], idx = OPENERS.indexOf(ctx.id), a = anchorsFor(th, g.a4)[idx], F = fieldRect(G);
  const cl = fieldColours(ctx.id === 'open-in-use' ? 'ink' : 'accent'), title = ctxTitle(th, ctx), sheetInk = C.ink, quiet = C.t2;   // the sheet is Stone (the field edge must always read); Text 2 holds 4.5:1 on Stone, Text 3 does not
  // A4: the running head sits straight on the field in the ground colour; the picker kept the mark clear of it (headOk). Only a crop that could not be kept clear gets the field's plate behind the head.
  const hb = g.a4 ? headBox(th, G, title) : null;
  const f = field(P, th, { ...F, kind: ctx.id === 'open-in-use' ? 'ink' : 'accent', a, id: 'o' + ctx.folio, keep: g.a4 && !a.headOk ? [{ x: hb.x, y: 24, w: hb.w, h: 32 }] : [] });
  const w = g.a4 ? G.w - 2 * G.m : 560, d = balance2(th, title, displayFit(th, title, STEPS(Ty), w, 2), w), line = Math.round(d.size * 0.95);
  const top = g.a4 ? 10 * G.m - ((d.lines.length - 1) * G.m) / 2 : 4 * G.m - (d.lines.length - 1) * G.m;
  let body = f.html;
  d.lines.forEach((l, i) => { body += t(P, { id: 'text', f: 'd', x: G.m, y: top + i * line, size: d.size, line, wt: dispWt(th), ls: dispLs(th, d.size), c: sheetInk, h: l, st: 'white-space:nowrap;' }); });
  // the part's pages (the part nav): number in mono, then the page title
  const sec = (ctx.sections || []).find((s) => s.n === ctx.secN), ids = sec ? sec.ids.filter((x) => !x.startsWith('open-')) : [], TT = pageLists(th).TITLES;
  const y0 = g.a4 ? 12 * G.m : 6 * G.m, rh = g.a4 ? 20 : 24, nx = g.a4 ? G.m + 36 : G.m + 48;
  ids.slice(0, 5).forEach((id, i) => {
    const n = ctx.list.indexOf(id) + 1;
    body += t(P, { fixed: true, f: 'm', x: G.m, y: y0 + i * rh, size: Ty.body, line: rh, wt: 400, c: quiet, h: pad2(n, ctx.total) });
    body += t(P, { id: 'text-b', x: nx, y: y0 + i * rh, size: Ty.body, line: rh, wt: 400, c: sheetInk, h: TT[id] || id, st: `max-width:${(g.a4 ? G.w - G.m : 640) - nx}px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;` });
  });
  // chrome: the running head sits on the sheet at 16:9 and on the field on A4; the folio sits on the sheet
  body += g.a4 ? runHead(P, th, G, { part: title, c: cl.text, c2: cl.text }) : runHead(P, th, G, { part: title, c: sheetInk, c2: quiet });
  // the locator: the whole mark at 48 px, the crop drawn on it as a 1.5 px frame, and x = N px; 20 px in from the field's bottom-left. Drawn only where the mark leaves that corner clear.
  if (a.locOk && !wholeOwn(th)) body += openerLocator(P, th, F, a, cl, 'o' + ctx.folio, a.nx * G.m);
  body += folio(P, ctx, G, quiet, g.a4 ? G.w - G.m : 8 * G.m);   // the folio always sits on the sheet (at 16:9 at the sheet's right margin), so the mark can never reach it
  const cy = g.a4 ? 1123 - 90.8 / 2 - 8 : 672;
  body += credit(P, ctx, G.m, cy, quiet);
  return section(P, ctx, g, C.stone, sheetInk, body);
}

PAGES.cover = page((P, g, ctx, th) => coverOrBack(P, g, ctx, th, false));
PAGES.contact = page((P, g, ctx, th) => coverOrBack(P, g, ctx, th, true));
for (const id of OPENERS) PAGES[id] = page(opener);
export const _debug = { markModel, anchorsFor, fieldColours, probeTable };
// shared with the page files (pages13.js onward): the grid, the type scale, the chrome, the Field and the crop maths
export { cropInk, cropMark, wholeOwn, wholeBox, TYPE, ORDER, BAND, NX, T, nc, headBox, runHead, folio, credit, field, locator, crop, coverage, fieldColours, markModel, markHtml, displayFit, dispWt, dispLs, pad2, section, ctxTitle };
