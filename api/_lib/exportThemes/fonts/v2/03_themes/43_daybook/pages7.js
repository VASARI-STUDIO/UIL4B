// Daybook, batch P5 (Pro pages): uniform, preorder, newsletter. Four more real objects: garments on a rail, a booking screen on a phone, the email at its real width,
// Each page branches on theme.source: a customer's book prints its own name, colours and mark with neutral slots in place of Marlow Studio's
// sample. Four type sizes a page at most (48, 24, 16, 13). Mono only on a literal value (a time, a size, a price); every word beside it is Instrument Sans.
// Layout families: uniform is garments on a rail, preorder a phone with notes, newsletter a cropped email column. The tag stays the folio (no second one).
import { t, frame, page, C, rect, esc, num, lab, ratio } from './tokens.js';
import { cpMark } from './pages3.js';
import { faceFor, measure } from '../../08_v2_book/lib/brand/fit.js';

const NBSP = ' ';
const TITLES = { uniform: 'Aprons, tees, name badges', preorder: 'Book a studio hour', newsletter: 'The Friday studio note' };
const NEUTRAL = { uniform: 'Uniform', preorder: 'Booking', newsletter: 'The email' };
const title = (th, id) => (th.source ? NEUTRAL[id] : TITLES[id]);
const head = (P, th, id, w) => t(P, { id: 'text', f: 'd', x: P.g.margin, y: 56, w, size: 48, line: 52, c: C.iron, st: 'text-wrap:balance;', h: title(th, id) });
const svgBox = (P, x, y, w, h, inner) => rect(P, { id: 'box', x, y, w, h, html: `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block;overflow:visible">${inner}</svg>` });
const rule = (P, x, y, w, c = C.iron) => rect(P, { x, y, w, h: 1, bg: c, cls: 'hl' });
const drawMark = (th, h, fg, id, role = true) => (th.source ? `<div data-nocheck>${th.hooks.mark(h, fg, fg, id).replace('<svg ', role ? '<svg data-role="mark" ' : '<svg ')}</div>` : cpMark(h, fg, role));
const markW = (th, h) => (th.source ? h : h * 3);
const R = Math.round;
const nm = (P, v) => num(P, v.replace(/ /g, NBSP));
const note = (P, x, y, w, key, html) => rule(P, x, y, w) + t(P, { id: 'text', x, y: y + 12, size: 16, line: 24, wt: 600, c: C.iron, h: key }) + t(P, { id: 'text-b', x, y: y + 36, w, size: 16, line: 24, c: C.iron, st: 'text-wrap:pretty;', html });
const placeMark = (P, th, cx, y, h, fg, id, role) => rect(P, { id: 'box', x: R(cx - markW(th, h) / 2), y: R(y), w: markW(th, h), h, html: drawMark(th, h, fg, id, role) });

// ================================================================== uniform
// Garments hang from one rail, drawn at one scale: an Iron apron, a Chalk tee. The name badge is drawn far larger, on its own lanyard, so its type reads.
// Base units are a garment at 0.36 px per mm (apron 900 mm = 324); k scales the whole drawing. Wide: three columns. A4: apron and tee across, the badge below on a second rail.
export const uniform = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, k = br ? (a4 ? 1.3 : 1.25) : a4 ? 1.23 : 0.914, D = 24;
  const sw = (n) => `<g transform="scale(${k})" stroke-width="1">${n}</g>`;
  const ln = (c, w = 1) => `fill="none" stroke="${c}" stroke-width="${w}" vector-effect="non-scaling-stroke"`;
  let s = head(P, th, 'uniform', a4 ? g.inner : 1184);
  const railY = a4 ? 212 : 158;
  const colA = a4 ? 300 : 300, colT = br ? R(288 * k) : a4 ? 370 : 380, gapC = a4 ? g.inner - colA - colT : 32;
  const xA = m, xT = br ? (a4 ? m : m + 80) : m + colA + gapC;   // a customer's book has no apron: the tee and the badge only, both larger
  const wall = (x0, w, y) => rect(P, { x: x0, y, w, h: 4, bg: C.iron }) + rect(P, { x: x0, y: y - 12, w: 6, h: 28, bg: C.iron }) + rect(P, { x: x0 + w - 6, y: y - 12, w: 6, h: 28, bg: C.iron });
  s += wall(m, g.inner, railY);
  // apron: strap over a peg, bib, skirt, a pocket seam
  const cxA = 112, aW = R(224 * k), aH = R((D + 324 + 2) * k), aX = R(xA + (colA - aW) / 2), aY = railY + 4;
  const apron = `<path d="M${cxA} 0V${D + 10}" ${ln(C.iron, 2)}/><path d="M${cxA - 40} ${D + 64}L${cxA} ${D + 10}L${cxA + 40} ${D + 64}" ${ln(C.iron, 4)}/>`
    + `<g transform="translate(0 ${D})"><path fill="${C.iron}" d="M${cxA - 46} 64H${cxA + 46}C${cxA + 46} 96 ${cxA + 64} 108 ${cxA + 68} 124L${cxA + 108} 148V324H${cxA - 108}V148L${cxA - 68} 124C${cxA - 64} 108 ${cxA - 46} 96 ${cxA - 46} 64Z"/>`
    + `<path d="M${cxA - 68} 128H${cxA + 68}M${cxA - 72} 214H${cxA + 72}V286H${cxA - 72}Z" ${ln(C.iron6)}/></g>`;
  if (!br) s += svgBox(P, aX, aY, aW, aH, sw(apron));
  if (!br) s += placeMark(P, th, aX + cxA * k, aY + (D + 74) * k, R(18 * k), C.chalk, 'ap', false);
  // tee: neck, shoulders, angled sleeves, body, a hem stitch
  const cxT = 144, tW = R(288 * k), tH = R((D + 238) * k), tX = R(xT + (colT - tW) / 2), tY = railY + 4;
  const tee = `<path d="M${cxT} 0V${D + 12}" ${ln(C.iron, 2)}/><g transform="translate(0 ${D})"><path fill="${C.chalk}" stroke="${C.iron}" stroke-width="1" vector-effect="non-scaling-stroke" d="M${cxT - 26} 6L${cxT - 90} 20L${cxT - 140} 74L${cxT - 112} 100L${cxT - 94} 84V234H${cxT + 94}V84L${cxT + 112} 100L${cxT + 140} 74L${cxT + 90} 20L${cxT + 26} 6Q${cxT} 32 ${cxT - 26} 6Z"/>`
    + `<path d="M${cxT - 28} 8Q${cxT} 40 ${cxT + 28} 8M${cxT - 94} 222H${cxT + 94}" ${ln(C.fog4)}/></g>`;
  s += svgBox(P, tX, tY, tW, tH, sw(tee));
  s += placeMark(P, th, tX + (cxT + 48) * k, tY + (D + 46) * k, R(12 * k), C.iron, 'tee', true);
  // dimensions in px at the drawing's scale
  const dimV = (x, y, h) => rect(P, { x, y, w: 1, h, bg: C.iron, cls: 'hl' }) + rect(P, { x: x - 5, y, w: 11, h: 1, bg: C.iron, cls: 'hl' }) + rect(P, { x: x - 5, y: y + h, w: 11, h: 1, bg: C.iron, cls: 'hl' });
  const dimH = (x, y, w) => rect(P, { x, y, w, h: 1, bg: C.iron, cls: 'hl' }) + rect(P, { x, y: y - 5, w: 1, h: 11, bg: C.iron, cls: 'hl' }) + rect(P, { x: x + w, y: y - 5, w: 1, h: 11, bg: C.iron, cls: 'hl' });
  if (!br) s += dimV(aX + aW + 8, aY + D * k, R(324 * k)) + lab(P, { id: 'label', x: aX + aW + 20, y: aY + D * k + R(162 * k) - 8, c: C.iron, wt: 400, html: nm(P, '900 mm') });
  const teeBot = tY + (D + 238) * k + 14;
  s += dimH(tX + R(2 * k), teeBot, R(280 * k)) + lab(P, { id: 'label-b', x: tX, y: teeBot + 10, w: tW, ta: 'center', c: C.iron, wt: 400, html: nm(P, '800 mm') });
  // the badge, on a lanyard: far larger than the garments
  const bW = br ? (a4 ? 420 : 480) : 375, bH = br ? (a4 ? 168 : 192) : 150, bx = a4 ? m : g.right - bW - 84, bRail = a4 ? (br ? 700 : 780) : railY, by = bRail + (a4 ? 60 : 104);
  if (a4) s += wall(m, g.inner, bRail);
  s += rect(P, { x: bx + bW / 2 - 1, y: bRail + 4, w: 2, h: by - bRail - 4 - 14, bg: C.iron }) + rect(P, { x: bx + bW / 2 - 14, y: by - 18, w: 28, h: 18, bg: C.iron });
  s += rect(P, { x: bx, y: by, w: bW, h: bH, bg: C.chalk, bd: C.iron, bw: 3, st: 'box-sizing:border-box;' });
  const bm = br ? (a4 ? 48 : 56) : 30;
  s += rect(P, { id: 'box', x: bx + 24, y: by + 24, w: 90, h: bm, html: drawMark(th, bm, C.iron, 'bd') }).replace(/width:90px/, `width:${markW(th, bm)}px`);
  s += t(P, { id: 'text', x: bx + 24, y: by + (br ? bH - (a4 ? 84 : 84) : 70), w: bW - 48, size: 24, line: 32, wt: 600, c: C.iron, h: br ? 'First name' : 'Jess' });
  s += t(P, { id: 'text-b', x: bx + 24, y: by + (br ? bH - 44 : 110), w: bW - 48, size: 13, line: 17, wt: 600, c: C.iron6, h: br ? 'Role' : 'Print lead' });
  s += dimH(bx, by + bH + 18, bW) + lab(P, { id: 'drawn-larger-than', x: bx, y: by + bH + 28, w: bW, ta: 'center', c: C.iron, wt: 400, html: `${nm(P, '75 mm')}. Drawn larger than the garments.` });   // FX2c: the sentence rides on the dimension, so the note stays two lines clear of the tag
  s += dimV(bx + bW + 14, by, bH) + lab(P, { id: 'label-c', x: bx + bW + 26, y: by + bH / 2 - 8, c: C.iron, wt: 400, html: nm(P, '30 mm') });
  // a spec line under each
  const sy = a4 ? (br ? railY + 96 : 656) : br ? 552 : 504, L = br ? 'light' : 'Chalk', Dk = br ? 'dark' : 'Iron';
  if (!br) s += note(P, xA, sy, colA - 8, 'Apron', `${Dk} cotton drill. The ${L} mark sits on the bib, ${nm(P, '150 mm')} wide.`);
  const tnx = br && a4 ? xT + colT + 48 : xT;
  s += note(P, tnx, sy, br && a4 ? g.right - tnx : a4 ? colT : 340, 'Tee', `${L} cotton, ${nm(P, '180 gsm')}. The ${Dk} mark sits on the left chest, ${nm(P, '100 mm')} wide.`);
  s += note(P, a4 ? bx + bW + 84 : bx, a4 ? by : sy, a4 ? g.right - bx - bW - 84 : bW, 'Name badge', `${L} with a ${Dk} edge. The mark is ${nm(P, "18 mm")} wide, then the name, then the role.`);
  return frame(P, s);
});

// ================================================================== preorder
// The booking flow as two phone screens: choose (items with steppers, status as icon and word) and pick a time (a day picker over one column of ruled radio rows).
// Right: the focus ring and the disabled state, drawn as live controls. Status colours are the web booking's three tokens; Flare never appears (the tag is the folio).
const STATUS = { Open: 'fresh', Busy: 'low', Closed: 'sold' };
const icon = (kind, c, s = 14) => {
  const body = kind === 'Open' ? `<path d="M4.2 7.4L6.2 9.4L9.9 5" fill="none" stroke="${c}" stroke-width="1.5"/>` : kind === 'Busy' ? `<path d="M4 7H10" fill="none" stroke="${c}" stroke-width="1.5"/>` : `<path d="M4.6 4.6L9.4 9.4M9.4 4.6L4.6 9.4" fill="none" stroke="${c}" stroke-width="1.5"/>`;
  return `<svg width="${s}" height="${s}" viewBox="0 0 14 14" style="display:block"><circle cx="7" cy="7" r="6.25" fill="none" stroke="${c}" stroke-width="1.5"/>${body}</svg>`;
};
const statusTag = (P, x, y, kind) => { const c = C[STATUS[kind]]; return rect(P, { id: 'box', x, y: y + 1.5, w: 14, h: 14, html: icon(kind, c) }) + t(P, { id: 'kind', x: x + 20, y, size: 13, line: 17, wt: 600, c, h: kind }); };
const ITEMS = [['Studio hour', '$90', 'Open', 1], ['Logo refresh', '$480', 'Busy', 0], ['Poster, A2', '$32', 'Open', 2], ['Print run', '$150', 'Closed', 0]];
const ITEMS_N = [['Consultation', '$80', 'Open', 1], ['Workshop', '$45', 'Busy', 0], ['Repair', '$30', 'Open', 2], ['Delivery', '$12', 'Closed', 0]];
const SLOTS = [['09:00', '10:00', ''], ['10:00', '11:00', 'Busy'], ['11:00', '12:00', 'Closed'], ['12:00', '13:00', '']];
const SLOTS_N = ['9 to 10 am', '10 to 11 am', '11 am to 12 pm', '12 to 1 pm'];
const phone = (P, x, y, w, h) => rect(P, { x, y, w, h, bg: C.iron, r: 36 }) + rect(P, { x: x + 6, y: y + 6, w: w - 12, h: h - 12, bg: C.chalk, r: 30 }) + rect(P, { x: R(x + w / 2 - 32), y: y + 16, w: 64, h: 18, bg: C.iron, r: 9 });
const button = (P, x, y, w, h, label, o = {}) => rect(P, { x, y, w, h, bg: o.off ? undefined : C.iron, bd: o.off ? C.fog4 : undefined, st: 'box-sizing:border-box;' })
  + t(P, { id: 'label', x, y: y + (h - 24) / 2, w, ta: 'center', size: 16, line: 24, wt: 600, c: o.off ? C.iron6 : C.chalk, h: label });
const stepBtn = (P, x, y, glyph, off) => rect(P, { x, y, w: 28, h: 28, bd: off ? C.fog4 : C.iron, st: 'box-sizing:border-box;' }) + t(P, { id: 'text', x, y: y + 2, w: 28, ta: 'center', size: 16, line: 24, wt: 600, c: off ? C.iron6 : C.iron, h: glyph });
export const preorder = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, pw = a4 ? 336 : 320, ph = a4 ? 560 : 524, py = a4 ? 192 : 136, rh = a4 ? 68 : 64, sh = a4 ? 56 : 48;
  const x1 = m, x2 = m + pw + (a4 ? g.inner - 2 * pw : 32), items = br ? ITEMS_N : ITEMS;
  let s = head(P, th, 'preorder', a4 ? g.inner : 1184);
  const screen = (sx, id) => {
    const ox = sx + 6, oy = py + 6, iw = pw - 12 - 32, ix = ox + 16;
    let b = phone(P, sx, py, pw, ph);
    b += placeMark(P, th, ix + (markW(th, 16) / 2), oy + 11, 16, C.iron, id, true);
    return { b, ox, oy, iw, ix, by: py + ph - 6 - 20 - 48 };
  };
  // screen 1: choose
  {
    const { b, oy, iw, ix, by } = screen(x1, 'po1');
    s += b;
    s += t(P, { id: 'text', x: ix, y: oy + 44, w: iw, size: 24, line: 32, wt: 600, c: C.iron, h: br ? 'Your booking' : 'Your booking' });
    s += t(P, { id: 'text-b', x: ix, y: oy + 78, w: iw, size: 13, line: 17, c: C.iron6, html: br ? 'Example items and times.' : `Open from ${nm(P, '09:00')}, closed ${nm(P, '17:00')}.` });
    let y = oy + 108;
    items.forEach(([name, price, st, q], i) => {
      const off = st === 'Closed', last = i === items.length - 1;
      s += rule(P, ix, y, iw, C.fog4);
      s += t(P, { id: 'text-c', x: ix, y: y + 8, w: iw - 70, size: 16, line: 24, wt: 600, c: off ? C.iron6 : C.iron, h: name });
      s += t(P, { id: 'price', x: ix + iw - 64, y: y + 8, w: 64, ta: 'right', size: 16, line: 24, wt: 600, c: off ? C.iron6 : C.iron, st: 'font-variant-numeric:tabular-nums;', h: price });
      s += statusTag(P, ix, y + 38 + (a4 ? 4 : 0), st);
      const sx2 = ix + iw - 28 * 3 + 0;
      s += stepBtn(P, sx2, y + 32 + (a4 ? 4 : 0), '−', off || q === 0) + t(P, { id: 'text-d', x: sx2 + 28, y: y + 34 + (a4 ? 4 : 0), w: 28, ta: 'center', size: 16, line: 24, c: off ? C.iron6 : C.iron, st: 'font-variant-numeric:tabular-nums;', h: String(q) }) + stepBtn(P, sx2 + 56, y + 32 + (a4 ? 4 : 0), '+', off);
      y += rh;
      if (last) s += rule(P, ix, y, iw, C.fog4);
    });
    s += t(P, { id: 'three-items', x: ix, y: y + 12, size: 13, line: 17, c: C.iron6, h: 'Three items' }) + t(P, { id: 'text-e', x: ix + iw - 90, y: y + 8, w: 90, ta: 'right', size: 24, line: 32, wt: 600, c: C.iron, st: 'font-variant-numeric:tabular-nums;', h: br ? '$140' : '$21' });
    s += button(P, ix, by, iw, 48, 'Choose a time');
  }
  // screen 2: pick up
  {
    const { b, oy, iw, ix, by } = screen(x2, 'po2');
    s += b;
    s += t(P, { id: 'pick-time', x: ix, y: oy + 44, w: iw, size: 24, line: 32, wt: 600, c: C.iron, h: 'Pick a time' });
    s += t(P, { id: 'text-f', x: ix, y: oy + 78, w: iw, size: 13, line: 17, c: C.iron6, html: br ? 'Pay in the shop.' : `Pay in the shop. Held until ${nm(P, '14:00')}.` });
    const dy = oy + 108, dw = Math.floor(iw / 3);
    ['Fri', 'Sat', 'Sun'].forEach((d, i) => {
      const on = i === 1, bx3 = ix + i * dw, bw3 = i === 2 ? iw - 2 * dw : dw;
      s += rect(P, { x: bx3, y: dy, w: bw3, h: 40, bg: on ? C.iron : undefined, bd: C.iron, st: 'box-sizing:border-box;' }) + t(P, { id: 'text-g', x: bx3, y: dy + 8, w: bw3, ta: 'center', size: 16, line: 24, wt: 600, c: on ? C.chalk : C.iron, h: d });
    });
    let y = dy + 56;
    (br ? SLOTS_N : SLOTS).forEach((sl, i) => {
      const on = i === 0, off = (br ? i === 2 : sl[2] === 'Closed'), lowS = !br && sl[2] === 'Busy';
      s += rule(P, ix, y, iw, C.fog4);
      s += rect(P, { x: ix, y: y + (sh - 20) / 2, w: 20, h: 20, bd: off ? C.fog4 : C.iron, bw: on ? 2 : 1, r: 10, st: 'box-sizing:border-box;' }) + (on ? rect(P, { x: ix + 5, y: y + (sh - 20) / 2 + 5, w: 10, h: 10, bg: C.iron, r: 5 }) : '');
      s += t(P, { id: 'text-h', x: ix + 32, y: y + (sh - 24) / 2, size: 16, line: 24, wt: 600, c: off ? C.iron6 : C.iron, html: br ? esc(sl) : `${nm(P, sl[0])} to ${nm(P, sl[1])}` });
      if (off || lowS) { const k2 = br ? 'Closed' : sl[2], c2 = C[STATUS[k2]], wd = k2 === 'Busy' ? 40 : 64; s += rect(P, { id: 'box', x: ix + iw - wd - 20, y: y + (sh - 14) / 2, w: 14, h: 14, html: icon(k2, c2) }) + t(P, { id: 'text-i', x: ix + iw - wd, y: y + (sh - 17) / 2, w: wd, ta: 'right', size: 13, line: 17, wt: 600, c: c2, h: k2 }); }
      y += sh;
    });
    s += rule(P, ix, y, iw, C.fog4);
    s += t(P, { id: 'three-items-b', x: ix, y: y + 12, size: 13, line: 17, c: C.iron6, h: 'Three items' }) + t(P, { id: 'text-j', x: ix + iw - 90, y: y + 8, w: 90, ta: 'right', size: 24, line: 32, wt: 600, c: C.iron, st: 'font-variant-numeric:tabular-nums;', h: br ? '$140' : '$21' });
    s += button(P, ix, by, iw, 48, 'Book now');
  }
  // the two states beside the screens
  const rx = a4 ? m : x2 + pw + 56, rw = a4 ? Math.floor((g.inner - 2 * 24) / 3) : g.right - rx, ry = a4 ? 800 : 140, rowH = a4 ? 0 : 168;
  const blocks = [
    ['Focus ring', `${br ? 'A dark' : 'A Iron'} ring, ${nm(P, '2 px')} wide and ${nm(P, '2 px')} off the edge, on any control the keyboard reaches.`, (sx, sy) => rect(P, { x: sx - 4 + (a4 ? 0 : rw - 128 - 4), y: sy - 4, w: 136, h: 48, bd: C.iron, bw: 2, st: 'box-sizing:border-box;' }) + button(P, sx + (a4 ? 0 : rw - 128 - 4), sy, 128, 40, 'Place order')],
    ['Disabled', 'A greyed control says why, in words. It is never the only cue, and it never takes focus.', (sx, sy) => button(P, sx + (a4 ? 0 : rw - 128 - 4), sy, 128, 40, 'Closed', { off: true })],
    ['Status', 'For the web booking only. Each state is an icon and a word, never colour alone.', (sx, sy) => ['Open', 'Busy', 'Closed'].reduce((a, k2, i) => a + statusTag(P, sx + (a4 ? 0 : rw - 198 - 4) + [0, 68, 124][i], sy - 1, k2), '')],
  ];
  blocks.forEach(([key, body, sample], i) => {
    const bx2 = a4 ? rx + i * (rw + 24) : rx, by2 = a4 ? ry : ry + i * rowH;
    s += rule(P, bx2, by2, rw);
    s += t(P, { id: 'text-k', x: bx2, y: by2 + 12, size: 16, line: 24, wt: 600, c: C.iron, h: key });
    s += sample(a4 ? bx2 : bx2 + 4, by2 + (a4 ? 52 : 12 + 4));
    s += t(P, { id: 'text-l', x: bx2, y: by2 + (a4 ? 104 : 60), w: rw, size: 16, line: 24, c: C.iron, st: 'text-wrap:pretty;', html: body });
  });
  return frame(P, s);
});

// ================================================================== newsletter
// The email at its real width, 600 px: the client's header (sender, subject, preheader), a bar with the mark, a heading, five items and one button. Wide: the column runs off the
// foot line and the rules for it stand beside. A4: the column ends in its footer with labels beside, the rules in three columns below.
const MAIL = [['Business cards', '$48', '10:40'], ['Letterhead', '$62', '09:50'], ['Swing tags', '$28', '09:15'], ['Tote bag', '$9.40', '11:30'], ['Poster, A2', '$32', '10:05']];
const MAIL_N = [['New this month', '', 'An example story, in one line.'], ['Behind the work', '', 'How it was made, step by step.'], ['Dates to keep', '', 'Two events and where they are.'], ['From our readers', '', 'A question, answered.'], ['Before you go', '', 'What is coming next month.']];
// the largest size, from `max`, at which the brand's name sets on one line
const oneLine = (th, w, max) => { let z = max; while (z > 12 && measure(th.brand.name, faceFor(th, 'body', 600), z) > w) z--; return z; };
export const newsletter = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, W = 600, x0 = m, y0 = a4 ? 200 : 148, rh = a4 ? 58 : 46, pad = 24, iw = W - 2 * pad, ix = x0 + pad;
  const subject = br ? th.brand.name : 'Five jobs, done by 17:00 on Friday';
  const pre = br ? '' : 'Open from 09:00, closed 17:00. Last week’s times are inside.';
  let s = head(P, th, 'newsletter', a4 ? g.inner : 1184), y = y0;
  // the width, measured above the column
  s += rect(P, { x: x0, y: y0 - 14, w: W, h: 1, bg: C.iron, cls: 'hl' }) + rect(P, { x: x0, y: y0 - 19, w: 1, h: 11, bg: C.iron, cls: 'hl' }) + rect(P, { x: x0 + W - 1, y: y0 - 19, w: 1, h: 11, bg: C.iron, cls: 'hl' });
  s += lab(P, { id: 'label', x: x0 + W + 12, y: y0 - 23, c: C.iron, wt: 400, html: nm(P, '600 px') });
  // the email: Chalk, a Iron edge on three sides (the fourth is the page)
  const bodyH = a4 ? 842 - y0 : 84 + 48 + 16 + 38 + 5 * rh + 20 + 48 + 24;
  s += rect(P, { x: x0, y: y0, w: W, h: bodyH, bg: C.chalk, st: `border:1px solid ${C.iron};box-sizing:border-box;` });
  // the client's header
  s += t(P, { id: 'all.name', x: ix, y: y + 12, size: 13, line: 17, wt: 600, c: C.iron6, h: th.brand.name });
  s += t(P, { id: 'subject', x: ix, y: y + 30, w: iw, size: br ? oneLine(th, iw, 16) : 16, line: 24, wt: 600, c: C.iron, h: subject });
  if (br) s += rect(P, { x: ix, y: y + 59, w: iw * 0.7, h: 7, bg: C.fog4 });
  else s += t(P, { id: 'text', x: ix, y: y + 54, w: iw, size: 13, line: 17, c: C.iron6, html: br ? esc(pre) : `Open from ${nm(P, '09:00')}, closed ${nm(P, '17:00')}. Last week’s times are inside.` });
  y += 84;
  // the bar and the heading
  s += rect(P, { x: x0, y, w: W, h: 48, bg: C.iron }) + placeMark(P, th, x0 + pad + markW(th, 20) / 2, y + 14, 20, C.chalk, 'nl', false);
  s += t(P, { id: 'text-b', x: x0 + W - pad - 160, y: y + 15, w: 160, ta: 'right', size: 13, line: 17, wt: 600, c: C.chalk, h: br ? 'The email' : 'Friday studio note' });
  y += 48 + (a4 ? 24 : 16);
  s += t(P, { id: 'name', x: ix, y, w: iw, size: br ? oneLine(th, iw, 24) : 24, line: 32, wt: 600, c: C.iron, h: br ? th.brand.name : 'Done by 17:00' });
  const headY = y;
  y += 32 + (a4 ? 12 : 6);
  const itemsY = y;
  // five items: name, price, then when it was done last Friday
  (br ? MAIL_N : MAIL).forEach(([name, price, at], i) => {
    s += rule(P, ix, y, iw, C.fog4);
    const ty = a4 ? 6 : 4;
    if (br) { s += rect(P, { x: ix, y: y + ty + 8, w: iw * (0.5 - (i % 3) * 0.08), h: 8, bg: C.iron }) + rect(P, { x: ix, y: y + (a4 ? 34 : 27) + 5, w: iw * (0.8 - (i % 2) * 0.12), h: 7, bg: C.fog4 }); y += rh; return; }
    s += t(P, { id: 'text-c', x: ix, y: y + ty, w: iw - 90, size: 16, line: 24, wt: 600, c: C.iron, h: name });
    s += t(P, { id: 'price', x: ix + iw - 80, y: y + ty, w: 80, ta: 'right', size: 16, line: 24, wt: 600, c: C.iron, st: 'font-variant-numeric:tabular-nums;', h: price });
    s += t(P, { id: 'text-d', x: ix, y: y + (a4 ? 34 : 27), size: 13, line: 17, c: C.iron6, html: br ? esc(at) : `Done ${nm(P, at)} last Friday` });
    y += rh;
  });
  s += rule(P, ix, y, iw, C.fog4); y += 20;
  s += rect(P, { x: ix, y, w: 240, h: 48, bg: C.iron }) + (br ? '' : t(P, { id: 'book-studio-hour', x: ix, y: y + 12, w: 240, ta: 'center', size: 16, line: 24, wt: 600, c: C.chalk, h: 'Book a studio hour' }));
  const btnY = y; y += 48 + 24;
  let footY = y;
  if (a4) {
    s += t(P, { id: 'text-e', x: ix, y, w: iw, size: 13, line: 17, c: C.iron6, h: br ? 'You are getting this because you asked for our emails.' : 'You are getting this because you asked for the studio note in the shop.' });
    s += t(P, { id: 'unsubscribe', x: ix, y: y + 22, size: 13, line: 17, wt: 600, c: C.iron, st: 'text-decoration:underline;', h: 'Unsubscribe' });
  }
  // labels beside the column, each on a short leader at the card's edge
  {
    const lx = x0 + W + 14;
    const ticks = [[y0 + 12, 'Header'], [y0 + 84 + 14, 'Bar'], [a4 ? headY + 16 : headY + 8, 'Heading'], [itemsY + 2 * rh, 'Items'], [btnY + 14, 'Button']];
    if (a4) ticks.push([footY + 8, 'Footer']);
    ticks.forEach(([ly, k]) => {
      s += rect(P, { x: x0 + W, y: ly + 8, w: a4 ? 10 : 12, h: 1, bg: C.iron, cls: 'hl' }) + t(P, { id: 'text-f', x: lx, y: ly, size: 13, line: 17, wt: 600, c: C.iron6, h: k });
    });
  }
  // the rules for the email
  const rules = [
    ['Subject line', `Under ${nm(P, '45')} characters, so a phone shows all of it. Lead with what changed.`],
    ['Preheader', `Between ${nm(P, '40')} and ${nm(P, '90')} characters. It finishes the subject’s thought, then stops.`],
    ['Items and button', `A name and one short line. One ${br ? 'dark' : 'Iron'} button, the only link above the footer.`],
  ];
  if (a4) {
    const cw = Math.floor((g.inner - 2 * 24) / 3);
    rules.forEach(([k, html], i) => { s += note(P, m + i * (cw + 24), 872, cw, k, html); });
  } else {
    const rx = x0 + W + 112, rw = g.right - rx;
    const four = [rules[0], rules[1], ['Items', rules[2][1].split(' One ')[0]], ['Button', `One ${br ? 'dark' : 'Iron'} button with ${br ? 'light' : 'Chalk'} text, and the only link in the body.`]];
    four.forEach(([k, html], i) => { s += note(P, rx, 148 + i * 128, rw, k, html); });
  }
  return frame(P, s);
});

