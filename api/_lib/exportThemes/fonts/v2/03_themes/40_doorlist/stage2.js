// Doorlist stage 2 (5 Dec): the two pages only Encore has, `doorlist` and `drinks` (STRUCTURES.md, 40_doorlist, "Only Encore has these").
import { t, kit, rect, hr, tones } from '../../08_v2_book/lib/blocks.js';
import { mix } from '../../08_v2_book/lib/tones.js';
import { C, pal, dsp, dlFrame, ticket, tick, cut } from './tokens.js';
import { drinkCard } from './restyle2.js';

// ---------------------------------------------------------------- doorlist: the night's list at the door. A Stock sheet on Night, ruled rows by surname,
// the hand tick in the IN column, a Door red stub at the foot (DOOR TOTAL). The three rules sit beside the sheet (16:9) or under it (A4).
export function doorlist(theme, size, ctx) {
  const D = theme.brand.dl.doorlist, P = kit(theme, size, ctx, C.night), g = P.g, a4 = g.a4;
  const S = tones(C.stock, C.night, C.stock), K = tones(C.red, C.night, C.stock), steel = mix(C.night, C.stock, 0.5), steelDk = mix(steel, C.night, 0.4);
  const sx = g.col(0), sy = 104, sw = a4 ? g.inner : g.span(8), sh = a4 ? 768 : 544, stubH = 72, pad = a4 ? 28 : 32;
  const rows = D.rows.slice(0, a4 ? 11 : 6);
  let s = ticket(P, { x: sx, y: sy, w: sw, h: sh, body: C.stock, stub: C.red, sw: stubH, at: 'bottom', ground: C.night });
  // the clip
  const cx = sx + sw / 2;
  s += rect(P, { x: cx - 72, y: sy - 12, w: 144, h: 44, bg: steel, bd: 'hair' }) + rect(P, { x: cx - 56, y: sy - 6, w: 112, h: 10, bg: mix(C.night, C.stock, 0.72) }) + rect(P, { x: cx - 40, y: sy + 14, w: 80, h: 6, bg: steelDk });
  // columns: NAME, PLUS, LIST OR DOOR, IN (the tick sits in the last)
  const nx = sx + pad, px = sx + (a4 ? 300 : 400), lx = sx + (a4 ? 404 : 528), ix = sx + sw - pad - 36;
  const hy = sy + 52, ly = sy + 88, top = sy + 112, zoneTop = sy + sh - stubH - 120, rh = Math.floor((zoneTop - top) / rows.length);
  s += t(P, { f: 'm', x: nx, y: hy, size: 12, c: S.ink, h: D.head[0] }) + t(P, { f: 'm', x: px, y: hy, size: 12, c: S.ink, h: D.head[1] }) + t(P, { f: 'm', right: sx + sw - pad, y: hy, size: 12, c: S.ink, h: D.head[2] });
  [[nx, D.cols[0]], [px, D.cols[1]], [lx, D.cols[2]], [ix, D.cols[3]]].forEach(([x, h]) => { s += t(P, { f: 'm', x, y: ly, size: 12, c: S.quiet, h }); });
  rows.forEach(([name, plus, kind, inn], i) => {
    const y = top + i * rh;
    s += hr(P, sx + pad, y, sw - 2 * pad, S.hair);
    s += t(P, { x: nx, y: y + Math.round((rh - 24) / 2), size: 16, line: 24, wt: 500, c: S.ink, h: name });
    s += t(P, { f: 'm', x: px, y: y + Math.round((rh - 16) / 2), size: 12, c: S.ink, h: plus });
    s += t(P, { f: 'm', x: lx, y: y + Math.round((rh - 16) / 2), size: 12, c: S.ink, h: kind });
    s += inn ? tick(P, ix, y + Math.round((rh - 31) / 2), 36, C.night) : rect(P, { x: ix + 8, y: y + Math.round((rh - 20) / 2), w: 20, h: 20, bd: S.quiet });
  });
  s += hr(P, sx + pad, top + rows.length * rh, sw - 2 * pad, S.hair);
  // the last line, when the room is full
  s += t(P, { f: 'm', x: nx, y: zoneTop + 20, size: 12, c: S.quiet, h: D.full[0] });
  s += dsp(P, { x: nx, y: zoneTop + 44, size: 24, line: 32, c: S.ink, h: D.full[1] }) + dsp(P, { x: nx, y: zoneTop + 76, size: 24, line: 32, c: S.ink, h: D.full[2] });
  // the stub
  const py = sy + sh - stubH;
  s += t(P, { f: 'm', x: nx, y: py + 16, size: 12, wt: 500, c: K.ink, h: D.stub.label }) + t(P, { f: 'm', x: nx, y: py + 40, size: 12, c: K.ink, h: D.stub.line });
  s += dsp(P, { right: sx + sw - pad, base: py + 60, size: 48, line: 48, c: K.ink, h: D.stub.count });
  // the rules
  const rule = (x, y, w, i) => {
    let r = hr(P, x, y, w, 'quiet') + t(P, { f: 'm', x, y: y + 12, size: 12, c: 'quiet', h: String(i + 1).padStart(2, '0') });
    r += t(P, { x: x + (a4 ? 0 : 48), y: y + (a4 ? 36 : 12), w: w - (a4 ? 0 : 48), size: 16, line: 24, wt: 500, c: 'ink', h: D.rules[i][0] });
    r += t(P, { x: x + (a4 ? 0 : 48), y: y + (a4 ? 64 : 40), w: w - (a4 ? 0 : 48), size: 16, line: 24, c: 'quiet', h: D.rules[i][1] });
    return r;
  };
  if (a4) {
    const ry = sy + sh + 24, w = g.span(2);
    D.rules.forEach((_, i) => { s += rule(g.col(i * 2), ry, w, i); });
  } else {
    const rx = g.col(9), w = g.span(3);
    s += t(P, { f: 'm', x: rx, y: sy, size: 12, c: 'quiet', h: D.rulesHead });
    D.rules.forEach((_, i) => { s += rule(rx, sy + 32 + i * 112, w, i); });
    const ty = sy + 32 + 3 * 112 + 8, th = sy + sh - ty;
    s += rect(P, { x: rx, y: ty, w, h: th, bg: C.stock });
    s += t(P, { f: 'm', x: rx + 16, y: ty + 16, size: 12, c: S.quiet, h: D.tickNote });
    s += tick(P, rx + Math.round((w - 96) / 2), ty + 44 + Math.round((th - 44 - 82) / 2), 96, C.night);
  }
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- drinks: the fixed card. Three drinks on one layout, then the first drawn again with its four zones measured
// and a perforated docket stub under it. 16:9: the measured card on the left, the three cards and the four rules on the right. A4: the three cards, then the measured card and the rules.
export function drinks(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl.drinks, P = kit(theme, size, ctx, q.stock), g = P.g, a4 = g.a4;
  const items = D.items, x0 = g.col(0);
  const cw = a4 ? Math.floor((g.inner - 32) / 3) : Math.floor((g.span(8) - 32) / 3), ch = a4 ? 380 : 320;
  const cx = a4 ? x0 : g.col(4), cy = 96;
  let s = '';
  items.forEach((c, i) => { s += drinkCard(P, cx + i * (cw + 16), cy, cw, ch, c, i, q, D.top); });
  // the first card again, measured, with its docket stub
  const mw = 260, mh = a4 ? 436 : 448, sh = a4 ? 100 : 104, mx = x0, my = a4 ? cy + ch + 28 : 96;
  if (a4) s += cut(P, x0, cy + ch + 14, g.inner);
  s += ticket(P, { x: mx, y: my, w: mw, h: mh + sh, body: q.stage, stub: q.red, sw: sh, at: 'bottom', ground: q.stock });
  s += drinkCard(P, mx, my, mw, mh, items[0], 3, q, D.top);
  const K = tones(q.red, q.night, q.stock), py = my + mh;
  s += t(P, { f: 'm', x: mx + 16, y: py + 16, size: 12, c: K.ink, h: D.stub.top });
  s += t(P, { x: mx + 16, y: py + 40, size: 16, line: 24, wt: 500, c: K.ink, h: D.stub.line });
  s += dsp(P, { right: mx + mw - 16, base: py + sh - 20, size: 48, line: 48, c: K.ink, h: D.stub.big });
  // the zones, as a dimension line down the right of the card: arc, name, drawing, fact row
  const zs = [[0, 44], [44, 112], [112, mh - 56], [mh - 56, mh]], xb = mx + mw + 12;
  s += rect(P, { x: xb, y: my, w: 1, h: mh, bg: P.T.quiet });
  [0, 44, 112, mh - 56, mh].forEach((yy) => { s += rect(P, { x: mx + mw + 4, y: my + yy, w: 16, h: 1, bg: P.T.quiet }); });
  zs.forEach(([a, b], i) => {
    const mid = my + (a + b) / 2;
    s += t(P, { f: 'm', x: xb + 20, y: mid - 16, size: 12, c: 'ink', h: String(i + 1).padStart(2, '0') + ' ' + D.zones[i] });
    s += t(P, { f: 'm', x: xb + 20, y: mid, size: 12, c: 'quiet', h: (b - a) + ' PX' });
  });
  // the four rules, in the same order as the zones
  const rx = a4 ? g.col(0) + 416 : g.col(4), rw = a4 ? g.inner - 416 : g.span(8), colN = a4 ? 1 : 2;
  const ry0 = a4 ? my : cy + ch + 24;
  s += t(P, { f: 'm', x: rx, y: ry0, size: 12, c: 'quiet', h: D.rulesHead });
  const rowH = a4 ? Math.floor((my + mh + sh - (ry0 + 28)) / 4) : 92, cwR = Math.floor((rw - (colN - 1) * 24) / colN);
  D.rules.forEach(([a, b], i) => {
    const col = a4 ? 0 : i % 2, row = a4 ? i : Math.floor(i / 2), x = rx + col * (cwR + 24), y = ry0 + 28 + row * rowH;
    s += hr(P, x, y, cwR, 'quiet') + t(P, { f: 'm', x, y: y + 12, size: 12, c: 'quiet', h: String(i + 1).padStart(2, '0') });
    s += t(P, { x: x + 40, y: y + 8, w: cwR - 40, size: 16, line: 24, wt: 500, c: 'ink', h: a });
    s += t(P, { x: x + 40, y: y + 36, w: cwR - 40, size: 16, line: 24, c: 'quiet', h: b });
  });
  return dlFrame(P, s);
}
