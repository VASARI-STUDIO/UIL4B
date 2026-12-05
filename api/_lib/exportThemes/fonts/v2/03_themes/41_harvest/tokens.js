// Harvest, demo brand Cullet (DIRECTION.md, 05_board/18_harvest_candle_2026_12_01): a green book, glass fields and one pink label.
// Everything a page stands on lives here: the palette read by role, the type steps, the 8-column grid (4 columns on A4), the label,
// the tumbler, the running head and photograph slots.
//
// Export rule: nothing in a page function is a fixed hex. usePalette(theme) reads bottle, glass, wax, soot, smoke, seam and pink from
// theme.colours by lightness, chroma and hue (never by list position or name), so a real brand's palette drives the same pages.
import { rect, t, hr, kit, esc } from '../../08_v2_book/lib/blocks.js';
import { oklch, mix, contrast } from '../../08_v2_book/lib/tones.js';
import { ensureContrast } from '../../08_v2_book/lib/brand/palette.js';
import { faceFor } from '../../08_v2_book/lib/brand/fit.js';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------- palette
export const C = {};
const hueD = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
export function usePalette(theme) {
  CUR = theme;
  const cs = theme.colours.map((c) => ({ ...c, hex: c.hex.toUpperCase(), o: oklch(c.hex) }));
  const chrom = cs.filter((c) => c.o.c >= 0.025), neut = cs.filter((c) => c.o.c < 0.025).sort((a, b) => b.o.l - a.o.l);
  const dark = (chrom.length ? chrom : cs).slice().sort((a, b) => a.o.l - b.o.l)[0];
  const bottle = dark.hex;
  const gl = chrom.filter((c) => c.hex !== bottle && hueD(c.o.h, dark.o.h) < 45 && c.o.l > dark.o.l).sort((a, b) => b.o.l - a.o.l)[0];
  const glass = gl ? gl.hex : ensureContrast(mix(bottle, '#FFFFFF', 0.55), bottle, 5);
  const pk = chrom.filter((c) => c.hex !== bottle && c.hex !== glass).sort((a, b) => b.o.c - a.o.c)[0];
  const pink = pk ? pk.hex : mix(neut[0].hex, bottle, 0.1);
  const wax = neut[0].hex, soot = neut[neut.length - 1].hex;
  const mids = neut.slice(1, -1);
  const sm = mids.filter((c) => c.o.l < 0.7).sort((a, b) => contrast(b.hex, wax) - contrast(a.hex, wax))[0];
  const smoke = sm ? sm.hex : ensureContrast(mix(wax, soot, 0.62), wax, 4.5);
  const se = mids.filter((c) => c.hex !== smoke)[0];
  const seam = se ? se.hex : mix(wax, soot, 0.12);
  const bottleHair = mix(bottle, glass, 0.4);
  Object.assign(C, { bottle, glass, wax, soot, smoke, seam, pink, bottleHair, bottleRaised: mix(bottle, glass, 0.14), waxRaised: mix(wax, soot, 0.06) });
  C.ink = {
    bottle: { ink: wax, quiet: glass, hair: bottleHair },
    wax: { ink: soot, quiet: smoke, hair: seam },
    pink: { ink: soot, quiet: mix(pink, soot, 0.7), hair: mix(pink, soot, 0.3) },
  };
  C.hex = { bottle, wax, pink };
  return C;
}
let CUR = null;
// A page kit on one of the three grounds, with Cullet's ink tones (ink, quiet, hair) in place of the library's.
export function mk(theme, size, ctx, gk) {
  usePalette(theme);
  const P = kit(theme, size, ctx, C[gk]);
  P.T = { ...P.T, ...C.ink[gk] };
  P.gk = gk; P.L = layout(P);
  return P;
}

// ---------------------------------------------------------------- the grid
// 16:9: 8 columns of 129, gutter 24, margin 40 (column n at x 40 + 153n). A4: 4 columns of 162, gutter 22 (the 16:9 block maps by pairs).
export function layout(P) {
  const a4 = P.g.a4, W = a4 ? 794 : 1280, H = a4 ? 1123 : 720, M = 40;
  const cb = (c, k) => {
    if (!a4) return { x: M + 153 * c, w: 153 * k - 24 };
    const c0 = Math.floor(c / 2), c1 = Math.ceil((c + k) / 2);
    return { x: M + 184 * c0, w: 184 * (c1 - c0) - 22 };
  };
  return { a4, W, H, M, R: W - M, cb, x: (c) => cb(c, 1).x };
}

// ---------------------------------------------------------------- type steps and measuring
export const S = {
  D1: { f: 'd', wt: 400, size: 160, line: 144, ls: -0.02 },
  D2: { f: 'd', wt: 400, size: 72, line: 72, ls: -0.02 },
  D3: { f: 'd', wt: 400, size: 32, line: 36, ls: -0.01 },
  TEXT: { f: 'b', wt: 400, size: 18, line: 26, ls: 0 },
  SMALL: { f: 'b', wt: 500, size: 13, line: 18, ls: 0.01 },
  VAL: { f: 'm', wt: 400, size: 13, line: 16, ls: 0 },
};
// A4 is 794 wide: only the two big steps come down.
const S_A4 = { D1: { size: 112, line: 104 }, D2: { size: 56, line: 56 } };
export const step = (P, k) => ({ ...S[k], ...(P.L.a4 ? S_A4[k] : {}) });
const ROLE = { d: 'display', b: 'body', m: 'mono' };
export const face = (theme, f, wt) => faceFor(theme, ROLE[f], wt).font;
export function adv(theme, f, wt, text, size, ls = 0) {
  const font = face(theme, f, wt);
  let em = 0, prev = null, n = 0;
  for (const ch of text) { const g = font.charToGlyph(ch); em += g.advanceWidth; if (prev) em += font.getKerningValue(prev, g); prev = g; n++; }
  return (em / font.unitsPerEm) * size + n * ls * size;
}
export const fitSize = (theme, f, wt, text, width, ls = 0) => Math.floor(width / adv(theme, f, wt, text, 1, ls));
export function wrapText(theme, f, wt, text, size, width, ls = 0) {
  const lines = []; let cur = '';
  for (const w of String(text).split(/\s+/).filter(Boolean)) {
    const nx = cur ? cur + ' ' + w : w;
    if (adv(theme, f, wt, nx, size, ls) * 1.01 <= width || !cur) cur = nx; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}
// y of the top of a line box whose baseline sits on `base` (Chrome rounds the ascent and descent, and floors the half-leading).
export function topFor(theme, f, wt, size, line, base) {
  const font = face(theme, f, wt), h = font.tables.hhea, u = font.unitsPerEm;
  const asc = Math.round((h.ascender / u) * size), desc = Math.round((-h.descender / u) * size);
  return base - (Math.floor((line - (asc + desc)) / 2) + asc);
}
// Measured from the drawn x and H: Newsreader's OS/2 sxHeight and sCapHeight (0.426, 0.670) are well under what its glyphs draw (0.512, 0.715).
export const xHeight = (theme, f, wt) => { const font = face(theme, f, wt); return font.charToGlyph('x').getBoundingBox().y2 / font.unitsPerEm; };
export const capHeight = (theme, f, wt) => { const font = face(theme, f, wt); return font.charToGlyph('H').getBoundingBox().y2 / font.unitsPerEm; };
// Typographic quotes for text set in the serif and the grotesk (the mono keeps straight ones, as a code face should).
const curl = (s) => s.replace(/(^|[\s(\[])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s(\[])'/g, '$1‘').replace(/'/g, '’');
// One line of text on a type step, set by its baseline `base` (or its top `y`).
export function tx(P, k, o) {
  const s = { ...step(P, k), ...o }, y = o.base != null ? topFor(P.theme, s.f, s.wt, s.size, s.line, o.base) : o.y;
  s.wt = s.f === 'b' ? Math.min(s.wt, 500) : 400; // only these cuts are on disk (Newsreader 400, Hanken 400 and 500, Spline Mono 400): never ask the browser to fake a bold
  return t(P, { f: s.f, wt: s.wt, size: s.size, line: s.line, ls: s.ls, x: o.x, right: o.right, y, w: o.w, ta: o.ta, c: o.c, h: s.f !== 'm' && typeof o.h === 'string' ? curl(o.h) : o.h, html: o.html, cls: o.cls, st: o.st });
}
// A paragraph wrapped by measuring, one nowrap line each so the browser never re-wraps. `base` is the baseline of the first line.
export function lines(P, k, text, width, o) {
  const s = { ...step(P, k), ...o }, ls = wrapText(P.theme, s.f, s.wt, text, s.size, width, s.ls);
  const html = ls.map((l, i) => tx(P, k, { ...o, base: o.base + i * s.line, h: l })).join('');
  return { html, n: ls.length, last: o.base + (ls.length - 1) * s.line, lines: ls, h: ls.length * s.line };
}

// opentype.js 1.3 writes NaN into toPathData(2) when a coordinate sits a hair off a whole number (it builds "1e-7e+2"), so round the commands first.
const pathData = (path) => { path.commands.forEach((c) => { for (const k of ['x', 'y', 'x1', 'y1', 'x2', 'y2']) if (c[k] != null) c[k] = Math.round(c[k] * 100) / 100; }); return path.toPathData(2); };

// ---------------------------------------------------------------- the wordmark as a drawing (exact, and out of the type audit)
// The wordmark is Newsreader 400, lowercase, set solid (no tracking) (drawn from the display face; any weight asked for falls to the one cut). Returns an svg string whose baseline sits `size` px below its top.
export function wordPath(theme, text, size, o = {}) {
  const font = face(theme, o.f ?? 'd', o.wt ?? 700), ls = o.ls ?? 0, u = font.unitsPerEm;
  let x = 0, prev = null, d = '';
  for (const ch of text) {
    const g = font.charToGlyph(ch);
    if (prev) x += (font.getKerningValue(prev, g) / u) * size;
    d += pathData(g.getPath(x, size, size));
    x += (g.advanceWidth / u) * size + ls * size; prev = g;
  }
  return { d, w: x - ls * size, size };
}
export function wordSvg(theme, text, size, fill, o) {
  const p = wordPath(theme, text, size, o);
  return { w: p.w, svg: `<svg width="${p.w.toFixed(1)}" height="${size}" viewBox="0 0 ${p.w.toFixed(1)} ${size}" style="overflow:visible"><path d="${p.d}" fill="${fill}"/></svg>` };
}
// The wordmark placed on a baseline: `base` y, left `x`.
export function wordmark(P, o) {
  const { w, svg } = wordSvg(P.theme, o.text || 'cullet', o.size, o.c || P.T.ink, o);
  return { w, html: rect(P, { x: o.x, y: o.base - o.size, w, h: o.size, html: svg, cls: o.cls }) };
}
// The base stamp, the secondary mark: a ring, the wordmark across the middle, and (when `arc`) Value type around the lower arc.
export function stamp(theme, d, fg, o = {}) {
  const R = 47, sw = 3, r = 100 / 2, wmw = 62, p = wordPath(theme, 'cullet', 100, o), k = wmw / p.w;
  const xh = xHeight(theme, 'd', 700) * 100 * k;
  let g = `<circle cx="${r}" cy="${r}" r="${R}" fill="none" stroke="${fg}" stroke-width="${sw}"/>`;
  g += `<path transform="translate(${r - wmw / 2} ${r + xh / 2 - 100 * k}) scale(${k})" d="${p.d}" fill="${fg}"/>`;
  if (o.arc) {
    const mono = face(theme, 'm', 400), fs = 5.2, Rt = 36, adv1 = 0.6 * fs + 0.4; // a mono advance is 0.6 em
    const text = o.arc, total = adv1 * text.length;
    [...text].forEach((ch, i) => {
      if (ch === ' ') return;
      const s = (i + 0.5) * adv1 - total / 2, phi = s / Rt, px = r + Rt * Math.sin(phi), py = r + Rt * Math.cos(phi);
      const gp = pathData(mono.charToGlyph(ch).getPath(-0.3 * fs, 0, fs));
      g += `<path transform="translate(${px.toFixed(2)} ${py.toFixed(2)}) rotate(${(-phi * 180 / Math.PI).toFixed(2)})" d="${gp}" fill="${fg}"/>`;
    });
  }
  return `<svg width="${d}" height="${d}" viewBox="0 0 100 100">${g}</svg>`;
}
export const mark = (h, fg) => stamp(CUR, h, fg);

// ---------------------------------------------------------------- the label (2.4)
// A flat square-cornered strip of Pink at 3:1. Three rows inside a 3 mm padding (3/90 of its width): the wordmark and the number, the
// scent in D3, the values. `vals` lists the value row from fullest to shortest and the fullest one that fits is set.
// o.k scales the whole label (pages 19, 24, 26, 27): its type is then drawn as paths, a drawing of a label rather than text on the page.
// o.size sets the scent size (a shorter step, when the scent would not fit).
export function label(P, x, y, w, o) {
  const th = P.theme, h = Math.round(w / 3), pad = Math.round((w * 3) / 90), ink = C.soot, k = o.k || 1;
  const inner = w - 2 * pad, vs = [].concat(o.vals), sz = o.size || 32 * k;
  const vtxt = vs.find((v) => adv(th, 'm', 400, v, 13 * k) <= inner) || vs[vs.length - 1];
  let s = rect(P, { x, y, w, h, bg: C.pink, cls: 'label' });
  const r1 = y + pad + 15 * k, r3 = y + h - pad - 4 * k, mid = (y + pad + 20 * k + y + h - pad - 16 * k) / 2, noW = adv(th, 'm', 400, o.no, 13 * k);
  if (k !== 1) {
    const ps = (text, f, wt, size, ls, bx, by) => { const d = wordSvg(th, text, size, ink, { f, wt, ls }); return rect(P, { x: bx, y: by - size, w: d.w, h: size, html: d.svg }); };
    return s + ps('cullet', 'd', 700, 18 * k, 0, x + pad, r1) + ps(o.no, 'm', 400, 13 * k, 0, x + w - pad - noW, r1) + ps(o.scent, 'd', 600, sz, -0.01, x + pad, mid + 0.325 * sz) + ps(vtxt, 'm', 400, 13 * k, 0, x + pad, r3);
  }
  s += tx(P, 'SMALL', { x: x + pad, base: r1, c: ink, h: 'cullet', wt: 700, size: 18, line: 20, ls: 0, f: 'd' });
  s += tx(P, 'VAL', { x: Math.round(x + w - pad - noW), base: r1, c: ink, h: o.no });
  s += tx(P, 'D3', { x: x + pad, base: Math.round(mid + 0.325 * sz), c: ink, h: o.scent, size: sz, line: Math.round((sz * 36) / 32) });
  s += tx(P, 'VAL', { x: x + pad, base: r3, c: ink, h: vtxt });
  return s;
}
export const labelW = (P, k) => P.L.cb(0, k).w; // width of a label spanning k wide columns
// Real value rows for the six scents: weight, burn and a batch.
export const valsOf = (sz, batch, poured) => {
  const r = { S: ['140 g', 'about 30 h'], M: ['300 g', 'about 60 h'], L: ['600 g', 'about 110 h'] }[sz];
  return [[...r, `Batch ${batch}`, `Poured ${poured}`].join('   '), [...r, `Batch ${batch}`].join('   '), r.join('   ')];
};

// ---------------------------------------------------------------- the tumbler (pages 12, 19, 26)
// Front-on, flat: Bottle glass with an edge highlight, the Wax surface showing at the top, the label one third up. No shadow.
export function tumbler(P, x, y, w, h, o = {}) {
  const glass = o.glass || C.bottle, wax = C.wax, lw = Math.round(w * 0.82);
  let s = rect(P, { x, y, w, h, bg: glass, st: 'border-radius:0 0 4px 4px;' });
  s += rect(P, { x: x + 3, y: y + 3, w: w - 6, h: Math.round(h * 0.07), bg: wax });
  s += rect(P, { x: x + Math.round(w * 0.07), y: y + Math.round(h * 0.16), w: 2, h: Math.round(h * 0.6), bg: mix(glass, C.wax, 0.35) });
  if (o.label) s += label(P, x + Math.round((w - lw) / 2), y + Math.round(h * 0.62) - Math.round(lw / 6), lw, o.k ? { ...o.label, k: o.k } : o.label);
  return s;
}

// ---------------------------------------------------------------- photographs and mockups
const imgDir = (theme) => new URL('../../05_board/16_kit_images_2026_12_01/41_harvest/', theme.dir);
const imgCache = new Map();
// A photograph or mockup slot. If <id>.webp exists in the kit image folder it is placed, cropped to the frame; until then a framed
// placeholder names the image. The frame never carries a label of its own: the label is in the photograph.
export function slot(P, o) {
  const f = fileURLToPath(new URL(o.id + '.webp', imgDir(P.theme)));
  if (existsSync(f)) {
    if (!imgCache.has(f)) imgCache.set(f, readFileSync(f).toString('base64'));
    return rect(P, { x: o.x, y: o.y, w: o.w, h: o.h, st: 'overflow:hidden;', html: `<img alt="" src="data:image/webp;base64,${imgCache.get(f)}" style="display:block;width:100%;height:100%;object-fit:cover;object-position:${o.pos || '50% 50%'}">` });
  }
  const fill = P.gk === 'bottle' ? C.bottleRaised : mix(C.wax, C.soot, 0.07), T = P.T;
  let s = rect(P, { x: o.x, y: o.y, w: o.w, h: o.h, bg: fill, bd: T.hair });
  if (o.draw) s += o.draw(); // a drawn stand-in until the photograph is on disk
  if (o.plain) return s; // a crop tile in a feed: no id, no caption, no inner frame
  const edge = o.x < 40 || o.y < 72; // a slot that reaches the page edge or the running head: no inner frame, text clear of the head
  if (!edge) s += rect(P, { x: o.x + 8, y: o.y + 8, w: o.w - 16, h: o.h - 16, bd: T.hair, st: 'opacity:.45;' });
  if (o.w >= 200 && o.h >= 80 && !o.nocap) {
    const tx0 = Math.max(o.x + 24, 40), ty0 = o.y < 72 ? o.y + Math.round(o.h * 0.28) : o.y + 24;
    // a drawn stand-in shows no slot id (it is not the photograph): the id prints only where the frame is a plain placeholder
    if (!o.draw) s += tx(P, 'VAL', { x: tx0, y: ty0, c: T.ink, h: o.id });
    s += tx(P, 'SMALL', { x: tx0, y: ty0 + (o.draw ? 0 : 22), w: o.w - 48 - (tx0 - o.x - 24), c: T.quiet, h: o.label || '' });
  }
  return s;
}

// ---------------------------------------------------------------- the running head
// One Small line at x 40, baseline 32: the folio in Value, 16 px, then the page title. Glass on Bottle, Smoke on Wax. Nothing in the foot.
export function head(P, o = {}) {
  const { ctx, theme } = P, f = String(ctx.folio).padStart(2, '0'), title = theme.titles?.[ctx.id] || ctx.title, c = o.c || 'quiet';
  return tx(P, 'VAL', { x: 40, base: 32, c, h: f }) + tx(P, 'SMALL', { x: 40 + Math.round(adv(theme, 'm', 400, f, 13)) + 16, base: 32, c, h: title });
}
// A whole page: the ground, the body, then the head. o.head false leaves the head off.
// The ground of every page, by id. Page 19 counts the Bottle pages from this table, and page() throws if a page is built on another ground.
// (restructured 5 Dec: the 30-page order of the theme's pagelist; the ids the restructure dropped are gone from this table)
export const GROUND = { cover: 'bottle', contents: 'wax', who: 'wax', lines: 'bottle', 'open-glass': 'bottle', mark: 'wax', versions: 'bottle', space: 'bottle', misuse: 'wax', palette: 'wax', system: 'wax', tints: 'wax', proportion: 'wax', 'open-label': 'bottle', device: 'wax', grid: 'bottle', faces: 'wax', scale: 'wax', 'type-use': 'bottle', pourcode: 'wax', words: 'wax', 'open-use': 'bottle', shelf: 'wax', packaging: 'bottle', print: 'bottle', digital: 'wax', imagery: 'wax', social: 'wax', summary: 'bottle', contact: 'wax' };
export function page(gk, build, o = {}) {
  return (theme, size, ctx) => {
    if (GROUND[ctx.id] && GROUND[ctx.id] !== gk) throw new Error(`Harvest: ${ctx.id} is built on ${gk}, the ground table says ${GROUND[ctx.id]}`);
    const P = mk(theme, size, ctx, gk), L = P.L;
    let s = build(P, L);
    if (o.head !== false && ctx.id !== 'cover') s += head(P, o.headInk ? { c: o.headInk(P) } : {});
    return `<section class="pg" data-id="${ctx.id}"${o.ladder ? ' data-ladder="1"' : ''} style="width:${L.W}px;height:${L.H}px;background:${C[gk]};color:${P.T.ink}">${s}</section>`;
  };
}

export { rect, t, hr, esc, mix, contrast, oklch };
