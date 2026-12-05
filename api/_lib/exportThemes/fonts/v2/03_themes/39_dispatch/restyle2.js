// Dispatch restyle, part 2 (1 Dec): palette with unequal labels, tints as full-width ramps, proportion as one painted label, the grid as one dimensioned
// drawing, versions as three labels, photograph pages (imagery, digital, print, social). Copy is in theme.brand.rs; colours come from theme.colours.
import { rect, t, hr, logo, logoIn, esc, tones, textOn } from '../../08_v2_book/lib/blocks.js';
import { oklch, ramp, ratioText, rgbText, cmykText, oklchText } from '../../08_v2_book/lib/tones.js';
import { C, D, QUIET, pad2, ew } from './tokens.js';
import { mk, mono, bigCaps, INK, STOCK } from './pages.js';
import { slot, fixtureFrame } from './images.js';
import { fixture } from './fixtures.js';
import { vt, HAIR, SUNK } from './restyle.js';

const art = (h) => h.replace('class="a lg"', 'data-nocheck class="a lg"');

// The colour page (three job tags on a rail) is in palette.js.

// ---------------------------------------------------------------- tints: a full-width ramp for each chromatic colour, then one neutral row
export const tints = mk((P, { g, a4 }, ctx, theme) => {
  const rs = theme.brand.rs.tints, cs = theme.colours.map((c) => ({ ...c, o: oklch(c.hex) }));
  const chroma = cs.filter((c) => c.o.c >= 0.03), neutral = [...cs.filter((c) => c.o.c < 0.03)].sort((a, b) => a.o.l - b.o.l)[0];
  const rowsN = chroma.length + (neutral ? 1 : 0), avail = g.liveBottom - 96, unit = Math.min(a4 ? 256 : 200, (avail - 20 * (rowsN - 1) - 72 * rowsN) / (chroma.length + (neutral ? 0.6 : 0)));
  let y = 96, s = '';
  const strip = (c, swh, note) => {
    s += mono(P, g.col(0), y, c.name.toUpperCase(), { c: INK }) + t(P, { f: 'm', right: g.right, y, size: 12, c: QUIET, h: note });
    const sy = y + 24, W = g.inner;
    ramp(c.hex).steps.forEach((st, i) => {
      const x0 = g.col(0) + Math.round((W * i) / 10), x1 = g.col(0) + Math.round((W * (i + 1)) / 10), tc = textOn(st.hex, INK, STOCK);
      s += rect(P, { x: x0, y: sy, w: x1 - x0, h: swh, bg: st.hex });
      if (st.base) s += rect(P, { x: x0 + 6, y: sy + 6, w: x1 - x0 - 12, h: swh - 12, st: `border:2px solid ${tc}` });
      s += mono(P, x0, sy + swh + 8, String(st.step), { c: INK }) + mono(P, x0, sy + swh + 24, st.hex.toUpperCase(), { c: QUIET });
    });
    y += 24 + swh + 48 + 20;
  };
  chroma.forEach((c) => strip(c, Math.floor(unit), c.role));
  if (neutral) strip(neutral, Math.floor(unit * 0.6), rs.neutral);
  return s;
});

// ---------------------------------------------------------------- proportion: one 4 x 6 label painted by share, the percentages beside it
export const proportion = mk((P, { g, a4, X }, ctx, theme) => {
  const rs = theme.brand.rs.proportion, cs = [...theme.colours].sort((a, b) => b.share - a.share), tot = cs.reduce((a, c) => a + c.share, 0);
  const lw = a4 ? 456 : 336, lh = lw * 1.5, lx = g.col(0), ly = a4 ? 112 : 108, ix = lx + 12, iw = lw - 24, ih = lh - 24;
  let s = rect(P, { x: lx, y: ly, w: lw, h: lh, bg: STOCK, bd: INK });
  let acc = 0;
  cs.forEach((c, i) => {
    const a = Math.round((acc / tot) * ih), b = i === cs.length - 1 ? ih : Math.round(((acc + c.share) / tot) * ih);
    s += rect(P, { x: ix, y: ly + 12 + a, w: iw, h: b - a, bg: c.hex });
    if (i) s += hr(P, ix, ly + 12 + a, iw, INK);
    const cy = ly + 12 + (a + b) / 2, tx = lx + lw + 48;
    s += hr(P, lx + lw + 8, cy, 32, INK) + mono(P, tx, cy - 8, `${String(Math.round((c.share / tot) * 100)).padStart(2, ' ')}%`.replace(' ', ' '), { c: INK }) + mono(P, tx + 48, cy - 8, c.name.toUpperCase(), { c: INK });
    if (!a4) s += t(P, { f: 'm', x: tx + 160, y: cy - 8, size: 12, c: QUIET, h: (c.role || '').toUpperCase() });
    acc += c.share;
  });
  s += rect(P, { x: ix, y: ly + 12, w: iw, h: ih, bd: INK });
  if (!a4) {
    s += t(P, { x: X(8), y: 120, w: g.span(4), size: 24, line: 32, c: INK, h: rs.lead });
    // the two shares the lead names, set big so the right half is not empty
    ['Conduit', 'Signal'].forEach((n, i) => {
      const c = cs.find((q) => q.name === n) || cs[i], y = 264 + i * 160; if (!c) return; n = c.name;
      s += hr(P, X(8), y, g.span(4), INK) + mono(P, X(8), y + 12, n.toUpperCase(), { c: QUIET }) + bigCaps(P, { x: X(8), y: y + 40, size: 64, line: 72, h: `${Math.round((c.share / tot) * 100)}%` });
    });
    s += mono(P, X(8), 616, rs.foot, { c: QUIET });
  } else {
    s += t(P, { x: g.col(0), y: ly + lh + 40, w: g.span(4), size: 22, line: 32, c: INK, h: rs.lead });
    s += mono(P, g.col(0), 1024, rs.foot, { c: QUIET });
  }
  return s;
});

// ---------------------------------------------------------------- grid: one dimensioned drawing, a 4 x 6 label laid over the page
export const grid = mk((P, { g, a4, X }, ctx, theme) => {
  const G = P.g, rs = theme.brand.rs.grid, k = a4 ? 0.6 : 0.72, sw = G.w * k, sh = G.h * k, sx = g.col(0), sy = a4 ? 136 : 136;
  const px = (v) => sx + v * k, py = (v) => sy + v * k;
  let s = rect(P, { x: sx, y: sy, w: sw, h: sh, bg: C.kerb, bd: INK });
  for (let c = 0; c < G.cols; c++) s += rect(P, { x: px(G.margin + G.step * c), y: sy + 1, w: G.colW * k, h: sh - 2, bg: SUNK });
  s += rect(P, { x: sx + 1, y: py(G.headY), w: sw - 2, h: 1, bg: HAIR }) + rect(P, { x: sx + 1, y: py(G.footY), w: sw - 2, h: 1, bg: HAIR });
  const c0 = a4 ? 3 : 4, lwid = G.span ? G.step * 3 - G.gutter : 0, lhgt = Math.round(lwid * 1.5), lx0 = G.margin + G.step * c0, ly0 = G.liveTop;
  s += rect(P, { x: px(lx0), y: py(ly0), w: lwid * k, h: lhgt * k, bg: STOCK, bd: INK });
  s += mono(P, px(lx0) + 8, py(ly0) + 4, rs.label, { c: INK }) + logo(P, "symbol", { x: px(lx0) + (lwid * k - 96) / 2, y: py(ly0) + (lhgt * k - 96) / 2, h: 96, fg: INK, ac: C.signal, id: "gd" });
  // dimension lines: a hairline with a tick at each end and the value beside it
  const dimH = (x0, x1, y, text, above = true, tx = null) => rect(P, { x: x0, y, w: x1 - x0, h: 1, bg: INK }) + rect(P, { x: x0, y: y - 4, w: 1, h: 9, bg: INK }) + rect(P, { x: x1, y: y - 4, w: 1, h: 9, bg: INK }) + (text ? t(P, { f: 'm', x: tx ?? x0, y: above ? y - 24 : y + 8, size: 12, c: INK, h: text }) : '');
  s += dimH(px(0), px(G.margin), sy - 14, String(G.margin)) + dimH(px(G.margin), px(G.margin + G.colW), sy - 14, String(G.colW), true, px(G.margin) + 6);
  s += dimH(px(G.margin + G.colW), px(G.margin + G.step), sy - 14, '', true);
  s += mono(P, px(G.margin + G.step) + 12, sy - 38, `${rs.gutter} ${G.gutter}`, { c: INK });
  const by = py(ly0 + lhgt) + 20;
  s += dimH(px(lx0), px(lx0 + lwid), by, `${rs.width} ${lwid}`, false);
  const rx = px(lx0 + lwid) + 20;
  s += rect(P, { x: rx, y: py(ly0), w: 1, h: lhgt * k, bg: INK }) + rect(P, { x: rx - 4, y: py(ly0), w: 9, h: 1, bg: INK }) + rect(P, { x: rx - 4, y: py(ly0 + lhgt), w: 9, h: 1, bg: INK });
  s += mono(P, a4 ? rx - 70 : rx + 10, py(ly0 + lhgt / 2) - 8, `${rs.height} ${lhgt}`, { c: INK });
  const rows = [[rs.keys[0], `${G.w} X ${G.h}`], [rs.keys[1], `${G.margin} PX`], [rs.keys[2], `${G.cols} X ${G.colW} PX`], [rs.keys[3], `${G.gutter} PX`], [rs.keys[4], `${G.baseline} PX`], [rs.keys[5], `${G.inner} X ${G.liveBottom - G.liveTop}`], [rs.keys[6], `${lwid} X ${lhgt} PX`]];
  const lx = sx + sw + (a4 ? 32 : 32), lw = g.right - lx, pitch = a4 ? 80 : 72, z = a4 ? 22 : 24;
  rows.forEach(([kk, v], i) => { const y = (a4 ? 136 : 96) + i * pitch; s += hr(P, lx, y, lw, i === 0 ? INK : HAIR) + mono(P, lx, y + 12, kk, { c: QUIET }) + bigCaps(P, { x: lx, y: y + 32, size: z, line: 32, h: v }); });
  if (a4) s += t(P, { x: g.col(0), y: 868, w: g.span(5), size: 22, line: 32, c: INK, h: rs.note });
  return s;
});

// ---------------------------------------------------------------- versions: three labels, one per ground
// A cable tag, 72 x 40: a head line, a square punched hole and the phase. The hole shows the page ground.
function cableTag(P, x, y, fg, tag, head) {
  return rect(P, { x, y, w: 72, h: 40, bd: fg }) + rect(P, { x: x + 10, y: y + 12, w: 10, h: 10, bg: C.kerb, bd: fg })
    + t(P, { f: 'm', x: x + 28, y: y + 6, size: 12, c: fg, h: head }) + t(P, { f: 'd', x: x + 28, y: y + 20, size: 16, line: 16, c: fg, h: tag });
}
export const versions = mk((P, { g, a4, X }, ctx, theme) => {
  const rs = theme.brand.rs.versions, vg = theme.versionGrounds, gr = [['LIGHT', vg.light], ['DARK', vg.dark], ['BRAND', vg.brand]];
  let s = '';
  gr.forEach(([gn, v], i) => {
    const T = tones(v.bg, INK, STOCK), ratio = ratioText(v.fg, v.bg);
    if (!a4) {
      const w = 368, h = 552, x = X(i * 4) + 8, y = 96;
      s += rect(P, { x, y, w, h, bg: v.bg, bd: INK });
      s += art(logo(P, 'lockup', { x: x + 24, y: y + 28, h: 40, fg: v.fg, ac: v.fg, id: `va${i}` })) + cableTag(P, x + w - 24 - 72, y + 28, v.fg, rs.tags[i], rs.tagHead);
      s += art(logoIn(P, 'symbol', { x: x + 1, y: y + 112, w: w - 2, h: 200, lh: 160, fg: v.fg, ac: v.fg, id: `vb${i}` }));
      s += art(logoIn(P, 'wordmark', { x: x + 1, y: y + 320, w: w - 2, h: 80, lh: 56, fg: v.fg, ac: v.fg, id: `vc${i}` }));
      // the ground as a form: one rule and one line a row, key then value
      const fy = y + h - 136;
      [[`${gn} ${rs.ground}`, ''], [rs.field, v.bg.toUpperCase()], [rs.mark, v.fg.toUpperCase()], [rs.ratio, ratio]].forEach(([kk, vv], j) => {
        s += hr(P, x + 24, fy + j * 24, w - 48, j === 0 ? T.ink : T.quiet) + mono(P, x + 24, fy + j * 24 + 4, kk, { c: j === 0 ? T.ink : T.quiet });
        if (vv) s += mono(P, x + 24 + 96, fy + j * 24 + 4, vv, { c: T.ink });
      });
      s += hr(P, x + 24, fy + 96, w - 48, T.ink) + mono(P, x + 24, y + h - 28, rs.uses[gn], { c: T.quiet });
    } else {
      const w = 456, h = 304, x = g.col(0), y = 96 + i * (h + 16);
      s += rect(P, { x, y, w, h, bg: v.bg, bd: INK });
      s += art(logo(P, 'symbol', { x: x + 40, y: y + 48, h: 160, fg: v.fg, ac: v.fg, id: `va${i}` }));
      s += art(logo(P, 'lockup', { x: x + 240, y: y + 56, h: 36, fg: v.fg, ac: v.fg, id: `vb${i}` }));
      s += art(logo(P, 'wordmark', { x: x + 240, y: y + 128, h: 36, fg: v.fg, ac: v.fg, id: `vc${i}` }));
      s += hr(P, x + 24, y + h - 64, w - 48, T.ink) + mono(P, x + 24, y + h - 48, `${gn}  ${ratio}`, { c: T.ink });
      s += cableTag(P, x + w - 24 - 72, y + h - 56, v.fg, rs.tags[i], rs.tagHead);
      const nx = x + w + 40, nw = g.right - nx;
      s += hr(P, nx, y, nw, INK) + mono(P, nx, y + 12, `${gn} GROUND`, { c: QUIET });
      [[rs.field, v.bg.toUpperCase()], [rs.mark, v.fg.toUpperCase()], [rs.ratio, ratio]].forEach(([kk, vv], j) => { s += mono(P, nx, y + 40 + j * 24, kk, { c: QUIET }) + mono(P, nx + 72, y + 40 + j * 24, vv, { c: INK }); });
      s += t(P, { x: nx, y: y + 128, w: nw, size: 15, line: 24, c: INK, h: rs.uses[gn] });
    }
  });
  return s;
});

// ---------------------------------------------------------------- imagery: the device on site fixtures, one placement per frame (idea: Petbarn's in-use page, structure only).
// Each frame is a photograph once its master is on disk (images.js FILES) and a line drawing of the fixture until then; the caption and the three spec rows stay.
export const imagery = mk((P, { g, a4, X }, ctx, theme) => {
  const rs = theme.brand.rs.imagery, STOPS = theme.brand.rs.stops, sig = STOPS.findIndex(([, ev]) => ev === theme.brand.rs.signalStop);
  const fw = 384, fh = a4 ? 288 : 336;
  let s = '';
  rs.frames.forEach((f, i) => {
    const times = f.stops.map((k) => STOPS[k][0]), x = a4 ? g.col(0) : X(i * 4), y = a4 ? 96 + i * (fh + 16) : 96;
    s += fixtureFrame(P, f.key, x, y, fw, fh, fixture(P, f.kind, fw, fh, { times, sig: f.signal ? f.stops.indexOf(sig) : -1, dim: f.dim }));
    const cx = a4 ? x + fw + 24 : x, cw = a4 ? g.right - cx : fw, cy = a4 ? y : y + fh + 16;
    if (a4) s += hr(P, cx, y, cw, INK) + bigCaps(P, { x: cx, y: y + 12, w: cw, size: 16, line: 24, h: f.name }) + t(P, { x: cx, y: y + 48, w: cw, size: 15, line: 24, c: INK, h: f.place });
    else s += bigCaps(P, { x: cx, y: cy, w: cw, size: 16, line: 24, h: f.name }) + t(P, { x: cx, y: cy + 28, w: cw, size: 16, line: 24, c: INK, h: f.place });
    const ry = a4 ? y + 120 : cy + 92, sp = a4 ? 36 : 24;
    f.specs.forEach(([k, v], j) => { const yy = ry + j * sp; s += hr(P, cx, yy, cw, j ? HAIR : INK) + mono(P, cx, yy + (a4 ? 12 : 6), k, { c: QUIET }) + mono(P, cx + 72, yy + (a4 ? 12 : 6), v, { c: INK }); });
  });
  s += mono(P, g.col(0), a4 ? 1008 : 632, rs.cap, { c: QUIET, w: g.inner });
  return s;
});

// ---------------------------------------------------------------- digital: the phone mockup is the hero, the specs are plain rows
export const digital = mk((P, { g, a4, X }, ctx, theme) => {
  const rs = theme.brand.rs.digital, rows = rs.rows, ST = theme.brand.rs.stops;
  const phone = (x, y, w, h) => fixtureFrame(P, 'm1', x, y, w, h, fixture(P, 'phone', w, h, { times: [1, 2, 3].map((k) => ST[k][0]), sig: 2 }));
  let s = mono(P, g.col(0), 96, rs.eyebrow, { c: QUIET });
  if (!a4) {
    s += phone(g.right - 414, 96, 414, 552);
    s += bigCaps(P, { x: g.col(0), y: 128, size: 48, line: 48, h: rs.headline });
    s += t(P, { x: g.col(0), y: 208, w: 560, size: 24, line: 32, c: INK, h: rs.lead });
    const rx1 = g.right - 414 - 32;
    rows.forEach(([k, v, m], i) => { const y = 344 + i * 56; s += hr(P, g.col(0), y, rx1 - g.col(0), i ? HAIR : INK) + mono(P, g.col(0), y + 18, k, { c: QUIET }) + t(P, { x: X(2), y: y + 14, size: 16, line: 24, c: INK, h: v }) + t(P, { f: 'm', right: rx1, y: y + 18, size: 12, c: QUIET, h: m }); });
    s += hr(P, g.col(0), 344 + rows.length * 56, rx1 - g.col(0), INK);
  } else {
    s += phone(g.right - 400, 96, 400, 533);
    s += bigCaps(P, { x: g.col(0), y: 128, size: 40, line: 48, html: esc(rs.headline).replace(/ at /i, ' at<br>') });
    s += t(P, { x: g.col(0), y: 256, w: g.right - 400 - 24 - g.col(0), size: 22, line: 32, c: INK, h: rs.lead });
    rows.forEach(([k, v, m], i) => { const y = 688 + i * 68; s += hr(P, g.col(0), y, g.inner, i ? HAIR : INK) + mono(P, g.col(0), y + 12, k, { c: QUIET }) + t(P, { x: X(1), y: y + 8, size: 15, line: 24, c: INK, h: v }) + t(P, { f: 'm', right: g.right, y: y + 12, size: 12, c: QUIET, h: m }); });
    s += hr(P, g.col(0), 688 + rows.length * 68, g.inner, INK);
  }
  return s;
});

// ---------------------------------------------------------------- print: the docket on a table, cropped to the docket; the specs as plain rows
export const print = mk((P, { g, a4, X }, ctx, theme) => {
  const rs = theme.brand.rs.print, rows = rs.rows, ST = theme.brand.rs.stops;
  const clip = (x, y, w, h) => fixtureFrame(P, 'm2', x, y, w, h, fixture(P, 'clip', w, h, { times: [0, 1, 2, 3].map((k) => ST[k][0]), sig: 3 }));
  let s = '';
  if (!a4) {
    s += clip(g.col(0), 96, 358, 552);
    const nx = X(5);
    s += mono(P, nx, 96, rs.eyebrow, { c: QUIET });
    rows.forEach(([k, v], i) => { const y = 128 + i * 86; s += hr(P, nx, y, g.right - nx, i ? HAIR : INK) + mono(P, nx, y + 16, k, { c: QUIET }) + t(P, { x: X(7), y: y + 12, w: g.right - X(7), size: 24, line: 32, c: INK, h: v }); });
    s += hr(P, nx, 128 + rows.length * 86, g.right - nx, INK);
  } else {
    s += clip(g.col(0), 96, 460, 708);
    const nx = g.col(0) + 460 + 36, nw = g.right - nx;
    rows.forEach(([k, v], i) => { const y = 96 + i * 118; s += hr(P, nx, y, nw, i ? HAIR : INK) + mono(P, nx, y + 12, k, { c: QUIET }) + t(P, { x: nx, y: y + 36, w: nw, size: 15, line: 24, c: INK, h: v }); });
    s += hr(P, nx, 96 + rows.length * 118, nw, INK);
    s += mono(P, g.col(0), 840, rs.eyebrow, { c: QUIET }) + t(P, { x: g.col(0), y: 872, w: g.span(5), size: 22, line: 32, c: INK, h: rs.copy });
  }
  return s;
});

// ---------------------------------------------------------------- social: the trike decal mockup, full bleed, the rules beside it
export const social = mk((P, { g, a4, X }, ctx, theme) => {
  const rs = theme.brand.rs.social, rules = rs.rules, STOPS = theme.brand.rs.stops, sig = STOPS.findIndex(([, ev]) => ev === theme.brand.rs.signalStop);
  const van = (x, y, w, h) => fixtureFrame(P, 'm3', x, y, w, h, fixture(P, 'van', w, h, { times: rs.van.stops.map((k) => STOPS[k][0]), sig: rs.van.stops.indexOf(sig) }));
  let s = '';
  if (!a4) {
    s += van(g.col(0), 96, 884, 524);
    const nx = 964, nw = g.right - nx;
    rules.forEach(([k, v], i) => { const y = 96 + i * 132; s += hr(P, nx, y, nw, i ? HAIR : INK) + mono(P, nx, y + 12, k, { c: QUIET }) + t(P, { x: nx, y: y + 36, w: nw, size: 16, line: 24, c: INK, h: v }); });
    s += mono(P, g.col(0), 632, rs.cap, { c: QUIET });
  } else {
    // the four rules sit as two rows of two straight under the picture, the caption last
    s += van(g.col(0), 96, g.inner, 560);
    rules.forEach(([k, v], i) => { const x = X((i % 2) * 3), y = 704 + Math.floor(i / 2) * 136; s += hr(P, x, y, g.span(3), i < 2 ? INK : HAIR) + mono(P, x, y + 12, k, { c: QUIET }) + t(P, { x, y: y + 36, w: g.span(3), size: 15, line: 24, c: INK, h: v }); });
    s += mono(P, g.col(0), 984, rs.cap, { c: QUIET, w: g.inner });
  }
  return s;
});
