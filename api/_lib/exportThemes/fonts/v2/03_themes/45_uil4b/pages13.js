// Full Scale batch FS-L, the Logo section (ART_DIRECTION.md section 7, rows 4 to 7): mark, construction (replaces clear-space), mark-grounds, misuse.
// Every page sits on the 80 px module grid (GRID in pages12.js), splits into a Field and a Sheet on a module line, and the split differs from its neighbours:
// mark 8 | 8 (a field cropped by the top-left), construction 4 | 12 (a field down the left), mark-grounds stacked full-width bands, misuse 12 | 4 (cells on the left, the sheet on the right).
// Drawn from th.hooks.mark, th.logo and the brand's own colours only: the sample uses UI L4B's mark, a customer uses theirs or the monogram. Nothing is invented.
import { t, num, rect, esc, page, C, contrast, mix, oklch } from './tokens.js';
import { fromOklch } from '../../08_v2_book/lib/tones.js';
import { layout } from '../../08_v2_book/lib/brand/logo.js';
import { faceFor, wrap } from '../../08_v2_book/lib/brand/fit.js';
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
const place = (P, x, y, m) => nc(rect(P, { x, y, w: m.w, h: m.h, st: 'display:flex;align-items:center;line-height:0;', html: m.html }));
// the colour the mark is drawn in on a ground: the accent when it holds 4.5:1 (the Toolbook rule: Accent on Bone), else the ink or the ground, whichever reads better
const markCol = (bg) => (same(bg, C.night) ? C.darkText : contrast(C.accent, bg) >= 4.5 ? C.accent : contrast(C.ink, bg) >= contrast(C.bone, bg) ? C.ink : C.bone);
const textOn = (bg) => (contrast(C.ink, bg) >= contrast(C.bone, bg) ? C.ink : C.bone);

// ---- type blocks. Title and body are measured first so the page can stack what comes below them.
const titleSize = (a4) => (a4 ? 36 : 44);
function title(P, th, ctx, a4, x, y, w, c) {
  const size = titleSize(a4), line = Math.round(size * 1.05), d = displayFit(th, ctxTitle(th, ctx), [size], w * 0.97, 4), ls = th.source ? th.type.track(size) : -0.03;
  return { html: d.lines.map((l, i) => t(P, { f: 'd', x, y: y + i * line, size, line, wt: dispWt(th), ls, c, h: l, st: 'white-space:nowrap;' })).join(''), h: d.lines.length * line };
}
function body(P, th, a4, text, x, y, w, c) {
  const size = a4 ? 13 : 15, line = a4 ? 20 : 22, face = faceFor(th, 'body', 400), n = wrap(text, face, size, w / (face.approx ? 1.15 : 1), 0).length;
  return { html: t(P, { x, y, w, size, line, wt: 400, c, h: text }), h: n * line };
}
const label = (P, x, y, c, text, wt = 500) => t(P, { x, y, size: 12, line: 16, wt, c, h: text });
const value = (P, x, y, c, text) => t(P, { f: 'm', x, y, size: 12, line: 16, wt: 400, c, h: text });

// the chrome every page carries: running head (name and section), folio, and the Free credit. Each takes the colour of the ground it sits on.
function chrome(P, th, ctx, G, c) {   // c: { head, folio, credit }
  const cy = G === GRID.wide ? 672 : 1123 - 90.8 / 2 - 8;
  return runHead(P, th, G, { part: c.part !== undefined ? c.part : ctx.secName, c: c.head, c2: c.head }) + folio(P, ctx, G, c.folio) + credit(P, ctx, G.m, cy, c.credit);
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
  const make = (h, id) => (o.kind === 'lockup' ? lockup(P, th, h, o.cl.mark, id) : pm(P, th, h, o.cl.mark, id));
  const ar = make(100, o.id + 'p').w / 100, H = Math.max(16, Math.floor(Math.min(o.w / (ar + 1), o.h / 2)));
  const m = o.kind === 'lockup' ? lockup(P, th, H, o.cl.mark, o.id, o.w - 2 * H / 2) : make(H, o.id);
  return rect(P, { x: o.x, y: o.y, w: o.w, h: o.h, bg: o.cl.field }) + place(P, o.x + (o.w - m.w) / 2, o.y + (o.h - m.h) / 2, m) + label(P, o.x + 20, o.y + o.h - 36, o.cl.text, o.text);
}

// =====================================================================================================================================
// mark (row 4): the mark at x = 1 module, cropped by a Field cut from the top-left, and the symbol and the lockup as two Blocks
PAGES.mark = page((P, g, ctx, th) => {
  const { a4, G, Ty } = geo(g), mono = isMono(th), cl = fieldColours('accent'), quiet = C.t2;
  const F = a4 ? { x: 0, y: 3 * G.m, w: 794, h: 7 * G.m } : { x: 0, y: 0, w: 640, h: 640 };   // 16:9: rows 0 to 7, the folio has row 8 to itself
  const f = field(P, th, { ...F, kind: 'accent', a: anchorAt(th, G, { w: F.w, h: F.h }, 1), id: 'mk', m: G.m, nx: 1, keep: a4 ? [] : [headBox(th, G, ctx.secName)] });   // a plate under the running head wherever the mark reaches it
  let s = f.html;
  const tx = a4 ? G.m : 720, tw = a4 ? G.w - 2 * G.m : 480, ty = a4 ? G.m : G.m;
  const ti = title(P, th, ctx, a4, tx, ty, tw, C.ink);
  const sentence = mono ? 'The monogram stands alone where space is tight. The lockup adds the name beside it.' : 'The symbol stands alone where space is tight. The lockup adds the name beside it.';
  const bd = body(P, th, a4, sentence, tx, ty + ti.h + (a4 ? 16 : 24), a4 ? 560 : 440, C.ink);
  s += ti.html + bd.html;
  const [b1, b2] = pickBlocks(cl.field, a4);
  const bw = a4 ? 4 * G.m : 4 * G.m, bh = 3 * G.m, bx = a4 ? [G.m, G.m + bw] : [8 * G.m, 12 * G.m], by = a4 ? Y(G, 10) : 5 * G.m;
  s += block(P, th, { x: bx[0], y: by, w: bw, h: bh, cl: b1, kind: 'symbol', text: mono ? 'Monogram' : 'Symbol', id: 'mb1' });
  s += block(P, th, { x: bx[1], y: by, w: bw, h: bh, cl: b2, kind: 'lockup', text: 'Lockup', id: 'mb2' });
  // chrome: the running head sits on the Field (it is the top-left of the page); the folio and the credit on the Bone sheet
  s += chrome(P, th, ctx, G, { head: a4 ? C.ink : f.inkAll[0] ? cl.field : cl.text, folio: quiet, credit: quiet });
  return section(P, ctx, g, C.bone, C.ink, s);
});

// =====================================================================================================================================
// construction (row 5): the mark outlined on an x grid with bracket dimensions, its clear space, and the 16 px minimum. A Field runs down the left (4 | 12).
// The sample: x is the gap between the strokes (25 of 200 units). A customer's symbol: x is its height / 8. A monogram: x is its cap height / 8, with the baseline and cap line drawn.
const NOTCH_UNITS = 25, MARK_UNITS = { w: 323.61, h: 200 };
const RADII = [{ r: 123.61, cx: 223.61, cy: 123.61 }, { r: 76.39, cx: 76.39, cy: 123.61 }, { r: 47.21, cx: 177.79, cy: 47.21 }];   // the three golden radii and their centres, from favicon.svg
const outline = (html, sw) => html.replace(/\bfill="(#[0-9A-Fa-f]{3,8}|currentColor)"/g, `fill="none" stroke="$1" stroke-width="${sw}" vector-effect="non-scaling-stroke"`);
const capRatio = (th) => { const f = faceFor(th, 'display', dispWt(th)).font; const c = f && f.tables && f.tables.os2 && f.tables.os2.sCapHeight; return c && f.unitsPerEm ? c / f.unitsPerEm : 0.71; };

PAGES.construction = page((P, g, ctx, th) => {
  const { a4, G, Ty } = geo(g), mono = isMono(th), sample = !th.source, cl = fieldColours('accent'), quiet = C.t2;
  const R = a4 ? { x: G.m, y: 4 * G.m, w: G.w - 2 * G.m, h: 8 * G.m } : { x: 5 * G.m, y: G.m, w: 10 * G.m, h: 7 * G.m };   // the drawing's room: rows 4 to 11 on A4, cols 5 to 14 and rows 1 to 7 at 16:9
  const Mm = markModel(th), ar = mono ? 1 : sample ? Mm.bbox.w / Mm.bbox.h : pm(P, th, 100, '#000000', 'cq').w / 100;
  const cap = capRatio(th), CAP_UNITS = cap * 38, BASE_V = 45;   // the monogram: 64 unit box, letter set at 38, baseline at 45
  // x and the mark's box. The clear box is 4x beyond the mark on every side.
  let x, mw, mh;
  if (mono) { mh = Math.floor(R.h / (1 + CAP_UNITS / 63)); mw = mh; x = (CAP_UNITS * mh) / (63 * 8); }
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
  const lab = (text, cx, cy) => L.push(t(P, { f: 'm', x: cx - 40, y: cy - 8, w: 80, ta: 'center', size: 12, line: 16, wt: 400, c: C.ink, h: text }));
  const labR = (text, rx, cy) => L.push(t(P, { f: 'm', right: rx, y: cy - 8, size: 12, line: 16, wt: 400, c: C.ink, h: text }));
  const fx = (v) => `${v.toFixed(2).replace(/\.?0+$/, '')}x`;
  let mkHtml = '';
  if (mono) {
    const u = mh / 63, capY = my + (BASE_V - CAP_UNITS - 0.5) * u, baseY = my + (BASE_V - 0.5) * u;
    mkHtml = markHtml(th, Mm, mh, mix(C.bone, C.ink, 0.16), 'cq');   // a quiet fill: the letter's own contours overlap, so an outline of it draws stray triangles
    ln(`M${cx0} ${capY}H${cx0 + cw}M${cx0} ${baseY}H${cx0 + cw}`, C.accentText, 1, 'stroke-dasharray="6 4"');
    L.push(label(P, mx + 6 * u, capY - 18, C.accentText, 'Cap height'), label(P, mx + 6 * u, baseY + 3, C.accentText, 'Baseline'));
    const xl = mx - 26; bv(xl, capY, baseY); labR('8x', xl - 8, (capY + baseY) / 2);
    bh(mx, mx + mw, my + mh + 26); lab(fx(63 / (CAP_UNITS / 8)), mx + mw / 2, my + mh + 26 + 18);
  } else {
    mkHtml = outline(pm(P, th, mh, C.ink, 'cq').html, 1.5);
    const xl = mx - 28; bv(xl, my, my + mh); labR('8x', xl - 8, my + mh / 2);
    if (sample) {   // the strokes, the gap and the rest, each in x; then the three radii as dashed circles with their centres
      const s = mw / MARK_UNITS.w, yt = my - 28, u = (v) => mx + v * s;
      bh(u(0), u(100), yt); lab(fx(100 / NOTCH_UNITS), (u(0) + u(100)) / 2, yt - 18);
      bh(u(100), u(125), yt); lab('x', (u(100) + u(125)) / 2, yt - 18);
      bh(u(125), u(MARK_UNITS.w), yt); lab(fx((MARK_UNITS.w - 125) / NOTCH_UNITS), (u(125) + u(MARK_UNITS.w)) / 2, yt - 18);
      bh(mx, mx + mw, my + mh + 28); lab(fx(MARK_UNITS.w / NOTCH_UNITS), mx + mw / 2, my + mh + 28 + 18);
      RADII.forEach((c) => {
        S.push(`<circle cx="${u(c.cx)}" cy="${my + c.cy * s}" r="${c.r * s}" fill="none" stroke="${C.accentText}" stroke-width="1" stroke-dasharray="6 4"/><circle cx="${u(c.cx)}" cy="${my + c.cy * s}" r="2.5" fill="${C.accentText}"/>`);
        const rl = `r ${fx(c.r / NOTCH_UNITS)}`;   // c2 reads to the left of its dot (a stroke edge lies to its right), c1 under its line, c3 beside it
        L.push(c.cx === 76.39 ? t(P, { f: 'm', right: u(c.cx) - 8, y: my + c.cy * s - 8, size: 12, line: 16, wt: 400, c: C.accentText, h: rl })
          : t(P, { f: 'm', x: u(c.cx) + 8, y: my + c.cy * s + (c.cx === 223.61 ? 6 : -8), size: 12, line: 16, wt: 400, c: C.accentText, h: rl }));
      });
    } else { bh(mx, mx + mw, my - 28); lab(fx(8 * ar), mx + mw / 2, my - 28 - 18); }
  }
  // the clear space: 4x, from the mark's right edge to the clear box
  const ym = my + mh / 2 + (mono ? mh * 0.28 : 0);
  bh(mx + mw, cx0 + cw, ym); lab('4x', (mx + mw + cx0 + cw) / 2, ym - 18);
  const art = nc(rect(P, { x: 0, y: 0, w: g.w, h: g.h, html: `<svg width="${g.w}" height="${g.h}" style="position:absolute;left:0;top:0" fill="none">${S.join('')}</svg>` }) + `<div style="position:absolute;left:${mx}px;top:${my}px;line-height:0">${mkHtml}</div>`);
  // the Field: the title, one sentence, the measures, and the 16 px minimum at true size
  const fieldW = a4 ? G.w : 4 * G.m, fieldH = a4 ? 4 * G.m : g.h;
  let s = rect(P, { x: 0, y: 0, w: fieldW, h: fieldH, bg: cl.field });
  const tx = G.m, tw = a4 ? 340 : 4 * G.m - G.m - 20;
  const ti = title(P, th, ctx, a4, tx, G.m, tw, cl.text);
  const rule = mono ? 'Every length is a multiple of x, one eighth of the letter’s cap height.' : sample ? 'Every length is a multiple of x, the gap between the two strokes.' : 'Every length is a multiple of x, one eighth of the mark’s height.';
  const bd = body(P, th, a4, rule, tx, G.m + ti.h + (a4 ? 16 : 24), tw, cl.text);
  const rows = mono ? [['Cap height', '8x'], ['Box', fx(63 / (CAP_UNITS / 8))], ['Clear space', '4x']]
    : sample ? [['Stroke', fx(100 / NOTCH_UNITS)], ['Height', '8x'], ['Width', fx(MARK_UNITS.w / NOTCH_UNITS)], ['Radii', RADII.map((c) => fx(c.r / NOTCH_UNITS)).join(', ')], ['Clear space', '4x']]
      : [['Height', '8x'], ['Width', fx(8 * ar)], ['Clear space', '4x']];
  const lx = a4 ? 455 : G.m, vx = lx + (a4 ? 84 : 76), ly = a4 ? G.m + 15 : 400, rh = a4 ? 20 : 24;
  rows.forEach(([k, v], i) => { s += label(P, lx, ly + i * rh, cl.text, k, 500) + value(P, vx, ly + i * rh, cl.text, v); });
  const my16 = a4 ? ly + rows.length * rh + 16 : 608, m16 = pm(P, th, 16, cl.mark, 'cq16');
  s += place(P, lx, my16, m16) + t(P, { x: lx + m16.w + 12, y: my16, size: 12, line: 16, wt: 400, c: cl.text, h: 'Never smaller than 16 px high.' });
  s += art + L.join('');
  s += chrome(P, th, ctx, G, { head: cl.text, part: !a4 && headBox(th, G, ctx.secName).w > 4 * G.m ? "" : undefined, folio: quiet, credit: a4 ? quiet : cl.text });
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
  const totalRows = G.rows, tw0 = a4 ? G.w - 2 * G.m : 380, ty0 = a4 ? G.m : 64, ti0 = title(P, th, ctx, a4, G.m, ty0, tw0, C.ink), firstRows = a4 ? 4 : Math.min(4, Math.ceil((ty0 + ti0.h + 84) / G.m)), rows = bands.length === 1 ? [totalRows] : [firstRows, ...split(totalRows - firstRows, bands.length - 1)];
  const lastTop = Y(G, G.rows - 1);   // the bottom margin row: the content of a band never goes into it
  let s = '', r0 = 0, lastText = C.ink;
  bands.forEach((c, i) => {
    const y0 = Y(G, r0), y1 = Y(G, r0 + rows[i]), bh = y1 - y0, tc = textOn(c.hex), fg = markCol(c.hex), ratio = contrast(fg, c.hex), first = i === 0;
    const zy0 = Math.max(y0, G.m), zy1 = Math.min(y1, lastTop), zh = zy1 - zy0;   // the band's content zone: inside the margin rows
    s += rect(P, { x: 0, y: y0, w: g.w, h: bh, bg: c.hex });
    // name, hex and ratio at the far left: three lines, at the foot of the first band and centred in the others
    const ty = first ? zy1 - 20 - 48 : zy0 + (zh - 48) / 2, ratioWord = `${ratioTxt(ratio)} to 1`;
    s += label(P, G.m, ty, tc, c.name) + value(P, G.m, ty + 16, tc, c.hex.toUpperCase()) + value(P, G.m, ty + 32, tc, ratioWord);
    // the lockup in the colour it takes on this ground, on a shared left edge
    const lh = Math.max(24, Math.min(96, Math.round(zh * 0.5))), lxp = a4 ? 3 * G.m : 7 * G.m, mk = lockup(P, th, lh, fg, `mg${i}`, g.w - lxp - G.m);
    s += place(P, lxp, first ? zy1 - 20 - mk.h : zy0 + (zh - mk.h) / 2, mk);
    if (first) { const ti = title(P, th, ctx, a4, G.m, ty0, tw0, tc); s += ti.html; }
    r0 += rows[i]; lastText = tc;
  });
  const firstText = textOn(bands[0].hex);
  s += chrome(P, th, ctx, G, { head: firstText, folio: lastText, credit: lastText });
  return section(P, ctx, g, groundC.hex, textOn(groundC.hex), s);
});

// =====================================================================================================================================
// misuse (row 7): six cells of 4 x 3 modules, each a way the mark goes wrong, drawn from the brand's own mark and struck in the book's danger colour. The sheet is the right-hand 4 columns.
// On A4 the cells are 5 x 3, in two columns that bleed, under the title, with the reason inside each cell. The distorted marks sit in demo() (check_rules skips them: they are wrong on purpose).
PAGES.misuse = page((P, g, ctx, th) => {
  const { a4, G } = geo(g), mono = isMono(th), danger = th.roles.light.danger, mm = mono ? 'monogram' : 'mark', quiet = C.t2;
  const items = [
    { k: 'stretch', say: `stretch or squash the ${mm}`, why: 'Scale it with its height and width together.', sx: 1.5, sy: 0.7 },
    { k: 'rotate', say: `rotate or tilt the ${mm}`, why: 'Keep it upright, level with the text.', rot: -20 },
    { k: 'recolour', say: `recolour the ${mm}`, why: 'Use only the colours shown for each ground.', odd: true },
    { k: 'outline', say: `outline the ${mm}`, why: 'Draw it solid, in one colour.', outline: true },
    { k: 'crowd', say: `crowd the ${mm}`, why: 'Keep its clear space free of text and edges.', crowd: true },
    { k: 'contrast', say: `set the ${mm} on low contrast`, why: 'Hold 3 to 1 or better against the ground.', low: true },
  ];
  const grounds = a4 ? [C.stone, C.white, C.white, C.sand, C.sand, C.stone] : [C.stone, C.white, C.sand, C.white, C.stone, C.sand];
  const cw = a4 ? 5 * G.m : 4 * G.m, ch = a4 ? 3 * G.m : 220, pitch = a4 ? ch : ch + 80;   // 16:9: the cells start at row 1, so the running head has Bone to itself
  const cell = (n) => (a4 ? { x: (n % 2) * cw, y: Y(G, 4) + Math.floor(n / 2) * ch } : { x: (n % 3) * cw, y: G.m + Math.floor(n / 3) * pitch });
  const hue = (oklch(C.accent).h + 150) % 360, odd = fromOklch(0.62, 0.17, hue), rad = (d) => (d * Math.PI) / 180, ROT = -20;
  let s = '';
  items.forEach((it, n) => {
    const { x: cx, y: cy } = cell(n), bg = grounds[n], mc = markCol(bg), capH = a4 ? 56 : 0, mcx = cx + cw / 2, mcy = cy + (ch - capH) / 2;
    s += rect(P, { x: cx, y: cy, w: cw, h: ch, bg });
    const base = it.odd ? odd : it.low ? mix(bg, mc, 0.2) : mc, probe = pm(P, th, 100, base, 'ms'), ar = probe.w / probe.h;
    const availW = cw - 64, availH = ch - capH - 56, c = Math.cos(rad(-ROT)), sn = Math.sin(rad(-ROT));
    let mh = Math.min(a4 ? 72 : 88, availH);
    const fitW = it.sx ? availW / (ar * it.sx) : it.rot ? availW / (ar * c + sn) : it.crowd ? availW / (ar + 0.9) : availW / ar;
    mh = Math.floor(Math.min(mh, fitW, it.sy ? availH / it.sy : it.rot ? availH / (ar * sn + c) : availH));
    const m = pm(P, th, mh, base, `ms${n}`), mw = m.w;
    let html = m.html; if (it.outline) html = outline(html, 2);
    const ox = it.crowd ? -(mw * 0.5 + 6) / 2 : 0, tf = it.sx ? `transform:scale(${it.sx},${it.sy});` : it.rot ? `transform:rotate(${ROT}deg);` : '';
    let inner = nc(rect(P, { x: mcx - mw / 2 + ox, y: mcy - mh / 2, w: mw, h: mh, st: `display:flex;align-items:center;line-height:0;${tf}`, html }));
    if (it.crowd) {   // text bars pressed against the mark: the neighbours that break the clear space
      const bx = mcx - mw / 2 + ox + mw + 5;
      inner += rect(P, { x: bx, y: mcy - mh / 2 + 2, w: mw * 0.5, h: 8, bg: C.t2 }) + rect(P, { x: bx, y: mcy - mh / 2 + 18, w: mw * 0.38, h: 8, bg: C.t2 }) + rect(P, { x: mcx - mw / 2 + ox, y: mcy + mh / 2 + 5, w: mw * 0.8, h: 8, bg: C.t2 });
    }
    s += `<div data-rule-demo="misuse" style="position:absolute;left:0;top:0;width:0;height:0">${inner}</div>`;
    // the strike: one diagonal across the distorted mark, in the book's danger role
    const ex = Math.min(cw / 2 - 12, (it.sx ? mw * it.sx : mw) / 2 + 28), ey = Math.min((ch - capH) / 2 - 10, (it.sy ? mh * it.sy : mh) / 2 + 22);
    s += rect(P, { x: cx, y: cy, w: cw, h: ch - capH, html: `<svg width="${cw}" height="${ch - capH}" style="position:absolute;left:0;top:0"><line x1="${cw / 2 - ex}" y1="${(ch - capH) / 2 + ey}" x2="${cw / 2 + ex}" y2="${(ch - capH) / 2 - ey}" fill="none" stroke="${danger}" stroke-width="3" stroke-linecap="round"/></svg>` });
    const say = t(P, { x: cx + 20, y: a4 ? cy + ch - 20 - 32 : cy + ch + 8, w: cw - 40, size: 12, line: 16, wt: 500, c: C.ink, html: `<span style="color:${danger}">Do not</span> ${esc(it.say)}` });
    const why = t(P, { x: cx + 20, y: a4 ? cy + ch - 20 - 16 : cy + ch + 24, w: cw - 40, size: 12, line: 16, wt: 400, c: C.t1, h: it.why });
    s += say + why;
  });
  // the sheet: the title and one sentence. 16:9, the right-hand 4 columns; A4, the top 4 rows.
  const tx = a4 ? G.m : 12 * G.m + 20, tw = a4 ? G.w - 2 * G.m : 4 * G.m - G.m - 20, ti = title(P, th, ctx, a4, tx, G.m, tw, C.ink);
  const bd = body(P, th, a4, `Six ways the ${mm} goes wrong, drawn from the ${mm} itself.`, tx, G.m + ti.h + (a4 ? 16 : 24), a4 ? 560 : tw, C.ink);
  s += ti.html + bd.html + chrome(P, th, ctx, G, { head: a4 ? C.ink : C.ink, folio: quiet, credit: quiet });
  return section(P, ctx, g, C.bone, C.ink, s);
});
