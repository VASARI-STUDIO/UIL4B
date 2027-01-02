// Toolbook's bold pages. email: one letter, large, on ink, running off the bottom edge, the signature beside it at real size.
// co-brand: the page split to its edges, first colour left and ink right, one lockup across the join. Sample and customer books both draw them.
import { t, rect, esc, page, C } from './tokens.js';
import { GRID, runHead, folio, credit, fieldColours, section, dispWt, nc } from './pages12.js';
import { faceFor } from '../../08_v2_book/lib/brand/fit.js';
import { markAt, markFit, markW, markOf, fitLines, block, abs, clampLines, contactOf, titleBlock, rows, k2, footY, partName } from './pages17.js';

export const PAGES = {};

// ---- the letter: A4 at 794 x 1123 art units; letterhead (mark and name), the sender's details, the brand's line. No grey bars, no strip.
function letter(th, id) {
  const W = 794, H = 1123, pd = 64, MH = markFit(th, 64, W - 2 * pd - (contactOf(th).length ? 304 : 0)), mw = markW(th, MH), d = th.fonts.display, bf = th.fonts.body, mono = th.fonts.mono, dw = dispWt(th), tr = th.type.track;
  const fd = faceFor(th, 'display', dw), fb = faceFor(th, 'body', 600), contact = contactOf(th), cw = 280;
  const nm = fitLines(fb, th.brand.name, [28, 26, 24, 22], W - 2 * pd - mw - 24 - cw - 24, 2), nlh = Math.round(nm.size * 1.25);
  let h = abs(0, 0, W, H, `background:${C.bone};`) + markAt(th, pd, pd, MH, C.ink, id) + (W - 2 * pd - mw >= 120 ? block(pd + mw + 24, pd + (MH - nm.lines.length * nlh) / 2, nm.lines, nm.size, nlh, bf, 600, C.ink) : '');
  if (contact.length) h += abs(W - pd - cw, pd + (MH - contact.length * 28) / 2, cw, contact.length * 28, `font-family:${mono};font-size:18px;line-height:28px;color:${C.ink};text-align:right;white-space:nowrap;`, contact.map((c) => `<div>${esc(c)}</div>`).join(''));
  h += abs(pd, pd + MH + 40, W - 2 * pd, 1, `background:${C.hair};`);
  if (th.brand.line) { const ln = fitLines(fd, th.brand.line, [64, 56, 48, 40], W - 2 * pd, 3, tr), lh = Math.round(ln.size * 1.12); h += block(pd, 400, ln.lines, ln.size, lh, d, dw, C.ink, tr(ln.size)); }
  return { w: W, h: H, html: h };
}

// the signature at real size: mark, name, line, contact fields (16 / 12 px)
function signature(th, w, id) {
  const fb = faceFor(th, 'body', 600), fl = faceFor(th, 'body', 400), contact = contactOf(th), PX = 24, MKH = markFit(th, 32, w - 48), bf = th.fonts.body, mono = th.fonts.mono;
  const nm = clampLines(fb, th.brand.name, 16, w - 2 * PX, 2), lines = th.brand.line ? clampLines(fl, th.brand.line, 12, w - 2 * PX, 2) : [];
  let y = PX, h = markAt(th, PX, y, MKH, C.ink, id); y += MKH + 12;
  h += block(PX, y, nm, 16, 24, bf, 600, C.ink); y += nm.length * 24 + 2;
  if (lines.length) { h += block(PX, y, lines, 12, 16, bf, 400, C.t1); y += lines.length * 16 + 12; }
  contact.forEach((v) => { h += abs(PX, y, w - 2 * PX, 16, `font-family:${mono};font-size:12px;line-height:16px;color:${C.ink};white-space:nowrap;`, esc(v)); y += 20; });
  return { h: y + PX - 4, html: h };
}

PAGES.email = page((P, g, ctx, th) => {
  const a4 = g.a4, G = GRID[k2(a4)], cl = fieldColours('ink'), art = letter(th, 'bel');
  const sw = 400, sg = signature(th, sw, 'bes');
  const lw = a4 ? 480 : 520, lh = Math.round((lw * art.h) / art.w), lx = a4 ? Math.round(g.w - G.m - lw) : 620, ly = a4 ? 560 : 64, k = lw / art.w;
  let s = rect(P, { x: 0, y: 0, w: g.w, h: g.h, bg: cl.field });
  s += runHead(P, th, G, { part: partName(ctx), c: cl.text, c2: cl.text }) + titleBlock(P, th, ctx.title, a4, G, a4 ? 1.35 * G.m : 97, a4 ? G.w - 2 * G.m : 480, cl.text).html;
  const sy = a4 ? 240 : 224;
  s += rect(P, { id: 'box', x: G.m, y: sy, w: sw, h: sg.h, bg: C.bone, html: sg.html });
  s += t(P, { id: 'email-signature-real', x: G.m, y: sy + sg.h + 12, w: sw, size: 12, line: 16, wt: 500, c: cl.text, h: 'Email signature, real size' });
  s += rect(P, { id: 'box-b', x: lx, y: ly, w: lw, h: lh, st: 'overflow:hidden;', html: `<div style="position:absolute;left:0;top:0;width:${art.w}px;height:${art.h}px;transform-origin:0 0;transform:scale(${k.toFixed(5)})">${art.html}</div>` });
  s += credit(P, ctx, G.m, footY(a4), cl.text) + folio(P, ctx, G, a4 ? C.ink : cl.text);
  return section(P, ctx, g, cl.field, cl.text, s);
}, 'ink');

// ---- co-brand: first colour left, ink right, the lockup (their mark, a hairline, a Partner mark box) across the join; the three rules as one line each
PAGES['co-brand'] = page((P, g, ctx, th) => {
  const a4 = g.a4, G = GRID[k2(a4)], cl = fieldColours('accent'), ink = C.ink, bone = C.bone;
  const left = cl.field === ink ? C.stone : cl.field, lt = cl.field === ink ? ink : cl.text, jx = Math.round(g.w / 2);
  const ar = markOf(P, th, 100, bone, 'cbm').w / 100, target = a4 ? 660 : 800;
  const h = Math.min(Math.round(target / (ar + 0.5 + 1.7)), Math.floor((jx - (a4 ? 48 : 80)) / Math.max(ar + 0.25, 1.95))), m = markOf(P, th, h, lt, 'cbl'), gap = h / 4, bw = Math.round(h * 1.7);
  const x = Math.round(jx - m.w - gap), cy = a4 ? 480 : 360, ty = Math.round(cy - h / 2);
  let s = rect(P, { x: 0, y: 0, w: jx, h: g.h, bg: left }) + rect(P, { x: jx, y: 0, w: g.w - jx, h: g.h, bg: ink });
  s += runHead(P, th, G, { part: partName(ctx), c: lt, c2: lt }) + titleBlock(P, th, ctx.title, a4, G, a4 ? 1.35 * G.m : 97, jx - 2 * G.m, lt).html;
  s += nc(rect(P, { id: 'mark', x, y: ty, w: m.w, h, st: 'display:flex;align-items:center;line-height:0;', html: m.html }));
  s += rect(P, { x: jx - 1, y: ty, w: 2, h, bg: bone, cls: 'hl' });
  const bx = jx + Math.round(gap);
  s += rect(P, { x: bx, y: ty, w: bw, h, st: `border:2px dashed ${bone};box-sizing:border-box;` });
  s += t(P, { id: 'partner-mark', x: bx, y: Math.round(cy - 12), w: bw, size: 16, line: 24, wt: 500, c: bone, ta: 'center', h: 'Partner mark' });
  const rules = ['Equal height: both marks at h.', 'Space between: 4x, x is h / 8.', 'Separator: a hairline, h tall.'], ry = (a4 ? g.h - G.m * 2.2 : g.h - 168);
  rules.forEach((r, i) => { s += t(P, { id: 'text', x: G.m, y: ry + i * 28, w: jx - 2 * G.m, size: 16, line: 24, c: lt, h: r }); });
  s += credit(P, ctx, G.m, footY(a4), lt) + folio(P, ctx, G, bone);
  return section(P, ctx, g, left, lt, s);
}, 'bone');
