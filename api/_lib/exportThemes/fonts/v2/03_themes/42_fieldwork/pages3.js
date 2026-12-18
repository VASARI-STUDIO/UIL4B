// Fieldwork part 3 (check pass): words, proportion, scale and type in use (A4). These replace library pages that only had Fieldwork's head and foot swapped in.
// Same rules as pages.js: modules on the grid, a colour field per module, flush left, clauses numbered by section.page.item, mono for every value.
import { defaults } from '../../08_v2_book/lib/pages.js';
import { rect, t, hr, kit, C, tn, clause, rows, fwFrame, wrapLib, meter, fieldOf, esc } from './tokens.js';
import { lg, heat, inkTint } from './pages4.js';
import { fitDisplay, faceFor, measure, wrap } from '../../08_v2_book/lib/brand/fit.js';

// A clause with its body under it: rule, number, title, then the text at the body size.
const clauseBody = (P, o) => clause(P, o) + t(P, { id: 'body', x: o.x, y: o.y + 40, w: o.w, size: o.size ?? P.g.body.size, line: 24, c: (o.T || P.T).ink, h: o.body });

// ---------------------------------------------------------------- words: five clauses 1.4.1 to 1.4.5. The line to write in a Butter field, the line not to write struck through, the reason as the body
export function words(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, W = theme.brand.words, T = tn(C.butter), pitch = a4 ? 176 : 104, y0 = 128;
  const strike = 'text-decoration:line-through;text-decoration-thickness:1px;';
  let s = '';
  if (!a4) [['Clause', 0], ['Write', 1], ['Not', 5], ['Because', 8]].forEach(([h, c]) => { s += t(P, { id: 'text', f: 'm', x: g.col(c), y: 96, size: 12, c: 'quiet', h }); });
  // R5e: a chip is its text plus 16 px of height (8 above, 8 below the 32 px lines) and its widest line plus 32 px of width, never a fixed box. The line count comes from measuring the face.
  const bf = faceFor(theme, 'body', 400), cmax = a4 ? g.span(5) : g.span(4);
  W.forEach((r, i) => {
    const y = y0 + i * pitch, ln = wrap(r.write, bf, g.lead.size, cmax - 32), cw = Math.min(cmax, Math.ceil(Math.max(...ln.map((l) => measure(l, bf, g.lead.size)))) + 32), ch = ln.length * g.lead.line + 16;
    s += hr(P, g.col(0), y, g.inner, 'ink') + t(P, { fixed: true, f: 'm', x: g.col(0), y: y + (a4 ? 12 : 24), size: 12, c: 'quiet', h: `${ctx.secNo}.${i + 1}` });
    s += rect(P, { x: g.col(1), y: y + 8, w: cw, h: ch, bg: C.butter });
    s += t(P, { id: 'write', x: g.col(1) + 16, y: y + 16, w: cw - 32, size: g.lead.size, line: g.lead.line, c: T.ink, h: r.write });
    if (!a4) {
      s += t(P, { id: 'not', x: g.col(5), y: y + 20, w: g.span(3), size: g.body.size, line: 24, c: 'quiet', st: strike, h: r.not });
      s += t(P, { id: 'why', x: g.col(8), y: y + 20, w: g.span(4), size: g.body.size, line: 24, h: r.why });
    } else {
      const ny = y + 8 + ch + 16;
      s += t(P, { id: 'not-b', f: 'm', x: g.col(0), y: ny + 4, size: 12, c: 'quiet', h: 'Not' }) + t(P, { id: 'not-c', x: g.col(1), y: ny, w: g.span(5), size: g.body.size, line: 24, c: 'quiet', st: strike, h: r.not });
      s += t(P, { id: 'because', f: 'm', x: g.col(0), y: ny + 36, size: 12, c: 'quiet', h: 'Because' }) + t(P, { id: 'why-b', x: g.col(1), y: ny + 32, w: g.span(5), size: g.body.size, line: 24, h: r.why });
    }
  });
  return fwFrame(P, s, { sz: a4 ? 22 : 24 });
}

// ---------------------------------------------------------------- proportion: a measured field. One bar a colour, its height the colour's real share of the surface, on a 0 to 40 axis
export function proportion(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, T = tn(C.moss), cs = [...theme.colours].sort((x, y) => y.share - x.share);
  const tot = cs.reduce((a, c) => a + c.share, 0), x0 = g.col(0) + (a4 ? 40 : 48), slot = Math.floor(((a4 ? g.right : g.col(7) + g.span(1)) - x0) / cs.length), bw = slot - 16;
  const k = a4 ? 14 : 12, top = a4 ? 152 : 144, y0 = top + 40 * k, ink = P.T.ink;
  let s = t(P, { id: 'share-of-the', f: 'm', x: g.col(0), y: 96, size: 12, c: 'quiet', h: 'Share of the surface, %' });
  for (let v = 0; v <= 40; v += 5) {
    const yy = y0 - v * k;
    if (v) s += hr(P, x0 - 8, yy, slot * cs.length - 8, P.T.hair);
    s += t(P, { id: 'string', f: 'm', right: x0 - 16, base: yy + 4, size: 12, c: ink, h: String(v) });
  }
  cs.forEach((c, i) => {
    const x = x0 + i * slot, h = c.share * k;
    s += rect(P, { x, y: y0 - h, w: bw, h, bg: c.hex, bd: c.hex === C.paper ? 'ink' : null });
    s += t(P, { fixed: true, f: 'm', x, base: y0 - h - 12, size: 12, c: ink, h: `${Math.round((c.share / tot) * 100)}` });
    s += t(P, { id: 'name', f: 'm', x, y: y0 + 10, size: 12, c: ink, h: c.name });
  });
  s += hr(P, x0 - 8, y0, slot * cs.length - 8, 'ink');
  const fx = a4 ? g.col(0) : g.col(8), fy = a4 ? 768 : 96, fw = a4 ? g.inner : g.span(4), fh = a4 ? 120 : 152;
  s += rect(P, { x: fx, y: fy, w: fw, h: fh, bg: C.moss });
  s += t(P, { fixed: true, f: 'd', x: fx + 24, y: fy + 24, size: g.display(48), line: a4 ? 40 : 48, c: T.ink, h: `${tot}%` });
  s += t(P, { fixed: true, f: 'm', x: fx + 24, y: fy + (a4 ? 80 : 88), size: 12, c: T.ink, h: '40 + 15 + 15 + 5 x 6' });
  const items = [['3.6.1', 'Paper', 'The page itself. Text sits on it in Ink.'], ['3.6.2', 'Butter and Ink', 'Ink sets every word and the mark. Butter fills Contents and section 1.'], ['3.6.3', 'Five fields', 'One each for sections 2 to 6: Clay, Moss, Lilac, Stone, Sage.']];
  items.forEach(([no, title, body], i) => {
    s += clauseBody(P, a4 ? { x: g.col(i * 2), y: 904, w: g.span(2), no, title, body } : { x: fx, y: 288 + i * 112, w: fw, no, title, body });
  });
  return fwFrame(P, s);
}

// ---------------------------------------------------------------- scale: nine roles. A Lilac panel for Divider and Reading, a ruled list for the other seven (clause 5.2.n, sample, spec in mono).
export function scale(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, U = theme.uiType, isBig = (u) => u.name === 'Divider' || u.name === 'Reading', small = U.filter((u) => !isBig(u)), big = U.filter(isBig);
  // R5d: nine roles. Divider (144) and Reading (96) are set in a Lilac panel (left on 16:9, under the list on A4); the other seven are a ruled list.
  const pitch = a4 ? 80 : 72, T = tn(C.lilac), spec = (u) => `${u.name} ${u.size} / ${u.line} / ${u.weight}`;
  let s = '';
  // a customer's display face can be wide: a sample steps down (96, 72, 48, 40, 32, 24) until it sits on one line
  const fitSz = (u, w) => (!theme.source || u.f !== 'd' ? u.size : [u.size, 96, 72, 48, 40, 32, 24].filter((z) => z <= u.size).find((z) => { const r = fitDisplay(theme, u.sample, w, [z], { maxLines: 1 }); return r.fits && r.lines.length <= 1; }) || 24);
  const px = g.col(0), pw = a4 ? g.inner : g.span(4), py = a4 ? 96 + pitch * small.length + 32 : 96, ph = a4 ? 1048 - py : 552;
  s += rect(P, { x: px, y: py, w: pw, h: ph, bg: C.lilac });
  big.forEach((u, i) => {
    const x = a4 ? px + 24 + i * 364 : px + 24, w = a4 ? (i ? 302 : 340) : pw - 48, y = a4 ? py + 24 : py + 24 + i * 252;
    s += clause(P, { x, y, w, no: `${ctx.secNo}.${i + 1}`, title: u.name, T, rc: T.ink }) + t(P, { fixed: true, f: 'm', right: x + w, y: y + 12, size: 12, c: T.ink, h: `${u.size} / ${u.line} / ${u.weight}` });
    s += t(P, { id: 'sample', f: u.f || 'b', x, y: y + 48 + (a4 ? 144 - u.size : 0), w, size: fitSz(u, w), line: Math.ceil(fitSz(u, w) * 1.2), wt: u.weight, ls: u.ls ?? 0, cls: 'ladder', c: T.ink, h: u.sample });
    s += t(P, { id: 'use', x, y: y + 48 + (a4 ? 177 : Math.ceil(u.size * 1.2) + 4), w, size: 12, line: 16, c: T.ink, h: u.use });
  });
  s += t(P, { id: 'scale', x: px + 24, y: py + ph - 48, w: pw - 48, size: g.body.size, line: 24, c: T.ink, h: U.some((u) => u.draw !== undefined) ? `The scale is ${[...new Set(U.map((u) => u.size))].sort((a, b) => b - a).join(', ').replace(/, (\d+)$/, ' and $1')}.` : theme.rules.say.scale });
  const rx = a4 ? g.col(0) : g.col(4), rw = a4 ? g.inner : g.right - rx, sx = a4 ? g.col(1) : g.col(5), sw = a4 ? 360 : g.span(4), cx = a4 ? g.col(4) : g.col(9), cw = a4 ? 226 : g.span(3);
  small.forEach((u, i) => {
    const y = 96 + i * pitch;
    s += hr(P, rx, y, rw, 'ink') + t(P, { fixed: true, f: 'm', x: rx, y: y + 12, size: 12, c: 'quiet', h: `${ctx.secNo}.${i + 3}` });
    const dz = u.draw ?? u.size, dl = u.drawLine ?? u.line;
    s += rect(P, { x: rx, y: y + 32, w: 8, h: Math.round(dz / 2), bg: C.ink });
    s += t(P, { id: 'sample-b', f: u.f || 'b', x: sx, y: y + 12, w: sw, size: fitSz({ ...u, size: dz }, sw), line: dl, wt: u.weight, ls: u.ls ?? 0, cls: 'ladder', c: 'ink', h: u.sample });
    s += t(P, { id: 'spec', f: 'm', x: cx, y: y + 12, w: cw, size: 12, c: 'ink', h: spec(u) }) + t(P, { id: 'use-b', x: cx, y: y + 32, w: cw, size: 12, c: 'quiet', h: u.use });
  });
  s += hr(P, rx, 96 + pitch * small.length, rw, 'ink');
  return fwFrame(P, s).replace('<section class="pg"', '<section data-ladder="1" class="pg"');
}

// ---------------------------------------------------------------- type in use (4.4): the incident report at 1:2 with four callouts pointing into it. 16:9 and A4.
// The report's own type is half size on the page: the heading (48) and the standfirst (24) read as type; body and caption drop under 12 px, so they are drawn as text bars.
function leader(P, { x0, y0, xe, x1, y1 }) {
  const c = P.T.ink;
  let s = rect(P, { x: x0 - 2, y: y0 - 2, w: 5, h: 5, bg: c });
  if (Math.abs(y1 - y0) < 1) return s + hr(P, x0, y0, x1 - x0, c);
  return s + hr(P, x0, y0, xe - x0 + 1, c) + rect(P, { x: xe, y: Math.min(y0, y1), w: 1, h: Math.abs(y1 - y0) + 1, bg: c }) + hr(P, xe, y1, x1 - xe, c);
}
// The reading as it is set: the region in Medium, the figure in Bold, the rest Regular, the unit small ("Sydney, p99 1,840 ms").
const readingHtml = (txt) => {
  const m = /^(\S+,)\s+(\S+)\s+([\d,.]+)\s+(\S+)$/.exec(txt);
  return m ? `<span style="font-weight:500">${esc(m[1])}</span> ${esc(m[2])} <span style="font-weight:700">${esc(m[3])}</span> <span style="font-size:12px">${esc(m[4])}</span>` : esc(txt);
};
export function typeUse(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, B = theme.brand, U = B.typeUse, A = B.artefact, T = P.T;
  const sx = g.col(0), sy = a4 ? 96 : 88, sw = a4 ? 396 : 384, sh = a4 ? 560 : 544, pad = 24, iw = sw - 2 * pad, band = 48;
  let s = rect(P, { x: sx, y: sy, w: sw, h: sh, bg: C.paper, bd: 'ink' }) + rect(P, { x: sx + 1, y: sy + 1, w: sw - 2, h: band, bg: C.clay });
  s += lg(P, 'lockup', { x: sx + pad, y: sy + 12, h: 24, fg: C.ink, id: 'tu' }) + t(P, { id: 'covers', f: 'm', right: sx + sw - pad, y: sy + 16, size: 12, c: tn(C.clay).ink, h: A.covers[0][1] });
  // BL1b2: a long customer name is fitted into the 40 px the heading has: 24 on one line, else 16 on up to two, else 12 on up to three (sizes the page already uses).
  let hs = 24;
  if (theme.source) hs = [[24, 1], [16, 2], [12, 3]].find(([z, n]) => { const r = fitDisplay(theme, U.heading, iw, [z], { maxLines: n }); return r.fits && r.lines.length <= n; })?.[0] || 12;
  s += t(P, { id: 'heading', f: 'd', x: sx + pad, y: sy + 72, w: iw, size: hs, line: hs, wt: theme.type.displayWeight, ls: -0.02, h: U.heading });
  s += t(P, { id: 'standfirst', x: sx + pad, y: sy + 112, w: iw, size: 12, line: 16, h: U.standfirst });
  const bars = [1, 1, 1, 1, 1, 0.55];   // the body at 8 on 12: one bar a line
  bars.forEach((f, i) => { s += rect(P, { x: sx + pad, y: sy + 168 + i * 12, w: Math.round(iw * f), h: 4, bg: T.soft }); });
  s += heat(P, { ...A.heat.after, x: sx + pad, y: sy + 256, w: iw, h: 128, cell: 4, hi: C.clay, lo: C.ink, seed: 4, tint: inkTint(C.clay) });
  s += meter(P, { x: sx + pad, bottom: sy + sh - 72, h0: 56, width: iw, fill: C.ink });
  s += rect(P, { x: sx + pad, y: sy + sh - 48, w: Math.round(iw * 0.6), h: 3, bg: T.soft }) + rect(P, { x: sx + pad, y: sy + sh - 40, w: Math.round(iw * 0.35), h: 3, bg: T.soft });
  s += t(P, { id: 'sheet', f: 'm', x: sx, y: sy + sh + 8, size: 12, c: 'quiet', h: U.sheet });
  // the four callouts, each with a leader to its part of the sheet
  const cx = a4 ? g.col(4) : g.col(5), cw = a4 ? g.span(2) : g.span(7), Ys = a4 ? [96, 232, 368, 504] : [96, 200, 304, 408];
  const dots = [[theme.source ? sx + pad + Math.min(iw, Math.round(fitDisplay(theme, U.heading, iw, [hs], { maxLines: 3 }).width)) + 8 : sx + pad + 160, theme.source ? sy + 72 + hs / 2 : sy + 84], [sx + sw - 12, sy + 120], [sx + sw - 32, sy + 168 + 3 * 12 + 2], [sx + pad + Math.round(iw * 0.6) - 8, sy + sh - 46]];
  const specs = [`${48} / ${48} / ${theme.type.displayWeight}`, '24 / 32 / 400', '16 / 24 / 400', '12 / 16 / 500'];
  const notes = U.notes && U.notes.length ? U.notes : [['Display', 'The title, on one line, set tight.'], ['Lead', 'The lead, in one sentence.'], ['Body', 'What happened and what changed, in plain lines.'], ['Label', 'How the figures are set. Never carries news.']];
  notes.slice(0, 4).forEach(([nm, note], i) => {
    s += leader(P, { x0: dots[i][0], y0: dots[i][1], xe: sx + sw + 16 + i * 8, x1: cx - 8, y1: Ys[i] });
    s += clause(P, { x: cx, y: Ys[i], w: cw, no: `${ctx.secNo}.${i + 1}`, title: nm }) + t(P, { id: 'specs', f: 'm', right: cx + cw, y: Ys[i] + 12, size: 12, c: T.ink, h: specs[i] });
    s += t(P, { id: 'note', x: cx, y: Ys[i] + 40, w: cw, size: g.body.size, line: 24, h: note });
  });
  // merged from weights: the reading set in three weights, with the rule that says which is which
  if (!a4) {
    const by = 512, bh = 136, Tl = P.T;
    s += rect(P, { x: cx, y: by, w: cw, h: bh, bd: 'hair' });
    s += clause(P, { x: cx + 24, y: by + 16, w: cw - 48, no: `${ctx.secNo}.5`, title: 'Weight, region and reading', T: Tl });
    s += t(P, { id: 'weight-sample', x: cx + 24, y: by + 56, w: cw - 48, size: 24, line: 32, c: Tl.ink, html: readingHtml(B.copy.weightSample) });
    s += t(P, { id: 'weights-use', x: cx + 24, y: by + 96, w: cw - 48, size: 12, line: 16, c: Tl.ink, h: B.copy.weightsUse });
  }
  if (a4) {
    s += t(P, { id: 'weight-sample-b', x: g.col(0), y: 696, w: g.inner, size: 24, line: 32, c: 'ink', html: readingHtml(B.copy.weightSample) });
    s += t(P, { id: 'weights-use-b', x: g.col(0), y: 736, w: g.inner, size: 12, line: 16, c: 'quiet', h: B.copy.weightsUse });
    const fy = 776, fh = 272, Tl = P.T;
    s += rect(P, { x: g.col(0), y: fy, w: g.inner, h: fh, bd: 'hair' });
    s += t(P, { id: 'size-line-and', f: 'm', x: g.col(0) + 24, y: fy + 24, size: 12, c: Tl.ink, h: 'Size, line and weight' });
    s += rows(P, { x: g.col(0) + 24, y: fy + 48, w: g.inner - 48, T: Tl, rh: 28, rows: [['Display', specs[0]], ['Lead', specs[1]], ['Body', specs[2]], ['Label', specs[3]]] });
    s += t(P, { id: 'families', f: 'm', x: g.col(0) + 24, y: fy + 176, size: 12, c: Tl.ink, h: 'Families' });
    s += rows(P, { x: g.col(0) + 24, y: fy + 200, w: g.inner - 48, T: Tl, rh: 28, rows: U.families && U.families.length ? U.families : (theme.faceInfo || []).map((fi) => [fi.role, fi.weights ? fi.family + ' ' + fi.weights : fi.family]) });
  }
  return fwFrame(P, s, { sz: 24 });
}

// ---------------------------------------------------------------- grid, A4 only (the library page leaves columns 5 and 6 empty): the page at 0.592 on columns 0 to 3, the measures and clauses 5.2.x in columns 4 and 5, the six columns at true size along the foot
export function gridA4(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, sw = g.span(4), k = sw / g.w, sh = Math.round(g.h * k), sx = g.col(0), sy = 96, rx = g.col(4), rw = g.span(2);
  let s = rect(P, { x: sx, y: sy, w: sw, h: sh, bd: 'hair', bg: 'ground' });
  for (let c = 0; c < g.cols; c++) s += rect(P, { x: sx + (g.margin + g.step * c) * k, y: sy, w: g.colW * k, h: sh, bg: 'wash' });
  for (let y = g.headY + 32; y < g.footY; y += 32) s += rect(P, { x: sx + g.margin * k, y: sy + y * k, w: g.inner * k, h: 1, bg: 'hair', st: 'opacity:.55' });
  s += rect(P, { x: sx, y: sy + g.headY * k, w: sw, h: 1, bg: 'ink' }) + rect(P, { x: sx, y: sy + g.footY * k, w: sw, h: 1, bg: 'ink' });
  s += t(P, { id: 'the-book-own', x: sx, y: sy + sh + 16, size: 12, c: 'quiet', h: `The book's own grid at ${Math.round(k * 1000) / 1000}:1. Shaded bands are the columns.` });
  s += rows(P, { x: rx, y: sy, w: rw, rh: 32, rows: [['Page', `${g.w} x ${g.h}`], ['Margin', `${g.margin} px`], ['Columns', `${g.cols} x ${g.colW} px`], ['Gutter', `${g.gutter} px`], ['Baseline', `${g.baseline} px`], ['Head line', `y ${g.headY}`], ['Foot line', `y ${g.footY}`]] });
  const items = [['5.2.1', 'Columns', `${g.cols} columns of ${g.colW} px with an ${g.gutter} px gutter.`], ['5.2.2', 'Baseline', 'Text sits on an 8 px baseline.'], ['5.2.3', 'Lines', `Ink hairlines at y ${g.headY} and y ${g.footY} frame the live area.`]];
  items.forEach(([no, title, body], i) => { s += clauseBody(P, { x: rx, y: sy + 272 + i * 120, w: rw, no, title, body }); });
  const cy = 872;
  s += clause(P, { x: g.col(0), y: cy, w: g.inner, no: '5.2.4', title: 'The columns at true size' });
  for (let c = 0; c < g.cols; c++) {
    s += rect(P, { x: g.col(c), y: cy + 40, w: g.colW, h: 16, bg: C.ink });
    s += t(P, { id: 'string-col', f: 'm', x: g.col(c), y: cy + 64, size: 12, c: 'ink', h: String(g.col(c)) });
  }
  s += t(P, { id: 'left-edge-of', f: 'm', x: g.col(0), y: cy + 96, size: 12, c: 'quiet', h: `Left edge of each column in px. Each bar is ${g.colW} px wide, ${g.gutter} px apart.` });
  return fwFrame(P, s);
}
