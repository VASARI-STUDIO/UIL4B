// Dispatch site fixtures, drawn as clean line art for the imagery page: a meter box lid, a switchboard door and a power point at skirting height.
// Each carries the device (the job line) on an Asphalt label. Until a photograph arrives the drawing sits in the image frame (images.js fixtureFrame).
// Colours are the theme's: Asphalt for line, Hazard for the job line on its Asphalt label, Signal for the one sign-off stop. Squares only, never round.
import { C, D } from './tokens.js';
import { esc } from '../../08_v2_book/lib/blocks.js';

const ln = 'fill="none" stroke="' + C.asphalt + '" stroke-width="2"';
const box = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${fill ? `fill="${fill}" stroke="${C.asphalt}" stroke-width="2"` : ln}/>`;
const solid = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const txt = (P, x, y, anchor, s, fill = D.ink) => `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${P.theme.fonts.mono}" font-size="12" fill="${fill}">${s}</text>`;

// The E mark (same paths as tokens.js mark) at x, y, h tall, drawn inside a drawing.
const eMark = (x, y, h, fg) => `<svg x="${x}" y="${y}" width="${h}" height="${h}" viewBox="0 -5 60 60"><path d="M0 0 H60 V10 H10 V20 H50 V30 H10 V50 H0 Z M5 40 H40 V50 H5 Z" fill="${fg}"/></svg>`;

// The device on its label: a 2 px Hazard line with square stops and a time at each. The sign-off stop (sig) is the one Signal square on the page.
function plate(P, x, y, w, h, vertical, times, sig) {
  const n = times.length;
  let s = solid(x, y, w, h, C.asphalt);
  if (!vertical) {
    const ly = y + 22, x0 = x + 26, pitch = (w - 52) / (n - 1);
    s += solid(x + 12, ly - 1, w - 24, 2, C.line);
    times.forEach((tm, i) => { const cx = x0 + i * pitch, big = i === sig, z = big ? 14 : 8; s += solid(cx - z / 2, ly - z / 2, z, z, big ? C.signal : C.line) + txt(P, cx, y + h - 14, 'middle', tm); });
  } else {
    const lx = x + 24, y0 = y + 32, pitch = (h - 64) / (n - 1);
    s += solid(lx - 1, y + 12, 2, h - 24, C.line);
    times.forEach((tm, i) => { const cy = y0 + i * pitch, big = i === sig, z = big ? 14 : 8; s += solid(lx - z / 2, cy - z / 2, z, z, big ? C.signal : C.line) + txt(P, lx + 24, cy + 4, 'start', tm); });
  }
  return s;
}

// kind: 'meter', 'board' or 'point'. The drawing sits in a w by h frame: 40 px clear above (the shot code), 40 below (the size line).
export function fixture(P, kind, w, h, o) {
  const ground = C.kerb, cx = w / 2, R = h - 80, top = 40, floor = top + R;
  let s = '';
  if (kind === 'meter') {
    const bw = 208, bh = R - 8, x0 = cx - bw / 2, y0 = top + 4;
    s += box(x0, y0, bw, bh) + box(x0 + 12, y0 + 12, bw - 24, bh - 24);
    [0.2, 0.5, 0.8].forEach((f) => { s += box(x0 - 6, Math.round(y0 + bh * f - 10), 6, 20, ground); });
    [[x0 + 20, y0 + 20], [x0 + bw - 26, y0 + 20], [x0 + 20, y0 + bh - 26], [x0 + bw - 26, y0 + bh - 26]].forEach(([sx, sy]) => { s += box(sx, sy, 6, 6); });
    const wy = y0 + 36, wh = Math.round(R * 0.19);
    s += box(x0 + 36, wy, bw - 72, wh) + box(x0 + 44, wy + 8, bw - 88, wh - 16);
    s += box(x0 + bw - 4, Math.round(y0 + bh / 2 - 16), 8, 32, ground);
    s += plate(P, cx - 72, y0 + bh - 92, 144, 56, false, o.times, o.sig);
  } else if (kind === 'board') {
    const bw = 232, bh = R - 8, x0 = cx - bw / 2, y0 = top + 4;
    s += box(x0, y0, bw, bh) + box(x0 + 12, y0 + 12, bw - 24, bh - 24);
    [0.2, 0.5, 0.8].forEach((f) => { s += box(x0 - 6, Math.round(y0 + bh * f - 11), 6, 22, ground); });
    for (let i = 0; i < 4; i++) s += solid(x0 + bw - 76, y0 + 32 + i * 12, 40, 2, C.asphalt);
    s += box(x0 + bw - 36, Math.round(y0 + bh * 0.58), 12, 44, ground);
    s += plate(P, x0 + 32, y0 + 28, 104, bh - 56, true, o.times, o.sig);
  } else if (kind === 'van') {
    // the rear of the van: two doors, a double seam, handles, the mark on the left door, the job line on the right, a bumper and tail lights
    const bw = Math.min(w - 160, R - 40), bh = R - 64, x0 = Math.round(cx - bw / 2), y0 = top + 4, dw = bw / 2, u = 16;
    s += box(x0, y0, bw, bh) + box(x0 + 12, y0 + 12, dw - 18, 84) + box(x0 + dw + 6, y0 + 12, dw - 18, 84);
    s += solid(x0 + dw - 3, y0, 1, bh, C.asphalt) + solid(x0 + dw + 2, y0, 1, bh, C.asphalt);
    s += box(x0 + dw - 24, Math.round(y0 + bh / 2 - 16), 12, 32, ground) + box(x0 + dw + 12, Math.round(y0 + bh / 2 - 16), 12, 32, ground);
    const mx = x0 + Math.round((dw - 6 * u) / 2), my = Math.round(y0 + bh * 0.4);
    s += solid(mx, my, u, 5 * u, C.asphalt) + [[0, 6], [2, 5], [4, 4]].map(([r, n]) => solid(mx, my + r * u, n * u, u, C.asphalt)).join('');
    s += plate(P, x0 + dw + 44, Math.round(y0 + bh * 0.4), dw - 68, 64, false, o.times, o.sig);
    s += box(x0 - 14, y0 + bh + 6, bw + 28, 18, ground) + box(x0 + 10, y0 + bh - 30, 18, 12, ground) + box(x0 + bw - 28, y0 + bh - 30, 18, 12, ground);
    s += solid(24, y0 + bh + 40, w - 48, 2, C.asphalt);
  } else if (kind === 'open') {
    // an open switchboard: the door swung back on its hinges, three rails of breakers, a trunking on top, the neutral bar and the job label at the foot,
    // and a tester below with two leads clipped to the last breakers of the bottom rail
    const dw = 92, bw = Math.min(w - dw - 80, 340), bh = R - 84, ex = Math.round((w - dw - bw) / 2 + dw), ey = top + 4, bk = 54, n = Math.floor((bw - 48) / 28);
    s += `<path d="M${ex} ${ey} L${ex - dw} ${ey + 22} V${ey + bh - 22} L${ex} ${ey + bh}" ${ln}/>` + `<path d="M${ex - 10} ${ey + 12} L${ex - dw + 12} ${ey + 30} V${ey + bh - 30} L${ex - 10} ${ey + bh - 12} Z" ${ln}/>`;
    [0.25, 0.75].forEach((f) => { s += box(ex - 4, Math.round(ey + bh * f - 9), 8, 18, ground); });
    s += box(ex - dw - 4, Math.round(ey + bh / 2 - 14), 8, 28, ground);
    s += box(ex, ey, bw, bh) + box(ex + 10, ey + 10, bw - 20, bh - 20) + box(ex + 18, ey + 16, bw - 36, 10, ground);
    const pitch = Math.floor((bh - 44 - 90 - bk) / 2), bx0 = ex + Math.round((bw - n * 28 + 4) / 2);
    for (let r = 0; r < 3; r++) {
      const ry = ey + 44 + r * pitch;
      s += solid(ex + 20, ry + 26, bw - 40, 2, C.asphalt);
      for (let i = 0; i < n; i++) {
        const bx = bx0 + i * 28, main = r === 0 && i === 0;
        s += box(bx, ry, 24, bk, ground) + solid(bx + 8, ry + (main ? 8 : 10), 8, main ? 22 : 14, C.asphalt) + solid(bx + 4, ry + bk - 10, 16, 2, C.asphalt);
        if (r === 0) s += solid(bx + 11, ey + 26, 2, ry - ey - 26, C.asphalt);
      }
    }
    const by2 = ey + 44 + 2 * pitch + bk + 26;
    const wide = bw >= 300;
    if (wide) {
      s += box(ex + 180, by2 + 16, 76, 8, ground);
      for (let i = 0; i < 6; i++) s += solid(ex + 184 + i * 12, by2 + 12, 4, 4, C.asphalt);
    }
    // the plate is drawn after the leads, so on a narrow cabinet the leads pass behind it
    const plateSvg = plate(P, ex + 22, by2 - 6, wide ? 150 : bw - 44, 56, false, o.times, o.sig);
    const tw = 112, tx = ex + bw - 22 - tw - 8, ty = ey + bh + 16, l1 = bx0 + (n - 3) * 28 + 12, l2 = bx0 + (n - 2) * 28 + 12, lb = ey + 44 + 2 * pitch + bk;
    s += `<path d="M${l1} ${lb} V${ty - 12} H${tx + 28} V${ty} M${l2} ${lb} V${ty - 24} H${tx + 84} V${ty}" ${ln}/>` + solid(l1 - 3, lb - 3, 6, 6, C.asphalt) + solid(l2 - 3, lb - 3, 6, 6, C.asphalt);
    s += plateSvg;
    s += box(tx, ty, tw, 48, ground) + box(tx + 10, ty + 8, 52, 20, '#FAFAF7') + txt(P, tx + 36, ty + 23, 'middle', '0.41', C.asphalt) + box(tx + 72, ty + 10, 12, 12) + box(tx + 90, ty + 10, 12, 12) + solid(tx + 10, ty + 36, tw - 20, 2, C.asphalt);
  } else if (kind === 'phone') {
    // the 390 wide job page on a phone: the bar, the headline, a few lines, the Signal button, the job line and three readings. Square corners.
    const ph = R - 24, pw = Math.round(ph * 0.5), x0 = Math.round(cx - pw / 2), y0 = top + 4, sx = x0 + 10, sy = y0 + 22, sw = pw - 20, sh = ph - 44, ix = sx + 12, iw = sw - 24;
    s += box(x0, y0, pw, ph) + box(sx, sy, sw, sh, '#FAFAF7') + solid(cx - 16, y0 + 9, 32, 3, C.asphalt) + solid(cx - 24, y0 + ph - 13, 48, 3, C.asphalt);
    s += solid(sx, sy, sw, 36, C.asphalt) + eMark(sx + 10, sy + 8, 20, C.kerb) + txt(P, sx + sw - 10, sy + 22, 'end', 'ETD1203-047');
    const dt = (y, str) => `<text x="${ix}" y="${y}" font-family="${P.theme.fonts.display}" font-weight="800" font-size="${P.g.a4 ? 15 : 16}" fill="${C.asphalt}">${str}</text>`;
    s += dt(sy + 66, 'ON SITE') + dt(sy + 88, 'AT 7:30');
    [1, 0.82, 0.6].forEach((f, i) => { s += solid(ix, sy + 108 + i * 14, Math.round(iw * f), 6, '#BDBAB1'); });
    const by = sy + 160;
    s += solid(ix, by, iw, 40, C.signal) + `<text x="${ix + iw / 2}" y="${by + 25}" text-anchor="middle" font-family="${P.theme.fonts.display}" font-weight="800" font-size="12" fill="${C.asphalt}">SIGN OFF</text>`;
    s += plate(P, ix, by + 56, iw, 56, false, o.times, o.sig);
    [['LIGHTS', 'PASS'], ['POWER', 'PASS'], ['OVEN', 'PASS']].forEach(([a, b], i) => {
      const yy = by + 136 + i * 28;
      s += solid(ix, yy, iw, 1, '#BDBAB1') + txt(P, ix, yy + 19, 'start', a, C.asphalt) + txt(P, ix + iw, yy + 19, 'end', b, C.asphalt);
    });
    s += solid(24, y0 + ph + 8, w - 48, 2, C.asphalt);
  } else if (kind === 'clip') {
    // the customer copy of the job card on a clipboard, the office copy offset behind it. One colour (Asphalt) and the job number in a Signal block.
    const bw = w - 72, bh = R - 8, bx = Math.round((w - bw) / 2), by = top + 4, fx = bx + 16, fy = by + 36, fw = bw - 48, fh = bh - 68, k = fh / 404, Y = (v) => Math.round(fy + v * k), ix = fx + 12, iw = fw - 24;
    s += box(bx, by, bw, bh, ground) + box(cx - 36, by - 10, 72, 26, C.asphalt) + solid(cx - 20, by - 3, 40, 6, C.kerb);
    s += box(fx + 20, fy + 20, fw, fh, '#FAFAF7') + txt(P, fx + 28, fy + fh + 15, 'start', 'OFFICE COPY', C.asphalt);
    s += box(fx, fy, fw, fh, '#FAFAF7');
    s += eMark(ix, fy + 12, 20, C.asphalt) + txt(P, ix + 28, fy + 27, 'start', 'JOB CARD', C.asphalt) + solid(fx + fw - 12 - 92, fy + 10, 92, 24, C.signal) + txt(P, fx + fw - 12 - 46, fy + 26, 'middle', 'ETD1203-047', C.asphalt);
    s += solid(ix, fy + 44, iw, 1, C.asphalt);
    [['JOB', '112 GLADSTONE AVENUE'], ['BOARD', 'METER BOX, FRONT WALL'], ['ELECTRICIAN', 'JOSH, VAN 2']].forEach(([a, b], i) => {
      const yy = Y(56 + i * 40);
      s += txt(P, ix, yy + 12, 'start', a, '#5C5A54') + txt(P, ix, yy + 28, 'start', b, C.asphalt);
    });
    const ty = Y(186);
    s += txt(P, ix, ty + 12, 'start', 'CIRCUIT', '#5C5A54') + txt(P, ix + Math.round(iw * 0.52), ty + 12, 'start', 'OHMS', '#5C5A54') + txt(P, ix + iw, ty + 12, 'end', 'RESULT', '#5C5A54');
    [['LIGHTS', '0.31'], ['POWER', '0.28'], ['OVEN', '0.44'], ['HOB', '0.52']].forEach(([a, b], i) => {
      const yy = ty + 20 + i * 22;
      s += solid(ix, yy, iw, 1, '#BDBAB1') + txt(P, ix, yy + 16, 'start', a, C.asphalt) + txt(P, ix + Math.round(iw * 0.52), yy + 16, 'start', b, C.asphalt) + txt(P, ix + iw, yy + 16, 'end', 'PASS', C.asphalt);
    });
    const ly = Y(318), x0l = ix + 20, x1l = ix + iw - 20, tms = o.times;
    s += solid(x0l, ly - 1, x1l - x0l, 2, C.asphalt);
    tms.forEach((tm, i) => { const px = x0l + ((x1l - x0l) * i) / (tms.length - 1), big = i === o.sig, z = big ? 14 : 8; s += solid(px - z / 2, ly - z / 2, z, z, C.asphalt) + txt(P, px, ly + 24, 'middle', tm, C.asphalt); });
    const gy = fy + fh - 28;
    s += solid(ix, gy, iw, 1, C.asphalt) + `<path d="M${ix + 8} ${gy - 4} L${ix + 20} ${gy - 18} L${ix + 28} ${gy - 6} L${ix + 40} ${gy - 20} L${ix + 52} ${gy - 4} L${ix + 74} ${gy - 12}" ${ln}/>` + txt(P, ix, gy + 15, 'start', 'SIGNED', '#5C5A54');
  } else {
    const sk = 44, gx = 96, gy = floor - sk - 20 - 72;
    s += solid(24, floor - 1, w - 48, 2, C.asphalt) + box(24, floor - sk, w - 48, sk - 1) + solid(24, floor - sk + 6, w - 48, 1, C.asphalt);
    s += box(gx, gy, 100, 72, ground);
    [gx + 26, gx + 74].forEach((sx) => { const sy = gy + 36; s += box(sx - 14, sy - 20, 28, 40) + solid(sx - 3, sy + 2, 6, 12, C.asphalt) + `<path d="M${sx - 11} ${sy - 10} L${sx - 5} ${sy - 1} M${sx + 11} ${sy - 10} L${sx + 5} ${sy - 1}" ${ln}/>`; });
    s += plate(P, gx + 120, gy + 16, 140, 56, false, o.times, o.sig);
    const dy1 = gy + 36;
    s += `<path d="M52 ${dy1} H64 M52 ${floor - 2} H64 M58 ${dy1} V${floor - 2}" ${ln}/>` + txt(P, 24, dy1 + 4, 'start', o.dim, C.asphalt);
  }
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${s}</svg>`;
}

// ---------------------------------------------------------------- the van elevations (restructure stage 2): left side, right side, rear doors
// Drawn in mm and scaled by s (px per mm), so all three share one scale. Front of the van to the left in the side views. The vinyl is Asphalt (lockup and
// type), Hazard (the job line, on an Asphalt band above the sill) and one Signal stop; the van body is Docket white. Squares only: the wheels are blocks.
export const VAN = { L: 5340, H: 1990, body: 1700, x: 105, lock: 235, cap: 75, door: [2300, 3800], band: [1545, 1655], handle: [3560, 860] };
const dimLine = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} L${x2} ${y2}" fill="none" stroke="${C.asphalt}" stroke-width="1"/>`;
const tick = (x, y, v) => (v ? dimLine(x, y - 4, x, y + 4) : dimLine(x - 4, y, x + 4, y));
// o: { name, rows (the four rear lines), phone, licence, stops (times), sig, labels: { seam, handle, sill, x }, fs (livery type size) }
export function vanView(P, kind, s, o) {
  const m = (v) => +(v * s).toFixed(2), T = 28, mono = P.theme.fonts.mono, disp = P.theme.fonts.display;
  const lh = VAN.lock, fsW = Math.round(0.62 * lh * s);
  const lockup = (x, y) => eMark(x, y, m(lh), C.asphalt) + `<text x="${x + m(lh * 1.28)}" y="${y + m(lh) / 2 + 0.35 * fsW}" font-family="${disp}" font-weight="800" font-size="${fsW}" fill="${C.asphalt}">${esc(o.name.toUpperCase())}</text>`;
  const stops = (x0, x1, y, sig) => {
    let r = solid(x0, y - m(55), x1 - x0, m(110), C.asphalt) + solid(x0 + m(60), y - 1, x1 - x0 - m(120), 2, C.line);
    o.stops.forEach((_, i) => { const z = i === sig ? 12 : 7, cx = x0 + m(120) + ((x1 - x0 - m(240)) * i) / (o.stops.length - 1); r += solid(cx - z / 2, y - z / 2, z, z, i === sig ? C.signal : C.line); });
    return r;
  };
  let s1 = '', w, h;
  if (kind === 'rear') {
    const W = 1990; w = m(W) + 8; h = m(VAN.H) + T + 4;
    const Y = (v) => T + m(v);
    s1 += solid(m(140), Y(1700), m(300), m(290), C.asphalt) + solid(m(1550), Y(1700), m(300), m(290), C.asphalt);
    s1 += box(0, Y(0), m(W), m(1700), '#FAFAF7') + box(m(60), Y(60), m(925), m(1580)) + box(m(1005), Y(60), m(925), m(1580));
    s1 += box(m(-30), Y(1700), m(W + 60), m(180), C.kerb);
    s1 += box(m(840), Y(1250), m(115), m(45), C.kerb) + box(m(1035), Y(1250), m(115), m(45), C.kerb);
    s1 += stops(m(60), m(1930), Y(1585), o.sig);
    s1 += eMark(m(200), Y(240), m(640), C.asphalt);
    const fs = o.fs, ex = m(1005 + VAN.x);
    o.rows.forEach((r, i) => { s1 += `<text x="${ex}" y="${Y(190) + fs + i * (fs + 4)}" font-family="${disp}" font-weight="800" font-size="${fs}" fill="${C.asphalt}">${esc(r.toUpperCase())}</text>`; });
    const by = Y(190) + o.rows.length * (fs + 4) + 10;
    s1 += txt(P, ex, by + 8, 'start', o.phone, C.asphalt) + txt(P, ex, by + 26, 'start', o.licence, C.asphalt);
    // seam, handle and sill: bracket x from the seam to the type, labels outside the drawing's edge
    s1 += dimLine(m(1005), Y(1050), m(1005 + VAN.x), Y(1050)) + tick(m(1005), Y(1050), true) + tick(m(1005 + VAN.x), Y(1050), true);
    s1 += dimLine(m(995), Y(0) - 6, m(995), Y(60)) + txt(P, m(995) + 6, Y(0) - 10, 'start', o.labels.seam, C.asphalt);
    s1 += (o.labels.handle ? txt(P, m(1035), Y(1250) + 28, 'start', o.labels.handle, C.asphalt) : '') + txt(P, m(40), Y(1700) + 15, 'start', o.labels.sill, C.asphalt);
    if (o.labels.x) s1 += txt(P, m(1005 + VAN.x / 2), Y(1050) + 18, 'middle', o.labels.x, C.asphalt);
    return { svg: `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${s1}</svg>`, w, h };
  }
  w = m(VAN.L) + 8; h = m(VAN.H) + T + 4;
  const Y = (v) => T + m(v), left = kind === 'left', [d0, d1] = VAN.door;
  const poly = [[0, 1700], [0, 1040], [140, 940], [900, 920], [1500, 160], [1640, 0], [5340, 0], [5340, 1700]].map(([a, b]) => `${m(a)},${Y(b)}`).join(' ');
  s1 += `<polygon points="${poly}" fill="#FAFAF7" stroke="${C.asphalt}" stroke-width="2"/>`;
  [900, 4250].forEach((cx) => { s1 += box(m(cx - 400), Y(1330), m(800), m(370), C.kerb) + solid(m(cx - 300), Y(1390), m(600), m(600), C.asphalt) + solid(m(cx - 100), Y(1590), m(200), m(200), '#FAFAF7'); });
  s1 += box(m(1180), Y(160), m(900), m(1540)) + `<polygon points="${[[1230, 820], [1560, 230], [2000, 230], [2000, 820]].map(([a, b]) => `${m(a)},${Y(b)}`).join(' ')}" ${ln}/>` + box(m(1890), Y(900), m(150), m(45), C.kerb);
  s1 += left ? box(m(d0), Y(130), m(d1 - d0), m(1570)) + box(m(VAN.handle[0]), Y(VAN.handle[1]), m(140), m(45), C.kerb) : dimLine(m(d0), Y(130), m(d0), Y(1700)) + dimLine(m(d1), Y(130), m(d1), Y(1700));
  s1 += stops(m(d0), m(d1), Y((VAN.band[0] + VAN.band[1]) / 2), o.sig);
  const lx = d0 + VAN.x, ly = left ? VAN.handle[1] - VAN.x - lh : 560;
  s1 += lockup(m(lx), Y(ly));
  s1 += dimLine(m(d0), Y(ly + lh / 2), m(lx), Y(ly + lh / 2)) + tick(m(d0), Y(ly + lh / 2), true) + tick(m(lx), Y(ly + lh / 2), true) + txt(P, m(d0) - 16, Y(ly + lh / 2) + 4, 'middle', o.labels.x, C.asphalt);
  s1 += dimLine(m(d0), Y(0) - 6, m(d0), Y(130)) + txt(P, m(d0) + 6, Y(0) - 10, 'start', o.labels.seam, C.asphalt) + txt(P, m(d0) + 6, Y(1700) + 22, 'start', o.labels.sill, C.asphalt);
  if (left) s1 += txt(P, m(d1) - 6, Y(VAN.handle[1]) + 28, 'end', o.labels.handle, C.asphalt);
  return { svg: `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${s1}</svg>`, w, h };
}
