// Foundry's bold pages. One thing, very large, on a full ground of colour (mark, palette, faces, weights, digital).
// Both books draw these (sample and customer). Pages read colour through tk(theme) and P.T, never a fixed hex, so any palette holds.
// "First colour" = the palette's first colour that is not a grey, paper or ink.
import { kit, frame, t, rect, esc } from '../../08_v2_book/lib/blocks.js';
import { tones, oklch, contrast, ramp, rgbText, cmykText } from '../../08_v2_book/lib/tones.js';
import { rule } from '../../08_v2_book/lib/rules.js';
import { faceFor, fitName, measure, wrap } from '../../08_v2_book/lib/brand/fit.js';
import { tk } from './tokens.js';
import { ensureContrast } from '../../08_v2_book/lib/brand/palette.js';
import { chrome } from './pages.js';
import { drawPaints, manyPaints } from '../../08_v2_book/lib/brand/logo.js';
import { alphabet, asSupplied, crops, fillText, letters, losesColour, markArt, needle, repeat, shapeOf, supplied, wholeMark } from '../../08_v2_book/lib/brand/shape.js';

const up = (h) => h.toUpperCase();
export const accents = (theme) => {
  const K = tk(theme), seen = new Set(), main = theme.colours.find((c) => c.main)?.hex.toUpperCase();   // a customer's main colour leads, however grey or dark
  return theme.colours.map((c) => up(c.hex)).filter((h) => h !== up(K.ink) && h !== up(K.paper) && (h === main || oklch(h).c >= 0.04) && !seen.has(h) && seen.add(h)).sort((a, b) => (b === main) - (a === main));
};
export const firstColour = (theme) => accents(theme)[0] ?? tk(theme).ink;

// a page on a ground: build(P, g, theme, K, ctx) returns the body; the running head, foot and folio are drawn on top
const page = (groundOf, build) => (theme, size, ctx) => {
  const P = kit(theme, size, ctx, groundOf(theme)), body = build(P, P.g, theme, tk(theme), ctx);
  return frame(P, body + chrome(P, ctx, {}, theme), { head: false, foot: false });
};
const clip = (P, x, y, w, h, html) => rect(P, { id: 'box', x, y, w, h, st: 'overflow:hidden', html });
const inkOn = (theme, hex) => tones(hex, theme.inkDark, theme.inkLight);

// ---- B1 mark: the first colour, the mark about 900 high, cut by the right and bottom edges
export const mark = page(firstColour, (P, g, theme, K, ctx) => {
  const a4 = g.a4, ink = P.T.ink, S = 900, m = g.margin;
  const mx = a4 ? g.w - 520 : g.w - 640, my = a4 ? 380 : 96;
  let s = '';
  if (theme.source) {   // a customer's mark is shown whole, on a panel of the page's ground when the first colour would hide one of its own
    const [bx, by, bw, bh] = a4 ? [m, 400, g.inner, 640] : [m + 520, 96, g.right - m - 520, 560], plate = losesColour(theme, P.ground), on = plate ? theme.ground : P.ground;
    const k = !theme.logo?.svg && !theme.logo?.image ? { html: theme.hooks.mark(Math.min(bw, bh), ink, ink, 'bm') } : wholeMark(theme, bw * (plate ? 0.72 : 1), bh * (plate ? 0.72 : 0.94), plate ? K.ink : ink, on, 'bm');
    s = rect(P, { id: 'mark-large', kind: 'logo', x: bx, y: by, w: bw, h: bh, bg: plate ? on : undefined, r: plate ? 24 : undefined, st: 'display:flex;align-items:center;justify-content:center;line-height:0;', html: k.html });
  } else s = clip(P, mx, my, g.w - mx, g.h - my, `<div class="a lg" style="left:0;top:0">${theme.hooks.mark(S, ink, ink, 'bm')}</div>`);
  if (!ctx.single) s += rect(P, { fixed: true, x: g.right - 68, y: a4 ? 1088 : 684, w: 68, h: 24, r: 999, bg: P.ground });
  // a long name sets the sentence smaller, so it stays clear of the panel and the sizes under it
  const nw = theme.source ? 492 : 520, nz = theme.source ? [32, 28, 24, 20, 16].find((z) => wrap(theme.brand.markNote, faceFor(theme, 'body'), z, nw).length * z * 1.25 <= 140) ?? 14 : 32;
  s += t(P, { id: 'text', x: m, y: a4 ? 120 : 128, w: a4 ? g.inner : nw, size: a4 ? 24 : nz, line: a4 ? 32 : Math.round(nz * 1.25), c: ink, h: theme.brand.markNote });
  const ry = a4 ? 300 : g.h - 152;
  if (theme.source && !a4) {   // the same mark at the sizes it is used at, on one foot, and the room it keeps
    const none = !theme.logo?.svg && !theme.logo?.image, B = shapeOf(theme), ar = none ? 1 : B.w / B.h, plate = losesColour(theme, P.ground), hs = ar > 1.9 ? [56, 32, 16] : [96, 48, 16]; let x = m; const foot = 420, room = 492, pad = (h) => (plate ? Math.round(h * 0.2) : 0);
    // side by side where they fit; a wide logo stacks its sizes, each label at its right, and one too wide even at 16 px leaves them to the line below
    const across = hs.reduce((a, h) => a + Math.max(Math.round(h * ar) + 2 * pad(h), 56) + 40, -40) <= room, down = across ? [] : [48, 32, 24, 16].filter((h) => h * ar + 2 * pad(h) <= room - 64).slice(0, 3);
    let y = foot + 16 - down.reduce((a, h) => a + h + 2 * pad(h) + 20, -20);
    down.forEach((h, i) => {
      const w = Math.round(h * ar), p = pad(h);
      s += rect(P, { fixed: true, x: m, y, w: w + 2 * p, h: h + 2 * p, bg: plate ? theme.ground : undefined, r: plate ? 8 : undefined, st: 'display:flex;align-items:center;justify-content:center;line-height:0;', html: `<div data-nocheck>${wholeMark(theme, w, h, plate ? K.ink : ink, plate ? theme.ground : P.ground, 'bz' + i).html}</div>` });
      s += t(P, { fixed: true, f: 'm', x: m + w + 2 * p + 16, y: y + p + Math.round((h - 20) / 2), size: 14, line: 20, c: ink, h: `${h} px` });
      y += h + 2 * p + 20;
    });
    if (across) hs.forEach((h, i) => {
      const w = Math.round(h * ar), mk = none ? theme.hooks.mark(h, ink, ink, 'bz' + i) : wholeMark(theme, w, h, plate ? K.ink : ink, plate ? theme.ground : P.ground, 'bz' + i).html, p = plate ? Math.round(h * 0.2) : 0;
      s += rect(P, { fixed: true, x, y: foot - h - 2 * p, w: w + 2 * p, h: h + 2 * p, bg: plate ? theme.ground : undefined, r: plate ? 8 : undefined, st: 'display:flex;align-items:center;justify-content:center;line-height:0;', html: `<div data-nocheck>${mk}</div>` });
      s += t(P, { fixed: true, f: 'm', x, y: foot + 16, size: 14, line: 20, c: ink, h: `${h} px` });
      x += Math.max(w + 2 * p, 56) + 40;
    });
    s += rect(P, { x: m + 200 + 40, y: ry, w: 240, h: 1, bg: P.T.hair }) + t(P, { fixed: true, f: 'm', x: m + 240, y: ry + 16, size: 12, c: ink, h: 'Clear space' }) + t(P, { fixed: true, x: m + 240, y: ry + 40, size: 24, line: 32, c: ink, h: 'A quarter of its height' });
  }
  s += rect(P, { x: m, y: ry, w: theme.source && !a4 ? 200 : 280, h: 1, bg: P.T.hair });
  s += t(P, { id: 'smallest-size', f: 'm', x: m, y: ry + 16, size: 12, c: ink, h: 'Smallest size' });
  s += t(P, { id: 'px-mm', x: m, y: ry + 40, size: 24, line: 32, c: ink, h: '16 px, 5 mm' });
  return s;
});

// ---- B2 palette: full-width bands edge to edge, heights by share of use (none under 40 px)
export const palette = page((theme) => theme.ground, (P, g, theme, K) => {
  const cs = [...theme.colours].sort((a, b) => b.share - a.share), tot = cs.reduce((a, c) => a + c.share, 0), a4 = g.a4;
  const top = 72, H = g.h - 48 - top, MIN = 40, hs = cs.map(() => 0), fixed = new Set();
  for (let again = true; again;) {
    again = false; const rest = cs.reduce((a, c, i) => a + (fixed.has(i) ? 0 : c.share), 0), room = H - fixed.size * MIN;
    cs.forEach((c, i) => { if (fixed.has(i)) { hs[i] = MIN; return; } hs[i] = (room * c.share) / rest; if (hs[i] < MIN) { fixed.add(i); again = true; } });
  }
  if (theme.source && !a4 && cs.length > 2) {   // the two largest hold their full details; the others share even rows under them
    const r = cs.length - 2, each = Math.max(MIN, Math.min(96, 280 / r)), rest = H - each * r; cs.forEach((c, i) => { hs[i] = i > 1 ? each : rest / 2; });
  }
  let used = 0; const ys = hs.map((h, i) => { const y = top + used, r = i === hs.length - 1 ? top + H - y : Math.round(h); used += r; return [y, r]; });
  let s = '';
  cs.forEach((c, i) => {
    const [y, h] = ys[i], T = inkOn(theme, c.hex), m = g.margin;
    s += rect(P, { x: 0, y, w: g.w, h, bg: c.hex });
    if (contrast(c.hex, P.ground) < 1.3) s += rect(P, { x: 0, y, w: g.w, h: 1, bg: K.line }) + rect(P, { x: 0, y: y + h - 1, w: g.w, h: 1, bg: K.line });
    const said = rule(theme, `job.${c.name}`), job = theme.source && cs.slice(0, i).some((q) => rule(theme, `job.${q.name}`).replace(/<[^>]*>/g, '') === said.replace(/<[^>]*>/g, '')) ? '' : said, hex = up(c.hex);
    if (h >= 120) {
      const ns = h >= 280 ? (a4 ? 56 : 72) : theme.source && !a4 && h >= 150 ? [80, 72, 64, 56, 48].find((z) => measure(c.name, faceFor(theme, 'display'), z) <= 820) ?? 40 : 40;
      s += t(P, { id: 'text', f: 'd', x: m, y: y + 24, size: ns, line: Math.round(ns * 1.1), c: T.ink, h: c.name });
      s += t(P, { id: 'job', x: m, y: y + 24 + Math.round(ns * 1.1) + 8, w: a4 ? g.inner : 640, size: a4 ? 16 : 20, line: a4 ? 24 : 28, c: T.ink, html: job });
      if (theme.source && !a4) s += t(P, { fixed: true, f: 'm', right: g.right, y: y + 28, size: 18, line: 26, c: T.ink, html: [hex, `RGB ${rgbText(hex)}`, `CMYK ${cmykText(hex)}`].slice(0, h >= 130 ? 3 : 2).join('<br>') });
      else s += t(P, { fixed: true, f: 'm', x: m, y: y + 24 + Math.round(ns * 1.1) + (a4 ? 40 : 44), size: a4 ? 14 : 18, line: a4 ? 16 : 24, c: T.ink, h: hex });
    } else {
      const ty = y + Math.round((h - 24) / 2);
      const nw = a4 ? 150 : 300, face = faceFor(theme, 'body', 500), ns = (a4 ? [16, 15, 14, 13, 12] : [20, 18, 16, 14, 12]).find((z) => measure(c.name, face, z) <= nw - 2), nl = ns ? 24 : 16;   // a long name is set smaller to stay on one line; past 12 px it takes two
      s += t(P, { id: 'text-b', x: m, y: ns ? ty : y + Math.round((h - 32) / 2), w: nw, size: ns || 12, line: nl, st: ns ? 'white-space:nowrap;' : undefined, wt: 500, c: T.ink, h: c.name });
      s += t(P, { id: 'job-b', x: m + (a4 ? 160 : 320), y: a4 ? y + Math.round((h - 16) / 2) : ty, w: a4 ? 400 : 700, size: a4 ? 12 : 20, line: a4 ? 16 : 24, c: T.ink, html: job });
      s += t(P, { fixed: true, f: 'm', right: g.right, y: y + Math.round((h - (a4 ? 16 : 24)) / 2), size: a4 ? 14 : 18, line: a4 ? 16 : 24, c: T.ink, h: hex });
    }
  });
  return s;
});

// ---- B3 faces: ink ground, each face's name very large (160 or as fits)
export const faces = page((theme) => tk(theme).ink, (P, g, theme, K) => {
  const F = theme.faceInfo, n = F.length, a4 = g.a4, W = g.inner, top = 96, rowH = (g.h - 72 - top) / n, mono = (f) => /mono/i.test(f.family) || /^(values|times)/i.test(f.role);
  const sizes = [160, 144, 128, 112, 96, 88, 80, 72, 64, 56, 48, 40];
  let size = Math.min(...F.map((f) => fitName(f.family, faceFor(theme, mono(f) ? 'mono' : 'display'), W, sizes, { maxLines: 1, track: (z) => (mono(f) ? -0.02 : theme.type.track(z)) }).size));
  size = Math.min(size, Math.floor((rowH - 56) / 1.05));
  let s = '';
  if (theme.source && !a4) {   // each face beside its whole alphabet; the heading face takes the largest row
    const part = F.map((f, i) => (i ? 1 : n > 2 ? 1.25 : n > 1 ? 1.55 : 1)), sum = part.reduce((a, b) => a + b, 0), H = g.h - 64 - top, ax = g.margin + 400, aw = g.right - ax; let y = top;
    F.forEach((f, i) => {
      const h = Math.round((H * part[i]) / sum), m = mono(f), role = m ? 'mono' : i ? 'body' : 'display', wt = i || m ? 400 : theme.type.displayWeight, A = alphabet(theme, role, wt, aw, h - 36, { max: 84 });
      const nz = fitName(f.family, faceFor(theme, role, wt), 368, [56, 48, 44, 40, 36, 32, 28, 24], { maxLines: 1 }).size;
      s += rect(P, { fixed: true, x: g.margin, y, w: W, h: 1, bg: P.T.hair });
      s += t(P, { id: 'family', f: m ? 'm' : i ? 'b' : 'd', x: g.margin, y: y + 18, size: nz, line: Math.round(nz * 1.2), wt, c: P.T.ink, st: `font-family:'${f.family}',${m ? 'monospace' : 'sans-serif'};`, h: f.family });
      s += t(P, { id: 'weights', x: g.margin, y: y + 18 + Math.round(nz * 1.2) + 8, w: 340, size: 18, line: 24, c: P.T.ink, h: `${f.role}. ${/[,\s]/.test(String(f.weights).trim()) ? 'Weights' : 'Weight'} ${f.weights}.${f.note ? ` ${f.note}` : ''}` });
      s += t(P, { fixed: true, f: m ? 'm' : i ? 'b' : 'd', x: ax, y: y + 16, size: A.size, line: A.line, wt, ls: 0, c: P.T.ink, st: 'white-space:nowrap;', html: A.rows.map(esc).join('<br>') });
      y += h;
    });
    return s;
  }
  F.forEach((f, i) => {
    const y = top + i * rowH, m = mono(f);
    s += t(P, { id: 'family', f: m ? 'm' : 'd', x: g.margin - Math.round(size * 0.03), y, size, line: Math.round(size * 1.05), c: P.T.ink, ls: m ? -0.02 : undefined, st: `font-family:'${f.family}',${m ? 'monospace' : 'sans-serif'};`, h: f.family });
    s += t(P, { id: 'weights', x: g.margin, y: y + Math.round(size * 1.05) + 8, w: W, size: a4 ? 16 : 22, line: a4 ? 24 : 28, c: P.T.ink, h: `${f.role}. ${/[,\s]/.test(String(f.weights).trim()) ? 'Weights' : 'Weight'} ${f.weights}.${f.note ? ` ${f.note}` : ""}` });
  });
  return s;
});

// ---- B4 weights: the figures 0 to 9, very large, one line per weight, lined up in fixed cells
export const weights = page(firstColour, (P, g, theme, K) => {
  const Wn = theme.weightNames.slice(0, 3), n = Wn.length, a4 = g.a4, per = a4 ? 5 : 10, top = 96, rowH = (g.h - 72 - top) / n, ink = P.T.ink;
  const digits = [...'0123456789'];
  const adv100 = Math.max(...Wn.flatMap(([w]) => digits.map((d) => measure(d, faceFor(theme, 'display', w), 100, 0))));
  let size = Math.min(Math.floor((g.inner / per) / (adv100 / 100)), a4 ? 144 : 168);
  const lines = a4 ? 2 : 1, label = 28;
  size = Math.min(size, Math.floor((rowH - label - 8) / (lines * 0.95)));
  const cell = Math.ceil((adv100 * size) / 100), lh = Math.round(size * 0.95);
  const row = (d0, w) => `<span style="display:block;white-space:nowrap">${digits.slice(d0, d0 + per).map((d) => `<span style="display:inline-block;width:${cell}px;text-align:center">${d}</span>`).join('')}</span>`;
  let s = '';
  Wn.forEach(([w, name], i) => {
    const y = top + i * rowH;
    s += t(P, { fixed: true, f: 'm', x: g.margin, y, size: 12, c: ink, h: `${name} ${w}` });
    s += t(P, { id: 'text', f: 'd', x: g.margin - Math.round((cell - adv100 * size / 100) / 2), y: y + 20, size, line: lh, wt: w, ls: 0, c: ink, st: 'font-variant-numeric:tabular-nums;', html: row(0, w) + (a4 ? row(5, w) : '') });
  });
  return s;
});

// ---- B5 digital: one phone, large, standing off the bottom edge; on its screen the mark and the brand line
export const digital = page(firstColour, (P, g, theme, K) => {
  const a4 = g.a4, ink = P.T.ink, pw = a4 ? 372 : 420, ph = a4 ? 880 : 900, px = a4 ? g.w - 40 - pw : Math.round((g.w - pw) / 2), py = a4 ? 330 : 120, bz = 14;
  const sw = pw - 2 * bz, sx = px + bz, sy = py + bz;
  const ms = Math.round(sw * 0.56), line = fitName(theme.brand.line, faceFor(theme, 'display'), sw - 64, [36, 32, 28, 24], { maxLines: 3, track: (z) => theme.type.track(z) });
  let inner = rect(P, { x: px, y: py, w: pw, h: ph, bg: ink, r: 56 }) + rect(P, { x: sx, y: sy, w: sw, h: ph - 2 * bz, bg: P.ground, r: 42 });
  inner += rect(P, { x: px + Math.round((pw - 110) / 2), y: sy + 14, w: 110, h: 28, bg: ink, r: 14 });
  inner += `<div class="a lg" style="left:${sx + 32}px;top:${sy + 96}px">${theme.hooks.mark(ms, ink, ink, 'bd')}</div>`;
  inner += t(P, { id: 'text', f: 'd', x: sx + 32, y: sy + 96 + ms + 40, w: sw - 64, size: line.size, line: Math.round(line.size * 1.1), c: ink, html: line.lines.map(esc).join('<br>') });
  let s = t(P, { id: 'text-b', x: g.margin, y: a4 ? 120 : 128, w: a4 ? 300 : 340, size: 24, line: 32, c: ink, h: theme.brand.lineSaid !== false ? 'The first screen: the mark, then the line.' : 'The first screen: the mark, then the name.' });
  s += clip(P, 0, 0, g.w, g.h, inner);
  return s;
});

// ---- a customer's back half. Foundry's shape here is the rounded 24 panel and the pill.
// These draw only for a customer's book (theme.source); the sample keeps its own pages. Every colour comes from tk(theme) and the palette.
const FR = 24;
const clr = (theme, hex) => tones(hex, theme.inkDark, theme.inkLight);
const dispFace = (theme) => faceFor(theme, 'display');
const trk = (theme) => (z) => theme.type.track(z);
// panel fills in order: first colour, ink, second colour (or the raised surface), then the sunken surface
const fills = (theme, K) => { const A = accents(theme); return [A[0] ?? K.sunk, K.ink, A[1] ?? K.raised, A[2] ?? K.sunk]; };
const lines_ = (a) => a.map(esc).join('<br>');
const fitLines = (theme, text, w, sizes, maxLines) => fitName(text, dispFace(theme), w, sizes, { maxLines, track: trk(theme) });
const ICON = (kind, c, px) => {
  const a = `fill="none" stroke="${c}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"`;
  const inner = {
    tick: `<circle cx="8" cy="8" r="6.2" ${a}/><path d="M5.2 8.2 7.2 10.2 10.9 6" ${a}/>`,
    alert: `<path d="M8 2.4 14.2 13.4H1.8Z" ${a}/><path d="M8 6.6v3" ${a}/><circle cx="8" cy="11.5" r=".9" fill="${c}"/>`,
    cross: `<circle cx="8" cy="8" r="6.2" ${a}/><path d="M5.7 5.7 10.3 10.3M10.3 5.7 5.7 10.3" ${a}/>`,
    info: `<circle cx="8" cy="8" r="6.2" ${a}/><path d="M8 7.2v3.6" ${a}/><circle cx="8" cy="5.2" r=".9" fill="${c}"/>`,
  }[kind];
  return `<svg width="${px}" height="${px}" viewBox="0 0 16 16">${inner}</svg>`;
};
// Info: the palette's blue (hue 200 to 270) if it has one, else the first palette colour that sits 40 degrees or more from the three status hues, else ink
const infoColour = (theme, K) => {
  if (theme.status) return theme.status.light.info.base;   // the project's own information colour, at its Base step
  const R = theme.roles.light, hs = [R.success, R.warning, R.danger].map((h) => oklch(h).h), far = (h) => hs.every((x) => Math.min(Math.abs(h - x), 360 - Math.abs(h - x)) >= 40);
  const A = accents(theme), pick = A.find((h) => { const o = oklch(h); return o.h >= 200 && o.h <= 270; }) ?? A.find((h) => far(oklch(h).h)) ?? K.ink;
  return ensureContrast(pick, theme.ground, 4.5);
};

// ---- pairs: Success, Warning, Error, Info as four full-width bands, name large, hex, the icon
export const cPairs = page((theme) => theme.ground, (P, g, theme, K) => {
  const own = theme.status?.light, R = own ? { success: own.success.base, warning: own.warning.base, danger: own.danger.base } : theme.roles.light, a4 = g.a4, top = 72, H = g.h - 48 - top, bh = H / 4, m = g.margin;
  const rows = [
    ['Success', R.success, 'tick', 'Saved, done, correct'],
    ['Warning', R.warning, 'alert', 'Look at this soon'],
    ['Error', R.danger, 'cross', 'Something went wrong'],
    ['Info', infoColour(theme, K), 'info', 'Good to know'],
  ];
  let s = '';
  rows.forEach(([name, hex, icon, use], i) => {
    const y = Math.round(top + i * bh), h = Math.round(top + (i + 1) * bh) - y, T = clr(theme, hex), ic = a4 ? 64 : 80, ns = a4 ? 56 : 72, my = y + Math.round(h / 2);
    s += rect(P, { x: 0, y, w: g.w, h, bg: hex });
    s += rect(P, { id: 'box', x: m, y: my - ic / 2, w: ic, h: ic, html: ICON(icon, T.ink, ic) });
    s += t(P, { id: 'text', f: 'd', x: m + ic + 24, y: my - Math.round(ns * 0.55) - 12, size: ns, line: Math.round(ns * 1.1), c: T.ink, h: name });
    s += t(P, { id: 'text-b', x: m + ic + 24, y: my + Math.round(ns * 0.55) - 4, size: 16, line: 24, c: T.ink, h: use });
    s += t(P, { fixed: true, f: 'm', right: g.right, y: my - 8, size: 16, line: 16, c: T.ink, h: up(hex) });
  });
  return s;
});

// one rounded panel; a pale fill gets a hairline so it still reads on paper
const panel = (P, x, y, w, h, hex, theme) => rect(P, { x, y, w, h, bg: hex, r: FR, bd: contrast(hex, P.ground) < 1.3 ? tk(theme).line : undefined });

// ---- voice: the principles large, each with its example, filling the page (columns on 16:9, rows on A4)
export const cVoice = page((theme) => theme.ground, (P, g, theme, K) => {
  const V = theme.brand.voice.slice(0, 4), n = V.length, a4 = g.a4, gap = 16, top = 88, bottom = g.h - 56, m = g.margin, W = g.right - m;
  const pw = a4 ? W : Math.floor((W - gap * (n - 1)) / n), ph = a4 ? Math.floor((bottom - top - gap * (n - 1)) / n) : bottom - top, pad = a4 && n > 3 ? 24 : 32, iw = pw - 2 * pad;
  const F = fills(theme, K), sizes = a4 ? [72, 64, 56, 48, 44, 40, 36, 32] : [88, 80, 72, 64, 56, 48, 44, 40, 36, 32], maxL = a4 ? 2 : 3;
  const exs = V.map((v) => fitLines(theme, v.ex, iw - 64, [28, 24, 20], 4)), ehs = exs.map((e) => e.lines.length * Math.round(e.size * 1.3) + 40);
  const avail = ph - 2 * pad - Math.max(...ehs) - 16;
  const size = sizes.find((z) => V.every((v) => { const f = fitLines(theme, v.t, iw, [z], maxL); return f.fits && f.lines.length * Math.round(z * 1.05) <= avail; })) ?? sizes[sizes.length - 1];
  let s = '';
  V.forEach((v, i) => {
    const x = a4 ? m : m + i * (pw + gap), y = a4 ? top + i * (ph + gap) : top, hex = F[i], T = clr(theme, hex), TP = clr(theme, T.ink);
    s += panel(P, x, y, pw, ph, hex, theme);
    const head = fitLines(theme, v.t, iw, [size], maxL);
    s += t(P, { id: 'text', f: 'd', x: x + pad - Math.round(size * 0.03), y: y + pad, w: iw, size, line: Math.round(size * 1.05), c: T.ink, st: 'white-space:nowrap;', html: lines_(head.lines) });
    const ex = exs[i], el = Math.round(ex.size * 1.3), eh = ehs[i], ey = y + ph - pad - eh;
    s += rect(P, { x: x + pad, y: ey, w: iw, h: eh, bg: T.ink, r: FR });
    s += t(P, { id: 'text-b', f: 'd', x: x + pad + 24, y: ey + 20, w: iw - 48, size: ex.size, line: el, wt: 500, ls: 0, c: TP.ink, st: 'white-space:nowrap;', html: lines_(ex.lines) });
  });
  return s;
});

// ---- words: the pairs large, the wrong one struck out
export const cWords = page((theme) => theme.ground, (P, g, theme, K) => {
  const Wd = theme.brand.words.slice(0, 4), n = Wd.length, a4 = g.a4, gap = 16, top = 88, bottom = g.h - 56, m = g.margin, W = g.right - m, pad = 32;
  const ph = Math.floor((bottom - top - gap * (n - 1)) / n), F = fills(theme, K), sizes = [48, 44, 40, 36, 32, 28];
  const cw = a4 ? W - 2 * pad : 520, size = Math.min(...Wd.map((w) => fitLines(theme, w.write, cw, sizes, 2).size));
  let s = '';
  Wd.forEach((w, i) => {
    const y = top + i * (ph + gap), hex = F[i], T = clr(theme, hex), x = m + pad;
    s += panel(P, m, y, W, ph, hex, theme);
    const wr = fitLines(theme, w.write, cw, [size], 2), wl = Math.round(size * 1.05);
    s += t(P, { id: 'write', f: 'm', x, y: y + pad, size: 12, c: T.ink, h: 'Write this' });
    s += t(P, { id: 'text', f: 'd', x: x - Math.round(size * 0.03), y: y + pad + 24, w: cw, size, line: wl, c: T.ink, html: lines_(wr.lines) });
    const nx = a4 ? x : m + pad + 560, ny = a4 ? y + pad + 24 + wr.lines.length * wl + 24 : y + pad;
    const nw = a4 ? W - 2 * pad : 336, nt = fitLines(theme, w.not, nw, [32, 28, 24], 2);
    s += t(P, { id: 'not-this', f: 'm', x: nx, y: ny, size: 12, c: T.quiet, h: 'Not this' });
    s += t(P, { id: 'text-b', f: 'd', x: nx, y: ny + 24, w: nw, size: nt.size, line: Math.round(nt.size * 1.2), wt: 400, c: T.quiet, st: 'text-decoration:line-through;text-decoration-thickness:2px;', html: lines_(nt.lines) });
    s += t(P, { id: 'why', x: a4 ? x : m + W - pad - 168, y: a4 ? y + ph - pad - 24 : y + pad, w: a4 ? W - 2 * pad : 168, size: 16, line: 24, c: T.ink, h: w.why });
  });
  return s;
});

// ---- device "Components": real controls at large size on paper, no card around them
export const cDevice = page((theme) => theme.ground, (P, g, theme, K) => {
  const R = theme.roles.light, a4 = g.a4, cols = a4 ? 2 : 3, rows = a4 ? 3 : 2, m = g.margin, W = g.right - m, top = 96, bottom = g.h - 64;
  const cw = Math.floor(W / cols), rh = Math.floor((bottom - top) / rows), F = 28, lab = (x, y, h) => t(P, { id: 'text', f: 'm', x, y, size: 12, c: R.textSoft, h });
  const pill = (x, y, w, h, bg, bd, label, fg) => rect(P, { x, y, w, h, r: 999, bg, st: bd ? `box-shadow:inset 0 0 0 2px ${bd};` : '' }) + t(P, { id: 'label', f: 'd', x, y: y + (h - 40) / 2, w, ta: 'center', size: F, line: 40, wt: 500, ls: 0, c: fg, h: label });
  const fw = Math.min(cw - 32, 360);
  const cells = [
    ['Primary button', (x, y) => pill(x, y, 264, 80, R.action, null, 'Continue', R.actionLabel)],
    ['Quiet button', (x, y) => pill(x, y, 264, 80, undefined, R.text, 'Cancel', R.text)],
    ['Text field', (x, y) => t(P, { id: 'email', x, y, size: 16, line: 24, wt: 500, c: R.text, h: 'Email' }) + rect(P, { x, y: y + 32, w: fw, h: 80, r: FR, bg: R.raised, st: `box-shadow:inset 0 0 0 3px ${R.focus};` }) + t(P, { id: 'hello-yourbrand', x: x + 28, y: y + 32 + 20, size: 24, line: 40, c: R.textSoft, h: 'name@example.com' })],
    ['Tick box', (x, y) => [['Remember me', true], ['Send me a copy', false]].map(([lb, on], i) => {
      const yy = y + i * 72;
      return rect(P, { id: 'box', x, y: yy, w: 56, h: 56, r: 16, bg: on ? R.action : R.raised, st: `box-shadow:inset 0 0 0 3px ${on ? R.action : R.text};`, html: on ? `<svg width="56" height="56" viewBox="0 0 56 56"><path d="M15 29 24 38 41 19" fill="none" stroke="${R.actionLabel}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>` : '' }) + t(P, { id: 'text-b', x: x + 80, y: yy + 8, size: 28, line: 40, c: R.text, h: lb });
    }).join('')],
    ['Switch', (x, y) => [['On', true], ['Off', false]].map(([lb, on], i) => {
      const yy = y + i * 80;
      return rect(P, { x, y: yy, w: 112, h: 64, r: 32, bg: on ? R.action : R.border }) + rect(P, { x: x + (on ? 56 : 8), y: yy + 8, w: 48, h: 48, r: 24, bg: on ? R.actionLabel : R.raised }) + t(P, { id: 'text-c', x: x + 144, y: yy + 12, size: 28, line: 40, c: R.text, h: lb });
    }).join('')],
    ['Message', (x, y) => rect(P, { x, y, w: fw, h: 80, r: FR, bg: K.ink }) + rect(P, { id: 'box-b', x: x + 24, y: y + 24, w: 32, h: 32, html: ICON('tick', theme.ground, 32) }) + t(P, { id: 'saved', f: 'd', x: x + 72, y: y + 20, size: 28, line: 40, wt: 500, ls: 0, c: theme.ground, h: 'Saved' }) + t(P, { id: 'check-email-address', x, y: y + 104, size: 16, line: 24, c: R.danger, h: 'Check the email address.' })],
  ];
  let s = '';
  cells.forEach(([name, draw], i) => {
    const x = m + (i % cols) * cw, y = top + Math.floor(i / cols) * rh;
    s += lab(x, y, name) + draw(x, y + 32);
  });
  return s;
});

// ---- social: one square post on the first colour, one wide banner on ink, mark and brand line big
export const cSocial = page((theme) => theme.ground, (P, g, theme, K) => {
  if (!g.a4) return postWall(P, g, theme, K);
  const a4 = g.a4, m = g.margin, W = g.right - m, first = firstColour(theme), TF = clr(theme, first), TI = clr(theme, K.ink);
  const post = a4 ? 660 : 536, py = 96, bh = a4 ? 240 : 300, bx = a4 ? m : m + post + 32, bw = a4 ? W : g.right - bx, by = a4 ? py + post + 32 : py + Math.round((post - bh) / 2);
  const line = (w, sizes, ml) => fitLines(theme, theme.brand.line, w, sizes, ml);
  let s = rect(P, { x: m, y: py, w: post, h: post, bg: first, r: FR });
  const lost = losesColour(theme, first), none = !theme.logo?.svg && !theme.logo?.image, pm = none ? { w: 144, html: theme.hooks.mark(144, TF.ink, TF.ink, 'bsp') } : wholeMark(theme, 240, lost ? 112 : 144, lost ? K.ink : TF.ink, lost ? theme.ground : first, 'bsp');   // a logo with a colour the post would hide sits on a panel
  s += rect(P, { id: 'mark', x: m + 40, y: py + 40, w: Math.round(pm.w) + (lost ? 48 : 0), h: lost ? 160 : 144, bg: lost ? theme.ground : undefined, r: lost ? FR : undefined, st: `display:flex;align-items:center;justify-content:${lost ? 'center' : 'flex-start'};line-height:0;`, html: pm.html });
  const pl = line(post - 80, [64, 56, 48, 44, 40], 4), pn = Math.round(pl.size * 1.05);
  s += t(P, { id: 'text', f: 'd', x: m + 40, y: py + post - 40 - pl.lines.length * pn, w: post - 80, size: pl.size, line: pn, c: TF.ink, html: lines_(pl.lines) });
  s += t(P, { id: 'post-square', f: 'm', x: m + post - 40 - 160, w: 160, ta: 'right', y: py + 40, size: 12, c: TF.ink, h: 'Post, 1:1' });
  s += rect(P, { x: bx, y: by, w: bw, h: bh, bg: K.ink, r: FR });
  const ms = a4 ? 120 : 140;
  const art = markArt(theme), B0 = shapeOf(theme), ak = Math.min(ms / art.bbox.w, ms / art.bbox.h), alone = !none && !!theme.hooks.whole && B0.w > B0.h * 1.15, mw = alone ? bw - 200 : ms;   // a wide logo already holds the name, so it stands alone
  s += rect(P, { id: 'mark-b', x: bx + 40, y: by + Math.round((bh - ms) / 2), w: mw, h: ms, st: 'display:flex;align-items:center;line-height:0;', html: none ? theme.hooks.mark(ms, TI.ink, TI.ink, 'bsb') : theme.logo?.svg && manyPaints(theme.logo.svg) && art.own ? drawPaints(theme.logo.svg, { vb: art.bbox, w: art.bbox.w * ak, h: art.bbox.h * ak, fg: TI.ink, ground: K.ink, uid: 'bsb' }) : wholeMark(theme, mw, ms, TI.ink, K.ink, 'bsb').html });
  const bl = fitLines(theme, theme.brand.name, bw - ms - 120, [64, 56, 48, 44, 40, 36, 32, 28], 3), bn = Math.round(bl.size * 1.1);
  if (!alone) s += t(P, { id: 'text-b', f: 'd', x: bx + 40 + ms + 40, y: by + Math.round((bh - bl.lines.length * bn) / 2), w: bw - ms - 120, size: bl.size, line: bn, c: TI.ink, html: lines_(bl.lines) });
  s += t(P, { id: 'banner-wide', f: 'm', x: bx + bw - 40 - 160, w: 160, ta: 'right', y: by + 24, size: 12, c: TI.ink, h: `Banner, ${Math.round(bw / bh)}:1` });
  return s;
});

// The customer's posts: a square post, a banner, a round profile image and a second square, on one grid. A post takes the first of their colours that hides no part of the logo.
function postWall(P, g, theme, K) {
  const m = g.margin, top = 88, H = 560, gap = 16, first = firstColour(theme), x2 = m + H + gap, w2 = g.right - x2, bh = 320, sq = H - bh - gap, none = !theme.logo?.svg && !theme.logo?.image, own = accents(theme);
  const free = [first, ...own, K.ink, theme.ground].map(up).filter((h, i, l) => l.indexOf(h) === i), safe = free.filter((h) => !losesColour(theme, h)), A = safe[0] ?? theme.ground, B = safe.find((h) => h !== A && contrast(h, A) >= 1.3) ?? free.find((h) => h !== A) ?? K.ink, D = free.find((h) => h !== A && h !== B && contrast(h, B) >= 1.25 && contrast(h, theme.ground) >= 1.1) ?? A;
  const mk = (w, h, fg, bg, id) => (none ? theme.hooks.mark(Math.min(w, h), fg, fg, id) : wholeMark(theme, w, h, fg, bg, id).html);
  const box = (id, x, y, w, h, bg, html, st = '') => rect(P, { id, x, y, w, h, st: `display:flex;align-items:center;line-height:0;${st}`, html: `<div data-nocheck>${html}</div>` });
  const tile = (x, y, w, h, bg, r = FR) => rect(P, { x, y, w, h, bg, r, st: contrast(bg, theme.ground) < 1.15 ? `box-shadow:inset 0 0 0 1px ${K.ink}33;` : '' });
  const TA = clr(theme, A), TB = clr(theme, B), TD = clr(theme, D), text = theme.brand.line || theme.brand.name;
  // the post: the line fills the lower part, the mark stands over it
  const pl = fillText(theme, text, H - 88, 340, { max: 116 }), pn = pl.line;
  let s = tile(m, top, H, H, A) + box('mark', m + 40, top + 40, 260, 112, A, mk(260, 112, TA.ink, A, 'bsp'));
  s += t(P, { id: 'text', f: 'd', x: m + 40 - Math.round(pl.size * 0.04), y: top + H - 36 - pl.rows.length * pn, w: H - 60, size: pl.size, line: pn, c: TA.ink, st: 'white-space:nowrap;', html: lines_(pl.rows) });
  // the banner: the mark, and the name beside it unless the logo already holds it
  const B0 = shapeOf(theme), alone = !none && !!theme.hooks.whole && B0.w > B0.h * 1.15, mh = alone ? 150 : 176, mw = alone ? w2 - 96 : Math.min(240, none ? mh : (mh * B0.w) / B0.h);
  s += tile(x2, top, w2, bh, B) + box('mark-b', x2 + 48, top, mw, bh, B, mk(mw, mh, TB.ink, B, 'bsb'), alone ? 'justify-content:center;' : '');
  if (!alone) { const nw = w2 - 48 - mw - 40 - 32, bl = fitLines(theme, theme.brand.name, nw, [96, 88, 80, 72, 64, 56, 48, 44, 40, 36, 32, 28], 3), bn = Math.round(bl.size * 1.04); s += t(P, { id: 'text-b', f: 'd', x: x2 + 48 + mw + 40, y: top + Math.round((bh - bl.lines.length * bn) / 2), w: nw + 8, size: bl.size, line: bn, c: TB.ink, st: 'white-space:nowrap;', html: lines_(bl.lines) }); }
  // under it: the round profile image, and a post that is all pattern
  const y3 = top + bh + gap, x4 = x2 + sq + gap;
  s += tile(x2, y3, sq, sq, A, 999) + box('mark-c', x2, y3, sq, sq, A, mk(sq * 0.56, sq * (none ? 0.5 : 0.46), TA.ink, A, 'bsr'), 'justify-content:center;');
  s += rect(P, { fixed: true, x: x4, y: y3, w: g.right - x4, h: sq, bg: D, r: FR, st: 'overflow:hidden;line-height:0;', html: `<div data-nocheck>${repeat(theme, g.right - x4, sq, TD.ink, D, 'bsq', { rows: 3 })}</div>` });
  return s + t(P, { id: 'post-square', f: 'm', x: m, y: top + H + 10, w: 300, size: 12, c: K.ink, h: 'Post, 1:1' }) + t(P, { id: 'banner-wide', f: 'm', x: x2, y: top + H + 10, w: 460, size: 12, c: K.ink, h: 'Banner, profile image and cover' });
}

// ---- imagery: the graphics. A wall of tiles: the mark very large and nearly whole, the mark repeated, the whole mark in its own colours, one close cut, and the line set as large as it goes.
export const cImagery = page((theme) => theme.ground, (P, g, theme, K) => {
  const a4 = g.a4, x0 = a4 ? 24 : 24, y0 = 72, W = g.w - 2 * x0, H = (a4 ? g.h - 56 : g.h - 48) - y0, gap = 12, first = firstColour(theme), art = markArt(theme), up1 = up(first);
  const others = accents(theme).filter((h) => h !== up1), own = theme.colours.map((c) => up(c.hex)).filter((h) => h !== up1 && h !== up(K.ink) && h !== up(theme.ground)), steps = ramp(first).steps, step = (n) => steps.find((q) => q.step === n).hex;
  const free = [...new Set([...others, ...own])].filter((h) => contrast(h, theme.ground) >= 1.18), second = free[0] ?? step(200), third = free.find((h) => h !== second && contrast(h, second) >= 1.25) ?? step(contrast(first, theme.ground) > 6 ? 100 : 800);
  const c3 = Math.floor((W - 2 * gap) / 4), r2 = Math.floor((H - gap) / 2);
  const B = a4 ? [[x0, y0, W, Math.round(H * 0.46)]] : [[x0, y0, W - 2 * c3 - 2 * gap, H]];
  const bx = a4 ? x0 : x0 + B[0][2] + gap, by = a4 ? y0 + B[0][3] + gap : y0, bw = a4 ? Math.floor((W - gap) / 2) : c3, bh = a4 ? Math.floor((H - B[0][3] - 2 * gap) / 2) : r2;
  for (let i = 0; i < 4; i++) B.push([bx + (i % 2) * (bw + gap), by + (i >> 1) * (bh + gap), bw, bh]);
  // big crop, crop, whole mark, crop, crop
  const dark = own.find((h) => contrast(h, theme.ground) >= 12) ?? K.ink;
  const grounds = [first, dark, theme.ground, second, third], cut = () => crops(art, [0, 1, 3, 4].map((i) => ({ w: B[i][2], h: B[i][3] })), [art.bbox.w / art.bbox.h > 1.9 ? [0.55, 0.68, 0.8] : [0.8, 0.95, 1.1], [0.5, 0.62, 0.75], [0.42, 0.52, 0.64], [0.55, 0.7, 0.85]])[3];   // only the last tile is a close cut, and only when there is no line to set there
  // a tile's art: ink or paper, whichever reads; on the ink tile the first colour when it reads there
  // never the page's own ground, or the tile's corners would melt into the page
  const inkFor = (hex, i) => [...(i === 1 ? [first] : []), dark, second, third, step(200), step(100)].find((c) => contrast(c, hex) >= 3 && contrast(c, theme.ground) >= 1.12) ?? clr(theme, hex).ink;
  return B.map(([x, y, w, h], i) => {
    const hex = grounds[i], fg = inkFor(hex, i), id = 'gi' + i;
    if ((i === 0 || i === 3) && (needle(theme) || asSupplied(theme, hex))) return rect(P, { id: 'mark', x, y, w, h, r: FR, st: 'overflow:hidden;line-height:0;', html: `<div data-nocheck style="background:${hex}">${supplied(theme, w, h, fg, hex, id)}</div>` });
    if (i === 0) {   // most of the mark in view, so the picture is always theirs; a line of letters repeats whole
      const b = art.bbox, wide = b.w > b.h * 1.5, own1 = art.own, k = own1 ? Math.min((w * 0.96) / b.w, (h * 1.02) / b.h) : Math.min((w * 0.84) / b.w, (h * 0.84) / b.h), vw = w / k, vh = h / k;   // a letter stands whole
      return rect(P, { id: 'mark', x, y, w, h, r: FR, st: 'overflow:hidden;line-height:0;', html: `<div data-nocheck style="background:${hex}">${wide ? repeat(theme, w, h, fg, hex, id, { rows: 3, fill: 0.7, gap: 0.4 }) : art.draw(own1 ? { x: b.x - vw * 0.09, y: b.y - vh * 0.09, w: vw, h: vh } : { x: b.x + b.w / 2 - vw / 2, y: b.y + b.h / 2 - vh / 2, w: vw, h: vh }, w, h, fg, hex, id, 2.4)}</div>` });
    }
    if (i === 1) return rect(P, { id: 'mark', x, y, w, h, r: FR, st: 'overflow:hidden;line-height:0;', html: `<div data-nocheck style="background:${hex}">${repeat(theme, w, h, fg, hex, id, { rows: 4 })}</div>` });
    if (i === 4 && theme.brand.line) {
      const T = clr(theme, hex), q = fillText(theme, theme.brand.line, w - 60, h - 56, { max: 84, min: 20 }), lh = q.line;
      return rect(P, { fixed: true, x, y, w, h, bg: hex, r: FR }) + t(P, { fixed: true, f: 'd', x: x + 28, y: y + h - 26 - q.rows.length * lh, w: w - 40, size: q.size, line: lh, c: T.ink, st: 'white-space:nowrap;', html: lines_(q.rows) });
    }
    if (i === 3) {   // one part they would know: three quarters of the mark. A letter, or a word of letters, stays whole: cut, it reads as broken
      const b = art.bbox, set = art.own && b.w > b.h * 1.25 ? letters(theme) : null, all = set || !art.own || b.w > b.h * 1.5;   // a wide logo may be a long word: it stays whole too
      if (all) { const k = Math.min((w * 0.86) / b.w, (h * 0.8) / b.h), vw = w / k, vh = h / k; return rect(P, { id: 'mark', x, y, w, h, r: FR, st: 'overflow:hidden;line-height:0;', html: `<div data-nocheck style="background:${hex}">${art.draw({ x: b.x + b.w / 2 - vw / 2, y: b.y + b.h / 2 - vh / 2, w: vw, h: vh }, w, h, fg, hex, id, 2.4)}</div>` }); }
      { const k = Math.max((w * 0.98) / b.w, (h * 0.98) / b.h), vw = w / k, vh = h / k; return rect(P, { id: 'mark', x, y, w, h, r: FR, st: 'overflow:hidden;line-height:0;', html: `<div data-nocheck style="background:${hex}">${art.draw({ x: b.x + b.w * 1.08 - vw, y: b.y + b.h * 1.08 - vh, w: vw, h: vh }, w, h, fg, hex, id, 2.4)}</div>` }); }
    }
    if (i === 2) {
      const m = wholeMark(theme, w * 0.62, h * 0.56, dark, hex, id);
      return rect(P, { id: 'mark-whole', x, y, w, h, bg: hex, r: FR, st: `box-shadow:inset 0 0 0 1px ${K.ink}22;display:flex;align-items:center;justify-content:center;line-height:0;`, html: m.html });
    }
    return rect(P, { id: 'mark', x, y, w, h, r: FR, st: 'overflow:hidden;line-height:0;', html: `<div data-nocheck style="background:${hex}">${art.draw(cut(), w, h, fg, hex, id, 2.4)}</div>` });
  }).join('');
});

export const BOLD = { mark, palette, faces, weights, digital };
// A customer's book swaps these in for the sample's pages (index.js fromBrand).
export const CUSTOMER_PAGES = { pairs: cPairs, voice: cVoice, words: cWords, device: cDevice, social: cSocial, imagery: cImagery };
export const CUSTOMER_DROP = ['type-use', 'states', 'money', 'print'];
