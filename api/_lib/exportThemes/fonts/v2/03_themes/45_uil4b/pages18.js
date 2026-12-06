// Full Scale batch FS-F (RESTYLE_PLAN.md, ART_DIRECTION.md section 7 rows 2 and 25): about (which absorbs contents) and files, on the 80 px module grid of pages12.js.
// about: 12 | 4 at 16:9 (an Accent Field on the right, 4 modules wide, full height); on A4 the same Field is a 4-module column on the right. The sheet leads with the description and the audience;
// the Field carries the book's parts with their page numbers at 44 (36 on A4), read from ctx.sections and ctx.list at render time so they are always true.
// files: the sheet holds the real export manifest as a list of names (no sizes); a 4-module Ink Field with the mark and its locator sits beside it (right at 16:9, across the top on A4).
// Everything is the brand's own data (th.brand, th.fonts, the export manifest); nothing is invented. pages.js spreads PAGES after pages12.js. Helpers pages12.js does not export are copied here.
import { t, rect, esc, page, C } from './tokens.js';
import { faceFor, measure, wrap } from '../../08_v2_book/lib/brand/fit.js';
import { GRID, TYPE, ORDER, BAND, T, runHead, folio, credit, crop, coverage, fieldColours, markModel, dispWt, pad2, section, field } from './pages12.js';
import { exportManifest } from './pages9.js';

export const PAGES = {};
const k2 = (a4) => (a4 ? 'a4' : 'wide');
const partName = (ctx) => (ctx.sections || []).find((s) => s.n === ctx.secN)?.name || '';
const padOf = (f) => (f.approx ? 1.15 : 1);   // a face with no readable file is only estimated, so text is padded by 15%
const footY = (a4) => (a4 ? 1123 - 90.8 / 2 : 720 - 40) - 8;
const lsOf = (th, z, sample) => (th.source ? th.type.track(z) : sample);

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
// a title at 44 (36 on A4): one line when it fits, else it steps down once, else it wraps on two. Returns { html, h }
function titleBlock(P, th, text, a4, x, top, w, colour) {
  const face = faceFor(th, 'display', dispWt(th)), base = a4 ? 36 : 44, lsAt = (z) => lsOf(th, z, -0.03);
  let size = base, n = wrap(text, face, size, w / padOf(face), lsAt(size)).length;
  for (const z of a4 ? [32] : [40, 36]) if (n > 1) { size = z; n = wrap(text, face, size, w / padOf(face), lsAt(size)).length; }
  if (n > 1) { size = base; n = Math.min(2, n); }
  const tl = Math.round(size * 1.05);
  return { html: t(P, { f: 'd', x, y: top, w, size, line: tl, wt: dispWt(th), ls: lsAt(size), c: colour, h: text, st: n === 1 ? 'white-space:nowrap;' : '' }), h: n * tl, size };
}

// ================================================================ about
// the parts: the sections that open with a part opener (a book with none lists every section), each with the page number of its first page
const partsOf = (ctx) => {
  const secs = ctx.sections || [], withOpener = secs.filter((s) => s.ids.some((id) => id.startsWith('open-')));
  return (withOpener.length ? withOpener : secs).map((s) => ({ name: s.name, n: (ctx.list || []).indexOf(s.ids[0]) + 1 })).filter((p) => p.n > 0);
};

PAGES.about = page((P, g, ctx, th) => {
  const a4 = g.a4, G = GRID[k2(a4)], Ty = TYPE[k2(a4)], cl = fieldColours('accent'), B = th.brand;
  const fw = 4 * G.m, fx = G.w - fw, face = faceFor(th, 'display', dispWt(th)), bodyFace = faceFor(th, 'body', 400);
  let s = rect(P, { x: fx, y: 0, w: fw, h: G.h, bg: cl.field });

  // ---- the Field: the parts and where they start, set as ruled blocks from row 1 to row 7 (row 11 on A4); the blocks share the slack equally
  const parts = partsOf(ctx), ix = fx + 20, iw = fw - 40, y0 = G.m, y1 = a4 ? 12 * G.m : 8 * G.m;
  const plan = (z) => {
    const lh = Math.round(z * 1.05), items = parts.map((p) => { const ln = clampLines(face, p.name, z, iw, 2, lsOf(th, z, -0.03)); return { ...p, ln, h: 12 + lh * (1 + ln.length) + 8 }; });
    return { z, lh, items, sum: items.reduce((a, b) => a + b.h, 0), wide: items.some((it) => it.ln.some((l) => measure(l, face, z, lsOf(th, z, -0.03)) * padOf(face) > iw)) };
  };
  const base = Ty.disp === 104 ? 44 : 36;
  let pl = plan(base);
  if (pl.sum > y1 - y0 - 24 || pl.wide) pl = plan(a4 ? 32 : 36);
  const extra = Math.max(0, (y1 - y0 - pl.sum) / Math.max(parts.length, 1));
  s += t(P, { x: ix, y: G.m / 2 - 8, size: 12, line: 16, wt: 500, c: cl.text, h: 'Parts and where they start' });
  let y = y0;
  pl.items.forEach((it) => {
    s += rect(P, { x: ix, y: Math.round(y), w: iw, h: 1, bg: cl.text, cls: 'hl' });
    s += t(P, { f: 'd', x: ix, y: Math.round(y + 12), size: pl.z, line: pl.lh, wt: 400, ls: lsOf(th, pl.z, -0.03), c: cl.text, h: pad2(it.n, ctx.total) });   // page numbers are headings here, so Geist, not mono
    s += T(P, { f: 'd', x: ix, y: Math.round(y + 12 + pl.lh), w: iw, size: pl.z, line: pl.lh, wt: dispWt(th), ls: lsOf(th, pl.z, -0.03), c: cl.text, html: it.ln.map(esc).join('<br>'), st: 'white-space:nowrap;' });
    y += it.h + extra;
  });

  // ---- the sheet: title, then the description and the audience as the lead, each under a hairline with its label
  const sx = G.m, sw = fx - sx - (a4 ? 40 : 80), lead = Ty.lead, lh = Math.round(lead * 1.35);
  s += runHead(P, th, G, { part: partName(ctx), c: C.ink, c2: C.t1 });
  const tb = titleBlock(P, th, ctx.title, a4, sx, a4 ? Math.round(1.35 * G.m) : 97, sw, C.ink);
  s += tb.html;
  const row = (y, label, text, big) => {
    const lx = a4 ? sx : sx + 240, lw = a4 ? sw : sw - 240, ty = a4 ? y + 16 + 16 + 8 : y + 16;
    let size = lead, lhh = lh, ln, fam = 'b', wt = 400, ls = 0;
    if (big) {   // the description is the page's statement: the display face at the largest of the page's own sizes that holds it in the space
      fam = 'd'; wt = dispWt(th);
      const maxH = a4 ? 340 : 290;
      for (const z of [...new Set([pl.z, tb.size, lead])].sort((p, q) => q - p)) {   // only sizes the page already uses
        size = z; lhh = Math.round(z * 1.15); ls = lsOf(th, z, -0.03);
        ln = wrap(text, face, z, lw / padOf(face), ls);
        if (ln.length * lhh <= maxH) break;
      }
      if (ln.length * lhh > maxH) ln = clampLines(face, text, size, lw, Math.floor(maxH / lhh), ls);
    } else ln = wrap(text, bodyFace, lead, lw / padOf(bodyFace), 0);
    const html = rect(P, { x: sx, y, w: sw, h: 1, bg: C.hair, cls: 'hl' })
      + t(P, { x: sx, y: a4 ? y + 16 : y + 16 + 5, w: 200, size: 12, line: 16, wt: 500, c: C.t1, h: label })
      + t(P, { f: fam, x: lx, y: ty, w: lw, size, line: lhh, wt, ls, c: C.ink, html: ln.map(esc).join('<br>'), st: 'white-space:nowrap;' });
    return { html, bottom: ty + ln.length * lhh };
  };
  const blocks = [[B.description, 'What we do'], [B.audience, 'Who it is for']].filter(([v]) => String(v || '').trim());
  let at = a4 ? Math.round(3 * G.m) : 240;
  blocks.forEach(([text, label], i) => {
    const r = row(at, label, String(text).trim(), i === 0);
    s += r.html;
    at = Math.max(a4 ? (i === 0 ? 7 * G.m : at) : 480, r.bottom + (a4 ? 56 : 48));
    if (a4) at = Math.round(at);
  });
  s += credit(P, ctx, G.m, footY(a4), C.t2) + folio(P, ctx, G, cl.text);
  return section(P, ctx, g, C.bone, C.ink, s);
}, 'bone');

// ================================================================ files
// the Field's crop for a rectangle: x = 2 modules first (the openers' size), then 1 and 3; the first anchor that inks 35 to 65% of the field, else the nearest to it
const dist = (v) => (v < BAND[0] ? BAND[0] - v : v > BAND[1] ? v - BAND[1] : 0);
const CROPS = new WeakMap();
function bestCrop(th, m, F) {
  const memo = CROPS.get(th) || {}, key = `${m}/${F.w}x${F.h}`; CROPS.set(th, memo);
  if (memo[key]) return memo[key];
  const M = markModel(th); let best, bd = Infinity;
  outer: for (const nx of [2, 1, 3]) for (let i = 0; i < ORDER.length; i++) {
    const c = crop(M, { m }, F, i, nx), d = dist(coverage(M, c, F));
    if (d < bd) { best = { ...c, nx }; bd = d; }
    if (d === 0) break outer;
  }
  return (memo[key] = best);
}
// a literal name broken after a hyphen, comma or slash when it is wider than the column, and inside a chunk only when a chunk alone is too wide
function breakName(s, face, size, w) {
  const k = padOf(face), fits = (x) => measure(x, face, size, 0) * k <= w;
  if (fits(s)) return [s];
  const out = []; let cur = '';
  for (const chunk of s.split(/(?<=[-,/])/)) {
    if (fits(cur + chunk)) { cur += chunk; continue; }
    if (cur) { out.push(cur); cur = ''; }
    let piece = chunk;
    while (!fits(piece)) { let n = piece.length - 1; while (n > 1 && !fits(piece.slice(0, n))) n--; out.push(piece.slice(0, n)); piece = piece.slice(n); }
    cur = piece;
  }
  if (cur) out.push(cur);
  return out;
}

PAGES.files = page((P, g, ctx, th) => {
  const a4 = g.a4, G = GRID[k2(a4)], Ty = TYPE[k2(a4)], cl = fieldColours('ink'), man = exportManifest(th, !!ctx.free);
  const mono = faceFor(th, 'mono', 400), nameZ = a4 ? 12 : Ty.body, nameLH = a4 ? 18 : 20, noteZ = 12;
  const F = a4 ? { x: 0, y: 0, w: G.w, h: 4 * G.m } : { x: G.w - 4 * G.m, y: 0, w: 4 * G.m, h: G.h };
  const f = field(P, th, { ...F, kind: 'ink', a: bestCrop(th, G.m, F), id: 'p18f', m: G.m, nx: bestCrop(th, G.m, F).nx });
  let s = f.html;
  if (a4) s += rect(P, { x: 0, y: 0, w: G.w, h: G.m, bg: cl.field });   // a plate under the running head, so the mark never runs behind its text
  s += runHead(P, th, G, { part: partName(ctx), c: a4 ? cl.text : C.ink, c2: a4 ? cl.text : C.t1 });

  // sheet: the title, then the list in two columns
  const sx = G.m, sw = (a4 ? G.w : F.x) - sx - (a4 ? G.m : 80), titleTop = a4 ? Math.round(4 * G.m + 36) : 97;
  const tb = titleBlock(P, th, ctx.title, a4, sx, titleTop, sw, C.ink);
  s += tb.html;
  const listTop = a4 ? Math.round(titleTop + tb.h + 56) : 200, listEnd = a4 ? 12.5 * G.m : 648, gap = a4 ? 32 : 40, colW = (sw - gap) / 2;
  const groups = [{ dir: man.zip, note: 'Every file below, in one download', files: [] }, ...man.groups];
  const fmt = (gr) => ({ ...gr, dl: breakName(gr.dir, mono, nameZ, colW), fl: gr.files.map((fi) => breakName(fi.name, mono, nameZ, colW)) });
  const gs = groups.map(fmt);
  const noteW = (gr) => measure(gr.note, faceFor(th, 'body', 500), noteZ, 0) * padOf(faceFor(th, 'body', 500));
  const fitsInline = (gr) => gr.dl.length === 1 && measure(gr.dl[0], mono, nameZ, 0) * padOf(mono) + 16 + noteW(gr) <= colW;
  const allInline = gs.slice(1).every(fitsInline), inline = (gr) => gr !== gs[0] && allInline;   // the note sits beside the folder name only when it does in every group, so the heads match
  const GAPG = 20;   // air between the last name of a group and the next group's rule
  const headH = (gr) => 12 + gr.dl.length * nameLH + (inline(gr) ? 0 : 4 + 16) + 8;
  const heightOf = (col, pitch) => col.reduce((a, gr) => a + headH(gr) + gr.fl.reduce((b, l) => b + (l.length - 1) * nameLH + pitch, 0) + GAPG, 0) - GAPG;
  // the contiguous split into two columns that keeps the taller one shortest, at the largest row pitch that fits
  let pitch = 22, pick = null;
  for (const p of [32, 30, 28, 26, 24, 22]) {
    let best = null;
    for (let c = 1; c < gs.length; c++) { const A = gs.slice(0, c), Bc = gs.slice(c), h = Math.max(heightOf(A, p), heightOf(Bc, p)); if (!best || h < best.h) best = { h, A, B: Bc }; }
    if (best && best.h <= listEnd - listTop) { pitch = p; pick = best; break; }
    if (p === 22) { pitch = p; pick = best; }
  }
  [pick.A, pick.B].forEach((col, ci) => {
    const x0 = sx + ci * (colW + gap); let y = listTop;
    col.forEach((gr) => {
      s += rect(P, { x: x0, y: Math.round(y), w: colW, h: 1, bg: C.hair, cls: 'hl' });
      s += t(P, { f: 'm', x: x0, y: Math.round(y + 12), w: colW, size: nameZ, line: nameLH, wt: 400, c: C.ink, html: gr.dl.map(esc).join('<br>'), st: 'white-space:nowrap;' });
      const dirW = measure(gr.dl[gr.dl.length - 1], mono, nameZ, 0) * padOf(mono);
      s += inline(gr)
        ? t(P, { x: x0 + dirW + 16, y: Math.round(y + 12 + (nameLH - 16) / 2), w: colW - dirW - 16, size: noteZ, line: 16, wt: 400, c: C.t1, h: gr.note, st: 'white-space:nowrap;' })
        : t(P, { x: x0, y: Math.round(y + 12 + gr.dl.length * nameLH + 4), w: colW, size: noteZ, line: 16, wt: 400, c: C.t1, h: gr.note });
      y += headH(gr);
      gr.files.forEach((fi, i) => {
        s += t(P, { f: 'm', x: x0, y: Math.round(y + (pitch - nameLH) / 2), w: colW, size: nameZ, line: nameLH, wt: 400, c: C.ink, html: gr.fl[i].map(esc).join('<br>'), st: 'white-space:nowrap;' });
        y += (gr.fl[i].length - 1) * nameLH + pitch;
      });
      y += GAPG;
    });
  });
  s += credit(P, ctx, G.m, footY(a4), C.t2) + folio(P, ctx, G, C.t2, a4 ? undefined : F.x - 80);   // 16:9: the folio sits at the sheet's right edge, clear of the locator on the Field
  return section(P, ctx, g, C.bone, C.ink, s);
}, 'bone');
