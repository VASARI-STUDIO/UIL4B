// Dispatch tokens and small shared drawing helpers (kept out of index.js so index.js and pages.js can both import them without a cycle).
import { rect, tones } from '../../08_v2_book/lib/blocks.js';

export const C = { signal: '#FF5A1F', asphalt: '#1A1A1A', bitumen: '#34332F', kerb: '#E6E4DE', docket: '#FAFAF7', line: '#F2C230' };
export const QUIET = '#5C5A54';                              // quiet ink on Docket and Kerb
export const D = tones(C.asphalt, C.asphalt, C.docket);          // ink tones on an Asphalt field (panels, dividers)
export const pad2 = (n) => String(n).padStart(2, '0');
export const hhmm = (min) => `${pad2(Math.floor(min / 60) % 24)}:${pad2(min % 60)}`;
export const folioTime = (folio) => hhmm(578 + 6 * folio);       // folio 14 is 11:02, 6 minutes apart (SPEC 3.2 divider)

// Advance widths of Archivo 125 800, ASCII 32 to 126, per 1000 em. Lets a page decide whether a line fits before it draws it.
export const ADV = [304,358,522,757,710,1132,1001,278,371,371,431,736,349,416,349,308,786,703,783,789,781,789,791,726,803,791,344,349,736,736,736,715,1253,933,914,942,933,863,799,1012,989,373,734,951,754,1148,988,1013,861,1013,932,867,848,968,904,1213,940,918,857,360,308,360,736,655,319,776,765,771,765,780,482,766,755,315,313,733,315,1166,755,781,765,765,480,710,501,755,706,1078,764,706,660,363,293,363,736];
export const ew = (s, size) => Math.round([...s.toUpperCase()].reduce((a, ch) => a + (ADV[ch.charCodeAt(0) - 32] ?? 700), 0) * size / 1000);

// The mark: an E on a 6 by 5 grid of 10: a one unit stem, then three one unit arms that run 5, 4 and 3 units out from it (the brief's 4, 3 and 2 read as an F), as the earth symbol does. The shortest, bottom arm takes the accent. The box is square so the mark drops into any lockup; the E sits centred in it, 60 wide and 50 tall.
export function mark(h, fg, ac) {
  const arm = ac || fg;
  return `<svg width="${h}" height="${h}" viewBox="0 -5 60 60"><path d="M5 40 H40 V50 H5 Z" fill="${arm}"/><path d="M0 0 H60 V10 H10 V20 H50 V30 H10 V50 H0 Z" fill="${fg}"/></svg>`;
}

// A barcode: bit 1 is a 4 px bar, bit 0 a 2 px bar, 2 px gaps, guards at both ends, padded to fit w exactly.
export function barcode(text, w, h, fg) {
  const width = (a) => a.reduce((s, v) => s + v, 0) + 2 * (a.length - 1), guard = [4, 2, 4], seq = [...guard];
  const chars = [...text]; let i = 0, guardOk = true;
  while (guardOk) {
    const bits = chars[i % chars.length].charCodeAt(0).toString(2).padStart(8, '0').slice(-8), add = [...bits].map((b) => (b === '1' ? 4 : 2));
    if (width([...seq, ...add, ...guard]) > w - 6 || i > 400) guardOk = false; else { seq.push(...add); i++; }
  }
  let rem = w - width([...seq, ...guard]);
  const tail = [];
  if (rem === 2) guard[2] += 2; else if (rem > 2) { const b = rem % 4 === 2 ? 1 : 0, a = (rem - 6 * b) / 4; for (let k = 0; k < a; k++) tail.push(2); for (let k = 0; k < b; k++) tail.push(4); }
  const all = [...seq, ...tail, ...guard]; let x = 0, r = '';
  all.forEach((bw) => { r += `<rect x="${x}" y="0" width="${bw}" height="${h}" fill="${fg}"/>`; x += bw + 2; });
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${r}</svg>`;
}
export const bars = (P, x, y, w, h, text, fg) => rect(P, { x, y, w, h, html: barcode(text, w, h, fg) });

// The job line: a 2 px line with 8 px square stops, a time at each. Drawn on an Asphalt field. The stops are data (theme.brand.rs.stops); this is the square.
export const stopSq = (P, cx, cy, c, s = 8) => rect(P, { x: cx - s / 2, y: cy - s / 2, w: s, h: s, bg: c });
