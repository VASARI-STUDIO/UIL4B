// Dispatch photographs and mockups. The six Earthed shots (E-P1 to E-P3, E-M1 to E-M3, brief 4) are not shot yet, so every picture box draws a
// framed slot: a ruled card with the shot's code and name, its box size and a line on what goes in it. When a master arrives, add its file to FILES
// and call photo() in place of slot(); nothing else on the page changes. Each used image is written once into the document CSS as a base64 data URI
// (class im-<key>), so guidelines.html stays one self-contained file and an image used on two pages is not stored twice.
import { readFileSync } from 'node:fs';
import { rect, t, hr, esc } from '../../08_v2_book/lib/blocks.js';
import { C, D, QUIET } from './tokens.js';

const FILES = {};   // key -> file in ./images, filled in as the masters arrive (E-P1_switchboard.webp, E-P2_van_street.webp, ...)
const USED = new Set();
export const resetImages = () => USED.clear();
export const imgCss = () => [...USED].map((k) => {
  const b64 = readFileSync(new URL(`./images/${FILES[k]}`, import.meta.url)).toString('base64');
  return `.im-${k}{background-image:url(data:image/webp;base64,${b64});background-size:cover;background-repeat:no-repeat;outline:1px solid rgba(0,0,0,.1);outline-offset:-1px}`;
}).join('\n');

// A photograph in a box. pos is the CSS background-position (the crop); the box is cover-fitted. Only for keys that have a file in FILES.
export function photo(P, key, x, y, w, h, pos = '50% 50%') {
  if (!FILES[key]) return slot(P, key, x, y, w, h);
  USED.add(key);
  return rect(P, { x, y, w, h, cls: `im-${key}`, st: `background-position:${pos};` });
}

// A framed slot for a shot that is not made yet. Copy comes from theme.brand.rs.shots[key] = [code, kind, name, note]. Flat, square, one hairline frame,
// four corner ticks (crop marks), the code in the top left like a form field, the name in display caps, the box size in mono. Text is Plex Mono 12 and
// display and body at 16 (15 on A4), sizes every page it sits on already uses.
export function slot(P, key, x, y, w, h) {
  const sh = P.theme.brand.rs.shots[key], [code, kind, name, note] = sh, ink = C.asphalt, T = 14;
  let s = rect(P, { x, y, w, h, bg: '#D9D6CE', bd: ink });
  // crop marks inside the frame, bottom corners only (the top left carries the code, the top right is left clear)
  [[x + 8, y + h - 8], [x + w - 8 - T, y + h - 8]].forEach(([cx, cy], i) => {
    s += rect(P, { x: cx, y: cy, w: T, h: 1, bg: ink }) + rect(P, { x: i ? cx + T - 1 : cx, y: cy - T + 1, w: 1, h: T, bg: ink });
  });
  s += t(P, { f: 'm', x: x + 8, y: y + 6, size: 12, c: QUIET, html: `${esc(code)}&nbsp;&nbsp;${esc(kind)}` });
  const z = P.g.a4 ? 15 : 16, line = 24, inner = w - 48;
  s += rect(P, { x: x + 24, y: y + Math.round(h / 2) - 52, w: inner, h: 104, st: 'display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:8px;', html: `<div style="width:100%;font-family:${P.theme.fonts.display};font-weight:800;font-size:${z}px;line-height:${line}px;letter-spacing:0;color:${ink}">${esc(name)}</div><div style="width:100%;font-family:${P.theme.fonts.body};font-size:${z}px;line-height:24px;color:${ink}">${esc(note)}</div>` });
  s += hr(P, x + 24, y + h - 36, w - 48, ink) + t(P, { f: 'm', x: x + 24, y: y + h - 28, size: 12, c: QUIET, h: `${Math.round(w)} X ${Math.round(h)} PX  ILLUSTRATIVE` });
  return s;
}

// A frame for a placement shot (imagery page). With a master on disk it is the photograph; until then it is a drawing of the fixture in a slot frame:
// the shot code and kind top left, the box size and a line saying the drawing stands in for the photo at the foot. Copy: theme.brand.rs.shots[key], rs.imagery.foot.
export function fixtureFrame(P, key, x, y, w, h, svg) {
  if (FILES[key]) return photo(P, key, x, y, w, h);
  const [code, kind] = P.theme.brand.rs.shots[key];
  return rect(P, { x, y, w, h, bg: '#D9D6CE', bd: C.asphalt }) + rect(P, { x, y, w, h, html: svg })
    + t(P, { f: 'm', x: x + 8, y: y + 6, size: 12, c: QUIET, html: `${esc(code)}&nbsp;&nbsp;${esc(kind)}` })
    + t(P, { f: 'm', x: x + 8, y: y + h - 24, size: 12, c: QUIET, h: `${Math.round(w)} X ${Math.round(h)} PX  ${P.theme.brand.rs.imagery.foot}` });
}
