// Daybook, batch 2 (CP3 fix round): type, menu-board, socials (the last three Free pages). Same conventions as pages1.js: every page branches on theme.source,
// so a customer's book prints its own faces and neutral slots in place of Cold Prove's bakery sample. Four type sizes a page at most (48, 24, 16, 13).
// Mono only on a literal value (a size, a file name, a figure); every word beside it is Instrument Sans.
import { t, frame, page, C, hair, rect, esc, num, lab, tagPos } from './tokens.js';
import { MENU_FILES } from './menufiles.js';

const TITLES = { type: 'Anybody leads, sans reads', 'menu-board': 'Today’s board', socials: 'Sold out is a post' };
const NEUTRAL_TITLES = { type: 'The typefaces', 'menu-board': 'The menu board', socials: 'Posts' };
const head = (P, th, id) => t(P, { f: 'd', x: P.g.margin, y: 56, w: P.g.inner, size: 48, line: 52, c: C.rye, h: th.source ? NEUTRAL_TITLES[id] : TITLES[id] });
const money = (P, o, price) => t(P, { ...o, size: 24, line: 32, wt: 600, st: 'font-variant-numeric:tabular-nums;', html: `<span data-role="money" style="font-variant-numeric:tabular-nums">${esc(price)}</span>` });

// ================================================================== type
// Three unequal bands, one per face: the family's name is the biggest thing in its band. Right (or below): the Font Pair, set on a paper bag.
export const type = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, info = th.faceInfo.slice(0, 3), n = info.length;
  const y0 = a4 ? 176 : 144, T = a4 ? 504 : 456, bw = a4 ? g.inner : 700;
  const fr = n === 3 ? [0.46, 0.27, 0.27] : n === 2 ? [0.6, 0.4] : [1];
  const hs = fr.map((f) => Math.round(T * f));
  hs[n - 1] += T - hs.reduce((a, b) => a + b, 0);
  const first = (stack) => stack.replace(/["']/g, '').split(',')[0].trim();
  const kindOf = (f) => (f.family === first(th.fonts.display) ? 'display' : f.family === first(th.fonts.mono) && f.family !== first(th.fonts.body) ? 'mono' : 'body');
  const weightOf = (f, kind) => (kind === 'display' ? th.type.displayWeight : /\b600\b/.test(f.weights) ? 600 : 400);
  const famCss = (f, kind) => `font-family:'${f.family}', ${kind === 'mono' ? 'monospace' : 'sans-serif'};`;
  let s = head(P, th, 'type'), by = y0;
  info.forEach((f, i) => {
    const kind = kindOf(f), wt = weightOf(f, kind), k = kind === 'display' ? (br ? 0.62 : 0.85) : kind === 'mono' ? 0.6 : 0.56;
    let size = i === 0 ? 96 : 48;
    if (f.family.length * k * size > bw - 24) size = 48;
    const nl = size === 96 ? 96 : 48, top = by + (size === 96 ? 22 : 10), ry = top + nl + 6;   // a 96 px specimen starts 20 px under its rule
    s += hair(P, m, by, bw);
    s += t(P, { f: kind === 'display' ? 'd' : kind === 'mono' ? 'm' : 'b', x: m, y: top, size, line: nl, wt, c: C.rye, h: f.family, st: famCss(f, kind) });
    s += t(P, { x: m, y: ry, w: 320, size: 16, wt: 600, c: C.rye, h: f.role });
    s += lab(P, { x: m, y: ry + 24, w: 320, h: `${f.weights}. ${f.source}` });
    const lines = i === 0 && kind === 'display' ? [th.chars[0].slice(0, Math.ceil(th.chars[0].length / 2)), th.chars[0].slice(Math.ceil(th.chars[0].length / 2)), th.chars[2]] : [th.chars[1], th.chars[2]];
    s += t(P, { f: kind === 'mono' ? 'm' : 'b', x: m + 340, y: ry, w: bw - 340, size: 16, line: 24, c: C.rye, st: famCss(f, kind) + `font-weight:${kind === 'display' ? th.type.displayWeight : 400};`, html: lines.map(esc).join('<br>') });
    by += hs[i];
  });
  s += hair(P, m, by, bw);
  // the Font Pair: the display over the text face, with the sizes and the licence, printed on a Crumb paper bag (the fold is Crumb 200)
  const dispF = info.find((f) => kindOf(f) === 'display') || info[0], bodyF = info.find((f) => kindOf(f) === 'body') || info[info.length - 1];
  // FX1a: the card is as tall as its content (no header strip, no empty foot); 16:9 sets its bottom on the last rule of the left column, A4 stacks under it
  const nd = br ? 3 : 2, pad = 24, ph = a4 ? 275 : 393 + (nd - 2) * 52, px = a4 ? m : m + bw + 48, py = a4 ? 704 : y0 + T - ph, pw = a4 ? g.inner : g.right - px, cw = a4 ? 330 : pw - 2 * pad;
  s += rect(P, { x: px, y: py, w: pw, h: ph, bg: C.crumb });
  const ly = py + pad;
  s += t(P, { x: px + pad, y: ly, size: 16, wt: 600, c: C.rye, h: 'Font pair' });
  s += lab(P, { x: px + pad, y: ly + 24, w: cw, c: C.rye, h: dispF === bodyF ? `${dispF.family}, one family` : `${dispF.family} over ${bodyF.family}` });
  const dy = py + 80;
  s += t(P, { f: 'd', x: px + pad, y: dy, w: cw, size: 48, line: 52, c: C.rye, h: br ? 'The display face leads.' : 'Gone by two.' });
  const bx = a4 ? px + 370 : px + pad, bwid = a4 ? pw - 370 - pad : cw, byy = a4 ? py + 80 : dy + nd * 52 + 16;
  s += t(P, { x: bx, y: byy, w: bwid, size: 16, c: C.rye, html: br ? 'Body copy follows in the text face, at 16 pixels, in sentence case.' : 'Country sourdough, stoneground wheat. <span style="white-space:nowrap">Cold-proved</span> 7 hours, sold out by 14:00.' });
  const ry = a4 ? py + 178 : byy + 96, rx = bx, rw = bwid;
  s += rect(P, { x: rx, y: ry - 12, w: rw, h: 1, bg: C.rye6, cls: 'hl' });
  [['Headline', dispF.family, `${th.type.displayWeight}, 48 / 52`], ['Body', bodyF.family, '400, 16 / 24']].forEach(([lb, fam, val], i) => {
    s += lab(P, { x: rx, y: ry + i * 24, c: C.rye, h: lb });
    s += lab(P, { right: rx + rw, y: ry + i * 24, c: C.rye, wt: 400, html: `${esc(fam)} ${num(P, val)}` });
  });
  const lic = [...new Set(info.map((f) => f.licence))].join('; ');
  s += lab(P, { x: rx, y: ry + 56, w: rw, c: C.rye, h: `Licence: ${lic}.` });
  return frame(P, s);
});

// ================================================================== menu-board
const BOARD = {
  labels: ['Bakery', 'Coffee'],
  rows: [[['Country sourdough', '$9.40'], ['Rye and caraway', '$12'], ['Baguette', '$5.20'], ['Cardamom bun', '$5.80'], ['Salmon pie', '$9.80']], [['Flat white', '$4.80'], ['Long black', '$4.40'], ['Cortado', '$4.60'], ['Hot chocolate', '$5.20'], ['Filter', '$4.20']]],
  line: 'Open from 07:00, sold out by 14:00.', head: 'Open', note: 'Sample prices',
};
const BOARD_NEUTRAL = {
  labels: ['Food', 'Drinks'],
  rows: [['Item one', 'Item two', 'Item three', 'Item four', 'Item five'].map((x) => [x, 'Price']), ['Item six', 'Item seven', 'Item eight', 'Item nine', 'Item ten'].map((x) => [x, 'Price'])],
  line: 'Opening hours go here.', head: 'Menu', note: 'Sample prices',
};

// The board is the page. The type scale is its key: a tick at the board's edge beside each thing it sizes.
export const menuBoard = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, B = br ? BOARD_NEUTRAL : BOARD;
  const y0 = a4 ? 140 : 144, bw = a4 ? g.inner : 840, pitch = a4 ? 88 : 40, pad = 24;   // DU1: the A4 board takes the full measure
  const colW = Math.floor((bw - 2 * pad - 32) / 2), ly = y0 + (a4 ? 108 : 76), r0 = ly + 28, bh = r0 - y0 + 5 * pitch + pad;
  let s = head(P, th, 'menu-board');
  // the Rye board: two columns of ruled rows, Flour type, one line of hours
  s += rect(P, { x: m, y: y0, w: bw, h: bh, bg: C.rye });
  s += t(P, { f: 'd', x: m + pad, y: y0 + 16, size: 48, line: 52, c: C.flour, h: B.head });
  const hx = m + pad + (a4 ? 0 : colW + 32), hy = a4 ? y0 + 16 + 52 : y0 + 36;
  s += t(P, { x: hx, y: hy, w: a4 ? bw - 2 * pad : colW, size: 16, c: C.fridge, h: B.line });
  B.rows.forEach((rows, c) => {
    const cx = m + pad + c * (colW + 32);
    s += lab(P, { x: cx, y: ly, c: C.fridge, h: B.labels[c] });
    s += rect(P, { x: cx, y: ly + 20, w: colW, h: 1, bg: C.rye6, cls: 'hl' });
    rows.forEach(([name, price], i) => {
      const ry = r0 + i * pitch;
      s += t(P, { x: cx, y: ry + (pitch - 24) / 2, w: colW - 84, size: 16, wt: 600, c: C.flour, h: name });
      s += money(P, { right: cx + colW, y: ry + (pitch - 32) / 2, c: C.flour }, price);
      s += rect(P, { x: cx, y: ry + pitch - 1, w: colW, h: 1, bg: C.rye6, cls: 'hl' });
    });
  });
  // the Type Scale tool, as the board's key: each size labelled where it is used
  const kx = m + bw + 24, kw = g.right - kx - 0;
  const key = [['Headline', '48 / 52', y0 + 16 + 26], ['Label', '13 / 17', ly + 8], ['Name', '16 / 24, 600', r0 + pitch * 1 + pitch / 2], ['Price', '24 / 32, 600', r0 + pitch * 3 + pitch / 2]];
  if (a4) {
    // DU1: A4 sets the four sizes in a row under the board, each under a Rye tick, in the order they sit on the board
    const cw = Math.floor(g.inner / 4), ky = y0 + bh + 24;
    key.forEach(([role, val], i) => {
      const x = m + i * cw;
      s += rect(P, { x, y: ky, w: cw - 24, h: 1, bg: C.rye, cls: 'hl' });
      s += t(P, { x, y: ky + 8, w: cw - 24, size: 16, line: 24, c: C.rye, html: `<b style="font-weight:600">${esc(role)}</b><br>${num(P, val)}` });
    });
  } else key.forEach(([role, val, mid]) => {
    s += rect(P, { x: m + bw, y: mid, w: 16, h: 1, bg: C.rye, cls: 'hl' });
    s += t(P, { x: kx + 8, y: mid - 12, w: kw - 8, size: 16, line: 24, c: C.rye, html: `<b style="font-weight:600">${esc(role)}</b>&nbsp;&nbsp;${num(P, val)}` });
  });
  // the File Converter tool, as one quiet list: the board's files from the one shared list (menufiles.js), the same names and uses p29 prints. No sizes here, in either book.
  const fy = a4 ? tagPos(g).y - 48 - 77 : y0 + bh + 40, fw = Math.floor(g.inner / 3);   // DU1: A4 files sit 48 px above the tag (the block is 77 px tall). FX2c: A4 sets the three files across too, name over its use, so each pair reads together
  s += lab(P, { x: m, y: fy, h: th.source ? 'The board as files.' : `${B.note}. The board as files.` });
  MENU_FILES.forEach(([file, , use], i) => {
    const x = m + i * (a4 ? fw : 400), y = fy + 32;
    s += t(P, { f: 'm', x, y, size: 16, c: C.rye, h: file });
    s += lab(P, { x, y: y + 28, c: C.rye6, wt: 400, h: use });
  });
  return frame(P, s);
});

// ================================================================== socials
const EMOJI_FONT = "font-family:'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif;";
const POSTS = {
  type: { text: 'Sold out at 14:00', alt: 'Cream type on dark brown: “Sold out at 14:00”.' },
  photo: { brief: 'Photo brief: tray of rye loaves, side light, 06:00.', alt: 'A tray of rye loaves cooling beside a window.' },
  story: { text: 'Open 07:00', alt: 'A tall card with “Open 07:00” in large type.' },   // two words: in the 192 px tile it sets Open / 07:00, never a bare time
  emoji: [['\u{1F956}', 'Baguette', 'Opens the loaves-out post.'], ['\u{1F35E}', 'Bread', 'Opens the bake list post.'], ['\u{1F950}', 'Pastry', 'Opens the pastry case post.']],
};
const POSTS_NEUTRAL = {
  type: { text: 'News in one line', alt: 'Light type on a dark ground reads “News in one line”.' },
  photo: { brief: 'Photo brief: the product in use, side light.', alt: 'The product on a work surface in side light.' },
  story: { text: 'One line of news', alt: 'A tall card in the mid tone with one line of large type.' },
  emoji: [['\u{1F550}', 'Clock', 'For opening hours.'], ['\u{1F4CD}', 'Pin', 'For the address.'], ['\u{1F5D3}', 'Calendar', 'For dates and events.']],
};

// Three frames on one baseline, each with its alt text under it; the emoji sit beside (or below) as caption keys.
export const socials = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, D = br ? POSTS_NEUTRAL : POSTS;
  // the 9:16 frame is the tallest thing and starts high: 16:9 top at 145 (baseline 552), A4 top at 146 under its ratio label
  const y0 = a4 ? 176 : 144, pw = a4 ? 224 : 229, gap = a4 ? 21 : 32, h916 = Math.round((pw * 16) / 9), base = a4 ? 146 + h916 : 552;
  let s = head(P, th, 'socials');
  const defs = [['1:1', pw, '1080 x 1080'], ['4:5', Math.round(pw * 1.25), '1080 x 1350'], ['9:16', h916, '1080 x 1920']];
  defs.forEach(([ratio, h, px], i) => {
    const x = m + i * (pw + gap), y = base - h, post = [D.type, D.photo, D.story][i];
    s += lab(P, { f: 'm', x, y: y - 24, c: C.rye6, wt: 400, h: `${ratio}  ${px}` });
    if (i === 0) s += rect(P, { x, y, w: pw, h, bg: C.rye }) + t(P, { f: 'd', x: x + 16, y: y + 16, w: pw - 32, size: 24, line: 32, c: C.flour, h: post.text });
    if (i === 1) {
      // FX2c: the photo post is drawn as p27's slot (Crumb 100, thirds grid, focal ring), with its brief set on a plate at the foot
      const fx = (k) => Math.round((pw * k) / 3), fy = (k) => Math.round((h * k) / 3);
      s += rect(P, { x, y, w: pw, h, html: `<svg width="${pw}" height="${h}" viewBox="0 0 ${pw} ${h}" style="display:block;overflow:visible"><rect x=".5" y=".5" width="${pw - 1}" height="${h - 1}" fill="${C.crumb100}" stroke="${C.rye}"/>`
        + `<path d="M${fx(1)} 1V${h - 1}M${fx(2)} 1V${h - 1}M1 ${fy(1)}H${pw - 1}M1 ${fy(2)}H${pw - 1}" fill="none" stroke="${C.crust400}" stroke-width="1"/>`
        + `<circle cx="${fx(2)}" cy="${fy(1)}" r="12" fill="none" stroke="${C.rye}" stroke-width="2"/><circle cx="${fx(2)}" cy="${fy(1)}" r="3" fill="${C.rye}"/></svg>` });
      s += rect(P, { x: x + 1, y: y + h - 57, w: pw - 2, h: 56, bg: C.crumb100 }) + lab(P, { x: x + 12, y: y + h - 47, w: pw - 24, c: C.rye, h: post.brief });
    }
    if (i === 2) s += rect(P, { x, y, w: pw, h, bg: C.crust }) + t(P, { f: 'd', x: x + 16, y: y + 16, w: pw - 32, size: 24, line: 32, c: C.flour, h: post.text });
    s += lab(P, { x, y: base + 12, h: 'Alt text' });
    s += t(P, { x, y: base + 32, w: pw, size: 16, c: C.rye, h: post.alt });
  });
  // the Emoji tool: the three the shop uses in captions, each named, on 96 px tiles
  const ex = a4 ? m : m + 3 * pw + 2 * gap + 48, ey = a4 ? 704 : y0, ew = a4 ? g.inner : g.right - ex;
  s += t(P, { x: ex, y: ey, size: 16, wt: 600, c: C.rye, h: 'Emoji for captions' });
  // FX2c: each tile carries its code point in mono (a literal value), on the name's line; A4 tiles are one post wide (224) on the same 21 px gutters, so the row ends on the margin
  D.emoji.forEach(([glyph, name, use], i) => {
    const x = a4 ? ex + i * (pw + gap) : ex, y = a4 ? ey + 36 : ey + 36 + i * 128, tx = x + 112, tw = ew - 112, tile = a4 ? 140 : 96, tileW = a4 ? pw : 96;
    const cp = `U+${glyph.codePointAt(0).toString(16).toUpperCase()}`;
    s += rect(P, { x, y, w: tileW, h: tile, bg: C.crumb }) + t(P, { x, y: y + (a4 ? 24 : 16), w: tileW, size: 48, line: a4 ? 92 : 64, ta: 'center', st: EMOJI_FONT + `font-size:${a4 ? 76 : 56}px;`, h: glyph });
    const nx = a4 ? x : tx, nw = a4 ? pw : tw, ny = a4 ? y + tile + 16 : y + 16;
    s += t(P, { x: nx, y: ny, w: nw, size: 16, wt: 600, c: C.rye, h: name });
    s += lab(P, { right: nx + nw, y: ny + 3, wt: 400, c: C.rye6, html: num(P, cp) });
    s += t(P, { x: nx, y: ny + (a4 ? 24 : 28), w: nw, size: 16, line: 24, c: C.rye6, h: use });
  });
  // where they come from: characters, not artwork, so no licence to state
  s += lab(P, { x: ex, y: a4 ? ey + 264 : ey + 36 + 3 * 128 - 8, w: ew, c: C.rye6, h: 'Characters, not artwork: each platform draws its own.' });
  return frame(P, s);
});
