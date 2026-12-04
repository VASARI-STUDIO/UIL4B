// Cullet page layouts, run A: the Front, Brand and Logo pages (DIRECTION.md section 3, pages 1 to 12), at 16:9 and A4, and the slot frames for
// the photograph and mockup pages. Every layout here is different from its neighbours; the layout name is in each page's comment.
import { TITLES } from '../../08_v2_book/lib/pagelist.js';
import { oklch } from '../../08_v2_book/lib/tones.js';
import { C, rect, t, hr, mix, page, tx, lines, label, labelW, valsOf, wordmark, wordPath, stamp, tumbler, slot, adv, fitSize, wrapText, xHeight, capHeight, face, step } from './tokens.js';

export const secList = (P) => {
  const { ctx, theme } = P, sec = ctx.sections.find((x) => x.n === ctx.secN);
  return sec.ids.filter((id) => !id.startsWith('open-')).map((id) => ({ folio: String(ctx.list.indexOf(id) + 1).padStart(2, '0'), title: theme.titles?.[id] || TITLES[id] }));
};
export const pageRows = (P, x, y0, pitch, c = 'ink') => secList(P).map((r, i) => tx(P, 'VAL', { x, base: y0 + i * pitch, c: 'quiet', h: r.folio }) + tx(P, 'SMALL', { x: x + 40, base: y0 + i * pitch, c, h: r.title })).join('');
export const vline =(P, x, y, h, c) => rect(P, { x, y, w: 1, h, bg: c || 'hair' });
const cross = (P, w, h) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="position:absolute;left:0;top:0"><line x1="0" y1="0" x2="${w}" y2="${h}" stroke="${C.soot}" stroke-width="2"/></svg>`;

// ---------------------------------------------------------------- 1 cover. Layout: label on the glass
export const cover = page('bottle', (P, L) => {
  const th = P.theme, B = th.brand, a4 = L.a4;
  const size = a4 ? fitSize(th, 'd', 700, 'cullet', 714, -0.03) : 240;
  let s = wordmark(P, { x: 40, base: a4 ? 420 : 300, size, c: P.T.ink }).html;
  const lw = labelW(P, a4 ? 8 : 4), lx = L.W - 40 - lw, ly = L.H - 40 - Math.round(lw / 3);
  s += label(P, lx, ly, lw, { no: 'No. 1', scent: 'Visual guidelines', vals: `${B.edition.n}   ${B.edition.date}   ${P.ctx.total} pages` });
  return s;
}, { head: false });

// ---------------------------------------------------------------- 2 contents. Layout: shelf list
export const contents = page('wax', (P, L) => {
  const th = P.theme, B = th.brand, secs = P.ctx.sections, a4 = L.a4;
  let s = '';
  const tw = a4 ? 714 : 282;
  const h1 = lines(P, 'D3', "What's in the glass", tw, { x: 40, base: a4 ? 160 : 156, c: 'ink' });
  s += h1.html + lines(P, 'TEXT', B.contentsLead, a4 ? 460 : tw, { x: 40, base: h1.last + 52, c: 'quiet' }).html;
  const y0 = a4 ? 320 : 120, rh = a4 ? 88 : 72, nx = a4 ? 40 : L.cb(3, 1).x, dx = L.cb(5, 1).x;
  secs.forEach((sec, i) => {
    const y = y0 + i * rh;
    s += hr(P, nx, y, L.R - nx);
    s += tx(P, 'D3', { x: nx, base: y + (a4 ? 44 : 46), c: 'ink', h: sec.name });
    s += tx(P, 'SMALL', { x: a4 ? nx : dx, base: a4 ? y + 70 : y + 44, c: 'quiet', h: B.sectionNotes[sec.key] });
    s += tx(P, 'VAL', { right: L.R, base: a4 ? y + 44 : y + 44, c: 'quiet', h: sec.from === sec.to ? String(sec.from) : `${sec.from} to ${sec.to}` });
  });
  s += hr(P, nx, y0 + secs.length * rh, L.R - nx);
  return s;
});

// ---------------------------------------------------------------- 3 open-brand. Layout: half photo divider
export const openBrand = page('bottle', (P, L) => {
  let s = '';
  if (!L.a4) {
    s += slot(P, { id: 'p1', x: 499, y: 0, w: 781, h: 720, label: 'The pour: hands, jug and the wax stream, one high window at left', pos: '50% 50%' });
    s += tx(P, 'D2', { x: 40, base: 640, c: 'ink', h: 'Brand' }) + pageRows(P, 40, 112, 26, 'quiet');
  } else {
    s += slot(P, { id: 'p1', x: 0, y: 500, w: 794, h: 623, label: 'The pour: hands, jug and the wax stream' });
    s += tx(P, 'D2', { x: 40, base: 420, c: 'ink', h: 'Brand' }) + pageRows(P, 40, 112, 26, 'quiet');
  }
  return s;
});

// ---------------------------------------------------------------- 4 who. Layout: statement and four facts
export const who = page('wax', (P, L) => {
  const B = P.theme.brand, a4 = L.a4;
  const st = lines(P, 'D2', B.statement, a4 ? 714 : L.cb(0, 7).w, { x: 40, base: a4 ? 170 : 160, c: 'ink' });
  let s = st.html;
  const pos = a4 ? [[0, 4, 520], [4, 4, 520], [0, 4, 720], [4, 4, 720]] : [[0, 3, 372], [4, 3, 372], [0, 3, 538], [4, 3, 538]];
  B.facts.forEach(([k, v], i) => {
    const [c, n, y] = pos[i], b = L.cb(c, n);
    s += hr(P, b.x, y, b.w);
    s += tx(P, 'SMALL', { x: b.x, base: y + 30, c: 'quiet', h: k });
    s += lines(P, 'TEXT', v, b.w, { x: b.x, base: y + 62, c: 'ink' }).html;
  });
  return s;
});

// ---------------------------------------------------------------- 5 lines. Layout: line over label
export const linesPage = page('bottle', (P, L) => {
  const th = P.theme, B = th.brand, a4 = L.a4;
  const parts = ['Keep the glass.', "We'll refill it."];
  let s = '', last;
  if (!a4) { parts.forEach((p, i) => { s += tx(P, 'D1', { x: 40, base: 228 + i * 144, c: 'ink', h: p }); }); }
  else { const l = lines(P, 'D1', B.line, 714, { x: 40, base: 200, c: 'ink' }); s += l.html; }
  const lw = labelW(P, a4 ? 4 : 3), lx = L.W - 40 - lw, ly = a4 ? 940 : 535;
  s += label(P, lx, ly, lw, { no: 'No. 2', scent: 'Hinoki', vals: valsOf('S', 1131, '01.12.26') });
  const sx = 40, sw = a4 ? 346 : 588, b0 = a4 ? 1000 : 584;
  s += lines(P, 'TEXT', B.supports[0].t, sw, { x: sx, base: b0, c: 'quiet' }).html;
  s += lines(P, 'TEXT', B.supports[1].t, sw, { x: sx, base: b0 + 40, c: 'quiet' }).html;
  return s;
});

// ---------------------------------------------------------------- 6 voice. Layout: counter exchange
export const voice = page('wax', (P, L) => {
  const B = P.theme.brand, a4 = L.a4;
  let s = tx(P, 'TEXT', { x: 40, base: a4 ? 140 : 136, c: 'quiet', h: B.exchange.q });
  s += lines(P, 'D3', B.exchange.a, a4 ? 714 : 588, { x: 40, base: a4 ? 210 : 200, c: 'ink' }).html;
  const b = L.cb(4, 4), x = a4 ? 40 : b.x, w = a4 ? 714 : b.w, y0 = a4 ? 440 : 120, pitch = a4 ? 150 : 120;
  B.voice.forEach((v, i) => {
    const y = y0 + i * pitch;
    s += hr(P, x, y, w);
    s += tx(P, 'D3', { x, base: y + 48, c: 'ink', h: v.t });
    s += tx(P, 'SMALL', { x, base: y + 78, c: 'quiet', h: v.ex });
  });
  s += hr(P, x, y0 + B.voice.length * pitch, w);
  return s;
});

// ---------------------------------------------------------------- 7 words. Layout: three-column swap
export const words = page('wax', (P, L) => {
  const W = P.theme.brand.words, a4 = L.a4;
  let s = '';
  if (!a4) {
    const cols = [[0, 3], [3, 3], [6, 2]].map(([c, n]) => L.cb(c, n)), tag = ['Write', 'Not', 'Because'];
    cols.forEach((c, j) => { s += tx(P, 'SMALL', { x: c.x, base: 108, c: 'quiet', h: tag[j] }); });
    W.forEach((r, i) => {
      const y = 128 + i * 96;
      s += hr(P, 40, y, 1200);
      s += lines(P, 'D3', r.write, 435, { x: cols[0].x, base: y + 40, c: 'ink' }).html;
      s += lines(P, 'TEXT', r.not, 435, { x: cols[1].x, base: y + 38, c: 'quiet' }).html;
      s += lines(P, 'SMALL', r.why, 282, { x: cols[2].x, base: y + 36, c: 'ink' }).html;
    });
    s += hr(P, 40, 128 + W.length * 96, 1200);
  } else {
    W.forEach((r, i) => {
      const y = 100 + i * 190;
      s += hr(P, 40, y, 714);
      const w = lines(P, 'D3', r.write, 714, { x: 40, base: y + 50, c: 'ink' });
      s += w.html + tx(P, 'TEXT', { x: 40, base: w.last + 44, c: 'quiet', h: `Not: ${r.not}` }) + tx(P, 'SMALL', { x: 40, base: w.last + 80, c: 'ink', h: `Because: ${r.why}` });
    });
  }
  return s;
});

// ---------------------------------------------------------------- 8 open-logo. Layout: wordmark crop
export const openLogo = page('bottle', (P, L) => {
  const a4 = L.a4, size = a4 ? 440 : 720;
  // the wordmark at the scale of a shop wall, cropped by the bottom and right edges (data-bleed: the audit skips it)
  let s = tx(P, 'D1', { size, line: size, x: a4 ? 40 : 193, base: a4 ? 1010 : 860, c: P.T.quiet, h: '', html: '<span data-bleed>cullet</span>' });
  s += tx(P, 'D2', { x: 40, base: 112, c: 'ink', h: 'Logo' });
  s += a4 ? pageRows(P, 40, 188, 26, 'ink') : pageRows(P, L.cb(5, 1).x, 112, 26, 'ink');
  return s;
});

// ---------------------------------------------------------------- 9 mark. Layout: construction
export const mark = page('wax', (P, L) => {
  const th = P.theme, a4 = L.a4, font = face(th, 'd', 700), u = font.unitsPerEm;
  const size = fitSize(th, 'd', 700, 'cullet', a4 ? 640 : 600, -0.03), x0 = 40, base = a4 ? 330 : 400;
  const xh = Math.round(xHeight(th, 'd', 700) * size), asc = Math.round((font.charToGlyph('l').getBoundingBox().y2 / u) * size);
  const cons = mix(C.seam, C.soot, 0.3), right = a4 ? 754 : 781;
  let s = '';
  // A4: the wordmark runs almost to the right margin, so the labels sit left, above their lines (the c and u are under the x-height line)
  [[base, 'baseline'], [base - xh, `x-height ${xh} px`], [base - asc, `ascender ${asc} px`]].forEach(([y, k], i) => {
    s += rect(P, { x: x0, y, w: right - x0, h: 1, bg: cons });
    s += a4 && i ? tx(P, 'VAL', { x: x0, base: y - 8, c: 'quiet', h: k }) : tx(P, 'VAL', { right, base: i ? y - 8 : y + 22, c: 'quiet', h: k });
  });
  s += wordmark(P, { x: x0, base, size, c: P.T.ink }).html;
  // the two l's are the glass walls: measure the gap between their stems
  let x = 0, prev = null, xs = [];
  [...'cullet'].forEach((ch) => { const g = font.charToGlyph(ch); if (prev) x += (font.getKerningValue(prev, g) / u) * size; xs.push([ch, x, g]); x += (g.advanceWidth / u) * size - 0.03 * size; prev = g; });
  const ls = xs.filter((q) => q[0] === 'l'), bb = (g) => g.getBoundingBox();
  const r1 = x0 + ls[0][1] + (bb(ls[0][2]).x2 / u) * size, l2 = x0 + ls[1][1] + (bb(ls[1][2]).x1 / u) * size, gy = base - asc - 28;
  s += rect(P, { x: r1, y: gy, w: l2 - r1, h: 1, bg: cons }) + vline(P, r1, gy - 6, 12, cons) + vline(P, l2, gy - 6, 12, cons);
  s += tx(P, 'VAL', { x: r1, base: gy - 14, c: 'ink', h: `wall gap ${((l2 - r1) / xh).toFixed(2)} x` });
  const cap = lines(P, 'TEXT', th.brand.markNote[0], a4 ? 714 : 600, { x: x0, base: a4 ? 450 : 560, c: 'ink' });
  s += cap.html;
  const sb = a4 ? { x: 40, y: 580 } : { x: L.cb(6, 1).x, y: 150 };
  s += rect(P, { x: sb.x, y: sb.y, w: 160, h: 160, html: stamp(th, 160, P.T.ink, { arc: th.brand.stampArc }) });
  s += lines(P, 'TEXT', th.brand.markNote[1], a4 ? 400 : 282, { x: a4 ? 232 : sb.x, base: a4 ? 610 : sb.y + 160 + 40, c: 'ink' }).html;
  return s;
});

// ---------------------------------------------------------------- 10 versions. Layout: where it lives
export const versions = page('bottle', (P, L) => {
  const th = P.theme, a4 = L.a4, B = th.brand;
  const lb = a4 ? { x: 40, w: 714, y: 150 } : { x: 40, w: labelW(P, 4), y: 206 };
  const lh = Math.round(lb.w / 3), mm = adv(th, 'd', 700, 'cullet', 18, -0.03) / (lb.w / 90);
  let s = label(P, lb.x, lb.y, lb.w, { no: 'No. 1', scent: 'Fig leaf', vals: valsOf('L', 1124, '24.11.26') });
  s += tx(P, 'VAL', { x: lb.x, base: lb.y + lh + 16 + 12, c: 'quiet', h: `Label, 90 x 30 mm, wordmark ${mm.toFixed(0)} mm wide` });
  const m3 = a4 ? { x: 40, y: 520, w: 346, h: 460 } : { ...L.cb(4, 2), y: 206, h: 376 };
  s += slot(P, { id: 'm3', ...m3, label: 'M3 crop: a tumbler on its side, the base stamp pressed into the glass' });
  s += tx(P, 'VAL', { x: m3.x, base: m3.y + m3.h + 28, c: 'quiet', h: 'Base stamp, 24 mm' });
  const bw = a4 ? 346 : L.cb(6, 2).w, bx = a4 ? 408 : L.cb(6, 2).x, by = a4 ? 520 : 206, bh = Math.round(56 * bw / 390);
  s += rect(P, { x: bx, y: by, w: bw, h: bh, bg: C.wax });
  const wmS = 18, wm = wordmark(P, { x: bx + 14, base: by + bh / 2 + 6, size: wmS, c: C.soot });
  s += wm.html + tx(P, 'SMALL', { right: bx + bw - 14, base: by + bh / 2 + 5, c: C.soot, h: 'Bag (1)' });
  s += tx(P, 'VAL', { x: bx, base: by + bh + 28, c: 'quiet', h: `Web bar, wordmark ${Math.round(wm.w * 390 / bw)} px wide` });
  return s;
});

// ---------------------------------------------------------------- 11 space. Layout: clear space on the strip
export const space = page('bottle', (P, L) => {
  const th = P.theme, a4 = L.a4, font = face(th, 'd', 700), u = font.unitsPerEm, hair = P.T.quiet;
  const F = a4 ? 200 : 170, cb = font.charToGlyph('c').getBoundingBox(), xs = Math.round(((cb.y2 - cb.y1) / u) * F), asc = Math.round((font.charToGlyph('l').getBoundingBox().y2 / u) * F);
  const wp = wordPath(th, 'cullet', F), bx = 40, by = a4 ? 120 : 104, bw = Math.round(wp.w) + 2 * xs, bh = asc + 2 * xs;
  let s = rect(P, { x: bx, y: by, w: bw, h: bh, bd: hair });
  s += wordmark(P, { x: bx + xs, base: by + xs + asc, size: F, c: P.T.ink }).html;
  s += rect(P, { x: bx + xs, y: by + xs, w: Math.round(wp.w), h: asc, bd: P.T.hair, st: 'opacity:.6;' });
  s += rect(P, { x: bx, y: by, w: xs, h: xs, bg: C.bottleRaised }) + tx(P, 'VAL', { x: bx + 6, base: by + xs - 8, c: 'ink', h: 'x' });
  s += tx(P, 'VAL', { x: bx, base: by + bh + 28, c: 'quiet', h: `x = ${xs} px, the height of the c` });
  // minimum sizes at true size (96 dpi: 1 mm = 3.78 px)
  const mmpx = 96 / 25.4, y0 = a4 ? 720 : 504, bl = y0 + 150, px = a4 ? [40, 190, 340, 500] : [40, 250, 460, 670];
  s += hr(P, 40, y0, L.R - 40, 'hair') + tx(P, 'SMALL', { x: 40, base: y0 + 30, c: 'quiet', h: 'Smallest sizes' });
  s += wordmark(P, { x: px[0], base: bl, size: Math.round(48 / adv(th, 'd', 700, 'cullet', 1, -0.03)), c: P.T.ink }).html;
  s += tx(P, 'VAL', { x: px[0], base: bl + 28, c: 'quiet', h: 'Wordmark, 48 px' });
  s += wordmark(P, { x: px[1], base: bl, size: Math.round(10 * mmpx / adv(th, 'd', 700, 'cullet', 1, -0.03)), c: P.T.ink }).html;
  s += tx(P, 'VAL', { x: px[1], base: bl + 28, c: 'quiet', h: 'Wordmark, 10 mm' });
  s += rect(P, { x: px[2], y: bl - Math.round(16 * mmpx), w: Math.round(16 * mmpx), h: Math.round(16 * mmpx), html: stamp(th, Math.round(16 * mmpx), P.T.ink) });
  s += tx(P, 'VAL', { x: px[2], base: bl + 28, c: 'quiet', h: 'Base stamp, 16 mm' });
  const lw = Math.round(60 * mmpx), lh = Math.round(20 * mmpx);
  s += rect(P, { x: px[3], y: bl - lh, w: lw, h: lh, bd: hair }) + tx(P, 'VAL', { x: px[3], base: bl + 28, c: 'quiet', h: 'Outline only, 60 x 20 mm' });
  const q = lines(P, 'TEXT', th.brand.spaceLine, a4 ? 460 : L.cb(6, 2).w, { x: a4 ? 40 : L.cb(6, 2).x, base: a4 ? by + bh + 28 + 56 : 146, c: 'ink' });
  return s + q.html;
});

// ---------------------------------------------------------------- 12 misuse. Layout: three don'ts, unequal
export const misuse = page('wax', (P, L) => {
  const th = P.theme, a4 = L.a4, M = th.misuse;
  const big = a4 ? { x: 40, y: 110, w: 714, h: 440 } : { x: 40, y: 120, w: 588, h: 400 };
  const lw = 435, lh = 145;
  let s = rect(P, { x: big.x, y: big.y, w: big.w, h: big.h, bg: C.waxRaised, bd: P.T.hair, st: 'overflow:hidden;', html: label(P, Math.round((big.w - lw) / 2), Math.round((big.h - lh) / 2), lw, { no: 'No. 4', scent: 'Smoke', vals: valsOf('M', 1127, '27.11.26') }) + cross(P, big.w, big.h) });
  const cap = (x, y, i, text) => tx(P, 'VAL', { x, base: y, c: 'quiet', h: `0${i}` }) + tx(P, 'TEXT', { x: x + 32, base: y, c: 'ink', h: text });
  s += cap(big.x, big.y + big.h + 40, 1, th.brand.misuseNotes[0]);
  const sm = a4 ? [{ x: 40, y: 690, w: 346, h: 250 }, { x: 408, y: 690, w: 346, h: 250 }] : [{ ...L.cb(5, 3), y: 120, h: 180 }, { ...L.cb(5, 3), y: 340, h: 180 }];
  const ins1 = tx(P, 'D2', { x: 28, base: Math.round(sm[0].h / 2 + 26), size: 72, c: C.wax, h: 'CULLET' }) + cross(P, sm[0].w, sm[0].h);
  s += rect(P, { x: sm[0].x, y: sm[0].y, w: sm[0].w, h: sm[0].h, bg: C.bottle, st: 'overflow:hidden;', html: ins1 });
  const tw = a4 ? 330 : 380, tlw = Math.round(tw * 0.82), th2 = 460, ty = Math.round(sm[1].h / 2 - (0.62 * th2 - tlw / 6) - tlw / 6);
  const ins2 = tumbler(P, Math.round((sm[1].w - tw) / 2), ty, tw, th2, { glass: M.wrong, label: { no: 'No. 3', scent: 'Clay', vals: valsOf('M', 1129, '29.11.26') } }) + cross(P, sm[1].w, sm[1].h);
  s += rect(P, { x: sm[1].x, y: sm[1].y, w: sm[1].w, h: sm[1].h, bg: C.waxRaised, bd: P.T.hair, st: 'overflow:hidden;', html: ins2 });
  s += cap(sm[0].x, sm[0].y + sm[0].h + 30, 2, th.brand.misuseNotes[1]);
  s += cap(sm[1].x, sm[1].y + sm[1].h + 30, 3, th.brand.misuseNotes[2]);
  return s;
});

// ---------------------------------------------------------------- photograph and mockup pages not built in run A: framed slots in their final places
const SL = {
  imagery: { gk: 'wax', wide: [['p3', 40, 96, 741, 494, 'The candle at home at night'], ['p1', 805, 96, 435, 290, 'P1 crop'], ['p2', 805, 410, 282, 188, 'P2 crop']], a4: [['p3', 40, 100, 714, 476, 'The candle at home at night'], ['p1', 40, 616, 346, 240, 'P1 crop'], ['p2', 408, 616, 346, 240, 'P2 crop']] },
  'open-use': { gk: 'bottle', wide: [['p2', 0, 0, 1280, 720, 'The Saturday refill counter']], a4: [['p2', 0, 0, 794, 1123, 'The Saturday refill counter']] },
  digital: { gk: 'wax', wide: [['m1', 40, 40, 588, 680, 'The product page on a phone in hand']], a4: [['m1', 40, 80, 714, 960, 'The product page on a phone in hand']] },
  print: { gk: 'bottle', wide: [['m3', 0, 0, 760, 720, 'Label, refill box and care card']], a4: [['m3', 0, 0, 794, 760, 'Label, refill box and care card']] },
  social: { gk: 'wax', wide: [['m2', 805, 40, 435, 600, 'A phone on the bench, the Saturday post']], a4: [['m2', 40, 100, 714, 760, 'A phone on the bench, the Saturday post']] },
};
export const slotPage = (id) => page(SL[id].gk, (P, L) => {
  let s = SL[id][L.a4 ? 'a4' : 'wide'].map(([i, x, y, w, h, lb]) => slot(P, { id: i, x, y, w, h, label: lb })).join('');
  if (id === 'open-use') s += tx(P, 'D2', { x: 40, base: L.a4 ? 1060 : 640, c: C.wax, h: 'In use' });
  return s;
}, { head: true });
