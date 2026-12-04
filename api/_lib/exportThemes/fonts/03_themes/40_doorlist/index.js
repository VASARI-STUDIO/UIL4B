// Doorlist: a gig ticket and the door list (SPEC 3.3). Demo brand: Encore, a bar and live music room in Brunswick.
// Chrome: Stock pages, Night and Door red dividers, square corners, one perforation (4 px holes every 8 px) that splits stub from ticket.
// Anybody (width 150, 800) is the display face; Work Sans 400 and 500 carry the text; DM Mono carries times, ratios and numbers.
import { rect, t, hr, kv, kit, logo, logoIn, logoHtml, esc, tones, textOn } from '../../08_v2_book/lib/blocks.js';
import { C, N, pad2, pad4, hhmm, edge, perf, notch, holeColour, ew, ticket, dlFrame as frame, wrapLib } from './tokens.js';
import * as PG from './pages.js';
import * as RF from './refs.js';
import * as RS from './restyle.js';
import * as R2 from './restyle2.js';
import * as A4 from './a4.js';
import { defaults } from '../../08_v2_book/lib/pages.js';
import { oklch, oklchText, rgbText, cmykText, contrast, ratioText, verdict, mix } from '../../08_v2_book/lib/tones.js';
import { TITLES as PAGE_TITLES } from '../../08_v2_book/lib/pagelist.js';

const F = (family, weight, file) => ({ family, weight, file });

// The mark: an E on a 5 x 5 grid of 10, and two colon dots that sit in the two gaps between the bars (one grid row each).
function mark(h, fg, ac) {
  const d = ac || fg;
  return `<svg width="${h}" height="${h}" viewBox="0 0 50 50"><path d="M0 0H30V10H10V20H26V30H10V40H30V50H0Z" fill="${fg}"/><circle cx="45" cy="15" r="5" fill="${d}"/><circle cx="45" cy="35" r="5" fill="${d}"/></svg>`;
}

// ---- the running order of the night (the bill)
const BILL = [['20:00', 'Doors'], ['20:45', 'Sable Coast'], ['21:30', 'The Quiet Engines'], ['22:30', 'Mira Holt'], ['23:30', 'Curfew']];

// The device: the door list ticket. who: the ticket on Stock. device: the perforation at 8 x and at 1:1.
function device(P, R, kind) {
  const g = P.g, T = N;
  if (kind === 'device') return deviceDiagram(P, R);
  const sw = g.a4 ? 176 : 144, bw = R.w - sw, headH = 64, footH = 88, rowH = Math.floor((R.h - headH - footH) / BILL.length);
  let s = rect(P, { x: R.x, y: R.y, w: bw, h: R.h, bg: C.night });
  s += rect(P, { x: R.x + bw, y: R.y, w: sw, h: R.h, bg: C.red });
  s += perf(P, R.x + bw, R.y + 12, R.h - 24, C.night);
  s += t(P, { f: 'm', x: R.x + 24, base: R.y + 36, size: 12, c: T.quiet, h: 'SAT 12 DEC. THE FALLOW ROOM, BRUNSWICK' });
  BILL.forEach(([tm, who], i) => {
    const y = R.y + headH + i * rowH;
    s += hr(P, R.x + 24, y, bw - 48, T.hair);
    s += t(P, { f: 'm', x: R.x + 24, y: y + 12, size: 12, c: T.quiet, h: tm });
    s += t(P, { f: 'd', x: R.x + 24, y: y + 32, size: 24, line: 32, c: T.ink, h: who });
  });
  s += hr(P, R.x + 24, R.y + R.h - footH, bw - 48, T.hair);
  s += t(P, { x: R.x + 24, y: R.y + R.h - footH + 16, w: bw - 48, size: g.a4 ? 15 : 16, line: 24, c: T.ink, h: 'Three acts every Saturday. Doors at 8.' });
  const K = tones(C.red, C.night, C.stock);
  s += t(P, { f: 'm', x: R.x + bw + 24, base: R.y + 36, size: 12, c: K.ink, h: 'No. 0001' });
  s += t(P, { f: 'd', x: R.x + bw + 24, y: R.y + R.h / 2 - 48, w: sw - 48, size: 24, line: 32, c: K.ink, html: 'Sat<br>12<br>Dec' });
  s += t(P, { x: R.x + bw + 24, base: R.y + R.h - 28, size: 12, wt: 500, c: K.ink, h: 'ADMIT TWO' });
  return s;
}
function deviceDiagram(P, R) {
  const T = N, g = P.g, zw = g.a4 ? 300 : 360;
  let s = rect(P, { x: R.x, y: R.y, w: R.w, h: R.h, bg: C.night });
  // left: eight times life size, five holes
  const cx = R.x + 120, y0 = R.y + 72, pitch = 64;
  s += rect(P, { x: cx - 1, y: R.y + 24, w: 2, h: R.h - 48, bg: T.hair });
  for (let i = 0; i < 6; i++) s += rect(P, { x: cx - 16, y: y0 + i * pitch - 16 + 8, w: 32, h: 32, bg: C.stock, r: 16 });
  s += rect(P, { x: cx + 40, y: y0 - 8 + 8, w: 1, h: 32, bg: T.quiet });
  s += t(P, { f: 'm', x: cx + 56, base: y0 + 12, size: 12, c: T.ink, h: 'Hole: 4 px across' });
  s += rect(P, { x: cx + 40, y: y0 + 8 + 16 - 0, w: 1, h: 0, bg: T.quiet });
  s += rect(P, { x: cx + 40, y: y0 + 24, w: 1, h: 64, bg: T.quiet });
  s += t(P, { f: 'm', x: cx + 56, base: y0 + 60, size: 12, c: T.ink, h: 'Pitch: 8 px, centre to centre' });
  s += t(P, { f: 'm', x: cx + 56, base: y0 + 76, size: 12, c: T.quiet, h: 'Shown at 8 times life size' });
  s += t(P, { f: 'm', x: cx + 56, base: y0 + 188, size: 12, c: T.ink, h: 'The line runs the full height' });
  s += t(P, { f: 'm', x: cx + 56, base: y0 + 204, size: 12, c: T.quiet, h: 'of the ticket, edge to edge' });
  // right: the same line at 1:1 on a wristband-stock ticket with a Door red stub
  const tx = R.x + R.w - zw - 24, ty = R.y + 72, th = R.h - 144, sw = 88, bw = zw - sw;
  s += rect(P, { x: tx, y: ty, w: bw, h: th, bg: C.band });
  s += rect(P, { x: tx + bw, y: ty, w: sw, h: th, bg: C.red });
  s += perf(P, tx + bw, ty + 8, th - 16, C.night);
  s += notch(P, tx + bw, ty, C.night) + notch(P, tx + bw, ty + th, C.night);
  const B = tones(C.band, C.night, C.stock), K = tones(C.red, C.night, C.stock);
  s += t(P, { f: 'm', x: tx + 20, y: ty + 20, size: 12, c: B.quiet, h: theme.brand.dl.cover.room });
  s += t(P, { f: 'd', x: tx + 20, y: ty + th - 88, w: bw - 32, size: 24, line: 32, c: B.ink, html: 'Doors at 8.' });
  s += t(P, { f: 'm', x: tx + 20, base: ty + th - 20, size: 12, c: B.quiet, h: 'General admission' });
  s += t(P, { f: 'm', x: tx + bw + 20, y: ty + 20, size: 12, c: K.ink, h: 'No.' });
  s += t(P, { f: 'm', x: tx + bw + 20, base: ty + th - 20, size: 12, c: K.ink, h: '0001' });
  s += t(P, { f: 'm', x: tx, y: ty + th + 16, size: 12, c: T.quiet, h: 'Life size, 1:1' });
  return s;
}

// Wheel: a record label. Grooves every 8 px; hue is the angle (0 at the top, clockwise); radius is chroma; the neutrals sit round the spindle.
function wheel(P, R, cs) {
  const g = P.g, r = g.a4 ? 268 : 244, S = 2 * r, font = P.theme.fonts.mono, o = r, rl = Math.round(r * 0.36), hole = 7;
  const pt = (hue, rad) => { const a = ((hue - 90) * Math.PI) / 180; return [o + Math.cos(a) * rad, o + Math.sin(a) * rad]; };
  const groove = mix(C.night, C.stock, 0.14);
  let svg = `<svg width="${S}" height="${S}" viewBox="0 0 ${S} ${S}"><circle cx="${o}" cy="${o}" r="${r}" fill="${C.night}"/>`;
  for (let rr = rl + 12; rr < r - 8; rr += 8) svg += `<circle cx="${o}" cy="${o}" r="${rr}" fill="none" stroke="${groove}" stroke-width="1"/>`;
  svg += `<circle cx="${o}" cy="${o}" r="${rl}" fill="${C.stage}" stroke="${N.hair}" stroke-width="1"/>`;
  for (let i = 0; i < 24; i++) { const hu = i * 15, long = i % 6 === 0, [x1, y1] = pt(hu, r - 3), [x2, y2] = pt(hu, r - (long ? 11 : 6)); svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${long ? N.ink : N.quiet}" stroke-width="${long ? 2 : 1}"/>`; }
  [0, 90, 180, 270].forEach((hu) => { const [x, y] = pt(hu, r - 24); svg += `<text x="${x}" y="${y + 4}" text-anchor="middle" font-family="${font}" font-size="12" fill="${N.quiet}">${hu}</text>`; });
  const chroma = cs.filter((c) => c.o.c >= 0.03), neutral = cs.filter((c) => c.o.c < 0.03);
  const labels = [];
  chroma.forEach((c) => {
    const rad = rl * 0.45 + Math.min(1, c.o.c / 0.22) * (r - 40 - rl * 0.45), [x, y] = pt(c.o.h, rad), [x1, y1] = pt(c.o.h, r), [x2, y2] = pt(c.o.h, r + 20);
    svg += `<line x1="${o}" y1="${o}" x2="${x1}" y2="${y1}" stroke="${N.quiet}" stroke-width="1"/>`;
    svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${P.T.ink}" stroke-width="1"/>`;
    svg += `<circle cx="${x}" cy="${y}" r="14" fill="${c.hex}" stroke="${C.stock}" stroke-width="2"/>`;
    labels.push({ x: x2, y: y2, c });
  });
  neutral.slice(0, 4).forEach((c, i, a) => { const [x, y] = pt((360 / a.length) * i + 200, rl * 0.52); svg += `<circle cx="${x}" cy="${y}" r="9" fill="${c.hex}" stroke="${C.stock}" stroke-width="1.5"/>`; });
  svg += `<circle cx="${o}" cy="${o}" r="${hole}" fill="${P.ground}"/></svg>`;
  let s = rect(P, { x: R.x, y: R.y + (R.h - S) / 2, w: S, h: S, html: svg });
  const top = R.y + (R.h - S) / 2;
  labels.forEach(({ x, y, c }) => {
    const lx = R.x + x + 8, ly = top + y;
    s += hr(P, R.x + x, ly, 8, P.T.ink);
    s += t(P, { f: 'm', x: lx + 4, base: ly + 4, size: 12, c: 'ink', h: `${c.name} ${Math.round(c.o.h)} deg` });
    s += t(P, { f: 'm', x: lx + 4, base: ly + 20, size: 12, c: 'quiet', h: `chroma ${c.o.c.toFixed(2)}` });
  });
  const ny = top + S - 64;
  s += t(P, { f: 'm', x: R.x + S + 24, base: ny, size: 12, c: 'ink', h: neutral.map((c) => c.name).join(', ') });
  s += t(P, { f: 'm', x: R.x + S + 24, base: ny + 16, size: 12, c: 'quiet', h: 'round the spindle:' });
  s += t(P, { f: 'm', x: R.x + S + 24, base: ny + 32, size: 12, c: 'quiet', h: 'the neutral axis' });
  return s;
}

// On screen: the Encore site, 784 wide (A4: the live width)
function digital(P) {
  const g = P.g, x = g.col(0), y = 96, w = g.a4 ? g.inner : 784, h = g.a4 ? 664 : 552, T = N;
  let s = rect(P, { x, y, w, h, bg: C.night });
  s += rect(P, { x, y, w, h: 56, bg: C.stage });
  s += logo(P, 'lockup', { x: x + 24, y: y + 15, h: 26, fg: C.stock, ac: C.red, id: 'dg' });
  [['This Saturday', 0], ['Past nights', 1], ['The room', 2]].forEach(([n, i]) => { s += t(P, { x: x + w - 440 + i * 104, base: y + 32, size: 12, c: T.ink, h: n }); });
  s += rect(P, { x: x + w - 128 - 24, y: y + 12, w: 128, h: 32, bg: C.red });
  s += t(P, { x: x + w - 152, base: y + 32, w: 128, ta: 'center', size: 12, wt: 500, c: C.night, h: 'Get on the list' });
  s += t(P, { f: 'm', x: x + 32, y: y + 88, size: 12, c: T.quiet, h: 'SAT 12 DEC. THE FALLOW ROOM, BRUNSWICK' });
  s += t(P, { f: 'd', x: x + 32, y: y + 120, w: w - 64, size: g.a4 ? 40 : 48, line: g.a4 ? 48 : 56, c: T.ink, html: "Doors at 8.<br>You're on the list." });
  const by = y + (g.a4 ? 248 : 280);
  BILL.slice(1, 4).forEach(([tm, who], i) => {
    const ry = by + i * 56;
    s += hr(P, x + 32, ry, w - 64, T.hair);
    s += t(P, { f: 'm', x: x + 32, base: ry + 33, size: 12, c: T.quiet, h: tm });
    s += t(P, { f: 'd', x: x + 120, base: ry + 36, size: 24, line: 32, c: T.ink, h: who });
  });
  s += hr(P, x + 32, by + 168, w - 64, T.hair);
  s += t(P, { x: x + 32, y: y + h - 88, size: 16, line: 24, c: T.ink, h: '86 of 120 on the list.' });
  s += t(P, { x: x + 32, y: y + h - 64, size: 12, c: T.quiet, h: 'Three acts every Saturday at The Fallow Room, Brunswick.' });
  s += rect(P, { x: x + w - 32 - 176, y: y + h - 72, w: 176, h: 40, bg: C.red });
  s += t(P, { x: x + w - 32 - 176, base: y + h - 48, w: 176, ta: 'center', size: 16, wt: 500, c: C.night, h: 'Get on the list' });
  // the notes: each beside the part it describes
  const notes = [[y + 28, 'Bar', 'Stage, 56 px, the lockup left'], [y + 120, 'Headline', 'Anybody 48: the time and the promise'], [by + 28, 'The bill', 'Times in DM Mono, acts in Anybody 24'], [y + h - 52, 'Button', 'Door red, square, one a screen']];
  if (!g.a4) {
    const nx = g.col(8), nw = g.span(4);
    notes.forEach(([ny, k, v]) => {
      s += hr(P, nx - 40, ny + 8, 40, 'hair');
      s += t(P, { f: 'm', x: nx, base: ny + 12, size: 12, c: 'ink', h: k });
      s += t(P, { x: nx, y: ny + 20, w: nw, size: 12, c: 'quiet', h: v });
    });
  } else {
    const rows = notes.map(([, k, v]) => [k, v]);
    rows.forEach(([k, v], i) => {
      const yy = y + h + 32 + i * 56;
      s += hr(P, x, yy, g.inner) + t(P, { f: 'm', x, y: yy + 16, size: 12, c: 'ink', h: k }) + t(P, { x: g.col(2), y: yy + 16, w: g.span(4), size: 12, c: 'quiet', h: v });
    });
  }
  return s;
}

// Imagery: type as image, colour as image, product UI drawn in code
function imagery(P, tiles) {
  const T = P.theme, out = [], [a, b, c] = tiles, fnt = T.fonts.display, big = a.h > 440 ? 400 : 400;
  out.push(rect(P, { x: a.x, y: a.y, w: a.w, h: a.h, bg: C.night, st: 'overflow:hidden', html: `<div data-bleed class="a" style="left:24px;top:${a.h - 330}px;white-space:nowrap;font:800 ${big}px/${big}px ${fnt};letter-spacing:0;color:${C.stock}">E<span style="color:${C.red}">:</span></div>` }));
  out.push(t(P, { x: a.x, y: a.y + a.h + 8, w: a.w, size: 12, c: 'quiet', h: 'Type as image. The mark\'s own letter at 400 px, cropped by the frame.' }));
  const shares = [[C.stock, 35], [C.night, 35], [C.stage, 15], [C.red, 10], [C.band, 5]];
  let hx = 0, bs = '';
  shares.forEach(([hex, sh], i) => { const ww = i === shares.length - 1 ? b.w - hx : Math.round((sh / 100) * b.w); bs += `<div class="a" style="left:${hx}px;top:0;width:${ww}px;height:${b.h}px;background:${hex}"></div>`; hx += ww; });
  out.push(rect(P, { x: b.x, y: b.y, w: b.w, h: b.h, bd: 'hair', st: 'overflow:hidden', html: bs }));
  out.push(t(P, { x: b.x, y: b.y + b.h + 8, w: b.w, size: 12, c: 'quiet', h: 'Colour as image. Fields at the brand\'s own proportion.' }));
  const Tn = N;
  out.push(rect(P, { x: c.x, y: c.y, w: c.w, h: c.h, bg: C.night, bd: 'hair' }));
  out.push(t(P, { f: 'm', x: c.x + 16, y: c.y + 16, size: 12, c: Tn.quiet, h: 'YOUR PASS' }));
  out.push(t(P, { f: 'd', x: c.x + 16, y: c.y + 40, size: 24, line: 32, c: Tn.ink, h: 'Doors at 8.' }));
  out.push(t(P, { x: c.x + 16, y: c.y + 80, size: 16, line: 24, c: Tn.ink, h: 'Sam Ito, 2 on the list' }));
  out.push(rect(P, { x: c.x + 16, y: c.y + c.h - 56, w: c.w - 32, h: 40, bg: C.red }));
  out.push(t(P, { x: c.x + 16, base: c.y + c.h - 32, w: c.w - 32, ta: 'center', size: 16, wt: 500, c: C.night, h: 'Show at the door' }));
  out.push(t(P, { x: c.x, y: c.y + c.h + 8, w: c.w, size: 12, c: 'quiet', h: 'The pass on screen, drawn in code, not photographed.' }));
  return out;
}

// ---- pages
function cover(theme, size, ctx) {
  const P = kit(theme, size, ctx, C.night), g = P.g, K = tones(C.red, C.night, C.stock), nm = theme.brand.name.toUpperCase(), k = Math.ceil(nm.length / 2);
  let s = logo(P, 'symbol', { x: g.col(0), y: 48, h: 40, fg: C.stock, ac: C.red, id: 'cv' });
  if (!g.a4) {
    s += t(P, { f: 'd', x: g.col(0) - 8, base: 345, size: 272, line: 272, c: C.stock, html: `<span data-bleed>${nm.slice(0, k)}</span>` });
    s += t(P, { f: 'd', x: g.col(0) - 8, base: 556, size: 272, line: 272, c: C.stock, html: `<span data-bleed>${nm.slice(k)}</span>` });
    s += t(P, { x: g.col(0), y: 600, size: 16, line: 24, c: N.ink, h: `Visual guidelines. ${theme.brand.version}.` });
    // the stub: a tall ticket stub standing beside the word
    const sx = g.col(9), sw = g.span(3), sy = 144, sh = 408;
    s += rect(P, { x: sx, y: sy, w: sw, h: sh, bg: C.red });
    s += perf(P, sx + 4, sy + 8, sh - 16, C.night);
    s += t(P, { f: 'm', x: sx + 24, y: sy + 24, size: 12, c: K.ink, h: theme.brand.dl.cover.date });
    s += t(P, { f: 'm', x: sx + 24, y: sy + 44, size: 12, c: K.ink, h: theme.brand.dl.cover.room });
    s += t(P, { f: 'd', x: sx + 24, y: sy + 144, w: sw - 48, size: 24, line: 32, c: K.ink, html: theme.brand.dl.cover.line });
    s += t(P, { f: 'm', x: sx + 24, base: sy + sh - 24, size: 12, c: K.ink, h: 'No. 0001' });
    s += t(P, { f: 'm', right: sx + sw - 24, base: sy + sh - 24, size: 12, c: K.ink, h: theme.brand.dl.cover.doors });
  } else {
    s += t(P, { f: 'd', x: g.col(0) - 8, base: 440, size: 208, line: 208, c: C.stock, html: `<span data-bleed>${nm.slice(0, k)}</span>` });
    s += t(P, { f: 'd', x: g.col(0) - 8, base: 648, size: 208, line: 208, c: C.stock, html: `<span data-bleed>${nm.slice(k)}</span>` });
    s += t(P, { x: g.col(0), y: 960, size: 15, line: 24, c: N.ink, h: `Visual guidelines. ${theme.brand.version}.` });
    const sx = g.col(3), sw = g.span(3), sy = 952, sh = 96;
    s += rect(P, { x: sx, y: sy, w: sw, h: sh, bg: C.red });
    s += perf(P, sx + 4, sy + 8, sh - 16, C.night);
    s += t(P, { x: sx + 24, y: sy + 16, size: 12, wt: 500, c: K.ink, h: theme.brand.dl.cover.date });
    s += t(P, { x: sx + 24, y: sy + 32, size: 12, c: K.ink, h: theme.brand.dl.cover.room });
    s += t(P, { f: 'm', x: sx + 24, base: sy + sh - 16, size: 12, c: K.ink, h: 'No. 0001' });
    s += t(P, { f: 'm', right: sx + sw - 24, base: sy + sh - 16, size: 12, c: K.ink, h: theme.brand.dl.cover.doors });
  }
  return frame(P, s, { head: false, footLine: false });
}

// Signature 1: contents as the running order
const SET = { Doors: 'The cover and this running order', Brand: 'Who Encore is, and how it sounds', Logo: 'The E and its two dots, in every lockup', Colour: 'Five colours, how they pair, how much of each', Type: 'Anybody, Work Sans and DM Mono', 'Graphic system': 'The perforation, the grid and the pictures', 'In use': 'The site, the ticket and the feed', Close: 'The book on one page, and who to ask' };
function contents(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, free = ctx.free, a4 = g.a4;
  let s = t(P, { f: 'd', x: g.col(0), base: 152, size: g.display(64), line: g.display(64), h: 'Running order' });
  s += t(P, { f: 'm', right: g.right, base: 152, size: 12, c: 'quiet', h: 'SAT 12 DEC. THE FALLOW ROOM' });
  const rows = free ? ctx.list.map((id, i) => ({ name: TITLES[id] || id, range: String(i + 1), key: id === 'palette' ? 'colour' : '', sub: '' }))
    : [{ name: 'Doors', range: '1 to 2', key: '', sub: SET.Doors }, ...ctx.sections.map((x) => ({ name: x.name, range: x.from === x.to ? `${x.from}` : `${x.from} to ${x.to}`, key: x.key, sub: SET[x.name] }))];
  const y0 = a4 ? 216 : 200, rh = free ? (a4 ? 68 : 36) : a4 ? 104 : 56, step = free ? 15 : 30, nx = a4 ? g.col(1) : g.col(2), sx = g.col(a4 ? 3 : 6), rx = a4 ? g.right : g.col(10);
  s += t(P, { f: 'm', x: g.col(0), base: y0 - 12, size: 12, c: 'quiet', h: 'SET TIME' });
  s += t(P, { x: nx, base: y0 - 12, size: 12, c: 'quiet', h: 'Section' });
  if (a4 || !free) s += t(P, { f: 'm', x: rx, base: y0 - 12, size: 12, c: 'quiet', ...(a4 ? { right: g.right } : {}), h: 'PAGES' });
  rows.forEach((r, i) => {
    const y = y0 + i * rh, hl = r.key === 'colour', RT = hl ? tones(C.red, C.night, C.stock) : P.T, mid = y + rh / 2;
    if (hl) s += rect(P, { x: g.col(0) - 12, y: y + 1, w: g.inner + 24, h: rh - 2, bg: C.red });
    else s += hr(P, g.col(0), y, g.inner);
    s += t(P, { f: 'm', x: g.col(0), base: mid + 4, size: 12, c: hl ? RT.ink : 'quiet', h: hhmm(1200 + i * step) });
    s += t(P, { f: 'd', x: nx, base: mid + 8, size: 24, line: 32, c: hl ? RT.ink : 'ink', h: r.name });
    if (r.sub && !a4) s += t(P, { x: sx, base: mid + 4, size: 12, c: hl ? RT.ink : 'quiet', h: r.sub });
    if (r.sub && a4) s += t(P, { x: nx, base: mid + 28, size: 12, c: hl ? RT.ink : 'quiet', h: r.sub });
    s += t(P, { f: 'm', ...(a4 ? { right: g.right } : { x: rx }), base: mid + 4, size: 12, c: hl ? RT.ink : 'quiet', h: r.range });
  });
  s += hr(P, g.col(0), y0 + rows.length * rh, g.inner);
  return frame(P, s, { head: false, footLine: false });
}
const TITLES = { ...PAGE_TITLES, words: 'On the list', summary: 'The night on one sheet' };
const wide = (nw, old) => (th, sz, c) => (sz.h > sz.w ? old(th, sz, c) : nw(th, sz, c));

// Palette: colours as tickets, one row each, tall in proportion to use; the stub carries the share
function palette(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, cs = theme.colours, a4 = g.a4, tot = cs.reduce((a, c) => a + c.share, 0);
  const total = 552 * (a4 ? 952 / 552 : 1), gap = 12, min = a4 ? 128 : 88, avail = (a4 ? 952 : 552) - gap * (cs.length - 1), spare = avail - cs.length * min;
  const hs = cs.map((c) => min + Math.round((c.share / tot) * spare));
  hs[1] += avail - hs.reduce((x, y) => x + y, 0);
  const sw = a4 ? g.span(2) : g.span(3), bw = g.inner - sw - g.gutter;
  let y = 96, s = '';
  cs.forEach((c, i) => {
    const h = hs[i], T = tones(c.hex, C.night, C.stock), x = g.col(0), px = x + bw + g.gutter / 2;
    // ticket stock: the body, the stub behind the perforation (c 10-11), a notch at each end of the perforation
    s += ticket(P, { x, y, w: g.inner, h, body: c.hex, stub: c.hex, sw: g.inner - (px - x), ground: P.ground });
    const ny = h < 112 ? 12 : 20;
    s += t(P, { f: 'd', x: x + 24, y: y + ny, size: a4 ? 40 : 48, line: a4 ? 40 : 48, c: T.ink, h: c.name });
    s += t(P, { x: x + 24, y: y + ny + (a4 ? 48 : 48), size: 16, line: 24, c: T.quiet, h: c.role });
    const vx = a4 ? x + 24 : g.col(5), vy = a4 ? y + h - 48 : y + (h - 32) / 2;
    const vals = colourVals(c);
    s += t(P, { f: 'm', x: vx, y: vy, size: 12, c: T.ink, h: vals[0] }) + t(P, { f: 'm', x: vx, y: vy + 16, size: 12, c: T.quiet, h: vals[1] });
    const vx2 = a4 ? x + 264 : g.col(7);
    s += t(P, { f: 'm', x: vx2, y: vy, size: 12, c: T.ink, h: vals[2] }) + t(P, { f: 'm', x: vx2, y: vy + 16, size: 12, c: T.quiet, h: vals[3] });
    const fs = a4 ? 40 : 48;
    if (h < 112) { // a short row: the number and the share sit on one line, centred
      s += t(P, { f: 'm', x: px + 24, y: y + (h - 16) / 2, size: 12, c: T.quiet, h: `No. ${pad2(i + 1)}` });
      s += t(P, { f: 'd', right: x + g.inner - 24, y: y + (h - fs) / 2, size: fs, line: fs, c: T.ink, h: `${c.share}%` });
    } else {
      s += t(P, { f: 'm', x: px + 24, y: y + 20, size: 12, c: T.quiet, h: `No. ${pad2(i + 1)}` });
      s += t(P, { f: 'd', x: px + 24, base: y + h - 20, size: fs, line: fs, c: T.ink, h: `${c.share}%` });
    }
    y += h + gap;
  });
  return frame(P, s, { perf: true });
}
const colourVals = (c) => [`HEX   ${c.hex.toUpperCase()}`, `RGB   ${rgbText(c.hex)}`, `CMYK  ${cmykText(c.hex)}`, `OKLCH ${oklchText(c.hex)}`];

// Signature 2: the ticket contrast matrix
const PAIRS = [['stock', 'night'], ['night', 'stock'], ['night', 'red'], ['red', 'stage'], ['night', 'band'], ['band', 'stock']];
function pairs(theme, size, ctx) {
  const P = kit(theme, size, ctx, C.night, { }), g = P.g, a4 = g.a4, cw = a4 ? g.span(3) : g.span(4), th = a4 ? 296 : 264, T = N;
  const NAMES = { stock: 'Stock', night: 'Night', stage: 'Stage', red: 'Door red', band: 'Wristband' };
  let s = '';
  PAIRS.forEach(([fgk, bgk], i) => {
    const fg = C[fgk], bg = C[bgk], BT = tones(bg, C.night, C.stock), r = contrast(fg, bg), v = verdict(r), fail = v === 'Not for text';
    const x = a4 ? g.col((i % 2) * 3) : g.col((i % 3) * 4), y = a4 ? 96 + Math.floor(i / 2) * (th + 24) : 96 + Math.floor(i / 3) * (th + 24), sw = 72, bw = cw - sw;
    s += rect(P, { x, y, w: cw, h: th, bg, bd: 'hair' });
    s += perf(P, x + bw, y + 12, th - 24, holeColour(bg, C.night));
    s += notch(P, x + bw, y, C.night) + notch(P, x + bw, y + th, C.night);
    s += t(P, { f: 'm', x: x + 16, y: y + 16, size: 12, c: BT.quiet, h: `${NAMES[fgk]} on ${NAMES[bgk]}` });
    s += t(P, { f: 'd', x: x + 16, y: y + 64, w: bw - 32, size: 24, line: 32, lines: 2, c: fg, st: fail ? 'text-decoration:line-through;' : '', h: "You're on the list." });
    s += t(P, { x: x + 16, y: y + 144, w: bw - 32, size: 16, line: 24, c: fg, st: fail ? 'text-decoration:line-through;' : '', h: 'Show this at the door, brightness up.' });
    s += t(P, { f: 'm', x: x + 16, base: y + th - 20, size: 12, c: BT.quiet, h: `${fg.toUpperCase()} on ${bg.toUpperCase()}` });
    s += t(P, { f: 'm', x: x + bw + 12, y: y + 16, size: 12, c: BT.ink, h: ratioText(fg, bg) });
    s += t(P, { x: x + bw + 12, y: y + 40, w: sw - 16, size: 12, wt: 500, c: BT.ink, h: v });
    s += t(P, { f: 'd', x: x + bw + 12, base: y + th - 20, size: 24, line: 32, c: BT.ink, h: pad2(i + 1) });
  });
  return frame(P, s);
}

// Weights: each weight named at display size; the characters once
function weights(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, ds = g.display(96);
  let s = t(P, { f: 'd', x: g.col(0), base: a4 ? 200 : 176, size: ds, line: ds + 8, h: '800 Extra Bold' });
  s += t(P, { f: 'm', x: g.col(0), y: a4 ? 232 : 208, size: 12, c: 'quiet', h: 'Anybody, width 150. The one display weight: names, headlines and the list.' });
  const cols = a4 ? [[0, 6, 'Work Sans 400 Regular', 400, 'b'], [0, 6, 'Work Sans 500 Medium', 500, 'b'], [0, 6, 'DM Mono 400 Regular', 400, 'm']] : [[0, 4, 'Work Sans 400 Regular', 400, 'b'], [4, 4, 'Work Sans 500 Medium', 500, 'b'], [8, 4, 'DM Mono 400 Regular', 400, 'm']];
  cols.forEach(([c, k, name, wt, f], i) => {
    const x = g.col(c), y = a4 ? 304 + i * 168 : 288, w = a4 ? g.inner : g.span(4);
    s += hr(P, x, y, w);
    s += t(P, { f, x, y: y + 16, w, size: 24, line: 32, wt, h: name });
    s += t(P, { f, x, y: y + 64, w, size: 16, line: 24, wt, c: 'quiet', html: f === 'm' ? '20:00 20:45 21:30 22:30<br>No. 0014   #E14C2F<br>12.4:1   Any size' : 'Abcdefghijklmnopqrstuvwxyz<br>ABCDEFGHIJKLMNOPQRSTUVWXYZ<br>0123456789 .,;:!?&amp;@/+=' });
  });
  const cy = a4 ? 832 : 464;
  s += hr(P, g.col(0), cy, g.inner) + t(P, { f: 'm', x: g.col(0), y: cy + 16, size: 12, c: 'quiet', h: 'Characters, Anybody 800' });
  s += t(P, { f: 'd', x: g.col(0), y: cy + 44, w: g.inner, size: 24, line: 32, html: theme.chars.map(esc).join('<br>') });
  if (!a4) {
    // right of the characters: where each weight goes, as a ticket (body Night, stub Door red)
    const tx = g.col(7), ty = cy + 16, tw = g.right - tx, th = 648 - ty, sw = g.span(2), bw = tw - sw, K = tones(C.red, C.night, C.stock);
    s += ticket(P, { x: tx, y: ty, w: tw, h: th, body: C.night, stub: C.red, sw });
    s += t(P, { f: 'm', x: tx + 24, y: ty + 20, size: 12, c: N.quiet, h: 'WHERE EACH WEIGHT GOES' });
    [['800', 'Names, headlines, the list'], ['500', 'Buttons and small labels'], ['400', 'Running text and captions']].forEach(([w, v], i) => {
      const ry = ty + 52 + i * 32;
      s += hr(P, tx + 24, ry, bw - 48, N.hair) + t(P, { f: 'm', x: tx + 24, y: ry + 8, size: 12, c: N.quiet, h: w }) + t(P, { x: tx + 72, y: ry + 4, size: 16, line: 24, c: N.ink, h: v });
    });
    s += t(P, { f: 'm', x: tx + bw + 24, y: ty + 20, size: 12, c: K.ink, h: 'ADMIT ONE' }) + t(P, { f: 'd', x: tx + bw + 24, y: ty + 56, size: 24, line: 32, c: K.ink, h: '800' }) + t(P, { f: 'm', x: tx + bw + 24, y: ty + th - 36, size: 12, c: K.ink, h: `No. ${pad4(ctx.folio)}` });
  }
  return frame(P, s);
}


// Mark: the E at 480 px on its own grid, the rules beside it
function markPage(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, M = theme.markGrid;
  if (g.a4) {
    // A4: the E at 560 px (a unit of 112), centred, the rules as ruled rows at the foot
    const H = 560, mx = Math.round((g.w - H) / 2), my = 208;
    let a = t(P, { x: g.col(0), y: g.liveTop, w: g.span(4), size: g.body.size, line: 24, h: theme.brand.markNote });
    for (let i = 0; i <= M.n; i++) { const p = (H / M.n) * i; a += rect(P, { x: mx, y: my + p, w: H, h: 1, bg: 'hair' }) + rect(P, { x: mx + p, y: my, w: 1, h: H, bg: 'hair' }); }
    a += logo(P, 'symbol', { x: mx, y: my, h: H, fg: P.T.ink, ac: C.red });
    a += t(P, { f: 'm', x: mx, y: my + H + 16, size: 12, c: 'quiet', h: `${M.n} x ${M.n} grid, unit ${H / M.n} px at ${H} px` });
    a += t(P, { f: 'm', x: mx, y: my + H + 40, size: 12, c: 'quiet', h: M.note });
    a += kv(P, { x: g.col(0), y: g.liveBottom - 128, w: g.inner, rows: [['Grid', '5 x 5 cells'], ['Bars', 'One cell thick'], ['Dots', 'One cell across'], ['Dot colour', 'Door red']] });
    return frame(P, a);
  }
  const H = 480, box = g.cb(4, 8), mx = box.x + Math.round((box.w - H) / 2), my = g.liveTop + 8;
  let s = t(P, { x: g.col(0), y: g.liveTop, w: g.span(3), size: g.body.size, line: 24, h: theme.brand.markNote });
  let grid = '';
  for (let i = 0; i <= M.n; i++) { const p = (H / M.n) * i; grid += rect(P, { x: mx, y: my + p, w: H, h: 1, bg: 'hair' }) + rect(P, { x: mx + p, y: my, w: 1, h: H, bg: 'hair' }); }
  s += grid + logo(P, 'symbol', { x: mx, y: my, h: H, fg: P.T.ink, ac: C.red });
  s += t(P, { f: 'm', x: mx, y: my + H + 16, size: 12, c: 'quiet', h: `${M.n} x ${M.n} grid, unit ${H / M.n} px at ${H} px` });
  s += t(P, { f: 'm', x: mx, y: my + H + 40, size: 12, c: 'quiet', h: M.note });
  s += kv(P, { x: g.col(0), y: g.liveBottom - 128, w: g.span(3), rows: [['Grid', '5 x 5 cells'], ['Bars', 'One cell thick'], ['Dots', 'One cell across'], ['Dot colour', 'Door red']] });
  return frame(P, s);
}

// Space: the clear-space diagram at 120 px, the four smallest sizes along the foot at true size
function spacePage(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g;
  if (g.a4) {
    // A4: the clear-space diagram at 120 px, then the four minimum sizes as tickets (body Night, stub Wristband), each logo at true size
    const hh = 120, xx = Math.round(hh * 0.62 * 0.72), Bt = tones(C.band, C.night, C.stock);
    const sq = (pos) => `<div class="a" style="${pos};width:${xx}px;height:${xx}px;background:${P.T.wash};display:flex;align-items:center;justify-content:center;font:12px ${theme.fonts.mono};color:${P.T.quiet}">x</div>`;
    let a = t(P, { f: 'm', x: g.col(0), y: g.liveTop, size: 12, c: 'quiet', h: 'CLEAR SPACE' });
    a += `<div class="a" style="left:${g.col(0)}px;top:128px;width:max-content;padding:${xx}px;box-shadow:inset 0 0 0 1px ${P.T.hair}">${sq('left:0;top:0')}${sq('right:0;top:0')}${sq('left:0;bottom:0')}${sq('right:0;bottom:0')}<div style="box-shadow:0 0 0 1px ${P.T.hair};display:block">${logoHtml(P, 'lockup', { h: hh, fg: P.T.ink, ac: C.red, id: 'sp' })}</div></div>`;
    a += t(P, { x: g.col(0), y: 128 + hh + 2 * xx + 24, w: g.span(5), size: g.body.size, line: 24, h: theme.brand.dl.space.clear });
    a += t(P, { f: 'm', x: g.col(0), y: 480, size: 12, c: 'quiet', h: 'MINIMUM SIZES, SHOWN AT TRUE SIZE' });
    const tw = g.span(3), th = 232, sw = 120, bw = tw - sw, ms = [['Symbol, screen', '16', 'PX', 'symbol', 16], ['Symbol, print', '5', 'MM', 'symbol', 19], ['Lockup, screen', '24', 'PX TALL', 'lockup', 24], ['Lockup, print', '8', 'MM TALL', 'lockup', 30]];
    ms.forEach(([k, n, u, kind, h], i) => {
      const x = g.col((i % 2) * 3), y = 504 + Math.floor(i / 2) * (th + 24);
      a += ticket(P, { x, y, w: tw, h: th, body: C.night, stub: C.band, sw });
      a += t(P, { f: 'm', x: x + 20, y: y + 20, size: 12, c: N.quiet, h: k.toUpperCase() });
      a += logoIn(P, kind, { x, y: y + 40, w: bw, h: th - 80, lh: h, fg: C.stock, ac: C.red, id: `sm${i}` });
      a += t(P, { f: 'm', x: x + 20, y: y + th - 36, size: 12, c: N.quiet, h: 'TRUE SIZE' });
      a += t(P, { f: 'd', x: x + bw + 20, y: y + 56, size: 19, line: 24, c: Bt.ink, h: n }) + t(P, { f: 'm', x: x + bw + 20, y: y + 88, size: 12, c: Bt.ink, h: u });
    });
    return frame(P, a);
  }
  const hh = 120, xx = Math.round(hh * 0.62 * 0.72), left = g.col(0), cy = 128;
  const sq = (pos) => `<div class="a" style="${pos};width:${xx}px;height:${xx}px;background:${P.T.wash};display:flex;align-items:center;justify-content:center;font:12px ${theme.fonts.mono};color:${P.T.quiet}">x</div>`;
  let s = `<div class="a" style="left:${left}px;top:${cy}px;width:max-content;padding:${xx}px;box-shadow:inset 0 0 0 1px ${P.T.hair}">${sq('left:0;top:0')}${sq('right:0;top:0')}${sq('left:0;bottom:0')}${sq('right:0;bottom:0')}<div style="box-shadow:0 0 0 1px ${P.T.hair};display:block">${logoHtml(P, 'lockup', { h: hh, fg: P.T.ink, ac: C.red, id: 'sp' })}</div></div>`;
  const b = g.cb(8, 4);
  s += t(P, { x: b.x, y: g.liveTop, size: 12, c: 'quiet', h: 'Clear space' });
  s += t(P, { f: 'm', x: b.x, y: g.liveTop + 80, size: 12, c: 'ink', h: `x = ${xx} px at ${hh} px` });
  s += t(P, { x: b.x, y: g.liveTop + 24, w: b.w, size: 12, line: 16, h: theme.brand.dl.space.clear });
  const y0 = 488, cols = [['Symbol, screen', '16 px', 'symbol', 16], ['Symbol, print', '5 mm', 'symbol', 19], ['Lockup, screen', '24 px tall', 'lockup', 24], ['Lockup, print', '8 mm tall', 'lockup', 30]];
  cols.forEach(([k, v, kind, h], i) => {
    const x = g.col(i * 3);
    s += hr(P, x, y0, g.span(3)) + t(P, { x, y: y0 + 12, size: 12, c: 'quiet', h: k }) + t(P, { f: 'm', x, y: y0 + 32, size: 12, c: 'ink', h: v });
    s += logo(P, kind, { x, y: y0 + 72, h, fg: P.T.ink, ac: C.red, id: `sm${i}` });
  });
  s += t(P, { f: 'm', x: left, y: y0 + 136, size: 12, c: 'quiet', h: 'Shown at true size on screen.' });
  return frame(P, s);
}

// Wheel: the sentence and the five hue readings, ruled, beside the record
function wheelPage(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g;
  const cs = theme.colours.map((c) => ({ ...c, o: oklch(c.hex) }));
  if (g.a4) {
    // A4: the sentence on top, the record in a tall box (the hook sizes it from the box), the five readings ruled across the foot
    const rows = cs.map((c) => [c.name, `${Math.round(c.o.h)} deg, C ${c.o.c.toFixed(2)}`]), ky = g.liveBottom - 32 * rows.length;
    let a = t(P, { x: g.col(0), y: g.liveTop, w: g.span(5), size: g.lead.size, line: g.lead.line, h: theme.brand.harmony });
    a += wheel(P, { x: g.col(0), y: 176, w: g.inner, h: ky - 176 - 16 }, cs);
    a += kv(P, { x: g.col(0), y: ky, w: g.inner, rows });
    return frame(P, a);
  }
  // 16:9: the sentence, the five readings straight under it, and the reading note pinned to the foot
  const W = theme.brand.dl.wheel, ky = g.liveTop + 3 * g.lead.line + 48;
  let s = t(P, { x: g.col(0), y: g.liveTop, w: g.span(4), size: g.lead.size, line: g.lead.line, h: theme.brand.harmony });
  s += kv(P, { x: g.col(0), y: ky, w: g.span(4), rows: cs.map((c) => [c.name, `${Math.round(c.o.h)} deg, C ${c.o.c.toFixed(2)}`]) });
  W.note.forEach((ln, i) => { s += t(P, { f: 'm', x: g.col(0), base: g.liveBottom - 16 * (W.note.length - 1 - i) - 4, size: 12, c: i ? 'quiet' : 'ink', h: ln }); });
  s += wheel(P, { x: g.col(5), y: g.liveTop, w: g.span(7), h: g.liveBottom - g.liveTop }, cs);
  return frame(P, s);
}

// Grid: the book's own page at 7:10, the foot hairline drawn as the perforation
function gridPage(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g;
  if (g.a4) return defaults.grid(theme, size, ctx);
  const k = 0.7, sw = g.w * k, sh = g.h * k, sx = g.col(0), sy = g.liveTop;
  let s = rect(P, { x: sx, y: sy, w: sw, h: sh, bd: 'hair', bg: 'ground' });
  for (let c = 0; c < g.cols; c++) s += rect(P, { x: sx + (g.margin + g.step * c) * k, y: sy, w: g.colW * k, h: sh, bg: 'wash' });
  for (let y = g.headY + 32; y < g.footY; y += 32) s += rect(P, { x: sx + g.margin * k, y: sy + y * k, w: g.inner * k, h: 1, bg: 'hair', st: 'opacity:.55' });
  s += rect(P, { x: sx, y: sy + g.headY * k, w: sw, h: 1, bg: 'ink' });
  s += perf(P, sx + g.margin * k, sy + g.footY * k, g.inner * k, P.T.ink, false);
  const bx = sx + sw + 32, bw = g.right - bx;
  s += kv(P, { x: bx, y: g.liveTop, w: bw, rows: [['Page', `${g.w} x ${g.h}`], ['Margin', `${g.margin} px`], ['Columns', `${g.cols} x ${g.colW} px`], ['Gutter', `${g.gutter} px`], ['Baseline', `${g.baseline} px`], ['Head hairline', `y ${g.headY}`], ['Foot hairline', `y ${g.footY}`]] });
  s += t(P, { x: bx, y: g.liveTop + 256, w: bw, size: 12, c: 'quiet', h: 'The head is a hairline. The foot is the perforation.' });
  s += t(P, { x: sx, y: sy + sh + 16, size: 12, c: 'quiet', h: 'The book\'s own grid at 7:10. Shaded bands are the columns.' });
  return frame(P, s);
}

// Contact: the question large, the door manager's details, and a stub to carry them
function contact(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.darkGround), g = P.g, B = theme.brand, K = tones(C.red, C.night, C.stock);
  if (g.a4) return defaults.contact(theme, size, ctx);
  let s = t(P, { f: 'd', x: g.col(0), y: 96, w: g.span(12), size: 64, line: 72, html: 'Not sure?<br>Ask the door.' });
  s += kv(P, { x: g.col(0), y: 336, w: g.span(5), rows: [['Ask', `${B.contactName}, ${B.contactRole}`], ['Email', B.email], ['Phone', B.phone], ['Website', B.site]], rh: 40 });
  const sx = g.col(7), sw = g.span(5), sy = 320, sh = 256;
  s += rect(P, { x: sx, y: sy, w: sw, h: sh, bg: C.red }) + perf(P, sx + 4, sy + 8, sh - 16, C.night);
  s += t(P, { f: 'm', x: sx + 24, y: sy + 24, size: 12, c: K.ink, h: 'ADMIT ONE' });
  s += t(P, { f: 'd', x: sx + 24, y: sy + 64, w: sw - 32, size: 48, line: 56, c: K.ink, html: 'Ask for<br>Jo Marek.' });
  s += t(P, { x: sx + 24, base: sy + sh - 24, size: 16, c: K.ink, h: 'At the door from 8 pm, every Saturday.' });
  s += t(P, { f: 'm', x: g.col(0), base: 640, size: 12, c: 'quiet', h: B.version });
  return frame(P, s, { footLine: false });
}

// Lockups: 16:9 is the library page; A4 is drawn here because the library's lockup overflows a two-column tile. Sizes come from the advance widths.
function versions(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g;
  if (!g.a4) return defaults.versions(theme, size, ctx);
  const tw = g.span(2), th = Math.floor((952 - 48) / 3), VG = theme.versionGrounds;
  const wmW = (h) => ew('Encore', Math.round(h * 0.78)), lkW = (h) => h + Math.round(h * 0.28) + ew('Encore', Math.round(h * 0.62));
  const fit = (fn, max) => { let h = max; while (fn(h) > tw - 48 && h > 16) h -= 2; return h; };
  const kinds = [['Symbol', 'symbol', 96], ['Wordmark', 'wordmark', fit(wmW, 56)], ['Lockup', 'lockup', fit(lkW, 56)]];
  let s = '';
  kinds.forEach(([name, kind, h], r) => ['light', 'dark', 'brand'].forEach((gk, c) => {
    const G = VG[gk], x = g.col(c * 2), y = 96 + r * (th + 24), T = tones(G.bg, C.night, C.stock);
    s += rect(P, { x, y, w: tw, h: th, bg: G.bg, bd: edge(G.bg, theme.ground) ? 'hair' : null });
    s += t(P, { f: 'm', x: x + 16, y: y + 16, size: 12, c: T.quiet, h: `${name}, ${gk}` });
    s += logoIn(P, kind, { x, y, w: tw, h: th, lh: h, fg: G.fg, ac: G.ac, id: `v${r}${c}` });
  }));
  return frame(P, s);
}

const FOOT_NOTE = '';
export default {
  id: 'doorlist', name: 'Doorlist', dir: new URL('.', import.meta.url), titles: TITLES,
  ground: C.stock, darkGround: C.night, inkDark: C.night, inkLight: C.stock, accent: C.red,
  panels: { light: C.stock, dark: C.night },
  button: { fill: C.red, label: C.night },
  versionGrounds: { light: { bg: C.stock, fg: C.night, ac: C.red }, dark: { bg: C.night, fg: C.stock, ac: C.red }, brand: { bg: C.red, fg: C.night, ac: C.night } },
  misuse: { wrong: '#3F7A4E', wrong2: '#C8A23A' },
  fonts: {
    display: "'Anybody', sans-serif", body: "'Work Sans', sans-serif", mono: "'DM Mono', monospace",
    files: [F('Anybody', 800, 'fonts/Anybody-150-800.woff2'), F('Work Sans', 400, 'fonts/WorkSans-400.woff2'), F('Work Sans', 500, 'fonts/WorkSans-500.woff2'), F('DM Mono', 400, 'fonts/DMMono-400.woff2')],
  },
  type: { displayWeight: 800, track: () => 0 },
  radius: { pill: 0, card: 0, panel: 0, chip: 0 },
  faceInfo: [
    { role: 'Display', family: 'Anybody, width 150', weights: '800', source: 'Tyler Finck, Google Fonts', licence: 'SIL Open Font Licence 1.1' },
    { role: 'Text', family: 'Work Sans', weights: '400, 500', source: 'Wei Huang, Google Fonts', licence: 'SIL Open Font Licence 1.1' },
    { role: 'Times, ratios and numbers', family: 'DM Mono', weights: '400', source: 'Colophon Foundry, Google Fonts', licence: 'SIL Open Font Licence 1.1' },
  ],
  weightNames: [[400, 'Regular'], [500, 'Medium'], [800, 'Extra Bold']],
  chars: ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789', '.,;:!?\'"()$%&@/+=*#'],
  uiType: [
    { name: 'Display', size: 48, line: 48, weight: 800, f: 'd', ls: 0, sample: 'Mira Holt', use: 'Page titles and the one big line' },
    { name: 'Title', size: 24, line: 32, weight: 800, f: 'd', ls: 0, sample: 'with Sable Coast', use: 'Acts, sections and menu lines' },
    { name: 'Lead', size: 24, line: 32, weight: 400, sample: 'A bar, a band, a back room.', use: 'Introductions, two lines at most' },
    { name: 'Body', size: 16, line: 24, weight: 400, sample: 'Open from 4 pm, Wed to Sun. Music from 8. Kitchen closes at 10.', use: 'Running text and buttons' },
    { name: 'Label', size: 12, line: 16, weight: 500, sample: '18+. Photo ID.', use: 'Captions, heads and feet' },
    { name: 'Mono', size: 12, line: 16, weight: 400, f: 'm', sample: '20:00   No. 0014   #E14C2F', use: 'Times, ratios and numbers' },
  ],
  colours: [
    { name: 'Door red', hex: C.red, role: 'The one action: stubs and the lit phrase', share: 10 },
    { name: 'Night', hex: C.night, role: 'Ink, and the ground for the cover and dividers', share: 35 },
    { name: 'Stage', hex: C.stage, role: 'Second dark: tickets and sheets on Night', share: 15 },
    { name: 'Stock', hex: C.stock, role: 'Ticket paper: every content page', share: 35 },
    { name: 'Wristband', hex: C.band, role: 'Ticket body, on Night only', share: 5 },
  ],
  roles: {
    light: { surface: C.stock, raised: '#F6F4EE', sunken: '#DEDBD2', text: C.night, textSoft: '#3A3A3F', quiet: '#5A5A60', border: '#BDBAB0', focus: C.night, action: C.red, actionLabel: C.night, success: '#2F6B45', warning: '#8A5F00', danger: '#A8321A' },
    dark: { surface: C.night, raised: C.stage, sunken: '#0A0A0B', text: C.stock, textSoft: '#C9C7BF', quiet: '#A09E98', border: '#3A3B42', focus: C.band, action: C.red, actionLabel: C.night, success: '#6FBF8A', warning: '#E8B84A', danger: '#FF7A5C' },
  },
  markGrid: { n: 5, note: 'The two dots sit in the two gaps between the bars, one grid row each.' },
  brand: {
    name: 'Encore', line: 'Open Wed to Sun. Music most nights.', lineHtml: 'Open Wed<br>to Sun. Music<br>most nights.',
    description: 'Encore is a bar and live music room in Brunswick. Open Wednesday to Sunday, with gigs most nights, a bar menu, and private hire.',
    audience: 'Brunswick locals after a drink and a gig in one room, the friends they bring, and groups who hire it.',
    contentsLead: 'Everything behind the bar and on the door: the mark, the colours, the type, and how to use them.',
    supports: [{ t: 'Gigs most nights in the back room. Bar menu until 10.', use: 'Poster, under the line' }, { t: 'Open Wed to Sun from 4 pm. Private hire Mon and Tue.', use: 'Door sign and the window' }],
    voice: [
      { t: 'Lead with the night, then the room.', ex: 'Mira Holt, back room, 8 pm.' },
      { t: 'Name the acts in running order.', ex: 'Sable Coast, The Quiet Engines, Mira Holt.' },
      { t: 'Say what the bar has, plainly.', ex: 'Kitchen until 10. Happy hour 4 to 6.' },
      { t: 'Keep the hype out.', ex: 'Mira Holt goes on at 10.30.' },
    ],
    words: [
      { write: 'Open Wednesday to Sunday from 4 pm.', not: "Come and experience Brunswick's hottest venue!", why: 'A day and a time beat hype.' },
      { write: "You're on the list.", not: 'Your booking has been confirmed.', why: 'Say what the person now has.' },
      { write: 'Back room is full. The bar is open.', not: 'Sorry, this event is no longer available.', why: 'Say what they can still do.' },
      { write: 'Private hire for 20 to 120. Ask Jo.', not: 'Enquire about our bespoke event solutions.', why: 'A number and a name.' },
      { write: 'Kitchen closes at 10. Bar to 1.', not: 'Our culinary offering is available until late.', why: 'Short lines for the person at the bar.' },
    ],
    markNote: 'An E on a 5 by 5 grid, with the colon of a repeat sign after it: the two dots a musician reads as play it again. It goes on the poster, the coaster and the back of your hand.',
    harmony: 'Door red and Wristband on a ring of neutrals: one hot hue, one warm paper.',
    faceSample: 'Mira Holt, with Sable Coast and The Quiet Engines.',
    typeUse: { heading: 'Mira Holt', standfirst: 'With Sable Coast and The Quiet Engines. The back room, Encore, Brunswick.', body: 'Encore is a bar and live music room in Brunswick. Open Wednesday to Sunday, gigs most nights, a bar menu until 10 and private hire. Back room doors at 8, first act on at 8.', caption: 'Times and prices are set in DM Mono, so they line up.' },
    deviceNote: { what: 'The perforation: a row of 4 px holes, one every 8 px, that splits the stub from the ticket.', where: 'On the cover stub, the printed ticket, the wristband and the drinks docket.', dos: ['Holes are 4 px, 8 px apart.', 'It splits a stub from a body.', 'Door red lives on the stub only.'] },
    rules: ['Lead with the night, then the room.', 'Door red on the stub, once a page.', 'Square corners, no shadow, no tilt.'],
    contactName: 'Jo Marek', contactRole: 'Venue manager', email: 'jo@encore.example', phone: '03 7010 8812', site: 'encore.example',
    version: 'Version 1.0, December 2026',
    // copy for the restyled pages (restyle.js, restyle2.js, pages.js); swap this block when the kit runs on a real brand
    dl: {
      event: { date: 'SAT 12 DEC', room: 'ENCORE, BRUNSWICK', doors: 'BACK ROOM 20:00' },
      bill: [['16:00', 'Bar opens'], ['20:00', 'Sable Coast'], ['21:15', 'The Quiet Engines'], ['22:30', 'Mira Holt'], ['00:30', 'Last drinks']], headliner: 3,
      titles: { words: 'On the list', summary: 'The night on one sheet' },
      short: { who: 'The brand', lines: 'Lines', voice: 'Voice', words: 'On the list', mark: 'The mark', versions: 'Lockups', space: 'Clear space', misuse: 'Misuse', palette: 'Brand colours', system: 'Colour system', tints: 'Tints', wheel: 'Wheel', pairs: 'Pairs', proportion: 'Proportion', faces: 'Typefaces', weights: 'Weights', scale: 'Scale', 'type-use': 'Type in use', device: 'The perforation', grid: 'Grid', imagery: 'Imagery', digital: 'On screen', print: 'In print', social: 'In a feed' },
      cover: { date: 'SAT 12 DEC', room: 'ENCORE, BRUNSWICK', line: 'Music most nights.', doors: 'OPEN WED TO SUN' },
      contents: { heading: 'Running order', setTime: 'SET TIME', section: 'Section', pages: 'PAGES', note: 'Chalked in red: where the colour lives.',
        sub: { Doors: 'The cover and this board', Brand: 'Who we are, how we sound', Logo: 'The E and its two dots', Colour: 'Five colours and their shares', Type: 'Anybody, Work Sans, DM Mono', 'Graphic system': 'The perforation and the pictures', 'In use': 'Site, ticket and feed', Close: 'One sheet, and who to ask' } },
      divider: { section: 'SECTION {n}', markNote: 'THE E AT 520 PX. THE DOTS KEEP TO THE GAPS.', perfHole: 'HOLE, 4 PX ACROSS. HERE 160 PX.', perfPitch: 'PITCH, 8 PX. HERE 320 PX.', perfScale: 'DRAWN AT 40 TIMES LIFE SIZE.', crowd: 'THE BACK ROOM AT 9.30, FROM THE BAR' },
      who: { top: 'ENCORE. BAR AND LIVE MUSIC. BRUNSWICK', forLabel: 'WHO IT IS FOR', admit: 'ADMIT ALL.' },
      lines: { poster: ['OPEN WED', 'TO SUN.', 'MUSIC', 'MOST', 'NIGHTS.'], posterA4: ['OPEN', 'WED TO', 'SUN.', 'MUSIC', 'MOST', 'NIGHTS.'], used: 'USED ON', hours: 'Open Wed to Sun from 4 pm', wall: 'BILL POSTERS WILL BE PROSECUTED' },
      voice: { head: 'Four lines, in running order.', sheet: 'SET LIST', closer: 'ENCORE. THE LAST LINE PLAYS TWICE.', note: 'Taped up beside the stage, where the band can see it.' },
      words: { on: 'ON THE LIST', not: 'NOT ON THE LIST', because: 'BECAUSE' },
      mark: { life: 'LIFE SIZE ON THE BACK OF A HAND', stamp: ['IN AND OUT', 'ENCORE'], hits: ['FIRST HIT', 'SECOND HIT, LIGHT'], rows: [['Grid', '5 x 5 cells'], ['Bars', 'One cell thick'], ['Dots', 'One cell across'], ['Dot colour', 'Door red']] },
      versions: { bill: 'BILL', kinds: ['SYMBOL', 'WORDMARK', 'LOCKUP'], grounds: ['LIGHT', 'DARK', 'BRAND'] },
      space: { head: 'One x, all round.', clear: 'Give the lockup one x of room on every side, x being the cap height of the name. A poster edge counts as a neighbour.', strip: 'EACH BAND AT THE SIZE IT PRINTS',
        strips: [['Symbol, screen', '16', 'PX', 'symbol', 16], ['Symbol, print', '5', 'MM', 'symbol', 19], ['Lockup, screen', '24', 'PX TALL', 'lockup', 24], ['Lockup, print', '8', 'MM TALL', 'lockup', 30]] },
      system: { bar: 'WED TO SUN', hint: 'FOCUS RING ON THE BUTTON', note: 'Thirteen roles. Light and dark use the same token names.' },
      tints: { neutrals: 'Neutrals', neutralNote: 'ONE RAMP, NIGHT TO STOCK' },
      pairs: { no: 'PASS {n}' },
      proportion: { head: 'THE SHARES, BIGGEST FIRST', note: 'Each block is cut to its real share of the page.' },
      weights: { names: ['800 EXTRA BOLD', '500 MEDIUM', '400 REGULAR'], uses: ['NAMES, HEADLINES, THE MENU', 'BUTTONS AND SMALL LABELS', 'TIMES AND PRICES'], samples: ['Mira', 'Open Wed to Sun. Music most nights.', '20:45  No. 0014  #E14C2F'], lines: ['', 'Kitchen until 10. Bar to 1.', 'Pot of lager $6. Happy hour 4 to 6.'], case: 'THE CASE, ANYBODY 800' },
      scale: { head: 'THE BILL, TOP TO BOTTOM', event: 'SAT 12 DEC. ENCORE, BRUNSWICK' },
      typeUse: { kicker: "WHAT'S ON, BRUNSWICK", uses: ['The one big line.', 'Who else is on.', 'Running text.', 'Times and notes.'], entries: [{ when: 'SAT 12 DEC' }, { when: 'SAT 19 DEC', head: 'Sable Coast', body: 'With Mira Holt. Music from 8 in the back room.' }, { when: 'SAT 26 DEC', head: 'The Quiet Engines', body: 'With Sable Coast. Music from 8. Sold out, bar still open.' }] },
      imagery: { slot: 'THE BACK ROOM AT 9.30, FROM THE BAR', lines: [['Light', 'Stage light only. No flash.'], ['Crop', 'Shoulders and hands, not faces.'], ['In frame', 'Include the bar or the stage edge.']] },
      wheel: { note: ['HOW TO READ IT', 'Hue is the angle, in degrees.', 'Chroma is the distance from the centre.'] },
      digital: { slot: 'THE PHONE', head: 'THE SITE, IN FOUR PARTS', parts: [['Header', 'Stage, 56 px, the lockup left.'], ['Headline', 'Anybody 48: the hours and the promise.'], ['What is on', 'DM Mono times, Anybody 24 acts.'], ['Button', 'Door red, square, one a screen.']] },
      print: { admit: 'ADMIT ONE', slot: 'THE WRISTBAND ON A WRIST', cap: 'The band goes on at the door and stays on.',
        tickets: [{ top: 'ADMIT ONE. No. 1212-0417', ttl: '12 DEC', sub: 'Sable Coast, The Quiet Engines and Mira Holt.', spec: 'CARD  250 GSM, MATT, CUT ON THE STUB', big: '01' }, { top: 'WRISTBAND. No. 1212-0418', ttl: 'IN AND OUT', sub: 'Wristband stock, Night ink, 234 x 19 mm.', spec: 'PRINT  TWO INKS, NIGHT AND DOOR RED', big: '02' }],
        menu: { top: 'DRINKS LIST. WED TO SUN, FROM 4 PM', happy: 'HAPPY|HOUR|4 TO 6', items: [['Pot of lager', '6'], ['Pale ale, on tap', '10'], ['House red or white', '9'], ['Negroni', '18']], spec: 'PAPER  120 GSM, ONE INK, WIPE-CLEAN', big: '03' } },
      misuse: { tag: 'WRONG {n} OF 03', void: 'VOID', faults: [{ cap: 'The dots sit in the two gaps.', why: 'Dot moved off its gap' }, { cap: 'The dots stay in the palette.', why: 'Dots recoloured' }, { cap: 'The E stays in Anybody.', why: 'E set in a serif' }] },
      // pages still drawn in pages.js (social, summary, contact, site, faces)
      site: { nav: ['What is on', 'Menu', 'Hire the room'], date: 'ENCORE, BRUNSWICK. OPEN WED TO SUN', head: ['Bar and gigs.', 'Wed to Sun.'], count: '86 of 120 on the list for Saturday.', sub: 'Gigs most nights, a bar menu until 10, and private hire.', button: 'Get on the list' },
      social: { kicker: 'ENCORE, BRUNSWICK', post: ['MUSIC', 'MOST', 'NIGHTS.'], foot: 'SAT 12 DEC. BACK ROOM 8 PM', postCap: 'Post 1, 1:1. The poster, centred.', date: 'SAT 12 DEC', story: [['MIRA', 'HOLT.'], ['LIVE,', 'BACK', 'ROOM.']], storyCap: 'Story, 9:16. The ticket.', setHead: 'SET LIST. THE FEED', setCap: 'The rules, as a set list.',
        rules: [['Few words', 'Set big and centred, four lines at most.'], ['One stub', 'Date and number on the perforation line.'], ['Red rarely', 'Door red lights one post in six.'], ['The board', 'Drinks and food go up in chalk, never stock.']] },
      summary: { top: 'ENCORE. BAR AND LIVE MUSIC. BRUNSWICK', head: ['OPEN WED TO SUN.', 'MUSIC MOST NIGHTS.'], headA4: ['OPEN WED', 'TO SUN.', 'MUSIC MOST', 'NIGHTS.'], stub: ['THE', 'WHOLE', 'BOOK.'] },
      contact: { head: ['Not sure?', 'Ask at the bar.'], hours: 'Wed to Sun, from 4 pm', stub: ['ASK', 'AT THE', 'BAR.'], stubA4: 'ASK AT THE BAR.', blurb: 'Venue manager at Encore. Behind the bar from 4 pm, Wednesday to Sunday. Private hire and bookings: ask for Jo.' },
      faces: { use: 'DISPLAY. NAMES, HEADLINES AND THE MENU. SET TIGHT, IN CAPITALS.', useA4: 'DISPLAY. NAMES, HEADLINES AND THE MENU.' },
    },
    // copy for the refs pages (versions, misuse, system, tints, pairs, grid, imagery, device): swap this block when the kit runs on a real brand
    refs: {
      headline: 'Mira Holt', standfirst: 'Back room, 22:30. Bar open from 4.', note: 'Kitchen closes at 10. Bar to 1.',
      status: ['On the list', 'Door sales', 'Sold out'], button: 'Get on the list',
      pairsKey: 'Each ticket is a ground. Each Aa is another colour set on it, with its ratio. A struck Aa is not for text.',
      date: 'SAT 12 DEC', presents: 'ENCORE PRESENTS', admit: 'GENERAL ADMISSION', deviceHead: 'THE DEVICE', admitOne: 'ADMIT ONE',
      brandStep: 'BRAND STEP {n}', brand: 'BRAND', tintsNote: 'The rule under a step marks the colour we print. The rest are tints of it.', same: 'SAME', sample: 'Aa',
      system: { light: 'Light', dark: 'Dark', foot: 'RATIOS TO SURFACE, LABEL TO ACTION' },
      misuseTag: 'WRONG {n} OF {m}', misuseVoid: 'VOID',
      misuse: ['Do not stretch or squash it.', 'Do not recolour it outside the palette.', 'Do not rotate it.', 'Do not crowd it with other marks.', 'Do not set it on a ground that hides it.', 'Do not set the name in another face.'],
      grid: { title: 'THE PAGE GRID', caption: "The book's own grid at {k}:1, drawn over a poster.", column: 'Column. On every page.', baseline: 'Baseline. Every {n} px.', foot: 'Foot. The perforation.', stats: ['COLUMNS, {w} PX EACH', 'GUTTER, PX', 'BASELINE, PX'] },
      captions: ['Type as image. The E, set big enough to crop.', 'Colour as image. Fields cut to the real shares.', 'The pass on screen, drawn in code, not photographed.'],
      device: { title: 'The perforation', stub: 'Once a page', stubTag: 'THE STUB', rules: 'THE RULES', hole: 'HOLE 4 PX ACROSS', pitch: 'PITCH 8 PX', pitchOf: 'CENTRE TO CENTRE', zoom: 'EIGHT TIMES LIFE SIZE', life: 'LIFE SIZE, 1:1' },
      pass: { head: 'YOUR PASS', who: 'Sam Ito, 2 on the list', room: 'ENCORE, BRUNSWICK', when: 'SAT 12 DEC, BACK ROOM 20:00', admit: 'ADMIT 2', button: 'Show at the door' },
    },
  },
  hooks: {
    mark, device, wheel, digital, imagery, divider: wide(RS.divider, A4.divider),
    pages: {
      cover, contents: wide(RS.contents, A4.contents), pairs: R2.pairs, palette, weights: R2.weights, contact: PG.contact, versions: wide(RS.versions, A4.versions), digital: R2.digital, words: wide(RS.words, A4.words), 'type-use': R2.typeUse,
      who: wide(RS.who, A4.who), lines: wide(RS.lines, A4.lines), voice: wide(RS.voice, A4.voice), faces: PG.faces, print: R2.print, social: PG.social, summary: PG.summary,
      mark: wide(RS.mark, A4.mark), space: wide(RS.space, A4.space), wheel: wrapLib(wheelPage), grid: RF.grid,
      misuse: wide(RS.misuse, A4.misuse), system: R2.system, tints: R2.tints, proportion: R2.proportion, scale: R2.scale, device: RF.device, imagery: R2.imagery,
    },
  },
  // Anybody at 96 px and up draws a hairline seam where its contours overlap; a 1 px copy of the ink closes it (as the old Doorlist did).
  css: (size) => ['56', '64', '88', '96', '120', '128', '144', '152', '176', '208', '240', '248', '272', '400'].map((n) => `.t[style*="font-size:${n}px;"]`).join(',') + ',.seam{text-shadow:1px 0 0 currentColor,0 1px 0 currentColor}',
};
