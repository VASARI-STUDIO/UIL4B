// palette, colour-roles (absorbs grounds and ink-ladder) and type (absorbs scale),
// on the 80 px module grid of pages12.js. Everything is drawn from the brand's own data (th.colours, th.roles, th.fonts, th.faceInfo, th.hooks.mark); nothing is invented.
// pages.js spreads PAGES after pages12.js. Helpers that pages12 does not export (the chrome, markHtml) are copied here.
import { t, num, rect, esc, page, C, contrast, CREDIT, demo } from './tokens.js';
import { faceFor, wrap, measure } from '../../08_v2_book/lib/brand/fit.js';
import { GRID, _debug } from './pages12.js';
import { drawPaints, layout } from '../../08_v2_book/lib/brand/logo.js';
import { alphabet } from '../../08_v2_book/lib/brand/shape.js';

export const PAGES = {};
const { markModel, fieldColours } = _debug;
export { markModel };
export const nc = (h) => `<div data-nocheck style="position:absolute;left:0;top:0;width:0;height:0">${h}</div>`;   // drawn art and specimens are not type sizes of the page
const TYPE = { wide: { title: 44, tl: 46, body: 15, bl: 22, lab: 12, ll: 16, lead: 20, leadL: 27 }, a4: { title: 36, tl: 38, body: 13, bl: 20, lab: 12, ll: 16, lead: 18, leadL: 24 } };
const up = (h) => String(h).toUpperCase();
const T = (P, o) => t(P, { id: 'text', f: 'b', line: Math.round(o.size * 1.3), ...o });
const dispWt = (th) => (th.source ? th.type.displayWeight : 500);
const dispLs = (th, s) => (th.source ? th.type.track(s) : -0.03);
const pad2 = (n, total) => String(n).padStart(String(total).length, '0');
const hair = (P, x, y, w, h, c) => rect(P, { x, y, w, h, bg: c || C.hair, cls: 'hl' });

// ---- chrome, copied from pages12.js (running head top-left, folio bottom-right, the Free credit)
import { slotAttr } from '../../08_v2_book/lib/blocks.js';
export function runHead(P, th, G, o) {
  const row = G.m / 2;
  return T(P, { x: G.m, y: row - 8, size: 12, line: 16, wt: 500, c: o.c, fixed: true, id: null, html: `<span${slotAttr(P, { id: 'all.name', h: th.brand.name, x: G.m, w: 240, size: 12, wt: 500 }, 'text')}>${esc(th.brand.name)}</span>${o.part ? `<span${slotAttr(P, { id: 'all.section-' + String(o.part).toLowerCase().replace(/[^a-z0-9]+/g, '-'), h: o.part, x: G.m, w: 300, size: 12, wt: 400 }, 'text')} style="color:${o.c2 || o.c};font-weight:400">${esc(o.part)}</span>` : ''}`, st: 'display:flex;gap:16px;white-space:nowrap;' });
}
export const folio = (P, ctx, G, colour, inset = G.m) => ctx.single ? '' : t(P, { fixed: true, f: 'm', right: G.w - inset, y: (G === GRID.wide ? G.h - G.m / 2 : 1123 - 90.8 / 2) - 8, size: 12, line: 16, wt: 400, c: colour, h: `${pad2(ctx.folio, ctx.total)} / ${ctx.total}` });
const credit = (P, ctx, x, y, colour) => (ctx.free ? T(P, { fixed: true, x, y, size: 12, line: 16, wt: 500, c: colour, h: CREDIT }) : '');
export const section = (g, ctx, bg, ink, body) => `<section class="pg" data-id="${ctx.id}" style="width:${g.w}px;height:${g.h}px;background:${bg};color:${ink}">${body}</section>`;
export const partName = (ctx) => (ctx.sections || []).find((s) => s.n === ctx.secN)?.name || '';
// the mark from the brand's hook, re-boxed to the ink's own bounding box (as in pages12.js)
function markHtml(th, M, h, fg, id) {
  const b = M.bbox, w = (h * b.w) / b.h;
  // a drawing of several colours keeps those that read on the field, with no plate behind it; the rest take the mark's colour
  if (th.source && th.logo?.svg && th.logo.mono === false && !M.est) return drawPaints(th.logo.svg, { vb: b, w, h, fg, ground: fg === C.ink || fg === C.accent ? C.bone : C.accent, uid: id });
  return th.hooks.mark(h, fg, fg, id).replace(/<svg[^>]*>/i, (o) => o.replace(/\swidth="[^"]*"/, ` width="${w}"`).replace(/\sheight="[^"]*"/, ` height="${h}"`).replace(/viewBox="[^"]*"/, `viewBox="${b.x} ${b.y} ${b.w} ${b.h}"`));
}
// a whole mark of height h with its top-left at (x, y); `box` is the square (side) it is centred in when given
export const markAt = (P, th, M, x, y, h, fg, id, box) => {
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
export function titleBlock(P, th, text, g, G, top, w) {
  const Ty = TYPE[g.a4 ? 'a4' : 'wide'], face = faceFor(th, 'display', dispWt(th)), ww = w / (face.approx ? 1.15 : 1);
  const n = Math.min(2, wrap(text, face, Ty.title, ww, dispLs(th, Ty.title)).length), h = n * Ty.tl;
  return { html: T(P, { id: 'text', f: 'd', x: G.m, y: top, w, size: Ty.title, line: Ty.tl, wt: dispWt(th), ls: dispLs(th, Ty.title), c: C.ink, h: text, st: n === 1 ? 'white-space:nowrap;' : '' }), h };
}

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
  const fz = a4 ? Ty.body : 18, fl = a4 ? Ty.bl : 24, lz = a4 ? 12 : 16, ll = a4 ? 16 : 20;   // the wide page's small print reads on a tablet
  let fy = ruleY + 16, rowBottom = fy;
  facts.forEach(([label, val, lit], i) => {
    const cx = G.m + (i % perRow) * cw, cy = fy + Math.floor(i / perRow) * (a4 ? 64 : 0);
    body += T(P, { id: 'label', x: cx, y: cy, size: lz, line: ll, wt: 500, c: C.t2, h: label });
    const text = lit ? val : clipLines(th, val, fz, tw, 3), n = lit ? Math.max(1, ...[Math.ceil((val.length * lz * 0.608) / tw)], prime.info.link ? 0 : prime.files.length) : nLinesC(th, text, fz, tw);
    body += lit ? t(P, { id: 'text', f: 'm', x: cx, y: cy + ll + 4, w: tw, size: a4 ? 12 : 15, line: ll, wt: 400, c: C.ink, h: text, st: 'overflow-wrap:anywhere;' }) : T(P, { id: 'text-b', x: cx, y: cy + ll + 4, w: tw, size: fz, line: fl, wt: 400, c: C.ink, h: text });
    rowBottom = Math.max(rowBottom, cy + ll + 4 + (lit ? n * ll : n * fl));
  });
  // the scale's steps, the person's own sizes printed true
  const steps = SCALE[k].map(([nm, z]) => { const u = (th.uiType || []).find((x) => x.name === nm && x.draw !== undefined); return u ? [nm, Math.min(u.draw, z), u.size] : [nm, z, z]; });
  if (th.source && !a4) {   // the heading face's "Aa" on the field, each face's whole alphabet beside it, and the scale along the foot
    const top = Math.max(268, Math.round(rowBottom + 20)), h = 564 - top, fw = 400, x0 = fw + 40, aw = G.w - G.m - x0, big = faceFor(th, 'display', dwt), z = Math.min(300, h, (320 * 100) / measure('Aa', big, 100, 0)), mb = metrics(big), base = Math.round(top + h / 2 + z * 0.35);
    body += rect(P, { x: 0, y: top, w: fw, h, bg: fc.field }) + nc(t(P, { id: 'aa', f: 'd', x: G.m, y: base - (z * (1 + mb.asc - mb.desc)) / 2, size: z, line: z, wt: dwt, ls: 0, c: fc.mark, h: 'Aa', st: 'white-space:nowrap;' }));
    const n = faces.length, part = faces.map((f, i) => (i ? 1 : n > 1 ? 1.25 : 1)), sum = part.reduce((a, b) => a + b, 0); let y = top;
    faces.forEach((f, i) => {
      const fh = (h * part[i]) / sum, wt = i ? 400 : dwt, ff = f.role === 'display' ? 'd' : f.role === 'mono' ? 'm' : 'b', shown = ((f.info?.note || '').match(/^Shown in (.+?)\. Your font is/) || [])[1] || f.fam, A = alphabet(th, f.role, wt, aw - 230, fh - 20, { max: 60, lead: 1.12 });
      if (i) body += hair(P, x0, Math.round(y), aw, 1, C.hair);
      const ty = Math.round(y + (i ? 12 : 0));
      body += T(P, { id: 'text-d', x: x0, y: ty, w: 214, size: 18, line: 24, wt: 600, c: C.ink, h: shown }) + T(P, { fixed: true, x: x0, y: ty + 24, w: 214, size: 14, line: 20, wt: 400, c: C.t1, html: f.weights.slice(0, 4).map(([v, nm]) => `<span>${esc(nm)}</span> ${num(P, String(v))}`).join(', ') });
      body += nc(t(P, { fixed: true, f: ff, x: x0 + 230, y: ty - 3, size: A.size, line: A.line, wt, ls: 0, c: C.ink, st: 'white-space:nowrap;', html: A.rows.map(esc).join('<br>') }));
      y += fh;
    });
    const sf = (nm) => (nm === 'Display' || nm === 'Title' ? { f: 'd', role: 'display', wt: dwt } : { f: 'b', role: 'body', wt: nm === 'Label' ? 500 : 400 }), at = [0, 0.28, 0.49, 0.67, 0.84];
    steps.forEach(([nm, q, tz], i) => {
      const o = sf(nm), mm = metrics(faceFor(th, o.role, o.wt)), x = G.m + Math.round(at[i] * w);
      body += nc(t(P, { id: 'aa-b', f: o.f, x, y: 664 - (q * (1 + mm.asc - mm.desc)) / 2, size: q, line: q, wt: o.wt, ls: 0, c: C.ink, h: 'Aa', st: 'white-space:nowrap;' }));
      const ax = x + (measure('Aa', faceFor(th, o.role, o.wt), q, 0) + 14);
      body += T(P, { fixed: true, x: ax, y: 646, size: 16, line: 20, wt: 500, c: C.t2, html: `<span>${nm}</span> ${num(P, String(tz))}`, st: 'white-space:nowrap;' });
    });
    body += folio(P, ctx, G, C.ink) + credit(P, ctx, G.m, G.h - G.m / 2 - 8, C.t3);
    return section(g, ctx, C.bone, C.ink, body);
  }
  // the columns: one large "a" per weight that has a file, in each face, standing whole on a line of its own
  const cols = [];
  faces.forEach((f) => f.weights.forEach(([wt, nm]) => cols.push({ f, wt, nm })));
  cols.splice(a4 ? 6 : 8);
  // A4 with more than three columns sets them in two rows, so the glyphs can be larger and there is no dead band between the facts and the specimens
  const n = cols.length, MODS = a4 ? 10 : 16, crop = a4 ? 13 * G.m : 652, RN = a4 && n > 3 ? 2 : 1, per = Math.ceil(n / RN);
  const fam = (c) => (c.f.role === 'display' ? 'd' : c.f.role === 'mono' ? 'm' : 'b');
  const faceOf = (c) => faceFor(th, c.f.role, c.wt);
  const gl = (c) => (c.f.role === 'mono' ? '0' : 'a'), gk = (c) => (c.f.role === 'mono' ? 0.73 : 1);   // the mono column shows its slashed zero (its "a" looks like the other faces'), scaled so the digit stands as tall as their x-height
  const adv = cols.map((c) => measure(gl(c), faceOf(c), 1, 0) * gk(c));
  const mt = metrics(faceOf(cols[0])), labelZone = a4 ? 78 : 88;
  const yMin = a4 ? Math.ceil((rowBottom + 160) / G.m) * G.m : rowBottom + 148;   // the scale row sits between the facts and the specimens, in the 144 px above yMin - 8
  const rowsOf = Array.from({ length: RN }, (_, r) => {
    const idx = cols.map((c, i) => i).slice(r * per, (r + 1) * per), nr = idx.length, mods = Math.round((crop - yMin) / G.m / RN);
    return { idx, nr, edge: (j) => Math.round((j * MODS) / nr) * G.m, top: yMin + r * mods * G.m, end: r === RN - 1 ? crop : yMin + (r + 1) * mods * G.m };
  });
  const sW = Math.min(...rowsOf.flatMap((R) => R.idx.map((ci, j) => ((R.edge(j + 1) - R.edge(j)) * 0.84) / adv[ci])));
  const solveS = (B) => Math.floor(Math.min(sW, ...rowsOf.map((R) => (R.end - R.top - labelZone) / (mt.xh - B)), 760));
  // each letter stands BASE x S above the foot of its cell
  const BASE = -0.13, S = solveS(BASE);
  const hot = cols.findIndex((c) => c.f === prime && c.wt === dwt) >= 0 ? cols.findIndex((c) => c.f === prime && c.wt === dwt) : cols.findIndex((c) => c.f === prime);
  let stripTop = 0; const cz = a4 ? 12 : n > 6 ? 13 : 16;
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
      s += T(P, { fixed: true, x: x + 20, y: Y0 + 16, w: cwid - 24, size: cz, line: ll, wt: 500, c: ink, html: `<span>${esc(c.nm)}</span> ${num(P, String(c.wt))}`, st: 'white-space:nowrap;' });
      if (faces.length > 1) s += T(P, { id: 'text-d', x: x + 20, y: Y0 + 16 + ll, w: cwid - 24, size: cz, line: ll, wt: 400, c: soft, h: ((c.f.info?.note || '').match(/^Shown in (.+?)\. Your font is/) || [])[1] || c.f.fam, st: 'white-space:nowrap;overflow:hidden;' });
      if (c.f.role === 'mono' && c.f.info.role) s += T(P, { id: 'text-e', x: x + 20, y: Y0 + 16 + 2 * ll, w: cwid - 24, size: cz, line: ll, wt: 400, c: soft, h: clipLines(th, c.f.info.role, cz, cwid - 24, 1) });   // its job, in its own cell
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
    body += T(P, { fixed: true, x, y: a4 ? yMin - 144 : yMin - 136, w: stepW[i] * G.m - 8, size: lz, line: ll, wt: 500, c: C.t2, html: `<span>${nm}</span> ${num(P, String(tz))}`, st: 'white-space:nowrap;' });
    body += nc(t(P, { id: 'aa-b', f: sf.f, x, y: sBase - (z * (1 + m.asc - m.desc)) / 2, size: z, line: z, wt: sf.wt, ls: sf.ls, c: C.ink, h: 'Aa', st: 'white-space:nowrap;' }));
  });
  body += folio(P, ctx, G, C.ink) + credit(P, ctx, G.m, (a4 ? 1123 - 90.8 / 2 : G.h - G.m / 2) - 8, C.t3);
  return section(g, ctx, C.bone, C.ink, body);
}, 'bone');
