// Dispatch site fixtures, drawn as clean line art for the imagery page: a meter box lid, a switchboard door and a power point at skirting height.
// Each carries the device (the job line) on an Asphalt label. Until a photograph arrives the drawing sits in the image frame (images.js fixtureFrame).
// Colours are the theme's: Asphalt for line, Hazard for the job line on its Asphalt label, Signal for the one sign-off stop. Squares only, never round.
import { C, D } from './tokens.js';

const ln = 'fill="none" stroke="' + C.asphalt + '" stroke-width="2"';
const box = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${fill ? `fill="${fill}" stroke="${C.asphalt}" stroke-width="2"` : ln}/>`;
const solid = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const txt = (P, x, y, anchor, s, fill = D.ink) => `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${P.theme.fonts.mono}" font-size="12" fill="${fill}">${s}</text>`;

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
