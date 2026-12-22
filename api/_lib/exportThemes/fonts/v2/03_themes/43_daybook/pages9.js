// Daybook, new pages for any business: labels, stationery, event. Flat objects drawn from the block helpers, one ink in print, square corners.
// Each page branches on theme.source: Marlow Studio's sample prints its own words and its Iron ground; a customer's book prints its own mark and colour with neutral slots.
// Wide (1280 x 720): objects in columns from y 168, live area to y 600 (the stamp owns the foot at the right). A4: objects in rows from y 200, to y 1000.
import { faceFor, wrap } from '../../08_v2_book/lib/brand/fit.js';
import { t, frame, page, C, rect, num, lab, firstColour, onGround, inkOn } from './tokens.js';
import { cpMark } from './pages3.js';

const TITLES = { labels: 'Labels and stickers', stationery: 'Card, letterhead, envelope', event: 'A stand at the market' };
const NEUTRAL = { labels: 'Labels and stickers', stationery: 'Card, letterhead, envelope', event: 'A stand at an event' };
const R = Math.round;
const drawMark = (th, h, fg, id) => (th.source ? `<div data-nocheck>${th.hooks.mark(h, fg, fg, id).replace('<svg ', '<svg data-role="mark" ')}</div>` : cpMark(h, fg, true));
const markW = (th, h) => (th.source ? h : h * 3);
const mk = (P, th, x, y, h, fg, id) => rect(P, { id: 'box', x: R(x), y: R(y), w: markW(th, h), h, html: drawMark(th, h, fg, id) });
const head = (P, th, id, w) => t(P, { id: 'text', f: 'd', x: P.g.margin, y: 56, w, size: 48, line: 52, c: C.iron, st: 'text-wrap:balance;', h: th.source ? NEUTRAL[id] : TITLES[id] });
const hl = (P, x, y, w, c = C.fog4) => rect(P, { x, y, w, h: 1, bg: c, cls: 'hl' });
// a caption: hairline, a key in 16 semibold, then the sentence in 16
const cap = (P, x, y, w, key, html) => hl(P, x, y, w, C.iron) + t(P, { id: 'text', x, y: y + 12, w, size: 16, line: 24, wt: 600, c: C.iron, h: key }) + t(P, { id: 'text-b', x, y: y + 36, w, size: 16, line: 24, c: C.iron, st: 'text-wrap:pretty;', html });
const top = (g) => (g.a4 ? 200 : 168);

// ================================================================== labels
export const labels = page((P0, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, y0 = top(g);
  const ground = firstColour(th), gc = br ? ground : C.iron, ink = inkOn(gc);
  const P = P0;
  let s = head(P, th, 'labels', g.inner);
  const sizes = [[360, 260], [240, 240], [440, 260]];
  const gap = 64, xs = a4 ? [m, m, m] : [m, m + 360 + gap, m + 360 + 240 + 2 * gap];
  const ys = a4 ? [y0, y0 + 292, y0 + 564] : [y0, y0, y0];
  const caps = [
    ['Product label', `${num(P, '90 x 60 mm')}, uncoated stock, one ink. The mark sits top left, then the name and the edition.`],
    ['Seal sticker', `${num(P, '40 mm')} square. One colour, one ink. It closes a bag or a box.`],
    ['Address label', `${num(P, '99 x 57 mm')}. To and return on one label. The stamp square stays clear.`],
  ];
  // 1 product label
  { const [w, h] = sizes[0], x = xs[0], y = ys[0];
    s += rect(P, { x, y, w, h, bg: C.chalk, bd: C.iron });
    s += mk(P, th, x + 16, y + 16, 28, C.iron, 'lb1');
    s += t(P, { id: 'text', x: x + 16, y: y + 88, w: w - 32, size: 24, line: 32, wt: 600, c: C.iron, h: 'Tote bag' });
    s += t(P, { id: 'text-b', x: x + 16, y: y + 128, w: w - 32, size: 13, line: 17, c: C.iron, h: br ? 'An example label. Cotton, one ink.' : 'Natural cotton, printed in one ink.' });
    s += hl(P, x + 16, y + h - 52, w - 32, C.iron);
    s += lab(P, { id: 'label', x: x + 16, y: y + h - 36, c: C.iron6, h: 'Edition of 40' }) + t(P, { id: 'text-c', right: x + w - 16, y: y + h - 38, size: 13, line: 17, c: C.iron, html: num(P, '90 x 60 mm') });
  }
  // 2 seal sticker
  { const [w, h] = sizes[1], x = xs[1], y = ys[1];
    s += rect(P, { x, y, w, h, bg: gc });
    s += mk(P, th, x + (w - markW(th, 40)) / 2, y + 56, 40, ink, 'lb2');
    s += t(P, { id: 'thank', x: x + 16, y: y + h - 88, w: w - 32, ta: 'center', size: 24, line: 32, wt: 600, c: ink, h: 'Thank you' });
    s += t(P, { id: 'sealed-hand', x: x + 16, y: y + h - 48, w: w - 32, ta: 'center', size: 13, line: 17, c: ink, h: 'Sealed by hand' });
  }
  // 3 address label
  { const [w, h] = sizes[2], x = xs[2], y = ys[2];
    s += rect(P, { x, y, w, h, bg: C.chalk, bd: C.iron });
    s += mk(P, th, x + 16, y + 16, 24, C.iron, 'lb3');
    s += rect(P, { x: x + w - 72, y: y + 16, w: 56, h: 64, bd: C.fog4 }) + lab(P, { id: 'stamp', x: x + w - 72, y: y + 40, w: 56, ta: 'center', c: C.iron6, h: 'Stamp' });
    (br ? ['Name', 'Street', 'Suburb and postcode'] : ['Alex Chen', '14 Salamanca Place', 'Hobart TAS 7000']).forEach((v, i) => {
      s += br ? lab(P, { id: 'label-b', x: x + 16, y: y + 110 + i * 40, c: C.iron6, h: v }) : t(P, { id: 'text-d', x: x + 16, y: y + 106 + i * 40, w: w - 32, size: 16, line: 24, wt: 600, c: C.iron, h: v });
      s += hl(P, x + 16, y + 134 + i * 40, w - 32);
    });
    s += lab(P, { id: 'label-c', x: x + 16, y: y + h - 28, w: w - 32, c: C.iron6, h: br ? 'Return address' : 'Return: Marlow Studio, North Hobart' });
  }
  caps.forEach(([k, v], i) => {
    const [w, h] = sizes[i];
    s += a4 ? cap(P, xs[i] + w + 32, ys[i], g.w - m - (xs[i] + w + 32), k, v) : cap(P, xs[i], ys[i] + h + 24, w, k, v);
  });
  return frame(P, s);
});

// ================================================================== stationery
export const stationery = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, y0 = (g.a4 ? 240 : 168);
  const gc = br ? firstColour(th) : C.iron, ink = inkOn(gc);
  let s = head(P, th, 'stationery', g.inner);
  // geometry: the letterhead, the card (front over back), the envelope
  const L = a4 ? { x: m, y: y0, w: 210, h: 297 } : { x: m, y: y0, w: 240, h: 340 };
  const cw = a4 ? 224 : 300, ch = a4 ? 139 : 160;
  const C1 = a4 ? { x: m + 242, y: y0, w: cw, h: ch } : { x: 400, y: y0, w: cw, h: ch };
  const C2 = { x: C1.x, y: C1.y + ch + (a4 ? 20 : 24), w: cw, h: ch };
  const E = a4 ? { x: m, y: y0 + 470, w: 440, h: 220 } : { x: 752, y: y0, w: 480, h: 240 };
  // letterhead
  s += rect(P, { x: L.x, y: L.y, w: L.w, h: L.h, bg: C.chalk, bd: C.iron });
  s += mk(P, th, L.x + 16, L.y + 16, a4 ? 20 : 24, C.iron, 'sl1');
  s += lab(P, { id: 'label', x: L.x + 16, y: L.y + 56, c: C.iron6, h: br ? 'Date' : 'Friday 12 December' });
  s += t(P, { id: 'text', x: L.x + 16, y: L.y + 84, w: L.w - 32, size: 13, line: 17, wt: 600, c: C.iron, h: br ? 'Dear name,' : 'Dear Alex,' });
  for (let i = 0; i < (a4 ? 5 : 7); i++) s += hl(P, L.x + 16, L.y + 124 + i * 24, i % 4 === 3 ? (L.w - 32) * 0.6 : L.w - 32);
  s += hl(P, L.x + 16, L.y + L.h - 48, L.w - 32, C.iron);
  s += lab(P, { id: 'label-b', x: L.x + 16, y: L.y + L.h - 36, w: L.w - 32, c: C.iron6, h: br ? 'Address and contact' : 'North Hobart, Tasmania' });
  // business card, front then back
  s += rect(P, { x: C1.x, y: C1.y, w: C1.w, h: C1.h, bg: C.chalk, bd: C.iron });
  s += mk(P, th, C1.x + 16, C1.y + 16, 24, C.iron, 'sc1');
  s += t(P, { id: 'text-b', x: C1.x + 16, y: C1.y + C1.h - 76, w: C1.w - 32, size: 16, line: 24, wt: 600, c: C.iron, h: br ? 'Name' : 'Jess Rowe' });
  s += t(P, { id: 'text-c', x: C1.x + 16, y: C1.y + C1.h - 52, w: C1.w - 32, size: 13, line: 17, c: C.iron6, h: br ? 'Role' : 'Print lead' });
  s += t(P, { id: 'text-d', x: C1.x + 16, y: C1.y + C1.h - 32, w: C1.w - 32, size: 13, line: 17, c: C.iron, h: br ? 'Email and phone' : 'hello@marlowstudio.example' });
  s += rect(P, { x: C2.x, y: C2.y, w: C2.w, h: C2.h, bg: gc });
  s += mk(P, th, C2.x + (C2.w - markW(th, 40)) / 2, C2.y + (C2.h - 40) / 2, 40, ink, 'sc2');
  // envelope (DL), mark top left, address window, stamp square
  s += rect(P, { x: E.x, y: E.y, w: E.w, h: E.h, bg: C.chalk, bd: C.iron });
  s += mk(P, th, E.x + 16, E.y + 16, 24, C.iron, 'se1');
  s += rect(P, { x: E.x + E.w - 72, y: E.y + 16, w: 56, h: 64, bd: C.fog4 }) + lab(P, { id: 'stamp', x: E.x + E.w - 72, y: E.y + 40, w: 56, ta: 'center', c: C.iron6, h: 'Stamp' });
  (br ? ['Name', 'Street', 'Suburb and postcode'] : ['Alex Chen', '14 Salamanca Place', 'Hobart TAS 7000']).forEach((v, i) => {
    const yy = E.y + E.h - 132 + i * 32;
    s += br ? lab(P, { id: 'label-c', x: E.x + E.w * 0.4, y: yy, c: C.iron6, h: v }) : t(P, { id: 'text-e', x: R(E.x + E.w * 0.4), y: yy, w: E.w * 0.55, size: 16, line: 24, wt: i ? 400 : 600, c: C.iron, h: v });
  });
  // captions
  const cp = [
    ['Letterhead', `A4, ${num(P, '210 x 297 mm')}. The mark top left, the address in the foot, a clear body.`],
    ['Business card', `${num(P, '90 x 55 mm')}. Name and role on the front, one colour and the mark on the back.`],
    ['Envelope', `DL, ${num(P, '220 x 110 mm')}. The mark top left; the address window sits right of centre.`],
  ];
  if (a4) {
    s += cap(P, L.x, L.y + L.h + 24, L.w, cp[0][0], cp[0][1]);
    s += cap(P, C1.x, C2.y + ch + 24, cw, cp[1][0], cp[1][1]);
    s += cap(P, E.x, E.y + E.h + 24, 698, cp[2][0], cp[2][1]);
  } else {
    s += cap(P, L.x, L.y + L.h + 24, L.w + 8, cp[0][0], cp[0][1]);
    s += cap(P, C1.x, C2.y + ch + 24, cw, cp[1][0], cp[1][1]);
    s += cap(P, E.x, E.y + E.h + 24, E.w, cp[2][0], cp[2][1]);
  }
  return frame(P, s);
});

// ================================================================== event
export const event = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, y0 = top(g);
  const gc = br ? firstColour(th) : C.iron, ink = inkOn(gc);
  let s = head(P, th, 'event', g.inner);
  const floor = a4 ? y0 + 480 : 560;
  const ban = { x: m, y: floor - (a4 ? 440 : 392), w: a4 ? 170 : 160, h: a4 ? 440 : 392 };
  const tb = { x: a4 ? 280 : 360, w: a4 ? 466 : 640, h: a4 ? 200 : 180 };
  s += hl(P, m, floor, g.inner, C.iron);
  // a long name steps down until it stops above the line at the foot of the banner
  const [ns, nl] = [[24, 32], [18, 24], [16, 20]].find(([z, l]) => !br || wrap(th.brand.name, faceFor(th, 'body', 600), z, ban.w - 32).length * l <= 112) || [13, 17];
  // pull-up banner: panel, mark, a line, a base bar
  s += rect(P, { x: ban.x, y: ban.y, w: ban.w, h: ban.h, bg: gc });
  s += mk(P, th, ban.x + (ban.w - markW(th, 36)) / 2, ban.y + 40, 36, ink, 'ev1');
  s += t(P, { id: 'text', x: ban.x + 16, y: ban.y + ban.h - 176, w: ban.w - 32, ta: 'center', size: ns, line: nl, wt: 600, c: ink, st: 'text-wrap:balance;', h: br ? th.brand.name : 'Labels, cards and packaging' });
  s += t(P, { id: 'text-b', x: ban.x + 16, y: ban.y + ban.h - 52, w: ban.w - 32, ta: 'center', size: 13, line: 17, c: ink, h: br ? th.brand.site || 'Come and say hello' : 'North Hobart' });
  s += rect(P, { x: ban.x - 8, y: floor - 12, w: ban.w + 16, h: 12, bg: C.iron6 });
  // table: top, cloth with the mark, goods on the top
  const tt = floor - tb.h - 12;
  s += rect(P, { x: tb.x - 8, y: tt, w: tb.w + 16, h: 12, bg: C.iron6 });
  s += rect(P, { x: tb.x, y: tt + 12, w: tb.w, h: tb.h, bg: gc });
  s += mk(P, th, tb.x + (tb.w - markW(th, 48)) / 2, tt + 12 + (tb.h - 48) / 2, 48, ink, 'ev2');
  [[0.06, 96, 64], [0.26, 72, 96], [0.42, 120, 48], [0.7, 88, 72]].forEach(([f, w, h]) => { s += rect(P, { x: R(tb.x + tb.w * f), y: tt - h, w, h, bg: C.straw, bd: C.iron }); });
  s += t(P, { id: 'text-c', x: R(tb.x + tb.w * 0.7) + 96, y: tt - 28, size: 13, line: 17, wt: 600, c: C.iron, h: br ? 'Price list' : 'Price list' });
  // captions
  const cy = floor + (a4 ? 40 : 24);
  s += cap(P, m, cy, a4 ? 300 : 340, 'Pull-up banner', `${num(P, '850 x 2000 mm')}. The mark high, one line, the place.`);
  s += cap(P, a4 ? m + 332 : 440, cy, a4 ? 366 : 340, 'Table cloth', `Fitted to a ${num(P, '1800 mm')} table. One colour, the mark centred on the front.`);
  return frame(P, s);
});
