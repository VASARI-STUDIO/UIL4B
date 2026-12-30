// Foundry: the UIL4B style guide as a quiet manual. Demo brand: Quarterday, quarterly tax for sole traders.
// Chrome: bone pages, hairlines, pill controls and one lime marker. Geist stands in for the app's Switzer (OFL).
// Colours: the data block below is the only place a demo hex is written. Pages and hooks read tk(theme), which resolves
// colours from theme.colours and theme.roles, and every sentence a page prints comes from theme.brand.
import { rect, t, hr, pill, button, logo, esc, textOn } from '../../08_v2_book/lib/blocks.js';
import { C, tk, sharePct, swapSample, onFill, brandRules, offPalette, faceNames, actionOf, CUSTOMER_MISUSE } from './tokens.js';
import { ensureContrast } from '../../08_v2_book/lib/brand/palette.js';
import { ramp } from '../../08_v2_book/lib/tones.js';
import { col, rule, money as moneyOf } from '../../08_v2_book/lib/rules.js';
import { pages as appPages, divider, credit, setBrandColours } from './pages.js';
import { wholeMark } from '../../08_v2_book/lib/brand/shape.js';
import { BOLD, CUSTOMER_PAGES, CUSTOMER_DROP } from './bold.js';
import { said, trimList } from '../../08_v2_book/lib/brand/said.js';
const F = (w, file, family = 'Geist') => ({ family, weight: w, file });

// The mark: a circle cut into four quarters, one filled (the quarter that is sorted). 64-unit box, 4 x 4 grid of 16.
// Quarters, clockwise from top right, the order a year runs: 0 top right (the filled one), 1 bottom right, 2 bottom left, 3 top left.
// The filled quarter is the outline's own path, filled and stroked in its fill, so all four share one outer radius.
const QUARTERS = ['M34 30 L34 4.07 A28 28 0 0 1 59.93 30 Z', 'M34 34 L34 59.93 A28 28 0 0 0 59.93 34 Z', 'M30 34 L4.07 34 A28 28 0 0 0 30 59.93 Z', 'M30 30 L30 4.07 A28 28 0 0 0 4.07 30 Z'];
// Rule roles: a Ledger mark carries data-role="mark"; a Lime quarter is the page's highlight. A Paper mark on a dark ground carries neither.
const is = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
function mark(h, fg, ac, id, filled = [0]) {
  const fill = ac || fg, hi = is(fill, C.marker) ? ' data-role="highlight"' : '', mk = is(fg, C.ledger) ? ' data-role="mark"' : '';
  const q = (d, f) => `<path d="${d}" ${f ? `fill="${fill}" stroke="${fill}" stroke-width="1.75" stroke-linejoin="round"${hi}` : `fill="none" stroke="${fg}" stroke-width="1.75" stroke-linejoin="round"`}/>`;
  return `<svg width="${h}" height="${h}" viewBox="0 0 64 64"${mk}>${QUARTERS.map((d, i) => q(d, filled.includes(i))).join('')}</svg>`;
}

// Hairline callout: a leader from the component to a mono note
const callout = (P, fromX, y, toX, txt) => hr(P, fromX, y, toX - fromX - 8, tk(P.theme).line) + t(P, { id: 'text', f: 'm', x: toX, base: y + 4, size: 12, c: 'ink', h: txt });

// The one big figure, set from the sheet: Display 48 on 48, Medium 500, tabular. A role-tagged element the check reads.
const fig = (P, o) => { const m = moneyOf(P.theme); return t(P, { id: 'text', f: 'd', size: m.size, line: m.line, wt: m.weight, ls: -0.02, st: 'font-variant-numeric:tabular-nums', ...o }).replace('<div class="t"', '<div data-role="money" class="t"'); };
const TAB = 'font-variant-numeric:tabular-nums';
const INVOICES = [['Harlow Joinery', '12 Sep', '$2,400.00'], ['Mende Studio', '03 Sep', '$860.00'], ['Okoro Print', '26 Aug', '$920.00']];

// The app's components at 1:1 on the page, each with its measure: pills, hairline rows, the marker highlight, the toast.
// Nothing sits in a card or a panel, so the parts read as the system and not as a screenshot.
function device(P, R) {
  const K = tk(P.theme), x = R.x, y = R.y, cw = 352, nx = x + cw + 24;
  let s = t(P, { id: 'pills', x, y, size: 12, c: 'quiet', h: 'Pills' });
  s += button(P, { id: 'lodge-bas', x, y: y + 24, label: 'Lodge BAS', kind: 'primary', w: 112 });
  s += button(P, { id: 'see-invoices', x: x + 128, y: y + 24, label: 'See invoices', kind: 'outline', w: 128 });
  s += rect(P, { x: x + 272, y: y + 24, w: 80, h: 40, r: 999, bg: S('Paper 200'), bd: K.line }) + t(P, { id: 'hover', x: x + 272, y: y + 24, w: 80, ta: 'center', size: 16, line: 40, wt: 500, st: 'padding-top:1px', h: 'Hover' });
  s += callout(P, x + cw + 4, y + 44, nx, 'pill 40, radius 999');
  s += t(P, { id: 'hairline-rows', x, y: y + 88, size: 12, c: 'quiet', h: 'Hairline rows' });
  [['Harlow Joinery', '12 Sep', '$2,400.00'], ['Mende Studio', '03 Sep', '$860.00'], ['Okoro Print', '26 Aug', '$920.00']].forEach(([n, d, a], i) => {
    const ry = y + 112 + i * 48;
    s += hr(P, x, ry, cw, K.line) + t(P, { id: 'text', x, base: ry + 29, size: 16, h: n }) + t(P, { id: 'text-b', f: 'm', x: x + Math.round(cw * 0.52), base: ry + 28, size: 12, c: 'quiet', h: d }) + t(P, { id: 'text-c', right: x + cw, base: ry + 29, size: 16, h: a });
  });
  s += hr(P, x, y + 112 + 144, cw, K.line);
  s += callout(P, x + cw + 8, y + 112 + 72, nx, 'row 48, hairline 1');
  s += t(P, { id: 'highlight', x, y: y + 280, size: 12, c: 'quiet', h: 'Highlight' });
  s += t(P, { id: 'lodge-october', x, y: y + 304, size: 16, html: `Lodge by <span data-role="highlight" style="background:${K.marker};color:${K.markerInk};padding:0 4px">28 October</span>` });
  s += callout(P, x + 200, y + 316, nx, 'highlight, 4 px pad');
  s += t(P, { id: 'toast', x, y: y + 352, size: 12, c: 'quiet', h: 'Toast' });
  s += rect(P, { x, y: y + 376, w: cw, h: 64, r: 26, bg: K.ink });
  s += t(P, { id: 'set-aside-invoice', x: x + 24, y: y + 376 + 20, size: 16, wt: 600, c: K.paper, h: 'Set aside $312 from invoice 0048' });
  s += callout(P, x + cw + 8, y + 408, nx, 'radius 26');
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
  return rect(P, { id: 'box', x: cx - C0, y: cy - C0, w: 2 * C0, h: 2 * C0, html: svg, cls: 'wheel' });
}

// Signature 3: the component plate. Quarterday's "This quarter" screen at 1:1 on a raised card with the app's one permitted shadow.
function digital(P, box) {
  const K = tk(P.theme), x = box.x, y = box.y, w = box.w, pad = 24;
  if (box.wide) {
    // the grid page's miniature (shown at 0.5:1): the screen across all 12 columns, with no search field, paragraph, dates or caption, so every string is 16 px or more
    const wp = 32, h = box.h, half = Math.round(w / 2) + 16, rx = x + half, rw = w - half - wp, top = 48, pitch = 80;
    let s = rect(P, { x, y, w, h, bg: K.raised, bd: K.line, r: P.theme.radius.panel ?? 26 });
    s += t(P, { id: 'july-september', x: x + wp, y: y + top, size: 16, wt: 600, h: 'July to September' });
    s += fig(P, { x: x + wp, y: y + top + 32, c: K.money, h: '$4,180' });
    s += button(P, { id: 'lodge-bas', x: x + wp, y: y + h - top - 40, label: 'Lodge BAS', kind: 'primary', w: 128 });
    s += button(P, { id: 'see-invoices', x: x + wp + 144, y: y + h - top - 40, label: 'See invoices', kind: 'ring', w: 144 });
    INVOICES.forEach(([n, , a], i) => {
      const ry = y + top + i * pitch;
      s += hr(P, rx, ry, rw, K.line) + t(P, { id: 'text', x: rx, y: ry + 28, size: 16, h: n }) + t(P, { id: 'text-b', right: rx + rw, y: ry + 28, size: 16, st: TAB, h: a });
    });
    return s + hr(P, rx, y + top + 3 * pitch, rw, K.line);
  }
  let s = rect(P, { x, y, w, h: 400, bg: K.raised, bd: K.line, r: P.theme.radius.panel ?? 26 });
  s += rect(P, { x: x + pad, y: y + pad, w: w - 2 * pad, h: 44, r: 22, st: `box-shadow:inset 0 0 0 1px ${K.line}` });
  s += t(P, { id: 'search-invoices', x: x + pad + 20, base: y + pad + 27, size: 16, c: 'quiet', h: 'Search invoices' });
  const cu = !!P.theme.source; // a customer's book draws no period, figure or caption, so a fourth row takes their place and the rows start 48 px higher
  if (!cu) {
    s += t(P, { id: 'july-september-b', x: x + pad, y: y + 84, size: 16, wt: 600, h: 'July to September' });
    s += fig(P, { x: x + pad, y: y + 112, c: K.money, h: '$4,180' });
    s += t(P, { id: 'set-aside', x: x + pad + 176, base: y + 152, size: 16, c: 'quiet', h: 'set aside' });
  }
  [['Harlow Joinery', '12 Sep', '$2,400.00'], ['Mende Studio', '03 Sep', '$860.00'], ['Okoro Print', '26 Aug', '$920.00'], ...(cu ? [['Lindqvist Studio', '19 Aug', '$640.00']] : [])].forEach(([n, d, a], i) => {
    const ry = y + (cu ? 128 : 176) + i * 48;
    s += hr(P, x + pad, ry, w - 2 * pad, K.line);
    s += t(P, { id: 'text-c', x: x + pad, base: ry + 29, size: 16, h: n });
    s += t(P, { id: 'text-d', f: 'm', x: x + pad + Math.round((w - 2 * pad) * 0.5), base: ry + 28, size: 12, c: 'quiet', h: d });
    s += t(P, { id: 'text-e', right: x + w - pad, base: ry + 29, size: 16, h: a });
  });
  s += hr(P, x + pad, y + (cu ? 128 + 4 * 48 : 176 + 144), w - 2 * pad, K.line);
  s += button(P, { id: 'lodge-bas-b', x: x + pad, y: y + 336, label: 'Lodge BAS', kind: 'primary', w: 128 });
  s += button(P, { id: 'see-invoices-b', x: x + pad + 144, y: y + 336, label: 'See invoices', kind: 'ring', w: 144 });
  return s;
}

// In print: the quarter statement, A6 landscape (148 x 105 mm) at true size
function print(P, at) {
  const K = tk(P.theme), g = P.g, x = at ? at.x : g.col(0), y = at ? at.y : 96, w = 559, h = 397, pad = 32;
  const fold = !!(at && at.fold); // On the print page the sheet floats on the ground with its fold line; the brand page keeps the plain sheet
  let s = rect(P, { x, y, w, h, bg: K.paper, bd: K.line });
  s += logo(P, 'lockup', { x: x + pad, y: y + pad, h: 26, fg: K.ink });
  s += t(P, { id: 'statement', f: 'm', right: x + w - pad, y: y + pad + 4, size: 12, c: 'quiet', h: 'Statement 0003' });
  s += t(P, { id: 'set-aside-july', x: x + pad, y: y + 96, size: 12, c: 'quiet', h: 'Set aside, July to September' });
  s += fig(P, { x: x + pad, y: y + 120, c: K.ink, h: '$4,180' }).replace('data-role="money"', 'data-role="money" data-keep'); // the one figure a customer's book keeps on the statement (data-keep: swapSample's DROP skips it), like the card's on the states page
  [['Invoiced', '$24,900.00'], ['Tax set aside', '$4,180.00'], ['Next BAS due', '28 October']].forEach(([k, v], i) => {
    const ry = y + 208 + i * 40;
    s += hr(P, x + pad, ry, w - 2 * pad, K.line);
    s += t(P, { id: 'text', x: x + pad, base: ry + 26, size: 16, c: 'quiet', h: k });
    s += t(P, { id: 'text-b', right: x + w - pad, base: ry + 26, size: 16, h: v });
  });
  s += hr(P, x + pad, y + 208 + 120, w - 2 * pad, K.line);
  if (fold) {
    // the sheet folds at half height, between the figure and the rows; the dashes run 12 px past the edge and the label sits outside
    s += rect(P, { x: x - 12, y: y + Math.round(h / 2), w: w + 24, h: 0, st: `border-top:1px dashed ${K.quiet}` });
    s += t(P, { id: 'fold', f: 'm', x: x + w + 20, base: y + Math.round(h / 2) + 4, size: 12, c: 'quiet', h: 'Fold' });
    s += t(P, { id: 'questions', x: x + pad, y: y + h - pad - 16, size: 12, c: 'quiet', h: `Questions: ${P.theme.brand.email}` });
  }
  return s;
}

// On screen: the photo stand-in. A hand holds a phone with the This quarter screen lit, drawn flat in Ledger and Paper.
// The slot keeps its frame and its size, so a real 3:4 photograph can replace the drawing without moving anything.
function phone(P, R) {
  const K = tk(P.theme), { x, y, w, h } = R, G = K.ink, H = K.paper;
  const k = Math.min(1.1, (h - 84) / 400), pw = 230 * k, px = Math.round(w / 2 - pw / 2), py = 28, sx = px + Math.round(10 * k) + 14, iw = Math.round(210 * k) - 28;
  const grp = `<g transform="translate(${px} ${py}) scale(${k})">`, svg = (inner) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="position:absolute;left:0;top:0">${inner}</svg>`;
  // behind the phone: the palm and four fingers as one shape, the fingers wrapping the far edge (notches between them), outlined in Ledger
  const palm = R.hand === false ? '' : `<path d="M-14 540 C-16 450 -14 380 -6 310 L30 230 L190 150 H244 A20 20 0 0 1 244 190 H238 V196 H248 A20 20 0 0 1 248 236 H238 V242 H244 A20 20 0 0 1 244 282 H238 V288 H234 A20 20 0 0 1 234 328 L226 330 C242 400 240 470 240 540 Z" fill="${H}" stroke="${G}" stroke-width="4" stroke-linejoin="round"/>`;
  const fing = '';
  const body = `<rect width="230" height="400" rx="38" fill="${K.draised}" stroke="${K.dline}" stroke-width="2"/><rect x="10" y="10" width="210" height="380" rx="30" fill="${K.raised}"/><rect x="85" y="20" width="60" height="16" rx="8" fill="${G}"/>`;
  let s = svg(`${grp}${palm}${fing}${body}</g>`);
  // the lit screen: the This quarter screen, rows as lines so it stays a picture
  const c0 = py + Math.round(48 * k);
  s += rect(P, { x: sx, y: c0, w: iw, h: 28, r: 14, st: `box-shadow:inset 0 0 0 1px ${K.line}` }) + t(P, { id: 'search-invoices', x: sx + 12, y: c0 + 6, size: 12, c: 'quiet', h: 'Search invoices' });
  // a customer's book draws no period, figure or caption; a fourth row takes their place and the rows start 52 px higher (r0)
  const cu = !!P.theme.source, r0 = cu ? c0 + 52 : c0 + 104, rows = cu ? [...INVOICES, ['Lindqvist Studio', '19 Aug', '$640.00']] : INVOICES;
  if (!cu) {
    s += t(P, { id: 'july-september', x: sx, y: c0 + 44, size: 12, wt: 600, h: 'July to September' });
    s += t(P, { fixed: true, f: 'd', x: sx, y: c0 + 62, size: 24, line: 32, wt: 500, ls: -0.02, c: K.money, st: TAB, h: '$4,180' }) + t(P, { id: 'set-aside', x: sx + 88, y: c0 + 70, size: 12, c: 'quiet', h: 'set aside' });
  }
  rows.forEach(([n, , a], i) => {
    const ry = r0 + i * 36;
    s += hr(P, sx, ry, iw, K.line) + t(P, { id: 'text', x: sx, y: ry + 10, size: 12, h: n }) + t(P, { id: 'text-b', x: sx + iw - 80, w: 80, ta: 'right', y: ry + 10, size: 12, st: TAB, h: a });
  });
  s += hr(P, sx, r0 + rows.length * 36, iw, K.line) + button(P, { id: 'lodge-bas', x: sx, y: r0 + rows.length * 36 + 20, label: 'Lodge BAS', kind: 'primary', w: 128, h: 40 });
  // numbered pins (R.pins) mark the four parts the page's callouts name: search, figure, row, pill (a customer's book has no figure: three pins, numbered 1 to 3)
  if (R.pins) {
    const mono = P.theme.fonts.mono, pins = [[sx + iw - 16, c0 + 14], [sx + iw - 12, c0 + 78], [sx + Math.round(iw / 2) + 10, c0 + 122], [sx + 144, c0 + 252]];
    if (cu) { pins.splice(1, 1); pins[1][1] = r0 + 18; pins[2][1] = r0 + rows.length * 36 + 40; }
    pins.forEach(([cx, cy], i) => {
      s += rect(P, { id: 'box', x: cx - 12, y: cy - 12, w: 24, h: 24, r: 12, bg: G, bd: K.raised, bw: 2, st: 'display:flex;align-items:center;justify-content:center', html: `<span style="font:600 12px/1 ${mono};color:${H}">${i + 1}</span>` });
    });
  }
  // in front of the phone: the thumb, outlined only where it crosses the phone
  if (R.hand !== false) s += svg(`<defs><clipPath id="phclip"><rect width="230" height="400" rx="38"/></clipPath></defs>${grp}<line x1="-8" y1="372" x2="30" y2="326" fill="none" stroke="${G}" stroke-width="42" stroke-linecap="round" clip-path="url(#phclip)"/><line x1="-8" y1="372" x2="30" y2="326" fill="none" stroke="${H}" stroke-width="34" stroke-linecap="round"/></g>`);
  return rect(P, { id: 'box-b', x, y, w, h, bg: G, r: 12, st: 'overflow:hidden', html: s });
}

// In a feed: two posts at 1:1, 384 x 384
function social(P) {
  const K = tk(P.theme), g = P.g, S = 384, x1 = g.col(0), x2 = g.a4 ? g.col(3) + 0 : g.col(4), y = 96;
  const size = g.a4 ? 357 : S, X2 = g.a4 ? g.col(0) : x2, Y2 = g.a4 ? y + size + 64 : y;
  let s = rect(P, { x: x1, y, w: size, h: size, bg: K.ink, r: P.theme.radius.card });
  s += logo(P, 'symbol', { x: x1 + 32, y: y + 32, h: 32, fg: K.paper });
  s += t(P, { id: 'every-quarter-already', f: 'd', x: x1 + 32, base: y + size - 32 - 56, size: 48, line: 56, lines: 3, w: size - 64, c: K.paper, html: `Every quarter, already <span data-role="highlight" style="background:${K.marker};color:${K.markerInk};padding:0 6px">sorted.</span>` });
  s += rect(P, { x: X2, y: Y2, w: size, h: size, bg: K.raised, bd: K.line, r: P.theme.radius.card });
  s += t(P, { id: 'quarter', x: X2 + 32, y: Y2 + 32, size: 12, c: 'quiet', h: 'This quarter' });
  s += t(P, { fixed: true, f: 'b', x: X2 + 32, base: Y2 + 160, size: 48, line: 56, wt: 600, ls: -0.02, c: K.money, h: '$4,180' });
  s += t(P, { id: 'bas-due-october', x: X2 + 32, y: Y2 + size - 32 - 96, w: size - 64, size: 24, line: 32, h: 'Your BAS is due on 28 October. Your set-aside is ready.' });
  s += t(P, { id: 'post', x: x1, y: y + size + 8, size: 12, c: 'quiet', h: 'Post 1, 1:1, 384 x 384' });
  s += t(P, { id: 'post-b', x: X2, y: Y2 + size + 8, size: 12, c: 'quiet', h: 'Post 2, 1:1, 384 x 384' });
  return s;
}

// Imagery: type as image, colour as image, product UI drawn in code
function imagery(P, tiles) {
  const T = P.theme, K = tk(T), B = T.brand, out = [], [a, b, c] = tiles;
  out.push(rect(P, { id: 'box', x: a.x, y: a.y, w: a.w, h: a.h, bg: K.ink, r: 12, st: 'overflow:hidden', html: `<div data-bleed class="a" style="left:-16px;top:${a.h - 300 + 30}px;white-space:nowrap;font:600 300px/300px ${T.fonts.display};letter-spacing:-0.04em;color:${K.paper}">${esc(B.imagery.figure)}</div>` }));
  out.push(t(P, { id: 'text', x: a.x, y: a.y + a.h + 8, w: a.w, size: 12, c: 'quiet', h: B.imagery.type }));
  // the two largest fields stack; the rest share one row, each as wide as its share of that row, so every field keeps its true area and has room for its label
  const cs = [...T.colours].sort((p, q) => q.share - p.share), tot = cs.reduce((n, x) => n + x.share, 0), [c1, c2, ...rest] = cs;
  const restTot = rest.reduce((n, x) => n + x.share, 0) || 1;
  const fld = (col, left, top, wd, ht, two) => { const tc = textOn(col.hex, T.inkDark, T.inkLight), sh = sharePct(col.share, tot), box = `<div class="a" style="left:${left}px;top:${top}px;width:${wd}px;height:${ht}px;background:${col.hex}"></div>`; if (wd < 40) return box; return `${box}<div class="t" style="left:${left + (two ? 12 : 16)}px;top:${top + (two ? 8 : Math.max(0, Math.round(ht / 2 - 8)))}px;font:400 12px/16px ${T.fonts.mono};color:${tc};white-space:nowrap">${two ? `${sh}<br>${esc(col.name)}` : `${sh} ${esc(col.name)}`}</div>`; };
  const hP = Math.round(b.h * 0.55), hL = Math.round(b.h * 0.25), hS = b.h - hP - hL; let bars = fld(c1, 0, 0, b.w, hP) + fld(c2, 0, hP, b.w, hL), sx = 0;
  rest.forEach((col, i) => { const wd = i === rest.length - 1 ? b.w - sx : Math.round((b.w * col.share) / restTot); bars += fld(col, sx, hP + hL, wd, hS, true); sx += wd; });
  out.push(rect(P, { id: 'box-b', x: b.x, y: b.y, w: b.w, h: b.h, r: 12, bd: K.line, st: 'overflow:hidden', html: bars }));
  out.push(t(P, { id: 'text-b', x: b.x, y: b.y + b.h + 8, w: b.w, size: 12, c: 'quiet', h: B.imagery.colour }));
  out.push(rect(P, { x: c.x, y: c.y, w: c.w, h: c.h, bg: K.raised, bd: K.line, r: 12 }));
  out.push(button(P, { id: 'lodge-bas', x: c.x + 24, y: c.y + 16, label: 'Lodge BAS', kind: 'primary', w: 128 }));
  // the list as p20 draws it: client in Body, date in Mono, amount in Body with tabular figures
  INVOICES.forEach(([n, d, a], i) => {
    const ry = c.y + 72 + i * 48;
    out.push(hr(P, c.x + 24, ry, c.w - 48, K.line) + t(P, { id: 'text-c', x: c.x + 24, y: ry + 4, size: 16, h: n }) + t(P, { id: 'text-d', f: 'm', x: c.x + 24, y: ry + 28, size: 12, c: 'quiet', h: d }) + t(P, { id: 'text-e', x: c.x + c.w - 24 - 100, w: 100, ta: 'right', y: ry + 4, size: 16, st: TAB, h: a }));
  });
  out.push(t(P, { id: 'text-f', x: c.x, y: c.y + c.h + 8, w: c.w, size: 12, c: 'quiet', h: B.imagery.ui }));
  return out;
}

// ---- The rules sheet.
// Pages read it through lib/rules.js (col, rule, money, role); check_rules.mjs fails the build when a page disagrees.
// Six colours, one job each. Lime is the highlight (one per page, never a second job); Marigold is due soon and warnings, Fern is money set aside and
// success, Clay is danger and overdue. Every role token (rules.roles) is a step of a scale below, so p11 and p13 can never disagree.
// Scales: Marigold, Fern and Clay are ramp() of the base colour, so the base is a step. Ledger and Paper are written out, so every grey the tokens use is a step.
// Lime has no scale: it is one flat colour, and a scale of it would put ten lime blocks on the scales page.
const STEP = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
const tintsOf = (name, hexes) => hexes.map((hex, i) => ({ name: `${name} ${STEP[i]}`, hex, of: name }));
const LEDGER_STEPS = ['#F4F5F6', '#E7E8E9', '#D0D1D4', '#B6B7BB', '#9A9B9F', '#6B6D75', '#3A3C44', '#22242A', C.ledger, '#060607'];
const PAPER_STEPS = ['#FFFFFF', C.paper, '#F0F0ED', C.line, '#C5C4BD', '#AEAEA9', '#66665F', '#50504A', '#2B2B28', '#0F0F10'];
const RULES = {
  colours: [
    { name: 'Ledger', hex: C.ledger, job: 'Ink, the mark and every action' },
    { name: 'Paper', hex: C.paper, job: 'The page ground, and text on Ledger' },
    { name: 'Marigold', hex: C.marigold, job: 'Due dates and warnings' },
    { name: 'Fern', hex: C.fern, job: 'Money set aside and success' },
    { name: 'Clay', hex: C.clay, job: 'Danger and overdue' },
    { name: 'Lime', hex: C.marker, job: 'The highlight, behind words' },
    ...tintsOf('Ledger', LEDGER_STEPS), ...tintsOf('Paper', PAPER_STEPS),
    ...tintsOf('Marigold', ramp(C.marigold).steps.map((s) => s.hex)), ...tintsOf('Fern', ramp(C.fern).steps.map((s) => s.hex)), ...tintsOf('Clay', ramp(C.clay).steps.map((s) => s.hex)),
  ],
  highlight: { colour: 'Lime', perPage: 1 },
  mark: { colour: 'Ledger', clear: '1/4 of the symbol height' },
  money: { face: 'display', size: 48, line: 48, weight: 500, tabular: true },
  shadow: 'none',
  rings: 'solid',
  // Role tokens as steps. p11 prints these, and theme.roles below resolves from them through col(). The focus ring is Ledger (Paper on dark), never Fern or Lime:
  // Fern keeps its one job (money set aside, success) and Lime keeps its one (the highlight).
  roles: {
    light: { surface: 'Paper 100', raised: 'Paper 50', sunken: 'Paper 200', text: 'Paper 900', textSoft: 'Paper 700', quiet: 'Paper 600', border: 'Paper 300', focus: 'Ledger 800', action: 'Ledger 800', actionLabel: 'Paper 100', success: 'Fern 600', warning: 'Marigold 600', danger: 'Clay 600' },
    dark: { surface: 'Ledger 800', raised: 'Ledger 700', sunken: 'Ledger 900', text: 'Paper 100', textSoft: 'Paper 400', quiet: 'Paper 500', border: 'Ledger 600', focus: 'Paper 100', action: 'Paper 100', actionLabel: 'Ledger 800', success: 'Fern 400', warning: 'Marigold 300', danger: 'Clay 400' },
  },
  // The six type roles. Display is also the money figure. Amounts in lists are Body (Geist, tabular), never Mono.
  type: [
    { role: 'Display', face: 'display', size: 48, line: 48, weight: 500 },
    { role: 'Title', face: 'display', size: 28, line: 32, weight: 500 },
    { role: 'Lead', face: 'body', size: 24, line: 32, weight: 400 },
    { role: 'Body', face: 'body', size: 16, line: 24, weight: 400 },
    { role: 'Strong', face: 'body', size: 16, line: 24, weight: 600 },
    { role: 'Label', face: 'body', size: 12, line: 16, weight: 500 },
    { role: 'Mono', face: 'mono', size: 12, line: 16, weight: 400 },
  ],
  // The kit facts the copy repeats. The check reads the first group of each match.
  facts: [
    { key: 'bas-due', value: '28', match: /(?:lodge by|due on|due|next bas)\D{0,12}?(\d{1,2}) Oct(?:ober)?\b/gi },
    { key: 'set-aside', value: '4,180', match: /\$(4,\d{3})(?:\.\d{2})?/g },
    { key: 'invoice-set-aside', value: '312', match: /set aside \$(\d[\d,]*)(?:\.\d{2})? from invoice/gi },
    { key: 'invoice-no', value: '0048', match: /\binvoice (\d{4})\b/gi },
    { key: 'statement-no', value: '0003', match: /\bStatement (\d{4})\b/g },
    { key: 'version', value: '1.0', match: /\bVersion (\d+\.\d+)\b/g },
    { key: 'phone', value: '0491 570 156', match: /\b(0\d{3} \d{3} \d{3})\b/g },
    { key: 'email', value: 'hello@quarterday.example', match: /\b([\w.]+@[\w.]+\.example)\b/g },
    { key: 'clear-space', value: 'quarter', match: /\b(quarter|half|third|fifth|tenth) of (?:the symbol|its height|the symbol's height)/gi },
    { key: 'pill-height', value: '40', match: /\bpill (\d+)(?=,| high)/gi },
    { key: 'row-height', value: '48', match: /\brow (\d+)(?:,| high)/gi },
    // SB1: the status ledger's sample rows (the clients and amounts the list pages also print), the overdue total, and the two ratios other pages repeat
    { key: 'amount-tran', value: '9,615.50', match: /Tran Ceramics[^$]{0,40}\$([\d,]+\.\d{2})/g },
    { key: 'amount-okoro', value: '920.00', match: /Okoro Print[^$]{0,40}\$([\d,]+\.\d{2})/g },
    { key: 'amount-mende', value: '860.00', match: /Mende Studio[^$]{0,40}\$([\d,]+\.\d{2})/g },
    { key: 'amount-harlow', value: '2,400.00', match: /Harlow Joinery[^$]{0,40}\$([\d,]+\.\d{2})/g },
    { key: 'amount-pell', value: '75.20', match: /Pell and Dunn[^$]{0,40}\$([\d,]+\.\d{2})/g },
    { key: 'amount-wicks', value: '2,018.40', match: /Wicks Bakery[^$]{0,40}\$([\d,]+\.\d{2})/g },
    { key: 'amount-ashby', value: '312.00', match: /Ashby Cycles[^$]{0,40}\$([\d,]+\.\d{2})/g },
    { key: 'amount-okafor', value: '1,450.00', match: /Okafor Stone[^$]{0,40}\$([\d,]+\.\d{2})/g },
    { key: 'overdue-total', value: '10,535.50', match: /\bOverdue\s+\$([\d,]+\.\d{2})/g },
    { key: 'ratio-action-label', value: '16.41', match: /(?:Paper 100 on Ledger 800|Action label)[^:]{0,100}?(\d+\.\d{2}):1/gi },
    { key: 'ratio-paper-600', value: '5.78', match: /Paper 600 on Paper 50[^:]{0,40}?(\d+\.\d{2}):1/gi },
  ],
  // Every rule sentence a page prints, in one place. Pages call rule(theme, key); check 7 flags the same words typed by hand.
  say: {
    highlight: 'At most one highlight per page.',
    elevation: 'No shadows. Hairline borders only.',
    rings: 'Rings are solid, never a gradient.',
    result: 'The result is the largest coloured thing on the page.',
    mark: 'The mark is Ledger or Paper. Only the sorted quarter may take Lime.',
    markTint: 'Do not tint it with a colour outside the six.',
    clear: 'Clear space is one quarter of the symbol height.',
    money: 'The one big figure is Display, 48 on 48, Medium 500, with tabular figures.',
    amounts: 'Amounts in lists are Geist with tabular figures, so the digits line up.',
    mono: 'Values only: hex, size, token, time',
    pill: 'The pill label is 16 px.',
    toast: 'A toast is one line.',
    print: 'Print is one colour: Ledger on Paper.',
    roles: 'Every colour token is a step on the scales.',
  },
  // Sample-brand tokens: none may reach a customer's export (08_v2_book/check_brand_leak.mjs). Colour names are case-sensitive so plain 'paper' or 'clay' in copy is not a hit.
  sample: [
    { re: '\\b(Ledger|Paper|Clay|Fern|Lime|Marigold)\\b', flags: '', label: 'colour names' },
    'Harlow Joinery', 'Mende Studio', 'Okoro Print', 'Priya Nair',
    { re: '\\bBAS\\b', flags: '', label: 'BAS' }, 'set aside', 'set-aside', 'lodge', 'sole trader', 'This quarter',
    // the sample's own faces, money, dates, durations and numbers (a customer's book carries zero slots instead, see swapSample in tokens.js)
    'Geist',
    { re: '\\$\\s?(?=[\\d,.]*[1-9])\\d', flags: '', label: 'sample money' }, // an all-zero format pattern ($0,000.00 on p22) is a rule, not an amount
    { re: '\\b[1-3]?\\d (Jan(uary)?|Feb(ruary)?|Mar(ch)?|Apr(il)?|May|June?|July?|Aug(ust)?|Sep(t(ember)?)?|Oct(ober)?|Nov(ember)?|Dec(ember)?)\\b', flags: '', label: 'sample date' },
    { re: '\\b(380\\.00|312\\.00|75\\.20|4,180|24,900|2,400|9,615\\.50)\\b', flags: '', label: 'sample amount' },
    { re: '\\b(Jul|July) to (Sep|September)\\b', flags: '', label: 'sample quarter' },
    { re: '\\b[1-9]\\d* days\\b', flags: '', label: 'sample duration' },
    { re: '\\bQ[1-9] FY\\d\\d\\b', flags: '', label: 'sample fiscal quarter' },
    { re: '\\b00[0-9][1-9]\\b', flags: '', label: 'sample invoice number' },
  ],
};

// theme.roles and the grounds below come from the sheet by step name, so p11, p13 and every token a page draws can never disagree.
const S = (name) => col({ rules: RULES }, name);
// a colour's role line is its job on the sheet, so the palette page, the token sheet and the sheet itself can never disagree
const job = (name) => RULES.colours.find((c) => c.name === name && c.of == null).job;
const stepsToHex = (m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, S(v)]));

export default {
  id: 'foundry', name: 'Foundry', dir: new URL('.', import.meta.url),
  // darkGround is the app's own dark neutral (Ledger), never pure black
  ground: C.paper, darkGround: C.ledger, inkDark: S('Paper 900'), inkLight: C.paper, accent: null,
  marker: C.marker, markerSection: 'colour',
  panels: { light: S('Paper 50'), dark: S('Ledger 800') },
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
  weightNames: [[400, 'Regular'], [500, 'Medium'], [600, 'Strong']],
  weightUse: ['Running text, captions and rows', 'Headings, labels, pill text and the one big figure', 'Toasts and card headlines'],
  chars: ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789', '.,;:!?\'"()$%&@/+=*#'],
  uiType: [
    { name: 'Display', size: 48, line: 48, weight: 500, f: 'd', ls: -0.02, sample: 'Every quarter, sorted.', use: 'Page titles and the one big figure' },
    { name: 'Title', size: 28, line: 32, weight: 500, f: 'd', ls: -0.015, sample: 'July to September', use: 'Screen and card headings' },
    { name: 'Lead', size: 24, line: 32, weight: 400, sample: 'Your BAS is due on 28 October.', use: 'Introductions, two lines at most' },
    { name: 'Body', size: 16, line: 24, weight: 400, sample: 'Quarterday sets aside tax from every invoice you send.', use: 'Running text and controls' },
    { name: 'Strong', size: 16, line: 24, weight: 600, sample: 'Lodge by 28 October', use: 'Toast text and card state headlines' },
    { name: 'Label', size: 12, line: 16, weight: 500, sample: 'This quarter', use: 'Captions, heads and feet' },
    { name: 'Mono', size: 12, line: 16, weight: 400, f: 'm', sample: '#F5F5F2   --surface   28 Oct', use: RULES.say.mono },
  ],
  // key names the role a colour plays; pages ask tk(theme) for a role, never for a name or a hex
  colours: [
    { key: 'ink', name: 'Ledger', hex: C.ledger, role: job('Ledger'), share: 25 },
    { key: 'ground', name: 'Paper', hex: C.paper, role: job('Paper'), share: 55 },
    { key: 'highlight', name: 'Marigold', hex: C.marigold, role: job('Marigold'), share: 8 },
    { key: 'positive', name: 'Fern', hex: C.fern, role: job('Fern'), share: 8 },
    { key: 'warning', name: 'Clay', hex: C.clay, role: job('Clay'), share: 4 },
    // the sixth colour: the highlight. Under 1% of any page, so its share is half a point; its token is --marker
    { key: 'marker', name: 'Lime', hex: C.marker, role: job('Lime'), share: 0.5, token: 'marker' },
  ],
  roles: { light: stepsToHex(RULES.roles.light), dark: stepsToHex(RULES.roles.dark) },
  rules: RULES,
  markGrid: { n: 4, note: 'The filled quarter is the sorted one.' },
  brand: {
    name: 'Quarterday', line: 'Every quarter, already sorted.', lineHtml: `Every quarter,<br>already <span data-role="highlight" style="background:${C.marker};padding:0 8px;margin:0 -8px">sorted.</span>`, markWord: 'sorted.',
    description: 'Quarterday sets aside tax from every invoice and tells you what to lodge each quarter.', descriptionMark: 'tax',
    audience: 'Sole traders in Australia who invoice for their work and lodge a BAS every quarter.',
    where: 'The website, the app and the printed quarter statement.', since: 'The first quarter of 2024.',
    contentsLead: 'How Quarterday looks: a quarter mark, six colours, Geist, and the app parts that hold them together.',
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
    spaceRule: 'Keep the gap marked x clear on every side. It is one quarter of the symbol\'s height, and nothing else sits inside it.',
    spaceSymbol: 'On its own, the symbol needs the same gap, a quarter of its height, all the way round.',
    misuseNote: 'Section openers fill as many Lime quarters as the section number. Nothing else in the book does.',
    misuse: [
      { cap: 'Do not fill a second quarter. One is sorted, three are not.', kind: 'two' },
      { cap: 'Do not move the filled quarter. It sits top right.', kind: 'moved' },
      { cap: 'Do not stretch it. The circle stays a circle.', kind: 'stretch' },
      { cap: RULES.say.markTint, kind: 'tint' },
      { cap: 'Do not set it on a ground that swallows it.', kind: 'hide' },
      { cap: 'Do not set the name in a serif.', kind: 'serif' },
    ],
    harmony: 'Two neutrals, three hues and one highlight. Each colour has one job.',
    tintNote: 'A step with a token under it is the one the app uses. The other steps are for charts and hover states.',
    proportionNote: 'The same screen with each colour at its share of the area. Paper carries the page; Marigold, Fern and Clay stay small, and Lime is a sliver.',
    faceSample: 'Tax set aside, BAS ready to lodge.',
    typeUse: { heading: 'July to September', standfirst: 'Your set-aside is ready, and your BAS is due on 28 October.', body: 'Quarterday sets aside tax from every invoice you send. When the quarter closes, it tells you what to lodge and by when. Nothing is added that you did not earn.', caption: 'Every digit takes the same width, so dollars stack in a column.' },
    imagery: { figure: '$4,180', type: 'One figure from the quarter, cropped by the frame.', colour: 'The six fields at the share we use them. Mostly Paper.', ui: 'The screen, drawn in code. Never a stock photo of an app.' },
    deviceNote: { what: 'The app\'s own parts: pill buttons, hairline rows, the toast and the highlight. Nothing else is drawn.', where: 'On covers, in screens and on every page that needs an action or a list.', dos: ['Pills for actions, hairlines for lists.', 'At most one highlight per page.', 'Make the result the biggest colour.'] },
    rules: ['At most one highlight in the content.', 'Pills for actions, hairlines for structure, no shadow except the one floating panel.', 'The result is the largest coloured thing on the page.'],
    photos: {
      digital: 'Put the real This quarter screen in the phone. Never a stock phone.',
      print: 'Photo slot, 3:4 crop. The A6 statement on a worn kitchen table, a pen beside it.',
    },
    settings: { hero: 'Lodge BAS', store: 'Get', statement: 'The quarter statement, A6, to scale.' },
    contactTitle: 'A new screen or a new word? Ask before you ship.',
    contactName: 'Priya Nair', contactRole: 'Head of brand', email: 'hello@quarterday.example', phone: '0491 570 156', site: 'quarterday.example',
    version: 'Version 1.0, December 2026',
  },
  // The book's own order: front matter, then four quarters of the mark and a Reference.
  pagelist: {
    PRO: ['cover', 'contents', 'who',
      'open-logo', 'mark', 'versions', 'space', 'misuse',
      'open-tokens', 'palette', 'system', 'pairs', 'tints', 'faces', 'scale', 'weights', 'grid',
      'open-parts', 'device', 'type-use', 'states', 'money', 'voice', 'words',
      'open-use', 'digital', 'print', 'social', 'imagery', 'assets',
      'summary', 'contact'],
    FREE: ['cover', 'palette', 'system', 'tints', 'faces', 'scale', 'assets'],
    SECTIONS: [
      { n: 1, name: 'Mark', key: 'logo', ids: ['open-logo', 'mark', 'versions', 'space', 'misuse'] },
      { n: 2, name: 'Tokens', key: 'tokens', ids: ['open-tokens', 'palette', 'system', 'pairs', 'tints', 'faces', 'scale', 'weights', 'grid'] },
      { n: 3, name: 'Components and words', key: 'parts', ids: ['open-parts', 'device', 'type-use', 'states', 'money', 'voice', 'words'] },
      { n: 4, name: 'Surfaces', key: 'use', ids: ['open-use', 'digital', 'print', 'social', 'imagery', 'assets'] },
      { n: 5, name: 'Reference', key: 'reference', ids: ['summary', 'contact'] },
    ],
    TITLES: {
      cover: 'Cover', contents: 'Index', who: 'Read me first',
      mark: 'The quarter mark', versions: 'Lockups on each ground', space: 'Clear space and sizes', misuse: 'Six ways to break it',
      palette: 'Six colours', system: 'Colour tokens, light and dark', pairs: 'Status colours', tints: 'Scales, 50 to 900', faces: 'Geist and Geist Mono',
      scale: 'Type tokens', weights: 'Figures that line up', grid: 'Space, radius and grid',
      device: 'Components at 1:1', 'type-use': 'The invoice list, annotated', states: 'The quarter in five states', money: 'Money, dates and quarters', voice: 'How the app talks', words: 'Word list',
      digital: 'The app', print: 'The quarter statement', social: 'Store listing and posts', imagery: 'Pictures: figures, fields, screens', assets: 'Assets and exports',
      summary: 'Token sheet', contact: 'Ask before you ship',
    },
  },
  hooks: {
    mark, wheel,
    // BL1a: with a brand applied, the sample app's words and clients pass through swapSample (tokens.js); the unbranded book is untouched
    ...Object.fromEntries(Object.entries({ device, digital, phone, print, social, imagery }).map(([k, fn]) => [k, (P, ...a) => { setBrandColours(P.theme); return swapSample(fn(P, ...a), P.theme); }])),
    divider: (theme, ...a) => { setBrandColours(theme); return swapSample(divider(theme, ...a), theme); },
    pages: Object.fromEntries(Object.entries({
      ...appPages, ...BOLD,
      cover(theme, size, ctx) { return coverPage(theme, size, ctx); },
    }).map(([k, fn]) => [k, (theme, ...a) => { setBrandColours(theme); return swapSample(fn(theme, ...a), theme); }])),
  },
  // BL1a: what a customer's book calls the pages that are about the sample app, and the mark notes that speak of Quarterday's own mark.
  // The brand's own copy (b.copy) still wins: these only fill what the project leaves empty.
  // BL1a2: the colours, grounds, buttons, scales and palette title come from the customer's palette (pal), never from Quarterday's six.
  fromBrand({ brand: b, theme: t, pal }) {
    // a page whose words the project has not given is left out: voice, words and contact, and who when there is no line and no about
    const k = said(b), omit = [...(k.voice ? [] : ['voice']), ...(k.words ? [] : ['words']), ...(k.contact ? [] : ['contact']), ...(k.line || k.about ? [] : ['who'])];
    const R = t.roles, ink = pal.ink.hex, ground = pal.ground.hex, acc = pal.accent.hex, hl = pal.lead.hex;
    // A palette with no dark colour (pale, soft) shows its own colour on the opener grounds: its most chromatic colour, with the ink on it. A dark palette keeps the app's dark neutral.
    const paleBook = pal.all.every((c) => c === pal.ink || c.o.l >= 0.8), dark = paleBook ? pal.all.filter((c) => c !== pal.ink && c !== pal.ground).sort((a, b) => b.o.c - a.o.c)[0].hex : R.dark.surface;
    const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'], n = pal.all.length;
    const roles = { light: actionOf(R.light, acc, pal), dark: actionOf(R.dark, acc, pal) }, T = { ...t, ground, roles };
    return {
      ground, darkGround: dark, inkDark: R.light.text, inkLight: ground, marker: hl, markerInk: onFill({ pal }, hl),
      panels: { light: R.light.raised, dark },
      button: { fill: ink, label: ground },
      versionGrounds: { light: { bg: '#FFFFFF', fg: ink }, dark: { bg: dark, fg: paleBook ? ink : ground }, brand: { bg: acc, fg: onFill({ pal }, acc) } },
      misuse: { wrong: offPalette(pal, 150), wrong2: offPalette(pal, 220) },
      rules: brandRules({ ...RULES, say: { ...RULES.say, markTint: 'Do not tint it with a colour outside the palette.' } }, T, pal),
      // a customer's book drops the four invoice pages (type-use, states, money, print): 28 pages, and its back half is drawn from bold.js
      pagelist: ((pl) => (k.voice || k.words ? pl : { ...pl, SECTIONS: pl.SECTIONS.map((s) => (s.key === 'parts' ? { ...s, name: 'Components' } : s)) }))(trimList((() => {
        const keep = (l) => l.filter((x) => !CUSTOMER_DROP.includes(x));
        return { ...t.pagelist, PRO: keep(t.pagelist.PRO), FREE: keep(t.pagelist.FREE), SECTIONS: t.pagelist.SECTIONS.map((s) => ({ ...s, ids: keep(s.ids) })),
          TITLES: { ...t.pagelist.TITLES, palette: `${NUM[n]} colours`, faces: faceNames(t).title, mark: 'The mark', misuse: 'Ways to break it', pairs: 'Status colours', tints: 'Scales, light to dark', voice: 'How we sound', words: 'Write this, not this', device: 'Components', social: 'Posts and banners', imagery: 'Graphics' } };
      })(), omit)),
      // every row of the type scale shows something in its own style: the name, then letters and figures (none of Quarterday's sentences)
      uiType: t.uiType.map((u, i) => ({ ...u, sample: [b.name, b.name, 'Aa Bb Cc Dd Ee Ff Gg', 'abcdefghijklmnopqrstuvwxyz', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'Aa Bb Cc', u.sample][i] })),
      hooks: { pages: { ...t.hooks.pages, ...Object.fromEntries(Object.entries(CUSTOMER_PAGES).map(([k, fn]) => [k, (theme, ...a) => { setBrandColours(theme); return fn(theme, ...a); }])) } },
      markGrid: { ...t.markGrid, note: 'The mark sits on a square grid.' },
      // the button token is the colour the palette page gives to buttons, wherever it can be told from the page
      roles,
      // pages that set the line big set the name when the project has no line; lineSaid tells the who and digital pages there was none
      brand: { ...t.brand, misuse: CUSTOMER_MISUSE, misuseNote: 'The symbol and the name keep their shape, their colour and their space.', ...(k.line ? {} : { line: t.brand.name, lineHtml: esc(t.brand.name), lineSaid: false }) },
    };
  },
  // rings are retired (rules.rings is solid): the shared .ring gradient is switched off; a pill keeps its hairline, a panel its border
  css: () => '.ring::before{content:none;background:none}',
};

import { kit, frame } from '../../08_v2_book/lib/blocks.js';
function coverPage(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, B = theme.brand, K = tk(theme);
  let s = logo(P, 'lockup', { x: g.col(0), y: 20, h: 32, fg: K.ink }); // centre y 36, where the running head holds it
  // the quarter mark, large and cropped by the right edge; the filled quarter stays in view
  const mh = g.a4 ? 400 : 440, vis = Math.round(mh * 0.8), my = g.a4 ? 152 : 144;
  if (theme.source) {   // a customer's mark stands whole, as large as the page holds, and never runs off it
    const mw = g.a4 ? 600 : 660, H = g.a4 ? 460 : 520, none = !theme.logo?.svg && !theme.logo?.image, m = none ? { w: H, html: theme.hooks.mark(H, K.ink, K.ink, 'cv') } : wholeMark(theme, mw, H, K.ink, theme.ground, 'cv');
    s += rect(P, { id: 'mark', x: g.right - mw, y: 100, w: mw, h: H, st: 'display:flex;align-items:center;justify-content:flex-end;line-height:0;', html: `<div class="lg" style="line-height:0">${m.html}</div>` });
  } else s += rect(P, { id: 'mark', x: g.w - vis, y: my, w: vis, h: mh, st: 'overflow:hidden', html: `<div class="a lg" style="left:0;top:0">${theme.source ? theme.hooks.mark(mh, K.ink, K.ink, 'cv') : mark(mh, K.ink, K.ink, 'cv')}</div>` });
  s += t(P, { id: 'visual-guidelines', f: 'd', x: g.col(0), base: g.a4 ? 1000 : 600, size: g.display(96), line: g.display(96) + 8, lines: 2, w: g.inner, html: `Visual<br><span data-role="highlight" style="background:${K.marker};${theme.source ? `color:${K.markerInk};` : ''}padding:0 ${g.a4 ? 8 : 16}px">guidelines</span>` });
  s += t(P, { id: 'version', f: 'm', x: g.col(0), base: g.a4 ? 1100 : 700, size: 12, c: 'quiet', h: B.version });
  s += credit(P, ctx, g.right);
  return frame(P, s, { head: false, foot: false });
}
