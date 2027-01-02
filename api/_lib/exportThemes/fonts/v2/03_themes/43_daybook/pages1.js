// Daybook, batch 1 (CP3 fix round): cover, palette, tone-scale, statusPage. Each page branches on theme.source: a customer's book prints its own name, colours and mark,
// and neutral slots in place of Marlow Studio's sample. Geometry: tag at y footY - 48; live area ends 24 px above it.
// Type on every page: 48 (headline), 24, 16, 13 at most. Mono only on a literal value (time, hex, ratio, size); every word beside it is Instrument Sans.
import { stampOn, t, frame, page, C, TAG_W, sv, demo, hair, ratio, verdictWord, rect, esc, mix, contrast, textOn, stampOf, tagH, PARTS, num, lab, inkOn, firstColour, secondColour, accents } from './tokens.js';
import { rgbText, cmykText } from '../../08_v2_book/lib/tones.js';
import { normalise, infoColourFrom } from '../../08_v2_book/lib/brand/palette.js';
import { asSupplied, fillText, markArt, pieces, supplied } from '../../08_v2_book/lib/brand/shape.js';
import { faceFor, measure, widestWord, wrap } from '../../08_v2_book/lib/brand/fit.js';
import { pages as pageList } from '../../08_v2_book/lib/pagelist.js';

const NEUTRAL_PARTS = ['Open', 'Set up', 'Make', 'Hand over', 'Tell', 'Close'];
const TITLES = { palette: 'Six colours, Flare is the stamp', 'tone-scale': 'Rust, in five steps', statusPage: 'Open, busy, closed' };
const NEUTRAL_TITLES = { palette: 'The brand colours', 'tone-scale': 'Five steps of one colour', statusPage: 'Open, busy, closed' };
const head = (P, th, id) => t(P, { id: 'text', f: 'd', x: P.g.margin, y: 56, w: P.g.inner, size: 48, line: 52, c: C.iron, h: th.source ? NEUTRAL_TITLES[id] : TITLES[id] });
const vw = (r) => (r < 1.01 ? 'n/a' : verdictWord(r));
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// a ratio line: the colour name in words, the figure alone in mono
const rl = (P, o, name, r) => lab(P, { fixed: true, ...o, html: `${esc(name)} ${num(P, r.toFixed(2))}` });

// Band sizes by share with a floor: a band under the floor is held at it and the rest share what is left.
function sizes(shares, total, floor) {
  const fixed = new Set();
  for (;;) {
    const rest = total - fixed.size * floor, sum = shares.reduce((a, s, i) => (fixed.has(i) ? a : a + s), 0);
    let changed = false;
    shares.forEach((s, i) => { if (!fixed.has(i) && (s / sum) * rest < floor) { fixed.add(i); changed = true; } });
    if (!changed) {
      const out = shares.map((s, i) => (fixed.has(i) ? floor : Math.round((s / sum) * rest)));
      out[out.indexOf(Math.max(...out))] += total - out.reduce((a, b) => a + b, 0);
      return { out, fixed };
    }
  }
}

// ---- icons: 24 grid, 1.5 stroke, currentColor-free (a colour is passed). One set for status.
export const ICONS = {
  gluten: '<path d="M12 21V8"/><path d="M12 10C9 10 8 7.5 8 6c3 0 4 2 4 4Z"/><path d="M12 10c3 0 4-2.5 4-4-3 0-4 2-4 4Z"/><path d="M12 15c-3 0-4-2.5-4-4 3 0 4 2 4 4Z"/><path d="M12 15c3 0 4-2.5 4-4-3 0-4 2-4 4Z"/><path d="M12 6c-1.2-1-1.2-2.4 0-3.5 1.2 1.1 1.2 2.5 0 3.5Z"/>',
  egg: '<path d="M12 3C16.5 3 19 9 19 13.5a7 7 0 0 1-14 0C5 9 7.5 3 12 3Z"/>',
  milk: '<path d="M8 3h8l1.5 4v13a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V7Z"/><path d="M6.5 7h11"/><path d="M7 13h10"/>',
  sesame: '<path d="M12 3.5c4 4 5.5 10 0 17-5.5-7-4-13 0-17Z"/><path d="M12 8v8"/>',
  nuts: '<path d="M4.5 10a7.5 5 0 0 1 15 0Z"/><path d="M6.5 10c0 6 5.5 10.5 5.5 10.5S17.5 16 17.5 10"/><path d="M12 5.2V3"/>',
  peanut: '<path d="M8 6.5c2 0 3 1.2 4 1.2s2-1.2 4-1.2a4.7 4.7 0 0 1 0 9.4c-2 0-3-1.2-4-1.2s-2 1.2-4 1.2a4.7 4.7 0 0 1 0-9.4Z" transform="rotate(-45 12 12)"/>',
  soy: '<path d="M5 19C4 10 10 4 19 5c1 9-5 15-14 14Z"/><circle cx="9.5" cy="14.5" r="1.1"/><circle cx="12.5" cy="11.5" r="1.1"/><circle cx="15.5" cy="8.5" r="1.1"/>',
  fish: '<path d="M2.5 12C6 6.5 13 6.5 17 12c-4 5.5-11 5.5-14.5 0Z"/><path d="M17 12l4.5-4v8Z"/><circle cx="7.5" cy="11" r=".9"/>',
  fresh: '<circle cx="12" cy="12" r="9"/><path d="M7.5 12.5l3 3 6-6.5"/>',
  low: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18Z"/>',
  sold: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
};
export const ico = (name, px, colour, sw = 1.5) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="${colour}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
// the drawn glyph's left edge inside its 24 grid (measured, stroke included), so a row can left-align the ink to its label
const INK_L = { gluten: 7.25, egg: 4.25, milk: 5.75, sesame: 7.7, nuts: 3.75, peanut: 1.2, soy: 4.1, fish: 1.75 };
export const PRODUCT_ICONS = [];   // the status page draws no product icons: the kit fits any business, so there is no trade-specific set

// ================================================================== cover
// The poster tag: the page's tag as an object. Flat fills, no blur. Lit from the left, so the left face is light and the slot's top wall is dark.
// Words in Instrument Sans 600 caps, the time alone in mono; the stamp ends at least 96 px short of the page edge.
function tagObject(P, { x, y, s, fs, d, lines }) {
  const W0 = TAG_W * s, H0 = tagH(lines) * s, [front, ink] = stampOn(P.ground);
  const sx0 = d + 14 * s, sx1 = d + 30 * s, sy0 = (H0 / s / 2 - 8) * s, sy1 = (H0 / s / 2 + 8) * s, F = d;
  const poly = (pts, fill) => `<path d="M${pts.map((p) => p.join(' ')).join('L')}Z" fill="${fill}"/>`;
  const sans = `font-family:${P.theme.fonts.body};font-size:${fs}px;font-weight:600;letter-spacing:.03em;`, mono = `font-family:${P.theme.fonts.mono};font-size:${fs}px;font-weight:400;`;
  const tx = F + 36 * s, tcol = tx + 0.74 * fs * 11 + 0.5 * fs + 0.6 * fs * 5;
  const txt = (l, cy) => {
    const m = l.match(/^(.*?)\s*(\d{2}:\d{2})$/), wd = m ? m[1] : l, tm = m ? m[2] : '';
    return `<text x="${tx}" y="${cy + fs * 0.35}" fill="${ink}" style="${sans}">${esc(wd)}</text>` + (tm ? `<text x="${tcol}" y="${cy + fs * 0.35}" text-anchor="end" fill="${ink}" style="${mono}">${esc(tm)}</text>` : '');
  };
  const svg = `<svg width="${W0 + d}" height="${H0 + d}" viewBox="0 0 ${W0 + d} ${H0 + d}">`
    + `<path fill-rule="evenodd" fill="${front}" d="M${F} 0H${F + W0}V${H0}H${F}Z M${sx0} ${sy0}H${sx1}V${sy1}H${sx0}Z"/>`
    + poly([[F, 0], [F, H0], [0, H0 + d], [0, d]], mix(front, C.chalk, 0.2))
    + poly([[F, H0], [F + W0, H0], [W0, H0 + d], [0, H0 + d]], mix(front, C.iron, 0.5))
    + `<rect x="${sx0}" y="${sy0 + d}" width="${sx1 - sx0 - d}" height="${sy1 - sy0 - d}" fill="${P.ground}"/>`
    + poly([[sx0, sy0], [sx1, sy0], [sx1 - d, sy0 + d], [sx0, sy0 + d]], mix(front, C.iron, 0.45))
    + poly([[sx1, sy0], [sx1, sy1], [sx1 - d, sy1], [sx1 - d, sy0 + d]], mix(front, C.chalk, 0.12))
    + txt(lines[0], 16 * s) + (lines[1] ? txt(lines[1], 32 * s) : '') + '</svg>';
  return demo('3d', rect(P, { id: 'box', x: x - d, y, w: W0 + d, h: H0 + d, html: svg }));
}

// a customer's cover carries their own mark, very large, on their first colour: the fullest piece of it standing whole, a line of letters repeated down the panel,
// and on A4, where the panel is a low band, a row of it
function coverArt(P, g, th, b) {
  if (b.h < 72) return '';
  const first = firstColour(th), art = markArt(th), set = pieces(th), hexes = [secondColour(th), ...(th.colours || []).map((c) => c.hex)].filter((h) => h.toUpperCase() !== first.toUpperCase());
  const fg = hexes.find((h) => contrast(h, first) >= 2.6) ?? textOn(first, C.iron, C.chalk), svg = (inner) => `<svg width="${b.w}" height="${b.h}" viewBox="0 0 ${b.w} ${b.h}" style="display:block">${inner}</svg>`;
  const word = !!set?.word, q = set ? (word ? set.whole : set.lead) : art, B = q.bbox; let html;
  if (asSupplied(th, first)) html = supplied(th, b.w, b.h, fg, first, 'cva');
  else if (b.w > b.h) {
    const k = Math.min((b.h * 0.62) / B.h, (b.w * 0.84) / B.w), h = B.h * k, w = B.w * k, near = Math.max(1, Math.round(b.w / (w + h * 0.5))), n = near > 1 && b.w / near < w + h * 0.25 ? near - 1 : near, step = b.w / n;   // never so many that they touch
    html = set ? svg(`<path fill="${fg}" d="${Array.from({ length: n }, (_, i) => q.path(k, (i + 0.5) * step - w / 2, (b.h - h) / 2)).join('')}"/>`) : art.draw({ x: B.x + B.w / 2 - b.w / 2 / k, y: B.y + B.h / 2 - b.h / 2 / k, w: b.w / k, h: b.h / k }, b.w, b.h, fg, first, 'cva', 2.4);
  } else {
    // a wide logo is never turned: it stands upright and repeats down the panel
    const many = word || B.w > B.h * 1.7, k = Math.min((b.w * 0.76) / B.w, (b.h * 0.84) / B.h), w = B.w * k, h = B.h * k, n = many ? Math.max(1, Math.round(b.h / (h * 1.7))) : 1, step = b.h / n;
    html = set ? svg(`<path fill="${fg}" d="${Array.from({ length: n }, (_, i) => q.path(k, (b.w - w) / 2, (i + 0.5) * step - h / 2, 6)).join('')}"/>`) : art.draw({ x: B.x + B.w / 2 - b.w / 2 / k, y: B.y + B.h / 2 - b.h / 2 / k, w: b.w / k, h: b.h / k }, b.w, b.h, fg, first, 'cva', 2.4);
  }
  return rect(P, { id: 'mark-large', kind: 'logo', x: b.x, y: b.y, w: b.w, h: b.h, bg: first, st: 'overflow:hidden;line-height:0;', html: `<div data-nocheck>${html}</div>` });
}
export const cover = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, name = th.brand.name;
  const long = br && name.length > 12, art0 = br && !a4 ? 416 : 0, iw = g.inner - art0;   // a customer's wide cover gives its right side to their own mark
  // FX2a: a long customer name on A4 is a hero: the largest of the page's own sizes (56, 48) that sets it in two lines, measured in its own face; Marlow Studio's wordmark runs the measure on one line (76: 694 of 714 px)
  const heroSize = (br && a4 && long) ? [56, 48, 32].find((sz) => wrap(name, faceFor(th, 'display'), sz, g.inner, th.type.track(sz)).length <= 2) : 0;
  const fit = heroSize ? { size: heroSize, lines: wrap(name, faceFor(th, 'display'), heroSize, g.inner, th.type.track(heroSize)) } : null;
  const size = fit ? fit.size : a4 ? (long ? 32 : br ? 56 : 76) : long ? 48 : 96, line = long ? Math.round(size * 1.08 / 4) * 4 : size;
  const lines = fit ? fit.lines.length : wrap(name, faceFor(th, 'display'), size, iw, th.type.track(size)).length;
  if (br && !a4) {   // the mark at the top, the name as large as its column holds, and the book's six parts along the foot
    const foot = 566, N = fillText(th, name, iw - 8, 250, { max: 176 }), nTop = foot - 92 - N.rows.length * N.line;
    let s = rect(P, { id: 'mark', x: m, y: 56, w: 72, h: 72, html: `<div data-nocheck>${th.hooks.mark(72, C.iron, C.iron, 'cv').replace('<svg ', '<svg data-role="mark" ')}</div>` });
    s += t(P, { id: 'all.name', f: 'd', x: m, y: nTop, w: iw, size: N.size, line: N.line, c: C.iron, h: name });
    s += t(P, { id: 'text', x: m, y: foot - 76, w: iw, size: 24, line: 32, c: C.iron6, h: th.brand.version ? `Visual guidelines, ${th.brand.version}` : 'Visual guidelines' });
    s += rect(P, { x: m, y: foot, w: iw, h: 1, bg: C.iron, cls: 'hl' });
    PARTS.forEach(([,], i) => {
      const x = m + Math.round((i * iw) / 6), cw = Math.round(iw / 6) - 8;
      s += rect(P, { x, y: foot - 8, w: 1, h: 8, bg: C.iron, cls: 'hl' }) + t(P, { id: 'text-b', x, y: foot + 14, w: cw, size: 20, line: 28, wt: 600, c: C.iron, h: NEUTRAL_PARTS[i] }) + t(P, { id: 'part', x, y: foot + 42, size: 20, line: 28, c: C.iron6, h: `Part ${i + 1}` });
    });
    s += coverArt(P, g, th, { x: g.w - art0, y: 0, w: art0, h: g.h });
    if (!ctx.free && !ctx.single) s += lab(P, { fixed: true, f: 'm', right: g.w - art0 - m, y: 20, wt: 400, cls: 'folio', h: `${String(ctx.folio).padStart(2, '0')} / ${ctx.total}` });
    return frame(P, s, { head: false, tag: false, folio: ctx.free ? 'left' : false, foot: (name + ' Visual guidelines').length * 6.8 <= iw - 60 ? `${name} Visual guidelines` : 'Visual guidelines' });
  }
  // a customer's book opens on its own mark (the logo hook: the brand's symbol, or the monogram); Marlow Studio's mark is the tag object itself
  const mk = a4 ? 64 : 72, my = 56, ny = br ? my + mk + 24 : 56, vy = ny + lines * line + 16;
  let s = br ? rect(P, { id: 'mark', x: m, y: my, w: mk, h: mk, html: `<div data-nocheck>${th.hooks.mark(mk, C.iron, C.iron, 'cv').replace('<svg ', '<svg data-role="mark" ')}</div>` }) : '';
  s += t(P, { id: 'all.name', f: 'd', x: m, y: ny, w: iw, size, line, c: C.iron, h: name });
  s += t(P, { id: 'text', x: m, y: vy, w: iw, size: 24, line: 32, c: C.iron6, h: th.brand.version ? `Visual guidelines, ${th.brand.version}` : 'Visual guidelines' });
  // the day, in six parts: the contents of the book is the working day. Times are the only mono.
  // A4: Marlow Studio's first rule sits 72 px under the subtitle (rule at sy - 16); a long customer name keeps 72 under its subtitle too
  const sy = a4 ? (fit || !br ? vy + 32 + 72 + 16 : Math.max(300, vy + 72)) : Math.max(296, vy + 56);
  if (!a4) {
    s += rect(P, { x: m, y: sy, w: iw, h: 1, bg: C.iron, cls: 'hl' });
    PARTS.forEach(([nm, at], i) => {
      const x = m + Math.round((i * iw) / 6), cw = Math.round(iw / 6) - (br ? 8 : 16);
      s += rect(P, { x, y: sy - 8, w: 1, h: 8, bg: C.iron, cls: 'hl' });
      s += t(P, { id: 'text-b', x, y: sy + 16, w: cw, size: br ? 20 : 24, line: 32, wt: 600, c: C.iron, h: br ? NEUTRAL_PARTS[i] : nm });
      s += br ? t(P, { id: 'part', x, y: sy + 48, size: 20, line: 32, c: C.iron6, h: `Part ${i + 1}` }) : t(P, { id: 'text-c', f: 'm', x, y: sy + 56, size: 24, line: 32, c: C.iron6, h: at });
    });
  } else {
    // FX2a: each row carries its span on a 24-hour axis (x0 to g.right), the clock idea of the 16:9 cover: Open in Straw, the rest Iron at 30%. The axis labels sit above the first rule.
    const pitch = fit ? 88 : br ? 96 : 104, ax0 = 330, ax1 = g.right, hr = (ax1 - ax0) / 24, hx = (h) => Math.round(ax0 + h * hr);
    if (!br) {
      [0, 6, 12, 18, 24].forEach((h) => {
        const lx = h === 0 ? ax0 : h === 24 ? ax1 - 40 : hx(h) - 20;
        s += t(P, { fixed: true, f: 'm', x: lx, y: sy - 16 - 26, w: 40, size: 13, line: 17, c: C.iron6, ta: h === 0 ? 'left' : h === 24 ? 'right' : 'center', h: `${String(h).padStart(2, '0')}:00` });
        s += rect(P, { x: Math.min(hx(h), ax1 - 1), y: sy - 16, w: 1, h: PARTS.length * pitch, bg: C.fog4, cls: 'hl' });
      });
    }
    PARTS.forEach(([nm, at, to], i) => {
      const y = sy + i * pitch;
      s += rect(P, { x: m, y: y - 16, w: g.inner, h: 1, bg: C.iron, cls: 'hl' });
      s += t(P, { id: 'text-d', x: m + 128, y: y - 4, size: 24, line: 32, wt: 600, c: C.iron, h: br ? NEUTRAL_PARTS[i] : nm });
      s += br ? t(P, { id: 'part-b', x: m, y: y - 4, size: 24, line: 32, c: C.iron6, h: `Part ${i + 1}` }) : t(P, { id: 'text-e', f: 'm', x: m, y: y - 4, size: 24, line: 32, c: C.iron6, h: at });
      if (br) {   // DU1: the part's real page range, right-aligned, tabular, in the body face
        const pl = pageList(th), list = ctx.free ? pl.FREE : pl.PRO, at2 = (pl.SECTIONS[i]?.ids || []).filter((id) => list.includes(id)).map((id) => list.indexOf(id) + 1), pad2 = (n) => String(n).padStart(2, '0');
        if (at2.length) s += t(P, { fixed: true, right: g.right, y: y - 4, size: 24, line: 32, c: C.iron6, st: 'font-variant-numeric:tabular-nums;', h: at2.length > 1 ? `${pad2(Math.min(...at2))} to ${pad2(Math.max(...at2))}` : pad2(at2[0]) });
      }
      if (!br) {
        const h0 = +at.slice(0, 2), h1 = +to.slice(0, 2), col = nm === 'Open' ? C.straw : mix(C.fog, C.iron, 0.3), seg = (a, b) => rect(P, { x: hx(a), y: y + 9, w: hx(b) - hx(a), h: 6, bg: col });
        s += h1 > h0 ? seg(h0, h1) : seg(h0, 24) + seg(0, h1);   // Mix runs through midnight: 22:00 to 24:00 and 00:00 to 02:00
      }
    });
    if (!br) s += rect(P, { x: m, y: sy - 16 + PARTS.length * pitch, w: g.inner, h: 1, bg: C.iron, cls: 'hl' });
  }
  // the object: bleeds off the right and the bottom edges, captioned so the 3D output reads as a tool's
  // FX2a: the tag is lifted (A4 32 px, 16:9 20 px) so BEST BEFORE has room under it; the builder caption "Tag, 3D" is gone
  const sc = a4 ? 3.9 : 6, fs = a4 ? 24 : 48, d = a4 ? 16 : 24, bx = a4 ? 64 : 80, by = a4 ? 4 : 28;
  const ox = g.w - TAG_W * sc + bx, oy = g.h - tagH(stampOf(th, 1)) * sc + by;
  s += br ? coverArt(P, g, th, a4 ? { x: 0, y: sy - 16 + PARTS.length * 96, w: g.w, h: 1040 - (sy - 16 + PARTS.length * 96) } : { x: g.w - art0, y: 0, w: art0, h: g.h }) : tagObject(P, { x: ox, y: oy, s: sc, fs, d, lines: stampOf(th, 1) });
  // 16:9: the folio shares the "Made with" baseline; A4: the tag bleed starts at x 218, so the folio stays top right
  // (the Pro foot line is long, so the Pro cover keeps it top right too)
  const inFoot = !a4 && ctx.free;
  if (!inFoot && !ctx.single) s += lab(P, { fixed: true, f: 'm', right: art0 ? g.w - art0 - m : g.right, y: 20, wt: 400, cls: 'folio', h: `${String(ctx.folio).padStart(2, '0')} / ${ctx.total}` });
  // A4 cover: the 3D tag starts at x 218, so the Pro foot is the name alone (the full line ended 6 px short of the bevel)
  // FX1a2: a long name must not run into the 3D tag: the foot keeps 32 px clear of its bevel, and says Visual guidelines alone if the name would not fit (the headline above carries the whole name)
  const room = ox - d - 32 - m, fits = (str) => str.length * 6.8 <= room;
  let foot = a4 ? name : `${name} Visual guidelines`;
  if (!fits(foot)) foot = fits(name) ? name : 'Visual guidelines';
  return frame(P, s, { head: false, tag: false, folio: inFoot ? 'left' : false, foot });
});

// ================================================================== palette
// A customer's colours as large swatches in rows, the main ones largest, each with its codes for screen and print listed on it.
function swatches(P, g, th, list) {
  const m = g.margin, n = list.length, y0 = 128, H = 604 - y0, face = faceFor(th, 'body', 600), mono = faceFor(th, 'mono', 400);
  const split = n <= 3 ? [n] : n === 4 ? [2, 2] : n === 5 ? [2, 3] : n <= 7 ? [n - 4, 4].map((v, i) => (n === 6 ? 3 : i ? 4 : 3)) : n === 8 ? [4, 4] : [Math.ceil(n / 3), Math.ceil((n - Math.ceil(n / 3)) / 2), Math.floor((n - Math.ceil(n / 3)) / 2)];
  const part = split.length === 1 ? [1] : split.length === 2 ? [0.56, 0.44] : [0.36, 0.32, 0.32]; let s = head(P, th, 'palette', false), y = y0, at = 0;
  split.forEach((cols, r) => {
    const h = r === split.length - 1 ? y0 + H - y : Math.round(H * part[r]);
    for (let i = 0; i < cols; i++, at++) {
      const c = list[at], hex = c.hex.toUpperCase(), x = m + Math.round((i * g.inner) / cols), w = m + Math.round(((i + 1) * g.inner) / cols) - x, ink = textOn(hex, C.iron, C.chalk), pad = 20, iw = w - 2 * pad;
      const top = r ? [24, 22, 20, 18, 16, 14] : [36, 32, 28, 24, 20, 18, 16], ns = top.find((z) => measure(c.name, face, z) <= iw - 54) ?? 14, codes = [hex, `RGB ${rgbText(hex)}`, `CMYK ${cmykText(hex)}`].slice(0, h >= 170 ? 3 : 2), cz = [18, 17, 16, 15, 14, 13, 12].find((z) => codes.every((q) => measure(q, mono, z) <= iw)) ?? 12, cl = cz + 7;
      const rz = 16, room = h - 32 - ns * 1.25 - 6 - codes.length * cl - 8, role = list.slice(0, list.indexOf(c)).some((q) => q.role === c.role) ? '' : String(c.role || ''), rl2 = role ? wrap(role, faceFor(th, 'body', 400), rz, Math.min(iw, 330)).length : 0;
      let b = rect(P, { x, y, w, h, bg: hex });
      b += t(P, { id: 'text-d', x: x + pad, y: y + 16, w: iw - 50, size: ns, line: Math.round(ns * 1.25), wt: 600, c: ink, st: 'white-space:nowrap;', h: c.name }) + t(P, { id: 'text-c', x: x + w - pad - 60, w: 60, ta: 'right', y: y + 16 + Math.round((ns * 1.25 - 24) / 2), size: 18, line: 24, c: ink, h: `${Math.round(c.share)}%`, st: 'font-variant-numeric:tabular-nums;' });
      if (role && rl2 * 22 <= room) b += t(P, { id: 'label-b', x: x + pad, y: y + 16 + Math.round(ns * 1.25) + 4, w: Math.min(iw, 330), size: rz, line: 22, c: ink, h: role });
      b += t(P, { fixed: true, f: 'm', x: x + pad, y: y + h - 14 - codes.length * cl, size: cz, line: cl, c: ink, html: codes.join('<br>') });
      s += same(hex, C.flare) ? demo('swatch', b) : b;
    }
    y += h;
  });
  s += rect(P, { x: m, y: y0, w: g.inner, h: H, bd: C.iron });
  s += lab(P, { id: 'band-size-follows', size: 16, line: 21, x: m, y: 616, w: 760, h: 'The figure on each colour is its share of use.' });
  return frame(P, s);
}
export const palette = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, list = br ? normalise(th.colours).all.slice().sort((a, b) => b.share - a.share) : th.colours;
  const y0 = a4 ? 176 : 144, y1 = a4 ? 1000 : 600, total = a4 ? y1 - y0 : g.inner, floor = Math.min(a4 ? 80 : br && list.length < 7 ? 132 : 96, Math.floor(total / (list.length + 2))), big = br && !a4;   // more colours, lower floor: the largest band always keeps room for its own text
  const { out, fixed } = sizes(list.map((c) => c.share), total, floor);
  const nI = br ? 'Ink' : 'Iron', nL = br ? 'Light' : 'Chalk', face = faceFor(th, 'body', 600);
  // one plain line for a customer: which text reads best on the colour, and how well
  const reads = (d, l) => `${d >= l ? 'Dark' : 'Light'} text ${Math.max(d, l).toFixed(1)}:1`;
  // the names in the narrow bands share one size, the largest that keeps every word whole
  const words = (n) => n.replace(/-(?=\S)/g, '- '), narrow = a4 ? [] : list.map((c, i) => [words(c.name), out[i]]).filter(([, w]) => w < 150), nameW = (w) => w - (list.length > 8 && w < 100 ? 12 : w < 130 ? 16 : 22);
  const small = [18, 16, 15, 14, 13].find((z) => narrow.every(([n, w]) => measure(n, face, z) <= nameW(w))) ?? [18, 16, 15, 14, 13, 12, 11, 10].find((z) => narrow.every(([n, w]) => widestWord(n, face, z) <= nameW(w))) ?? 10, nameSize = (w) => (w < 150 ? small : 18);
  const lines0 = Math.max(1, ...narrow.map(([n, w]) => (measure(n, face, small) <= nameW(w) ? 1 : wrap(n, face, small, nameW(w)).length)));   // the names start on one line across the narrow bands
  if (big) return swatches(P, g, th, list);
  let s = head(P, th, 'palette', a4), at = a4 ? y0 : m;
  list.forEach((c, i) => {
    const hex = c.hex.toUpperCase(), ink = textOn(hex, C.iron, C.chalk), w = a4 ? g.inner : out[i], h = a4 ? out[i] : y1 - y0, x = a4 ? m : at, y = a4 ? at : y0;
    const nm = c.name, pad = a4 ? 16 : list.length > 8 && w < 100 ? 6 : w < 130 ? 10 : 16, rI = contrast(C.iron, hex), rL = contrast(C.chalk, hex), tok = br ? '' : `--${slug(nm)}`;
    let b = rect(P, { x, y, w, h, bg: hex });
    const share = `${Math.round(c.share)}%`;
    if (a4) {
      b += t(P, { id: 'text', x: x + pad, y: y + 12, size: 24, line: 32, c: ink, h: share, st: 'font-variant-numeric:tabular-nums;' });
      b += t(P, { id: 'text-b', x: x + 96, y: y + 12, size: [16, 15, 14, 13, 12, 11].find((z) => measure(nm, face, z) <= 192) ?? 11, line: 24, wt: 600, c: ink, h: nm }) + (tok ? lab(P, { fixed: true, x: x + 96, y: y + 38, c: ink, wt: 400, html: `${num(P, hex)}  ${num(P, tok)}` }) : lab(P, { fixed: true, f: 'm', x: x + 96, y: y + 38, c: ink, wt: 400, h: hex }));
      b += lab(P, { id: 'label', x: x + 296, y: y + 12, w: 200, c: ink, h: br ? c.role || '' : c.role });
      const rx = x + w - pad - 150;
      if (br) b += lab(P, { id: 'reads', x: rx - 30, y: y + 12, w: 180, c: ink, ta: 'right', h: reads(rI, rL) });
      else b += rl(P, { x: rx, y: y + 12, w: 150, c: ink, ta: 'right' }, nI, rI).replace('</div>', `  ${vw(rI)}</div>`);
      if (!br) b += rl(P, { x: rx, y: y + 38, w: 150, c: ink, ta: 'right' }, nL, rL).replace('</div>', `  ${vw(rL)}</div>`);
    } else {
      b += t(P, { id: 'text-c', x: x + pad, y: y + 16, size: 24, line: 32, c: ink, h: share, st: 'font-variant-numeric:tabular-nums;' });
      b += lab(P, { id: 'label-b', ...(big && w >= 120 ? { size: 16, line: 21 } : {}), x: x + pad, y: y + 56, w: w - 2 * pad, c: ink, h: br ? c.role || '' : c.role });
      const z16 = big && w >= 120 ? { size: 16, line: 20 } : {}, up = z16.size ? 1 : 0, fy = y1 - 16 - (br ? 92 + up * 6 : 146), ln = (yy, r, n) => rl(P, { ...z16, x: x + pad, y: yy, c: ink, wt: 400 }, n, r) + lab(P, { id: 'label-c', ...z16, x: x + pad, y: yy + 17 + up * 3, c: ink, h: vw(r) });
      // A thin band cannot hold its name on one line: the name wraps at the largest size that keeps every word whole, and rises off the hex below it.
      const inner = br && w < 150 ? nameW(w) : w - 2 * pad, parts = nm.replace(/-(?=\S)/g, '- '), top0 = br ? nameSize(w) : 16, fit16 = measure(nm, face, top0) <= inner, ns = fit16 || br ? top0 : [16, 14, 13, 12, 11, 10].find((z) => widestWord(parts, face, z) <= inner) ?? 10;
      const nl = fit16 ? 1 : wrap(parts, face, ns, inner).length, tall = br && w < 150 ? lines0 : nl, rise = tall > 1 ? tall * 18 - 22 : 0;
      b += t(P, { id: 'text-d', x: x + pad, y: fy - rise, w: inner, size: ns, line: fit16 && !(br && w < 150 && lines0 > 1) ? 24 : 18, wt: 600, c: ink, st: 'overflow-wrap:anywhere;', h: nm }) + lab(P, { fixed: true, f: 'm', ...z16, x: x + pad, y: fy + 25, c: ink, wt: 400, h: hex });
      if (tok) b += lab(P, { id: 'label-d', f: 'm', x: x + pad, y: fy + 44, c: ink, wt: 400, h: tok });
      const r0 = fy + (tok ? 72 : 52);
      if (br) b += lab(P, { id: 'reads', ...z16, x: x + pad, y: r0 + up * 4, w: inner, c: ink, h: reads(rI, rL) });
      else b += ln(r0 + up * 4, rI, nI) + ln(r0 + 40 + up * 10, rL, nL);
    }
    s += same(hex, C.flare) ? demo('swatch', b) : b;
    at += out[i];
  });
  s += rect(P, { x: m, y: y0, w: g.inner, h: y1 - y0, bd: C.iron });
  // A branded book can hold many bands at the floor (a 9-colour palette holds 8): past two, one counted sentence stands for them, and the
  // note stops short of the stamp so it never runs under it. The percentages above are already each band's true share.
  const held = br ? (fixed.size ? 'The smallest are drawn wider, so their words fit.' : '')
    : [...fixed].map((i) => `${list[i].name} is held at its ${floor} px floor; its true share is ${Math.round(list[i].share)}%.`).join(' ');
  s += lab(P, { id: 'band-size-follows', ...(big ? { size: 16, line: 21 } : {}), x: m, y: a4 ? 1008 : 612, w: a4 ? (br ? 530 : 570) : 960, h: `Band size follows share of use. ${held}`.trim() });
  return frame(P, s);
});

// ================================================================== tone-scale
// One object: the tone chart. Five columns step up in weight, each in the colour of its step. Right (or below): the Gradient ramp and the Tint and shade rows.
export const toneScale = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin;
  const steps = [['Lightest', C.straw100, 30], ['Light', C.straw200, 35], ['Mid', C.straw, 40], ['Deep', C.rust400, 45], ['Darkest', C.rust, 50]].map(([nm, hex, mins], i) => [nm, th.source?.tintScale?.five[i] || hex, mins]);
  const nI = br ? 'Ink' : 'Iron', nL = br ? 'Light' : 'Chalk';
  let s = head(P, th, 'tone-scale', a4);
  const sw = a4 ? g.inner / 5 : 140, sb = a4 ? 480 : 584, k = a4 ? 5 : 8, ny = a4 ? 176 : 144;
  s += lab(P, { id: 'label', x: m, y: ny, w: a4 ? g.inner : 600, h: br ? 'Five steps, light to dark.' : 'Five steps, light to dark. Taller is darker.' });
  steps.forEach(([nm, hex, mins], i) => {
    const x = m + Math.round(sw * i), w = Math.round(sw * (i + 1)) - Math.round(sw * i), h = mins * k, top = sb - h;
    const ink = textOn(hex, C.iron, C.chalk), n = ink === C.iron ? nI : nL, r = contrast(ink, hex), pad = 12, fy = sb - 12 - 100;
    s += rect(P, { x, y: top, w, h, bg: hex });
    s += br ? t(P, { id: 'step', x, y: top - 28, w, size: 16, wt: 600, c: C.iron, h: `Step ${i + 1}` }) : t(P, { id: 'step-b', x, y: top - 28, w, size: 16, wt: 600, c: C.iron, h: `Step ${i + 1}` });
    s += t(P, { id: 'text', x: x + pad, y: fy, size: 16, wt: 600, c: ink, h: br ? `Step ${i + 1}` : nm });
    s += lab(P, { fixed: true, f: 'm', x: x + pad, y: fy + 24, c: ink, wt: 400, h: hex.toUpperCase() });
    s += rl(P, { x: x + pad, y: fy + 46, c: ink, wt: 400 }, n, r) + lab(P, { fixed: true, x: x + pad, y: fy + 63, c: ink, h: verdictWord(r) });
  });
  // the Gradient tool: Pale to Dark in joined steps; a project's own ramp is drawn whole, however many steps it has
  const mine = th.source?.tintRamps?.find((r) => r.mine) || th.source?.tintRamps?.[0], ramp = mine ? mine.steps.map((q) => q.hex) : Array.from({ length: 9 }, (_, i) => mix(C.straw100, C.rust, i / 8)), nr = ramp.length;
  const rx = a4 ? m : 800, rw = a4 ? g.inner : 432, gy = a4 ? 524 : 144, barH = a4 ? 56 : 72;
  s += t(P, { id: 'text-b', x: rx, y: gy, size: 16, wt: 600, c: C.iron, h: br ? `${mine ? mine.name : 'Gradient'}: light to dark, ${nr} steps` : 'Gradient: Lightest to Darkest, 9 steps' });
  let rb = '';
  ramp.forEach((hex, i) => { const a = Math.round((rw * i) / nr), b = Math.round((rw * (i + 1)) / nr); rb += rect(P, { x: rx + a, y: gy + 32, w: b - a, h: barH, bg: hex }); });
  s += demo('swatch', rb);
  const hy = gy + 32 + barH + 8;
  s += lab(P, { id: 'label-b', f: 'm', x: rx, y: hy, c: C.iron, wt: 400, h: ramp[0].toUpperCase() });
  s += lab(P, { id: 'label-c', f: 'm', x: rx + rw / 2 - 40, y: hy, w: 80, ta: 'center', c: C.iron, wt: 400, h: ramp[(nr - 1) / 2 | 0].toUpperCase() });
  s += lab(P, { id: 'label-d', f: 'm', right: rx + rw, y: hy, c: C.iron, wt: 400, h: ramp[nr - 1].toUpperCase() });
  // the Tint and shade tool: ten swatches, each with its best ratio
  const ty = a4 ? 676 : 328;
  s += t(P, { id: 'tint-shade', x: rx, y: ty, size: 16, wt: 600, c: C.iron, h: 'Tint and shade' });
  const T = [0, 0.3, 0.6, 0.8, 0.92], U = [0, 0.2, 0.4, 0.6, 0.8];
  const rows = [[br ? 'Mid tone toward light' : 'Straw toward Chalk', T.map((q) => mix(th.source?.tintScale?.five[2] || C.straw, C.chalk, q))], [br ? 'Dark tone toward ink' : 'Rust toward Iron', U.map((q) => mix(th.source?.tintScale?.five[4] || C.rust, C.iron, q))]];
  rows.forEach(([lb, hexes], r) => {
    const ry = ty + 32 + r * (a4 ? 136 : 128);
    // the ground each ratio is measured against (the higher of Iron and Chalk, as the swatches print it)
    const wins = hexes.map((hx) => (contrast(C.iron, hx) >= contrast(C.chalk, hx) ? nI : nL)), gnd = wins.every((w) => w === wins[0]) ? wins[0] : `${nI} or ${nL}, the higher`;
    s += lab(P, { id: 'label-e', x: rx, y: ry, h: lb }) + lab(P, { id: 'ratios-against', right: rx + rw, y: ry, wt: 400, h: `Ratios against ${gnd}` });
    let sw5 = '';
    hexes.forEach((hex, i) => {
      const a = Math.round((rw * i) / 5), b = Math.round((rw * (i + 1)) / 5), best = Math.max(contrast(C.iron, hex), contrast(C.chalk, hex));
      sw5 += rect(P, { x: rx + a, y: ry + 20, w: b - a, h: 48, bg: hex }) + lab(P, { fixed: true, f: 'm', x: rx + a, y: ry + 74, c: C.iron, wt: 400, h: hex.toUpperCase() })
        + lab(P, { fixed: true, x: rx + a, y: ry + 91, c: C.iron, html: `${num(P, best.toFixed(2))} ${verdictWord(best)}` });
    });
    s += demo('swatch', sw5);
  });
  return frame(P, s);
});

// ================================================================== statusPage
// The statusPage label as the object: three hang from one rail. The word leads; the icon and the colour back it up.
const ITEMS = [
  { state: 'fresh', word: 'Open', name: 'Front desk', price: '09:00 to 17:00', time: ['Open until ', '17:00'], has: [], contains: 'Walk-ins welcome.', may: 'Proofs by appointment.' },
  { state: 'low', word: 'Busy', name: 'Print room', price: 'Two day wait', time: ['Free again at ', '14:00'], has: [], contains: 'Small jobs go first.', may: 'Large runs wait.' },
  { state: 'sold', word: 'Closed', name: 'Studio', price: 'Shut for today', time: ['Back tomorrow at ', '09:00'], has: [], contains: 'Orders still open online.', may: 'Proofs resume at 09:00.' },
];
const NEUTRAL_ITEMS = [{ state: 'fresh', word: 'Open' }, { state: 'low', word: 'Busy' }, { state: 'sold', word: 'Closed' }].map((x) => ({ ...x, name: 'Item name', price: 'Price', time: ['Time', ''], has: [], contains: 'Say what it means.', may: 'Say what to do next.' }));

// a customer's status labels, drawn as four full-width bands (Success, Warning, Error, Info), each with its icon, word, hex and what reads on it.
// No product icons, no prices. The colours are the book's own status tokens; Info takes the first brand colour.
function statusBands(P, g, ctx, th) {
  const a4 = g.a4, m = g.margin, ink0 = C.iron;
  const own = th.status?.light;   // the project's own status colours, at their Base step, when it set any
  const R = th.roles.light, used = own ? [own.success.base, own.warning.base, own.danger.base] : [R.success, R.warning, R.danger];
  const info = own ? own.info.base : infoColourFrom([...accents(th), firstColour(th)].filter((c) => c && contrast(c, C.chalk) >= 3), used) || C.iron;
  const rows = [['Success', 'fresh', used[0]], ['Warning', 'low', used[1]], ['Error', 'sold', used[2]], ['Info', 'info', info]];
  let s = head(P, th, 'statusPage', a4);
  const lead = 'Every state is a word and an icon. The colour repeats it, never says it alone.', lw = a4 ? g.inner : 420;
  s += t(P, { id: 'lead', x: a4 ? m : g.right - lw, y: a4 ? 56 + 52 + 20 : 56, w: lw, size: 16, line: 24, c: ink0, st: 'text-wrap:balance;', h: lead });
  const y0 = a4 ? 232 : 144, y1 = g.footY - 72, bh = Math.floor((y1 - y0) / rows.length), IC = a4 ? 72 : 80;
  rows.forEach(([word, k, hex], i) => {
    const y = y0 + i * bh, tc = inkOn(hex), r = contrast(tc, hex), tn = contrast(tc, C.chalk) <= contrast(tc, C.iron) ? 'Paper' : 'Ink', cy = y + Math.round((bh - IC) / 2);
    s += rect(P, { x: 0, y, w: g.w, h: bh, bg: hex });
    s += rect(P, { id: 'box', x: m, y: cy, w: IC, h: IC, html: k === 'info' ? `<svg width="${IC}" height="${IC}" viewBox="0 0 24 24" fill="none" stroke="${tc}" stroke-width="1.1" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M12 11v6M12 7.5v.5"/></svg>` : ico(k, IC, tc, 1.1) });
    s += t(P, { id: 'word', f: 'd', x: m + IC + 32, y: cy + Math.round((IC - (a4 ? 52 : 64)) / 2), size: a4 ? 48 : 56, line: a4 ? 52 : 64, wt: 600, c: tc, h: word });
    s += t(P, { fixed: true, f: 'm', right: g.right, y: cy + (a4 ? 8 : 12), size: 16, line: 24, c: tc, h: hex.toUpperCase() });
    s += t(P, { fixed: true, right: g.right, y: cy + (a4 ? 36 : 44), size: 13, line: 17, c: tc, html: `${tn} text ${num(P, r.toFixed(1))} ${esc(verdictWord(r))}` });
  });
  return frame(P, s);
}
export const statusPage = page((P, g, ctx, th) => {
  if (th.source) return statusBands(P, g, ctx, th);
  const a4 = g.a4, br = !!th.source, m = g.margin, items = br ? NEUTRAL_ITEMS : ITEMS;
  const lw = a4 ? 232 : 262, lgap = a4 ? 9 : 22, ly = a4 ? 176 : 144, lh = a4 ? 408 : 376, pad = a4 ? 12 : 20, ip = a4 ? 20 : 24, ipitch = a4 ? 26 : 28, iw = lw - 2 * pad;
  let s = head(P, th, 'statusPage', a4);
  items.forEach((it, i) => {
    const x = m + i * (lw + lgap), y = ly, sold = it.state === 'sold', strike = '';
    s += rect(P, { x, y, w: lw, h: lh, bg: C.chalk, bd: C.iron });
    s += rect(P, { id: 'box', x: x + pad, y: y + 20, w: 24, h: 24, html: ico(it.state, 24, C.iron) });
    s += t(P, { id: 'word', x: x + pad + 32, y: y + 20, size: 16, wt: 600, c: C.iron, h: it.word, line: 24 });
    s += hair(P, x + pad, y + 56, iw);
    s += t(P, { id: 'text', x: x + pad, y: y + 72, w: iw, size: 16, wt: 600, c: C.iron, h: it.name, st: strike });
    s += t(P, { fixed: true, x: x + pad, y: y + 100, w: iw, size: 24, line: 32, wt: 600, c: C.iron, st: `font-variant-numeric:tabular-nums;${strike}`, html: `<span style="font-variant-numeric:tabular-nums">${esc(it.price)}</span>` });
    s += t(P, { fixed: true, x: x + pad, y: y + 142, w: iw, size: 16, c: C.iron6, html: `${esc(it.time[0])}${it.time[1] ? num(P, it.time[1]) : ''}` });
    s += hair(P, x + pad, y + 176, iw);
    let row = '';
    PRODUCT_ICONS.forEach(([k], j) => {
      const on = it.has.includes(k), cx = j * ipitch;
      row += `<div class="a" style="left:${cx}px;top:0;width:${ip}px;height:${ip}px">${ico(k, ip, on ? C.iron : C.iron6, on ? 2 : 1.25)}</div>`;
      if (on) row += `<div class="a" style="left:${cx}px;top:${ip + 6}px;width:${ip}px;height:3px;background:${C.iron}"></div>`;
    });
    s += rect(P, { id: 'box-b', x: x + pad, y: y + 192, w: iw, h: ip + 10, html: row });
    s += t(P, { fixed: true, x: x + pad, y: y + 240, w: iw, size: 16, c: C.iron, html: `${esc(it.contains)}<br>${esc(it.may)}` });
    // A4: the shared-kitchen line prints once, beside the icon heading; each card keeps only its own traces line, with 24 px under it
    s += a4 ? lab(P, { id: 'label', x: x + pad, y: y + lh - 24 - 34, w: iw, html: br ? 'Add the next step.' : 'The website and the<br>door show the same word.' })
      : lab(P, { id: 'label-b', x: x + pad, y: y + lh - 20 - 34, w: iw, h: br ? 'Add the next step.' : 'The website and the door sign show the same word.' });
  });
  // the rail the labels hang from
  const railW = 3 * lw + 2 * lgap;
  s += rect(P, { x: m, y: ly + lh, w: railW, h: 8, bg: C.iron });
  if (!a4) s += t(P, { id: 'status', x: m, y: ly + lh + 28, w: railW, size: 16, c: C.iron, h: br ? 'Status colours are for the website and the door sign. Each has a word and an icon.' : th.rules.say.status });
  // (no product icons: the kit fits any business)
  const gx = a4 ? m : 920, gy = a4 ? 648 : 488, gw = a4 ? g.inner : 312, cw = gw / (a4 ? 8 : 4);
  
  PRODUCT_ICONS.forEach(([k, nm], j) => {
    const x = Math.round(gx + (a4 ? j : j % 4) * cw), y = a4 ? gy : gy + Math.floor(j / 4) * 56;
    s += rect(P, { id: 'box-c', x: x - INK_L[k], y, w: 24, h: 24, html: ico(k, 24, C.iron) }) + lab(P, { id: 'label-c', x, y: y + 30, c: C.iron, h: nm });
  });
  
  // the Semantic Colour output
  const px = a4 ? m : 920, py = a4 ? 716 : 144, pw = a4 ? g.inner : 312;
  if (a4) s += rect(P, { x: px, y: py, w: pw, h: 1, bg: C.iron, cls: 'hl' });
  s += t(P, { id: 'semantic-colour', x: px, y: py + (a4 ? 16 : 0), size: 16, wt: 600, c: C.iron, h: 'Semantic colour' });
  if (a4) s += lab(P, { id: 'status-b', x: px, y: py + 40, w: pw, h: br ? 'Status colours are for the website and the door sign. Each has a word and an icon.' : th.rules.say.status });
  const toks = [['fresh', C.fresh, items[0].word], ['low', C.low, items[1].word], ['sold', C.sold, items[2].word]];
  toks.forEach(([k, hex, word], i) => {
    const cw3 = pw / 3, x = a4 ? px + i * cw3 : px, y = a4 ? py + 72 : py + 32 + i * 104, rf = contrast(hex, C.chalk), rr = contrast(hex, C.fog);
    if (a4 && i) s += rect(P, { x, y: y - 8, w: 1, h: 190, bg: C.fog4 });
    const ox = a4 ? x + (i ? 12 : 0) : x; // the first cell sits on the margin; later cells sit 12 px inside their divider
    s += rect(P, { x: ox, y: y + 4, w: 56, h: 56, bg: hex });
    s += rect(P, { id: 'box-d', x: a4 ? x + cw3 - 36 : px + pw - 24, y: y + 4, w: 24, h: 24, html: ico(k, 24, hex) });
    const tx = a4 ? ox : ox + 72, ty = a4 ? y + 72 : y;
    s += t(P, { id: 'word-b', x: tx, y: ty, size: 16, wt: 600, c: C.iron, h: word });
    s += lab(P, { fixed: true, f: 'm', x: tx, y: ty + 26, c: C.iron, wt: 400, h: hex.toUpperCase() });
    s += lab(P, { fixed: true, x: tx, y: ty + 46, html: `${num(P, rf.toFixed(2))} on ${br ? 'light' : 'Chalk'} ${verdictWord(rf)}` });
    s += lab(P, { fixed: true, x: tx, y: ty + 63, html: `${num(P, rr.toFixed(2))} on ${br ? 'ground' : 'Fog'} ${verdictWord(rr)}` });
    if (!a4 && i < 2) s += hair(P, px, y + 90, pw);
  });
  return frame(P, s);
});
