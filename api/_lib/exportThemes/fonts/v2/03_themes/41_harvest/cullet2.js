// Cullet page layouts, run B: Colour, Type, Graphic system, In use and Close (DIRECTION.md section 3, pages 13 to 34), at 16:9 and A4.
// Every layout is different from its neighbours; the layout name is in each page's comment. Colours come only from the palette (C, read from
// theme.colours) and the roles (theme.roles); the copy that is not on theme.brand is in COPY below.
import { contrast, mix, oklch, ratioText, verdict, rgbText, cmykText, oklchText } from '../../08_v2_book/lib/tones.js';
import { C, rect, t, hr, page, tx, lines, label, labelW, valsOf, stamp, tumbler, slot, adv, wordSvg, step, face, GROUND } from './tokens.js';
import { pageRows, clipTo } from './cullet.js';
import { pages } from '../../08_v2_book/lib/pagelist.js';

const COPY = {
  palette: 'Two materials and what burns.',
  tints: "Glass is lighter where it's thin. The ramp is the same glass at nine thicknesses.",
  proportion: (n, of) => `Across the book, Bottle is the ground on ${n} of ${of} pages.`,
  colourLine: 'Seven colours: Bottle, Wax, Soot, Glass, Smoke, Seam and one pink.',
  typeLine: 'A serif for names and headlines. A grotesk for everything people read. A mono only for numbers.',
  faceDetail: { Newsreader: ['Production Type', 'Google Fonts', 'SIL OFL 1.1', '400'], 'Hanken Grotesk': ['Hanken Design Co.', 'Google Fonts', 'SIL OFL 1.1', '400, 500'], 'Spline Sans Mono': ['Spline', 'Google Fonts', 'SIL OFL 1.1', '400'] },
  useHead: 'The label is the type specimen.',
  useNotes: [['Wordmark', 'wm'], ['Number', 'Spline Sans Mono, set right'], ['Scent', 'Newsreader 400'], ['Values', 'vals'], ['Padding', '3 mm on every side']],
  scaleRows: [['D1', 'Refill'], ['D2', 'Fig leaf'], ['D3', 'Green tomato and cedar'], ['TEXT', 'Trim the wick to 5 mm before you light it.'], ['SMALL', 'Poured in Marrickville'], ['VAL', '300 g  about 60 h  Batch 1127']],
  rules: ['One label per object.', 'A third of the way up, on glass.', 'Three rows, always real data.', 'No shadow, border or rounded corner.'],
  imagery: ['Light: one window or one flame.', 'Glass: always in frame, always Bottle.', 'People: hands and backs, working.'],
  credit: 'Photographs illustrative.',
  digital: [['Bar', 'Wordmark left, bag right.'], ['Product', 'The glass on Bottle, label legible.'], ['Size picker', 'S, M, L with hours under each.'], ['Add to cart', 'Pink fill, Soot text. Current size: Soot outline 2 px, never a side stripe.']],
  print: [['Counter sign', 'Refills on Saturdays, 10 to 3. Soot on Wax.'], ['Refill card', 'A7, Wax 300 gsm, Soot only. In the box.'], ['Label', '90 x 30 mm, uncoated pale pink 120 gsm, Soot only']],
  social: 'Post the glass, the batch or the Saturday. One pink post in six.',
  posts: { batch: 'Batch 1131 is in.', sat: 'Refills this Saturday, 10 to 3.', back: 'No. 2 Hinoki is back.' },
  summary: 'The whole book on one label',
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
  s += lines(P, 'D3', COPY.colourLine, a4 ? 560 : L.cb(5, 3).w, { x: a4 ? 40 : L.cb(5, 1).x, base: a4 ? 800 : 440, c: 'ink' }).html;
  return s;
});

// ---------------------------------------------------------------- 14 palette. Layout: test pours
// Each colour but Pink is a test pour: a block of Bottle glass, a Wax-coloured fill line a third down, and a band of the colour itself
// carrying its HEX, RGB, CMYK and OKLCH. Pink is the label stock, so it sits as the label on its own glass tile. The strip is the share of the book.
const hcText = (hex) => { const o = oklch(hex); return `hue ${Math.round(o.h)}  chroma ${o.c.toFixed(3)}`; }; // the hue and chroma the old wheel page drew, as a spec row
const pour = (P, x, y, w, h, c) => {
  const ik = inkOn(c.hex), fl = Math.round(h * 0.34), hl = mix(C.bottle, C.wax, 0.35);
  let s = rect(P, { x, y, w, h, bg: C.bottle, st: 'border-radius:0 0 4px 4px;' });
  s += rect(P, { x: x + Math.round(w * 0.07), y: y + Math.round(h * 0.07), w: 2, h: Math.round(h * 0.18), bg: hl });
  s += rect(P, { x: x + 6, y: y + fl, w: w - 12, h: h - fl - 6, bg: c.hex, bd: C.bottleHair });
  s += rect(P, { x, y: y + fl, w, h: 1, bg: C.glass });
  [c.hex, `rgb ${rgbText(c.hex)}`, `cmyk ${cmykText(c.hex)}`, `oklch ${oklchText(c.hex)}`, hcText(c.hex)].forEach((v, i) => { s += tx(P, 'VAL', { x: x + 16, base: y + fl + 30 + i * 18, c: ik, h: v }); });
  return s;
};
export const palette = page('wax', (P, L) => {
  const th = P.theme, a4 = L.a4, tot = share(th), pk = th.colours.find((c) => c.hex.toUpperCase() === C.pink), pours = th.colours.filter((c) => c !== pk);
  let s = tx(P, 'TEXT', { x: 40, base: 96, c: 'ink', h: COPY.palette });
  // A4: the harmony text (what the wheel page said) sits under the opening line, so the pours start 40 px lower and the rows sit 20 px closer
  if (a4) s += lines(P, 'TEXT', P.theme.brand.harmony, 714, { x: 40, base: 130, c: 'quiet' }).html;
  const cols = a4 ? 3 : 6, gap = a4 ? 21 : 12, tw = Math.floor((1200 - (a4 ? 486 : 0) - (cols - 1) * gap) / cols), th_ = a4 ? 220 : 260, y0 = a4 ? 176 : 116, pitch = a4 ? 320 : 0;
  pours.forEach((c, i) => {
    const x = 40 + (i % cols) * (tw + gap), y = y0 + Math.floor(i / cols) * pitch;
    s += pour(P, x, y, tw, th_, c) + tx(P, 'D3', { x, base: y + th_ + 36, c: 'ink', h: c.name });
    s += lines(P, 'SMALL', c.role, tw, { x, base: y + th_ + 62, c: 'quiet' }).html;
  });
  // the label on its own glass tile
  const py = a4 ? 812 : 492, lw = a4 ? 340 : 380, ph = Math.round(lw / 3) + 48, pw = lw + 48;
  s += rect(P, { x: 40, y: py, w: pw, h: ph, bg: C.bottle, st: 'border-radius:0 0 4px 4px;' });
  s += label(P, 64, py + 24, lw, { no: 'No. 5', scent: pk.name, vals: [`${pk.hex}   rgb ${rgbText(pk.hex)}   cmyk ${cmykText(pk.hex)}`, `${pk.hex}   rgb ${rgbText(pk.hex)}`] });
  if (!a4) s += tx(P, 'VAL', { x: 40, base: py + ph + 22, c: 'quiet', h: `${pk.name}  oklch ${oklchText(pk.hex)}  ${hcText(pk.hex)}` });
  else {
    s += lines(P, 'SMALL', pk.role, 250, { x: 484, base: py + 38, c: 'quiet' }).html;
    [pk.hex, `rgb ${rgbText(pk.hex)}`, `cmyk ${cmykText(pk.hex)}`, `oklch ${oklchText(pk.hex)}`, hcText(pk.hex)].forEach((v, i) => { s += tx(P, 'VAL', { x: 484, base: py + 92 + i * 18, c: 'ink', h: v }); });
  }
  // the share of the book
  const sx = a4 ? 40 : 40 + pw + 48, sw = a4 ? 714 : 1240 - sx, sy = a4 ? 1022 : 532;
  s += tx(P, 'SMALL', { x: sx, base: sy - 12, c: 'quiet', h: 'Share of the book' });
  let at = 0;
  th.colours.forEach((c, i) => {
    const w = i === th.colours.length - 1 ? sw - at : Math.round((c.share / tot) * sw), x = sx + at, ik = inkOn(c.hex);
    s += rect(P, { x, y: sy, w, h: 40, bg: c.hex });
    if (c.hex.toUpperCase() === C.wax) s += rect(P, { x, y: sy, w, h: 40, bd: C.seam });
    s += tx(P, 'VAL', { x: x + 6, base: sy + 25, c: ik, h: `${Math.round((c.share / tot) * 100)}%` }) + tx(P, 'SMALL', { x, base: sy + 62, c: 'ink', h: c.name });
    at += w;
  });
  // 16:9: the harmony text under the share strip, in the space the wheel page used to fill
  if (!a4) s += lines(P, 'TEXT', P.theme.brand.harmony, sw, { x: sx, base: 664, c: 'quiet' }).html;
  return s;
});

// ---------------------------------------------------------------- 15 system. Layout: one page, two themes
// Eight dots sit on the elements themselves; each leader runs right to its token in the same order as the dots, so none crosses.
function screen(P, x, y, w, R) {
  const k = w / 390, th = P.theme, g = Math.round(16 * k), A = {};
  const wm = wordSvg(th, 'cullet', 18, R.text, {});
  const barY = y + Math.max(Math.round(46 * k), 42);
  let s = '';
  s += rect(P, { x: x + g, y: barY - 14 - 18, w: wm.w, h: 18, html: wm.svg }) + tx(P, 'SMALL', { x: Math.round(x + w - g - adv(th, 'b', 500, 'Bag (1)', 13, 0.01)), base: barY - 14, c: R.text, h: 'Bag (1)' });
  s += rect(P, { x, y: barY, w, h: 1, bg: R.border });
  const py = barY + g, ph = Math.round(190 * k) + 20, pw = w - 2 * g;
  s += rect(P, { x: x + g, y: py, w: pw, h: ph, bg: R.raised });
  const tw = Math.round(pw * 0.42), thh = Math.round(tw * 1.1);
  s += tumbler(P, x + g + Math.round((pw - tw) / 2), py + Math.round((ph - thh) / 2), tw, thh, { label: { no: 'No. 4', scent: 'Smoke', vals: valsOf('M', 1127, '27.11.26') }, k: Math.round(tw * 0.82) / 588 });
  const ny = py + ph + 30, nm = 'No. 4 Smoke', qt = 'birch tar, black tea, leather';
  s += tx(P, 'TEXT', { x: x + g, base: ny, c: R.text, h: nm, wt: 600 }) + tx(P, 'SMALL', { x: x + g, base: ny + 22, c: R.quiet, h: qt });
  const by = ny + 40, bw = Math.round((pw - 2 * 8) / 3), bh = Math.max(Math.round(46 * k) + 8, 46);
  [['S', '30 h'], ['M', '60 h'], ['L', '110 h']].forEach(([n, hr_], i) => {
    const bx = x + g + i * (bw + 8), cur = n === 'M';
    s += rect(P, { x: bx, y: by, w: bw, h: bh, bd: cur ? R.text : R.border, bw: cur ? 2 : 1 });
    s += tx(P, 'SMALL', { x: bx + 10, base: by + 20, c: R.text, h: n }) + tx(P, 'VAL', { x: bx + 10, base: by + 38, c: R.quiet, h: hr_ });
  });
  const cy = by + bh + 14, ch = Math.round(46 * k) + 6, lab = 'Add to cart, $64', lw = adv(th, 'b', 600, lab, 13, 0.01);
  s += rect(P, { x: x + g - 3, y: cy - 3, w: pw + 6, h: ch + 6, bd: R.focus, bw: 2 });
  s += rect(P, { x: x + g, y: cy, w: pw, h: ch, bg: R.action });
  s += tx(P, 'SMALL', { x: x + g, w: pw, ta: 'center', base: cy + ch / 2 + 5, c: R.actionLabel, h: lab, wt: 600 });
  const h = cy + ch + g + 3 - y;
  s = rect(P, { x, y, w, h, bg: R.surface, bd: R.border }) + s;
  // dots: [x, y, on Pink]
  A.ground = [x + w - 14, y + 14]; A.seam = [x + w - 14, barY]; A.raised = [x + g + pw - 12, py + 12];
  A.text = [Math.round(x + g + adv(th, 'b', 600, nm, 18) + 12), ny - 6]; A.quiet = [Math.round(x + g + adv(th, 'b', 500, qt, 13, 0.01) + 12), ny + 18];
  A.focus = [x + g + pw - 16, cy - 2]; A.action = [x + g + pw - 16, cy + 10, 1]; A.actionText = [Math.round(x + g + pw / 2 + lw / 2 + 12), cy + ch / 2, 1];
  return { html: s, A, h, right: x + w };
}
export const system = page('wax', (P, L) => {
  const a4 = L.a4, RD = P.theme.roles.dark, RL = P.theme.roles.light;
  const T = [['ground', 'Ground'], ['seam', 'Seam'], ['raised', 'Raised'], ['text', 'Text'], ['quiet', 'Quiet'], ['focus', 'Focus'], ['action', 'Action'], ['actionText', 'Action text']];
  const vals = (R) => ({ ground: [R.surface, null], raised: [R.raised, R.surface], text: [R.text, R.surface], quiet: [R.quiet, R.surface], seam: [R.border, R.surface], action: [R.action, R.surface], actionText: [R.actionLabel, R.action], focus: [R.focus, R.surface] });
  let s = '';
  const half = (R, x, y, w, lx, ly, pitch, ink, quiet, lc) => {
    const sc = screen(P, x, y, w, R), v = vals(R);
    s += sc.html;
    let dots = '', lead = '';
    T.forEach(([key, name], i) => {
      const [hex, on] = v[key], ry = ly + i * pitch, [ax, ay, pk] = sc.A[key], ex = sc.right + 14, ty = ry + 8;
      s += tx(P, 'VAL', { x: lx, base: ry + 12, c: quiet, h: String(i + 1) }) + tx(P, 'SMALL', { x: lx + 24, base: ry + 12, c: ink, h: name });
      s += tx(P, 'VAL', { x: lx + 24, base: ry + 30, c: quiet, h: `${hex}${on ? '  ' + ratioText(hex, on) : ''}` });
      lead += `<polyline points="${ax - 40},${ay - 40} ${ex - 40},${ay - 40} ${lx - 12 - 40},${ty - 40} ${lx - 4 - 40},${ty - 40}" fill="none" stroke="${lc}" stroke-width="1"/>`;
      dots += `<circle cx="${ax - 40}" cy="${ay - 40}" r="3" fill="${pk ? C.soot : ink}"/>`;
    });
    s += svgAt(P, 40, 40, P.L.W - 80, P.L.H - 80, lead + dots);
  };
  // the nine pairs (what the pairs page drew): a chip on its ground, the colour's name and its ratio. A line in the chip is a rule colour, not for text.
  const pink = C.ink.pink.quiet;
  const G = { Bottle: [C.bottle, [[C.wax, 'Wax'], [C.glass, 'Glass'], [C.pink, 'Pink']]], Pink: [C.pink, [[C.soot, 'Soot'], [pink, 'Soot, softened'], [C.bottle, 'Bottle']]], Wax: [C.wax, [[C.soot, 'Soot'], [C.smoke, 'Smoke'], [C.seam, 'Seam']]] };
  const group = (name, x, y, w, ink, quiet, lc) => {
    const [bg, rows] = G[name];
    s += tx(P, 'SMALL', { x, base: y, c: ink, h: `On ${name}` });
    rows.forEach(([c, nm], i) => {
      const ry = y + 14 + i * 28, r = contrast(c, bg);
      s += rect(P, { x, y: ry, w: 48, h: 22, bg, bd: lc });
      s += r < 3 ? rect(P, { x: x + 8, y: ry + 10, w: 32, h: 2, bg: c }) : tx(P, 'SMALL', { x: x + 10, base: ry + 16, c, h: 'Aa' });
      s += tx(P, 'SMALL', { x: x + 60, base: ry + 16, c: ink, h: nm }) + tx(P, 'VAL', { right: x + w, base: ry + 16, c: quiet, h: ratioText(c, bg) });
    });
  };
  if (!a4) {
    s += rect(P, { x: 0, y: 0, w: 640, h: 720, bg: C.bottle });
    half(RD, 40, 104, 312, 410, 120, 52, RD.text, RD.quiet, C.glass);
    half(RL, 680, 104, 312, 1050, 120, 52, RL.text, RL.quiet, C.smoke);
    group('Bottle', 40, 584, 270, RD.text, RD.quiet, C.glass); group('Pink', 340, 584, 270, RD.text, RD.quiet, C.glass); group('Wax', 680, 584, 270, RL.text, RL.quiet, C.smoke);
    s += lines(P, 'SMALL', 'Each pair is the colour on its ground, with its contrast ratio. A line in the chip is a rule colour, never for text.', 250, { x: 990, base: 584, c: RL.quiet }).html;
  } else {
    s += rect(P, { x: 0, y: 0, w: 794, h: 561, bg: C.bottle });
    half(RD, 40, 70, 260, 350, 100, 52, RD.text, RD.quiet, C.glass);
    half(RL, 40, 611, 260, 350, 641, 52, RL.text, RL.quiet, C.smoke);
    group('Bottle', 548, 100, 206, RD.text, RD.quiet, C.glass); group('Pink', 548, 260, 206, RD.text, RD.quiet, C.glass); group('Wax', 548, 641, 206, RL.text, RL.quiet, C.smoke);
    s += lines(P, 'SMALL', 'Each pair is the colour on its ground, with its contrast ratio. A line in the chip is a rule colour, never for text.', 206, { x: 548, base: 780, c: RL.quiet }).html;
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
    s += lines(P, 'TEXT', COPY.tints, 714, { x: 40, base: 960, c: 'ink' }).html;
  }
  return s;
});

// ---------------------------------------------------------------- 17 wheel. Layout: hue arc
export const wheel = page('bottle', (P, L) => {
  const th = P.theme, a4 = L.a4, cs = th.colours.map((c) => ({ ...c, o: oklch(c.hex) })), glass = C.glass;
  const R = a4 ? 300 : 360, cx = a4 ? 397 : 830, cy = a4 ? 850 : 640, cmax = 0.06, RL = R + 24;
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
    const d = at(Math.min(1, c.o.c / cmax) * R, c.o.h), lab = at(RL - 12, la[i]), rad = (la[i] * Math.PI) / 180;
    lead.push([d, lab]);
    s += rect(P, { x: d[0] - 6, y: d[1] - 6, w: 12, h: 12, bg: c.hex, bd: glass, r: 6 });
    // each spoke is named at its end, at text size, with its hue above: this replaces the table
    const w = adv(th, 'b', 400, c.name, 18), hl = `hue ${Math.round(c.o.h)}`, hw = adv(th, 'm', 400, hl, 13);
    const tp = at(RL + 8 + (w / 2) * Math.abs(Math.cos(rad)) + 14 * Math.sin(rad), la[i]);
    s += tx(P, 'TEXT', { x: Math.round(tp[0] - w / 2), base: Math.round(tp[1] + 6), c: 'ink', h: c.name }) + tx(P, 'VAL', { x: Math.round(tp[0] - hw / 2), base: Math.round(tp[1] - 14), c: 'quiet', h: hl });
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
  const box = a4 ? [[0, 0, 794, 490], [0, 490, 794, 310], [0, 800, 794, 323]] : [[0, 0, 640, 720], [640, 0, 318, 720], [958, 0, 322, 720]];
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
      const oy = by + (gi ? 76 : 96);
      s += tx(P, 'SMALL', { x: 40, base: oy, c: q, h: `On ${g.name}` });
      g.rows.forEach(([c, nm], i) => {
        const x = 40 + i * (cw + 22), y = oy + 40, r = contrast(c, g.bg);
        s += tx(P, 'D3', { x, base: y + 32, c, h: ['Smoke', 'Clay', 'Neroli'][i] });
        s += tx(P, 'VAL', { x, base: y + 60, c: q, h: nm }) + tx(P, 'VAL', { x, base: y + 78, c: q, h: `${c}  ${ratioText(c, g.bg)}` });
        s += tx(P, 'VAL', { x, base: y + 96, c: q, h: r < 3 ? 'not for text' : r >= 4.5 ? 'any size' : '18 px and up' });
      });
    }
  });
  // the one approved placement: an S label on Bottle
  s += a4 ? label(P, 40, 344, labelW(P, 4), { no: 'No. 5', scent: 'Neroli', vals: valsOf('S', 1133, '02.12.26'), size: 32 }) : label(P, 40, 528, 282, { no: 'No. 5', scent: 'Neroli', vals: valsOf('S', 1133, '02.12.26') });
  return s;
});

// ---------------------------------------------------------------- 19 proportion. Layout: the tumbler at share
export const proportion = page('wax', (P, L) => {
  const th = P.theme, a4 = L.a4, tw = a4 ? 480 : 360, thh = Math.round(tw * 1.1889), tx0 = 40, ty0 = a4 ? 240 : 160;
  let s = tumbler(P, tx0, ty0, tw, thh, { label: { no: 'No. 4', scent: 'Smoke', vals: valsOf('M', 1127, '27.11.26') } });
  // the shares are measured from the drawing's own geometry (tumbler() in tokens.js)
  const lw = Math.round(tw * 0.82), waxA = (tw - 6) * Math.round(thh * 0.07), lblA = lw * Math.round(lw / 3), hiA = 2 * Math.round(thh * 0.6), tot = tw * thh;
  const parts = [['Bottle', C.bottle, tot - waxA - lblA - hiA], ['Pink', C.pink, lblA], ['Wax', C.wax, waxA], ['Glass', mix(C.bottle, C.wax, 0.35), hiA]];
  const pro = pages(th).PRO, nBottle = pro.filter((id) => GROUND[id] === 'bottle').length, rx = a4 ? 570 : 652, rw = a4 ? 184 : 588;
  s += lines(P, 'D3', COPY.proportion(nBottle, pro.length), a4 ? 714 : rw, { x: a4 ? 40 : rx, base: a4 ? 140 : 200, c: 'ink' }).html;
  const k = a4 ? 1.2 : 4, y0 = a4 ? 300 : 340;
  const pt = a4 ? 76 : 56;
  parts.forEach(([nm, c, a], i) => {
    const y = y0 + i * pt, pc = (a / tot) * 100, bw = Math.max(2, Math.round(pc * k)), bx = a4 ? rx : rx + 80, by = a4 ? y + 24 : y;
    s += tx(P, 'SMALL', { x: rx, base: y + 14, c: 'ink', h: nm });
    s += rect(P, { x: bx, y: by, w: bw, h: 18, bg: c, bd: nm === 'Wax' ? C.seam : undefined });
    s += tx(P, 'VAL', { x: bx + bw + 10, base: by + 14, c: 'quiet', h: `${pc.toFixed(1)}%` });
  });
  s += lines(P, 'VAL', `Shares of the drawing, ${tw} x ${thh} px. Soot sets the type on the label.`, rw, { x: rx, base: y0 + 4 * pt + 16, c: 'quiet' }).html;
  return s;
});

// ---------------------------------------------------------------- 20 open-type. Layout: specimen bleed
export const openType = page('bottle', (P, L) => {
  const a4 = L.a4;
  let s = bleedText(P, { text: 'No. 4', size: a4 ? 500 : 520, x: a4 ? 96 : 499, base: a4 ? 1010 : 640, c: C.glass });
  s += tx(P, 'D2', { x: 40, base: 112, c: 'ink', h: 'Type' });
  s += a4 ? pageRows(P, 40, 188, 26, 'ink') : pageRows(P, 40, 400, 26, 'ink');
  return s;
});

// ---------------------------------------------------------------- 21 faces. Layout: one row per face, as the label uses it (merged with the old weights page)
// Each row: the face's name set large in the cut it uses, then what the label uses it for, who made it, the weights, and three lines of its character set.
const FACE_USE = {
  Newsreader: 'The wordmark row: the wordmark, scent names and headlines.',
  'Hanken Grotesk': 'The scent row and every line people read: 500 for names and captions, 400 for descriptions.',
  'Spline Sans Mono': 'The values row: weights, hours, hex and batch numbers. Never for words.',
};
export const faces = page('wax', (P, L) => {
  const th = P.theme, a4 = L.a4, fi = th.faceInfo, D1 = step(P, 'D1'), esc = (v) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const NM = [['Newsreader', 'd', 400, -0.02], ['Hanken', 'b', 500, -0.02], ['Spline', 'm', 400, 0]], FF = [['d', 400], ['b', 400], ['m', 400]];
  const nameW = Math.max(...NM.map(([n, f, wt, ls]) => adv(th, f, wt, n, D1.size, ls)));
  const charRows = [th.chars[0], th.chars[1], `${th.chars[2]} ${th.chars[3]}`];
  const y0 = a4 ? 150 : 80, pitch = a4 ? 300 : 180, rx = a4 ? 420 : Math.round(40 + nameW + 56), R = L.R;
  let s = lines(P, 'TEXT', COPY.typeLine, a4 ? 714 : 1200, { x: 40, base: a4 ? 96 : 666, c: 'ink' }).html;
  fi.forEach((f, i) => {
    const d = COPY.faceDetail[f.family] || [], yy = y0 + i * pitch, [nm, nf, nwt, nls] = NM[i], [cf, cwt] = FF[i];
    s += hr(P, 40, yy, R - 40) + tx(P, 'D1', { x: 40, base: yy + (a4 ? 116 : 132), c: 'ink', h: nm, f: nf, wt: nwt, ls: nls });
    const tx0 = a4 ? 40 : rx, tw = a4 ? 330 : R - rx, ty = yy + (a4 ? 178 : 28);
    s += tx(P, 'SMALL', { x: tx0, base: ty, c: 'ink', h: f.family });
    const use = lines(P, 'SMALL', FACE_USE[f.family], tw, { x: tx0, base: ty + 20, c: 'quiet' });
    s += use.html;
    s += tx(P, 'VAL', { x: tx0, base: use.last + 26, c: 'quiet', h: `${d[0]}, ${d[1]}` }) + tx(P, 'VAL', { x: tx0, base: use.last + 44, c: 'quiet', h: `${d[2]}, weights ${d[3]}` });
    const cx = a4 ? 420 : rx, cy = yy + (a4 ? 178 : 132);
    charRows.forEach((row, j) => { s += tx(P, 'VAL', { x: cx, base: cy + j * 18, c: 'ink', f: cf, wt: cwt, html: esc(row) }); });
  });
  return s + hr(P, 40, y0 + 3 * pitch, R - 40);
});

// ---------------------------------------------------------------- 22 weights. Layout: four cuts, each set as the label sets it
// There is one display cut (Newsreader 400) and three text cuts, so the page shows the four as the label uses them: a scent, a name, a line, a value.
export const weights = page('bottle', (P, L) => {
  const a4 = L.a4, sx = a4 ? 470 : L.cb(4, 1).x, hh = a4 ? [200, 130, 130, 130] : [200, 120, 120, 120], y0 = a4 ? 100 : 88;
  const rows = [
    { k: 'D1', o: { h: 'Refill' }, w: 'Newsreader 400', u: ['Scent names, headlines,', 'the wordmark'] },
    { k: 'D3', o: { h: 'Green tomato and cedar', f: 'b', wt: 500, ls: 0 }, w: 'Hanken Grotesk 500', u: ['Names in a list, captions,', 'the running head'] },
    { k: 'TEXT', o: { h: 'Trim the wick to 5 mm before you light it.' }, w: 'Hanken Grotesk 400', u: ['Descriptions and web text'] },
    { k: 'D3', o: { h: '300 g  about 60 h', f: 'm', wt: 400, ls: 0 }, w: 'Spline Sans Mono 400', u: ['Weights, hours, hex, batch'] },
  ];
  let s = '', y = y0;
  rows.forEach((r, i) => {
    s += hr(P, 40, y, a4 ? 714 : sx + 250 - 40);
    const st = step(P, r.k), base = r.k === 'D1' ? y + hh[i] - 40 : y + Math.round(hh[i] / 2) + Math.round(st.size * 0.35);
    s += tx(P, r.k, { ...r.o, x: 40, base, c: 'ink' });
    s += tx(P, 'VAL', { x: sx, base: y + 36, c: 'ink', h: r.w });
    r.u.forEach((ln, j) => { s += tx(P, 'VAL', { x: sx, base: y + 54 + j * 18, c: 'quiet', h: ln }); });
    y += hh[i];
  });
  s += hr(P, 40, y, a4 ? 714 : sx + 250 - 40);
  // the whole character set at text size, in the display cut
  const cx = a4 ? 40 : L.cb(6, 1).x, cw = a4 ? 714 : L.cb(6, 2).w;
  let cy = a4 ? y + 64 : y0 + 36;
  s += tx(P, 'VAL', { x: cx, base: cy, c: 'quiet', h: 'Newsreader 400, the whole set' });
  cy += a4 ? 44 : 56;
  // Set at D3 on both sizes so the set fills the column (A4: the foot of the page). The quote marks are shown as drawn: straight and curled.
  const sk = 'D3', ss = step(P, sk), setRows = P.theme.chars.map((r, i, a) => (i === a.length - 1 ? r + '‘’“”' : r));
  setRows.forEach((row) => {
    // a run with no spaces cannot wrap, so cut it into equal pieces (not a full line and an orphan), as few as will fit
    const chars = [...row], wid = (txt) => adv(P.theme, 'd', 400, txt, ss.size, ss.ls);
    let n = Math.max(1, Math.ceil(wid(row) / cw)), parts;
    for (;; n++) {
      const per = Math.ceil(chars.length / n); parts = [];
      for (let i = 0; i < chars.length; i += per) parts.push(chars.slice(i, i + per).join(''));
      if (parts.every((p) => wid(p) <= cw) || n >= chars.length) break;
    }
    parts.forEach((pt) => { s += tx(P, sk, { x: cx, base: cy, c: 'ink', f: 'd', wt: 400, html: pt.replace(/&/g, '&amp;').replace(/</g, '&lt;') }); cy += ss.line; });
    cy += a4 ? 24 : 20;
  });
  // 16:9: a note on the quote marks, level with the value row, so the foot of the column is not empty
  if (!a4) { s += tx(P, 'VAL', { x: cx, base: y - hh[3] + 36, c: 'ink', h: 'Curled quotes in serif and sans,' }) + tx(P, 'VAL', { x: cx, base: y - hh[3] + 54, c: 'quiet', h: 'straight quotes in mono.' }); }
  return s;
});

// ---------------------------------------------------------------- 23 scale. Layout: ladder of real lines
export const scale = page('wax', (P, L) => {
  const a4 = L.a4, hs = a4 ? [200, 134, 112, 96, 86, 78] : [176, 104, 72, 54, 46, 42], names = { D1: 'D1', D2: 'D2', D3: 'D3', TEXT: 'Text', SMALL: 'Small', VAL: 'Value' };
  let y = a4 ? 140 : 96, s = '';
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

// ---------------------------------------------------------------- 24 type-use. Layout: one scent's product card, set in full
// The card is the type specimen: the scent as the product page sets it (heading, standfirst, body, caption), copy from brand.typeUse, each part
// named with its face and step. 16:9 runs a leader from each part to a column at the right; A4 lists the four under the card.
export const typeUse = page('bottle', (P, L) => {
  const th = P.theme, a4 = L.a4, u = th.brand.typeUse, ink = C.soot, ST = (k) => step(P, k);
  const parts = [
    ['Heading', `Newsreader 400, ${ST('D2').size} / ${ST('D2').line}`],
    ['Standfirst', `Newsreader 400, ${ST('D3').size} / ${ST('D3').line}`],
    ['Body', `Hanken Grotesk 400, ${ST('TEXT').size} / ${ST('TEXT').line}, 56 characters at most`],
    ['Caption', `Spline Sans Mono 400, ${ST('VAL').size} / ${ST('VAL').line}`],
  ];
  const card = a4 ? { x: 40, y: 90, w: 714, h: 530 } : { x: 40, y: 112, w: 720, h: 500 }, px = card.x + 40;
  let s = rect(P, { x: card.x, y: card.y, w: card.w, h: card.h, bg: C.wax });
  const tw = a4 ? 190 : 170, thh = Math.round(tw * 1.19), ty = card.y + 40, lw = Math.round(tw * 0.82);
  s += tumbler(P, px, ty, tw, thh, { label: { no: 'No. 1', scent: u.heading, vals: valsOf('L', 1124, '24.11.26') }, k: lw / 588 });
  const hx = px + tw + 40, hw = card.x + card.w - 40 - hx, hb = ty + (a4 ? 52 : 62);
  s += tx(P, 'D2', { x: hx, base: hb, c: ink, h: u.heading });
  const sf = lines(P, 'D3', u.standfirst, hw, { x: hx, base: hb + 56, c: ink });
  s += sf.html;
  const rule = Math.max(ty + thh, sf.last + 28) + 36, by = rule + 44, bw = a4 ? 520 : 500;
  s += hr(P, px, rule, card.w - 80, C.seam);
  const body = lines(P, 'TEXT', u.body, bw, { x: px, base: by, c: ink });
  s += body.html;
  const cap = lines(P, 'VAL', u.caption, a4 ? 560 : 520, { x: px, base: body.last + 52, c: C.smoke });
  s += cap.html;
  // leader targets: the end of the first line of each part
  const hwid = adv(th, 'd', 400, u.heading, ST('D2').size, ST('D2').ls), sfw = adv(th, 'd', 400, sf.lines[0], ST('D3').size, ST('D3').ls), bdw = adv(th, 'b', 400, body.lines[0], ST('TEXT').size, 0), cpw = adv(th, 'm', 400, cap.lines[0], ST('VAL').size, 0);
  const at = [[hx + hwid, hb - 24], [hx + sfw, hb + 56 - 10], [px + bdw, by - 6], [px + cpw, body.last + 52 - 4]];
  if (!a4) {
    const ex = card.x + card.w, cx = 800;
    let svg = '';
    at.forEach(([x, y]) => { svg += `<polyline points="${(x + 12 - 40).toFixed(1)},${(y - 80).toFixed(1)} ${ex - 40},${(y - 80).toFixed(1)}" fill="none" stroke="${ink}" stroke-width="1"/><polyline points="${ex - 40},${(y - 80).toFixed(1)} ${cx - 12 - 40},${(y - 80).toFixed(1)}" fill="none" stroke="${C.glass}" stroke-width="1"/><circle cx="${(x + 12 - 40).toFixed(1)}" cy="${(y - 80).toFixed(1)}" r="3" fill="${ink}"/>`; });
    s += svgAt(P, 40, 80, 1000, 600, svg);
    parts.forEach(([n, d], i) => { s += tx(P, 'SMALL', { x: cx, base: at[i][1] + 4, c: C.wax, h: n }) + tx(P, 'VAL', { x: cx, base: at[i][1] + 22, c: C.glass, h: d }); });
  } else {
    parts.forEach(([n, d], i) => {
      const y = 690 + i * 96;
      s += hr(P, 40, y, 714, C.glass) + tx(P, 'SMALL', { x: 40, base: y + 32, c: C.wax, h: n }) + tx(P, 'VAL', { x: 40, base: y + 54, c: C.glass, h: d });
    });
  }
  return s;
});

// ---------------------------------------------------------------- 25 open-graphic. Layout: label alone
export const openLabel = page('bottle', (P, L) => {
  const a4 = L.a4, lw = labelW(P, a4 ? 8 : 4);
  let s = label(P, a4 ? 40 : L.cb(1, 1).x, a4 ? 560 : 262, lw, { no: 'No. 6', scent: 'Bay', vals: valsOf('L', 1134, '03.12.26') });
  s += tx(P, 'D2', { x: 40, base: a4 ? 1060 : 640, c: 'ink', h: P.ctx.title });
  s += a4 ? pageRows(P, 40, 112, 26, 'ink') : pageRows(P, L.cb(6, 1).x, 112, 26, 'ink');
  return s;
});

// ---------------------------------------------------------------- 26 device. Layout: three sizes on three tumblers
export const device = page('wax', (P, L) => {
  const a4 = L.a4, sc = a4 ? 2.7 : 4, base = a4 ? 400 : 590, xs = a4 ? [40, 242, 484] : [40, 410, 840]; // 16:9: Large ends on the right margin, equal 110 px gaps
  let s = hr(P, 40, base, L.R - 40, 'seam');
  SIZES.forEach(([sz, wax, dim, hmm, wmm, no, scent, batch], i) => {
    const w = Math.round(wmm * sc), h = Math.round(hmm * sc), lw = Math.round(w * 0.82);
    s += tumbler(P, xs[i], base - h, w, h, { label: { no: `No. ${no}`, scent, vals: valsOf(sz, batch, '03.12.26') }, k: lw / 588 });
    s += tx(P, 'VAL', { x: xs[i], base: base + 34, c: 'ink', h: `${wax}  label ${sz}` }) + tx(P, 'VAL', { x: xs[i], base: base + 52, c: 'quiet', h: dim });
  });
  if (!a4) {
    // the rules wrap inside the left 300 px so none runs up against the Medium tumbler (x 410); a rule that wraps pushes the next down
    let ry = 130;
    COPY.rules.forEach((r) => { const l = lines(P, 'TEXT', r, 300, { x: 40, base: ry, c: 'ink' }); s += l.html; ry = l.last + 36; });
  }
  else {
    // A4: the three tumblers' label type is a drawing at 2.7 px per mm (about 5 px), so Smoke's label is also shown on its own at 8 times
    // (90 mm drawn 714 px wide, 13 px values at 1.2 times), the size where its rows read.
    const dw = 714, dy = 500;
    s += hr(P, 40, dy - 20, dw, 'seam');
    s += label(P, 40, dy, dw, { no: 'No. 4', scent: 'Smoke', vals: valsOf('M', 1127, '03.12.26'), k: dw / 588 });
    s += tx(P, 'VAL', { x: 40, base: dy + Math.round(dw / 3) + 34, c: 'ink', h: 'label M, drawn at 8 times' }) + tx(P, 'VAL', { x: 40, base: dy + Math.round(dw / 3) + 52, c: 'quiet', h: '90 x 30 mm, uncoated pale pink' });
    COPY.rules.forEach((r, i) => { s += tx(P, 'D3', { x: 40, base: 880 + i * 56, c: 'ink', h: r }); });
  }
  return s;
});

// ---------------------------------------------------------------- 27 grid. Layout: the label's three rows, drawn
// The label on a sheet of Wax (the paper it is cut from, so the lines show), the real label with its padding box and the row lines over it,
// and a dimension line down the right with the height of each row. The three rows are described under the sheet.
export const grid = page('bottle', (P, L) => {
  const a4 = L.a4, sc = a4 ? 5.5 : 9, lw = 90 * sc, lh = 30 * sc, ink = C.soot, g = C.smoke;
  const sheet = a4 ? { x: 40, y: 90, w: 714, h: 350 } : { x: 40, y: 88, w: 1200, h: 372 };
  const lx = sheet.x + 40, ly = sheet.y + (a4 ? 60 : 56), dx = lx + lw + (a4 ? 26 : 40), Y = (m) => Math.round(ly + m * sc);
  let s = rect(P, { x: sheet.x, y: sheet.y, w: sheet.w, h: sheet.h, bg: C.wax });
  s += label(P, lx, ly, lw, { no: 'No. 4', scent: 'Smoke', vals: valsOf('M', 1127, '27.11.26'), k: lw / 588 });
  s += rect(P, { x: lx + 3 * sc, y: Y(3), w: lw - 6 * sc, h: Y(27) - Y(3), bd: ink, st: 'opacity:.45;border-style:dashed;' });
  [11, 20].forEach((m) => { s += rect(P, { x: lx + 3 * sc, y: Y(m), w: lw - 6 * sc, h: 1, bg: ink, st: 'opacity:.45;' }); });
  [0, 3, 11, 20, 27, 30].forEach((m) => { s += rect(P, { x: lx + lw, y: Y(m), w: dx + 8 - (lx + lw), h: 1, bg: g, st: 'opacity:.5;' }) + rect(P, { x: dx - 4, y: Y(m), w: 9, h: 1, bg: ink }); });
  s += rect(P, { x: dx, y: ly, w: 1, h: lh, bg: ink });
  [[0, 3, 'padding 3 mm'], [3, 11, 'row 1  8 mm'], [11, 20, 'row 2  9 mm'], [20, 27, 'row 3  7 mm'], [27, 30, 'padding 3 mm']].forEach(([a, b, t]) => { s += tx(P, 'VAL', { x: dx + (a4 ? 12 : 16), base: Y((a + b) / 2) + 5, c: ink, h: t }); });
  const note = ['90 x 30 mm', 'uncoated pale pink', `${sc} px to the mm`];
  if (!a4) note.forEach((n, i) => { s += tx(P, 'VAL', { x: dx + 140, base: ly + 20 + i * 20, c: i ? g : ink, h: n }); });
  else s += tx(P, 'VAL', { x: lx, base: ly + lh + 50, c: g, h: note.join('   ') });
  // the three rows and what each holds, on the page ground
  const rows = [['1  Wordmark and number', '8 mm', ['Newsreader 400, the wordmark,', 'and Spline Sans Mono, the number.']], ['2  Scent', '9 mm', ['Newsreader 400, the scent name,', 'the largest line on the label.']], ['3  Values', '7 mm', ['Spline Sans Mono: weight, hours,', 'batch and date.']]];
  rows.forEach(([n, mm, d], i) => {
    const x = a4 ? 40 : 40 + i * 410, y = a4 ? 500 + i * 140 : 540, w = a4 ? 714 : 370;
    s += hr(P, x, y, w, C.glass) + tx(P, 'SMALL', { x, base: y + 30, c: C.wax, h: n });
    if (a4) { s += tx(P, 'D3', { right: x + w, base: y + 64, c: C.wax, h: mm }); d.forEach((l, j) => { s += tx(P, 'VAL', { x, base: y + 56 + j * 18, c: C.glass, h: l }); }); }
    else { s += tx(P, 'D3', { x, base: y + 76, c: C.wax, h: mm }); d.forEach((l, j) => { s += tx(P, 'VAL', { x, base: y + 104 + j * 18, c: C.glass, h: l }); }); }
  });
  if (a4) s += tx(P, 'TEXT', { x: 40, base: 960, c: C.wax, h: 'Three rows, always real data.' });
  return s;
});

// ---------------------------------------------------------------- stand-in drawings for the photograph frames (p28, p31)
// Flat fills in the brand's own colours, no type: each gives way to the photograph the moment <id>.webp is on disk (slot() in tokens.js).
const q = (P, x, y, w, h, bg, st) => rect(P, { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), bg, st });
const FL = 'border-radius:50% 50% 50% 50% / 68% 68% 32% 32%;';
const flameAt = (P, cx, wickY, s) => q(P, cx - 1, wickY - s * 0.35, 2, s * 0.35, C.soot) + q(P, cx - s * 0.28, wickY - s * 1.35, s * 0.56, s, C.pink, FL) + q(P, cx - s * 0.1, wickY - s * 0.75, s * 0.2, s * 0.38, C.wax, FL);
const lit = (P, x, y, w, h, s) => tumbler(P, x, y, w, h) + flameAt(P, x + w / 2, y + 3, s);
// p28 p3: the candle at home at night. A window onto a dark night, a shelf, the lit tumbler, an unlit one and two books.
const homeDraw = (P, f) => () => {
  const u = Math.min(f.w / 741, f.h / 494), sy = f.y + f.h * 0.87, X = (k) => f.x + f.w * k, wy = f.y + f.h * 0.05, ww = f.w * 0.34, wh = f.h * 0.65;
  let d = q(P, X(0.58), wy, ww, wh, C.smoke) + q(P, X(0.58) + 8, wy + 8, ww - 16, wh - 16, C.bottle);
  d += q(P, X(0.58) + ww / 2 - 3, wy + 8, 6, wh - 16, C.smoke) + q(P, X(0.58) + 8, wy + wh * 0.42, ww - 16, 6, C.smoke);
  d += q(P, X(0.58) + 28, wy + 28, 24 * u, 24 * u, C.wax, 'border-radius:50%;');
  d += q(P, f.x + 24, sy, f.w - 48, 10, C.smoke) + q(P, f.x + 60, sy + 10, 8, 26, C.smoke) + q(P, f.x + f.w - 68, sy + 10, 8, 26, C.smoke);
  d += lit(P, X(0.31), sy - 170 * u, 146 * u, 170 * u, 40 * u) + tumbler(P, X(0.13), sy - 120 * u, 100 * u, 120 * u);
  d += q(P, X(0.73), sy - 24 * u, 170 * u, 24 * u, C.soot) + q(P, X(0.75), sy - 46 * u, 140 * u, 22 * u, C.glass) + q(P, X(0.74) + 20 * u, sy - 66 * u, 120 * u, 20 * u, C.pink) + q(P, X(0.73) + 14 * u, sy - 16 * u, 90 * u, 3, C.wax);
  return d;
};
// p28 p1: the pour. A pitcher tilted over a tumbler on the bench, a thin stream of wax between, a cooling tumbler beside.
const pourDraw = (P, f) => () => {
  const u = Math.min(f.w / 400, f.h / 270), bench = f.y + f.h * 0.88, cx = f.x + f.w * 0.62, tw = 110 * u, th = 100 * u, lipY = f.y + f.h * 0.4;
  let d = q(P, f.x, bench, f.w, f.y + f.h - bench, C.smoke) + q(P, cx - 2, lipY - 4, 5, bench - th - lipY + 4, C.pink);
  d += tumbler(P, cx - tw / 2, bench - th, tw, th) + tumbler(P, f.x + f.w * 0.2, bench - 80 * u, 72 * u, 80 * u);
  const body = rect(P, { x: Math.round(cx), y: Math.round(lipY), w: 0, h: 0, st: 'transform:rotate(-24deg);transform-origin:0 0;', html: q(P, 0, -56 * u, 80 * u, 56 * u, C.soot, 'border-radius:0 0 8px 8px;') + q(P, -12 * u, -56 * u, 14 * u, 8, C.soot) + rect(P, { x: Math.round(74 * u), y: Math.round(-48 * u), w: Math.round(26 * u), h: Math.round(36 * u), bd: C.soot, bw: 7, st: 'border-radius:0 12px 12px 0;' }) });
  return d + body;
};
// p28 p2: the counter. Roller-door light at right, the bench, three glasses.
const counterDraw = (P, f) => () => {
  const u = Math.min(f.w / 282, f.h / 188), bench = f.y + f.h * 0.78;
  let d = q(P, f.x + f.w * 0.66, f.y, f.w * 0.34, bench - f.y, mix(C.wax, C.glass, 0.35)) + q(P, f.x, bench, f.w, f.y + f.h - bench, C.smoke);
  for (let i = 0; i < 3; i++) d += tumbler(P, f.x + f.w * (0.06 + i * 0.19), bench - (56 + i * 6) * u, 52 * u, (56 + i * 6) * u);
  return d + q(P, f.x + f.w * 0.69, bench - 34 * u, 60 * u, 34 * u, C.soot) + q(P, f.x + f.w * 0.69 + 6 * u, bench - 42 * u, 48 * u, 8 * u, C.pink);
};
// p31: the packaging still life. Wax paper sweep, the refill box (Bottle board, Pink label), a tumbler on its side, the care card.
const stillDraw = (P, f) => () => {
  // tall frame (16:9, 760 x 720): the objects are larger and stand lower, the sweep starts higher and daylight falls across the wall,
  // so the frame is not a bare wall over a strip of objects
  const tall = f.h >= 700, u = Math.min(f.w / 760, f.h / 720) * (tall ? 1.35 : 1.15), sh = f.y + f.h * (tall ? 0.36 : 0.4), bot = f.y + f.h * (tall ? 0.9 : 0.88), bw = 210 * u, bh = 190 * u, bx = f.x + f.w * (tall ? 0.27 : 0.3), dp = 54 * u, up = 50 * u;
  let d = tall ? rect(P, { x: f.x, y: f.y, w: f.w, h: f.h, html: `<svg width="${f.w}" height="${Math.round(sh - f.y)}" viewBox="0 0 ${f.w} ${Math.round(sh - f.y)}"><polygon points="${Math.round(f.w * 0.5)},0 ${f.w},0 ${f.w},${Math.round(sh - f.y)} ${Math.round(f.w * 0.3)},${Math.round(sh - f.y)}" fill="${mix(C.bottleRaised, C.wax, 0.1)}"/></svg>` }) : '';
  d += q(P, f.x, sh, f.w, f.y + f.h - sh, mix(C.wax, C.smoke, 0.18)) + q(P, f.x, sh, f.w, 2, C.smoke);
  const poly = (pts, c) => `<polygon points="${pts}" fill="${c}"/>`;
  const svg = `<svg width="${Math.round(bw + dp)}" height="${Math.round(bh + up)}" xmlns="http://www.w3.org/2000/svg">${poly(`0,${up} ${bw},${up} ${bw},${bh + up} 0,${bh + up}`, C.bottle)}${poly(`0,${up} ${dp},0 ${bw + dp},0 ${bw},${up}`, mix(C.bottle, C.glass, 0.35))}${poly(`${bw},${up} ${bw + dp},0 ${bw + dp},${bh} ${bw},${bh + up}`, mix(C.bottle, C.soot, 0.3))}</svg>`;
  d += rect(P, { x: Math.round(bx), y: Math.round(bot - bh - up), w: Math.round(bw + dp), h: Math.round(bh + up), html: svg });
  const lw = bw * 0.7, lh = lw / 3, lx = bx + (bw - lw) / 2, ly = bot - bh * 0.55 - lh / 2;
  d += q(P, lx, ly, lw, lh, C.pink) + q(P, lx + lw * 0.07, ly + lh * 0.2, lw * 0.34, 3, C.soot) + q(P, lx + lw * 0.07, ly + lh * 0.52, lw * 0.6, 2, C.soot) + q(P, lx + lw * 0.07, ly + lh * 0.74, lw * 0.46, 2, C.soot);
  const tw = 104 * u, th = 126 * u, tcx = f.x + f.w * (tall ? 0.87 : 0.82), tcy = bot - tw / 2 - 6 * u;
  d += rect(P, { x: Math.round(tcx - tw / 2), y: Math.round(tcy - th / 2), w: Math.round(tw), h: Math.round(th), st: 'transform:rotate(-90deg);', html: tumbler(P, 0, 0, tw, th) + q(P, tw * 0.1, th * 0.42, tw * 0.8, tw * 0.8 / 3, C.pink) });
  const cw = 74 * 1.5 * u, ch = 105 * 1.5 * u, cx0 = f.x + f.w * (tall ? 0.04 : 0.08), cy0 = bot - ch + 10 * u;
  d += rect(P, { x: Math.round(cx0), y: Math.round(cy0), w: Math.round(cw), h: Math.round(ch), bg: C.wax, bd: C.soot, st: 'transform:rotate(-4deg);' }) + q(P, cx0 + 14 * u, cy0 + 18 * u, cw * 0.5, 4, C.soot) + q(P, cx0 + 14 * u, cy0 + 40 * u, cw * 0.7, 2, C.smoke) + q(P, cx0 + 14 * u, cy0 + 52 * u, cw * 0.6, 2, C.smoke) + q(P, cx0 + 14 * u, cy0 + 64 * u, cw * 0.66, 2, C.smoke);
  return d;
};

// p30 m1: the product page on a phone held in one hand, tilted. The screen is the p15 screen (light theme) with two detail rows under it,
// so the phone runs off the foot of the frame; the palm is behind, fingers at left, thumb at right. Drawn in the frame's own coordinates.
const phoneHand = (P, f, a4) => {
  const R = P.theme.roles.light, pw = a4 ? 380 : 330, bz = 12, bw = pw + 2 * bz, x0 = Math.round((f.w - bw) / 2), y0 = 90, skin = mix(C.pink, C.smoke, 0.5);
  const sc = screen(P, x0 + bz, y0 + bz, pw, R), ex = 120, bodyH = sc.h + ex + 2 * bz, ey = y0 + bz + sc.h;
  let d = q(P, x0 - 26, y0 + 230, bw + 52, f.h, skin, 'border-radius:70px 70px 0 0;');
  d += q(P, x0, y0, bw, bodyH, C.soot, 'border-radius:18px;') + q(P, x0 + bw / 2 - 30, y0 + 4, 60, 4, mix(C.soot, C.smoke, 0.5), 'border-radius:2px;');
  d += rect(P, { x: x0 + bz, y: ey - 1, w: pw, h: ex + 1, bg: R.surface, bd: R.border }) + sc.html;
  [['Burn time', 'about 60 hours'], ['Refill', '$44, Saturdays']].forEach(([k, v], i) => {
    const y = ey + 6 + i * 52;
    d += rect(P, { x: x0 + bz + 14, y, w: pw - 28, h: 1, bg: R.border }) + tx(P, 'SMALL', { x: x0 + bz + 14, base: y + 22, c: R.text, h: k }) + tx(P, 'VAL', { x: x0 + bz + 14, base: y + 42, c: R.quiet, h: v });
  });
  [260, 308, 356].forEach((fy) => { d += q(P, x0 - 36, y0 + fy, 60, 34, skin, 'border-radius:17px;'); });
  d += q(P, x0 + bw - 80, ey + 30, 130, 46, skin, 'border-radius:23px;transform:rotate(8deg);');
  return rect(P, { x: 0, y: 0, w: f.w, h: f.h, st: 'transform:rotate(-5deg);transform-origin:50% 100%;', html: d });
};
// p32 m2: the Saturday post on a phone lying on the bench, seen from above; low light from the left throws the phone's shadow right.
const phoneBench = (P, f, a4) => {
  const R = P.theme.roles.light, pw = 230, bz = 10, bw = pw + 2 * bz, plane = mix(C.wax, C.smoke, 0.2);
  const x0 = a4 ? Math.round(f.w * 0.7 - bw / 2) : Math.round((f.w - bw) / 2), y0 = a4 ? 48 : 70, sh = a4 ? 304 : 396, bodyH = sh + 2 * bz, sx = x0 + bz, sy = y0 + bz;
  let d = q(P, 0, 0, f.w, f.h, plane);
  d += rect(P, { x: 0, y: 0, w: f.w, h: f.h, html: `<svg width="${f.w}" height="${f.h}" viewBox="0 0 ${f.w} ${f.h}"><polygon points="0,0 ${Math.round(f.w * 0.5)},0 ${Math.round(f.w * 0.2)},${f.h} 0,${f.h}" fill="${mix(C.wax, plane, 0.5)}"/></svg>` });
  // tumblers seen from above: Bottle rim, wax top, a short pink arc where the label sits, the wick
  const glass = (cx, cy, r) => { const rr = Math.round(r * 0.93), cf = 2 * Math.PI * rr; return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${C.bottle}"/><circle cx="${cx}" cy="${cy}" r="${Math.round(r * 0.88)}" fill="${C.wax}"/><circle cx="${cx}" cy="${cy}" r="${rr}" fill="none" stroke="${C.pink}" stroke-width="${Math.max(4, Math.round(r * 0.1))}" stroke-dasharray="${Math.round(cf * 0.16)} ${Math.round(cf * 0.84)}" transform="rotate(-30 ${cx} ${cy})"/><circle cx="${cx}" cy="${cy}" r="3" fill="${C.soot}"/>`; };
  const gl = a4 ? [[140, 280, 88], [292, 330, 52]] : [[62, 554, 42], [388, 554, 38]];
  d += rect(P, { x: 0, y: 0, w: f.w, h: f.h, html: `<svg width="${f.w}" height="${f.h}" viewBox="0 0 ${f.w} ${f.h}">${gl.map(([a, b, r]) => glass(a, b, r)).join('')}</svg>` });
  d += q(P, x0 + 16, y0 + 10, bw, bodyH, mix(plane, C.smoke, 0.35)) + q(P, x0, y0, bw, bodyH, C.soot, 'border-radius:18px;') + q(P, sx, sy, pw, sh, R.surface);
  d += q(P, sx + pw / 2 - 26, sy + 6, 52, 8, C.soot, 'border-radius:4px;');
  d += q(P, sx + 14, sy + 24, 32, 32, C.bottle, 'border-radius:50%;') + rect(P, { x: sx + 14, y: sy + 24, w: 32, h: 32, html: stamp(P.theme, 32, C.wax) });
  d += tx(P, 'SMALL', { x: sx + 56, base: sy + 38, c: R.text, wt: 600, h: 'cullet' }) + tx(P, 'SMALL', { x: sx + 56, base: sy + 56, c: R.quiet, h: 'Marrickville' });
  d += q(P, sx, sy + 66, pw, pw, C.pink) + lines(P, 'D3', COPY.posts.sat, pw - 32, { x: sx + 16, base: sy + 66 + 52, c: C.soot }).html;
  if (!a4) {
    [0, 1, 2].forEach((i) => { d += rect(P, { x: sx + 14 + i * 30, y: sy + 66 + pw + 16, w: 18, h: 18, bd: C.soot, bw: 2, st: 'border-radius:50%;' }); });
    d += lines(P, 'SMALL', 'Refills this Saturday. Bring your glass.', pw - 28, { x: sx + 14, base: sy + 66 + pw + 62, c: R.text }).html;
  }
  return d;
};
// crops of the p28 drawings for the feed tiles: the source drawing at scale k, shifted so the tile shows the part at (ox, oy) of the source
const cropTile = (P, tile, src, ox, oy, k, draw) => () => rect(P, { x: tile.x, y: tile.y, w: tile.w, h: tile.h, st: 'overflow:hidden;', html: draw(P, { x: -Math.round(ox * k), y: -Math.round(oy * k), w: Math.round(src[0] * k), h: Math.round(src[1] * k) })() });

// ---------------------------------------------------------------- 28 imagery. Layout: three unequal frames
export const imagery = page('wax', (P, L) => {
  const a4 = L.a4;
  let s = '';
  if (!a4) {
    s += slot(P, { id: 'p3', x: 40, y: 96, w: 741, h: 494, label: 'The candle at home at night', draw: homeDraw(P, { x: 40, y: 96, w: 741, h: 494 }) }) + slot(P, { id: 'p1', x: 805, y: 96, w: 435, h: 290, label: 'The pour', draw: pourDraw(P, { x: 805, y: 96, w: 435, h: 290 }) }) + slot(P, { id: 'p2', x: 805, y: 410, w: 435, h: 180, label: 'The counter', draw: counterDraw(P, { x: 805, y: 410, w: 435, h: 180 }) });
    COPY.imagery.forEach((l, i) => { s += tx(P, 'SMALL', { x: 40, base: 628 + i * 18, c: 'ink', h: l }); });
    s += tx(P, 'VAL', { x: 805, base: 664, c: 'quiet', h: COPY.credit });
  } else {
    s += slot(P, { id: 'p3', x: 40, y: 100, w: 714, h: 476, label: 'The candle at home at night', draw: homeDraw(P, { x: 40, y: 100, w: 714, h: 476 }) }) + slot(P, { id: 'p1', x: 40, y: 600, w: 346, h: 330, label: 'The pour', draw: pourDraw(P, { x: 40, y: 600, w: 346, h: 330 }) }) + slot(P, { id: 'p2', x: 408, y: 600, w: 346, h: 220, label: 'The counter', draw: counterDraw(P, { x: 408, y: 600, w: 346, h: 220 }) });
    COPY.imagery.forEach((l, i) => { s += tx(P, 'SMALL', { x: 40, base: 972 + i * 22, c: 'ink', h: l }); });
    s += tx(P, 'VAL', { x: 408, base: 850, c: 'quiet', h: COPY.credit });
  }
  return s;
});

// ---------------------------------------------------------------- 29 open-use. Layout: counter full bleed
export const openUse = page('bottle', (P, L) => {
  const a4 = L.a4;
  // stand-in drawing: daylight from the roller door at right, the counter, glasses on it (no label: the label is in the photograph)
  const bench = L.H - Math.round(L.H * 0.3), draw = () => {
    let d = rect(P, { x: Math.round(L.W * 0.68), y: 0, w: L.W - Math.round(L.W * 0.68), h: bench, bg: mix(C.bottleRaised, C.glass, 0.18) });
    d += rect(P, { x: 0, y: bench, w: L.W, h: L.H - bench, bg: mix(C.bottle, C.soot, 0.25) }) + rect(P, { x: 0, y: bench, w: L.W, h: 6, bg: C.glass });
    if (a4) {
      // the room behind the bench: a pendant lamp, two shelves of stock at left, the roller-door housing and the bench front in panels
      const hair = mix(C.bottle, C.glass, 0.3), cx = 300;
      d += rect(P, { x: 540, y: 0, w: L.W - 540, h: 56, bg: mix(C.bottle, C.soot, 0.2) });
      for (let y = 14; y < 56; y += 14) d += rect(P, { x: 540, y, w: L.W - 540, h: 1, bg: hair });
      d += rect(P, { x: cx, y: 0, w: 2, h: 232, bg: hair }) + rect(P, { x: cx - 46, y: 232, w: 94, h: 48, bg: C.pink, st: 'border-radius:47px 47px 0 0;' }) + rect(P, { x: cx - 12, y: 280, w: 26, h: 8, bg: C.wax });
      [[500, [80, 96, 72, 88, 100, 76]], [610, [96, 72, 88, 100, 80, 84]]].forEach(([sy, hs], r) => {
        d += rect(P, { x: 40, y: sy, w: 480, h: 8, bg: hair });
        hs.forEach((h, i) => { const w = Math.round(h * 0.78); d += tumbler(P, 48 + i * 80, sy - h, w, h, {}) + (i % 3 === r % 3 ? rect(P, { x: 48 + i * 80 + Math.round(w * 0.12), y: sy - Math.round(h * 0.5), w: Math.round(w * 0.76), h: Math.round(w * 0.25), bg: C.pink }) : ''); });
      });
      for (let x = 198; x < L.W - 100; x += 199) d += rect(P, { x, y: bench + 6, w: 1, h: L.H - bench - 6, bg: hair });
      d += rect(P, { x: 0, y: L.H - 28, w: L.W, h: 28, bg: mix(C.bottle, C.soot, 0.4) });
    }
    const n = a4 ? 5 : 9, g = Math.round((L.W - 80) / n);
    for (let i = 0; i < n; i++) { const w = [96, 80, 112, 88, 104][i % 5] * (a4 ? 1 : 1), h = Math.round(w * [1.19, 1.2, 1.2, 1.1, 1.25][i % 5]); d += tumbler(P, 40 + i * g + Math.round((g - w) / 2), bench - h, w, h, {}); }
    return d;
  };
  let s = slot(P, { id: 'p2', x: 0, y: 0, w: L.W, h: L.H, label: 'The Saturday refill counter, daylight from the open roller door at right', pos: '50% 50%', draw });
  s += tx(P, 'D2', { x: 40, base: a4 ? 1060 : 640, c: C.wax, h: P.ctx.title });
  // 16:9: the slot caption runs along the left at y 202, so the section list sits in the right half, clear of it (as on open-label)
  s += pageRows(P, a4 ? 40 : L.cb(6, 1).x, 112, 26, C.wax);
  return s;
});

// ---------------------------------------------------------------- 30 digital. Layout: phone in hand
export const digital = page('wax', (P, L) => {
  const a4 = L.a4, rx = a4 ? 40 : L.cb(5, 1).x, rw = a4 ? 714 : L.cb(5, 3).w;
  const f = a4 ? { x: 40, y: 80, w: 714, h: 620 } : { x: 40, y: 72, w: 588, h: 608 };
  let s = slot(P, { id: 'm1', ...f, label: 'The product page on a phone in hand, held tilted about 8 degrees', draw: () => clipTo(P, f, phoneHand(P, f, a4)) });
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
  let s = a4 ? slot(P, { id: 'm3', x: 0, y: 0, w: 794, h: 640, label: 'Label, refill box and care card on a Wax paper sweep, one tumbler on its side', draw: stillDraw(P, { x: 0, y: 0, w: 794, h: 640 }) }) : slot(P, { id: 'm3', x: 0, y: 0, w: 760, h: 720, label: 'Label, refill box and care card on a Wax paper sweep, one tumbler on its side', draw: stillDraw(P, { x: 0, y: 0, w: 760, h: 720 }) });
  COPY.print.forEach(([k, v], i) => {
    const y = (a4 ? 700 : 120) + i * (a4 ? 130 : 170);
    s += tx(P, 'D3', { x: rx, base: y + 30, c: 'ink', h: k }) + lines(P, 'VAL', v, rw, { x: rx, base: y + 62, c: 'quiet' }).html;
  });
  return s;
});

// ---------------------------------------------------------------- 32 social. Layout: profile grid and phone
export const social = page('wax', (P, L) => {
  const a4 = L.a4, ps = a4 ? 236 : 220, gp = a4 ? 3 : 4, gx = 40, gy = a4 ? 110 : 120, th = P.theme;
  const pos = (i) => [gx + (i % 3) * (ps + gp), gy + Math.floor(i / 3) * (ps + gp)];
  const post = (i, bg, text, ink, mini) => { const [x, y] = pos(i); let r = rect(P, { x, y, w: ps, h: ps, bg }); const tw = a4 ? 64 : 76; if (mini) r += tumbler(P, x + Math.round((ps - tw) / 2), y + 24, tw, Math.round(tw * 1.19), {}); r += lines(P, 'D3', text, a4 ? ps - 56 : ps - 32, { x: x + 16, base: y + (mini ? (a4 ? 140 : 160) : 52), c: ink }).html; return r; };
  const dark = mix(C.bottle, C.soot, 0.35);
  // the three photograph tiles are crops of the p28 drawings (until the photographs are on disk)
  const k = ps / 220, tile = (i, id, src, ox, oy, kk, draw) => { const [x, y] = pos(i), tl = { x, y, w: ps, h: ps }; return slot(P, { id, ...tl, label: '', plain: true, draw: cropTile(P, tl, src, ox, oy, kk * k, draw) }); };
  let s = tile(0, 'p1', [435, 290], 190, 36, 1, pourDraw);
  s += post(1, dark, COPY.posts.batch, C.wax, true) + tile(2, 'p3', [741, 494], 225, 205, 0.9, homeDraw);
  s += post(3, C.pink, COPY.posts.sat, C.soot, false) + tile(4, 'p2', [423, 282], 130, 60, 1, counterDraw) + post(5, C.bottle, COPY.posts.back, C.wax, false);
  const gh = 2 * ps + gp;
  s += tx(P, 'SMALL', { x: gx, base: gy + gh + 32, c: 'ink', h: COPY.social });
  const mf = a4 ? { x: 40, y: 640, w: 714, h: 420 } : { x: L.cb(5, 1).x, y: 40, w: L.cb(5, 3).w, h: 600 };
  s += slot(P, { id: 'm2', ...mf, label: '', plain: true, draw: () => clipTo(P, mf, phoneBench(P, mf, a4)) });
  s += tx(P, 'VAL', { x: mf.x, base: mf.y + mf.h + 22, c: 'quiet', h: 'Saturday post, phone on the bench, low light' });
  return s;
});

// ---------------------------------------------------------------- 33 summary. Layout: label sheet
export const summary = page('bottle', (P, L) => {
  const a4 = L.a4, th = P.theme, n = 12, cols = a4 ? 2 : 4, lw = a4 ? 345 : 282, lh = Math.round(lw / 3), gp = a4 ? 16 : 24, x0 = 40, y0 = a4 ? 260 : 200;
  // the four brand colours by name; a project's palette has its own names, so fall back by position and drop repeats
  const sw = ['Bottle', 'Pink', 'Wax', 'Soot'].map((nm, i) => th.colours.find((c) => c.name === nm) || th.colours[i % Math.max(1, th.colours.length)]).filter((c, i, a) => c && a.findIndex((d) => d && d.hex === c.hex) === i);
  const items = [['cullet', 'The wordmark'], ...sw.map((c) => [c.name, c.hex]),['Newsreader', 'Headlines'], ['Hanken, Spline Mono', 'Text and values'], ['One label per object', 'Never two'], ['Label on glass only', 'Not on Wax'], ['Glass: always Bottle', 'No other tint'], ['Keep the glass.', "We'll refill it."], [th.brand.site, 'Refills by post']];
  // 16:9 has room for a fourth row: the three sizes and the counter
  if (!a4) items.push(['Small, 140 g', 'about 30 h'], ['Medium, 300 g', 'about 60 h'], ['Large, 600 g', 'about 110 h'], ['Saturdays 10 to 3', 'Marrickville']);
  let s = lines(P, 'D2', COPY.summary, a4 ? 714 : 1200, { x: 40, base: 136, c: 'ink' }).html;
  items.forEach(([nm, v], i) => {
    const c = i % cols, r = Math.floor(i / cols), size = 24;
    s += label(P, x0 + c * (lw + gp), y0 + r * (lh + gp), lw, { no: String(i + 1).padStart(2, '0'), scent: nm, vals: v, size });
  });
  return s;
});

// ---------------------------------------------------------------- 34 contact. Layout: Saturday counter
export const contact = page('wax', (P, L) => {
  const a4 = L.a4, B = P.theme.brand;
  let s = lines(P, a4 ? 'D1' : 'D2', COPY.contact.head, a4 ? 714 : L.cb(0, 6).w, { x: 40, base: a4 ? 200 : 200, c: 'ink' }).html;
  [`${B.contactName}, ${B.contactRole.toLowerCase()}`, B.email, B.phone, B.site].forEach((l, i) => { s += tx(P, 'TEXT', { x: 40, base: (a4 ? 560 : 420) + i * 34, c: 'ink', h: l }); });
  const rx = a4 ? 40 : L.cb(5, 1).x;
  s += tx(P, 'VAL', { x: rx, base: a4 ? 780 : 400, c: 'ink', h: COPY.contact.when }) + tx(P, 'VAL', { x: rx, base: a4 ? 802 : 424, c: 'quiet', h: COPY.contact.where });
  s += rect(P, { x: a4 ? 594 : L.cb(7, 1).x + 129 - 160, y: a4 ? 720 : 480, w: 160, h: 160, html: stamp(P.theme, 160, P.T.ink, { arc: B.stampArc }) });
  s += tx(P, 'VAL', { x: rx, base: a4 ? 1080 : 640, c: 'quiet', h: `${B.edition.n}, ${B.edition.date}` });
  return s;
});
