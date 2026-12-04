// Doorlist A4 (4 Dec): the portrait pages built for A4, not scaled from 16:9. Same artefacts as restyle.js (chalkboard, bill poster, wheatpaste wall,
// taped set list, clipboard, hand stamp, poster wall, wristbands, voided print run), laid out down the page.
// Colours come from pal(theme) (theme.colours) and the page tones; copy from theme.brand.dl and theme.brand. Geometry is the A4 grid:
// 794 x 1123, margin 40, six columns of 104 with 18 gutters, live area y 96 to 1048.
import { rect, t, hr, kit, logoHtml, esc, tones } from '../../08_v2_book/lib/blocks.js';
import { mix } from '../../08_v2_book/lib/tones.js';
import { TITLES as PAGE_TITLES } from '../../08_v2_book/lib/pagelist.js';
import { pad2, hhmm, edge, ew, fitW, pal, slot, dsp, poster, bleed, dlFrame, crowdArt } from './tokens.js';
import { svgBox, fitBox, big, tape, INK, up, fill, CAP, rnd, chalkLine, chalkBox, keep } from './restyle.js';

// the plain numeral square every divider carries bottom-right (the A4 grid has six columns, so it sits on the right margin)
const numSq = (P, n, bg, fg) => { const g = P.g, y = g.liveBottom - 84; return rect(P, { x: g.right - 84, y, w: 84, h: 84, bg }) + dsp(P, { x: g.right - 84, base: y + 59, size: 48, line: 48, w: 84, ta: 'center', c: fg, h: String(n) }); };

// ---------------------------------------------------------------- contents: the pub chalkboard, standing up
export function contents(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, C = D.contents, E = D.event, free = ctx.free;
  const P = kit(theme, size, ctx, q.stage), g = P.g, chalk = mix(q.stock, q.night, 0.06), dim = mix(q.stock, q.night, 0.42), r = rnd(11);
  const fx = g.margin, fy = 32, fw = g.inner, fh = 1008, ft = 14, L = fx + 48, R = fx + fw - 48;
  let s = rect(P, { x: fx, y: fy, w: fw, h: fh, bg: q.band }) + rect(P, { x: fx + ft, y: fy + ft, w: fw - 2 * ft, h: fh - 2 * ft, bg: q.night });
  [[fx + 7, fy + 7], [fx + fw - 7, fy + 7], [fx + 7, fy + fh - 7], [fx + fw - 7, fy + fh - 7]].forEach(([cx, cy]) => { s += rect(P, { x: cx - 3, y: cy - 3, w: 6, h: 6, r: 3, bg: mix(q.band, q.night, 0.45) }); });
  s += rect(P, { x: L + 200, y: 80, w: 380, h: 80, bg: q.stock, st: 'opacity:0.045;filter:blur(22px);' }) + rect(P, { x: L, y: 560, w: 560, h: 200, bg: q.stock, st: 'opacity:0.035;filter:blur(26px);' });
  s += t(P, { f: 'm', x: L, y: 80, size: 12, c: dim, h: `${E.date}. ${E.room}` });
  s += dsp(P, { x: L, base: 170, size: 48, line: 48, c: chalk, h: C.heading });
  const hw = ew(C.heading, 48);
  s += svgBox(P, L, 182, hw + 16, 12, chalkLine(2, 5, hw + 10, 6, r, chalk, 3, 0.8) + chalkLine(14, 10, hw - 20, 10, r, chalk, 2, 0.45));
  const rows = free ? ctx.list.map((id, i) => ({ name: theme.titles[id] || PAGE_TITLES[id] || id, range: String(i + 1), key: id === 'palette' ? 'colour' : '', sub: '' }))
    : [{ name: 'Doors', range: '1 to 2', key: '', sub: C.sub.Doors }, ...ctx.sections.map((x) => ({ name: x.name, range: x.from === x.to ? `${x.from}` : `${x.from} to ${x.to}`, key: x.key, sub: C.sub[x.name] || '' }))];
  const y0 = 268, rh = free ? 56 : 86, step = free ? 15 : 30, nx = L + 88;
  s += t(P, { f: 'm', x: L, base: y0 - 12, size: 12, c: dim, h: C.setTime }) + t(P, { f: 'm', x: nx, base: y0 - 12, size: 12, c: dim, h: C.section }) + t(P, { f: 'm', right: R, base: y0 - 12, size: 12, c: dim, h: C.pages });
  rows.forEach((row, i) => {
    const y = y0 + i * rh, hl = row.key === 'colour';
    s += svgBox(P, L, y - 2, R - L, 5, chalkLine(0, 2, R - L, 2, r, chalk, 1.5, 0.2));
    s += t(P, { f: 'm', x: L, base: y + (free ? rh / 2 + 4 : 40), size: 12, c: dim, h: hhmm(1200 + i * step) });
    s += dsp(P, { x: nx, base: y + (free ? rh / 2 + 11 : 44), size: free ? 24 : 32, line: 40, c: chalk, h: row.name });
    if (row.sub) s += t(P, { x: nx, y: y + 52, size: 16, line: 24, c: dim, h: row.sub });
    s += t(P, { f: 'm', right: R, base: y + (free ? rh / 2 + 4 : 40), size: 12, c: dim, h: row.range });
    if (hl) s += svgBox(P, L - 20, y + 3, R - L + 40, rh - 6, chalkBox(R - L + 40, rh - 6, r, q.red));
  });
  const yEnd = y0 + rows.length * rh;
  s += svgBox(P, L, yEnd - 2, R - L, 5, chalkLine(0, 2, R - L, 2, r, chalk, 1.5, 0.2));
  s += t(P, { x: L, y: Math.min(yEnd + 28, 990), size: 16, line: 24, c: dim, h: C.note });
  return dlFrame(P, s, { head: false, footLine: true });
}

// ---------------------------------------------------------------- dividers: six different series posters, the same ground cycle as 16:9
const GROUND = ['night', 'stage', 'red', 'stock', 'band', 'night'];
const stackWords = (name) => { const w = up(name).split(' '); return w.length > 1 ? w : (name.length >= 6 ? [up(name).slice(0, Math.ceil(name.length / 2)), up(name).slice(Math.ceil(name.length / 2))] : w); };
export function divider(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, V = D.divider, idx = (ctx.secN - 1) % 6;
  const P = kit(theme, size, ctx, q[GROUND[idx]]), g = P.g, ink = P.T.ink, W = g.inner, x0 = g.col(0);
  const sec = ctx.sections.find((x) => x.n === ctx.secN), name = sec.name;
  const pages = sec.ids.filter((x) => !x.startsWith('open-')).map((id) => D.short[id] || theme.titles[id] || PAGE_TITLES[id]);
  const label = fill(V.section, { n: pad2(sec.n) });
  let s = '', ladder = false;
  if (idx === 0) {                                        // 1: the stacked bill, every line fitted to the full measure, the section name in Door red
    ladder = true;
    const top = g.liveTop, budget = g.liveBottom - 84 - 40 - top, L = [name, ...pages].map(up);
    let sizes = L.map((l) => Math.min(fitW(l, W), 220));
    const caps = () => sizes.reduce((a, z) => a + CAP * z, 0), gap0 = 16, fit = caps() + (L.length - 1) * gap0;
    if (fit > budget) sizes = sizes.map((z) => Math.floor(z * budget / fit));
    const gap = Math.min(80, Math.max(gap0, (budget - caps()) / (L.length - 1)));
    let y = top;
    L.forEach((l, i) => { const z = sizes[i], base = y + CAP * z; s += big(P, { x: x0 - Math.round(z * 0.03), base, size: z, line: z, c: i ? 'ink' : q.red, h: l }); y = base + gap; });
    s += t(P, { f: 'm', x: x0, y: g.liveBottom - 16, size: 12, c: 'quiet', h: label });
    s += numSq(P, sec.n, q.red, q.night);
  } else if (idx === 1) {                                 // 2: the mark at 480, red dots, the name and the list under it
    s += rect(P, { x: x0, y: 96, w: 480, h: 480, html: theme.hooks.mark(480, ink, q.red, 'dv') });
    const z = Math.min(168, fitW(up(name), W));
    s += t(P, { f: 'm', x: x0, y: 616, size: 12, c: 'quiet', h: label });
    s += big(P, { x: x0 - Math.round(z * 0.03), base: 650 + CAP * z, size: z, line: z, c: 'ink', h: up(name) });
    const ly = 650 + Math.round(CAP * z) + 40, lw = g.span(4);
    pages.forEach((p, i) => {
      const y = ly + i * 48;
      s += hr(P, x0, y, lw) + t(P, { x: x0, base: y + 30, size: 24, line: 32, wt: 500, c: 'ink', h: p }) + t(P, { f: 'm', right: x0 + lw, base: y + 30, size: 12, c: 'quiet', h: pad2(i + 1) });
    });
    s += hr(P, x0, ly + pages.length * 48, lw);
    s += t(P, { f: 'm', x: g.col(4), y: 96, w: g.span(2), size: 12, line: 16, c: 'quiet', h: V.markNote });
    s += numSq(P, sec.n, q.stock, q.night);
  } else if (idx === 2) {                                 // 3: one word on a full field of Door red, split so it fills the width
    const words = stackWords(name), z = Math.min(300, ...words.map((w) => fitW(w, W)));
    s += t(P, { f: 'm', x: x0, y: 100, size: 12, c: 'ink', h: label });
    pages.forEach((p, i) => { s += t(P, { f: 'm', x: g.col(3), y: 100 + i * 20, size: 12, c: 'ink', h: `${pad2(i + 1)}  ${up(p)}` }); });
    const gap = 28, stackH = words.length * CAP * z + (words.length - 1) * gap, top = Math.round((g.liveBottom - 84 - 40 + 200 - stackH) / 2);
    words.forEach((w, i) => { s += big(P, { x: x0 - Math.round(z * 0.03), base: top + CAP * z + i * (CAP * z + gap), size: z, line: z, c: 'ink', h: w }); });
    s += numSq(P, sec.n, q.night, q.stock);
  } else if (idx === 3) {                                 // 4: Aa at 720, bleeding off the right edge and the foot
    const az = 520, ab = g.footY - 8;
    s += big(P, { x: x0 - 24, base: ab, size: az, line: az, c: 'ink', h: 'Aa', html: bleed('Aa') });
    const z = Math.min(160, fitW(up(name), W));
    s += t(P, { f: 'm', x: x0, y: 100, size: 12, c: 'ink', h: label });
    s += big(P, { x: x0 - Math.round(z * 0.03), base: 130 + CAP * z, size: z, line: z, c: 'ink', h: up(name) });
    pages.forEach((p, i) => { s += t(P, { f: 'm', x: x0, y: ab - Math.round(CAP * az) - 40 - (pages.length - i) * 20, size: 12, c: 'ink', h: `${pad2(i + 1)}  ${up(p)}` }); });
    s += numSq(P, sec.n, q.red, q.night);
  } else if (idx === 4) {                                 // 5: the perforation drawn at 40 times life size, down the right side
    const words = up(name).split(' '), PW = g.span(4), z = Math.min(150, ...words.map((w) => fitW(w, PW)));
    s += t(P, { f: 'm', x: x0, y: 100, size: 12, c: 'ink', h: label });
    words.forEach((w, i) => { s += big(P, { x: x0 - Math.round(z * 0.03), base: 136 + CAP * z + i * (CAP * z + 18), size: z, line: z, c: 'ink', h: w }); });
    const r = 80, pitch = 320, cx = g.right - r, cy0 = 176, hx = cx - r;
    let holes = '';
    for (let k = 0; k < 3; k++) holes += `<circle cx="${r}" cy="${r + k * pitch}" r="${r}" fill="${q.night}"/>`;
    s += svgBox(P, hx, cy0 - r + 40, 2 * r, 2 * r + 2 * pitch, holes);
    const c1 = cy0 + 40, c2 = c1 + pitch, dx = hx - 28;
    s += rect(P, { x: dx, y: c1, w: 1, h: pitch, bg: 'ink' }) + rect(P, { x: dx - 6, y: c1, w: 13, h: 1, bg: 'ink' }) + rect(P, { x: dx - 6, y: c2, w: 13, h: 1, bg: 'ink' });
    s += t(P, { f: 'm', x: x0, y: c1 + 130, w: dx - x0 - 16, size: 12, line: 16, ta: 'right', c: 'ink', h: V.perfPitch });
    s += t(P, { f: 'm', x: x0, y: c2 + 90, w: dx - x0 - 16, size: 12, line: 16, ta: 'right', c: 'ink', h: V.perfHole });
    s += t(P, { f: 'm', x: x0, y: c2 + 110, w: dx - x0 - 16, size: 12, line: 16, ta: 'right', c: 'ink', h: V.perfScale });
    s += numSq(P, sec.n, q.night, q.stock);
  } else {                                                // 6: the crowd, with a Door red plank
    s += slot(P, { key: 'divider-crowd', x: 0, y: 0, w: g.w, h: g.footY, bg: q.stage, label: V.crowd, cap: 'bl', draw: (w, h, qq) => crowdArt(w, h, qq) });
    const ph = 248, py = 560, pw = g.right - 84 - 24 - 0;
    s += rect(P, { x: 0, y: py, w: pw, h: ph, bg: q.red });
    const z = Math.min(144, fitW(up(name), pw - x0 - 24));
    s += t(P, { f: 'm', x: x0, y: py + 28, size: 12, c: q.night, h: label });
    s += big(P, { x: x0 - Math.round(z * 0.03), base: py + 64 + CAP * z, size: z, line: z, c: q.night, h: up(name) });
    s += t(P, { f: 'm', x: x0, y: py + ph - 44, w: pw - x0 - 24, size: 12, line: 16, c: q.night, h: pages.map(up).join('  /  ') });
    s += numSq(P, sec.n, q.stock, q.night);
  }
  return dlFrame(P, s, { head: false, ladder });
}

// ---------------------------------------------------------------- who: the bill poster on Door red, the bill full width, the words under it
export function who(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, B = theme.brand, Wd = D.who;
  const P = kit(theme, size, ctx, q.red), g = P.g, ink = P.T.ink;
  const x0 = g.col(0), bw = g.inner, y0 = 128, rh = 100, bill = D.bill;
  const z = Math.min(48, fitW(bill.reduce((a, b) => (b[1].length > a.length ? b[1] : a), ''), bw - 160));
  let s = t(P, { f: 'm', x: x0, y: 100, size: 12, c: ink, h: Wd.top });
  bill.forEach(([tm, act], i) => {
    const y = y0 + i * rh, hl = i === D.headliner, c = hl ? q.stock : ink;
    if (hl) s += rect(P, { x: x0, y, w: bw, h: rh, bg: q.night });
    else s += hr(P, x0, y, bw, ink, 2);
    s += t(P, { f: 'm', x: x0 + 16, base: y + rh / 2 + 4, size: 12, c, h: tm });
    s += dsp(P, { x: x0 + 112, base: y + rh / 2 + 16, size: z, line: z, c, h: act });
  });
  const by = y0 + bill.length * rh;
  s += hr(P, x0, by, bw, ink, 2);
  s += rect(P, { x: x0, y: by + 32, w: 64, h: 64, html: theme.hooks.mark(64, ink, ink, 'wp') });
  s += t(P, { x: x0, y: by + 120, w: bw, size: 24, line: 32, c: ink, h: B.description });
  const ay = by + 120 + 32 * 3 + 32;
  s += hr(P, x0, ay, bw, ink, 2);
  s += t(P, { f: 'm', x: x0, y: ay + 12, size: 12, c: ink, h: Wd.forLabel });
  s += t(P, { x: x0, y: ay + 40, w: bw, size: 24, line: 32, c: ink, h: B.audience });
  s += t(P, { f: 'm', x: x0, y: g.liveBottom - 8, size: 12, c: ink, h: `${Wd.admit}  No. ${String(ctx.folio).padStart(4, '0')}` });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- lines: a wheatpaste poster on a Night wall, the two support lines under it
export function lines(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, B = theme.brand, Ln = D.lines;
  const P = kit(theme, size, ctx, q.night), g = P.g;
  const px = g.col(0), py = 112, pw = g.inner, pad = 32, W = pw - 2 * pad, L = Ln.posterA4, ph = 640;
  const widest = L.reduce((a, b) => (ew(b, 100) > ew(a, 100) ? b : a), '');
  const z = Math.min(fitW(widest, W), Math.floor((ph - pad - 128) / ((L.length - 1) * 0.84 + CAP))), step = Math.round(z * 0.84);
  let s = rect(P, { x: px, y: py, w: pw, h: ph, bg: q.stock });
  const crease = mix(q.stock, q.night, 0.1);
  s += rect(P, { x: px, y: py + 304, w: pw, h: 1, bg: crease }) + rect(P, { x: px + 357, y: py, w: 1, h: ph, bg: crease });
  L.forEach((l, i) => { s += poster(P, { x: px + pad - Math.round(z * 0.03), base: py + pad + CAP * z + i * step, size: z, line: z, c: q.night, h: l }); });
  s += rect(P, { x: px + pad, y: py + ph - 96, w: W, h: 2, bg: q.night }) + rect(P, { x: px + pad, y: py + ph - 72, w: 40, h: 40, html: theme.hooks.mark(40, q.night, q.red, 'pl') });
  s += t(P, { f: 'm', x: px + pad + 56, y: py + ph - 72, size: 12, c: q.S.quiet, h: D.event.room }) + t(P, { f: 'm', x: px + pad + 56, y: py + ph - 52, size: 12, c: q.S.quiet, h: up(Ln.hours) });
  s += tape(P, px + 40, py - 14, 112, q.band) + tape(P, px + pw - 152, py - 14, 112, q.band);
  const w = g.span(3), sy = py + ph + 40;
  B.supports.forEach((sp, i) => {
    const x = g.col(i * 3);
    s += hr(P, x, sy, w, q.S.hair);
    s += dsp(P, { x, y: sy + 20, w, size: 24, line: 32, c: q.stock, h: up(sp.t) });
    s += t(P, { f: 'm', x, y: sy + 20 + 32 * 5 + 12, size: 12, c: 'quiet', h: `${Ln.used} ${up(sp.use)}` });
  });
  s += t(P, { f: 'm', x: g.col(0), y: g.liveBottom - 8, size: 12, c: 'quiet', h: Ln.wall });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- voice: a set list gaffer-taped to the board, the head above it
export function voice(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, V = theme.brand.voice, Vd = D.voice;
  const P = kit(theme, size, ctx, q.band), g = P.g, K = q.B;
  const sx = g.col(0), sw = g.inner, sy = 248, rh = 144, sh = 56 + V.length * rh + 72;
  let s = dsp(P, { x: g.col(0), y: 104, w: g.inner, size: 48, line: 52, c: q.night, h: Vd.head });
  s += rect(P, { x: sx, y: sy, w: sw, h: sh, bg: q.stock, bd: q.S.hair });
  s += t(P, { f: 'm', x: sx + 32, y: sy + 24, size: 12, c: q.N.quiet, h: `${Vd.sheet}. ${D.event.room}, ${D.event.date}` }) + t(P, { f: 'm', right: sx + sw - 32, y: sy + 24, size: 12, c: q.N.quiet, h: D.event.doors });
  V.forEach((v, i) => {
    const y = sy + 56 + i * rh;
    s += hr(P, sx + 32, y, sw - 64, q.N.hair);
    s += t(P, { f: 'm', x: sx + 32, y: y + 30, size: 12, c: q.N.quiet, h: pad2(i + 1) });
    s += t(P, { x: sx + 96, y: y + 20, w: sw - 128, size: 32, line: 40, wt: 500, c: q.night, html: `${esc(v.t)}<div style="font-size:16px;line-height:24px;font-weight:400;color:${q.N.quiet};margin-top:12px">${esc(v.ex)}</div>` });
  });
  const ey = sy + 56 + V.length * rh;
  s += hr(P, sx + 32, ey, sw - 64, q.N.hair);
  s += t(P, { f: 'm', x: sx + 32, y: ey + 28, size: 12, c: q.red, h: Vd.closer });
  s += t(P, { f: 'm', x: sx, y: sy + sh + 24, size: 12, c: K.quiet, h: Vd.note });
  s += tape(P, sx + 56, sy - 14, 128, q.night) + tape(P, sx + sw - 184, sy - 14, 128, q.night);
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- words: the door list on a clipboard, each line over the one struck off it
export function words(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, Wd = D.words, list = theme.brand.words;
  const P = kit(theme, size, ctx, q.stock), g = P.g, steel = mix(q.night, q.stock, 0.5), steelHi = mix(q.night, q.stock, 0.72);
  const bx = g.col(0), by = 92, bw = g.inner, bh = 948;
  let s = rect(P, { x: bx, y: by, w: bw, h: bh, bg: q.band, bd: P.T.hair });
  const sx = bx + 32, sy = 140, sw = bw - 64, hh = 36, rh = 164, tx = sx + 96, tw = sw - 96 - 32;
  s += rect(P, { x: sx, y: sy, w: sw, h: hh + list.length * rh, bg: q.paper, bd: P.T.hair });
  s += t(P, { f: 'm', x: tx, y: sy + 10, size: 12, c: q.N.quiet, h: Wd.on });
  list.forEach((w, i) => {
    const y = sy + hh + i * rh;
    s += hr(P, sx, y, sw, q.N.hair);
    s += rect(P, { x: sx + 32, y: y + 22, w: 28, h: 28, bd: q.night, bw: 2 });
    s += rect(P, { x: sx + 28, y: y + 12, w: 40, h: 40, html: `<svg width="40" height="40" viewBox="0 0 36 36"><path d="M6 20L14 28L31 6" fill="none" stroke="${q.night}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>` });
    s += dsp(P, { x: tx, y: y + 14, w: tw, size: 24, line: 32, c: q.night, html: keep(w.write) });
    s += t(P, { f: 'm', x: tx, y: y + 82, size: 12, c: q.N.quiet, h: Wd.not });
    s += t(P, { x: tx, y: y + 98, w: tw, size: 16, line: 24, c: q.N.quiet, st: 'text-decoration:line-through;text-decoration-thickness:2px;', h: w.not });
    s += t(P, { f: 'm', x: tx, y: y + 134, size: 12, c: q.N.quiet, h: `${Wd.because} ${up(w.why)}` });
  });
  const cx = g.w / 2;
  s += rect(P, { x: cx - 72, y: 80, w: 144, h: 44, bg: steel, bd: P.T.hair }) + rect(P, { x: cx - 56, y: 86, w: 112, h: 10, bg: steelHi }) + rect(P, { x: cx - 40, y: 106, w: 80, h: 6, bg: mix(steel, q.night, 0.4) });
  s += rect(P, { x: cx - 56, y: 124, w: 8, h: 8, r: 4, bg: mix(steel, q.night, 0.4) }) + rect(P, { x: cx + 48, y: 124, w: 8, h: 8, r: 4, bg: mix(steel, q.night, 0.4) });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- mark: the E on its grid, the hand stamp at life size under it
export function mark(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, M = D.mark, G = theme.markGrid, B = theme.brand;
  const P = kit(theme, size, ctx, q.stock), g = P.g, H = 480, mx = g.col(0), my = 96, ink = P.T.ink;
  let s = '';
  for (let i = 0; i <= G.n; i++) { const p = (H / G.n) * i; s += rect(P, { x: mx, y: my + p, w: H, h: 1, bg: 'hair' }) + rect(P, { x: mx + p, y: my, w: 1, h: H, bg: 'hair' }); }
  s += rect(P, { x: mx, y: my, w: H, h: H, html: theme.hooks.mark(H, ink, q.red, 'mk') });
  s += t(P, { f: 'm', x: mx, y: my + H + 16, size: 12, c: 'quiet', h: `${G.n} x ${G.n} grid, unit ${H / G.n} px at ${H} px` });
  s += t(P, { f: 'm', x: mx, y: my + H + 40, w: g.inner, size: 12, c: 'quiet', h: G.note });
  const rx = g.col(4), rw = g.span(2);
  M.rows.forEach(([k, v], i) => { const y = my + i * 96; s += hr(P, rx, y, rw) + t(P, { f: 'm', x: rx, y: y + 16, size: 12, c: 'quiet', h: k }) + t(P, { x: rx, y: y + 40, size: 16, line: 24, wt: 500, c: 'ink', h: v }); });
  const x = g.col(0), w = g.inner, sy = 672, sh = 240;
  s += rect(P, { x, y: sy, w, h: sh, bg: q.band, bd: P.T.hair });
  s += dsp(P, { x: x + 32, base: sy + 32 + 34, size: 48, line: 48, c: q.night, h: '1:1' });
  s += t(P, { f: 'm', x: x + 32, y: sy + 92, w: 200, size: 12, line: 16, c: q.B.quiet, h: M.life });
  const S = 120, SW = 152, hit = (px, py, op) => {
    const m = theme.hooks.mark(56, q.red, q.red, 'st');
    const inner = `<rect x="3" y="3" width="${SW - 6}" height="114" fill="none" stroke="${q.red}" stroke-width="4"/><g transform="translate(${(SW - 56) / 2} 12)">${m}</g><text x="${SW / 2}" y="88" text-anchor="middle" font-family="${esc(theme.fonts.display)}" font-weight="800" font-size="12" fill="${q.red}">${esc(M.stamp[0])}</text><text x="${SW / 2}" y="106" text-anchor="middle" font-family="${esc(theme.fonts.display)}" font-weight="800" font-size="12" fill="${q.red}">${esc(M.stamp[1])}</text>`;
    return svgBox(P, px, py, SW, S, `${INK}<g filter="url(#ink)" opacity="${op}">${inner}</g>`);
  };
  const hy = sy + 48, sx2 = x + w - 32 - SW, sx1 = sx2 - SW - 48;
  s += hit(sx1, hy, 1) + hit(sx2, hy, 0.5);
  s += t(P, { f: 'm', x: sx1, y: hy + S + 14, size: 12, c: q.B.quiet, h: M.hits[0] }) + t(P, { f: 'm', x: sx2, y: hy + S + 14, w: SW + 16, size: 12, c: q.B.quiet, h: M.hits[1] });
  s += t(P, { x: mx, y: sy + sh + 32, w: g.inner, size: 16, line: 24, c: 'ink', h: B.markNote });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- versions: a poster wall of nine, four rows of unequal posters
const WALL = [[0, 0, 2, 280, 'brand', 0], [2, 2, 4, 280, 'dark', 0],
  [1, 0, 2, 160, 'light', 1], [1, 2, 2, 160, 'dark', 1], [1, 4, 2, 160, 'brand', 1],
  [2, 0, 4, 280, 'light', 2], [0, 4, 2, 280, 'dark', 2],
  [2, 0, 4, 160, 'brand', 3], [0, 4, 2, 160, 'light', 3]];
export function versions(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, Vd = D.versions, VG = theme.versionGrounds;
  const P = kit(theme, size, ctx, q.stage), g = P.g, kinds = ['symbol', 'wordmark', 'lockup'];
  let s = '', y = g.liveTop, n = 0;
  [280, 160, 280, 160].forEach((rh, row) => {
    WALL.filter((p) => p[5] === row).forEach(([k, c, span, ph, gk]) => {
      n++;
      const x = g.col(c), w = g.span(span), G = VG[gk], kind = kinds[k];
      const lh = kind === 'symbol' ? Math.min(140, ph - 72) : kind === 'lockup' ? 44 : 46;
      s += rect(P, { x, y, w, h: ph, bg: G.bg, bd: edge(G.bg, q.stage) ? P.T.hair : null });
      s += fitBox(P, x, y + 8, w, ph - 36, logoHtml(P, kind, { h: lh, fg: G.fg, ac: G.ac || G.fg, id: `w${n}` }), w - 40);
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
  const hh = 120, xx = Math.round(hh * 0.62 * 0.72), left = g.col(0), w = g.inner;
  const sq = (pos) => `<div class="a" style="${pos};width:${xx}px;height:${xx}px;background:${P.T.wash};display:flex;align-items:center;justify-content:center;font:12px ${theme.fonts.mono};color:${P.T.quiet}">x</div>`;
  let s = dsp(P, { x: left, y: 96, w, size: Math.min(56, fitW(Sp.head, w - 8)), line: 56, c: 'ink', h: Sp.head });
  s += `<div class="a" style="left:${left}px;top:184px;width:max-content;padding:${xx}px;box-shadow:inset 0 0 0 1px ${P.T.hair}">${sq('left:0;top:0')}${sq('right:0;top:0')}${sq('left:0;bottom:0')}${sq('right:0;bottom:0')}<div style="box-shadow:0 0 0 1px ${P.T.hair};display:block">${logoHtml(P, 'lockup', { h: hh, fg: ink, ac: q.red, id: 'sp' })}</div></div>`;
  const dy = 184 + hh + 2 * xx + 28;
  s += t(P, { x: left, y: dy, w: g.span(5), size: 16, line: 24, c: 'ink', h: Sp.clear });
  s += t(P, { f: 'm', x: left, y: dy + 80, size: 12, c: 'quiet', h: `x = ${xx} px at ${hh} px` });
  const bx = g.col(0), bw = g.inner, tab = 72, sh = 96, y0 = dy + 128, st = 112;
  Sp.strips.forEach(([k, n, u, kind, h], i) => {
    const y = y0 + i * st;
    s += rect(P, { x: bx, y, w: bw - tab, h: sh, bg: q.band }) + rect(P, { x: bx + bw - tab, y, w: tab, h: sh, bg: mix(q.band, q.night, 0.16) });
    for (let k2 = 0; k2 < 3; k2++) s += rect(P, { x: bx + bw - tab + 22 + k2 * 12, y: y + 24, w: 2, h: sh - 48, bg: mix(q.band, q.night, 0.45) });
    s += rect(P, { x: bx + 24, y, w: 360, h: sh, st: 'display:flex;align-items:center;', html: logoHtml(P, kind, { h, fg: q.night, ac: q.red, id: `sm${h}` }) });
    s += t(P, { f: 'm', right: bx + bw - tab - 24, y: y + 20, size: 12, c: q.B.quiet, h: up(k) });
    s += dsp(P, { right: bx + bw - tab - 24, base: y + 72, size: 24, line: 32, c: q.night, h: `${n} ${u}` });
  });
  s += t(P, { f: 'm', x: bx, y: y0 + 4 * st - 8, size: 12, c: 'quiet', h: Sp.strip });
  return dlFrame(P, s, { ladder: true });
}

// ---------------------------------------------------------------- misuse: three faults on the E, one card each, the VOID stamped inside it
export function misuse(theme, size, ctx) {
  const q = pal(theme), D = theme.brand.dl, Mi = D.misuse, M = theme.misuse;
  const P = kit(theme, size, ctx, q.stock), g = P.g, ink = P.T.ink, mh = 200, th = 296, gap = 16, ty = g.liveTop;
  const marks = [
    theme.hooks.mark(mh, ink, q.red, 'f1').replace('cy="15"', 'cy="5"'),
    theme.hooks.mark(mh, ink, M.wrong, 'f2').replace(/<circle cx="45" cy="35" r="5" fill="[^"]+"\/>/, `<circle cx="45" cy="35" r="5" fill="${M.wrong2}"/>`),
    `<svg data-nocheck width="${mh}" height="${mh}" viewBox="0 0 50 50"><text x="0" y="46" textLength="33" lengthAdjust="spacingAndGlyphs" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="66" fill="${ink}">E</text><circle cx="45" cy="15" r="5" fill="${q.red}"/><circle cx="45" cy="35" r="5" fill="${q.red}"/></svg>`,
  ];
  let s = '';
  Mi.faults.forEach((f, i) => {
    const x = g.col(0), w = g.inner, y = ty + i * (th + gap), tx = x + 280, tw = w - 280 - 24;
    s += rect(P, { x, y, w, h: th, bd: 'hair' });
    s += t(P, { f: 'm', x: x + 24, y: y + 20, size: 12, c: 'quiet', h: fill(Mi.tag, { n: pad2(i + 1) }) });
    s += rect(P, { x: x + 40, y: y + 64, w: mh, h: mh, html: marks[i] });
    s += t(P, { x: tx, y: y + 36, w: tw, size: 24, line: 32, wt: 500, c: 'ink', h: f.cap });
    const bh = 104, vz = Math.min(80, fitW(Mi.void, tw - 48));
    s += svgBox(P, tx, y + 128, tw, bh, `${INK}<g filter="url(#ink)"><rect x="2" y="2" width="${tw - 4}" height="${bh - 4}" fill="none" stroke="${q.red}" stroke-width="4"/><text x="${tw / 2}" y="${bh / 2 + vz * 0.34}" text-anchor="middle" font-family="${esc(theme.fonts.display)}" font-weight="800" font-size="${vz}" fill="${q.red}">${esc(Mi.void)}</text></g>`);
    s += t(P, { f: 'm', x: tx, y: y + th - 44, size: 12, c: 'quiet', h: up(f.why) });
  });
  return dlFrame(P, s);
}
