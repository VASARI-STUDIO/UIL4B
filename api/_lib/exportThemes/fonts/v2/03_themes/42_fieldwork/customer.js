// the pages a customer's Fieldwork book draws for itself. One thing, very large, on a full ground of colour; any company, any palette.
// Used only when theme.source is set (index.js fromBrand); the sample book never calls anything here.
// Panels run edge to edge between the head rule and the foot rule, so the running head and foot stay readable on the paper page behind them.
import { rect, t, kit, C, tones, secField, fwFrame, markFor, firstColour, secondColour, chapterColours } from './tokens.js';
import { bigLine } from './pages.js';
import { faceFor, measure } from '../../08_v2_book/lib/brand/fit.js';
import { ramp, ownRamp, contrast, oklch, rgbText, cmykText } from '../../08_v2_book/lib/tones.js';
import { asSupplied, bandWindow, inked, letters, losesColour, markArt, needle, shapeOf, supplied } from '../../08_v2_book/lib/brand/shape.js';
import { infoColourFrom } from '../../08_v2_book/lib/brand/palette.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const T = (bg) => tones(bg, C.ink, C.paper);
// the live band between the head rule and the foot rule
const band = (g) => ({ y0: g.headY + 1, y1: g.footY, h: g.footY - g.headY - 1 });
// the brand's colours that are not paper, in palette order (ink included), for rows of ramps and bands
const own = (theme) => theme.colours.filter((c) => c.hex.toUpperCase() !== C.paper.toUpperCase());
const stepOf = (hex, st) => ramp(hex).steps.find((s) => s.step === st).hex;
// a caption names the colour by its real name
const colourName = (theme, hex) => (theme.colours.find((c) => c.hex.toUpperCase() === hex.toUpperCase()) || {}).name || 'the first colour';

export const CUSTOMER_TITLES = {
  who: 'What we do', voice: 'How we sound', versions: 'Lockups', space: 'Clear space', mark: 'Construction, in X',
  imagery: 'Graphics', tints: 'Ramps', pairs: 'Status colours', proportion: 'Shares of use', scale: 'Scale', social: 'Outdoors',
};
const DROP = ['summary', 'grid', 'type-use', 'report', 'print', 'digital', 'terminal'];
const RENAME = { Terms: 'The line', Meter: 'Pattern', Fields: 'Colour', 'Type and readings': 'Type', Documents: 'In use', Summary: 'Start' };
export function customerList(pl, titles) {
  const keep = (l) => l.filter((x) => !DROP.includes(x));
  return { ...pl, PRO: keep(pl.PRO), FREE: keep(pl.FREE), SECTIONS: pl.SECTIONS.map((s) => ({ ...s, name: RENAME[s.name] || s.name, ids: keep(s.ids) })), TITLES: titles };
}

// a line fitted to a width: [size, rows]
const fit = (theme, text, w, max, min, maxLines) => bigLine(theme, text, text, w, { max, min, maxLines });
const lines = (r) => r.rows.map(esc).join('<br>');

// ---- cover: the first colour, the name very large
function cover(theme, size, ctx) {
  const field = firstColour(theme), P = kit(theme, size, ctx, field), g = P.g, a4 = g.a4, tt = T(field).ink;
  const avail = (a4 ? 1000 : 600) - 56 - (a4 ? 140 : 136) - 48, ml = a4 ? 4 : 3;
  let r = fit(theme, theme.brand.name, g.inner, a4 ? 120 : theme.brand.name.length <= 12 && !/\s/.test(theme.brand.name) ? 300 : 150, 48, ml), lh = Math.round(r.size * 1.0);
  for (let mx = r.size; r.rows.length * lh > avail && mx > 48; mx -= 6) { r = fit(theme, theme.brand.name, g.inner, mx, 48, ml); lh = Math.round(r.size); }
  let s = rect(P, { id: 'box', x: g.col(0), y: a4 ? 40 : 48, w: a4 ? 56 : 64, h: a4 ? 56 : 64, html: markFor(theme, a4 ? 56 : 64, tt, 'cv') });
  const drop = /[gjpqy]/.test(r.rows.at(-1)) ? Math.round(r.size * 0.16) : 0;   // the line under the name clears its tails
  const top = (a4 ? 1000 : 600) - r.rows.length * lh - 56 - drop;
  s += t(P, { id: 'text', f: 'd', x: g.col(0), y: top, w: g.inner, size: r.size, line: lh, c: tt, html: lines(r) });
  s += t(P, { id: 'visual-guidelines', x: g.col(0), y: top + r.rows.length * lh + 16 + drop, size: 24, line: 32, c: tt, h: 'Visual guidelines' });
  s += t(P, { id: 'text-b', f: 'm', right: g.right, y: top + r.rows.length * lh + 20 + drop, size: 12, c: tt, h: theme.brand.version || 'Version 1.0' });
  return fwFrame(P, s, { head: false, foot: false });
}

// ---- who: what the brand does, one sentence at about 64
function who(theme, size, ctx) {
  const field = secondColour(theme), P = kit(theme, size, ctx, field), g = P.g, a4 = g.a4, tt = T(field).ink;
  const r = fit(theme, theme.brand.description, g.inner, a4 ? 56 : 64, 32, 7), lh = Math.round(r.size * 1.1);
  let s = t(P, { id: 'all.name', f: 'm', x: g.col(0), y: g.liveTop + 8, size: 12, c: tt, h: theme.brand.name });
  s += t(P, { id: 'text', f: 'd', x: g.col(0), y: g.liveBottom - 24 - r.rows.length * lh, w: g.inner, size: r.size, line: lh, c: tt, html: lines(r) });
  return fwFrame(P, s, { mk: tt });
}

// ---- chapter openers: the word, very large, on the chapter's colour
export function customerDivider(theme, size, ctx) {
  const n = ctx.secN, field = secField(n), P = kit(theme, size, ctx, field), g = P.g, a4 = g.a4, tt = T(field).ink, sec = ctx.sections.find((x) => x.n === n), last = ctx.sections[ctx.sections.length - 1].n;
  const r = fit(theme, sec.name, g.inner, a4 ? 200 : 260, 96, 2), lh = Math.round(r.size * 0.96), base = (a4 ? 1000 : 616) - r.rows.length * lh;
  let s = t(P, { id: 'chapter', f: 'm', x: g.col(0), y: 96, size: 12, c: tt, h: `Chapter ${n}.0 of ${last}.0` });
  s += t(P, { id: 'text', f: 'd', x: g.col(0) - 4, y: base, w: g.inner + 8, size: r.size, line: lh, c: tt, html: lines(r) });
  return fwFrame(P, s, { head: false, footLine: false, mk: tt });
}

// ---- voice: three principles filling the page, one band each
function voice(theme, size, ctx) {
  const P = kit(theme, size, ctx, C.paper), g = P.g, a4 = g.a4, { y0, h } = band(g), vs = (theme.brand.voice || []).slice(0, 3);
  const cols = chapterColours(theme, C.ink, C.paper), bh = Math.floor(h / Math.max(vs.length, 1));
  let s = '';
  vs.forEach((v, i) => {
    const bg = cols[i % cols.length], tt = T(bg).ink, y = y0 + i * bh, r = fit(theme, v.t, g.inner - (a4 ? 0 : 120), a4 ? 56 : 80, 32, 2), lh = Math.round(r.size * 1.05);
    s += rect(P, { x: 0, y, w: g.w, h: bh + (i < vs.length - 1 ? 0 : 0), bg });
    s += t(P, { fixed: true, f: 'm', x: g.col(0), y: y + 16, size: 12, c: tt, h: `${ctx.secNo}.${i + 1}` });
    s += t(P, { id: 'text', f: 'd', x: g.col(0), y: y + 40, w: g.inner, size: r.size, line: lh, c: tt, html: lines(r) });
    if (v.ex) s += t(P, { id: 'text-b', x: g.col(0), y: y + 40 + r.rows.length * lh + 8, w: g.inner, size: 16, line: 24, c: tt, h: v.ex });
  });
  return fwFrame(P, s);
}

// ---- construction: one mark, large, on its nine-by-nine grid
function construct(theme, size, ctx) {
  const field = firstColour(theme), P = kit(theme, size, ctx, field), g = P.g, a4 = g.a4, tt = T(field).ink;
  const O = a4 ? 616 : 528, u = O / 11, H = u * 9, bx = g.col(0), by = a4 ? 152 : 104, x0 = bx + u, y0 = by + u, B = shapeOf(theme), wide = B.w > B.h * 1.05;   // the mark on its nine by nine grid, with one X clear all round
  // a wide logo has a grid and a clear space of its own height, not a square one
  const flat = B.w > B.h * 1.25 && !losesColour(theme, field), hh = flat ? (H * B.h) / B.w : H, gy = (H - hh) / 2, dy = by + gy, OH = hh + 2 * u;
  let s = '', grid = '';
  if (flat) { for (let i = 0; i <= 9; i++) grid += `<line x1="${i * u}" y1="${gy}" x2="${i * u}" y2="${gy + hh}" stroke="${tt}" stroke-opacity=".28" stroke-width="1"/>`; for (let y = 0; y <= hh + 0.5; y += u) grid += `<line x1="0" y1="${gy + y}" x2="${H}" y2="${gy + y}" stroke="${tt}" stroke-opacity=".28" stroke-width="1"/>`; }
  else for (let i = 0; i <= 9; i++) grid += `<line x1="${i * u}" y1="0" x2="${i * u}" y2="${H}" stroke="${tt}" stroke-opacity=".28" stroke-width="1"/><line x1="0" y1="${i * u}" x2="${H}" y2="${i * u}" stroke="${tt}" stroke-opacity=".28" stroke-width="1"/>`;
  s += rect(P, { id: 'box', x: x0, y: y0, w: H, h: H, html: `<svg width="${H}" height="${H}" viewBox="0 0 ${H} ${H}" fill="none">${grid}</svg>` });
  s += rect(P, { id: 'box-b', x: x0, y: y0, w: H, h: H, html: markFor(theme, H, tt, 'cn') });
  // a mark with a panel of its own hides the lines under it, so they are drawn again over it
  if (losesColour(theme, field)) s += rect(P, { id: 'box', x: x0, y: y0, w: H, h: H, html: `<svg width="${H}" height="${H}" viewBox="0 0 ${H} ${H}" fill="none">${grid.split(tt).join(C.ink)}</svg>` });
  s += rect(P, { id: 'box', x: bx, y: dy, w: O, h: OH, html: `<svg width="${O}" height="${OH}" viewBox="0 0 ${O} ${OH}" fill="none"><rect x=".75" y=".75" width="${O - 1.5}" height="${OH - 1.5}" stroke="${tt}" stroke-width="1.5" stroke-dasharray="6 6"/></svg>` });
  const nz = a4 ? 14 : 18;
  s += t(P, { fixed: true, f: 'm', x: x0, y: dy + Math.round((u - nz * 1.3) / 2), w: H, ta: 'center', size: nz, line: Math.round(nz * 1.3), c: tt, h: '9 X' }) + t(P, { fixed: true, f: 'm', x: bx, y: dy + Math.round((u - nz * 1.3) / 2), w: u, ta: 'center', size: nz, line: Math.round(nz * 1.3), c: tt, h: '1 X' });
  const tx = a4 ? bx : g.col(7), ty = a4 ? by + O + 24 : by;
  [['X', `One ninth of the mark's ${wide ? 'width' : 'height'}.`], ['Grid', flat ? 'Nine X wide.' : 'Nine by nine X.'], ['Clear space', 'One X on every side.']].forEach(([k, v], i) => {
    const y = ty + i * (a4 ? 56 : 96);
    s += t(P, { id: 'text', f: 'd', x: tx, y, size: a4 ? 24 : 40, line: a4 ? 32 : 48, c: tt, h: k }) + t(P, { id: 'text-b', x: tx, y: y + (a4 ? 28 : 48), w: a4 ? g.inner : g.span(5), size: 16, line: 24, c: tt, h: v });
  });
  return fwFrame(P, s, { mk: tt });
}

// a lockup that always fits its box: the mark, then the name wrapped to the box width
function lockup(P, theme, x, y, w, fg, id, maxName = 56, maxH = Infinity) {
  // a wide logo already holds the name: it is drawn alone, as wide as the box allows, never with the typed name under it
  const whole = theme.source && theme.hooks.whole;
  if (whole) { const h = Math.max(24, Math.min(Math.round(w / whole.aspect), 96, maxH)); return rect(P, { id: 'box', x, y, w: Math.round(h * whole.aspect), h, html: whole(h, fg, fg, id) }); }
  const mh = Math.min(112, Math.round(w * 0.3)); let r = fit(theme, theme.brand.name, w, maxName, 20, 4), lh = Math.round(r.size * 1.08);
  for (let mx = maxName - 4; mh + 24 + r.rows.length * lh > maxH && mx >= 20; mx -= 4) { r = fit(theme, theme.brand.name, w, mx, 20, 4); lh = Math.round(r.size * 1.08); }   // the name never runs down into the label under it
  return rect(P, { id: 'box-b', x, y, w: mh, h: mh, html: markFor(theme, mh, fg, id) }) + t(P, { id: 'text', f: 'd', x, y: y + mh + 24, w, size: r.size, line: lh, c: fg, html: lines(r) });
}
// three full-height panels: paper, ink, the first colour
function panels3(theme, size, ctx, draw) {
  const P = kit(theme, size, ctx, C.paper), g = P.g, a4 = g.a4, { y0, h } = band(g);
  const grounds = [[C.paper, 'On paper'], [C.ink, 'On ink'], [firstColour(theme), 'On ' + colourName(theme, firstColour(theme))]];
  const pw = a4 ? g.w : Math.round(g.w / 3), ph = a4 ? Math.round(h / 3) : h;
  let s = '';
  grounds.forEach(([bg, label], i) => {
    const x = a4 ? 0 : i * pw, y = a4 ? y0 + i * ph : y0, tt = T(bg).ink, w = (i === 2 && !a4 ? g.w - 2 * pw : pw);
    s += rect(P, { x, y, w, h: ph + 0, bg }) + (bg.toUpperCase() === C.paper.toUpperCase() ? rect(P, { x: x + w - 1, y, w: 1, h: ph, bg: C.ink }) : '');
    s += draw(P, { x, y, w, h: ph, tt, bg, i, pad: a4 ? 40 : 32, label });
    s += t(P, { id: 'label', f: 'm', x: x + (a4 ? 40 : 32), y: y + ph - 32, size: 12, c: tt, h: label });
  });
  return fwFrame(P, s);
}
function versions(theme, size, ctx) {
  return panels3(theme, size, ctx, (P, o) => lockup(P, theme, o.x + o.pad, o.y + o.pad + (P.g.a4 ? 0 : 24), P.g.a4 ? 360 : o.w - 2 * o.pad, o.tt, 'v' + o.i, 48, o.h - o.pad - (P.g.a4 ? 0 : 24) - 56));
}
function space(theme, size, ctx) {
  const field = secField(2), P = kit(theme, size, ctx, field), g = P.g, a4 = g.a4, tt = T(field).ink, { y0, h } = band(g);
  const H = a4 ? 440 : 280, X = H / 9, boxW = H + 2 * X, cx = a4 ? g.col(0) : g.col(1), cy = y0 + Math.round((a4 ? 60 : (h - boxW) / 2));
  let s = rect(P, { x: cx, y: cy, w: boxW, h: boxW, bg: T(field).wash }) + rect(P, { x: cx, y: cy, w: boxW, h: boxW, st: `border:1px dashed ${tt};box-sizing:border-box;` });
  s += rect(P, { id: 'box', x: cx + X, y: cy + X, w: H, h: H, html: markFor(theme, H, tt, 'sp') });
  s += rect(P, { x: cx, y: cy + boxW / 2 - X / 2, w: X, h: X, st: `border:1px solid ${tt};box-sizing:border-box;` }) + t(P, { fixed: true, f: 'm', x: cx + X / 2 - 4, y: cy + boxW / 2 + X / 2 + 6, size: 12, c: T(T(field).wash).ink, h: 'X' });
  const mx = a4 ? g.col(0) : cx + boxW + 64, my = a4 ? cy + boxW + 48 : cy;
  s += t(P, { id: 'leave-every-side', f: 'd', x: mx, y: my, w: a4 ? g.inner : g.col(11) + g.span(1) - mx, size: a4 ? 40 : 64, line: a4 ? 48 : 72, c: tt, html: 'Leave one X<br>on every side.' });
  s += t(P, { id: 'never-smaller-than', x: mx, y: my + (a4 ? 104 : 160), w: a4 ? g.inner : g.span(5), size: 16, line: 24, c: tt, h: 'Never smaller than 18 px on screen or 5 mm in print. The name with it, never under 24 px or 8 mm tall.' });
  return fwFrame(P, s, { mk: tt });
}
// ---- pictures: the mark on ink, the mark on the first colour, two halves to the edges
// The mark, very large, read across the meter: one drawing cut into upright bands, each band 0.8 of the one before (the kit's own step) and in its own pair of colours.
function pictures(theme, size, ctx) {
  const P = kit(theme, size, ctx, C.paper), g = P.g, a4 = g.a4, { y0, h } = band(g), art = markArt(theme), n = 5, f = firstColour(theme), W = g.w;
  // the bands' grounds: the first colour, ink, then the brand's others; two of a kind never sit side by side
  const up = (x) => x.toUpperCase(), near = (a, b) => [1, 3, 5].reduce((s, k) => s + (parseInt(a.slice(k, k + 2), 16) - parseInt(b.slice(k, k + 2), 16)) ** 2, 0) < 32 ** 2, list = [...new Set([f, ...chapterColours(theme, C.ink, C.paper), ...own(theme).map((c) => c.hex)].map(up))].filter((x) => contrast(x, C.paper) >= 1.12).filter((x, i, l) => l.findIndex((y) => near(x, y)) === i), pool = list.length > 1 ? list : [...list, up(C.ink), stepOf(f, 200)];
  const grounds = []; let left = [...pool];
  for (let i = 0; i < n; i++) { if (!left.length) left = [...pool]; const prev = grounds[i - 1], k = i ? left.reduce((b, x, q) => (prev && contrast(x, prev) > contrast(left[b], prev) ? q : b), 0) : 0; grounds.push(left.splice(k, 1)[0]); }
  if (needle(theme) || art.bbox.w > art.bbox.h * 6 || [0, 1].some((i) => asSupplied(theme, grounds[i]))) {   // two fields, the logo whole on each
    return fwFrame(P, [0, 1].map((i) => {
      const at = a4 ? { x: 0, y: y0 - 1 + Math.round((i * (h + 2)) / 2), w: W, h: Math.round((h + 2) / 2) } : { x: (i * W) / 2, y: y0 - 1, w: W / 2, h: h + 2 };
      return rect(P, { id: 'mark-band' + (i + 1), kind: 'logo', ...at, bg: grounds[i], st: 'overflow:hidden;line-height:0;', html: `<div data-nocheck>${supplied(theme, at.w, at.h, T(grounds[i]).ink, grounds[i], 'ps' + i)}</div>` });
    }).join(''), { footLine: false });
  }
  let u = 0; for (let i = 0; i < n; i++) u += 0.8 ** i;
  const wide = grounds.map((_, i) => Math.round((W * 0.8 ** i) / u / 6) * 6); wide[n - 1] = W - wide.slice(0, -1).reduce((a, v) => a + v, 0);
  const cutsOf = (l) => l.slice(0, -1).map((_, i) => l.slice(0, i + 1).reduce((a, v) => a + v, 0) / W), vb = bandWindow(art, W, h + 2, [cutsOf(wide), cutsOf([...wide].reverse())]); if (vb.set) { wide.reverse(); grounds.reverse(); }   // the largest view of the mark whose pieces all read
  let s = '', x = 0;
  // a brand of letters: one band a letter, every letter whole and as large as its band, and as many rows of the word as fill the page
  const set = art.own && art.bbox.w <= art.bbox.h * 1.25 ? null : letters(theme);
  if (set && !a4) {
    const H = h + 2, tall = Math.max(...set.map((q) => q.h)), N = set.length;
    const plan = [1, 2, 3].map((r) => { const ch = H / r, k = Math.min((ch * 0.8) / tall, (W * 0.84) / set.reduce((a, q) => a + q.w, 0)), pad = (W - set.reduce((a, q) => a + q.w * k, 0)) / N; return { r, ch, k, pad, fill: r * k * k }; }).reduce((a, b) => (b.fill > a.fill ? b : a));
    const cell = (i, j) => { const bg = grounds[(i + j * 2) % grounds.length]; return { bg, fg: pool.filter((c) => c !== bg && contrast(c, bg) >= 3).sort((p, q) => (oklch(q).c - oklch(p).c) || contrast(q, bg) - contrast(p, bg))[j % 2 ? 1 : 0] ?? pool.find((c) => contrast(c, bg) >= 3) ?? T(bg).ink }; };
    set.forEach((q, i) => {
      const w = i === N - 1 ? W - x : Math.round(q.w * plan.k + plan.pad); let g2 = '';
      for (let j = 0; j < plan.r; j++) { const c = cell(i, j), y = Math.round(j * plan.ch), ch = Math.round((j + 1) * plan.ch) - y; g2 += `<rect x="0" y="${y}" width="${w + 1}" height="${ch}" fill="${c.bg}"/>${q.draw(plan.k, (w - q.w * plan.k) / 2, y + (ch - tall * plan.k) / 2 + (tall - q.h) * plan.k, c.fg)}`; }
      s += rect(P, { id: 'mark-band' + ((i % 5) + 1), kind: 'logo', x, y: y0 - 1, w: Math.min(w + 1, W - x), h: H, st: 'overflow:hidden;line-height:0;', html: `<div data-nocheck><svg xmlns="http://www.w3.org/2000/svg" width="${w + 1}" height="${H}" viewBox="0 0 ${w + 1} ${H}" style="display:block">${g2}</svg></div>` });
      x += w;
    });
    return fwFrame(P, s, { footLine: false });
  }
  // a letter, or a wide logo of letters, is broken by five bands: it stands whole across the two widest, cut once, and the thinner bands run plain beside it
  const B = art.bbox, ar = B.w / B.h;
  if (a4 || !art.own || ar > 1.9) {   // a tall page has no room for five bands and a whole mark side by side
    const rows = a4 || ar > 1.25, H = h + 2, len = rows ? H : W;
    const k = rows ? Math.min((W - 2 * (a4 ? 40 : 48)) / B.w, (H * 0.72) / B.h) : Math.min((H * 0.84) / B.h, (W * 0.5) / B.w), mk = (rows ? B.h : B.w) * k, air = rows ? 0.12 : 0.24;
    const zone = Math.min(len * 0.9, Math.max(mk * (1 + 2 * air), len * (rows ? 0.4 : 0.52))), rest = len - zone, tail = [1, 0.8, 0.64].map((v) => Math.round((rest * v) / 2.44));
    const a = Math.round(zone / 1.8), parts = [a, len - a - tail[0] - tail[1] - tail[2], ...tail], ends = parts.map((_, i) => parts.slice(0, i).reduce((q, v) => q + v, 0));
    // the cut keeps clear of the letter's own edges: the letter slides a little until the most of its outline is away from it
    const mid = (parts[0] + parts[1] - mk) / 2, slide = [0, 8, -8, 16, -16, 24, -24, 32, -32].filter((d) => Math.abs(d) <= mid * 0.6), hits = (d) => { const c = (rows ? B.y : B.x) + (a - mid - d) / k; let q = 0; for (let j = 0; j < 40; j++) { const f = (j + 0.5) / 40, at = (o) => (rows ? art.ink(B.x + f * B.w, c + o / k) : art.ink(c + o / k, B.y + f * B.h)); for (const o of [6, 14, 24]) if (at(-o) !== at(o)) q++; } return q; };
    const off = mid + slide.reduce((b, d) => (hits(d) < hits(b) ? d : b), slide[0]);
    // the two halves: strong on their own grounds, and never in the other half's ground
    const pick = (bg, other) => pool.filter((c) => c !== bg && c !== other && contrast(c, bg) >= 3).sort((p, q) => contrast(q, bg) - contrast(p, bg))[0] ?? [C.paper, C.ink].map(up).filter((c) => contrast(c, other) >= 1.5 && contrast(c, bg) >= 3)[0] ?? T(bg).ink;
    const gs = grounds, vw = { w: W / k, h: H / k, x: B.x - (rows ? (W - B.w * k) / 2 : off) / k, y: B.y - (rows ? off : (H - B.h * k) / 2) / k };
    return fwFrame(P, parts.map((len0, i) => {
      const bg = gs[i], fg = pick(bg, gs[i === 0 ? 1 : 0]);
      if (i > 1 && !rows) {   // a thin band carries the whole mark, one under the next, never a plain stripe
        const w = Math.min(len0 + 1, W - ends[i]), z = (w * 0.56) / Math.max(B.w, B.h * 0.7), n2 = Math.max(1, Math.round(H / (B.h * z + w * 0.44))), one = art.draw(B, B.w * z, B.h * z, fg, bg, 'pr' + i, 2.4);
        return rect(P, { id: 'mark-band' + (i + 1), kind: 'logo', x: ends[i], y: y0 - 1, w, h: H, bg, st: 'overflow:hidden;line-height:0;', html: `<div data-nocheck><svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" style="display:block">${Array.from({ length: n2 }, (_, j) => one.replace('<svg ', `<svg x="${Math.round((w - B.w * z) / 2)}" y="${Math.round(((j + 0.5) * H) / n2 - (B.h * z) / 2)}" `)).join('')}</svg></div>` });
      }
      const at = rows ? { x: 0, y: y0 - 1 + ends[i], w: W, h: len0 } : { x: ends[i], y: y0 - 1, w: Math.min(len0 + 1, W - ends[i]), h: H };
      return rect(P, { id: 'mark-band' + (i + 1), kind: 'logo', ...at, st: 'overflow:hidden;line-height:0;', html: `<div data-nocheck style="position:absolute;left:${rows ? 0 : -ends[i]}px;top:${rows ? -ends[i] : 0}px;background:${bg}">${art.draw(vw, W, H, fg, bg, 'pc' + i, 2.4)}</div>` });
    }).join(''), { footLine: false });
  }
  // the whole mark, one under the next, for a band the large drawing never reaches
  const stack = (w, H, fg, bg, id) => { const z = (w * 0.56) / Math.max(B.w, B.h * 0.7), n2 = Math.max(1, Math.round(H / (B.h * z + w * 0.44))), one = art.draw(B, B.w * z, B.h * z, fg, bg, id, 2.4); return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" style="display:block">${Array.from({ length: n2 }, (_, j) => one.replace('<svg ', `<svg x="${Math.round((w - B.w * z) / 2)}" y="${Math.round(((j + 0.5) * H) / n2 - (B.h * z) / 2)}" `)).join('')}</svg>`; };
  grounds.forEach((bg, i) => {
    const w = wide[i], tt = T(bg).ink, next = grounds[(i + 1) % n], fg = contrast(next, bg) >= 3 ? next : pool.find((c) => contrast(c, bg) >= 3) ?? tt;
    if (inked(art, { x: vb.x + (x / W) * vb.w, y: vb.y, w: (w / W) * vb.w, h: vb.h }) < 0.03) { s += rect(P, { id: 'mark-band' + (i + 1), kind: 'logo', x, y: y0 - 1, w: Math.min(w + 1, W - x), h: h + 2, bg, st: 'overflow:hidden;line-height:0;', html: `<div data-nocheck>${stack(Math.min(w + 1, W - x), h + 2, fg, bg, 'pr' + i)}</div>` }); x += w; return; }
    s += rect(P, { id: 'mark-band' + (i + 1), kind: 'logo', x, y: y0 - 1, w: Math.min(w + 1, W - x), h: h + 2, st: 'overflow:hidden;line-height:0;', html: `<div data-nocheck style="position:absolute;left:${-x}px;top:0;background:${bg}">${art.draw(vb, W, h + 2, fg, bg, 'pc' + i, 2.4)}</div>` });
    x += w;
  });
  return fwFrame(P, s, { footLine: false });
}
// ---- ramps: each colour's steps as one full-width row
function ramps(theme, size, ctx) {
  const P = kit(theme, size, ctx, C.paper), g = P.g, a4 = g.a4, { y0, h } = band(g), kept = (theme.source?.tintRamps || []).filter((r) => r.extra).map((r) => ({ name: r.name, hex: r.of }));
  // a ramp kept for a colour outside the palette gets a row too, while each row keeps the height its labels need
  const cs = [...own(theme), ...kept].slice(0, Math.floor(h / 56)), rh = Math.floor(h / cs.length);
  let s = '';
  cs.forEach((c, r) => {
    // a name too long for the first step's cell takes its own line, over the steps
    const R = ownRamp(c.hex, theme.source), cw = g.w / R.steps.length, px = a4 ? 40 : 48, long = measure(`${c.name}  50`, faceFor(theme, 'mono', 400), 12) > cw - px - 4;
    // the colour the Tints tool scales shows the person's own steps
    R.steps.forEach((st, i) => {
      const tt = T(st.hex).ink, y = y0 + r * rh;
      s += rect(P, { x: i * cw, y, w: Math.ceil(cw), h: rh, bg: st.hex });
      // one slot a row, the colour's name; the step numbers are the ramp's own, so a longer ramp never moves a slot
      if (!i) s += t(P, { id: 'text', f: 'm', x: px, y: y + (long ? 24 : 8), size: 12, c: tt, h: long ? c.name : `${c.name}  ${st.step}`, ...(long ? { st: 'white-space:nowrap;z-index:1;' } : {}) });
      if (i || long) s += t(P, { fixed: true, f: 'm', x: i ? i * cw + 12 : px, y: y + 8, size: 12, c: tt, h: String(st.step) });
      if (st.base) s += t(P, { fixed: true, f: 'm', x: i * cw + (i ? 12 : (a4 ? 40 : 48)), st: 'white-space:nowrap;z-index:1;', y: y + rh - 24, size: 12, c: tt, h: c.hex.toUpperCase() });
    });
  });
  return fwFrame(P, s);
}
// ---- status: four full-height colour columns (rows on A4)
// Info is the first brand colour with real colour whose hue is clear of the three status hues (Pico's Poppy is red, so Info takes Plum), else the ink.
const infoColour = (theme, used) => theme.status ? theme.status.light.info.base : infoColourFrom(chapterColours(theme, C.ink, C.paper), used, 45) || C.ink;
function status(theme, size, ctx) {
  const P = kit(theme, size, ctx, C.paper), g = P.g, a4 = g.a4, { y0, h } = band(g), set = theme.status?.light, r = set ? { success: set.success.base, warning: set.warning.base, danger: set.danger.base } : theme.roles.light, cs = [['Success', r.success], ['Warning', r.warning], ['Error', r.danger], ['Info', infoColour(theme, [r.success, r.warning, r.danger])]];
  const cw = a4 ? g.w : g.w / 4, ch = a4 ? h / 4 : h;
  let s = '';
  // status hues a person set close together still read as four: a rule in the text colour sits between the fields
  const close = cs.some(([, x], i) => cs.some(([, y], j) => j > i && contrast(x, y) < 1.3));
  cs.forEach(([word, bg], i) => {
    const x = a4 ? 0 : i * cw, y = a4 ? y0 + i * ch : y0, tt = T(bg).ink, pad = a4 ? 40 : 32, rr = contrast(tt, bg);
    s += rect(P, { x, y, w: Math.ceil(cw), h: Math.ceil(ch), bg });
    if (close && i) s += a4 ? rect(P, { x, y, w: g.w, h: 2, bg: C.ink }) : rect(P, { x, y, w: 2, h: Math.ceil(ch), bg: C.ink });
    s += t(P, { id: 'word', f: 'd', x: x + pad, y: y + (a4 ? 40 : 40), size: a4 ? 48 : 56, line: a4 ? 56 : 64, c: tt, h: word });
    s += t(P, { id: 'text', f: 'm', x: x + pad, y: y + ch - (a4 ? 72 : 64), size: 12, c: tt, h: bg.toUpperCase() });
    s += t(P, { fixed: true, f: 'm', x: x + pad, y: y + ch - (a4 ? 48 : 40), size: 12, c: tt, h: `${rr.toFixed(1)}:1 for text` });
  });
  return fwFrame(P, s);
}
// ---- shares: the colours as full-bleed bands, each as tall as its share of use
function shares(theme, size, ctx) {
  const P = kit(theme, size, ctx, C.paper), g = P.g, a4 = g.a4, { y0, h } = band(g), cs = theme.colours.map((c) => ({ ...c, share: c.share || 1 })), tot = cs.reduce((a, c) => a + c.share, 0);
  let y = y0, s = '';
  cs.slice().sort((a, b) => b.share - a.share).forEach((c, i, arr) => {
    const bh = i === arr.length - 1 ? y0 + h - y : Math.round((c.share / tot) * h), tt = T(c.hex).ink;
    s += rect(P, { x: 0, y, w: g.w, h: bh, bg: c.hex });
    const lab = `${c.name}   ${Math.round((c.share / tot) * 100)}%`, big = bh >= 120, mid = bh >= 42, small = Math.max(12, Math.min(24, Math.floor(bh * 0.6)));
    s += big ? t(P, { id: 'text', f: 'd', x: g.col(0), y: y + 16, size: a4 ? 48 : 64, line: a4 ? 56 : 72, c: tt, h: lab }) : mid ? t(P, { id: 'text-b', f: 'd', x: g.col(0), y: y + Math.round((bh - 40) / 2), size: 32, line: 40, c: tt, h: lab }) : t(P, { id: 'text-c', f: 'd', x: g.col(0), y: y + Math.max(0, Math.round((bh - small * 1.25) / 2)), size: small, line: Math.round(small * 1.25), c: tt, h: lab });
    const hz = big ? (a4 ? 16 : 24) : mid ? (a4 ? 14 : 20) : Math.max(12, small - 4);
    s += t(P, { fixed: true, f: 'm', right: g.right, y: big ? y + (a4 ? 34 : 32) : y + Math.round((bh - hz * 1.25) / 2), size: hz, line: Math.round(hz * 1.25), c: tt, ...(big && !a4 ? { html: [c.hex.toUpperCase(), `RGB ${rgbText(c.hex)}`, `CMYK ${cmykText(c.hex)}`].join('<br>') } : { h: c.hex.toUpperCase() }) });
    if (big && !a4 && bh >= 170) s += t(P, { fixed: true, x: g.col(0), y: y + bh - 48, w: 760, size: 20, line: 28, c: tt, h: c.role || '' });
    y += bh;
  });
  return fwFrame(P, s);
}
// ---- scale, a wide page: each size on its own ruled row, set in the face and the kind of words it is used for, with its role and measures beside it
function scaleTable(theme, P, tt, sizes) {
  const g = P.g, info = theme.faceInfo, hd = info[0], bd = info.find((f) => /text|body/i.test(f.role)) || info[1] || hd, top = g.liveTop - 4, H = g.footY - 12 - top, x1 = g.col(0) + 104, rx = g.right - 250, w = rx - 40 - x1;
  const dwt = theme.type.displayWeight, about = String(theme.brand.description || theme.brand.line || theme.brand.name), said = String(theme.brand.line || theme.brand.name);
  const roleOf = (z) => theme.uiType.find((u) => u.draw !== undefined && u.size === z)?.name ?? (z >= 90 ? (z === sizes[0] ? 'Covers' : 'Headlines') : z >= 40 ? 'Section titles' : z >= 22 ? 'Introductions' : z >= 15 ? 'Reading text' : 'Captions');
  const rows = sizes.map((z) => {
    const head = z >= 40, face = faceFor(theme, head ? 'display' : 'body', head ? undefined : 400), line = Math.round(z * (head ? 1.05 : 1.4)), fits = (q) => measure(q, face, z) <= w;
    const text = !head ? [about, about.split(/(?<=[.!?])\s/)[0], said, theme.brand.name].find(fits) ?? theme.brand.name : [z >= 90 ? theme.brand.name : said, theme.brand.name, theme.brand.name.split(/\s+/)[0], 'Aa Bb Cc', 'Aa Bb', 'Aa'].find(fits) ?? 'Aa';
    return { z, head, line, text };
  });
  const need = rows.reduce((a, r) => a + r.line, 0), pad = Math.max(6, (H - need) / rows.length); let y = top, s = '';
  rows.forEach((r, i) => {
    const h = r.line + pad, ty = Math.round(y + pad / 2), two = h >= 64;
    if (i) s += rect(P, { x: g.col(0), y: Math.round(y), w: g.inner, h: 1, bg: tt, cls: 'hl', st: 'opacity:.35;' });
    s += t(P, { id: 'text', f: 'm', x: g.col(0), y: Math.round(y + h / 2 - 12), size: 18, line: 24, c: tt, h: String(r.z) });
    s += t(P, { id: 'text-b', f: r.head ? 'd' : 'b', x: x1, y: ty, w, size: r.z, line: r.line, c: tt, st: 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' + (r.head ? 'overflow:visible;' : ''), h: r.text });
    const fam = `${(r.head ? hd : bd).family} ${r.head ? dwt : 400}, line ${r.line}`, fz = [16, 15, 14, 13, 12].find((q) => measure(fam, faceFor(theme, 'body', 400), q) <= 246) ?? 12;
    s += t(P, { fixed: true, x: rx, y: Math.round(y + h / 2 - (two ? 24 : 12)), w: 250, size: two ? 18 : 16, line: 24, wt: two ? 500 : 400, c: tt, h: two ? roleOf(r.z) : `${roleOf(r.z)}` });
    if (two) s += t(P, { fixed: true, x: rx, y: Math.round(y + h / 2), w: 252, size: fz, line: 24, c: tt, st: 'white-space:nowrap;', h: fam });
    y += h;
  });
  return fwFrame(P, s, { mk: tt });
}
// ---- scale: the brand name at each size
function scale(theme, size, ctx) {
  const field = secField(5), P = kit(theme, size, ctx, field), g = P.g, a4 = g.a4, tt = T(field).ink, sizes = (theme.uiType.some((u) => u.draw !== undefined) ? [...new Set(theme.uiType.map((u) => u.size))].sort((a, b) => b - a) : [144, 96, 48, 24, 16, 12]).map((v) => g.display(v) > 12 && v > 24 ? g.display(v) : v);
  const name = theme.brand.name;
  if (!a4) return scaleTable(theme, P, tt, sizes);
  let y = g.liveTop - 8, s = '';
  sizes.forEach((sz) => {
    const w = g.inner - 120, txt = measure(name, faceFor(theme, 'display'), sz) > g.inner - 84 ? 'Aa Bb Cc' : name, line = Math.round(sz * 1.06) + (sz <= 24 ? 8 : 0);
    s += t(P, { id: 'text', f: 'm', x: g.col(0), y: y + Math.round(line / 2) - (a4 ? 8 : 12), size: a4 ? 12 : 18, line: a4 ? 16 : 24, c: tt, h: String(sz) });
    s += t(P, { id: 'text-b', f: 'd', x: g.col(0) + 72, y, w: g.inner - 72, size: sz, line, c: tt, h: txt });
    y += line + (a4 ? 88 : sz > 48 ? 8 : 12);
  });
  return fwFrame(P, s, { mk: tt });
}

export const CUSTOMER_PAGES = { cover, who, voice, mark: construct, versions, space, imagery: pictures, tints: ramps, pairs: status, proportion: shares, scale };
