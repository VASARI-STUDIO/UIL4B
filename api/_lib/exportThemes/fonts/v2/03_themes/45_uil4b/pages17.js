// social, email, slides and co-brand on the 80 px module grid of pages12.js.
// Each page splits into a Field and a Sheet differently: social rows 0-1 (A4 0-2) over the rest, email 8 | 8 (A4 rows 0-6 over 7-13), slides 4 | 12 (A4 rows 0-3 over 4-13), co-brand rows 0-5 over 6-8 (A4 0-8 over 9-13).
// Everything is drawn from the brand's own mark, name, lines and contact fields (th.hooks.mark, th.brand, th.roles); nothing is invented. Helpers pages12.js does not export (the Strip, text fitting) are copied here.
// pages.js spreads PAGES after pages12.js. The old functions in pages11.js stay as backups.
import { t, num, rect, esc, page, C } from './tokens.js';
import { faceFor, measure, wrap, fitName } from '../../08_v2_book/lib/brand/fit.js';
import { layout } from '../../08_v2_book/lib/brand/logo.js';
import { contrast } from '../../08_v2_book/lib/tones.js';
import { fillText } from '../../08_v2_book/lib/brand/shape.js';
import { GRID, TYPE, ORDER, BAND, T, nc, runHead, folio, credit, crop, coverage, fieldColours, markModel, markHtml, cropMark, cropInk, dispWt, letterCell, lettered, section, wholeOwn, wholeBox } from './pages12.js';

export const PAGES = {};
const k2 = (a4) => (a4 ? 'a4' : 'wide');
const footY = (a4) => (a4 ? 1123 - 90.8 / 2 : 720 - 40) - 8;
const partName = (ctx) => (ctx.sections || []).find((s) => s.n === ctx.secN)?.name || '';
const contactOf = (th) => [th.brand.site, th.brand.email, th.brand.phone].map((v) => String(v || '').trim()).filter(Boolean);   // only the fields the brand has
const supportsOf = (th) => (th.brand.supports || []).map((s) => String(s.t || '').trim()).filter(Boolean);
const STRIP_H = [16, 180, 1080, 2160];

// ---- text that must fit, measured in the brand's own face (a face with no readable file is only estimated, so it is padded by 15%)
const padOf = (f) => (f.approx ? 1.15 : 1);
const clampLines = (face, text, size, w, max, ls = 0) => {   // at most `max` lines; a longer text ends in an ellipsis on the last one
  const k = padOf(face);
  let ln = wrap(text, face, size, w / k, ls);
  if (ln.length > max) {
    ln = ln.slice(0, max);
    let l = ln[max - 1].replace(/[.,;:!?]+$/, '');
    while (l.includes(' ') && measure(l + '…', face, size, ls) * k > w) l = l.slice(0, l.lastIndexOf(' '));
    ln[max - 1] = l + '…';
  }
  return ln;
};
const fitLines = (face, text, sizes, w, max, tr = () => 0) => {   // the largest size that holds the text in `max` lines; clamped only if the smallest still does not
  const r = fitName(text, face, w / padOf(face), sizes, { track: tr, maxLines: max });
  if (!r.fits) {   // a long name steps down further, to six tenths, before anything is cut
    const low = []; for (let z = Math.min(...sizes) - 1; z >= Math.min(...sizes) * 0.6; z--) low.push(z);
    const small = fitName(text, face, w / padOf(face), low, { track: tr, maxLines: max });
    if (small.fits) return { size: small.size, lines: small.lines };
  }
  return r.fits ? { size: r.size, lines: r.lines } : { size: r.size, lines: clampLines(face, text, r.size, w, max, tr(r.size)) };
};
// a two-line set breaks after its comma when both halves hold at the size fitLines chose (so "brand kit," is never split)
const fitClause = (face, text, sizes, w, max, tr = () => 0) => {
  const r = fitLines(face, text, sizes, w, max, tr);
  if (r.lines.length !== 2) return r;
  for (const z of sizes.filter((q) => q <= r.size)) {   // the largest size at which the comma break holds (one step down if "brand kit," will not fit whole at the first)
    let best = null;
    for (const m of text.matchAll(/[,;:]\s+/g)) {
      const a = text.slice(0, m.index + 1), b = text.slice(m.index + m[0].length), ok = (l) => measure(l, face, z, tr(z)) * padOf(face) <= w;
      if (ok(a) && ok(b) && (!best || Math.abs(a.length - b.length) < Math.abs(best[0].length - best[1].length))) best = [a, b];
    }
    if (best) return { size: z, lines: best };
  }
  return r;
};
const rows = (lines, lh) => lines.map((l) => `<div style="white-space:nowrap;height:${lh}px">${esc(l)}</div>`).join('');
const block = (x, y, lines, size, lh, fam, wt, c, ls = 0, st = '') => `<div style="position:absolute;left:${x}px;top:${y}px;font-family:${fam};font-size:${size}px;line-height:${lh}px;font-weight:${wt};color:${c};letter-spacing:${ls}em;${st}">${rows(lines, lh)}</div>`;
const abs = (x, y, w, h, st, inner = '') => `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;${st}">${inner}</div>`;
const bar = (x, y, w, h, c) => abs(x, y, w, h, `background:${c};`);

// a title at 44 (36 on A4): one line when it fits, else on two (balanced by the block's own wrap). Returns { html, h }
function titleBlock(P, th, text, a4, G, top, w, colour) {
  const Ty = TYPE[k2(a4)], face = faceFor(th, 'display', dispWt(th)), base = a4 ? 36 : 44, lsAt = (z) => (th.source ? th.type.track(z) : -0.03);
  let size = base, n = wrap(text, face, size, w / padOf(face), lsAt(size)).length;   // a title steps down (never below 32) to stay on one line; past that it wraps on two
  for (const z of a4 ? [32] : [40, 36]) if (n > 1) { size = z; n = wrap(text, face, size, w / padOf(face), lsAt(size)).length; }
  if (n > 1) { size = base; n = Math.min(2, n); }
  const tl = Math.round(size * 1.05), ls = lsAt(size);
  return { html: T(P, { id: 'text', f: 'd', x: G.m, y: top, w, size, line: tl, wt: dispWt(th), ls, c: colour, h: text, st: n === 1 ? 'white-space:nowrap;' : '' }), h: n * tl, Ty };
}

// the whole mark of height h with its top-left at (x, y), inside drawn art
const markAt = (th, x, y, h, fg, id) => `<div style="position:absolute;left:${x}px;top:${y}px;line-height:0">${markHtml(th, markModel(th), h, fg, id)}</div>`;
// a very wide logo is set lower, so it never leaves the room it has
export const markFit = (th, h, w) => Math.min(h, (w * markModel(th).bbox.h) / markModel(th).bbox.w);
const markW = (th, h) => (h * markModel(th).bbox.w) / markModel(th).bbox.h;

// ---- the Field's crop and the Strip, copied from pages12.js: the anchor candidate whose crop inks 35 to 65% of the window (else the nearest)
const dist = (v) => (v < BAND[0] ? BAND[0] - v : v > BAND[1] ? v - BAND[1] : 0);
const CROPS = new WeakMap();
function bestCrop(th, m, F, nx) {
  const memo = CROPS.get(th) || {}, key = `${m}/${F.w}x${F.h}/${nx}`; CROPS.set(th, memo);
  if (memo[key]) return memo[key];
  const M = markModel(th); let best, bd = Infinity;
  for (let i = 0; i < ORDER.length; i++) {
    const c = crop(M, { m }, F, i, nx), d = dist(coverage(M, c, F));
    if (d < bd) { best = c; bd = d; }
    if (d === 0) break;
  }
  return (memo[key] = best);
}
const fieldArt = (th, x, y, w, h, m, nx, cl, id) => {   // a Field: the mark cropped by the rectangle's edges, x = nx modules of m px
  const a = bestCrop(th, m, { w, h }, nx), M = markModel(th);
  return abs(x, y, w, h, `overflow:hidden;background:${cl.field};`, wholeOwn(th) ? wholeBox(th, w, h) : `<div style="position:absolute;left:${a.ox}px;top:${a.oy}px;line-height:0">${cropMark(th, M, M.bbox.h * a.s, cl.mark, id)}</div>`);
};
const SANCH = new WeakMap();
function stripAnchor(th, cw, ch, hs) {   // the first candidate whose two largest crop cells both ink 35 to 65% of their window; else the nearest
  const memo = SANCH.get(th) || {}, key = `${cw}x${ch}/${hs.join()}`; SANCH.set(th, memo);
  if (memo[key] != null) return memo[key];
  const M = markModel(th), b = M.bbox, big = [...hs].sort((p, q) => q - p).slice(0, 2);
  let best = 0, bestD = Infinity;
  for (let i = 0; i < ORDER.length; i++) {
    const [c, r] = ORDER[i]; let worst = 0;
    for (const h of big) {
      const s = h / b.h, ox = cw / 2 - ((b.w * (2 * c + 1)) / 6) * s, oy = ch / 2 - ((b.h * (2 * r + 1)) / 6) * s;
      worst = Math.max(worst, dist(coverage(M, { s, ox, oy }, { w: cw, h: ch })));
    }
    if (worst < bestD) { best = i; bestD = worst; }
    if (worst === 0) break;
  }
  return (memo[key] = best);
}
// o.clear: art units a mark edge keeps from a cell line (else it is moved); o.seam: a field-coloured gap between cells; o.tiny { k, min }: a mark drawn under min page px becomes its label;
// o.icon: the 180 px cell of a mark wider than tall is an app-icon tile (180 x 180, iOS corner, Ink with the mark inside at clear-space size), not the mark drawn 180 px tall
const stripArt = (th, x, y, cw, ch, hs, cl, id, o = {}) => {   // n equal cells side by side, the same mark at each height around one anchor
  const M = markModel(th), b = M.bbox, [c, r] = ORDER[stripAnchor(th, cw, ch, hs)], seam = o.seam || 0, clear = o.clear || 0;
  const under = seam > 0 ? abs(x, y, hs.length * cw, ch, `background:${cl.field};`) : '';
  return under + hs.map((h0, n) => {
    // no size is named here, so the smallest mark is drawn large enough to see
    const h = h0 === 16 ? Math.min(56, (cw * 0.4 * b.h) / b.w) : h0, s = h / b.h, ax = ((b.w * (2 * c + 1)) / 6) * s, ay = ((b.h * (2 * r + 1)) / 6) * s, cx = x + n * cw + seam / 2, cwid = cw - seam;
    if (false && o.tiny && h * o.tiny.k < o.tiny.min) {   // the 16 px cell draws the real mark, as p13 does, not the text "16 px"
      const z = Math.round(12 / o.tiny.k), lh = Math.round(16 / o.tiny.k);
      return abs(cx, y, cwid, ch, `overflow:hidden;background:${cl.field};`, block(0, ch / 2 - lh / 2, [`${h} px`], z, lh, th.fonts.body, 500, cl.text, 0, `width:${cwid}px;text-align:center;`));
    }
    if (o.icon && h === 180 && b.w > b.h * 1.15) {
      const ic = fieldColours('ink'), sz = 180, mh = Math.min(sz * 0.36, (sz * 0.62 * b.h) / b.w), top = ch / 2 - ay + h / 2 - sz / 2;
      return abs(cx, y, cwid, ch, `overflow:hidden;background:${cl.field};`, abs((cwid - sz) / 2, top, sz, sz, `background:${ic.field};border-radius:${Math.round(sz * 0.2237)}px;`, markAt(th, (sz - markW(th, mh)) / 2, (sz - mh) / 2, mh, ic.mark, `${id}${n}i`)));
    }
    if (lettered(th) && h > ch * 0.6) { const big = hs.filter((q) => q > ch * 0.6), at = big.indexOf(h); return abs(cx, y, cwid, ch, `overflow:hidden;background:${cl.field};line-height:0;`, letterCell(th, big.map(() => ({ w: cwid, h: ch })), big, at, cl.mark, cl.field, `${id}${n}`)); }
    let L = cw / 2 - ax;
    if (clear > 0) {
      const mw = markW(th, h), R = L + mw;
      if (Math.abs(L) < clear || Math.abs(R - cw) < clear) L = mw <= cw - 2 * clear ? (cw - mw) / 2 : mw <= cw ? -clear : clear;
    }
    // no stroke edge of a crop may land on a cell rule; nudge the mark sideways (up to 160 units) until none sits within 12 units of either side
    if (h > ch * 0.6 && !wholeOwn(th)) {
      const ink = cropInk(th);   // the letter a monogram's crop draws, not the ring the model also holds
      const inkAt = (Lx, py, x) => ink((x - Lx + seam / 2) / s + b.x, (py - (ch / 2 - ay)) / s + b.y);
      // a vertical stroke edge within m units of a rule, held down the page (a diagonal only crosses a rule for a moment)
      const edgeHit = (Lx, m) => { for (let py = 2; py < ch - 40; py += 4) for (const X of [0, cwid]) if (inkAt(Lx, py, X - m) !== inkAt(Lx, py, X + m) && inkAt(Lx, py + 40, X - m) !== inkAt(Lx, py + 40, X + m)) return true; return false; };
      // a stroke the rule cuts leaves a piece under w units wide against it (a sliver), again held down the page
      const runW = (Lx, py, dir, w) => { const X = dir > 0 ? 0 : cwid; if (!inkAt(Lx, py, X + dir)) return -1; for (let q = 4; q < w; q += 4) if (!inkAt(Lx, py, X + dir * (1 + q))) return q; return w; };
      const sliver = (Lx, w) => { for (let py = 2; py < ch - 40; py += 4) for (const dir of [1, -1]) { const w0 = runW(Lx, py, dir, w); if (w0 > 0 && w0 < w && Math.abs(runW(Lx, py + 40, dir, w) - w0) <= 4) return true; } return false; };
      // the nearest sideways shift (up to 160 units) with no edge on a rule and no sliver; the margins relax in steps when the letter is wider than the cell leaves room for
      search: for (const [m, w] of [[12, 48], [8, 32], [4, 24]]) {
        const bad = (Lx) => edgeHit(Lx, m) || sliver(Lx, w);
        if (!bad(L)) break;
        for (let d = 4; d <= 160; d += 4) { const hit = [d, -d].find((q) => !bad(L + q)); if (hit != null) { L += hit; break search; } }
      }
    }
    return abs(cx, y, cwid, ch, `overflow:hidden;background:${cl.field};`, wholeOwn(th) ? wholeBox(th, cwid, ch, h) : `<div style="position:absolute;left:${L - seam / 2}px;top:${ch / 2 - ay}px;line-height:0">${cropMark(th, M, h, cl.mark, `${id}${n}`)}</div>`);
  }).join('');
};

// drawn art placed at width w: { w, h, html } in its own units, scaled to the page and kept out of the type audit
function artBox(P, x, y, w, art, o = {}) {
  const k = w / art.w, h = Math.round(art.h * k * 100) / 100;
  const body = rect(P, { id: 'box', x, y, w, h, st: `overflow:hidden;${o.round ? 'border-radius:50%;' : ''}`, html: `<div style="position:absolute;left:0;top:0;width:${art.w}px;height:${art.h}px;transform-origin:0 0;transform:scale(${k.toFixed(5)})">${art.html}</div>` });
  const edge = o.edge ? rect(P, { x, y, w, h, bd: o.edge, r: o.round ? w / 2 : 0 }) : '';
  return { h, w, html: nc(body + edge) };
}
// a caption under an image: its name, then its size set as a literal value
const cap = (P, x, y, w, name, val, c1, c2, ta) => t(P, { id: 'text', x, y, w, size: 12, line: 16, wt: 500, c: c1, ta, h: name }) + (val ? t(P, { id: 'text-b', x, y: y + 16, w, size: 12, line: 16, wt: 400, c: c2, ta, html: num(P, val) }) : '');

// =========================================================== social
// Three shared images at one scale: the link preview (a Field and the name and line), the square post (a Strip over the name and line) and the profile image (the mark as a Block in a circle).
function socialArt(th, kind, id, kk = 0.36) {
  const M = markModel(th), cl = fieldColours('accent'), ink = fieldColours('ink'), b = M.bbox, d = th.fonts.display, bf = th.fonts.body, dw = dispWt(th), tr = th.type.track, name = th.brand.name, line = th.brand.line;
  const fd = faceFor(th, 'display', dw), fb = faceFor(th, 'body', 600);
  if (kind === 'link') {   // 1200 x 630: a sheet and a Field of 480 x 630; mark and name at the top of the sheet, the line at its foot
    const W = 1200, H = 630, FX = 720, pd = 60, MH = markFit(th, 64, FX - 2 * pd), mw = markW(th, MH);
    const nm = fitLines(fb, name, [36, 32, 28], FX - 2 * pd - mw - 24, 2), nlh = Math.round(nm.size * 1.25);
    let h = abs(0, 0, FX, H, `background:${C.bone};`) + abs(FX, 0, W - FX, H, `background:${cl.field};`);
    const fh = Math.min(H * 0.78, ((W - FX) * 0.74 * b.h) / b.w), fw = markW(th, fh); h += markAt(th, FX + (W - FX - fw) / 2, (H - fh) / 2, fh, cl.mark, `${id}f`);   // the mark whole, never a piece of it
    h += markAt(th, pd, pd, MH, C.ink, id);
    if (!(th.source && th.hooks.whole && b.w > b.h * 1.6)) h += block(pd + mw + 24, pd + (MH - nm.lines.length * nlh) / 2, nm.lines, nm.size, nlh, bf, 600, C.ink);   // a wide logo already holds the name
    if (line) { const F = th.source ? fillText(th, line, FX - 2 * pd, 330, { max: 116 }) : null, ln = F ? { size: F.size, lines: F.rows } : fitLines(fd, line, [64, 56, 48, 44, 40], FX - 2 * pd, 3, tr), lh = Math.round(ln.size * 1.08); h += block(pd, H - pd - ln.lines.length * lh, ln.lines, ln.size, lh, d, dw, C.ink, tr(ln.size)); }
    return { w: W, h: H, html: h };
  }
  if (kind === 'post') {   // 1080 x 1080: the Strip on the top 8 modules of 135 px, the name and line on Ink below
    const W = 1080, SHt = 720, pd = 72;
    let h = abs(0, 0, W, W, `background:${ink.field};`) + abs(0, 0, W, SHt, `background:${cl.field};`);
    // a narrow mark stands at the right with the line set large beside it; any other mark stands alone in the middle
    const slim = !!line && b.w < b.h * 0.5;
    if (slim) {
      const q = SHt - 2 * pd, mw = markW(th, q), ln = fitLines(fd, line, [148, 132, 116, 104, 92, 80, 68, 56], W - 3 * pd - mw, 4, tr), lh = Math.round(ln.size * 1);
      h += markAt(th, W - pd - mw, pd, q, cl.mark, `${id}s`) + block(pd, SHt - pd - ln.lines.length * lh, ln.lines, ln.size, lh, d, dw, cl.text, tr(ln.size));
      const nm = fitLines(fd, name, [104, 92, 80, 68, 56, 44], W - 2 * pd, 1, tr), nl = Math.round(nm.size * 1.05);
      return { w: W, h: W, html: h + block(pd, SHt + (W - SHt - nl) / 2, nm.lines, nm.size, nl, d, dw, ink.text, tr(nm.size)) };
    }
    if (th.source && line) {   // the mark at the top left, the line filling the foot of the post, the name on the strip
      const SH = 936, q = Math.min(230, (560 * b.h) / b.w), F = fillText(th, line, W - 2 * pd, SH - 3 * pd - q, { max: 230 }), nm = fitLines(fb, name, [44, 40, 36, 32], W - 2 * pd, 1), nl = Math.round(nm.size * 1.25);
      return { w: W, h: W, html: abs(0, 0, W, W, `background:${ink.field};`) + abs(0, 0, W, SH, `background:${cl.field};`) + markAt(th, pd, pd, q, cl.mark, `${id}s`) + block(pd, SH - pd + 10 - F.rows.length * F.line, F.rows, F.size, F.line, d, dw, cl.text, tr(F.size)) + block(pd, SH + (W - SH - nl) / 2, nm.lines, nm.size, nl, bf, 600, ink.text) };
    }
    { const q = Math.min(580, ((W - 2 * pd) * 0.86 * b.h) / b.w); h += markAt(th, (W - markW(th, q)) / 2, (SHt - q) / 2, q, cl.mark, `${id}s`); }
    const nm = fitLines(fb, name, [40, 36, 32], W - 2 * pd, 1), nlh = Math.round(nm.size * 1.25);
    h += block(pd, SHt + pd, nm.lines, nm.size, nlh, bf, 600, ink.text);
    if (line) { const ln = fitClause(fd, line, [68, 60, 52, 44], W - 2 * pd, 2, tr), lh = Math.round(ln.size * 1.08); h += block(pd, W - pd - ln.lines.length * lh, ln.lines, ln.size, lh, d, dw, ink.text, tr(ln.size)); }
    return { w: W, h: W, html: h };
  }
  const W = 400, s = 200 / Math.max(b.w, b.h), mh = b.h * s;   // profile: the whole mark at half the width, centred on the Field colour
  return { w: W, h: W, html: abs(0, 0, W, W, `background:${cl.field};`) + markAt(th, (W - b.w * s) / 2, (W - mh) / 2, mh, cl.mark, id) };
}

PAGES.social = page((P, g, ctx, th) => {
  const a4 = g.a4, G = GRID[k2(a4)], Ty = TYPE[k2(a4)], cl = fieldColours('accent'), bandH = a4 ? 3 * G.m : 2 * G.m, bl = a4 ? 20 : 22;
  const kk = a4 ? 0.38 : 0.47;   // one scale for the three images (1200 + 1080 + 400 wide)
  const link = socialArt(th, 'link', 'p17sl'), post = socialArt(th, 'post', 'p17sp', kk), prof = socialArt(th, 'profile', 'p17sr');
  let s = a4 ? rect(P, { x: 0, y: 0, w: G.w, h: bandH, bg: cl.field }) : '';
  const hc = a4 ? cl.text : C.ink, title = titleBlock(P, th, ctx.title, a4, G, a4 ? 1.35 * G.m : 97, a4 ? G.w - 2 * G.m : 360, hc);
  s += runHead(P, th, G, { part: partName(ctx), c: hc, c2: a4 ? cl.text : C.t2 }) + title.html;
  const lead = 'A link preview, a profile image and a square post.';
  const e = C.hair;
  if (!a4) {   // one scale for all three: the round profile beside the title, the link preview under it, the square post the height of both
    const base = 632, lw = link.w * kk, sw = post.w * kk, pw = prof.w * kk, lx = G.m, sx = G.w - G.m - sw, px = lx + lw - pw, ly = base - link.h * kk;
    s += artBox(P, lx, ly, lw, link, { edge: e }).html + artBox(P, sx, base - sw, sw, post, { edge: e }).html + artBox(P, px, base - sw, pw, prof, { edge: e, round: true }).html;
    s += cap(P, lx, base + 8, lw, 'Link preview', '1200 x 630 px', C.ink, C.t1) + cap(P, sx, base + 8, sw, 'Square post', '1080 x 1080 px', C.ink, C.t1) + cap(P, px - 116, base - sw + pw - 32, 104, 'Profile image', '400 x 400 px', C.ink, C.t1, 'right');
    s += T(P, { id: 'lead', x: G.m, y: 97 + title.h + 8, w: 260, size: Ty.body, line: bl, wt: 400, c: C.ink, h: lead });
  } else {
    const lw = link.w * kk, sw = post.w * kk, pw = prof.w * kk, r1 = bandH + 32, base1 = r1 + link.h * kk, r2 = base1 + 12 + 32 + 32, base2 = r2 + sw, px = G.w - G.m - pw;   // one scale; the post and the round profile stand on one bottom line
    s += artBox(P, G.m, r1, lw, link, { edge: e }).html + artBox(P, G.m, r2, sw, post, { edge: e }).html + artBox(P, px, base2 - pw, pw, prof, { edge: e, round: true }).html;
    s += cap(P, G.m, base1 + 12, lw, 'Link preview', '1200 x 630 px', C.ink, C.t1) + cap(P, G.m, base2 + 12, sw, 'Square post', '1080 x 1080 px', C.ink, C.t1) + cap(P, px, base2 + 12, pw, 'Profile image', '400 x 400 px', C.ink, C.t1);
    s += T(P, { id: 'lead-c', x: G.m, y: 1.35 * G.m + title.h + 16, w: G.w - 2 * G.m, size: Ty.body, line: bl, wt: 400, c: cl.text, h: lead });   // in the band, under the title
  }
  s += credit(P, ctx, G.m, footY(a4), C.t3) + folio(P, ctx, G, C.t3);
  return section(P, ctx, g, C.bone, C.ink, s);
}, 'bone');

// =========================================================== email
// The email header and signature in a window, and an A4 letter cover with the Strip across its foot (794 x 1123 units, the A4 page at 96 dpi).
function letterArt(th, id, tk) {   // tk: the page scale the letter is drawn at, so its 16 px cell becomes a label when the mark would be a speck
  const cl = fieldColours('accent'), W = 794, H = 1123, pd = 64, MH = markFit(th, 64, W - 2 * pd), mw = markW(th, MH), cw = W / 4, STH = 280, d = th.fonts.display, bf = th.fonts.body, mono = th.fonts.mono, dw = dispWt(th), tr = th.type.track;
  const fd = faceFor(th, 'display', dw), fb = faceFor(th, 'body', 600), contact = contactOf(th), hs = [16, 96, 360, 720];
  const nm = fitLines(fb, th.brand.name, [28, 26, 24, 22], W - 2 * pd - mw - 24, 2), nlh = Math.round(nm.size * 1.25);
  let h = abs(0, 0, W, H, `background:${C.bone};`) + markAt(th, pd, pd, MH, C.ink, id) + block(pd + mw + 24, pd + (MH - nm.lines.length * nlh) / 2, nm.lines, nm.size, nlh, bf, 600, C.ink);
  const dt = fitLines(fd, 'Document title', [72, 64, 56, 48], W - 2 * pd, 1, tr); h += block(pd, 300, dt.lines, dt.size, Math.round(dt.size * 1.08), d, dw, C.ink, tr(dt.size));
  const cTop = H - STH - 64 - contact.length * 32;
  if (th.brand.line) { const ln = fitLines(fd, th.brand.line, [36, 32, 28, 24], W - 2 * pd - 80, 3, tr), lh = Math.round(ln.size * 1.15); h += block(pd, cTop - 40 - ln.lines.length * lh, ln.lines, ln.size, lh, d, dw, C.ink, tr(ln.size)); }
  if (contact.length) h += block(pd, cTop, contact, 20, 32, mono, 400, C.ink);
  h += stripArt(th, 0, H - STH, cw, STH, hs, cl, `${id}s`, tk ? { tiny: { k: tk, min: 8 } } : {});
  return { w: W, h: H, html: h };
}
// the window: a band with the mark and name, a subject row, grey lines for a message nobody has written, then the signature (mark, name, line, the contact fields)
function emailWindow(P, th, x, y, w, h, two, lab, bod) {
  const cl = fieldColours('accent'), iw = w - 2, ih = h - 2, PX = 24, BAND_H = 64, fb = faceFor(th, 'body', 600), fl = faceFor(th, 'body', 400), contact = contactOf(th), MKH = markFit(th, 28, (iw - 2 * PX) * 0.6);
  const nm = clampLines(fb, th.brand.name, bod.size, iw - 2 * PX - markW(th, MKH) - 12, 1);
  let s = rect(P, { x: 0, y: 0, w: iw, h: BAND_H, bg: cl.field })
    + nc(markAt(th, PX, (BAND_H - MKH) / 2, MKH, cl.mark, 'p17ew')) + t(P, { id: 'text', x: PX + markW(th, MKH) + 12, y: (BAND_H - bod.line) / 2, w: iw - 2 * PX - markW(th, MKH) - 12, size: bod.size, line: bod.line, wt: 600, c: cl.text, html: rows(nm, bod.line), st: 'white-space:nowrap;' });
  const sy = BAND_H + 20;
  s += t(P, { id: 'subject', x: PX, y: sy, size: lab.size, line: lab.line, wt: 500, c: C.t1, h: 'Subject' }) + rect(P, { x: PX + 72, y: sy + 5, w: Math.min(iw - PX - 72 - PX, 260), h: 8, bg: C.sand })
    + rect(P, { x: PX, y: sy + lab.line + 12, w: iw - 2 * PX, h: 1, bg: C.hair, cls: 'hl' });
  const bodyTop = sy + lab.line + 12 + 1 + 20;
  const colW = two ? Math.floor((iw - 2 * PX) / 2) - 24 : iw - 2 * PX, lines = th.brand.line ? clampLines(fl, th.brand.line, lab.size, two ? colW + 40 : colW, 3) : [],  sn = clampLines(fb, th.brand.name, bod.size, colW, 2);
  const leftH = MKH + 10 + sn.length * bod.line + (lines.length ? 4 + lines.length * lab.line : 0), rightH = contact.length ? contact.length * (lab.line + 4) - 4 : 0, sigH = 1 + 16 + (two ? Math.max(leftH, rightH) : leftH + (rightH ? 12 + rightH : 0));
  const sigTop = ih - 20 - sigH, wd = [1, 0.94, 0.98, 0.55, 1, 0.9, 0.96, 0.4];
  for (let i = 0, yy = bodyTop; yy + 8 <= sigTop - 24; i++, yy += 20) s += rect(P, { x: PX, y: yy, w: Math.round((iw - 2 * PX) * wd[i % wd.length]), h: 8, bg: C.stone });
  s += rect(P, { x: PX, y: sigTop, w: iw - 2 * PX, h: 1, bg: C.hair, cls: 'hl' });
  let yy = sigTop + 1 + 16;
  s += nc(markAt(th, PX, yy, MKH, C.ink, 'p17es'));
  yy += MKH + 10;
  s += t(P, { id: 'text-b', x: PX, y: yy, w: colW, size: bod.size, line: bod.line, wt: 600, c: C.ink, html: rows(sn, bod.line), st: 'white-space:nowrap;' });
  yy += sn.length * bod.line + 4;
  if (lines.length) s += t(P, { id: 'text-c', x: PX, y: yy, w: colW, size: lab.size, line: lab.line, wt: 400, c: C.t1, html: rows(lines, lab.line), st: 'white-space:nowrap;' });
  let cy = two ? sigTop + 1 + 16 : yy + lines.length * lab.line + 12;
  const cx = two ? PX + colW + 48 : PX;
  contact.forEach((v) => { s += t(P, { id: 'text-d', f: 'm', x: cx, y: cy, w: iw - cx - PX, size: lab.size, line: lab.line, wt: 400, c: C.ink, h: v, st: 'white-space:nowrap;' }); cy += lab.line + 4; });
  return rect(P, { id: 'box', x, y, w, h, bg: C.bone, bd: C.hair, st: 'overflow:hidden;', html: s });
}

PAGES.email = page((P, g, ctx, th) => {
  const a4 = g.a4, G = GRID[k2(a4)], Ty = TYPE[k2(a4)], cl = fieldColours('ink'), lab = { size: 12, line: 16 }, bod = { size: Ty.body, line: a4 ? 20 : 22 };
  const lwA = 384, letter = letterArt(th, 'p17el', a4 ? lwA / 794 : 560 / 1123);
  let s = '';
  if (!a4) {   // 8 | 8: the Bone sheet with the window on the left, the Field with the letter on the right (rows 1 to 7 tall)
    s += rect(P, { x: 640, y: 0, w: 640, h: 720, bg: cl.field });
    s += runHead(P, th, G, { part: partName(ctx), c: C.ink, c2: C.t1 }) + titleBlock(P, th, ctx.title, a4, G, 97, 540, C.ink).html;
    s += emailWindow(P, th, G.m, 176, 480, 432, false, lab, bod) + t(P, { id: 'email-header-signature', x: G.m, y: 620, w: 480, size: 12, line: 16, wt: 500, c: C.ink, h: 'Email header and signature' });
    const lh = 560, lw = Math.round((lh * letter.w) / letter.h * 100) / 100, lx = Math.round(640 + (640 - lw) / 2);
    s += artBox(P, lx, 80, lw, letter).html + cap(P, lx, 652, 320, 'A4 letter cover', '210 x 297 mm', cl.text, cl.text);
    s += credit(P, ctx, G.m, footY(a4), C.t3) + folio(P, ctx, G, cl.text);
  } else {     // rows 0 to 5 on Bone (title and a short window), rows 6 to 13 a Field with the letter and its caption
    s += rect(P, { x: 0, y: 6 * G.m, w: G.w, h: G.h - 6 * G.m, bg: cl.field });
    s += runHead(P, th, G, { part: partName(ctx), c: C.ink, c2: C.t1 }) + titleBlock(P, th, ctx.title, a4, G, 1.35 * G.m, G.w - 2 * G.m, C.ink).html;
    s += emailWindow(P, th, G.m, 168, G.w - 2 * G.m, 268, true, lab, bod) + t(P, { id: 'email-header-signature-b', x: G.m, y: 444, w: 480, size: 12, line: 16, wt: 500, c: C.ink, h: 'Email header and signature' });
    const lw = lwA, lh = Math.round((lw * letter.h) / letter.w * 100) / 100, ly = 6 * G.m + 24, lx = Math.round((G.w - lw) / 2);   // the letter centred on the Ink, its contact lines at 9.7 px
    s += artBox(P, lx, ly, lw, letter).html + cap(P, G.m, ly + lh - 32, lx - 16 - G.m, 'A4 letter cover', '210 x 297 mm', cl.text, cl.text, 'right');   // caption on the letter's foot line, 16 px off its left edge
    s += credit(P, ctx, G.m, footY(a4), cl.text) + folio(P, ctx, G, cl.text);
  }
  return section(P, ctx, g, C.bone, C.ink, s);
}, 'bone');

// =========================================================== slides
// Four 16:9 slides (1280 x 720, the book's own page at 16:9) built from this book's cover and part opener, in miniature.
function slideArt(th, kind, id, k = 1) {   // k: the page scale this art is drawn at (w / 1280), so a 1 page px seam and a 6 px floor can be kept
  const W = 1280, H = 720, M = 80, cl = fieldColours('accent'), d = th.fonts.display, bf = th.fonts.body, mono = th.fonts.mono, dw = dispWt(th), tr = th.type.track;
  const fd = faceFor(th, 'display', dw), fb = faceFor(th, 'body', 600), fm = faceFor(th, 'mono', 400), contact = contactOf(th), sup = supportsOf(th), name = th.brand.name, line = th.brand.line || name;
  const nameAt = (c, x = M, w = 640) => { const f = fitLines(fb, name, [24, 22, 20], w, 1); return block(x, 32, f.lines, f.size, 32, bf, 600, c); };
  const head = (text, sizes, w, maxL, y, c, lhk = 0.98, bottom = false) => { const f = fitLines(fd, text, sizes, w, maxL, tr), lh = Math.round(f.size * lhk); return { f, lh, html: block(M, bottom ? y - f.lines.length * lh : y, f.lines, f.size, lh, d, dw, c, tr(f.size)) }; };
  const so = { seam: 1 / k, tiny: { k, min: 6 }, icon: true };
  // 1 page px hairlines on the two small cells' outer edges, in the mark colour as on the cover: from y 80 down to y 640, or to 24 above the text block where it spans the line
  const hairs = (xs, left, right, top) => xs.map((x) => abs(x - 0.5 / k, 80, 1 / k, (x >= left - 16 && x <= right + 16 ? top - 24 : 640) - 80, `background:${cl.mark};`)).join('');
  const textW = (lines, face, size, ls) => Math.max(0, ...lines.map((l) => measure(l, face, size, ls))) * padOf(face);
  // a customer's deck opens and closes on one large mark, whole, with the line set large beside it
  const mb = markModel(th).bbox, solo = lettered(th) && mb.w >= mb.h * 0.5, soloMark = (x, w) => { const h = Math.min(460, (w * mb.h) / mb.w); return markAt(th, x + (w - markW(th, h)) / 2, (H - h) / 2, h, cl.mark, `${id}s`); };
  if (kind === 'title' && solo) {
    const F = fillText(th, line, 540, 400, { max: 128 });
    return { w: W, h: H, html: abs(0, 0, W, H, `background:${cl.field};`) + soloMark(700, 500) + nameAt(cl.text) + block(M, 652 - F.rows.length * F.line, F.rows, F.size, F.line, d, dw, cl.text, tr(F.size)) };
  }
  if (kind === 'title') {   // the cover: the Strip fills the slide, the line sits over its two quiet cells, the name at the head
    const hd = th.source ? head(line, [64, 56, 52, 48, 44], 520, 2, 648, cl.text, 0.98, true) : head(line, [104, 88, 72, 60, 52], 640, 3, 648, cl.text, 0.95, true);   // under the two small cells' marks (they end by y 510) and clear of the 1,080 px cell at x 640
    return { w: W, h: H, html: stripArt(th, 0, 0, 320, 720, STRIP_H, cl, `${id}s`, so) + hairs([320, 640], M, M + textW(hd.f.lines, fd, hd.f.size, tr(hd.f.size)), 648 - hd.f.lines.length * hd.lh) + nameAt(cl.text) + hd.html };
  }
  if (kind === 'section' && lettered(th)) {   // the same sheet, with the mark whole in its field
    const h = Math.min(400, (420 * mb.h) / mb.w);
    return { w: W, h: H, html: abs(0, 0, 720, H, `background:${C.stone};`) + abs(720, 0, 560, H, `background:${cl.field};`) + markAt(th, 720 + (560 - markW(th, h)) / 2, (H - h) / 2, h, cl.mark, `${id}f`) + nameAt(C.ink) + head(sup[0] || name, [104, 88, 72, 60], 560, 2, 320, C.ink).html };
  }
  if (kind === 'section') {   // the part opener: a Stone sheet with the title from row 4, a Field of 7 x 9 modules to the right
    const sheet = C.stone;
    return { w: W, h: H, html: abs(0, 0, 720, H, `background:${sheet};`) + fieldArt(th, 720, 0, 560, H, 80, 2, cl, `${id}f`) + nameAt(C.ink) + head(sup[0] || name, [104, 88, 72, 60], 560, 2, 320, C.ink).html };
  }
  if (kind === 'content') {   // a heading, the brand's own colours by name, the name and the mark at the foot
    const text = th.source ? line : (sup[1] || sup[0] || line);
    const hd = head(text, [64, 56, 48, 44], 960, 2, M + 40, C.ink, 1.05);
    let h = abs(0, 0, W, H, `background:${C.bone};`) + hd.html;
    const every = th.allColours || [], chosen = every.filter((c) => !c.added), base = [th.pal?.ink?.hex, th.pal?.ground?.hex].map((h) => String(h).toUpperCase());   // the colours page's own list: a brand of one colour shows the text and page colours with it
    const picked = chosen.length > 1 ? chosen : every.filter((c) => !c.added || base.includes(String(c.hex).toUpperCase())), cs = (th.source && picked.length ? [...picked].sort((x, y) => (Number(y.share) || 0) - (Number(x.share) || 0)) : th.colours || []).slice(0, 5), by = M + 40 + hd.f.lines.length * hd.lh + 48, cw = (W - 2 * M - (cs.length - 1) * 16) / Math.max(cs.length, 1), sh = 552 - by - 44;
    cs.forEach((c, i) => { const n = fitLines(fb, c.name, [24, 22, 20, 18, 16], cw, 1); h += abs(M + i * (cw + 16), by, cw, sh, `box-sizing:border-box;background:${c.hex};border:2px solid ${contrast(c.hex, C.bone) < 1.3 ? C.hair : c.hex};`) + block(M + i * (cw + 16), by + sh + 10, n.lines, n.size, 32, bf, 600, C.ink); });
    return { w: W, h: H, html: h + abs(M, 600, W - 2 * M, 2, `background:${C.hair};`) + ((n) => block(M, 640 - 4, n.lines, n.size, 32, bf, 600, C.ink))(fitLines(fb, name, [24, 22, 20], 800, 1)) + markAt(th, W - M - markW(th, 40), 640 - 10, 40, C.ink, id) };
  }
  const hs = [...STRIP_H].reverse();   // the close: the cover reversed, the contact fields over the two quiet cells on the right
  let h = solo ? abs(0, 0, W, H, `background:${cl.field};`) + soloMark(M, 480) : stripArt(th, 0, 0, 320, 720, hs, cl, `${id}s`, so), tb;   // tb: the text block's right edge and top, for the hairlines
  if (contact.length) {
    const sz = [28, 24, 20].find((s) => Math.max(...contact.map((v) => measure(v, fm, s))) * padOf(fm) <= 520) || 20, lh = Math.round(sz * 1.5);
    h += block(680, 648 - contact.length * lh, contact, sz, lh, mono, 400, cl.text);
    tb = [680 + textW(contact, fm, sz, 0), 648 - contact.length * lh];
  } else {
    const hd = head(line, [60, 52, 44], 520, 2, 648, cl.text, 0.98, true);
    h += hd.html.replace(`left:${M}px`, 'left:680px');
    tb = [680 + textW(hd.f.lines, fd, hd.f.size, tr(hd.f.size)), 648 - hd.f.lines.length * hd.lh];
  }
  return { w: W, h: H, html: h + (solo ? '' : hairs([640, 960], 680, tb[0], tb[1])) + nameAt(cl.text, 680, 520) };
}

// the running head on the narrow Bone sheet: one row when name and part fit before the Ink Field, else the name (on two lines if it must) and the part under it
const headFits = (th, ctx, w) => { const fb = faceFor(th, 'body', 500), part = partName(ctx); return (measure(th.brand.name, fb, 12, 0) + (part ? 16 + measure(part, fb, 12, 0) : 0)) * padOf(fb) <= w; };
function slideHead(P, th, G, ctx, w) {
  const fb = faceFor(th, 'body', 500), part = partName(ctx);
  if (headFits(th, ctx, w)) return runHead(P, th, G, { part, c: C.ink, c2: C.t1 });
  const nm = clampLines(fb, th.brand.name, 12, w, 2);
  return T(P, { id: 'text', x: G.m, y: G.m / 2 - 8, w, size: 12, line: 16, wt: 500, c: C.ink, html: rows(nm, 16) + (part ? `<div style="color:${C.t1};font-weight:400;white-space:nowrap">${esc(part)}</div>` : '') });
}

PAGES.slides = page((P, g, ctx, th) => {
  const a4 = g.a4, G = GRID[k2(a4)], Ty = TYPE[k2(a4)], ink = fieldColours('ink'), bl = a4 ? 20 : 22;
  const items = [['title', 'Title', 'Opens the deck'], ['section', 'Opener', 'Starts each part'], ['content', 'Content', 'Shows one thing'], ['close', 'Close', 'Ends the deck']];
  const one = (q, x, y, w) => { const it = items.find((i) => i[0] === q), a = slideArt(th, q, `p17sd-${q}`, w / 1280), A = artBox(P, x, y, w, a); return { h: A.h, html: A.html + cap(P, x, y + A.h + 12, w, it[1], '', ink.text, ink.text) + t(P, { id: 'text-b', x, y: y + A.h + 28, w, size: 12, line: 16, wt: 400, c: ink.text, h: it[2] }) }; };
  const lead = 'Four slides at 16:9: one to open, one to start a part, one to show something, one to close.';
  let s = '';
  if (!a4) {   // 4 | 12: a Bone sheet at the left with the title, an Ink Field at the right with the four slides in two rows
    const sm = headFits(th, ctx, 4 * G.m - G.m - 16) ? 4 : 5, sx = sm * G.m;   // the Bone sheet is 4 modules, 5 when the brand's name and part would not hold one running-head row in 4
    s += rect(P, { x: sx, y: 0, w: G.w - sx, h: G.h, bg: ink.field });
    s += slideHead(P, th, G, ctx, sx - G.m - 16) + titleBlock(P, th, ctx.title, a4, G, 97, sx - G.m - 40, C.ink).html;
    s += T(P, { id: 'lead', x: G.m, y: 168, w: sx - G.m - 40, size: Ty.body, line: bl, wt: 400, c: C.t1, h: lead });
    const W = 640, x0 = sx + (G.w - sx - W) / 2, big = one('title', x0, 80, W), sw = (W - 48) / 3, ry = 80 + big.h + 76;   // the Title slide carries the page, the other three in a row under it
    s += big.html + ['section', 'content', 'close'].map((q, i) => one(q, x0 + i * (sw + 24), ry, sw).html).join('');
    s += credit(P, ctx, G.m, footY(a4), C.t3) + folio(P, ctx, G, C.darkMuted);
  } else {     // rows 0 to 3 on Bone, rows 4 to 13 an Ink Field: the title slide across, the other three under it
    const top = 3 * G.m;
    s += rect(P, { x: 0, y: top, w: G.w, h: G.h - top, bg: ink.field });
    s += runHead(P, th, G, { part: partName(ctx), c: C.ink, c2: C.t1 }) + titleBlock(P, th, ctx.title, a4, G, 1.35 * G.m, G.w - 2 * G.m, C.ink).html;
    s += T(P, { id: 'lead-b', x: G.m, y: 1.35 * G.m + 38 + 16, w: 520, size: Ty.body, line: bl, wt: 400, c: C.t1, h: lead });
    const inner = G.w - 2 * G.m, big = one('title', G.m, top + 88, inner), sw = Math.floor((inner - 48) / 3), ry = top + 88 + big.h + 104;   // the module the sheet gave up is air above and between the slides
    s += big.html + ['section', 'content', 'close'].map((q, i) => one(q, G.m + i * (sw + 24), ry, sw).html).join('');
    s += credit(P, ctx, G.m, footY(a4), C.darkMuted) + folio(P, ctx, G, C.darkMuted);
  }
  return section(P, ctx, g, C.bone, C.ink, s);
}, 'bone');

// =========================================================== co-brand
// The brand's mark beside an empty box labelled "Partner mark": equal height, 4x between them (x is an eighth of the mark's height), a hairline in the middle; then one do and one do not.
const SAMPLE_AR = 324 / 200;
const markOf = (P, th, h, fg, id) => (!th.source ? { html: th.hooks.mark(h, fg, fg, id), w: Math.round(h * SAMPLE_AR * 100) / 100, h }
  : layout(P, th.logo && th.logo.type === 'lockup' ? 'lockup' : 'symbol', { h, fg, ac: fg, id }));
const isMonogram = (th) => !!th.source && !(th.logo && (th.logo.type === 'symbol' || th.logo.type === 'lockup'));
function lockup(P, th, x, y, h, id, boxH = h) {   // the lockup with its top left at (x, y): mark, 4x, hairline in the middle of the gap, 4x, partner box (centred vertically on the row)
  const m = markOf(P, th, h, C.ink, id), gap = h / 4, bw = Math.max(Math.round(h * 1.7), 96), rowH = Math.max(h, boxH), cy = y + rowH / 2, rx = x + m.w + gap, bx = rx + gap;
  const html = nc(rect(P, { id: 'mark', x, y: cy - h / 2, w: m.w, h, st: 'display:flex;align-items:center;line-height:0;', html: m.html }))
    + rect(P, { x: Math.round(x + m.w + gap - 0.5), y: cy - h / 2, w: 1, h, bg: C.edge, cls: 'hl' })
    + rect(P, { x: bx, y: cy - boxH / 2, w: bw, h: boxH, st: `border:1.5px dashed ${C.edge};box-sizing:border-box;` })
    + t(P, { id: 'partner-mark', x: bx, y: cy - 8, w: bw, size: 12, line: 16, wt: 500, c: C.t1, ta: 'center', h: 'Partner mark' });
  return { html, w: bx + bw - x, m, gap, rx, bx, bw, rowH, cy };
}
// a thin dimension line, vertical (v) or horizontal, with a short tick at each end
const dim = (P, v, x, y, len) => (v
  ? rect(P, { x, y, w: 1, h: len, bg: C.t3 }) + rect(P, { x: x - 4, y, w: 9, h: 1, bg: C.t3 }) + rect(P, { x: x - 4, y: y + len - 1, w: 9, h: 1, bg: C.t3 })
  : rect(P, { x, y, w: len, h: 1, bg: C.t3 }) + rect(P, { x, y: y - 4, w: 1, h: 9, bg: C.t3 }) + rect(P, { x: x + len - 1, y: y - 4, w: 1, h: 9, bg: C.t3 }));

PAGES['co-brand'] = page((P, g, ctx, th) => {
  const a4 = g.a4, G = GRID[k2(a4)], Ty = TYPE[k2(a4)], bl = a4 ? 20 : 22, own = !!th.source;
  const rules = [['Equal height', 'Set both marks at the same height, h.'], ['Space between', 'Leave 4x between the marks, 2x each side of the line. x is one eighth of the mark’s height.'], ['Separator', 'A hairline, as tall as the marks, sits in the middle.']];
  const rulesHtml = `<div style="color:${C.ink};text-wrap:pretty;display:flex;flex-direction:column;gap:16px">${rules.map(([q, v]) =>
    `<div><div style="font-size:12px;line-height:16px;font-weight:600">${esc(q)}</div><div style="font-size:${Ty.body}px;line-height:${bl}px;font-weight:400;margin-top:4px;color:${C.t1}">${esc(v)}</div></div>`).join('')}</div>`;
  const stoneTop = a4 ? 8 * G.m : 6 * G.m;
  let s = rect(P, { x: 0, y: stoneTop, w: G.w, h: G.h - stoneTop, bg: C.stone });
  s += runHead(P, th, G, { part: partName(ctx), c: C.ink, c2: C.t1 }) + titleBlock(P, th, ctx.title, a4, G, a4 ? 1.35 * G.m : 97, G.w - 2 * G.m, C.ink).html;
  // the lockup large, with its dimension marks: h at each side, 4x under the gap
  const hh = 96, ly = a4 ? 218 : 224, lx = a4 ? G.m + 40 : 160, L = lockup(P, th, lx, ly, hh, 'p17cb'), by = ly + hh + 22;
  s += L.html + dim(P, true, lx - 22, ly, hh) + dim(P, true, lx + L.w + 22, ly, hh)
    + t(P, { fixed: true, x: lx - 22 - 24, y: ly + (hh - 16) / 2, w: 16, size: 12, line: 16, wt: 400, c: C.t1, ta: 'right', h: 'h' }) + t(P, { fixed: true, x: lx + L.w + 22 + 10, y: ly + (hh - 16) / 2, w: 16, size: 12, line: 16, wt: 400, c: C.t1, h: 'h' })
    + dim(P, false, lx + L.m.w, by, 2 * L.gap) + t(P, { fixed: true, f: 'm', x: lx + L.m.w, y: by + 10, w: 2 * L.gap, size: 12, line: 16, wt: 400, c: C.t1, ta: 'center', h: '4x' });
  if (isMonogram(th)) s += t(P, { id: 'monogram', x: lx, y: ly + hh + 10, w: L.m.w, size: 12, line: 16, wt: 400, c: C.t1, h: 'Monogram' });
  const rx = a4 ? G.m : 720, ry = a4 ? by + 16 + 16 + 40 : 224;
  s += t(P, { id: 'text', x: rx, y: ry, w: a4 ? G.w - 2 * G.m : 480, size: Ty.body, line: bl, html: rulesHtml });
  // a do and a do not on the Stone Field: the same lockup on Bone; the wrong one has a partner box taller than the mark, measured with the page's own h bracket and tagged Do not
  const tile = (x, y, w, h, wrong, id, text) => {
    const probeAt = (hs) => lockup(P, th, 0, 0, hs, id, Math.round(hs * 1.6));
    let h0 = a4 ? 56 : 48; while (probeAt(h0).w > w - 152 && h0 > 24) h0 -= 4;   // both tiles use one size, with room for the h brackets either side
    const bh = wrong ? Math.round(h0 * 1.6) : h0, pr = probeAt(h0), px = Math.round(x + (w - pr.w) / 2), py = Math.round(y + (h - pr.rowH) / 2);
    const L = lockup(P, th, px, py, h0, id, bh);
    let o = rect(P, { x, y, w, h, bg: C.bone }) + L.html;
    if (wrong) {   // h on the brand's mark, 1.6h on the partner box
      const lx2 = px - 16, rx2 = L.bx + L.bw + 16, cy = L.cy;
      o += dim(P, true, lx2, cy - h0 / 2, h0) + t(P, { fixed: true, x: lx2 - 24, y: cy - 8, w: 16, size: 12, line: 16, wt: 400, c: C.t1, ta: 'right', h: 'h' })
        + dim(P, true, rx2, cy - bh / 2, bh) + t(P, { fixed: true, f: 'm', x: rx2 + 10, y: cy - 8, w: 44, size: 12, line: 16, wt: 400, c: C.t1, h: '1.6h', st: 'white-space:nowrap;' })
        + t(P, { id: 'do-not', x: x + 16, y: y + 12, w: 80, size: 12, line: 16, wt: 600, c: C.ink, h: 'Do not' });
    }
    return o + t(P, { id: 'text-b', x, y: y + h + 12, w, size: 12, line: 16, wt: 400, c: C.ink, html: wrong ? `<span style="font-weight:600">Do not</span> ${esc(text)}` : `<span style="font-weight:600">Do</span> ${esc(text)}` });
  };
  const doT = 'keep both marks at one height.', dontT = 'set one mark taller than the other.';
  if (!a4) {
    const tw = 540; s += tile(G.m, 496, tw, 112, false, 'p17cd', doT) + tile(G.w - G.m - tw, 496, tw, 112, true, 'p17cn', dontT);
  } else {
    const tw = G.w - 2 * G.m, ty = stoneTop + 40; s += tile(G.m, ty, tw, 140, false, 'p17cd', doT) + tile(G.m, ty + 140 + 12 + 16 + 32, tw, 140, true, 'p17cn', dontT);
  }
  s += credit(P, ctx, G.m, footY(a4), C.t3) + folio(P, ctx, G, C.t3);
  return section(P, ctx, g, C.bone, C.ink, s);
}, 'bone');

// helpers the bold pages (bold.js) reuse
export { markAt, markW, markOf, fitLines, block, abs, clampLines, contactOf, titleBlock, rows, k2, footY, partName, padOf };
