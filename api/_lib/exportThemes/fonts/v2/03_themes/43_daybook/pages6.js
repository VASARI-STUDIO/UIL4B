// Daybook, batch P4 (Pro pages): cups, signs, receipt, window. The shop, drawn as the real objects: a cup and sleeve in elevation, four counter signs at one scale,
// an 80 mm thermal receipt at true width (302 px at 96 dpi), the shopfront window in elevation. Each page branches on theme.source: a customer's book prints its own name,
// colours and mark with neutral slots in place of Cold Prove's sample (BUILD_SPEC section 8). Four type sizes a page at most (48, 24, 16, 13).
// Mono only on a literal value (a time, a size, a ratio); every word beside it is Instrument Sans. Layout families: cups are a staggered elevation, signs a counter elevation,
// receipt a single tall object with callouts, window a large elevation with a detail. The tag stays the folio (the pages draw no second one).
import { t, frame, page, C, rect, esc, num, lab, ratio } from './tokens.js';
import { cpMark } from './pages3.js';
import { faceFor, fitName, wrap } from '../../08_v2_book/lib/brand/fit.js';

const NBSP = ' ';
const TITLES = { cups: 'Cups and sleeves', signs: 'Four signs for the counter', receipt: `The receipt, 80${NBSP}mm wide`, window: 'Hours on the glass' };
const NEUTRAL = { cups: 'Cups and sleeves', signs: 'Signs', receipt: 'The receipt', window: 'The window' };
const title = (th, id) => (th.source ? NEUTRAL[id] : TITLES[id]);
const head = (P, th, id, w) => t(P, { f: 'd', x: P.g.margin, y: 56, w, size: 48, line: 52, c: C.rye, st: 'text-wrap:balance;', h: title(th, id) });
const svgBox = (P, x, y, w, h, inner) => rect(P, { x, y, w, h, html: `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block;overflow:visible">${inner}</svg>` });
const rule = (P, x, y, w, c = C.rye) => rect(P, { x, y, w, h: 1, bg: c, cls: 'hl' });
// role false for a reversed (Flour) mark: the rules check reads data-role="mark" as the Rye mark
const drawMark = (th, h, fg, id, role = true) => (th.source ? `<div data-nocheck>${th.hooks.mark(h, fg, fg, id).replace('<svg ', role ? '<svg data-role="mark" ' : '<svg ')}</div>` : cpMark(h, fg, role));
const markW = (th, h) => (th.source ? h : h * 3);
const R = Math.round;
const nm = (P, v) => num(P , v.replace(/ /g, NBSP));   // a value never breaks between its number and its unit
// a ruled note: a hairline, a Strong key, then a sentence in Body
const note = (P, x, y, w, key, html) => rule(P, x, y, w) + t(P, { x, y: y + 12, size: 16, line: 24, wt: 600, c: C.rye, h: key }) + t(P, { x, y: y + 36, w, size: 16, line: 24, c: C.rye, st: 'text-wrap:pretty;', html });

// ================================================================== cups
// Three cups in elevation, staggered down the page, each on its own ledge. Flour paper with a Rye mark; the sleeve is a band of Crust with Flour text. A drawn object: lid, rim, tapered body.
const CUPS = [
  { oz: 8, D: 80, d: 56, h: 95, name: 'Flat white', sleeve: false },
  { oz: 12, D: 90, d: 60, h: 112, name: 'Hot chocolate', sleeve: true },
  { oz: 16, D: 90, d: 60, h: 138, name: 'Filter', sleeve: true },
];
const SIZES = ['Small', 'Medium', 'Large'];
export const cups = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, k = 2.2, lidH = 14 * k;
  let s = head(P, th, 'cups', a4 ? g.inner : 1184);
  const bases = a4 ? [430, 530, 630] : [410, 490, 570];
  const ws = CUPS.map((c) => R((c.D + 6) * k) + 2), gap = a4 ? Math.floor((g.inner - ws.reduce((a, b) => a + b, 0)) / 2) : 60;
  let x = a4 ? m : m + 12;
  CUPS.forEach((c, i) => {
    const D = c.D * k, dd = c.d * k, h = c.h * k, W = ws[i], Ht = R(h + lidH) + 2, cx = W / 2, y = bases[i] - Ht + 1;
    const wAt = (tt) => D + (dd - D) * tt;
    let svg = `<rect x="${cx - (D - 10 * k) / 2}" y=".5" width="${D - 10 * k}" height="${8 * k}" fill="${C.flour}" stroke="${C.rye}"/><rect x=".5" y="${8 * k}" width="${W - 1}" height="${5 * k}" fill="${C.flour}" stroke="${C.rye}"/>`;
    svg += `<path d="M${cx - D / 2} ${13 * k}H${cx + D / 2}L${cx + dd / 2} ${lidH + h}H${cx - dd / 2}Z" fill="${C.flour}" stroke="${C.rye}"/>`;
    const t1 = 0.3, t2 = 0.76, y1 = lidH + h * t1, y2 = lidH + h * t2;
    if (c.sleeve) svg += `<path d="M${cx - wAt(t1) / 2} ${y1}H${cx + wAt(t1) / 2}L${cx + wAt(t2) / 2} ${y2}H${cx - wAt(t2) / 2}Z" fill="${C.crust}" stroke="${C.rye}"/>`;
    s += svgBox(P, x, y, W, Ht, svg);
    if (c.sleeve) {
      const mh = 22, mw = markW(th, mh), midY = y + (y1 + y2) / 2;
      s += rect(P, { x: R(x + cx - mw / 2), y: R(midY - 31), w: mw, h: mh, html: drawMark(th, mh, C.flour, `cup${i}`, false) });
      s += t(P, { x: R(x + cx - 60), y: R(midY - 3), w: 120, ta: 'center', size: 13, line: 17, wt: 600, c: C.flour, st: 'text-wrap:balance;', html: br ? esc(th.brand.line || '') : 'Proved cold,<br>gone by two.' });   // two lines, 120 wide: clear of the cup wall
    } else {
      const mh = 30, mw = markW(th, mh);
      s += rect(P, { x: R(x + cx - mw / 2), y: R(y + lidH + h * 0.42), w: mw, h: mh, html: drawMark(th, mh, C.rye, `cup${i}`) });
    }
    // the ledge it stands on, then its name and size
    const lx0 = Math.max(m, x - 20), lx1 = Math.min(g.right, x + W + 20);   // the ledge stays inside the margins
    s += rect(P, { x: lx0, y: bases[i] + 1, w: lx1 - lx0, h: 2, bg: C.rye, cls: 'hl' });
    s += t(P, { x, y: bases[i] + 14, w: Math.max(W, 150), size: 16, line: 24, wt: 600, c: C.rye, h: br ? `${SIZES[i]} cup` : c.name });
    s += lab(P, { x, y: bases[i] + 38, c: C.rye6, wt: 400, html: nm(P, `${c.oz} oz`) });
    x += W + gap;
  });
  // what the cup is made of
  const rx = a4 ? m : 880, rw = a4 ? g.inner : g.right - 880, cols = a4 ? 2 : 1, cw = a4 ? Math.floor((rw - 24) / 2) : rw, ry = a4 ? 770 : 170, rh = a4 ? 104 : 104;
  const flourOnCrust = ratio(C.flour, C.crust);
  const rows = [
    ['Cup', br ? 'Paper in the light brand colour, with the mark in the dark one. One ink.' : 'Flour paper, the mark in Rye. One ink, no Jam.'],
    ['Sleeve', br ? `A band of the accent colour with light text, measured at ${nm(P, flourOnCrust)}.` : `A Crust band with Flour text, at ${nm(P, flourOnCrust)}.`],
    ['Lid', 'Plain, in the cup colour. Nothing printed on it.'],
    ['Sizes', 'The smallest cup goes without a sleeve. The two larger ones have one.'],
  ];
  rows.forEach(([key, val], i) => {
    const cx2 = rx + (i % cols) * (cw + 24), yy = ry + Math.floor(i / cols) * rh;
    s += note(P, cx2, yy, cw, key, key === 'Sleeve' ? val : esc(val));
  });
  return frame(P, s);
});

// ================================================================== signs
// A counter in elevation with four standing signs at one scale (1 px to 1 mm): Order here (A4), Pick up (A5 across), Sold out (A5 up), Cash and card (A6 across).
// Rye ground for the two signs people act on, Flour for the two that change. Wide: one counter. A4: two, one above the other.
const SIGNS = [
  { name: 'Order here', w: 210, h: 297, dark: true, ts: 24, size: 'A4', body: 'Say what you would like, then pay at the till.' },
  { name: 'Pick up', w: 210, h: 148, dark: false, ts: 24, size: 'A5', body: 'Your name is called when it is ready.' },
  { name: 'Sold out', w: 148, h: 210, dark: false, ts: 24, size: 'A5', body: 'Back tomorrow at 07:00.', neutral: 'Back tomorrow.' },
  { name: 'Cash and card', w: 148, h: 105, dark: true, ts: 16, size: 'A6', body: 'Card or cash.' },
];
export const signs = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin;
  let s = head(P, th, 'signs', a4 ? g.inner : 1184);
  const counter = (yBase, x0, w0) => rect(P, { x: x0, y: yBase, w: w0, h: 12, bg: C.rye }) + rect(P, { x: x0, y: yBase + 12, w: w0, h: 74, bg: C.crumb, bd: C.rye });
  // a sign on its stand, bottom edge on the counter at yBase
  const sign = (sg0, x, yBase, K = 1) => {
    const sg = { ...sg0, w: R(sg0.w * K), h: R(sg0.h * K) }, y = yBase - 8 - sg.h, fg = sg.dark ? C.flour : C.rye, bd = C.rye;
    let o = rect(P, { x, y, w: sg.w, h: sg.h, bg: sg.dark ? C.rye : C.flour, bd });
    o += rect(P, { x: R(x + sg.w / 2 - 30), y: yBase - 8, w: 60, h: 8, bg: C.rye });
    const pad = sg.ts === 24 ? 16 : 12, tw = sg.w - 2 * pad, body = br && sg.neutral ? sg.neutral : sg.body;
    o += t(P, { f: 'd', x: x + pad, y: y + (sg.ts === 24 ? 20 : 14), w: tw, size: sg.ts, line: sg.ts === 24 ? 28 : 20, c: fg, h: sg.name });
    const bl = Math.ceil((body.length * 8.2) / tw), by = y + sg.h - 16 - bl * 24;
    o += t(P, { x: x + pad, y: by, w: tw, size: 16, line: 24, c: fg, st: 'text-wrap:pretty;', h: body });
    return o;
  };
  // the label on the counter's front: the sign's name, then its paper size
  const label = (sg, x, yBase) => t(P, { x, y: yBase + 24, w: 220, size: 16, line: 24, wt: 600, c: C.rye, h: sg.name }) + lab(P, { x, y: yBase + 50, c: C.rye, wt: 400, h: `${sg.size},` }) + lab(P, { x: x + 28, y: yBase + 50, c: C.rye, wt: 400, html: nm(P, `${sg.w} x ${sg.h} mm`) });   // FX2c: the paper name and the size are two runs, so the mono run holds only the size and the gap after the comma is set, not a sans space
  if (!a4) {
    const yBase = 512, K = 1.15, gp = Math.floor((1184 - 120 - R(716 * K)) / 3);
    s += counter(yBase, m, g.inner);
    let x = m + 60;
    SIGNS.forEach((sg) => { s += sign(sg, x, yBase, K) + label(sg, x, yBase); x += R(sg.w * K) + gp; });
    s += note(P, m + 60 + R(654 * K / 1.15) + 3 * gp, 180, 1232 - (m + 60 + R(654 * K / 1.15) + 3 * gp), br ? 'Dark or light' : 'Rye or Flour', br ? 'Dark signs stay up. Light signs are swapped through the day.' : 'Rye signs stay up. Flour signs are swapped through the day.');
  } else {
    const hx = (i, c) => m + Math.floor((g.inner / 2 - SIGNS[i].w) / 2) + c * (g.inner / 2);
    [[0, 1, 513], [2, 3, 868]].forEach(([a, b, yB]) => {
      s += counter(yB, m, g.inner);
      [a, b].forEach((i, c) => { s += sign(SIGNS[i], R(hx(i, c)), yB) + label(SIGNS[i], R(hx(i, c)), yB); });
    });
    s += t(P, { x: m, y: 982, w: 520, size: 16, line: 24, c: C.rye, st: 'text-wrap:pretty;', h: br ? 'Dark signs stay up. Light signs are swapped through the day.' : 'Rye signs stay up. Flour signs are swapped through the day.' });
  }
  return frame(P, s);
});

// ================================================================== receipt
// One 80 mm roll at true width, 302 px. Thermal paper prints one ink, so it is all Rye on Flour. Three callouts name the three parts; the right column (A4: below) the paper.
const ITEMS = [['Country sourdough', '$9.40'], ['Cardamom bun', '$5.80'], ['Flat white', '$4.80']];
const ITEMS_A4 = [...ITEMS, ['Cortado', '$4.60'], ['Long black', '$4.40']];   // A4 has the height for two more rows; the total is whole dollars, no cents over $12
// FX2c: a customer's receipt carries real words, not slots: generic receipt lines whose prices follow the sheet's money rule (cents under $10, none from $12; 24 + 6.50 + 9.50 = 40),
// the brand's own website under its name, and its own door or window line at the foot (a support line whose use names a place), so no sample bakery word and no "Item one" prints.
// A customer's book invents no goods or prices: neutral slots, as on the menu board.
const ITEMS_NEUTRAL = [['Item name', '$0.00'], ['Item name', '$0.00'], ['Item name', '$0.00']];
const footLine = (th) => { const sp = (th.brand && th.brand.supports) || [], at = sp.find((x) => /door|window|desk|reception|counter|panel|bag|shop|store/i.test(x.use || '')) || sp[1] || sp[0]; return at ? at.t : th.brand.name; };
export const receipt = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, RW = 302, pad = 24, iw = RW - 2 * pad, rx = m, y0 = a4 ? 200 : 140;
  let s = head(P, th, 'receipt', a4 ? g.inner : 1184), b = '', y = y0 + 24;
  const rl = (yy) => rect(P, { x: rx + pad, y: yy, w: iw, h: 1, bg: C.rye, cls: 'hl' });
  const mh = 24, mw = markW(th, mh);
  b += rect(P, { x: R(rx + (RW - mw) / 2), y, w: mw, h: mh, html: drawMark(th, mh, C.rye, 'rc') }); y += mh + 12;
  // A branded name is measured in the book's own face: it wraps at 16 (two lines at most), then steps to 13 and the place line drops below its last line.
  const nmFace = br ? faceFor(th, 'body', 600) : null, nm16 = br ? wrap(th.brand.name, nmFace, 16, iw) : [0];
  const nmFit = nm16.length <= 2 ? { size: 16, lines: nm16 } : fitName(th.brand.name, nmFace, iw, [13], { maxLines: 3 }), nmLine = nmFit.size === 16 ? 24 : 17;
  b += t(P, { x: rx + pad, y, w: iw, ta: 'center', size: nmFit.size, line: nmLine, wt: 600, c: C.rye, h: th.brand.name }); y += nmFit.lines.length * nmLine;
  b += t(P, { x: rx + pad, y, w: iw, ta: 'center', size: 13, line: 17, c: C.rye6, h: br ? (th.brand.site || th.brand.name) : 'North Hobart' }); y += 17 + 16;
  const topY = y; b += rl(y); y += 12;
  b += t(P, { x: rx + pad, y, size: 13, line: 17, c: C.rye, html: `${br ? 'Receipt' : 'Order'} ${nm(P, '0114')}` }) + t(P, { right: rx + RW - pad, y, size: 13, line: 17, c: C.rye, html: nm(P, br ? '09:15' : '07:42') });
  y += 17 + 12; b += rl(y); y += 4;
  const itemsY = y;
  (br ? ITEMS_NEUTRAL : a4 ? ITEMS_A4 : ITEMS).forEach(([nm, pr]) => {
    b += t(P, { x: rx + pad, y: y + 10, w: 170, size: 16, line: 24, c: C.rye, h: nm });
    b += t(P, { x: rx + pad + iw - 90, y: y + 4, w: 90, ta: 'right', size: 24, line: 32, wt: 600, c: C.rye, st: 'font-variant-numeric:tabular-nums;', h: pr });
    y += 40;
  });
  y += 4; b += rl(y); y += 8;
  b += t(P, { x: rx + pad, y: y + 8, size: 16, line: 24, wt: 600, c: C.rye, h: 'Total' }) + t(P, { x: rx + pad + iw - 90, y, w: 90, ta: 'right', size: 24, line: 32, wt: 600, c: C.rye, st: 'font-variant-numeric:tabular-nums;', h: br ? '$0.00' : a4 ? '$29' : '$20' });
  y += 36; b += t(P, { x: rx + pad, y, size: 13, line: 17, c: C.rye6, h: br ? 'Paid' : 'Paid by card' });
  y += 17 + 14; b += rl(y); y += 16;
  const footY = y;
  b += t(P, { x: rx + pad, y, w: iw, ta: 'center', size: 16, line: 24, c: C.rye, st: 'text-wrap:balance;', html: br ? esc(footLine(th)) : `Sold out by ${nm(P, '14:00')}. Back at ${nm(P, '07:00')}.` });
  y += 48 + 24;
  s += rect(P, { x: rx, y: y0, w: RW, h: y - y0, bg: C.flour, bd: C.rye }) + b;
  // three callouts, each led from its part of the receipt
  const cxp = a4 ? 390 : 440, cw2 = a4 ? 754 - cxp - 40 : 400;
  const calls = [
    [topY - 52, 'Header', br ? 'The mark, then the name and website. One ink, so the mark never takes the highlight colour.' : 'The mark, then the name and suburb. One ink, so the mark never takes Jam.'],
    [itemsY + 20, 'Items', 'Names at 16, prices at 24 on the right edge, so the column lines up.'],
    [footY - 4, 'Foot line', br ? 'A line in the brand’s own words, set centred.' : 'When to come back, in the shop’s own words.'],
  ];
  calls.forEach(([ay, key, val], i) => {
    s += rect(P, { x: rx + RW + 4, y: ay + 11, w: cxp - rx - RW - 4, h: 1, bg: C.rye, cls: 'hl' });
    s += rect(P, { x: cxp, y: ay, w: 24, h: 24, bg: C.rye }) + lab(P, { x: cxp, y: ay + 3.5, w: 24, ta: 'center', c: C.flour, h: String(i + 1) });
    s += t(P, { x: cxp + 40, y: ay, size: 16, line: 24, wt: 600, c: C.rye, h: key }) + t(P, { x: cxp + 40, y: ay + 24, w: cw2, size: 16, line: 24, c: C.rye, st: 'text-wrap:pretty;', h: val });
  });
  // the paper
  const px = a4 ? m : 920, pw = a4 ? g.inner : g.right - 920, py = a4 ? 830 : 150, cols = a4 ? 3 : 1, cw3 = a4 ? Math.floor((pw - 2 * 24) / 3) : pw, ph = a4 ? 0 : br ? 112 : 96;   // a branded book: every note sets two lines, on a 112 px row, so the rules fall evenly
  const spec = [
    ['Paper', `${nm(P, '80 mm')} thermal roll, drawn ${nm(P, '302 px')} wide${br && !a4 ? '. Print it at 100 percent.' : '.'}`],
    ['Ink', br ? 'One colour only. Thermal paper prints a single ink.' : 'Rye only. Thermal paper prints a single ink.'],
    ['Mark', `Prints ${nm(P, '19 mm')} wide, over the ${nm(P, '16 mm')} minimum.`],
  ];
  spec.forEach(([key, html], i) => { s += note(P, px + (i % cols) * (cw3 + 24), py + Math.floor(i / cols) * ph, cw3, key, html); });
  return frame(P, s);
});

// ================================================================== window
// The shopfront in elevation: a fascia, dark glass in timber frames, a door. Flour vinyl on the glass: the mark above, the hours in the eye band between two heights.
// Drawn at u times a 840 x 440 box; the band is 1000 to 1500 mm at this scale. Wide: notes to the right. A4: the vinyl enlarged below.
export const windowPage = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, u = a4 ? 0.74 : 1, W = R(840 * u), H = R(440 * u), x0 = m, y0 = a4 ? 210 : 150, gnd = y0 + H;
  const q = (v) => R(v * u);
  let s = head(P, th, 'window', a4 ? g.inner : 1184);
  // fascia, window frame and glass, stallboard, door
  s += rect(P, { x: x0, y: y0, w: W, h: q(48), bg: C.rye });
  s += t(P, { f: 'd', x: x0 + q(16), y: y0 + q(24) - 16, size: 24, line: 32, c: C.flour, h: th.brand.name });
  s += rect(P, { x: x0, y: y0 + q(48), w: W - q(208), h: H - q(48), bg: C.crust }) + rect(P, { x: x0 + q(8), y: y0 + q(56), w: q(616), h: q(288), bg: C.rye });
  s += rect(P, { x: x0 + W - q(208), y: y0 + q(48), w: q(208), h: H - q(48), bg: C.crust }) + rect(P, { x: x0 + W - q(200), y: y0 + q(56), w: q(192), h: q(356), bg: C.rye });
  s += rect(P, { x: x0 + W - q(190), y: y0 + q(210), w: 6, h: q(90), bg: C.flour });
  s += rect(P, { x: x0 - 24, y: gnd, w: W + 48, h: 2, bg: C.rye, cls: 'hl' });
  // vinyl: the mark above, the hours in the eye band (1000 to 1500 mm = 157 to 236 px at this scale)
  const gcx = x0 + q(8) + q(308), mh = q(40), by = gnd - q(236), bh = q(79), cw = q(150);
  s += rect(P, { x: R(gcx - markW(th, mh) / 2), y: y0 + q(100), w: markW(th, mh), h: mh, html: drawMark(th, mh, C.flour, 'win', false) });
  const cell = (cx, lb, v) => t(P, { x: cx, y: by + 10, w: cw, ta: 'center', size: 13, line: 17, wt: 600, c: C.flour, h: lb }) + t(P, { x: cx, y: by + 30, w: cw, ta: 'center', size: 16, line: 24, c: C.flour, html: br ? 'Time' : nm(P, v) });
  s += cell(gcx - cw, br ? 'Open' : 'Open', '07:00') + cell(gcx, br ? 'Closed' : 'Sold out', '14:00') + rect(P, { x: R(gcx), y: by + 8, w: 1, h: bh - 16, bg: C.flour, cls: 'hl' });
  // the eye band, dimensioned at the right of the frame
  const dx = x0 + W + 16;
  s += rect(P, { x: dx, y: by, w: 1, h: bh, bg: C.rye, cls: 'hl' }) + rect(P, { x: dx - 5, y: by, w: 11, h: 1, bg: C.rye, cls: 'hl' }) + rect(P, { x: dx - 5, y: by + bh, w: 11, h: 1, bg: C.rye, cls: 'hl' });
  s += lab(P, { x: dx + 12, y: by - 8, c: C.rye, wt: 400, html: nm(P, '1500 mm') }) + lab(P, { x: dx + 12, y: by + bh - 8, c: C.rye, wt: 400, html: nm(P, '1000 mm') });
  s += lab(P, { x: x0, y: gnd + 14, c: C.rye6, wt: 400, h: 'Looking at the shopfront from the street. Dark glass, light vinyl.' });
  const notes = [
    ['Height', 'Keep the hours inside the two marks, at eye height and clear of the door handle.'],
    ['Vinyl', 'Cut vinyl in the light colour, applied to the inside of the glass. The glass stays dark behind it.'],
    ['Hours', 'The hours are the menu board’s and the listing’s. Change one, change all three.'],
  ];
  if (!a4) {
    notes.forEach(([k2, v], i) => { s += note(P, 1010, 150 + i * 160, 222, k2, esc(v)); });
  } else {
    // the vinyl enlarged: mark, then the hours as a row of two cells
    const dy = 650, dh = 190, ex = m + 40;
    s += lab(P, { x: m, y: dy - 28, c: C.rye6, wt: 400, h: 'The vinyl, enlarged' }) + rect(P, { x: m, y: dy, w: g.inner, h: dh, bg: C.rye });
    const emh = 56;
    s += rect(P, { x: ex, y: dy + (dh - emh) / 2, w: markW(th, emh), h: emh, html: drawMark(th, emh, C.flour, 'win2', false) });
    [[br ? 'Open' : 'Open', '07:00'], [br ? 'Closed' : 'Sold out', '14:00']].forEach(([lb, v], i) => {
      const cx2 = m + 300 + i * 200;
      s += t(P, { x: cx2, y: dy + 56, w: 180, size: 13, line: 17, wt: 600, c: C.flour, h: lb }) + t(P, { x: cx2, y: dy + 80, w: 180, size: 24, line: 32, c: C.flour, html: br ? 'Time' : nm(P, v) });
    });
    s += rect(P, { x: m + 280, y: dy + 50, w: 1, h: 92, bg: C.flour, cls: 'hl' });
    const nw = Math.floor((g.inner - 2 * 18) / 3);
    notes.forEach(([k2, v], i) => { s += note(P, m + i * (nw + 18), 876, nw, k2, esc(v)); });
  }
  return frame(P, s);
});
