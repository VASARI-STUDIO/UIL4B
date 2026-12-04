// Fieldwork part 3 (check pass): words, proportion, scale and type in use (A4). These replace library pages that only had Fieldwork's head and foot swapped in.
// Same rules as pages.js: modules on the grid, a colour field per module, flush left, clauses numbered by section.page.item, mono for every value.
import { defaults } from '../../08_v2_book/lib/pages.js';
import { rect, t, hr, kit, C, tn, clause, rows, fwFrame, wrapLib } from './tokens.js';

// A clause with its body under it: rule, number, title, then the text at the body size.
const clauseBody = (P, o) => clause(P, o) + t(P, { x: o.x, y: o.y + 40, w: o.w, size: o.size ?? P.g.body.size, line: 24, c: (o.T || P.T).ink, h: o.body });

// ---------------------------------------------------------------- words: five clauses 1.4.1 to 1.4.5. The line to write in a Butter field, the line not to write struck through, the reason as the body
export function words(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, W = theme.brand.words, T = tn(C.butter), pitch = a4 ? 176 : 104, y0 = 128;
  const strike = 'text-decoration:line-through;text-decoration-thickness:1px;';
  let s = '';
  if (!a4) [['Clause', 0], ['Write', 1], ['Not', 5], ['Because', 8]].forEach(([h, c]) => { s += t(P, { f: 'm', x: g.col(c), y: 96, size: 12, c: 'quiet', h }); });
  W.forEach((r, i) => {
    const y = y0 + i * pitch;
    s += hr(P, g.col(0), y, g.inner, 'ink') + t(P, { f: 'm', x: g.col(0), y: y + 12, size: 12, c: 'quiet', h: `1.4.${i + 1}` });
    if (!a4) {
      s += rect(P, { x: g.col(1), y: y + 8, w: g.span(4), h: pitch - 16, bg: C.butter });
      s += t(P, { x: g.col(1) + 16, y: y + 20, w: g.span(4) - 32, size: g.lead.size, line: g.lead.line, c: T.ink, h: r.write });
      s += t(P, { x: g.col(5), y: y + 12, w: g.span(3), size: g.body.size, line: 24, c: 'quiet', st: strike, h: r.not });
      s += t(P, { x: g.col(8), y: y + 12, w: g.span(4), size: g.body.size, line: 24, h: r.why });
    } else {
      s += rect(P, { x: g.col(1), y: y + 8, w: g.span(5), h: 64, bg: C.butter });
      s += t(P, { x: g.col(1) + 16, y: y + 24, w: g.span(5) - 32, size: g.lead.size, line: g.lead.line, c: T.ink, h: r.write });
      s += t(P, { f: 'm', x: g.col(0), y: y + 92, size: 12, c: 'quiet', h: 'Not' }) + t(P, { x: g.col(1), y: y + 88, w: g.span(5), size: g.body.size, line: 24, c: 'quiet', st: strike, h: r.not });
      s += t(P, { f: 'm', x: g.col(0), y: y + 124, size: 12, c: 'quiet', h: 'Because' }) + t(P, { x: g.col(1), y: y + 120, w: g.span(5), size: g.body.size, line: 24, h: r.why });
    }
  });
  return fwFrame(P, s, { sz: a4 ? 22 : 24 });
}

// ---------------------------------------------------------------- proportion: a measured field. One bar a colour, its height the colour's real share of the surface, on a 0 to 40 axis
export function proportion(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, T = tn(C.moss), cs = [...theme.colours].sort((x, y) => y.share - x.share);
  const tot = cs.reduce((a, c) => a + c.share, 0), x0 = g.col(0) + (a4 ? 40 : 48), slot = Math.floor(((a4 ? g.right : g.col(7) + g.span(1)) - x0) / cs.length), bw = slot - 16;
  const k = a4 ? 14 : 12, top = a4 ? 152 : 144, y0 = top + 40 * k, ink = P.T.ink;
  let s = t(P, { f: 'm', x: g.col(0), y: 96, size: 12, c: 'quiet', h: 'Share of the surface, %' });
  for (let v = 0; v <= 40; v += 5) {
    const yy = y0 - v * k;
    if (v) s += hr(P, x0 - 8, yy, slot * cs.length - 8, P.T.hair);
    s += t(P, { f: 'm', right: x0 - 16, base: yy + 4, size: 12, c: ink, h: String(v) });
  }
  cs.forEach((c, i) => {
    const x = x0 + i * slot, h = c.share * k;
    s += rect(P, { x, y: y0 - h, w: bw, h, bg: c.hex, bd: c.hex === C.paper ? 'ink' : null });
    s += t(P, { f: 'm', x, base: y0 - h - 12, size: 12, c: ink, h: `${Math.round((c.share / tot) * 100)}` });
    s += t(P, { f: 'm', x, y: y0 + 10, size: 12, c: ink, h: c.name });
  });
  s += hr(P, x0 - 8, y0, slot * cs.length - 8, 'ink');
  const fx = a4 ? g.col(0) : g.col(8), fy = a4 ? 768 : 96, fw = a4 ? g.inner : g.span(4), fh = a4 ? 120 : 152;
  s += rect(P, { x: fx, y: fy, w: fw, h: fh, bg: C.moss });
  s += t(P, { f: 'd', x: fx + 24, y: fy + 24, size: g.display(48), line: a4 ? 40 : 48, c: T.ink, h: `${tot}%` });
  s += t(P, { f: 'm', x: fx + 24, y: fy + (a4 ? 80 : 88), size: 12, c: T.ink, h: '40 + 15 + 15 + 5 x 6' });
  const items = [['3.6.1', 'Paper', 'The page itself. Text sits on it in Ink.'], ['3.6.2', 'Butter and Ink', 'Ink sets every word and the mark. Butter fills Contents and section 1.'], ['3.6.3', 'Five fields', 'One each for sections 2 to 6: Clay, Moss, Lilac, Stone, Sage.']];
  items.forEach(([no, title, body], i) => {
    s += clauseBody(P, a4 ? { x: g.col(i * 2), y: 904, w: g.span(2), no, title, body } : { x: fx, y: 288 + i * 112, w: fw, no, title, body });
  });
  return fwFrame(P, s);
}

// ---------------------------------------------------------------- scale: one row a size, with a bar as tall as the size. Clause 4.3.n, the sample, then the spec in mono
export function scale(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, U = theme.uiType, pitch = Math.floor((a4 ? 952 : 552) / U.length / 8) * 8;
  let s = '';
  U.forEach((u, i) => {
    const y = 96 + i * pitch, spec = `${u.name}   ${u.size} / ${u.line} / ${u.weight}`;
    s += hr(P, g.col(0), y, g.inner, 'ink') + t(P, { f: 'm', x: g.col(0), y: y + 12, size: 12, c: 'quiet', h: `4.3.${i + 1}` });
    s += rect(P, { x: g.col(0), y: y + 32, w: 8, h: u.size, bg: C.ink });
    s += t(P, { f: u.f || 'b', x: g.col(1), y: y + 12, w: a4 ? g.span(5) : g.span(6), size: u.size, line: u.line, wt: u.weight, ls: u.ls ?? 0, cls: 'ladder', c: 'ink', h: u.sample });
    if (a4) s += t(P, { f: 'm', x: g.col(1), y: y + 12 + u.line + 16, size: 12, c: 'ink', h: spec }) + t(P, { x: g.col(1), y: y + 12 + u.line + 36, w: g.span(5), size: 12, c: 'quiet', h: u.use });
    else s += t(P, { f: 'm', x: g.col(8), y: y + 12, size: 12, c: 'ink', h: spec }) + t(P, { x: g.col(8), y: y + 32, w: g.span(4), size: 12, c: 'quiet', h: u.use });
  });
  return fwFrame(P, s).replace('<section class="pg"', '<section data-ladder="1" class="pg"');
}

// ---------------------------------------------------------------- type in use, A4 only (the library page leaves its middle empty): four rows as clauses 4.4.1 to 4.4.4, the sizes in a Lilac field. 16:9 keeps the library page.
const typeUseLib = wrapLib(defaults['type-use']);
export function typeUse(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g;
  if (!g.a4) return typeUseLib(theme, size, ctx);
  const U = theme.brand.typeUse, hs = g.display(48), T = tn(C.lilac), w = g.span(5);
  const rowsD = [['Heading', U.heading, { f: 'd', size: hs, line: hs, wt: theme.type.displayWeight, ls: -0.02 }, 152], ['Standfirst', U.standfirst, { size: g.lead.size, line: g.lead.line }, 184], ['Body', U.body, { size: g.body.size, line: 24 }, 216], ['Caption', U.caption, { size: 12, line: 16, c: 'quiet' }, 144]];
  let s = '', y = 96;
  rowsD.forEach(([nm, txt, o, rh], i) => {
    s += hr(P, g.col(0), y, g.inner, 'ink') + t(P, { f: 'm', x: g.col(0), y: y + 12, size: 12, c: 'quiet', h: `4.4.${i + 1}` });
    s += t(P, { x: g.col(1), y: y + 12, w, ...o, h: txt });
    s += t(P, { f: 'm', x: g.col(0), y: y + 40, size: 12, c: 'ink', h: nm });
    y += rh;
  });
  const fy = 840, fh = 208;
  s += rect(P, { x: g.col(0), y: fy, w: g.inner, h: fh, bg: C.lilac });
  s += t(P, { f: 'm', x: g.col(0) + 24, y: fy + 24, size: 12, c: T.ink, h: 'Size, line and weight' });
  s += rows(P, { x: g.col(0) + 24, y: fy + 48, w: g.inner - 48, T, rows: [['Heading', `${hs} / ${hs} / ${theme.type.displayWeight}`], ['Standfirst', `${g.lead.size} / ${g.lead.line} / 400`], ['Body', `${g.body.size} / 24 / 400`], ['Caption', '12 / 16 / 400']] });
  return fwFrame(P, s, { sz: g.lead.size });
}

// ---------------------------------------------------------------- grid, A4 only (the library page leaves columns 5 and 6 empty): the page at 0.592 on columns 0 to 3, the measures and clauses 5.2.x in columns 4 and 5, the six columns at true size along the foot
export function gridA4(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, sw = g.span(4), k = sw / g.w, sh = Math.round(g.h * k), sx = g.col(0), sy = 96, rx = g.col(4), rw = g.span(2);
  let s = rect(P, { x: sx, y: sy, w: sw, h: sh, bd: 'hair', bg: 'ground' });
  for (let c = 0; c < g.cols; c++) s += rect(P, { x: sx + (g.margin + g.step * c) * k, y: sy, w: g.colW * k, h: sh, bg: 'wash' });
  for (let y = g.headY + 32; y < g.footY; y += 32) s += rect(P, { x: sx + g.margin * k, y: sy + y * k, w: g.inner * k, h: 1, bg: 'hair', st: 'opacity:.55' });
  s += rect(P, { x: sx, y: sy + g.headY * k, w: sw, h: 1, bg: 'ink' }) + rect(P, { x: sx, y: sy + g.footY * k, w: sw, h: 1, bg: 'ink' });
  s += t(P, { x: sx, y: sy + sh + 16, size: 12, c: 'quiet', h: `The book's own grid at ${Math.round(k * 1000) / 1000}:1. Shaded bands are the columns.` });
  s += rows(P, { x: rx, y: sy, w: rw, rh: 32, rows: [['Page', `${g.w} x ${g.h}`], ['Margin', `${g.margin} px`], ['Columns', `${g.cols} x ${g.colW} px`], ['Gutter', `${g.gutter} px`], ['Baseline', `${g.baseline} px`], ['Head line', `y ${g.headY}`], ['Foot line', `y ${g.footY}`]] });
  const items = [['5.2.1', 'Columns', `${g.cols} columns of ${g.colW} px with an ${g.gutter} px gutter.`], ['5.2.2', 'Baseline', 'Text sits on an 8 px baseline.'], ['5.2.3', 'Lines', `Ink hairlines at y ${g.headY} and y ${g.footY} frame the live area.`]];
  items.forEach(([no, title, body], i) => { s += clauseBody(P, { x: rx, y: sy + 272 + i * 120, w: rw, no, title, body }); });
  const cy = 872;
  s += clause(P, { x: g.col(0), y: cy, w: g.inner, no: '5.2.4', title: 'The columns at true size' });
  for (let c = 0; c < g.cols; c++) {
    s += rect(P, { x: g.col(c), y: cy + 40, w: g.colW, h: 16, bg: C.ink });
    s += t(P, { f: 'm', x: g.col(c), y: cy + 64, size: 12, c: 'ink', h: String(g.col(c)) });
  }
  s += t(P, { f: 'm', x: g.col(0), y: cy + 96, size: 12, c: 'quiet', h: `Left edge of each column in px. Each bar is ${g.colW} px wide, ${g.gutter} px apart.` });
  return fwFrame(P, s);
}
