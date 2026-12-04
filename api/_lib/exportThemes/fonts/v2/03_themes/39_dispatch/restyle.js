// Dispatch restyle, part 1 (1 Dec): label-stage dividers and the quiet rebuilds (who, words, mark, space, wheel, weights, type-use, device, summary,
// contact). One form element a page, bare stock around it. Copy is in theme.brand.rs; colours are read from theme.colours and the C tokens.
import { rect, t, hr, logo, logoHtml, esc } from '../../08_v2_book/lib/blocks.js';
import { oklch, ratioText } from '../../08_v2_book/lib/tones.js';
import { C, D, QUIET, pad2, hhmm, folioTime, ew, bars, stopSq } from './tokens.js';
import { mk, mono, bigCaps, fit, cell, INK, STOCK } from './pages.js';
import { slot } from './images.js';

export const HAIR = '#BDBAB1', SUNK = '#D9D6CE';
// Text centred (or start / end) vertically in a box; the browser wraps it
export function vt(P, x, y, w, h, o) {
  const size = o.size || 16, line = o.line || (size <= 12 ? 16 : size <= 16 ? 24 : 32), f = o.f || 'b', T = P.theme.fonts;
  const fam = f === 'd' ? T.display : f === 'm' ? T.mono : T.body, wt = o.wt ?? (f === 'd' ? 800 : 400);
  const al = o.va === 'end' ? 'flex-end' : o.va === 'start' ? 'flex-start' : 'center';
  return rect(P, { x, y, w, h, st: `display:flex;align-items:${al};`, html: `<div style="width:100%;font-family:${fam};font-size:${size}px;line-height:${line}px;font-weight:${wt};letter-spacing:0;color:${o.c || INK};${o.st || ''}">${o.html ?? esc(o.h)}</div>` });
}
const lineOf = (B) => { const p = B.line.split(/\.[\s ]+/).map((p) => p.replace(/\.$/, '') + '.'); return p.length > 1 ? p : [p[0], '']; };
const art = (h) => h.replace('class="a lg"', 'data-nocheck class="a lg"');

// ---------------------------------------------------------------- dividers: one 4 x 6 label, filled in a stage more each section
function stageLabel(P, theme, x, y, w, h, st) {
  const B = theme.brand, rs = B.rs, u = w / 384, pad = Math.round(16 * u), iw = w - 2 * pad, a4 = P.g.a4, cs = theme.colours;
  let s = rect(P, { x, y, w, h, bg: C.docket });
  // what a blank label already carries: a printed border, die-cut corners and the form header
  const cut = Math.round(14 * u), ins = Math.round(6 * u);
  s += rect(P, { x: x + ins, y: y + ins, w: w - 2 * ins, h: h - 2 * ins, bd: HAIR });
  if (st === 1) {
    s += mono(P, x + pad, y + pad, rs.divider.card, { c: QUIET }) + rect(P, { x: x + pad, y: y + pad + 28, w: iw, h: 1, bg: HAIR });
    s += mono(P, x + pad, y + h - pad - 16, rs.code, { c: HAIR });
  }
  [[0, 0, 'polygon(0 0,100% 0,0 100%)'], [1, 0, 'polygon(0 0,100% 0,100% 100%)'], [0, 1, 'polygon(0 0,0 100%,100% 100%)'], [1, 1, 'polygon(100% 0,100% 100%,0 100%)']].forEach(([cx, cy, clip]) => {
    s += rect(P, { x: x + cx * (w - cut), y: y + cy * (h - cut), w: cut, h: cut, bg: theme.darkGround, st: `clip-path:${clip};` });
  });
  if (st >= 2) s += art(logo(P, 'symbol', { x: x + pad, y: y + pad, h: Math.round(56 * u), fg: INK, ac: INK, id: 'dv' }));
  if (st >= 3) {
    const sy = y + Math.round(96 * u), sh = Math.round(48 * u); let ax = x + pad;
    cs.forEach((c, i) => { const cw = i === cs.length - 1 ? x + pad + iw - ax : Math.floor(iw / cs.length); s += rect(P, { x: ax, y: sy, w: cw, h: sh, bg: c.hex }); ax += cw; });
    s += rect(P, { x: x + pad, y: sy, w: iw, h: sh, bd: INK });
  }
  if (st >= 4) {
    const z = a4 ? 16 : 24, ln = a4 ? 24 : 32, ty = y + Math.round(176 * u), [l1, l2] = lineOf(B);
    s += bigCaps(P, { x: x + pad, y: ty, size: z, line: ln, h: l1 }) + bigCaps(P, { x: x + pad, y: ty + ln, size: z, line: ln, h: l2 });
    rs.fromTo.forEach(([k, v], i) => { s += mono(P, x + pad, ty + 2 * ln + 24 + i * 20, `${k}  ${v}`, { c: INK }); });
  }
  if (st >= 5) {
    const ry = y + Math.round(392 * u), x0 = x + pad + 24, x1 = x + pad + iw - 24;
    s += rect(P, { x: x0, y: ry - 1, w: x1 - x0, h: 2, bg: INK });
    rs.times.forEach((tm, i) => {
      const cx = x0 + ((x1 - x0) * i) / 3, last = i === 3;
      s += stopSq(P, cx, ry, last ? C.signal : INK, last ? 12 : 8);
      s += t(P, { f: 'm', x: cx - 24, w: 48, ta: 'center', y: ry + 14, size: 12, c: INK, h: tm });
    });
  }
  if (st >= 6) {
    // the card signed off: the job number as a barcode, then a signature line with the certificate note under it
    const by = y + Math.round(440 * u), bh = Math.round(40 * u), sy2 = y + Math.round(528 * u);
    s += bars(P, x + pad, by, iw, bh, rs.code, INK) + mono(P, x + pad, by + bh + 8, rs.code, { c: INK });
    s += rect(P, { x: x + pad, y: sy2, w: iw, h: 1, bg: INK }) + mono(P, x + pad, sy2 + 8, rs.divider.sign, { c: INK }) + t(P, { f: 'm', x: x + pad, w: iw, ta: 'right', y: sy2 + 8, size: 12, c: QUIET, h: rs.divider.signLine });
  }
  return s;
}
export const divider = mk((P, { g, a4 }, ctx, theme) => {
  const sec = ctx.sections.find((x) => x.n === ctx.secN), rows = sec.ids.filter((x) => !x.startsWith('open-'));
  const right = sec.n % 2 === 1, lw = a4 ? 348 : 384, lh = a4 ? 522 : 576, ly = a4 ? 56 : 48;
  const lx = right ? g.right - lw : g.col(0);
  const zx = right ? g.col(0) : lx + lw + (a4 ? 24 : 48), zw = right ? lx - g.col(0) - (a4 ? 24 : 48) : g.right - zx;
  let s = mono(P, zx, a4 ? 56 : 96, `SECTION ${pad2(sec.n)} OF 06`, { c: D.quiet });
  s += stageLabel(P, theme, lx, ly, lw, lh, sec.n);
  const ts = g.display(64), two = ew(sec.name, ts) > zw, ny = a4 ? 96 : 128;
  s += bigCaps(P, { x: zx, y: ny, w: zw, size: ts, line: ts + 8, c: D.ink, h: sec.name });
  const top = ny + (two ? 2 : 1) * (ts + 8) + 24, w = Math.min(zw, 440);
  const rp = rows.length > 5 ? 28 : 32;   // six rows would touch the numeral at 32
  rows.forEach((id, i) => {
    const y = top + i * rp, folio = ctx.list.indexOf(id) + 1;
    s += hr(P, zx, y, w, D.hair);
    s += mono(P, zx, y + 8, pad2(folio), { c: D.quiet }) + mono(P, zx + 40, y + 8, theme.titles[id], { c: D.ink });
    s += t(P, { f: 'm', right: zx + w, y: y + 8, size: 12, c: D.quiet, h: folioTime(folio) });
  });
  s += hr(P, zx, top + rows.length * rp, w, D.hair);
  const ns = a4 ? 340 : 400, nw = ew(pad2(sec.n), ns), nx = a4 ? (right ? g.col(0) : g.right - nw) : zx;
  s += bigCaps(P, { x: nx - Math.round(0.046 * ns), base: a4 ? 1096 : 700, size: ns, line: ns, c: C.signal, html: '<span data-bleed>' + pad2(sec.n) + '</span>' });
  s += rect(P, { x: 0, y: g.footY, w: g.w, h: g.h - g.footY, bg: theme.darkGround });   // the foot line crops the numeral
  return s;
}, { dark: true, head: false });

// ---------------------------------------------------------------- who: one job line, one stamp, the switchboard photograph (a slot until it is shot)
// The job line has as many stops as theme.brand.rs.stops; the large stop is the one named rs.signalStop.
export const who = mk((P, { g, a4, X }, ctx, theme) => {
  const B = theme.brand, rs = B.rs.who, [l1, l2] = lineOf(B), STOPS = B.rs.stops, last = STOPS.length - 1, sig = STOPS.findIndex(([, ev]) => ev === B.rs.signalStop);
  let s = mono(P, g.col(0), 96, rs.eyebrow, { c: QUIET });
  if (!a4) {
    s += bigCaps(P, { x: g.col(0), y: 128, size: 40, line: 48, html: `${esc(l1)}<br>${esc(l2)}` });
    s += t(P, { x: g.col(0), y: 272, w: 600, size: 24, line: 32, c: INK, h: B.description });
    const ry = 472, x0 = g.col(0), x1 = 640, pitch = (x1 - x0) / last;
    s += rect(P, { x: x0, y: ry - 1, w: x1 - x0, h: 2, bg: INK });
    STOPS.forEach(([tm, ev], i) => {
      const cx = x0 + pitch * i, now = i === sig;
      s += stopSq(P, cx + 4, ry, INK, now ? 12 : 8);
      s += mono(P, cx, ry - 36, tm, { c: INK }) + t(P, { x: cx, y: ry + 16, w: Math.floor(pitch) - 20, size: 16, line: 24, wt: 500, c: INK, h: ev });
    });
    s += rect(P, { x: g.col(0), y: 584, w: 352, h: 64, bg: C.signal }) + vt(P, g.col(0), 584, 352, 64, { f: 'd', size: 24, line: 32, c: INK, st: 'justify-content:center;text-align:center;', h: rs.stamp });
    s += slot(P, 'p1', g.col(7), 96, g.right - g.col(7), 528) + mono(P, g.col(7), 632, rs.caption, { c: QUIET });
  } else {
    s += bigCaps(P, { x: g.col(0), y: 120, size: 40, line: 48, html: `${esc(l1)}<br>${esc(l2)}` });
    s += t(P, { x: g.col(0), y: 248, w: g.span(3), size: 22, line: 32, c: INK, h: B.description });
    const lx = g.col(0) + 8, top = 512, pitch = 280 / last;
    s += rect(P, { x: lx - 1, y: top, w: 2, h: 280, bg: INK });
    STOPS.forEach(([tm, ev], i) => {
      const y = top + i * pitch, now = i === sig;
      s += stopSq(P, lx, y, INK, now ? 12 : 8) + mono(P, lx + 24, y - 8, tm, { c: INK }) + t(P, { x: lx + 96, y: y - 12, size: 15, line: 24, wt: 500, c: INK, h: ev });
    });
    s += slot(P, 'p1', g.col(3), 248, g.right - g.col(3), 600) + mono(P, g.col(3), 856, rs.caption, { c: QUIET });
    s += rect(P, { x: g.col(0), y: 944, w: g.inner, h: 104, bg: C.signal }) + vt(P, g.col(0), 944, g.inner, 104, { f: 'd', size: 40, line: 48, c: INK, st: 'justify-content:center;text-align:center;', h: rs.stamp });
  }
  return s;
});

// ---------------------------------------------------------------- words: ruled rows
export const words = mk((P, { g, a4, X }, ctx, theme) => {
  const W = theme.brand.words, n = W.length, H = theme.brand.rs.wordsHeads;
  let s = '';
  if (!a4) {
    const top = 128, rh = Math.floor((g.liveBottom - top) / n);
    [[0, 'NO'], [1, H[0]], [6, H[1]], [9, H[2]]].forEach(([c, k]) => { s += mono(P, X(c), 100, k, { c: QUIET }); });
    s += hr(P, g.col(0), 120, g.inner, INK) + rect(P, { x: X(1), y: 119, w: g.span(5), h: 3, bg: C.signal });
    W.forEach((r, i) => {
      const a = top + i * rh;
      s += hr(P, g.col(0), a + rh - 1, g.inner, i === n - 1 ? INK : HAIR);
      s += mono(P, X(0), a + rh / 2 - 8, pad2(i + 1), { c: QUIET });
      s += vt(P, X(1), a, g.span(5), rh, { size: 24, line: 32, h: r.write });
      s += vt(P, X(6), a, g.span(3), rh, { c: QUIET, st: 'text-decoration:line-through;', h: r.not });
      s += vt(P, X(9), a, g.span(3), rh, { h: r.why });
    });
  } else {
    const top = 128, rh = Math.floor((g.liveBottom - top) / n);
    s += mono(P, X(0), 100, 'NO', { c: QUIET }) + mono(P, X(1), 100, H[0], { c: QUIET });
    s += hr(P, g.col(0), 120, g.inner, INK) + rect(P, { x: X(1), y: 119, w: g.span(5), h: 3, bg: C.signal });
    W.forEach((r, i) => {
      const a = top + i * rh;
      s += hr(P, g.col(0), a + rh - 1, g.inner, i === n - 1 ? INK : HAIR);
      s += mono(P, X(0), a + 18, pad2(i + 1), { c: QUIET });
      s += t(P, { x: X(1), y: a + 16, w: g.right - X(1), size: 28, line: 40, c: INK, h: r.write });
      s += mono(P, X(1), a + rh - 88, H[1], { c: QUIET }) + mono(P, X(3), a + rh - 88, H[2], { c: QUIET });
      s += t(P, { x: X(1), y: a + rh - 68, w: g.span(2), size: 15, line: 24, c: QUIET, st: 'text-decoration:line-through;', h: r.not });
      s += t(P, { x: X(3), y: a + rh - 68, w: g.span(3), size: 15, line: 24, c: INK, h: r.why });
    });
  }
  return s;
});

// ---------------------------------------------------------------- mark: the E on its grid, drawn large, the bottom arm in Signal
export const mark = mk((P, { g, a4, X }, ctx, theme) => {
  const M = theme.markGrid, B = theme.brand, rs = B.rs.mark, H = a4 ? 432 : 480, u = H / M.n, gx = g.col(0) + 40, gy = a4 ? 136 : 152;
  let s = '';
  const R = M.rows || M.n;   // the E is 6 units wide and 5 tall, centred in its square box, so the grid is 6 by 5 and the box sits half a unit up
  for (let i = 0; i <= R; i++) s += rect(P, { x: gx, y: gy + i * u, w: M.n * u + 1, h: 1, bg: HAIR });
  for (let i = 0; i <= M.n; i++) s += rect(P, { x: gx + i * u, y: gy, w: 1, h: R * u + 1, bg: HAIR });
  for (let i = 0; i < M.n; i++) s += mono(P, gx + i * u + u / 2 - 4, gy - 24, String(i + 1), { c: QUIET });
  for (let i = 0; i < R; i++) s += mono(P, gx - 28, gy + i * u + u / 2 - 8, 'ABCDEF'[i], { c: QUIET });
  s += logo(P, 'symbol', { x: gx, y: gy - H / 12, h: H, fg: INK, ac: C.signal, id: 'mk' });
  const rx = a4 ? gx + H + 40 : g.col(6), rw = g.right - rx;
  if (!a4) {
    s += t(P, { x: rx, y: 128, w: rw, size: 24, line: 32, c: INK, h: B.markNote });
    const dy = 264;
    s += hr(P, rx, dy, rw, INK);
    rs.dims.forEach(([k, v], i) => { s += mono(P, rx, dy + 12 + i * 40, k, { c: QUIET }) + t(P, { f: 'm', right: g.right, y: dy + 12 + i * 40, size: 12, c: INK, h: v }) + hr(P, rx, dy + 40 + i * 40, rw, HAIR); });
    const by = 592; let x = rx;
    [96, 64, 40, 24, 16].forEach((z) => { s += logo(P, 'symbol', { x, y: by - z + z / 12, h: z, fg: INK, ac: INK, id: `z${z}` }) + mono(P, x, by + 12, String(z), { c: INK }); x += z + 40; });
    s += mono(P, rx, 424, rs.sizes, { c: QUIET }) + hr(P, rx, 448, rw, INK);
  } else {
    rs.dims.forEach(([k, v], i) => { s += hr(P, rx, gy + i * 72, rw, INK) + mono(P, rx, gy + i * 72 + 12, k, { c: QUIET }) + mono(P, rx, gy + i * 72 + 36, v, { c: INK }); });
    s += t(P, { x: g.col(0), y: 616, w: g.span(5), size: 22, line: 32, c: INK, h: B.markNote });
    s += mono(P, g.col(0), 800, rs.sizes, { c: QUIET }) + hr(P, g.col(0), 824, g.inner, INK);
    let x = g.col(0); const by = 960;
    [96, 64, 40, 24, 16].forEach((z) => { s += logo(P, 'symbol', { x, y: by - z + z / 12, h: z, fg: INK, ac: INK, id: `z${z}` }) + mono(P, x, by + 12, String(z), { c: INK }); x += z + 56; });
  }
  return s;
});

// ---------------------------------------------------------------- space: the clear-space drawing, then the minimum sizes as plain rows
export const space = mk((P, { g, a4, X }, ctx, theme) => {
  const B = theme.brand, rs = B.rs.space, hh = a4 ? 92 : 120, xx = Math.round(hh * 0.62 * 0.72), lw = hh + Math.round(hh * 0.28) + ew(B.name, Math.round(hh * 0.62));
  const W = lw + 2 * xx, Ht = hh + 2 * xx, y0 = a4 ? 168 : 112, ox = g.col(0) + Math.round((g.inner - W) / 2), oy = y0 + 24;
  let s = rect(P, { x: g.col(0), y: oy, w: g.inner, h: 1, bg: HAIR }) + rect(P, { x: g.col(0), y: oy + Ht, w: g.inner, h: 1, bg: HAIR });
  s += rect(P, { x: ox, y: y0, w: 1, h: Ht + 48, bg: HAIR }) + rect(P, { x: ox + W, y: y0, w: 1, h: Ht + 48, bg: HAIR });
  s += rect(P, { x: ox, y: oy, w: W + 1, h: Ht + 1, st: `border:1px dashed ${INK}` });
  [[ox, oy], [ox + W - xx, oy], [ox, oy + Ht - xx], [ox + W - xx, oy + Ht - xx]].forEach(([qx, qy]) => {
    s += rect(P, { x: qx + 1, y: qy + 1, w: xx, h: xx, bg: SUNK, st: 'display:flex;align-items:center;justify-content:center;', html: `<span style="font:12px ${theme.fonts.mono};color:${QUIET}">x</span>` });
  });
  // the van door: a second line makes the seam a gap, and the handle and its lock sit just outside the clear space
  s += rect(P, { x: ox - 5, y: y0, w: 1, h: Ht + 48, bg: HAIR });
  const hw = a4 ? 40 : 88, hx = ox + W + (a4 ? 10 : 24), hy = oy + Math.round(Ht / 2) - 12, my = oy + Math.round(Ht / 2);
  s += rect(P, { x: hx, y: hy, w: hw, h: a4 ? 16 : 24, bg: SUNK, bd: INK }) + rect(P, { x: hx + hw - 20, y: hy, w: 20, h: a4 ? 16 : 24, bg: INK });
  s += mono(P, hx, hy + 36, rs.van.handle) + mono(P, g.col(0), a4 ? y0 - 20 : oy + 12, rs.van.panel) + t(P, { f: 'm', right: ox - 14, y: my - 8, size: 12, c: QUIET, h: rs.van.seam });
  s += art(logo(P, 'lockup', { x: ox + xx, y: oy + xx, h: hh, fg: INK, ac: INK, id: 'sp' }));
  const ty = oy + Ht + (a4 ? 48 : 56);
  s += t(P, { x: g.col(0), y: ty, w: a4 ? g.inner : g.span(7), size: a4 ? 22 : 24, line: 32, c: INK, h: B.spaceRule });
  if (!a4) {
    const my = 540;
    rs.mins.forEach(([k, v, note], i) => { const x = X(i * 3); s += hr(P, x, my, g.span(3), INK) + mono(P, x, my + 12, k, { c: QUIET }) + bigCaps(P, { x, y: my + 36, size: 24, line: 32, h: v }) + t(P, { f: 'm', x, y: my + 76, w: g.span(3), size: 12, line: 16, c: QUIET, h: note }); });
  } else {
    const my = 640;
    rs.mins.forEach(([k, v, note], i) => { const x = X((i % 2) * 3), y = my + Math.floor(i / 2) * 160; s += hr(P, x, y, g.span(3), INK) + mono(P, x, y + 12, k, { c: QUIET }) + bigCaps(P, { x, y: y + 36, size: 24, line: 32, h: v }) + t(P, { f: 'm', x, y: y + 76, w: g.span(3), size: 12, line: 16, c: QUIET, h: note }); });
  }
  return s;
});

// ---------------------------------------------------------------- wheel: the 24 hour dial and its read-off as plain rows
export const wheel = mk((P, { g, a4, X }, ctx, theme) => {
  const cs = theme.colours.map((c) => ({ ...c, o: oklch(c.hex) })), B = theme.brand, rs = B.rs.wheel;
  let s = '';
  const R = a4 ? { x: g.col(0) - 24, y: 96, w: g.inner, h: 600 } : { x: g.col(0) - 40, y: 96, w: g.span(7) - 40, h: 552 };
  s += theme.hooks.wheel(P, R, cs);
  const rx = a4 ? g.col(0) : X(7), rw = g.right - rx, ry = a4 ? 720 : 120;
  s += t(P, { x: rx, y: ry, w: rw, size: a4 ? 22 : 24, line: 32, c: INK, h: B.harmony });
  const top = ry + (a4 ? 72 : 88), pitch = a4 ? 34 : 44;
  s += hr(P, rx, top, rw, INK);
  const colsX = a4 ? [0, 190, 290, 400, 520] : [0, 150, 230, 310, 400];
  rs.heads.forEach((h, j) => { s += mono(P, rx + colsX[j], top + 8, h, { c: QUIET }); });
  cs.forEach((c, i) => {
    const y = top + 28 + i * pitch, vals = [`${Math.round(c.o.h)}°`, c.o.c.toFixed(2), hhmm(Math.round((c.o.h / 15) * 60)), c.hex.toUpperCase()];
    s += hr(P, rx, y, rw, HAIR) + rect(P, { x: rx, y: y + (pitch - 16) / 2, w: 16, h: 16, bg: c.hex, bd: INK });
    s += t(P, { x: rx + 28, base: y + pitch / 2 + 4, size: 16, wt: 500, c: INK, h: c.name });
    vals.forEach((v, j) => { s += t(P, { f: 'm', x: rx + colsX[j + 1] + (j === 0 ? 0 : 0), base: y + pitch / 2 + 4, size: 12, c: INK, h: v }); });
  });
  s += hr(P, rx, top + 28 + cs.length * pitch, rw, INK);
  if (!a4) {
    // the day on one line: 00:00 to 24:00, a square for each hue at its dial time, a bar for the span the neutrals cover
    const ky = 536, by = ky + 44, mx = (min) => rx + Math.round((min / 1440) * rw), mins = (c) => Math.round((c.o.h / 15) * 60);
    const ch = cs.filter((c) => c.o.c >= 0.03), ne = cs.filter((c) => c.o.c < 0.03), lo = Math.min(...ne.map(mins)), hi = Math.max(...ne.map(mins));
    s += mono(P, rx, ky, rs.ruler.head, { c: QUIET }) + t(P, { f: 'm', right: g.right, y: ky, size: 12, c: QUIET, h: `${rs.ruler.key} ${hhmm(lo)} TO ${hhmm(hi)}` });
    s += rect(P, { x: rx, y: by, w: rw, h: 2, bg: INK }) + rect(P, { x: mx(lo), y: by + 2, w: mx(hi) - mx(lo), h: 6, bg: INK });
    for (let hr24 = 0; hr24 <= 24; hr24++) s += rect(P, { x: mx(hr24 * 60) - (hr24 === 24 ? 1 : 0), y: by + 2, w: 1, h: hr24 % 6 === 0 ? 12 : 6, bg: INK });
    [0, 6, 12, 18, 24].forEach((hr24) => { s += t(P, { f: 'm', x: mx(hr24 * 60), y: by + 18, size: 12, c: QUIET, h: pad2(hr24), ta: hr24 === 0 ? 'left' : hr24 === 24 ? 'right' : 'center', st: hr24 === 0 ? '' : hr24 === 24 ? 'transform:translateX(-100%);' : 'transform:translateX(-50%);' }); });
    ch.forEach((c) => { s += rect(P, { x: mx(mins(c)) - 8, y: by - 18, w: 16, h: 16, bg: c.hex, bd: INK }); });
    s += mono(P, rx, 640, rs.read, { c: QUIET });
  }
  return s;
});

// ---------------------------------------------------------------- weights: three weights stacked, then the character sets
const chunk = (str, n) => str.match(new RegExp(`.{1,${n}}`, 'g')).join('<br>');
export const weights = mk((P, { g, a4, X }, ctx, theme) => {
  const rs = theme.brand.rs.weights, W = theme.weightNames, f3 = ['b', 'b', 'd'];
  let s = '';
  const sz = a4 ? 56 : 64;
  if (!a4) {
    const rh = 184;
    W.forEach(([w, n], i) => {
      const a = 96 + i * rh;
      s += hr(P, g.col(0), a, g.span(7), INK) + mono(P, g.col(0), a + 12, `${w}  ${n.toUpperCase()}`, { c: QUIET });
      s += t(P, { f: f3[i], x: g.col(0), y: a + 56, size: sz, line: 72, wt: w, ls: 0, c: INK, h: rs.sample });
    });
    s += hr(P, g.col(0), 96 + 3 * rh, g.span(7), INK);
    s += rect(P, { x: g.col(0), y: 95, w: 96, h: 3, bg: C.signal });
    theme.chars.forEach((ch, i) => {
      const a = 96 + i * 138;
      s += hr(P, X(8), a, g.span(4), INK) + mono(P, X(8), a + 12, rs.sets[i], { c: QUIET });
      s += t(P, { x: X(8), y: a + 40, w: g.span(4), size: 24, line: 32, wt: 500, c: INK, html: chunk(ch, 22) });
    });
  } else {
    const rh = 196;
    W.forEach(([w, n], i) => {
      const a = 96 + i * rh;
      s += hr(P, g.col(0), a, g.inner, INK) + mono(P, g.col(0), a + 12, `${w}  ${n.toUpperCase()}`, { c: QUIET });
      s += t(P, { f: f3[i], x: g.col(0), y: a + 56, size: sz, line: 72, wt: w, ls: 0, c: INK, h: rs.sample });
    });
    s += hr(P, g.col(0), 96 + 3 * rh, g.inner, INK) + rect(P, { x: g.col(0), y: 95, w: 96, h: 3, bg: C.signal });
    theme.chars.forEach((ch, i) => {
      const a = 96 + 3 * rh + 28 + i * 82;
      s += hr(P, g.col(0), a, g.inner, HAIR) + mono(P, g.col(0), a + 12, rs.sets[i], { c: QUIET });
      s += t(P, { x: X(1), y: a + 10, w: g.span(5), size: 22, line: 32, wt: 500, c: INK, h: ch });
    });
  }
  return s;
});

// ---------------------------------------------------------------- type in use: one specimen with mono margin notes
export const typeUse = mk((P, { g, a4, X }, ctx, theme) => {
  const U = theme.brand.typeUse, ui = Object.fromEntries(theme.uiType.map((u) => [u.name, u])), rs = theme.brand.rs.typeUse;
  const nx = a4 ? g.col(4) + 16 : g.col(9), nw = g.right - nx, tw = a4 ? g.span(4) - 16 : 800;
  const hs = a4 ? 40 : 64;
  const els = [
    { k: 'HEADING', u: ui.Display, y: a4 ? 112 : 112, h: hs + 8, draw: (y) => bigCaps(P, { x: g.col(0), y, size: hs, line: hs + 8, h: U.heading }), size: hs },
    { k: 'STANDFIRST', u: ui.Lead, y: a4 ? 256 : 232, h: 64, draw: (y) => t(P, { x: g.col(0), y, w: tw, size: a4 ? 22 : 24, line: 32, c: INK, h: U.standfirst }) },
    { k: 'BODY', u: ui.Body, y: a4 ? 408 : 340, h: 120, draw: (y) => t(P, { x: g.col(0), y, w: a4 ? tw : g.span(5), size: a4 ? 15 : 16, line: 24, c: INK, h: U.body }) },
    // on A4 the caption sits on a card of Docket stock so the 12 px line has a ground to read against
    { k: 'CAPTION', u: ui.Label, y: a4 ? 576 : 468, h: 16, draw: (y) => (a4 ? rect(P, { x: g.col(0), y: y - 8, w: tw, h: 72, bg: STOCK, bd: INK }) + t(P, { x: g.col(0) + 16, y: y + 12, w: tw - 32, size: 12, line: 16, c: INK, h: U.caption }) : t(P, { x: g.col(0), y, w: tw, size: 12, line: 16, c: QUIET, h: U.caption })) },
  ];
  const face = (u) => theme.faceInfo[u.f === 'd' ? 0 : u.f === 'm' ? 2 : 1].family;
  let s = '';
  els.forEach((e) => {
    const lineY = e.y + 4;
    s += e.draw(e.y);
    s += hr(P, nx - 16, lineY, nw + 16, INK) + mono(P, nx, lineY + 8, e.k, { c: QUIET }) + mono(P, nx, lineY + 28, `${e.u.size} / ${e.u.line} / ${e.u.weight}`, { c: INK });
    if (a4) s += mono(P, nx, lineY + 48, face(e.u), { c: INK });
    s += t(P, { f: 'm', x: nx, y: lineY + (a4 ? 68 : 48), w: nw, size: 12, line: 16, c: QUIET, h: e.u.use });
  });
  if (a4) rs.rules.forEach(([k, v], i) => { const y = 728 + i * 88; s += hr(P, g.col(0), y, g.inner, HAIR) + mono(P, g.col(0), y + 12, k, { c: QUIET }) + t(P, { x: X(2), y: y + 10, w: g.span(4), size: 15, line: 24, c: INK, h: v }); });
  if (a4) s += hr(P, g.col(0), 728 + rs.rules.length * 88, g.inner, HAIR);
  else rs.rules.forEach(([k, v], i) => { const x = X(i * 4 + 0); s += hr(P, x, 588, g.span(4) - (i < 2 ? 16 : 0), HAIR) + mono(P, x, 600, k, { c: QUIET }) + mono(P, x, 620, v, { c: INK }); });
  return s;
});

// ---------------------------------------------------------------- device: the job line drawn once, the notes on bare stock
export const device = mk((P, { g, a4, X }, ctx, theme) => {
  const D2 = theme.brand.deviceNote, rs = theme.brand.rs.device;
  let s = '';
  if (!a4) {
    const R = { x: g.col(0), y: 96, w: g.span(8), h: 552 };
    s += theme.hooks.device(P, R, 'device');
    const nx = X(9);
    [[rs.what, D2.what], [rs.where, D2.where]].forEach(([k, v], i) => { const y = 96 + i * 168; s += hr(P, nx, y, g.span(3), INK) + mono(P, nx, y + 12, k, { c: QUIET }) + t(P, { x: nx, y: y + 36, w: g.span(3), size: 16, line: 24, c: INK, h: v }); });
    s += hr(P, nx, 432, g.span(3), INK) + mono(P, nx, 444, rs.dos, { c: QUIET });
    D2.dos.forEach((d, i) => { s += t(P, { x: nx, y: 472 + i * 56, w: g.span(3), size: 16, line: 24, c: INK, h: d }); });
  } else {
    s += theme.hooks.device(P, { x: g.col(0), y: 96, w: g.inner, h: 656 }, 'device');
    [[rs.what, D2.what], [rs.where, D2.where]].forEach(([k, v], i) => { const x = X(i * 3), y = 792; s += hr(P, x, y, g.span(3), INK) + mono(P, x, y + 12, k, { c: QUIET }) + t(P, { x, y: y + 36, w: g.span(3), size: 15, line: 24, c: INK, h: v }); });
    s += hr(P, g.col(0), 904, g.inner, INK) + mono(P, g.col(0), 916, rs.dos, { c: QUIET });
    D2.dos.forEach((d, i) => { s += t(P, { x: X(i * 2), y: 948, w: g.span(2), size: 15, line: 24, c: INK, h: d }); });
  }
  return s;
});

// ---------------------------------------------------------------- summary: one ruled sheet, the whole book in six rows
export const summary = mk((P, { g, a4, X }, ctx, theme) => {
  const B = theme.brand, cs = theme.colours, F3 = theme.faceInfo, rs = B.rs.summary, [l1, l2] = lineOf(B);
  const kx = g.col(0), vx = a4 ? X(1) : X(2), vw = g.right - vx;
  const hts = a4 ? [128, 168, 136, 128, 200, 144] : [72, 128, 96, 104, 88, 88];   // wide rows end on the foot rule at 672
  let y = 96, s = '';
  const row = (i, draw) => { s += hr(P, kx, y, g.inner, i === 0 ? INK : HAIR) + mono(P, kx, y + 12, rs.keys[i], { c: QUIET }) + draw(y, hts[i]); y += hts[i]; };
  row(0, (y0, h) => art(logo(P, 'lockup', { x: vx, y: y0 + (h - (a4 ? 56 : 48)) / 2, h: a4 ? 56 : 48, fg: INK, ac: C.signal, id: 'su' })));
  row(1, (y0) => a4 ? bigCaps(P, { x: vx, y: y0 + 16, size: 32, line: 40, html: `${esc(l1)}<br>${esc(l2)}` }) : bigCaps(P, { x: vx, y: y0 + 16, size: 40, line: 48, html: `${esc(l1)}<br>${esc(l2)}` }));
  row(2, (y0, h) => {
    const cw = Math.floor((vw - 8 * (cs.length - 1)) / cs.length); let r = '';
    cs.forEach((c, i) => { const x = vx + i * (cw + 8); r += rect(P, { x, y: y0 + 16, w: cw, h: h - 56, bg: c.hex, bd: INK }) + mono(P, x, y0 + h - 32, c.hex.toUpperCase(), { c: INK }); });
    return r;
  });
  row(3, (y0) => F3.map((f, i) => t(P, { x: vx, y: y0 + 12 + i * 24, size: a4 ? 15 : 16, line: 24, wt: 500, c: INK, h: `${f.family}, ${f.weights}` })).join(''));
  row(4, (y0) => {
    let r = '';
    if (a4) B.rules.forEach((q, i) => { r += t(P, { x: vx, y: y0 + 16 + i * 56, w: vw, size: 15, line: 24, c: INK, h: q }); });
    else B.rules.forEach((q, i) => { const cw = Math.floor((vw - 32) / 3); r += t(P, { x: vx + i * (cw + 16), y: y0 + 12, w: cw, size: 16, line: 24, c: INK, h: q }); });
    return r;
  });
  row(5, (y0) => {
    const items = [B.contactName + ', ' + B.contactRole, B.email, B.phone, B.site];
    return a4 ? items.map((v, i) => mono(P, vx, y0 + 12 + i * 24, v, { c: INK })).join('') : items.map((v, i) => mono(P, vx + (i % 2) * 360, y0 + 12 + Math.floor(i / 2) * 24, v, { c: INK })).join('');
  });
  if (a4) s += hr(P, kx, y, g.inner, INK);
  return s;
});

// ---------------------------------------------------------------- contact: one line, plain rows on Asphalt, the phone on one Signal band
export const contact = mk((P, { g, a4, X }, ctx, theme) => {
  const B = theme.brand, rs = B.rs.contact, ts = g.display(64), line = '#4A4944';
  let s = bigCaps(P, { x: g.col(0), y: 96, w: a4 ? g.inner : g.span(9), size: ts, line: ts + 8, c: D.ink, h: B.contactLine });
  const rows = [[rs.keys[0], `${B.contactName}, ${B.contactRole}`], [rs.keys[1], B.email], [rs.keys[2], B.phone], [rs.keys[3], B.site]];
  const y0 = a4 ? 304 : 312, rh = a4 ? 152 : 72, z = a4 ? 22 : 24;
  rows.forEach(([k, v], i) => {
    const a = y0 + i * rh, call = i === 2;
    s += hr(P, g.col(0), a, g.inner, line);
    if (call) s += rect(P, { x: g.col(0), y: a + 1, w: g.inner, h: rh - 1, bg: C.signal });
    s += mono(P, g.col(0) + (call ? 16 : 0), a + (rh - 16) / 2, k, { c: call ? INK : D.quiet });
    s += t(P, { x: X(a4 ? 1 : 2), y: a + (rh - 32) / 2, size: z, line: 32, wt: call ? 800 : 500, f: call ? 'd' : 'b', c: call ? INK : D.ink, h: v });
  });
  s += hr(P, g.col(0), y0 + 4 * rh, g.inner, line);
  s += mono(P, g.col(0), y0 + 4 * rh + 16, `${rs.issue}  ${B.version}`, { c: D.quiet });
  return s;
}, { dark: true });

// ---------------------------------------------------------------- lines: one label for the primary line, the supporting lines as bare print on the stock
export const lines = mk((P, { g, a4, X }, ctx, theme) => {
  const B = theme.brand, L = B.rs.lines, ds = a4 ? 104 : 96, dl = a4 ? 112 : 88;
  const x0 = g.col(0), x1 = a4 ? g.right : X(8), y0 = 96, y1 = a4 ? 768 : 648, fy = y1 - (a4 ? 80 : 72), fx = a4 ? X(4) : X(5);
  let s = rect(P, { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, bg: STOCK, bd: INK }) + rect(P, { x: x0, y: y0, w: x1 - x0 + 1, h: 40, bg: INK });
  s += mono(P, x0 + 12, y0 + 12, L.head, { c: D.ink }) + t(P, { f: 'm', x: x0, w: x1 - x0 - 12, ta: 'right', y: y0 + 12, size: 12, c: D.quiet, h: L.size });
  s += bigCaps(P, { x: x0 + 16, y: y0 + 54, w: x1 - x0 - 32, size: ds, line: dl, html: L.rows.map(esc).join('<br>') });
  s += rect(P, { x: x0, y: fy, w: x1 - x0 + 1, h: 1, bg: INK }) + rect(P, { x: fx, y: fy, w: x1 - fx + 1, h: y1 - fy + 1, bg: C.signal, bd: INK });
  s += mono(P, x0 + 12, y1 - 28, L.use, { c: INK }) + mono(P, fx + 12, fy + 10, L.by, { c: INK }) + bigCaps(P, { x: fx + 12, base: y1 - 12, size: 24, line: 32, h: L.byTime });
  B.supports.forEach((sp, i) => {
    const sx = a4 ? X(i * 3) : X(8) + 32, sw = a4 ? X(3) - X(0) - 16 : g.right - X(8) - 32, sy = a4 ? 832 : y0 + i * 280;
    s += rect(P, { x: sx, y: sy, w: sw, h: 1, bg: INK }) + mono(P, sx, sy + 12, `${L.supporting} ${i + 1}`, { c: QUIET });
    s += bigCaps(P, { x: sx, y: sy + 40, w: sw, size: 24, line: 32, h: sp.t }) + mono(P, sx, sy + (a4 ? 148 : 156), sp.use.toUpperCase(), { c: QUIET });
  });
  return s;
});
