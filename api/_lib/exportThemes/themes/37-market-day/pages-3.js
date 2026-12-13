// Theme 37, Market Day: pages 18 to 21 and 23 to 24 (Type: typefaces, scale, in use, type rules; Layout: grid, compositions). 16:9 only. The openers 17 and 22 are in pages-1.js.
// Families: BW board word (faces), GP giant price card (scale), PB paper bag (in use), SB side by side (type rules), YC year columns (grid), CC card on a crate (compositions).
// The demo brand's words come from showcase.js through copy(); a fallback here is neutral, and a slot is set at its real size as ghost type with one mono note.
// Pages 20 and 24 are photo mockups (IMG-03 label, IMG-07 card): drawn only when ctx.theme.mockups is on and the edition is not a slot, and each has a designed flat layout.
import { MONTHS, fullFolio, fieldIndex, FIELDS, runsOf, mx, pad, mix, groundsOf, tones, onTone, at, hr, vr, fill, svgAt, field, measure, baseTop, across, berries, ghostRule, isSlot, nameOf, PHOTO_NOTE, n1, page } from './kit.js';
import { copy } from './showcase.js';
import { photo } from './photos.js';
import { warp } from './mockups.js';
import { hexToRgb } from '../../engine/color.js';
import { guidelines as pages1 } from './pages-1.js';
import { guidelines as pages2 } from './pages-2.js';

const mockupsOn = (ctx) => !!(ctx.theme && ctx.theme.mockups === true) && !isSlot(ctx);
const gl = (ctx, line) => ghostRule(ctx, line, '');
const nt = (ctx, s) => `<span class="nt">${ctx.esc(s)}</span>`;
const rgba = (hex, a) => { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; };
const varsOf2 = (t) => `--ink:${t.ink};--quiet:${t.quiet};--soft:${t.soft}`;
// a page built for another page, drawn at 1280 x 720 as a plain box (its section becomes a div)
const asArt = (html, name) => html.replace(/^<section class="pg md" data-page="[^"]*" style="/, `<div class="pg md" data-page="${name}" style="break-after:auto;break-inside:auto;position:relative;width:1280px;height:720px;`).replace(/<\/section>$/, '</div>');
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// ---- 18 Typefaces, family BW "board word": the display face's showcase word at 240 cut by the right edge, its glyphs, a line on what each face is for, then a specimen of each ----
function faces(ctx) {
  const G = groundsOf(ctx), M = measure(ctx), E = ctx.esc, g = G.board, t = tones(ctx, g), runs = runsOf(FIELDS[fieldIndex(18)].months);
  const B = ctx.brand, dn = String(B.fonts.display.family), bn = String(B.fonts.body.family), mn = 'Space Mono';
  const word = copy(ctx, 'page.faces.word', dn);
  const wsz = Math.min(240, M.fit(word, 1160, 240, -0.02)); // fitted to the page with a 40 px margin each side
  let out = across(ctx, M, 40, 300, word, wsz, g, runs);
  out += across(ctx, M, 40, 376, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 32, g, runs, 0.04) + across(ctx, M, 40, 416, 'abcdefghijklmnopqrstuvwxyz 0123456789 $&!?', 32, g, runs, 0.04);
  out += at(40, baseTop(512, 16, 24), 600, 56, `<div class="b">${E(copy(ctx, 'page.faces.text', `${dn}: names, prices and headlines. ${bn}: reading. ${mn}: weights, distances and values only.`))}</div>`);
  const cols = [[dn, 'Names and prices', `font:400 56px/56px var(--display)`], [bn, 'Reading', `font:400 56px/56px var(--body)`], [mn, 'Values', `font:400 48px/56px var(--mono)`]];
  cols.forEach(([name, use, f], i) => {
    const x = 40 + i * 212;
    out += hr(x, 572, 196, 'var(--hair)') + at(x, 580, 196, 16, `<span class="lb">${E(name)}</span>`) + at(x, 600, 196, 56, `<div style="${f};color:var(--ink);white-space:nowrap">Aa</div>`) + at(x, 660, 196, 16, `<span class="cap q" style="font-size:12px;line-height:16px">${E(use)}</span>`);
  });
  return page(ctx, 'faces', g, out);
}

// ---- 19 Scale, family GP "giant price card": the page is one price card blown up (Price red, Paper type), the five sizes of the book set on their baselines, the tokens at the right ----
function scale(ctx) {
  const G = groundsOf(ctx), M = measure(ctx), E = ctx.esc, g = G.price, t = tones(ctx, g), runs = runsOf(FIELDS[fieldIndex(19)].months), slot = isSlot(ctx);
  const w0 = copy(ctx, 'page.scale.0', String(ctx.brand.fonts.display.family)), size = Math.min(200, M.fit(w0, 990, 200, -0.02));
  const row = (base, lh, size2, cls, txt, token) => at(40, baseTop(base, size2, lh), 980, lh, `<div class="${cls}" style="${cls === 'cap' || cls === 'b' ? `color:${t.ink}` : ''}">${txt}</div>`)
    + at(1040, base - 14, 200, 16, `<span class="m" style="color:${t.ink};display:block;text-align:right">${token}</span>`);
  let out = across(ctx, M, 40, 232, w0, size, g, runs) + at(1040, 218, 200, 16, `<span class="m" style="color:${t.ink};display:block;text-align:right">Display ${n1(size)}/0.9</span>`);
  const L = (k, fb, ghostLine) => (slot ? gl(ctx, ghostLine) : E(copy(ctx, `page.scale.${k}`, fb)));
  out += row(320, 50.4, 48, 'h1', L(1, '', 'A line of 5 to 8 words'), 'H1 48/1.05')
    + row(392, 32.2, 28, 'h2', L(2, '', 'A second line'), 'H2 28/1.15')
    + row(456, 24, 16, 'b', L(3, '', 'A line of reading'), 'Body 16/24')
    + row(496, 18, 13, 'cap', L(4, '', 'A caption'), 'Caption 13/18');
  out += hr(1040, 548, 200, rgba(t.ink, 0.4)) + at(1040, 556, 200, 56, `<span class="m" style="color:${t.ink};display:block;text-align:right;white-space:normal">${E(ctx.brand.fonts.display.family)}<br>${E(ctx.brand.fonts.body.family)}<br>Space Mono</span>`);
  out += at(40, 572, 600, 16, '<span class="lb">One size for each job</span>')
    + at(40, 600, 640, 56, `<div class="b">${E(copy(ctx, 'page.scale.text', 'Display sets one name or one price a page. Body never goes under 16 px on screen, and the caption is the smallest type that carries a sentence.'))}</div>`);
  return page(ctx, 'scale', g, out, { card: false });
}

// ---- 20 In use, family PB "paper bag": the bag label. IMG-03 with the label warped in; flat: the label on a Board field ----
export const LW = 600, LH = 400;
export function labelArt(ctx, G, M) {
  const t = tones(ctx, G.paper), slot = isSlot(ctx), E = ctx.esc, price = onTone(ctx, G.price, G.paper, 4.5), tt = (c) => `color:${c}`;
  const nm = nameOf(ctx);
  let inner;
  if (!slot) {
    const prod = copy(ctx, 'page.use.product', ''), sz = Math.min(92, M.fit(prod, 528, 92, -0.01));
    inner = svgAt(36, 30, 56, 56, berries(56, price, G.board)) + at(104, 40, 460, 40, `<div class="d" style="font-size:30px;line-height:40px;${tt(t.ink)}">${E(nm)}</div>`)
      + at(36, 232 - sz * M.base - 0, 540, sz, `<div class="d" style="font-size:${n1(sz)}px;line-height:${n1(sz)}px;${tt(t.ink)}">${E(prod)}</div>`) + hr(36, 258, 528, t.ink, 3)
      + at(36, 284, 300, 36, `<div class="m" style="font-size:28px;line-height:36px;${tt(t.ink)}">${E(copy(ctx, 'page.use.weight', ''))}</div>`) + at(36, 332, 330, 32, `<div class="b" style="font-size:22px;line-height:32px;${tt(t.ink)}">${E(copy(ctx, 'page.use.picked', ''))}</div>`)
      + at(330, 262, 234, 110, `<div class="d" style="font-size:104px;line-height:110px;text-align:right;${tt(price)}">${E(copy(ctx, 'page.use.price', ''))}</div>`);
  } else {
    inner = svgAt(36, 30, 56, 56, berries(56, t.wash, t.hair)) + at(104, 40, 460, 40, `<div class="d" style="font-size:30px;line-height:40px;color:${t.soft}">Your name</div>`)
      + at(36, 232 - 74 * M.base, 540, 74, `<div class="d" style="font-size:74px;line-height:74px;color:${t.soft}">Your product</div>`) + hr(36, 258, 528, t.hair, 3)
      + at(36, 284, 300, 36, `<div class="m" style="font-size:28px;line-height:36px;color:${t.ink}">000 g</div>`) + at(36, 332, 330, 32, `<div class="b" style="font-size:22px;line-height:32px;color:${t.quiet}">One fact, the freshest.</div>`)
      + at(330, 262, 234, 110, `<div class="d" style="font-size:96px;line-height:110px;text-align:right;color:${t.soft}">$0</div>`);
  }
  return { html: `<div data-contrast="demo" class="a" style="left:0;top:0;width:${LW}px;height:${LH}px;background:${G.paper};${`--ink:${t.ink};--quiet:${t.quiet};--soft:${t.soft};--hair:${t.hair};--wash:${t.wash}`};color:${t.ink}">${inner}</div>`, w: LW, h: LH };
}
function hierarchy(ctx) {
  const G = groundsOf(ctx), M = measure(ctx), E = ctx.esc, slot = isSlot(ctx), tb = tones(ctx, G.board), art = labelArt(ctx, G, M);
  const title = (x, y, w, h) => field(ctx, x, y, w, h, G.board, at(24, 20, w - 48, 16, '<span class="lb">Type in use</span>') + at(24, 44, w - 48, 56, '<h1 class="h1" style="font-size:40px">Bag label</h1>')
    + at(24, 112, w - 48, h - 124, `<div class="b" style="font-size:14px;line-height:20px">${E(copy(ctx, 'page.use.text', 'The name sets in the display face, the weight in mono, the price in the action colour, one fact in the body face.'))}</div>`));
  if (mockupsOn(ctx)) {
    const frame = { left: 0, top: 40, w: 1280, h: 632, fx: 0.3, fy: 0.5, zoom: 1.5 };
    const body = at(0, 40, 1280, 632, photo(ctx, 'IMG-03', frame), { style: 'overflow:hidden' }) + warp(ctx, 'IMG-03', 'label', frame, art);
    return page(ctx, 'hierarchy', G.board, body + title(880, 72, 360, 216));
  }
  // flat: the label at 600 x 400 (a 60 x 40 mm label at 10 px a millimetre) on a Board field, with the sizes beside it
  const ink = tb.ink;
  let out = field(ctx, 0, 40, 1280, 632, G.board, '');
  out += at(80, 132, LW, LH, art.html, { style: `width:${LW}px;height:${LH}px` });
  out += at(80, 548, 600, 16, nt(ctx, slot ? 'Your product, its weight and price.' : '60 x 40 mm, drawn at 10 px a millimetre.'), { style: `--ink:${ink}` });
  const rows = [['Name', slot ? 'Display face' : String(ctx.brand.fonts.display.family), 'Young Serif'], ['Weight', 'Mono', ''], ['Price', 'Action colour', ''], ['One fact', 'Body face', '']];
  out += at(760, 96, 320, 16, '<span class="lb">Type in use</span>') + at(760, 120, 460, 56, '<h1 class="h1" style="font-size:40px">Bag label</h1>')
    + at(760, 184, 340, 80, `<div class="b" style="font-size:14px;line-height:20px">${E(copy(ctx, 'page.use.text', 'The name sets in the display face, the weight in mono, the price in the action colour, one fact in the body face.'))}</div>`);
  rows.forEach(([a, b], i) => { const y = 296 + i * 40; out += hr(760, y, 360, rgba(ink, 0.3)) + at(760, y + 12, 120, 16, `<span class="lb">${a}</span>`) + at(880, y + 10, 240, 20, `<span class="m">${E(b)}</span>`); });
  return page(ctx, 'hierarchy', G.board, out);
}

// ---- 21 Type rules, family SB "side by side": three price cards set well, each beside the same card set badly (a "Seconds" crate label), the fault named at its right ----
function typeRules(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, slot = isSlot(ctx), t = tones(ctx, G.paper), price = onTone(ctx, G.price, G.paper, 4.5), tp = tones(ctx, G.paper), tr = tones(ctx, G.price);
  const edge = mix(G.paper, t.ink, 0.45);
  const rows = [0, 1, 2], W = 280, H = 152;
  const txt = (k, key, ghostLine) => { const v = copy(ctx, `page.rules.${k}.${key}`, ''); return v ? E(v) : gl(ctx, ghostLine); };
  const card = (k, bad) => {
    const nameCss = `font:400 28px/32px var(--display);color:var(--ink);${bad === 0 ? 'text-transform:uppercase;' : ''}`;
    const pCss = `font:400 ${bad === 1 ? 14 : 28}px/${bad === 1 ? 32 : 32}px var(--display);color:${price}`;
    let inner = at(16, 16, 160, 40, `<div style="${nameCss}white-space:normal">${txt(k, 'food', 'Your product')}</div>`)
      + at(168, 16, 96, 36, `<div style="${pCss};text-align:right">${txt(k, 'price', '$0')}</div>`);
    if (bad === 2) inner += at(168, 52, 96, 36, `<div style="font:400 28px/32px var(--display);color:${price};text-align:right">${txt(k, 'price2', '$0')}</div>`);
    else inner += at(168, 52, 96, 20, `<div class="cap" style="text-align:right">${txt(k, 'unit', 'a unit')}</div>`);
    inner += at(16, H - 36, 150, 20, `<span class="m">${txt(k, 'place', 'Where from')}</span>`);
    if (bad !== null) inner += fill(W - 16 - 72, H - 36, 72, 20, G.price) + at(W - 16 - 72, H - 36, 72, 20, `<span class="lb" style="display:block;text-align:center;line-height:20px;color:${tr.ink}">Seconds</span>`);
    return inner;
  };
  let out = '';
  rows.forEach((k) => {
    const y = 64 + k * 184;
    out += field(ctx, 40, y, W, H, G.paper, card(k, null), `box-shadow:inset 0 0 0 1px ${edge}`) + field(ctx, 336, y, W, H, G.paper, card(k, k), `box-shadow:inset 0 0 0 1px ${edge}`);
    out += at(40, y + H + 8, 200, 16, '<span class="lb q">Set well</span>');
    out += at(632, y + 8, 196, 90, `<div class="lb" style="color:${price}">Seconds ${pad(k + 1)}</div><div class="b" style="margin-top:6px">${slot ? gl(ctx, 'What went wrong') : E(copy(ctx, `page.rules.${k}.fault`, ''))}</div>`);
  });
  out += at(1056, 56, 184, 44, `<h1 class="h1" style="font-size:${n1(Math.min(36, measure(ctx).fit(copy(ctx, 'page.rules.title', 'Type rules'), 184, 36, -0.01)))}px;line-height:40px;white-space:nowrap">${E(copy(ctx, 'page.rules.title', 'Type rules'))}</h1>`)
    + at(1056, 120, 184, 140, `<div class="b">${slot ? gl(ctx, 'The rule for a card') : E(copy(ctx, 'page.rules.lede', ''))}</div>`) + hr(1056, 104, 184, t.ink, 2);
  return page(ctx, 'type-rules', G.paper, out);
}

// ---- 23 Grid, family YC "year columns": the whole calendar, twelve ruled columns, a month name at each head, 100 dimensioned over January, the 8 px baseline in January only ----
function grid(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, t = tones(ctx, G.paper), tw = tones(ctx, G.wattle), M = measure(ctx), F = FIELDS[fieldIndex(23)];
  const ink = t.ink, rule = rgba(ink, 0.3);
  // blocks of type, as x0, x1, y0, y1: the rules stop short of them
  const blocks = [[340, 820, 100, 252], [340, 820, 556, 628]];
  let out = '';
  for (let k = 0; k <= 12; k++) {
    const x = 40 + 100 * k, gaps = blocks.filter((b) => x > b[0] - 1 && x < b[1] + 1).sort((a, b) => a[2] - b[2]);
    let y = 40;
    for (const b of gaps) { if (b[2] > y) out += vr(x, y, b[2] - y, rule); y = b[3]; }
    out += vr(x, y, 672 - y, rule);
  }
  MONTH_NAMES.forEach((m, i) => {
    out += at(mx(i + 1) + 12, 52, 88, 16, `<span class="lb" style="color:${F.months.includes(i + 1) ? tw.ink : ink}">${m}</span>`);
  });
  // 100, dimensioned over January
  out += hr(40, 100, 100, ink) + vr(40, 94, 13, ink) + vr(139, 94, 13, ink) + at(40, 76, 100, 16, `<span class="m" style="display:block;text-align:center">100</span>`);
  // the 8 px baseline, January only
  for (let y = 120; y <= 664; y += 8) out += hr(41, y, 98, rgba(ink, y % 64 === 0 ? 0.4 : 0.16));
  out += at(144, 112, 80, 16, '<span class="m q">8 px</span>');
  out += at(352, 112, 440, 56, `<h1 class="h1">${E(copy(ctx, 'page.grid.title', 'Grid'))}</h1>`) + at(352, 176, 440, 60, `<div class="b">${E(copy(ctx, 'page.grid.text', "Twelve columns, one a month. The field marks what's in."))}</div>`);
  // the values, one to a column
  [['12', 'Columns'], ['100', 'Column px'], ['0', 'Gutter px'], ['12', 'Inset px'], ['8', 'Baseline px'], ['40', 'Margin px']].forEach(([v, l], i) => {
    const x = mx(4 + i) + 12;
    out += at(x, 308, 88, 56, `<div class="d" style="font-size:48px;line-height:56px;letter-spacing:-.01em">${v}</div>`) + at(x, 372, 88, 16, `<span class="lb q">${l}</span>`);
  });
  out += at(352, 564, 440, 56, `<div class="b">${E(copy(ctx, 'page.grid.snap', 'Everything snaps to a column or to the 8 px line. Nothing sits between.'))}</div>`);
  return page(ctx, 'grid', G.paper, out);
}

// ---- 24 Compositions, family CC "card on a crate": a season card on a crate lid (IMG-07) carrying pages 1, 13 and 19; flat: the three pages at 1:3 on Paper ----
const CW = 1480, CH = 1050;
function cardArt(ctx, G, arts, M) {
  const t = tones(ctx, G.paper), tw = tones(ctx, G.wattle), price = onTone(ctx, G.price, G.paper, 4.5), E = ctx.esc, months = FIELDS[6].months;
  let inner = '';
  MONTHS.forEach((m, i) => {
    const on = months.includes(i + 1), x = 80 + i * 110;
    inner += (on ? fill(x, 64, 110, 56, G.wattle) : '') + at(x + 14, 82, 90, 24, `<span class="lb" style="font-size:18px;line-height:24px;color:${on ? tw.ink : t.ink}">${m}</span>`);
  });
  inner += hr(80, 128, 1320, t.ink, 3);
  arts.forEach((a, i) => {
    const x = 80 + i * 450;
    inner += at(x, 172, 420, 236, `<div style="width:1280px;height:720px;transform:scale(0.328125);transform-origin:0 0">${a.html}</div>`, { style: `overflow:hidden;box-shadow:inset 0 0 0 1px ${t.hair}` })
      + at(x, 420, 420, 24, `<span class="m" style="font-size:18px;line-height:24px">${pad(a.no)} ${E(a.name)}</span>`);
  });
  inner += at(80, 640 - 190 * M.base, 1000, 190, `<div class="d" style="font-size:190px;line-height:190px">${E(copy(ctx, 'page.card.6.food', ''))}</div>`)
    + at(80, 700, 900, 44, `<div class="b" style="font-size:34px;line-height:44px">${E(copy(ctx, 'page.card.6.grower', ''))}. ${E(copy(ctx, 'page.card.6.km', ''))}.</div>`)
    + at(80, 790, 800, 44, `<div class="b" style="font-size:34px;line-height:44px">${E(copy(ctx, 'page.use.picked', ''))}</div>`)
    + hr(80, 930, 1320, t.ink, 3)
    + at(840, 842, 560, 96, `<div class="d" style="font-size:84px;line-height:96px;text-align:right;color:${price}">${E(copy(ctx, 'page.card.6.price', ''))}</div>`);
  return { w: CW, h: CH, html: `<div data-contrast="demo" class="a" style="left:0;top:0;width:${CW}px;height:${CH}px;background:${G.paper};--ink:${t.ink};--quiet:${t.quiet};--soft:${t.soft};--hair:${t.hair};--wash:${t.wash};color:${t.ink}">${inner}</div>` };
}
function compositions(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, M = measure(ctx), t = tones(ctx, G.paper), tb = tones(ctx, G.board);
  const art = (id, name, fn) => ({ id, name, no: fullFolio(id), html: asArt(fn(ctx), `art-${id}`) });
  const arts = [art('cover', 'Cover', pages1.cover), art('palette', 'Palette', pages2.palette), art('scale', 'Scale', scale)];
  const text = E(copy(ctx, 'page.compositions.text', `Pages ${arts.map((a) => a.no).join(', ')}, as they sit on one card.`));
  if (mockupsOn(ctx)) {
    const frame = { left: 0, top: 40, w: 1280, h: 632, fx: 0.55, fy: 0.55, zoom: 1.3 };
    const body = at(0, 40, 1280, 632, photo(ctx, 'IMG-07', frame), { style: 'overflow:hidden' }) + warp(ctx, 'IMG-07', 'card', frame, cardArt(ctx, G, arts, M));
    return page(ctx, 'compositions', G.board, body + field(ctx, 40, 64, 340, 148, G.board, at(24, 20, 292, 16, '<span class="lb">Layout</span>') + at(24, 44, 292, 56, '<h1 class="h1" style="font-size:40px">Compositions</h1>') + at(24, 100, 292, 40, `<div class="b" style="font-size:14px;line-height:20px">${text}</div>`)));
  }
  const K = 1 / 3, PW = 427, PH = 240, pos = [[40, 96], [483, 96], [40, 372]];
  let out = '';
  arts.forEach((a, i) => {
    const [x, y] = pos[i];
    out += at(x, y, PW, PH, `<div data-contrast="demo" style="width:1280px;height:720px;transform:scale(${K});transform-origin:0 0">${a.html}</div>`, { style: `overflow:hidden;box-shadow:0 0 0 1px ${mix(G.paper, t.ink, 0.45)}` })
      + at(x, y + PH + 8, PW, 16, `<span class="lb">${E(a.name)}</span> <span class="m q">${pad(a.no)}</span>`);
  });
  out += at(483, 372, 420, 56, '<h1 class="h1">Compositions</h1>') + at(483, 436, 420, 72, `<div class="b">${text}</div>`);
  if (isSlot(ctx)) out += at(483, 520, 420, 32, nt(ctx, 'Each page is drawn from your own project.'));
  return page(ctx, 'compositions', G.paper, out);
}

export const guidelines = { faces, scale, hierarchy, 'type-rules': typeRules, grid, compositions };
