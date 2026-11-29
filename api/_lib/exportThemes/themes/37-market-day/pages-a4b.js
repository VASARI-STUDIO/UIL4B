// Theme 37, Market Day: the A4 portrait edition (794 x 1123), part 2: pages 18 to 21, 23, 24, 26 to 28, 30 and 31. pages-a4.js spreads this after pages-a4a.js.
// Same frame as part 1: twelve month rows of 86 from y 48, the field a full-width Wattle band over the rows in season, content x 48 to 762, the card at the band's right end.
// Every page is composed for portrait, flat (mockups are never drawn at A4), and text that sits on the band is set in a Wattle field of its own.
// A slot is real-size ghost type with one mono note, a colour field in place of each photograph, and none of the demo brand's words.
import { FIELDS, fullFolio, fieldIndex, pad, mix, groundsOf, tones, onTone, at, hr, vr, fill, svgAt, field, measure, word, berries, ghostRule, isSlot, PHOTO_NOTE, n1 } from './kit.js';
import { copy } from './showcase.js';
import { photo } from './photos.js';
import { W, H, L, R, CW, my, bandsOf, a4page, a4a, acrossY, onBand, h1, lead, nt, gl, rgba } from './pages-a4a.js';
import { labelArt, LW, LH } from './pages-3.js';
import { phoneArt, heroArt, PW, PH, HW, HH, panelArt, CPW, CPH, printCard, doorArt, DW, DH, wrapLines } from './pages-4.js';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// a page drawn for the page, scaled down to sit on another: its section becomes a plain box at 794 x 1123
const asArt = (html, name) => html.replace(/^<section class="pg md" data-page="[^"]*" style="/, `<div class="pg md" data-page="${name}" style="break-after:auto;break-inside:auto;position:relative;width:${W}px;height:${H}px;`).replace(/<\/section>$/, '</div>');
const scaled = (k, w, h, html) => `<div style="width:${w}px;height:${h}px;transform:scale(${k});transform-origin:0 0">${html}</div>`;

// ---- 18 Typefaces: three specimen rows, the display face's word standing on the band's top edge, the glyphs under the band ----
function faces(ctx) {
  const G = groundsOf(ctx), M = measure(ctx), E = ctx.esc, g = G.board, bands = bandsOf(18);
  const B = ctx.brand, dn = String(B.fonts.display.family), bn = String(B.fonts.body.family), mn = 'Space Mono';
  const wd = copy(ctx, 'page.faces.word', dn), size = Math.min(220, M.fit(wd, CW, 220, -0.02));
  let out = h1('Typefaces', L, 64, 600, 56) + lead(ctx, L, 138, 520, copy(ctx, 'page.faces.text', `${dn}: names, prices and headlines. ${bn}: reading. ${mn}: weights, distances and values only.`));
  [[dn, 'Names and prices', 'var(--display)'], [bn, 'Reading', 'var(--body)'], [mn, 'Values', 'var(--mono)']].forEach(([name, use, fam], i) => {
    const y = 248 + i * 108;
    out += hr(L, y, CW, i ? 'var(--hair)' : 'var(--ink)', i ? 1 : 2) + at(L, y + 18, 330, 16, `<span class="lb">${E(name)}</span>`) + at(L, y + 42, 330, 18, `<span class="cap q" style="font-size:12px;line-height:16px">${E(use)}</span>`)
      + at(L + 340, y + 8, CW - 340, 92, `<div style="font:400 76px/92px ${fam};text-align:right;white-space:nowrap">Aa</div>`);
  });
  out += acrossY(ctx, M, L, 742, wd, size, g, bands);
  const up = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', lo = 'abcdefghijklmnopqrstuvwxyz 0123456789 $&!?';
  [[up, 944], [lo, 996]].forEach(([s, y]) => { const sz = Math.min(32, M.fit(s, CW, 32, 0.04)); out += at(L, y, CW, 40, `<div class="d" style="font-size:${n1(sz)}px;line-height:40px;letter-spacing:.04em">${E(s)}</div>`); });
  return a4page(ctx, 'faces', g, out, { cardNote: 'Example: Quandongs, 6 km.' });
}

// ---- 19 Scale: the page is one price card blown up (Price red, Paper type); the display word across the top, the four other sizes stacked with their tokens above them ----
function scale(ctx) {
  const G = groundsOf(ctx), M = measure(ctx), E = ctx.esc, g = G.price, t = tones(ctx, g), slot = isSlot(ctx), dn = String(ctx.brand.fonts.display.family), bn = String(ctx.brand.fonts.body.family);
  const w0 = copy(ctx, 'page.scale.0', dn), size = Math.min(250, M.fit(w0, CW, 250, -0.02)), b0 = 76 + size * M.cap;
  let out = word(M, L, b0, E(w0), size, { style: 'letter-spacing:-.02em' })
    + at(L, b0 + 18, 400, 16, `<span class="m">Display ${n1(size)}/0.9</span>`);
  const Lt = (k, fb, ghostLine) => (slot ? gl(ctx, ghostLine) : E(copy(ctx, `page.scale.${k}`, fb)));
  const rows = [[50.4, 'h1', Lt(1, '', 'A line of 5 to 8 words'), 'H1 48/1.05'], [32.2, 'h2', Lt(2, '', 'A second line'), 'H2 28/1.15'], [24, 'b', Lt(3, '', 'A line of reading'), 'Body 16/24'], [18, 'cap', Lt(4, '', 'A caption'), 'Caption 13/18']];
  const ex = Math.max(0, Math.min(20, (690 - (b0 + 62 + rows.reduce((a, r) => a + 28 + r[0] + 20, 0) + 24)) / 5));
  let y = b0 + 62;
  rows.forEach(([lh, cls, txt, token]) => {
    out += hr(L, y, CW, rgba(t.ink, 0.4)) + at(L, y + 8, 300, 16, `<span class="m">${token}</span>`) + at(L, y + 28, CW, lh, `<div class="${cls}">${txt}</div>`);
    y += 28 + lh + 20 + ex;
  });
  out += hr(L, y, CW, rgba(t.ink, 0.4)) + at(L, y + 8, CW, 16, `<span class="m">${E(dn)}, ${E(bn)}, Space Mono</span>`);
  out += onBand(ctx, L, 756, 500, 132, at(0, 0, 400, 16, '<span class="lb">One size for each job</span>') + at(0, 28, 500, 100, `<div class="b">${E(copy(ctx, 'page.scale.text', 'Display sets one name or one price a page. Body never goes under 16 px on screen, and the caption is the smallest type that carries a sentence.'))}</div>`));
  out += word5(ctx, M, t);
  return a4page(ctx, 'scale', g, out, { cardNote: 'Example: Quandongs, 6 km.' });
}
const word5 = (ctx, M, t) => word(M, L, 1050, '5', 168, { style: `color:${t.soft}` }).replace('<div class="a d', '<div data-contrast="demo" aria-hidden="true" class="a d') + at(170, 1024, 300, 16, '<span class="lb">Sizes in the book</span>');

// ---- 20 In use: the bag label (60 x 40 mm) at 11.9 px a millimetre across the page, its four jobs listed in the band ----
function hierarchy(ctx) {
  const G = groundsOf(ctx), M = measure(ctx), E = ctx.esc, slot = isSlot(ctx), g = G.board, art = labelArt(ctx, G, M), k = CW / LW;
  let out = at(L, 64, 300, 16, '<span class="lb">Type in use</span>') + h1('Bag label', L, 84, 500, 56)
    + at(L, 176, CW, LH * k, scaled(k, LW, LH, art.html)) + at(L, 176 + LH * k + 14, CW, 16, nt(ctx, slot ? 'Your product, its weight and price.' : '60 x 40 mm, drawn at 11.9 px a millimetre.'));
  const rows = [['Name', slot ? 'Display face' : String(ctx.brand.fonts.display.family)], ['Weight', 'Mono'], ['Price', 'Action colour'], ['One fact', 'Body face']];
  out += onBand(ctx, L, 756, 500, 140, rows.map(([a, b], i) => hr(0, i * 35, 500, 'var(--hair)') + at(0, i * 35 + 10, 120, 16, `<span class="lb">${a}</span>`) + at(130, i * 35 + 8, 360, 20, `<span class="m">${E(b)}</span>`)).join(''));
  out += lead(ctx, L, 936, 520, copy(ctx, 'page.use.text', 'The name sets in the display face, the weight in mono, the price in the action colour, one fact in the body face.'));
  return a4page(ctx, 'hierarchy', g, out, { cardNote: 'Example: Quandongs, 6 km.' });
}

// ---- 21 Type rules: three price cards set well, each beside the same card set badly (a "Seconds" crate label), the fault under it; the rule and the title under the band ----
function typeRules(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, slot = isSlot(ctx), t = tones(ctx, G.paper), price = onTone(ctx, G.price, G.paper, 4.5), tr = tones(ctx, G.price), edge = mix(G.paper, t.ink, 0.45);
  const Wd = 340, Ht = 152, txt = (k, key, ghostLine) => { const v = copy(ctx, `page.rules.${k}.${key}`, ''); return v ? E(v) : gl(ctx, ghostLine); };
  const card = (k, bad) => {
    const nameCss = `font:400 28px/32px var(--display);color:var(--ink);${bad === 0 ? 'text-transform:uppercase;' : ''}`;
    const pCss = `font:400 ${bad === 1 ? 14 : 28}px/32px var(--display);color:${price}`;
    let inner = at(16, 16, 200, 40, `<div style="${nameCss}white-space:normal">${txt(k, 'food', 'Your product')}</div>`) + at(Wd - 16 - 100, 16, 100, 36, `<div style="${pCss};text-align:right">${txt(k, 'price', '$0')}</div>`);
    if (bad === 2) inner += at(Wd - 16 - 100, 52, 100, 36, `<div style="font:400 28px/32px var(--display);color:${price};text-align:right">${txt(k, 'price2', '$0')}</div>`);
    else inner += at(Wd - 16 - 100, 52, 100, 20, `<div class="cap" style="text-align:right">${txt(k, 'unit', 'a unit')}</div>`);
    inner += at(16, Ht - 36, 170, 20, `<span class="m">${txt(k, 'place', 'Where from')}</span>`);
    if (bad !== null) inner += fill(Wd - 16 - 72, Ht - 36, 72, 20, G.price) + at(Wd - 16 - 72, Ht - 36, 72, 20, `<span class="lb" style="display:block;text-align:center;line-height:20px;color:${tr.ink}">Seconds</span>`);
    return inner;
  };
  let out = '';
  [0, 1, 2].forEach((k) => {
    const y = 48 + k * 224;
    out += field(ctx, L, y, Wd, Ht, G.paper, card(k, null), `box-shadow:inset 0 0 0 1px ${edge}`) + field(ctx, R - Wd, y, Wd, Ht, G.paper, card(k, k), `box-shadow:inset 0 0 0 1px ${edge}`)
      + at(L, y + Ht + 10, 200, 16, '<span class="lb q">Set well</span>')
      + at(R - Wd, y + Ht + 10, Wd, 60, `<div class="lb" style="color:${price}">Seconds ${pad(k + 1)}</div><div class="b" style="margin-top:4px;font-size:14px;line-height:20px">${slot ? gl(ctx, 'What went wrong') : E(copy(ctx, `page.rules.${k}.fault`, ''))}</div>`);
  });
  out += onBand(ctx, L, 756, 500, 132, at(0, 0, 500, 120, `<div class="b">${slot ? gl(ctx, 'The rule for a card') : E(copy(ctx, 'page.rules.lede', ''))}</div>`));
  out += h1(E(copy(ctx, 'page.rules.title', 'Type rules')), L, 940, 640, 64);
  return a4page(ctx, 'type-rules', G.paper, out, { cardNote: 'Example: Quandongs, 6 km.' });
}

// ---- 23 Grid: the calendar itself is the grid: twelve ruled rows of 86, a month name at the end of each, 86 dimensioned on January, the 8 px baseline in January only ----
function grid(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, t = tones(ctx, G.paper), tw = tones(ctx, G.wattle), F = FIELDS[fieldIndex(23)], rule = rgba(t.ink, 0.3);
  let out = '';
  for (let m = 1; m <= 13; m++) if (m === 13 || !F.months.includes(m)) out += fill(10, my(m), W - 10, 1, rule);
  MONTH_NAMES.forEach((name, i) => { out += at(R - 130, my(i + 1) + 8, 130, 16, `<span class="lb" style="display:block;text-align:right;color:${F.months.includes(i + 1) ? tw.ink : t.ink}">${name}</span>`); });
  // January: the 8 px baseline, and 86 dimensioned
  for (let y = 56; y < 134; y += 8) out += hr(L, y, 320, rgba(t.ink, (y - 48) % 32 === 0 ? 0.4 : 0.16));
  out += at(380, 84, 60, 16, '<span class="m q">8 px</span>') + vr(500, 48, 86, t.ink) + hr(494, 48, 13, t.ink) + hr(494, 133, 13, t.ink) + at(516, 82, 60, 16, '<span class="m">86</span>');
  // February and March: the title and its line
  out += h1(E(copy(ctx, 'page.grid.title', 'Grid')), L, 148, 400, 56) + lead(ctx, L, 232, 470, copy(ctx, 'page.grid.text', 'Twelve rows, one a month. The field marks what is in.'), 'font-size:15px;line-height:22px');
  // April to September: one value to a row
  [['12', 'Rows'], ['86', 'Row px'], ['0', 'Gutter px'], ['48', 'Left margin px'], ['32', 'Right margin px'], ['8', 'Baseline px']].forEach(([v, l], i) => {
    const y = my(4 + i);
    out += at(L, y + 16, 130, 56, `<div class="d" style="font-size:48px;line-height:56px;letter-spacing:-.01em">${v}</div>`) + at(190, y + 34, 300, 16, `<span class="lb q">${l}</span>`);
  });
  out += onBand(ctx, L, my(10) + 22, 480, 128, at(0, 0, 480, 100, `<div class="b">${E(copy(ctx, 'page.grid.snap', 'Everything snaps to a row or to the 8 px line. Nothing sits between.'))}</div>`));
  return a4page(ctx, 'grid', G.paper, out, { cardNote: 'Example: Quandongs, 6 km.' });
}

// ---- 24 Compositions: pages 1, 13 and 19 as they sit on one card, three sheets at 29% in a row, the title at its largest ----
function compositions(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, M = measure(ctx), t = tones(ctx, G.paper);
  const art = (id, name, fn) => ({ id, name, no: fullFolio(id), html: asArt(fn(ctx), `art-${id}`) });
  const arts = [art('cover', 'Cover', a4a.cover), art('palette', 'Palette', a4a.palette), art('scale', 'Scale', scale)];
  const text = copy(ctx, 'page.compositions.text', `Pages ${arts.map((a) => a.no).join(', ')}, as they sit on one card.`);
  const size = Math.min(104, M.fit('Compositions', CW, 104, -0.02));
  let out = at(L, 64, CW, size * 1.05, `<h1 class="h1" style="font-size:${n1(size)}px;line-height:1.05;letter-spacing:-.02em">Compositions</h1>`) + lead(ctx, L, 64 + size * 1.05 + 20, 470, text);
  const K = 0.29, PWd = Math.round(W * K), PHt = Math.round(H * K);
  arts.forEach((a, i) => {
    const x = L + i * (PWd + 12), y = 392;
    out += at(x, y, PWd, PHt, `<div data-contrast="demo">${scaled(K, W, H, a.html)}</div>`, { style: `overflow:hidden;box-shadow:0 0 0 1px ${mix(G.paper, t.ink, 0.45)}` })
      + at(x, y + PHt + 10, PWd, 16, `<span class="lb">${E(a.name)}</span> <span class="m q">${pad(a.no)}</span>`);
  });
  out += onBand(ctx, L, 852, 480, 100, at(0, 0, 480, 20, '<span class="lb">Drawn at 29%</span>') + (isSlot(ctx) ? at(0, 28, 480, 32, nt(ctx, 'Each page is drawn from your own project.')) : at(0, 28, 480, 60, `<div class="b" style="font-size:15px;line-height:22px">The three sheets above, side by side, as the card carries them.</div>`)));
  return a4page(ctx, 'compositions', G.paper, out, { cardNote: 'Example: Quandongs, 6 km.' });
}

// ---- 26 Digital: a Board field with the phone drawn at 64% and the web page at 29%, the title and its line anchored to the field's foot, the sizes in the band ----
function digital(ctx) {
  const G = groundsOf(ctx), M = measure(ctx), E = ctx.esc, slot = isSlot(ctx), tb = tones(ctx, G.board), ph = phoneArt(ctx, G, M), hero = heroArt(ctx, G, M);
  const k = 0.64, sw = PW * k, sh = PH * k, hw = 370, kh = hw / HW, hh = HH * kh;
  const inner = fill(24, 44, sw + 20, sh + 20, mix(G.board, G.paper, 0.14), `border-radius:30px;box-shadow:inset 0 0 0 1px ${tb.hair}`)
    + at(34, 54, sw, sh, scaled(k, PW, PH, ph.html), { style: 'overflow:hidden;border-radius:22px' })
    + at(320, 44, hw, hh, scaled(kh, HW, HH, hero.html), { style: `overflow:hidden;box-shadow:0 0 0 1px ${tb.hair}` })
    + h1('Digital', 320, 540, 370, 64) + at(320, 626, 370, 120, `<div class="b">${E(copy(ctx, 'page.digital.text', 'One field, one headline, one button on the web. On the phone, the order and when to collect it.'))}</div>`);
  const out = field(ctx, L, 64, CW, 800, G.board, inner)
    + onBand(ctx, L, 928, 480, 100, at(0, 0, 480, 40, nt(ctx, slot ? 'Your web page, 1280 x 800, shown at 29%.' : 'Web, 1280 x 800, shown at 29%.')) + at(0, 44, 480, 48, nt(ctx, slot ? 'Your phone screen. Example: an order or a booking, one screen.' : 'Phone, 390 x 1073, shown at 64%.')));
  return a4page(ctx, 'digital', G.paper, out, { cardNote: 'Example: Quandongs, 6 km.' });
}

// ---- 27 Print: the crate end on a Price red field, the price card at actual size (100 x 70 mm) under it ----
function print(ctx) {
  const G = groundsOf(ctx), M = measure(ctx), E = ctx.esc, slot = isSlot(ctx), t = tones(ctx, G.paper), tp = tones(ctx, G.price);
  let fld;
  if (slot) fld = svgAt(300, -40, 520, 520, berries(520, mix(G.price, tp.ink, 0.12), mix(G.price, tp.ink, 0.12))) + at(24, 300, 360, 64, nt(ctx, PHOTO_NOTE));
  else { const art = panelArt(ctx, G, M), k = 0.6; fld = at(26, 30, CPW * k, CPH * k, scaled(k, CPW, CPH, art.html), { style: 'overflow:hidden' }) + at(26, 328, 400, 16, nt(ctx, 'The crate end, drawn at 60%.')); }
  let out = h1('Print', L, 56, 500, 96) + field(ctx, L, 200, CW, 370, G.price, fld) + printCard(ctx, G, L, 610);
  out += at(450, 612, 312, 16, '<span class="lb">Price card</span>') + at(450, 638, 312, 36, '<div class="m" style="font-size:28px;line-height:36px">100 x 70 mm</div>') + hr(450, 692, 312, t.hair) + at(450, 704, 312, 40, nt(ctx, 'Shown at actual size.'));
  out += onBand(ctx, L, 928, 480, 100, at(0, 0, 480, 100, `<div class="b">${E(copy(ctx, 'page.print.text', 'The card prints at actual size, 100 x 70 mm. Name and place on the left, the price in the action colour.'))}</div>`));
  return a4page(ctx, 'print', G.paper, out, { cardNote: 'Example: Quandongs, 6 km.' });
}

// ---- 28 Social: one season in four 4:5 posts, two by two, and the 9:16 story beside them ----
function social(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, slot = isSlot(ctx), g = G.board, tb = tones(ctx, g), price = onTone(ctx, G.price, G.paper, 4.5);
  const posts = [
    { ground: G.price, photo: ['IMG-04', { fx: 0.49, fy: 0.3, zoom: 1.6 }], band: G.price, cap: 'In' }, { ground: G.paper, cap: 'Where from' },
    { ground: G.paper, photo: ['IMG-02', { fx: 0.5, fy: 0.5, zoom: 1.2 }], band: G.wattle, cap: 'Last call' }, { ground: G.price, cap: 'Gone' },
  ];
  const fb = ['In: quandongs.', 'Where from, how far.', 'Last handfuls.', 'Gone till November.'];
  let out = h1('Social', L, 64, 400, 56) + lead(ctx, L, 138, 470, copy(ctx, 'page.social.text', 'One season in four posts: what is in, where from, the last call, gone.'));
  posts.forEach((p, i) => {
    const x = L + (i % 2) * 248, y = 220 + Math.floor(i / 2) * 330, tp = tones(ctx, p.ground), line = slot ? gl(ctx, 'Your line, 2 to 4 words.') : E(copy(ctx, `page.social.${i}`, fb[i]));
    let inner;
    if (p.photo && !slot) {
      inner = at(0, 0, 232, 290, photo(ctx, p.photo[0], { w: 232, h: 290, ...p.photo[1] })) + fill(0, 190, 232, 100, p.band)
        + at(16, 198, 200, 84, `<div class="d" style="font-size:30px;line-height:32px;white-space:normal;color:${tones(ctx, p.band).ink};display:flex;align-items:flex-end;height:100%">${line}</div>`);
    } else inner = at(16, 16, 200, 16, p.photo ? nt(ctx, 'Your photograph.') : '') + at(16, 150, 200, 124, `<div class="d" style="font-size:30px;line-height:32px;white-space:normal;text-wrap:balance;color:${tp.ink};display:flex;align-items:flex-end;height:100%">${line}</div>`);
    out += field(ctx, x, y, 232, 290, p.ground, inner) + at(x, y + 298, 232, 16, `<span class="m">${pad(i + 1)} ${E(p.cap)}</span>`);
  });
  const st = tones(ctx, G.paper);
  const sInner = svgAt(16, 16, 40, 40, berries(40, slot ? st.wash : price, slot ? st.hair : G.board))
    + (slot ? at(16, 80, 148, 100, `<div class="d" style="font-size:26px;line-height:30px;white-space:normal;color:${st.soft}">${gl(ctx, 'Your line, 2 to 4 words.')}</div>`)
      : at(16, 80, 148, 36, `<div class="d" style="font-size:26px;line-height:30px">${E(copy(ctx, 'page.social.story.food', ''))}</div>`) + hr(16, 140, 148, st.ink, 2)
        + at(16, 156, 148, 120, `<div class="d" style="font-size:36px;line-height:40px;white-space:normal;color:${price}">${E(copy(ctx, 'page.social.story.price', ''))}</div>`));
  out += field(ctx, 582, 220, 180, 320, G.paper, sInner) + at(582, 548, 180, 16, '<span class="m">Story, 9:16</span>');
  out += onBand(ctx, L, 928, 480, 60, at(0, 0, 480, 40, nt(ctx, 'Posts 1080 x 1350 px. Story 1080 x 1920 px.')));
  return a4page(ctx, 'social', g, out, { cardNote: 'Example: Quandongs, 6 km.' });
}

// ---- 30 On one page: the title in the January band, the whole kit as it sits on the trestle (0.6 px a millimetre), the December band under it ----
function summary(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, slot = isSlot(ctx), g = G.paper, t = tones(ctx, g), tp = tones(ctx, G.price), price = onTone(ctx, G.price, G.paper, 4.5);
  const wood = mix(g, t.ink, 0.14), edge = mix(g, t.ink, 0.5), slat = mix(g, t.ink, 0.1), S = 1.2;
  const crate = (x, y, w, h, inner) => fill(x, y, w, h, wood, `box-shadow:inset 0 0 0 2px ${edge}`) + fill(x + 10, y + 10, w - 20, h - 20, g, `box-shadow:inset 0 0 0 1px ${slat}`) + inner;
  let top = fill(0, 0, 595, 520, mix(g, t.ink, 0.05), `box-shadow:inset 0 0 0 1px ${edge}`);
  top += crate(16, 16, 280, 190, svgAt(16 + 65, 16 + 20, 150, 150, slot ? berries(150, mix(g, t.ink, 0.16), mix(g, t.ink, 0.16)) : berries(150, price, G.board)));
  top += crate(307, 16, 272, 190, slot ? field(ctx, 317, 26, 252, 170, G.price, at(16, 130, 220, 32, nt(ctx, 'Your photograph.'))) : at(317, 26, 252, 170, photo(ctx, 'IMG-01', { w: 252, h: 170, fx: 0.62, fy: 0.42, zoom: 1.4 }), { style: 'overflow:hidden' }));
  let cc = '';
  [G.board, G.price, G.wattle, G.paper].forEach((c, i) => { cc += fill(26 + (i % 2) * 86, 232 + Math.floor(i / 2) * 64, 78, 56, c, c === G.paper ? `box-shadow:inset 0 0 0 1px ${edge}` : ''); });
  top += crate(16, 222, 180, 140, cc);
  top += fill(212, 222, 150, 210, G.paper, `box-shadow:inset 0 0 0 2px ${edge}`) + hr(212, 246, 150, edge) + hr(212, 250, 150, slat)
    + at(226, 268, 124, 150, `<div class="d" style="font-size:24px;line-height:28px;white-space:normal;${slot ? `color:${t.soft}` : ''}">${slot ? 'Your line, up to 8 words.' : E(copy(ctx, 'lines.primary'))}</div>`);
  top += fill(378, 222, 90, 90, g, `box-shadow:inset 0 0 0 2px ${edge}`) + at(378, 222, 90, 90, `<div class="d" style="font-size:44px;line-height:90px;text-align:center">Aa</div>`)
    + fill(480, 222, 90, 90, G.price, `box-shadow:inset 0 0 0 2px ${edge}`) + at(480, 222, 90, 90, `<div class="d" style="font-size:36px;line-height:90px;text-align:center;color:${slot ? tp.soft : tp.ink}">${slot ? '$0' : E(copy(ctx, 'page.use.price', ''))}</div>`);
  let out = onBand(ctx, L, 60, 500, 152, at(0, 0, 500, 58, '<h1 class="h1" style="font-size:52px;line-height:1.1">On one page</h1>') + at(0, 66, 480, 80, `<div class="b">${E(copy(ctx, 'page.summary.text', 'The mark, the photograph, the four colours, the type and the line, laid out as they sit on the stall.'))}</div>`));
  out += at(L, 252, 595, 520, top, { style: `transform:scale(${S});transform-origin:0 0` }) + at(L, 252 + 520 * S + 14, 400, 16, nt(ctx, `Drawn at ${n1(0.5 * S)} px a millimetre.`));
  return a4page(ctx, 'summary', g, out, { cardNote: 'Example: Quandongs, 6 km.' });
}

// ---- 31 Contact: the closing line in three tall lines, the van door beside it at 42%, three rows of contact, the version in the December band ----
function contact(ctx) {
  const G = groundsOf(ctx), M = measure(ctx), E = ctx.esc, slot = isSlot(ctx), g = G.board, t = tones(ctx, g), tp = tones(ctx, G.price);
  let out = '';
  const title = copy(ctx, 'page.contact.title', "Closed when it's gone."), tr = -0.02, cw = 480;
  let size = 130, lines = wrapLines(M, title, cw, size, tr);
  while (size > 56 && (lines.length > 3 || lines.some((l) => M.width(l, size, tr) > cw))) { size -= 4; lines = wrapLines(M, title, cw, size, tr); }
  lines.forEach((l, i) => { out += at(L, 346 + i * size * 0.94 - size * M.base, cw + 8, size, `<div class="d" style="font-size:${n1(size)}px;letter-spacing:${tr}em;line-height:${n1(size)}px">${E(l)}</div>`); });
  const k = 0.42, dw = DW * k, dh = DH * k;
  if (slot) out += field(ctx, 559, 270, dw, dh, G.price, svgAt(-30, 20, 300, 300, berries(300, mix(G.price, tp.ink, 0.12), mix(G.price, tp.ink, 0.12))) + at(16, dh - 100, dw - 32, 80, nt(ctx, PHOTO_NOTE)));
  else out += at(559, 270, dw, dh, scaled(k, DW, DH, doorArt(ctx, G, M).html), { style: 'overflow:hidden' });
  out += at(559, 270 + dh + 10, dw, 32, nt(ctx, slot ? 'Your van or your stall, a door or a sign.' : 'The van door, drawn at 42%.'));
  const where = slot ? gl(ctx, 'Where to find you, one line.') : E(copy(ctx, 'page.contents.line', ''));
  const mail = slot ? ghostRule(ctx, 'Your contact email.', 'Who to ask before changing the mark.') : E(copy(ctx, 'page.contact.email', ''));
  let y = 700;
  [["Find us", where, 40], ['The mark', E('Ask before you change the mark.'), 40], ['Write to', mail, slot ? 72 : 40]].forEach(([lab, val, h]) => {
    out += hr(L, y, 470, t.hair) + at(L, y + 12, 100, 16, `<span class="lb">${lab}</span>`) + at(L + 112, y + 8, 358, h, `<div class="b" style="line-height:24px">${val}</div>`); y += h + 12;
  });
  const ver = copy(ctx, 'page.cover.ver', String(ctx.versionLine || 'Version 1.0'));
  out += onBand(ctx, L, 1008, 500, 52, at(0, 18, 100, 16, '<span class="lb">Version</span>') + at(112, 14, 380, 24, `<div class="b" style="line-height:24px">${E(ver)}</div>`));
  return a4page(ctx, 'contact', g, out, { cardNote: 'Example: Quandongs, 6 km.' });
}

export const a4b = { faces, scale, hierarchy, 'type-rules': typeRules, grid, compositions, digital, print, social, summary, contact };
