// Theme 37, Market Day: pages 8 to 16 (Logo: the mark, versions, space and size, misuse; Colour: palette, tints, pairs, values). 16:9 only.
// Families: HS hands on the scale (mark), ST string tags (versions), BL bag label (space), SE seconds (misuse), BR bag row (palette), WT weigh tickets (tints),
// CP card pairs (pairs), CS crate stack (values). The mark is the three berries, drawn here (the engine's own logo is not used); a slot draws it ghosted.
// The demo brand's words come from showcase.js through copy(); a fallback here is neutral. A slot is set at its real size as ghost type with one mono note.
import { ratio, hexToRgb } from '../../engine/color.js';
import { groundsOf, tones, onTone, mix, at, hr, vr, fill, svgAt, field, measure, across, berries, ghost, isGhost, isSlot, nameOf, PHOTO_NOTE, runsOf, FIELDS, fullFolio, fieldIndex, pad, n1, page } from './kit.js';
import { copy } from './showcase.js';
import { photo } from './photos.js';

const nt = (ctx, s) => `<span class="nt">${ctx.esc(s)}</span>`;
export const realOf = (ctx, s) => (typeof ctx.real === 'function' ? ctx.real(s) : String(s));
const own = (ctx, s) => ctx.esc(realOf(ctx, s));
const H1 = (txt, x, y, w, extra = '') => at(x, y, w, 120, `<h1 class="h1" style="${extra}">${txt}</h1>`);
const lead = (ctx, x, y, w, txt, extra = '') => at(x, y, w, 96, `<div class="b" style="${extra}">${ctx.esc(txt)}</div>`);
export const ghostFill = (ctx, ground) => mix(ground, tones(ctx, ground).ink, 0.13);
// the name a lockup carries: the customer's own, else a ghost
export const nameFor = (ctx) => nameOf(ctx) || 'Your name';
// a colour's name by hex (the engine's name; in a slot the project's own, or the role word)
export function cname(ctx, hex, role) {
  const c = ctx.colours.find((x) => x.hex && x.hex.toLowerCase() === String(hex).toLowerCase());
  const n = c && c.name ? realOf(ctx, c.name) : '';
  return ctx.esc(n || role);
}

// ---- the lockup: the three berries and the name, drawn at a width ----
// layout: 'h' (mark then name), 's' (name under the mark), 'm' (mark only). Returns { w, h, html } for an svg; nothing in it is a slice of a brand string.
// berry and stem are colours; ink is the name's colour. In a slot the berries are ghost and the name is a ghost unless the project wrote one.
export function lock(ctx, M, w, layout, { berry, stem, ink, upper = false, noStem = false, sx = 1 }) {
  const name = (upper ? nameFor(ctx).toUpperCase() : nameFor(ctx)), E = ctx.esc(name), tw1 = M.width(name, 1, -0.01);
  let hm, W, H, mx = 0, my = 0, s = 0, tx = 0, ty = 0;
  if (layout === 'm') { hm = (w * 146) / 124; W = w; H = hm; }
  else if (layout === 'h') { hm = w / (124 / 146 + 0.2 + 0.52 * tw1); s = 0.52 * hm; W = w; H = hm; tx = (124 / 146) * hm + 0.2 * hm; ty = hm * 0.5 + s * 0.3; }
  else { hm = 0.62 * w; s = Math.min(w / tw1, 0.5 * w); const g = 0.14 * w; W = w; H = hm + g + s; mx = (w - (124 / 146) * hm) / 2; tx = (w - tw1 * s) / 2; ty = hm + g + s * 0.8; }
  const u = hm / 146, size = 160 * u;
  const marks = berries(size, berry, stem).replace(/<path[^>]*\/>/, (m) => (noStem ? '' : m));
  const text = layout === 'm' ? '' : `<text x="${n1(tx)}" y="${n1(ty)}" font-size="${n1(s)}" fill="${ink}" style="font-family:var(--display);font-weight:400;letter-spacing:-.01em">${E}</text>`;
  const html = `<svg width="${n1(W)}" height="${n1(H)}" viewBox="0 0 ${n1(W)} ${n1(H)}" aria-hidden="true" style="overflow:visible"><g transform="translate(${n1(mx - 20 * u)} ${n1(my - 12 * u)})${sx !== 1 ? ` translate(${n1(20 * u)} 0) scale(${sx} 1) translate(${n1(-20 * u)} 0)` : ''}">${marks}</g>${text}</svg>`;
  return { w: W, h: H, html };
}
// the colours a lockup is drawn in on a ground: [berry, stem, name ink]. Showcase: real colours. Slot: ghost berries, the name real or ghost.
export function lockInk(ctx, ground, G, { berry, stem, size }) {
  const t = tones(ctx, ground);
  if (!isSlot(ctx)) return { berry: berry || onTone(ctx, G.price, ground, 3), stem: stem || t.ink, ink: t.ink };
  const gf = ghostFill(ctx, ground);
  return { berry: gf, stem: gf, ink: nameOf(ctx) ? t.ink : size >= 24 ? t.soft : t.quiet };
}

// ---- engine data: the four colours the book draws, by role ----
export function roles(ctx) {
  const G = groundsOf(ctx);
  const list = [['board', G.board, 'Text'], ['price', G.price, 'Action'], ['wattle', G.wattle, 'Mark'], ['paper', G.paper, 'Ground']];
  return list.map(([key, hex, role]) => {
    const c = ctx.colours.find((x) => x.hex && x.hex.toLowerCase() === hex.toLowerCase()) || {};
    const idx = ctx.colours.indexOf(c);
    return { key, hex, role, c, idx, name: cname(ctx, hex, role) };
  });
}
export const usesOf = (ctx, r, fallback) => {
  const raw = r.c && r.c.lands;
  if (!raw) return ctx.esc(fallback);
  return ghost(ctx, raw, `colours.${r.idx}.lands`, 'Where this colour is used.', { what: false });
};

export const guidelines = {
  // ---- 8 The mark, family HS "hands on the scale": the photograph left, the mark at 380 right of the field ----
  mark(ctx) {
    const G = groundsOf(ctx), E = ctx.esc, slot = isSlot(ctx), t = tones(ctx, G.paper), tp = tones(ctx, G.price);
    let pic;
    if (!slot) pic = at(0, 40, 640, 632, photo(ctx, 'IMG-02', { w: 640, h: 632, fx: 0.5, fy: 0.45 }));
    else pic = field(ctx, 0, 40, 640, 632, G.price, svgAt(0, 0, 640, 632, `<g transform="translate(330 -63)">${berries(758, ghostFill(ctx, G.price), ghostFill(ctx, G.price))}</g>`) + at(40, 544, 280, 64, nt(ctx, PHOTO_NOTE)));
    const k = 380, mk = slot ? berries(k, ghostFill(ctx, G.paper), ghostFill(ctx, G.paper)) : berries(k, onTone(ctx, G.price, G.paper, 3), G.board);
    let out = pic + H1(E(copy(ctx, 'page.mark.title', 'The mark')), 800, 52, 440) + svgAt(800, 112, k, k, mk);
    if (slot) out += at(800, 520, 440, 16, nt(ctx, 'Your mark, SVG.'));
    out += at(800, 544, 440, 96, `<div class="b">${E(copy(ctx, 'page.mark.text', 'Use the mark as drawn. Never redraw, stretch or recolour it.'))}</div>`);
    if (!slot) out += at(800, 640, 440, 18, `<span class="cap">${E(copy(ctx, 'page.mark.cap', ''))}</span>`);
    return page(ctx, 'mark', G.paper, out);
  },

  // ---- 9 Versions, family ST "string tags": four tags standing on the counter, each on its own pair, the key at the left ----
  versions(ctx) {
    const G = groundsOf(ctx), E = ctx.esc, M = measure(ctx), t = tones(ctx, G.board), slot = isSlot(ctx), runs = runsOf(FIELDS[fieldIndex(fullFolio('versions'))].months);
    const defs = [
      { key: 0, w: 172, h: 344, ground: G.paper, lay: 's', fb: 'Large tag', a: [G.board, 'Text', G.paper, 'Ground'], mark: [G.price] },
      { key: 1, w: 116, h: 232, ground: G.board, lay: 's', fb: 'Medium tag', a: [G.paper, 'Ground', G.board, 'Text'], mark: [G.paper] },
      { key: 2, w: 92, h: 184, ground: G.price, lay: 'm', fb: 'Small tag', a: [G.paper, 'Ground', G.price, 'Action'], mark: [G.paper] },
      { key: 3, w: 72, h: 72, ground: G.wattle, lay: 'm', fb: 'Sticker', a: [G.board, 'Text', G.wattle, 'Mark'], mark: [G.board], sticker: true },
    ];
    const x0 = 760, gap = 9, base = 640;
    let out = '', x = x0;
    defs.forEach((d, i) => {
      const gt = tones(ctx, d.ground), tag = d.sticker ? '' : `M12 0H${d.w - 12}L${d.w} 12V${d.h}H0V12Z`;
      const li = isSlot(ctx) ? lockInk(ctx, d.ground, G, { size: 14 }) : { berry: d.mark[0] === G.price ? onTone(ctx, G.price, d.ground, 3) : d.mark[0], stem: d.key === 0 ? G.board : d.mark[0], ink: gt.ink };
      const lw = d.lay === 'm' ? (d.sticker ? 36 : 44) : d.w - 28, lk = lock(ctx, M, lw, d.lay, li);
      const edge = ratio(d.ground, G.board) < 1.6;
      const body = d.sticker
        ? fill(0, 0, d.w, d.h, d.ground)
        : svgAt(0, 0, d.w, d.h, `<path d="${tag}" fill="${d.ground}"${edge ? ` stroke="${t.hair}" stroke-width="1"` : ''}/><circle cx="${d.w / 2}" cy="24" r="5" fill="${G.board}"/>`)
          + svgAt(d.w / 2 - 12, -26, 24, 50, `<path d="M12 50V30M12 24C4 20 4 6 12 4C20 6 20 20 12 24Z" fill="none" stroke="${t.ink}" stroke-width="1.5" stroke-linecap="round"/>`);
      const ly = d.sticker ? (d.h - lk.h) / 2 : d.lay === 'm' ? 52 : 56;
      const inner = body + at((d.w - lk.w) / 2, ly, lk.w, lk.h, lk.html) + (d.sticker ? '' : at(10, d.h - 24, 60, 16, `<span class="m" style="color:${gt.quiet};font-size:11px">${pad(i + 1)}</span>`));
      out += at(x, base - d.h, d.w, d.h, inner, { style: 'overflow:visible' });
      x += d.w + gap;
    });
    out += hr(x0 - 20, base, 500, t.ink);
    // the key, left: a row per tag with its pair
    const pairName = (d) => `${cname(ctx, d.a[0], d.a[1])} on ${cname(ctx, d.a[2], d.a[3])}`;
    let key = '';
    defs.forEach((d, i) => {
      const y = 200 + i * 84;
      key += at(40, y, 290, 80, `<div class="lb q">${pad(i + 1)}</div><div class="h2" style="margin-top:2px;font-size:24px">${E(copy(ctx, `page.versions.${i}`, d.fb))}</div><div class="cap" style="margin-top:2px">${pairName(d)}${d.sticker ? ', mark only' : ''}.</div>`) + hr(40, y + 78, 290, 'var(--hair)');
    });
    const sub = slot ? at(40, 560, 290, 48, nt(ctx, 'Your logo versions come from your SVG.')) : '';
    return page(ctx, 'versions', G.board, H1('Versions', 40, 56, 290) + lead(ctx, 40, 128, 290, copy(ctx, 'page.versions.text', 'One mark, four versions. Each lives on one pair.'), 'font-size:15px;line-height:22px') + key + out + sub, { cardBox: { x: 508, w: 220 } });
  },

  // ---- 10 Space and size, family BL "bag label": the mark in its square of clear space, and a 40 mm bag label at actual size ----
  space(ctx) {
    const G = groundsOf(ctx), E = ctx.esc, M = measure(ctx), slot = isSlot(ctx), t = tones(ctx, G.paper), min = ctx.logo.minSize;
    const k = 240, u = k / 160, b = 72, mxx = 842, myy = 130;
    const x0 = mxx + 20 * u - b, y0 = myy + 12 * u - b, rw = 124 * u + 2 * b, rh = 146 * u + 2 * b;
    const mk = slot ? berries(k, ghostFill(ctx, G.paper), ghostFill(ctx, G.paper)) : berries(k, onTone(ctx, G.price, G.paper, 3), G.board);
    let out = H1('Space and size', 40, 56, 290) + svgAt(mxx, myy, k, k, mk);
    out += `<div class="a" style="left:${n1(x0)}px;top:${n1(y0)}px;width:${n1(rw)}px;height:${n1(rh)}px;border:1px solid ${t.ink}"></div>`;
    out += `<div class="a" style="left:${n1(x0 + b)}px;top:${n1(y0 + b)}px;width:${n1(124 * u)}px;height:${n1(146 * u)}px;border:1px dashed ${t.hair}"></div>`;
    out += vr(x0 + rw / 2, y0, b, t.ink) + hr(x0 + rw / 2 - 5, y0, 11, t.ink) + hr(x0 + rw / 2 - 5, y0 + b, 11, t.ink) + at(x0 + rw / 2 + 10, y0 + b / 2 - 8, 24, 16, '<span class="m">b</span>');
    if (slot) out += at(x0, y0 + rh + 12, rw, 16, nt(ctx, 'Your mark, SVG.'));
    const mm = slot ? min.printMm : 8, px = slot ? min.screenPx : 24, mpx = Math.round(mm * 3.7795);
    const lw = 151, lh = Math.max(100, mpx + 44), ly = 520;
    const tb = tones(ctx, G.board), li = lockInk(ctx, G.board, G, { berry: G.paper, stem: G.paper, size: 16 });
    const mk2 = lock(ctx, M, (mpx * 124) / 146, 'm', { berry: li.berry, stem: li.stem, ink: li.ink });
    let label = at(14, 14, mk2.w, mk2.h, mk2.html);
    if (!slot) label += at(14, 14 + mk2.h + 10, 130, 22, `<span class="d" style="font-size:16px;line-height:22px;color:${tb.ink}">${E(nameFor(ctx))}</span>`);
    out += field(ctx, 800, ly, lw, lh, G.board, label);
    out += at(800, ly + lh + 8, 200, 16, `<span class="cap">40 mm label, actual size</span>`);
    out += at(985, ly, 255, 120, `<div class="lb">Smallest</div><div class="b" style="margin-top:6px">${E(copy(ctx, 'page.space.min', `${mm} mm in print, ${px} px on screen.`))}</div>`);
    const body = lead(ctx, 40, 200, 280, copy(ctx, 'page.space.text', 'Clear space: b on every side. Nothing enters the square.'));
    return page(ctx, 'space', G.paper, out + body, { cardBox: { x: 352, w: 220 } });
  },

  // ---- 11 Misuse, family SE "seconds": six rejects in a crate, each marked with the book's word for don't ----
  misuse(ctx) {
    const G = groundsOf(ctx), E = ctx.esc, M = measure(ctx), slot = isSlot(ctx), t = tones(ctx, G.paper), price = onTone(ctx, G.price, G.paper, 4.5);
    const runs = runsOf(FIELDS[fieldIndex(fullFolio('misuse'))].months);
    const reasons = slot
      ? ['Mark recoloured.', 'Name in capitals.', 'Part of the mark removed.', 'Stretched.', 'On a close colour at small size.', 'Over a busy photo.']
      : [0, 1, 2, 3, 4, 5].map((i) => copy(ctx, `page.misuse.${i}`, ''));
    const W = 150, X0 = 760, Y = [96, 328];
    let out = across(ctx, M, 40, 232, copy(ctx, 'page.misuse.word', 'Not these'), 120, G.paper, runs);
    for (let i = 0; i < 6; i++) {
      const x = X0 + (i % 3) * (W + 15), y = Y[Math.floor(i / 3)], pw = Math.min(W, 150);
      const ink = tones(ctx, G.paper).ink;
      const real = (hex) => (slot ? ghostFill(ctx, G.paper) : hex);
      let inner = '', bg = G.paper;
      if (i === 0) { const l = lock(ctx, M, 112, 'h', { berry: slot ? real() : G.wattle, stem: slot ? real() : G.price, ink: slot ? lockInk(ctx, G.paper, G, { size: 16 }).ink : G.wattle }); inner = at((pw - l.w) / 2, (pw - l.h) / 2, l.w, l.h, l.html); }
      else if (i === 1) { const li = lockInk(ctx, G.paper, G, { size: 16 }); const l = lock(ctx, M, 112, 'h', { ...li, upper: true }); inner = at((pw - l.w) / 2, (pw - l.h) / 2, l.w, l.h, l.html); }
      else if (i === 2) { const li = lockInk(ctx, G.paper, G, { size: 16 }); const l = lock(ctx, M, 60, 'm', { ...li, noStem: true }); inner = at((pw - l.w) / 2, (pw - l.h) / 2, l.w, l.h, l.html); }
      else if (i === 3) { const li = lockInk(ctx, G.paper, G, { size: 16 }); const l = lock(ctx, M, 52, 'm', { ...li, sx: 1.7 }); inner = at((pw - l.w * 1.7) / 2 + 8, (pw - l.h) / 2, l.w * 1.8, l.h, l.html); }
      else if (i === 4) { bg = G.wattle; const l = lock(ctx, M, 20, 'm', { berry: slot ? ghostFill(ctx, G.wattle) : G.price, stem: slot ? ghostFill(ctx, G.wattle) : G.price, ink: G.price }); inner = at((pw - l.w) / 2, (pw - l.h) / 2, l.w, l.h, l.html); }
      else {
        const l = lock(ctx, M, 76, 'm', { berry: slot ? ghostFill(ctx, G.board) : G.paper, stem: slot ? ghostFill(ctx, G.board) : G.paper, ink: G.paper });
        inner = (slot ? '' : at(0, 0, pw, pw, photo(ctx, 'IMG-01', { w: pw, h: pw, fx: 0.38, fy: 0.78, zoom: 3 }))) + at((pw - l.w) / 2, (pw - l.h) / 2, l.w, l.h, l.html); bg = slot ? G.board : G.paper;
      }
      out += field(ctx, x, y, pw, pw, bg, inner, bg === G.paper ? `box-shadow:inset 0 0 0 1px ${t.hair}` : '');
      out += at(x, y + pw + 8, pw, 64, `<div class="lb" style="color:${price}">${E(copy(ctx, 'page.misuse.label', 'Do not'))}</div><div class="cap" style="margin-top:2px"><span class="m" style="font-size:11px">${pad(i + 1)}</span> ${E(reasons[i])}</div>`);
    }
    return page(ctx, 'misuse', G.paper, out + H1('Misuse', 40, 456, 290) + lead(ctx, 40, 520, 280, copy(ctx, 'page.misuse.text', 'Six ways the mark goes wrong. None of them is used.'), 'font-size:15px;line-height:22px'));
  },

  // ---- 13 Palette, family BR "bag row": paper bags standing on the counter, sized by their share of the page; the field is the Wattle bag ----
  palette(ctx) {
    const G = groundsOf(ctx), E = ctx.esc, slot = isSlot(ctx), t = tones(ctx, G.paper), R = roles(ctx), by = (k) => R.find((r) => r.key === k);
    const bag = (x, y, w, h, c) => { let p = `M0 8`; for (let i = 0; i < w / 8; i++) p += `L${n1(Math.min(i * 8 + 4, w))} 0L${n1(Math.min(i * 8 + 8, w))} 8`; return svgAt(x, y, w, h, `<path d="${p}V${h}H0Z" fill="${c}"/>`); };
    const sBoard = 400 * 576, sPrice = 276 * 400, sField = 100 * 720; // shares are the area of the 1280 x 720 page each takes: 25.0, 12.0, 7.8, and the paper is the rest
    const pg = 1280 * 720, pcts = { board: (sBoard / pg) * 100, price: (sPrice / pg) * 100, wattle: (sField / pg) * 100 };
    pcts.paper = 100 - pcts.board - pcts.price - pcts.wattle;
    const vals = (r, x, y, ink) => at(x, y, 240, 80, `<div class="m" style="color:${ink}">${r.hex.toUpperCase()}</div><div class="m" style="color:${ink};margin-top:4px">${hexToRgb(r.hex).join(' ')}</div><div class="m" style="color:${ink};margin-top:4px">${pcts[r.key].toFixed(1)}%</div>`);
    const tb = tones(ctx, G.board), tpr = tones(ctx, G.price);
    let out = bag(40, 96, 400, 576, G.board) + vals(by('board'), 56, 580, tb.ink) + bag(456, 272, 276, 400, G.price) + vals(by('price'), 472, 580, tpr.ink);
    out += hr(40, 672, 700, t.ink) + hr(840, 672, 400, t.ink);
    out += H1(E(copy(ctx, 'page.palette.title', 'Palette')), 456, 52, 280) + at(456, 124, 280, 100, `<div class="cap">${E(copy(ctx, 'page.palette.text', 'Each colour is as big as its share of the page. Paper is what is left.'))}</div>`);
    // names and uses, right of the field
    let list = '';
    ['board', 'price', 'wattle', 'paper'].forEach((k, i) => {
      const r = by(k), y = 56 + i * 112;
      list += hr(872, y, 368, t.ink, i ? 1 : 2) + at(872, y + 10, 368, 100, `<div class="h2">${r.name}</div><div class="m q" style="margin-top:4px">${r.hex.toUpperCase()}   ${pcts[k].toFixed(1)}%</div><div class="b" style="font-size:14px;line-height:20px;margin-top:6px">${usesOf(ctx, r, '')}</div>`);
    });
    return page(ctx, 'palette', G.paper, out + list);
  },

  // ---- 14 Tints, family WT "weigh tickets": a paper ticket for each colour, as long as its steps, the base step marked ----
  tints(ctx) {
    const G = groundsOf(ctx), E = ctx.esc, M = measure(ctx), t = tones(ctx, G.board), tp = tones(ctx, G.paper), R = roles(ctx);
    const hues = R.map((r) => r.c).filter((c) => c && c.ramp && Object.keys(c.ramp).length).slice(0, 4);
    const nameBy = (c) => cname(ctx, c.hex, 'Colour');
    let out = '', steps = 10;
    hues.forEach((h, k) => {
      const x = 40 + k * 176, keys = Object.keys(h.ramp), N = keys.length, H = 58 + N * 52, Y = 48;
      steps = N;
      let zig = `M0 0H160`; for (let i = 20; i >= 0; i--) zig += `L${n1(i * 8)} 0L${n1(i * 8 - 4)} 6`;
      out += svgAt(x, Y + H - 1, 160, 7, `<path d="${zig}Z" fill="${G.paper}"/>`);
      const base = keys.find((q) => String(h.ramp[q]).toLowerCase() === h.hex.toLowerCase());
      let inner = at(12, 10, 140, 44, `<div class="d" style="font-size:16px;line-height:20px;white-space:normal;color:${tp.ink}">${nameBy(h)}</div>`);
      keys.forEach((q, j) => {
        const hex = String(h.ramp[q]), y = 58 + j * 52, mine = q === base;
        inner += hr(12, y, 136, tp.hair) + (mine ? fill(0, y + 1, 6, 51, G.wattle) : '')
          + fill(12, y + 10, 32, 32, hex, ratio(hex, G.paper) < 1.4 ? `box-shadow:inset 0 0 0 1px ${tp.hair}` : '')
          + at(54, y + 8, 80, 18, `<span class="m" style="color:${tp.ink}">${E(q)}</span>`) + at(54, y + 26, 100, 18, `<span class="m" style="color:${tp.quiet};font-size:11px">${hex.toUpperCase()}</span>`)
          + (mine ? at(112, y + 8, 44, 16, `<span class="lb" style="color:${tp.ink}">Base</span>`) : '');
      });
      out += at(x, Y, 160, H, inner, { style: `overflow:visible;background:${G.paper}` });
    });
    const big = M.fit(String(steps), 300, 260);
    out += H1(E(copy(ctx, 'page.tints.title', 'Tints')), 880, 56, 360) + lead(ctx, 880, 128, 340, copy(ctx, 'page.tints.text', 'Each strip is one colour in steps. The marked step is the colour itself; the rest are its tints and shades.'))
      + `<div class="a d" style="left:880px;top:${n1(488 - 260 * M.base)}px;font-size:${n1(Math.min(big, 260))}px;color:${t.soft}">${steps}</div>` + at(880, 504, 300, 16, '<span class="lb">Steps to a colour</span>');
    return page(ctx, 'tints', G.board, out);
  },

  // ---- 15 Pairs, family CP "card pairs": every legal pair as a price card, the below-floor pairs marked with the size they need; the six cards are the page's cards ----
  pairs(ctx) {
    const G = groundsOf(ctx), E = ctx.esc, t = tones(ctx, G.paper);
    const seen = new Set(), pool = ctx.pairs.filter((p) => { const k = `${p.fgHex}|${p.bgHex}`.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
    pool.sort((a, b) => (b.ratio < 4.5 ? 1 : 0) - (a.ratio < 4.5 ? 1 : 0));
    const picked = [], used = new Set();
    // four on distinct grounds, then the two nearest the floor from the pairs the brand does not use for text, then whatever is left
    for (const p of pool) if (picked.length < 4 && p.ratio >= 4.5 && !used.has(p.bgHex.toLowerCase())) { picked.push(p); used.add(p.bgHex.toLowerCase()); }
    for (const p of [...(ctx.unusedPairs || [])].sort((a, b) => b.ratio - a.ratio)) if (picked.length < 6 && p.ratio >= 3) picked.push({ ...p, use: 'Large type only' });
    for (const p of pool) if (picked.length < 6 && !picked.includes(p)) picked.push(p);
    const xs = [40, 212, 384, 556, 860, 1056], WS = [160, 160, 160, 160, 184, 184], price = onTone(ctx, G.price, G.paper, 4.5);
    let out = '';
    picked.slice(0, 6).forEach((p, i) => {
      const r = p.ratio, floor = r >= 4.5 ? 0 : r >= 3 ? 24 : 999, bad = floor >= 999, gt = tones(ctx, p.bgHex), x = xs[i], W = WS[i], H = 456, y = 184;
      const sample = floor ? `<div class="d" style="font-size:104px;line-height:104px;color:${p.fgHex}">$8</div><div class="d" style="font-size:28px;line-height:32px;margin-top:10px;color:${p.fgHex}">a handful</div>`
        : `<div class="d" style="font-size:104px;line-height:104px;color:${p.fgHex}">$8</div><div class="d" style="font-size:16px;line-height:22px;margin-top:10px;color:${p.fgHex}">a handful</div>`;
      const top = at(12, 12, W - 24, 56, `<div class="cap" style="font-size:12px;line-height:16px;color:${gt.ink}">${cname(ctx, p.fgHex, 'Text')} on ${cname(ctx, p.bgHex, 'Ground')}</div>`);
      const bot = at(12, H - 56, W - 24, 48, `<div class="m" style="color:${gt.ink}">${p.ratioText}:1</div><div class="m" style="color:${gt.ink};margin-top:4px;font-size:11px;white-space:normal">${bad ? 'Not for text' : floor ? '24 px and up' : 'Any size'}</div>`);
      out += field(ctx, x, y, W, H, p.bgHex, top + at(12, 140, W - 24, 150, `<div data-contrast="demo">${sample}</div>`) + bot, ratio(p.bgHex, G.paper) < 1.4 ? `box-shadow:inset 0 0 0 1px ${t.hair}` : '');
    });
    out += hr(40, 640, 700, t.ink, 2) + hr(840, 640, 400, t.ink, 2);
    out += H1(E(copy(ctx, 'page.pairs.title', 'Pairs')), 40, 56, 400) + lead(ctx, 40, 124, 560, copy(ctx, 'page.pairs.text', 'Only these pairs carry text. A pair marked 24 px and up is for large type only.'))
      + lead(ctx, 864, 124, 360, copy(ctx, 'page.pairs.sub', 'The sample is a price, the one line every card carries.'), 'font-size:14px;line-height:20px');
    return page(ctx, 'pairs', G.paper, out, { card: false });
  },

  // ---- 16 Values, family CS "crate stack": four crate ends stacked, each with its name, its values and its use in one box (the use sits against its own swatch); the right column is the key ----
  values(ctx) {
    const G = groundsOf(ctx), E = ctx.esc, t = tones(ctx, G.paper), R = roles(ctx);
    let out = '';
    ['paper', 'board', 'price', 'wattle'].forEach((k, i) => {
      const r = R.find((q) => q.key === k), y = 64 + i * 152, h = 136, ct = tones(ctx, r.hex);
      const rgb = hexToRgb(r.hex).join(' '), okl = (r.c && r.c.oklch) || '', mono = `font-size:13px;line-height:20px;color:${ct.ink}`;
      const inner = vr(224, 20, h - 40, ct.hair) + vr(448, 20, h - 40, ct.hair)
        + at(24, 20, 190, 96, `<div class="h2" style="color:${ct.ink};line-height:34px">${r.name}</div><div class="m" style="${mono};margin-top:6px;font-size:16px">${r.hex.toUpperCase()}</div>`)
        + at(240, 20, 196, 96, `<div class="m" style="${mono}">RGB ${rgb}</div><div class="m" style="${mono};margin-top:4px;white-space:normal">${E(okl)}</div>`)
        + at(464, 20, 200, 100, `<div class="b" style="font-size:14px;line-height:20px;color:${ct.ink}">${usesOf(ctx, r, '')}</div>`);
      out += field(ctx, 40, y, 680, h, r.hex, inner, ratio(r.hex, G.paper) < 1.4 ? `box-shadow:inset 0 0 0 1px ${t.ink}` : '');
    });
    out += H1(E(copy(ctx, 'page.values.title', 'Values')), 872, 56, 368) + lead(ctx, 872, 124, 340, copy(ctx, 'page.values.text', 'Every value, as it is typed into a tool.'));
    [['HEX', 'For the web and for design tools.'], ['RGB', 'For screens and slides.'], ['OKLCH', 'For tools that step a colour by eye.']].forEach(([k, v], i) => {
      const y = 232 + i * 80;
      out += hr(872, y, 368, i ? 'var(--hair)' : t.ink, 1) + at(872, y + 12, 368, 60, `<div class="m" style="font-size:16px;line-height:20px">${k}</div><div class="b" style="font-size:14px;line-height:20px;margin-top:4px">${E(v)}</div>`);
    });
    return page(ctx, 'values', G.paper, out);
  },
};
