// Dispatch colour page: three job tags on one rail, then the full values for all six colours. (Merged from palette, wheel and proportion: hue and chroma
// are in the OKLCH row, the share of a page is the bar and the SHARE row. The old proportion drawing stays in restyle2.js, unused.)
// The solid brand tag carries the licence number and phone, the Docket tag the promise and the lockup, the tint tag the device alone (the structure is
// xSun's lanyard pass; nothing else is). The hex sits small on each tag's edge. Colours: theme.versionGrounds and theme.colours; the tint is a step of the
// brand ramp. Copy: theme.brand.rs.palette and theme.brand (licence, phone, line).
import { rect, t, hr, logo, esc, tones } from '../../08_v2_book/lib/blocks.js';
import { ramp, rgbText, cmykText, oklchText } from '../../08_v2_book/lib/tones.js';
import { QUIET, ew } from './tokens.js';
import { mk, mono, bigCaps, fit, INK } from './pages.js';

const art = (h) => h.replace('class="a lg"', 'data-nocheck class="a lg"');

// One tag: the body, a punched square hole (it shows the page ground), the hanger from the rail into the hole, and the name and hex on the bottom edge.
function tag(P, theme, x, y, w, h, bg, T, rail, name, hex) {
  const cx = x + w / 2, narrow = w < 200, ey = y + h - (narrow ? 56 : 36);
  return rect(P, { x, y, w, h, bg, bd: INK })
    + rect(P, { x: cx - 6, y: y + 12, w: 12, h: 12, bg: theme.ground, bd: INK })
    + rect(P, { x: cx - 1, y: rail + 4, w: 2, h: y + 18 - rail - 4, bg: INK })
    + hr(P, x + 24, ey, w - 48, T.hair) + mono(P, x + 24, ey + 10, name, { c: T.ink }) + (narrow ? mono(P, x + 24, ey + 28, hex, { c: T.ink }) : t(P, { f: 'm', right: x + w - 24, y: ey + 10, size: 12, c: T.ink, h: hex }));
}

// One colour's full values: a bar of the colour, its name, then role, hex, rgb, cmyk, oklch (lightness, chroma, hue) and share. The bar is the proportion
// page folded in: an outlined track the width of the biggest share, filled with the colour to this colour's share of the page.
function valueCell(P, x, y, w, c, keys, share) {
  const fill = Math.max(4, Math.round(w * share.of));
  let s = rect(P, { x, y, w, h: 16, bd: INK }) + rect(P, { x, y, w: fill, h: 16, bg: c.hex, bd: INK }) + bigCaps(P, { x, y: y + 24, w, size: 16, line: 24, h: c.name });
  const vals = [c.role, c.hex.toUpperCase(), rgbText(c.hex), cmykText(c.hex), oklchText(c.hex), `${share.pct}%`];
  keys.forEach((k, i) => { s += mono(P, x, y + 56 + i * 16, k, { c: QUIET }) + mono(P, x + 48, y + 56 + i * 16, vals[i], { c: INK }); });
  return s;
}

export const palette = mk((P, { g, a4, X }, ctx, theme) => {
  const rs = theme.brand.rs.palette, B = theme.brand, vg = theme.versionGrounds, tg = rs.tags, STOPS = B.rs.stops;
  const cs = [...theme.colours].sort((a, b) => b.share - a.share), tint = ramp(vg.brand.bg).steps[1].hex;
  const bgs = [vg.brand.bg, vg.light.bg, tint];
  const nameOf = (hex) => (theme.colours.find((c) => c.hex.toUpperCase() === hex.toUpperCase()) || { name: rs.tintName }).name.toUpperCase();
  const ttl = rs.title, tz = ew(ttl, g.display(40)) <= g.inner ? g.display(40) : 32;
  let s = bigCaps(P, { x: g.col(0), y: 96, w: g.inner, size: tz, line: tz, h: ttl }) + mono(P, g.col(0), 148, rs.cap, { c: QUIET, w: g.inner });
  const rail = a4 ? 208 : 180, ty = rail + 32, th = a4 ? 440 : 272;
  // each tag hangs to its share of the page (the tint is a step of Signal, so it takes Signal's share); Docket, the biggest, takes the full height
  const byHex = (h) => theme.colours.find((c) => c.hex.toUpperCase() === String(h).toUpperCase());
  const shOf = (bg) => (byHex(bg) || byHex(vg.brand.bg) || theme.colours[0] || {}).share || 1;
  const hs = bgs.map((bg) => Math.round((th * shOf(bg)) / Math.max(...bgs.map(shOf))));
  const ws = a4 ? [216, 208, g.inner - 456] : [g.span(4), g.span(5), g.span(3)];
  const xs = a4 ? [g.col(0), g.col(0) + 232, g.col(0) + 456] : [X(0), X(4), X(9)];
  s += rect(P, { x: g.col(0), y: rail, w: g.inner, h: 4, bg: INK }) + rect(P, { x: g.col(0), y: rail - 10, w: 8, h: 24, bg: INK }) + rect(P, { x: g.right - 8, y: rail - 10, w: 8, h: 24, bg: INK });
  bgs.forEach((bg, i) => {
    const x = xs[i], w = ws[i], th = hs[i], T = tones(bg, INK, vg.light.bg), inx = x + 24, iw = w - 48;
    s += tag(P, theme, x, ty, w, th, bg, T, rail, nameOf(bg), bg.toUpperCase());
    s += mono(P, inx, ty + 40, tg[i].head, { c: T.ink });
    if (i === 0) {
      if (!a4) {
        // short tag, laid out horizontally: licence and phone side by side
        const z1 = 24, c1 = ew(B.licence, z1) + 16, z2 = fit(B.phone, iw - c1, [24, 16]);
        s += bigCaps(P, { x: inx, y: ty + 60, w: c1, size: z1, line: z1 + 8, c: T.ink, h: B.licence });
        s += mono(P, inx + c1, ty + 40, tg[0].head2, { c: T.ink }) + bigCaps(P, { x: inx + c1, y: ty + 60, w: iw - c1, size: z2, line: z2 + 8, c: T.ink, h: B.phone });
      } else {
        const z1 = fit(B.licence, iw, [40, 24]), z2 = fit(B.phone, iw, [24, 16]);
        s += bigCaps(P, { x: inx, y: ty + 60, w: iw, size: z1, line: z1 + 8, c: T.ink, h: B.licence });
        s += mono(P, inx, ty + 112, tg[0].head2, { c: T.ink }) + bigCaps(P, { x: inx, y: ty + 132, w: iw, size: z2, line: z2 + 8, c: T.ink, h: B.phone });
      }
    } else if (i === 1) {
      const rows = a4 ? B.rs.lines.rows : B.line.split(/\.[\s ]+/).map((p) => p.replace(/\.$/, '') + '.');
      const z = fit(rows.reduce((m, r) => (r.length > m.length ? r : m), ''), iw, [24, 16]), o3 = 60 + rows.length * (z + 8) + 20;
      s += bigCaps(P, { x: inx, y: ty + 60, w: iw, size: z, line: z + 8, c: T.ink, html: rows.map(esc).join('<br>') });
      s += mono(P, inx, ty + o3, tg[1].head2, { c: T.ink }) + art(logo(P, 'lockup', { x: inx, y: ty + o3 + 20, h: a4 ? 28 : 40, fg: INK, ac: INK, id: 'pal' }));
    } else {
      // the device alone, on a short tag so laid out horizontally: the job line drawn across in the one ink, a time under each stop, the sign-off stop larger
      const n = STOPS.length, pitch = (iw - 36) / (n - 1), ly = ty + 84, sig = STOPS.findIndex(([, ev]) => ev === B.rs.signalStop);
      s += rect(P, { x: inx + 18, y: ly - 1, w: pitch * (n - 1), h: 2, bg: T.ink });
      STOPS.forEach(([tm], j) => { const cx = inx + 18 + j * pitch, z = j === sig ? 16 : 8; s += rect(P, { x: cx - z / 2, y: ly - z / 2, w: z, h: z, bg: T.ink }) + mono(P, cx - 18, ly + 14, tm, { c: T.ink }); });
    }
  });
  const cy0 = ty + Math.max(...hs) + (a4 ? 40 : 24), tot = cs.reduce((a, c) => a + c.share, 0), top = Math.max(...cs.map((c) => c.share));
  const share = (c) => ({ pct: Math.round((c.share / tot) * 100), of: c.share / top });
  if (!a4) cs.forEach((c, i) => { s += valueCell(P, X(i * 2), cy0, g.span(2), c, rs.keys, share(c)); });
  else { const cw = Math.floor((g.inner - 32) / 3); cs.forEach((c, i) => { s += valueCell(P, g.col(0) + (i % 3) * (cw + 16), cy0 + Math.floor(i / 3) * 170, cw, c, rs.keys, share(c)); }); }
  return s;
});
