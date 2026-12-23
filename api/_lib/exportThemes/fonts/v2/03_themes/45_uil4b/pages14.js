// palette, colour-roles (absorbs grounds and ink-ladder) and type (absorbs scale),
// on the 80 px module grid of pages12.js. Everything is drawn from the brand's own data (th.colours, th.roles, th.fonts, th.faceInfo, th.hooks.mark); nothing is invented.
// pages.js spreads PAGES after pages12.js. Helpers that pages12 does not export (the chrome, markHtml) are copied here.
import { t, num, rect, esc, page, C, contrast, CREDIT, demo } from './tokens.js';
import { faceFor, wrap, measure } from '../../08_v2_book/lib/brand/fit.js';
import { GRID, _debug } from './pages12.js';
import { layout } from '../../08_v2_book/lib/brand/logo.js';

export const PAGES = {};
const { markModel, fieldColours } = _debug;
const nc = (h) => `<div data-nocheck style="position:absolute;left:0;top:0;width:0;height:0">${h}</div>`;   // drawn art and specimens are not type sizes of the page
const TYPE = { wide: { title: 44, tl: 46, body: 15, bl: 22, lab: 12, ll: 16, lead: 20, leadL: 27 }, a4: { title: 36, tl: 38, body: 13, bl: 20, lab: 12, ll: 16, lead: 18, leadL: 24 } };
const up = (h) => String(h).toUpperCase();
const T = (P, o) => t(P, { id: 'text', f: 'b', line: Math.round(o.size * 1.3), ...o });
const dispWt = (th) => (th.source ? th.type.displayWeight : 500);
const dispLs = (th, s) => (th.source ? th.type.track(s) : -0.03);
const pad2 = (n, total) => String(n).padStart(String(total).length, '0');
const hair = (P, x, y, w, h, c) => rect(P, { x, y, w, h, bg: c || C.hair, cls: 'hl' });

// ---- chrome, copied from pages12.js (running head top-left, folio bottom-right, the Free credit)
import { slotAttr } from '../../08_v2_book/lib/blocks.js';
function runHead(P, th, G, o) {
  const row = G.m / 2;
  return T(P, { x: G.m, y: row - 8, size: 12, line: 16, wt: 500, c: o.c, fixed: true, id: null, html: `<span${slotAttr(P, { id: 'all.name', h: th.brand.name, x: G.m, w: 240, size: 12, wt: 500 }, 'text')}>${esc(th.brand.name)}</span>${o.part ? `<span${slotAttr(P, { id: 'all.section-' + String(o.part).toLowerCase().replace(/[^a-z0-9]+/g, '-'), h: o.part, x: G.m, w: 300, size: 12, wt: 400 }, 'text')} style="color:${o.c2 || o.c};font-weight:400">${esc(o.part)}</span>` : ''}`, st: 'display:flex;gap:16px;white-space:nowrap;' });
}
const folio = (P, ctx, G, colour, inset = G.m) => ctx.single ? '' : t(P, { fixed: true, f: 'm', right: G.w - inset, y: (G === GRID.wide ? G.h - G.m / 2 : 1123 - 90.8 / 2) - 8, size: 12, line: 16, wt: 400, c: colour, h: `${pad2(ctx.folio, ctx.total)} / ${ctx.total}` });
const credit = (P, ctx, x, y, colour) => (ctx.free ? T(P, { fixed: true, x, y, size: 12, line: 16, wt: 500, c: colour, h: CREDIT }) : '');
const section = (g, ctx, bg, ink, body) => `<section class="pg" data-id="${ctx.id}" style="width:${g.w}px;height:${g.h}px;background:${bg};color:${ink}">${body}</section>`;
const partName = (ctx) => (ctx.sections || []).find((s) => s.n === ctx.secN)?.name || '';
// the mark from the brand's hook, re-boxed to the ink's own bounding box (as in pages12.js)
function markHtml(th, M, h, fg, id) {
  const b = M.bbox, w = (h * b.w) / b.h;
  return th.hooks.mark(h, fg, fg, id).replace(/<svg[^>]*>/i, (o) => o.replace(/\swidth="[^"]*"/, ` width="${w}"`).replace(/\sheight="[^"]*"/, ` height="${h}"`).replace(/viewBox="[^"]*"/, `viewBox="${b.x} ${b.y} ${b.w} ${b.h}"`));
}
// a whole mark of height h with its top-left at (x, y); `box` is the square (side) it is centred in when given
const markAt = (P, th, M, x, y, h, fg, id, box) => {
  const w = (h * M.bbox.w) / M.bbox.h;
  return box ? rect(P, { id: 'mark', x, y, w: box, h: box, html: `<div style="position:absolute;left:${(box - w) / 2}px;top:${(box - h) / 2}px;line-height:0">${markHtml(th, M, h, fg, id)}</div>` })
    : rect(P, { id: 'mark-b', x, y, w, h, html: `<div style="position:absolute;left:0;top:0;line-height:0">${markHtml(th, M, h, fg, id)}</div>` });
};
// the ink for a colour: the book's ink or bone when either holds 4.5:1, else the best of a few
const inkOn = (hex) => {
  for (const c of [C.ink, C.bone]) if (contrast(hex, c) >= 4.5) return c;
  return [C.ink, C.bone, C.white, C.night, C.darkText, '#000000', '#FFFFFF'].sort((a, b) => contrast(hex, b) - contrast(hex, a))[0];
};
const sentence = (s) => (String(s || '').match(/^.*?[.!?](\s|$)/) || [String(s || '')])[0].trim();
const STOP = /^(and|or|the|a|an|of|to|for|in|on|with|that|is|are|by|as|who|which|can|will|from|into|your|their|it|its|at|but)$/i;
// text cut on a word so it holds in n lines; a cut never ends on a joining word
function clipLines(th, text, size, w, n, wt = 400) {
  const face = faceFor(th, 'body', wt), words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = (ws) => wrap(ws.join(' '), face, size, w * (face.approx ? 0.87 : 1), 0).length;
  let cut = false;
  while (words.length > 1 && lines(words) > n) { words.pop(); cut = true; }
  while (cut && words.length > 1 && STOP.test(words[words.length - 1].replace(/[,;:.]+$/, ''))) words.pop();
  if (cut && words.length) words[words.length - 1] = words[words.length - 1].replace(/[,;:]+$/, '');
  return words.join(' ');
}
const nLines = (th, text, size, w, wt = 400) => (text ? wrap(text, faceFor(th, 'body', wt), size, w * (faceFor(th, 'body', wt).approx ? 0.87 : 1), 0).length : 0);
// the lines a browser sets for a short text. A face with no readable file (the sample's woff2) is estimated about 20% wide, so its width is relaxed by that much, else one line counts as two
const nLinesC = (th, text, size, w, wt = 400) => { if (!text) return 0; const f = faceFor(th, 'body', wt); return wrap(text, f, size, f.approx ? w / 0.82 : w, 0).length; };
// a title at 44 (36 on A4): one line when it fits, else balanced on two. Returns { html, h }
function titleBlock(P, th, text, g, G, top, w) {
  const Ty = TYPE[g.a4 ? 'a4' : 'wide'], face = faceFor(th, 'display', dispWt(th)), ww = w / (face.approx ? 1.15 : 1);
  const n = Math.min(2, wrap(text, face, Ty.title, ww, dispLs(th, Ty.title)).length), h = n * Ty.tl;
  return { html: T(P, { id: 'text', f: 'd', x: G.m, y: top, w, size: Ty.title, line: Ty.tl, wt: dispWt(th), ls: dispLs(th, Ty.title), c: C.ink, h: text, st: n === 1 ? 'white-space:nowrap;' : '' }), h };
}

// ============================================================ palette
// Bands snapped to modules by share, with a minimum of 2: any band whose proportional width falls under the minimum is fixed at it, and the rest share what is left.
function snap(shares, total, min) {
  const n = shares.length, fixed = new Array(n).fill(false);
  if (n * min >= total) return new Array(n).fill(Math.floor(total / n));
  for (;;) {
    const free = shares.map((s, i) => i).filter((i) => !fixed[i]), rem = total - (n - free.length) * min, sum = free.reduce((a, i) => a + shares[i], 0);
    const ideal = (i) => (sum > 0 ? (rem * shares[i]) / sum : rem / free.length);
    const low = free.filter((i) => ideal(i) < min);
    if (!low.length) {
      const w = shares.map((s, i) => (fixed[i] ? min : Math.floor(ideal(i))));
      let left = total - w.reduce((a, b) => a + b, 0);
      free.map((i) => [i, ideal(i) - Math.floor(ideal(i))]).sort((a, b) => b[1] - a[1]).forEach(([i]) => { if (left > 0) { w[i]++; left--; } });
      return w;
    }
    low.forEach((i) => { fixed[i] = true; });
  }
}
PAGES.palette = page((P, g, ctx, th) => {
  const a4 = g.a4, k = a4 ? 'a4' : 'wide', G = GRID[k], Ty = TYPE[k], own = !!th.source, M = markModel(th);
  const cols = th.colours.map((c) => ({ ...c, hex: up(c.hex) })), given = own && th.source.colours.every((c) => Number.isFinite(c.share));   // a share the brand file does not hold is only a suggestion
  const order = cols.map((c, i) => ({ ...c, i })).sort((x, y) => (Number(y.share) || 0) - (Number(x.share) || 0) || x.i - y.i);
  const nAll = order.length, cap = a4 ? (nAll <= 4 ? nAll : Math.min(4, Math.max(3, nAll - 4))) : (nAll <= 6 ? nAll : Math.max(5, nAll - 3));   // singles; the rest share one band of rows (at most 3 at 16:9)
  let bandsOwn = order.slice(0, cap), rest = order.slice(cap);
  if (rest.length === 1) { bandsOwn = bandsOwn.concat(rest); rest = []; }   // a lone leftover is just another band
  const bands = bandsOwn.map((c) => ({ c, share: Number(c.share) || 0 }));
  if (rest.length) bands.push({ rows: rest, share: rest.reduce((s, c) => s + (Number(c.share) || 0), 0) });
  const MODS = a4 ? 10 : 16, widths = snap(bands.map((b) => b.share), 2 * MODS, 3).map((u) => u / 2);   // half modules with a 1.5 module minimum, so a band's width follows its share (order and ratio read)
  const unit = G.m, R = { y: a4 ? 3 * G.m : 2 * G.m }; R.h = G.h - R.y;
  const limit = a4 ? 13 * G.m : 8 * G.m;   // the foot row holds the folio; nothing else of the page sits in it
  const jobOf = (c) => (own ? c.role || '' : (th.rules.colours.find((r) => r.name === c.name && r.of == null)?.job ?? c.role) || '');
  const guard = (c, html) => (up(c.hex) === up(C.hi || '') ? demo('hi', html) : html);

  // a cell holds a block, top to bottom: the share label, the share (the size the colour holds), the name, the hex, the role. `sel` is the fit ladder of a row: 1 drops the label,
  // 2 cuts the role to its first sentence on one line, 3 drops the role. Name, hex and the share always print.
  const label = given ? 'Share' : 'Suggested share';
  const lay = (c, w, nl, sel = 0) => {
    // a long colour name steps down a size to fit two lines; if it still needs more, it takes the lines it needs (the box grows with it, never clips)
    const tw = w - 40, job = jobOf(c), lines = (s) => Math.max(nLines(th, c.name, s, tw, 600), nLinesC(th, c.name, s, tw, 600)), ladder = [Ty.body, Math.max(Ty.lab, Ty.body - 2)];
    const ns = ladder.find((s) => lines(s) <= 2) ?? Ty.body, nL = lines(ns), nsl = ns === Ty.body ? Ty.bl : Math.round(ns * 1.35);
    const one = sel === 2 ? clipLines(th, sentence(job), Ty.lab, tw, 2) : '';   // a sentence that does not fit whole is dropped
    const jt = !job || sel >= 3 ? '' : sel === 2 ? (one === sentence(job) ? one : '') : clipLines(th, job, Ty.lab, tw, 8), jL = jt ? nLines(th, jt, Ty.lab, tw) : 0, lab = sel < 1, side = sel > 3;   // 4 sets the share beside the hex
    return { tw, nL, ns, nsl, jt, jL, lab, labT: tw < 112 ? 'Share' : label, nl, side, stack: (lab ? 16 + 4 : 0) + (side ? 0 : nl + 16) + nL * nsl + 4 + Ty.ll + (jL ? 4 + jL * Ty.ll : 0) };
  };
  function block(c, x, top, L, z, ink) {
    let s = '', yy = top;
    if (L.lab) { s += T(P, { id: 'text', x: x + 20, y: yy, w: L.tw, size: 12, line: 16, wt: 500, c: ink, h: L.labT, st: 'white-space:nowrap;' }); yy += 16 + 4; }
    if (!L.side) s += t(P, { fixed: true, f: 'd', x: x + 20, y: yy, size: z, line: L.nl, wt: dispWt(th), ls: dispLs(th, z), c: ink, h: `${Number(c.share) || 0}%`, st: 'white-space:nowrap;font-variant-numeric:tabular-nums;' });
    if (!L.side) yy += L.nl + 16;
    s += T(P, { id: 'text-b', x: x + 20, y: yy, w: L.tw, size: L.ns, line: L.nsl, wt: 600, c: ink, html: String(c.name).split(' ').map((wd) => (wd.includes('-') ? `<span style="white-space:nowrap">${esc(wd)}</span>` : esc(wd))).join(' '), st: `min-height:${L.nL * L.nsl}px;` }); yy += L.nL * L.nsl + 4;
    s += t(P, { fixed: true, f: 'm', x: x + 20, y: yy, size: 12, line: Ty.ll, wt: 400, c: ink, h: L.side ? `${c.hex}  ${Number(c.share) || 0}%` : c.hex }); yy += Ty.ll;
    if (L.jL) s += T(P, { id: 'text-c', x: x + 20, y: yy + 4, w: L.tw, size: Ty.lab, line: Ty.ll, wt: 400, c: ink, h: L.jt });
    return s;
  }
  // band positions, then the singles share one top for their blocks and one Block size for their marks (the numbers read as one row)
  const place = []; { let xx = 0; bands.forEach((b, i) => { place.push({ x: xx, w: i === bands.length - 1 ? G.w - xx : widths[i] * unit }); xx += widths[i] * unit; }); }
  const bigZ = a4 ? 36 : 44, bigL = a4 ? 38 : 46, rowZ = Ty.lead, rowL = Ty.leadL;
  const singles = bands.map((b, i) => (b.c ? { b, i, L: lay(b.c, place[i].w, bigL) } : null)).filter(Boolean);
  const commonTop = limit - 20 - Math.max(...singles.map((q) => q.L.stack));
  const side = Math.min(...singles.map((q) => Math.min(place[q.i].w, Math.floor((commonTop - R.y - 20) / unit) * unit)));
  let body = '', prev = null, lastC = null, firstC = null;
  bands.forEach((b, i) => {
    const { x, w } = place[i];
    if (b.c) {
      const ink = inkOn(b.c.hex), q = singles.find((e) => e.i === i);
      let s = rect(P, { x, y: R.y, w, h: R.h, bg: b.c.hex });
      if (side >= unit) { const mh = Math.min(side * 0.5, (side * 0.5 * M.bbox.h) / M.bbox.w); s += nc(markAt(P, th, M, x, R.y, mh, ink, 'p' + i, side)); }
      body += guard(b.c, s + block(b.c, x, commonTop, q.L, bigZ, ink));
      if (i === 0) firstC = b.c; lastC = b.c;
      if (contrast(b.c.hex, C.bone) < 1.5) body += hair(P, x, R.y, w, 1);
      if (prev && contrast(b.c.hex, prev) < 1.5) body += hair(P, x, R.y, 1, R.h);
      prev = b.c.hex;
    } else {   // the rest share one band as rows: the usable modules split evenly (extra to the first rows), the last row painting down to the page edge
      const mods = Math.round((limit - R.y) / unit), kRows = b.rows.length, base = Math.floor(mods / kRows), extra = mods - base * kRows;
      let cy = R.y;
      b.rows.forEach((c, j) => {
        const many = kRows > 5, rh = many ? (limit - R.y) / kRows : (base + (j < extra ? 1 : 0)) * unit, h = j === kRows - 1 ? G.h - cy : rh, ink = inkOn(c.hex);
        let L = lay(c, w, rowL, 0);
        for (let sel = 1; L.stack > rh - 40 && sel <= (many ? 4 : 3); sel++) L = lay(c, w, rowL, sel);
        body += guard(c, rect(P, { x, y: cy, w, h, bg: c.hex }) + block(c, x, cy + 20, L, rowZ, ink));
        if (j > 0 && contrast(c.hex, b.rows[j - 1].hex) < 1.5) body += hair(P, x, cy, w, 1);
        if (j === 0 && contrast(c.hex, C.bone) < 1.5) body += hair(P, x, cy, w, 1);
        cy += rh; lastC = c;
      });
      if (prev && contrast(b.rows[0].hex, prev) < 1.5) body += hair(P, x, R.y, 1, R.h);
    }
  });
  const title = titleBlock(P, th, ctx.title, g, G, a4 ? 1.35 * G.m : 97 - (0), a4 ? G.w - 2 * G.m : 1120);
  // chrome: the running head and title sit on the Bone sheet above the bands; the folio and the credit sit on the colour under them
  body += runHead(P, th, G, { part: partName(ctx), c: C.ink, c2: C.t3 }) + title.html;
  body += folio(P, ctx, G, inkOn(lastC.hex), place[place.length - 1].w < 3 * unit ? 20 : G.m) + credit(P, ctx, 20, (a4 ? 1123 - 90.8 / 2 : G.h - G.m / 2) - 8, inkOn(firstC.hex));
  return section(g, ctx, C.bone, C.ink, body);
}, 'bone');

// ============================================================ colour-roles
const ratioTxt = (r) => (r >= 10 ? r.toFixed(1) : r.toFixed(2));
const gradeOf = (r) => (r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'Large' : 'Fail');
// the name a role colour goes by: the sample's from its rules sheet, a customer's from their palette, else it is derived
const palName = (th, hex) => (th.pal?.all || []).find((c) => up(c.hex) === up(hex))?.name || null;
const roleName = (th, mode, key, hex) => (th.source ? palName(th, hex) || 'Derived' : th.rules.roles[mode][key]);
// the lockup as pages13.js (p04) draws it: the sample's mark is wider than the square layout() reckons on, so its width is corrected; scaled down as a whole until it fits maxW
function lockupAt(P, th, h, fg, id) {
  const M = markModel(th), extra = th.source ? 0 : h * (M.bbox.w / M.bbox.h - 1), L = layout(P, 'lockup', { h, fg, ac: fg, id });
  return { html: L.html, w: L.w + extra, h: L.h };
}
function lockupFit(P, th, h, fg, id, maxW) {
  let hh = h, L = lockupAt(P, th, hh, fg, id);
  for (let i = 0; i < 60 && maxW != null && L.w > maxW + 0.01 && hh > 8; i++) { hh = Math.max(8, Math.floor(hh * Math.min(0.99, maxW / L.w) * 100) / 100); L = lockupAt(P, th, hh, fg, id); }
  return L;
}
PAGES['colour-roles'] = page((P, g, ctx, th) => {
  const a4 = g.a4, k = a4 ? 'a4' : 'wide', G = GRID[k], Ty = TYPE[k], M = markModel(th), B = th.brand;
  const sets = [{ mode: 'light', word: 'Light', R: th.roles.light }, { mode: 'dark', word: 'Dark', R: th.roles.dark }];
  const split = a4 ? { y: [0, 7 * G.m], h: [7 * G.m, G.h - 7 * G.m] } : null;
  const rowH = a4 ? 24 : 30, limit = a4 ? 13 * G.m : 8 * G.m;
  const title = titleBlock(P, th, ctx.title, g, G, a4 ? 1.35 * G.m : 97, a4 ? G.w - 2 * G.m : 480);
  const lead = a4 ? 18 : 20, leadL = a4 ? 24 : 27, markH = a4 ? 48 : 64;
  let body = '';
  sets.forEach((S, si) => {
    const R = S.R, x0 = a4 ? G.m : si === 0 ? G.m : 9 * G.m, w = a4 ? G.w - 2 * G.m : 480;
    const hy = a4 ? (si === 0 ? 0 : 7 * G.m) : 0, hh = a4 ? (si === 0 ? 7 * G.m : G.h - 7 * G.m) : G.h, hx = a4 ? 0 : si === 0 ? 0 : 8 * G.m, hw = a4 ? G.w : 8 * G.m;
    body += rect(P, { x: hx, y: hy, w: hw, h: hh, bg: R.surface });
    // the same lockup, line and paragraph on each set
    let y = a4 ? (si === 0 ? title.h + 1.35 * G.m + G.m : 7 * G.m + G.m) : 192;   // a module under the title (light) or under the split (dark)
    // the lockup as p04 draws it (layout 'lockup': the mark, then the name at 0.62 of its height), the whole lockup scaled down to the half's width, never re-broken
    const LK = lockupFit(P, th, markH, R.text, `r${si}`, w);
    body += nc(rect(P, { id: 'mark', x: x0, y, w: LK.w, h: LK.h, st: 'display:flex;align-items:center;line-height:0;', html: LK.html }));
    y += LK.h + (a4 ? 20 : 24);
    if (B.line) { const n = Math.min(2, nLines(th, B.line, lead, w)); body += T(P, { id: 'text', x: x0, y, w, size: lead, line: leadL, wt: 400, c: R.text, h: B.line }); y += n * leadL + (a4 ? 14 : 16); }
    const para = clipLines(th, sentence(B.description), Ty.body, a4 ? 560 : 440, a4 ? 2 : 3);
    if (para) { const n = nLines(th, para, Ty.body, a4 ? 560 : 440); body += T(P, { id: 'text-b', x: x0, y, w: a4 ? 560 : 440, size: Ty.body, line: Ty.bl, wt: 400, c: R.textSoft, h: para }); y += n * Ty.bl + 12; }
    const cap = clipLines(th, B.audience, Ty.lab, w, 2);   // the whole audience line, never cut to a sentence
    if (cap) { const n = nLinesC(th, cap, Ty.lab, w); body += T(P, { id: 'text-c', x: x0, y, w, size: Ty.lab, line: Ty.ll, wt: 400, c: R.quiet, h: cap }); y += n * Ty.ll; }
    // the contrast table: one row per pair drawn, aligned at the foot of the set
    const rows = [
      { label: `${S.word} surface`, key: 'surface', hex: R.surface, val: num(P, up(R.surface)) },
      ...[['Text on surface', 'text'], ['Soft text on surface', 'textSoft'], ['Quiet text on surface', 'quiet']].map(([label, key]) => { const r = contrast(R[key], R.surface); return { label, key, hex: R[key], val: `${num(P, ratioTxt(r))} ${gradeOf(r)}` }; }),
      // the status colours a project chose, each with the shade of it that reads as text here
      ...(th.status ? [['Success', 'success'], ['Warning', 'warning'], ['Error', 'danger'], ['Information', 'info']].map(([label, key]) => { const q = th.status[S.mode][key], r = contrast(q.hex, R.surface); return { label, key, chip: q.base, hex: q.hex, val: `${num(P, ratioTxt(r))} ${gradeOf(r)}` }; }) : []),
    ];
    const oldTTop = (a4 ? (si === 0 ? 7 * G.m - 32 : limit - 24) : limit - 24) - rows.length * rowH;   // the table hangs from the foot (or the split) at most; it rises to follow the text above it
    const tTop = Math.min(oldTTop, Math.ceil((y + (a4 ? 24 : 40)) / 8) * 8), nameX = x0 + (a4 ? 190 : 180);
    rows.forEach((r, i) => {
      const ry = tTop + i * rowH;
      body += hair(P, x0, ry, w, 1, R.border);
      body += T(P, { id: 'label', x: x0, y: ry, size: 12, line: rowH, wt: 500, c: R.text, h: r.label, st: 'white-space:nowrap;' });
      body += T(P, { fixed: true, x: nameX, y: ry, w: x0 + w - nameX - 90, size: 12, line: rowH, wt: 400, c: R.textSoft, h: r.chip ? `${up(r.chip)}${up(r.chip) === up(r.hex) ? '' : `, text ${up(r.hex)}`}` : roleName(th, S.mode, r.key, r.hex), st: 'white-space:nowrap;overflow:hidden;' });
      if (r.chip) body += rect(P, { x: nameX - 24, y: ry + (rowH - 12) / 2, w: 12, h: 12, bg: r.chip });
      body += T(P, { id: 'text-d', right: x0 + w, y: ry, size: 12, line: rowH, wt: 400, c: R.text, html: r.val, st: 'white-space:nowrap;' });
    });
  });
  // chrome: the running head on the light set, the credit under it, the folio on the dark set
  body += runHead(P, th, G, { part: partName(ctx), c: sets[0].R.text, c2: sets[0].R.quiet }) + title.html;
  body += credit(P, ctx, G.m, (a4 ? 1123 - 90.8 / 2 : G.h - G.m / 2) - 8, sets[a4 ? 1 : 0].R.quiet);
  body += folio(P, ctx, G, sets[1].R.quiet);
  return section(g, ctx, C.bone, C.ink, body);
}, 'bone');

// ============================================================ type
const base = (f) => String(f).split('/').pop();
const famOf = (th, role) => ((th.fonts[role].match(/'([^']+)'/) || [])[1]);
const WNAME = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' };
// one entry per face in the brand's face list, with only the weights that have a file (copied from pages8.js facesOf)
function facesOf(th) {
  const dispFam = famOf(th, 'display'), bodyFam = famOf(th, 'body'), monoFam = famOf(th, 'mono'), info = th.faceInfo || [];
  const monoSeparate = monoFam !== dispFam && monoFam !== bodyFam;
  const rowFam = (i, k) => ([dispFam, bodyFam, monoFam].includes(i.family) ? i.family : /^display/i.test(i.role) ? dispFam : /^(text|body)/i.test(i.role) ? bodyFam : monoSeparate && k === info.length - 1 ? monoFam : null);
  const names = new Map((th.weightNames || []).map(([w, n]) => [w, n]));
  const seen = new Set(), out = [];
  info.forEach((i, k) => {
    const fam = rowFam(i, k) || bodyFam;
    if (seen.has(fam)) return;
    seen.add(fam);
    const role = fam === dispFam ? 'display' : fam === bodyFam ? 'body' : 'mono';
    const files = (th.fonts.files || []).filter((x) => x.family === fam);
    const covers = (w) => files.some((x) => { const p = String(x.weight).split(/\s+/).map(Number); return p.length === 2 ? w >= p[0] && w <= p[1] : p[0] === w; });
    let ws = String(i.weights || '').split(/[,\s]+/).map(Number).filter((w) => w > 0 && covers(w));
    if (!ws.length) ws = [...new Set(files.map((x) => parseInt(String(x.weight), 10)))].filter((w) => w > 0).sort((a, b) => a - b);
    if (!ws.length) ws = [400];
    out.push({ fam, role, info: i, weights: ws.map((w) => [w, names.get(w) || WNAME[w] || String(w)]), files: i.note ? [] : [...new Set(files.map((x) => base(x.file)))] });
  });
  return out;
}
// where the glyph sits: its box has line-height equal to its size, so the baseline is (1 + ascent - descent) / 2 down from the top
function metrics(face) {
  const f = face.font;
  if (f && f.unitsPerEm) { const u = f.unitsPerEm; return { asc: f.ascender / u, desc: Math.abs(f.descender) / u, xh: f.tables?.os2?.sxHeight ? f.tables.os2.sxHeight / u : 0.52 }; }
  return { asc: 0.95, desc: 0.25, xh: 0.52 };
}
// the book's type scale as the openers and sheets use it (pages12.js TYPE, the page titles at 44 / 36, labels at 12); keep in step with those, and do not read the older `type` array in index.js
const SCALE = { wide: [['Display', 104], ['Title', 44], ['Lead', 20], ['Body', 15], ['Label', 12]], a4: [['Display', 88], ['Title', 36], ['Lead', 18], ['Body', 13], ['Label', 12]] };
// the narrowest piece of the "a" on a crop line: the outline is flattened (8 steps a curve), cut along y = -c (c px above the baseline), and the ink runs and the gaps ink bounds on both sides are measured
function narrowest(font, S, c) {
  const edges = []; let cx = 0, cy = 0, sx = 0, sy = 0;
  const to = (x, y) => { edges.push([cx, cy, x, y]); cx = x; cy = y; };
  for (const d of font.getPath('a', 0, 0, S).commands) {
    if (d.type === 'M') { cx = sx = d.x; cy = sy = d.y; }
    else if (d.type === 'L') to(d.x, d.y);
    else if (d.type === 'Q') { const x0 = cx, y0 = cy; for (let i = 1; i <= 8; i++) { const u = i / 8, v = 1 - u; to(v * v * x0 + 2 * v * u * d.x1 + u * u * d.x, v * v * y0 + 2 * v * u * d.y1 + u * u * d.y); } }
    else if (d.type === 'C') { const x0 = cx, y0 = cy; for (let i = 1; i <= 8; i++) { const u = i / 8, v = 1 - u; to(v * v * v * x0 + 3 * v * v * u * d.x1 + 3 * v * u * u * d.x2 + u * u * u * d.x, v * v * v * y0 + 3 * v * v * u * d.y1 + 3 * v * u * u * d.y2 + u * u * u * d.y); } }
    else if (d.type === 'Z') to(sx, sy);
  }
  const y = -c, hits = [];
  for (const [x0, y0, x1, y1] of edges) if ((y0 <= y) !== (y1 <= y)) hits.push([x0 + ((y - y0) * (x1 - x0)) / (y1 - y0), y1 > y0 ? 1 : -1]);
  hits.sort((a, b) => a[0] - b[0]);
  let wind = 0, start = 0, best = Infinity, lastEnd = null;
  for (const [x, d] of hits) {
    const was = wind; wind += d;
    if (was === 0 && wind !== 0) { start = x; if (lastEnd != null) best = Math.min(best, x - lastEnd); }
    else if (was !== 0 && wind === 0) { best = Math.min(best, x - start); lastEnd = x; }
  }
  return best;
}
PAGES.type = page((P, g, ctx, th) => {
  const a4 = g.a4, k = a4 ? 'a4' : 'wide', G = GRID[k], Ty = TYPE[k], faces = facesOf(th), prime = faces[0];
  const fc = (() => { try { return fieldColours('accent'); } catch { return { field: C.ink, mark: C.bone }; } })();
  const dwt = dispWt(th);
  let body = '';
  // the family name, one rule, and the facts
  const w = a4 ? G.w - 2 * G.m : 1120, title = titleBlock(P, th, prime.fam, g, G, a4 ? 1.35 * G.m : 97, w);
  body += runHead(P, th, G, { part: partName(ctx), c: C.ink, c2: C.t3 }) + title.html;
  const ruleY = a4 ? 2.2 * G.m + 14 : 176;
  body += hair(P, G.m, ruleY, w, 1, C.ink);
  const facts = [['Job', prime.info.role], ['Note', prime.info.note], ['Source', prime.info.source], ['Licence', prime.info.licence], prime.info.link ? ['Link', prime.info.link, true] : prime.files.length ? ['Files', prime.files.join(' '), true] : null].filter((f) => f && f[1]);
  const perRow = a4 ? 2 : Math.max(1, facts.length), cw = (w + (a4 ? 24 : 0)) / perRow, tw = Math.floor(cw - 24);
  let fy = ruleY + 16, rowBottom = fy;
  facts.forEach(([label, val, lit], i) => {
    const cx = G.m + (i % perRow) * cw, cy = fy + Math.floor(i / perRow) * (a4 ? 64 : 0);
    body += T(P, { id: 'label', x: cx, y: cy, size: 12, line: 16, wt: 500, c: C.t2, h: label });
    const text = lit ? val : clipLines(th, val, Ty.body, tw, 3), n = lit ? Math.max(1, Math.ceil((val.length * 7.3) / tw)) : nLinesC(th, text, Ty.body, tw);
    body += lit ? t(P, { id: 'text', f: 'm', x: cx, y: cy + 20, w: tw, size: 12, line: 16, wt: 400, c: C.ink, h: text, st: 'overflow-wrap:anywhere;' }) : T(P, { id: 'text-b', x: cx, y: cy + 20, w: tw, size: Ty.body, line: Ty.bl, wt: 400, c: C.ink, h: text });
    rowBottom = Math.max(rowBottom, cy + 20 + (lit ? n * 16 : n * Ty.bl));
  });
  // the columns: one giant "a" per weight that has a file, in each face, cropped by the foot row
  const cols = [];
  faces.forEach((f) => f.weights.forEach(([wt, nm]) => cols.push({ f, wt, nm })));
  cols.splice(a4 ? 6 : 8);
  // A4 with more than three columns sets them in two rows, so the glyphs can be larger and there is no dead band between the facts and the specimens
  const n = cols.length, MODS = a4 ? 10 : 16, crop = a4 ? 13 * G.m : 8 * G.m, RN = a4 && n > 3 ? 2 : 1, per = Math.ceil(n / RN);
  const fam = (c) => (c.f.role === 'display' ? 'd' : c.f.role === 'mono' ? 'm' : 'b');
  const faceOf = (c) => faceFor(th, c.f.role, c.wt);
  const gl = (c) => (c.f.role === 'mono' ? '0' : 'a'), gk = (c) => (c.f.role === 'mono' ? 0.73 : 1);   // the mono column shows its slashed zero (its "a" looks like the other faces'), scaled so the digit stands as tall as their x-height
  const adv = cols.map((c) => measure(gl(c), faceOf(c), 1, 0) * gk(c));
  const mt = metrics(faceOf(cols[0])), labelZone = 78;
  const yMin = Math.ceil((rowBottom + 160) / G.m) * G.m;   // the scale row sits between the facts and the specimens, in the 144 px above yMin - 8
  const rowsOf = Array.from({ length: RN }, (_, r) => {
    const idx = cols.map((c, i) => i).slice(r * per, (r + 1) * per), nr = idx.length, mods = Math.round((crop - yMin) / G.m / RN);
    return { idx, nr, edge: (j) => Math.round((j * MODS) / nr) * G.m, top: yMin + r * mods * G.m, end: r === RN - 1 ? crop : yMin + (r + 1) * mods * G.m };
  });
  const sW = Math.min(...rowsOf.flatMap((R) => R.idx.map((ci, j) => ((R.edge(j + 1) - R.edge(j)) * 0.84) / adv[ci])));
  const solveS = (B) => Math.floor(Math.min(sW, ...rowsOf.map((R) => (R.end - R.top - labelZone) / (mt.xh - B)), 760));
  // the crop line sits c = BASE x S above each baseline. Find the least c at which no ink run, or gap between two ink runs, of the "a" is narrower than 12 px on that line, in every column's face
  // (the largest c, so the baselines stay level); S depends on BASE and BASE on S, so they are solved in turn until the crop at the final S holds
  const hasFont = cols.some((c) => faceOf(c).font);   // a face with no readable file is only estimated, so its crop is a plain 0.12
  const cropFor = (S) => Math.max(0.06 * S, ...cols.map((c) => { const f = faceOf(c).font; if (!f) return 0; let cc = 0.06 * S; while (cc < 0.2 * S && narrowest(f, S, cc) < 12) cc += 4; return Math.min(cc, 0.2 * S); }));
  let BASE = hasFont ? 0.06 : 0.12, S = solveS(BASE);
  if (hasFont) for (let it = 0; it < 6; it++) { const c = cropFor(S); if (c <= BASE * S + 0.5) break; BASE = c / S; S = solveS(BASE); }
  const hot = cols.findIndex((c) => c.f === prime && c.wt === dwt) >= 0 ? cols.findIndex((c) => c.f === prime && c.wt === dwt) : cols.findIndex((c) => c.f === prime);
  let stripTop = 0;
  rowsOf.forEach((R, r) => {
    const baseline = R.end + BASE * S, xtop = baseline - mt.xh * S, boxTop = (Sg) => baseline - (Sg * (1 + mt.asc - mt.desc)) / 2;
    const Y0 = r === 0 ? Math.max(R.top, Math.floor((xtop - labelZone) / G.m) * G.m) : R.top;
    if (r === 0) stripTop = Y0;
    body += hair(P, 0, Y0, G.w, 1, C.hair);
    R.idx.forEach((ci, j) => {
      const c = cols[ci], x = R.edge(j), cwid = (j === R.nr - 1 ? G.w : R.edge(j + 1)) - x, on = ci === hot, ink = on ? fc.mark : C.ink, soft = on ? fc.mark : C.t2;
      let s = on ? rect(P, { x, y: Y0, w: cwid, h: R.end - Y0, bg: fc.field }) : '';
      if (j > 0 && !on && ci - 1 !== hot) s += hair(P, x, Y0, 1, R.end - Y0);
      s += nc(rect(P, { id: 'box', x, y: Y0, w: cwid, h: R.end - Y0, st: 'overflow:hidden;', html: `<div style="position:absolute;left:${(cwid - adv[ci] * S) / 2}px;top:${boxTop(S * gk(c)) - Y0}px;line-height:0">${t(P, { id: 'text-c', f: fam(c), x: 0, y: 0, size: S * gk(c), line: S * gk(c), wt: c.wt, ls: 0, c: ink, h: gl(c), st: 'white-space:nowrap;' })}</div>` }));
      s += T(P, { fixed: true, x: x + 20, y: Y0 + 20, w: cwid - 40, size: 12, line: 16, wt: 500, c: ink, html: `<span>${esc(c.nm)}</span> ${num(P, String(c.wt))}`, st: 'white-space:nowrap;' });
      if (faces.length > 1) s += T(P, { id: 'text-d', x: x + 20, y: Y0 + 36, w: cwid - 40, size: 12, line: 16, wt: 400, c: soft, h: ((c.f.info?.note || '').match(/^Shown in (.+?)\. Your font is/) || [])[1] || c.f.fam, st: 'white-space:nowrap;overflow:hidden;' });
      if (c.f.role === 'mono' && c.f.info.role) s += T(P, { id: 'text-e', x: x + 20, y: Y0 + 52, w: cwid - 40, size: 12, line: 16, wt: 400, c: soft, h: clipLines(th, c.f.info.role, 12, cwid - 40, 2) });   // its job, in its own cell
      body += s;
    });
  });
  // the scale row: each step of the book's type scale named with its size, every "Aa" standing on one baseline; cells start on module lines
  const sBase = yMin - 24, mono = faces.find((f) => f.role === 'mono');
  const stepX = a4 ? [1, 3, 4, 5, 6] : [1, 4, 6, 8, 10], stepW = a4 ? [2, 1, 1, 1, 1] : [3, 2, 2, 2, 2];
  // the person's own steps (typeSteps): drawn no bigger than the slot, printed true
  const SC = SCALE[k].map(([nm, z]) => { const u = (th.uiType || []).find((x) => x.name === nm && x.draw !== undefined); return u ? [nm, Math.min(u.draw, z), u.size] : [nm, z, z]; });
  const stepFace = (nm, z) => (nm === 'Display' || nm === 'Title' ? { f: 'd', face: faceFor(th, 'display', dwt), wt: dwt, ls: dispLs(th, z) } : { f: 'b', face: faceFor(th, 'body', nm === 'Label' ? 500 : 400), wt: nm === 'Label' ? 500 : 400, ls: 0 });
  // A4 with three or fewer specimens (one row of narrow cells) would leave a dead band between the scale row and the specimens: the scale is then set as a list, one ruled row per step, filling it
  const listA =a4 && RN === 1 && stripTop - 24 - (rowBottom + 32) > 280;
  if (listA) {
    const top = rowBottom + 32, bottom = stripTop - 24, nat = SC.map(([, z]) => z), pad = (bottom - top - nat.reduce((a, b) => a + b, 0)) / SCALE[k].length;
    let yy = top;
    SC.forEach(([nm, z, tz], i) => {
      const sf = stepFace(nm, z), rh = z + pad;
      body += hair(P, G.m, Math.round(yy), G.w - 2 * G.m, 1, C.hair);
      body += T(P, { fixed: true, x: G.m, y: Math.round(yy + (rh - 16) / 2), size: 12, line: 16, wt: 500, c: C.t2, html: `<span>${nm}</span> ${num(P, String(tz))}`, st: 'white-space:nowrap;' });
      body += nc(t(P, { id: 'aa', f: sf.f, x: 3 * G.m, y: Math.round(yy + (rh - z) / 2), size: z, line: z, wt: sf.wt, ls: sf.ls, c: C.ink, h: 'Aa', st: 'white-space:nowrap;' }));
      yy += rh;
    });
  } else SC.forEach(([nm, z, tz], i) => {
    const x = stepX[i] * G.m, sf = stepFace(nm, z), m = metrics(sf.face);
    body += T(P, { fixed: true, x, y: yMin - 144, w: stepW[i] * G.m - 8, size: 12, line: 16, wt: 500, c: C.t2, html: `<span>${nm}</span> ${num(P, String(tz))}`, st: 'white-space:nowrap;' });
    body += nc(t(P, { id: 'aa-b', f: sf.f, x, y: sBase - (z * (1 + m.asc - m.desc)) / 2, size: z, line: z, wt: sf.wt, ls: sf.ls, c: C.ink, h: 'Aa', st: 'white-space:nowrap;' }));
  });
  body += folio(P, ctx, G, C.ink) + credit(P, ctx, G.m, (a4 ? 1123 - 90.8 / 2 : G.h - G.m / 2) - 8, C.t3);
  return section(g, ctx, C.bone, C.ink, body);
}, 'bone');
