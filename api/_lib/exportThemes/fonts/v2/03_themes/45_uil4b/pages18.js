// about (which absorbs contents) and files, on the 80 px module grid of pages12.js.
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
// the lines of a text at width w; when the last line holds one word the text is re-wrapped 24 px narrower, again and again down to 0.7 w, and the first width that ends on two or more words is kept
function wrapNoWidow(text, face, size, w, ls = 0) {
  const k = padOf(face), at = (x) => wrap(text, face, size, x / k, ls), lone = (l) => l.length > 1 && l[l.length - 1].trim().split(/\s+/).length < 2;
  const first = at(w);
  if (!lone(first)) return first;
  for (let x = w - 24; x >= 0.7 * w; x -= 24) { const l = at(x); if (!lone(l)) return l; }
  return first;
}
// a title at 44 (36 on A4): one line when it fits, else it steps down once, else it wraps on two. Returns { html, h }
function titleBlock(P, th, text, a4, x, top, w, colour) {
  const face = faceFor(th, 'display', dispWt(th)), base = a4 ? 36 : 44, lsAt = (z) => lsOf(th, z, -0.03);
  let size = base, n = wrap(text, face, size, w / padOf(face), lsAt(size)).length;
  for (const z of a4 ? [32] : [40, 36]) if (n > 1) { size = z; n = wrap(text, face, size, w / padOf(face), lsAt(size)).length; }
  if (n > 1) { size = base; n = Math.min(2, n); }
  const tl = Math.round(size * 1.05);
  return { html: t(P, { id: 'text', f: 'd', x, y: top, w, size, line: tl, wt: dispWt(th), ls: lsAt(size), c: colour, h: text, st: n === 1 ? 'white-space:nowrap;' : '' }), h: n * tl, size };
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
  let s = a4 ? rect(P, { x: 0, y: 7 * G.m, w: G.w, h: G.h - 7 * G.m, bg: cl.field }) : rect(P, { x: fx, y: 0, w: fw, h: G.h, bg: cl.field });   // 16:9: a column on the right; A4: a band across rows 7 to 13

  // ---- the Field: the parts and where they start, set as ruled blocks from row 1 to row 7 (16:9); on A4 a grid in the band
  const parts = partsOf(ctx), ix = fx + 20, iw = fw - 40, y0 = G.m, y1 = 8 * G.m;
  // names are wrapped at the unpadded width (a face with only an estimate would otherwise be broken early by the 15% pad)
  const plan = (z) => {
    const lh = Math.round(z * 1.05), items = parts.map((p) => { const ln = clampLines(face, p.name, z, iw * (face.approx ? 1.25 : 1), 2, lsOf(th, z, -0.03)); return { ...p, ln, h: 12 + lh * (1 + ln.length) + 8 }; });
    return { z, lh, items, sum: items.reduce((a, b) => a + b.h, 0), wraps: items.some((it) => it.ln.length > 1) };
  };
  if (!a4) {
    let pl = plan(44);
    if (pl.sum > y1 - y0 - 24 || pl.wraps) pl = plan(36);   // one step down (the A4 title size), so no part name breaks over two lines
    const extra = Math.max(0, (y1 - y0 - pl.sum) / Math.max(parts.length, 1));
    s += t(P, { id: 'parts-where-they', x: ix, y: G.m / 2 - 8, size: 12, line: 16, wt: 500, c: cl.text, h: 'Parts and where they start' });
    let y = y0;
    pl.items.forEach((it) => {
      s += rect(P, { x: ix, y: Math.round(y), w: iw, h: 1, bg: cl.text, cls: 'hl' });
      s += t(P, { fixed: true, f: 'd', x: ix, y: Math.round(y + 12), size: pl.z, line: pl.lh, wt: 400, ls: lsOf(th, pl.z, -0.03), c: cl.text, h: pad2(it.n, ctx.total) });   // page numbers are headings here, so Geist, not mono
      s += T(P, { id: 'text', f: 'd', x: ix, y: Math.round(y + 12 + pl.lh), w: iw, size: pl.z, line: pl.lh, wt: dispWt(th), ls: lsOf(th, pl.z, -0.03), c: cl.text, html: it.ln.map(esc).join('<br>'), st: 'white-space:nowrap;' });
      y += it.h + extra;
    });
  } else {
    // A4: a list of rows, one module tall each with a hairline on top: the page number in the first column, the name in the sheet's second column (x = 3 modules, as the labels above)
    // up to 5 parts fit between row 8 and the foot row; more: 4 columns of 2 modules, two rows (Lead for the names)
    const four = parts.length > 5;
    s += t(P, { id: 'parts-where-they-b', x: G.m, y: 7 * G.m + 20, size: 12, line: 16, wt: 500, c: cl.text, h: 'Parts and where they start' });
    if (!four) {
      const nz = 36, nl = 38, nx = 3 * G.m, nw = G.w - G.m - nx, r1 = (v) => Math.round(v * 10) / 10;
      parts.forEach((p, i) => {
        const y = r1((8 + i) * G.m), ty = r1(y + (G.m - nl) / 2);
        s += rect(P, { x: G.m, y, w: G.w - 2 * G.m, h: 1, bg: cl.text, cls: 'hl' });
        s += t(P, { fixed: true, f: 'd', x: G.m, y: ty, size: nz, line: nl, wt: 400, ls: lsOf(th, nz, -0.03), c: cl.text, h: pad2(p.n, ctx.total) });
        s += T(P, { id: 'text-b', f: 'd', x: nx, y: ty, w: nw, size: nz, line: nl, wt: dispWt(th), ls: lsOf(th, nz, -0.03), c: cl.text, h: p.name, st: 'white-space:nowrap;' });
      });
      s += rect(P, { x: G.m, y: r1((8 + parts.length) * G.m), w: G.w - 2 * G.m, h: 1, bg: cl.text, cls: 'hl' });
    } else {
      const cw = 2 * G.m, gap = 16, nz = 18, nl = 24;
      parts.slice(0, 8).forEach((p, i) => {
        const x = Math.round((G.m + (i % 4) * cw) * 10) / 10, y = Math.round((8 + 3 * Math.floor(i / 4)) * G.m * 10) / 10, w = cw - gap;
        const ln = clampLines(face, p.name, nz, w, 2, lsOf(th, nz, -0.03));
        s += rect(P, { x, y, w, h: 1, bg: cl.text, cls: 'hl' });
        s += t(P, { fixed: true, f: 'd', x, y: y + 12, size: 36, line: 38, wt: 400, ls: lsOf(th, 36, -0.03), c: cl.text, h: pad2(p.n, ctx.total) });
        s += T(P, { id: 'text-c', f: 'd', x, y: y + 12 + 38, w, size: nz, line: nl, wt: dispWt(th), ls: lsOf(th, nz, -0.03), c: cl.text, html: ln.map(esc).join('<br>'), st: 'white-space:nowrap;' });
      });
    }
  }

  // ---- the sheet: title, then the description and the audience as the lead, each under a hairline with its label
  const sx = G.m, sw = a4 ? G.w - 2 * G.m : fx - sx - 80, lead = Ty.lead, lh = Math.round(lead * 1.35);
  s += runHead(P, th, G, { part: partName(ctx), c: C.ink, c2: C.t1 });
  const tb = titleBlock(P, th, ctx.title, a4, sx, a4 ? Math.round(1.35 * G.m) : 97, sw, C.ink);
  s += tb.html;
  const row = (y, label, text, big) => {   // the description is the page's statement, in the display face at Lead (the scale has no size between Lead and the title); the audience is body text at Lead
    const lx = sx + (a4 ? 2 * G.m : 240), lw = sw - (a4 ? 2 * G.m : 240), ty = y + 16, fc = big ? face : bodyFace, ls = big ? lsOf(th, lead, -0.03) : 0;
    let ln = wrapNoWidow(text, fc, lead, lw, ls);
    if (big && ln.length > 4) ln = clampLines(face, text, lead, lw, 4, ls);
    const html = rect(P, { x: sx, y, w: sw, h: 1, bg: C.hair, cls: 'hl' })
      + t(P, { id: 'label', x: sx, y: ty + Math.round((lh - 16) / 2), w: 200, size: 12, line: 16, wt: 500, c: C.t1, h: label })
      + t(P, { id: 'text-d', f: big ? 'd' : 'b', x: lx, y: ty, w: lw, size: lead, line: lh, wt: big ? dispWt(th) : 400, ls, c: C.ink, html: ln.map(esc).join('<br>'), st: 'white-space:nowrap;' });
    return { html, bottom: ty + ln.length * lh };
  };
  const blocks = [[B.description, 'What we do'], [B.audience, 'Who it is for']].filter(([v]) => String(v || '').trim());
  let at = a4 ? 3 * G.m : 200;
  blocks.forEach(([text, label], i) => {
    const r = row(at, label, String(text).trim(), i === 0);
    s += r.html;
    at = Math.max(a4 ? 5 * G.m : 400, r.bottom + 40);
    if (a4) at = Math.round(at * 10) / 10;
  });
  s += credit(P, ctx, G.m, footY(a4), a4 ? cl.text : C.t2) + folio(P, ctx, G, cl.text);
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
// a literal name broken after a hyphen or slash that is outside braces. A brace group with its extension ({light,dark,brand}.svg) is one chunk and is never split.
// The first line may be `w` wide, every continuation line `w - 16` (they are indented 16). `over` is true when a brace chunk alone is wider than its line, so the caller steps the size down.
function breakName(s, face, size, w) {
  const k = padOf(face), fits = (x, n) => measure(x, face, size, 0) * k <= (n ? w - 16 : w);
  if (fits(s, 0)) return { ln: [s], over: false };
  const out = []; let cur = '', over = false;
  for (const chunk of s.split(/(?<=[-/])(?![^{}]*\})/)) {
    if (fits(cur + chunk, out.length)) { cur += chunk; continue; }
    if (cur) { out.push(cur); cur = ''; }
    let piece = chunk;
    if (/[{}]/.test(piece)) { if (!fits(piece, out.length)) over = true; cur = piece; continue; }   // never split inside braces
    while (!fits(piece, out.length)) { let n = piece.length - 1; while (n > 1 && !fits(piece.slice(0, n), out.length)) n--; out.push(piece.slice(0, n)); piece = piece.slice(n); }
    cur = piece;
  }
  if (cur) out.push(cur);
  return { ln: out, over };
}

PAGES.files = page((P, g, ctx, th) => {
  const a4 = g.a4, G = GRID[k2(a4)], Ty = TYPE[k2(a4)], cl = fieldColours('ink'), man = exportManifest(th, !!ctx.free);
  const mono = faceFor(th, 'mono', 400), noteZ = 12;
  let nameZ = a4 ? 12 : Ty.body, nameLH = a4 ? 18 : 20;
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
  const breakAll = () => {
    for (;;) {
      let over = false;
      gs = groups.map((gr, i) => {
        const span = i === 0 || [gr.dir, ...gr.files.map((fi) => fi.name)].some((n) => measure(n, mono, nameZ, 0) * padOf(mono) > colW), W = span ? sw : colW;
        const brk = (n) => { const r = breakName(n, mono, nameZ, W); over = over || r.over; return r.ln; };
        return { ...gr, span, W, dl: brk(gr.dir), fl: gr.files.map((fi) => brk(fi.name)) };
      });
      if (!over || nameZ <= 12) break;
      nameZ--;
    }
  };
  const groups = [{ dir: man.zip, note: 'Every file below, in one download', files: [] }, ...man.groups];
  // A group spans the whole sheet (one row across both columns) when the zip heads the list (it is the first group) or when one of its names is wider than a column, so a long name is never broken.
  // Every name is broken at the page's name size, at its group's width; if a brace group alone is wider than its line the whole list steps down (to 12) and is measured again
  let gs;
  breakAll();
  const hang = 'padding-left:16px;text-indent:-16px;white-space:nowrap;';   // a wrapped name's later lines are indented 16
  const noteW = (gr) => measure(gr.note, faceFor(th, 'body', 500), noteZ, 0) * padOf(faceFor(th, 'body', 500));
  const fitsInline = (gr) => gr.dl.length === 1 && measure(gr.dl[0], mono, nameZ, 0) * padOf(mono) + 16 + noteW(gr) <= gr.W;
  const allInline = gs.slice(1).every(fitsInline), inline = (gr) => gr !== gs[0] && allInline;   // the note sits beside the folder name only when it does in every group, so the heads match
  const GAPG = 20;   // air between the last name of a group and the next group's rule
  const headH = (gr) => 12 + gr.dl.length * nameLH + (inline(gr) ? 0 : 4 + 16) + 8;
  const heightOf = (col, pitch) => (col.length ? col.reduce((a, gr) => a + headH(gr) + gr.fl.reduce((b, l) => b + (l.length - 1) * nameLH + pitch, 0) + GAPG, 0) - GAPG : 0);
  // the list is a run of segments: a spanning group is a row on its own; the groups between two spanning groups are split contiguously into two columns whose heights are closest.
  // One row pitch for the page: the largest of 32 to 22 at which the whole list fits (22 if none does)
  let segs;
  const cut = () => { segs = []; gs.forEach((gr) => { const last = segs[segs.length - 1]; if (gr.span) segs.push({ row: gr }); else if (last && last.cols) last.cols.push(gr); else segs.push({ cols: [gr] }); }); };
  cut();
  const avail = listEnd - listTop, plan = (p) => segs.map((sg) => {
    if (sg.row) return { ...sg, h: heightOf([sg.row], p) };
    let best = null;
    for (let c = 1; c <= sg.cols.length; c++) {
      const A = sg.cols.slice(0, c), Bc = sg.cols.slice(c), hA = heightOf(A, p), hB = heightOf(Bc, p), d = Math.abs(hA - hB);
      if (!best || d < best.d) best = { d, A, B: Bc, h: Math.max(hA, hB) };
    }
    return { ...sg, ...best };
  });
  const total = (pl) => pl.reduce((a, sg) => a + sg.h, 0) + GAPG * (pl.length - 1);
  let pitch = 22, picked = plan(22);
  for (const p of [32, 30, 28, 26, 24, 22]) { const pl = plan(p); if (total(pl) <= avail) { pitch = p; picked = pl; break; } }
  // a long name breaks its files over more lines: the list closes up until all of it is on the page
  for (const z of [[12, 16, 18], [12, 16, 16], [11, 14, 14], [10, 13, 13]]) {
    if (total(picked) <= avail) break;
    [nameZ, nameLH, pitch] = z; breakAll(); cut(); picked = plan(pitch);
  }
  const drawGroup = (gr, x0, y) => {
    s += rect(P, { x: x0, y: Math.round(y), w: gr.W, h: 1, bg: C.hair, cls: 'hl' });
    s += t(P, { id: 'text', f: 'm', x: x0, y: Math.round(y + 12), w: gr.W, size: nameZ, line: nameLH, wt: 400, c: C.ink, html: gr.dl.map(esc).join('<br>'), st: hang });
    const dirW = measure(gr.dl[gr.dl.length - 1], mono, nameZ, 0) * padOf(mono);
    s += inline(gr)
      ? t(P, { id: 'note', x: x0 + dirW + 16, y: Math.round(y + 12 + (nameLH - 16) / 2), w: gr.W - dirW - 16, size: noteZ, line: 16, wt: 400, c: C.t1, h: gr.note, st: 'white-space:nowrap;' })
      : t(P, { id: 'note-b', x: x0, y: Math.round(y + 12 + gr.dl.length * nameLH + 4), w: gr.W, size: noteZ, line: 16, wt: 400, c: C.t1, h: gr.note });
    y += headH(gr);
    gr.files.forEach((fi, i) => {
      s += t(P, { id: 'text-b', f: 'm', x: x0, y: Math.round(y + (pitch - nameLH) / 2), w: gr.W, size: nameZ, line: nameLH, wt: 400, c: C.ink, html: gr.fl[i].map(esc).join('<br>'), st: hang });
      y += (gr.fl[i].length - 1) * nameLH + pitch;
    });
    return y + GAPG;
  };
  let segY = listTop;
  picked.forEach((sg) => {
    if (sg.row) drawGroup(sg.row, sx, segY);
    else [sg.A, sg.B].forEach((col, ci) => { let y = segY; col.forEach((gr) => { y = drawGroup(gr, sx + ci * (colW + gap), y); }); });
    segY += sg.h + GAPG;
  });
  s += credit(P, ctx, G.m, footY(a4), C.t2) + folio(P, ctx, G, C.t2, a4 ? undefined : F.x - 80);   // 16:9: the folio sits at the sheet's right edge, clear of the locator on the Field
  return section(P, ctx, g, C.bone, C.ink, s);
}, 'bone');
