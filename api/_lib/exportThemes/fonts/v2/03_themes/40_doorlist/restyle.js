// Doorlist restyle (1 Dec): the 16:9 pages rebuilt as gig artefacts. Each page is something you could pick up in the room: a chalkboard, a bill poster,
// a wheatpaste wall, a taped set list, a door list on a clipboard, a hand stamp, a poster wall, wristbands, a voided print run.
// Colours come from pal(theme) (theme.colours), copy from theme.brand.dl and theme.brand, so a new brand only swaps data.
// 16:9 only: index.js falls back to the old function on A4 (see `wide` there).
import { rect, t, hr, kit, logoHtml, esc, tones } from '../../08_v2_book/lib/blocks.js';
import { mix } from '../../08_v2_book/lib/tones.js';
import { TITLES as PAGE_TITLES } from '../../08_v2_book/lib/pagelist.js';
import { pad2, pad4, hhmm, edge, ew, fitW, pal, slot, crowdArt, dsp, cen, poster, bleed, dlFrame, tick, tickRule, tickInk } from './tokens.js';

const up = (s) => String(s).toUpperCase();
const fill = (str, o) => str.replace(/\{(\w+)\}/g, (_, k) => o[k]);
const CAP = 0.675;                                  // Anybody cap height per em (the old poster pages use the same figure)
// keeps the last words of a line together (no orphan "1."): the last two words, or three when the last is short
const keep = (s) => { const w = String(s).split(' '); if (w.length < 3) return esc(s); const n = w[w.length - 1].length <= 3 ? 3 : 2; return esc(w.slice(0, -n).join(' ')) + ' ' + esc(w.slice(-n).join('\u00A0')); };
const wsw = (s, z) => Math.round(s.length * z * 0.5);

// ---- small drawing helpers ----
const rnd = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const svgBox = (P, x, y, w, h, inner, st = '') => rect(P, { x, y, w, h, st, html: `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>` });
// one chalk stroke from (x1,y1) to (x2,y2), a little uneven
const chalkLine = (x1, y1, x2, y2, r, stroke, w = 3, op = 0.85) => { const j = () => (r() - 0.5) * 2.4; return `<path d="M${x1} ${y1 + j()} Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + j() * 1.6} ${x2} ${y2 + j()}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`; };
// a chalked box: two passes, corners that overshoot
function chalkBox(w, h, r, stroke) {
  const j = () => (r() - 0.5) * 3.2; let d = '';
  for (let k = 0; k < 2; k++) d += `<path d="M${4 + j()} ${5 + j()}L${w - 3 + j()} ${3 + j()}L${w - 5 + j()} ${h - 4 + j()}L${3 + j()} ${h - 3 + j()}L${5 + j()} ${2 + j()}" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="${k ? 0.5 : 0.9}"/>`;
  return d;
}
// the stamp filter: rough edge and ink that drops out in specks
const INK = '<defs><filter id="ink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 9 0 0 0 -3.15" result="m"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.5" result="d"/><feComposite in="d" in2="m" operator="in"/></filter></defs>';
// an image-fit box: scales its content down at run time when it is wider than max (the page's data-fit), centred in the box
const fitBox = (P, x, y, w, h, html, max) => rect(P, { x, y, w, h, st: 'display:flex;align-items:center;justify-content:center;', html: `<span data-fit="${max}" style="display:block">${html}</span>` });
// the plain numeral square every divider carries bottom-right
// ... with the hand-ruled tick underline beneath it, the chapter underline of every divider
const numSq = (P, n, bg, fg) => { const g = P.g, y = g.liveBottom - 84 - 24; return rect(P, { x: g.col(11), y, w: 84, h: 84, bg }) + cen(P, { dsp: 1, cx: g.col(11) + 42, base: y + 59, size: 48, line: 48, w: 84, c: fg, h: String(n) }) + tickRule(P, g.right - 176, y + 86, 176, tickInk(P.theme, P.ground)); };
const big = (P, o) => poster(P, { ...o, html: o.html ?? `<span data-nocheck>${esc(o.h)}</span>` });
const tape = (P, x, y, w, c) => rect(P, { x, y, w, h: 28, bg: c, st: 'opacity:0.92;' });

// ---------------------------------------------------------------- cover helpers are in index.js; contents: the pub chalkboard
export function contents(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, C = D.contents, E = D.event, free = ctx.free;
  const P = kit(theme, size, ctx, q.stage), g = P.g, chalk = mix(q.stock, q.night, 0.06), dim = mix(q.stock, q.night, 0.42), r = rnd(11);
  const L = g.col(1), R = g.col(9) + g.span(2), fx = g.col(0), fy = 32, fw = g.inner, fh = 616, ft = 14;
  let s = rect(P, { x: fx, y: fy, w: fw, h: fh, bg: q.band }) + rect(P, { x: fx + ft, y: fy + ft, w: fw - 2 * ft, h: fh - 2 * ft, bg: q.night });
  [[fx + 7, fy + 7], [fx + fw - 7, fy + 7], [fx + 7, fy + fh - 7], [fx + fw - 7, fy + fh - 7]].forEach(([cx, cy]) => { s += rect(P, { x: cx - 3, y: cy - 3, w: 6, h: 6, r: 3, bg: mix(q.band, q.night, 0.45) }); });
  // wiped smears of old chalk
  s += rect(P, { x: L + 380, y: 70, w: 420, h: 70, bg: q.stock, st: 'opacity:0.045;filter:blur(22px);' }) + rect(P, { x: L + 60, y: 380, w: 620, h: 130, bg: q.stock, st: 'opacity:0.035;filter:blur(26px);' });
  s += dsp(P, { x: L, base: 140, size: 64, line: 64, c: chalk, h: C.heading });
  s += t(P, { f: 'm', right: R, base: 78, size: 12, c: dim, h: `${E.date}. ${E.room}` });
  s += svgBox(P, L, 152, ew(C.heading, 64) + 16, 12, chalkLine(2, 5, ew(C.heading, 64) + 10, 6, r, chalk, 3, 0.8) + chalkLine(14, 10, ew(C.heading, 64) - 20, 10, r, chalk, 2, 0.45));
  const rows = free ? ctx.list.map((id, i) => ({ name: theme.titles[id] || PAGE_TITLES[id] || id, range: String(i + 1), key: id === 'palette' ? 'colour' : '', sub: '' }))
    : [{ name: 'Doors', range: '1 to 2', key: '', sub: C.sub.Doors }, ...ctx.sections.map((x) => ({ name: x.name, range: x.from === x.to ? `${x.from}` : `${x.from} to ${x.to}`, key: x.key, sub: C.sub[x.name] || '' }))];
  const y0 = free ? 196 : 204, rh = free ? 32 : 44, step = free ? 15 : 30;
  s += t(P, { f: 'm', x: L, base: y0 - 10, size: 12, c: dim, h: C.setTime });
  s += t(P, { f: 'm', x: g.col(2), base: y0 - 10, size: 12, c: dim, h: C.section });
  s += t(P, { f: 'm', right: R, base: y0 - 10, size: 12, c: dim, h: C.pages });
  rows.forEach((row, i) => {
    const y = y0 + i * rh, mid = y + rh / 2, hl = row.key === 'colour';
    s += svgBox(P, L, y - 2, R - L, 5, chalkLine(0, 2, R - L, 2, r, chalk, 1.5, 0.2));
    s += t(P, { f: 'm', x: L, base: mid + 4, size: 12, c: dim, h: hhmm(1200 + i * step) });
    s += dsp(P, { x: g.col(2), base: mid + (free ? 6 : 8), size: 24, line: 32, c: chalk, h: row.name });
    if (row.sub) s += t(P, { x: g.col(6), base: mid + 5, size: 16, line: 24, c: dim, h: row.sub });
    s += t(P, { f: 'm', right: R, base: mid + 4, size: 12, c: dim, h: row.range });
    if (hl) s += svgBox(P, L - 24, y + 2, R - L + 48, rh - 4, chalkBox(R - L + 48, rh - 4, r, q.red));
  });
  s += svgBox(P, L, y0 + rows.length * rh - 2, R - L, 5, chalkLine(0, 2, R - L, 2, r, chalk, 1.5, 0.2));
  s += t(P, { x: L, y: Math.min(y0 + rows.length * rh + 22, 592), size: 16, line: 24, c: dim, h: C.note });
  return dlFrame(P, s, { head: false, footLine: true });
}

// ---------------------------------------------------------------- dividers: six different series posters, left aligned, a plain numeral square bottom-right
const GROUND = ['night', 'stage', 'red', 'stock', 'band', 'night'];
export function divider(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, V = D.divider, idx = (ctx.secN - 1) % 6;
  const P = kit(theme, size, ctx, q[GROUND[idx]]), g = P.g, ink = P.T.ink;
  const sec = ctx.sections.find((x) => x.n === ctx.secN), name = sec.name;
  const pages = sec.ids.filter((x) => !x.startsWith('open-')).map((id) => D.short[id] || theme.titles[id] || PAGE_TITLES[id]);
  const label = fill(V.section, { n: pad2(sec.n) });
  let s = '', head = false, ladder = false;
  if (idx === 0) {                                        // 1: the stacked bill, every line fitted to the same measure
    ladder = true;
    const W = g.span(10), top = g.liveTop, budget = g.liveBottom - top, L = [name, ...pages].map(up);
    let sizes = L.map((l) => Math.min(fitW(l, W), 190));
    const caps = () => sizes.reduce((a, z) => a + CAP * z, 0), gap0 = 14, fit = caps() + (L.length - 1) * gap0;
    if (fit > budget) sizes = sizes.map((z) => Math.floor(z * budget / fit));
    const gap = Math.min(40, Math.max(gap0, (budget - caps()) / (L.length - 1)));
    let y = top;
    L.forEach((l, i) => { const z = sizes[i], base = y + CAP * z; s += big(P, { x: g.col(0) - Math.round(z * 0.03), base, size: z, line: z, c: i ? 'ink' : q.red, h: l }); y = base + gap; });
    s += numSq(P, sec.n, q.red, q.night);
  } else if (idx === 1) {                                 // 2: the mark at 520, red dots
    s += rect(P, { x: g.col(0), y: 100, w: 520, h: 520, html: theme.hooks.mark(520, ink, q.red, 'dv') });
    const x = g.col(6), w = g.span(5), z = Math.min(96, fitW(up(name), w));
    s += t(P, { f: 'm', x, y: 100, size: 12, c: 'quiet', h: label });
    s += big(P, { x, base: 196, size: z, line: z, c: 'ink', h: up(name) });
    pages.forEach((p, i) => {
      const y = 252 + i * 48;
      s += hr(P, x, y, w) + t(P, { x, base: y + 30, size: 24, line: 32, wt: 500, c: 'ink', h: p }) + t(P, { f: 'm', right: x + w, base: y + 30, size: 12, c: 'quiet', h: pad2(i + 1) });
    });
    s += hr(P, x, 252 + pages.length * 48, w);
    s += t(P, { f: 'm', x, y: 596, size: 12, c: 'quiet', h: V.markNote });
    s += numSq(P, sec.n, q.stock, q.night);
  } else if (idx === 2) {                                 // 3: one word on a full field of Door red
    const z = Math.min(230, fitW(up(name), g.inner));
    s += t(P, { f: 'm', x: g.col(0), y: 100, size: 12, c: 'ink', h: label });
    pages.forEach((p, i) => { s += t(P, { f: 'm', x: g.col(8), y: 100 + i * 20, size: 12, c: 'ink', h: `${pad2(i + 1)}  ${up(p)}` }); });
    s += big(P, { x: g.col(0) - Math.round(z * 0.03), base: 520, size: z, line: z, c: 'ink', h: up(name) });
    s += numSq(P, sec.n, q.night, q.stock);
  } else if (idx === 3) {                                 // 4: Aa at 700, bleeding off the frame
    s += big(P, { x: g.col(0) - 20, base: 762, size: 700, line: 700, c: 'ink', h: 'Aa', html: bleed('Aa') });
    s += big(P, { x: g.col(0), base: 190, size: 96, line: 96, c: 'ink', h: up(name) });
    s += t(P, { f: 'm', x: g.col(0), y: 100, size: 12, c: 'ink', h: label });
    pages.forEach((p, i) => { s += t(P, { f: 'm', x: g.col(6), y: 100 + i * 20, size: 12, c: 'ink', h: `${pad2(i + 1)}  ${up(p)}` }); });
    s += numSq(P, sec.n, q.red, q.night);
  } else if (idx === 4) {                                 // 5: the perforation drawn at 40 times life size
    const words = up(name).split(' '), W = g.span(10), z = Math.min(150, fitW(words.reduce((a, b) => (b.length > a.length ? b : a), ''), W));
    words.forEach((w, i) => { s += big(P, { x: g.col(0) - Math.round(z * 0.03), base: 96 + CAP * z + i * (CAP * z + 18), size: z, line: z, c: 'ink', h: w }); });
    s += t(P, { f: 'm', x: g.col(0), y: 62, size: 12, c: 'ink', h: label });
    const cy = 452, r = 80, pitch = 320, cx = (k) => g.col(0) + r + k * pitch;
    let holes = '';
    for (let k = 0; k < 4; k++) holes += `<circle cx="${cx(k) - g.col(0)}" cy="${r}" r="${r}" fill="${q.night}"/>`;
    s += svgBox(P, g.col(0), cy - r, 4 * pitch, 2 * r, holes);
    const dy = cy + r + 30;
    s += rect(P, { x: cx(0), y: dy, w: pitch, h: 1, bg: 'ink' }) + rect(P, { x: cx(0), y: dy - 6, w: 1, h: 13, bg: 'ink' }) + rect(P, { x: cx(1), y: dy - 6, w: 1, h: 13, bg: 'ink' });
    s += t(P, { f: 'm', x: cx(0) + 12, y: dy + 10, size: 12, c: 'ink', h: V.perfPitch });
    s += t(P, { f: 'm', x: cx(2) - r, y: dy + 10, size: 12, c: 'ink', h: V.perfHole });
    s += t(P, { f: 'm', x: cx(2) - r, y: dy + 30, size: 12, c: 'ink', h: V.perfScale });
    s += numSq(P, sec.n, q.night, q.stock);
  } else {                                                // 6: the crowd, with a Door red plank
    s += slot(P, { key: 'divider-crowd', x: 0, y: 0, w: g.w, h: g.footY, bg: q.stage, label: V.crowd, cap: 'tl', draw: (w, h, qq) => crowdArt(w, h, qq) });
    const py = 392, ph = 216, pw = g.col(8);
    s += rect(P, { x: 0, y: py, w: pw, h: ph, bg: q.red });
    s += t(P, { f: 'm', x: g.col(0), y: py + 20, size: 12, c: q.night, h: label });
    s += big(P, { x: g.col(0), base: py + 138, size: 96, line: 96, c: q.night, h: up(name) });
    s += t(P, { f: 'm', x: g.col(0), y: py + ph - 36, size: 12, c: q.night, h: pages.map(up).join('  /  ') });
    s += numSq(P, sec.n, q.stock, q.night);
  }
  return dlFrame(P, s, { head, ladder });
}

// ---------------------------------------------------------------- who: the bill poster, left aligned, on Door red
export function who(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, B = theme.brand, W = D.who;
  const P = kit(theme, size, ctx, q.red), g = P.g, ink = P.T.ink, K = q.sk(ink);
  const x0 = g.col(0), bw = g.span(8), y0 = 128, rh = 100, bill = D.bill;
  const z = Math.min(40, fitW(bill.reduce((a, b) => (b[1].length > a.length ? b[1] : a), ''), g.span(7) - 32));
  let s = t(P, { f: 'm', x: x0, y: 100, size: 12, c: ink, h: W.top });
  bill.forEach(([tm, act], i) => {
    const y = y0 + i * rh, hl = i === D.headliner, c = hl ? q.stock : ink;
    if (hl) s += rect(P, { x: x0, y, w: bw, h: rh, bg: q.night });
    else s += hr(P, x0, y, bw, ink, 2);
    s += t(P, { f: 'm', x: x0 + 16, base: y + rh / 2 + 4, size: 12, c, h: tm });
    s += dsp(P, { x: g.col(1), base: y + rh / 2 + 14, size: z, line: z, c, h: act });
  });
  s += hr(P, x0, y0 + bill.length * rh, bw, ink, 2);
  const x = g.col(8), w = g.span(4);
  s += rect(P, { x, y: y0, w: 64, h: 64, html: theme.hooks.mark(64, ink, ink, 'wp') });
  s += t(P, { x, y: 224, w, size: 24, line: 32, c: ink, h: B.description });
  s += hr(P, x, 408, w, ink, 2);
  s += t(P, { f: 'm', x, y: 420, size: 12, c: ink, h: W.forLabel });
  s += t(P, { x, y: 448, w, size: 24, line: 32, c: ink, h: B.audience });
  s += t(P, { f: 'm', x, y: 616, size: 12, c: ink, h: `${W.admit}  No. ${pad4(ctx.folio)}` });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- lines: a wheatpaste poster on a Night wall, two strips of tape
export function lines(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, B = theme.brand, Ln = D.lines;
  const P = kit(theme, size, ctx, q.night), g = P.g, S = q.S;
  const px = g.col(0), py = 112, pw = g.span(8), ph = 536, pad = 32, W = pw - 2 * pad, L = Ln.poster;
  const widest = L.reduce((a, b) => (ew(b, 100) > ew(a, 100) ? b : a), '');
  const z = Math.min(fitW(widest, W), Math.floor((ph - 2 * pad) / (4 * 0.8 + CAP))), step = Math.round(z * 0.84);
  let s = rect(P, { x: px, y: py, w: pw, h: ph, bg: q.stock });
  const crease = mix(q.stock, q.night, 0.1);
  s += rect(P, { x: px, y: py + 272, w: pw, h: 1, bg: crease }) + rect(P, { x: px + 396, y: py, w: 1, h: ph, bg: crease });
  L.forEach((l, i) => { s += poster(P, { x: px + pad - Math.round(z * 0.03), base: py + pad + CAP * z + i * step, size: z, line: z, c: q.night, h: l }); });
  s += rect(P, { x: px + pad, y: py + ph - 96, w: W, h: 2, bg: q.night }) + rect(P, { x: px + pad, y: py + ph - 72, w: 40, h: 40, html: theme.hooks.mark(40, q.night, q.red, 'pl') });
  s += t(P, { f: 'm', x: px + pad + 56, y: py + ph - 72, size: 12, c: q.S.quiet, h: D.event.room }) + t(P, { f: 'm', x: px + pad + 56, y: py + ph - 52, size: 12, c: q.S.quiet, h: `${up(Ln.hours)}` });
  s += tape(P, px + 40, py - 14, 112, q.band) + tape(P, px + pw - 152, py - 14, 112, q.band);
  const x = g.col(8), w = g.span(4);
  B.supports.forEach((sp, i) => {
    // the second rule sits on the poster's fold (py + 272); the label is a kicker over the line, so a line break never reaches it
    const y = 112 + i * 272;
    s += hr(P, x, y, w, q.S.hair);
    s += t(P, { f: 'm', x, y: y + 16, size: 12, c: 'quiet', h: `${Ln.used} ${up(sp.use)}` });
    s += dsp(P, { x, y: y + 48, w, size: 24, line: 32, c: q.stock, html: keep(up(sp.t)) });
  });
  s += hr(P, x, 612, w, q.S.hair) + t(P, { f: 'm', x, y: 624, size: 12, c: 'quiet', h: Ln.wall });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- voice: a set list gaffer-taped to the board
export function voice(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, V = theme.brand.voice, Vd = D.voice;
  const P = kit(theme, size, ctx, q.band), g = P.g, K = q.B, S = q.S;
  const sx = g.col(4), sw = g.span(8), sy = 104, sh = 544, rh = 112;
  let s = rect(P, { x: sx, y: sy, w: sw, h: sh, bg: q.stock, bd: S.hair });
  s += t(P, { f: 'm', x: sx + 32, y: sy + 24, size: 12, c: q.N.quiet, h: `${Vd.sheet}. ${D.event.room}, ${D.event.date}` }) + t(P, { f: 'm', right: sx + sw - 32, y: sy + 24, size: 12, c: q.N.quiet, h: D.event.doors });
  V.forEach((v, i) => {
    const y = sy + 56 + i * rh;
    s += hr(P, sx + 32, y, sw - 64, q.N.hair);
    s += t(P, { f: 'm', x: sx + 32, y: y + 26, size: 12, c: q.N.quiet, h: pad2(i + 1) });
    s += t(P, { x: sx + 96, y: y + 16, w: sw - 128, size: 24, line: 32, wt: 500, c: q.night, h: v.t });
    s += t(P, { x: sx + 96, y: y + 56, w: sw - 128, size: 16, line: 24, c: q.N.quiet, h: v.ex });
  });
  s += hr(P, sx + 32, sy + 56 + V.length * rh, sw - 64, q.N.hair);
  s += t(P, { f: 'm', x: sx + 32, y: sy + sh - 36, size: 12, c: q.red, h: Vd.closer });
  s += tape(P, sx + 56, sy - 14, 128, q.night) + tape(P, sx + sw - 184, sy - 14, 128, q.night);
  s += dsp(P, { x: g.col(0), y: 104, w: g.span(3), size: 40, line: 44, c: q.night, h: Vd.head });
  s += t(P, { f: 'm', x: g.col(0), y: 604, w: g.span(3), size: 12, line: 16, c: K.quiet, h: Vd.note });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- words: the door list on a clipboard
export function words(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, Wd = D.words, list = theme.brand.words;
  const P = kit(theme, size, ctx, q.stock), g = P.g, steel = mix(q.night, q.stock, 0.5), steelHi = mix(q.night, q.stock, 0.72);
  // row height follows the head: a one-line row is short, a two-line row is tall, so every head has 12 px or more of air above and below it
  const LN = 28, rows = list.map((w) => { const n = ew(w.write, 24) > g.span(6) ? 2 : 1; return { n, rh: n === 2 ? 102 : 80 }; });
  const bx = g.col(0), by = 92, bw = g.inner, bh = 564;
  let s = rect(P, { x: bx, y: by, w: bw, h: bh, bg: q.band, bd: P.T.hair });
  const sx = g.col(1), sy = 124, sw = g.span(10), hh = 24, nx = g.col(8);
  s += rect(P, { x: sx, y: sy, w: sw, h: hh + rows.reduce((a, r) => a + r.rh, 0), bg: q.paper, bd: P.T.hair });
  s += t(P, { f: 'm', x: g.col(2), y: sy + 6, size: 12, c: q.N.quiet, h: Wd.on }) + t(P, { f: 'm', x: nx, y: sy + 6, size: 12, c: q.N.quiet, h: Wd.not });
  let y = sy + hh;
  list.forEach((w, i) => {
    const { n, rh } = rows[i];
    s += hr(P, sx, y, sw, q.N.hair);
    const blk = n * LN + 6 + 16, top = y + Math.round((rh - blk) / 2);   // head, then BECAUSE straight under it, the pair centred in the row
    s += tick(P, sx + 28, y + Math.round((rh - 35) / 2), 40, q.red);
    s += dsp(P, { x: g.col(2), y: top, w: g.span(6), size: 24, line: LN, c: q.night, html: keep(w.write) });
    s += t(P, { f: 'm', x: g.col(2), y: top + n * LN + 6, size: 12, c: q.N.quiet, h: `${Wd.because} ${up(w.why)}` });
    s += t(P, { x: nx, y: top, w: g.span(3) - 32, size: 16, line: 24, c: q.N.quiet, st: 'text-decoration:line-through;text-decoration-thickness:2px;', h: w.not });
    y += rh;
  });
  const cx = g.w / 2;
  s += rect(P, { x: cx - 72, y: 80, w: 144, h: 44, bg: steel, bd: P.T.hair }) + rect(P, { x: cx - 56, y: 86, w: 112, h: 10, bg: steelHi }) + rect(P, { x: cx - 40, y: 106, w: 80, h: 6, bg: mix(steel, q.night, 0.4) });
  s += rect(P, { x: cx - 56, y: 124, w: 8, h: 8, r: 4, bg: mix(steel, q.night, 0.4) }) + rect(P, { x: cx + 48, y: 124, w: 8, h: 8, r: 4, bg: mix(steel, q.night, 0.4) });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- mark: the E on its grid, and the hand stamp at life size
export function mark(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, M = D.mark, G = theme.markGrid, B = theme.brand;
  const P = kit(theme, size, ctx, q.stock), g = P.g, H = 480, mx = g.col(0), my = 96, ink = P.T.ink;
  let s = '';
  for (let i = 0; i <= G.n; i++) { const p = (H / G.n) * i; s += rect(P, { x: mx, y: my + p, w: H, h: 1, bg: 'hair' }) + rect(P, { x: mx + p, y: my, w: 1, h: H, bg: 'hair' }); }
  s += rect(P, { x: mx, y: my, w: H, h: H, html: theme.hooks.mark(H, ink, q.red, 'mk') });
  s += t(P, { f: 'm', x: mx, y: my + H + 16, size: 12, c: 'quiet', h: `${G.n} x ${G.n} grid, unit ${H / G.n} px at ${H} px` });
  s += t(P, { f: 'm', x: mx, y: my + H + 40, size: 12, c: 'quiet', h: G.note });
  const x = g.col(7), w = g.span(5), sy = 96, sh = 296;
  s += rect(P, { x, y: sy, w, h: sh, bg: q.band, bd: P.T.hair });
  s += dsp(P, { x: x + 24, base: sy + 24 + 34, size: 48, line: 48, c: q.night, h: '1:1' });
  s += t(P, { f: 'm', x: x + 24, y: sy + 76, size: 12, c: q.B.quiet, h: M.life });
  const S = 120, SW = 152, hit = (px, py, op) => {                  // the stamp is 152 wide so the words sit inside the box
    const m = theme.hooks.mark(56, q.red, q.red, 'st');
    const inner = `<rect x="3" y="3" width="${SW - 6}" height="114" fill="none" stroke="${q.red}" stroke-width="4"/><g transform="translate(${(SW - 56) / 2} 12)">${m}</g><text x="${SW / 2}" y="88" text-anchor="middle" font-family="${esc(theme.fonts.display)}" font-weight="800" font-size="12" fill="${q.red}">${esc(M.stamp[0])}</text><text x="${SW / 2}" y="106" text-anchor="middle" font-family="${esc(theme.fonts.display)}" font-weight="800" font-size="12" fill="${q.red}">${esc(M.stamp[1])}</text>`;
    return svgBox(P, px, py, SW, S, `${INK}<g filter="url(#ink)" opacity="${op}">${inner}</g>`);
  };
  const hy = sy + 136, sx1 = x + 48, sx2 = x + w - 48 - SW;
  s += hit(sx1, hy, 1) + hit(sx2, hy, 0.5);
  s += t(P, { f: 'm', x: sx1, y: hy + S + 14, size: 12, c: q.B.quiet, h: M.hits[0] }) + t(P, { f: 'm', x: sx2, y: hy + S + 14, size: 12, c: q.B.quiet, h: M.hits[1] });
  s += t(P, { x, y: 420, w, size: 16, line: 24, c: 'ink', h: B.markNote });
  const rows = M.rows;
  rows.forEach(([k, v], i) => { const y = 520 + i * 32; s += hr(P, x, y + 31, w) + t(P, { x, base: y + 22, size: 12, c: 'quiet', h: k }) + t(P, { f: 'm', right: x + w, base: y + 22, size: 12, c: 'ink', h: v }); });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- versions: a poster wall of nine unequal posters
const WALL = [[2, 0, 5, 216, 'dark'], [0, 5, 2, 216, 'brand'], [1, 7, 5, 216, 'light'],
  [0, 0, 3, 160, 'light'], [2, 3, 6, 160, 'brand'], [0, 9, 3, 160, 'dark'],
  [1, 0, 4, 144, 'dark'], [2, 4, 3, 144, 'light'], [1, 7, 5, 144, 'brand']];
export function versions(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, Vd = D.versions, VG = theme.versionGrounds;
  const P = kit(theme, size, ctx, q.stage), g = P.g, kinds = ['symbol', 'wordmark', 'lockup'];
  let s = '', y = 96, n = 0;
  [216, 160, 144].forEach((rh) => {
    WALL.filter((p) => p[3] === rh).forEach(([k, c, span, ph, gk]) => {
      n++;
      const x = g.col(c), w = g.span(span), G = VG[gk], kind = kinds[k];
      const lh = kind === 'symbol' ? Math.min(120, ph - 72) : kind === 'lockup' ? 40 : 46;
      s += rect(P, { x, y, w, h: ph, bg: G.bg, bd: edge(G.bg, q.stage) ? P.T.hair : null });
      s += fitBox(P, x, y + 8, w, ph - 36, logoHtml(P, kind, { h: lh, fg: G.fg, ac: G.ac || G.fg, id: `w${n}` }), w - 48);
      const K = tones(G.bg, q.night, q.stock);
      s += t(P, { f: 'm', x: x + 16, y: y + ph - 28, size: 12, c: K.quiet, h: `${Vd.bill} ${pad2(n)}. ${Vd.kinds[k]}, ${Vd.grounds[['light', 'dark', 'brand'].indexOf(gk)]}` });
    });
    y += rh + 16;
  });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- space: clear space, and four wristband strips at the size they print
export function space(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, Sp = D.space;
  const P = kit(theme, size, ctx, q.night), g = P.g, ink = P.T.ink;
  const hh = 96, xx = Math.round(hh * 0.62 * 0.72), left = g.col(0), w = g.span(5);
  const sq = (pos) => `<div class="a" style="${pos};width:${xx}px;height:${xx}px;background:${P.T.wash};display:flex;align-items:center;justify-content:center;font:12px ${theme.fonts.mono};color:${P.T.quiet}">x</div>`;
  let s = dsp(P, { x: left, y: 96, w, size: 48, line: 48, c: 'ink', h: Sp.head });
  s += `<div class="a" style="left:${left}px;top:232px;width:max-content;padding:${xx}px;box-shadow:inset 0 0 0 1px ${P.T.hair}">${sq('left:0;top:0')}${sq('right:0;top:0')}${sq('left:0;bottom:0')}${sq('right:0;bottom:0')}<div style="box-shadow:0 0 0 1px ${P.T.hair};display:block">${logoHtml(P, 'lockup', { h: hh, fg: ink, ac: q.red, id: 'sp' })}</div></div>`;
  s += t(P, { x: left, y: 232 + hh + 2 * xx + 28, w, size: 16, line: 24, c: 'ink', h: Sp.clear });
  s += t(P, { f: 'm', x: left, y: 232 + hh + 2 * xx + 124, size: 12, c: 'quiet', h: `x = ${xx} px at ${hh} px` });
  const bx = g.col(6), bw = g.span(6), tab = 72, sh = 104;
  Sp.strips.forEach(([k, n, u, kind, h], i) => {
    const y = 96 + i * 128;
    s += rect(P, { x: bx, y, w: bw - tab, h: sh, bg: q.band }) + rect(P, { x: bx + bw - tab, y, w: tab, h: sh, bg: mix(q.band, q.night, 0.16) });
    for (let k2 = 0; k2 < 3; k2++) s += rect(P, { x: bx + bw - tab + 22 + k2 * 12, y: y + 28, w: 2, h: sh - 56, bg: mix(q.band, q.night, 0.45) });
    s += logoIn(P, kind, { x: bx, y, w: 0, h: sh }, h, q);
    s += t(P, { f: 'm', right: bx + bw - tab - 24, y: y + 24, size: 12, c: q.B.quiet, h: up(k) });
    s += dsp(P, { right: bx + bw - tab - 24, base: y + 74, size: 24, line: 32, c: q.night, h: `${n} ${u}` });
  });
  s += t(P, { f: 'm', x: bx, y: 96 + 4 * 128 - 8, size: 12, c: 'quiet', h: Sp.strip });
  return dlFrame(P, s, { ladder: true });
  function logoIn(PP, kind, o, lh, qq) {
    return rect(PP, { x: o.x + 24, y: o.y, w: 360, h: o.h, st: 'display:flex;align-items:center;', html: logoHtml(PP, kind, { h: lh, fg: qq.night, ac: qq.red, id: `sm${lh}` }) });
  }
}

// ---------------------------------------------------------------- misuse: three faults on the E, one VOID stamp across the row
export function misuse(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, Mi = D.misuse, M = theme.misuse;
  const P = kit(theme, size, ctx, q.stock), g = P.g, ink = P.T.ink, th = 552, ty = 96, mh = 200;
  const marks = [
    theme.hooks.mark(mh, ink, q.red, 'f1').replace('cy="15"', 'cy="5"'),
    theme.hooks.mark(mh, ink, M.wrong, 'f2').replace(/<circle cx="45" cy="35" r="5" fill="[^"]+"\/>/, `<circle cx="45" cy="35" r="5" fill="${M.wrong2}"/>`),
    `<svg data-nocheck width="${mh}" height="${mh}" viewBox="0 0 50 50"><text x="0" y="46" textLength="33" lengthAdjust="spacingAndGlyphs" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="66" fill="${ink}">E</text><circle cx="45" cy="15" r="5" fill="${q.red}"/><circle cx="45" cy="35" r="5" fill="${q.red}"/></svg>`,
  ];
  let s = '';
  Mi.faults.forEach((f, i) => {
    const x = g.col(i * 4), w = g.span(4);
    s += rect(P, { x, y: ty, w, h: th, bd: 'hair' });
    s += t(P, { f: 'm', x: x + 20, y: ty + 20, size: 12, c: 'quiet', h: fill(Mi.tag, { n: pad2(i + 1) }) });
    s += rect(P, { x: x + (w - mh) / 2, y: ty + 64, w: mh, h: mh, html: marks[i] });
    s += t(P, { x: x + 20, y: ty + 418, w: w - 40, size: 16, line: 24, wt: 500, c: 'ink', h: f.cap });
    s += t(P, { f: 'm', x: x + 20, y: ty + th - 40, size: 12, c: 'quiet', h: up(f.why) });
  });
  const bh = 112, bw = g.span(4) - 32, vz = Math.min(80, fitW(Mi.void, bw - 48));      // one stamp inside each card, so no band crosses a card edge
  Mi.faults.forEach((_, i) => {
    s += svgBox(P, g.col(i * 4) + 16, ty + 288, bw, bh, `${INK}<g filter="url(#ink)"><rect x="2" y="2" width="${bw - 4}" height="${bh - 4}" fill="none" stroke="${q.red}" stroke-width="4"/><text x="${bw / 2}" y="${bh / 2 + vz * 0.34}" text-anchor="middle" font-family="${esc(theme.fonts.display)}" font-weight="800" font-size="${vz}" fill="${q.red}">${esc(Mi.void)}</text></g>`);
  });
  return dlFrame(P, s);
}
export { keep, svgBox, fitBox, big, tape, INK, up, fill, CAP, rnd, chalkLine, chalkBox };
