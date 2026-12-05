// Foundry: the UIL4B style guide as a quiet manual (SPEC 3.1). Demo brand: Quarterday, quarterly tax for sole traders.
// Chrome: bone pages, hairlines, pill controls and one lime marker. Geist stands in for the app's Switzer (OFL).
// Colours: the data block below is the only place a demo hex is written. Pages and hooks read tk(theme), which resolves
// colours from theme.colours and theme.roles, and every sentence a page prints comes from theme.brand.
import { rect, t, hr, pill, button, logo, esc, textOn } from '../../08_v2_book/lib/blocks.js';
import { C, tk } from './tokens.js';
import { pages as appPages, divider } from './pages.js';
const F = (w, file, family = 'Geist') => ({ family, weight: w, file });

// The mark: a circle cut into four quarters, one filled (the quarter that is sorted). 64-unit box, 4 x 4 grid of 16.
// Quarters, clockwise from top right: 0 top right (the filled one), 1 top left, 2 bottom left, 3 bottom right.
const QUARTERS = ['M34 30 L34 4.07 A28 28 0 0 1 59.93 30 Z', 'M30 30 L30 4.07 A28 28 0 0 0 4.07 30 Z', 'M30 34 L4.07 34 A28 28 0 0 0 30 59.93 Z', 'M34 34 L34 59.93 A28 28 0 0 0 59.93 34 Z'];
function mark(h, fg, ac, id, filled = [0]) {
  const fill = ac || fg, q = (d, f) => `<path d="${d}" ${f ? `fill="${fill}"` : `fill="none" stroke="${fg}" stroke-width="1.75" stroke-linejoin="round"`}/>`;
  return `<svg width="${h}" height="${h}" viewBox="0 0 64 64">${QUARTERS.map((d, i) => q(d, filled.includes(i))).join('')}</svg>`;
}

// Hairline callout: a leader from the component to a mono note
const callout = (P, fromX, y, toX, txt) => hr(P, fromX, y, toX - fromX - 8, tk(P.theme).line) + t(P, { f: 'm', x: toX, base: y + 4, size: 12, c: 'ink', h: txt });

// The app's components at 1:1 on the page, each with its measure: pills, hairline rows, the marker highlight, the toast.
// Nothing sits in a card or a panel, so the parts read as the system and not as a screenshot.
function device(P, R) {
  const K = tk(P.theme), x = R.x, y = R.y, cw = 392, nx = x + cw + 32;
  let s = t(P, { x, y, size: 12, c: 'quiet', h: 'Pills' });
  s += button(P, { x, y: y + 24, label: 'Lodge BAS', kind: 'primary', w: 128 });
  s += button(P, { x: x + 144, y: y + 24, label: 'See invoices', kind: 'outline', w: 144 });
  s += button(P, { x: x + 304, y: y + 24, label: 'Hover', kind: 'ring', w: 88 });
  s += callout(P, x + cw + 8, y + 44, nx, 'pill 40, radius 999');
  s += t(P, { x, y: y + 88, size: 12, c: 'quiet', h: 'Hairline rows' });
  [['Harlow Joinery', '12 Sep', '$2,400.00'], ['Mende Studio', '03 Sep', '$860.00'], ['Okoro Print', '26 Aug', '$1,120.00']].forEach(([n, d, a], i) => {
    const ry = y + 112 + i * 48;
    s += hr(P, x, ry, cw, K.line) + t(P, { x, base: ry + 29, size: 16, h: n }) + t(P, { f: 'm', x: x + Math.round(cw * 0.52), base: ry + 28, size: 12, c: 'quiet', h: d }) + t(P, { right: x + cw, base: ry + 29, size: 16, h: a });
  });
  s += hr(P, x, y + 112 + 144, cw, K.line);
  s += callout(P, x + cw + 8, y + 112 + 72, nx, 'row 48, hairline 1');
  s += t(P, { x, y: y + 280, size: 12, c: 'quiet', h: 'Marker' });
  s += t(P, { x, y: y + 304, size: 16, html: `Lodge by <span style="background:${K.marker};color:${K.markerInk};padding:0 4px">28 October</span>` });
  s += callout(P, x + 200, y + 316, nx, 'highlight, 4 px pad');
  s += t(P, { x, y: y + 352, size: 12, c: 'quiet', h: 'Toast' });
  s += rect(P, { x, y: y + 376, w: cw, h: 64, r: 26, bg: K.ink, cls: 'ring' });
  s += t(P, { x: x + 24, y: y + 376 + 20, size: 16, wt: 500, c: K.paper, h: 'Set aside $312 from invoice 0048' });
  s += callout(P, x + cw + 8, y + 408, nx, 'radius 26, ring 1.5');
  return s;
}

// The app's colour wheel: each colour a wedge sized to its share of use (the same 55, 25, 8, 8, 4 as the share bar), largest first from 12 o'clock
function wheel(P, R, cs) {
  const pad = 72, cx = R.x + R.w / 2, cy = R.y + R.h / 2, r = Math.min(252, Math.floor(Math.min(R.w, R.h) / 2 - 56)), T = P.T, C0 = pad + r, TAU = Math.PI * 2;
  const tot = cs.reduce((n, c) => n + c.share, 0), srt = [...cs].sort((a, b) => b.share - a.share);
  const at = (a, rad) => [C0 + Math.sin(a) * rad, C0 - Math.cos(a) * rad];
  let svg = `<svg width="${2 * C0}" height="${2 * C0}" viewBox="0 0 ${2 * C0} ${2 * C0}" style="overflow:visible">`, a0 = 0;
  srt.forEach((c) => {
    const sh = c.share / tot, a1 = a0 + sh * TAU, mid = (a0 + a1) / 2, [x0, y0] = at(a0, r), [x1, y1] = at(a1, r);
    svg += `<path d="M${C0} ${C0} L${x0} ${y0} A${r} ${r} 0 ${sh > 0.5 ? 1 : 0} 1 ${x1} ${y1} Z" fill="${c.hex}" stroke="${T.hair}" stroke-width="1" stroke-linejoin="round"/>`;
    const label = `${Math.round(sh * 100)}% ${c.name}`, inside = sh >= 0.2, [lx, ly] = at(mid, inside ? r * 0.6 : r + 20), left = Math.sin(mid) < 0;
    svg += `<text x="${lx}" y="${ly + 4}" text-anchor="${inside ? 'middle' : left ? 'end' : 'start'}" font-family="${P.theme.fonts.mono}" font-size="12" fill="${inside ? textOn(c.hex, P.theme.inkDark, P.theme.inkLight) : T.ink}">${esc(label)}</text>`;
    a0 = a1;
  });
  svg += '</svg>';
  return rect(P, { x: cx - C0, y: cy - C0, w: 2 * C0, h: 2 * C0, html: svg, cls: 'wheel' });
}

// Signature 3: the component plate. Quarterday's "This quarter" screen at 1:1 on a raised card with the app's one permitted shadow.
function digital(P, box) {
  const K = tk(P.theme), x = box.x, y = box.y, w = box.w, pad = 24;
  let s = rect(P, { x, y, w, h: 400, bg: K.raised, r: P.theme.radius.panel ?? 26, st: 'box-shadow:0 24px 70px rgba(15,15,16,.09)' });
  s += rect(P, { x: x + pad, y: y + pad, w: w - 2 * pad, h: 44, r: 22, st: `box-shadow:inset 0 0 0 1px ${K.line}` });
  s += t(P, { x: x + pad + 20, base: y + pad + 27, size: 16, c: 'quiet', h: 'Search invoices' });
  s += t(P, { x: x + pad, y: y + 84, size: 16, wt: 600, h: 'July to September' });
  s += t(P, { f: 'b', x: x + pad, base: y + 152, size: 48, line: 56, wt: 600, ls: -0.02, c: K.pos, h: '$4,180' });
  s += t(P, { x: x + pad + 176, base: y + 152, size: 16, c: 'quiet', h: 'set aside' });
  [['Harlow Joinery', '12 Sep', '$2,400.00'], ['Mende Studio', '03 Sep', '$860.00'], ['Okoro Print', '26 Aug', '$1,120.00']].forEach(([n, d, a], i) => {
    const ry = y + 176 + i * 48;
    s += hr(P, x + pad, ry, w - 2 * pad, K.line);
    s += t(P, { x: x + pad, base: ry + 29, size: 16, h: n });
    s += t(P, { f: 'm', x: x + pad + Math.round((w - 2 * pad) * 0.5), base: ry + 28, size: 12, c: 'quiet', h: d });
    s += t(P, { right: x + w - pad, base: ry + 29, size: 16, h: a });
  });
  s += hr(P, x + pad, y + 176 + 144, w - 2 * pad, K.line);
  s += button(P, { x: x + pad, y: y + 336, label: 'Lodge BAS', kind: 'primary', w: 128 });
  s += button(P, { x: x + pad + 144, y: y + 336, label: 'See invoices', kind: 'ring', w: 144 });
  return s;
}

// In print: the quarter statement, A6 landscape (148 x 105 mm) at true size
function print(P, at) {
  const K = tk(P.theme), g = P.g, x = at ? at.x : g.col(0), y = at ? at.y : 96, w = 559, h = 397, pad = 32;
  const fold = !!(at && at.fold); // On the print page the sheet floats on the ground with its fold line; the brand page keeps the plain sheet
  let s = rect(P, { x, y, w, h, bg: K.raised, bd: K.line, st: fold ? 'box-shadow:0 24px 70px rgba(15,15,16,.09)' : '' });
  s += logo(P, 'lockup', { x: x + pad, y: y + pad, h: 26, fg: K.ink });
  s += t(P, { f: 'm', right: x + w - pad, y: y + pad + 4, size: 12, c: 'quiet', h: 'Statement 0003' });
  s += t(P, { x: x + pad, y: y + 96, size: 12, c: 'quiet', h: 'Set aside, July to September' });
  s += t(P, { x: x + pad, base: y + 160, size: g.lead.size, line: 32, wt: 600, c: K.pos, h: '$4,180.00' });
  [['Invoiced', '$24,900.00'], ['Tax set aside', '$4,180.00'], ['Next BAS due', '28 October']].forEach(([k, v], i) => {
    const ry = y + 208 + i * 40;
    s += hr(P, x + pad, ry, w - 2 * pad, K.line);
    s += t(P, { x: x + pad, base: ry + 26, size: 16, c: 'quiet', h: k });
    s += t(P, { right: x + w - pad, base: ry + 26, size: 16, h: v });
  });
  s += hr(P, x + pad, y + 208 + 120, w - 2 * pad, K.line);
  if (fold) {
    // the sheet folds at half height, between the figure and the rows; the dashes run 12 px past the edge and the label sits outside
    s += rect(P, { x: x - 12, y: y + Math.round(h / 2), w: w + 24, h: 0, st: `border-top:1px dashed ${K.quiet}` });
    s += t(P, { f: 'm', x: x + w + 20, base: y + Math.round(h / 2) + 4, size: 12, c: 'quiet', h: 'Fold' });
    s += t(P, { x: x + pad, y: y + h - pad - 16, size: 12, c: 'quiet', h: `Questions: ${P.theme.brand.email}` });
  }
  return s;
}

// On screen: the photo stand-in. A hand holds a phone with the This quarter screen lit, drawn flat in Ledger and Paper.
// The slot keeps its frame and its size, so a real 3:4 photograph can replace the drawing without moving anything.
function phone(P, R) {
  const K = tk(P.theme), { x, y, w, h } = R, G = K.ink, H = K.paper;
  const k = Math.min(1.1, (h - 84) / 400), pw = 230 * k, px = Math.round(w / 2 - pw / 2), py = 28, sx = px + Math.round(10 * k) + 14, iw = Math.round(210 * k) - 28;
  const grp = `<g transform="translate(${px} ${py}) scale(${k})">`, svg = (inner) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="position:absolute;left:0;top:0">${inner}</svg>`;
  // behind the phone: one palm, then four fingers wrapping the far edge, each outlined so they read as separate
  const palm = `<path d="M-6 310 C-14 380 -16 450 -14 540 L240 540 C240 470 242 400 232 330 L200 150 L30 230 Z" fill="${H}"/>`;
  const fing = [[150, 74], [196, 78], [242, 74], [288, 64]].map(([fy, fw]) => `<rect x="190" y="${fy}" width="${fw}" height="40" rx="20" fill="${H}" stroke="${G}" stroke-width="4"/>`).join('');
  const body = `<rect width="230" height="400" rx="38" fill="${K.draised}" stroke="${K.dline}" stroke-width="2"/><rect x="10" y="10" width="210" height="380" rx="30" fill="${K.raised}"/><rect x="85" y="20" width="60" height="16" rx="8" fill="${G}"/>`;
  let s = svg(`${grp}${palm}${fing}${body}</g>`);
  // the lit screen: the This quarter screen, rows as lines so it stays a picture
  const c0 = py + Math.round(48 * k);
  s += rect(P, { x: sx, y: c0, w: iw, h: 28, r: 14, st: `box-shadow:inset 0 0 0 1px ${K.line}` }) + t(P, { x: sx + 12, y: c0 + 6, size: 12, c: 'quiet', h: 'Search invoices' });
  s += t(P, { x: sx, y: c0 + 44, size: 12, wt: 600, h: 'July to September' });
  s += t(P, { f: 'b', x: sx, y: c0 + 62, size: 24, line: 32, wt: 600, ls: -0.02, c: K.pos, h: '$4,180' }) + t(P, { x: sx + 88, y: c0 + 70, size: 12, c: 'quiet', h: 'set aside' });
  [0, 1, 2].forEach((i) => {
    const ry = c0 + 104 + i * 36;
    s += hr(P, sx, ry, iw, K.line) + rect(P, { x: sx, y: ry + 14, w: 52 + i * 14, h: 8, bg: K.line, r: 4 }) + rect(P, { x: sx + iw - 44, y: ry + 14, w: 44, h: 8, bg: K.line, r: 4 });
  });
  s += hr(P, sx, c0 + 104 + 108, iw, K.line) + button(P, { x: sx, y: c0 + 104 + 124, label: 'Lodge BAS', kind: 'primary', w: 104, h: 32, size: 12 });
  // numbered pins (R.pins) mark the four parts the page's callouts name: search, figure, row, pill
  if (R.pins) {
    const mono = P.theme.fonts.mono;
    [[sx + iw - 16, c0 + 14], [sx + iw - 12, c0 + 78], [sx + Math.round(iw / 2), c0 + 122], [sx + 124, c0 + 244]].forEach(([cx, cy], i) => {
      s += rect(P, { x: cx - 10, y: cy - 10, w: 20, h: 20, r: 10, bg: G, st: `box-shadow:0 0 0 2px ${K.raised};display:flex;align-items:center;justify-content:center`, html: `<span style="font:600 12px/1 ${mono};color:${H}">${i + 1}</span>` });
    });
  }
  // in front of the phone: the thumb, outlined only where it crosses the phone
  s += svg(`<defs><clipPath id="phclip"><rect width="230" height="400" rx="38"/></clipPath></defs>${grp}<line x1="-8" y1="372" x2="30" y2="326" stroke="${G}" stroke-width="42" stroke-linecap="round" clip-path="url(#phclip)"/><line x1="-8" y1="372" x2="30" y2="326" stroke="${H}" stroke-width="34" stroke-linecap="round"/></g>`);
  return rect(P, { x, y, w, h, bg: G, r: 12, st: 'overflow:hidden', html: s });
}

// In a feed: two posts at 1:1, 384 x 384
function social(P) {
  const K = tk(P.theme), g = P.g, S = 384, x1 = g.col(0), x2 = g.a4 ? g.col(3) + 0 : g.col(4), y = 96;
  const size = g.a4 ? 357 : S, X2 = g.a4 ? g.col(0) : x2, Y2 = g.a4 ? y + size + 64 : y;
  let s = rect(P, { x: x1, y, w: size, h: size, bg: K.ink, r: P.theme.radius.card });
  s += logo(P, 'symbol', { x: x1 + 32, y: y + 32, h: 32, fg: K.paper });
  s += t(P, { f: 'd', x: x1 + 32, base: y + size - 32 - 56, size: 48, line: 56, lines: 3, w: size - 64, c: K.paper, html: `Every quarter, already <span style="background:${K.marker};color:${K.markerInk};padding:0 6px">sorted.</span>` });
  s += rect(P, { x: X2, y: Y2, w: size, h: size, bg: K.raised, bd: K.line, r: P.theme.radius.card });
  s += t(P, { x: X2 + 32, y: Y2 + 32, size: 12, c: 'quiet', h: 'This quarter' });
  s += t(P, { f: 'b', x: X2 + 32, base: Y2 + 160, size: 48, line: 56, wt: 600, ls: -0.02, c: K.pos, h: '$4,180' });
  s += t(P, { x: X2 + 32, y: Y2 + size - 32 - 96, w: size - 64, size: 24, line: 32, h: 'Your BAS is due on 28 October. Your set-aside is ready.' });
  s += t(P, { x: x1, y: y + size + 8, size: 12, c: 'quiet', h: 'Post 1, 1:1, 384 x 384' });
  s += t(P, { x: X2, y: Y2 + size + 8, size: 12, c: 'quiet', h: 'Post 2, 1:1, 384 x 384' });
  return s;
}

// Imagery: type as image, colour as image, product UI drawn in code
function imagery(P, tiles) {
  const T = P.theme, K = tk(T), B = T.brand, out = [], [a, b, c] = tiles;
  out.push(rect(P, { x: a.x, y: a.y, w: a.w, h: a.h, bg: K.ink, r: 12, st: 'overflow:hidden', html: `<div data-bleed class="a" style="left:-16px;top:${a.h - 300 + 30}px;white-space:nowrap;font:600 300px/300px ${T.fonts.display};letter-spacing:-0.04em;color:${K.paper}">${esc(B.imagery.figure)}</div>` }));
  out.push(t(P, { x: a.x, y: a.y + a.h + 8, w: a.w, size: 12, c: 'quiet', h: B.imagery.type }));
  // the two largest fields stack; the rest share one row, each as wide as its share of that row, so every field keeps its true area and has room for its label
  const cs = [...T.colours].sort((p, q) => q.share - p.share), tot = cs.reduce((n, x) => n + x.share, 0), [c1, c2, ...rest] = cs;
  const restTot = rest.reduce((n, x) => n + x.share, 0) || 1;
  const fld = (col, left, top, wd, ht, two) => { const tc = textOn(col.hex, T.inkDark, T.inkLight), sh = Math.round((col.share / tot) * 100); return `<div class="a" style="left:${left}px;top:${top}px;width:${wd}px;height:${ht}px;background:${col.hex}"></div><div class="t" style="left:${left + (two ? 12 : 16)}px;top:${top + (two ? 8 : Math.max(0, Math.round(ht / 2 - 8)))}px;font:400 12px/16px ${T.fonts.mono};color:${tc};white-space:nowrap">${two ? `${sh}%<br>${esc(col.name)}` : `${sh}% ${esc(col.name)}`}</div>`; };
  const hP = Math.round(b.h * 0.55), hL = Math.round(b.h * 0.25), hS = b.h - hP - hL; let bars = fld(c1, 0, 0, b.w, hP) + fld(c2, 0, hP, b.w, hL), sx = 0;
  rest.forEach((col, i) => { const wd = i === rest.length - 1 ? b.w - sx : Math.round((b.w * col.share) / restTot); bars += fld(col, sx, hP + hL, wd, hS, true); sx += wd; });
  out.push(rect(P, { x: b.x, y: b.y, w: b.w, h: b.h, r: 12, bd: K.line, st: 'overflow:hidden', html: bars }));
  out.push(t(P, { x: b.x, y: b.y + b.h + 8, w: b.w, size: 12, c: 'quiet', h: B.imagery.colour }));
  out.push(rect(P, { x: c.x, y: c.y, w: c.w, h: c.h, bg: K.raised, bd: K.line, r: 12 }));
  out.push(button(P, { x: c.x + 24, y: c.y + 24, label: 'Lodge BAS', kind: 'primary', w: 128 }));
  [0, 1, 2].forEach((i) => { out.push(hr(P, c.x + 24, c.y + 88 + i * 48, c.w - 48, K.line)); out.push(rect(P, { x: c.x + 24, y: c.y + 108 + i * 48, w: 96 + i * 24, h: 8, bg: K.line, r: 4 })); });
  out.push(t(P, { x: c.x, y: c.y + c.h + 8, w: c.w, size: 12, c: 'quiet', h: B.imagery.ui }));
  return out;
}

export default {
  id: 'foundry', name: 'Foundry', dir: new URL('.', import.meta.url),
  // darkGround is the app's own dark neutral (Ledger), never pure black
  ground: C.paper, darkGround: C.ledger, inkDark: '#0F0F10', inkLight: '#F2F1EC', accent: null,
  marker: C.marker, markerSection: 'colour',
  panels: { light: '#FFFFFF', dark: '#111215' },
  button: { fill: C.ledger, label: C.paper },
  versionGrounds: { light: { bg: '#FFFFFF', fg: C.ledger }, dark: { bg: C.ledger, fg: C.paper }, brand: { bg: C.marigold, fg: C.ledger } },
  misuse: { wrong: C.clay, wrong2: C.fern },
  fonts: {
    display: "'Geist', sans-serif", body: "'Geist', sans-serif", mono: "'Geist Mono', monospace",
    files: [F(400, 'fonts/Geist-400.woff2'), F(500, 'fonts/Geist-500.woff2'), F(600, 'fonts/Geist-600.woff2'), F(400, 'fonts/GeistMono-400.woff2', 'Geist Mono')],
  },
  type: { displayWeight: 500, track: (s) => (s >= 43 ? -0.02 : s >= 28 ? -0.015 : 0) },
  radius: { pill: 999, card: 12, panel: 26, chip: 8 },
  faceInfo: [
    { role: 'Display and body', family: 'Geist', weights: '400, 500, 600', source: 'Vercel', licence: 'SIL Open Font Licence 1.1' },
    { role: 'Values and specs', family: 'Geist Mono', weights: '400', source: 'Vercel', licence: 'SIL Open Font Licence 1.1' },
  ],
  weightNames: [[400, 'Regular'], [500, 'Medium'], [600, 'SemiBold']],
  weightUse: ['Running text, captions and rows', 'Headings, labels and pill text', 'The one figure that matters'],
  chars: ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789', '.,;:!?\'"()$%&@/+=*#'],
  uiType: [
    { name: 'Display', size: 48, line: 48, weight: 500, f: 'd', ls: -0.02, sample: 'Every quarter, sorted.', use: 'Page titles and the one big figure' },
    { name: 'Title', size: 28, line: 32, weight: 500, f: 'd', ls: -0.015, sample: 'July to September', use: 'Screen and card headings' },
    { name: 'Lead', size: 24, line: 32, weight: 400, sample: 'Your BAS is due on 28 October.', use: 'Introductions, two lines at most' },
    { name: 'Body', size: 16, line: 24, weight: 400, sample: 'Quarterday sets aside tax from every invoice you send.', use: 'Running text and controls' },
    { name: 'Label', size: 12, line: 16, weight: 500, sample: 'This quarter', use: 'Captions, heads and feet' },
    { name: 'Mono', size: 12, line: 16, weight: 400, f: 'm', sample: '$4,180.00   #2F6B4F   --surface', use: 'Values only: hex, size, token, time' },
  ],
  // key names the role a colour plays; pages ask tk(theme) for a role, never for a name or a hex
  colours: [
    { key: 'ink', name: 'Ledger', hex: C.ledger, role: 'Ink and actions', share: 25 },
    { key: 'ground', name: 'Paper', hex: C.paper, role: 'The page', share: 55 },
    { key: 'highlight', name: 'Marigold', hex: C.marigold, role: 'Highlights', share: 8 },
    { key: 'positive', name: 'Fern', hex: C.fern, role: 'Money set aside', share: 8 },
    { key: 'warning', name: 'Clay', hex: C.clay, role: 'Warnings', share: 4 },
  ],
  roles: {
    light: { surface: '#F5F5F2', raised: '#FFFFFF', sunken: '#F0F0ED', text: '#0F0F10', textSoft: '#50504A', quiet: '#66665F', border: '#DAD8CF', focus: '#2F6B4F', action: '#16171A', actionLabel: '#F5F5F2', success: '#2F6B4F', warning: '#8A5F00', danger: '#A8432A' },
    dark: { surface: '#111215', raised: '#1A1B20', sunken: '#060607', text: '#F2F1EC', textSoft: '#C5C4BD', quiet: '#AEAEA9', border: '#3A3C44', focus: '#E9FF64', action: '#F5F5F2', actionLabel: '#16171A', success: '#6FBF98', warning: '#E8B23A', danger: '#E08A6D' },
  },
  markGrid: { n: 4, note: 'The filled quarter is the sorted one.' },
  brand: {
    name: 'Quarterday', line: 'Every quarter, already sorted.', lineHtml: `Every quarter,<br>already <span style="background:${C.marker};padding:0 8px;margin:0 -8px">sorted.</span>`, markWord: 'sorted.',
    description: 'Quarterday sets aside tax from every invoice and tells you what to lodge each quarter.', descriptionMark: 'tax',
    audience: 'Sole traders in Australia who invoice for their work and lodge a BAS every quarter.',
    where: 'The website, the app and the printed quarter statement.', since: 'The first quarter of 2024.',
    contentsLead: 'How Quarterday looks: a quarter mark, five colours, Geist, and the app parts that hold them together.',
    titles: { summary: 'Quarterday on one page' },
    supports: [{ t: 'Tax set aside from every invoice.', use: 'Website hero, under the line' }, { t: 'Your BAS dates, in plain words.', use: 'App store listing' }],
    voice: [
      { t: 'Plain, then precise.', ex: 'You owe $4,180 for the September quarter.' },
      { t: 'Dates before reasons.', ex: 'Lodge by 28 October.' },
      { t: 'Calm about money.', ex: 'Nothing is late. Here is what to do next.' },
      { t: 'Say what we did.', ex: 'We set aside $312 from invoice 0048.' },
    ],
    toasts: [{ m: 'Set aside $312 from invoice 0048', kind: 'ink' }, { m: 'Lodge by 28 October', kind: 'mark', word: '28 October' }, { m: 'We could not reach your bank. Try again.', kind: 'warn' }],
    words: [
      { write: 'Set aside', not: 'Allocate', why: 'It is what people say when they put money away for tax.' },
      { write: 'Lodge your BAS', not: 'Initiate BAS submission', why: 'Name the action with the verb a sole trader uses.' },
      { write: 'Due 28 October', not: 'Due soon', why: 'A date can go in a calendar. Soon cannot.' },
      { write: 'Your tax', not: 'Your tax liability', why: 'Shorter, and still correct.' },
      { write: 'We could not reach your bank. Try again.', not: 'Error 503', why: 'Say what happened and what to do next.' },
      { write: 'Nothing is late', not: 'Zero overdue items', why: 'Calm first, then the one thing to do.' },
      { write: 'We set aside $312', not: 'A transaction was processed', why: 'Say who did what, in the order it happened.' },
    ],
    markNote: 'A circle cut into four quarters, one filled. The filled quarter is the one already sorted.',
    spaceRule: 'Keep the gap marked x clear on every side. It is one quarter of the symbol\'s height, and nothing sits inside it: no logo, no edge, no line of text.',
    spaceSymbol: 'On its own, the symbol needs the same gap, a quarter of its height, all the way round.',
    misuse: [
      { cap: 'Do not fill a second quarter. One is sorted, three are not.', kind: 'two' },
      { cap: 'Do not move the filled quarter. It sits top right.', kind: 'moved' },
      { cap: 'Do not stretch it. The circle stays a circle.', kind: 'stretch' },
      { cap: 'Do not tint it with a colour that is not in the five.', kind: 'tint' },
      { cap: 'Do not set it on a ground that swallows it.', kind: 'hide' },
      { cap: 'Do not set the name in a serif.', kind: 'serif' },
    ],
    harmony: 'Two neutrals and three hues. Each hue means one thing.',
    tintNote: 'The line under a step marks the colour we use. The other steps are for charts and hover states.',
    proportionNote: 'The same screen with each colour at its share of the area. Paper carries the page; Marigold, Fern and Clay stay small.',
    faceSample: 'Set aside, then lodge. Nothing left to chase.',
    typeUse: { heading: 'July to September', standfirst: 'Your set-aside is ready, and your BAS is due on 28 October.', body: 'Quarterday sets aside tax from every invoice you send. When the quarter closes, it tells you what to lodge and by when. Nothing is added that you did not earn.', caption: 'Every digit takes the same width, so dollars stack in a column.' },
    imagery: { figure: '$4,180', type: 'One figure from the quarter, cropped by the frame.', colour: 'The five fields at the share we use them. Mostly Paper.', ui: 'The screen, drawn in code. Never a stock photo of an app.' },
    deviceNote: { what: 'The app\'s own parts: pill buttons, hairline rows, the toast and a lime highlight. Nothing else is drawn.', where: 'On covers, in screens and on every page that needs an action or a list.', dos: ['Pills for actions, hairlines for lists.', 'One highlight per page.', 'Make the result the biggest colour.'] },
    rules: ['One highlight in the content, never two.', 'Pills for actions, hairlines for structure, no shadow except the one floating panel.', 'The result is the largest coloured thing on the page.'],
    photos: {
      digital: 'Photo slot, 3:4. A hand holds a phone with the This quarter screen lit.',
      print: 'Photo slot, 3:4 crop. The A6 statement on a worn kitchen table, a pen beside it.',
    },
    settings: { hero: 'Lodge BAS', store: 'Get', statement: 'The quarter statement, A6, at true size.' },
    contactTitle: 'Stuck on something? Ask before you ship.',
    contactName: 'Priya Nair', contactRole: 'Head of brand', email: 'hello@quarterday.example', phone: '0491 570 156', site: 'quarterday.example',
    version: 'Version 1.0, December 2026',
  },
  // The book's own order (STRUCTURES.md, 38_foundry): front matter, then four quarters of the mark and a Reference.
  pagelist: {
    PRO: ['cover', 'contents', 'who',
      'open-logo', 'mark', 'versions', 'space', 'misuse',
      'open-tokens', 'palette', 'system', 'pairs', 'tints', 'faces', 'scale', 'weights', 'grid',
      'open-parts', 'device', 'type-use', 'states', 'money', 'voice', 'words',
      'open-use', 'digital', 'print', 'social', 'imagery',
      'summary', 'contact'],
    FREE: ['cover', 'contents', 'who', 'mark', 'versions', 'palette', 'system', 'faces', 'scale', 'device', 'money', 'contact'],
    SECTIONS: [
      { n: 1, name: 'Mark', key: 'logo', ids: ['open-logo', 'mark', 'versions', 'space', 'misuse'] },
      { n: 2, name: 'Tokens', key: 'tokens', ids: ['open-tokens', 'palette', 'system', 'pairs', 'tints', 'faces', 'scale', 'weights', 'grid'] },
      { n: 3, name: 'Components and words', key: 'parts', ids: ['open-parts', 'device', 'type-use', 'states', 'money', 'voice', 'words'] },
      { n: 4, name: 'Surfaces', key: 'use', ids: ['open-use', 'digital', 'print', 'social', 'imagery'] },
      { n: 5, name: 'Reference', key: 'reference', ids: ['summary', 'contact'] },
    ],
    TITLES: {
      cover: 'Cover', contents: 'Index', who: 'Read me first',
      mark: 'The quarter mark', versions: 'Lockups, one band each', space: 'Clear space and sizes', misuse: 'Six ways to break it',
      palette: 'Five colours', system: 'Colour tokens, light and dark', pairs: 'Contrast checks', tints: 'Scales, 50 to 900', faces: 'Geist and Geist Mono',
      scale: 'Type tokens', weights: 'Figures that line up', grid: 'Space, radius and grid',
      device: 'Components at 1:1', 'type-use': 'The invoice list, annotated', states: 'The quarter in five states', money: 'Money, dates and quarters', voice: 'How the app talks', words: 'Word list',
      digital: 'The app', print: 'The quarter statement', social: 'Store listing and posts', imagery: 'Pictures: figures, fields, screens',
      summary: 'Token sheet', contact: 'Ask before you ship',
    },
  },
  hooks: {
    mark, device, wheel, digital, phone, print, social, imagery,
    divider,
    pages: {
      ...appPages,
      cover(theme, size, ctx) { return coverPage(theme, size, ctx); },
    },
  },
  // chroma-ring colours; .ring-xl is the same ring at 20 times for a divider
  css: () => `:root{--ring:${C.marigold},${C.clay},${C.fern},${C.marigold}}.ring-xl::before{padding:8px}`,
};

import { kit, frame } from '../../08_v2_book/lib/blocks.js';
function coverPage(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, B = theme.brand, K = tk(theme);
  let s = logo(P, 'lockup', { x: g.col(0), y: 48, h: 32, fg: K.ink });
  // the quarter mark, large and cropped by the right edge; the filled quarter stays in view
  const mh = g.a4 ? 400 : 440, vis = Math.round(mh * 0.8), my = g.a4 ? 152 : 144;
  s += rect(P, { x: g.w - vis, y: my, w: vis, h: mh, st: 'overflow:hidden', html: `<div class="a lg" style="left:0;top:0">${mark(mh, K.ink, K.ink, 'cv')}</div>` });
  s += t(P, { f: 'd', x: g.col(0), base: g.a4 ? 1000 : 600, size: g.display(96), line: g.display(96) + 8, lines: 2, w: g.inner, html: `Visual<br><span style="background:${K.marker};padding:0 ${g.a4 ? 8 : 16}px;margin:0 -${g.a4 ? 8 : 16}px">guidelines</span>` });
  s += t(P, { f: 'm', x: g.col(0), base: g.a4 ? 1100 : 700, size: 12, c: 'quiet', h: B.version });
  return frame(P, s, { head: false, foot: false });
}
