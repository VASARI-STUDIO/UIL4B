// Daybook, batch 2 (CP3 fix round): type, menu-board, socials (the last three Free pages). Same conventions as pages1.js: every page branches on theme.source,
// so a customer's book prints its own faces and neutral slots in place of Marlow Studio's sample. Four type sizes a page at most (48, 24, 16, 13).
// Mono only on a literal value (a size, a file name, a figure); every word beside it is Instrument Sans.
import { t, frame, page, C, hair, rect, esc, num, lab, tagPos, onGround, inkOn, contrast, firstColour, secondColour } from './tokens.js';
import { faceFor, measure } from '../../08_v2_book/lib/brand/fit.js';
import { MENU_FILES } from './menufiles.js';

const TITLES = { type: 'Anybody leads, sans reads', 'menu-board': 'Today’s prices', socials: 'Back soon is a post' };
const NEUTRAL_TITLES = { type: 'The typefaces', 'menu-board': 'Prices and services', socials: 'Posts' };
const head = (P, th, id) => t(P, { id: 'text', f: 'd', x: P.g.margin, y: 56, w: P.g.inner, size: 48, line: 52, c: C.iron, h: th.source ? NEUTRAL_TITLES[id] : TITLES[id] });
const money = (P, o, price) => t(P, { fixed: true, ...o, size: 24, line: 32, wt: 600, st: 'font-variant-numeric:tabular-nums;', html: `<span data-role="money" style="font-variant-numeric:tabular-nums">${esc(price)}</span>` });

// ================================================================== type
// ink ground. "Aa" in the heading face, huge, cut by the right edge; the faces named at left with what each is for. The foot is the chalk strip (the tag never sits on ink).
export const type = page((P0, g, ctx, th) => {
  const P = onGround(P0, C.iron), ink = inkOn(C.iron), a4 = g.a4, m = g.margin, info = th.faceInfo.filter((f, i, L) => L.findIndex((q) => q.family === f.family) === i).slice(0, 3);
  const df = faceFor(th, 'display'), s0 = a4 ? 600 : 620, w0 = measure('Aa', df, s0), size = Math.round(Math.min(s0, (s0 * (th.source ? (a4 ? g.inner : g.right - 400) : a4 ? 640 : 820)) / w0)), w = measure('Aa', df, size), base = g.h - 88 - 24;
  const ax = th.source ? Math.round(g.right - w) : Math.max(a4 ? 230 : 400, Math.round(g.w - w * 0.82)), fz = th.source && !a4 ? 22 : 16;   // a customer's "Aa" stands whole
  const big = [...(th.source ? [firstColour(th), secondColour(th)] : []), C.straw].find((h) => contrast(h, C.iron) >= 3) || ink;   // a customer's own colour first, so a pale or dark palette is not a grey "Aa"
  let s = t(P, { id: 'text', f: 'd', x: m, y: 56, w: g.inner, size: 48, line: 52, c: ink, h: th.source ? 'The typefaces' : 'Anybody leads, sans reads' });
  s += t(P, { id: 'aa', f: 'd', x: ax, base, size, line: size, c: big, h: 'Aa', st: 'white-space:nowrap;', asc: th.source && df.font?.unitsPerEm ? (df.font.ascender + df.font.descender) / 2 / df.font.unitsPerEm : undefined }).replace('class="t ', 'data-nocheck class="t ');
  const first = (stack) => stack.replace(/["']/g, '').split(',')[0].trim();
  const kindOf = (f) => (f.family === first(th.fonts.display) ? 'display' : f.family === first(th.fonts.mono) && f.family !== first(th.fonts.body) ? 'mono' : 'body');
  const pitch = a4 ? 104 : 112, y0 = a4 ? 176 : 160;
  info.forEach((f, i) => {
    const kind = kindOf(f), y = y0 + i * pitch, wt = kind === 'display' ? th.type.displayWeight : /\b600\b/.test(f.weights) ? 600 : 400;
    s += rect(P, { x: m, y, w: a4 ? g.inner : 300, h: 1, bg: C.iron6, cls: 'hl' });
    s += t(P, { id: 'family', f: kind === 'display' ? 'd' : kind === 'mono' ? 'm' : 'b', x: m, y: y + 14, size: fz, line: fz > 16 ? 28 : 24, wt, c: ink, h: f.family, st: `font-family:'${f.family}', ${kind === 'mono' ? 'monospace' : 'sans-serif'};` });
    s += t(P, { id: 'text-b', x: m, y: y + (fz > 16 ? 44 : 40), w: a4 ? 300 : 300, size: fz > 16 ? 18 : 16, line: 24, c: ink, h: f.role });
    s += lab(P, { id: 'label', ...(fz > 16 ? { size: 18, line: 24 } : {}), x: m, y: y + (fz > 16 ? 70 : 64), w: 300, c: ink, h: th.source ? `${/[,\s]/.test(String(f.weights).trim()) ? 'Weights' : 'Weight'} ${f.weights}` : f.weights });
  });
  return frame(P, s, { ink, strip: true });
});

// ================================================================== menu-board
const BOARD = {
  labels: ['Print', 'Design'],
  rows: [[['Business cards, 100', '$48'], ['Letterhead, 100', '$120'], ['Swing tags, 50', '$36'], ['Poster, A2', '$22'], ['Tote bag', '$14']], [['Logo refresh', '$1200'], ['Label design', '$260'], ['Brand sheet', '$480'], ['Studio hour', '$85'], ['Extra proof', '$30']]],
  line: 'Open from 09:00, shut at 17:00.', head: 'Open', note: 'Sample prices',
};
const BOARD_NEUTRAL = {
  labels: ['Products', 'Services'],
  rows: [[['Gift card', '$50'], ['Tote bag', '$24'], ['Poster', '$22'], ['Notebook', '$18'], ['Mug', '$16']], [['Consultation', '$80'], ['Workshop', '$45'], ['Repair', '$30'], ['Delivery', '$12'], ['Gift wrap', '$6']]],
  line: 'Example items and prices.', head: 'Prices', note: 'Sample prices',
};

// The board is the page. The type scale is its key: a tick at the board's edge beside each thing it sizes.
export const menuBoard = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, B = br ? BOARD_NEUTRAL : BOARD;
  const y0 = a4 ? 140 : 144, bw = a4 ? g.inner : 840, pitch = a4 ? 88 : 40, pad = 24;   // DU1: the A4 board takes the full measure
  const colW = Math.floor((bw - 2 * pad - 32) / 2), ly = y0 + (a4 ? 108 : 76), r0 = ly + 28, bh = r0 - y0 + 5 * pitch + pad;
  let s = head(P, th, 'menu-board');
  // the Iron board: two columns of ruled rows, Chalk type, one line of hours
  s += rect(P, { x: m, y: y0, w: bw, h: bh, bg: C.iron });
  s += t(P, { id: 'text', f: 'd', x: m + pad, y: y0 + 16, size: 48, line: 52, c: C.chalk, h: B.head });
  const hx = m + pad + (a4 ? 0 : colW + 32), hy = a4 ? y0 + 16 + 52 : y0 + 36;
  s += t(P, { id: 'text-b', x: hx, y: hy, w: a4 ? bw - 2 * pad : colW, size: 16, c: C.fog, h: B.line });
  B.rows.forEach((rows, c) => {
    const cx = m + pad + c * (colW + 32);
    s += lab(P, { id: 'label', x: cx, y: ly, c: C.fog, h: B.labels[c] });
    s += rect(P, { x: cx, y: ly + 20, w: colW, h: 1, bg: C.iron6, cls: 'hl' });
    rows.forEach(([name, price], i) => {
      const ry = r0 + i * pitch;
      s += t(P, { id: 'text-c', x: cx, y: ry + (pitch - 24) / 2, w: colW - 84, size: 16, wt: 600, c: C.chalk, h: name });
      s += money(P, { right: cx + colW, y: ry + (pitch - 32) / 2, c: C.chalk }, price);
      s += rect(P, { x: cx, y: ry + pitch - 1, w: colW, h: 1, bg: C.iron6, cls: 'hl' });
    });
  });
  // the Type Scale tool, as the board's key: each size labelled where it is used
  const kx = m + bw + 24, kw = g.right - kx - 0;
  const key = [['Headline', '48 / 52', y0 + 16 + 26], ['Label', '13 / 17', ly + 8], ['Name', '16 / 24, 600', r0 + pitch * 1 + pitch / 2], ['Price', '24 / 32, 600', r0 + pitch * 3 + pitch / 2]];
  if (a4) {
    // DU1: A4 sets the four sizes in a row under the board, each under a Iron tick, in the order they sit on the board
    const cw = Math.floor(g.inner / 4), ky = y0 + bh + 24;
    key.forEach(([role, val], i) => {
      const x = m + i * cw;
      s += rect(P, { x, y: ky, w: cw - 24, h: 1, bg: C.iron, cls: 'hl' });
      s += t(P, { fixed: true, x, y: ky + 8, w: cw - 24, size: 16, line: 24, c: C.iron, html: `<b style="font-weight:600">${esc(role)}</b><br>${num(P, val)}` });
    });
  } else key.forEach(([role, val, mid]) => {
    s += rect(P, { x: m + bw, y: mid, w: 16, h: 1, bg: C.iron, cls: 'hl' });
    s += t(P, { fixed: true, x: kx + 8, y: mid - 12, w: kw - 8, size: 16, line: 24, c: C.iron, html: `<b style="font-weight:600">${esc(role)}</b>&nbsp;&nbsp;${num(P, val)}` });
  });
  // the File Converter tool, as one quiet list: the board's files from the one shared list (menufiles.js), the same names and uses p29 prints. No sizes here, in either book.
  const fy = a4 ? tagPos(g).y - 48 - 77 : y0 + bh + 40, fw = Math.floor(g.inner / 3);   // DU1: A4 files sit 48 px above the tag (the block is 77 px tall). FX2c: A4 sets the three files across too, name over its use, so each pair reads together
  s += lab(P, { id: 'label-b', x: m, y: fy, h: th.source ? 'The board as files.' : `${B.note}. The board as files.` });
  MENU_FILES.forEach(([file, , use], i) => {
    const x = m + i * (a4 ? fw : 400), y = fy + 32;
    s += t(P, { id: 'text-d', f: 'm', x, y, size: 16, c: C.iron, h: file });
    s += lab(P, { id: 'label-c', x, y: y + 28, c: C.iron6, wt: 400, h: use });
  });
  return frame(P, s);
});

// ================================================================== socials
const EMOJI_FONT = "font-family:'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif;";
const POSTS = {
  type: { text: 'Back at 09:00', alt: 'Cream type on dark brown: “Back at 09:00”.' },
  photo: { brief: 'Photo brief: a finished print run on the bench, side light, 15:00.', alt: 'A stack of printed cards on a bench beside a window.' },
  story: { text: 'Open 09:00', alt: 'A tall card with “Open 09:00” in large type.' },   // two words: in the 192 px tile it sets Open / 07:00, never a bare time
  emoji: [['\u{1F4E6}', 'Parcel', 'Opens the posted-today post.'], ['\u{1F4CC}', 'Pin', 'Opens the new-stock post.'], ['\u{1F4EC}', 'Mailbox', 'Opens the proof-sent post.']],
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
    s += lab(P, { fixed: true, f: 'm', x, y: y - 24, c: C.iron6, wt: 400, h: `${ratio}  ${px}` });
    if (i === 0) s += rect(P, { x, y, w: pw, h, bg: C.iron }) + t(P, { id: 'text', f: 'd', x: x + 16, y: y + 16, w: pw - 32, size: 24, line: 32, c: C.chalk, h: post.text });
    if (i === 1) {
      // FX2c: the photo post is drawn as p27's slot (Straw 100, thirds grid, focal ring), with its brief set on a plate at the foot
      const fx = (k) => Math.round((pw * k) / 3), fy = (k) => Math.round((h * k) / 3);
      s += rect(P, { id: 'box', x, y, w: pw, h, html: `<svg width="${pw}" height="${h}" viewBox="0 0 ${pw} ${h}" style="display:block;overflow:visible"><rect x=".5" y=".5" width="${pw - 1}" height="${h - 1}" fill="${C.straw100}" stroke="${C.iron}"/>`
        + `<path d="M${fx(1)} 1V${h - 1}M${fx(2)} 1V${h - 1}M1 ${fy(1)}H${pw - 1}M1 ${fy(2)}H${pw - 1}" fill="none" stroke="${C.rust400}" stroke-width="1"/>`
        + `<circle cx="${fx(2)}" cy="${fy(1)}" r="12" fill="none" stroke="${C.iron}" stroke-width="2"/><circle cx="${fx(2)}" cy="${fy(1)}" r="3" fill="${C.iron}"/></svg>` });
      s += rect(P, { x: x + 1, y: y + h - 57, w: pw - 2, h: 56, bg: C.straw100 }) + lab(P, { id: 'label', x: x + 12, y: y + h - 47, w: pw - 24, c: C.iron, h: post.brief });
    }
    if (i === 2) s += rect(P, { x, y, w: pw, h, bg: C.rust }) + t(P, { id: 'text-b', f: 'd', x: x + 16, y: y + 16, w: pw - 32, size: 24, line: 32, c: C.chalk, h: post.text });
    s += lab(P, { id: 'alt-text', x, y: base + 12, h: 'Alt text' });
    s += t(P, { id: 'text-c', x, y: base + 32, w: pw, size: 16, c: C.iron, h: post.alt });
  });
  // the Emoji tool: the three the shop uses in captions, each named, on 96 px tiles
  const ex = a4 ? m : m + 3 * pw + 2 * gap + 48, ey = a4 ? 704 : y0, ew = a4 ? g.inner : g.right - ex;
  s += t(P, { id: 'emoji-captions', x: ex, y: ey, size: 16, wt: 600, c: C.iron, h: 'Emoji for captions' });
  // FX2c: each tile carries its code point in mono (a literal value), on the name's line; A4 tiles are one post wide (224) on the same 21 px gutters, so the row ends on the margin
  D.emoji.forEach(([glyph, name, use], i) => {
    const x = a4 ? ex + i * (pw + gap) : ex, y = a4 ? ey + 36 : ey + 36 + i * 128, tx = x + 112, tw = ew - 112, tile = a4 ? 140 : 96, tileW = a4 ? pw : 96;
    const cp = `U+${glyph.codePointAt(0).toString(16).toUpperCase()}`;
    s += rect(P, { x, y, w: tileW, h: tile, bg: C.straw }) + t(P, { id: 'text-d', x, y: y + (a4 ? 24 : 16), w: tileW, size: 48, line: a4 ? 92 : 64, ta: 'center', st: EMOJI_FONT, h: glyph });
    const nx = a4 ? x : tx, nw = a4 ? pw : tw, ny = a4 ? y + tile + 16 : y + 16;
    s += t(P, { id: 'text-e', x: nx, y: ny, w: nw, size: 16, wt: 600, c: C.iron, h: name });
    s += lab(P, { id: 'label-b', right: nx + nw, y: ny + 3, wt: 400, c: C.iron6, html: num(P, cp) });
    s += t(P, { id: 'text-f', x: nx, y: ny + (a4 ? 24 : 28), w: nw, size: 16, line: 24, c: C.iron6, h: use });
  });
  // where they come from: characters, not artwork, so no licence to state
  s += lab(P, { id: 'characters-artwork-each', x: ex, y: a4 ? ey + 264 : ey + 36 + 3 * 128 - 8, w: ew, c: C.iron6, h: 'Characters, not artwork: each platform draws its own.' });
  return frame(P, s);
});
