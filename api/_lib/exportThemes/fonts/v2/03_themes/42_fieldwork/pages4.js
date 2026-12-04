// Fieldwork part 3 (restyle 1 Dec): each page shows one real consultancy artefact. weights, proportion, system, palette, misuse, who.
// The helpers at the top (photo slot, latency heatmap, treemap, bars) are shared with pages5.js. All copy and readings sit in theme.brand (copy, artefact, material).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { logo } from '../../08_v2_book/lib/blocks.js';
import { mix, rgbText, contrast } from '../../08_v2_book/lib/tones.js';
import { rect, t, hr, kit, C, tn, clause, rows, fwFrame, fieldOf, fieldList, SEC, mark, meter, fmtN } from './tokens.js';

// Logos carry their own type sizes, so the audit skips them (data-nocheck).
export const lg = (P, kind, o) => logo(P, kind, o).replace('class="a lg"', 'class="a lg" data-nocheck');
export const clauseBody = (P, o) => clause(P, o) + t(P, { x: o.x, y: o.y + 40, w: o.w, size: o.size ?? P.g.body.size, line: 24, c: (o.T || P.T).ink, h: o.body });
export const fieldName = (theme, i) => theme.colours.find((c) => c.hex.toUpperCase() === fieldList()[i])?.name ?? `${SEC[i]} field`;
const num = (v, d = 0) => Number(v).toFixed(d);

// ---- the photo slot: a framed placeholder until 05_board/16_kit_images_2026_12_01/42_fieldwork/<id>.webp exists, then the image
const IMG_DIR = fileURLToPath(new URL('../../05_board/16_kit_images_2026_12_01/42_fieldwork/', import.meta.url));
export function photoSlot(P, { x, y, w, h, id, field, label }) {
  const file = IMG_DIR + id + '.webp';
  if (fs.existsSync(file)) {
    const src = 'data:image/webp;base64,' + fs.readFileSync(file).toString('base64');
    return rect(P, { x, y, w, h, st: 'overflow:hidden', html: `<img src="${src}" alt="" style="display:block;width:100%;height:100%;object-fit:cover">` });
  }
  const bg = mix(field || C.stone, C.paper, 0.45), T = tn(bg), tw = Math.round(label.length * 8.4 + 24);
  const svg = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><line x1="0" y1="0" x2="${w}" y2="${h}" stroke="${T.hair}"/><line x1="${w}" y1="0" x2="0" y2="${h}" stroke="${T.hair}"/></svg>`;
  let s = rect(P, { x, y, w, h, bg, bd: 'ink', html: svg });
  s += rect(P, { x: x + 12, y: y + h - 36, w: tw, h: 24, bg: C.paper });
  s += t(P, { f: 'm', x: x + 24, base: y + h - 24, size: 12, c: C.ink, h: label });
  return s;
}

// ---- a latency heatmap: time left to right, latency up (a log scale, 20 ms at the foot, 2 s at the top), the share of deliveries as tint. cells quantised to `steps`.
// o: x, y, w, h, cell, hi (the field), lo (ground), seed, steps, gain, and the shape from artefact.heat: mode (0 to 1 up the scale), tail, spike, at, span.
const hash = (a, b, s) => { const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
export function heat(P, o) {
  const cols = Math.floor(o.w / o.cell), rowsN = Math.floor(o.h / o.cell), steps = o.steps || [1, 0.75, 0.5, 0.25, 0.1], gain = o.gain || 1.15;
  const mode = o.mode ?? 0.5, tail = o.tail ?? 0.3, spike = o.spike ?? 0, at = o.at ?? 0.4, span = o.span ?? 0.08;
  let svg = '';
  for (let c = 0; c < cols; c++) for (let r = 0; r < rowsN; r++) {
    const tm = c / (cols - 1), f = 1 - r / (rowsN - 1);
    const m = mode + 0.03 * Math.sin(tm * Math.PI * 2), d = f - m;
    const bulk = Math.exp(-Math.pow(d / 0.14, 2)), tl = d > 0 ? tail * Math.exp(-d / 0.28) : 0.06 * Math.exp(d / 0.12);
    const plume = spike * Math.exp(-Math.pow((tm - at) / span, 2)) * Math.min(1, Math.max(0, (f - mode) / 0.3)) * 0.9;
    const v = Math.max(bulk, tl, plume) * (0.75 + 0.25 * hash(c, r, o.seed || 1));
    if (v * gain < steps[steps.length - 1] * 0.6) continue;
    const q = steps.reduce((best, s) => (Math.abs(s - v * gain) < Math.abs(best - v * gain) ? s : best), steps[steps.length - 1]);
    svg += `<rect x="${c * o.cell}" y="${r * o.cell}" width="${o.cell}" height="${o.cell}" fill="${mix(o.lo, o.hi, q)}"/>`;
  }
  return rect(P, { x: o.x, y: o.y, w: cols * o.cell, h: rowsN * o.cell, bg: o.lo, html: `<svg width="${cols * o.cell}" height="${rowsN * o.cell}" viewBox="0 0 ${cols * o.cell} ${rowsN * o.cell}">${svg}</svg>` });
}

// ---- the mark's bars at any positions and heights (units of h/9). pos and hs are in units.
export function barsSvg(h, fg, pos = [0, 2, 4, 6, 8], hs = [9, 7, 5, 3, 1]) {
  const u = h / 9, w = (Math.max(...pos) + 1) * u;
  return { w, svg: `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${pos.map((p, i) => `<rect x="${p * u}" y="${h - hs[i] * u}" width="${u}" height="${hs[i] * u}" fill="${fg}"/>`).join('')}</svg>` };
}

// ---- slice-and-dice: the largest share takes a full-height slice if it is 30% or more; the rest split into two bands, each sliced into columns
function treemap(items, x, y, w, h) {
  const sum = (a) => a.reduce((n, c) => n + c.sh, 0), out = [];
  const band = (list, bx, by, bw, bh) => { const tot = sum(list); let p = 0; list.forEach((c, i) => { const cw = i === list.length - 1 ? bw - p : Math.round((bw * c.sh) / tot); out.push({ c, x: bx + p, y: by, w: cw, h: bh }); p += cw; }); };
  const bands = (list, bx, by, bw, bh) => {
    if (list.length < 3) return band(list, bx, by, bw, bh);
    const tot = sum(list); let acc = 0, k = 1, best = Infinity;
    for (let i = 0; i < list.length - 1; i++) { acc += list[i].sh; const d = Math.abs(acc - tot / 2); if (d < best) { best = d; k = i + 1; } }
    const A = list.slice(0, k), B = list.slice(k), ha = Math.round((bh * sum(A)) / tot);
    band(A, bx, by, bw, ha); band(B, bx, by + ha, bw, bh - ha);
  };
  const tot = sum(items);
  if (items.length > 3 && items[0].sh / tot >= 0.3) { const fw = Math.round((w * items[0].sh) / tot); out.push({ c: items[0], x, y, w: fw, h }); bands(items.slice(1), x + fw, y, w - fw, h); } else bands(items, x, y, w, h);
  return out;
}

// ---------------------------------------------------------------- weights (4.2): one line, three weights, then the use
export function weights(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, field = fieldOf(4), T = tn(field), W = theme.weightNames, B = theme.brand;
  const fx = g.col(0), fy = 96, fw = a4 ? g.inner : g.span(8), pitch = a4 ? 152 : 176, fs = g.display(64);
  let s = rect(P, { x: fx, y: fy, w: fw, h: 24 + 3 * pitch, bg: field });
  W.forEach(([wt, nm], i) => {
    const ry = fy + 24 + i * pitch;
    s += hr(P, fx + 24, ry, fw - 48, T.ink) + t(P, { f: 'm', x: fx + 24, y: ry + 12, size: 12, c: T.ink, h: `${wt}  ${nm}` }) + t(P, { f: 'm', right: fx + fw - 24, y: ry + 12, size: 12, c: T.quiet, h: `${fs} px` });
    s += t(P, { f: 'd', x: fx + 24, y: ry + 40, size: fs, line: fs + 8, wt, c: T.ink, h: B.copy.weightSample });
  });
  const ux = a4 ? g.col(0) : g.col(9), uw = a4 ? g.inner : g.span(3), uy = a4 ? fy + 24 + 3 * pitch + 32 : 96;
  s += clauseBody(P, { x: ux, y: uy, w: uw, no: `${ctx.secNo}.1`, title: 'Use', body: B.copy.weightsUse });
  const cy = a4 ? uy + 96 : 288, cp = a4 ? 86 : 72, cl = ['Capitals', 'Lower case', 'Figures', 'Marks'], cwt = [400, 500, 700, 400], cw = a4 ? g.inner : uw;
  theme.chars.forEach((c, i) => {
    const y = cy + i * cp;
    s += hr(P, ux, y, cw, 'ink') + t(P, { f: 'm', x: ux, y: y + 12, size: 12, c: 'quiet', h: `${ctx.secNo}.${i + 2}` }) + t(P, { f: 'm', right: ux + cw, y: y + 12, size: 12, c: 'quiet', h: `${cwt[i]}  ${cl[i]}` });
    s += t(P, { x: ux, y: y + 40, size: a4 ? g.body.size : 12, line: 24, wt: cwt[i], ls: 0.04, c: 'ink', h: c });
  });
  return fwFrame(P, s, { sz: g.lead.size });
}

// ---------------------------------------------------------------- proportion (3.6): a report spread at 1:4 painted in the real shares, the shares listed
export function proportion(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, B = theme.brand;
  const cs = [...theme.colours].map((c) => ({ ...c, sh: c.share ?? 5 })).sort((x, y) => y.sh - x.sh), tot = cs.reduce((n, c) => n + c.sh, 0);
  const sx = g.col(0), sy = 96, sw = a4 ? g.inner : g.span(8), sh = a4 ? Math.round(sw / 1.414) : 552;
  let s = '';
  treemap(cs, sx, sy, sw, sh).forEach(({ c, x, y, w, h }) => {
    const hex = c.hex.toUpperCase(), Tc = tn(hex);
    s += rect(P, { x, y, w, h, bg: hex, bd: hex === C.paper ? 'hair' : null });
    if (hex === C.paper) {
      // the text page: head hairline, the mark, three blocks of ruled text, the foot hairline
      s += hr(P, x + 24, y + 56, w - 48, 'ink') + lg(P, 'symbol', { x: x + 24, y: y + 16, h: 32, fg: C.ink, id: 'pp' });
      [0, 1, 2].forEach((b) => { const by = y + 96 + b * Math.round((h - 192) / 3); s += rect(P, { x: x + 24, y: by, w: Math.round((w - 48) * 0.4), h: 4, bg: C.ink }); for (let l = 0; l < 5; l++) s += hr(P, x + 24, by + 20 + l * 12, l === 4 ? Math.round((w - 48) * 0.6) : w - 48, 'hair'); });
      s += hr(P, x + 24, y + h - 40, w - 48, 'ink');
    } else if (hex === C.ink) {
      s += lg(P, 'symbol', { x: x + 16, y: y + 40, h: 40, fg: C.paper, id: 'pi' });
    }
    const label = hex === C.ink ? Tc.ink : Tc.ink, fit = w >= 16 + 7.3 * c.name.length;
    if (hex !== C.paper) s += t(P, { f: 'm', x: x + 12, y: y + 12, size: 12, c: label, h: fit ? c.name : String(c.sh) });
  });
  s += rect(P, { x: sx + Math.round(sw / 2), y: sy, w: 1, h: sh, bg: mix(C.paper, C.ink, 0.3), cls: 'hl' });
  s += rect(P, { x: sx, y: sy, w: sw, h: sh, bd: 'ink' });
  const lx = a4 ? g.col(0) : g.col(9), lw = a4 ? g.inner : g.span(3), ly = a4 ? sy + sh + 24 : 96;
  s += t(P, { f: 'm', x: lx, y: ly, w: lw, size: 12, c: 'quiet', h: B.copy.spread });
  const pitch = a4 ? 40 : 52, y0 = ly + (a4 ? 40 : 56);
  s += hr(P, lx, y0, lw, 'ink');
  cs.forEach((c, i) => {
    const y = y0 + 1 + i * pitch, hex = c.hex.toUpperCase();
    s += rect(P, { x: lx, y: y + (pitch - 24) / 2, w: 24, h: 24, bg: hex, bd: hex === C.paper ? 'ink' : 'hair' });
    if (a4) {
      s += t(P, { x: lx + 40, base: y + pitch / 2 + 4, size: g.body.size, wt: 500, h: c.name }) + t(P, { x: g.col(2), base: y + pitch / 2 + 4, size: 12, c: 'quiet', h: c.role }) + t(P, { f: 'm', right: lx + lw, base: y + pitch / 2 + 4, size: 12, h: `${Math.round((c.sh / tot) * 100)}` });
    } else {
      s += t(P, { x: lx + 36, y: y + 6, size: 16, wt: 500, h: c.name }) + t(P, { f: 'm', right: lx + lw, y: y + 10, size: 12, h: `${Math.round((c.sh / tot) * 100)}` }) + t(P, { x: lx + 36, y: y + 30, w: lw - 36, size: 12, c: 'quiet', h: c.role });
    }
    s += hr(P, lx, y + pitch - 1, lw, 'hair');
  });
  return fwFrame(P, s, { sz: g.lead.size });
}

// ---------------------------------------------------------------- system (3.2): six report covers at 1:6, one per field, and what each is for
export function system(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, A = theme.brand.artefact, cw = g.span(2), ch = a4 ? 288 : 300;
  let s = '';
  A.covers.forEach(([title, no, use], i) => {
    const field = fieldList()[i], T = tn(field), x = a4 ? g.col((i % 3) * 2) : g.col(i * 2), y = a4 ? 96 + Math.floor(i / 3) * 456 : 96;
    s += rect(P, { x, y, w: cw, h: ch, bg: field, bd: 'hair' });
    s += lg(P, 'symbol', { x: x + 16, y: y + 16, h: 28, fg: C.ink, id: `cv${i}` }) + t(P, { f: 'm', right: x + cw - 16, y: y + 18, size: 12, c: T.ink, h: no });
    s += t(P, { f: 'd', x: x + 16, y: y + Math.round(ch * 0.4), w: cw - 32, size: g.lead.size, line: 32, c: T.ink, h: title }) + t(P, { x: x + 16, y: y + Math.round(ch * 0.4) + 72, size: 12, wt: 500, c: T.ink, h: theme.brand.name });
    s += meter(P, { x: x + 16, bottom: y + ch - 16, h0: 40, width: cw - 32, fill: C.ink });
    const ry = y + ch + 16;
    s += hr(P, x, ry, cw, 'ink') + t(P, { f: 'm', x, y: ry + 12, size: 12, c: 'quiet', h: `${ctx.secNo}.${i + 1}` }) + t(P, { x: x + 56, y: ry + 12, size: 12, wt: 500, h: title });
    s += t(P, { x, y: ry + 40, w: cw, size: g.body.size, line: 24, h: use });
    s += t(P, { f: 'm', x, y: ry + (a4 ? 112 : 128), size: 12, c: 'quiet', h: `${fieldName(theme, i)} ${field.toUpperCase()}` });
  });
  if (!a4) s += t(P, { f: 'm', x: g.col(0), y: 620, size: 12, c: 'quiet', h: theme.brand.copy.coversNote });
  return fwFrame(P, s, { sz: g.body.size });
}

// ---------------------------------------------------------------- palette (3.1): the status page at 1:4, each colour a region of it tied to where it is used
export function palette(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, B = theme.brand, Wl = B.artefact.wall, mat = Object.values(B.material);
  const ww = a4 ? g.inner : g.span(9), u = ww / Wl.cols, wh = u * Wl.rows, wx = g.col(0), wy = 96, tp = a4 ? 8 : 10;
  let s = rect(P, { x: wx, y: wy, w: ww, h: wh, bg: C.paper });
  Wl.panels.forEach(([slot, px, py, pw, ph, tex], i) => {
    const field = fieldList()[slot], T = tn(field), X = px * u, Y = py * u, Wd = pw * u, H = ph * u, line = (x1, y1, x2, y2, op = 0.6) => `<line x1="${x1.toFixed(1)}" y1="${y1}" x2="${x2.toFixed(1)}" y2="${y2}" stroke="${T.ink}" stroke-opacity="${op}"/>`;
    let tx = '';
    if (tex === 'lines') {
      if (slot === 0) [36, 36, 52].reduce((xr, w2) => { tx += line(xr - w2, H / 2, xr, H / 2); return xr - w2 - 20; }, Wd - 16);
      else {
        const big = H > 100, x0 = big ? 16 : 44, y0 = big ? 44 : 14, n = Math.floor((H - y0 - 12) / tp) + 1;
        for (let k = 0; k < n; k++) { const ind = big && k % 3 === 1 ? 14 : 0, len = Math.min((Wd - x0 - 16 - ind) * (0.35 + 0.6 * hash(k, slot, 3)), 420); tx += line(x0 + ind, y0 + k * tp, x0 + ind + len, y0 + k * tp); }
      }
    }
    if (tex === 'cells') {
      const cx0 = 44, cw = (Wd - cx0 - 16) / 90, cy0 = 12, ch = H - 24;
      for (let k = 0; k < 90; k++) tx += `<rect x="${(cx0 + k * cw).toFixed(2)}" y="${cy0}" width="${cw.toFixed(2)}" height="${ch}" fill="${B.artefact.ceiling.incidents.some((n) => n[0] === k) ? T.ink : 'none'}" fill-opacity=".55" stroke="${T.hair}" stroke-width="1"/>`;
    }
    if (tex === 'rows') {
      const y0 = 44, n = Math.floor((H - y0) / (tp * 2));
      for (let k = 0; k < n; k++) { const yy = y0 + k * tp * 2; tx += line(16, yy + tp, Wd - 16, yy + tp, 0.25) + line(16, yy, 16 + 60 + 80 * hash(k, 5, 2), yy) + line(Wd - 16 - 44, yy, Wd - 16, yy); }
    }
    if (tex === 'button') tx += `<rect x="12" y="${H - 12 - 32}" width="${Wd - 24}" height="32" fill="${C.ink}"/>`;
    s += rect(P, { x: wx + X, y: wy + Y, w: Wd, h: H, bg: field, bd: 'ink', html: tx ? `<svg width="${Wd}" height="${H}" viewBox="0 0 ${Wd} ${H}">${tx}</svg>` : '' });
    if (slot === 0) s += lg(P, 'lockup', { x: wx + X + 44, y: wy + Y + (H - 24) / 2, h: 24, fg: C.ink, id: 'wl' });
    s += rect(P, { x: wx + X + 8, y: wy + Y + 8, w: 24, h: 24, bg: C.paper }) + t(P, { f: 'm', x: wx + X + 8, y: wy + Y + 12, w: 24, ta: 'center', size: 12, c: C.ink, h: String(slot + 1) });
  });
  s += rect(P, { x: wx, y: wy, w: ww, h: wh, bd: 'ink' });
  const dy = wy + wh + 16;
  s += hr(P, wx, dy, ww, 'ink') + rect(P, { x: wx, y: dy - 4, w: 1, h: 9, bg: C.ink }) + rect(P, { x: wx + ww - 1, y: dy - 4, w: 1, h: 9, bg: C.ink });
  s += t(P, { f: 'm', x: wx, y: dy + 8, w: ww - 120, size: 12, c: 'quiet', h: B.copy.wallNote }) + t(P, { f: 'm', right: wx + ww, y: dy + 8, size: 12, c: 'ink', h: `${fmtN(Wl.cols * Wl.mod)} ${B.copy.wallWidth}` });
  // the key: every colour, its material and its values
  const key = [...fieldList().map((hex, i) => ({ hex, name: fieldName(theme, i), mat: mat[i] || 'Painted finish', n: String(i + 1) })), { hex: C.paper, name: theme.colours.find((c) => c.hex.toUpperCase() === C.paper)?.name || 'Paper', mat: B.material.Paper, n: 'P' }, { hex: C.ink, name: theme.colours.find((c) => c.hex.toUpperCase() === C.ink)?.name || 'Ink', mat: B.material.Ink, n: 'I' }];
  const kx = a4 ? g.col(0) : g.col(9), kw = a4 ? g.inner : g.span(3), ky = a4 ? dy + 56 : 96, kp = a4 ? 48 : 56;
  s += t(P, { f: 'm', x: kx, y: ky, size: 12, c: 'quiet', h: a4 ? 'Colour' : `Colour, ${B.copy.usedOn.toLowerCase()}` }) + t(P, { f: 'm', x: a4 ? g.col(3) : kx + 44, y: ky, size: 12, c: 'quiet', h: a4 ? B.copy.usedOn : '' }) + t(P, { f: 'm', right: kx + kw, y: ky, size: 12, c: 'quiet', h: a4 ? 'Hex, RGB' : 'Hex' });
  s += hr(P, kx, ky + 24, kw, 'ink');
  key.forEach((k, i) => {
    const y = ky + 25 + i * kp, T = tn(k.hex);
    s += rect(P, { x: kx, y: y + (kp - 32) / 2, w: 32, h: 32, bg: k.hex, bd: k.hex === C.paper ? 'ink' : 'hair' }) + t(P, { f: 'm', x: kx, y: y + (kp - 32) / 2 + 8, w: 32, ta: 'center', size: 12, c: T.ink, h: k.n });
    if (a4) s += t(P, { x: kx + 44, base: y + kp / 2 + 4, size: g.body.size, wt: 500, h: k.name }) + t(P, { x: g.col(3), base: y + kp / 2 + 4, size: g.body.size, h: k.mat }) + t(P, { f: 'm', right: kx + kw, base: y + kp / 2 + 4, size: 12, h: `${k.hex.toUpperCase()}  ${rgbText(k.hex)}` });
    else s += t(P, { x: kx + 44, y: y + 4, size: 16, wt: 500, h: k.name }) + t(P, { x: kx + 44, y: y + 30, size: 12, c: 'quiet', h: k.mat }) + t(P, { f: 'm', right: kx + kw, y: y + 10, size: 12, h: k.hex.toUpperCase() });
    s += hr(P, kx, y + kp - 1, kw, 'hair');
  });
  return fwFrame(P, s, { sz: g.body.size });
}

// ---------------------------------------------------------------- misuse (2.4): a calibration check of the mark, three tests with a pass and a fail
export function misuse(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, checks = theme.brand.artefact.checks, field = fieldOf(2), T = tn(field);
  let s = '';
  const panel = (x, y, w, h, ok, ck) => {
    const fg = ok ? C.ink : ck.failFg === 'paper' ? C.paper : C.ink, mh = 96, { svg, w: bw } = barsSvg(mh, fg, ok ? undefined : ck.failPos, ok ? undefined : ck.failHs);
    let o = rect(P, { x, y, w, h, bg: field });
    [[8, 8], [w - 17, 8], [8, h - 17], [w - 17, h - 17]].forEach(([cx, cy]) => { o += rect(P, { x: x + cx, y: y + cy + 4, w: 9, h: 1, bg: T.ink }) + rect(P, { x: x + cx + 4, y: y + cy, w: 1, h: 9, bg: T.ink }); });
    const my = y + (a4 ? 40 : 36);
    for (let k = 0; k <= 9; k++) o += rect(P, { x: x + 28, y: my + mh - (k * mh) / 9, w: k % 3 === 0 ? 8 : 4, h: 1, bg: T.ink });
    o += rect(P, { x: x + 52, y: my, w: bw, h: mh, html: svg });
    const vx = x + 24, vy = y + h - 56;
    o += t(P, { f: 'm', x: vx, y: vy, size: 12, wt: 400, c: T.ink, h: ok ? 'PASS' : 'FAIL' }) + t(P, { f: 'm', x: vx, y: vy + 20, size: 12, c: T.quiet, h: ok ? ck.pass : ck.fail });
    if (!ok) o += hr(P, x + 52, my + mh + 8, bw, T.ink, 1).replace('class="a hl"', 'class="a hl" data-x="1"');
    return o;
  };
  checks.forEach((ck, i) => {
    if (!a4) {
      const x = g.col(i * 4), w = g.span(4);
      s += clauseBody(P, { x, y: 96, w, no: `${ctx.secNo}.${i + 1}`, title: ck.t, body: ck.rule });
      s += panel(x, 200, w, 216, true, ck) + panel(x, 432, w, 216, false, ck);
    } else {
      const y = 96 + i * 320, pw = g.span(2);
      s += clauseBody(P, { x: g.col(0), y, w: g.span(2), no: `${ctx.secNo}.${i + 1}`, title: ck.t, body: ck.rule });
      s += panel(g.col(2), y, pw, 232, true, ck) + panel(g.col(4), y, pw, 232, false, ck);
    }
  });
  return fwFrame(P, s, { sz: g.lead.size });
}

// ---------------------------------------------------------------- who (1.1): the architecture diagram of the delivery path, then clauses 1.1 to 1.3
export function who(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, B = theme.brand, a4 = g.a4, A = B.artefact, field = fieldOf(1), T = tn(field);
  const facts = A.facts, C2 = B.copy;
  const fx = g.col(0), fy = 96, fw = a4 ? g.inner : g.span(8), rw = a4 ? 440 : 550, rh = rw * 0.8, fh = a4 ? 24 + 36 + rh + 56 : 552;
  let s = rect(P, { x: fx, y: fy, w: fw, h: fh, bg: field });
  s += t(P, { f: 'm', x: fx + 24, y: fy + 16, size: 12, c: T.ink, h: `Architecture, ${A.site}. ${C2.archLabel}.` });
  const rx = fx + 24, ry = fy + 48, bw = 120, bh = 52, pad = 8;
  // Each service is a box on the plot; the arrows join the box edges (the line from centre to centre, clipped to the two boxes).
  const boxes = A.mics.map(([name, qx, qy, ms]) => ({ name, ms, x: Math.round(Math.min(Math.max(qx * rw - bw / 2, pad), rw - pad - bw)), y: Math.round(qy * rh - bh / 2) }));
  const clip = (b, dx, dy) => { const k = Math.min(dx ? (bw / 2) / Math.abs(dx) : 1e9, dy ? (bh / 2) / Math.abs(dy) : 1e9); return [b.x + bw / 2 + dx * k, b.y + bh / 2 + dy * k]; };
  const slow = boxes.reduce((m, q) => (q.ms > m.ms ? q : m)), mic = A.mics.reduce((m, q) => (q[3] > m[3] ? q : m));
  let svg = `<svg width="${rw}" height="${rh}" viewBox="0 0 ${rw} ${rh}">`;
  A.flow.forEach(([a, b]) => {
    const p = boxes[a], q = boxes[b], dx = q.x - p.x, dy = q.y - p.y, [x1, y1] = clip(p, dx, dy), [x2, y2] = clip(q, -dx, -dy), ang = Math.atan2(y2 - y1, x2 - x1), ah = 8;
    const bx = x2 - Math.cos(ang) * ah, by = y2 - Math.sin(ang) * ah, nx = -Math.sin(ang) * 4, ny = Math.cos(ang) * 4;
    svg += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${C.ink}" stroke-width="1"/><polygon points="${x2.toFixed(1)},${y2.toFixed(1)} ${(bx + nx).toFixed(1)},${(by + ny).toFixed(1)} ${(bx - nx).toFixed(1)},${(by - ny).toFixed(1)}" fill="${C.ink}"/>`;
  });
  // the one dashed box: round the slowest service
  svg += `<rect x="${slow.x - 8}" y="${slow.y - 8}" width="${bw + 16}" height="${bh + 16}" fill="none" stroke="${C.ink}" stroke-width="1" stroke-dasharray="3 4"/>`;
  svg += `</svg>`;
  s += rect(P, { x: rx, y: ry, w: rw, h: rh, bg: C.paper, bd: 'ink', bw: 2, html: svg });
  boxes.forEach((b, i) => {
    const bx = rx + b.x, by = ry + b.y;
    s += rect(P, { x: bx, y: by, w: bw, h: bh, bg: C.paper, bd: 'ink' });
    s += t(P, { f: 'm', x: bx + 8, y: by + 8, size: 12, c: C.ink, h: `S${i + 1}` }) + t(P, { f: 'm', right: bx + bw - 8, y: by + 8, size: 12, c: C.ink, h: `${fmtN(b.ms)} ms` });
    s += t(P, { x: bx + 8, y: by + 28, w: bw - 16, size: 12, c: C.ink, wt: 500, h: b.name });
  });
  // the caption under the plot
  s += t(P, { f: 'm', x: rx, y: ry + rh + 16, size: 12, c: T.ink, h: C2.archScale });
  // readings list
  const lx = rx + rw + (a4 ? 28 : 32), lw = fx + fw - 24 - lx;
  A.mics.forEach(([name, , , ms], i) => {
    const y = ry + i * 48;
    s += hr(P, lx, y, lw, T.ink) + t(P, { f: 'm', x: lx, y: y + 8, size: 12, c: T.ink, h: `S${i + 1}` }) + t(P, { f: 'm', right: lx + lw, y: y + 8, size: 12, c: T.ink, h: fmtN(ms) }) + t(P, { x: lx, y: y + 26, size: 12, c: T.quiet, h: name });
  });
  s += t(P, { f: 'm', x: lx, y: ry + 264, size: 12, c: T.quiet, h: C2.archSlow }) + t(P, { f: 'd', x: lx, y: ry + 288, size: g.display(48), line: g.display(48), c: T.ink, h: fmtN(mic[3]) }) + t(P, { f: 'm', x: lx, y: ry + 288 + g.display(48) + 8, size: 12, c: T.ink, h: 'ms' });
  const cx = a4 ? g.col(0) : g.col(8), cw = a4 ? g.inner : g.span(4), y1 = a4 ? fy + fh + 32 : 96, y2 = a4 ? y1 + 144 : 296, y3 = a4 ? y2 + 128 : 440;
  s += clause(P, { x: cx, y: y1, w: cw, no: `${ctx.secNo}.1`, title: 'What we do' }) + t(P, { x: cx, y: y1 + 40, w: a4 ? g.span(5) : cw, size: g.lead.size, line: g.lead.line, h: B.description });
  s += clause(P, { x: cx, y: y2, w: cw, no: `${ctx.secNo}.2`, title: 'For whom' }) + t(P, { x: cx, y: y2 + 40, w: a4 ? g.span(4) : cw, size: g.body.size, line: 24, h: B.audience });
  s += clause(P, { x: cx, y: y3, w: cw, no: `${ctx.secNo}.3`, title: 'Where' }) + rows(P, { x: cx, y: y3 + 32, w: cw, rows: facts });
  return fwFrame(P, s, { sz: g.lead.size });
}
