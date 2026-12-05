// Fieldwork tokens and shared drawing helpers: colours, the mark, the meter, plot axes, clauses, tables, and Fieldwork's own head and foot (PLAN 4).
// Head: the clause number (3.1) at column 0 in mono 24, the page title at column 1 in 12, a 1 px Ink hairline under both.
// Foot: a 1 px Ink hairline, the brand at column 0, the section at the middle, five bars that count the section, the folio as a bare figure in mono at the right.
// Kept out of index.js so index.js and pages.js can both import them without a cycle.
import { rect, t, hr, kit, tones, esc } from '../../08_v2_book/lib/blocks.js';
import { contrast, oklch, mix } from '../../08_v2_book/lib/tones.js';
import { normalise } from '../../08_v2_book/lib/brand/palette.js';

// The book's colours. Ink, Paper and the six section fields are not fixed names: usePalette(theme) reads them from theme.colours
// (3 to 9 colours, any hue) before every page is drawn. The keys are legacy slot names: butter is the field of section 1, clay 2, moss 3, lilac 4, stone 5, sage 6.
export const C = { butter: '#E8CF6E', clay: '#DC9475', moss: '#9DAF72', lilac: '#B9A6D3', stone: '#B8B2A6', sage: '#A9C2B4', paper: '#F3F2EE', ink: '#191A1C' };
// SEC names the book section each colour slot is the field of (slot order: butter, clay, moss, lilac, stone, sage); SLOT_SEC is that section's number.
export const SEC = ['Terms', 'Mark', 'Fields', 'Type and readings', 'Meter', 'Documents'];
const SLOT_SEC = [1, 2, 4, 5, 3, 6];
const SLOTS = ['butter', 'clay', 'moss', 'lilac', 'stone', 'sage'];
export const fieldList = () => SLOTS.map((k) => C[k]);
export const fieldOf = (n) => (n >= 1 && n <= 6 ? C[SLOTS[n - 1]] : n === 7 ? C.ink : C.butter);
// The field of a book section (0 Summary has none, so Paper; 7 On call is Ink): 1 Terms butter, 2 Mark clay, 3 Meter stone, 4 Fields moss, 5 Type lilac, 6 Documents sage.
export const secField = (n) => (n >= 1 && n <= 6 ? C[SLOTS[SLOT_SEC.indexOf(n)]] : n === 7 ? C.ink : C.paper);
export function usePalette(theme) {
  const pal = normalise(theme.colours);
  C.ink = pal.ink.hex; C.paper = pal.ground.hex;
  const uniq = [...new Set(theme.colours.map((c) => c.hex.toUpperCase()).filter((h) => h !== C.ink && h !== C.paper && oklch(h).l >= 0.5))];
  if (!uniq.length) uniq.push(mix(C.ink, C.paper, 0.78));
  SLOTS.forEach((k, i) => { const lap = Math.floor(i / uniq.length); C[k] = lap ? mix(uniq[i % uniq.length], C.paper, Math.min(0.6, 0.3 * lap)) : uniq[i % uniq.length]; });
  return C;
}
// Which section a colour is the field of ("3 Colour"), else the role it plays.
export const ownerOf = (hex) => { const i = fieldList().indexOf(hex.toUpperCase()); return i >= 0 ? `${SLOT_SEC[i]} ${SEC[i].split(' ')[0]}` : hex.toUpperCase() === C.paper ? 'Pages' : hex.toUpperCase() === C.ink ? 'Text' : ''; };
export const tn = (bg) => tones(bg, C.ink, C.paper);
export const edge = (hex, ground) => contrast(hex, ground) < 1.3;
export const pad2 = (n) => String(n).padStart(2, '0');
// Readings are text with an optional thousands comma ('1,840 ms'). numOf reads the number back; fmtN writes one.
export const numOf = (txt) => parseFloat(String(txt).replace(/,/g, ''));
export const fmtN = (v) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-AU') : String(v));

// The mark: five bars of falling height on a 9 x 9 grid (a meter reading going down).
export function mark(h, fg) {
  const bars = [9, 7, 5, 3, 1].map((v, i) => `<rect x="${i * 2}" y="${9 - v}" width="1" height="${v}" fill="${fg}"/>`).join('');
  return `<svg width="${h}" height="${h}" viewBox="0 0 9 9">${bars}</svg>`;
}

// The meter: bars 8 px wide, 8 px apart, each 0.8 of the last. stop: end at the first bar under the floor; else the floor bars (8 px squares) run on.
export function meter(P, { x, bottom, h0, width, fill, stop = false, floor = 8, w = 8, gap = 8 }) {
  let bars = '', px = 0, i = 0, drawn = 0;
  while (px + w <= width + 0.01) {
    let h = Math.round(h0 * Math.pow(0.8, i));
    if (h < floor) { if (stop) break; h = floor; }
    bars += `<rect x="${px}" y="${h0 - h}" width="${w}" height="${h}" fill="${fill}"/>`;
    px += w + gap; i++; drawn = px - gap;
  }
  return rect(P, { x, y: bottom - h0, w: drawn, h: h0, html: `<svg width="${drawn}" height="${h0}" viewBox="0 0 ${drawn} ${h0}">${bars}</svg>` });
}
export const heightAt = (h0, i) => Math.round(h0 * Math.pow(0.8, i));

// A bar plot on labelled axes. o: x (left edge of the first bar), y (top of the plot), w, h, min, max, step (y tick spacing, in data units), T (ink tones of the ground),
// vals(i) (data value of bar i; bars 8 wide, 8 apart, floor 8 px), xt [[bar index, label]], ylab (suffix of the top y label), fill, grid (draw gridlines, default true).
export function plot(P, o) {
  const T = o.T, k = o.h / (o.max - o.min), y0 = o.y + o.h, nb = Math.floor((o.w + 8) / 16);
  let s = '';
  for (let v = o.min; v <= o.max + 0.001; v += o.step) {
    const yy = y0 - (v - o.min) * k;
    if (o.grid !== false && v > o.min) s += hr(P, o.x - 8, yy, o.w + 8, T.hair);
    s += t(P, { f: 'm', right: o.x - 16, base: yy + 4, size: 12, c: T.ink, h: v === o.max && o.ylab ? `${v} ${o.ylab}` : String(v) });
  }
  if (o.vals) for (let i = 0; i < nb; i++) s += rect(P, { x: o.x + i * 16, y: y0 - Math.max(8, Math.round((o.vals(i) - o.min) * k)), w: 8, h: Math.max(8, Math.round((o.vals(i) - o.min) * k)), bg: o.fill || C.ink });
  s += hr(P, o.x - 8, y0, o.w + 8, T.ink);
  (o.xt || []).forEach(([i, lab]) => {
    const tx = o.x + i * 16;
    s += rect(P, { x: tx, y: y0, w: 1, h: 6, bg: T.ink });
    s += t(P, { f: 'm', x: tx, y: y0 + 10, size: 12, c: T.ink, h: lab });
  });
  return s;
}

// A horizontal scale: short ticks every o.step units, medium ticks every o.mid, long labelled ticks every o.major.
// o: x, y (the baseline), from, to, pitch (px per unit), T, step (default 1), mid (default 5 steps), major (default 10 steps), fmt (label text).
export function scaleX(P, o) {
  const T = o.T, step = o.step || 1, mid = o.mid || step * 5, major = o.major || step * 10, fmt = o.fmt || String;
  let s = hr(P, o.x, o.y, (o.to - o.from) * o.pitch + 1, T.ink);
  for (let v = o.from; v <= o.to + 1e-9; v += step) {
    const tx = o.x + Math.round((v - o.from) * o.pitch), isMajor = v % major === 0, isMid = v % mid === 0;
    s += rect(P, { x: tx, y: o.y, w: 1, h: isMajor ? 16 : isMid ? 10 : 5, bg: isMajor ? T.ink : T.soft });
    if (isMajor) s += t(P, { f: 'm', x: tx, y: o.y + 20, size: 12, c: T.ink, h: fmt(v) });
  }
  return s;
}

// A clause: a 1 px rule, the number in mono and the title in 12 on one line. The body is placed by the caller at y + 40.
export function clause(P, o) {
  const T = o.T || P.T;
  return hr(P, o.x, o.y, o.w, o.rc || T.ink) + t(P, { f: 'm', x: o.x, y: o.y + 12, size: 12, c: T.quiet, h: o.no }) + t(P, { x: o.x + (o.nw ?? 56), y: o.y + 12, size: 12, wt: 500, c: T.ink, h: o.title });
}
// Ruled table rows with explicit tones (the page's own tones are wrong on a colour field). rows: [[label, value]]
export function rows(P, o) {
  const T = o.T || P.T, rh = o.rh ?? 32; let s = '';
  o.rows.forEach(([k, v], i) => {
    const y = o.y + i * rh;
    s += hr(P, o.x, y + rh - 1, o.w, T.hair);
    s += t(P, { x: o.x, base: y + rh - 10, size: 12, c: T.quiet, h: k });
    s += t(P, { right: o.x + o.w, base: y + rh - 10, size: 12, f: o.mono === false ? 'b' : 'm', c: T.ink, h: v });
  });
  return s;
}

// ---- Fieldwork's head and foot
const secFill = (ctx) => Math.min(ctx.secN || 0, 5);
export function fwHead(P, sz = 24) {
  const { g, ctx } = P;
  return hr(P, g.margin, g.headY, g.inner, 'ink') +
    t(P, { f: 'm', x: g.margin, base: g.headBase, size: sz, line: 32, c: 'ink', h: ctx.secNo, cls: 'head-no' }) +
    t(P, { x: g.col(1), base: g.headBase, size: 12, c: 'ink', h: (!ctx.id.startsWith('open-') && P.theme.titles?.[ctx.id]) || ctx.title, cls: 'head-title' });
}
export function fwFoot(P, o = {}) {
  const { g, ctx, theme } = P, mid = ctx.free ? 'Made with UI L4B' : ctx.secName, n = secFill(ctx);
  let s = '';
  if (o.line !== false) s += hr(P, g.margin, g.footY, g.inner, 'ink');
  s += t(P, { x: g.margin, base: g.footBase, size: 12, c: 'quiet', h: `${theme.brand.name} Visual guidelines` });
  s += t(P, { x: g.footMidX, base: g.footBase, size: 12, c: 'quiet', h: mid });
  if (n) {
    const bx = g.a4 ? g.col(4) : g.col(9), top = g.footBase - 20;
    const bars = [4, 8, 12, 16, 20].map((h, i) => `<rect x="${i * 16}" y="${20 - h}" width="8" height="${h}" fill="${i < n ? P.T.ink : P.T.hair}"/>`).join('');
    s += rect(P, { x: bx, y: top, w: 72, h: 20, html: `<svg width="72" height="20" viewBox="0 0 72 20">${bars}</svg>` });
  }
  s += t(P, { f: 'm', right: g.right, base: g.footBase, size: 12, c: 'ink', h: String(ctx.folio), cls: 'folio' });
  return s;
}
export function fwFrame(P, body, o = {}) {
  const { g } = P;
  const inner = (o.head === false ? '' : fwHead(P, o.sz)) + body + (o.foot === false ? '' : fwFoot(P, { line: o.footLine ?? o.head !== false }));
  return `<section class="pg" data-fw="1" data-id="${P.ctx.id}" style="width:${g.w}px;height:${g.h}px;background:${P.ground};color:${P.T.ink}">${inner}</section>`;
}

// A library page with Fieldwork's head and foot swapped in. Pages already built here (data-fw) pass through. A page with no head keeps none.
// Throws if the library's head or foot shape changes. The clause number is 24 where the page already sets 24, or has room for it; else it follows the largest size of 24 or less.
const HEAD = /<div class="a hl"[^>]*><\/div><div class="t head-no"[^>]*>[^<]*<\/div><div class="t head-title"[^>]*>[^<]*<\/div>/;
const FOOT = /(<div class="a hl"[^>]*><\/div>)?<div class="t"[^>]*>[^<]*<\/div><div class="t"[^>]*>[^<]*<\/div><div class="t folio"[^>]*>[^<]*<\/div><\/section>$/;
export const wrapLib = (fn) => (theme, size, ctx) => {
  const html = fn(theme, size, ctx);
  if (html.includes('data-fw="1"')) return html;
  const ground = /^<section[^>]*background:(#[0-9A-Fa-f]{6})/.exec(html)?.[1];
  const P = kit(theme, size, ctx, ground);
  if (!FOOT.test(html)) throw new Error(`Fieldwork: cannot swap the foot on ${ctx.id}`);
  const hasHead = HEAD.test(html);
  const body = html.replace(HEAD, '').replace(FOOT, '');
  const used = [...new Set([...body.matchAll(/font-size:(\d+(?:\.\d+)?)px/g)].map((m) => +m[1]))];
  const sz = used.includes(24) || used.length <= 2 ? 24 : Math.max(...used.filter((v) => v <= 24), 12);
  const footLine = hasHead || /class="a hl"/.test(html.match(FOOT)[0]);
  let out = html.replace(FOOT, () => fwFoot(P, { line: footLine }) + '</section>').replace(/^<section /, '<section data-fw="1" ');
  if (hasHead) out = out.replace(HEAD, () => fwHead(P, sz));
  return out;
};
export { rect, t, hr, kit, tones, esc };
