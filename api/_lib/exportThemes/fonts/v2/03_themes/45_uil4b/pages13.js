// The Logo section: mark, construction (replaces clear-space), mark-grounds, misuse.
// Every page sits on the 80 px module grid (GRID in pages12.js), splits into a Field and a Sheet on a module line, and the split differs from its neighbours:
// mark 8 | 8 (a field cropped by the top-left), construction 4 | 12 (a field down the left), mark-grounds stacked full-width bands, misuse 12 | 4 (cells on the left, the sheet on the right).
// Drawn from th.hooks.mark, th.logo and the brand's own colours only: the sample uses UI L4B's mark, a customer uses theirs or the monogram. Nothing is invented.
import { t, num, rect, esc, page, C, contrast, mix, oklch } from './tokens.js';
import { slotAttr } from '../../08_v2_book/lib/blocks.js';
import { readableOn } from '../../08_v2_book/lib/tones.js';
import { aspectOf, layout } from '../../08_v2_book/lib/brand/logo.js';
import { wholeMark } from '../../08_v2_book/lib/brand/shape.js';
import { faceFor, wrap, measure } from '../../08_v2_book/lib/brand/fit.js';
import { GRID, TYPE, ORDER, BAND, nc, headBox, runHead, folio, credit, field, crop, coverage, fieldColours, markModel, markHtml, displayFit, dispWt, pad2, section, ctxTitle } from './pages12.js';

export const PAGES = {};

// ---- grid helpers: the top of row r, and the page's own measures
const Y = (G, r) => { let y = 0; for (let i = 0; i < r; i++) y += G.rowH(i); return y; };
const geo = (g) => { const a4 = !!g.a4, G = GRID[a4 ? 'a4' : 'wide']; return { a4, G, Ty: TYPE[a4 ? 'a4' : 'wide'] }; };
const same = (a, b) => String(a).toUpperCase() === String(b).toUpperCase();
const ratioTxt = (r) => (r >= 10 ? r.toFixed(1) : r.toFixed(2));
const isMono = (th) => !!th.source && !(th.logo && (th.logo.type === 'symbol' || th.logo.type === 'lockup'));

// ---- the brand's own mark. pm: the primary mark, tight to its ink (the sample's mark, a customer's symbol, or the monogram), or a customer's whole lockup. Returns { html, w, h }.
function pm(P, th, h, fg, id) {
  if (th.source && th.logo && th.logo.type === 'lockup') return layout(P, 'lockup', { h, fg, ac: fg, id });
  const M = markModel(th);
  return { html: markHtml(th, M, h, fg, id), w: (h * M.bbox.w) / M.bbox.h, h };
}
// lockup: the mark beside the name. The sample's mark is wider than the square layout() reckons on, so its width is corrected.
function lockup(P, th, h, fg, id, maxW) {
  const M = markModel(th), extra = th.source ? 0 : h * (M.bbox.w / M.bbox.h - 1);
  const L = layout(P, 'lockup', { h, fg, ac: fg, id, maxW: maxW != null ? maxW - extra : undefined });
  return { html: L.html, w: L.w + extra, h: L.h };
}
// the whole lockup on one line, never re-broken: when it is wider than maxW the whole lockup (mark and name together) is scaled down until it fits. Returns { html, w, h, hh } (hh: the height it settled at).
function lockupFit(P, th, h, fg, id, maxW) {
  let hh = h, L = lockup(P, th, hh, fg, id);
  for (let i = 0; i < 60 && maxW != null && L.w > maxW + 0.01 && hh > 8; i++) { hh = Math.max(8, Math.floor(hh * Math.min(0.99, maxW / L.w) * 100) / 100); L = lockup(P, th, hh, fg, id); }
  return { ...L, hh };
}
const seal = (html) => html.replace(/(<path\b[^>]*?)fill="(#[0-9A-Fa-f]{3,8}|currentColor)"/g, '$1fill="$2" stroke="$2" stroke-width="1" vector-effect="non-scaling-stroke"');   // a mark drawn as abutting paths (Kerbside's K) shows hairline seams where their antialiased edges meet: a 1 px stroke in each path's own colour closes them
const place = (P, x, y, m) => nc(rect(P, { id: 'mark', x, y, w: m.w, h: m.h, st: 'display:flex;align-items:center;line-height:0;', html: m.html }));
// the colour the mark is drawn in on a ground: the accent when it holds 4.5:1 (the Toolbook rule: Accent on Bone), else the ink or the ground, whichever reads better
const markCol = (bg) => (same(bg, C.night) ? C.darkText : contrast(C.accent, bg) >= 4.5 ? C.accent : contrast(C.ink, bg) >= contrast(C.bone, bg) ? C.ink : C.bone);
const textOn = (bg) => readableOn(bg, C.ink, C.bone);

// ---- type blocks. Title and body are measured first so the page can stack what comes below them.
const titleSize = (a4) => (a4 ? 36 : 44);
// balanced: a two or three line title is re-split so the widest line is as narrow as it can be (no orphaned last word), using the fewest lines that fit. Falls back to the greedy lines when no split fits.
// The limit is w * 0.97 on the measured width. displayFit also divides it by 1.15 for a face with no font file (an average-advance estimate that already reads about 1.15 x too wide), which would force an
// extra line that the real glyphs never need, so that division is left out here.
function balance(th, lines, size, w, ls) {
  const n = lines.length; if (n < 2 || n > 3) return lines;
  const words = lines.join(' ').split(/\s+/).filter(Boolean); if (words.length < n) return lines;
  const face = faceFor(th, 'display', dispWt(th)), lim = w * 0.97, wd = (a, b) => measure(words.slice(a, b).join(' '), face, size, ls);
  for (let k = 2; k <= n; k++) {
    let best = null;
    const tryCuts = (cuts) => { const e = [0, ...cuts, words.length], mx = Math.max(...e.slice(0, -1).map((v, i) => wd(v, e[i + 1]))); if (mx <= lim && (!best || mx < best.mx)) best = { mx, e }; };
    if (k === 2) for (let a = 1; a < words.length; a++) tryCuts([a]);
    else for (let a = 1; a < words.length - 1; a++) for (let b = a + 1; b < words.length; b++) tryCuts([a, b]);
    if (best) return best.e.slice(0, -1).map((v, i) => words.slice(v, best.e[i + 1]).join(' '));
  }
  return lines;
}
// sizes (optional): steps to try, largest first, for a face too wide to hold the title in two lines at the page's size; the first step that gives two lines or fewer is used
function title(P, th, ctx, a4, x, y, w, c, sizes) {
  const tryAt = (size) => { const d = displayFit(th, ctx.headline || ctxTitle(th, ctx), [size], w * 0.97, 4), ls = th.source ? th.type.track(size) : -0.03; return { size, ls, lines: balance(th, d.lines, size, w, ls) }; };
  let r = tryAt(titleSize(a4)); if (sizes && r.lines.length > 2) for (const sz of sizes) { r = tryAt(sz); if (r.lines.length <= 2) break; }
  const { size, ls, lines } = r, line = Math.round(size * 1.05);
  return { html: lines.map((l, i) => t(P, { id: 'text', f: 'd', x, y: y + i * line, size, line, wt: dispWt(th), ls, c, h: l, st: 'white-space:nowrap;' })).join(''), h: lines.length * line };
}
function body(P, th, a4, text, x, y, w, c) {
  const size = a4 ? 13 : 15, line = a4 ? 20 : 22, face = faceFor(th, 'body', 400), n = wrap(text, face, size, w / (face.approx ? 1.15 : 1), 0).length;
  return { html: t(P, { id: 'text', x, y, w, size, line, wt: 400, c, h: text }), h: n * line };
}
const label = (P, x, y, c, text, wt = 500) => t(P, { id: 'text', x, y, size: 12, line: 16, wt, c, h: text });
const value = (P, x, y, c, text) => t(P, { id: 'text', f: 'm', x, y, size: 12, line: 16, wt: 400, c, h: text });

// the chrome every page carries: running head (name and section), folio, and the Free credit. Each takes the colour of the ground it sits on.
function chrome(P, th, ctx, G, c) {   // c: { head, folio, credit }
  const cy = G === GRID.wide ? 672 : 1123 - 90.8 / 2 - 8;
  return runHead(P, th, G, { w: c.headW, part: c.part !== undefined ? c.part : ctx.secName, c: c.head, c2: c.head }) + folio(P, ctx, G, c.folio, c.folioRight) + credit(P, ctx, c.creditX !== undefined ? c.creditX : G.m, cy, c.credit);
}

// the anchor for a Field at x = nx modules: the first of the nine candidates whose crop inks 35 to 65% of the field, else the nearest
function anchorAt(th, G, F, nx) {
  const M = markModel(th), dist = (v) => (v < BAND[0] ? BAND[0] - v : v > BAND[1] ? v - BAND[1] : 0);
  let best = null;
  for (let i = 0; i < ORDER.length; i++) {
    const c = crop(M, G, F, i, nx), d = dist(coverage(M, c, F));
    if (d === 0) return c;
    if (!best || d < best.d) best = { ...c, d };
  }
  return best;
}

// ---- Blocks (section 6): the whole mark at clear-space size, centred in a block of whole modules on one palette colour.
// Clear space is 4x on every side (x = the mark's height / 8), so the mark is half the block's height, or fits the width with 4x each side.
const stoneBlock = () => ({ field: C.stone, mark: markCol(C.stone), text: C.ink });
const sandBlock = () => ({ field: C.sand, mark: markCol(C.sand), text: C.ink });
function pickBlocks(fieldHex, avoidSecond) {   // two block colours: neither merges into the Field it touches, and the pair differ
  const cs = [fieldColours('ink'), fieldColours('accent'), stoneBlock(), sandBlock()];
  const a = cs.find((c) => !same(c.field, fieldHex)), b = cs.find((c) => !same(c.field, a.field) && (!avoidSecond || !same(c.field, fieldHex)));
  return [a, b];
}
function block(P, th, o) {   // o: x, y, w, h, cl, kind (symbol | lockup), text, id
  const ar = (o.kind === 'lockup' ? lockup(P, th, 100, o.cl.mark, o.id + 'p') : pm(P, th, 100, o.cl.mark, o.id + 'p')).w / 100, H = Math.max(16, Math.floor(Math.min((o.w - 80) / ar, o.h / 2)));   // at least 40 px clear each side
  const m = o.kind === 'lockup' ? lockupFit(P, th, H, o.cl.mark, o.id, o.w - 80) : pm(P, th, H, o.cl.mark, o.id);   // a lockup is never re-broken: it is scaled to fit
  return rect(P, { x: o.x, y: o.y, w: o.w, h: o.h, bg: o.cl.field }) + place(P, o.x + (o.w - m.w) / 2, o.y + (o.h - m.h) / 2, { ...m, html: seal(m.html) }) + label(P, o.x + 20, o.h < 150 ? o.y + 12 : o.y + o.h - 36, o.cl.text, o.text);   // a short band (A4, wide Blocks) carries its label at the top, clear of the mark
}

// =====================================================================================================================================
// mark: the logo page. The whole lockup, very large, on the first colour across six rows; under it the page's words and the mark alone on two more of the brand's colours.
// The parts are never cut: every logo shows whole, and a tall or a wide one fills its room as well as a square one.
PAGES.mark = page((P, g, ctx, th) => {
  const { a4, G } = geo(g), mono = isMono(th), cl = fieldColours('accent'), quiet = C.t2, wide = th.logo?.type === 'lockup' && aspectOf(th.logo) > 1.3;
  const F = { x: 0, y: 0, w: G.w, h: (a4 ? 7 : 5.25) * G.m }, [b1, b2] = pickBlocks(cl.field, true);
  const sym = (w, h, c, id) => { if (!mono && th.source) return wholeMark(th, w, h, c.mark, c.field, id); const M = markModel(th), k = Math.min(w / M.bbox.w, h / M.bbox.h), hh = M.bbox.h * k; return { html: seal(markHtml(th, M, hh, c.mark, id)), w: M.bbox.w * k, h: hh }; };
  let s = rect(P, { x: F.x, y: F.y, w: F.w, h: F.h, bg: cl.field });
  // the lockup: the mark and the name side by side at 16:9, one above the other on A4 or when the name is long
  const roomW = F.w - 2 * G.m, roomH = F.h - (a4 ? 2 : 1.8) * G.m, cy = F.y + F.h / 2 + (a4 ? 10 : 20);
  if (wide) { const m = sym(roomW * 0.86, roomH * 0.8, cl, 'mk'); s += place(P, (F.w - m.w) / 2, cy - m.h / 2, m); }
  else {
    const face = faceFor(th, 'display'), nameW = (z) => measure(th.brand.name, face, z, th.source ? th.type.track(z) : -0.03), ar = (() => { const q = sym(1e4, 100, cl, 'mkp'); return q.w / q.h; })();
    const tall = Math.max(1, Math.min(1.15, 0.9 / ar)), row = (z) => { const h = z * 1.1 * tall; return { z, h, w: h * ar, gap: z * 0.42, t: h * ar + z * 0.42 + nameW(z), H: h }; };
    const col = (z) => { const h = Math.min(roomH - z * 1.7, z * 3.2); return { z, h, w: h * ar, gap: z * 0.4, t: Math.max(h * ar, nameW(z)), H: h + z * 1.5, stack: true }; };
    const best = (fn) => { for (let z = 216; z >= 20; z -= 4) { const r = fn(z); if (r.t <= roomW && r.H <= roomH && r.h >= z * 1.05) return r; } return fn(20); };
    // a long name takes two lines beside the mark, split where the longer line is shortest, and the mark stands as tall as both
    const words = th.brand.name.trim().split(/\s+/), split = words.length < 2 ? null : words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]).sort((a, b) => Math.max(...a.map((q) => measure(q, face, 100, 0))) - Math.max(...b.map((q) => measure(q, face, 100, 0))))[0];
    const two = (z) => { const h = z * 1.9, tw = Math.max(...split.map((q) => measure(q, face, z, th.source ? th.type.track(z) : -0.03))); return { z, h, w: h * ar, gap: z * 0.42, t: h * ar + z * 0.42 + tw, H: z * 2.1, tw, two: true }; };
    const col2 = (z) => { const h = Math.min(roomH - z * 2.8, z * 3.2), tw = Math.max(...split.map((q) => measure(q, face, z, th.source ? th.type.track(z) : -0.03))); return { z, h, w: h * ar, gap: z * 0.4, t: Math.max(h * ar, tw), H: h + z * 2.6, stack: true, two: true }; };
    const A = best(row), S = best(col), r = a4 ? (S.z < 36 && split ? best(col2) : S) : A.z < 90 ? (split ? best(two) : S) : A, m = sym(r.w, r.h, cl, 'mk'), nl = Math.round(r.z * 1.1), size = Math.round(r.z), ls = th.source ? th.type.track(size) : -0.03;
    // the slot carries the room at the smallest step, not this name's own width: a longer name steps down to fit
    // the browser centres the pair, so a face measured by estimate still sits in the middle
    s += rect(P, { x: 0, y: Math.round(cy - roomH / 2), w: F.w, h: roomH, st: `display:flex;flex-direction:${r.stack ? 'column' : 'row'};align-items:center;justify-content:center;gap:${Math.round(r.gap)}px;`, html: `<div data-nocheck style="flex:none;line-height:0;${r.stack ? '' : `transform:translateY(${Math.round(r.z * 0.055)}px)`}">${m.html}</div>${t(P, { id: null, fixed: true, f: 'd', x: 0, y: 0, size, line: nl, wt: dispWt(th), ls, c: cl.mark, st: `position:static;flex:none;white-space:nowrap;${r.stack && r.two ? 'text-align:center;' : ''}`, html: `<span${slotAttr(P, { id: 'all.name', h: th.brand.name, x: G.m, w: roomW, size: 20, f: 'd', wt: dispWt(th) }, 'text')}>${r.two ? split.map(esc).join('<br>') : esc(th.brand.name)}</span>` })}` });
  }
  // the words, then the two blocks: 6 | 5 | 5 modules at 16:9, a row of its own above two halves on A4
  const ty = F.h + (a4 ? 40 : 36), ti = title(P, th, wide && th.source ? { ...ctx, headline: 'The logo' } : ctx, a4, G.m, ty, a4 ? roomW : 5 * G.m - 24, C.ink, [40, 36, 32, 28]);
  s += ti.html + body(P, th, a4, mono ? 'The monogram stands alone where space is tight. The lockup adds the name beside it.' : wide ? 'The logo is one drawing. Keep it whole, and give it room.' : 'The symbol stands alone where space is tight. The lockup adds the name beside it.', G.m, ty + ti.h + 14, a4 ? 520 : 4.5 * G.m, C.ink).html;
  const by = a4 ? Y(G, 9) : F.h, bh = a4 ? 4 * G.m : G.h - F.h, bw = a4 ? G.w / 2 : 5 * G.m, bx = a4 ? 0 : 6 * G.m;
  [b1, b2].forEach((c, i) => { const m = sym(bw * 0.68, bh - (a4 ? 1.6 : 1.3) * G.m, c, 'mb' + i); s += rect(P, { x: bx + i * bw, y: by, w: bw, h: bh, bg: c.field }) + place(P, bx + i * bw + (bw - m.w) / 2, by + (bh - m.h) / 2, m); });
  // the page number and the credit stay with the words, clear of the marks
  s += chrome(P, th, ctx, G, { head: cl.text, folio: quiet, folioRight: a4 ? undefined : bx - 24, credit: quiet, creditX: G.m });
  return section(P, ctx, g, C.bone, C.ink, s).replace('style="', `style="${a4 ? '' : `--credit-right:${G.w - G.m - 110}px;--credit-bottom:29px;`}`);
});

// =====================================================================================================================================
// construction (row 5): the mark outlined on an x grid with bracket dimensions, its clear space, and the 16 px minimum. A Field runs down the left (4 | 12).
// The sample: x is the gap between the strokes (25 of 200 units). A customer's symbol: x is its height / 8. A monogram: x is its cap height / 8, with the baseline and cap line drawn.
const NOTCH_UNITS = 25, MARK_UNITS = { w: 323.61, h: 200 };
const RADII = [{ r: 123.61, cx: 223.61, cy: 123.61 }, { r: 76.39, cx: 76.39, cy: 123.61 }, { r: 47.21, cx: 177.79, cy: 47.21 }];   // the three golden radii and their centres, from favicon.svg
const outline = (html, sw) => /<image\b/.test(html) ? html : html.replace(/\bfill="(#[0-9A-Fa-f]{3,8}|currentColor)"/g, `fill="none" stroke="$1" stroke-width="${sw}" vector-effect="non-scaling-stroke"`);
// the mark's outline as the edge of its silhouette: the shapes are stroked at twice the width, then a mask of the same shapes (filled, overlaps and all) removes everything inside, so only a band of sw
// along the outside edge is left. Shapes that overlap or abut (a mark drawn as several paths) therefore show no internal seams. Falls back to outline() for markup it cannot split (a customer's lockup).
function outlineEdge(html, sw, id) {
  const m = /^\s*(<svg\b[^>]*>)([\s\S]*)<\/svg>\s*$/.exec(html), vb = m && /viewBox="([^"]*)"/.exec(m[1]);
  if (!m || !vb || !/\bfill="(#[0-9A-Fa-f]{3,8}|currentColor)"/.test(m[2]) || /<(mask|clipPath|use|image|text)\b/.test(m[2])) return outline(html, sw);
  const [vx, vy, vw, vh] = vb[1].trim().split(/[\s,]+/).map(Number), pad = Math.max(vw, vh) * 0.3;
  const stroked = m[2].replace(/\bfill="(#[0-9A-Fa-f]{3,8}|currentColor)"/g, `fill="$1" stroke="$1" stroke-width="${sw * 2 + 1}" vector-effect="non-scaling-stroke"`);   // the holes carry a 1 px stroke so abutting shapes leave no hairline gap in the mask; the outline is widened by the half pixel it covers
  const holes = m[2].replace(/\bfill="[^"]*"/g, 'fill="#000000" stroke="#000000" stroke-width="1" vector-effect="non-scaling-stroke"');
  const open = m[1].replace(/<svg\b/, '<svg overflow="visible"');
  return `${open}<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="${vx - pad}" y="${vy - pad}" width="${vw + 2 * pad}" height="${vh + 2 * pad}"><rect x="${vx - pad}" y="${vy - pad}" width="${vw + 2 * pad}" height="${vh + 2 * pad}" fill="#ffffff"/>${holes}</mask></defs><g mask="url(#${id})">${stroked}</g></svg>`;
}
const capRatio = (th) => { const f = faceFor(th, 'display', dispWt(th)).font; const c = f && f.tables && f.tables.os2 && f.tables.os2.sCapHeight; return c && f.unitsPerEm ? c / f.unitsPerEm : 0.71; };

PAGES.construction = page((P, g, ctx, th) => {
  const { a4, G, Ty } = geo(g), mono = isMono(th), sample = !th.source, cl = fieldColours('accent'), quiet = C.t2;
  const R = a4 ? { x: G.m, y: 4 * G.m, w: G.w - 2 * G.m, h: 9 * G.m } : { x: 6 * G.m, y: G.m, w: 9 * G.m, h: 7 * G.m };   // the drawing's room: rows 4 to 12 on A4, cols 6 to 14 and rows 1 to 7 at 16:9
  const Mm = markModel(th), ar = mono ? 1 : sample ? Mm.bbox.w / Mm.bbox.h : pm(P, th, 100, '#000000', 'cq').w / 100;
  const cap = capRatio(th), CAP_UNITS = cap * 38, BASE_V = 45;   // the monogram: 64 unit box, letter set at 38, baseline at 45
  // x and the mark's box. The clear box is 4x beyond the mark on every side.
  let x, mw, mh;
  if (mono) { mh = Math.floor(Math.min(R.h, R.w) / (1 + CAP_UNITS / 63)); mw = mh; x = (CAP_UNITS * mh) / (63 * 8); }
  else { x = Math.floor(Math.min(R.h / 16, R.w / (8 * ar + 8)) * 2) / 2; mh = 8 * x; mw = 8 * ar * x; }
  const cw = mw + 8 * x, chh = mh + 8 * x, cx0 = R.x + (R.w - cw) / 2, cy0 = R.y + (R.h - chh) / 2, mx = cx0 + 4 * x, my = cy0 + 4 * x;
  const S = [], L = [];   // svg pieces (lines only) and text labels
  const ln = (d, c, w = 1, extra = '') => S.push(`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" ${extra}/>`);
  // 1. the x grid, clipped to the clear box
  let gd = ''; for (let i = 0; i <= Math.round(cw / x); i++) gd += `M${cx0 + i * x} ${cy0}V${cy0 + chh}`; for (let j = 0; j <= Math.round(chh / x); j++) gd += `M${cx0} ${cy0 + j * x}H${cx0 + cw}`;
  ln(gd, C.hair);
  // 2. the clear box, dashed
  S.push(`<rect x="${cx0 + 0.5}" y="${cy0 + 0.5}" width="${cw - 1}" height="${chh - 1}" fill="none" stroke="${C.edge}" stroke-width="1" stroke-dasharray="5 4"/>`);
  // brackets: a dimension line with an end tick at each end
  const bh = (x1, x2, y) => ln(`M${x1} ${y}H${x2}M${x1} ${y - 5}V${y + 5}M${x2} ${y - 5}V${y + 5}`, C.ink);
  const bv = (x0, y1, y2) => ln(`M${x0} ${y1}V${y2}M${x0 - 5} ${y1}H${x0 + 5}M${x0 - 5} ${y2}H${x0 + 5}`, C.ink);
  const lab = (text, cx, cy) => L.push(t(P, { id: 'text', f: 'm', x: cx - 40, y: cy - 8, w: 80, ta: 'center', size: 12, line: 16, wt: 400, c: C.ink, h: text }));
  const labR = (text, rx, cy) => L.push(t(P, { id: 'text-b', f: 'm', right: rx, y: cy - 8, size: 12, line: 16, wt: 400, c: C.ink, h: text }));
  const fx = (v) => `${v.toFixed(2).replace(/\.?0+$/, '')}x`;
  let mkHtml = '';
  if (mono) {
    const u = mh / 63, capY = my + (BASE_V - CAP_UNITS - 0.5) * u, baseY = my + (BASE_V - 0.5) * u;
    // an Ink line drawing: the ring as two 1.5 px outlines (the stroke's outer and inner edges), the letter filled Bone under a 3 px Ink stroke painted first, so every inner overlap line is covered.
    // A customer monogram drawn differently (no rect and text) falls back to a solid Ink fill, never a tint.
    mkHtml = markHtml(th, Mm, mh, C.ink, 'cq');
    const ring = (a, b, r) => `<rect x="${a}" y="${a}" width="${b}" height="${b}" rx="${r}" fill="none" stroke="${C.ink}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
    if (/<rect\b[^>]*stroke-width="3"[^>]*\/>/.test(mkHtml) && /<text\b/.test(mkHtml)) {
      mkHtml = mkHtml.replace(/<rect\b[^>]*stroke-width="3"[^>]*\/>/, ring(0.5, 63, 15.5) + ring(3.5, 57, 12.5))
        .replace(/<text\b([^>]*)>/, (m, a) => `<text${a.replace(/\sfill="[^"]*"/, '')} fill="${C.bone}" stroke="${C.ink}" stroke-width="${(189 / mh).toFixed(3)}" paint-order="stroke" stroke-linejoin="round">`);   // vector-effect is not honoured on text, so the 3 px stroke (half of it hidden by the fill) is set in the 64 unit box: 3 x 63 / mh
    }
    ln(`M${cx0} ${capY}H${cx0 + cw}M${cx0} ${baseY}H${cx0 + cw}`, C.accentText, 1, 'stroke-dasharray="6 4"');
    L.push(label(P, mx + 6 * u, capY - 18, C.ink, 'Cap height'), label(P, mx + 6 * u, baseY + 3, C.ink, 'Baseline'));
    const xl = mx - 26; bv(xl, capY, baseY); labR('8x', xl - 8, (capY + baseY) / 2);
    bh(mx, mx + mw, my + mh + 26); lab(fx(63 / (CAP_UNITS / 8)), mx + mw / 2, my + mh + 26 + 18);
  } else {
    mkHtml = outlineEdge(pm(P, th, mh, C.ink, 'cq').html, 1.5, 'cqo');
    const xl = mx - 28; bv(xl, my, my + mh); labR('8x', xl - 8, my + mh / 2);
    if (sample) {   // the strokes, the gap and the rest, each in x; then the three radii as dashed circles with their centres
      const s = mw / MARK_UNITS.w, yt = my - 28, u = (v) => mx + v * s;
      bh(u(0), u(100), yt); lab(fx(100 / NOTCH_UNITS), (u(0) + u(100)) / 2, yt - 18);
      bh(u(100), u(125), yt); lab('x', (u(100) + u(125)) / 2, yt - 18);
      bh(u(125), u(MARK_UNITS.w), yt); lab(fx((MARK_UNITS.w - 125) / NOTCH_UNITS), (u(125) + u(MARK_UNITS.w)) / 2, yt - 18);
      const lowest = Math.max(...RADII.map((c) => my + (c.cy + c.r) * s)), yb = Math.max(my + mh + 28, lowest + 20);   // the width bracket sits under the lowest circle
      bh(mx, mx + mw, yb); lab(fx(MARK_UNITS.w / NOTCH_UNITS), mx + mw / 2, yb + 18);
      RADII.forEach((c) => {
        S.push(`<circle cx="${u(c.cx)}" cy="${my + c.cy * s}" r="${c.r * s}" fill="none" stroke="${C.accentText}" stroke-width="1" stroke-dasharray="6 4"/><circle cx="${u(c.cx)}" cy="${my + c.cy * s}" r="2.5" fill="${C.accentText}"/>`);
        const rl = `r ${fx(c.r / NOTCH_UNITS)}`, dx = u(c.cx), dy = my + c.cy * s;   // c2 reads to the left of its dot, c3 centred just above its dot, c1 below and to the right of its dot
        const at = c.cx === 76.39 ? { right: dx - 8, y: dy - 8 } : c.cx === 177.79 ? { ta: 'center', x: dx - 40, w: 80, y: dy - 26 } : { x: dx + 12, y: dy + 16 };
        L.push(t(P, { id: 'text-c', f: 'm', ...at, size: 12, line: 16, wt: 400, c: C.accentText, h: rl }));
      });
    } else { bh(mx, mx + mw, my - 28); lab(fx(8 * ar), mx + mw / 2, my - 28 - 18); }
  }
  // the clear space: 4x, from the mark's right edge to the clear box
  const ym = my + mh / 2 + (mono ? mh * 0.28 : 0);
  bh(mx + mw, cx0 + cw, ym); lab('4x', (mx + mw + cx0 + cw) / 2, ym - 18);
  const art = nc(rect(P, { id: 'box', x: 0, y: 0, w: g.w, h: g.h, html: `<svg width="${g.w}" height="${g.h}" style="position:absolute;left:0;top:0" fill="none">${S.join('')}</svg>` }) + `<div style="position:absolute;left:${mx}px;top:${my}px;line-height:0">${mkHtml}</div>`);
  // the Field: the title, one sentence, the measures, and the 16 px minimum at true size
  const fieldW = a4 ? G.w : 5 * G.m, fieldH = a4 ? 4 * G.m : g.h;
  let s = rect(P, { x: 0, y: 0, w: fieldW, h: fieldH, bg: cl.field });
  const tx = G.m, tw = a4 ? 340 : 5 * G.m - G.m - 20;
  const ti = title(P, th, ctx, a4, tx, G.m, tw, cl.text, a4 ? [34, 32] : [40, 36, 32]);   // a wide display face steps down until the title holds in two lines
  const rule = mono ? 'Every length is a multiple of x, one eighth of the letter’s cap height.' : sample ? 'Every length is a multiple of x, the gap between the two strokes.' : 'Every length is a multiple of x, one eighth of the mark’s height.';
  const bd = body(P, th, a4, rule, tx, G.m + ti.h + (a4 ? 16 : 24), tw, cl.text);
  const rows = mono ? [['Cap height', '8x'], ['Box', fx(63 / (CAP_UNITS / 8))], ['Clear space', '4x']]
    : sample ? [['Stroke', fx(100 / NOTCH_UNITS)], ['Height', '8x'], ['Width', fx(MARK_UNITS.w / NOTCH_UNITS)], ['Radii', RADII.map((c) => fx(c.r / NOTCH_UNITS)).join(', ')], ['Clear space', '4x']]
      : [['Height', '8x'], ['Width', fx(8 * ar)], ['Clear space', '4x']];
  const lx = a4 ? 455 : G.m, vx = lx + (a4 ? 84 : 76), ly = a4 ? G.m + 15 : 400, rh = a4 ? 20 : 24;
  rows.forEach(([k, v], i) => { s += label(P, lx, ly + i * rh, cl.text, k, 500) + value(P, vx, ly + i * rh, cl.text, v); });
  const my16 = a4 ? ly + rows.length * rh + 16 : 608, m16 = pm(P, th, 16, cl.mark, 'cq16');
  s += place(P, lx, my16, m16) + t(P, { id: 'never-smaller-than', x: lx + m16.w + 12, y: my16, size: 12, line: 16, wt: 400, c: cl.text, h: 'Never smaller than 16 px high.' });
  s += art + L.join('');
  s += chrome(P, th, ctx, G, { head: cl.text, headW: a4 ? undefined : 4 * G.m - 16, part: !a4 && headBox(th, G, ctx.secName).w > 5 * G.m ? "" : undefined, folio: quiet, credit: a4 ? quiet : cl.text });
  s = s.replace(/$/, '') + ti.html + bd.html;
  return section(P, ctx, g, C.bone, C.ink, s);
});

// =====================================================================================================================================
// mark-grounds (row 6): Fulget bands. One full-width band per ground the mark holds 3:1 on, the lockup in the colour it takes there, the name, hex and ratio at the far left.
// The page's own ground (the Bone one) is the first band and carries the title. The sample draws five bands, a customer's up to four. Hi is never a ground, it is the locator's colour.
const split = (R, k) => { const a = Array(k).fill(Math.floor(R / k)); let rem = R - a.reduce((p, q) => p + q, 0); for (let i = k - 1; rem > 0; i = i === 0 ? k - 1 : i - 1, rem--) a[i]++; return a; };
PAGES['mark-grounds'] = page((P, g, ctx, th) => {
  const { a4, G, Ty } = geo(g), own = !!th.source, quiet = C.t2;
  const all = (own ? th.pal.all : th.rules.colours.filter((c) => c.of == null)).map((c) => ({ name: c.name, hex: c.hex }));
  const groundC = all.find((c) => same(c.hex, C.bone)) || { name: own ? th.pal.ground.name : 'Bone', hex: C.bone };
  const pass = (c) => !same(c.hex, groundC.hex) && !(C.hi && same(c.hex, C.hi)) && contrast(markCol(c.hex), c.hex) >= 3;
  const want = own ? [th.pal.ink, th.pal.accent].filter(Boolean).map((c) => c.hex) : ['#121418', '#FFFFFF', '#2A60E8', '#0B0C0E'];
  const order = own ? [...want, ...all.map((c) => c.hex)] : [C.ink, C.white, C.accent, C.night];
  const seen = new Set(), rest = [];
  for (const hx of order) { const c = all.find((q) => same(q.hex, hx)); if (c && pass(c) && !seen.has(c.hex.toUpperCase())) { seen.add(c.hex.toUpperCase()); rest.push(c); } }
  const bands = [groundC, ...rest.slice(0, own ? 3 : 4)];
  // a two-row header on the page ground (head, then a one-line title), then equal colour zones with one lockup height for the page; the last band runs on through the margin row, which holds only the chrome
  const tw0 = G.w - 2 * G.m, firstText = textOn(bands[0].hex), ti0 = title(P, th, ctx, a4, G.m, G.m, tw0, firstText);
  // At 16:9 with a one-line title the zones start 20 px above the second module line (the first band is the page ground, so only the zone sums move), which gives the five bands of the sample 100 px each.
  const zTop = ti0.h > Math.round(titleSize(a4) * 1.05) ? 3 * G.m : a4 ? 2 * G.m : 2 * G.m - 20, zBot = Y(G, G.rows - 1), zh = (zBot - zTop) / bands.length;
  // one lockup height for the page: a little over half a band, then the whole lockup scaled down to fit the room to the right of the labels (never re-broken onto more lines)
  const L = Math.max(24, Math.min(80, Math.floor(zh * 0.56)));
  let lxp = a4 ? 3 * G.m : 7 * G.m;
  if (a4 && lockup(P, th, L, C.ink, 'mgp').w > g.w - lxp - G.m) lxp = 2.5 * G.m;   // a long name: start a little further left
  const fit = lockupFit(P, th, L, C.ink, 'mgf', g.w - lxp - G.m);
  let s = '', lastText = C.ink;
  bands.forEach((c, i) => {
    const z0 = zTop + i * zh, last = i === bands.length - 1, y0 = i === 0 ? 0 : Math.round(z0), y1 = last ? g.h : Math.round(z0 + zh), tc = textOn(c.hex), fg = markCol(c.hex), ratio = contrast(fg, c.hex);
    s += rect(P, { x: 0, y: y0, w: g.w, h: y1 - y0, bg: c.hex });
    // name, hex and ratio at the far left, centred in the zone
    const ty = z0 + (zh - 48) / 2, ratioWord = `${ratioTxt(ratio)} to 1`;
    s += label(P, G.m, ty, tc, c.name) + value(P, G.m, ty + 16, tc, c.hex.toUpperCase()) + value(P, G.m, ty + 32, tc, ratioWord);
    // the lockup in the colour it takes on this ground, one height for every band, on a shared left edge
    const mk = lockup(P, th, fit.hh, fg, `mg${i}`);
    s += place(P, lxp, z0 + (zh - mk.h) / 2, mk);
    lastText = tc;
  });
  s += ti0.html;
  s += chrome(P, th, ctx, G, { head: firstText, folio: lastText, credit: lastText });
  return section(P, ctx, g, groundC.hex, textOn(groundC.hex), s);
});

// =====================================================================================================================================
// misuse (row 7): one primary misuse (stretch) as a Field-sized cell, and five more as a ruled list with small drawn thumbnails. Each is drawn from the brand's own mark and struck in Ink (Bone on a dark cell).
// The wrong colour of the recolour misuse is a palette colour that is never the mark's. The distorted marks sit in a data-rule-demo wrapper (check_rules skips them: they are wrong on purpose).
PAGES.misuse = page((P, g, ctx, th) => {
  const { a4, G } = geo(g), mono = isMono(th), mm = mono ? 'monogram' : 'mark', quiet = C.t2;
  const items = [
    { k: 'stretch', say: `stretch or squash the ${mm}`, why: 'Scale it with its height and width together.', sx: 1.5, sy: 0.7 },
    { k: 'rotate', say: `rotate or tilt the ${mm}`, why: 'Keep it upright, level with the text.', rot: -20 },
    { k: 'recolour', say: `recolour the ${mm}`, why: 'Use only the colours shown for each ground.', odd: true },
    // a monogram is already a box in outline, so "outline" would look like the real thing: its wrong treatment is the opposite, a filled box
    mono ? { k: 'fillbox', say: `fill in the ${mm}'s box`, why: 'Keep the box open, with the letter inside it.', fillbox: true }
      : { k: 'outline', say: `outline the ${mm}`, why: 'Draw it solid, in one colour.', outline: true },
    { k: 'crowd', say: `crowd the ${mm}`, why: 'Keep its clear space free of text and edges.', crowd: true },
    { k: 'contrast', say: `set the ${mm} on low contrast`, why: 'Hold 3 to 1 or better against the ground.', low: true },
  ];
  // the wrong colour for the recolour misuse comes from the brand's own palette (the list p06 uses): the first ground the mark has a right colour on, and a palette colour that is never the mark's there
  const own = !!th.source, pal = (own ? th.pal.all : th.rules.colours.filter((c) => c.of == null)).map((c) => ({ name: c.name, hex: c.hex })), acc = fieldColours('accent');
  const roleWord = (hex) => (same(hex, C.bone) ? 'Bone' : same(hex, C.ink) ? 'Ink' : same(hex, C.accent) ? 'Accent' : 'the mark colour'), nameOf = (hex) => (pal.find((q) => same(q.hex, hex)) || { name: roleWord(hex) }).name;
  let rc = null;
  for (const [ground, right] of [[C.ink, markCol(C.ink)], [C.bone, markCol(C.bone)], [acc.field, acc.mark]]) {
    const chroma = (q) => (oklch(q.hex).c >= 0.06 ? 1 : 0), cand = pal.filter((q) => !same(q.hex, ground) && !same(q.hex, right) && contrast(q.hex, ground) >= 3).sort((a, b) => chroma(b) - chroma(a) || contrast(b.hex, ground) - contrast(a.hex, ground));
    if (cand.length) { rc = { ground, wrong: cand[0], right }; break; }
  }
  if (!rc) rc = { ground: C.stone, wrong: { name: 'Text 2', hex: C.t2 }, right: markCol(C.stone) };
  const recolourWhy = `Here it is in ${rc.wrong.name}. On ${nameOf(rc.ground)} it takes ${nameOf(rc.right)}.`;
  items[2].why = recolourWhy;
  // geometry: cell 0 is the primary (a Field-sized cell), cells 1 to 5 are the thumbnails of a ruled list
  const rowH = G.m, listX = a4 ? G.m : 9 * G.m, listW = a4 ? G.w - 2 * G.m : 480, listY = a4 ? Y(G, 8) : 3 * G.m, textX = a4 ? 262 : 904, textW = listX + listW - textX;
  const cells = [a4 ? { x: 0, y: Y(G, 3), w: G.w, h: Y(G, 8) - Y(G, 3) } : { x: 0, y: G.m, w: 8 * G.m, h: 7 * G.m }];
  for (let i = 0; i < 5; i++) cells.push({ x: listX, y: listY + i * rowH, w: 2 * G.m, h: rowH });
  const thumbGround = [C.white, C.stone, C.white, C.stone, C.white], rad = (d) => (d * Math.PI) / 180, ROT = -20;
  let s = '';
  items.forEach((it, n) => {
    const { x: cx, y: cy, w: cw, h: ch } = cells[n], big = n === 0, bg = big ? C.stone : it.odd ? rc.ground : thumbGround[n - 1], mc = markCol(bg), capH = big ? 80 : 0, mcx = cx + cw / 2, mcy = cy + (ch - capH) / 2;
    s += rect(P, { x: cx, y: cy, w: cw, h: ch, bg });
    const base = it.odd ? rc.wrong.hex : it.low ? mix(bg, mc, 0.2) : mc, probe = pm(P, th, 100, base, 'ms'), ar = probe.w / probe.h;
    const availW = big ? cw - 64 : cw - 32, availH = big ? ch - capH - 56 : ch - 24, c = Math.cos(rad(-ROT)), sn = Math.sin(rad(-ROT));
    let mh = Math.min(big ? 200 : a4 ? 36 : 40, availH);
    const fitW = it.sx ? availW / (ar * it.sx) : it.rot ? availW / (ar * c + sn) : it.crowd ? availW / (ar + 0.9) : availW / ar;
    mh = Math.floor(Math.min(mh, fitW, it.sy ? availH / it.sy : it.rot ? availH / (ar * sn + c) : availH));
    const m = pm(P, th, mh, base, `ms${n}`), mw = m.w, gap = mh * 0.05;
    let html = m.html;
    if (it.outline) html = outlineEdge(html, big ? 2 : 1.5, `ms${n}o`);
    if (it.fillbox) { const f = html.replace(/(<rect\b[^>]*?)fill="none"/, `$1fill="${base}"`).replace(/(<text\b[^>]*?)fill="[^"]*"/, `$1fill="${bg}"`); html = f === html ? outlineEdge(html, big ? 2 : 1.5, `ms${n}o`) : f; }   // the box takes the mark's colour, the letter the ground's
    const ox = it.crowd ? -(mw * 0.5 + gap) / 2 : 0, tf = it.sx ? `transform:scale(${it.sx},${it.sy});` : it.rot ? `transform:rotate(${ROT}deg);` : '';
    let inner = nc(rect(P, { id: 'box', x: mcx - mw / 2 + ox, y: mcy - mh / 2, w: mw, h: mh, st: `display:flex;align-items:center;line-height:0;${tf}`, html }));
    if (it.crowd) {   // text bars pressed against the mark: the neighbours that break the clear space
      const bx = mcx - mw / 2 + ox + mw + gap, bt = mcy - mh / 2, bhh = Math.max(3, mh / 11);
      inner += rect(P, { x: bx, y: bt + mh * 0.025, w: mw * 0.5, h: bhh, bg: C.t2 }) + rect(P, { x: bx, y: bt + mh * 0.2, w: mw * 0.38, h: bhh, bg: C.t2 }) + rect(P, { x: mcx - mw / 2 + ox, y: mcy + mh / 2 + gap, w: mw * 0.8, h: bhh, bg: C.t2 });
    }
    s += `<div data-rule-demo="misuse" style="position:absolute;left:0;top:0;width:0;height:0">${inner}</div>`;
    // the strike: one diagonal across the distorted mark, in Ink (Bone on a dark cell), the brand's own pair
    const ah = ch - capH, ex = Math.min(cw / 2 - 12, (it.sx ? mw * it.sx : mw) / 2 + 28), ey = Math.min(ah / 2 - 10, (it.sy ? mh * it.sy : mh) / 2 + 22);
    s += rect(P, { id: 'box-b', x: cx, y: cy, w: cw, h: ah, html: `<svg width="${cw}" height="${ah}" style="position:absolute;left:0;top:0"><line x1="${cw / 2 - ex}" y1="${ah / 2 + ey}" x2="${cw / 2 + ex}" y2="${ah / 2 - ey}" fill="none" stroke="${textOn(bg)}" stroke-width="${big ? 3 : 1.5}" stroke-linecap="round"/></svg>` });
    if (big) {   // the primary's caption sits inside its cell; the list rows carry theirs beside the thumbnail
      const sz = a4 ? 13 : 15, ln = a4 ? 20 : 22, by = cy + ch - (a4 ? 60 : 68);
      s += t(P, { id: 'do-not', x: G.m, y: by, w: cw - 2 * G.m, size: sz, line: ln, wt: 500, c: C.ink, h: `Do not ${it.say}` }) + t(P, { id: 'why', x: G.m, y: by + ln, w: cw - 2 * G.m, size: sz, line: ln, wt: 400, c: C.t1, h: it.why });
    } else {
      s += t(P, { id: 'do-not-b', x: textX, y: cy + 22, w: textW, size: 12, line: 16, wt: 500, c: C.ink, h: `Do not ${it.say}` }) + t(P, { id: 'why-b', x: textX, y: cy + 38, w: textW, size: 12, line: 16, wt: 400, c: C.t1, h: it.why });
    }
  });
  for (let i = 0; i <= 5; i++) s += rect(P, { x: listX, y: listY + i * rowH, w: listW, h: 1, bg: C.hair });   // the list's ruled lines
  // the sheet: the title and one sentence. 16:9, right of the primary cell; A4, the top 3 rows.
  const tx = a4 ? G.m : 9 * G.m, tw = a4 ? G.w - 2 * G.m : 480, ti = title(P, th, ctx, a4, tx, G.m, tw, C.ink);
  const bd = body(P, th, a4, `Six ways the ${mm} goes wrong, drawn from the ${mm} itself.`, tx, G.m + ti.h + 16, a4 ? 560 : tw, C.ink);
  s += ti.html + bd.html + chrome(P, th, ctx, G, { head: C.ink, folio: quiet, credit: quiet });
  return section(P, ctx, g, C.bone, C.ink, s);
});
