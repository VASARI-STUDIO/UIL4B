// Doorlist page layouts (PLAN 2.3 and 4). Two kinds of page: gig posters (type centred on the page axis, full-bleed grounds, a date strip with a stub at the foot)
// and ticket stock (a body and a stub behind a perforation, dashed cut lines between tickets). Each page has a 16:9 and an A4 variant.
// Head: the title in Anybody 12 capitals at column 0, the set and set time at the right. Foot: a perforation row, then brand, section and stub number.
import { rect, t, hr, kv, kit, logo, tones } from '../../08_v2_book/lib/blocks.js';
import { TITLES as PAGE_TITLES } from '../../08_v2_book/lib/pagelist.js';
import { C, N, pad2, pad4, edge, ew, fitW, fitSize, perf, notch, cut, ticket, dsp, cen, bleed, dlFrame } from './tokens.js';

const up = (s) => s.toUpperCase();
const wsw = (s, z) => Math.round(s.length * z * 0.5);      // Work Sans advance estimate

// ---------------------------------------------------------------- faces: the poster specimen, then the three faces
export function faces(theme, size, ctx) {
  const P = kit(theme, size, ctx, C.night), g = P.g, a4 = g.a4, F3 = theme.faceInfo, cx = g.w / 2;
  let s = '';
  let y3;
  if (!a4) {
    const fz = Math.min(216, fitW('ENCORE', g.inner));
    s += cen(P, { dsp: 1, cx, base: 268, size: fz, line: fz, c: 'ink', h: 'ENCORE' });
    s += cen(P, { dsp: 1, cx, base: 340, size: 24, line: 32, c: 'ink', h: 'ANYBODY, WIDTH 150, 800' });
    s += cen(P, { f: 'm', cx, y: 356, size: 12, c: 'quiet', h: theme.brand.dl.faces.use, w: 900 });
    y3 = 432;
  } else {
    s += cen(P, { dsp: 1, cx, base: 330, size: 240, line: 216, c: 'ink', html: bleed('ENC') });
    s += cen(P, { dsp: 1, cx, base: 330 + 216, size: 240, line: 216, c: 'ink', html: bleed('ORE') });
    s += cen(P, { dsp: 1, cx, base: 596, size: 22, line: 32, c: 'ink', h: 'ANYBODY, WIDTH 150, 800' });
    s += cen(P, { f: 'm', cx, y: 612, size: 12, c: 'quiet', h: theme.brand.dl.faces.useA4, w: 700 });
    y3 = 652;
  }
  F3.forEach((f, i) => {
    const x = a4 ? g.col(0) : g.col(i * 4), w = a4 ? g.inner : g.span(4), y = a4 ? y3 + i * 132 : y3;
    if (!a4 && i) s += perf(P, x - 8, y3, 200, P.T.quiet);
    const rows = a4 ? [['Weights', f.weights], ['Licence', f.licence]] : [['Family', f.family], ['Weights', f.weights], ['Source', f.source], ['Licence', f.licence]];
    s += t(P, { f: 'm', x: a4 ? x : x + (i ? 8 : 0), y, size: 12, c: 'quiet', h: up(f.role) });
    s += dsp(P, { x: a4 ? x : x + (i ? 8 : 0), base: y + 44, size: 24, line: 32, c: 'ink', h: up(a4 ? f.family : f.family.split(',')[0]) });
    s += kv(P, { x: a4 ? x : x + (i ? 8 : 0), y: y + 60, w: a4 ? w : w - (i ? 8 : 0), rows });
  });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- social: a poster, a story with the ticket, the rules as a set list
function setlist(P, x, y, w, h, rules, a4) {
  const S = tones(C.night, C.night, C.stock), hd = a4 ? 24 : 32, rh = Math.floor((h - hd) / rules.length);
  let s = rect(P, { x, y, w, h, bg: C.night });
  s += t(P, { f: 'm', x: x + 24, y: y + 8, size: 12, c: S.quiet, h: 'SET LIST. THE FEED' });
  rules.forEach(([k, v], i) => {
    const ry = y + hd + i * rh;
    s += hr(P, x + 24, ry, w - 48, S.hair);
    s += t(P, { f: 'm', x: x + 24, y: ry + 18, size: 12, c: S.quiet, h: pad2(i + 1) });
    s += dsp(P, { x: x + 72, base: ry + (a4 ? 28 : 32), size: 24, line: 32, c: S.ink, h: up(k) });
    s += t(P, { x: x + 72, y: ry + (a4 ? 36 : 46), w: w - 96, size: a4 ? 15 : 16, line: 24, c: S.quiet, h: v });
  });
  return s;
}
export function social(theme, size, ctx) {
  const P = kit(theme, size, ctx, C.stock), g = P.g, a4 = g.a4, T = P.T;
  const S = a4 ? 348 : 384, x1 = g.margin, y = 96, Tn = tones(C.night, C.night, C.stock);
  const DS = theme.brand.dl.social, RULES = DS.rules;
  // post 1: a poster
  let s = rect(P, { x: x1, y, w: S, h: S, bg: C.night });
  const pc = x1 + S / 2, bl = DS.post, pz = fitSize(bl, S - 64, [64, 56, 48]);
  s += cen(P, { f: 'm', cx: pc, y: y + 28, size: 12, c: Tn.quiet, h: DS.kicker, w: 200 });
  bl.forEach((l, i) => { s += cen(P, { dsp: 1, cx: pc, base: y + 36 + Math.round(pz * 0.675) + 24 + i * Math.round(pz * 0.95), size: pz, line: pz, c: Tn.ink, h: l, w: S - 32 }); });
  s += perf(P, x1 + 16, y + S - 72, S - 32, Tn.hair, false);
  s += t(P, { f: 'm', x: x1 + 32, y: y + S - 52, size: 12, c: Tn.ink, h: DS.foot });
  s += t(P, { f: 'm', right: x1 + S - 32, y: y + S - 52, size: 12, c: Tn.quiet, h: 'No. 0001' });
  s += t(P, { f: 'm', x: x1, y: y + S + 8, size: 12, c: 'quiet', h: DS.postCap });
  const rows = [['Post', '1080 x 1080, shown at 1:1'], ['Story', '1080 x 1920, shown at 9:16'], ['Type', 'Anybody capitals, centred'], ['Safe area', 'Type 64 px from every edge']];
  // post 2: a story showing the ticket
  const sx = a4 ? g.col(0) + S + 24 : g.col(4), sw = a4 ? g.right - sx : 270, sh = a4 ? Math.round(sw * 16 / 9) : 480;
  s += rect(P, { x: sx, y, w: sw, h: sh, bg: C.stage });
  const tx = sx + 24, ty = y + 56, tww = sw - 48, thh = sh - 112, stubH = 96, SB = tones(C.stock, C.night, C.stock), Ki = tones(C.red, C.night, C.stock);
  s += t(P, { f: 'm', x: sx + 24, y: y + 24, size: 12, c: N.quiet, h: 'STORY' });
  s += ticket(P, { x: tx, y: ty, w: tww, h: thh, body: C.stock, stub: C.red, sw: stubH, at: 'bottom', ground: C.stage });
  s += t(P, { f: 'm', x: tx + 20, y: ty + 20, size: 12, c: SB.quiet, h: DS.date });
  DS.story[0].forEach((l, i) => { s += dsp(P, { x: tx + 20, base: ty + 82 + i * 28, size: 24, line: 28, c: SB.ink, h: l }); });
  DS.story[1].forEach((l, i) => { s += dsp(P, { x: tx + 20, base: ty + 168 + i * 28, size: 24, line: 28, c: SB.ink, h: l }); });
  s += t(P, { f: 'm', x: tx + 20, y: ty + thh - stubH + 24, size: 12, c: Ki.ink, h: 'ADMIT ONE' });
  s += t(P, { f: 'm', x: tx + 20, y: ty + thh - 40, size: 12, c: Ki.ink, h: 'No. 0002' });
  s += t(P, { f: 'm', x: sx, y: y + sh + 8, size: 12, c: 'quiet', h: DS.storyCap });
  if (!a4) {
    s += kv(P, { x: x1, y: y + S + 40, w: S, rows });
    s += setlist(P, g.col(8), y, g.span(4), 480, RULES, false);
    s += t(P, { f: 'm', x: g.col(8), y: y + 488, size: 12, c: 'quiet', h: DS.setCap });
  } else {
    s += kv(P, { x: x1, y: y + S + 40, w: S, rows, rh: 40 });
    s += setlist(P, g.margin, 744, g.inner, 304, RULES, true);
  }
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- summary: the whole book as one big ticket
export function summary(theme, size, ctx) {
  const P = kit(theme, size, ctx, C.stock), g = P.g, a4 = g.a4, B = theme.brand, cs = theme.colours, S = N, Ki = tones(C.red, C.night, C.stock);
  const x0 = g.margin, y0 = 96, W = g.inner, H = a4 ? 952 : 552, sw = a4 ? 144 : 184;
  let s = ticket(P, { x: x0, y: y0, w: W, h: H, body: C.night, stub: C.red, sw, at: a4 ? 'bottom' : 'right' });
  const bx = x0 + 32, bw = (a4 ? W : W - sw) - 64, by = y0 + 32;
  s += logo(P, 'symbol', { x: bx, y: by, h: 48, fg: C.stock, ac: C.red, id: 'su' });
  s += t(P, { f: 'm', right: bx + bw, y: by + 16, size: 12, c: S.quiet, h: theme.brand.dl.summary.top });
  const SM = theme.brand.dl.summary, L = a4 ? SM.headA4 : SM.head, z = fitSize(L, (a4 ? W : W - sw) - 64, a4 ? [56, 48] : [56, 48, 44]);
  const b0 = by + 48 + 32 + 38 + (a4 ? 16 : 0);
  L.forEach((l, i) => { s += dsp(P, { x: bx, base: b0 + i * z, size: z, line: z, c: S.ink, h: l }); });
  // five chips, a column each, the label under the chip in its own column so no two labels meet
  const cy = b0 + (L.length - 1) * z + (a4 ? 56 : 40), cw = bw / cs.length;
  cs.forEach((c, i) => {
    const x = bx + i * cw;
    s += rect(P, { x, y: cy, w: 64, h: 64, bg: c.hex, bd: edge(c.hex, C.night) ? 'hair' : null });
    s += t(P, { f: 'm', x, y: cy + 76, size: 12, c: S.ink, h: c.name });
    s += t(P, { f: 'm', x, y: cy + 92, size: 12, c: S.quiet, h: `${c.hex.toUpperCase()}  ${c.share}%` });
  });
  const fy = cy + (a4 ? 140 : 124);
  s += hr(P, bx, fy, bw, S.hair);
  s += t(P, { f: 'm', x: bx, y: fy + 12, size: 12, c: S.quiet, h: 'TYPEFACES' });
  s += t(P, { x: bx + (a4 ? 0 : 128), y: a4 ? fy + 32 : fy + 8, w: bw - (a4 ? 0 : 128), size: a4 ? 15 : 16, line: 24, c: S.ink, h: theme.faceInfo.map((f) => `${f.family} ${f.weights}`).join(', ') + '.' });
  const ry = a4 ? fy + 96 : fy + 48;
  s += hr(P, bx, ry, bw, S.hair);
  s += t(P, { f: 'm', x: bx, y: ry + 12, size: 12, c: S.quiet, h: 'CONDITIONS OF ENTRY 1 TO 3' });
  B.rules.forEach((r, i) => {
    if (a4) s += t(P, { f: 'm', x: bx, y: ry + 48 + i * 52, size: 12, c: S.quiet, h: pad2(i + 1) }) + t(P, { x: bx + 40, y: ry + 44 + i * 52, w: bw - 40, size: 15, line: 24, c: S.ink, h: r });
    else s += t(P, { f: 'm', x: bx + i * (bw / 3), y: ry + 40, size: 12, c: S.quiet, h: pad2(i + 1) }) + t(P, { x: bx + i * (bw / 3), y: ry + 60, w: bw / 3 - 24, size: 16, line: 24, c: S.ink, h: r });
  });
  // the stub
  if (!a4) {
    const sx = x0 + W - sw + 24;
    s += logo(P, 'symbol', { x: sx, y: by, h: 48, fg: C.night, ac: C.night, id: 'sus' });
    s += t(P, { f: 'm', x: sx, y: by + 80, size: 12, c: Ki.ink, h: 'ADMIT ALL' });
    s += dsp(P, { x: sx, base: y0 + H / 2 + 24, size: 24, line: 32, c: Ki.ink, h: SM.stub[0] }) + dsp(P, { x: sx, base: y0 + H / 2 + 52, size: 24, line: 32, c: Ki.ink, h: SM.stub[1] }) + dsp(P, { x: sx, base: y0 + H / 2 + 80, size: 24, line: 32, c: Ki.ink, h: SM.stub[2] });
    s += t(P, { f: 'm', x: sx, y: y0 + H - 48, size: 12, c: Ki.ink, h: `No. ${pad4(ctx.folio)}` });
  } else {
    const sy = y0 + H - sw;
    s += logo(P, 'symbol', { x: bx, y: sy + 48, h: 48, fg: C.night, ac: C.night, id: 'sus' });
    s += dsp(P, { x: bx + 72, base: sy + 82, size: 24, line: 32, c: Ki.ink, h: 'ADMIT ALL' });
    s += t(P, { f: 'm', right: bx + bw, y: sy + 34, size: 12, c: Ki.ink, h: `No. ${pad4(ctx.folio)}` });
    s += t(P, { f: 'm', right: bx + bw, y: sy + 82, size: 12, c: Ki.ink, h: 'THE WHOLE BOOK.' });
  }
  return dlFrame(P, s, { perf: true });
}

// ---------------------------------------------------------------- contact: the door manager's ticket (replaces the empty middle)
export function contact(theme, size, ctx) {
  const P = kit(theme, size, ctx, C.night), g = P.g, a4 = g.a4, B = theme.brand, K = tones(C.red, C.night, C.stock), Sk = tones(C.stock, C.night, C.stock);
  let s = t(P, { f: 'd', x: g.col(0), y: 96, w: g.inner, size: a4 ? 40 : 64, line: a4 ? 48 : 72, html: theme.brand.dl.contact.head.join('<br>') });
  const det = [['EMAIL', B.email], ['PHONE', B.phone], ['WEBSITE', B.site], ['HOURS', theme.brand.dl.contact.hours]];
  if (!a4) {
    const x = g.margin, y = 280, w = g.inner, h = 336, sw = 192, bw = w - sw, iw = bw - 64;
    s += ticket(P, { x, y, w, h, body: C.stock, stub: C.red, sw });
    s += t(P, { f: 'm', x: x + 32, y: y + 28, size: 12, c: Sk.quiet, h: `ADMIT ONE. ${up(B.contactRole)}` });
    const nz = fitSize(['JO MAREK.'], iw, [88, 80, 72, 64]);
    s += dsp(P, { x: x + 32, base: y + 128, size: nz, line: nz, c: Sk.ink, h: 'ASK FOR' });
    s += dsp(P, { x: x + 32, base: y + 128 + nz, size: nz, line: nz, c: Sk.ink, h: up(B.contactName) + '.' });
    const dy = y + h - 96;
    s += hr(P, x + 32, dy, iw, Sk.hair);
    det.forEach(([k, v], i) => { const dx = x + 32 + i * (iw / 4); s += t(P, { f: 'm', x: dx, y: dy + 16, size: 12, c: Sk.quiet, h: k }) + t(P, { x: dx, y: dy + 40, w: iw / 4 - 16, size: 16, line: 24, c: Sk.ink, h: v }); });
    const sx = x + bw + 24;
    s += t(P, { f: 'm', x: sx, y: y + 28, size: 12, c: K.ink, h: 'ADMIT ONE' });
    s += dsp(P, { x: sx, base: y + 140, size: 16, line: 24, c: K.ink, h: theme.brand.dl.contact.stub[0] }) + dsp(P, { x: sx, base: y + 164, size: 16, line: 24, c: K.ink, h: theme.brand.dl.contact.stub[1] }) + dsp(P, { x: sx, base: y + 188, size: 16, line: 24, c: K.ink, h: theme.brand.dl.contact.stub[2] });
    s += t(P, { f: 'm', x: sx, y: y + h - 44, size: 12, c: K.ink, h: `No. ${pad4(ctx.folio)}` });
    s += t(P, { f: 'm', x: g.col(0), y: 636, size: 12, c: 'quiet', h: B.version });
  } else {
    const x = g.margin, y = 216, w = g.inner, h = 800, sw = 176, bw = h - sw, iw = w - 64;
    s += ticket(P, { x, y, w, h, body: C.stock, stub: C.red, sw, at: 'bottom' });
    s += t(P, { f: 'm', x: x + 32, y: y + 28, size: 12, c: Sk.quiet, h: `ADMIT ONE. ${up(B.contactRole)}` });
    const L = ['ASK FOR', up(B.contactName) + '.'], nz = fitSize(L, iw, [88, 80, 72, 64, 56]), st = Math.round(nz * 0.92);
    L.forEach((l, i) => { s += dsp(P, { x: x + 32, base: y + 136 + i * st, size: nz, line: nz, c: Sk.ink, h: l }); });
    s += t(P, { x: x + 32, y: y + 136 + st + 40, w: Math.round(iw * 0.8), size: 15, line: 24, c: Sk.ink, h: theme.brand.dl.contact.blurb });
    const dy = y + bw - 288;
    det.forEach(([k, v], i) => { const ry = dy + i * 72; s += hr(P, x + 32, ry, iw, Sk.hair) + t(P, { f: 'm', x: x + 32, y: ry + 28, size: 12, c: Sk.quiet, h: k }) + t(P, { right: x + 32 + iw, y: ry + 24, size: 15, line: 24, c: Sk.ink, h: v }); });
    const sy = y + bw;
    s += dsp(P, { x: x + 32, base: sy + 90, size: 40, line: 48, c: K.ink, h: theme.brand.dl.contact.stubA4 });
    s += t(P, { f: 'm', x: x + 32, y: sy + 28, size: 12, c: K.ink, h: 'ADMIT ONE' });
    s += t(P, { f: 'm', right: x + w - 32, y: sy + 28, size: 12, c: K.ink, h: `No. ${pad4(ctx.folio)}` });
    s += t(P, { f: 'm', x: x + 32, y: sy + 120, size: 12, c: K.ink, h: B.version });
  }
  return dlFrame(P, s, { footLine: false });
}

// ---------------------------------------------------------------- digital: the site with numbered markers, and the bill (a Door red poster column; a set list on A4)
export const NOTES = [['Header', 'Stage, 56 px, lockup left.'], ['Headline', 'Anybody 48: time and promise.'], ['What is on', 'DM Mono times, Anybody 24 acts.'], ['Button', 'Door red, square, one a screen.']];
const marker = (P, x, y, n) => rect(P, { x, y, w: 24, h: 24, bg: C.stock }) + t(P, { f: 'm', x, y: y + 4, w: 24, ta: 'center', size: 12, c: C.night, h: pad2(n) });
export function site(P, x, y, w, h) {
  const DS = P.theme.brand.dl.site, NAV = DS.nav, ACTS = P.theme.brand.dl.bill.slice(1, 4), a4 = P.g.a4, T = N, z = a4 ? 40 : 48, lh = a4 ? 48 : 56, by = y + (a4 ? 248 : 280);
  let s = rect(P, { x, y, w, h, bg: C.night }) + rect(P, { x, y, w, h: 56, bg: C.stage });
  s += logo(P, 'lockup', { x: x + 24, y: y + 15, h: 26, fg: C.stock, ac: C.red, id: 'dg' });
  let nx = x + w - 152 - 32;                      // the links run right to left from the button, 32 px apart
  [...NAV].reverse().forEach((n) => { nx -= Math.ceil(n.length * 6.6); s += t(P, { x: nx, base: y + 32, size: 12, c: T.ink, h: n }); nx -= 32; });
  s += rect(P, { x: x + w - 152, y: y + 12, w: 128, h: 32, bg: C.red }) + t(P, { x: x + w - 152, base: y + 32, w: 128, ta: 'center', size: 12, wt: 500, c: C.night, h: DS.button });
  s += t(P, { f: 'm', x: x + 32, y: y + 88, size: 12, c: T.quiet, h: DS.date });
  s += t(P, { f: 'd', x: x + 32, y: y + 120, w: w - 64, size: z, line: lh, c: T.ink, html: DS.head.join('<br>') });
  ACTS.forEach(([tm, who], i) => {
    const ry = by + i * 56;
    s += hr(P, x + 32, ry, w - 64, T.hair) + t(P, { f: 'm', x: x + 32, base: ry + 33, size: 12, c: T.quiet, h: tm }) + t(P, { f: 'd', x: x + 120, base: ry + 36, size: 24, line: 32, c: T.ink, h: who });
  });
  s += hr(P, x + 32, by + 168, w - 64, T.hair);
  s += t(P, { x: x + 32, y: y + h - 88, size: 16, line: 24, c: T.ink, h: DS.count });
  s += t(P, { x: x + 32, y: y + h - 64, size: 12, c: T.quiet, h: DS.sub });
  s += rect(P, { x: x + w - 208, y: y + h - 72, w: 176, h: 40, bg: C.red }) + t(P, { x: x + w - 208, base: y + h - 48, w: 176, ta: 'center', size: 16, wt: 500, c: C.night, h: DS.button });
  // the markers, each beside the part it names
  const lkEnd = x + 24 + 26 + Math.round(26 * 0.28) + ew('Encore', Math.round(26 * 0.62));
  s += marker(P, lkEnd + 24, y + 16, 1) + marker(P, x + 32 + ew(DS.head[0], z) + 24, y + 120 + (lh - 24) / 2, 2);
  s += marker(P, x + w - 56, by + 16, 3) + marker(P, x + w - 208 - 48, y + h - 64, 4);
  return s;
}
function bill(P, x, y, w, h) {
  const g = P.g, a4 = g.a4, K = tones(C.red, C.night, C.stock);
  let s = rect(P, { x, y, w, h, bg: C.red });
  if (!a4) {
    const cx = x + w / 2, n = NOTES.length, row = (h - 144) / n;
    s += cen(P, { f: 'm', cx, y: y + 24, size: 12, c: K.ink, h: 'THE SITE, IN FOUR PARTS', w: 200 });
    s += perf(P, x + 24, y + 32, (w - 200) / 2 - 24, K.quiet, false) + perf(P, cx + 100, y + 32, (w - 200) / 2 - 24, K.quiet, false);
    NOTES.forEach(([k, v], i) => {
      const ry = y + 72 + i * row;
      s += hr(P, x + 24, ry, w - 48, K.hair) + t(P, { f: 'm', x: x + 24, y: ry + 20, size: 12, c: K.quiet, h: pad2(i + 1) });
      s += t(P, { f: 'd', x: x + 72, y: ry + 12, size: 24, line: 32, c: K.ink, h: k }) + t(P, { x: x + 72, y: ry + 48, w: w - 96, size: 16, line: 24, c: K.ink, h: v });
    });
    s += hr(P, x + 24, y + h - 72, w - 48, K.hair) + t(P, { f: 'm', x: x + 24, y: y + h - 48, size: 12, c: K.ink, h: 'ADMIT ONE' }) + t(P, { f: 'm', right: x + w - 24, y: y + h - 48, size: 12, c: K.ink, h: `No. ${pad4(P.ctx.folio)}` });
  } else {
    const rh = (h - 48) / NOTES.length;
    s += t(P, { f: 'm', x: x + 24, y: y + 16, size: 12, c: K.ink, h: 'SET LIST. THE SITE, IN FOUR PARTS' }) + t(P, { f: 'm', right: x + w - 24, y: y + 16, size: 12, c: K.ink, h: `No. ${pad4(P.ctx.folio)}` });
    NOTES.forEach(([k, v], i) => {
      const ry = y + 48 + i * rh;
      s += hr(P, x + 24, ry, w - 48, K.hair) + t(P, { f: 'm', x: x + 24, y: ry + (rh - 16) / 2, size: 12, c: K.quiet, h: pad2(i + 1) });
      s += t(P, { f: 'd', x: x + 88, y: ry + (rh - 32) / 2, size: 24, line: 32, c: K.ink, h: k }) + t(P, { x: x + 320, y: ry + (rh - 24) / 2, w: w - 320 - 24, size: 16, line: 24, c: K.ink, h: v });
    });
  }
  return s;
}
export function digital(theme, size, ctx) {
  const P = kit(theme, size, ctx, C.stock), g = P.g;
  const s = g.a4 ? site(P, g.col(0), 96, g.inner, 544) + bill(P, g.col(0), 664, g.inner, 384) : site(P, g.col(0), 96, g.span(8), 552) + bill(P, g.col(8), 96, g.span(4), 552);
  return dlFrame(P, s);
}
