// Doorlist tokens and shared drawing helpers: colours, the perforation, the ticket, the centred poster text, and Doorlist's own head and foot.
// Kept out of index.js so index.js and pages.js can both import them without a cycle.
import { rect, t, hr, kit, esc, tones } from '../../08_v2_book/lib/blocks.js';
import { contrast, mix, lum } from '../../08_v2_book/lib/tones.js';
import { readFileSync } from 'node:fs';

export const C = { red: '#E14C2F', night: '#111214', stage: '#1E1F24', stock: '#ECEAE3', band: '#E9D9B8' };
export const N = tones(C.night, C.night, C.stock);          // ink tones on Night (dividers, cover, pairs, panels)
export const pad2 = (n) => String(n).padStart(2, '0');
export const pad4 = (n) => String(n).padStart(4, '0');
export const hhmm = (min) => `${pad2(Math.floor(min / 60) % 24)}:${pad2(min % 60)}`;
export const edge = (hex, ground) => contrast(hex, ground) < 1.3;

// Advance widths of Anybody 150 800, ASCII 32 to 126, per 1000 em. Lets a page decide whether a line fits before it draws it.
export const ADV = [425,366,402,1104,992,1135,1258,258,563,570,398,398,466,739,346,776,943,910,973,978,932,960,974,879,956,976,357,436,662,420,662,962,1458,1180,1084,1075,1070,957,875,1120,1107,493,1066,1000,846,1378,1228,1125,1015,1125,1052,1082,1054,1124,1098,1582,1084,1124,988,563,758,564,588,1050,549,1053,1060,978,1068,1055,789,1074,1044,454,478,980,454,1524,1038,1062,1060,1061,1032,1036,848,1034,982,1423,1020,960,918,605,306,594,648];
export const ew = (s, size) => Math.round([...s].reduce((a, ch) => a + (ADV[ch.charCodeAt(0) - 32] ?? 700), 0) * size / 1000);
export const fitSize = (lines, maxW, sizes) => sizes.find((z) => Math.max(...lines.map((l) => ew(l, z))) <= maxW) ?? sizes[sizes.length - 1];

// the largest whole size at which text still fits in W px (Anybody 150 800)
export const fitW = (s, W) => Math.floor(W * 1000 / [...s].reduce((a, ch) => a + (ADV[ch.charCodeAt(0) - 32] ?? 700), 0));

// The theme's colour roles, read from theme.colours (the restyled pages never name a hex): night = dark ink, stock = paper, red = accent,
// stage = the darkest other colour, band = the lightest other colour. Fallbacks mix the ink and the paper.
export function pal(theme) {
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const night = theme.inkDark, stock = theme.inkLight, red = theme.accent;
  const rest = theme.colours.map((c) => c.hex).filter((h) => ![night, stock, red].some((x) => same(x, h))).sort((a, b) => lum(a) - lum(b));
  const stage = rest.length > 1 ? rest[0] : mix(night, stock, 0.08), band = rest.length ? rest[rest.length - 1] : mix(stock, red, 0.25);
  const sk = (hex) => tones(hex, night, stock);
  const rgba = (hex, a) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;
  return { night, stock, red, stage, band, sk, N: sk(night), S: sk(stock), R: sk(red), B: sk(band), St: sk(stage), rgba, paper: theme.roles?.light?.raised ?? mix(stock, '#FFFFFF', 0.5) };
}

// An image slot: shows 05_board/16_kit_images_2026_12_01/40_doorlist/<key>.webp (or .jpg, .png; also looked for in masters/) when it exists,
// else a framed placeholder with four crop marks and an "illustrative" caption. o: key, x, y, w, h, label, bg, cap ('tl' | 'bl' | 'none')
const IMG = new URL('../../05_board/16_kit_images_2026_12_01/40_doorlist/', import.meta.url);
const MIME = { webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
function imageUri(key) {
  for (const dir of ['', 'masters/']) for (const ext of Object.keys(MIME)) {
    try { return `data:${MIME[ext]};base64,${readFileSync(new URL(`${dir}${key}.${ext}`, IMG)).toString('base64')}`; } catch { /* not there */ }
  }
  return null;
}
export const hasImage = (key) => !!imageUri(key);

// Flat vector stand-ins for the photos that are not shot yet. They draw only while no file is in the images folder; a real photo replaces them.
const rn = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
// the back room: stage lamps, a mic stand, the amps, two rows of shoulders and raised hands. No faces.
export function crowdArt(w, h, q) {
  const dark = q.night, deck = mix(q.stage, q.night, 0.35), back = mix(q.stage, q.night, 0.62), steel = mix(q.stage, q.stock, 0.34);
  let s = `<rect x="0" y="0" width="${w}" height="10" fill="${dark}"/>`;
  [[0.2, 0.07], [0.5, 0.11], [0.8, 0.07]].forEach(([ax, op], i) => {
    const x = Math.round(w * ax), sp = Math.round(w * 0.14), fy = Math.round(h * 0.72);
    s += `<polygon points="${x - 8},28 ${x + 8},28 ${x + sp},${fy} ${x - sp},${fy}" fill="${q.band}" opacity="${op}"/>`;
    s += `<rect x="${x - 14}" y="10" width="28" height="16" fill="${dark}"/><circle cx="${x}" cy="28" r="6" fill="${i === 1 ? q.red : q.band}"/>`;
  });
  const sy = Math.round(h * 0.6);
  s += `<rect x="0" y="${sy}" width="${w}" height="${Math.round(h * 0.07)}" fill="${deck}"/>`;
  [[0.07, 0.09], [0.84, 0.09]].forEach(([ax, aw]) => {
    const ax2 = Math.round(w * ax), aw2 = Math.round(w * aw), ah = Math.round(h * 0.17);
    s += `<rect x="${ax2}" y="${sy - ah}" width="${aw2}" height="${ah}" fill="${back}"/>`;
    [0.3, 0.72].forEach((f) => { s += `<circle cx="${ax2 + aw2 / 2}" cy="${sy - ah + ah * f}" r="${aw2 * 0.24}" fill="${dark}"/>`; });
  });
  const mx = Math.round(w * 0.5), my = Math.round(h * 0.36);
  s += `<rect x="${mx - 1.5}" y="${my}" width="3" height="${sy - my}" fill="${steel}"/><polygon points="${mx - 30},${sy} ${mx + 30},${sy} ${mx + 2},${sy - 12} ${mx - 2},${sy - 12}" fill="${steel}"/><ellipse cx="${mx}" cy="${my - 6}" rx="6" ry="11" fill="${steel}"/>`;
  const row = (hy, r, col, seed, arms) => {
    let o = '';
    for (let i = 0, x = -r; x < w + r; i++, x += r * 2.7) {
      const cx = x + r * (rn(seed + i) - 0.5) * 0.9, cy = hy + (rn(seed + 60 + i) - 0.5) * r * 0.6;
      if (arms && rn(seed + 120 + i) > 0.8) { const ax = cx + r * (rn(seed + 180 + i) > 0.5 ? 1.15 : -1.15); o += `<rect x="${ax - r * 0.28}" y="${cy - h * 0.1}" width="${r * 0.56}" height="${h * 0.16}" rx="${r * 0.28}" fill="${col}"/>`; }
      o += `<path d="M${cx - 1.8 * r} ${h}V${cy + 1.9 * r}Q${cx - 1.8 * r} ${cy + 0.95 * r} ${cx - 0.8 * r} ${cy + 0.9 * r}H${cx + 0.8 * r}Q${cx + 1.8 * r} ${cy + 0.95 * r} ${cx + 1.8 * r} ${cy + 1.9 * r}V${h}Z" fill="${col}"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${col}"/>`;
    }
    return o;
  };
  s += row(h * 0.8, h * 0.042, back, 1, true) + row(h * 0.915, h * 0.058, dark, 40, false);
  return s;
}
// a sleeve, a forearm and the back of a hand with the wristband on: drawn on a 384 by 508 sheet, scaled to the slot
export function wristArt(w, h, q, theme) {
  const k = Math.min(w / 384, h / 508), skin = mix(q.stage, q.band, 0.5), shade = mix(q.stage, q.band, 0.34), sleeve = mix(q.stage, q.night, 0.5), cuff = mix(q.stage, q.stock, 0.14);
  const perf = Array.from({ length: 5 }, (_, i) => `<circle cx="264" cy="${292 + i * 8}" r="2" fill="${q.stock}"/>`).join('');
  return `<g transform="translate(${(w - 384 * k) / 2} ${(h - 508 * k) / 2}) scale(${k})">
<polygon points="96,0 288,0 282,170 102,170" fill="${sleeve}"/><rect x="98" y="164" width="188" height="18" fill="${cuff}"/>
<path d="M108 182H276C270 240 262 280 256 306H128C122 280 114 240 108 182Z" fill="${skin}"/>
<path d="M128 306H256C258 330 286 346 286 396L288 508H96L98 396C98 346 126 330 128 306Z" fill="${skin}"/>
<rect x="76" y="352" width="48" height="104" rx="24" fill="${skin}" transform="rotate(-32 100 404)"/>
<rect x="147" y="440" width="3" height="68" fill="${shade}"/><rect x="191" y="440" width="3" height="68" fill="${shade}"/><rect x="235" y="440" width="3" height="68" fill="${shade}"/>
<rect x="122" y="322" width="140" height="8" fill="${q.night}" opacity="0.25"/>
<rect x="264" y="284" width="36" height="44" fill="${q.red}"/>${perf}
<rect x="120" y="278" width="144" height="44" fill="${q.band}"/>
<text x="192" y="305" text-anchor="middle" font-family="${esc(theme.fonts.display)}" font-weight="800" font-size="12" fill="${q.night}">IN AND OUT</text>
</g>`;
}

export function slot(P, o) {
  const uri = imageUri(o.key);
  if (uri) return rect(P, { x: o.x, y: o.y, w: o.w, h: o.h, cls: 'fig', html: `<img src="${uri}" alt="" style="display:block;width:100%;height:100%;object-fit:cover"><div style="position:absolute;inset:0;box-shadow:inset 0 0 0 1px rgba(255,255,255,0.1)"></div>` });
  const q = pal(P.theme), bg = o.bg || q.stage, K = tones(bg, q.night, q.stock), m = 24, L = 20;
  if (o.draw) {
    let d = rect(P, { x: o.x, y: o.y, w: o.w, h: o.h, bg, bd: K.hair, cls: 'fig', st: 'overflow:hidden', html: `<svg width="${o.w}" height="${o.h}" viewBox="0 0 ${o.w} ${o.h}" style="position:absolute;left:0;top:0">${o.draw(o.w, o.h, q, P.theme)}</svg>` });
    if (o.cap !== 'none') d += t(P, { f: 'm', x: o.x + m + 12, y: o.cap === 'tl' ? o.y + m + 12 : o.y + o.h - m - 28, size: 12, c: K.quiet, h: [o.label, 'ILLUSTRATIVE'].filter(Boolean).join('. ') });
    return d;
  }
  const mk = (cx, cy, dx, dy) => `<path d="M${cx} ${cy + dy * L}V${cy}H${cx + dx * L}" fill="none" stroke="${K.quiet}" stroke-width="1"/>`;
  const marks = `<svg width="${o.w}" height="${o.h}" viewBox="0 0 ${o.w} ${o.h}" style="position:absolute;left:0;top:0">${mk(m, m, 1, 1)}${mk(o.w - m, m, -1, 1)}${mk(m, o.h - m, 1, -1)}${mk(o.w - m, o.h - m, -1, -1)}</svg>`;
  let s = rect(P, { x: o.x, y: o.y, w: o.w, h: o.h, bg, bd: K.hair, cls: 'fig', html: marks });
  const cap = [o.label, 'ILLUSTRATIVE'].filter(Boolean).join('. ');
  if (o.cap !== 'none') s += t(P, { f: 'm', x: o.x + m + 12, y: o.cap === 'tl' ? o.y + m + 12 : o.y + o.h - m - 28, size: 12, c: K.quiet, h: cap });
  return s;
}

// Perforation: a row of 4 px holes, one every 8 px, centred on x (vertical) or on y (horizontal), len long.
export function perf(P, x, y, len, fill, vertical = true) {
  const n = Math.floor((len - 4) / 8) + 1;
  let c = '';
  for (let i = 0; i < n; i++) c += vertical ? `<circle cx="2" cy="${2 + 8 * i}" r="2" fill="${fill}"/>` : `<circle cx="${2 + 8 * i}" cy="2" r="2" fill="${fill}"/>`;
  const w = vertical ? 4 : len, h = vertical ? len : 4;
  return rect(P, { x: vertical ? x - 2 : x, y: vertical ? y : y - 2, w, h, html: `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${c}</svg>` });
}
export const notch = (P, cx, cy, fill) => rect(P, { x: cx - 8, y: cy - 8, w: 16, h: 16, bg: fill, r: 8 });
// the colour a hole is drawn in: the ground behind the ticket, or a hairline of the ticket when the two are alike
export const holeColour = (body, ground) => (contrast(body, ground) > 1.3 ? ground : mix(body, tones(body, C.night, C.stock).ink, 0.3));
// a dashed cut line
export const cut = (P, x, y, len, vertical = false, c = 'quiet') => rect(P, vertical ? { x, y, w: 0, h: len, st: `border-left:1px dashed ${P.T[c] || c};` } : { x, y, w: len, h: 0, st: `border-top:1px dashed ${P.T[c] || c};` });

// A ticket: a body and a stub behind a perforation, with a notch at each end of it. at: 'right' (stub on the right) or 'bottom'.
export function ticket(P, o) {
  const { x, y, w, h, body, stub, sw, at = 'right' } = o, ground = o.ground || P.ground;
  const hole = holeColour(body, ground);
  let s = rect(P, { x, y, w, h, bg: body, bd: edge(body, ground) ? 'hair' : null });
  if (at === 'right') {
    const px = x + w - sw;
    s += rect(P, { x: px, y, w: sw, h, bg: stub, bd: edge(stub, ground) ? 'hair' : null });
    s += perf(P, px, y + 12, h - 24, hole);
    s += notch(P, px, y, ground) + notch(P, px, y + h, ground);
  } else {
    const py = y + h - sw;
    s += rect(P, { x, y: py, w, h: sw, bg: stub, bd: edge(stub, ground) ? 'hair' : null });
    s += perf(P, x + 12, py, w - 24, hole, false);
    s += notch(P, x, py, ground) + notch(P, x + w, py, ground);
  }
  return s;
}

// Display text with the baseline given exactly (Anybody: ascent 0.795 em, descent 0.24 em, so the baseline sits 0.2775 em under the line's middle)
export const dsp = (P, o) => t(P, { f: 'd', asc: 0.2775, line: o.line ?? Math.round(o.size * 0.92), ...o });
// Centred on x = cx. A wide w keeps long poster lines on one line; the page clips what crosses its edge.
export const cen = (P, o) => { const w = o.w ?? 3000; return (o.f === 'd' || o.dsp ? dsp : t)(P, { ...o, x: o.cx - w / 2, w, ta: 'center', f: o.f || (o.dsp ? 'd' : undefined) }); };
// big display type: the .seam class (index.js css) closes the hairline Anybody draws where its contours overlap
export const poster = (P, o) => dsp(P, { ...o, cls: 'seam' });
export const bleed = (h) => `<span data-bleed>${h}</span>`;

// ---- Doorlist's head and foot (PLAN 4): title in Anybody 12 capitals at column 0, set number and set time at the right; the foot is a perforation row,
//      then the brand, the section and the stub number.
export const setTime = (folio) => hhmm(1200 + (folio - 1) * 5);
export function dlHead(P) {
  const { g, ctx, T } = P;
  let s = hr(P, g.margin, g.headY, g.inner);
  s += t(P, { f: 'd', x: g.margin, base: g.headBase, size: 12, line: 16, asc: 0.2775, c: 'ink', h: String(P.theme.titles?.[ctx.id] ?? ctx.title).toUpperCase(), cls: 'head-title' });
  const tag = ctx.secNo ? `SET ${ctx.secNo.split('.')[0]}, NO. ${ctx.secNo.split('.')[1]}` : 'ENCORE';
  s += t(P, { f: 'm', right: g.right, base: g.headBase, size: 12, c: 'quiet', h: `${tag}   ${setTime(ctx.folio)}`, cls: 'head-no' });
  return s;
}
export function dlFoot(P, o = {}) {
  const { g, ctx, theme, T } = P, mid = ctx.free ? 'Made with UI L4B' : ctx.secName;
  let s = '';
  if (o.line !== false) s += o.perf ? perf(P, g.margin, g.footY, g.inner, T.quiet, false) : hr(P, g.margin, g.footY, g.inner);
  s += t(P, { x: g.margin, base: g.footBase, size: 12, c: 'quiet', h: `${theme.brand.name} Visual guidelines` });
  s += t(P, { x: g.footMidX, base: g.footBase, size: 12, c: 'quiet', h: mid });
  s += t(P, { f: 'm', right: g.right, base: g.footBase, size: 12, c: 'quiet', h: `No. ${pad4(ctx.folio)}`, cls: 'folio' });
  return s;
}
export function dlFrame(P, body, o = {}) {
  const { g } = P;
  const inner = (o.head === false ? '' : dlHead(P)) + body + (o.foot === false ? '' : dlFoot(P, { line: o.footLine ?? o.head !== false, perf: o.perf }));
  return `<section class="pg" data-dl="1"${o.ladder ? ' data-ladder="1"' : ''} data-id="${P.ctx.id}" style="width:${g.w}px;height:${g.h}px;background:${P.ground};color:${P.T.ink}">${inner}</section>`;
}

// A library page with Doorlist's head and foot swapped in. Pages already built here (data-dl) pass through. Throws if the library's head or foot shape changes.
export const wrapLib = (fn) => (theme, size, ctx) => {
  const html = fn(theme, size, ctx);
  if (html.includes('data-dl="1"')) return html;
  const ground = /^<section[^>]*background:(#[0-9A-Fa-f]{6})/.exec(html)?.[1];
  const P = kit(theme, size, ctx, ground);
  const h = /^(<section[^>]*>)<div class="a hl"[^>]*><\/div><div class="t head-no"[^>]*>[^<]*<\/div><div class="t head-title"[^>]*>[^<]*<\/div>/;
  const f = /(<div class="a hl"[^>]*><\/div>)?<div class="t"[^>]*>[^<]*<\/div><div class="t"[^>]*>[^<]*<\/div><div class="t folio"[^>]*>[^<]*<\/div><\/section>$/;
  if (!h.test(html) || !f.test(html)) throw new Error(`Doorlist: cannot swap head and foot on ${ctx.id}`);
  const footLine = !!f.exec(html)[1];
  return html.replace(h, '$1').replace(f, () => dlFoot(P, { line: footLine }) + '</section>').replace(/^<section /, '<section data-dl="1" ').replace(/^(<section[^>]*>)/, (m) => m + dlHead(P));
};

// ---- the door-list tick: the kit's one hand mark, drawn as two marker passes (a heavy stroke, a lighter re-trace) so it reads as pen, not as a glyph.
// It is the only bullet style, the chapter underline on dividers (tickRule) and the sold-out mark. One accent colour: Door red, or the page ink where red would not show.
const TICK_W = 44, TICK_H = 38;
const TICK_PATHS = (sw) => `<path d="M3 20.5C6 22 10 27 13.5 33.5C18 25 28 12 41 3.5" stroke-width="${4.4 * sw}"/><path d="M12 31.2C17 25.4 27 15.4 40 6.4" stroke-width="${2.2 * sw}"/><path d="M3.6 19.4C5 19.7 6.4 20.9 7.8 22.4" stroke-width="${2.4 * sw}"/>`;
export const tickSvg = (w, c) => `<svg width="${w}" height="${Math.round(w * TICK_H / TICK_W)}" viewBox="0 0 ${TICK_W} ${TICK_H}" fill="none" stroke="${c}" stroke-linecap="round" stroke-linejoin="round">${TICK_PATHS(1)}</svg>`;
export const tick = (P, x, y, w, c) => rect(P, { x, y, w, h: Math.round(w * TICK_H / TICK_W), html: tickSvg(w, c) });
// the chapter underline: a hand-ruled line that ends in the tick, w wide in all
export function tickRule(P, x, y, w, c, s = 1) {
  const e = w / s - TICK_W - 2;
  const line = `<path d="M2 30C${e * 0.22} 28.6 ${e * 0.4} 31.4 ${e * 0.6} 29.6S${e * 0.86} 30.6 ${e} 29" stroke-width="3.6"/><path d="M${e * 0.1} 31.8C${e * 0.4} 30.4 ${e * 0.7} 32 ${e * 0.95} 30.4" stroke-width="1.6"/>`;
  return rect(P, { x, y, w, h: Math.round(TICK_H * s), html: `<svg width="${w}" height="${Math.round(TICK_H * s)}" viewBox="0 0 ${w / s} ${TICK_H}" fill="none" stroke="${c}" stroke-linecap="round" stroke-linejoin="round">${line}<g transform="translate(${e + 2} 0)">${TICK_PATHS(1)}</g></svg>` });
}
// Door red unless it would not show on the ground (the red divider), then the ground's own ink
export const tickInk = (theme, ground) => { const q = pal(theme); return contrast(q.red, ground) >= 2.5 ? q.red : tones(ground, q.night, q.stock).ink; };
