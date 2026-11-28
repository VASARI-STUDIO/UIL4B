// Theme 37, Market Day: pages 26 to 28 and 30 to 31 (In use: digital, print, social; Close: on one page, contact). 16:9 only. The openers 25 and 29 are in pages-1.js.
// Families: PS phone at the stall (digital), CK crate kit (print), SR season run (social), TT trestle top (summary), PD pack-down (contact).
// The demo brand's words come from showcase.js through copy(); a fallback here is neutral, and a slot is set at its real size as ghost type with one mono note, a colour
// field standing in for each photograph. Pages 26, 27 and 31 are photo mockups (IMG-06 phone screen, IMG-05 crate panel, IMG-08 van door): drawn only when
// ctx.theme.mockups is on and the edition is not a slot, and each has a designed flat layout.
import { fieldIndex, FIELDS, runsOf, mix, groundsOf, tones, onTone, at, hr, fill, svgAt, field, measure, baseTop, berries, ghostRule, isSlot, nameOf, PHOTO_NOTE, n1, page, varsOf } from './kit.js';
import { copy } from './showcase.js';
import { photo } from './photos.js';
import { warp } from './mockups.js';

const mockupsOn = (ctx) => !!(ctx.theme && ctx.theme.mockups === true) && !isSlot(ctx);
const gl = (ctx, line) => ghostRule(ctx, line, '');
const nt = (ctx, s) => `<span class="nt">${ctx.esc(s)}</span>`;
// the root of a piece of art drawn at its own size (warped into a photo or scaled flat): a ground, its tones, its own words
const artRoot = (ctx, g, w, h, inner) => { const t = tones(ctx, g); return `<div data-contrast="demo" class="a" style="left:0;top:0;width:${w}px;height:${h}px;background:${g};${varsOf(t)};color:${t.ink}">${inner}</div>`; };
// a display line set at a size in a box, wrapping
const disp = (x, y, w, size, lh, txt, color, extra = '') => at(x, y, w, null, `<div class="d" style="font-size:${n1(size)}px;line-height:${n1(lh)}px;white-space:normal;color:${color};${extra}">${txt}</div>`);
// greedy wrap of a string into lines no wider than w at size
export function wrapLines(M, text, w, size, track) {
  const lines = []; let cur = '';
  for (const wd of String(text).split(/\s+/)) { const t = cur ? `${cur} ${wd}` : wd; if (cur && M.width(t, size, track) > w) { lines.push(cur); cur = wd; } else cur = t; }
  if (cur) lines.push(cur);
  return lines;
}

// ---- 26 Digital, family PS "phone at the stall": IMG-06 with the phone screen warped in (flat: a drawn phone on a Board field), and the web hero flat at 36% ----
export const PW = 390, PH = 1073;
export function phoneArt(ctx, G, M) {
  const g = G.paper, t = tones(ctx, g), slot = isSlot(ctx), E = ctx.esc, price = onTone(ctx, G.price, G.paper, 4.5), nm = nameOf(ctx);
  let inner;
  if (!slot) {
    inner = svgAt(24, 76, 40, 40, berries(40, price, G.board)) + at(76, 80, 290, 32, `<div class="d" style="font-size:26px;line-height:32px">${E(nm)}</div>`) + hr(24, 132, 342, t.ink, 2)
      + disp(24, 156, 342, 64, 68, E(copy(ctx, 'page.digital.phone.title', '')), t.ink)
      + at(24, 300, 220, 48, `<div class="d" style="font-size:40px;line-height:48px">${E(copy(ctx, 'page.digital.phone.a', ''))}</div>`) + at(250, 308, 116, 32, `<div class="m" style="font-size:22px;line-height:32px;text-align:right">${E(copy(ctx, 'page.digital.phone.aw', ''))}</div>`) + hr(24, 364, 342, t.hair)
      + at(24, 384, 220, 48, `<div class="d" style="font-size:40px;line-height:48px">${E(copy(ctx, 'page.digital.phone.b', ''))}</div>`) + at(250, 392, 116, 32, `<div class="m" style="font-size:22px;line-height:32px;text-align:right">${E(copy(ctx, 'page.digital.phone.bw', ''))}</div>`) + hr(24, 448, 342, t.hair)
      + at(24, 508, 342, 16, '<span class="lb" style="font-size:16px;line-height:20px">Pick-up</span>') + disp(24, 536, 342, 56, 60, E(copy(ctx, 'page.digital.phone.pick', '')), t.ink)
      + fill(24, 900, 342, 80, G.price) + at(24, 900, 342, 80, `<div style="font:600 28px/80px var(--body);text-align:center;color:${tones(ctx, G.price).ink}">${E(copy(ctx, 'page.digital.phone.cta', ''))}</div>`);
  } else {
    const ghostInk = t.soft;
    inner = svgAt(24, 76, 40, 40, berries(40, t.wash, t.hair)) + at(76, 80, 290, 32, `<div class="d" style="font-size:26px;line-height:32px;color:${ghostInk}">Your name</div>`) + hr(24, 132, 342, t.ink, 2)
      + disp(24, 160, 342, 64, 68, 'Your title', ghostInk) + at(24, 300, 342, 48, `<div class="d" style="font-size:40px;line-height:48px;color:${ghostInk}">A line</div>`) + hr(24, 364, 342, t.hair)
      + at(24, 384, 342, 48, `<div class="d" style="font-size:40px;line-height:48px;color:${ghostInk}">A line</div>`) + hr(24, 448, 342, t.hair)
      + fill(24, 900, 342, 80, G.price) + at(24, 900, 342, 80, `<div style="font:600 28px/80px var(--body);text-align:center;color:${tones(ctx, G.price).ink}">Your action</div>`);
  }
  return { w: PW, h: PH, html: artRoot(ctx, g, PW, PH, inner) };
}

export const HW = 1280, HH = 800;
export function heroArt(ctx, G, M) {
  const g = G.paper, t = tones(ctx, g), tw = tones(ctx, G.wattle), slot = isSlot(ctx), E = ctx.esc, price = onTone(ctx, G.price, G.paper, 4.5), nm = nameOf(ctx);
  const ghostInk = t.soft;
  let inner = svgAt(64, 28, 40, 40, berries(40, slot ? t.wash : price, slot ? t.hair : G.board)) + at(116, 30, 400, 36, `<div class="d" style="font-size:28px;line-height:36px;${slot ? `color:${ghostInk}` : ''}">${slot ? 'Your name' : E(nm)}</div>`);
  ['Season', 'Growers', 'Visit'].forEach((s, i) => { inner += at(740 + i * 140, 34, 120, 28, `<span class="b" style="font-size:20px;line-height:28px">${s}</span>`); });
  inner += hr(0, 96, HW, t.ink, 2) + fill(880, 98, 400, 702, G.wattle);
  const head = slot ? 'Your headline, up to 8 words.' : copy(ctx, 'page.digital.hero.title', '');
  inner += disp(64, 168, 780, 120, 124, E(head), slot ? ghostInk : t.ink)
    + at(64, 470, 740, 80, `<div class="b" style="font-size:28px;line-height:40px;max-width:none;${slot ? `color:${t.quiet}` : ''}">${slot ? 'One line of support.' : E(copy(ctx, 'page.digital.hero.sub', ''))}</div>`)
    + fill(64, 620, 300, 72, G.price) + at(64, 620, 300, 72, `<div style="font:600 26px/72px var(--body);text-align:center;color:${tones(ctx, G.price).ink}">${slot ? 'Your action' : E(copy(ctx, 'page.digital.hero.cta', ''))}</div>`)
    + hr(64, 724, 300, t.hair);
  return { w: HW, h: HH, html: artRoot(ctx, g, HW, HH, inner) };
}

function digital(ctx) {
  const G = groundsOf(ctx), M = measure(ctx), E = ctx.esc, slot = isSlot(ctx), g = G.paper, tb = tones(ctx, G.board), ph = phoneArt(ctx, G, M), hero = heroArt(ctx, G, M);
  let out = '', over = '';
  if (mockupsOn(ctx)) {
    const frame = { left: 0, top: 40, w: 560, h: 632, fx: 0.339, fy: 0.644, zoom: 3.6 };
    out += at(0, 40, 560, 632, photo(ctx, 'IMG-06', frame), { style: 'overflow:hidden' });
    over = warp(ctx, 'IMG-06', 'screen', frame, ph, { glass: true });
  } else {
    // flat: the phone drawn on a Board field, the same screen at 46%
    const k = 0.46, sw = PW * k, sh = PH * k, bx = (560 - sw - 20) / 2;
    out += field(ctx, 0, 40, 560, 632, G.board,
      fill(bx, 36, sw + 20, sh + 20, mix(G.board, G.paper, 0.14), `border-radius:30px;box-shadow:inset 0 0 0 1px ${tb.hair}`)
      + at(bx + 10, 46, sw, sh, `<div style="width:${PW}px;height:${PH}px;transform:scale(${k});transform-origin:0 0">${ph.html}</div>`, { style: 'overflow:hidden;border-radius:22px' })
      + (slot ? at(40, 580, 480, 48, nt(ctx, 'Your phone screen. Example: an order or a booking, one screen.')) : ''));
  }
  const K = 0.36, hw = HW * K, hh = HH * K;
  out += at(576, 64, 460, 16, nt(ctx, slot ? 'Your web page, 1280 x 800, shown at 36%.' : 'Web, 1280 x 800, shown at 36%.'), { style: `--ink:${tones(ctx, g).ink}` });
  out += at(576, 96, hw, hh, `<div style="width:${HW}px;height:${HH}px;transform:scale(${K});transform-origin:0 0">${hero.html}</div>`, { style: `overflow:hidden;box-shadow:0 0 0 1px ${mix(g, tones(ctx, g).ink, 0.45)}` });
  out += at(576, 416, 440, 56, `<h1 class="h1">Digital</h1>`) + at(576, 480, 440, 72, `<div class="b">${E(copy(ctx, 'page.digital.text', 'One field, one headline, one button on the web. On the phone, the order and when to collect it.'))}</div>`);
  return page(ctx, 'digital', g, out, { over });
}

// ---- 27 Print, family CK "crate kit": IMG-05 with the crate-end print warped onto its blank panel (flat: the same panel, drawn), and a price card at actual size ----
export const CPW = 1104, CPH = 466;
export function panelArt(ctx, G, M) {
  const g = G.paper, t = tones(ctx, g), price = onTone(ctx, G.price, G.paper, 4.5), E = ctx.esc, nm = nameOf(ctx);
  const f = (k) => E(copy(ctx, `page.card.2.${k}`, ''));
  const prod = copy(ctx, 'page.card.2.food', ''), sz = Math.min(200, M.fit(prod, 640, 200, -0.01));
  const inner = svgAt(56, 100, 240, 240, berries(240, price, G.board)) + at(344, 60, 700, 56, `<div class="d" style="font-size:52px;line-height:56px">${E(nm)}</div>`)
    + at(344, 250 - sz * M.base, 720, sz, `<div class="d" style="font-size:${n1(sz)}px;line-height:${n1(sz)}px">${E(prod)}</div>`) + hr(344, 290, 700, t.ink, 6)
    + at(344, 318, 520, 56, `<div class="b" style="font-size:44px;line-height:56px;max-width:none">${f('grower')}</div>`) + at(344, 382, 300, 48, `<div class="m" style="font-size:40px;line-height:48px">${f('km')}</div>`);
  return { w: CPW, h: CPH, html: artRoot(ctx, g, CPW, CPH, inner) };
}
// the price card at actual size, 100 x 70 mm at 3.78 px a millimetre
export function printCard(ctx, G, x, y) {
  const slot = isSlot(ctx), E = ctx.esc, t = tones(ctx, G.paper), price = onTone(ctx, G.price, G.paper, 4.5), W = 378, H = 265;
  const f = (k, ghost) => (slot ? gl(ctx, ghost) : E(copy(ctx, `page.card.2.${k}`, '')));
  const inner = at(24, 20, 330, 64, `<div class="d" style="font-size:52px;line-height:60px;white-space:normal">${f('food', 'Your product')}</div>`)
    + at(24, 96, 330, 28, `<div class="b" style="font-size:20px;line-height:28px">${f('grower', 'Where it is from')}</div>`) + at(24, 132, 200, 20, `<div class="m" style="font-size:16px;line-height:20px">${slot ? gl(ctx, '0 km') : f('km')}</div>`)
    + hr(24, 172, 330, t.ink, 2) + at(24, 188, 330, 56, `<div class="d" style="font-size:44px;line-height:56px;color:${price}">${slot ? gl(ctx, '$0 a unit') : f('price')}</div>`);
  return at(x, y, W, H, inner, { style: `background:${G.paper};${varsOf(t)};box-shadow:inset 0 0 0 1px ${mix(G.paper, t.ink, 0.45)}` });
}
function print(ctx) {
  const G = groundsOf(ctx), M = measure(ctx), E = ctx.esc, slot = isSlot(ctx), g = G.paper, t = tones(ctx, g), tp = tones(ctx, G.price);
  let out = '', over = '';
  if (slot) out += field(ctx, 0, 40, 640, 632, G.price, at(40, 544, 340, 64, nt(ctx, PHOTO_NOTE)));
  else if (mockupsOn(ctx)) {
    const frame = { left: 0, top: 40, w: 640, h: 632, fx: 0.694, fy: 0.417, zoom: 3 };
    out += at(0, 40, 640, 632, photo(ctx, 'IMG-05', frame), { style: 'overflow:hidden' });
    over = warp(ctx, 'IMG-05', 'panel', frame, panelArt(ctx, G, M));
  } else {
    // flat: the crate-end print on a Price red field, at 56%
    const art = panelArt(ctx, G, M), k = 0.5, w = CPW * k, h = CPH * k;
    out += field(ctx, 0, 40, 640, 632, G.price, at((640 - w) / 2, (632 - h) / 2 - 20, w, h, `<div style="width:${CPW}px;height:${CPH}px;transform:scale(${k});transform-origin:0 0">${art.html}</div>`, { style: 'overflow:hidden' })
      + at(48, 560, 540, 16, `<span class="nt" style="color:${tp.ink}">The crate end, drawn at 50%.</span>`));
  }
  out += at(660, 56, 360, 56, `<h1 class="h1">Print</h1>`) + printCard(ctx, G, 660, 120)
    + at(660, 408, 360, 96, `<div class="b">${E(copy(ctx, 'page.print.text', 'The card prints at actual size, 100 x 70 mm. Name and place on the left, the price in the action colour.'))}</div>`)
    + hr(660, 528, 360, t.hair) + at(660, 540, 360, 16, nt(ctx, 'Shown at actual size: 100 x 70 mm.'), { style: `--ink:${t.ink}` });
  return page(ctx, 'print', g, out, { over });
}

// ---- 28 Social, family SR "season run": one season in four 4:5 posts, and a 9:16 story in the field ----
function social(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, slot = isSlot(ctx), g = G.board, tb = tones(ctx, g), tw = tones(ctx, G.wattle), price = onTone(ctx, G.price, G.paper, 4.5);
  const posts = [
    { k: 'in', ground: G.price, photo: ['IMG-04', { fx: 0.49, fy: 0.3, zoom: 1.6 }], band: G.price, cap: 'In' }, { k: 'where', ground: G.paper, cap: 'Where from' },
    { k: 'last', ground: G.paper, photo: ['IMG-02', { fx: 0.5, fy: 0.5, zoom: 1.2 }], band: G.wattle, cap: 'Last call' }, { k: 'gone', ground: G.price, cap: 'Gone' },
  ];
  const fb = ['In: quandongs.', 'Where from, how far.', 'Last handfuls.', 'Gone till November.'];
  let out = at(40, 56, 400, 56, `<h1 class="h1">Social</h1>`) + at(40, 120, 640, 48, `<div class="b">${E(copy(ctx, 'page.social.text', 'One season in four posts: what is in, where from, the last call, gone.'))}</div>`);
  posts.forEach((p, i) => {
    const x = 40 + i * 248, y = 200, tp = tones(ctx, p.ground), line = slot ? gl(ctx, 'Your line, 2 to 4 words.') : E(copy(ctx, `page.social.${i}`, fb[i]));
    let inner = '';
    if (p.photo && !slot) {
      inner = at(0, 0, 232, 290, photo(ctx, p.photo[0], { w: 232, h: 290, ...p.photo[1] })) + fill(0, 190, 232, 100, p.band)
        + at(16, 198, 200, 84, `<div class="d" style="font-size:30px;line-height:32px;white-space:normal;color:${tones(ctx, p.band).ink};display:flex;align-items:flex-end;height:100%">${line}</div>`);
    } else {
      inner = at(16, 16, 200, 16, p.photo ? nt(ctx, 'Your photograph.') : '') + at(16, 150, 200, 124, `<div class="d" style="font-size:30px;line-height:32px;white-space:normal;text-wrap:balance;color:${tp.ink};display:flex;align-items:flex-end;height:100%">${line}</div>`);
    }
    out += field(ctx, x, y, 232, 290, p.ground, inner) + at(x, y + 298, 232, 16, `<span class="m">${String(i + 1).padStart(2, '0')} ${E(p.cap)}</span>`);
  });
  // the story, 9:16, in the field
  const st = tones(ctx, G.paper);
  const sInner = svgAt(16, 16, 40, 40, berries(40, slot ? st.wash : price, slot ? st.hair : G.board))
    + (slot ? at(16, 80, 148, 100, `<div class="d" style="font-size:26px;line-height:30px;white-space:normal;color:${st.soft}">${gl(ctx, 'Your line, 2 to 4 words.')}</div>`)
      : at(16, 80, 148, 36, `<div class="d" style="font-size:26px;line-height:30px">${E(copy(ctx, 'page.social.story.food', ''))}</div>`) + hr(16, 140, 148, st.ink, 2)
        + at(16, 156, 148, 120, `<div class="d" style="font-size:36px;line-height:40px;white-space:normal;color:${price}">${E(copy(ctx, 'page.social.story.price', ''))}</div>`));
  out += field(ctx, 1050, 120, 180, 320, G.paper, sInner) + at(1050, 452, 180, 16, `<span class="m" style="color:${tw.ink}">Story, 9:16</span>`)
    + at(40, 568, 640, 16, nt(ctx, 'Posts 1080 x 1350 px. Story 1080 x 1920 px.'), { style: `--ink:${tb.ink}` });
  return page(ctx, 'social', g, out);
}

// ---- 30 On one page, family TT "trestle top": the whole kit as it sits on the trestle, laid out at 0.5 px a millimetre ----
function summary(ctx) {
  const G = groundsOf(ctx), M = measure(ctx), E = ctx.esc, slot = isSlot(ctx), g = G.paper, t = tones(ctx, g), tp = tones(ctx, G.price), price = onTone(ctx, G.price, G.paper, 4.5);
  const wood = mix(g, t.ink, 0.14), edge = mix(g, t.ink, 0.5), slat = mix(g, t.ink, 0.1);
  // the trestle top, 868 x 544, between the two bands of field
  let out = fill(256, 96, 868, 544, mix(g, t.ink, 0.05), `box-shadow:inset 0 0 0 1px ${edge}`);
  for (let y = 164; y < 640; y += 68) out += hr(256, y, 868, slat);
  const crate = (x, y, w, h, inner) => fill(x, y, w, h, wood, `box-shadow:inset 0 0 0 2px ${edge}`) + fill(x + 10, y + 10, w - 20, h - 20, g, `box-shadow:inset 0 0 0 1px ${slat}`) + inner;
  // crate 1, the mark
  out += crate(276, 116, 300, 200, svgAt(276 + 75, 116 + 25, 150, 150, slot ? berries(150, mix(g, t.ink, 0.16), mix(g, t.ink, 0.16)) : berries(150, price, G.board)));
  // crate 2, the photograph (a slot in the kit)
  out += crate(584, 116, 300, 200, slot ? field(ctx, 594, 126, 280, 180, G.price, at(16, 140, 240, 24, nt(ctx, 'Your photograph.'))) : at(594, 126, 280, 180, photo(ctx, 'IMG-01', { w: 280, h: 180, fx: 0.62, fy: 0.42, zoom: 1.4 }), { style: 'overflow:hidden' }));
  // two punnets, the type and the price
  out += fill(892, 116, 100, 100, g, `box-shadow:inset 0 0 0 2px ${edge}`) + at(892, 116, 100, 100, `<div class="d" style="font-size:48px;line-height:100px;text-align:center">Aa</div>`)
    + fill(1000, 116, 100, 100, G.price, `box-shadow:inset 0 0 0 2px ${edge}`)
    + at(1000, 116, 100, 100, `<div class="d" style="font-size:40px;line-height:100px;text-align:center;color:${slot ? tp.soft : tp.ink}">${slot ? '$0' : E(copy(ctx, 'page.use.price', ''))}</div>`);
  // half crate, the four colours
  const chips = [G.board, G.price, G.wattle, G.paper];
  let cc = '';
  chips.forEach((c, i) => { cc += fill(286 + (i % 2) * 94, 336 + Math.floor(i / 2) * 68, 86, 60, c, c === G.paper ? `box-shadow:inset 0 0 0 1px ${edge}` : ''); });
  out += crate(276, 326, 200, 150, cc);
  // the bag, the line
  out += fill(504, 326, 160, 220, G.paper, `box-shadow:inset 0 0 0 2px ${edge}`) + hr(504, 350, 160, edge) + hr(504, 354, 160, slat)
    + at(520, 372, 128, 150, `<div class="d" style="font-size:24px;line-height:28px;white-space:normal;${slot ? `color:${t.soft}` : ''}">${slot ? 'Your line, up to 8 words.' : E(copy(ctx, 'lines.primary'))}</div>`);
  // the words on the table
  out += at(712, 352, 380, 56, `<h1 class="h1">On one page</h1>`) + at(712, 420, 380, 96, `<div class="b">${E(copy(ctx, 'page.summary.text', 'The mark, the photograph, the four colours, the type and the line, laid out as they sit on the stall.'))}</div>`)
    + at(712, 560, 380, 16, nt(ctx, 'Drawn at 0.5 px a millimetre.'), { style: `--ink:${t.ink}` });
  return page(ctx, 'summary', g, out);
}

// ---- 31 Contact, family PD "pack-down": the closing line, the van with its door open, and four rows of contact ----
export const DW = 483, DH = 1380;
export function doorArt(ctx, G, M) {
  const g = G.paper, t = tones(ctx, g), tw = tones(ctx, G.wattle), price = onTone(ctx, G.price, G.paper, 4.5), E = ctx.esc, nm = nameOf(ctx);
  const sz = Math.min(96, M.fit(nm, 403, 96, -0.01));
  const inner = svgAt(92, 96, 300, 300, berries(300, price, G.board)) + at(40, 470 - sz * M.base, 403, sz, `<div class="d" style="font-size:${n1(sz)}px;line-height:${n1(sz)}px;text-align:center">${E(nm)}</div>`) + hr(40, 560, 403, t.ink, 4)
    + at(40, 600, 403, 120, `<div class="b" style="font-size:36px;line-height:48px;max-width:none">${E(copy(ctx, 'lines.primary'))}</div>`)
    + fill(0, 1080, DW, 300, G.wattle) + at(40, 1120, 403, 140, `<div class="b" style="font-size:34px;line-height:46px;max-width:none;color:${tw.ink}">${E(copy(ctx, 'page.contents.line'))}</div>`);
  return { w: DW, h: DH, html: artRoot(ctx, g, DW, DH, inner) };
}
function contact(ctx) {
  const G = groundsOf(ctx), M = measure(ctx), E = ctx.esc, slot = isSlot(ctx), g = G.board, t = tones(ctx, g), tp = tones(ctx, G.price);
  let out = '', over = '';
  if (slot) out += field(ctx, 760, 40, 380, 632, G.price, at(24, 560, 332, 48, nt(ctx, PHOTO_NOTE)));
  else {
    const frame = { left: 760, top: 40, w: 380, h: 632, fx: 0.874, fy: 0.263, zoom: 2.2 };
    out += at(760, 40, 380, 632, photo(ctx, 'IMG-08', frame), { style: 'overflow:hidden' });
    if (mockupsOn(ctx)) over = warp(ctx, 'IMG-08', 'door', frame, doorArt(ctx, G, M));
  }
  // the closing line, set to the column: three lines at the largest size that fits 460 wide
  const title = copy(ctx, 'page.contact.title', "Closed when it's gone."), tr = -0.02;
  let size = 112, lines = wrapLines(M, title, 460, size, tr);
  while (size > 56 && (lines.length > 3 || lines.some((l) => M.width(l, size, tr) > 460))) { size -= 4; lines = wrapLines(M, title, 460, size, tr); }
  lines.forEach((l, i) => { out += at(280, 196 + i * size * 0.94 - size * M.base, 480, size, `<div class="d" style="font-size:${n1(size)}px;letter-spacing:${tr}em;line-height:${n1(size)}px">${E(l)}</div>`); });
  // the rows
  const ver = copy(ctx, 'page.cover.ver', String(ctx.versionLine || 'Version 1.0'));
  const where = slot ? gl(ctx, 'Where to find you, one line.') : E(copy(ctx, 'page.contents.line', ''));
  const mail = slot ? ghostRule(ctx, 'Your contact email.', 'Who to ask before changing the mark.') : E(copy(ctx, 'page.contact.email', ''));
  const rows = [['Find us', where, 40], ['The mark', E('Ask before you change the mark.'), 40], ['Write to', mail, slot ? 64 : 40], ['Version', E(ver), 40]];
  let y = 480;
  rows.forEach(([lab, val, h]) => { out += hr(280, y, 440, t.hair) + at(280, y + 12, 100, 16, `<span class="lb">${lab}</span>`) + at(392, y + 8, 328, h, `<div class="b" style="line-height:24px">${val}</div>`); y += h + 8; });
  return page(ctx, 'contact', g, out, { over });
}

export const guidelines = { digital, print, social, summary, contact };
