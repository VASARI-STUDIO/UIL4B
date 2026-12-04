// Cullet page layouts, run B: Colour, Type, Graphic system, In use and Close (DIRECTION.md section 3, pages 13 to 34), at 16:9 and A4.
// Every layout is different from its neighbours; the layout name is in each page's comment. Colours come only from the palette (C, read from
// theme.colours) and the roles (theme.roles); the copy that is not on theme.brand is in COPY below.
import { contrast, mix, oklch, ratioText, verdict, rgbText, cmykText, oklchText } from '../../08_v2_book/lib/tones.js';
import { C, rect, t, hr, page, tx, lines, label, labelW, valsOf, stamp, tumbler, slot, adv, wordSvg, step, face, GROUND } from './tokens.js';
import { pageRows } from './cullet.js';

const COPY = {
  palette: 'Two materials and what burns.',
  tints: "Glass is lighter where it's thin. The ramp is the same glass at nine thicknesses.",
  proportion: (n) => `Across the book, Bottle is the ground on ${n} of 34 pages.`,
  colourLine: 'Bottle, Wax, Soot and one pink.',
  typeLine: 'One family for everything people read. A mono only for numbers.',
  faceDetail: { 'Familjen Grotesk': ['Familjen STHLM', 'Google Fonts', 'SIL OFL 1.1', '400, 500, 600, 700'], 'Chivo Mono': ['Omnibus-Type', 'Google Fonts', 'SIL OFL 1.1', '400'] },
  useHead: 'The label is the type specimen.',
  useNotes: [['Wordmark', 'wm'], ['Number', 'Chivo Mono, set right'], ['Scent', 'Familjen Grotesk 600'], ['Values', 'vals'], ['Padding', '3 mm on every side']],
  scaleRows: [['D1', 'Refill'], ['D2', 'Fig leaf'], ['D3', 'Green tomato and cedar'], ['TEXT', 'Trim the wick to 5 mm before you light it.'], ['SMALL', 'Poured in Marrickville'], ['VAL', '300 g  about 60 h  Batch 1127']],
  rules: ['One label per object.', 'A third of the way up, on glass.', 'Three rows, always real data.', 'No shadow, border or rounded corner.'],
  imagery: ['Light: one window or one flame.', 'Glass: always in frame, always Bottle.', 'People: hands and backs, working.'],
  credit: 'Photographs illustrative.',
  digital: [['Bar', 'Wordmark left, bag right.'], ['Product', 'The glass on Bottle, label legible.'], ['Size picker', 'S, M, L with hours under each.'], ['Add to cart', 'Pink fill, Soot text. Current size: Soot outline 2 px, never a side stripe.']],
  print: [['Label', '90 x 30 mm, uncoated pale pink 120 gsm, Soot only'], ['Refill box', '85 x 85 x 60 mm, uncoated Bottle board, Pink label'], ['Care card', 'A7, Wax 300 gsm, Soot only']],
  social: 'Post the glass, the batch or the Saturday. One pink post in six.',
  posts: { batch: 'Batch 1131 is in.', sat: 'Refills this Saturday, 10 to 3.', back: 'No. 2 Hinoki is back.' },
  summary: 'Cullet on one sheet',
  contact: { head: 'Bring the glass back on Saturday.', when: 'Saturdays 10 to 3', where: 'Marrickville, Sydney' },
};
const SIZES = [['S', '140 g', '70 x 65 mm', 70, 65, 5, 'Neroli', 1133], ['M', '300 g', '95 x 80 mm', 95, 80, 4, 'Smoke', 1127], ['L', '600 g', '120 x 100 mm', 120, 100, 6, 'Bay', 1134]];

const inkOn = (hex) => (contrast(C.soot, hex) >= contrast(C.wax, hex) ? C.soot : C.wax);
const vt = (P, k, o) => tx(P, k, { ...o, st: 'transform-origin:0 0;transform:rotate(-90deg);' });
const svgAt = (P, x, y, w, h, inner) => rect(P, { x, y, w, h, html: `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="overflow:visible">${inner}</svg>` });
const baseAt = (P, k, y) => { const s = step(P, k), font = face(P.theme, s.f, s.wt), h = font.tables.hhea, u = font.unitsPerEm, a = Math.round((h.ascender / u) * s.size), d = Math.round((-h.descender / u) * s.size); return y + Math.floor((s.line - (a + d)) / 2) + a; };
const bleedText = (P, o) => tx(P, 'D1', { ...o, line: o.size, h: '', html: `<span data-bleed>${o.text}</span>` });
const share = (th) => th.colours.reduce((a, c) => a + c.share, 0);

// ---------------------------------------------------------------- 13 open-colour. Layout: pink field
export const openColour = page('pink', (P, L) => {
  const a4 = L.a4;
  let s = tx(P, 'D1', { x: 40, base: a4 ? 1060 : 640, c: 'ink', h: 'Colour' });
  s += a4 ? pageRows(P, 40, 112, 26, 'ink') : pageRows(P, L.cb(5, 1).x, 112, 26, 'ink');
  s += lines(P, 'D3', COPY.colourLine, a4 ? 400 : L.cb(5, 3).w, { x: a4 ? 40 : L.cb(5, 1).x, base: a4 ? 800 : 440, c: 'ink' }).html;
  return s;
});

// ---------------------------------------------------------------- 14 palette. Layout: slabs by share
export const palette = page('wax', (P, L) => {
  const th = P.theme, cs = th.colours, a4 = L.a4, tot = share(th);
  let s = tx(P, 'TEXT', { x: 40, base: 96, c: 'ink', h: COPY.palette });
  const long = a4 ? 860 : 1200, y0 = a4 ? 130 : 120, bar = a4 ? 0 : 350;
  let at = 0;
  cs.forEach((c, i) => {
    const sz = i === cs.length - 1 ? long - at : Math.round((c.share / tot) * long), ik = inkOn(c.hex), pct = `${Math.round((c.share / tot) * 100)}%`;
    const isWax = c.hex.toUpperCase() === C.wax;
    if (!a4) {
      const x = 40 + at;
      s += rect(P, { x, y: y0, w: sz, h: bar, bg: c.hex });
      if (isWax) s += rect(P, { x, y: y0, w: sz, h: bar, bd: C.seam });
      if (sz >= 140) { s += tx(P, 'D3', { x: x + 16, base: y0 + 48, c: ik, h: c.name }) + tx(P, 'VAL', { x: x + 16, base: y0 + bar - 34, c: ik, h: c.hex }) + tx(P, 'VAL', { x: x + 16, base: y0 + bar - 16, c: ik, h: pct }); }
      else { s += vt(P, 'SMALL', { x: x + 12, y: y0 + bar - 16, c: ik, h: c.name }) + vt(P, 'VAL', { x: x + 34, y: y0 + bar - 16, c: ik, h: c.hex }); }
      const ry = 500 + i * 24;
      s += hr(P, 40, ry, 1200) + tx(P, 'SMALL', { x: 40, base: ry + 17, c: 'ink', h: c.name }) + tx(P, 'SMALL', { x: 150, base: ry + 17, c: 'quiet', h: c.role });
      [[600, c.hex], [682, `rgb ${rgbText(c.hex)}`], [822, `cmyk ${cmykText(c.hex)}`], [962, `oklch ${oklchText(c.hex)}`]].forEach(([x2, v]) => { s += tx(P, 'VAL', { x: x2, base: ry + 17, c: 'ink', h: v }); });
    } else {
      const y = y0 + at;
      s += rect(P, { x: 40, y, w: 714, h: sz, bg: c.hex });
      if (isWax) s += rect(P, { x: 40, y, w: 714, h: sz, bd: C.seam });
      s += tx(P, sz < 60 ? 'SMALL' : 'D3', { x: 56, base: y + (sz < 60 ? sz / 2 + 5 : 46), c: ik, h: c.name });
      if (sz >= 100) s += lines(P, 'SMALL', c.role, 260, { x: 56, base: y + 74, c: ik }).html;
      const vy = y + Math.round((sz - 34) / 2) + 13;
      s += tx(P, 'VAL', { x: 400, base: vy, c: ik, h: `${c.hex}   rgb ${rgbText(c.hex)}   ${pct}` }) + tx(P, 'VAL', { x: 400, base: vy + 18, c: ik, h: `cmyk ${cmykText(c.hex)}   oklch ${oklchText(c.hex)}` });
    }
    at += sz;
  });
  return s;
});

// ---------------------------------------------------------------- 15 system. Layout: one page, two themes
const leaders = (P, x, y, w, h, pts, c) => svgAt(P, x, y, w, h, pts.map((p) => `<polyline points="${p.map(([a, b]) => `${a - x},${b - y}`).join(' ')}" fill="none" stroke="${c}" stroke-width="1"/>`).join(''));
function screen(P, x, y, w, R) {
  const k = w / 390, h = Math.round((w * 512) / 312), th = P.theme, g = Math.round(16 * k);
  let s = rect(P, { x, y, w, h, bg: R.surface, bd: R.border });
  const wm = wordSvg(th, 'cullet', 18, R.text, {});
  s += rect(P, { x: x + g, y: y + Math.round(13 * k) + 4, w: wm.w, h: 18, html: wm.svg }) + tx(P, 'SMALL', { right: x + w - g, base: y + Math.round(31 * k) + 2, c: R.text, h: 'Bag (1)' });
  const barY = y + Math.round(46 * k);
  s += rect(P, { x, y: barY, w, h: 1, bg: R.border });
  const py = barY + g, ph = Math.round(190 * k) + 20, pw = w - 2 * g;
  s += rect(P, { x: x + g, y: py, w: pw, h: ph, bg: R.raised });
  const tw = Math.round(pw * 0.42), thh = Math.round(tw * 1.1);
  s += tumbler(P, x + g + Math.round((pw - tw) / 2), py + Math.round((ph - thh) / 2), tw, thh, { label: { no: 'No. 4', scent: 'Smoke', vals: valsOf('M', 1127, '27.11.26') }, k: Math.round(tw * 0.82) / 588 });
  const ny = py + ph + 30;
  s += tx(P, 'TEXT', { x: x + g, base: ny, c: R.text, h: 'No. 4 Smoke', wt: 600 }) + tx(P, 'SMALL', { x: x + g, base: ny + 22, c: R.quiet, h: 'birch tar, black tea, leather' });
  const by = ny + 40, bw = Math.round((pw - 2 * 8) / 3), bh = Math.round(46 * k) + 8;
  [['S', '30 h'], ['M', '60 h'], ['L', '110 h']].forEach(([n, hr_], i) => {
    const bx = x + g + i * (bw + 8), cur = n === 'M';
    s += rect(P, { x: bx, y: by, w: bw, h: bh, bd: cur ? R.text : R.border, bw: cur ? 2 : 1 });
    s += tx(P, 'SMALL', { x: bx + 10, base: by + 20, c: R.text, h: n }) + tx(P, 'VAL', { x: bx + 10, base: by + 38, c: R.quiet, h: hr_ });
  });
  const cy = by + bh + 14, ch = Math.round(46 * k) + 6;
  s += rect(P, { x: x + g - 3, y: cy - 3, w: pw + 6, h: ch + 6, bd: R.focus, bw: 2 });
  s += rect(P, { x: x + g, y: cy, w: pw, h: ch, bg: R.action });
  s += tx(P, 'SMALL', { x: x + g, w: pw, ta: 'center', base: cy + ch / 2 + 5, c: R.actionLabel, h: 'Add to cart, $64', wt: 600 });
  // anchors on the screen's right edge for the eight tokens
  const A = [y + 6, py + 14, ny - 8, ny + 14, barY, cy + ch / 2, cy + ch / 2 + 6, cy - 6];
  return { html: s, A, h };
}
export const system = page('wax', (P, L) => {
  const th = P.theme, a4 = L.a4, RD = th.roles.dark, RL = th.roles.light;
  const names = ['Ground', 'Raised', 'Text', 'Quiet', 'Seam', 'Action', 'Action text', 'Focus'];
  const vals = (R) => [[R.surface, null], [R.raised, R.surface], [R.text, R.surface], [R.quiet, R.surface], [R.border, R.surface], [R.action, R.surface], [R.actionLabel, R.action], [R.focus, R.surface]];
  let s = '';
  const half = (R, x, y, w, lx, ly, pitch, ink, quiet, lc) => {
    const sc = screen(P, x, y, w, R), v = vals(R);
    s += sc.html;
    v.forEach(([hex, on], i) => {
      const ry = ly + i * pitch, ax = x + w;
      s += tx(P, 'VAL', { x: lx, base: ry + 12, c: quiet, h: String(i + 1) }) + tx(P, 'SMALL', { x: lx + 24, base: ry + 12, c: ink, h: names[i] });
      s += tx(P, 'VAL', { x: lx + 24, base: ry + 30, c: quiet, h: `${hex}${on ? '  ' + ratioText(hex, on) : ''}` });
      s += leaders(P, ax, Math.min(sc.A[i], ry + 8), lx - ax, Math.abs(sc.A[i] - ry - 8) + 1, [[[ax, sc.A[i]], [ax + 14, sc.A[i]], [lx - 10, ry + 8], [lx - 4, ry + 8]]], lc);
    });
  };
  if (!a4) {
    s += rect(P, { x: 0, y: 0, w: 640, h: 720, bg: C.bottle });
    half(RD, 40, 104, 312, 410, 120, 62, RD.text, RD.quiet, C.bottleHair);
    half(RL, 680, 104, 312, 1050, 120, 62, RL.text, RL.quiet, C.seam);
  } else {
    s += rect(P, { x: 0, y: 0, w: 794, h: 561, bg: C.bottle });
    half(RD, 40, 70, 260, 350, 100, 52, RD.text, RD.quiet, C.bottleHair);
    half(RL, 40, 611, 260, 350, 641, 52, RL.text, RL.quiet, C.seam);
  }
  return s;
}, { headInk: () => C.glass });

// ---------------------------------------------------------------- 16 tints. Layout: glass thickness
export const tints = page('wax', (P, L) => {
  const a4 = L.a4, light = mix(C.glass, C.wax, 0.6), pk = [mix(C.pink, C.wax, 0.75), mix(C.pink, C.wax, 0.4), C.pink, mix(C.pink, C.bottle, 0.2), mix(C.pink, C.bottle, 0.4)];
  const bs = Array.from({ length: 9 }, (_, i) => mix(light, C.bottle, i / 8));
  let s = '';
  const run = (arr, x0, y, w, h, total, baseI, hexY) => arr.forEach((c, i) => {
    const x = x0 + Math.round((i * total) / arr.length), w2 = (i === arr.length - 1 ? x0 + total : x0 + Math.round(((i + 1) * total) / arr.length)) - x;
    s += rect(P, { x, y, w: w2, h, bg: c }) + tx(P, 'VAL', { x: x + 4, base: hexY, c: 'ink', h: c });
    if (i === baseI) s += rect(P, { x: x + 4, y: hexY + 6, w: Math.round(adv(P.theme, 'm', 400, c, 13)), h: 2, bg: C.soot });
  });
  if (!a4) {
    run(bs, 40, 160, 133, 200, 1200, 8, 384); run(pk, 40, 440, 240, 120, 1200, 2, 584);
    s += tx(P, 'TEXT', { x: 40, base: 650, c: 'ink', h: COPY.tints });
  } else {
    run(bs, 40, 140, 79, 330, 714, 8, 500); run(pk, 40, 600, 142, 200, 714, 2, 830);
    s += lines(P, 'TEXT', COPY.tints, 560, { x: 40, base: 960, c: 'ink' }).html;
  }
  return s;
});

// ---------------------------------------------------------------- 17 wheel. Layout: hue arc
export const wheel = page('bottle', (P, L) => {
  const th = P.theme, a4 = L.a4, cs = th.colours.map((c) => ({ ...c, o: oklch(c.hex) })), glass = C.glass;
  const R = a4 ? 300 : 285, cx = a4 ? 397 : 950, cy = a4 ? 820 : 620, cmax = 0.06, RL = R + 24;
  const at = (r, deg) => [cx + r * Math.cos((deg * Math.PI) / 180), cy - r * Math.sin((deg * Math.PI) / 180)];
  let svg = `<line x1="${R}" y1="${R}" x2="${3 * R}" y2="${R}" stroke="${glass}" stroke-width="1" transform="translate(${-R},0)"/>`;
  let s = '';
  [1 / 3, 2 / 3, 1].forEach((f, i) => { const r = R * f; svg += `<path d="M ${R - r} ${R} A ${r} ${r} 0 0 1 ${R + r} ${R}" fill="none" stroke="${glass}" stroke-width="1" opacity="${i === 2 ? 1 : 0.6}"/>`; });
  s += svgAt(P, cx - R, cy - R, 2 * R, R + 1, svg);
  [1 / 3, 2 / 3, 1].forEach((f) => { s += tx(P, 'VAL', { x: Math.round(cx + R * f - 44), base: cy + 20, c: 'quiet', h: `c ${(cmax * f).toFixed(2)}` }); });
  s += tx(P, 'VAL', { x: cx - R, base: cy + 20, c: 'quiet', h: 'hue 180' }) + tx(P, 'VAL', { right: cx + R, base: cy + 38, c: 'quiet', h: 'hue 0' });
  const ord = cs.slice().sort((a, b) => a.o.h - b.o.h);
  let la = ord.map((c) => c.o.h);
  for (let i = 1; i < la.length; i++) la[i] = Math.max(la[i], la[i - 1] + 15);
  for (let i = la.length - 2; i >= 0; i--) la[i] = Math.min(la[i], la[i + 1] - 15);
  const lead = [];
  ord.forEach((c, i) => {
    const d = at(Math.min(1, c.o.c / cmax) * R, c.o.h), rim = at(R + 8, c.o.h), lab = at(RL - 14, la[i]), tp = at(RL, la[i]);
    lead.push([d, rim, lab]);
    s += rect(P, { x: d[0] - 6, y: d[1] - 6, w: 12, h: 12, bg: c.hex, bd: glass, r: 6 });
    const w = adv(th, 'b', 500, c.name, 13, 0.01);
    s += tx(P, 'SMALL', { x: Math.round(tp[0] - w / 2), base: Math.round(tp[1] + 4), c: 'ink', h: c.name });
  });
  const x0 = cx - RL - 20, y0 = cy - RL - 20, W = 2 * RL + 40, H = RL + 40;
  s += svgAt(P, x0, y0, W, H, lead.map((p) => `<polyline points="${p.map(([a, b]) => `${(a - x0).toFixed(1)},${(b - y0).toFixed(1)}`).join(' ')}" fill="none" stroke="${glass}" stroke-width="1"/>`).join(''));
  const neut = ord.filter((c) => c.o.c < 0.025), chrom = ord.filter((c) => c.o.c >= 0.025), hp = Math.round(chrom[0].o.h), hb = Math.round(ord[ord.length - 1].o.h);
  const hn = neut.map((c) => c.o.h), pink = cs.slice().sort((a, b) => b.o.c - a.o.c)[0], green = chrom.filter((c) => c !== pink);
  const gh = green.map((c) => Math.round(c.o.h));
  const stm = `The four neutrals, ${neut.map((c) => c.name).join(', ')}, all lean to hue ${Math.round(Math.min(...hn))} to ${Math.round(Math.max(...hn))}, so none of them is a flat grey. ${green.map((c) => c.name).join(' and ')} sit at ${gh.join(' and ')}. ${pink.name} is the only colour on the other side, ${Math.round(Math.abs(pink.o.h - green[0].o.h))} degrees away at ${Math.round(pink.o.h)}.`;
  const sx = 40, sw = a4 ? 420 : 435, sy = a4 ? 150 : 150;
  const st = lines(P, 'TEXT', stm, sw, { x: sx, base: sy, c: 'ink' });
  s += st.html;
  cs.forEach((c, i) => { s += tx(P, 'VAL', { x: sx, base: st.last + 56 + i * 24, c: 'quiet', h: `${c.name.padEnd(7, ' ').replace(/ /g, ' ')} hue ${String(Math.round(c.o.h)).padStart(3, ' ')}   c ${c.o.c.toFixed(3)}` }); });
  return s;
});

// ---------------------------------------------------------------- 18 pairs. Layout: the label on three grounds
export const pairs = page('bottle', (P, L) => {
  const a4 = L.a4, cs = P.theme.colours;
  const pinkQuiet = C.ink.pink.quiet;
  const G = [
    { name: 'Bottle', bg: C.bottle, rows: [[C.wax, 'Wax'], [C.glass, 'Glass'], [C.pink, 'Pink']] },
    { name: 'Wax', bg: C.wax, rows: [[C.soot, 'Soot'], [C.smoke, 'Smoke'], [C.seam, 'Seam']] },
    { name: 'Pink', bg: C.pink, rows: [[C.soot, 'Soot'], [pinkQuiet, 'Soot, softened'], [C.bottle, 'Bottle']] },
  ];
  const box = a4 ? [[0, 0, 794, 470], [0, 470, 794, 320], [0, 790, 794, 333]] : [[0, 0, 640, 720], [640, 0, 318, 720], [958, 0, 322, 720]];
  let s = '';
  G.forEach((g, gi) => {
    const [bx, by, bw, bh] = box[gi], ink = gi === 1 ? C.soot : gi === 2 ? C.soot : C.wax, q = gi === 0 ? C.glass : gi === 1 ? C.smoke : C.ink.pink.quiet;
    if (gi) s += rect(P, { x: bx, y: by, w: bw, h: bh, bg: g.bg });
    if (!a4) {
      s += tx(P, 'SMALL', { x: bx + 40, base: 104, c: q, h: `On ${g.name}` });
      g.rows.forEach(([c, nm], i) => {
        const y = 140 + i * 120, r = contrast(c, g.bg);
        s += tx(P, 'D3', { x: bx + 40, base: y + 36, c, h: ['Smoke', 'Clay', 'Neroli'][i] });
        s += tx(P, 'VAL', { x: bx + 40, base: y + 64, c: q, h: `${nm}  ${c}  ${ratioText(c, g.bg)}` }) + tx(P, 'VAL', { x: bx + 40, base: y + 84, c: q, h: verdict(r) === 'Not for text' || r < 3 ? 'not for text' : r >= 4.5 ? 'any size' : '18 px and up' });
      });
      s += tx(P, 'VAL', { x: bx + 40, base: 640, c: q, h: `Ground  ${g.bg}` });
    } else {
      const cw = Math.floor((714 - 2 * 22) / 3);
      s += tx(P, 'SMALL', { x: 40, base: by + 56, c: q, h: `On ${g.name}` });
      g.rows.forEach(([c, nm], i) => {
        const x = 40 + i * (cw + 22), y = by + 96, r = contrast(c, g.bg);
        s += tx(P, 'D3', { x, base: y + 32, c, h: ['Smoke', 'Clay', 'Neroli'][i] });
        s += tx(P, 'VAL', { x, base: y + 60, c: q, h: nm }) + tx(P, 'VAL', { x, base: y + 78, c: q, h: `${c}  ${ratioText(c, g.bg)}` });
        s += tx(P, 'VAL', { x, base: y + 96, c: q, h: r < 3 ? 'not for text' : r >= 4.5 ? 'any size' : '18 px and up' });
      });
    }
  });
  // the one approved placement: an S label on Bottle
  s += a4 ? label(P, 40, 330, labelW(P, 4), { no: 'No. 5', scent: 'Neroli', vals: valsOf('S', 1133, '02.12.26'), size: 32 }) : label(P, 40, 528, 282, { no: 'No. 5', scent: 'Neroli', vals: valsOf('S', 1133, '02.12.26') });
  return s;
});

// ---------------------------------------------------------------- 19 proportion. Layout: the tumbler at share
export const proportion = page('wax', (P, L) => {
  const th = P.theme, a4 = L.a4, tw = a4 ? 300 : 360, thh = Math.round(tw * 1.1889), tx0 = 40, ty0 = a4 ? 140 : 160;
  let s = tumbler(P, tx0, ty0, tw, thh, { label: { no: 'No. 4', scent: 'Smoke', vals: valsOf('M', 1127, '27.11.26') } });
  // the shares are measured from the drawing's own geometry (tumbler() in tokens.js)
  const lw = Math.round(tw * 0.82), waxA = (tw - 6) * Math.round(thh * 0.07), lblA = lw * Math.round(lw / 3), hiA = 2 * Math.round(thh * 0.6), tot = tw * thh;
  const parts = [['Bottle', C.bottle, tot - waxA - lblA - hiA], ['Pink', C.pink, lblA], ['Wax', C.wax, waxA], ['Glass', mix(C.bottle, C.wax, 0.35), hiA]];
  const nBottle = Object.values(GROUND).filter((g) => g === 'bottle').length, rx = a4 ? 380 : 652, rw = a4 ? 374 : 588;
  s += lines(P, 'D3', COPY.proportion(nBottle), rw, { x: rx, base: a4 ? 180 : 200, c: 'ink' }).html;
  const k = a4 ? 2.4 : 4, y0 = a4 ? 380 : 340;
  parts.forEach(([nm, c, a], i) => {
    const y = y0 + i * 56, pc = (a / tot) * 100;
    s += tx(P, 'SMALL', { x: rx, base: y + 14, c: 'ink', h: nm });
    s += rect(P, { x: rx + 80, y, w: Math.max(2, Math.round(pc * k)), h: 18, bg: c, bd: nm === 'Wax' ? C.seam : undefined });
    s += tx(P, 'VAL', { x: rx + 80 + Math.max(2, Math.round(pc * k)) + 10, base: y + 14, c: 'quiet', h: `${pc.toFixed(1)}%` });
  });
  s += lines(P, 'VAL', `Shares of the drawing, ${tw} x ${thh} px. Soot sets the type on the label.`, rw, { x: rx, base: y0 + 4 * 56 + 16, c: 'quiet' }).html;
  return s;
});

// ---------------------------------------------------------------- 20 open-type. Layout: specimen bleed
export const openType = page('bottle', (P, L) => {
  const a4 = L.a4;
  let s = bleedText(P, { text: 'No. 4', size: a4 ? 420 : 520, x: a4 ? 150 : 499, base: a4 ? 900 : 640, c: C.glass });
  s += tx(P, 'D2', { x: 40, base: 112, c: 'ink', h: 'Type' });
  s += a4 ? pageRows(P, 40, 188, 26, 'ink') : pageRows(P, 40, 400, 26, 'ink');
  return s;
});

// ---------------------------------------------------------------- 21 faces. Layout: name boards
export const faces = page('wax', (P, L) => {
  const th = P.theme, a4 = L.a4, fi = th.faceInfo;
  let s = tx(P, 'D1', { x: 40, base: a4 ? 200 : 248, c: 'ink', h: 'Familjen' }) + tx(P, 'D1', { x: 40, base: a4 ? 304 : 392, c: 'ink', h: 'Grotesk' });
  const rx = a4 ? 40 : L.cb(6, 1).x, rw = a4 ? 714 : L.cb(6, 2).w, y0 = a4 ? 480 : 140;
  s += tx(P, 'D3', { x: rx, base: y0, c: 'ink', h: 'Chivo Mono', f: 'm', wt: 400, ls: 0 });
  fi.forEach((f, i) => {
    const d = COPY.faceDetail[f.family] || [], yy = y0 + 56 + i * (a4 ? 150 : 170);
    s += hr(P, rx, yy, rw) + tx(P, 'SMALL', { x: rx, base: yy + 28, c: 'ink', h: f.family });
    [['designer', d[0]], ['source', d[1]], ['licence', d[2]], ['weights', d[3]]].forEach(([k, v], j) => { s += tx(P, 'VAL', { x: rx, base: yy + 52 + j * 18, c: 'quiet', h: `${k.padEnd(9, ' ').replace(/ /g, ' ')}${v}` }); });
  });
  s += lines(P, 'TEXT', COPY.typeLine, a4 ? 560 : 588, { x: 40, base: a4 ? 420 : 600, c: 'ink' }).html;
  return s;
});

// ---------------------------------------------------------------- 22 weights. Layout: one word, three weights
export const weights = page('bottle', (P, L) => {
  const th = P.theme, a4 = L.a4, sz = a4 ? 96 : 120, W = [[400, 'label body, web text'], [600, 'names, headings'], [700, 'wordmark, cover']];
  let s = '';
  W.forEach(([w, use], i) => {
    const b = a4 ? 230 + i * 150 : 200 + i * 160;
    s += tx(P, 'D1', { size: sz, line: sz, wt: w, x: 40, base: b, c: 'ink', h: 'Refill' });
    s += tx(P, 'VAL', { x: a4 ? 420 : L.cb(4, 1).x, base: b, c: 'quiet', h: `${w}  ${use}` });
  });
  const cx = a4 ? 40 : L.cb(6, 1).x, cy = a4 ? 740 : 170;
  th.chars.forEach((row, i) => { s += lines(P, 'SMALL', row, a4 ? 714 : 282, { x: cx, base: cy + i * (a4 ? 40 : 46), c: 'quiet' }).html; });
  return s;
});

// ---------------------------------------------------------------- 23 scale. Layout: ladder of real lines
export const scale = page('wax', (P, L) => {
  const a4 = L.a4, hs = a4 ? [136, 88, 72, 54, 46, 42] : [176, 104, 72, 54, 46, 42], names = { D1: 'D1', D2: 'D2', D3: 'D3', TEXT: 'Text', SMALL: 'Small', VAL: 'Value' };
  let y = a4 ? 100 : 96, s = '';
  COPY.scaleRows.forEach(([k, text], i) => {
    const st = step(P, k), ty = y + hs[i] - 10 - st.line, bs = baseAt(P, k, ty);
    s += hr(P, 40, y, L.R - 40);
    s += tx(P, k, { x: 40, y: ty, c: 'ink', h: text });
    const spec = `${names[k]}  ${st.size} / ${st.line} / ${st.wt}${st.ls ? '  ' + st.ls + 'em' : ''}`;
    s += a4 ? tx(P, 'VAL', { right: L.R, base: bs, c: 'quiet', h: spec }) : tx(P, 'VAL', { x: L.cb(6, 1).x, base: bs, c: 'quiet', h: spec });
    y += hs[i];
  });
  return s + hr(P, 40, y, L.R - 40);
}, { ladder: true });

// ---------------------------------------------------------------- 24 type-use. Layout: label at 4x with callouts
export const typeUse = page('bottle', (P, L) => {
  const th = P.theme, a4 = L.a4, w = a4 ? 714 : 894, k = w / 588, lx = 40, ly = a4 ? 200 : 200, h = Math.round(w / 3), pad = Math.round((w * 3) / 90);
  let s = tx(P, 'D3', { x: 40, base: a4 ? 120 : 120, c: 'ink', h: COPY.useHead });
  const wmw = adv(th, 'd', 700, 'cullet', 18 * k, -0.03), mm = wmw / (w / 90), pt = ((13 / 588) * 90) / 0.3528;
  s += label(P, lx, ly, w, { no: 'No. 4', scent: 'Smoke', vals: valsOf('L', 1127, '27.11.26'), k });
  const notes = COPY.useNotes.map(([n, d]) => [n, d === 'wm' ? `Familjen Grotesk 700, ${mm.toFixed(0)} mm wide` : d === 'vals' ? `Chivo Mono, ${pt.toFixed(1)} pt on the real label` : d]);
  if (!a4) {
    const r1 = ly + pad + 15 * k, mid = ly + h / 2 - 2, r3 = ly + h - pad - 4 * k, gx = 934, ex = 958;
    const ys = [ly - 32, r1 - 8, mid, r3 - 6, ly + h + 28];
    let svg = '';
    const g = C.glass, so = C.soot;
    // 1 wordmark: up and across; 2 number, 3 scent, 4 values: straight across; 5 padding: a bracket under the label
    const lead = [[[lx + pad + wmw / 2, ly + pad + 2], [lx + pad + wmw / 2, ly - 32], [ex, ly - 32]], [[lx + w - pad, r1 - 8], [gx + 24, r1 - 8]], [[lx + pad + 330, mid], [gx + 24, mid]], [[lx + pad + 560, r3 - 6], [gx + 24, r3 - 6]], [[lx, ly + h + 28], [lx + pad, ly + h + 28]], [[lx + pad, ly + h + 28], [ex, ly + h + 28]]];
    lead.forEach((p, i) => { svg += `<polyline points="${p.map(([a, b]) => `${(a - 40).toFixed(1)},${(b - 120).toFixed(1)}`).join(' ')}" fill="none" stroke="${i && i < 4 ? g : g}" stroke-width="1"/>`; });
    s += svgAt(P, 40, 120, 960, 480, svg);
    notes.forEach(([n, d], i) => { s += tx(P, 'SMALL', { x: 970, base: ys[i] + 4, c: 'ink', h: n }) + tx(P, 'VAL', { x: 970, base: ys[i] + 22, c: 'quiet', h: d }); });
  } else {
    notes.forEach(([n, d], i) => {
      const y = 560 + i * 72;
      s += hr(P, 40, y, 714, 'hair') + tx(P, 'SMALL', { x: 40, base: y + 28, c: 'ink', h: n }) + tx(P, 'VAL', { x: 40, base: y + 50, c: 'quiet', h: d });
    });
  }
  return s;
});

// ---------------------------------------------------------------- 25 open-graphic. Layout: label alone
export const openGraphic = page('bottle', (P, L) => {
  const a4 = L.a4, lw = labelW(P, a4 ? 4 : 4);
  let s = label(P, a4 ? 40 : L.cb(1, 1).x, a4 ? 400 : 262, lw, { no: 'No. 6', scent: 'Bay', vals: valsOf('L', 1134, '03.12.26') });
  s += tx(P, 'D2', { x: 40, base: a4 ? 1060 : 640, c: 'ink', h: 'Graphic system' });
  s += a4 ? pageRows(P, 40, 112, 26, 'ink') : pageRows(P, L.cb(6, 1).x, 112, 26, 'ink');
  return s;
});

// ---------------------------------------------------------------- 26 device. Layout: three sizes on three tumblers
export const device = page('wax', (P, L) => {
  const a4 = L.a4, sc = a4 ? 2.6 : 3.6, base = a4 ? 560 : 560, xs = a4 ? [40, 247, 493] : [40, 360, 770];
  let s = hr(P, 40, base, L.R - 40, 'seam');
  SIZES.forEach(([sz, wax, dim, hmm, wmm, no, scent, batch], i) => {
    const w = Math.round(wmm * sc), h = Math.round(hmm * sc), lw = Math.round(w * 0.82);
    s += tumbler(P, xs[i], base - h, w, h, { label: { no: `No. ${no}`, scent, vals: valsOf(sz, batch, '03.12.26') }, k: lw / 588 });
    s += tx(P, 'VAL', { x: xs[i], base: base + 40, c: 'quiet', h: `${wax}  ${dim}  label ${sz}` });
  });
  if (!a4) COPY.rules.forEach((r, i) => { s += tx(P, 'TEXT', { x: 40, base: 130 + i * 36, c: 'ink', h: r }); });
  else COPY.rules.forEach((r, i) => { s += tx(P, 'D3', { x: 40, base: 800 + i * 64, c: 'ink', h: r }); });
  return s;
});

// ---------------------------------------------------------------- 27 grid. Layout: two grids drawn
function drawGrid(P, x, y, s, g, ink, fill) {
  const W = g.W * s, H = g.H * s;
  let out = rect(P, { x, y, w: Math.round(W), h: Math.round(H), bd: ink });
  for (let i = 0; i < g.n; i++) out += rect(P, { x: Math.round(x + (g.M + i * (g.cw + g.gut)) * s), y: Math.round(y + g.M * s), w: Math.round(g.cw * s), h: Math.round((g.H - 2 * g.M) * s), bg: fill });
  (g.rows || []).forEach((r) => { out += rect(P, { x: Math.round(x + g.M * s), y: Math.round(y + r * s), w: Math.round((g.W - 2 * g.M) * s), h: 1, bg: ink }); });
  return out;
}
export const grid = page('bottle', (P, L) => {
  const a4 = L.a4, fill = C.bottleRaised, ink = C.bottleHair, q = 'quiet';
  const wide = { W: 1280, H: 720, M: 40, n: 8, cw: 129, gut: 24, rows: [40, 182, 206, 348, 372, 514, 538, 680] };
  const a4g = { W: 794, H: 1123, M: 40, n: 4, cw: 162, gut: 22, rows: [] };
  let s = '';
  if (!a4) {
    const sc = 0.6, gx = 40, gy = 110;
    s += drawGrid(P, gx, gy, sc, wide, C.glass, fill);
    s += tx(P, 'VAL', { x: gx + 8, base: gy - 10, c: q, h: '40' }) + tx(P, 'VAL', { x: gx + 24 + 8, base: gy - 10, c: q, h: '129' }) + tx(P, 'VAL', { x: gx + 24 + 77 + 2, base: gy - 26, c: q, h: '24' });
    s += tx(P, 'VAL', { x: gx, base: gy + 432 + 28, c: q, h: '1280 x 720 px   margin 40   8 columns of 129   gutter 24' }) + tx(P, 'VAL', { x: gx, base: gy + 432 + 48, c: q, h: '4 rows of 142   gutter 24   baseline 8' });
    const lx = 850, ly = 170, k = 4;
    s += rect(P, { x: lx, y: ly, w: 360, h: 120, bg: C.pink, cls: 'label' }) + rect(P, { x: lx + 12, y: ly + 12, w: 336, h: 96, bd: C.soot, st: 'opacity:.55;' }) + rect(P, { x: lx + 12, y: ly + 12 + 32, w: 336, h: 1, bg: C.soot, st: 'opacity:.55;' }) + rect(P, { x: lx + 12, y: ly + 12 + 68, w: 336, h: 1, bg: C.soot, st: 'opacity:.55;' });
    s += tx(P, 'VAL', { x: lx, base: ly - 12, c: q, h: '3 mm' }) + tx(P, 'VAL', { x: lx, base: ly + 120 + 28, c: q, h: '90 x 30 mm, 3 rows, 3 mm padding' }) + tx(P, 'VAL', { x: lx, base: ly + 120 + 48, c: q, h: `${k} px to the mm on this drawing` });
  } else {
    s += drawGrid(P, 40, 110, 0.5578, wide, C.glass, fill);
    s += tx(P, 'VAL', { x: 40, base: 110 + 402 + 28, c: q, h: '1280 x 720 px   margin 40   8 columns of 129   gutter 24' }) + tx(P, 'VAL', { x: 40, base: 110 + 402 + 48, c: q, h: '4 rows of 142   gutter 24   baseline 8' });
    s += drawGrid(P, 40, 650, 0.3, a4g, C.glass, fill);
    s += tx(P, 'VAL', { x: 40, base: 650 + 337 + 28, c: q, h: '794 x 1123 px   4 columns of 162   gutter 22' });
    const lx = 340, ly = 650;
    s += rect(P, { x: lx, y: ly, w: 360, h: 120, bg: C.pink, cls: 'label' }) + rect(P, { x: lx + 12, y: ly + 12, w: 336, h: 96, bd: C.soot, st: 'opacity:.55;' }) + rect(P, { x: lx + 12, y: ly + 44, w: 336, h: 1, bg: C.soot, st: 'opacity:.55;' }) + rect(P, { x: lx + 12, y: ly + 80, w: 336, h: 1, bg: C.soot, st: 'opacity:.55;' });
    s += tx(P, 'VAL', { x: lx, base: ly + 148, c: q, h: '90 x 30 mm, 3 rows, 3 mm padding' });
  }
  return s;
});

// ---------------------------------------------------------------- 28 imagery. Layout: three unequal frames
export const imagery = page('wax', (P, L) => {
  const a4 = L.a4;
  let s = '';
  if (!a4) {
    s += slot(P, { id: 'p3', x: 40, y: 96, w: 741, h: 494, label: 'The candle at home at night' }) + slot(P, { id: 'p1', x: 805, y: 96, w: 435, h: 290, label: 'P1 crop: the pour' }) + slot(P, { id: 'p2', x: 805, y: 410, w: 282, h: 188, label: 'P2 crop: the counter' });
    COPY.imagery.forEach((l, i) => { s += tx(P, 'SMALL', { x: 40, base: 628 + i * 18, c: 'ink', h: l }); });
    s += tx(P, 'VAL', { x: 805, base: 664, c: 'quiet', h: COPY.credit });
  } else {
    s += slot(P, { id: 'p3', x: 40, y: 100, w: 714, h: 476, label: 'The candle at home at night' }) + slot(P, { id: 'p1', x: 40, y: 600, w: 346, h: 330, label: 'P1 crop: the pour' }) + slot(P, { id: 'p2', x: 408, y: 600, w: 346, h: 220, label: 'P2 crop: the counter' });
    COPY.imagery.forEach((l, i) => { s += tx(P, 'SMALL', { x: 40, base: 972 + i * 22, c: 'ink', h: l }); });
    s += tx(P, 'VAL', { x: 408, base: 850, c: 'quiet', h: COPY.credit });
  }
  return s;
});

// ---------------------------------------------------------------- 29 open-use. Layout: counter full bleed
export const openUse = page('bottle', (P, L) => {
  const a4 = L.a4;
  let s = slot(P, { id: 'p2', x: 0, y: 0, w: L.W, h: L.H, label: 'The Saturday refill counter, daylight from the open roller door at right', pos: '50% 50%' });
  s += tx(P, 'D2', { x: 40, base: a4 ? 1060 : 640, c: C.wax, h: 'In use' });
  s += pageRows(P, 40, 112, 26, C.wax);
  return s;
});

// ---------------------------------------------------------------- 30 digital. Layout: phone in hand
export const digital = page('wax', (P, L) => {
  const a4 = L.a4, rx = a4 ? 40 : L.cb(5, 1).x, rw = a4 ? 714 : L.cb(5, 3).w;
  let s = a4 ? slot(P, { id: 'm1', x: 40, y: 80, w: 714, h: 620, label: 'M1: the product page on a phone in hand, held tilted about 8 degrees' }) : slot(P, { id: 'm1', x: 40, y: 40, w: 588, h: 680, label: 'M1: the product page on a phone in hand, held tilted about 8 degrees' });
  COPY.digital.forEach(([k, v], i) => {
    const y = (a4 ? 760 : 120) + i * (a4 ? 76 : 120);
    s += hr(P, rx, y, rw) + tx(P, 'SMALL', { x: rx, base: y + 28, c: 'quiet', h: k });
    s += lines(P, 'TEXT', v, rw, { x: rx, base: y + 56, c: 'ink' }).html;
  });
  s += tx(P, 'VAL', { x: rx, base: a4 ? 1090 : 664, c: 'quiet', h: P.theme.brand.site });
  return s;
});

// ---------------------------------------------------------------- 31 print. Layout: packaging still life
export const print = page('bottle', (P, L) => {
  const a4 = L.a4, rx = a4 ? 40 : L.cb(5, 1).x, rw = a4 ? 714 : L.cb(5, 3).w;
  let s = a4 ? slot(P, { id: 'm3', x: 0, y: 0, w: 794, h: 640, label: 'M3: label, refill box and care card on a Wax paper sweep, one tumbler on its side' }) : slot(P, { id: 'm3', x: 0, y: 0, w: 760, h: 720, label: 'M3: label, refill box and care card on a Wax paper sweep, one tumbler on its side' });
  COPY.print.forEach(([k, v], i) => {
    const y = (a4 ? 700 : 120) + i * (a4 ? 130 : 170);
    s += tx(P, 'D3', { x: rx, base: y + 30, c: 'ink', h: k }) + lines(P, 'VAL', v, rw, { x: rx, base: y + 62, c: 'quiet' }).html;
  });
  return s;
});

// ---------------------------------------------------------------- 32 social. Layout: profile grid and phone
export const social = page('wax', (P, L) => {
  const a4 = L.a4, ps = a4 ? 236 : 180, gp = a4 ? 3 : 4, gx = 40, gy = a4 ? 110 : 120, th = P.theme;
  const pos = (i) => [gx + (i % 3) * (ps + gp), gy + Math.floor(i / 3) * (ps + gp)];
  const post = (i, bg, text, ink, mini) => { const [x, y] = pos(i); let r = rect(P, { x, y, w: ps, h: ps, bg }); if (mini) r += tumbler(P, x + Math.round((ps - 64) / 2), y + 24, 64, 76, {}); r += lines(P, 'D3', text, ps - 32, { x: x + 16, base: y + (mini ? 140 : 52), c: ink }).html; return r; };
  const dark = mix(C.bottle, C.soot, 0.35);
  let s = slot(P, { id: 'p1', x: pos(0)[0], y: pos(0)[1], w: ps, h: ps, label: 'P1 crop' });
  s += post(1, dark, COPY.posts.batch, C.wax, true) + slot(P, { id: 'p3', x: pos(2)[0], y: pos(2)[1], w: ps, h: ps, label: 'P3 crop' });
  s += post(3, C.pink, COPY.posts.sat, C.soot, false) + slot(P, { id: 'p2', x: pos(4)[0], y: pos(4)[1], w: ps, h: ps, label: 'P2 crop' }) + post(5, C.bottle, COPY.posts.back, C.wax, false);
  const gh = 2 * ps + gp;
  s += tx(P, 'SMALL', { x: gx, base: gy + gh + 32, c: 'ink', h: COPY.social });
  s += a4 ? slot(P, { id: 'm2', x: 40, y: 640, w: 714, h: 420, label: 'M2: the Saturday post on a phone lying on the bench, low side light' }) : slot(P, { id: 'm2', x: L.cb(5, 1).x, y: 40, w: L.cb(5, 3).w, h: 600, label: 'M2: the Saturday post on a phone lying on the bench, low side light' });
  return s;
});

// ---------------------------------------------------------------- 33 summary. Layout: label sheet
export const summary = page('bottle', (P, L) => {
  const a4 = L.a4, th = P.theme, n = 12, cols = a4 ? 2 : 4, lw = a4 ? 345 : 282, lh = Math.round(lw / 3), gp = a4 ? 24 : 24, x0 = 40, y0 = a4 ? 200 : 200;
  const hexOf = (nm) => th.colours.find((c) => c.name === nm).hex;
  const items = [['cullet', 'The wordmark'], ['Bottle', hexOf('Bottle')], ['Pink', hexOf('Pink')], ['Wax', hexOf('Wax')], ['Soot', hexOf('Soot')], ['Familjen Grotesk', 'All text'], ['Chivo Mono', 'Values only'], ['One label per object', 'Never two'], ['Label on glass only', 'Not on Wax'], ['Glass: always Bottle', 'No other tint'], ['Keep the glass.', "We'll refill it."], [th.brand.site, 'Refills by post']];
  let s = tx(P, 'D2', { x: 40, base: a4 ? 136 : 136, c: 'ink', h: COPY.summary });
  items.forEach(([nm, v], i) => {
    const c = i % cols, r = Math.floor(i / cols), size = 24;
    s += label(P, x0 + c * (lw + gp), y0 + r * (lh + gp), lw, { no: String(i + 1).padStart(2, '0'), scent: nm, vals: v, size });
  });
  return s;
});

// ---------------------------------------------------------------- 34 contact. Layout: Saturday counter
export const contact = page('wax', (P, L) => {
  const a4 = L.a4, B = P.theme.brand;
  let s = lines(P, 'D2', COPY.contact.head, a4 ? 714 : L.cb(0, 6).w, { x: 40, base: a4 ? 200 : 200, c: 'ink' }).html;
  [`${B.contactName}, ${B.contactRole.toLowerCase()}`, B.email, B.phone, B.site].forEach((l, i) => { s += tx(P, 'TEXT', { x: 40, base: (a4 ? 560 : 420) + i * 34, c: 'ink', h: l }); });
  const rx = a4 ? 40 : L.cb(5, 1).x;
  s += tx(P, 'VAL', { x: rx, base: a4 ? 780 : 400, c: 'ink', h: COPY.contact.when }) + tx(P, 'VAL', { x: rx, base: a4 ? 802 : 424, c: 'quiet', h: COPY.contact.where });
  s += rect(P, { x: a4 ? 594 : L.cb(7, 1).x + 129 - 160, y: a4 ? 720 : 480, w: 160, h: 160, html: stamp(P.theme, 160, P.T.ink, { arc: B.stampArc }) });
  s += tx(P, 'VAL', { x: rx, base: a4 ? 1080 : 640, c: 'quiet', h: `${B.edition.n}, ${B.edition.date}` });
  return s;
});
