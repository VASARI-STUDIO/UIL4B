// Daybook, batch 1 (CP3 fix round): cover, palette, bake-scale, cabinet. Each page branches on theme.source: a customer's book prints its own name, colours and mark,
// and neutral slots in place of Cold Prove's bakery sample. Geometry: tag at y footY - 48; live area ends 24 px above it.
// Type on every page: 48 (headline), 24, 16, 13 at most. Mono only on a literal value (time, hex, ratio, size); every word beside it is Instrument Sans.
import { t, frame, page, C, TAG_W, sv, demo, hair, ratio, verdictWord, rect, esc, mix, contrast, textOn, stampOf, PARTS, num, lab, inkOn, firstColour } from './tokens.js';
import { normalise } from '../../08_v2_book/lib/brand/palette.js';
import { faceFor, wrap } from '../../08_v2_book/lib/brand/fit.js';
import { pages as pageList } from '../../08_v2_book/lib/pagelist.js';

const NEUTRAL_PARTS = ['Start', 'Foundations', 'Product', 'Places', 'Channels', 'Close'];
const TITLES = { palette: 'Six colours, Jam is the tag', 'bake-scale': 'Crust follows the clock', cabinet: 'Fresh, low, sold out' };
const NEUTRAL_TITLES = { palette: 'The brand colours', 'bake-scale': 'Five steps of one colour', cabinet: 'Status labels' };
const head = (P, th, id) => t(P, { f: 'd', x: P.g.margin, y: 56, w: P.g.inner, size: 48, line: 52, c: C.rye, h: th.source ? NEUTRAL_TITLES[id] : TITLES[id] });
const vw = (r) => (r < 1.01 ? 'n/a' : verdictWord(r));
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// a ratio line: the colour name in words, the figure alone in mono
const rl = (P, o, name, r) => lab(P, { ...o, html: `${esc(name)} ${num(P, r.toFixed(2))}` });

// Band sizes by share with a floor: a band under the floor is held at it and the rest share what is left.
function sizes(shares, total, floor) {
  const fixed = new Set();
  for (;;) {
    const rest = total - fixed.size * floor, sum = shares.reduce((a, s, i) => (fixed.has(i) ? a : a + s), 0);
    let changed = false;
    shares.forEach((s, i) => { if (!fixed.has(i) && (s / sum) * rest < floor) { fixed.add(i); changed = true; } });
    if (!changed) {
      const out = shares.map((s, i) => (fixed.has(i) ? floor : Math.round((s / sum) * rest)));
      out[out.indexOf(Math.max(...out))] += total - out.reduce((a, b) => a + b, 0);
      return { out, fixed };
    }
  }
}

// ---- icons: 24 grid, 1.5 stroke, currentColor-free (a colour is passed). One set for allergens and status.
export const ICONS = {
  gluten: '<path d="M12 21V8"/><path d="M12 10C9 10 8 7.5 8 6c3 0 4 2 4 4Z"/><path d="M12 10c3 0 4-2.5 4-4-3 0-4 2-4 4Z"/><path d="M12 15c-3 0-4-2.5-4-4 3 0 4 2 4 4Z"/><path d="M12 15c3 0 4-2.5 4-4-3 0-4 2-4 4Z"/><path d="M12 6c-1.2-1-1.2-2.4 0-3.5 1.2 1.1 1.2 2.5 0 3.5Z"/>',
  egg: '<path d="M12 3C16.5 3 19 9 19 13.5a7 7 0 0 1-14 0C5 9 7.5 3 12 3Z"/>',
  milk: '<path d="M8 3h8l1.5 4v13a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V7Z"/><path d="M6.5 7h11"/><path d="M7 13h10"/>',
  sesame: '<path d="M12 3.5c4 4 5.5 10 0 17-5.5-7-4-13 0-17Z"/><path d="M12 8v8"/>',
  nuts: '<path d="M4.5 10a7.5 5 0 0 1 15 0Z"/><path d="M6.5 10c0 6 5.5 10.5 5.5 10.5S17.5 16 17.5 10"/><path d="M12 5.2V3"/>',
  peanut: '<path d="M8 6.5c2 0 3 1.2 4 1.2s2-1.2 4-1.2a4.7 4.7 0 0 1 0 9.4c-2 0-3-1.2-4-1.2s-2 1.2-4 1.2a4.7 4.7 0 0 1 0-9.4Z" transform="rotate(-45 12 12)"/>',
  soy: '<path d="M5 19C4 10 10 4 19 5c1 9-5 15-14 14Z"/><circle cx="9.5" cy="14.5" r="1.1"/><circle cx="12.5" cy="11.5" r="1.1"/><circle cx="15.5" cy="8.5" r="1.1"/>',
  fish: '<path d="M2.5 12C6 6.5 13 6.5 17 12c-4 5.5-11 5.5-14.5 0Z"/><path d="M17 12l4.5-4v8Z"/><circle cx="7.5" cy="11" r=".9"/>',
  fresh: '<circle cx="12" cy="12" r="9"/><path d="M7.5 12.5l3 3 6-6.5"/>',
  low: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18Z"/>',
  sold: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
};
export const ico = (name, px, colour, sw = 1.5) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="${colour}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
// the drawn glyph's left edge inside its 24 grid (measured, stroke included), so a row can left-align the ink to its label
const INK_L = { gluten: 7.25, egg: 4.25, milk: 5.75, sesame: 7.7, nuts: 3.75, peanut: 1.2, soy: 4.1, fish: 1.75 };
export const ALLERGENS = [['gluten', 'Gluten'], ['egg', 'Egg'], ['milk', 'Milk'], ['sesame', 'Sesame'], ['nuts', 'Tree nuts'], ['peanut', 'Peanuts'], ['soy', 'Soy'], ['fish', 'Fish']];

// ================================================================== cover
// The poster tag: the page's tag as an object. Flat fills, no blur. Lit from the left, so the left face is light and the slot's top wall is dark.
// Words in Instrument Sans 600 caps, the time alone in mono; the stamp ends at least 96 px short of the page edge.
function tagObject(P, { x, y, s, fs, d, lines }) {
  const W0 = TAG_W * s, H0 = 48 * s, front = contrast(C.jam, P.ground) >= 3 ? C.jam : C.rye, ink = front === C.jam ? C.flour : P.ground;
  const sx0 = d + 14 * s, sx1 = d + 30 * s, sy0 = 16 * s, sy1 = 32 * s, F = d;
  const poly = (pts, fill) => `<path d="M${pts.map((p) => p.join(' ')).join('L')}Z" fill="${fill}"/>`;
  const sans = `font-family:${P.theme.fonts.body};font-size:${fs}px;font-weight:600;letter-spacing:.03em;`, mono = `font-family:${P.theme.fonts.mono};font-size:${fs}px;font-weight:400;`;
  const tx = F + 36 * s, tcol = tx + 0.74 * fs * 11 + 0.5 * fs + 0.6 * fs * 5;
  const txt = (l, cy) => {
    const m = l.match(/^(.*?)\s*(\d{2}:\d{2})$/), wd = m ? m[1] : l, tm = m ? m[2] : '';
    return `<text x="${tx}" y="${cy + fs * 0.35}" fill="${ink}" style="${sans}">${esc(wd)}</text>` + (tm ? `<text x="${tcol}" y="${cy + fs * 0.35}" text-anchor="end" fill="${ink}" style="${mono}">${esc(tm)}</text>` : '');
  };
  const svg = `<svg width="${W0 + d}" height="${H0 + d}" viewBox="0 0 ${W0 + d} ${H0 + d}">`
    + `<path fill-rule="evenodd" fill="${front}" d="M${F} 0H${F + W0}V${H0}H${F}Z M${sx0} ${sy0}H${sx1}V${sy1}H${sx0}Z"/>`
    + poly([[F, 0], [F, H0], [0, H0 + d], [0, d]], mix(front, C.flour, 0.2))
    + poly([[F, H0], [F + W0, H0], [W0, H0 + d], [0, H0 + d]], mix(front, C.rye, 0.5))
    + `<rect x="${sx0}" y="${sy0 + d}" width="${sx1 - sx0 - d}" height="${sy1 - sy0 - d}" fill="${P.ground}"/>`
    + poly([[sx0, sy0], [sx1, sy0], [sx1 - d, sy0 + d], [sx0, sy0 + d]], mix(front, C.rye, 0.45))
    + poly([[sx1, sy0], [sx1, sy1], [sx1 - d, sy1], [sx1 - d, sy0 + d]], mix(front, C.flour, 0.12))
    + txt(lines[0], 16 * s) + txt(lines[1], 32 * s) + '</svg>';
  return demo('3d', rect(P, { x: x - d, y, w: W0 + d, h: H0 + d, html: svg }));
}

export const cover = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, name = th.brand.name;
  const long = br && name.length > 12;
  // FX2a: a long customer name on A4 is a hero: the largest of the page's own sizes (56, 48) that sets it in two lines, measured in its own face; Cold Prove's wordmark runs the measure on one line (76: 694 of 714 px)
  const heroSize = (br && a4 && long) ? [56, 48, 32].find((sz) => wrap(name, faceFor(th, 'display'), sz, g.inner, th.type.track(sz)).length <= 2) : 0;
  const fit = heroSize ? { size: heroSize, lines: wrap(name, faceFor(th, 'display'), heroSize, g.inner, th.type.track(heroSize)) } : null;
  const size = fit ? fit.size : a4 ? (long ? 32 : br ? 56 : 76) : long ? 48 : 96, line = long ? Math.round(size * 1.08 / 4) * 4 : size;
  const lines = fit ? fit.lines.length : Math.max(1, Math.ceil(name.length * 0.86 * size / g.inner));
  // a customer's book opens on its own mark (the logo hook: the brand's symbol, or the monogram); Cold Prove's mark is the tag object itself
  const mk = a4 ? 64 : 72, my = 56, ny = br ? my + mk + 24 : 56, vy = ny + lines * line + 16;
  let s = br ? rect(P, { x: m, y: my, w: mk, h: mk, html: `<div data-nocheck>${th.hooks.mark(mk, C.rye, C.rye, 'cv').replace('<svg ', '<svg data-role="mark" ')}</div>` }) : '';
  s += t(P, { f: 'd', x: m, y: ny, w: g.inner, size, line, c: C.rye, h: name });
  s += t(P, { x: m, y: vy, w: g.inner, size: 24, line: 32, c: C.rye6, h: th.brand.version ? `Visual guidelines, ${th.brand.version}` : 'Visual guidelines' });
  // the day, in six parts: the contents of the book is the bake schedule. Times are the only mono.
  // A4: Cold Prove's first rule sits 72 px under the subtitle (rule at sy - 16); a long customer name keeps 72 under its subtitle too
  const sy = a4 ? (fit || !br ? vy + 32 + 72 + 16 : Math.max(300, vy + 72)) : Math.max(296, vy + 56);
  if (!a4) {
    s += rect(P, { x: m, y: sy, w: g.inner, h: 1, bg: C.rye, cls: 'hl' });
    PARTS.forEach(([nm, at], i) => {
      const x = m + Math.round((i * g.inner) / 6), cw = Math.round(g.inner / 6) - 16;
      s += rect(P, { x, y: sy - 8, w: 1, h: 8, bg: C.rye, cls: 'hl' });
      s += t(P, { x, y: sy + 16, w: cw, size: 24, line: 32, wt: 600, c: C.rye, h: br ? NEUTRAL_PARTS[i] : nm });
      s += br ? t(P, { x, y: sy + 56, size: 24, line: 32, c: C.rye6, h: `Part ${i + 1}` }) : t(P, { f: 'm', x, y: sy + 56, size: 24, line: 32, c: C.rye6, h: at });
    });
  } else {
    // FX2a: each row carries its span on a 24-hour axis (x0 to g.right), the clock idea of the 16:9 cover: Open in Crumb, the rest Rye at 30%. The axis labels sit above the first rule.
    const pitch = fit ? 88 : br ? 96 : 104, ax0 = 330, ax1 = g.right, hr = (ax1 - ax0) / 24, hx = (h) => Math.round(ax0 + h * hr);
    if (!br) {
      [0, 6, 12, 18, 24].forEach((h) => {
        const lx = h === 0 ? ax0 : h === 24 ? ax1 - 40 : hx(h) - 20;
        s += t(P, { f: 'm', x: lx, y: sy - 16 - 26, w: 40, size: 13, line: 17, c: C.rye6, ta: h === 0 ? 'left' : h === 24 ? 'right' : 'center', h: `${String(h).padStart(2, '0')}:00` });
        s += rect(P, { x: Math.min(hx(h), ax1 - 1), y: sy - 16, w: 1, h: PARTS.length * pitch, bg: C.fridge4, cls: 'hl' });
      });
    }
    PARTS.forEach(([nm, at, to], i) => {
      const y = sy + i * pitch;
      s += rect(P, { x: m, y: y - 16, w: g.inner, h: 1, bg: C.rye, cls: 'hl' });
      s += t(P, { x: m + 128, y: y - 4, size: 24, line: 32, wt: 600, c: C.rye, h: br ? NEUTRAL_PARTS[i] : nm });
      s += br ? t(P, { x: m, y: y - 4, size: 24, line: 32, c: C.rye6, h: `Part ${i + 1}` }) : t(P, { f: 'm', x: m, y: y - 4, size: 24, line: 32, c: C.rye6, h: at });
      if (br) {   // DU1: the part's real page range, right-aligned, tabular, in the body face
        const pl = pageList(th), list = ctx.free ? pl.FREE : pl.PRO, at2 = (pl.SECTIONS[i]?.ids || []).filter((id) => list.includes(id)).map((id) => list.indexOf(id) + 1), pad2 = (n) => String(n).padStart(2, '0');
        if (at2.length) s += t(P, { right: g.right, y: y - 4, size: 24, line: 32, c: C.rye6, st: 'font-variant-numeric:tabular-nums;', h: at2.length > 1 ? `${pad2(Math.min(...at2))} to ${pad2(Math.max(...at2))}` : pad2(at2[0]) });
      }
      if (!br) {
        const h0 = +at.slice(0, 2), h1 = +to.slice(0, 2), col = nm === 'Open' ? C.crumb : mix(C.fridge, C.rye, 0.3), seg = (a, b) => rect(P, { x: hx(a), y: y + 9, w: hx(b) - hx(a), h: 6, bg: col });
        s += h1 > h0 ? seg(h0, h1) : seg(h0, 24) + seg(0, h1);   // Mix runs through midnight: 22:00 to 24:00 and 00:00 to 02:00
      }
    });
    if (!br) s += rect(P, { x: m, y: sy - 16 + PARTS.length * pitch, w: g.inner, h: 1, bg: C.rye, cls: 'hl' });
  }
  // the object: bleeds off the right and the bottom edges, captioned so the 3D output reads as a tool's
  // FX2a: the tag is lifted (A4 32 px, 16:9 20 px) so BEST BEFORE has room under it; the builder caption "Tag, 3D" is gone
  const sc = a4 ? 3.9 : 6, fs = a4 ? 24 : 48, d = a4 ? 16 : 24, bx = a4 ? 64 : 80, by = a4 ? 4 : 28;
  const ox = g.w - TAG_W * sc + bx, oy = g.h - 48 * sc + by;
  s += tagObject(P, { x: ox, y: oy, s: sc, fs, d, lines: stampOf(th, 1) });
  // 16:9: the folio shares the "Made with" baseline; A4: the tag bleed starts at x 218, so the folio stays top right
  // (the Pro foot line is long, so the Pro cover keeps it top right too)
  const inFoot = !a4 && ctx.free;
  if (!inFoot) s += lab(P, { f: 'm', right: g.right, y: 20, wt: 400, cls: 'folio', h: `${String(ctx.folio).padStart(2, '0')} / ${ctx.total}` });
  // A4 cover: the 3D tag starts at x 218, so the Pro foot is the name alone (the full line ended 6 px short of the bevel)
  // FX1a2: a long name must not run into the 3D tag: the foot keeps 32 px clear of its bevel, and drops to the first words of the name if it would not fit
  const room = ox - d - 32 - m, fits = (str) => str.length * 6.8 <= room;
  let foot = a4 ? name : `${name} Visual guidelines`;
  if (!fits(foot)) { const w = name.split(' '); let k = w.length; while (k > 1 && !fits(w.slice(0, k).join(' '))) k--; foot = w.slice(0, k).join(' '); }
  return frame(P, s, { head: false, tag: false, folio: inFoot ? 'left' : false, foot });
});

// ================================================================== palette
export const palette = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, list = br ? normalise(th.colours).all.slice().sort((a, b) => b.share - a.share) : th.colours;
  const y0 = a4 ? 176 : 144, y1 = a4 ? 1000 : 600, total = a4 ? y1 - y0 : g.inner, floor = a4 ? 80 : 96;
  const { out, fixed } = sizes(list.map((c) => c.share), total, floor);
  const nI = br ? 'Ink' : 'Rye', nL = br ? 'Light' : 'Flour';
  let s = head(P, th, 'palette', a4), at = a4 ? y0 : m;
  list.forEach((c, i) => {
    const hex = c.hex.toUpperCase(), ink = textOn(hex, C.rye, C.flour), w = a4 ? g.inner : out[i], h = a4 ? out[i] : y1 - y0, x = a4 ? m : at, y = a4 ? at : y0;
    const nm = c.name, pad = a4 ? 16 : w < 130 ? 10 : 16, rI = contrast(C.rye, hex), rL = contrast(C.flour, hex), tok = br ? '' : `--${slug(nm)}`;
    let b = rect(P, { x, y, w, h, bg: hex });
    const share = `${Math.round(c.share)}%`;
    if (a4) {
      b += t(P, { x: x + pad, y: y + 12, size: 24, line: 32, c: ink, h: share, st: 'font-variant-numeric:tabular-nums;' });
      b += t(P, { x: x + 96, y: y + 12, size: 16, wt: 600, c: ink, h: nm }) + (tok ? lab(P, { x: x + 96, y: y + 38, c: ink, wt: 400, html: `${num(P, hex)}  ${num(P, tok)}` }) : lab(P, { f: 'm', x: x + 96, y: y + 38, c: ink, wt: 400, h: hex }));
      b += lab(P, { x: x + 296, y: y + 12, w: 200, c: ink, h: br ? c.role || '' : c.role });
      const rx = x + w - pad - 150;
      b += rl(P, { x: rx, y: y + 12, w: 150, c: ink, ta: 'right' }, nI, rI).replace('</div>', `  ${vw(rI)}</div>`);
      b += rl(P, { x: rx, y: y + 38, w: 150, c: ink, ta: 'right' }, nL, rL).replace('</div>', `  ${vw(rL)}</div>`);
    } else {
      b += t(P, { x: x + pad, y: y + 16, size: 24, line: 32, c: ink, h: share, st: 'font-variant-numeric:tabular-nums;' });
      b += lab(P, { x: x + pad, y: y + 56, w: w - 2 * pad, c: ink, h: br ? c.role || '' : c.role });
      const fy = y1 - 16 - (br ? 126 : 146), ln = (yy, r, n) => rl(P, { x: x + pad, y: yy, c: ink, wt: 400 }, n, r) + lab(P, { x: x + pad, y: yy + 17, c: ink, h: vw(r) });
      // A thin band cannot hold its name on one line: past what fits, the name drops to 14 px and wraps (a long word breaks), up to three lines, rising off the hex below it.
      const inner = w - 2 * pad, fit16 = nm.length * 8.8 <= inner, ns = fit16 ? 16 : 14, per = fit16 ? 8.8 : 7.7;
      let nl = 1, cur = 0;
      if (!fit16) { nl = 0; for (const wd of String(nm).split(' ')) { const wl = Math.ceil(wd.length * per / inner), add = (cur ? cur + per : 0) + wd.length * per; if (cur && add <= inner) cur = add; else { nl += wl; cur = (wd.length * per) % inner || inner; if (wl > 1) cur = (wd.length * per) % inner; } } nl = Math.min(3, Math.max(1, nl)); }
      const rise = nl > 1 ? nl * 18 - 22 : 0;
      b += t(P, { x: x + pad, y: fy - rise, w: inner, size: ns, line: fit16 ? 24 : 18, wt: 600, c: ink, st: 'overflow-wrap:anywhere;', h: nm }) + lab(P, { f: 'm', x: x + pad, y: fy + 24, c: ink, wt: 400, h: hex });
      if (tok) b += lab(P, { f: 'm', x: x + pad, y: fy + 44, c: ink, wt: 400, h: tok });
      const r0 = fy + (tok ? 72 : 52);
      b += ln(r0, rI, nI) + ln(r0 + 40, rL, nL);
    }
    s += same(hex, C.jam) ? demo('swatch', b) : b;
    at += out[i];
  });
  s += rect(P, { x: m, y: y0, w: g.inner, h: y1 - y0, bd: C.rye });
  // A branded book can hold many bands at the floor (a 9-colour palette holds 8): past two, one counted sentence stands for them, and the
  // note stops short of the folio tag so it never runs under it. The percentages above are already each band's true share.
  const held = br && fixed.size > 2 ? `${fixed.size} bands are held at their ${floor} px floor; each percentage is its true share.`
    : [...fixed].map((i) => `${list[i].name} is held at its ${floor} px floor; its true share is ${Math.round(list[i].share)}%.`).join(' ');
  s += lab(P, { x: m, y: a4 ? 1008 : 612, w: a4 ? (br ? 530 : 570) : 960, h: `Band size follows share of use. ${held}`.trim() });
  return frame(P, s);
});

// ================================================================== bake-scale
// One object: the oven chart. Five columns step up with the minutes in the oven, each in the colour the crust reaches. Right (or below): the Gradient ramp and the Tint and shade rows.
export const bakeScale = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin;
  const steps = [['Pale', C.crumb100, 30], ['Blond', C.crumb200, 35], ['Golden', C.crumb, 40], ['Deep', C.crust400, 45], ['Dark', C.crust, 50]];
  const nI = br ? 'Ink' : 'Rye', nL = br ? 'Light' : 'Flour';
  let s = head(P, th, 'bake-scale', a4);
  const sw = a4 ? g.inner / 5 : 140, sb = a4 ? 480 : 584, k = a4 ? 5 : 8, ny = a4 ? 176 : 144;
  s += lab(P, { x: m, y: ny, w: a4 ? g.inner : 600, h: br ? 'Five steps, light to dark.' : 'Oven at 230 °C. Sample figures.' });
  steps.forEach(([nm, hex, mins], i) => {
    const x = m + Math.round(sw * i), w = Math.round(sw * (i + 1)) - Math.round(sw * i), h = mins * k, top = sb - h;
    const ink = textOn(hex, C.rye, C.flour), n = ink === C.rye ? nI : nL, r = contrast(ink, hex), pad = 12, fy = sb - 12 - 100;
    s += rect(P, { x, y: top, w, h, bg: hex });
    s += br ? t(P, { x, y: top - 28, w, size: 16, wt: 600, c: C.rye, h: `Step ${i + 1}` }) : t(P, { x, y: top - 28, w, size: 16, wt: 600, c: C.rye, html: `${num(P, String(mins))} min` });
    s += t(P, { x: x + pad, y: fy, size: 16, wt: 600, c: ink, h: br ? `Step ${i + 1}` : nm });
    s += lab(P, { f: 'm', x: x + pad, y: fy + 24, c: ink, wt: 400, h: hex.toUpperCase() });
    s += rl(P, { x: x + pad, y: fy + 46, c: ink, wt: 400 }, n, r) + lab(P, { x: x + pad, y: fy + 63, c: ink, h: verdictWord(r) });
  });
  // the Gradient tool: Pale to Dark in nine joined steps
  const rx = a4 ? m : 800, rw = a4 ? g.inner : 432, gy = a4 ? 524 : 144, barH = a4 ? 56 : 72;
  s += t(P, { x: rx, y: gy, size: 16, wt: 600, c: C.rye, h: br ? 'Gradient: light to dark, 9 steps' : 'Gradient: Pale to Dark, 9 steps' });
  const ramp = Array.from({ length: 9 }, (_, i) => mix(C.crumb100, C.crust, i / 8));
  let rb = '';
  ramp.forEach((hex, i) => { const a = Math.round((rw * i) / 9), b = Math.round((rw * (i + 1)) / 9); rb += rect(P, { x: rx + a, y: gy + 32, w: b - a, h: barH, bg: hex }); });
  s += demo('swatch', rb);
  const hy = gy + 32 + barH + 8;
  s += lab(P, { f: 'm', x: rx, y: hy, c: C.rye, wt: 400, h: ramp[0].toUpperCase() });
  s += lab(P, { f: 'm', x: rx + rw / 2 - 40, y: hy, w: 80, ta: 'center', c: C.rye, wt: 400, h: ramp[4].toUpperCase() });
  s += lab(P, { f: 'm', right: rx + rw, y: hy, c: C.rye, wt: 400, h: ramp[8].toUpperCase() });
  // the Tint and shade tool: ten swatches, each with its best ratio
  const ty = a4 ? 676 : 328;
  s += t(P, { x: rx, y: ty, size: 16, wt: 600, c: C.rye, h: 'Tint and shade' });
  const T = [0, 0.3, 0.6, 0.8, 0.92], U = [0, 0.2, 0.4, 0.6, 0.8];
  const rows = [[br ? 'Mid tone toward light' : 'Crumb toward Flour', T.map((q) => mix(C.crumb, C.flour, q))], [br ? 'Dark tone toward ink' : 'Crust toward Rye', U.map((q) => mix(C.crust, C.rye, q))]];
  rows.forEach(([lb, hexes], r) => {
    const ry = ty + 32 + r * (a4 ? 136 : 128);
    // the ground each ratio is measured against (the higher of Rye and Flour, as the swatches print it)
    const wins = hexes.map((hx) => (contrast(C.rye, hx) >= contrast(C.flour, hx) ? nI : nL)), gnd = wins.every((w) => w === wins[0]) ? wins[0] : `${nI} or ${nL}, the higher`;
    s += lab(P, { x: rx, y: ry, h: lb }) + lab(P, { right: rx + rw, y: ry, wt: 400, h: `Ratios against ${gnd}` });
    let sw5 = '';
    hexes.forEach((hex, i) => {
      const a = Math.round((rw * i) / 5), b = Math.round((rw * (i + 1)) / 5), best = Math.max(contrast(C.rye, hex), contrast(C.flour, hex));
      sw5 += rect(P, { x: rx + a, y: ry + 20, w: b - a, h: 48, bg: hex }) + lab(P, { f: 'm', x: rx + a, y: ry + 74, c: C.rye, wt: 400, h: hex.toUpperCase() })
        + lab(P, { x: rx + a, y: ry + 91, c: C.rye, html: `${num(P, best.toFixed(2))} ${verdictWord(best)}` });
    });
    s += demo('swatch', sw5);
  });
  return frame(P, s);
});

// ================================================================== cabinet
// The cabinet label as the object: three hang from one rail. The word leads; the icon, the colour and the strike-through back it up.
const ITEMS = [
  { state: 'fresh', word: 'Fresh', name: 'Country sourdough', price: '$9.40', time: ['Baked ', '05:40'], has: ['gluten', 'sesame'], contains: 'Contains gluten, sesame.', may: 'May contain tree nuts.' },
  { state: 'low', word: 'Low', name: 'Cardamom bun', price: '$5.80', time: ['Baked ', '05:40'], has: ['gluten', 'egg', 'milk'], contains: 'Contains gluten, egg, milk.', may: 'May contain tree nuts.' },
  { state: 'sold', word: 'Sold out', name: 'Rye and caraway', price: '$12', time: ['Back tomorrow at ', '07:00'], has: ['gluten', 'sesame'], contains: 'Contains gluten, sesame.', may: 'May contain tree nuts.' },
];
const NEUTRAL_ITEMS = [{ state: 'fresh', word: 'In stock' }, { state: 'low', word: 'Low' }, { state: 'sold', word: 'Sold out' }].map((x) => ({ ...x, name: 'Item name', price: 'Price', time: ['Time', ''], has: [], contains: 'List what it contains.', may: 'List what it may contain.' }));

// a customer's status labels, drawn as four full-width bands (Success, Warning, Error, Info), each with its icon, word, hex and what reads on it.
// No allergen icons, no prices. The colours are the book's own status tokens; Info takes the first brand colour.
function statusBands(P, g, ctx, th) {
  const a4 = g.a4, m = g.margin, ink0 = C.rye;
  const own = th.status?.light;   // the project's own status colours, at their Base step, when it set any
  const info = own ? own.info.hex : ((c) => (c && contrast(c, C.flour) >= 3 ? c : C.rye))(firstColour(th));
  const rows = [['Success', 'fresh', own ? own.success.hex : C.fresh], ['Warning', 'low', own ? own.warning.hex : C.low], ['Error', 'sold', th.roles?.light?.danger || C.sold], ['Info', 'info', info]];
  let s = head(P, th, 'cabinet', a4);
  const lead = 'Every state is a word and an icon. The colour repeats it, never says it alone.', lw = a4 ? g.inner : 420;
  s += t(P, { x: a4 ? m : g.right - lw, y: a4 ? 56 + 52 + 20 : 56, w: lw, size: 16, line: 24, c: ink0, st: 'text-wrap:balance;', h: lead });
  const y0 = a4 ? 232 : 144, y1 = g.footY - 72, bh = Math.floor((y1 - y0) / rows.length), IC = a4 ? 72 : 80;
  rows.forEach(([word, k, hex], i) => {
    const y = y0 + i * bh, tc = inkOn(hex), r = contrast(tc, hex), tn = contrast(tc, C.flour) <= contrast(tc, C.rye) ? 'Paper' : 'Ink', cy = y + Math.round((bh - IC) / 2);
    s += rect(P, { x: 0, y, w: g.w, h: bh, bg: hex });
    s += rect(P, { x: m, y: cy, w: IC, h: IC, html: k === 'info' ? `<svg width="${IC}" height="${IC}" viewBox="0 0 24 24" fill="none" stroke="${tc}" stroke-width="1.1" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M12 11v6M12 7.5v.5"/></svg>` : ico(k, IC, tc, 1.1) });
    s += t(P, { f: 'd', x: m + IC + 32, y: cy + Math.round((IC - (a4 ? 52 : 64)) / 2), size: a4 ? 48 : 56, line: a4 ? 52 : 64, wt: 600, c: tc, h: word });
    s += t(P, { f: 'm', right: g.right, y: cy + (a4 ? 8 : 12), size: 16, line: 24, c: tc, h: hex.toUpperCase() });
    s += t(P, { right: g.right, y: cy + (a4 ? 36 : 44), size: 13, line: 17, c: tc, html: `${tn} text ${num(P, r.toFixed(1))} ${esc(verdictWord(r))}` });
  });
  return frame(P, s);
}
export const cabinet = page((P, g, ctx, th) => {
  if (th.source) return statusBands(P, g, ctx, th);
  const a4 = g.a4, br = !!th.source, m = g.margin, items = br ? NEUTRAL_ITEMS : ITEMS;
  const lw = a4 ? 232 : 262, lgap = a4 ? 9 : 22, ly = a4 ? 176 : 144, lh = a4 ? 408 : 376, pad = a4 ? 12 : 20, ip = a4 ? 20 : 24, ipitch = a4 ? 26 : 28, iw = lw - 2 * pad;
  let s = head(P, th, 'cabinet', a4);
  items.forEach((it, i) => {
    const x = m + i * (lw + lgap), y = ly, sold = it.state === 'sold', strike = sold ? 'text-decoration:line-through;' : '';
    s += rect(P, { x, y, w: lw, h: lh, bg: C.flour, bd: C.rye });
    s += rect(P, { x: x + pad, y: y + 20, w: 24, h: 24, html: ico(it.state, 24, C.rye) });
    s += t(P, { x: x + pad + 32, y: y + 20, size: 16, wt: 600, c: C.rye, h: it.word, line: 24 });
    s += hair(P, x + pad, y + 56, iw);
    s += t(P, { x: x + pad, y: y + 72, w: iw, size: 16, wt: 600, c: C.rye, h: it.name, st: strike });
    s += t(P, { x: x + pad, y: y + 100, w: iw, size: 24, line: 32, wt: 600, c: C.rye, st: `font-variant-numeric:tabular-nums;${strike}`, html: `<span data-role="money" style="font-variant-numeric:tabular-nums">${esc(it.price)}</span>` });
    s += t(P, { x: x + pad, y: y + 142, w: iw, size: 16, c: C.rye6, html: `${esc(it.time[0])}${it.time[1] ? num(P, it.time[1]) : ''}` });
    s += hair(P, x + pad, y + 176, iw);
    let row = '';
    ALLERGENS.forEach(([k], j) => {
      const on = it.has.includes(k), cx = j * ipitch;
      row += `<div class="a" style="left:${cx}px;top:0;width:${ip}px;height:${ip}px">${ico(k, ip, on ? C.rye : C.rye6, on ? 2 : 1.25)}</div>`;
      if (on) row += `<div class="a" style="left:${cx}px;top:${ip + 6}px;width:${ip}px;height:3px;background:${C.rye}"></div>`;
    });
    s += rect(P, { x: x + pad, y: y + 192, w: iw, h: ip + 10, html: row });
    s += t(P, { x: x + pad, y: y + 240, w: iw, size: 16, c: C.rye, html: `${esc(it.contains)}<br>${esc(it.may)}` });
    // A4: the shared-kitchen line prints once, beside the icon heading; each card keeps only its own traces line, with 24 px under it
    s += a4 ? lab(P, { x: x + pad, y: y + lh - 24 - 34, w: iw, html: br ? 'Add the cross-contact line.' : 'Traces of any<br>allergen are possible.' })
      : lab(P, { x: x + pad, y: y + lh - 20 - 34, w: iw, h: br ? 'Add the cross-contact line.' : 'Made in a shared kitchen. Traces of any allergen are possible.' });
  });
  // the rail the labels hang from
  const railW = 3 * lw + 2 * lgap;
  s += rect(P, { x: m, y: ly + lh, w: railW, h: 8, bg: C.rye });
  if (!a4) s += t(P, { x: m, y: ly + lh + 28, w: railW, size: 16, c: C.rye, h: br ? 'Status colours are for the web order. Each has a word and an icon.' : th.rules.say.status });
  // the Icon tool output: the eight allergen icons, named
  const gx = a4 ? m : 920, gy = a4 ? 648 : 488, gw = a4 ? g.inner : 312, cw = gw / (a4 ? 8 : 4);
  if (a4) s += t(P, { x: m, y: gy - 36, size: 16, wt: 600, c: C.rye, h: 'Allergen icons' }) + (br ? '' : lab(P, { right: g.right, y: gy - 32, wt: 400, h: 'Made in a shared kitchen.' }));
  ALLERGENS.forEach(([k, nm], j) => {
    const x = Math.round(gx + (a4 ? j : j % 4) * cw), y = a4 ? gy : gy + Math.floor(j / 4) * 56;
    s += rect(P, { x: x - INK_L[k], y, w: 24, h: 24, html: ico(k, 24, C.rye) }) + lab(P, { x, y: y + 30, c: C.rye, h: nm });
  });
  if (!a4) s += hair(P, gx, gy - 16, gw);
  // the Semantic Colour output
  const px = a4 ? m : 920, py = a4 ? 716 : 144, pw = a4 ? g.inner : 312;
  if (a4) s += rect(P, { x: px, y: py, w: pw, h: 1, bg: C.rye, cls: 'hl' });
  s += t(P, { x: px, y: py + (a4 ? 16 : 0), size: 16, wt: 600, c: C.rye, h: 'Semantic colour' });
  if (a4) s += lab(P, { x: px, y: py + 40, w: pw, h: br ? 'Status colours are for the web order. Each has a word and an icon.' : th.rules.say.status });
  const toks = [['fresh', C.fresh, items[0].word], ['low', C.low, items[1].word], ['sold', C.sold, items[2].word]];
  toks.forEach(([k, hex, word], i) => {
    const cw3 = pw / 3, x = a4 ? px + i * cw3 : px, y = a4 ? py + 72 : py + 32 + i * 104, rf = contrast(hex, C.flour), rr = contrast(hex, C.fridge);
    if (a4 && i) s += rect(P, { x, y: y - 8, w: 1, h: 190, bg: C.fridge4 });
    const ox = a4 ? x + (i ? 12 : 0) : x; // the first cell sits on the margin; later cells sit 12 px inside their divider
    s += rect(P, { x: ox, y: y + 4, w: 56, h: 56, bg: hex });
    s += rect(P, { x: a4 ? x + cw3 - 36 : px + pw - 24, y: y + 4, w: 24, h: 24, html: ico(k, 24, hex) });
    const tx = a4 ? ox : ox + 72, ty = a4 ? y + 72 : y;
    s += t(P, { x: tx, y: ty, size: 16, wt: 600, c: C.rye, h: word });
    s += lab(P, { f: 'm', x: tx, y: ty + 26, c: C.rye, wt: 400, h: hex.toUpperCase() });
    s += lab(P, { x: tx, y: ty + 46, html: `${num(P, rf.toFixed(2))} on ${br ? 'light' : 'Flour'} ${verdictWord(rf)}` });
    s += lab(P, { x: tx, y: ty + 63, html: `${num(P, rr.toFixed(2))} on ${br ? 'ground' : 'Fridge'} ${verdictWord(rr)}` });
    if (!a4 && i < 2) s += hair(P, px, y + 90, pw);
  });
  return frame(P, s);
});
