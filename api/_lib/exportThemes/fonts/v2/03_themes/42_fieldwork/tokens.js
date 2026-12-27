// Fieldwork tokens and shared drawing helpers: colours, the mark, the meter, plot axes, clauses, tables, and Fieldwork's own head and foot (PLAN 4).
// Head: the clause number (3.1) at column 0 in mono 24, the page title at column 1 in 12, a 1 px Ink hairline under both.
// Foot: a 1 px Ink hairline, the brand at column 0, the section at the middle, the mark (18 px, Ink, falling), the folio as a bare figure in mono at the right.
// R5b: t() routes any text holding a rules-sheet sentence or colour job through data-rule; snapPage() puts a page's off-sheet fills on the sheet.
// Kept out of index.js so index.js and pages.js can both import them without a cycle.
import { rect, t as blockT, hr, kit, tones as tonesBase, esc } from '../../08_v2_book/lib/blocks.js';
import { contrast, oklch, mix, ramp } from '../../08_v2_book/lib/tones.js';
import { normalise } from '../../08_v2_book/lib/brand/palette.js';
import { faceFor, measure } from '../../08_v2_book/lib/brand/fit.js';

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
// The brand's own light colours that are neither ink nor ground: the fields a book can wear without inventing one (BF1: the palette page counts these).
export const brandFields = (colours, ink, paper) => [...new Set(colours.map((c) => c.hex.toUpperCase()).filter((h) => h !== ink && h !== paper && oklch(h).l >= 0.5))];
// a customer's six chapter colours, in section order 1 to 6. The brand's colours that are not grey, paper or ink, in palette order; short of six, step 200 of each ramp, then step 100.
// One colour alone alternates: the colour, ink, its step 200. None at all: greys from ink toward paper.
export function chapterColours(theme, ink, paper) {
  const up = (h) => h.toUpperCase(), seen = new Set();
  const main = theme.colours.find((c) => c.main)?.hex.toUpperCase();   // a customer's main colour leads, however grey or dark
  const acc = theme.colours.map((c) => up(c.hex)).filter((h) => h !== up(ink) && h !== up(paper) && (h === main || oklch(h).c >= 0.04) && !seen.has(h) && seen.add(h)).sort((a, b) => (b === main) - (a === main));
  const step = (h, st) => ramp(h).steps.find((s) => s.step === st).hex;
  // a dark palette has no chromatic field: its own colours (lightest first) are the fields, light text on them, not greys mixed from the ink
  const own = theme.colours.map((c) => up(c.hex)).filter((h) => h !== up(ink) && h !== up(paper) && !seen.has(h) && seen.add(h)).sort((x, y) => oklch(y).l - oklch(x).l);
  if (!acc.length && own.length) return Array.from({ length: 6 }, (_, i) => own[i % own.length]);
  if (!acc.length) return [0.7, 0.55, 0.4, 0.62, 0.48, 0.34].map((k) => mix(ink, paper, k));
  if (acc.length === 1) return [acc[0], ink, step(acc[0], 200), acc[0], ink, step(acc[0], 200)];
  return [...acc, ...acc.map((h) => step(h, 200)), ...acc.map((h) => step(h, 100))].slice(0, 6);
}
export function usePalette(theme) {
  const pal = normalise(theme.colours); customerBook = !!theme.source;
  C.ink = pal.ink.hex; C.paper = pal.ground.hex;
  if (theme.source) {
    const list = chapterColours(theme, C.ink, C.paper);
    SLOT_SEC.forEach((sec, i) => { C[SLOTS[i]] = list[sec - 1]; });
    return C;
  }
  const uniq = brandFields(theme.colours, C.ink, C.paper);
  if (!uniq.length) uniq.push(mix(C.ink, C.paper, 0.78));
  SLOTS.forEach((k, i) => { const lap = Math.floor(i / uniq.length); C[k] = lap ? mix(uniq[i % uniq.length], C.paper, Math.min(0.6, 0.3 * lap)) : uniq[i % uniq.length]; });
  return C;
}
// Which section a colour is the field of ("3 Colour"), else the role it plays.
export const ownerOf = (hex) => { const i = fieldList().indexOf(hex.toUpperCase()); return i >= 0 ? `${SLOT_SEC[i]} ${SEC[i].split(' ')[0]}` : hex.toUpperCase() === C.paper ? 'Pages' : hex.toUpperCase() === C.ink ? 'Text' : ''; };
// the shared tones, with the small-text tones held at 4.5:1: the 'soft' tone (a 3.4:1 spec) sat under the small labels on mid-tone fields
let customerBook = false;  // set by usePalette: the sample brand's own tones are left as drawn
export const tones = (ground, dark, light) => {
  const T = tonesBase(ground, dark, light); if (!customerBook) return T;
  // on a mid-tone field the shared ink stops short of 4.5:1: it goes the rest of the way to black or white, whichever reads better
  if (contrast(T.ink, ground) < 4.5) { const pole = contrast('#000000', ground) >= contrast('#FFFFFF', ground) ? '#000000' : '#FFFFFF'; T.ink = pole; T.quiet = pole; T.soft = pole; }
  if (contrast(T.soft, ground) < 4.5) T.soft = contrast(T.quiet, ground) >= 4.5 ? T.quiet : T.ink;
  return T;
};
export const tn = (bg) => tones(bg, C.ink, C.paper);
export const edge = (hex, ground) => contrast(hex, ground) < 1.3;
export const pad2 = (n) => String(n).padStart(2, '0');
// Readings are text with an optional thousands comma ('1,840 ms'). numOf reads the number back; fmtN writes one.
export const numOf = (txt) => parseFloat(String(txt).replace(/,/g, ''));
export const fmtN = (v) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-AU') : String(v));

// ---- the rules sheet, read by every page through this t(): a string that holds a say sentence or a colour job is set with that text inside <span data-rule="key">,
// the same markup as rule(). Pages pass `h:` and need no change; a string with no sheet phrase goes to blocks.t as before.
const PHRASES = new WeakMap();
function phrasesOf(rules) {
  if (!PHRASES.has(rules)) {
    const list = [...Object.entries(rules.say || {}), ...rules.colours.filter((c) => c.of == null).map((c) => [`job.${c.name}`, c.job])]
      .map(([k, v]) => [k, v.toLowerCase().replace(/[.\s]+$/, '')]).filter(([, v]) => v.length >= 8).sort((a, b) => b[1].length - a[1].length);
    PHRASES.set(rules, list);
  }
  return PHRASES.get(rules);
}
export function t(P, o) {
  const rules = P.theme.rules;
  if (!rules || o.html != null || typeof o.h !== 'string') return blockT(P, o);
  const low = o.h.toLowerCase(), hits = [];
  for (const [key, text] of phrasesOf(rules)) {
    let i = low.indexOf(text);
    while (i >= 0) {
      if (!hits.some((h) => i < h.j && i + text.length > h.i)) hits.push({ i, j: i + text.length, key });
      i = low.indexOf(text, i + text.length);
    }
  }
  if (!hits.length) return blockT(P, o);
  hits.sort((a, b) => a.i - b.i);
  let html = '', at = 0;
  for (const h of hits) { html += esc(o.h.slice(at, h.i)) + `<span data-rule="${esc(h.key)}">${esc(o.h.slice(h.i, h.j))}</span>`; at = h.j; }
  return blockT(P, { ...o, html: html + esc(o.h.slice(at)) });
}

// ---- snap to the sheet: a page's off-sheet fills move to the nearest step (mix() of a field with paper or ink gives hexes the sheet does not hold).
// Pages import mix() from the library, so the snap runs on the finished page. Tones derived from a sheet colour (text, hairlines, washes) are left alone.
const lab = (hex) => { const o = oklch(hex); return [o.l, o.c * Math.cos((o.h * Math.PI) / 180), o.c * Math.sin((o.h * Math.PI) / 180)]; };
const SNAP = new WeakMap();
function snapSet(theme) {
  if (!SNAP.has(theme.rules)) {
    const all = [...theme.rules.colours, ...(theme.rules.neutrals || [])], on = new Set(all.map((c) => c.hex.toLowerCase()));
    for (const c of all) for (const v of Object.values(tones(c.hex, theme.inkDark, theme.inkLight))) if (typeof v === 'string') on.add(v.toLowerCase());
    SNAP.set(theme.rules, { on, steps: theme.rules.colours.map((c) => [c.hex, lab(c.hex)]), memo: new Map() });
  }
  return SNAP.get(theme.rules);
}
export function snapHex(theme, hex) {
  const S = snapSet(theme), k = hex.toLowerCase();
  if (S.on.has(k)) return hex;
  if (!S.memo.has(k)) {
    const a = lab(hex); let best = S.steps[0][0], d0 = Infinity;
    for (const [h, b] of S.steps) { const d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2; if (d < d0) { d0 = d; best = h; } }
    S.memo.set(k, best.toLowerCase());
  }
  return S.memo.get(k);
}
export function snapPage(theme, html) {
  if (!theme.rules) return html;
  return html
    // BL1b: a branded book keeps its own colours; the sheet's steps are Fernhook's, so nothing is snapped to them.
    .replace(/(fill="|background:)(#[0-9a-fA-F]{6})/g, (m, pre, hex) => (theme.source ? m : pre + snapHex(theme, hex)))
    .replace(/<line (?![^>]*\bfill=)/g, '<line fill="none" ')
    .replace(/box-shadow:0 0 0 1px/g, 'box-shadow:inset 0 0 0 1px');
}

// The mark: five bars of falling height on a 9 x 9 grid (a meter reading going down).
// BL1b: a branded book draws the customer's own mark (theme.hooks.mark: the logo, or a monogram) wherever the book carries a mark, never Fernhook's five bars.
export const markFor = (theme, h, fg, id = 'mk') => (theme && theme.source ? theme.hooks.mark(h, fg, fg, id) : mark(h, fg));
export function mark(h, fg) {
  const bars = [9, 7, 5, 3, 1].map((v, i) => `<rect x="${i * 2}" y="${9 - v}" width="1" height="${v}" fill="${fg}"/>`).join('');
  return `<svg width="${h}" height="${h}" viewBox="0 0 9 9">${bars}</svg>`;
}

// The meter: bars 8 px wide, 8 px apart, each 0.8 of the last. stop: end at the first bar under the floor; else the floor bars (8 px squares) run on.
export function meter(P, { x, bottom, h0, width, fill, stop = false, floor = 8, w = 8, gap = 8, flush = false }) {
  // flush (R5d): the last bar ends on the right margin; the gap takes up the odd few tenths of a pixel (1184 wide: 75 bars, gap 7.89), bars stay 8 wide
  const n = flush ? Math.round((width + gap) / (w + gap)) : 0;
  if (flush) gap = (width - n * w) / (n - 1);
  let bars = '', px = 0, i = 0, drawn = 0;
  while (px + w <= width + 0.01) {
    let h = Math.round(h0 * Math.pow(0.8, i));
    if (h < floor) { if (stop) break; h = floor; }
    bars += `<rect x="${px}" y="${h0 - h}" width="${w}" height="${h}" fill="${fill}"/>`;
    px += w + gap; i++; drawn = px - gap;
  }
  if (flush) drawn = width;
  return rect(P, { id: 'box', x, y: bottom - h0, w: drawn, h: h0, html: `<svg width="${drawn}" height="${h0}" viewBox="0 0 ${drawn} ${h0}">${bars}</svg>` });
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
    s += t(P, { id: 'text', f: 'm', right: o.x - 16, base: yy + 4, size: 12, c: T.ink, h: v === o.max && o.ylab ? `${v} ${o.ylab}` : String(v) });
  }
  if (o.vals) for (let i = 0; i < nb; i++) s += rect(P, { x: o.x + i * 16, y: y0 - Math.max(8, Math.round((o.vals(i) - o.min) * k)), w: 8, h: Math.max(8, Math.round((o.vals(i) - o.min) * k)), bg: o.fill || C.ink });
  s += hr(P, o.x - 8, y0, o.w + 8, T.ink);
  (o.xt || []).forEach(([i, lab]) => {
    const tx = o.x + i * 16;
    s += rect(P, { x: tx, y: y0, w: 1, h: 6, bg: T.ink });
    s += t(P, { id: 'text-b', f: 'm', x: tx, y: y0 + 10, size: 12, c: T.ink, h: lab });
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
    if (isMajor) s += t(P, { id: 'text', f: 'm', x: tx, y: o.y + 20, size: 12, c: T.ink, h: fmt(v) });
  }
  return s;
}

// A clause: a 1 px rule, the number in mono and the title in 12 on one line. The body is placed by the caller at y + 40.
export function clause(P, o) {
  const T = o.T || P.T;
  return hr(P, o.x, o.y, o.w, o.rc || T.ink) + t(P, { id: 'text', f: 'm', x: o.x, y: o.y + 12, size: 12, c: T.quiet, h: o.no }) + t(P, { id: 'text-b', x: o.x + (o.nw ?? 56), y: o.y + 12, size: 12, wt: 500, c: T.ink, h: o.title });
}
// Ruled table rows with explicit tones (the page's own tones are wrong on a colour field). rows: [[label, value]]
export function rows(P, o) {
  const T = o.T || P.T, rh = o.rh ?? 32; let s = '';
  o.rows.forEach(([k, v], i) => {
    const y = o.y + i * rh;
    s += hr(P, o.x, y + rh - 1, o.w, T.hair);
    s += t(P, { id: 'text', x: o.x, base: y + rh - 10, size: 12, c: T.quiet, h: k });
    s += t(P, { id: 'text-b', right: o.x + o.w, base: y + rh - 10, size: 12, f: o.mono === false ? 'b' : 'm', c: T.ink, h: v });
  });
  return s;
}

// ---- Fieldwork's head and foot
export function fwHead(P, sz = 24) {
  const { g, ctx } = P;
  return hr(P, g.margin, g.headY, g.inner, 'ink') +
    t(P, { fixed: true, f: 'm', x: g.margin, base: g.headBase, size: sz, line: 32, c: 'ink', h: ctx.secNo, cls: 'head-no' }) +
    t(P, { id: 'runhead', x: g.col(1), base: g.headBase, size: 12, c: 'ink', h: (!ctx.id.startsWith('open-') && P.theme.titles?.[ctx.id]) || ctx.title, cls: 'head-title' }) +
    // FF1: a Free page keeps its Pro clause numbers (4.1, 5.2, 6.6 ...), so the head says which Pro page it is.
    (ctx.free && P.theme.pagelist?.PRO?.includes(ctx.id) ? t(P, { fixed: true, f: 'm', right: g.right, base: g.headBase, size: 12, c: 'quiet', h: `Pro page ${P.theme.pagelist.PRO.indexOf(ctx.id) + 1}` }) : '');
}
export function fwFoot(P, o = {}) {
  const { g, ctx, theme } = P;
  // a long name keeps its whole line: the words after it go first, then the section name beside it (the credit always stays)
  const room = g.footMidX - g.margin - 16, fits = (x) => measure(x, faceFor(theme, 'body', 400), 12) <= room, whole = `${theme.brand.name} Visual guidelines`;
  const line = !theme.source || fits(whole) ? whole : theme.brand.name, mid = ctx.free ? 'Made with UI L4B' : fits(line) || !theme.source ? ctx.secName : '';
  let s = '';
  if (o.line !== false) s += hr(P, g.margin, g.footY, g.inner, 'ink');
  s += t(P, { id: 'all.footer', x: g.margin, base: g.footBase, size: 12, c: 'quiet', h: line });
  s += t(P, { fixed: true, x: g.footMidX, base: g.footBase, size: 12, c: 'quiet', h: mid });
  // The foot carries the mark: 18 px, Ink, falling. The contact page draws its own meter and takes no foot mark (R5i).
  if (ctx.id !== 'contact') {
    const bx = g.a4 ? g.col(4) : g.col(9), top = g.footBase - 18;
    s += rect(P, { id: 'box', x: bx, y: top, w: 18, h: 18, html: markFor(theme, 18, o.mk || C.ink, 'ft').replace('<svg ', '<svg data-role="mark" ') });
  }
  if (!ctx.single) s += t(P, { fixed: true, f: 'm', right: g.right, base: g.footBase, size: 12, c: 'ink', h: String(ctx.folio), cls: 'folio' });
  return s;
}
export function fwFrame(P, body, o = {}) {
  const { g } = P;
  const inner = (o.head === false ? '' : fwHead(P, o.sz)) + body + (o.foot === false ? '' : fwFoot(P, { line: o.footLine ?? o.head !== false, mk: o.mk }));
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
// ---- Sample content (BL1b). Every page draws Fernhook's own story: an event delivery API, incident 0214 in Sydney, p99 readings, six document types.
// A customer's export must never show it. When a brand is applied (theme.source is set) every page, divider and hook output passes through swapSample,
// the one place that says what each Fernhook string becomes: the customer's own name, line and fonts, or a neutral labelled placeholder (Site A, Report, Step 1).
// The unbranded book (no theme.source) is returned untouched. Figures stay: they are layout specimens, and the meter's units are the device, not the brand.
const DOC = 'Add what it is for.';
const LITERAL = [
  ['Fernhook posts invoice.paid to a customer\'s endpoint. The endpoint answers 503.', 'One event happens. The first try is not received.'],
  ['Fernhook sends it again, up to six tries. Each try clears one in five of the events still waiting.', 'It is sent again, up to six steps. Each step clears one in five of those still waiting.'],
  ['p99 reached 1,840 ms. We will publish the next week\'s numbers on the status page.', 'The peak reached 1,840 ms. We will share the next numbers when they are in.'],
  ['Every report closes with the reading, the promise to publish, and the line: Every event, delivered', 'Every report closes with the reading, the promise to share, and the brand line'],
  ['Sydney region. 18 November, 47 minutes.', 'Site A. 18 November, 47 minutes.'],
  ['Sydney region, last 90 days. One cell is one day.', 'Site A, last 90 days. One cell is one day.'],
  ['The on-call desk, Collingwood, the morning after 0214.', 'Photo: your team at work.'],
  ['Latency as image: Sydney deliveries, before the fix and after.', 'A reading as an image: before the change and after.'],
  ['Sydney, ap-southeast-2', 'Site A'], ['Sydney, Singapore, Frankfurt, Virginia', 'Site A, Site B, Site C'], ['Collingwood, Melbourne', 'Your head office'], ['Event delivery API', 'What you make or do'],
  ['Sydney region, ap-southeast-2. Services S1 to S5, p99 ms.', 'Site A. Parts P1 to P5, peak ms.'], ['Sydney region, ap-southeast-2.', 'Site A.'], ['Sydney region, ap-southeast-2', 'Site A'],
  ['Services S1 to S5, p99 ms', 'Parts P1 to P5, peak ms'], ['4 regions, 11 services', '4 sites, 11 parts'],
  ['Deliveries over 24 hours, 20 ms up to 2 s, one strip a field.', 'Readings over 24 hours, 20 ms up to 2 s, one strip a field.'],
  ['Written after every incident, within five days.', DOC], ['What changed, what it fixes, what to update.', DOC], ['The month\'s uptime against the promise.', DOC],
  ['Every endpoint, with a request and a reply.', DOC], ['For buyers and their auditors.', DOC], ['One page a month, newest first.', DOC],
  ['Delivery time by percentile: Ink before, the field after, a dashed target.', 'A reading by step: Ink before, the field after, a dashed target.'],
  ['Delivery time by percentile, in ms.', 'A reading by step, in ms.'], ['Delivery time by percentile.', 'A reading by step.'], ['Sydney, p99 1,840 ms', 'Site A, peak 1,840 ms'], ['Sydney is back inside its target.', 'Site A is back inside its target.'],
  ['The incident report, A4 at 1:2.', 'The report, A4 at 1:2.'], ['An incident report at 1:4.', 'A report at 1:4.'],
  ['Incident report, A4, at 1:2.', 'Report, A4, at 1:2.'], ['A4 incident report', 'A4 report'], ['an incident report cover', 'a report cover'],
  ['Readings are set in Martian Mono so the digits line up.', 'Readings are set in the mono face so the digits line up.'],
  ['Stone ground, Ink text, the same column order.', 'Field ground, Ink text, the same column order.'],
  ['the SLA and status field, one a screen: p99 before and after.', 'one a screen: the peak before and after.'],
  ['Slowest reading: 1,840 ms.', 'Peak reading: 1,840 ms.'], ['Sign-off, every incident report', 'Sign-off, every report'],
  ['Share still waiting, by try.', 'Share still waiting, by step.'], ['Share waiting, by try', 'Share waiting, by step'], ['Retry delivery', 'Try again'],
  ['Network floor, 140 ms', 'The floor, 140 ms'], ['From one retry to the meter', 'From one step to the meter'],
  ['Every event,<br>delivered.', '{lineHtml}'], ['Every event, delivered.', '{line}'],
  ['Slowest, p99', 'Peak reading'], ['Slowest p99', 'Peak reading'], ['p99 after the fix', 'Peak after the change'], ['p99, after the fix', 'Peak, after the change'], ['p99, before', 'Peak, before'],
  ['Sydney p99, the week after the fix.', 'The week after the change.'], ['Sydney p99, the day of the incident.', 'The day of the change.'],
  ['p99, ms, Sydney', 'Peak, ms, Site A'], ['p99 reached 1,840 ms.', 'Peak 1,840 ms.'], ['p99, ms', 'Peak, ms'], ['Weight, region and reading', 'Weight, site and reading'],
  ['Host Grotesk and Martian Mono', '{faces}'], ['Slowest, S3', 'Highest, P3'],
];
const STEP = { p50: 'T1', p75: 'T2', p90: 'T3', p95: 'T4', p98: 'T5' };
const REGEX = [
  [/\bIR 0214\b/g, 'R 01'], [/\bRN 4\.12\b/g, 'N 02'], [/\bSLA 2027\b/g, 'C 03'], [/\bAPI v4\b/g, 'F 04'], [/\bSEC 07\b/g, 'V 05'], [/\bCL 2026\.11\b/g, 'U 06'],
  [/\bIncident report 0214\b/g, 'Report one'], [/\bIncident 0214\b/g, 'Report 01'], [/\b0214\b/g, '01'],
  [/\bIncident reports\b/g, 'Reports'], [/\bIncident report\b/g, 'Report'], [/\bincident report\b/g, 'report'], [/\bincident slip\b/g, 'report slip'],
  [/\bRelease notes\b/g, 'Notes'], [/\bSLA certificate\b/g, 'Certificate'], [/\bService level certificate\b/g, 'Certificate'], [/\bAPI reference\b/g, 'Reference'], [/\bSecurity reviews?\b/g, 'Review'], [/\bChangelog\b/g, 'Update'], [/\bchangelog\b/g, 'update'], [/\bIncidents?\b/g, 'Event'], [/\bincidents?\b/g, 'event'],
  [/\bUptime\b/g, 'Result'], [/\buptime\b/g, 'result'], [/\bSLA\b/g, 'Target'], [/\bDelivered\b/g, 'Done'], [/\bdelivered\b/g, 'done'], [/\bdeliveries\b/g, 'readings'], [/\bVersion 4\.12\b/g, 'Version 2'],
  [/\bSydney region\b/g, 'Site A'], [/\bSydney queue\b/g, 'Queue A'], [/\bSite A region\b/g, 'Site A'], [/\bSydney\b/g, 'Site A'], [/\bSingapore\b/g, 'Site B'], [/\bap-southeast-2\b/g, 'a-1'], [/\bFrankfurt\b/g, 'Site C'], [/\bVirginia\b/g, 'Site D'], [/\bsydney\b/g, 'site-a'],
  [/\bAPI, ingest\b/g, 'Part one'], [/\bSigner\b/g, 'Part two'], [/\bRetry worker\b/g, 'Part four'], [/\bSender\b/g, 'Part five'],
  [/\bp(?:50|75|90|95|98)\b/g, (m) => STEP[m]], [/\bp99\b/g, 'peak'],
  [/\bS([1-5])\b/g, 'P$1'], [/\bone retry\b/g, 'one step'], [/\bretried once\b/g, 'sent twice'], [/\bretry\b/gi, 'repeat'], [/\bretries\b/g, 'repeats'],
  [/\bTry (\d)/g, 'Step $1'], [/\btry (\d)/g, 'step $1'], [/\bby try\b/g, 'by step'], [/\bEach try\b/g, 'Each step'], [/\btries\b/g, 'steps'], [/>Try</g, '>Step<'], [/>try</g, '>step<'],
  [/\bendpoints\b/g, 'targets'], [/\bwebhooks?\b/gi, 'message'],
  [/\binvoice\.paid\b/g, 'event.sent'], [/\bcustomer\.created\b/g, 'event.added'], [/\bcharge\.refunded\b/g, 'event.undone'], [/\/hooks\/billing/g, '/path/event'], [/\/hooks\/accounts/g, '/path/added'], [/\/hooks\/refunds/g, '/path/undone'],
  // BL1b2: the mark is the customer's, so the pattern is "a mark a step" and the banner clause no longer counts Fernhook's five bars.
  [/\bOne bar a try\b/g, 'One mark a try'], [/\bOne event, one bar\b/g, 'One event, one mark'],
  [/The mark in block characters, five bars of 9, 7, 5, 3 and 1 rows, then the version\./g, 'The mark in the panel, then the version.'],
  [/\bstatus page\b/g, 'web page'], [/\bThe status page\b/g, 'The web page'], [/\bSLA and status\b/g, 'the document'],
  [/\bOn call\b/g, 'Contact'], [/\bon-call\b/g, 'direct'],
  [/\bButter\b/g, 'Terms field'], [/\bClay\b/g, 'Mark field'], [/\bMoss\b/g, 'Fields field'], [/\bLilac\b/g, 'Type field'], [/\bStone\b/g, 'Meter field'], [/\bSage\b/g, 'Documents field'],
  [/\bMei Lin Toh\b/g, 'Name Surname'],
  // the meter page (device) draws a Fernhook delivery log: a customer's book gets neutral words for it
  [/POST \/path\/event/g, 'One message'], [/>event\.sent</g, '>Sent<'], [/503 Unavailable/g, 'Not received'],
];
// A word the customer's own brand file uses is theirs, not Fernhook's: that rule is skipped (the leak check does the same).
const OWN = new WeakMap();
const ownText = (src) => { if (!OWN.has(src)) OWN.set(src, JSON.stringify({ ...src, logo: undefined })); return OWN.get(src); };
export function swapSample(html, theme) {
  if (!theme || !theme.source) return html;
  if (Array.isArray(html)) return html.map((h) => swapSample(h, theme));
  if (typeof html !== 'string') return html;
  const B = theme.brand, own = ownText(theme.source), fam = (r) => ((theme.fonts[r] || '').match(/'([^']+)'/) || [])[1] || '', d = fam('display'), m = fam('mono');
  const FILL = { '{lineHtml}': B.lineHtml || esc(B.line), '{line}': esc(B.line), '{faces}': esc(m && m !== d ? `${d} and ${m}` : d) };
  let s = html;
  for (const [x, y] of LITERAL) if (!own.includes(x)) s = s.split(x).join(FILL[y] ?? y);
  for (const [x, y] of REGEX) if (!new RegExp(x.source, x.flags.replace('g', '')).test(own)) s = s.replace(x, y);
  return s.replace(/Fernhook/gi, esc(B.name)).replace(/Host Grotesk/g, esc(d || B.name)).replace(/Martian Mono/g, esc(m || d || B.name));
}
export { rect, hr, kit, esc };

// ---- the brand's colours that are not grey, paper or ink, in palette order. "First colour" is accents(theme)[0], "second" is [1]; none left: ink.
// Read after usePalette(theme) has set C.ink and C.paper.
export const accents = (theme) => {
  const up = (h) => h.toUpperCase(), seen = new Set(), main = theme.colours.find((c) => c.main)?.hex.toUpperCase();
  return theme.colours.map((c) => up(c.hex)).filter((h) => h !== up(C.ink) && h !== up(C.paper) && (h === main || oklch(h).c >= 0.04) && !seen.has(h) && seen.add(h)).sort((a, b) => (b === main) - (a === main));
};
export const firstColour = (theme) => accents(theme)[0] ?? C.ink;
export const secondColour = (theme) => accents(theme)[1] ?? C.ink;
