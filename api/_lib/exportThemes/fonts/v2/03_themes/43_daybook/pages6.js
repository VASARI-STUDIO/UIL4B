// Daybook, batch P4 (Pro pages): cups, signs, receipt, window. The shop, drawn as the real objects: a cup and sleeve in elevation, four counter signs at one scale,
// an 80 mm thermal receipt at true width (302 px at 96 dpi), the shopfront window in elevation. Each page branches on theme.source: a customer's book prints its own name,
// colours and mark with neutral slots in place of Marlow Studio's sample. Four type sizes a page at most (48, 24, 16, 13).
// Mono only on a literal value (a time, a size, a ratio); every word beside it is Instrument Sans. Layout families: cups are a staggered elevation, signs a counter elevation,
// receipt a single tall object with callouts, window a large elevation with a detail. The tag stays the folio (the pages draw no second one).
import { t, frame, page, C, rect, esc, num, lab, ratio, mix, contrast, onGround, inkOn, firstColour, secondColour } from './tokens.js';
import { cpMark } from './pages3.js';
import { faceFor, fitName, wrap } from '../../08_v2_book/lib/brand/fit.js';

const NBSP = ' ';
const TITLES = { cups: 'Cups and sleeves', signs: 'Four signs for the counter', receipt: `The receipt, 80${NBSP}mm wide`, window: 'Hours on the glass' };
const NEUTRAL = { cups: 'Cups and sleeves', signs: 'Signs', receipt: 'The receipt', window: 'The window' };
const title = (th, id) => (th.source ? NEUTRAL[id] : TITLES[id]);
const head = (P, th, id, w) => t(P, { f: 'd', x: P.g.margin, y: 56, w, size: 48, line: 52, c: C.rye, st: 'text-wrap:balance;', h: title(th, id) });
const svgBox = (P, x, y, w, h, inner) => rect(P, { x, y, w, h, html: `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block;overflow:visible">${inner}</svg>` });
const rule = (P, x, y, w, c = C.rye) => rect(P, { x, y, w, h: 1, bg: c, cls: 'hl' });
// role false for a reversed (Chalk) mark: the rules check reads data-role="mark" as the Iron mark
const drawMark = (th, h, fg, id, role = true) => (th.source ? `<div data-nocheck>${th.hooks.mark(h, fg, fg, id).replace('<svg ', role ? '<svg data-role="mark" ' : '<svg ')}</div>` : cpMark(h, fg, role));
const markW = (th, h) => (th.source ? h : h * 3);
const R = Math.round;
const nm = (P, v) => num(P , v.replace(/ /g, NBSP));   // a value never breaks between its number and its unit
// a ruled note: a hairline, a Strong key, then a sentence in Body
const note = (P, x, y, w, key, html) => rule(P, x, y, w) + t(P, { x, y: y + 12, size: 16, line: 24, wt: 600, c: C.rye, h: key }) + t(P, { x, y: y + 36, w, size: 16, line: 24, c: C.rye, st: 'text-wrap:pretty;', html });

// ================================================================== cups
// Sample: one cup, very large, cut by the bottom edge, on the sleeve colour. Customer: no cup (a law firm does not sell coffee): "On the counter", a sign, a screen, a letter and cards on one counter.
const clipBox = (P, x, y, w, h, inner) => rect(P, { x, y, w, h, html: `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block;overflow:hidden">${inner}</svg>` });
function bigCup(P0, g, ctx, th) {
  const a4 = g.a4, m = g.margin, ground = C.crust, P = onGround(P0, ground), ink = inkOn(ground);
  const floor = a4 ? g.h - 88 : g.h, k = 5, D = 90 * k, dd = 60 * k, h = 138 * k, lidH = 14 * k;
  const W = R(D + 6 * k) + 2, cx = W / 2, cxPage = a4 ? Math.round(g.w / 2 + 40) : 760, top = a4 ? 396 : 36, Hs = floor - top;
  const wAt = (tt) => D + (dd - D) * tt, t1 = 0.3, t2 = 0.76, y1 = lidH + h * t1, y2 = lidH + h * t2;
  let svg = `<rect x="${cx - (D - 10 * k) / 2}" y="0" width="${D - 10 * k}" height="${8 * k}" fill="${C.flour}"/><rect x="0" y="${8 * k}" width="${W}" height="${5 * k}" fill="${C.flour}"/>`;
  svg += `<path d="M${cx - D / 2} ${13 * k}H${cx + D / 2}L${cx + dd / 2} ${lidH + h}H${cx - dd / 2}Z" fill="${C.flour}"/>`;
  svg += `<path d="M${cx - wAt(t1) / 2} ${y1}H${cx + wAt(t1) / 2}L${cx + wAt(t2) / 2} ${y2}H${cx - wAt(t2) / 2}Z" fill="${C.rye}"/>`;
  const bx = R(cxPage - W / 2);
  let s = t(P, { f: 'd', x: m, y: 56, w: a4 ? g.inner : 440, size: 48, line: 52, c: ink, st: 'text-wrap:balance;', h: 'Cups and sleeves' });
  s += clipBox(P, bx, top, W, Hs, svg);
  const mh = a4 ? 56 : 62, mw = mh * 3, midY = top + (y1 + y2) / 2;
  s += rect(P, { x: R(bx + cx - mw / 2), y: R(midY - mh - 12), w: mw, h: mh, html: drawMark(th, mh, C.flour, 'cupbig', false) });
  s += t(P, { x: R(bx + cx - 150), y: R(midY + 8), w: 300, ta: 'center', size: 24, line: 32, wt: 600, c: C.flour, st: 'text-wrap:balance;', html: 'Proved cold,<br>gone by two.' });
  const sy = a4 ? 192 : 192;
  [['Cup', 'Chalk paper, the mark in Iron. One ink, no Flare.'], ['Sleeve', 'A Iron band with Chalk text.']].forEach(([k2, v], i) => {
    const y = sy + i * 112, w = a4 ? 300 : 340;
    s += rule(P, m, y, w, ink) + t(P, { x: m, y: y + 12, size: 16, line: 24, wt: 600, c: ink, h: k2 }) + t(P, { x: m, y: y + 40, w, size: 16, line: 24, c: ink, h: v });
  });
  return frame(P, s, { ink, strip: a4 });
}
export const cups = page((P0, g, ctx, th) => {
  if (!th.source) return bigCup(P0, g, ctx, th);
  const a4 = g.a4, m = g.margin, G = secondColour(th), P = onGround(P0, G), ink = inkOn(G);
  const uniq = [...new Set([C.flour, C.rye, firstColour(th), G].map((h) => h.toUpperCase()))];
  const cands = uniq.filter((h) => h !== G.toUpperCase() && contrast(h, G) >= 1.5).sort((p, q) => contrast(q, G) - contrast(p, G));
  const darkG = contrast(G, C.flour) >= 7;   // a dark ground: the counter is a lighter step of the ground, not a near-white strip, and the monitor frame is 3:1 against it
  const counter = darkG ? mix(G, C.flour, 0.14) : cands[0] === C.rye && contrast(G, '#FFFFFF') < 3 ? mix(G, C.rye, 0.6) : cands[0] || C.flour, base0 = uniq.filter((h) => h !== counter.toUpperCase() && h !== G.toUpperCase()), seed = base0[0] || counter;
  const rest = [...base0, mix(seed, C.flour, 0.6), mix(seed, G, 0.45), mix(seed, C.rye, 0.4)].filter((h) => contrast(h, counter) >= 1.3);
  const onInk = G.toUpperCase() === C.rye.toUpperCase();   // an ink ground: the tag may not sit on it, so the foot is the flour strip
  const oc = (i) => (rest.length ? rest[i % rest.length] : mix(counter, G, 0.5));
  const base = a4 ? 600 : 560, cy = a4 ? 640 : 612, baseL = a4 ? 950 : base, cyL = a4 ? 990 : cy, cs = a4 ? 1.9 : 1;
  let s = t(P, { f: 'd', x: m, y: 56, w: a4 ? g.inner : 600, size: 48, line: 52, c: ink, h: 'On the counter' });
  s += rect(P, { x: 0, y: base, w: g.w, h: cy - base, bg: counter }); if (a4) s += rect(P, { x: 0, y: baseL, w: g.w, h: cyL - baseL, bg: counter });
  const name = th.brand.name, line = th.brand.line || '';
  const mk = (x, y, h, col, id) => rect(P, { x, y, w: markW(th, h), h, html: drawMark(th, h, col, id, false) });
  // the sign: a board on a foot plate
  const sw = a4 ? 230 : 240, sh = a4 ? 400 : 380, sx = a4 ? 520 : m, sc = oc(0), sk = inkOn(sc);
  s += svgBox(P, sx, base - sh, sw, sh, `<path fill="${sc}" d="M0 0H${sw}V${sh - 20}H0Z"/><path fill="${mix(sc, C.rye, 0.2)}" d="M${sw / 2 - 60} ${sh - 20}H${sw / 2 + 60}V${sh}H${sw / 2 - 60}Z"/>`);
  s += mk(sx + 32, base - sh + 36, 96, sk, 'sg1');
  s += t(P, { x: sx + 32, y: base - sh + 160, w: sw - 64, size: 24, line: 32, wt: 600, c: sk, st: 'text-wrap:balance;', h: name });
  // the screen: two faces, a neck and a base
  const cw = a4 ? 440 : 440, ch = a4 ? 270 : 290, cx0 = a4 ? m : 336, bz = darkG ? ([0.4, 0.5, 0.6, 0.7].map((a) => mix(G, C.flour, a)).find((h) => contrast(h, G) >= 3) || C.flour) : oc(1), sf1 = oc(2), sf2 = firstColour(th), bk = base - 56 - ch;
  s += svgBox(P, cx0, bk - 12, cw, ch + 12 + 56, `<path fill="${bz}" d="M0 0H${cw}V${ch + 24}H0Z"/><path fill="${sf1}" d="M12 12H${cw / 2}V${ch + 12}H12Z"/><path fill="${sf2}" d="M${cw / 2} 12H${cw - 12}V${ch + 12}H${cw / 2}Z"/><path fill="${(darkG ? bz : mix(bz, C.rye, 0.3))}" d="M${cw / 2 - 24} ${ch + 24}H${cw / 2 + 24}V${ch + 68}H${cw / 2 - 24}Z"/><path fill="${(darkG ? bz : mix(bz, C.rye, 0.3))}" d="M${cw / 2 - 100} ${ch + 68}H${cw / 2 + 100}V${ch + 82 - 26}H${cw / 2 - 100}Z"/>`);
  s += rect(P, { x: cx0 + 12, y: bk, w: cw / 2 - 12, h: ch, bg: sf1 }) + rect(P, { x: cx0 + cw / 2, y: bk, w: cw / 2 - 12, h: ch, bg: sf2 });   // the two faces as real fills under the words
  s += mk(cx0 + 32, bk + 28, 88, inkOn(sf1), 'sc1');
  s += t(P, { x: cx0 + 32, y: bk + 134, w: cw / 2 - 56, size: 16, line: 24, wt: 600, c: inkOn(sf1), h: name });
  s += mk(cx0 + cw / 2 + 28, bk + 28, 132, inkOn(sf2), 'sc2');
  if (line) s += t(P, { x: cx0 + cw / 2 + 28, y: bk + 176, w: cw / 2 - 52, size: 16, line: 24, wt: 600, c: inkOn(sf2), h: line });
  // the letter, standing
  const lw = a4 ? 210 : 180, lh = a4 ? 290 : 270, lx = a4 ? 90 : 824, lc = oc(3), lb = baseL;
  s += rect(P, { x: lx, y: lb - lh, w: lw, h: lh, bg: lc });
  s += mk(lx + 20, lb - lh + 20, a4 ? 56 : 44, inkOn(lc), 'lt1');
  s += rect(P, { x: lx + 20, y: lb - lh + (a4 ? 112 : 98), w: lw - 40, h: 2, bg: inkOn(lc), cls: 'hl' });
  s += t(P, { x: lx + 20, y: lb - lh + (a4 ? 128 : 112), w: lw - 40, size: 13, line: 17, wt: 600, c: inkOn(lc), h: name });
  // two cards
  const kw = R(130 * cs), kh = R(80 * cs), kx = a4 ? 400 : 1040, kc1 = oc(4), kc2 = oc(5), ko = R(40 * cs);
  s += rect(P, { x: kx, y: lb - kh, w: kw, h: kh, bg: kc1 }) + rect(P, { x: kx + ko, y: lb - kh + 8, w: kw, h: kh - 8, bg: kc2 });
  s += mk(kx + 12, lb - kh + 12, R(28 * cs), inkOn(kc1), 'cd1') + mk(kx + ko + 12, lb - kh + 20, R(40 * cs), inkOn(kc2), 'cd2');
  return frame(P, s, { ink, strip: a4 || onInk });
});

// ================================================================== signs
// A counter in elevation with four standing signs at one scale (1 px to 1 mm): Order here (A4), Pick up (A5 across), Sold out (A5 up), Cash and card (A6 across).
// Iron ground for the two signs people act on, Chalk for the two that change. Wide: one counter. A4: two, one above the other.
const SIGNS = [
  { name: 'Order here', w: 210, h: 297, dark: true, ts: 24, size: 'A4', body: 'Say what you would like, then pay at the till.', cust: ['Reception', 'Please check in here.'] },
  { name: 'Pick up', w: 210, h: 148, dark: false, ts: 24, size: 'A5', body: 'Your name is called when it is ready.', cust: ['Meeting room', 'Please knock before you go in.'] },
  { name: 'Sold out', w: 148, h: 210, dark: false, ts: 24, size: 'A5', body: 'Back tomorrow at 07:00.', neutral: 'Back tomorrow.', cust: ['Exit', 'Please keep this door clear.'] },
  { name: 'Cash and card', w: 148, h: 105, dark: true, ts: 16, size: 'A6', body: 'Card or cash.', cust: ['Open', 'Come in.'] },
];
export const signs = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin;
  let s = head(P, th, 'signs', a4 ? g.inner : 1184);
  const counter = (yBase, x0, w0) => rect(P, { x: x0, y: yBase, w: w0, h: 12, bg: C.rye }) + rect(P, { x: x0, y: yBase + 12, w: w0, h: 74, bg: C.crumb, bd: C.rye });
  // a sign on its stand, bottom edge on the counter at yBase
  const sign = (sg0, x, yBase, K = 1) => {
    const sg = { ...sg0, ...(br ? { name: sg0.cust[0], body: sg0.cust[1], neutral: null } : {}), w: R(sg0.w * K), h: R(sg0.h * K) }, y = yBase - 8 - sg.h, fg = sg.dark ? C.flour : C.rye, bd = C.rye;
    let o = rect(P, { x, y, w: sg.w, h: sg.h, bg: sg.dark ? C.rye : C.flour, bd });
    o += rect(P, { x: R(x + sg.w / 2 - 30), y: yBase - 8, w: 60, h: 8, bg: C.rye });
    const pad = sg.ts === 24 ? 16 : 12, tw = sg.w - 2 * pad, body = br && sg.neutral ? sg.neutral : sg.body;
    o += t(P, { f: 'd', x: x + pad, y: y + (sg.ts === 24 ? 20 : 14), w: tw, size: sg.ts, line: sg.ts === 24 ? 28 : 20, c: fg, h: sg.name });
    const bl = Math.ceil((body.length * 8.2) / tw), by = y + sg.h - 16 - bl * 24;
    o += t(P, { x: x + pad, y: by, w: tw, size: 16, line: 24, c: fg, st: 'text-wrap:pretty;', h: body });
    return o;
  };
  // the label on the counter's front: the sign's name, then its paper size
  const label = (sg, x, yBase) => t(P, { x, y: yBase + 24, w: 220, size: 16, line: 24, wt: 600, c: C.rye, h: br ? sg.cust[0] : sg.name }) + lab(P, { x, y: yBase + 50, c: C.rye, wt: 400, h: `${sg.size},` }) + lab(P, { x: x + 28, y: yBase + 50, c: C.rye, wt: 400, html: nm(P, `${sg.w} x ${sg.h} mm`) });   // FX2c: the paper name and the size are two runs, so the mono run holds only the size and the gap after the comma is set, not a sans space
  if (!a4) {
    const yBase = 512, K = 1.15, gp = Math.floor((1184 - 120 - R(716 * K)) / 3);
    s += counter(yBase, m, g.inner);
    let x = m + 60;
    SIGNS.forEach((sg) => { s += sign(sg, x, yBase, K) + label(sg, x, yBase); x += R(sg.w * K) + gp; });
    s += note(P, m + 60 + R(654 * K / 1.15) + 3 * gp, 180, 1232 - (m + 60 + R(654 * K / 1.15) + 3 * gp), br ? 'Dark or light' : 'Iron or Chalk', br ? 'Dark signs stay up. Light signs are swapped through the day.' : 'Iron signs stay up. Chalk signs are swapped through the day.');
  } else {
    const hx = (i, c) => m + Math.floor((g.inner / 2 - SIGNS[i].w) / 2) + c * (g.inner / 2);
    [[0, 1, 513], [2, 3, 868]].forEach(([a, b, yB]) => {
      s += counter(yB, m, g.inner);
      [a, b].forEach((i, c) => { s += sign(SIGNS[i], R(hx(i, c)), yB) + label(SIGNS[i], R(hx(i, c)), yB); });
    });
    s += t(P, { x: m, y: 982, w: 520, size: 16, line: 24, c: C.rye, st: 'text-wrap:pretty;', h: br ? 'Dark signs stay up. Light signs are swapped through the day.' : 'Iron signs stay up. Chalk signs are swapped through the day.' });
  }
  return frame(P, s);
});

// ================================================================== receipt
// One 80 mm roll at true width, 302 px. Thermal paper prints one ink, so it is all Iron on Chalk. Three callouts name the three parts; the right column (A4: below) the paper.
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
    [topY - 52, 'Header', br ? 'The mark, then the name and website. One ink, so the mark never takes the highlight colour.' : 'The mark, then the name and suburb. One ink, so the mark never takes Flare.'],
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
    ['Ink', br ? 'One colour only. Thermal paper prints a single ink.' : 'Iron only. Thermal paper prints a single ink.'],
    ['Mark', `Prints ${nm(P, '19 mm')} wide, over the ${nm(P, '16 mm')} minimum.`],
  ];
  spec.forEach(([key, html], i) => { s += note(P, px + (i % cols) * (cw3 + 24), py + Math.floor(i / cols) * ph, cw3, key, html); });
  return frame(P, s);
});

// ================================================================== window
// the window fills the page. Fascia with the name across the top, dark glass in frames of the first colour, a door; the mark large on the glass. Opening hours only in the sample.
export const windowPage = page((P0, g, ctx, th) => {
  const br = !!th.source, a4 = g.a4, m = g.margin, ground = br ? firstColour(th) : C.crust, P = onGround(P0, ground), ink = inkOn(ground);
  const glass = C.rye, gk = inkOn(glass), fas = glass;
  const fh = a4 ? 150 : 112, floor = a4 ? g.h - 88 : g.h, top = fh + (a4 ? 40 : 28), bot = a4 ? 940 : 604;
  const dw = a4 ? 200 : 292, gap = a4 ? 24 : 40, pw = g.w - 2 * m - dw - gap;
  let s = rect(P, { x: 0, y: 0, w: g.w, h: fh, bg: fas });
  s += t(P, { x: m, y: 20, size: 13, line: 17, wt: 600, c: gk, h: ctx.secName ? `Part ${ctx.secN}  ${ctx.secName}` : ctx.title });
  s += t(P, { f: 'd', x: m, y: a4 ? 64 : 52, w: g.inner, size: a4 ? 40 : 40, line: 48, c: gk, st: 'white-space:nowrap;', h: th.brand.name });
  s += rect(P, { x: m, y: top, w: pw, h: bot - top, bg: glass }) + rect(P, { x: g.w - m - dw, y: top, w: dw, h: bot - top, bg: glass });
  s += rect(P, { x: g.w - m - dw + dw - 44, y: top + (bot - top) * 0.42, w: 10, h: 110, bg: C.flour });
  const mh = br ? Math.min(Math.round(g.w * 0.35), bot - top - 120, pw - 100) : Math.round(g.w * 0.35 / 3), mw = markW(th, mh);
  const gcx = m + pw / 2, hours = !br, my = hours ? top + Math.round((bot - top - mh - 72) / 2) : top + Math.round((bot - top - mh) / 2);
  s += rect(P, { x: R(gcx - mw / 2), y: my, w: mw, h: mh, html: drawMark(th, mh, gk, 'win', false) });
  if (hours) s += t(P, { x: m + 40, y: my + mh + 28, w: pw - 80, ta: 'center', size: 24, line: 32, wt: 600, c: gk, html: `Open ${nm(P, '07:00')}, sold out by ${nm(P, '14:00')}.` });
  return frame(P, s, { ink, strip: a4 || ground.toUpperCase() === C.rye.toUpperCase(), head: false });
});
