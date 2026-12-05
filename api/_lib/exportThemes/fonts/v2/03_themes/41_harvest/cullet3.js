// Cullet page layouts, run C: the three pages only this book has (STRUCTURES.md, 41_harvest): pourcode, shelf and packaging.
// STAGE 2 (5 Dec 2026): drawn in the kit's own style (flat rects and svg, no shadow), copy from theme.brand (range, pour, shelf, box in index.js).
import { page, tx, lines, hr, rect, C, label, valsOf, tumbler, wordPath, wordSvg, face, adv, mix } from './tokens.js';

const R = Math.round;
// An svg drawing placed in a box of its own: its type is paths, so it sits outside the page's type audit and its size steps.
const svgAt = (P, x, y, w, h, inner) => rect(P, { x: R(x), y: R(y), w: R(w), h: R(h), html: `<svg width="${R(w)}" height="${R(h)}" viewBox="0 0 ${R(w)} ${R(h)}" style="overflow:visible">${inner}</svg>` });
const rim = () => mix(C.bottle, C.glass, 0.55);
const SZ = [['S', 70, 65], ['M', 95, 80], ['L', 120, 100]]; // size, height mm, width mm (the tumblers of the device page)

// Text drawn as a path and turned to read from the bottom up. Returns the svg (its x' = size is the baseline), the run along the glass, and
// the height of the figures above (asc) and below (desc) the baseline, measured from the face.
function upText(P, text, size, fill, f = 'd', wt = 400) {
  const p = wordPath(P.theme, text, size, { f, wt, ls: 0 }), font = face(P.theme, f, wt), u = font.unitsPerEm;
  let top = 0, bot = 0;
  for (const ch of text) { const b = font.charToGlyph(ch).getBoundingBox(); top = Math.max(top, b.y2); bot = Math.min(bot, b.y1); }
  const run = Math.ceil(p.w), svg = `<svg width="${size + 2}" height="${run}" viewBox="0 0 ${size + 2} ${run}" style="overflow:visible"><path transform="translate(0 ${p.w.toFixed(1)}) rotate(-90)" d="${p.d}" fill="${fill}"/></svg>`;
  return { svg, run, size, asc: (top / u) * size, desc: (-bot / u) * size };
}

// A tumbler with the wax at one of the three steps of a pour (i 0 molten, 1 setting, 2 set): the wax line high and glossy, then dipping at the
// centre, then flat and matt. The wax runs from translucent to opaque Wax as it sets.
function pourStep(P, x, y, w, h, i) {
  x = R(x); y = R(y); w = R(w); h = R(h);
  const iw = w - 6, ih = h - 6, top = [0.2, 0.24, 0.3][i] * ih, dip = i === 1 ? 0.14 * ih : 0, fill = [mix(C.wax, C.glass, 0.5), mix(C.wax, C.glass, 0.25), C.wax][i];
  const surface = dip ? `M0 ${top} Q ${iw / 2} ${top + dip * 2} ${iw} ${top}` : `M0 ${top} L ${iw} ${top}`;
  let d = `<path d="${surface} L ${iw} ${ih} L 0 ${ih} Z" fill="${fill}"/>`;
  if (i === 0) d += `<rect x="${(iw * 0.12).toFixed(1)}" y="${(top + 4).toFixed(1)}" width="${(iw * 0.3).toFixed(1)}" height="3" fill="${C.wax}"/>`;
  return rect(P, { x, y, w, h, bg: C.bottle, st: 'border-radius:0 0 4px 4px;' }) + svgAt(P, x + 3, y + 3, iw, ih, d) + rect(P, { x, y, w, h, bd: rim(), bw: 1, st: 'border-radius:0 0 4px 4px;' });
}

// The three steps in a row, name and one line each under the tumblers.
function stepsRow(P, x, y, pitch, tw, th, steps, beside) {
  let s = '';
  steps.forEach(([nm, ds], i) => {
    const sx = x + i * pitch;
    s += pourStep(P, sx, y, tw, th, i);
    // beside: the name and line sit to the right of the tumbler (A4, where the foot has no height to spare); else under it
    if (beside) s += tx(P, 'SMALL', { x: sx + tw + 16, base: y + 22, c: 'ink', h: nm }) + lines(P, 'VAL', ds, pitch - tw - 40, { x: sx + tw + 16, base: y + 44, c: 'quiet' }).html;
    else s += tx(P, 'SMALL', { x: sx, base: y + th + 30, c: 'ink', h: nm }) + lines(P, 'VAL', ds, pitch - 28, { x: sx, base: y + th + 50, c: 'quiet' }).html;
  });
  return s;
}

// ---------------------------------------------------------------- pourcode. Layout: the tumbler at poster size, the pour label and the three steps beside or under it
export const pourcode = page('wax', (P, L) => {
  const a4 = L.a4, B = P.theme.brand, pc = B.pour, code = String(B.pourCode);
  // 16:9: the tumbler bleeds off the foot at left (580 x 690, one 300 g glass drawn large). A4: it takes the upper two-thirds, full width.
  const tb = a4 ? { x: 40, y: 64, w: 714, h: 640 } : { x: 40, y: 70, w: 580, h: 690 };
  const visBot = Math.min(tb.y + tb.h, L.H) - 20, top = tb.y + Math.round(tb.h * 0.12);
  let s = tumbler(P, tb.x, tb.y, tb.w, tb.h, {});
  // the pour code, in the display face and the Glass colour, from the foot of the page up to the rim, reading upward
  const a1 = adv(P.theme, 'd', 400, code, 1), size = Math.floor((visBot - top) / a1), up = upText(P, code, size, C.glass), colX = tb.x + Math.round(tb.w * 0.12);
  s += rect(P, { x: Math.round(colX - (up.size - up.asc)), y: visBot - up.run, w: up.size + 2, h: up.run, html: up.svg });
  // the pink label a third up as always (the glass is turned a little, so it sits right of the code: the label's own width is what is left)
  const lx = Math.round(colX + up.asc + up.desc + 28), lw = Math.round(tb.x + tb.w * 0.94 - lx), ly = Math.round(tb.y + tb.h * 0.62 - lw / 6);
  s += label(P, lx, ly, lw, { no: 'No. 4', scent: 'Smoke', vals: valsOf('M', 1127, '27.11.26'), k: lw / 588 });
  // the right column (16:9) or the foot (A4): the rule, the pour label at true size, the three steps
  const rx = a4 ? 40 : 664, rw = a4 ? 714 : 576;
  const hy = a4 ? 778 : 122, bx = a4 ? 380 : rx, bw = a4 ? 374 : 540;
  const hd = lines(P, 'D3', pc.head, bw, { x: bx, base: hy, c: 'ink' });
  s += hd.html + lines(P, 'TEXT', pc.body, bw, { x: bx, base: hd.last + (a4 ? 40 : 46), c: 'ink' }).html;
  // the pour label: 60 x 30 mm at 5 px per mm, Soot mono on a card of Wax stock, a key and its value in each of five rows
  const cx = a4 ? 40 : rx, cy = a4 ? 740 : 256, cw = 300, ch = 150;
  s += rect(P, { x: cx, y: cy, w: cw, h: ch, bg: C.waxRaised, bd: 'hair' });
  pc.label.forEach(([k, v], i) => {
    const b = cy + 34 + i * 24;
    s += tx(P, 'VAL', { x: cx + 16, base: b, c: 'quiet', h: k }) + tx(P, 'VAL', { x: cx + 112, base: b, c: 'ink', h: v });
  });
  s += lines(P, 'VAL', pc.labelNote, a4 ? 310 : 400, { x: cx, base: cy + ch + 24, c: 'quiet' }).html;
  // the three steps across the foot
  const mx = a4 ? 40 : rx, pitch = a4 ? 238 : 192, tw = a4 ? 56 : 96, th = a4 ? 66 : 114;
  s += hr(P, mx, a4 ? 944 : 458, rw);
  s += tx(P, 'SMALL', { x: mx, base: a4 ? 972 : 484, c: 'ink', h: pc.stepsHead });
  s += stepsRow(P, mx, a4 ? 992 : 504, pitch, tw, th, pc.steps, a4);
  return s;
});

// ---------------------------------------------------------------- shelf. Layout: one long shelf, six bays of three sizes
export const shelf = page('wax', (P, L) => {
  const a4 = L.a4, B = P.theme.brand, sh = B.shelf, range = B.range;
  const sc = a4 ? 0.8 : 0.7, pitch = a4 ? 238 : 200, perShelf = a4 ? 3 : 6, gap = 8;
  let s = lines(P, 'D2', sh.head, a4 ? 480 : 640, { x: 40, base: a4 ? 150 : 150, c: 'ink' }).html;
  const tape = (x, y, w, batch) => {
    const tw = Math.round(w * 0.86), t0 = Math.round(x + (w - tw) / 2), n = wordPath(P.theme, String(batch), a4 ? 9 : 8, { f: 'm', wt: 400, ls: 0 });
    return rect(P, { x: t0, y, w: tw, h: a4 ? 12 : 10, bg: C.wax, st: 'transform:rotate(-2deg);' }) + svgAt(P, t0 + (tw - n.w) / 2, y + (a4 ? 1 : 0), n.w, 12, `<path d="${n.d}" fill="${C.soot}" transform="rotate(-2 ${n.w / 2} 6)"/>`);
  };
  // the three sizes of a bay, side on, left to right; the pink labels share one height so they read as one line along the shelf
  const bay = (bx, by, scent) => {
    let d = '';
    const gw = SZ.reduce((a, z) => a + z[2] * sc, 0) + 2 * gap;
    let x = bx + (pitch - gw) / 2;
    const labC = by - 0.4 * SZ[0][1] * sc;
    SZ.forEach(([z, hmm, wmm]) => {
      const w = R(wmm * sc), h = R(hmm * sc), lw = R(w * 0.82), lh = R(lw / 3);
      d += tumbler(P, R(x), by - h, w, h, {});
      d += rect(P, { x: R(x + (w - lw) / 2), y: R(labC - lh / 2), w: lw, h: lh, bg: C.pink });
      d += rect(P, { x: R(x + (w - lw) / 2 + lw * 0.08), y: R(labC - lh * 0.2), w: R(lw * 0.5), h: 1, bg: C.soot });
      if (z === 'L') d += tape(x, by - h + R(h * 0.2), w, scent.batch);
      x += w + gap;
    });
    return d;
  };
  const talker = (bx, by, scent) => {
    const w = a4 ? 200 : 164, x = bx + (pitch - w) / 2, y = by + 14;
    return rect(P, { x: R(x), y, w, h: 84, bg: C.waxRaised, bd: 'hair' })
      + tx(P, 'D3', { x: R(x + 14), base: y + 40, c: 'ink', h: scent.name })
      + tx(P, 'VAL', { x: R(x + 14), base: y + 68, c: 'quiet', h: `${sh.hours.S}, ${sh.hours.M} and ${sh.hours.L} h` });
  };
  const boards = a4 ? [420, 700] : [420];
  boards.forEach((by, r) => {
    s += rect(P, { x: 40, y: by, w: a4 ? 714 : 1200, h: 8, bg: C.smoke });
    for (let k = 0; k <= perShelf; k++) s += rect(P, { x: 40 + k * pitch - 2, y: by - 132, w: 4, h: 132, bg: C.seam });
    range.slice(r * perShelf, (r + 1) * perShelf).forEach((sc2, i) => { s += bay(40 + i * pitch, by, sc2) + talker(40 + i * pitch, by + 8, sc2); });
  });
  // the scale bar: 0 to 12 cm at the drawing's own scale, a tick each centimetre and a taller tick at each size's height
  const by0 = a4 ? 896 : 596, bl = 120 * sc, sx = 40;
  s += tx(P, 'SMALL', { x: sx, base: by0 - 42, c: 'ink', h: sh.scale });
  s += rect(P, { x: sx, y: by0, w: R(bl) + 1, h: 2, bg: C.soot });
  for (let c = 0; c <= 12; c++) s += rect(P, { x: R(sx + c * 10 * sc), y: by0 - 6, w: 1, h: 6, bg: C.soot });
  SZ.forEach(([z, hmm]) => {
    const tx0 = R(sx + hmm * sc);
    s += rect(P, { x: tx0, y: by0 - 12, w: 1, h: 12, bg: C.soot }) + tx(P, 'VAL', { x: tx0 - 4, base: by0 - 16, c: 'quiet', h: z });
  });
  s += tx(P, 'VAL', { x: sx, base: by0 + 26, c: 'ink', h: '0' }) + tx(P, 'VAL', { x: R(sx + bl) - 8, base: by0 + 26, c: 'ink', h: '12' });
  s += tx(P, 'VAL', { x: sx + R(bl) + 40, base: by0 + 6, c: 'quiet', h: `S ${SZ[0][1] / 10}   M ${SZ[1][1] / 10}   L ${SZ[2][1] / 10} cm` });
  // the three stockist rules, numbered
  const rx = a4 ? 40 : 664, ry = a4 ? 960 : 556, rw = a4 ? 714 : 576;
  s += hr(P, rx, ry, rw) + tx(P, 'SMALL', { x: rx, base: ry + 28, c: 'quiet', h: sh.rulesHead });
  sh.rules.forEach((r, i) => { s += tx(P, 'VAL', { x: rx, base: ry + 66 + i * 34, c: 'quiet', h: String(i + 1) }) + tx(P, 'TEXT', { x: rx + 32, base: ry + 66 + i * 34, c: 'ink', h: r }); });
  return s;
});

// ---------------------------------------------------------------- packaging. Layout: the box net, flat
// Glue tab, side, front, side, back in a row; the lid above the front and the base below it. The label on the front, the pour in three steps
// down the right side, the batch on the base. 1.8 px per mm on both sizes.
export const packaging = page('bottle', (P, L) => {
  const a4 = L.a4, B = P.theme.brand, bx = B.box, s0 = 1.8, X0 = 40, Y0 = a4 ? 84 : 76;
  const gl = 12, sd = 90, fr = 100, bk = 100, lid = 90, bh = 115, bs = 90;
  const m = (v) => v * s0, xs = [0, gl, gl + sd, gl + sd + fr, gl + 2 * sd + fr, gl + 2 * sd + fr + bk].map((v) => X0 + R(m(v)));
  const yb0 = Y0 + R(m(lid)), yb1 = yb0 + R(m(bh)), yEnd = yb1 + R(m(bs)), fill = C.bottleRaised, fold = C.bottleHair;
  const [xg, xsl, xf, xsr, xb, xe] = xs;
  // the net: every panel filled and folded in a dashed line, the cut line round the outside in Glass
  const P0 = (x, y) => `${x - X0},${y - Y0}`, panels = [[xsl, yb0, xf, yb1], [xf, yb0, xsr, yb1], [xsr, yb0, xb, yb1], [xb, yb0, xe, yb1], [xf, Y0, xsr, yb0], [xf, yb1, xsr, yEnd]];
  let d = panels.map(([a, b, c, e]) => `<rect x="${a - X0}" y="${b - Y0}" width="${c - a}" height="${e - b}" fill="${fill}" stroke="${fold}" stroke-width="1.5" stroke-dasharray="6 5"/>`).join('');
  const gk = R(m(10));
  d += `<polygon points="${P0(xsl, yb0)} ${P0(xg, yb0 + gk)} ${P0(xg, yb1 - gk)} ${P0(xsl, yb1)}" fill="${fill}" stroke="${fold}" stroke-width="1.5" stroke-dasharray="6 5"/>`;
  const out = [[xsl, yb0], [xf, yb0], [xf, Y0], [xsr, Y0], [xsr, yb0], [xe, yb0], [xe, yb1], [xsr, yb1], [xsr, yEnd], [xf, yEnd], [xf, yb1], [xsl, yb1], [xg, yb1 - gk], [xg, yb0 + gk]];
  d += `<polygon points="${out.map(([x, y]) => P0(x, y)).join(' ')}" fill="none" stroke="${C.glass}" stroke-width="2"/>`;
  let s = svgAt(P, X0, Y0, xe - X0, yEnd - Y0, d);
  // front: the real label, 90 x 30 mm, one third up
  const lw = R(m(90)), lh = R(lw / 3), lx = xf + R((xsr - xf - lw) / 2), ly = yb0 + R((yb1 - yb0) * 0.62) - R(lh / 2);
  s += label(P, lx, ly, lw, { no: 'No. 4', scent: 'Smoke', vals: valsOf('M', 1127, '27.11.26'), k: lw / 588 });
  // panel names in Value, top left of each panel
  const name = (x, y, t) => tx(P, 'VAL', { x: x + 12, base: y + 24, c: 'quiet', h: t });
  s += name(xsl, yb0, 'SIDE') + name(xf, yb0, 'FRONT') + name(xsr, yb0, 'SIDE') + name(xb, yb0, 'BACK') + name(xf, Y0, 'LID') + name(xf, yb1, 'BASE');
  // left side: the wordmark up the panel; back: the counter line
  const wm = upText(P, 'cullet', 44, C.wax);
  s += rect(P, { x: R(xsl + (xf - xsl) / 2 - wm.size + wm.asc / 2 + 10), y: yb1 - 28 - wm.run, w: wm.size + 2, h: wm.run, html: wm.svg });
  s += lines(P, 'SMALL', B.supports[1].t, xe - xb - 36, { x: xb + 18, base: yb0 + 64, c: 'ink' }).html;
  // right side: the pour in three steps, top to bottom
  const cell = R((yb1 - yb0 - 24) / 3);
  for (let i = 0; i < 3; i++) {
    const cyy = yb0 + 32 + i * cell, tw = 40, th = 48;
    s += pourStep(P, xsr + 18, cyy, tw, th, i) + tx(P, 'SMALL', { x: xsr + 18 + tw + 14, base: cyy + 30, c: 'ink', h: B.pour.steps[i][0] });
  }
  // base: the batch in the display face and Glass, the values under it
  const num = wordSvg(P.theme, String(B.pourCode), 56, C.glass, { f: 'd', wt: 400 });
  s += rect(P, { x: R(xf + (xsr - xf - num.w) / 2), y: yb1 + 40, w: R(num.w), h: 56, html: num.svg });
  s += tx(P, 'VAL', { x: xf + 18, base: yb1 + 128, c: 'ink', h: 'BATCH 1127' }) + tx(P, 'VAL', { x: xf + 18, base: yb1 + 148, c: 'quiet', h: 'POURED 27.11.26' });
  // the spec, in the right column (16:9) or under the net (A4)
  const rx = a4 ? 40 : 800, rw = a4 ? 714 : 440, ry = a4 ? 700 : 110;
  s += tx(P, 'D3', { x: rx, base: ry, c: 'ink', h: bx.head }) + tx(P, 'VAL', { x: rx, base: ry + 30, c: 'quiet', h: `${bx.size}, flat, drawn at ${s0} px per mm` });
  const py = ry + (a4 ? 56 : 78), pp = a4 ? 78 : 108;
  bx.rows.forEach(([k, v], i) => {
    const y = py + i * pp;
    s += hr(P, rx, y, rw, 'hair') + tx(P, 'SMALL', { x: rx, base: y + 28, c: 'quiet', h: k });
    s += lines(P, 'TEXT', v, rw, { x: rx, base: y + 56, c: 'ink' }).html;
  });
  return s;
});
