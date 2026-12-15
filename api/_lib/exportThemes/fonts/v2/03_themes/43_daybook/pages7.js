// Daybook, batch P5 (Pro pages): uniform, preorder, newsletter, photos. Four more real objects: garments on a rail, an order-ahead screen on a phone, the email at its real width,
// drawn photo frames with their briefs. Each page branches on theme.source: a customer's book prints its own name, colours and mark with neutral slots in place of Marlow Studio's
// sample. Four type sizes a page at most (48, 24, 16, 13). Mono only on a literal value (a time, a size, a price); every word beside it is Instrument Sans.
// Layout families: uniform is garments on a rail, preorder a phone with notes, newsletter a cropped email column, photos unequal frames. The tag stays the folio (no second one).
import { t, frame, page, C, rect, esc, num, lab, ratio } from './tokens.js';
import { cpMark } from './pages3.js';

const NBSP = ' ';
const TITLES = { uniform: 'Aprons, tees, name badges', preorder: 'Order ahead for tomorrow', newsletter: 'The Saturday bake list', photos: 'Photographs and their words' };
const NEUTRAL = { uniform: 'Uniform', preorder: 'Ordering ahead', newsletter: 'The email', photos: 'Photographs and their words' };
const title = (th, id) => (th.source ? NEUTRAL[id] : TITLES[id]);
const head = (P, th, id, w) => t(P, { f: 'd', x: P.g.margin, y: 56, w, size: 48, line: 52, c: C.rye, st: 'text-wrap:balance;', h: title(th, id) });
const svgBox = (P, x, y, w, h, inner) => rect(P, { x, y, w, h, html: `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block;overflow:visible">${inner}</svg>` });
const rule = (P, x, y, w, c = C.rye) => rect(P, { x, y, w, h: 1, bg: c, cls: 'hl' });
const drawMark = (th, h, fg, id, role = true) => (th.source ? `<div data-nocheck>${th.hooks.mark(h, fg, fg, id).replace('<svg ', role ? '<svg data-role="mark" ' : '<svg ')}</div>` : cpMark(h, fg, role));
const markW = (th, h) => (th.source ? h : h * 3);
const R = Math.round;
const nm = (P, v) => num(P, v.replace(/ /g, NBSP));
const note = (P, x, y, w, key, html) => rule(P, x, y, w) + t(P, { x, y: y + 12, size: 16, line: 24, wt: 600, c: C.rye, h: key }) + t(P, { x, y: y + 36, w, size: 16, line: 24, c: C.rye, st: 'text-wrap:pretty;', html });
const placeMark = (P, th, cx, y, h, fg, id, role) => rect(P, { x: R(cx - markW(th, h) / 2), y: R(y), w: markW(th, h), h, html: drawMark(th, h, fg, id, role) });

// ================================================================== uniform
// Garments hang from one rail, drawn at one scale: a Iron apron, a Chalk tee. The name badge is drawn far larger, on its own lanyard, so its type reads.
// Base units are a garment at 0.36 px per mm (apron 900 mm = 324); k scales the whole drawing. Wide: three columns. A4: apron and tee across, the badge below on a second rail.
export const uniform = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, k = br ? (a4 ? 1.3 : 1.25) : a4 ? 1.23 : 0.914, D = 24;
  const sw = (n) => `<g transform="scale(${k})" stroke-width="1">${n}</g>`;
  const ln = (c, w = 1) => `fill="none" stroke="${c}" stroke-width="${w}" vector-effect="non-scaling-stroke"`;
  let s = head(P, th, 'uniform', a4 ? g.inner : 1184);
  const railY = a4 ? 212 : 158;
  const colA = a4 ? 300 : 300, colT = br ? R(288 * k) : a4 ? 370 : 380, gapC = a4 ? g.inner - colA - colT : 32;
  const xA = m, xT = br ? (a4 ? m : m + 80) : m + colA + gapC;   // a customer's book has no apron: the tee and the badge only, both larger
  const wall = (x0, w, y) => rect(P, { x: x0, y, w, h: 4, bg: C.rye }) + rect(P, { x: x0, y: y - 12, w: 6, h: 28, bg: C.rye }) + rect(P, { x: x0 + w - 6, y: y - 12, w: 6, h: 28, bg: C.rye });
  s += wall(m, g.inner, railY);
  // apron: strap over a peg, bib, skirt, a pocket seam
  const cxA = 112, aW = R(224 * k), aH = R((D + 324 + 2) * k), aX = R(xA + (colA - aW) / 2), aY = railY + 4;
  const apron = `<path d="M${cxA} 0V${D + 10}" ${ln(C.rye, 2)}/><path d="M${cxA - 40} ${D + 64}L${cxA} ${D + 10}L${cxA + 40} ${D + 64}" ${ln(C.rye, 4)}/>`
    + `<g transform="translate(0 ${D})"><path fill="${C.rye}" d="M${cxA - 46} 64H${cxA + 46}C${cxA + 46} 96 ${cxA + 64} 108 ${cxA + 68} 124L${cxA + 108} 148V324H${cxA - 108}V148L${cxA - 68} 124C${cxA - 64} 108 ${cxA - 46} 96 ${cxA - 46} 64Z"/>`
    + `<path d="M${cxA - 68} 128H${cxA + 68}M${cxA - 72} 214H${cxA + 72}V286H${cxA - 72}Z" ${ln(C.rye6)}/></g>`;
  if (!br) s += svgBox(P, aX, aY, aW, aH, sw(apron));
  if (!br) s += placeMark(P, th, aX + cxA * k, aY + (D + 74) * k, R(18 * k), C.flour, 'ap', false);
  // tee: neck, shoulders, angled sleeves, body, a hem stitch
  const cxT = 144, tW = R(288 * k), tH = R((D + 238) * k), tX = R(xT + (colT - tW) / 2), tY = railY + 4;
  const tee = `<path d="M${cxT} 0V${D + 12}" ${ln(C.rye, 2)}/><g transform="translate(0 ${D})"><path fill="${C.flour}" stroke="${C.rye}" stroke-width="1" vector-effect="non-scaling-stroke" d="M${cxT - 26} 6L${cxT - 90} 20L${cxT - 140} 74L${cxT - 112} 100L${cxT - 94} 84V234H${cxT + 94}V84L${cxT + 112} 100L${cxT + 140} 74L${cxT + 90} 20L${cxT + 26} 6Q${cxT} 32 ${cxT - 26} 6Z"/>`
    + `<path d="M${cxT - 28} 8Q${cxT} 40 ${cxT + 28} 8M${cxT - 94} 222H${cxT + 94}" ${ln(C.fridge4)}/></g>`;
  s += svgBox(P, tX, tY, tW, tH, sw(tee));
  s += placeMark(P, th, tX + (cxT + 48) * k, tY + (D + 46) * k, R(12 * k), C.rye, 'tee', true);
  // dimensions in px at the drawing's scale
  const dimV = (x, y, h) => rect(P, { x, y, w: 1, h, bg: C.rye, cls: 'hl' }) + rect(P, { x: x - 5, y, w: 11, h: 1, bg: C.rye, cls: 'hl' }) + rect(P, { x: x - 5, y: y + h, w: 11, h: 1, bg: C.rye, cls: 'hl' });
  const dimH = (x, y, w) => rect(P, { x, y, w, h: 1, bg: C.rye, cls: 'hl' }) + rect(P, { x, y: y - 5, w: 1, h: 11, bg: C.rye, cls: 'hl' }) + rect(P, { x: x + w, y: y - 5, w: 1, h: 11, bg: C.rye, cls: 'hl' });
  if (!br) s += dimV(aX + aW + 8, aY + D * k, R(324 * k)) + lab(P, { x: aX + aW + 20, y: aY + D * k + R(162 * k) - 8, c: C.rye, wt: 400, html: nm(P, '900 mm') });
  const teeBot = tY + (D + 238) * k + 14;
  s += dimH(tX + R(2 * k), teeBot, R(280 * k)) + lab(P, { x: tX, y: teeBot + 10, w: tW, ta: 'center', c: C.rye, wt: 400, html: nm(P, '800 mm') });
  // the badge, on a lanyard: far larger than the garments
  const bW = br ? (a4 ? 420 : 480) : 375, bH = br ? (a4 ? 168 : 192) : 150, bx = a4 ? m : g.right - bW - 84, bRail = a4 ? (br ? 700 : 780) : railY, by = bRail + (a4 ? 60 : 104);
  if (a4) s += wall(m, g.inner, bRail);
  s += rect(P, { x: bx + bW / 2 - 1, y: bRail + 4, w: 2, h: by - bRail - 4 - 14, bg: C.rye }) + rect(P, { x: bx + bW / 2 - 14, y: by - 18, w: 28, h: 18, bg: C.rye });
  s += rect(P, { x: bx, y: by, w: bW, h: bH, bg: C.flour, bd: C.rye, bw: 3, st: 'box-sizing:border-box;' });
  const bm = br ? (a4 ? 48 : 56) : 30;
  s += rect(P, { x: bx + 24, y: by + 24, w: 90, h: bm, html: drawMark(th, bm, C.rye, 'bd') }).replace(/width:90px/, `width:${markW(th, bm)}px`);
  s += t(P, { x: bx + 24, y: by + (br ? bH - (a4 ? 84 : 84) : 70), w: bW - 48, size: 24, line: 32, wt: 600, c: C.rye, h: br ? 'First name' : 'Ines' });
  s += t(P, { x: bx + 24, y: by + (br ? bH - 44 : 110), w: bW - 48, size: 13, line: 17, wt: 600, c: C.rye6, h: br ? 'Role' : 'Head baker' });
  s += dimH(bx, by + bH + 18, bW) + lab(P, { x: bx, y: by + bH + 28, w: bW, ta: 'center', c: C.rye, wt: 400, html: `${nm(P, '75 mm')}. Drawn larger than the garments.` });   // FX2c: the sentence rides on the dimension, so the note stays two lines clear of the tag
  s += dimV(bx + bW + 14, by, bH) + lab(P, { x: bx + bW + 26, y: by + bH / 2 - 8, c: C.rye, wt: 400, html: nm(P, '30 mm') });
  // a spec line under each
  const sy = a4 ? (br ? railY + 96 : 656) : br ? 552 : 504, L = br ? 'light' : 'Chalk', Dk = br ? 'dark' : 'Iron';
  if (!br) s += note(P, xA, sy, colA - 8, 'Apron', `${Dk} cotton drill. The ${L} mark sits on the bib, ${nm(P, '150 mm')} wide.`);
  const tnx = br && a4 ? xT + colT + 48 : xT;
  s += note(P, tnx, sy, br && a4 ? g.right - tnx : a4 ? colT : 340, 'Tee', `${L} cotton, ${nm(P, '180 gsm')}. The ${Dk} mark sits on the left chest, ${nm(P, '100 mm')} wide.`);
  s += note(P, a4 ? bx + bW + 84 : bx, a4 ? by : sy, a4 ? g.right - bx - bW - 84 : bW, 'Name badge', `${L} with a ${Dk} edge. The mark is ${nm(P, "18 mm")} wide, then the name, then the role.`);
  return frame(P, s);
});

// ================================================================== preorder
// The order-ahead flow as two phone screens: choose (items with steppers, status as icon and word) and pick up (a day picker over one column of ruled radio rows).
// Right: the focus ring and the disabled state, drawn as live controls. Status colours are the web order's three tokens; Flare never appears (the tag is the folio).
const STATUS = { Fresh: 'fresh', Low: 'low', 'Sold out': 'sold' };
const icon = (kind, c, s = 14) => {
  const body = kind === 'Fresh' ? `<path d="M4.2 7.4L6.2 9.4L9.9 5" fill="none" stroke="${c}" stroke-width="1.5"/>` : kind === 'Low' ? `<path d="M4 7H10" fill="none" stroke="${c}" stroke-width="1.5"/>` : `<path d="M4.6 4.6L9.4 9.4M9.4 4.6L4.6 9.4" fill="none" stroke="${c}" stroke-width="1.5"/>`;
  return `<svg width="${s}" height="${s}" viewBox="0 0 14 14" style="display:block"><circle cx="7" cy="7" r="6.25" fill="none" stroke="${c}" stroke-width="1.5"/>${body}</svg>`;
};
const statusTag = (P, x, y, kind) => { const c = C[STATUS[kind]]; return rect(P, { x, y: y + 1.5, w: 14, h: 14, html: icon(kind, c) }) + t(P, { x: x + 20, y, size: 13, line: 17, wt: 600, c, h: kind }); };
const ITEMS = [['Country sourdough', '$9.40', 'Fresh', 1], ['Iron and caraway', '$12', 'Low', 0], ['Cardamom bun', '$5.80', 'Fresh', 2], ['Salmon pie', '$9.80', 'Sold out', 0]];
const ITEMS_N = [['Item one', 'Price', 'Fresh', 1], ['Item two', 'Price', 'Low', 0], ['Item three', 'Price', 'Fresh', 2], ['Item four', 'Price', 'Sold out', 0]];
const SLOTS = [['07:00', '08:00', ''], ['08:00', '09:00', 'Low'], ['09:00', '10:00', 'Sold out'], ['10:00', '11:00', '']];
const SLOTS_N = ['First slot', 'Second slot', 'Third slot', 'Fourth slot'];
const phone = (P, x, y, w, h) => rect(P, { x, y, w, h, bg: C.rye, r: 36 }) + rect(P, { x: x + 6, y: y + 6, w: w - 12, h: h - 12, bg: C.flour, r: 30 }) + rect(P, { x: R(x + w / 2 - 32), y: y + 16, w: 64, h: 18, bg: C.rye, r: 9 });
const button = (P, x, y, w, h, label, o = {}) => rect(P, { x, y, w, h, bg: o.off ? undefined : C.rye, bd: o.off ? C.fridge4 : undefined, st: 'box-sizing:border-box;' })
  + t(P, { x, y: y + (h - 24) / 2, w, ta: 'center', size: 16, line: 24, wt: 600, c: o.off ? C.rye6 : C.flour, h: label });
const stepBtn = (P, x, y, glyph, off) => rect(P, { x, y, w: 28, h: 28, bd: off ? C.fridge4 : C.rye, st: 'box-sizing:border-box;' }) + t(P, { x, y: y + 2, w: 28, ta: 'center', size: 16, line: 24, wt: 600, c: off ? C.rye6 : C.rye, h: glyph });
export const preorder = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, pw = a4 ? 336 : 320, ph = a4 ? 560 : 524, py = a4 ? 192 : 136, rh = a4 ? 68 : 64, sh = a4 ? 56 : 48;
  const x1 = m, x2 = m + pw + (a4 ? g.inner - 2 * pw : 32), items = br ? ITEMS_N : ITEMS;
  let s = head(P, th, 'preorder', a4 ? g.inner : 1184);
  const screen = (sx, id) => {
    const ox = sx + 6, oy = py + 6, iw = pw - 12 - 32, ix = ox + 16;
    let b = phone(P, sx, py, pw, ph);
    b += placeMark(P, th, ix + (markW(th, 16) / 2), oy + 11, 16, C.rye, id, true);
    return { b, ox, oy, iw, ix, by: py + ph - 6 - 20 - 48 };
  };
  // screen 1: choose
  {
    const { b, oy, iw, ix, by } = screen(x1, 'po1');
    s += b;
    s += t(P, { x: ix, y: oy + 44, w: iw, size: 24, line: 32, wt: 600, c: C.rye, h: br ? 'Your order' : 'Tomorrow’s order' });
    s += t(P, { x: ix, y: oy + 78, w: iw, size: 13, line: 17, c: C.rye6, html: br ? 'Opening hours go here.' : `Open from ${nm(P, '07:00')}, sold out by ${nm(P, '14:00')}.` });
    let y = oy + 108;
    items.forEach(([name, price, st, q], i) => {
      const off = st === 'Sold out', last = i === items.length - 1;
      s += rule(P, ix, y, iw, C.fridge4);
      s += t(P, { x: ix, y: y + 8, w: iw - 70, size: 16, line: 24, wt: 600, c: off ? C.rye6 : C.rye, h: name });
      s += t(P, { x: ix + iw - 64, y: y + 8, w: 64, ta: 'right', size: 16, line: 24, wt: 600, c: off ? C.rye6 : C.rye, st: 'font-variant-numeric:tabular-nums;', h: price });
      s += statusTag(P, ix, y + 38 + (a4 ? 4 : 0), st);
      const sx2 = ix + iw - 28 * 3 + 0;
      s += stepBtn(P, sx2, y + 32 + (a4 ? 4 : 0), '−', off || q === 0) + t(P, { x: sx2 + 28, y: y + 34 + (a4 ? 4 : 0), w: 28, ta: 'center', size: 16, line: 24, c: off ? C.rye6 : C.rye, st: 'font-variant-numeric:tabular-nums;', h: String(q) }) + stepBtn(P, sx2 + 56, y + 32 + (a4 ? 4 : 0), '+', off);
      y += rh;
      if (last) s += rule(P, ix, y, iw, C.fridge4);
    });
    s += t(P, { x: ix, y: y + 12, size: 13, line: 17, c: C.rye6, h: 'Three items' }) + t(P, { x: ix + iw - 90, y: y + 8, w: 90, ta: 'right', size: 24, line: 32, wt: 600, c: C.rye, st: 'font-variant-numeric:tabular-nums;', h: br ? 'Price' : '$21' });
    s += button(P, ix, by, iw, 48, 'Choose a pickup time');
  }
  // screen 2: pick up
  {
    const { b, oy, iw, ix, by } = screen(x2, 'po2');
    s += b;
    s += t(P, { x: ix, y: oy + 44, w: iw, size: 24, line: 32, wt: 600, c: C.rye, h: 'Pick up' });
    s += t(P, { x: ix, y: oy + 78, w: iw, size: 13, line: 17, c: C.rye6, html: br ? 'Pay in the shop.' : `Pay in the shop. Held until ${nm(P, '14:00')}.` });
    const dy = oy + 108, dw = Math.floor(iw / 3);
    ['Fri', 'Sat', 'Sun'].forEach((d, i) => {
      const on = i === 1, bx3 = ix + i * dw, bw3 = i === 2 ? iw - 2 * dw : dw;
      s += rect(P, { x: bx3, y: dy, w: bw3, h: 40, bg: on ? C.rye : undefined, bd: C.rye, st: 'box-sizing:border-box;' }) + t(P, { x: bx3, y: dy + 8, w: bw3, ta: 'center', size: 16, line: 24, wt: 600, c: on ? C.flour : C.rye, h: d });
    });
    let y = dy + 56;
    (br ? SLOTS_N : SLOTS).forEach((sl, i) => {
      const on = i === 0, off = (br ? i === 2 : sl[2] === 'Sold out'), lowS = !br && sl[2] === 'Low';
      s += rule(P, ix, y, iw, C.fridge4);
      s += rect(P, { x: ix, y: y + (sh - 20) / 2, w: 20, h: 20, bd: off ? C.fridge4 : C.rye, bw: on ? 2 : 1, r: 10, st: 'box-sizing:border-box;' }) + (on ? rect(P, { x: ix + 5, y: y + (sh - 20) / 2 + 5, w: 10, h: 10, bg: C.rye, r: 5 }) : '');
      s += t(P, { x: ix + 32, y: y + (sh - 24) / 2, size: 16, line: 24, wt: 600, c: off ? C.rye6 : C.rye, html: br ? esc(sl) : `${nm(P, sl[0])} to ${nm(P, sl[1])}` });
      if (off || lowS) { const k2 = br ? 'Sold out' : sl[2], c2 = C[STATUS[k2]], wd = k2 === 'Low' ? 40 : 64; s += rect(P, { x: ix + iw - wd - 20, y: y + (sh - 14) / 2, w: 14, h: 14, html: icon(k2, c2) }) + t(P, { x: ix + iw - wd, y: y + (sh - 17) / 2, w: wd, ta: 'right', size: 13, line: 17, wt: 600, c: c2, h: k2 }); }
      y += sh;
    });
    s += rule(P, ix, y, iw, C.fridge4);
    s += t(P, { x: ix, y: y + 12, size: 13, line: 17, c: C.rye6, h: 'Three items' }) + t(P, { x: ix + iw - 90, y: y + 8, w: 90, ta: 'right', size: 24, line: 32, wt: 600, c: C.rye, st: 'font-variant-numeric:tabular-nums;', h: br ? 'Price' : '$21' });
    s += button(P, ix, by, iw, 48, 'Place order');
  }
  // the two states beside the screens
  const rx = a4 ? m : x2 + pw + 56, rw = a4 ? Math.floor((g.inner - 2 * 24) / 3) : g.right - rx, ry = a4 ? 800 : 140, rowH = a4 ? 0 : 168;
  const blocks = [
    ['Focus ring', `${br ? 'A dark' : 'A Iron'} ring, ${nm(P, '2 px')} wide and ${nm(P, '2 px')} off the edge, on any control the keyboard reaches.`, (sx, sy) => rect(P, { x: sx - 4 + (a4 ? 0 : rw - 128 - 4), y: sy - 4, w: 136, h: 48, bd: C.rye, bw: 2, st: 'box-sizing:border-box;' }) + button(P, sx + (a4 ? 0 : rw - 128 - 4), sy, 128, 40, 'Place order')],
    ['Disabled', 'A greyed control says why, in words. It is never the only cue, and it never takes focus.', (sx, sy) => button(P, sx + (a4 ? 0 : rw - 128 - 4), sy, 128, 40, 'Sold out', { off: true })],
    ['Status', 'For the web order only. Each state is an icon and a word, never colour alone.', (sx, sy) => ['Fresh', 'Low', 'Sold out'].reduce((a, k2, i) => a + statusTag(P, sx + (a4 ? 0 : rw - 198 - 4) + [0, 68, 124][i], sy - 1, k2), '')],
  ];
  blocks.forEach(([key, body, sample], i) => {
    const bx2 = a4 ? rx + i * (rw + 24) : rx, by2 = a4 ? ry : ry + i * rowH;
    s += rule(P, bx2, by2, rw);
    s += t(P, { x: bx2, y: by2 + 12, size: 16, line: 24, wt: 600, c: C.rye, h: key });
    s += sample(a4 ? bx2 : bx2 + 4, by2 + (a4 ? 52 : 12 + 4));
    s += t(P, { x: bx2, y: by2 + (a4 ? 104 : 60), w: rw, size: 16, line: 24, c: C.rye, st: 'text-wrap:pretty;', html: body });
  });
  return frame(P, s);
});

// ================================================================== newsletter
// The email at its real width, 600 px: the client's header (sender, subject, preheader), a bar with the mark, a heading, five items and one button. Wide: the column runs off the
// foot line and the rules for it stand beside. A4: the column ends in its footer with labels beside, the rules in three columns below.
const MAIL = [['Country sourdough', '$9.40', '10:40'], ['Iron and caraway', '$12', '09:50'], ['Baguette', '$5.20', '09:15'], ['Cardamom bun', '$5.80', '11:30'], ['Salmon pie', '$9.80', '10:05']];
const MAIL_N = [['Story one', '', 'One short line.'], ['Story two', '', 'One short line.'], ['Story three', '', 'One short line.'], ['Story four', '', 'One short line.'], ['Story five', '', 'One short line.']];
export const newsletter = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, W = 600, x0 = m, y0 = a4 ? 200 : 148, rh = a4 ? 58 : 46, pad = 24, iw = W - 2 * pad, ix = x0 + pad;
  const subject = br ? th.brand.name : 'Five bakes, out at 05:40 on Saturday';
  const pre = br ? '' : 'Open from 07:00, sold out by 14:00. Last week’s times are inside.';
  let s = head(P, th, 'newsletter', a4 ? g.inner : 1184), y = y0;
  // the width, measured above the column
  s += rect(P, { x: x0, y: y0 - 14, w: W, h: 1, bg: C.rye, cls: 'hl' }) + rect(P, { x: x0, y: y0 - 19, w: 1, h: 11, bg: C.rye, cls: 'hl' }) + rect(P, { x: x0 + W - 1, y: y0 - 19, w: 1, h: 11, bg: C.rye, cls: 'hl' });
  s += lab(P, { x: x0 + W + 12, y: y0 - 23, c: C.rye, wt: 400, html: nm(P, '600 px') });
  // the email: Chalk, a Iron edge on three sides (the fourth is the page)
  const bodyH = a4 ? 842 - y0 : 84 + 48 + 16 + 38 + 5 * rh + 20 + 48 + 24;
  s += rect(P, { x: x0, y: y0, w: W, h: bodyH, bg: C.flour, st: `border:1px solid ${C.rye};box-sizing:border-box;` });
  // the client's header
  s += t(P, { x: ix, y: y + 12, size: 13, line: 17, wt: 600, c: C.rye6, h: th.brand.name });
  s += t(P, { x: ix, y: y + 30, w: iw, size: 16, line: 24, wt: 600, c: C.rye, h: subject });
  if (br) s += rect(P, { x: ix, y: y + 59, w: iw * 0.7, h: 7, bg: C.fridge4 });
  else s += t(P, { x: ix, y: y + 54, w: iw, size: 13, line: 17, c: C.rye6, html: br ? esc(pre) : `Open from ${nm(P, '07:00')}, sold out by ${nm(P, '14:00')}. Last week’s times are inside.` });
  y += 84;
  // the bar and the heading
  s += rect(P, { x: x0, y, w: W, h: 48, bg: C.rye }) + placeMark(P, th, x0 + pad + markW(th, 20) / 2, y + 14, 20, C.flour, 'nl', false);
  s += t(P, { x: x0 + W - pad - 160, y: y + 15, w: 160, ta: 'right', size: 13, line: 17, wt: 600, c: C.flour, h: br ? 'The email' : 'Saturday bake list' });
  y += 48 + (a4 ? 24 : 16);
  s += t(P, { x: ix, y, w: iw, size: 24, line: 32, wt: 600, c: C.rye, h: br ? th.brand.name : 'Out of the oven at 05:40' });
  const headY = y;
  y += 32 + (a4 ? 12 : 6);
  const itemsY = y;
  // five items: name, price, then when it went last Saturday
  (br ? MAIL_N : MAIL).forEach(([name, price, at], i) => {
    s += rule(P, ix, y, iw, C.fridge4);
    const ty = a4 ? 6 : 4;
    if (br) { s += rect(P, { x: ix, y: y + ty + 8, w: iw * (0.5 - (i % 3) * 0.08), h: 8, bg: C.rye }) + rect(P, { x: ix, y: y + (a4 ? 34 : 27) + 5, w: iw * (0.8 - (i % 2) * 0.12), h: 7, bg: C.fridge4 }); y += rh; return; }
    s += t(P, { x: ix, y: y + ty, w: iw - 90, size: 16, line: 24, wt: 600, c: C.rye, h: name });
    s += t(P, { x: ix + iw - 80, y: y + ty, w: 80, ta: 'right', size: 16, line: 24, wt: 600, c: C.rye, st: 'font-variant-numeric:tabular-nums;', h: price });
    s += t(P, { x: ix, y: y + (a4 ? 34 : 27), size: 13, line: 17, c: C.rye6, html: br ? esc(at) : `Gone by ${nm(P, at)} last Saturday` });
    y += rh;
  });
  s += rule(P, ix, y, iw, C.fridge4); y += 20;
  s += rect(P, { x: ix, y, w: 240, h: 48, bg: C.rye }) + (br ? '' : t(P, { x: ix, y: y + 12, w: 240, ta: 'center', size: 16, line: 24, wt: 600, c: C.flour, h: 'Order for Saturday' }));
  const btnY = y; y += 48 + 24;
  let footY = y;
  if (a4) {
    s += t(P, { x: ix, y, w: iw, size: 13, line: 17, c: C.rye6, h: br ? 'You are getting this because you asked for our emails.' : 'You are getting this because you asked for the bake list in the shop.' });
    s += t(P, { x: ix, y: y + 22, size: 13, line: 17, wt: 600, c: C.rye, st: 'text-decoration:underline;', h: 'Unsubscribe' });
  }
  // labels beside the column, each on a short leader at the card's edge
  {
    const lx = x0 + W + 14;
    const ticks = [[y0 + 12, 'Header'], [y0 + 84 + 14, 'Bar'], [a4 ? headY + 16 : headY + 8, 'Heading'], [itemsY + 2 * rh, 'Items'], [btnY + 14, 'Button']];
    if (a4) ticks.push([footY + 8, 'Footer']);
    ticks.forEach(([ly, k]) => {
      s += rect(P, { x: x0 + W, y: ly + 8, w: a4 ? 10 : 12, h: 1, bg: C.rye, cls: 'hl' }) + t(P, { x: lx, y: ly, size: 13, line: 17, wt: 600, c: C.rye6, h: k });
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

// ================================================================== photos
// Four empty frames, drawn, never faked: each is a ratio (3:2, 4:5, 1:1, 16:9) with a thirds grid and a ring where the subject sits, beside its brief and the alt text that goes with it.
// Wide: a two by two diptych with the text in the middle. A4: four rows, the frame swapping sides. The alt text's length is counted from the string, so the page cannot print a wrong figure.
const SHOTS = [
  { ratio: [3, 2], cap: 224, at: [1, 2], name: 'Loaves on the rack', brief: 'Four loaves cooling on a wire rack, lit from the left by the window.', alt: 'Four round sourdough loaves on a wire rack, crusts dark and split.' },
  { ratio: [4, 5], at: [2, 1], name: 'Across the counter', brief: 'A hand passing a bun over the counter. No faces.', alt: 'A hand holds a cardamom bun in a paper bag across a timber counter.' },
  { ratio: [1, 1], at: [2, 2], name: 'The tray from above', brief: 'A bake tray shot straight down, buns in rows, baking paper showing.', alt: 'A bake tray of cardamom buns in even rows, seen from above.' },
  { ratio: [16, 9], cap: 224, at: [1, 1], name: 'The door before opening', brief: 'The shopfront with the lights on and the door still shut.', alt: 'A shopfront at dawn, warm light behind dark glass and the door still shut.' },
];
const SHOTS_N = [
  { name: 'Frame one', brief: 'Describe the shot: the subject, the light, who is in it.', alt: 'Write what is seen, in one sentence.' },
  { name: 'Frame two', brief: 'Describe the shot: the subject, the light, who is in it.', alt: 'Write what is seen, in one sentence.' },
  { name: 'Frame three', brief: 'Describe the shot: the subject, the light, who is in it.', alt: 'Write what is seen, in one sentence.' },
  { name: 'Frame four', brief: 'Describe the shot: the subject, the light, who is in it.', alt: 'Write what is seen, in one sentence.' },
];
export const photos = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, boxW = a4 ? 300 : 256, boxH = a4 ? 160 : 200, shots = SHOTS.map((s, i) => ({ ...s, ...(br ? SHOTS_N[i] : {}) }));
  let s = head(P, th, 'photos', a4 ? g.inner + 16 : 760);
  const frame1 = (x, y, o, n) => {
    const [rw, rh] = o.ratio, w = Math.min(a4 ? boxW : (o.cap || boxW), R(boxH * rw / rh)), h = R(w * rh / rw), fx = (k) => R((w * k) / 3), fy = (k) => R((h * k) / 3), [ax, ay] = o.at;
    const svg = `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" fill="${C.crumb100}" stroke="${C.rye}"/>`
      + `<path d="M${fx(1)} 1V${h - 1}M${fx(2)} 1V${h - 1}M1 ${fy(1)}H${w - 1}M1 ${fy(2)}H${w - 1}" fill="none" stroke="${C.crust400}" stroke-width="1"/>`
      + `<circle cx="${fx(ax)}" cy="${fy(ay)}" r="12" fill="none" stroke="${C.rye}" stroke-width="2"/><circle cx="${fx(ax)}" cy="${fy(ay)}" r="3" fill="${C.rye}"/>`;
    return { w, h, html: svgBox(P, x, y, w, h, svg)
      + t(P, { x: x + w - 64, y: y + h - 24, w: 56, ta: 'right', size: 13, line: 17, c: C.rye6, html: br && !o.ratio ? '' : nm(P, `${rw}:${rh}`) }) };
  };
  const words = (x, y, w, o) => {
    let b = t(P, { x, y, w, size: 16, line: 24, wt: 600, c: C.rye, h: o.name });
    b += lab(P, { x, y: y + 30, c: C.rye6, h: 'Brief' });
    b += t(P, { x, y: y + 48, w, size: 16, line: 24, c: C.rye, st: 'text-wrap:pretty;', h: o.brief });
    const bl = Math.ceil(o.brief.length * 6.9 / w), al = Math.ceil(o.alt.length * 6.9 / w);
    const by = y + 48 + 24 * bl + 10;
    b += lab(P, { x, y: by, c: C.rye6, html: `Alt text, ${nm(P, String(o.alt.length))} characters` });
    b += t(P, { x, y: by + 18, w, size: 16, line: 24, c: C.rye, st: 'text-wrap:pretty;', h: o.alt });
    words.h = 48 + 24 * bl + 10 + 18 + 24 * al;
    return b;
  };
  // returns the row's markup and its height (the taller of frame and words), so rows can be stacked on a fixed gap
  const place = (i, bx, by, textRight, tx, tw) => {
    const o = shots[i], f = frame1(0, 0, br ? { ...o, ratio: o.ratio || [3, 2] } : o, i + 1), fx = textRight ? bx : bx + boxW - f.w;
    const fr = frame1(fx, by, o, i + 1);
    const html = fr.html + words(tx, by, tw, o);
    place.h = Math.max(fr.h, words.h);
    return html;
  };
  // the alt text rules, beside the headline (A4: in a row below it)
  const rules = [['Lead with what is seen.'], ['Leave out “image\u00a0of” and “photo\u00a0of”.'], [`Stay under ${nm(P, '125')} characters.`, true]];
  if (a4) {
    // the three rules as one line, then four rows on a fixed 28 px gap
    s += t(P, { x: m, y: 190, w: g.inner, size: 16, line: 24, c: C.rye, html: rules.map(([txt, h]) => (h ? txt : esc(txt))).join(' ') });
    let y = 238;
    for (let i = 0; i < 4; i++) {
      const right = i % 2 === 1;
      s += place(i, right ? g.right - boxW : m, y, !right, right ? m : m + boxW + 32, g.inner - boxW - 32);
      y += place.h + 28;
    }
  } else {
    s += lab(P, { x: 864, y: 60, c: C.rye6, h: 'Alt text rules' });
    rules.forEach(([txt, h], i) => { s += t(P, { x: 864, y: 82 + i * 28, w: g.right - 864, size: 16, line: 24, c: C.rye, html: h ? txt : esc(txt) }); });
    const cw = 568, ty = [192, 408];
    for (let i = 0; i < 4; i++) {
      const row = i < 2 ? 0 : 1, leftCell = i % 2 === 0, cx = leftCell ? m : m + cw + 48;
      s += place(i, leftCell ? cx : cx + cw - boxW, ty[row], leftCell, leftCell ? cx + boxW + 24 : cx, cw - boxW - 24);
    }
  }
  return frame(P, s);
});
