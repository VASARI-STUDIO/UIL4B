// Doorlist restyle part 2 (1 Dec): system, tints, pairs, proportion, weights, scale, type-use, imagery, digital, print. Each is one gig artefact, 16:9 and A4.
// Colours come from pal(theme), copy from theme.brand.dl and theme.brand, so a new brand only swaps data.
import { rect, t, hr, kit, esc, tones } from '../../08_v2_book/lib/blocks.js';
import { mix, contrast, ratioText, verdict, ramp, oklch, lum } from '../../08_v2_book/lib/tones.js';
import { pad2, pad4, edge, fitW, ew, pal, slot, dsp, ticket, notch, perf, cut, dlFrame, hasImage, crowdArt, wristArt, tick, tickInk } from './tokens.js';
import { site, NOTES } from './pages.js';
import { svgBox, up, fill } from './restyle.js';

const STRIKE = 'text-decoration:line-through;text-decoration-thickness:2px;';
const cap = (P, x, y, w, h) => t(P, { f: 'm', x, y, w, size: 12, line: 16, c: 'quiet', h });

// ---------------------------------------------------------------- system: a light and a dark app screen, and one token list
const ROLES = [['surface', 'Surface', 'surface'], ['raised', 'Raised', 'raised'], ['sunken', 'Sunken', 'sunken'], ['text', 'Text', 'text'], ['textSoft', 'Text soft', 'text-soft'], ['quiet', 'Quiet', 'quiet'], ['border', 'Border', 'border'], ['focus', 'Focus', 'focus'], ['action', 'Action', 'action'], ['actionLabel', 'Action label', 'action-label'], ['success', 'Success', 'success'], ['warning', 'Warning', 'warning'], ['danger', 'Danger', 'danger']];
function appScreen(P, x, y, w, h, R, name, theme, a4) {
  const RF = theme.brand.refs, D = theme.brand.dl.system, pad = 24, iw = w - 2 * pad;
  let s = rect(P, { x, y, w, h, bg: R.surface, bd: R.border }) + rect(P, { x: x + 1, y: y + 1, w: w - 2, h: 47, bg: R.sunken }) + hr(P, x, y + 48, w, R.border);
  s += rect(P, { x: x + 16, y: y + 12, w: 24, h: 24, html: theme.hooks.mark(24, R.text, R.action, 'as') });
  s += t(P, { f: 'm', right: x + w - 16, y: y + 16, size: 12, c: R.quiet, h: D.bar });
  s += dsp(P, { x: x + pad, base: y + 112, size: 24, line: 32, c: R.text, h: RF.headline });
  s += t(P, { x: x + pad, y: y + 128, w: iw, size: 16, line: 24, c: R.textSoft, h: RF.standfirst });
  const cy = y + (a4 ? 176 : 184), ch = a4 ? 88 : 96;
  s += rect(P, { x: x + pad, y: cy, w: iw, h: ch, bg: R.raised, bd: R.border });
  s += t(P, { x: x + pad + 16, y: cy + 16, w: iw - 32, size: 12, line: 16, c: R.quiet, h: RF.note });
  s += t(P, { f: 'm', x: x + pad + 16, y: cy + ch - 32, size: 12, c: R.border, h: D.hint });
  const wy = cy + ch + 24;
  if (a4) {
    s += rect(P, { x: x + pad, y: wy, w: iw, h: 40, bg: R.sunken });
    ['success', 'warning', 'danger'].forEach((k, i) => { s += t(P, { f: 'm', x: x + pad + 12 + i * (iw / 3), y: wy + 12, size: 12, c: R[k], h: RF.status[i] }); });
    s += tick(P, x + pad + 12 + 2 * (iw / 3) + 66, wy + 8, 28, R.action);            // the sold-out mark: the door-list tick
  } else {
    s += rect(P, { x: x + pad, y: wy, w: iw, h: 112, bg: R.sunken });
    ['success', 'warning', 'danger'].forEach((k, i) => { s += t(P, { x: x + pad + 16, y: wy + 16 + i * 32, size: 12, c: R[k], h: RF.status[i] }); });
    s += tick(P, x + pad + 16 + 72, wy + 16 + 2 * 32 - 5, 28, R.action);            // the sold-out mark: the door-list tick
  }
  const bh = a4 ? 40 : 48, by = y + h - bh - 24, bw = iw - 8;
  s += rect(P, { x: x + pad - 4, y: by - 4, w: iw, h: bh + 8, bd: R.focus, bw: 2 }) + rect(P, { x: x + pad, y: by, w: bw, h: bh, bg: R.action });
  s += t(P, { x: x + pad, y: by + (bh - 24) / 2, w: bw, ta: 'center', size: 16, line: 24, wt: 500, c: R.actionLabel, h: RF.button });
  return s + cap(P, x, y + h + 12, w, name);
}
// the dark screen as a narrow strip: header, name on two lines, the note, the three statuses, the button
function darkStrip(P, x, y, w, h, R, name, theme, a4) {
  const RF = theme.brand.refs, D = theme.brand.dl.system, pad = 24, iw = w - 2 * pad, nm = RF.headline.split(' ');
  let s = rect(P, { x, y, w, h, bg: R.surface, bd: R.border }) + rect(P, { x: x + 1, y: y + 1, w: w - 2, h: 47, bg: R.sunken }) + hr(P, x, y + 48, w, R.border);
  s += rect(P, { x: x + 16, y: y + 12, w: 24, h: 24, html: theme.hooks.mark(24, R.text, R.action, 'as') });
  s += t(P, { f: 'm', right: x + w - 16, y: y + 16, size: 12, c: R.quiet, h: D.bar });
  nm.slice(0, 2).forEach((word, i) => { s += dsp(P, { x: x + pad, base: y + 96 + i * 32, size: 24, line: 32, c: R.text, h: word }); });
  const cy = y + 160, ch = a4 ? 72 : 96, gp = a4 ? 16 : 24, rw = a4 ? 28 : 32, sh = a4 ? 96 : 112;
  s += rect(P, { x: x + pad, y: cy, w: iw, h: ch, bg: R.raised, bd: R.border });
  s += t(P, { x: x + pad + 16, y: cy + 16, w: iw - 32, size: 12, line: 16, c: R.quiet, h: RF.note });
  const wy = cy + ch + gp;
  s += rect(P, { x: x + pad, y: wy, w: iw, h: sh, bg: R.sunken });
  ['success', 'warning', 'danger'].forEach((k, i) => { s += t(P, { x: x + pad + 16, y: wy + 16 + i * rw, size: 12, c: R[k], h: RF.status[i] }); });
  s += tick(P, x + pad + 16 + 72, wy + 16 + 2 * rw - 5, 28, R.action);
  const bh = 48, by = y + h - bh - 24, bw = iw - 8;
  s += rect(P, { x: x + pad - 4, y: by - 4, w: iw, h: bh + 8, bd: R.focus, bw: 2 }) + rect(P, { x: x + pad, y: by, w: bw, h: bh, bg: R.action });
  s += t(P, { x: x + pad, y: by + (bh - 24) / 2, w: bw, ta: 'center', size: 16, line: 24, wt: 500, c: R.actionLabel, h: D.short });
  return s + cap(P, x, y + h + 12, w, name);
}
export function system(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl.system, RF = theme.brand.refs, P = kit(theme, size, ctx, q.stock), g = P.g, a4 = g.a4;
  // the light screen at full size, the dark one as a narrow strip beside it; the token table gets the right 60 percent (16:9) at body size
  const sw = a4 ? g.span(4) : g.span(3), sh = a4 ? 432 : 520, dw = g.span(2), dx0 = a4 ? g.col(4) : g.col(3);
  let s = appScreen(P, g.col(0), 96, sw, sh, theme.roles.light, RF.system.light, theme, a4) + darkStrip(P, dx0, 96, dw, sh, theme.roles.dark, RF.system.dark, theme, a4);
  const x = a4 ? g.col(0) : g.col(5), w = a4 ? g.inner : g.span(7), y = a4 ? 96 + sh + 40 : 96, rh = a4 ? 28 : 30, lx = x + w - (a4 ? 170 : 190), dx = x + w - (a4 ? 70 : 80), tx = x + (a4 ? 260 : 200);
  [['ROLE', x + 56], ['TOKEN', tx], ['LIGHT', lx], ['DARK', dx]].forEach(([k, hx]) => { s += t(P, { f: 'm', x: hx, y, size: 12, c: 'quiet', h: k }); });
  ROLES.forEach(([k, label, token], i) => {
    const ry = y + 28 + i * rh, my = ry + (rh - 24) / 2;
    s += hr(P, x, ry, w);
    s += rect(P, { x, y: ry + (rh - 16) / 2, w: 16, h: 16, bg: theme.roles.light[k], bd: 'hair' }) + rect(P, { x: x + 20, y: ry + (rh - 16) / 2, w: 16, h: 16, bg: theme.roles.dark[k], bd: 'hair' });
    s += t(P, { x: x + 56, y: my, size: 16, line: 24, wt: 500, c: 'ink', h: label });
    s += t(P, { f: 'm', x: tx, y: my, size: 16, line: 24, c: 'quiet', h: `--${token}` });
    s += t(P, { f: 'm', x: lx, y: my, size: 16, line: 24, c: 'ink', h: theme.roles.light[k].toUpperCase() }) + t(P, { f: 'm', x: dx, y: my, size: 16, line: 24, c: 'ink', h: theme.roles.dark[k].toUpperCase() });
  });
  const ry0 = y + 28 + ROLES.length * rh;
  s += hr(P, x, ry0, w);
  if (!a4) s += cap(P, x, ry0 + 10, w, D.note);
  // the neutral ramp, Night to Stock (merged in from the old tints page): ten steps, each with its step and hex
  const steps = neutralRamp(theme) ?? ramp(q.night).steps, ly = a4 ? ry0 + 12 : ry0 + 42, sy = ly + 20, sh2 = a4 ? 44 : 48, sw2 = w / steps.length;
  s += t(P, { f: 'm', x, y: ly, size: 12, c: 'quiet', h: theme.brand.dl.tints.neutralNote });
  steps.forEach((st, i) => {
    const K = tones(st.hex, q.night, q.stock), sx = x + i * sw2;
    s += rect(P, { x: sx, y: sy, w: sw2, h: sh2, bg: st.hex, bd: edge(st.hex, q.stock) ? 'hair' : null });
    s += t(P, { f: 'm', x: sx + 6, y: sy + 6, size: 12, c: K.ink, h: st.step }) + t(P, { f: 'm', x: sx + 6, y: sy + 24, size: 12, c: K.quiet, h: st.hex.replace('#', '') });
  });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- tints: ink drawdown cards, one ramp for the accent, one for the band, one merged ramp for the neutrals
function neutralRamp(theme) {
  const ns = theme.colours.filter((c) => oklch(c.hex).c < 0.03).sort((a, b) => lum(a.hex) - lum(b.hex));
  if (ns.length < 2) return null;
  const lo = ns[0].hex, hi = ns[ns.length - 1].hex, steps = Array.from({ length: 10 }, (_, i) => ({ step: String(i * 100 + 50), hex: mix(lo, hi, i / 9), base: false }));
  ns.forEach((c) => { let b = 0; steps.forEach((st, i) => { if (Math.abs(lum(st.hex) - lum(c.hex)) < Math.abs(lum(steps[b].hex) - lum(c.hex))) b = i; }); steps[b].base = true; steps[b].name = c.name; steps[b].hex = c.hex.toUpperCase(); });
  return steps;
}
export function tints(theme, size, ctx) {
  const q = pal(theme), R = theme.brand.refs, D = theme.brand.dl.tints, P = kit(theme, size, ctx, q.stock), g = P.g, a4 = g.a4;
  const nm = (hex) => theme.colours.find((c) => c.hex.toLowerCase() === hex.toLowerCase())?.name ?? '';
  const rows = [[nm(q.red), ramp(q.red).steps], [nm(q.band), ramp(q.band).steps], [D.neutrals, neutralRamp(theme) ?? ramp(q.night).steps]];
  const ch = a4 ? 280 : 150, pitch = ch + (a4 ? 24 : 24), x = g.col(0), w = g.inner, lw = a4 ? 0 : 240, pw = (w - lw - 32) / 10;
  let s = '';
  rows.forEach(([name, steps], r) => {
    const y = 96 + r * pitch;
    s += rect(P, { x, y, w, h: ch, bg: q.paper, bd: 'hair' });
    s += dsp(P, { x: x + 24, y: y + (a4 ? 16 : 20), size: 24, line: 32, c: 'ink', h: name });
    s += t(P, { f: 'm', x: x + 24, y: y + (a4 ? 52 : 56), size: 12, c: 'quiet', h: r === 2 ? D.neutralNote : fill(R.brandStep, { n: steps.find((q2) => q2.base)?.step ?? '' }) });
    const bx = x + lw + (a4 ? 24 : 16), by = y + (a4 ? 84 : 16), bh = a4 ? 120 : 84, bw = (w - lw - (a4 ? 48 : 32)) / 10;
    steps.forEach((st, i) => {
      const sx = bx + i * bw;
      s += rect(P, { x: sx, y: by, w: bw, h: bh, bg: st.hex, bd: edge(st.hex, q.paper) ? 'hair' : null });
      s += t(P, { f: 'm', x: sx + 2, y: by + bh + 8, size: 12, c: 'ink', h: st.step });
      s += t(P, { f: 'm', x: sx + 2, y: by + bh + 24, size: 12, c: 'quiet', h: st.hex.replace('#', '') });
      if (st.base) s += rect(P, { x: sx, y: by + bh + 44, w: bw, h: 3, bg: 'ink' }) + (!a4 ? t(P, { f: 'm', x: sx + 2, y: by + bh + 50, size: 12, c: 'ink', h: st.name ? up(st.name.split(' ')[0]) : R.brand }) : '');
    });
  });
  if (!a4) s += cap(P, x, 628, w, R.tintsNote); else s += cap(P, x, 96 + 3 * pitch, w, R.tintsNote);
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- pairs: a lanyard pass per ground, the other colours set on it
export function pairs(theme, size, ctx) {
  const q = pal(theme), R = theme.brand.refs, D = theme.brand.dl.pairs, P = kit(theme, size, ctx, q.stock), g = P.g, a4 = g.a4, cs = theme.colours, n = cs.length;
  const cells = a4 ? n + 1 : n, perRow = a4 ? 3 : n, rowsN = Math.ceil(cells / perRow), gap = 16, pw = (g.inner - (perRow - 1) * gap) / perRow;
  const top = a4 ? 96 : 120, ph = a4 ? Math.floor((952 - (rowsN - 1) * (gap + 24)) / rowsN) : 616 - top;
  let s = '';
  cs.forEach((gc, i) => {
    const x = g.col(0) + (i % perRow) * (pw + gap), y = top + Math.floor(i / perRow) * (ph + gap + 24), T = tones(gc.hex, q.night, q.stock), others = cs.filter((_, j) => j !== i);
    s += rect(P, { x: x + pw / 2 - 12, y: y - 36, w: 24, h: 44, bg: q.stage });                       // the strap
    s += rect(P, { x: x + pw / 2 - 20, y: y - 6, w: 40, h: 14, bg: mix(q.night, q.stock, 0.5) });    // the clip
    s += rect(P, { x, y, w: pw, h: ph, bg: gc.hex, bd: edge(gc.hex, q.stock) ? 'hair' : null });
    s += rect(P, { x: x + pw / 2 - 24, y: y + 16, w: 48, h: 10, r: 5, bg: q.stock });                  // the slot
    s += t(P, { f: 'm', x: x + 20, y: y + 40, size: 12, c: T.quiet, h: fill(D.no, { n: pad2(i + 1) }) });
    const nz = fitW(up(gc.name), pw - 40) >= 24 ? 24 : 16; s += dsp(P, { x: x + 20, base: y + 78, size: nz, line: 32, c: T.ink, h: up(gc.name) });
    const rh = Math.min(a4 ? 76 : 88, Math.floor((ph - 140) / others.length));
    others.forEach((fc, j) => {
      const ry = y + 112 + j * rh, r = contrast(fc.hex, gc.hex), v = verdict(r), bad = v === 'Not for text';
      s += hr(P, x + 20, ry, pw - 40, T.hair);
      s += dsp(P, { x: x + 20, base: ry + rh / 2 + 8, size: 24, line: 32, c: fc.hex, st: bad ? STRIKE : '', h: R.sample });
      s += t(P, { f: 'm', x: x + 20 + (a4 ? 72 : 80), y: ry + rh / 2 - 16, size: 12, c: T.ink, h: ratioText(fc.hex, gc.hex) });
      s += t(P, { x: x + 20 + (a4 ? 72 : 80), y: ry + rh / 2, size: 12, wt: 500, c: T.quiet, h: v });
    });
    s += t(P, { f: 'm', x: x + 20, y: y + ph - 32, size: 12, c: T.quiet, h: gc.hex.toUpperCase() });
  });
  if (a4) s += rect(P, { x: g.col(0) + (n % 3) * (pw + gap), y: top + Math.floor(n / 3) * (ph + gap + 24), w: pw, h: ph, bd: 'hair' }) + t(P, { x: g.col(0) + (n % 3) * (pw + gap) + 20, y: top + Math.floor(n / 3) * (ph + gap + 24) + 24, w: pw - 40, size: 16, line: 24, c: 'ink', h: R.pairsKey });
  else s += cap(P, g.col(0), 628, g.inner, R.pairsKey);
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- proportion: a poster painted in the real shares
function treemap(items, x, y, w, h, vert) {
  if (items.length === 1) return [{ ...items[0], x, y, w, h }];
  const tot = items.reduce((a, c) => a + c.share, 0), f = items[0].share / tot;
  const first = vert ? { x, y, w: w * f, h } : { x, y, w, h: h * f };
  return [{ ...items[0], ...first }, ...(vert ? treemap(items.slice(1), x + w * f, y, w - w * f, h, false) : treemap(items.slice(1), x, y + h * f, w, h - h * f, true))];
}
export function proportion(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl.proportion, P = kit(theme, size, ctx, q.stock), g = P.g, a4 = g.a4;
  const items = [...theme.colours].sort((a, b) => b.share - a.share), tot = items.reduce((a, c) => a + c.share, 0);
  const px = g.col(0), py = 96, pw = a4 ? g.inner : g.span(9), ph = a4 ? 600 : 552, m = 16;
  let s = rect(P, { x: px, y: py, w: pw, h: ph, bg: q.paper, bd: 'hair' });
  treemap(items, px + m, py + m, pw - 2 * m, ph - 2 * m, true).forEach((b) => {
    const T = tones(b.hex, q.night, q.stock);
    s += rect(P, { x: b.x, y: b.y, w: b.w, h: b.h, bg: b.hex, bd: edge(b.hex, q.paper) ? 'hair' : null });
    if (b.w >= 96 && b.h >= 56) s += dsp(P, { x: b.x + 16, y: b.y + 12, size: 24, line: 32, c: T.ink, h: `${Math.round((b.share / tot) * 100)}%` });
  });
  const lx = a4 ? g.col(0) : g.col(9), ly = a4 ? py + ph + 32 : py, lw = a4 ? g.inner : g.span(3), rh = a4 ? 56 : 80;
  s += t(P, { f: 'm', x: lx, y: ly, size: 12, c: 'quiet', h: D.head });
  items.forEach((c, i) => {
    const y = ly + 28 + i * rh;
    s += hr(P, lx, y, lw);
    s += rect(P, { x: lx, y: y + 16, w: 16, h: 16, bg: c.hex, bd: 'hair' });
    s += t(P, { x: lx + 28, y: y + 12, size: 16, line: 24, wt: 500, c: 'ink', h: c.name });
    s += t(P, { f: 'm', x: lx + 28, y: y + 36, size: 12, c: 'quiet', h: c.hex.toUpperCase() });
    s += dsp(P, { right: lx + lw, base: y + 40, size: 24, line: 32, c: 'ink', h: `${Math.round((c.share / tot) * 100)}%` });
  });
  s += hr(P, lx, ly + 28 + items.length * rh, lw);
  if (!a4) s += t(P, { x: lx, y: 560, w: lw, size: 12, line: 16, c: 'quiet', h: D.note });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- weights: three weights, and a compositor's type case
export function weights(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl.weights, P = kit(theme, size, ctx, q.stock), g = P.g, a4 = g.a4;
  const wx = g.col(0), ww = a4 ? g.inner : g.span(6), wood = q.night, pit = q.stage;   // the case is Night with Stock letters: palette colours only
  const rows = [['d', 800, D.names[0], D.samples[0], 96], ['b', 500, D.names[1], D.samples[1], 24], ['m', 400, D.names[2], D.samples[2], 24]];
  const rh = a4 ? [196, 128, 128] : [220, 152, 152];
  let y = 96, s = '';
  rows.forEach(([f, wt, name, sample, z], i) => {
    s += hr(P, wx, y, ww, 'ink') + t(P, { f: 'm', x: wx, y: y + 12, size: 12, c: 'quiet', h: name }) + t(P, { f: 'm', right: wx + ww, y: y + 12, size: 12, c: 'quiet', h: D.uses[i] });
    s += f === 'd' ? dsp(P, { x: wx - 4, base: y + rh[i] - 28, size: z, line: z, c: 'ink', h: sample }) : t(P, { f, x: wx, y: y + 48, w: ww, size: z, line: 32, wt, c: 'ink', h: sample });
    if (f !== 'd') s += t(P, { f, x: wx, y: y + 88, w: ww, size: 16, line: 24, wt, c: 'quiet', h: D.lines[i] });
    y += rh[i];
  });
  // the type case
  const cx = a4 ? g.col(0) : g.col(6), cw = a4 ? g.inner : g.span(6), cy = a4 ? 96 + rh.reduce((a, b) => a + b, 0) + 24 : 96, chh = a4 ? 1048 - cy : 552;
  const rowsC = []; theme.chars.forEach((line) => { const a = [...line]; for (let i = 0; i < a.length; i += 13) rowsC.push(a.slice(i, i + 13)); });
  const gp = 4, cwid = (cw - 2 * 12 - gp * 12) / 13, cht = (chh - 24 - 28 - gp * (rowsC.length - 1)) / rowsC.length;
  s += rect(P, { x: cx, y: cy, w: cw, h: chh, bg: wood });
  s += t(P, { f: 'm', x: cx + 12, y: cy + chh - 28, size: 12, c: tones(wood, q.night, q.stock).ink, h: D.case });
  const hole = mix(q.stage, q.night, 0.5);          // compartments with no sort in them
  rowsC.forEach((row, r) => {
    for (let c = row.length; c < 13; c++) s += rect(P, { x: cx + 12 + c * (cwid + gp), y: cy + 12 + r * (cht + gp), w: cwid, h: cht, bg: hole });
    row.forEach((ch, c) => {
      const bx = cx + 12 + c * (cwid + gp), by = cy + 12 + r * (cht + gp);
      s += rect(P, { x: bx, y: by, w: cwid, h: cht, bg: pit });
      s += dsp(P, { x: bx, y: by + (cht - 32) / 2, w: cwid, ta: 'center', size: 24, line: 32, c: q.stock, h: ch });
    });
  });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- scale: the billing hierarchy on a Night poster
export function scale(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl.scale, P = kit(theme, size, ctx, q.stock), g = P.g, a4 = g.a4, U = theme.uiType;
  const px = g.col(0), py = 96, pw = g.inner, ph = a4 ? 952 : 552, N = q.N;
  let s = rect(P, { x: px, y: py, w: pw, h: ph, bg: q.night });
  s += t(P, { f: 'm', x: px + 32, y: py + 24, size: 12, c: N.quiet, h: D.head }) + t(P, { f: 'm', right: px + pw - 32, y: py + 24, size: 12, c: N.quiet, h: D.event });
  const wts = U.map((u) => u.size * 1.4 + 56), tot = wts.reduce((a, b) => a + b, 0), avail = ph - 64 - 24;
  let y = py + 64;
  U.forEach((u, i) => {
    const h = (wts[i] / tot) * avail, f = u.f || 'b', hl = i === 0;
    s += hr(P, px + 32, y, pw - 64, N.hair);
    const sy = y + (h - u.line) / 2;
    s += t(P, { f, x: px + (a4 ? 32 : g.col(2) - g.col(0) + 32), y: sy, w: a4 ? pw - 64 : g.span(6), size: u.size, line: u.line, wt: u.weight, c: hl ? q.red : N.ink, h: u.sample });
    s += t(P, { f: 'm', x: px + 32, y: y + 12, size: 12, c: N.quiet, h: `${pad2(i + 1)}  ${up(u.name)}` });
    if (a4) s += t(P, { f: 'm', right: px + pw - 32, y: y + 12, size: 12, c: N.ink, h: `${u.size} / ${u.line} / ${u.weight}` });
    else s += t(P, { f: 'm', x: g.col(8), y: sy + (u.line - 16) / 2 - 8, size: 12, c: N.ink, h: `${u.size} / ${u.line} / ${u.weight}` }) + t(P, { x: g.col(8), y: sy + (u.line - 16) / 2 + 8, size: 12, line: 16, c: N.quiet, h: u.use });
    if (a4) s += t(P, { x: px + 32, y: y + h - 28, size: 12, c: N.quiet, h: u.use });
    y += h;
  });
  s += hr(P, px + 32, y, pw - 64, N.hair);
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- type-use: three ruled rows by role, each a specimen in a real gig-night use, its face and size on the right
// Door board (Anybody), Set times (DM Mono), Fine print (Work Sans). The door-list tick is the only bullet.
export function typeUse(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl.typeUse, U = theme.brand.typeUse, bill = theme.brand.dl.bill, P = kit(theme, size, ctx, q.stock), g = P.g, a4 = g.a4;
  const x0 = g.col(0), y0 = 96, rh = a4 ? 304 : (g.liveBottom - y0) / 3, pad = a4 ? 28 : 16;   // A4: shorter rows, so the specimen panels are not tall and empty
  const lw = a4 ? 128 : g.span(3), px = a4 ? x0 + lw + 16 : g.col(3), pw = a4 ? 432 : g.span(6), sx = a4 ? px + pw + 16 : g.col(9), sw = g.right - sx;
  const ph = Math.round(rh - 2 * pad), inkOf = (hex) => tones(hex, q.night, q.stock);
  const panels = [q.night, q.band, q.paper];
  let s = '';
  D.rows.forEach((r, i) => {
    const y = y0 + i * rh, py = y + pad, bg = panels[i], K = inkOf(bg), tk = tickInk(theme, bg);
    s += hr(P, x0, y, g.inner, 'ink');
    // role, at the left
    s += t(P, { f: 'm', x: x0, y: y + 20, size: 12, c: 'quiet', h: r.n });
    s += dsp(P, { x: x0, y: y + 44, w: lw, size: 24, line: 32, c: 'ink', h: r.role });
    s += t(P, { x: x0, y: y + (a4 ? 108 : 92), w: lw - (a4 ? 0 : 16), size: 12, line: 16, c: 'quiet', h: r.use });
    // the specimen, in the middle
    s += rect(P, { x: px, y: py, w: pw, h: ph, bg, bd: i === 2 ? P.T.hair : undefined });
    const bx = px + 24;
    if (i === 0) {
      const hh = 16 + 8 + 56 + 32, oy = py + Math.round((ph - hh) / 2);
      s += t(P, { f: 'm', x: bx, y: oy, size: 12, c: K.quiet, h: D.board.kicker });
      s += dsp(P, { x: bx, y: oy + 24, w: pw - 48, size: 48, line: 56, c: K.ink, h: U.heading });
      s += dsp(P, { x: bx, y: oy + 80, w: pw - 48, size: 24, line: 32, c: K.ink, h: D.board.line });
    } else if (i === 1) {
      const pitch = a4 ? 38 : 24, oy = py + Math.round((ph - bill.length * pitch) / 2);
      bill.forEach(([tm, who], k) => {
        const ry = oy + k * pitch, sold = k === D.sold.index;
        s += tick(P, bx, ry + (pitch - 17) / 2, 20, tk);
        s += t(P, { f: 'm', x: bx + 36, y: ry + (pitch - 16) / 2, size: 12, c: K.quiet, h: tm });
        s += t(P, { f: 'm', x: bx + 96, y: ry + (pitch - 16) / 2, size: 12, c: K.ink, h: who });
        if (sold) {
          s += t(P, { f: 'm', right: px + pw - 24, y: ry + (pitch - 16) / 2, size: 12, wt: 500, c: K.ink, h: D.sold.label });
          s += tick(P, px + pw - 24 - 58 - 38, ry + (pitch - 24) / 2 - 2, 28, tk);
        }
      });
    } else {
      const pitch = a4 ? 52 : 36, oy = py + Math.round((ph - D.fine.length * pitch) / 2);
      D.fine.forEach((l, k) => {
        const ry = oy + k * pitch;
        s += tick(P, bx, ry + (pitch - 17) / 2, 20, tk);
        s += t(P, { x: bx + 36, y: ry + (pitch - 24) / 2, w: pw - 96, size: 16, line: 24, c: K.ink, h: l });
      });
    }
    // face and size, at the right
    s += t(P, { x: sx, y: y + 20, w: sw, size: 16, line: 24, wt: 500, c: 'ink', h: r.face });
    s += t(P, { f: 'm', x: sx, y: y + 48, w: sw, size: 12, c: 'ink', h: r.cut });
    s += t(P, { x: sx, y: y + 72, w: sw, size: 12, line: 16, c: 'quiet', h: r.note });
  });
  s += hr(P, x0, a4 ? y0 + 3 * rh : g.liveBottom, g.inner, 'ink');
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- imagery: the crowd photo, with the lines that make it
export function imagery(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl.imagery, R = theme.brand.refs, P = kit(theme, size, ctx, q.stock), g = P.g, a4 = g.a4;
  const sx = g.col(0), sw = a4 ? g.inner : g.span(8), sh = a4 ? 520 : 552, tot = theme.colours.reduce((a, c) => a + c.share, 0);
  let s = slot(P, { key: 'imagery-crowd', x: sx, y: 96, w: sw, h: sh, bg: q.stage, label: D.slot, cap: 'tl', draw: crowdArt });
  const lx = a4 ? g.col(0) : g.col(8), lw = a4 ? g.span(2) : g.span(4), ly = a4 ? 96 + sh + 32 : 96;
  D.lines.forEach(([k, v], i) => {
    const x = a4 ? g.col(i * 2) : lx, y = a4 ? ly : ly + i * 72;
    s += hr(P, x, y, lw) + t(P, { f: 'm', x, y: y + 12, size: 12, c: 'quiet', h: up(k) }) + t(P, { x, y: y + (a4 ? 32 : 32), w: lw, size: 16, line: 24, c: 'ink', h: v });
  });
  const tw = a4 ? g.span(3) : g.span(4), th = a4 ? 200 : 144, ty = a4 ? ly + 140 : ly + 3 * 72 + 24, t2 = a4 ? g.col(3) : lx;
  const M = 480, mark = theme.hooks.mark(M, q.stock, q.red, 'im');        // a crop of the E: the top bar, the gap and the first dot
  s += rect(P, { x: a4 ? g.col(0) : lx, y: ty, w: tw, h: th, bg: q.night, bd: 'ink', st: 'overflow:hidden', html: `<div class="a" style="left:${-M / 5}px;top:${-M / 10}px">${mark}</div>` });
  s += cap(P, a4 ? g.col(0) : lx, ty + th + 8, tw, R.captions[0]);
  if (!a4) { /* the colour fields sit under the type crop on 16:9 only if there is room */ }
  const cy = a4 ? ty : ty + th + 56;
  if (!a4 && cy + 80 < 640) {
    let hx = 0, bs = ''; theme.colours.forEach((c, i, arr) => { const ww = i === arr.length - 1 ? tw - hx : Math.round((c.share / tot) * tw); bs += `<div class="a" style="left:${hx}px;top:0;width:${ww}px;height:80px;background:${c.hex}"></div>`; hx += ww; });
    s += rect(P, { x: lx, y: cy, w: tw, h: 80, bd: 'hair', st: 'overflow:hidden', html: bs }) + cap(P, lx, cy + 88, tw, R.captions[1]);
  } else if (a4) {
    let hx = 0, bs = ''; theme.colours.forEach((c, i, arr) => { const ww = i === arr.length - 1 ? tw - hx : Math.round((c.share / tot) * tw); bs += `<div class="a" style="left:${hx}px;top:0;width:${ww}px;height:${th}px;background:${c.hex}"></div>`; hx += ww; });
    s += rect(P, { x: t2, y: cy, w: tw, h: th, bd: 'hair', st: 'overflow:hidden', html: bs }) + cap(P, t2, cy + th + 8, tw, R.captions[1]);
  }
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- digital: the site, a phone, and the four parts it is made of
// the phone screen, drawn: the same site on one narrow column (used while there is no phone photo)
const wrapLines = (txt, maxW, z) => { const out = []; let cur = ''; txt.split(' ').forEach((wd) => { const tr = cur ? `${cur} ${wd}` : wd; if (!cur || ew(tr, z) <= maxW) cur = tr; else { out.push(cur); cur = wd; } }); if (cur) out.push(cur); return out; };
function phoneScreen(P, x, y, w, h, theme, q) {
  const DS = theme.brand.dl.site, acts = theme.brand.dl.bill.slice(1, 4), pad = 12, iw = w - 2 * pad, N = q.N;
  let s = rect(P, { x, y, w, h, bg: q.night }) + rect(P, { x, y, w, h: 56, bg: q.stage });
  s += rect(P, { x: x + pad, y: y + 26, w: 20, h: 20, html: theme.hooks.mark(20, q.stock, q.red, 'ph') });
  [0, 6, 12].forEach((o) => { s += rect(P, { x: x + w - pad - 16, y: y + 30 + o, w: 16, h: 2, bg: q.stock }); });
  s += t(P, { f: 'm', x: x + pad, y: y + 72, size: 12, c: N.quiet, h: DS.date.split('. ').pop() });
  const hl = wrapLines(DS.head.join(' '), iw, 16);
  hl.forEach((l, i) => { s += dsp(P, { x: x + pad, y: y + 96 + i * 20, size: 16, line: 20, c: N.ink, h: l }); });
  const ry = y + 96 + hl.length * 20 + 16;
  acts.forEach(([tm, who], i) => {
    const yy = ry + i * 48;
    s += hr(P, x + pad, yy, iw, N.hair) + t(P, { f: 'm', x: x + pad, y: yy + 6, size: 12, c: N.quiet, h: tm }) + t(P, { x: x + pad, y: yy + 22, w: iw, size: 16, line: 24, c: N.ink, h: who });
  });
  const by = y + h - 52;
  return s + rect(P, { x: x + pad, y: by, w: iw, h: 36, bg: q.red }) + t(P, { x: x + pad, y: by + 6, w: iw, ta: 'center', size: 16, line: 24, wt: 500, c: q.night, h: DS.button });
}
export function digital(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl.digital, P = kit(theme, size, ctx, q.stock), g = P.g, a4 = g.a4;
  let s = a4 ? site(P, g.col(0), 96, g.inner, 520) : site(P, g.col(0), 96, g.span(7), 552);
  const pw = a4 ? 226 : 196, ph = a4 ? 404 : 400, px = a4 ? g.col(0) : g.col(7), py = a4 ? 648 : 112;
  s += rect(P, { x: px, y: py, w: pw, h: ph, bg: q.stage, r: 18, bd: 'hair' });
  if (hasImage('digital-phone')) s += slot(P, { key: 'digital-phone', x: px + 10, y: py + 10, w: pw - 20, h: ph - 20, bg: q.night, label: D.slot, cap: 'bl' });
  else s += phoneScreen(P, px + 10, py + 10, pw - 20, ph - 20, theme, q);
  s += rect(P, { x: px + pw / 2 - 24, y: py + 16, w: 48, h: 6, r: 3, bg: q.night });
  const nx = a4 ? g.col(2) : g.col(9), nw = a4 ? g.span(4) : g.span(3), ny = a4 ? 648 : 112, rh = a4 ? 100 : 124;
  s += t(P, { f: 'm', x: nx, y: ny - 16 + (a4 ? 0 : 0), size: 12, c: 'quiet', h: D.head });
  NOTES.forEach(([k, v], i) => {
    const y = ny + 20 + i * rh;
    s += hr(P, nx, y, nw) + t(P, { f: 'm', x: nx, y: y + 14, size: 12, c: 'ink', h: pad2(i + 1) });
    s += t(P, { x: nx + 40, y: y + 8, w: nw - 40, size: 16, line: 24, wt: 500, c: 'ink', h: D.parts[i][0] }) + t(P, { x: nx + 40, y: y + 36, w: nw - 40, size: 12, line: 16, c: 'quiet', h: D.parts[i][1] });
  });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- print: a door ticket that prints every night, a wristband, a print spec table, and a photo of the wristband on a wrist
// The drinks card (drawn on the `drinks` page in stage2.js) never changes its layout: the arc label on top, the name in two lines (upright, then italic), one drawing, and the fact row in the same place.
const GLASS = {
  pint: (k, r) => `<path d="M8 4H52L46 76H14Z" stroke="${k}" stroke-width="2.5"/><path d="M10.4 20H49.6L46 76H14Z" fill="${r}" stroke="none"/><path d="M8 4H52L46 76H14Z" stroke="${k}" stroke-width="2.5" fill="none"/>`,
  wine: (k, r) => `<path d="M13.5 18H46.5C46 32 40 41 30 41C20 41 14 32 13.5 18Z" fill="${r}" stroke="none"/><path d="M12 4C12 30 18 42 30 42C42 42 48 30 48 4Z" stroke="${k}" stroke-width="2.5"/><path d="M30 42V74M18 76H42" stroke="${k}" stroke-width="2.5"/>`,
  rocks: (k, r) => `<path d="M9.4 34H50.6L48 72H12Z" fill="${r}" stroke="none"/><path d="M8 20H52L48 72H12Z" stroke="${k}" stroke-width="2.5"/><path d="M22 40H36V54H22Z" stroke="${k}" stroke-width="2"/>`,
};
export function drinkCard(P, x, y, w, h, c, id, q, top) {
  const K = tones(q.stage, q.night, q.stock), dh = h - 48 - 8 - 112, sc = Math.min(dh / 100, 2.2), mono = P.theme.fonts.mono;
  let s = rect(P, { x, y, w, h, bg: q.stage });
  s += rect(P, { x, y, w, h: 44, html: `<svg data-nocheck width="${w}" height="44" viewBox="0 0 ${w} 44"><defs><path id="arc${id}" d="M16 40Q${w / 2} -2 ${w - 16} 40"/></defs><text font-family="${mono}" font-size="12" letter-spacing="1.5" fill="${K.quiet}" text-anchor="middle"><textPath href="#arc${id}" startOffset="50%">${esc(top)}</textPath></text></svg>` });
  s += dsp(P, { x, y: y + 50, w, ta: 'center', size: 24, line: 28, c: K.ink, h: c.a });
  s += t(P, { x, y: y + 80, w, ta: 'center', size: 16, line: 24, c: K.ink, st: 'font-style:italic;', h: c.b });
  const gw = 60 * sc, gx = (w - gw) / 2;
  s += rect(P, { x, y: y + 112, w, h: dh, html: `<svg width="${w}" height="${dh}" viewBox="0 0 ${w} ${dh}"><g transform="translate(${gx} ${(dh - 80 * sc) / 2}) scale(${sc})" fill="none" stroke-linejoin="round" stroke-linecap="round">${GLASS[c.g](K.ink, q.red)}</g></svg>` });
  const fy = y + h - 48, cw = w / 3;
  s += hr(P, x + 16, fy, w - 32, K.hair);
  [['ABV', c.abv], ['GLASS', c.glass], ['SIZE', c.size]].forEach(([k, v], i) => {
    s += t(P, { f: 'm', x: x + i * cw, y: fy + 8, w: cw, ta: 'center', size: 12, c: K.quiet, h: k });
    s += t(P, { f: 'm', x: x + i * cw, y: fy + 24, w: cw, ta: 'center', size: 12, c: K.ink, h: v });
    if (i) s += rect(P, { x: x + i * cw, y: fy + 8, w: 1, h: 32, bg: K.hair });
  });
  return s;
}
export function print(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl.print, P = kit(theme, size, ctx, q.stock), g = P.g, a4 = g.a4;
  const tw = a4 ? g.inner : g.span(8), th = a4 ? 200 : 144, sw = a4 ? 160 : 184, gap = 24, bw = tw - sw;
  const set = [[q.night, q.red], [q.band, q.night]];
  let s = '';
  D.tickets.forEach((k, i) => {
    const x = g.col(0), y = 96 + i * (th + gap), [body, stub] = set[i], B = tones(body, q.night, q.stock), K = tones(stub, q.night, q.stock);
    s += ticket(P, { x, y, w: tw, h: th, body, stub, sw });
    s += t(P, { f: 'm', x: x + 24, y: y + 20, size: 12, c: B.quiet, h: k.top });
    s += dsp(P, { x: x + 24, base: y + (a4 ? 96 : 72), size: 48, line: 48, c: B.ink, h: k.ttl });
    s += t(P, { x: x + 24, y: y + (a4 ? 116 : 84), w: bw - 48, size: 16, line: 24, c: B.ink, h: k.sub });
    s += t(P, { f: 'm', x: x + 24, y: y + th - 36, size: 12, c: B.quiet, h: k.spec });
    s += t(P, { f: 'm', x: x + bw + 24, y: y + 20, size: 12, c: K.ink, h: D.admit }) + dsp(P, { x: x + bw + 24, base: y + th - 20, size: 48, line: 48, c: K.ink, h: k.big });
    if (i) s += cut(P, g.col(0), y - gap / 2, tw);
    if (i === 0) {                                                  // every night the room opens, tonight ticked with the door-list tick
      D.nights.days.forEach((d, n) => {
        const nx = x + bw - 24 - (D.nights.days.length - n) * (a4 ? 46 : 52) + 15;
        s += t(P, { f: 'm', x: nx, y: y + 56, size: 12, c: n === D.nights.tonight ? B.ink : B.quiet, h: d });
        if (n === D.nights.tonight) s += tick(P, nx + 11 - 16, y + 20, 32, tickInk(theme, body));
      });
    }
  });
  // the print spec: one ruled row for each thing the venue prints
  const ty = 96 + 2 * (th + gap), rowH = a4 ? 64 : 60, colW = a4 ? [92, 188, 104, 170, 160] : [96, 184, 120, 176, 208];
  const cx = colW.map((_, i) => g.col(0) + colW.slice(0, i).reduce((a, b) => a + b, 0));
  s += cut(P, g.col(0), ty - gap / 2, tw);
  D.spec.head.forEach((h, i) => { s += t(P, { f: 'm', x: cx[i], y: ty + 4, size: 12, c: 'quiet', h }); });
  D.spec.rows.forEach((r, n) => {
    const y = ty + 32 + n * rowH;
    s += hr(P, g.col(0), y, tw, 'quiet');
    r.forEach((v, i) => {
      if (i === 2) s += t(P, { f: 'm', x: cx[i], y: y + 12, w: colW[i] - 16, size: 12, c: 'ink', h: v });
      else s += t(P, { x: cx[i], y: y + 8, w: colW[i] - 16, size: 16, line: 24, wt: i ? 400 : 500, c: 'ink', h: v });
    });
  });
  s += hr(P, g.col(0), ty + 32 + D.spec.rows.length * rowH, tw, 'quiet');
  const sx = a4 ? g.col(0) : g.col(8), sy = a4 ? ty + 32 + D.spec.rows.length * rowH + 24 : 96, swd = a4 ? g.inner : g.span(4), shh = a4 ? 1048 - sy - 28 : 508;
  s += slot(P, { key: 'print-wrist', x: sx, y: sy, w: swd, h: shh, bg: q.stage, label: D.slot, cap: 'tl', draw: wristArt });
  s += cap(P, sx, sy + shh + 8, swd, D.cap);
  return dlFrame(P, s, { perf: true });
}
