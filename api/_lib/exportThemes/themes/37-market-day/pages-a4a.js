// Theme 37, Market Day: the A4 portrait edition (794 x 1123), pages 1 to 16 and the seven section openers. pages-a4.js joins this with the stubs for the pages not yet drawn here.
// The calendar turns as a wall calendar does: twelve month rows of 86 from y 48 to 1080, the month initials in the left margin at x 14. The field becomes a Wattle band across the rows
// in season, x 0 to 794. Margins: left 48, right 32 (content x 48 to 762). The price card sits at the band's right end (x 570 to 762); a band of one month hangs it below.
// Every page is composed for portrait. Text that sits on the band is set in a Wattle field of its own (tones measured on Wattle); nothing is a squeezed 16:9 page.
// Mockups are off by default, so photo pages draw a photograph or a designed colour field. A slot is real-size ghost type with one mono note, and photo slots are colour fields.
import { ratio, hexToRgb } from '../../engine/color.js';
import { SECTIONS, FIELDS, MONTHS, fullFolio, fieldIndex, runsOf, freeRun, pad, mix, groundsOf, tones, onTone, at, hr, vr, fill, svgAt, field, measure, word, berries, ghost, ghostRule, isGhost, isSlot, PHOTO_NOTE, nameOf, n1, varsOf } from './kit.js';
import { copy } from './showcase.js';
import { photo } from './photos.js';
import { lock, lockInk, roles, usesOf, cname, ghostFill, nameFor } from './pages-2.js';

export const W = 794, H = 1123, L = 48, R = 762, CW = 714, RH = 86, Y0 = 48;
export const my = (m) => Y0 + RH * (m - 1);
export const bandsOf = (n) => runsOf(FIELDS[fieldIndex(n)].months).map((r) => ({ y0: my(r.m0), y1: my(r.m1) + RH, m0: r.m0, m1: r.m1 }));
const sec = (open) => SECTIONS.find((s) => s.open === open);
const nt = (ctx, s) => `<span class="nt">${ctx.esc(s)}</span>`;
const gl = (ctx, line) => ghostRule(ctx, line, '');
const rgba = (hex, a) => { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; };
const h1 = (txt, x, y, w, size = 48, extra = '') => at(x, y, w, Math.round(size * 1.1), `<h1 class="h1" style="font-size:${size}px;line-height:1.1;${extra}">${txt}</h1>`);
const lead = (ctx, x, y, w, txt, extra = '') => at(x, y, w, 96, `<div class="b" style="${extra}">${ctx.esc(txt)}</div>`);
// text that sits on the band: a Wattle field of its own, so every tone is measured on Wattle. Coordinates inside are relative to the field.
const onBand = (ctx, x, y, w, h, inner) => field(ctx, x, y, w, h, groundsOf(ctx).wattle, inner);

// ---- the frame: the field as a band, the month initials, the foot, the price card ----
function a4card(ctx, fi, band, { note = '', y = null, ground } = {}) {
  const G = groundsOf(ctx), t = tones(ctx, G.paper), E = ctx.esc, w = 192, x = R - w, minH = 156, price = onTone(ctx, G.price, G.paper, 4.5);
  let inner;
  if (isSlot(ctx)) inner = `<div><span class="ph-b"><span class="ph-w" style="font:400 24px/28px var(--display)">${E(note ? "What's in, one line." : "What's in")}</span>${note ? `<span class="ph-m">${E(note)}</span>` : ''}</span></div>`;
  else {
    const c = (k) => E(copy(ctx, `page.card.${fi}.${k}`, ''));
    inner = `<div><div class="cf">${c('food')}</div><div class="cg">${c('grower')}</div><div class="m" style="margin-top:8px;white-space:normal">${c('km')}</div></div><div class="cp" style="color:${price}">${c('price')}</div>`;
  }
  const inside = y == null && band.y1 - band.y0 >= 172;
  const pos = y != null ? `top:${y}px` : inside ? `bottom:${H - (band.y1 - 8)}px` : `top:${band.y0 + 12}px`;
  const edge = !inside && ground === G.paper ? `box-shadow:inset 0 0 0 1px ${t.hair};` : '';
  return `<div class="a card" style="left:${x}px;${pos};width:${w}px;min-height:${minH}px;background:${G.paper};${edge}${varsOf(t)}">${inner}</div>`;
}
function a4page(ctx, id, ground, body, { card = true, cardNote = '', cardY = null, over = '' } = {}) {
  const n = fullFolio(id), fi = fieldIndex(n), G = groundsOf(ctx), t = tones(ctx, ground), tw = tones(ctx, G.wattle), months = FIELDS[fi].months, bands = bandsOf(n), free = !!ctx.skeleton;
  const fld = bands.map((b) => fill(0, b.y0, W, b.y1 - b.y0, G.wattle)).join('');
  const init = MONTHS.map((m, i) => {
    const on = months.includes(i + 1);
    return fill(0, my(i + 1), 10, 1, on ? tw.hair : t.hair) + at(14, my(i + 1) + 8, 24, 16, `<span class="lb" style="color:${on ? tw.ink : t.quiet}">${m}</span>`);
  }).join('');
  const brand = free ? 'Made with UIL4B' : copy(ctx, 'page.foot.brand', `${nameOf(ctx)}. Brand guidelines.`);
  const sec1 = sectionName(id);
  const foot = hr(L, 1085, CW, t.hair) + at(L, 1096, 330, 16, `<span class="ft" style="color:${t.ink}">${ctx.esc(brand)}</span>`)
    + at(406, 1096, 200, 16, `<span class="ft" style="color:${t.ink}">${ctx.esc(sec1)}</span>`) + at(R - 100, 1096, 100, 16, `<span class="m" style="color:${t.ink};font-size:11px">${pad(n)}</span>`, { style: 'text-align:right' });
  return `<section class="pg md" data-page="${id}" style="${varsOf(t)}">${fld}${init}${body}${foot}${card ? a4card(ctx, fi, bands[0], { note: cardNote, y: cardY, ground }) : ''}${over}</section>`;
}
const sectionName = (id) => (id === 'cover' ? 'Cover' : id === 'contents' ? 'Contents' : (SECTIONS.find((s) => s.open === id || s.pages.some((p) => p[0] === id)) || { name: '' }).name);

// a display word that crosses the band edges: cut into slices at the band's top and bottom, each set in the ink of what lies under it
function acrossY(ctx, M, x, base, raw, size, ground, bands, track = -0.02) {
  const G = groundsOf(ctx), E = ctx.esc, top = base - size * M.base, bot = top + size * 1.2;
  const cuts = [...new Set([0, H, ...bands.flatMap((b) => [b.y0, b.y1])])].sort((a, b) => a - b);
  let out = '', first = true;
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i], b = cuts[i + 1];
    if (b <= top - 4 || a >= bot) continue;
    const inside = bands.some((r) => a >= r.y0 && b <= r.y1);
    const ink = tones(ctx, inside ? G.wattle : ground).ink;
    out += at(0, a, W, b - a, `<span class="d" style="position:absolute;left:${n1(x)}px;top:${n1(top - a)}px;font-size:${n1(size)}px;letter-spacing:${track}em;color:${ink}"${first ? '' : ' aria-hidden="true"'}>${E(raw)}</span>`, { style: 'overflow:hidden' });
    first = false;
  }
  return out;
}

// ---- the opener: the ground ruled in the twelve rows, the name across the band (fitted to 714, capped 128), the section's pages as rows in the widest free run ----
function opener(ctx, open) {
  const s = sec(open), n = fullFolio(open), F = FIELDS[fieldIndex(n)], G = groundsOf(ctx), M = measure(ctx), E = ctx.esc;
  const ground = G[s.ground], t = tones(ctx, ground), bands = bandsOf(n), band = bands[0], fr = freeRun(F.months);
  const size = Math.min(128, M.fit(s.name, CW, 128, -0.02)), base = band.y0 + Math.min(band.y1 - band.y0 - 16, 130);
  const nP = s.pages.length, listH = 32 + nP * 64, top = fr.m0 > band.m1 ? band.y1 + 56 : band.y0 - 80 - listH;
  let out = '';
  for (let k = 1; k <= 13; k++) {
    const y = my(k);
    if ((y > top - 8 && y < top + listH + 8) || (y > base - size * M.cap - 6 && y < base + 6)) continue;
    out += fill(10, y, W - 10, 1, rgba(t.ink, 0.15));
  }
  out += acrossY(ctx, M, L, base, s.name, size, ground, bands);
  // the section's number, big and soft, in the larger of the free spaces left outside the band and the list
  const nextBand = bands.find((b) => b.y0 > band.y1), floor = nextBand ? nextBand.y0 - 120 : 1040;
  const spans = fr.m0 > band.m1 ? [[60, band.y0 - 24], [top + listH + 24, floor]] : [[60, top - 24], [Math.max(band.y1 + 24, band.y0 + 236), floor]];
  const sp = spans.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0];
  if (sp[1] - sp[0] > 160) { const ns = Math.min(420, (sp[1] - sp[0]) / 0.72); out += word(M, L, sp[1], String(s.n), ns, { w: CW, style: `text-align:right;color:${t.soft}` }); }
  out += at(L, top, 400, 16, `<span class="lb">Section ${s.n} of ${SECTIONS.length}</span>`);
  s.pages.forEach(([id, name], i) => {
    const y = top + 32 + i * 64;
    out += hr(L, y, CW, i ? 'var(--hair)' : 'var(--ink)', i ? 1 : 2) + at(L, y + 24, 48, 16, `<span class="m q">${pad(fullFolio(id))}</span>`) + word(M, L + 64, y + 44, E(name), 28);
  });
  return a4page(ctx, open, ground, out);
}

// ---- 1 Cover: the name across the band's lower edge, the line and the mark below it ----
function cover(ctx) {
  const G = groundsOf(ctx), t = tones(ctx, G.paper), M = measure(ctx), E = ctx.esc, slot = isSlot(ctx), bands = bandsOf(1);
  const nm = nameOf(ctx) || 'Your name', size = M.fit(nm, 520, 200, -0.02);
  let out = acrossY(ctx, M, L, 250, nm, size, G.paper, bands) + (slot ? at(L, 266, 480, 16, nt(ctx, 'Your logo, SVG, replaces the name.')) : '');
  for (let m = 3; m <= 12; m++) if (my(m) < 740 || my(m) > 970) out += fill(10, my(m), W - 10, 1, rgba(t.ink, 0.12));
  out += svgAt(362, 290, 400, 400, slot ? berries(400, t.wash, t.hair) : berries(400, onTone(ctx, G.price, G.paper, 3), G.board));
  const line = slot ? ghost(ctx, copy(ctx, 'lines.primary'), 'lines.primary', 'Your line, up to 8 words.', { what: false, example: false }) : E(copy(ctx, 'page.cover.line', ''));
  out += at(L, 760, 440, 200, `<div class="h1" style="font-size:60px;line-height:1.08">${line}</div>`);
  const ver = copy(ctx, 'page.cover.ver', String(ctx.versionLine || 'Version 1.0'));
  out += at(L, 1020, 560, 24, `<span class="b q">${E(copy(ctx, 'page.cover.title', 'Brand guidelines.'))} ${E(ver)}</span>`);
  return a4page(ctx, 'cover', G.paper, out, { cardNote: 'Example: New range, in from March.' });
}

// ---- 2 Contents: the board, the title and its line in the band, seven section rows of 108 under it ----
function contents(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, slot = isSlot(ctx), tb = tones(ctx, G.board), M = measure(ctx), sub = mix(G.board, tb.ink, 0.7);
  const line = slot ? gl(ctx, 'Where to find you, one line.') : E(copy(ctx, 'page.contents.line', ''));
  let out = onBand(ctx, L, 68, 500, 130, at(0, 0, 500, 62, `<h1 class="h1" style="font-size:56px;line-height:1.1">${E(copy(ctx, 'page.contents.title', 'On the board'))}</h1>`) + at(0, 76, 500, 52, `<div class="b" style="font-size:15px;line-height:22px">${line}</div>`));
  SECTIONS.forEach((s, i) => {
    const y = 276 + i * 108, last = s.pages[s.pages.length - 1][0];
    out += hr(L, y, CW, i ? 'var(--hair)' : 'var(--ink)', i ? 1 : 2)
      + at(L, y + 14, 70, 64, `<span class="d" style="font-size:56px;line-height:64px;color:${tb.soft}">${s.n}</span>`)
      + at(L + 84, y + 16, 440, 34, `<div class="h2" style="line-height:34px">${E(s.name)}</div>`)
      + at(L + 84, y + 56, 520, 40, `<span style="font:400 14px/20px var(--body);color:${sub}">${s.pages.map((p) => E(p[1])).join(', ')}</span>`)
      + at(R - 160, y + 24, 160, 16, `<span class="m" style="font-size:14px">${pad(fullFolio(s.open))} to ${pad(fullFolio(last))}</span>`, { style: 'text-align:right' });
  });
  return a4page(ctx, 'contents', G.board, out);
}

// ---- 4 Who we are: the sentence in the band, the line under it, the photograph bleeding right below ----
function who(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, slot = isSlot(ctx), ink = tones(ctx, G.board).ink;
  const desc = copy(ctx, 'description'), ghosted = slot && isGhost(ctx, desc);
  const head = ghosted ? ghostRule(ctx, 'What the brand is, in one sentence.', '15 to 25 words.') : E(desc);
  let pic;
  if (!slot) pic = at(L, 464, 746, 611, photo(ctx, 'IMG-01', { w: 746, h: 611, fx: 0.5, fy: 0.25 }));
  else pic = field(ctx, L, 464, 746, 611, G.board, svgAt(0, 0, 746, 611, `<g transform="translate(250 -20)">${berries(640, mix(G.board, ink, 0.1), mix(G.board, ink, 0.1))}</g>`) + at(24, 551, 560, 40, nt(ctx, PHOTO_NOTE)));
  const bodyTxt = slot ? gl(ctx, 'One line on who it is for.') : E(copy(ctx, 'page.who.body', ''));
  const out = onBand(ctx, L, 152, 500, 224, at(0, 0, 500, 224, `<h1 class="h1" style="font-size:34px;line-height:1.1">${head}</h1>`, { style: 'display:flex;align-items:flex-start' })) + at(L, 412, 500, 24, `<div class="b">${bodyTxt}</div>`) + pic;
  return a4page(ctx, 'who', G.paper, out);
}

// ---- 5 Voice: three registers as Paper cards, each smaller than the last, the rule for each beside or under it ----
function voice(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, slot = isSlot(ctx), tb = tones(ctx, G.board), price = onTone(ctx, G.price, G.paper, 4.5), sub = mix(G.board, tb.ink, 0.7);
  const line = (k, label) => (slot ? gl(ctx, label) : `${E(copy(ctx, `page.voice.${k}`, ''))}${k < 2 ? ` <span style="color:${price}">${E(copy(ctx, `page.voice.${k}.p`, ''))}</span>` : ''}`);
  const card = (x, y, w, h, label, k, size, ghostLine, extra = '') => field(ctx, x, y, w, h, G.paper,
    `<span class="lb a" style="left:16px;top:14px">${label}</span><div class="a big" style="left:16px;top:44px;width:${w - 32}px;font-size:${size}px;line-height:1.08;text-wrap:pretty">${line(k, ghostLine)}</div>${extra}`);
  let out = onBand(ctx, L, 156, 480, 190, at(0, 0, 480, 62, `<h1 class="h1" style="font-size:56px;line-height:1.1">Voice</h1>`) + at(0, 78, 460, 72, `<div class="b">${E(copy(ctx, 'page.voice.text', 'One voice in three places. The smaller the place, the fewer the words.'))}</div>`));
  out += card(L, 424, CW, 232, 'Board', 0, 56, 'A line for the board', slot ? `<div class="a" style="left:16px;bottom:14px;width:680px">${nt(ctx, 'One line for each register, set at the size it is set.')}</div>` : '')
    + card(L, 744, 440, 168, 'Card', 1, 32, 'A line for a card') + card(L, 948, 260, 120, 'Bag', 2, 24, 'A line for a bag');
  if (!slot) {
    const rule = (x, y, w, k) => at(x, y, w, 48, `<div class="b" style="font-size:16px;color:${sub}">${E(copy(ctx, `page.voice.rule.${k}`, ''))}</div>`);
    out += rule(L, 668, CW, 0) + rule(504, 744, 258, 1) + rule(332, 948, 430, 2);
  }
  return a4page(ctx, 'voice', G.board, out);
}

// ---- 6 Words: the sentence under the band, then what is on the board and what is not, in two columns ----
function words(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, slot = isSlot(ctx);
  const boiler = ghost(ctx, copy(ctx, 'voice.boilerplate25'), 'voice.boilerplate25', 'The brand in about 30 words.');
  let out = onBand(ctx, L, 156, 480, slot ? 190 : 80, at(0, 0, 480, 62, `<h1 class="h1" style="font-size:56px;line-height:1.1">Words</h1>`) + (slot ? at(0, 80, 460, 40, nt(ctx, 'Three lines you say, three you do not, in your own voice.')) : ''));
  out += at(L, 424, CW, 170, `<p class="big" style="font-size:32px;line-height:40px;text-wrap:pretty">${boiler}</p>`) + hr(L, 610, CW, 'var(--ink)', 2);
  out += at(L, 630, 340, 16, '<span class="lb">On the board</span>') + at(422, 630, 340, 16, '<span class="lb q">Not on the board</span>');
  for (let i = 0; i < 3; i++) {
    const y = 664 + i * 136;
    for (const [x, kind, key] of [[L, 'write', true], [422, 'not', false]]) {
      const v = copy(ctx, `voice.writeThis.${i}.${kind}`);
      const txt = slot && isGhost(ctx, v) ? gl(ctx, key ? 'A line you say' : "A line you don't") : E(v);
      out += at(x, y + 10, 340, 80, `<div class="h2" style="${key ? '' : 'color:var(--quiet)'}">${txt}</div>`) + hr(x, y + 112, 340, 'var(--hair)');
    }
  }
  return a4page(ctx, 'words', G.paper, out);
}

// ---- 8 The mark: the berries at 320 in the band, the photograph below it ----
function mark(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, slot = isSlot(ctx), tw = tones(ctx, G.wattle);
  const mk = slot ? berries(320, ghostFill(ctx, G.wattle), ghostFill(ctx, G.wattle)) : berries(320, onTone(ctx, G.price, G.wattle, 3), tw.ink);
  let out = h1(E(copy(ctx, 'page.mark.title', 'The mark')), L, 76, 600, 56) + at(L, 160, 440, 96, `<div class="b">${E(copy(ctx, 'page.mark.text', 'Use the mark as drawn. Never redraw, stretch or recolour it.'))}</div>`) + svgAt(L, 322, 320, 320, mk);
  if (slot) out += onBand(ctx, 390, 340, 170, 40, at(0, 0, 170, 40, nt(ctx, 'Your mark, SVG.')));
  if (!slot) out += at(L, 680, 746, 370, photo(ctx, 'IMG-02', { w: 746, h: 370, fx: 0.5, fy: 0.45 })) + at(L, 1056, 600, 18, `<span class="cap">${E(copy(ctx, 'page.mark.cap', ''))}</span>`);
  else out += field(ctx, L, 680, 746, 370, G.price, svgAt(0, 0, 746, 370, `<g transform="translate(300 -60)">${berries(470, ghostFill(ctx, G.price), ghostFill(ctx, G.price))}</g>`) + at(24, 306, 400, 40, nt(ctx, PHOTO_NOTE)));
  return a4page(ctx, 'mark', G.paper, out);
}

// ---- 9 Versions: four tags standing on a counter in the lower zone, the key in the band ----
function versions(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, M = measure(ctx), t = tones(ctx, G.board), slot = isSlot(ctx);
  const defs = [
    { w: 172, h: 344, ground: G.paper, lay: 's', fb: 'Large tag', a: [G.board, 'Text', G.paper, 'Ground'], mark: G.price },
    { w: 116, h: 232, ground: G.board, lay: 's', fb: 'Medium tag', a: [G.paper, 'Ground', G.board, 'Text'], mark: G.paper },
    { w: 92, h: 184, ground: G.price, lay: 'm', fb: 'Small tag', a: [G.paper, 'Ground', G.price, 'Action'], mark: G.paper },
    { w: 72, h: 72, ground: G.wattle, lay: 'm', fb: 'Sticker', a: [G.board, 'Text', G.wattle, 'Mark'], mark: G.board, sticker: true },
  ];
  const base = 1052, xs = [48, 264, 424, 560];
  let out = h1('Versions', L, 76, 600, 56) + lead(ctx, L, 156, 440, copy(ctx, 'page.versions.text', 'One mark, four versions. Each lives on one pair.')) + (slot ? at(L, 214, 440, 16, nt(ctx, 'Your logo versions come from your SVG.')) : '');
  defs.forEach((d, i) => {
    const gt = tones(ctx, d.ground), tag = d.sticker ? '' : `M12 0H${d.w - 12}L${d.w} 12V${d.h}H0V12Z`;
    const x = xs[i];
    const li = slot ? lockInk(ctx, d.ground, G, { size: 14 }) : { berry: d.mark === G.price ? onTone(ctx, G.price, d.ground, 3) : d.mark, stem: i === 0 ? G.board : d.mark, ink: gt.ink };
    const lw = d.lay === 'm' ? (d.sticker ? 36 : 44) : d.w - 28, lk = lock(ctx, M, lw, d.lay, li);
    const edge = ratio(d.ground, G.board) < 1.6;
    const body = d.sticker ? fill(0, 0, d.w, d.h, d.ground)
      : svgAt(0, 0, d.w, d.h, `<path d="${tag}" fill="${d.ground}"${edge ? ` stroke="${t.hair}" stroke-width="1"` : ''}/><circle cx="${d.w / 2}" cy="24" r="5" fill="${G.board}"/>`)
        + svgAt(d.w / 2 - 12, -26, 24, 50, `<path d="M12 50V30M12 24C4 20 4 6 12 4C20 6 20 20 12 24Z" fill="none" stroke="${t.ink}" stroke-width="1.5" stroke-linecap="round"/>`);
    const ly = d.sticker ? (d.h - lk.h) / 2 : d.lay === 'm' ? 52 : 56;
    out += at(x, base - d.h, d.w, d.h, body + at((d.w - lk.w) / 2, ly, lk.w, lk.h, lk.html) + (d.sticker ? '' : at(10, d.h - 24, 60, 16, `<span class="m" style="color:${gt.quiet};font-size:11px">${pad(i + 1)}</span>`)), { style: 'overflow:visible' });
  });
  out += hr(L, base, CW, t.ink, 2);
  const pairName = (d) => `${cname(ctx, d.a[0], d.a[1])} on ${cname(ctx, d.a[2], d.a[3])}`;
  let key = '';
  defs.forEach((d, i) => {
    const y = i * 80;
    key += at(0, y, 490, 78, `<div class="lb q">${pad(i + 1)}</div><div class="h2" style="margin-top:2px;font-size:24px">${E(copy(ctx, `page.versions.${i}`, d.fb))}</div><div class="cap" style="margin-top:2px">${pairName(d)}${d.sticker ? ', mark only' : ''}.</div>`) + hr(0, y + 78, 490, 'var(--hair)');
  });
  return a4page(ctx, 'versions', G.board, out + onBand(ctx, L, 322, 490, 322, key));
}

// ---- 10 Space and size: the clear-space square in the band, the 40 mm label at actual size under it ----
function space(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, M = measure(ctx), slot = isSlot(ctx), tw = tones(ctx, G.wattle), tp = tones(ctx, G.paper), min = ctx.logo.minSize;
  const k = 200, u = k / 160, b = 60, x0 = 16, y0 = 12, mxx = x0 + b - 20 * u, myy = y0 + b - 12 * u, rw = 124 * u + 2 * b, rh = 146 * u + 2 * b;
  const mk = slot ? berries(k, ghostFill(ctx, G.wattle), ghostFill(ctx, G.wattle)) : berries(k, onTone(ctx, G.price, G.wattle, 3), tw.ink);
  let dia = svgAt(mxx, myy, k, k, mk) + `<div class="a" style="left:${n1(x0)}px;top:${n1(y0)}px;width:${n1(rw)}px;height:${n1(rh)}px;border:1px solid ${tw.ink}"></div>`
    + `<div class="a" style="left:${n1(x0 + b)}px;top:${n1(y0 + b)}px;width:${n1(124 * u)}px;height:${n1(146 * u)}px;border:1px dashed ${tw.hair}"></div>`
    + vr(x0 + rw / 2, y0, b, tw.ink) + hr(x0 + rw / 2 - 5, y0, 11, tw.ink) + hr(x0 + rw / 2 - 5, y0 + b, 11, tw.ink) + at(x0 + rw / 2 + 10, y0 + b / 2 - 8, 24, 16, '<span class="m">b</span>');
  if (slot) dia += at(x0 + rw + 16, y0, 160, 40, nt(ctx, 'Your mark, SVG.'));
  let out = h1('Space and size', L, 76, 640, 48) + lead(ctx, L, 150, 460, copy(ctx, 'page.space.text', 'Clear space: b on every side. Nothing enters the square.')) + onBand(ctx, L, 322, 480, 306, dia);
  const mm = slot ? min.printMm : 8, px = slot ? min.screenPx : 24, mpx = Math.round(mm * 3.7795), lh = Math.max(100, mpx + 44);
  const tb = tones(ctx, G.board), li = lockInk(ctx, G.board, G, { berry: G.paper, stem: G.paper, size: 16 });
  const mk2 = lock(ctx, M, (mpx * 124) / 146, 'm', { berry: li.berry, stem: li.stem, ink: li.ink });
  let label = at(14, 14, mk2.w, mk2.h, mk2.html);
  if (!slot) label += at(14, 14 + mk2.h + 10, 130, 22, `<span class="d" style="font-size:16px;line-height:22px;color:${tb.ink}">${E(nameFor(ctx))}</span>`);
  out += hr(L, 706, CW, 'var(--ink)', 2) + at(L, 722, 300, 16, '<span class="lb">Smallest</span>')
    + field(ctx, L, 756, 151, lh, G.board, label) + at(L, 756 + lh + 8, 200, 16, '<span class="cap">40 mm label, actual size</span>')
    + at(262, 756, 480, 72, `<div class="b">${E(copy(ctx, 'page.space.min', `${mm} mm in print, ${px} px on screen.`))}</div>`);
  const sm = lock(ctx, M, Math.min(px, 24), 'm', { berry: li.berry, stem: li.stem, ink: li.ink });
  out += field(ctx, 262, 840, 72, 72, G.board, at((72 - sm.w) / 2, (72 - sm.h) / 2, sm.w, sm.h, sm.html)) + at(350, 856, 300, 40, `<span class="cap">${px} px on screen, actual size</span>`);
  return a4page(ctx, 'space', G.paper, out);
}

// ---- 11 Misuse: "Seconds" across the band's top edge, six rejects in two columns below the band ----
function misuse(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, M = measure(ctx), slot = isSlot(ctx), t = tones(ctx, G.paper), price = onTone(ctx, G.price, G.paper, 4.5), bands = bandsOf(11);
  const reasons = slot ? ['Mark recoloured.', 'Name in capitals.', 'Part of the mark removed.', 'Stretched.', 'On a close colour at small size.', 'Over a busy photo.'] : [0, 1, 2, 3, 4, 5].map((i) => copy(ctx, `page.misuse.${i}`, ''));
  const wd = copy(ctx, 'page.misuse.word', 'Not these'), size = Math.min(150, M.fit(wd, CW, 150, -0.02));
  let out = h1('Misuse', L, 76, 400, 56) + lead(ctx, L, 150, 470, copy(ctx, 'page.misuse.text', 'Six ways the mark goes wrong. None of them is used.'), 'font-size:15px;line-height:22px') + acrossY(ctx, M, L, 372, wd, size, G.paper, bands);
  const pw = 108, f = pw / 150;
  for (let i = 0; i < 6; i++) {
    const x = L + (i % 2) * 364, y = 696 + Math.floor(i / 2) * 128;
    const real = (hex) => (slot ? ghostFill(ctx, G.paper) : hex);
    let inner = '', bg = G.paper;
    const put = (l, extra = 0) => at((pw - l.w) / 2 + extra, (pw - l.h) / 2, l.w * (extra ? 1.8 : 1), l.h, l.html);
    if (i === 0) inner = put(lock(ctx, M, 112 * f, 'h', { berry: slot ? real() : G.wattle, stem: slot ? real() : G.price, ink: slot ? lockInk(ctx, G.paper, G, { size: 16 }).ink : G.wattle }));
    else if (i === 1) inner = put(lock(ctx, M, 112 * f, 'h', { ...lockInk(ctx, G.paper, G, { size: 16 }), upper: true }));
    else if (i === 2) inner = put(lock(ctx, M, 60 * f, 'm', { ...lockInk(ctx, G.paper, G, { size: 16 }), noStem: true }));
    else if (i === 3) { const l = lock(ctx, M, 52 * f, 'm', { ...lockInk(ctx, G.paper, G, { size: 16 }), sx: 1.7 }); inner = at((pw - l.w * 1.7) / 2 + 6, (pw - l.h) / 2, l.w * 1.8, l.h, l.html); }
    else if (i === 4) { bg = G.wattle; inner = put(lock(ctx, M, 20 * f, 'm', { berry: slot ? ghostFill(ctx, G.wattle) : G.price, stem: slot ? ghostFill(ctx, G.wattle) : G.price, ink: G.price })); }
    else {
      const l = lock(ctx, M, 76 * f, 'm', { berry: slot ? ghostFill(ctx, G.board) : G.paper, stem: slot ? ghostFill(ctx, G.board) : G.paper, ink: G.paper });
      inner = (slot ? '' : at(0, 0, pw, pw, photo(ctx, 'IMG-01', { w: pw, h: pw, fx: 0.38, fy: 0.78, zoom: 3 }))) + put(l); bg = slot ? G.board : G.paper;
    }
    out += field(ctx, x, y, pw, pw, bg, inner, bg === G.paper ? `box-shadow:inset 0 0 0 1px ${t.hair}` : '')
      + at(x + pw + 16, y + 4, 220, 80, `<div class="lb" style="color:${price}">${E(copy(ctx, 'page.misuse.label', 'Do not'))}</div><div class="cap" style="margin-top:4px"><span class="m" style="font-size:11px">${pad(i + 1)}</span> ${E(reasons[i])}</div>`);
  }
  return a4page(ctx, 'misuse', G.paper, out);
}

// ---- 13 Palette: bags standing on the counter, sized by their share; the band is the Wattle bag; the names and uses stack at top right ----
function palette(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, t = tones(ctx, G.paper), R_ = roles(ctx), by = (k) => R_.find((r) => r.key === k);
  const bag = (x, y, w, h, c) => { let p = 'M0 8'; for (let i = 0; i < w / 8; i++) p += `L${n1(Math.min(i * 8 + 4, w))} 0L${n1(Math.min(i * 8 + 8, w))} 8`; return svgAt(x, y, w, h, `<path d="${p}V${h}H0Z" fill="${c}"/>`); };
  const pg = 1280 * 720, pcts = { board: ((400 * 576) / pg) * 100, price: ((276 * 400) / pg) * 100, wattle: ((100 * 720) / pg) * 100 };
  pcts.paper = 100 - pcts.board - pcts.price - pcts.wattle;
  const vals = (r, x, y, ink) => at(x, y, 240, 64, `<div class="m" style="color:${ink}">${r.hex.toUpperCase()}</div><div class="m" style="color:${ink};margin-top:4px">${hexToRgb(r.hex).join(' ')}</div><div class="m" style="color:${ink};margin-top:4px">${pcts[r.key].toFixed(1)}%</div>`);
  const tb = tones(ctx, G.board), tpr = tones(ctx, G.price);
  let out = bag(L, 520, 300, 540, G.board) + vals(by('board'), L + 16, 964, tb.ink) + bag(364, 680, 200, 380, G.price) + vals(by('price'), 380, 964, tpr.ink) + hr(L, 1060, CW, t.ink, 2);
  out += h1(E(copy(ctx, 'page.palette.title', 'Palette')), L, 64, 300, 56) + at(L, 140, 280, 100, `<div class="cap">${E(copy(ctx, 'page.palette.text', 'Each colour is as big as its share of the page. Paper is what is left.'))}</div>`);
  ['board', 'price', 'wattle', 'paper'].forEach((k, i) => {
    const r = by(k), y = 56 + i * 124;
    out += hr(372, y, 390, t.ink, i ? 1 : 2) + at(372, y + 10, 390, 108, `<div class="h2">${r.name}</div><div class="m q" style="margin-top:4px">${r.hex.toUpperCase()}   ${pcts[k].toFixed(1)}%</div><div class="b" style="font-size:14px;line-height:20px;margin-top:6px">${usesOf(ctx, r, '')}</div>`);
  });
  return a4page(ctx, 'palette', G.paper, out);
}

// ---- 14 Tints: four weigh tickets across the width, each as long as its steps, crossing the band; the title and the big step count under them ----
function tints(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, M = measure(ctx), t = tones(ctx, G.board), tp = tones(ctx, G.paper), R_ = roles(ctx);
  const hues = R_.map((r) => r.c).filter((c) => c && c.ramp && Object.keys(c.ramp).length).slice(0, 4), Y = 64, P = 48;
  let out = '', steps = 10;
  hues.forEach((h, k) => {
    const x = L + k * 184, keys = Object.keys(h.ramp), N = keys.length, Ht = 58 + N * P;
    steps = N;
    let zig = 'M0 0H160'; for (let i = 20; i >= 0; i--) zig += `L${n1(i * 8)} 0L${n1(i * 8 - 4)} 6`;
    out += svgAt(x, Y + Ht - 1, 160, 7, `<path d="${zig}Z" fill="${G.paper}"/>`);
    const base = keys.find((q) => String(h.ramp[q]).toLowerCase() === h.hex.toLowerCase());
    let inner = at(12, 10, 140, 44, `<div class="d" style="font-size:16px;line-height:20px;white-space:normal;color:${tp.ink}">${cname(ctx, h.hex, 'Colour')}</div>`);
    keys.forEach((q, j) => {
      const hex = String(h.ramp[q]), y = 58 + j * P, mine = q === base;
      inner += hr(12, y, 136, tp.hair) + (mine ? fill(0, y + 1, 6, P - 1, G.wattle) : '')
        + fill(12, y + 8, 32, 32, hex, ratio(hex, G.paper) < 1.4 ? `box-shadow:inset 0 0 0 1px ${tp.hair}` : '')
        + at(54, y + 6, 80, 18, `<span class="m" style="color:${tp.ink}">${E(q)}</span>`) + at(54, y + 24, 100, 18, `<span class="m" style="color:${tp.quiet};font-size:11px">${hex.toUpperCase()}</span>`)
        + (mine ? at(112, y + 6, 44, 16, `<span class="lb" style="color:${tp.ink}">Base</span>`) : '');
    });
    out += at(x, Y, 160, Ht, inner, { style: `overflow:visible;background:${G.paper}` });
  });
  const tb = Y + 58 + steps * P + 6, ty = Math.max(tb + 40, 764), size = Math.min(M.fit(String(steps), 300, 210), 210);
  out += h1(E(copy(ctx, 'page.tints.title', 'Tints')), L, ty, 300, 56) + lead(ctx, L, ty + 72, 330, copy(ctx, 'page.tints.text', 'Each strip is one colour in steps. The marked step is the colour itself; the rest are its tints and shades.'), 'font-size:15px;line-height:22px')
    + word(M, L, 1040, String(steps), size, { style: `color:${t.soft}` }) + at(L, 1056, 300, 16, '<span class="lb">Steps to a colour</span>');
  return a4page(ctx, 'tints', G.board, out, { cardY: tb + 16 });
}

// ---- 15 Pairs: every legal pair as a price card, two rows of three; the band shows between the rows ----
function pairs(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, t = tones(ctx, G.paper);
  const seen = new Set(), pool = ctx.pairs.filter((p) => { const k = `${p.fgHex}|${p.bgHex}`.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
  pool.sort((a, b) => (b.ratio < 4.5 ? 1 : 0) - (a.ratio < 4.5 ? 1 : 0));
  const picked = [], used = new Set();
  for (const p of pool) if (picked.length < 4 && p.ratio >= 4.5 && !used.has(p.bgHex.toLowerCase())) { picked.push(p); used.add(p.bgHex.toLowerCase()); }
  for (const p of [...(ctx.unusedPairs || [])].sort((a, b) => b.ratio - a.ratio)) if (picked.length < 6 && p.ratio >= 3) picked.push({ ...p, use: 'Large type only' });
  for (const p of pool) if (picked.length < 6 && !picked.includes(p)) picked.push(p);
  const CWd = 224, Hh = 340;
  let out = '';
  picked.slice(0, 6).forEach((p, i) => {
    const r = p.ratio, floor = r >= 4.5 ? 0 : r >= 3 ? 24 : 999, bad = floor >= 999, gt = tones(ctx, p.bgHex), x = L + (i % 3) * 245, y = 196 + Math.floor(i / 3) * 364;
    const sample = `<div class="d" style="font-size:104px;line-height:104px;color:${p.fgHex}">$8</div><div class="d" style="font-size:${floor ? 28 : 16}px;line-height:${floor ? 32 : 22}px;margin-top:10px;color:${p.fgHex}">a handful</div>`;
    const top = at(12, 12, CWd - 24, 56, `<div class="cap" style="font-size:12px;line-height:16px;color:${gt.ink}">${cname(ctx, p.fgHex, 'Text')} on ${cname(ctx, p.bgHex, 'Ground')}</div>`);
    const bot = at(12, Hh - 56, CWd - 24, 48, `<div class="m" style="color:${gt.ink}">${p.ratioText}:1</div><div class="m" style="color:${gt.ink};margin-top:4px;font-size:11px;white-space:normal">${bad ? 'Not for text' : floor ? '24 px and up' : 'Any size'}</div>`);
    out += field(ctx, x, y, CWd, Hh, p.bgHex, top + at(12, 100, CWd - 24, 150, `<div data-contrast="demo">${sample}</div>`) + bot, ratio(p.bgHex, G.paper) < 1.4 ? `box-shadow:inset 0 0 0 1px ${t.hair}` : ratio(p.bgHex, G.wattle) < 1.4 ? `box-shadow:inset 0 0 0 1px ${gt.hair}` : '');
  });
  out += h1(E(copy(ctx, 'page.pairs.title', 'Pairs')), L, 64, 400, 56) + lead(ctx, L, 130, 560, copy(ctx, 'page.pairs.text', 'Only these pairs carry text. A pair marked 24 px and up is for large type only.'), 'font-size:15px;line-height:22px')
    + lead(ctx, L, 934, 560, copy(ctx, 'page.pairs.sub', 'The sample is a price, the one line every card carries.'), 'font-size:14px;line-height:20px');
  return a4page(ctx, 'pairs', G.paper, out, { card: false });
}

// ---- 16 Values: four crate ends stacked, name, values and use in one box each; the key (hex, rgb, oklch) under them ----
function values(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, t = tones(ctx, G.paper), R_ = roles(ctx);
  let out = '';
  ['paper', 'board', 'price', 'wattle'].forEach((k, i) => {
    const r = R_.find((q) => q.key === k), y = 170 + i * 152, h = 140, ct = tones(ctx, r.hex);
    const rgb = hexToRgb(r.hex).join(' '), okl = (r.c && r.c.oklch) || '', mono = `font-size:13px;line-height:20px;color:${ct.ink}`;
    const inner = vr(232, 20, h - 40, ct.hair) + vr(464, 20, h - 40, ct.hair)
      + at(24, 20, 196, 96, `<div class="h2" style="color:${ct.ink};line-height:34px">${r.name}</div><div class="m" style="${mono};margin-top:6px;font-size:16px">${r.hex.toUpperCase()}</div>`)
      + at(248, 20, 204, 96, `<div class="m" style="${mono}">RGB ${rgb}</div><div class="m" style="${mono};margin-top:4px;white-space:normal">${E(okl)}</div>`)
      + at(480, 20, 220, 104, `<div class="b" style="font-size:14px;line-height:20px;color:${ct.ink}">${usesOf(ctx, r, '')}</div>`);
    out += field(ctx, L, y, CW, h, r.hex, inner, ratio(r.hex, G.paper) < 1.4 ? `box-shadow:inset 0 0 0 1px ${t.ink}` : '');
  });
  out += h1(E(copy(ctx, 'page.values.title', 'Values')), L, 64, 400, 56) + lead(ctx, L, 130, 560, copy(ctx, 'page.values.text', 'Every value, as it is typed into a tool.'), 'font-size:15px;line-height:22px');
  [['HEX', 'For the web and for design tools.'], ['RGB', 'For screens and slides.'], ['OKLCH', 'For tools that step a colour by eye.']].forEach(([k, v], i) => {
    const y = 812 + i * 84;
    out += hr(L, y, 480, i ? 'var(--hair)' : t.ink, 1) + at(L, y + 12, 480, 60, `<div class="m" style="font-size:16px;line-height:20px">${k}</div><div class="b" style="font-size:14px;line-height:20px;margin-top:4px">${E(v)}</div>`);
  });
  return a4page(ctx, 'values', G.paper, out, { cardY: 820 });
}

export { a4page, acrossY, onBand, h1, lead, nt, gl, rgba };
export const a4a = {
  cover, contents,
  'open-brand': (ctx) => opener(ctx, 'open-brand'), who, voice, words,
  'open-logo': (ctx) => opener(ctx, 'open-logo'), mark, versions, space, misuse,
  'open-colour': (ctx) => opener(ctx, 'open-colour'), palette, tints, pairs, values,
  'open-type': (ctx) => opener(ctx, 'open-type'), 'open-layout': (ctx) => opener(ctx, 'open-layout'),
  'open-use': (ctx) => opener(ctx, 'open-use'), 'open-close': (ctx) => opener(ctx, 'open-close'),
};
