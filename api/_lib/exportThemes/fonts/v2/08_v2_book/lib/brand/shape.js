// A brand's mark as a shape: its outlines flattened to polylines, so a page can count how much of a window the mark inks and crop it well.
// Plain JS, no canvas: the page build is synchronous. Used by the pages that show the mark very large (Toolbook's Field, and the graphics pages).
import { esc } from '../blocks.js';
import { contrast } from '../tones.js';
import { drawPaints, gradients, layout, manyPaints, paintCount, svgBox } from './logo.js';
import { faceFor, measure, wrap } from './fit.js';

// The last digits of a power, a sine or a cosine differ between machines. Points are kept to a millionth of a unit, so one book is drawn the same everywhere.
const fix6 = (v) => Math.round(v * 1e6) / 1e6, steady = (polys) => polys.map((p) => p.map(([x, y]) => [fix6(x), fix6(y)]));
function arcTo(out, x1, y1, rx, ry, phi, fa, fs, x2, y2, fine) {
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
  const n = Math.max(4, Math.ceil((Math.abs(da) * fine) / (Math.PI / 16)));
  for (let i = 1; i <= n; i++) { const a = a0 + (da * i) / n; out.push([cp * rx * Math.cos(a) - sp * ry * Math.sin(a) + cx, sp * rx * Math.cos(a) + cp * ry * Math.sin(a) + cy]); }
}
export function flatten(d, fine = 1) {   // an SVG path (M L H V C S Q T A Z, absolute or relative) as closed polylines. fine: more points a curve, for a shape drawn very large
  const tk = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) || [], polys = [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, cur = null, lcx = 0, lcy = 0, lastC = '';
  const nx = () => parseFloat(tk[i++]), go = (px, py) => { cur.push([px, py]); x = px; y = py; };
  const bez = (pts) => { const steps = 12 * fine; for (let k = 1; k <= steps; k++) { const u = k / steps, v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, e = u * u * u; cur.push([a * pts[0][0] + b * pts[1][0] + c * pts[2][0] + e * pts[3][0], a * pts[0][1] + b * pts[1][1] + c * pts[2][1] + e * pts[3][1]]); } };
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
    } else if (K === 'A') { const rx = nx(), ry = nx(), ph = nx(), fa = nx(), fs = nx(), ex = nx() + ox, ey = nx() + oy; arcTo(cur, x, y, rx, ry, ph, fa, fs, ex, ey, fine); x = ex; y = ey; }
    else if (K === 'Z') { x = sx; y = sy; cur = [[x, y]]; polys.push(cur); }
    else break;
    lastC = K;
  }
  return steady(polys.filter((p) => p.length > 2));
}
// a model: { bbox, ink(u, v), est } in the mark's own units. ink() is the nonzero winding test over every outline.
export function fromPolys(polys) {
  const E = []; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys) for (let k = 0; k < p.length; k++) {
    const a = p[k], b = p[(k + 1) % p.length]; E.push(a[0], a[1], b[0], b[1]);
    x0 = Math.min(x0, a[0]); y0 = Math.min(y0, a[1]); x1 = Math.max(x1, a[0]); y1 = Math.max(y1, a[1]);
  }
  // a point only meets the edges at its own height, so the edges are kept in bands down the mark: a detailed logo costs no more than a plain one
  const N = 256, step = (y1 - y0) / N || 1, band = (v) => Math.min(N - 1, Math.max(0, Math.floor((v - y0) / step))), bands = Array.from({ length: N }, () => []);
  for (let k = 0; k < E.length; k += 4) for (let q = band(Math.min(E[k + 1], E[k + 3])), z = band(Math.max(E[k + 1], E[k + 3])); q <= z; q++) bands[q].push(k);
  // where the outline crosses one row, left to right, with the winding to the right of each crossing; a scan comes back to the same rows (always, when it runs down a column), so each is worked out once
  let row = NaN, xs = [], sum = []; const kept = new Map();
  const cross = (py) => {
    const was = kept.get(py); if (was) { [xs, sum] = was; row = py; return; }
    const hits = [];
    if (py >= y0 && py <= y1) for (const k of bands[band(py)]) {
      const ay = E[k + 1], by = E[k + 3], up = ay <= py;
      if (up !== (by <= py)) hits.push([E[k] + ((E[k + 2] - E[k]) * (py - ay)) / (by - ay), up ? 1 : -1]);
    }
    hits.sort((a, b) => a[0] - b[0]); xs = hits.map((h) => h[0]); sum = new Array(hits.length + 1).fill(0);
    for (let q = hits.length - 1; q >= 0; q--) sum[q] = sum[q + 1] + hits[q][1];
    if (kept.size > 8000) kept.clear(); kept.set(py, [xs, sum]); row = py;
  };
  const ink = (px, py) => {
    if (py !== row) cross(py);
    let lo = 0, hi = xs.length;   // the first crossing to the right of the point
    while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m] > px) hi = m; else lo = m + 1; }
    return sum[lo] !== 0;
  };
  // n points along one row, left to right, into on from q0: one walk along the crossings, the same answers as ink()
  // (turns, when given, is told only where ink starts and stops, so a column count needs no picture)
  const line = (x, w, py, n, on, q0, turns) => { if (py !== row) cross(py); let p = 0; for (let i = 0; i < xs.length && p < n; i++) {   // up to each crossing the answer is the same, so it is filled in one go
    let e = Math.min(n, Math.max(p, Math.ceil(((xs[i] - x) * n) / w - 0.5))); while (e > p && xs[i] <= x + ((e - 0.5) * w) / n) e--; while (e < n && xs[i] > x + ((e + 0.5) * w) / n) e++;
    if (sum[i] !== 0) { if (turns) { turns[p]++; turns[e]--; } else on.fill(1, q0 + p, q0 + e); } p = e;
  } };
  return { bbox: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, ink, line, points: E.length >> 2, est: false };
}

// ---- every shape of an SVG as polylines, with its own transform and its groups' transforms applied
const mul = (m, k) => [m[0] * k[0] + m[2] * k[1], m[1] * k[0] + m[3] * k[1], m[0] * k[2] + m[2] * k[3], m[1] * k[2] + m[3] * k[3], m[0] * k[4] + m[2] * k[5] + m[4], m[1] * k[4] + m[3] * k[5] + m[5]];
function matrixOf(text) {
  let m = [1, 0, 0, 1, 0, 0];
  for (const [, fn, args] of String(text || '').matchAll(/(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g)) {
    const v = args.trim().split(/[\s,]+/).map(Number), r = ((v[0] || 0) * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    if (fn === 'matrix') m = mul(m, v);
    else if (fn === 'translate') m = mul(m, [1, 0, 0, 1, v[0], v[1] || 0]);
    else if (fn === 'scale') m = mul(m, [v[0], 0, 0, v[1] ?? v[0], 0, 0]);
    else if (fn === 'rotate') { if (v.length > 2) m = mul(m, [1, 0, 0, 1, v[1], v[2]]); m = mul(m, [c, s, -s, c, 0, 0]); if (v.length > 2) m = mul(m, [1, 0, 0, 1, -v[1], -v[2]]); }
    else m = mul(m, fn === 'skewX' ? [1, 0, Math.tan(r), 1, 0, 0] : [1, Math.tan(r), 0, 1, 0, 0]);
  }
  return m;
}
export function svgPolys(svg, fine = 1, seen = null) {
  const body = String(svg).replace(/<(defs|clipPath|mask|symbol|style)\b[\s\S]*?<\/\1>/gi, ''), out = [], stack = [{ m: [1, 0, 0, 1, 0, 0], fill: '', stroke: 'none', sw: 1 }];
  for (const [, close, tag, attrs, self] of body.matchAll(/<(\/?)([a-z]+)\b((?:"[^"]*"|'[^']*'|[^'">])*?)(\/?)>/gi)) {
    const k = tag.toLowerCase(), group = k === 'svg' || k === 'g';
    if (close) { if (group && stack.length > 1) stack.pop(); continue; }
    const at = (n) => (new RegExp(`(?:^|\\s)${n}\\s*=\\s*["']([^"']*)["']`).exec(attrs) || [])[1], css = (n) => (new RegExp(`(?:^|;)\\s*${n}\\s*:\\s*([^;]+)`).exec(at('style') || '') || [])[1];
    const top = stack[stack.length - 1], here = { m: mul(top.m, matrixOf(at('transform'))), fill: css('fill') ?? at('fill') ?? top.fill, stroke: css('stroke') ?? at('stroke') ?? top.stroke, sw: parseFloat(css('stroke-width') ?? at('stroke-width') ?? top.sw) || 0 };
    if (group) { if (!self) stack.push(here); continue; }
    const v = (n) => parseFloat(at(n)) || 0, polys = [], filled = !/^\s*(none|transparent)/.test(here.fill), lined = !/^\s*(none|transparent)/.test(here.stroke) && here.sw > 0;
    const round = (rx, ry) => Array.from({ length: 64 * fine }, (_, q) => [v('cx') + rx * Math.cos((q * Math.PI) / (32 * fine)), v('cy') + ry * Math.sin((q * Math.PI) / (32 * fine))]);
    if (k === 'path' && at('d')) { if (filled) polys.push(...flatten(at('d'), fine)); else if (lined) return null; }
    else if (k === 'rect') { const x = v('x'), y = v('y'), w = v('width'), h = v('height'), e = lined ? here.sw / 2 : 0; if (!filled) return null;
      const r0 = at('rx') ?? at('ry'), r = r0 ? Math.min((parseFloat(r0) || 0) + e, w / 2 + e, h / 2 + e) : 0, q = 8 * fine, turn = (cx, cy, a) => Array.from({ length: q + 1 }, (_, j) => [cx + r * Math.cos(a + (j * Math.PI) / (2 * q)), cy + r * Math.sin(a + (j * Math.PI) / (2 * q))]);
      const l = x - e, u = y - e, R = x + w + e, d = y + h + e;
      polys.push(r ? [...turn(l + r, u + r, Math.PI), ...turn(R - r, u + r, -Math.PI / 2), ...turn(R - r, d - r, 0), ...turn(l + r, d - r, Math.PI / 2)] : [[l, u], [R, u], [R, d], [l, d]]); }
    else if (k === 'circle' || k === 'ellipse') {
      const rx = k === 'circle' ? v('r') : v('rx'), ry = k === 'circle' ? v('r') : v('ry'), e = lined ? here.sw / 2 : 0;
      polys.push(round(rx + e, ry + e)); if (!filled && rx > e) polys.push(round(rx - e, ry - e).reverse());
    } else if (k === 'polygon' && at('points')) { const p = at('points').trim().split(/[\s,]+/).map(Number); polys.push(Array.from({ length: p.length >> 1 }, (_, q) => [p[2 * q], p[2 * q + 1]])); }
    else if (/^(use|image|text|line|polyline)$/.test(k)) return null;   // a drawing this reader cannot measure
    const own = steady(polys.filter((p) => p.length > 2 && p.every((q) => q.every(Number.isFinite))).map((p) => p.map(([x, y]) => [here.m[0] * x + here.m[2] * y + here.m[4], here.m[1] * x + here.m[3] * y + here.m[5]])));
    // every shape runs the same way round, so where two overlap in one colour they join up instead of cutting a hole
    const turn = (p) => p.reduce((a, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * y; }, 0), most = own.map(turn).reduce((a, v) => (Math.abs(v) > Math.abs(a) ? v : a), 0);
    const put = most < 0 ? own.map((p) => [...p].reverse()) : own; out.push(...put);
    if (seen && put.length) seen.push({ paint: (filled ? here.fill : here.stroke).trim() || '#000000', polys: put });
  }
  return out.length ? out : null;
}
// The paints of a logo and how they lie: over = pairs [a, b] where a is drawn on top of b, bare = the paints that also stand on the page itself. A drawing that cannot be
// measured is read as every paint on every other, so none is ever run into another.
const LAYERS = new Map();
export function paintLayers(svg) {
  const key = String(svg); if (LAYERS.has(key)) return LAYERS.get(key);
  const name = (v) => { const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v); return m ? ('#' + (m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1])).toUpperCase() : /^url\(/i.test(v) ? v : v.toLowerCase(); };
  const shapes = [], polys = key.length <= 60000 && !/<style\b|<clipPath\b|<mask\b/i.test(key) ? svgPolys(key, 1, shapes) : null, over = new Map(), bare = new Set(); let paints;
  if (!polys) {
    paints = [...new Set([...key.matchAll(/\b(?:fill|stroke)\s*[=:]\s*["']?(#[0-9a-f]{6}|#[0-9a-f]{3}\b|url\(#[^)]+\))/gi)].map((m) => name(m[1])))];
    for (const a of paints) { bare.add(a); for (const b of paints) if (a < b) over.set(a + b, [a, b]); }
  } else {
    for (const s of shapes) { s.paint = name(s.paint); const xs = s.polys.flat(); s.x0 = Math.min(...xs.map((q) => q[0])); s.x1 = Math.max(...xs.map((q) => q[0])); s.y0 = Math.min(...xs.map((q) => q[1])); s.y1 = Math.max(...xs.map((q) => q[1])); }
    paints = [...new Set(shapes.map((s) => s.paint))];
    const has = (s, x, y) => { if (x < s.x0 || x > s.x1 || y < s.y0 || y > s.y1) return false; let w = 0; for (const p of s.polys) for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[j], [c, d] = p[i]; if ((b <= y) !== (d <= y)) { const side = (c - a) * (y - b) - (x - a) * (d - b); if (d > b ? side > 0 : side < 0) w += d > b ? 1 : -1; } } return w !== 0; };
    const n = shapes.length > 60 ? 28 : 56, hits = new Map(), X0 = Math.min(...shapes.map((s) => s.x0)), Y0 = Math.min(...shapes.map((s) => s.y0)), WW = Math.max(...shapes.map((s) => s.x1)) - X0, HH = Math.max(...shapes.map((s) => s.y1)) - Y0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = X0 + ((i + 0.5) * WW) / n, y = Y0 + ((j + 0.5) * HH) / n, at = shapes.filter((s) => has(s, x, y)).map((s) => s.paint); if (!at.length) continue;
      const top = at.pop(); let q = at.length - 1; while (q >= 0 && at[q] === top) q--;
      if (q < 0) hits.set(top, (hits.get(top) || 0) + 1); else over.set(top + at[q], [top, at[q]]);
    }
    const all = [...hits.values()].reduce((a, v) => a + v, 0); for (const [p, v] of hits) if (v > all * 0.004) bare.add(p);   // a hair of a part past the edge is not standing on the page
  }
  const r = { paints, over: [...over.values()], bare }; if (LAYERS.size > 60) LAYERS.clear(); LAYERS.set(key, r); return r;
}

// ---- the shape a page may crop. The customer's mark when it is a drawing with open ground in it; otherwise (a picture, a solid badge, no logo) the first letter of
// their name in their own heading face, so a crop is always theirs and never a stock shape. { bbox, ink, own, draw({ x, y, w, h }, width, height, fg, ground, id) }
const ART = new WeakMap(), once = (f) => { const had = new Map(); return (k) => { if (!had.has(k)) had.set(k, f(k)); return had.get(k); }; };
// a window found for a logo is kept, so the next page or the next look at the same logo doesn't search again (the last few dozen answers, as paintLayers keeps)
const WINDOWS = new Map(), found = (m, ask, f) => { if (!m.key) return f(); const k = ask + m.key; if (!WINDOWS.has(k)) { if (WINDOWS.size > 60) WINDOWS.clear(); WINDOWS.set(k, f()); } return WINDOWS.get(k); };
export function markArt(th) {
  if (ART.has(th)) return ART.get(th);
  const L = th.logo, polys = L?.svg && L.svg.length <= 60000 ? svgPolys(L.svg) : null;
  let art = null;
  // a drawing of thousands of points has only tiny curves, so they need no finer steps
  if (polys) {
    const m = fromPolys(polys), c = inked(m, { x: m.bbox.x, y: m.bbox.y, w: m.bbox.w, h: m.bbox.h });
    if (m.bbox.w > 0 && m.bbox.h > 0 && c > 0.04 && c < 0.86) art = { ...m, own: true, polys: once((fine) => { const f = polys.reduce((a, p) => a + p.length, 0) > 4000 ? Math.min(fine, 2) : fine; return f === 1 ? polys : svgPolys(L.svg, f); }), key: L.svg, draw: (b, w, h, fg, ground, id, least) => drawPaints(L.svg, { vb: b, w, h, fg, ground, uid: id, least }) };
  }
  if (!art) {
    const ch = ([...String(th.brand.name).trim()].find((c) => /[\p{L}\p{N}]/u.test(c)) || 'A').toUpperCase(), face = faceFor(th, 'display'), path = face.font?.getPath?.(ch, 0, 0, 100);
    const d = path?.toPathData?.(2), p = d ? flatten(d) : [];
    const open = (b, w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${b.x} ${b.y} ${b.w} ${b.h}" preserveAspectRatio="xMidYMid slice">`;
    if (p.length) art = { ...fromPolys(p), own: false, polys: once((fine) => flatten(d, fine)), key: d, draw: (b, w, h, fg) => `${open(b, w, h)}<path d="${d}" fill="${fg}"/></svg>` };
    else art = { bbox: { x: 6, y: -72, w: 60, h: 72 }, own: false, ink: (u, v) => u > 6 && u < 66 && v > -72 && v < 0 && (Math.floor(u / 4) + Math.floor(v / 4)) % 2 === 0,
      draw: (b, w, h, fg) => `${open(b, w, h)}<text x="36" y="0" text-anchor="middle" font-family="${esc(th.fonts.display)}" font-weight="${th.type.displayWeight}" font-size="100" fill="${fg}">${esc(ch)}</text></svg>` };
  }
  ART.set(th, art);
  return art;
}
// the share of a window (in the shape's own units) that is inked
export function inked(m, b, n = 24) { let c = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (m.ink(b.x + ((i + 0.5) * b.w) / n, b.y + ((j + 0.5) * b.h) / n)) c++; return c / (n * n); }

// How much of a window is thin pieces: the share of its scan lines that hold a run of ink or ground shorter than `least` (a share of the window's side). cuts: extra
// upright edges (shares of the width) that end a run, for a drawing cut into bands. on: the n x n samples, row by row.
function sample(m, x, y, w, h, n) { const on = new Uint8Array(n * n); if (m.line) { for (let q = 0; q < n; q++) m.line(x, w, y + ((q + 0.5) * h) / n, n, on, q * n); return on; } for (let q = 0; q < n; q++) for (let p = 0; p < n; p++) on[q * n + p] = m.ink(x + ((p + 0.5) * w) / n, y + ((q + 0.5) * h) / n) ? 1 : 0; return on; }
// most: past this the exact share no longer matters, so the count stops there
export function thinness(on, n, least, cuts = [], most = Infinity) {
  const stop = new Uint8Array(n + 1); for (const c of cuts) stop[Math.round(c * n)] = 1; let bad = 0; const few = Math.min(least * n, n), cap = most * 2 * n;
  for (let q = 0; q < n && bad <= cap; q++) {
    let run = 1; const r = q * n;
    for (let p = 1; p <= n; p++) if (p < n && on[r + p] === on[r + p - 1] && !stop[p]) run++; else { if (run < few) { bad++; break; } run = 1; }
    run = 1;
    for (let p = 1, d = q; p <= n; p++, d += n) if (p < n && on[d + n] === on[d]) run++; else { if (run < few) { bad++; break; } run = 1; }
  }
  return bad / (2 * n);
}
// A window whose side just clips a corner of the shape shows a tiny nick there: an outline that turns, or starts, within a few hundredths of the side.
function nicked(m, b) {
  const N = 600, line = (side, d) => { const out = []; let was; for (let q = 0; q < N; q++) { const f = (q + 0.5) / N, e = side % 2 ? 1 - d : d, on = side < 2 ? m.ink(b.x + e * b.w, b.y + f * b.h) : m.ink(b.x + f * b.w, b.y + e * b.h); if (q && on !== was) out.push(f); was = on; } return out; };
  for (let side = 0; side < 4; side++) { const [p, q, r] = [0.001, 0.02, 0.039].map((d) => line(side, d)); if (p.length !== q.length || q.length !== r.length || p.some((v, i) => Math.abs(r[i] - 2 * q[i] + v) > 0.0035 && Math.abs(q[i] - v) < 0.03)) return true; }
  return false;
}
// The small scraps in a window: how many joined-up patches of ink or ground are under `least` of it. cuts: upright edges that part two patches.
function scraps(on, n, least, cuts = []) {
  const seen = new Uint8Array(n * n), stop = new Uint8Array(n + 1), todo = new Int32Array(n * n), few = least * n * n; let found = 0; for (const c of cuts) stop[Math.round(c * n)] = 1;
  for (let s = 0; s < n * n; s++) {
    if (seen[s]) continue;
    let size = 0, left = 1; const v = on[s]; seen[s] = 1; todo[0] = s;
    while (left) {
      const c = todo[--left], x = c % n; size++;
      if (x > 0 && !stop[x] && !seen[c - 1] && on[c - 1] === v) { seen[c - 1] = 1; todo[left++] = c - 1; }
      if (x < n - 1 && !stop[x + 1] && !seen[c + 1] && on[c + 1] === v) { seen[c + 1] = 1; todo[left++] = c + 1; }
      if (c >= n && !seen[c - n] && on[c - n] === v) { seen[c - n] = 1; todo[left++] = c - n; }
      if (c < n * n - n && !seen[c + n] && on[c + n] === v) { seen[c + n] = 1; todo[left++] = c + n; }
    }
    if (size < few) found++;
  }
  return found;
}
// The windows of a w x h box that crop the shape best: near half inked, no thin leftovers (a piece under a tenth of the tile), and each unlike the ones already used.
// zoom: the box's height as a share of the shape's height; one list for all, or one list a box.
export const crops = (m, boxes, zoom = [0.45, 0.58, 0.72]) => found(m, 'crops ' + JSON.stringify([m.own, boxes, zoom]), () => cropsOf(m, boxes, zoom)).map((c) => ({ ...c }));
function cropsOf(m, boxes, zoom) {
  const B = m.bbox, used = [], n = 30;
  return boxes.map(({ w, h }, k) => {
    const all = []; let top = -Infinity; const ar = w / h, unit = Math.min(B.h, B.w * 1.6);
    for (const z of Array.isArray(zoom[0]) ? zoom[k] : zoom) {
      const bh = unit * z * (ar < 1 ? 1 : 1 / Math.sqrt(ar)), bw = bh * ar;
      for (let j = 0; j <= 12; j++) for (let i = 0; i <= 12; i++) {
        const x = B.x - bw * 0.25 + ((B.w - bw * 0.5) * i) / 12, y = B.y - bh * 0.25 + ((B.h - bh * 0.5) * j) / 12, on = sample(m, x, y, bw, bh, n);
        let c = 0, turns = 0; for (let q = 0; q < n * n; q++) { c += on[q]; if (q % n && on[q] !== on[q - 1]) turns++; if (q >= n && on[q] !== on[q - n]) turns++; }
        c /= n * n; if (c < 0.2 || c > 0.76) continue;
        const lines = turns / (2 * n);   // one or two edges a line reads bold; more reads busy
        let like = 0; for (const u of used) { let e = 0; for (let q = 0; q < n * n; q++) if (u[q] === on[q]) e++; e /= n * n; like = Math.max(like, e, 1 - e); }
        const most = -(m.own && !k && B.w < B.h * 1.2 ? (Math.max(0, y - B.y) / B.h) * 2 : 0) - Math.abs(c - 0.5) * 1.1 - Math.max(0, lines - 1.6) * 0.5 - Math.max(0, 1.15 - lines) * 1.8 - Math.max(0, like - 0.55) * 3.4; if (most < top - 0.3501) continue;   // it can't come close enough to be picked: the looks below only take points off
        // a sliver on the very edge falls between the samples: the shape changes between the edge and just inside it
        let edge = 0; for (let q = 0; q < n; q++) { const f = (q + 0.5) / n; for (const [e, d] of [[0.003, 0.04], [0.997, 0.96]]) { if (m.ink(x + e * bw, y + f * bh) !== m.ink(x + d * bw, y + f * bh)) edge++; if (m.ink(x + f * bw, y + e * bh) !== m.ink(x + f * bw, y + d * bh)) edge++; } }
        // the first and largest cut of a drawn figure keeps its head
        const score = -(m.own && !k && B.w < B.h * 1.2 ? (Math.max(0, y - B.y) / B.h) * 2 : 0) - scraps(on, n, 0.09) * 0.3 - edge * 0.08 - thinness(on, n, 0.13) * 3.2 - Math.abs(c - 0.5) * 1.1 - Math.max(0, lines - 1.6) * 0.5 - Math.max(0, 1.15 - lines) * 1.8 - Math.max(0, like - 0.55) * 3.4;
        top = Math.max(top, score); all.push({ score, x, y, w: bw, h: bh, on });
      }
    }
    // the best of them, or the next best that clips no corner
    all.sort((a, b) => b.score - a.score); let best = all.slice(0, 40).find((b) => b.score > all[0].score - 0.35 && !nicked(m, b)) || all[0];
    if (!best) { const bh = B.h * 1.1, bw = bh * ar; best = { x: B.x + B.w / 2 - bw / 2, y: B.y + B.h / 2 - bh / 2, w: bw, h: bh, on: new Uint8Array(n * n) }; }
    used.push(best.on);
    return best;
  });
}
// The window for a drawing cut into upright bands: as much of the mark as reads, no thin piece either side of a cut, and no wide band left empty.
// sets: the ways the bands may run (widest first, or widest last); the window says which it chose (set).
const BESIDE = [0.004, 0.012, 0.028, -0.004, -0.012, -0.028];
export const bandWindow = (m, w, h, sets) => ({ ...found(m, 'band ' + JSON.stringify([w, h, sets]), () => bandOf(m, w, h, sets)) });
function bandOf(m, w, h, sets) {
  const B = m.bbox, n = 80, tries = []; let best = null;
  const top = Math.max(1.12, (B.h * 1.12 * w) / h / B.w), scales = top <= 1.5 ? [1.06, 1.1, 1.14, 1.18, 1.22, 1.26, 1.3, 1.36, 1.42] : [1.12, 1.24, 1.36, 1.5, 1.68, 1.86, 2.1, 2.35, 2.7, 3.1];
  const fast = detailed(m) ? 2 : 1;   // a drawing of thousands of points: half the places, half the sizes, so it is found in a quarter of the time
  for (const k of scales.filter((_, q) => q % fast === 0)) {
    const vw = B.w * k, vh = (vw * h) / w, tall = vh < B.h;
    for (let i = 0; i <= 14; i += fast) for (let j = 0; j <= (tall ? 6 : 0); j++) {
      const x = B.x + B.w - vw + ((vw - B.w) * i) / 14, y = tall ? B.y - vh * 0.1 + ((B.h - vh * 0.8) * j) / 6 : B.y + B.h / 2 - vh / 2, seen = Math.min(1, vh / B.h), off = Math.abs(x + vw / 2 - (B.x + B.w / 2)) / vw;
      const baseOf = (c) => -Math.abs(c - 0.48) * 0.9 + seen * 3.2 - off * 0.8 - (top <= 1.5 && Math.min(B.x - x, x + vw - B.x - B.w) < vw * 0.045 ? 0.8 : 0) - (m.own ? (tall ? Math.max(0, y - B.y) / B.h : 0) : Math.abs(y + vh / 2 - (B.y + B.h / 2)) / B.h) * 1.6;   // a letter cut at its foot reads as another letter, so it is cut evenly; a drawing keeps its head
      tries.push({ x, y, vw, vh, baseOf, most: baseOf(0.48), at: tries.length });
    }
  }
  tries.sort((a, b) => b.most - a.most || a.at - b.at);
  // every look only takes points off, so a window is dropped as soon as it can't beat the best; equal scores go to the one listed first
  const beats = (score, at, set) => !best || score > best.score || (score === best.score && (at < best.at || (at === best.at && set < best.set))), out = (score) => best && score < best.score - 1e-9;
  for (const { x, y, vw, vh, baseOf, most, at } of tries) {
    if (out(most)) break;
    let on = m.line ? null : sample(m, x, y, vw, vh, n), all = 0; const inCol = new Int32Array(n + 1);
    if (on) { for (let q = 0; q < n * n; q++) if (on[q]) { inCol[q % n]++; all++; } }
    else { for (let q = 0; q < n; q++) m.line(x, vw, y + ((q + 0.5) * vh) / n, n, null, 0, inCol); for (let p = 0, run = 0; p < n; p++) { run += inCol[p]; inCol[p] = run; all += run; } }
    const base = baseOf(all / (n * n));
    if (!out(base)) sets.forEach((cuts, set) => {
        const ends = [0, ...cuts, 1].map((v) => Math.round(v * n)); let empty = 0;
        for (let b = 1; b < ends.length; b++) { let s = 0; for (let p = ends[b - 1]; p < ends[b]; p++) s += inCol[p]; s /= n * (ends[b] - ends[b - 1]); if (s < 0.1 || s > 0.94) empty += (ends[b] - ends[b - 1]) / n; }
        if (out(base - empty * 1.6)) return;
        // an upright edge of the mark that lands just beside a cut leaves a hairline there, thinner than the samples see: look close to each cut
        let near = 0; for (let q = 0; q < 16; q++) for (const c0 of cuts) { const v = y + ((q + 0.5) * vh) / 16; for (const d of BESIDE) if (m.ink(x + c0 * vw, v) !== m.ink(x + (c0 + d) * vw, v)) near++; }
        if (out(base - empty * 1.6 - (near / (96 * cuts.length)) * 10)) return;
        on = on || sample(m, x, y, vw, vh, n);
        const thin = thinness(on, n, 0.045, cuts, best ? (base - empty * 1.6 - (near / (96 * cuts.length)) * 10 - best.score) / 2 + 1e-6 : Infinity) * 2; if (out(base - thin - empty * 1.6 - (near / (96 * cuts.length)) * 10)) return;
        const score = base - thin - empty * 1.6 - (near / (96 * cuts.length)) * 10 - Math.min(5, scraps(on, n, 0.006, cuts)) * 0.12;
        if (beats(score, at, set)) best = { score, x, y, w: vw, h: vh, set, at };
      });
  }
  return best;
}
// The pieces of a mark that stand side by side with clear ground between them (a letter and an ear of wheat; two rings and a square), left to right, the fullest one first in
// `lead`. A mark that is one drawing, or a line of many letters, is one piece. Each: { bbox, ink, path(k, x, y, fine) }, path() being its outline in page units.
const PIECES = new WeakMap();
export function pieces(th) { if (!PIECES.has(th)) PIECES.set(th, piecesOf(th)); return PIECES.get(th); }
function piecesOf(th) {
  const art = markArt(th), polys = art.polys?.(1);
  if (!polys || (art.own && (Object.keys(gradients(th.logo.svg)).length || paintLayers(th.logo.svg).over.length))) return null;   // a gradient, or one part drawn on another: a single-colour cut would lose it, so the page draws the logo itself
  const box = (list) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of list) for (const [x, y] of p) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return { x: a, y: b, w: c - a, h: d - b }; };
  const items = polys.map((p) => ({ b: box([p]) })).sort((p, q) => p.b.x - q.b.x), B = art.bbox, groups = [];
  for (const { b } of items) { const g = groups[groups.length - 1]; if (g && b.x < g.x1 + B.h * 0.05) g.x1 = Math.max(g.x1, b.x + b.w); else groups.push({ x0: b.x, x1: b.x + b.w }); }
  const cut = (g) => (p) => { const b = box([p]), m = b.x + b.w / 2; return m >= g.x0 && m <= g.x1; }, rough = groups.map((g) => polys.filter(cut(g)));
  const twin = (a, b) => a.count === b.count && Math.abs(a.bbox.w - b.bbox.w) < B.h * 0.02 && Math.abs(a.bbox.h - b.bbox.h) < B.h * 0.02;
  const ok = groups.length > 1 && groups.length <= 4 && rough.every((l) => { const b = box(l); return b.h > B.h * 0.5 && b.w > B.h * 0.2; }), sets = ok ? groups : [{ x0: -Infinity, x1: Infinity }];
  const num = (v) => Math.round(v * 10) / 10;
  const list = sets.map((g) => {
    const mine = polys.filter(cut(g)), m = fromPolys(mine);
    return { ...m, count: mine.length, path: (k, x, y, fine = 1) => (fine === 1 ? mine : art.polys(fine).filter(cut(g))).map((p) => 'M' + p.map(([u, v]) => `${num(x + (u - m.bbox.x) * k)} ${num(y + (v - m.bbox.y) * k)}`).join('L') + 'Z').join('') };
  });
  // two rings and a square repeat as ring, square
  const all = { ...art, count: polys.length, path: (k, x, y, fine = 1) => (fine === 1 ? polys : art.polys(fine)).map((p) => 'M' + p.map(([u, v]) => `${num(x + (u - B.x) * k)} ${num(y + (v - B.y) * k)}`).join('L') + 'Z').join('') };
  // parts: every piece as it stands, twins too; word: three or more side by side, so it is shown whole, never as one of its letters
  return { whole: all, parts: list, word: list.length > 2, list: list.filter((q, i) => list.findIndex((o) => twin(o, q)) === i), lead: list.reduce((a, b) => (b.count > a.count ? b : a)) };
}
// ---- parts every kit's pages share, so a page has something to say whatever the person made
// A face shown in full: capitals, small letters, figures and signs, broken where it stands largest in the box. { rows, size, line }
export function alphabet(th, role, wt, w, h, { max = 96, lead = 1.14 } = {}) {
  const face = faceFor(th, role, wt), sets = [
    ['ABCDEFGHIJKLM', 'NOPQRSTUVWXYZ', 'abcdefghijklm', 'nopqrstuvwxyz', '0123456789&?!'],
    ['ABCDEFGHI', 'JKLMNOPQR', 'STUVWXYZ', 'abcdefghij', 'klmnopqrs', 'tuvwxyz', '0123456789'],
    ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789 &?!@%()'],
  ];
  const all = sets.map((rows) => ({ rows, size: Math.floor(Math.min(max, (w * 98) / Math.max(...rows.map((r) => measure(r, face, 100, 0))), h / (rows.length * lead))) }));
  const best = all.reduce((a, b) => (b.size > a.size ? b : a));
  return { ...best, line: Math.round(best.size * lead) };
}
// A line set as large as its box holds, no word broken. { size, rows, line }
export function fillText(th, text, w, h, { max = 160, min = 14, lead = 1.02, role = 'display' } = {}) {
  const face = faceFor(th, role), words = String(text).split(/\s+/).filter(Boolean); let z = max;
  for (; z > min; z -= z > 40 ? 4 : 2) if (words.every((q) => measure(q, face, z) <= w) && wrap(String(text), face, z, w).length * z * lead <= h) break;
  z = Math.max(z, min);
  // the rows are evened out, so the last is never one word alone when the line can be shared better
  let rows = wrap(String(text), face, z, w); const n = rows.length;
  for (let v = w * 0.96; n > 1 && v > w * 0.4; v -= w * 0.04) { const r = wrap(String(text), face, z, v); if (r.length > n || r.some((q) => measure(q, face, z) > w)) break; rows = r; }
  return { size: z, rows, line: Math.round(z * lead) };
}
// A gradient that would be lost on a ground is never flattened to one colour: the logo sits on a plate there instead.
const onPlate = (th, ground) => !!(ground && th.logo?.svg && Object.keys(gradients(th.logo.svg)).length && losesColour(th, ground));
// A logo of fine lines, or a picture, has no outline to cut or repeat: it stands whole, as supplied, and is never swapped for a letter.
export const asSupplied = (th, ground) => (!!(th.logo?.svg || th.logo?.image) && !markArt(th).own) || onPlate(th, ground);
export const supplied = (th, w, h, fg, ground, id, share = 0.7) => `<div style="width:${w}px;height:${h}px;display:flex;align-items:center;justify-content:center;line-height:0">${wholeMark(th, w * share, h * share, fg, ground, id).html}</div>`;
// The width and height the whole logo is drawn at. markArt's own box is a letter's when the logo can't be measured (a picture, live words, fine lines), so a page that sizes a logo asks here.
export const shapeOf = (th) => { const a = markArt(th), L = th.logo; return a.own || !(L?.svg || L?.image) ? { w: a.bbox.w, h: a.bbox.h } : { w: 100 * (L.type !== 'lockup' ? 1 : L.image ? L.image.w / L.image.h : svgBox(L.svg).aspect), h: 100 }; };
// A mark more than six times as tall as it is wide: a close cut of it is a bar.
export const needle = (th) => { const b = shapeOf(th); return !!(th.logo?.svg || th.logo?.image) && b.w * 6 < b.h; };
// The whole mark in staggered rows. It is never cut: the rows between hold one fewer.
// a drawing of thousands of points: it reads better large, and every copy of it is slow to draw, so a pattern holds fewer
export const detailed = (art) => art.points > 4000;
export function repeat(th, w, h, fg, ground, id, { rows = 3, fill = 0.62, gap = 0.55 } = {}) {
  if (asSupplied(th, ground)) return supplied(th, w, h, fg, ground, id);
  const art = markArt(th), B = art.bbox; if (detailed(art)) rows = Math.min(rows, 2);
  const row = h / rows, z = Math.min((row * fill) / B.h, (w * 0.8) / B.w), mw = B.w * z, mh = B.h * z;
  const n = Math.max(1, Math.floor(w / (mw + mh * gap) + 0.2)), step = w / n, one = art.draw(B, mw, mh, fg, ground, id, 2.4); let s = '';
  for (let j = 0; j < rows; j++) for (let i = 0; i < Math.max(1, n - (j & 1)); i++) s += one.replace('<svg ', `<svg x="${Math.round((i + (j & 1 && n > 1 ? 1 : 0.5)) * step - mw / 2)}" y="${Math.round((j + 0.5) * row - mh / 2)}" `);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block">${s}</svg>`;
}
// The letters a brand without a symbol is made of: the pieces of a logo of letters, or the first word of the name (its initials when that is too long or short) in its own
// heading face. Three to seven of them, or null. Each: { w, h, draw(k, x, y, fill) }, x and y the letter's top left.
export function letters(th) {
  const art = markArt(th), num = (v) => Math.round(v * 10) / 10;
  if (art.own) {
    const set = pieces(th); if (!set?.word) return null;
    return set.parts.map((q) => ({ w: q.bbox.w, h: q.bbox.h, draw: (k, x, y, fill) => `<path fill="${fill}" d="${q.path(k, x, y, 6)}"/>` }));
  }
  if (th.logo?.svg || th.logo?.image) return null;
  const words = String(th.brand.name).split(/[^\p{L}\p{N}]+/u).filter(Boolean), fits = (v) => v.length >= 3 && v.length <= 7, pick = [[...(words[0] || '')], words.map((x) => [...x][0])].find(fits);
  const face = faceFor(th, 'display'); if (!pick || !face.font?.getPath) return null;
  const list = pick.map((c) => { const p = face.font.getPath(c.toUpperCase(), 0, 0, 100), d = p.toPathData(2), b = d ? fromPolys(flatten(d)).bbox : null; return b && b.w > 0 && b.h > 0 ? { w: b.w, h: b.h, draw: (k, x, y, fill) => `<path fill="${fill}" transform="translate(${num(x - b.x * k)} ${num(y - b.y * k)}) scale(${Math.round(k * 1e4) / 1e4})" d="${d}"/>` } : null; });
  return list.every(Boolean) ? list : null;
}
// whether a logo of several colours would lose one of them on a ground: it then sits on a panel of its own
export function losesColour(th, ground) {
  const svg = th.logo?.svg;
  if (!svg || !manyPaints(svg)) return !!th.logo?.image;
  if (Object.values(gradients(svg)).some((c) => contrast(c, ground) < 1.6)) return true;
  return [...String(svg).matchAll(/\b(?:fill|stroke)\s*[=:]\s*["']?#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)].map((m) => '#' + (m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1])).some((c) => contrast(c, '#FFFFFF') > 1.15 && contrast(c, ground) < 1.6);
}
// the whole mark in a box: its own colours where they read on the ground, tight to its ink. A picture or a badge is drawn as the kit draws it everywhere (layout).
export function wholeMark(th, w, h, fg, ground, id) {
  const art = markArt(th);
  if ((art.own && !onPlate(th, ground)) || !(th.logo?.svg || th.logo?.image)) {
    const b = art.bbox, k = Math.min(w / b.w, h / b.h), mw = b.w * k, mh = b.h * k;
    return { html: art.draw(b, mw, mh, fg, ground, id, contrast(ground, '#FFFFFF') > 7 ? 2.4 : undefined), w: mw, h: mh };
  }
  const ar = th.logo.image ? th.logo.image.w / th.logo.image.h : svgBox(th.logo.svg).aspect, mh = Math.min(h, w / (th.logo.type === 'lockup' ? ar : 1));
  const l = layout({ theme: th, T: { ink: fg } }, th.logo.type === 'lockup' ? 'lockup' : 'symbol', { h: mh, fg, ac: fg, id, ground, whole: true, maxW: w });
  return { html: l.html, w: l.w, h: l.h };
}
