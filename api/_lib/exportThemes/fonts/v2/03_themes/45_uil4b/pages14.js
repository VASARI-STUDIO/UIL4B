// Full Scale batch FS-C (RESTYLE_PLAN.md, ART_DIRECTION.md section 7 rows 9 to 11): palette, colour-roles (absorbs grounds and ink-ladder) and type (absorbs scale),
// on the 80 px module grid of pages12.js. Everything is drawn from the brand's own data (th.colours, th.roles, th.fonts, th.faceInfo, th.hooks.mark); nothing is invented.
// pages.js spreads PAGES after pages12.js. Helpers that pages12 does not export (the chrome, markHtml) are copied here.
import { t, num, rect, esc, page, C, contrast, CREDIT, demo } from './tokens.js';
import { faceFor, wrap, measure } from '../../08_v2_book/lib/brand/fit.js';
import { GRID, _debug } from './pages12.js';

export const PAGES = {};
const { markModel, fieldColours } = _debug;
const nc = (h) => `<div data-nocheck style="position:absolute;left:0;top:0;width:0;height:0">${h}</div>`;   // drawn art and specimens are not type sizes of the page
const TYPE = { wide: { title: 44, tl: 46, body: 15, bl: 22, lab: 12, ll: 16 }, a4: { title: 36, tl: 38, body: 13, bl: 20, lab: 12, ll: 16 } };
const up = (h) => String(h).toUpperCase();
const T = (P, o) => t(P, { f: 'b', line: Math.round(o.size * 1.3), ...o });
const dispWt = (th) => (th.source ? th.type.displayWeight : 500);
const dispLs = (th, s) => (th.source ? th.type.track(s) : -0.03);
const pad2 = (n, total) => String(n).padStart(String(total).length, '0');
const hair = (P, x, y, w, h, c) => rect(P, { x, y, w, h, bg: c || C.hair, cls: 'hl' });

// ---- chrome, copied from pages12.js (running head top-left, folio bottom-right, the Free credit)
function runHead(P, th, G, o) {
  const row = G.m / 2;
  return T(P, { x: G.m, y: row - 8, size: 12, line: 16, wt: 500, c: o.c, html: `<span>${esc(th.brand.name)}</span>${o.part ? `<span style="color:${o.c2 || o.c};font-weight:400">${esc(o.part)}</span>` : ''}`, st: 'display:flex;gap:16px;white-space:nowrap;' });
}
const folio = (P, ctx, G, colour) => t(P, { f: 'm', right: G.w - G.m, y: (G === GRID.wide ? G.h - G.m / 2 : 1123 - 90.8 / 2) - 8, size: 12, line: 16, wt: 400, c: colour, h: `${pad2(ctx.folio, ctx.total)} / ${ctx.total}` });
const credit = (P, ctx, x, y, colour) => (ctx.free ? T(P, { x, y, size: 12, line: 16, wt: 500, c: colour, h: CREDIT }) : '');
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
  return box ? rect(P, { x, y, w: box, h: box, html: `<div style="position:absolute;left:${(box - w) / 2}px;top:${(box - h) / 2}px;line-height:0">${markHtml(th, M, h, fg, id)}</div>` })
    : rect(P, { x, y, w, h, html: `<div style="position:absolute;left:0;top:0;line-height:0">${markHtml(th, M, h, fg, id)}</div>` });
};
// the ink for a colour: the book's ink or bone when either holds 4.5:1, else the best of a few
const inkOn = (hex) => {
  for (const c of [C.ink, C.bone]) if (contrast(hex, c) >= 4.5) return c;
  return [C.ink, C.bone, C.white, C.night, C.darkText].sort((a, b) => contrast(hex, b) - contrast(hex, a))[0];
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
// a title at 44 (36 on A4): one line when it fits, else balanced on two. Returns { html, h }
function titleBlock(P, th, text, g, G, top, w) {
  const Ty = TYPE[g.a4 ? 'a4' : 'wide'], face = faceFor(th, 'display', dispWt(th)), ww = w / (face.approx ? 1.15 : 1);
  const n = Math.min(2, wrap(text, face, Ty.title, ww, dispLs(th, Ty.title)).length), h = n * Ty.tl;
  return { html: T(P, { f: 'd', x: G.m, y: top, w, size: Ty.title, line: Ty.tl, wt: dispWt(th), ls: dispLs(th, Ty.title), c: C.ink, h: text, st: n === 1 ? 'white-space:nowrap;' : '' }), h };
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
  const cols = th.colours.map((c) => ({ ...c, hex: up(c.hex) })), given = !own || th.source.colours.every((c) => Number.isFinite(c.share));
  const order = cols.map((c, i) => ({ ...c, i })).sort((x, y) => (Number(y.share) || 0) - (Number(x.share) || 0) || x.i - y.i);
  const cap = a4 ? 4 : 6;
  let bandsOwn = order.slice(0, cap), rest = order.slice(cap);
  if (rest.length === 1) { bandsOwn = bandsOwn.concat(rest); rest = []; }   // a lone leftover is just another band
  const bands = bandsOwn.map((c) => ({ c, share: Number(c.share) || 0 }));
  if (rest.length) bands.push({ rows: rest, share: rest.reduce((s, c) => s + (Number(c.share) || 0), 0) });
  const MODS = a4 ? 10 : 16, widths = snap(bands.map((b) => b.share), MODS, 2);
  const unit = G.m, R = { y: a4 ? 4 * G.m : 2 * G.m }; R.h = G.h - R.y;
  const limit = a4 ? 13 * G.m : 8 * G.m;   // the foot row holds the folio; nothing else of the page sits in it
  const jobOf = (c) => (own ? c.role || '' : (th.rules.colours.find((r) => r.name === c.name && r.of == null)?.job ?? c.role) || '');
  const guard = (c, html) => (up(c.hex) === up(C.hi || '') ? demo('hi', html) : html);

  // a cell: the colour filled, its Block of the mark (or a small mark in a row), then name, hex, role and share at the foot
  function cell(c, x, y, w, h, o) {
    const ink = inkOn(c.hex), tw = w - 40, job = jobOf(c), share = `${given ? '' : 'Suggested '}${Number(c.share) || 0}%`;
    const nL = Math.min(2, nLines(th, c.name, Ty.body, tw, 600)), jL = job ? Math.min(3, nLines(th, job, Ty.lab, tw)) : 0;
    const stack = nL * Ty.bl + 4 + Ty.ll + (jL ? 4 + jL * Ty.ll : 0) + 4 + Ty.ll, bottom = Math.min(y + h, limit) - 20, top = o.block ? bottom - stack : Math.max(bottom - stack, y + 20);
    let s = rect(P, { x, y, w, h, bg: c.hex });
    if (o.block) {
      const side = Math.min(w, Math.floor((top - y - 20) / unit) * unit);
      if (side >= unit) { const mh = Math.min(side * 0.5, (side * 0.5 * M.bbox.h) / M.bbox.w); s += nc(markAt(P, th, M, x, y, mh, ink, 'p' + o.n, side)); }
    } else if (top - (y + 20 + 32) >= 8) s += nc(markAt(P, th, M, x + 20, y + 20, 32, ink, 'p' + o.n));
    let yy = top;
    s += T(P, { x: x + 20, y: yy, w: tw, size: Ty.body, line: Ty.bl, wt: 600, c: ink, h: c.name, st: `max-height:${nL * Ty.bl}px;overflow:hidden;` }); yy += nL * Ty.bl + 4;
    s += t(P, { f: 'm', x: x + 20, y: yy, size: 12, line: Ty.ll, wt: 400, c: ink, h: c.hex }); yy += Ty.ll;
    if (jL) { s += T(P, { x: x + 20, y: yy + 4, w: tw, size: Ty.lab, line: Ty.ll, wt: 400, c: ink, h: job }); yy += 4 + jL * Ty.ll; }
    s += T(P, { x: x + 20, y: yy + 4, w: tw, size: Ty.lab, line: Ty.ll, wt: 500, c: ink, h: share });
    return guard(c, s);
  }
  let body = '', x = 0, prev = null, lastC = null, firstC = null;
  bands.forEach((b, i) => {
    const bw = widths[i] * unit, w = i === bands.length - 1 ? G.w - x : bw;
    if (b.c) {
      body += cell(b.c, x, R.y, w, R.h, { block: true, n: i });
      if (i === 0) firstC = b.c; lastC = b.c;
      if (contrast(b.c.hex, C.bone) < 1.5) body += hair(P, x, R.y, w, 1);
      if (prev && contrast(b.c.hex, prev) < 1.5) body += hair(P, x, R.y, 1, R.h);
      prev = b.c.hex;
    } else {   // the rest share one band as rows, split on module lines
      const mods = a4 ? 10 : 7, kRows = b.rows.length, base = Math.floor(mods / kRows), extra = mods - base * kRows;
      let cy = R.y;
      b.rows.forEach((c, j) => {
        const rh = (base + (j < extra ? 1 : 0)) * unit, h = j === kRows - 1 ? G.h - cy : rh;
        body += cell(c, x, cy, w, h, { block: false, n: i * 10 + j });
        if (j > 0 && contrast(c.hex, b.rows[j - 1].hex) < 1.5) body += hair(P, x, cy, w, 1);
        if (j === 0 && contrast(c.hex, C.bone) < 1.5) body += hair(P, x, cy, w, 1);
        cy += rh; lastC = c;
      });
      if (prev && contrast(b.rows[0].hex, prev) < 1.5) body += hair(P, x, R.y, 1, R.h);
    }
    x += bw;
  });
  const title = titleBlock(P, th, ctx.title, g, G, a4 ? 1.35 * G.m : 97 - (0), a4 ? G.w - 2 * G.m : 1120);
  // chrome: the running head and title sit on the Bone sheet above the bands; the folio and the credit sit on the colour under them
  body += runHead(P, th, G, { part: partName(ctx), c: C.ink, c2: C.t3 }) + title.html;
  body += folio(P, ctx, G, inkOn(lastC.hex)) + credit(P, ctx, 20, (a4 ? 1123 - 90.8 / 2 : G.h - G.m / 2) - 8, inkOn(firstC.hex));
  return section(g, ctx, C.bone, C.ink, body);
}, 'bone');

// ============================================================ colour-roles
const ratioTxt = (r) => (r >= 10 ? r.toFixed(1) : r.toFixed(2));
const gradeOf = (r) => (r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'Large' : 'Fail');
// the name a role colour goes by: the sample's from its rules sheet, a customer's from their palette, else it is derived
const palName = (th, hex) => (th.pal?.all || []).find((c) => up(c.hex) === up(hex))?.name || null;
const roleName = (th, mode, key, hex) => (th.source ? palName(th, hex) || 'Derived' : th.rules.roles[mode][key]);
PAGES['colour-roles'] = page((P, g, ctx, th) => {
  const a4 = g.a4, k = a4 ? 'a4' : 'wide', G = GRID[k], Ty = TYPE[k], M = markModel(th), B = th.brand;
  const sets = [{ mode: 'light', word: 'Light', R: th.roles.light }, { mode: 'dark', word: 'Dark', R: th.roles.dark }];
  const split = a4 ? { y: [0, 7 * G.m], h: [7 * G.m, G.h - 7 * G.m] } : null;
  const rowH = a4 ? 28 : 30, limit = a4 ? 13 * G.m : 8 * G.m;
  const title = titleBlock(P, th, ctx.title, g, G, a4 ? 1.35 * G.m : 97, a4 ? G.w - 2 * G.m : 480);
  const lead = a4 ? 18 : 20, leadL = a4 ? 24 : 27, markH = a4 ? 40 : 48;
  let body = '';
  sets.forEach((S, si) => {
    const R = S.R, x0 = a4 ? G.m : si === 0 ? G.m : 9 * G.m, w = a4 ? G.w - 2 * G.m : 480;
    const hy = a4 ? (si === 0 ? 0 : 7 * G.m) : 0, hh = a4 ? (si === 0 ? 7 * G.m : G.h - 7 * G.m) : G.h, hx = a4 ? 0 : si === 0 ? 0 : 8 * G.m, hw = a4 ? G.w : 8 * G.m;
    body += rect(P, { x: hx, y: hy, w: hw, h: hh, bg: R.surface });
    // the same lockup, line and paragraph on each set
    let y = a4 ? (si === 0 ? title.h + 1.35 * G.m + 28 : 7 * G.m + 44) : 192;
    const nm = B.name, nameW = w - Math.round((markH * M.bbox.w) / M.bbox.h) - 16, nL = Math.min(2, nLines(th, nm, lead, nameW, 500)), lockH = Math.max(markH, nL * leadL);
    body += nc(markAt(P, th, M, x0, y + (lockH - markH) / 2, markH, R.text, `r${si}`));
    body += T(P, { x: x0 + Math.round((markH * M.bbox.w) / M.bbox.h) + 16, y: y + (lockH - nL * leadL) / 2, w: nameW, size: lead, line: leadL, wt: 500, c: R.text, h: nm });
    y += lockH + (a4 ? 20 : 24);
    if (B.line) { const n = Math.min(2, nLines(th, B.line, lead, w)); body += T(P, { x: x0, y, w, size: lead, line: leadL, wt: 400, c: R.text, h: B.line }); y += n * leadL + (a4 ? 14 : 16); }
    const para = clipLines(th, sentence(B.description), Ty.body, a4 ? 560 : 440, a4 ? 2 : 3);
    if (para) { const n = nLines(th, para, Ty.body, a4 ? 560 : 440); body += T(P, { x: x0, y, w: a4 ? 560 : 440, size: Ty.body, line: Ty.bl, wt: 400, c: R.textSoft, h: para }); y += n * Ty.bl + 12; }
    const cap = clipLines(th, sentence(B.audience), Ty.lab, a4 ? 560 : 440, 1);
    if (cap) body += T(P, { x: x0, y, w: a4 ? 560 : 440, size: Ty.lab, line: Ty.ll, wt: 400, c: R.quiet, h: cap });
    // the contrast table: one row per pair drawn, aligned at the foot of the set
    const rows = [
      { label: `${S.word} surface`, key: 'surface', hex: R.surface, val: num(P, up(R.surface)) },
      ...[['Text on surface', 'text'], ['Soft text on surface', 'textSoft'], ['Quiet text on surface', 'quiet']].map(([label, key]) => { const r = contrast(R[key], R.surface); return { label, key, hex: R[key], val: `${num(P, ratioTxt(r))} ${gradeOf(r)}` }; }),
    ];
    const tTop = (a4 ? (si === 0 ? 7 * G.m - 32 : limit - 24) : limit - 24) - rows.length * rowH, nameX = x0 + (a4 ? 190 : 180);
    rows.forEach((r, i) => {
      const ry = tTop + i * rowH;
      body += hair(P, x0, ry, w, 1, R.border);
      body += T(P, { x: x0, y: ry, size: 12, line: rowH, wt: 500, c: R.text, h: r.label, st: 'white-space:nowrap;' });
      body += T(P, { x: nameX, y: ry, w: x0 + w - nameX - 90, size: 12, line: rowH, wt: 400, c: R.textSoft, h: roleName(th, S.mode, r.key, r.hex), st: 'white-space:nowrap;overflow:hidden;' });
      body += T(P, { right: x0 + w, y: ry, size: 12, line: rowH, wt: 400, c: R.text, html: r.val, st: 'white-space:nowrap;' });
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
    out.push({ fam, role, info: i, weights: ws.map((w) => [w, names.get(w) || WNAME[w] || String(w)]), files: [...new Set(files.map((x) => base(x.file)))] });
  });
  return out;
}
// where the glyph sits: its box has line-height equal to its size, so the baseline is (1 + ascent - descent) / 2 down from the top
function metrics(face) {
  const f = face.font;
  if (f && f.unitsPerEm) { const u = f.unitsPerEm; return { asc: f.ascender / u, desc: Math.abs(f.descender) / u, xh: f.tables?.os2?.sxHeight ? f.tables.os2.sxHeight / u : 0.52 }; }
  return { asc: 0.95, desc: 0.25, xh: 0.52 };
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
  const facts = [['Job', prime.info.role], ['Source', prime.info.source], ['Licence', prime.info.licence], prime.info.link ? ['Link', prime.info.link, true] : prime.files.length ? ['Files', prime.files.join(' '), true] : null].filter((f) => f && f[1]);
  const perRow = a4 ? 2 : Math.max(1, facts.length), cw = (w + (a4 ? 24 : 0)) / perRow, tw = Math.floor(cw - 24);
  let fy = ruleY + 16, rowBottom = fy;
  facts.forEach(([label, val, lit], i) => {
    const cx = G.m + (i % perRow) * cw, cy = fy + Math.floor(i / perRow) * (a4 ? 64 : 0);
    body += T(P, { x: cx, y: cy, size: 12, line: 16, wt: 500, c: C.t2, h: label });
    const text = lit ? val : clipLines(th, val, Ty.body, tw, 3), n = lit ? Math.max(1, Math.ceil((val.length * 7.3) / tw)) : nLines(th, text, Ty.body, tw);
    body += lit ? t(P, { f: 'm', x: cx, y: cy + 20, w: tw, size: 12, line: 16, wt: 400, c: C.ink, h: text, st: 'overflow-wrap:anywhere;' }) : T(P, { x: cx, y: cy + 20, w: tw, size: Ty.body, line: Ty.bl, wt: 400, c: C.ink, h: text });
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
  const adv = cols.map((c) => measure('a', faceOf(c), 1, 0));
  const mt = metrics(faceOf(cols[0])), BASE = 0.06, labelZone = 78;
  const yMin = Math.ceil((rowBottom + 24) / G.m) * G.m;
  const rowsOf = Array.from({ length: RN }, (_, r) => {
    const idx = cols.map((c, i) => i).slice(r * per, (r + 1) * per), nr = idx.length, mods = Math.round((crop - yMin) / G.m / RN);
    return { idx, nr, edge: (j) => Math.round((j * MODS) / nr) * G.m, top: yMin + r * mods * G.m, end: r === RN - 1 ? crop : yMin + (r + 1) * mods * G.m };
  });
  const sW = Math.min(...rowsOf.flatMap((R) => R.idx.map((ci, j) => ((R.edge(j + 1) - R.edge(j)) * 0.84) / adv[ci]))), sV = Math.min(...rowsOf.map((R) => (R.end - R.top - labelZone) / (mt.xh - BASE)));
  const S = Math.floor(Math.min(sW, sV, 760));
  const hot = cols.findIndex((c) => c.f === prime && c.wt === dwt) >= 0 ? cols.findIndex((c) => c.f === prime && c.wt === dwt) : cols.findIndex((c) => c.f === prime);
  rowsOf.forEach((R, r) => {
    const baseline = R.end + BASE * S, xtop = baseline - mt.xh * S, boxTop = baseline - (S * (1 + mt.asc - mt.desc)) / 2;
    const Y0 = r === 0 ? Math.max(R.top, Math.floor((xtop - labelZone) / G.m) * G.m) : R.top;
    body += hair(P, 0, Y0, G.w, 1, C.hair);
    R.idx.forEach((ci, j) => {
      const c = cols[ci], x = R.edge(j), cwid = (j === R.nr - 1 ? G.w : R.edge(j + 1)) - x, on = ci === hot, ink = on ? fc.mark : C.ink, soft = on ? fc.mark : C.t2;
      let s = on ? rect(P, { x, y: Y0, w: cwid, h: R.end - Y0, bg: fc.field }) : '';
      if (j > 0 && !on && ci - 1 !== hot) s += hair(P, x, Y0, 1, R.end - Y0);
      s += nc(rect(P, { x, y: Y0, w: cwid, h: R.end - Y0, st: 'overflow:hidden;', html: `<div style="position:absolute;left:${(cwid - adv[ci] * S) / 2}px;top:${boxTop - Y0}px;line-height:0">${t(P, { f: fam(c), x: 0, y: 0, size: S, line: S, wt: c.wt, ls: 0, c: ink, h: 'a', st: 'white-space:nowrap;' })}</div>` }));
      s += T(P, { x: x + 20, y: Y0 + 20, w: cwid - 40, size: 12, line: 16, wt: 500, c: ink, html: `<span>${esc(c.nm)}</span> ${num(P, String(c.wt))}`, st: 'white-space:nowrap;' });
      if (faces.length > 1) s += T(P, { x: x + 20, y: Y0 + 36, w: cwid - 40, size: 12, line: 16, wt: 400, c: soft, h: c.f.fam, st: 'white-space:nowrap;overflow:hidden;' });
      body += s;
    });
  });
  body += folio(P, ctx, G, C.ink) + credit(P, ctx, G.m, (a4 ? 1123 - 90.8 / 2 : G.h - G.m / 2) - 8, C.t3);
  return section(g, ctx, C.bone, C.ink, body);
}, 'bone');
