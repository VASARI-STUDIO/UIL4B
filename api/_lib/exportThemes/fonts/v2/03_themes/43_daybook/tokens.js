// Daybook tokens: the palette (Cold Prove's six, or a customer's derived set), the rules-aware text block, the bread tag, the frame.
import { t as blockT, rect, esc, kit } from '../../08_v2_book/lib/blocks.js';
import { mix, contrast, textOn as textOnBase, oklch, tones } from '../../08_v2_book/lib/tones.js';
import { normalise, ensureContrast } from '../../08_v2_book/lib/brand/palette.js';

// Cold Prove's six colours and their steps. Every page reads colour through C, so a customer brand can refill it.
const BASE = { rye: '#2A2019', flour: '#F6F4EE', fridge: '#DDE3DA', crumb: '#CBB28A', crust: '#7A4A2B', jam: '#BE2F4A', crumb100: '#E5DAC6', crumb200: '#D8C6A8', crust400: '#AB8864', rye6: '#5A4F46', fridge4: '#B0B2AA', fresh: '#3C6E3B', low: '#8A5A00', sold: '#6B625A' };
export const C = { ...BASE };
export const usePalette = (theme) => {
  Object.assign(C, BASE); customerBook = !!theme.source;
  if (!theme.source) return C;
  const p = normalise(theme.colours), g = p.ground.hex, ik = p.ink.hex;
  // a pale or dark palette has no colour of enough chroma, so normalise falls back to the ink as the accent (black and grey pages): take the palette's own most chromatic colour instead
  const own = p.all.filter((c) => c !== p.ground && c !== p.ink).sort((a, b) => b.o.c - a.o.c)[0], acc = p.accent !== p.ink ? p.accent : own || p.ink, ac = acc.hex, hl = (p.highlight || acc).hex;
  const flour = mix(g, '#FFFFFF', 0.55); let crumb = mix(ac, g, 0.45); for (let k = 0.1; contrast(ik, crumb) < 4.5 && k <= 1.001; k += 0.1) crumb = mix(mix(ac, g, 0.45), flour, k);  // crumb carries ink text (the counter front): lightened until the ink reads on it
  const crust = mix(ac, ik, 0.5);
  Object.assign(C, { rye: ik, fridge: g, flour, crumb, crust, jam: hl, crumb100: mix(crumb, flour, 0.45), crumb200: mix(crumb, flour, 0.22), crust400: mix(crust, crumb, 0.4), rye6: mix(ik, g, 0.25), fridge4: mix(g, ik, 0.2), fresh: ensureContrast('#2F6B4F', flour, 4.5), low: ensureContrast('#8A5F00', flour, 4.5), sold: ensureContrast(mix(ik, g, 0.35), flour, 4.5) });
  return C;
};

// A text block. A string that holds a sheet sentence is set inside <span data-rule="key"> (so check 7 sees it as the sheet's own text).
const PHRASES = new WeakMap();
function phrasesOf(rules) {
  if (!PHRASES.has(rules)) PHRASES.set(rules, [...Object.entries(rules.say || {}), ...rules.colours.filter((c) => c.of == null).map((c) => [`job.${c.name}`, c.job])]
    .map(([k, v]) => [k, v.toLowerCase().replace(/[.\s]+$/, '')]).filter(([, v]) => v.length >= 8).sort((a, b) => b[1].length - a[1].length));
  return PHRASES.get(rules);
}
// ---- KF1: wrapping and the A4 scale (the one place both live).
// A4 scale. The type roles keep their sheet sizes (48 / 24 / 16 / 13 are 36 / 18 / 12 / 9.75 pt on A4: true print sizes, and the type-roles page prints them), so A4 changes
// space, not type: (1) a headline takes the full measure (A4 stacks, nothing sits beside it) and balances, so it never runs to three lines; (2) the folio tag leaves the live area.
// The shared A4 grid ends the live area at 1048 but sets the tag at 1024 to 1072, so the last block of every page ran into it. A4 has 75 px under the live area (16:9 has 24), so the tag
// sits in the foot band instead, its bottom on the foot baseline (y 1100, tag 1052 to 1100), and the folio number moves left of it with a 24 px gap, all on one baseline.
export const A4S = { headY: 56, headSize: 48, tagGap: 24 };
// FX1a2: the folio tag is TAG_W x 48. "BEST BEFORE" and its time at a true 13 px need 176 with a 12 px right pad; every page reads the width from here.
export const TAG_W = 176;
// DU3: 16:9 too. The folio sits left of the tag on the foot baseline, 24 px clear of it (the tag's clear space on page 28), not under it.
export const tagPos = (g) => ({ x: g.right - TAG_W, y: (g.a4 ? g.footBase : g.footY) - 48, folioRight: g.right - TAG_W - A4S.tagGap });
// Wrapping: a boxed headline (Anybody, 24px or more) balances its lines; a boxed run of sans text (13px or more) wraps "pretty", so neither ends on a lone word.
// A block with no w does not wrap. A page's own text-wrap in st wins.
const wrapped = (P, o) => {
  if (o.w == null) return o;
  if (P.g.a4 && o.f === 'd' && o.size === A4S.headSize && o.y === A4S.headY && o.x === P.g.margin && o.w < P.g.inner) o = { ...o, w: P.g.inner };   // the A4 headline box is the full measure
  if (/text-wrap/.test(o.st || '')) return o;
  const size = o.size ?? 16, f = o.f || 'b', mode = f === 'd' && size >= 24 ? 'balance' : f === 'b' && size >= 13 ? 'pretty' : '';
  return mode ? { ...o, st: `text-wrap:${mode};${o.st || ''}` } : o;
};
export function t(P, o) {
  const rules = P.theme.rules;
  if (!rules || o.html != null || typeof o.h !== 'string') return blockT(P, wrapped(P, o));
  const low = o.h.toLowerCase(), hits = [];
  for (const [key, text] of phrasesOf(rules)) for (let i = low.indexOf(text); i >= 0; i = low.indexOf(text, i + text.length)) if (!hits.some((h) => i < h.j && i + text.length > h.i)) hits.push({ i, j: i + text.length, key });
  if (!hits.length) return blockT(P, wrapped(P, o));
  hits.sort((a, b) => a.i - b.i);
  let html = '', at = 0;
  for (const h of hits) { html += esc(o.h.slice(at, h.i)) + `<span data-rule="${esc(h.key)}">${esc(o.h.slice(h.i, h.j))}</span>`; at = h.j; }
  return blockT(P, wrapped(P, { ...o, html: html + esc(o.h.slice(at)) }));
}

// Sample or neutral: a branded book (theme.source) never prints Cold Prove's sample.
export const sv = (theme, sample, neutral) => (theme.source ? neutral : sample);
export const verdictWord = (r) => (r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'Large' : 'No');
export const ratio = (a, b) => contrast(a, b).toFixed(2);
export const demo = (kind, html) => `<div data-rule-demo="${kind}" style="position:absolute;left:0;top:0;width:0;height:0">${html}</div>`;
export const hair = (P, x, y, w) => rect(P, { x, y, w, h: 1, bg: C.fridge4, cls: 'hl' });

// The parts of the day (the book's clock), and the tag's stamp. The stamp is one true loaf on every page: baked 05:40 (inside the Bake stage), best before 14:00 (sold out by then).
export const TAG_BAKED = '05:40', TAG_BEST_BEFORE = '14:00';
export const PARTS = [['Mix', '22:00', '02:00'], ['Prove', '02:00', '05:00'], ['Bake', '05:00', '07:00'], ['Open', '07:00', '14:00'], ['Sell out', '14:00', '15:00'], ['Close', '15:00', '22:00']];
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const stampOf = (theme, secN) => {
  if (theme.source) { const d = new Date(); return [`ISSUED ${MON[d.getMonth()]} ${d.getFullYear()}`, `PART ${secN || 1} OF 6`]; }
  return [`BAKED ${TAG_BAKED}`, `BEST BEFORE ${TAG_BEST_BEFORE}`];
};

// The bread tag: a square-cornered rectangle 10:3 with a slot near the left end and a two-line mono stamp. s scales it (1 = TAG_W x 48).
// Fill is Jam; if that falls under 3:1 on the ground, the tag takes the ink colour with ground-coloured text.
export function tag(P, { x, y, s = 1, lines, role = true, cls = '' }) {
  const [l1, l2] = lines || stampOf(P.theme, P.ctx.secN), w = TAG_W * s, h = 48 * s;
  const on = contrast(C.jam, P.ground) >= 3, fill = on ? C.jam : C.rye; let ink = on ? C.flour : P.ground; if (contrast(ink, fill) < 4.5) ink = contrast(C.flour, fill) >= contrast(C.rye, fill) ? C.flour : C.rye;   // the stamp always reads (4.5:1) on its fill
  // The stamp is drawn in the tag's own svg (the tag is an object, scaled with s). Words in Instrument Sans 600 caps; only the time is mono (mono is for literal values).
  const split = (l) => { const m = l.match(/^(.*?)\s*(\d{2}:\d{2})$/); return m ? [m[1], m[2]] : [l, '']; };
  // FX1a2: the stamp is a true 13 px, drawn with no scale transform. The slot is 8 x 16 at x 10; the words start 12 px after it (x 30); the time ends 12 px short of the right edge (FX2b: 12 px right pad, 176 wide keeps BEST BEFORE and its time 8 px or more apart).
  const sans = `font-family:${P.theme.fonts.body};font-size:13px;font-weight:600;letter-spacing:-.03em;word-spacing:.1em;`, mono = `font-family:${P.theme.fonts.mono};font-size:13px;font-weight:400;`;
  const txt = (l, cy) => {
    const [wd, tm] = split(l);
    return `<text transform="translate(30 ${cy + 4.4})" fill="${ink}" style="${sans}">${esc(wd)}</text>` + (tm ? `<text transform="translate(${TAG_W - 12} ${cy + 4.4})" text-anchor="end" fill="${ink}" style="${mono}">${esc(tm)}</text>` : '');
  };
  const body = `<svg width="${w}" height="${h}" viewBox="0 0 ${TAG_W} 48"><path fill-rule="evenodd" fill="${fill}" d="M0 0H${TAG_W}V48H0Z M10 16H18V32H10Z"/>${txt(l1, 16)}${txt(l2, 32)}</svg>`;
  return `<div class="a${cls ? ' ' + cls : ''}"${role ? ' data-role="highlight"' : ''} style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">${body}</div>`;
}

// The page: ground, head, body, foot and the folio tag (bottom right, TAG_W x 48 on the foot line).
// o.ink sets the colour of the head, foot and folio (default rye6) for a coloured ground; o.strip (an ink page) gives the foot a full-width flour strip, 88 high, that holds the tag, the foot line and the folio.
export function frame(P, body, o = {}) {
  const { g, ctx, theme } = P, m = g.margin, ink = o.ink || C.rye6;
  let s = '';
  if (o.head !== false) s += t(P, { x: m, y: 20, size: 13, line: 17, wt: 600, c: ink, h: ctx.secName ? `Part ${ctx.secN}  ${ctx.secName}` : ctx.title });
  s += body;
  const tp = tagPos(g);
  if (o.strip) { s += rect(P, { x: 0, y: g.h - 88, w: g.w, h: 88, bg: C.flour }); tp.y = g.footBase - 48; }
  if (o.tag !== false) s += tag(o.strip ? { ...P, ground: C.flour } : P, { x: tp.x, y: tp.y });
  const fi = o.strip ? C.rye6 : ink;
  s += t(P, { x: m, base: g.footBase, size: 13, line: 17, wt: 600, c: fi, h: ctx.free ? 'Made with UI L4B' : o.foot || `${theme.brand.name} Visual guidelines` });
  const fol = `${String(ctx.folio).padStart(2, '0')} / ${ctx.total}`;
  if (o.folio === 'left') s += t(P, { f: 'm', x: m + (ctx.free ? 144 : 280), base: g.footBase, size: 13, line: 17, c: fi, wt: 400, h: fol, cls: 'folio' });
  else if (o.folio !== false) s += t(P, { f: 'm', right: o.tag !== false ? tp.folioRight : g.right, base: g.footBase, size: 13, line: 17, c: fi, wt: 400, h: fol, cls: 'folio' });
  return `<section class="pg" data-id="${ctx.id}" style="width:${g.w}px;height:${g.h}px;background:${P.ground};color:${C.rye}">${s}</section>`;
}
// mono is for literal values only: set the value in a span, every word around it in the body face
export const num = (P, v) => `<span style="font-family:${P.theme.fonts.mono};font-weight:400">${esc(v)}</span>`;
export const lab = (P, o) => t(P, { size: 13, line: 17, wt: 600, c: C.rye6, ...o });
export const page = (fn) => (theme, size, ctx) => { usePalette(theme); const P = kit(theme, size, ctx, C.fridge, { inkDark: C.rye, inkLight: C.flour }); return fn(P, P.g, ctx, theme); };
// the better of the two inks on a fill; on a mid-tone fill where neither reaches 4.5:1, the dark ink is deepened toward black (then the light toward white) until one does
let customerBook = false;  // set by usePalette: the sample brand's tiles are left as drawn
export const textOn = (bg, dark = '#0F0F10', light = '#F5F5F2') => {
  const pick = textOnBase(bg, dark, light); if (!customerBook || contrast(pick, bg) >= 4.5) return pick;
  for (const [from, to] of [[dark, '#000000'], [light, '#FFFFFF']]) for (let k = 0.1; k <= 1.001; k += 0.1) { const c = mix(from, to, k); if (contrast(c, bg) >= 4.5) return c; }
  return pick;
};
export { rect, esc, mix, contrast };

// a page on a coloured ground. onGround(P, hex) is P with that ground and its tones; inkOn(hex) the text colour on it (rye or flour, whichever reads).
export const onGround = (P, ground) => ({ ...P, ground, T: tones(ground, C.rye, C.flour) });
export const inkOn = (ground) => tones(ground, C.rye, C.flour).ink;
// The brand's colours that are neither grey, paper nor ink, in palette order. First colour = accents(theme)[0], second = [1]; none left: ink.
export const accents = (theme) => {
  const up = (h) => h.toUpperCase(), seen = new Set(), skip = new Set([C.rye, C.flour, C.fridge].map(up));
  const list = (theme.colours || []).map((c) => up(c.hex)).filter((h) => !skip.has(h) && oklch(h).c >= 0.04 && !seen.has(h) && seen.add(h));
  return list;
};
// A pale or dark palette has no colour of enough chroma, so the pages that sit on "the first colour" took the ink (a black page). The customer's own colours, most chromatic first, stand in.
const tints = (theme) => { const up = (h) => h.toUpperCase(), seen = new Set(), skip = new Set([C.rye, C.flour, C.fridge].map(up)); return (theme.colours || []).map((c) => up(c.hex)).filter((h) => !skip.has(h) && !seen.has(h) && seen.add(h)).sort((a, b) => oklch(b).c - oklch(a).c); };
export const firstColour = (theme) => accents(theme)[0] ?? (theme.source ? tints(theme)[0] : null) ?? C.rye;
export const secondColour = (theme) => accents(theme)[1] ?? (theme.source ? tints(theme).find((h) => h !== firstColour(theme)) : null) ?? C.rye;
