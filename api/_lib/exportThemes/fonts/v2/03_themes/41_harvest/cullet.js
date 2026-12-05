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
const cross = (P, w, h, col = C.soot) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="position:absolute;left:0;top:0"><line x1="0" y1="0" x2="${w}" y2="${h}" stroke="${col}" stroke-width="3"/></svg>`;

// ---------------------------------------------------------------- 1 cover. Layout: label on the glass
export const cover = page('bottle', (P, L) => {
  const th = P.theme, B = th.brand, a4 = L.a4;
  // the wordmark runs the full text width at both sizes; the supporting line sits in the band under it, the label at the foot
  const size = fitSize(th, 'd', 700, 'cullet', a4 ? 714 : 1200, 0);
  let s = wordmark(P, { x: 40, base: a4 ? 420 : 430, size, c: P.T.ink }).html;
  const lw = labelW(P, a4 ? 8 : 4), lx = L.W - 40 - lw, ly = L.H - 40 - Math.round(lw / 3);
  s += label(P, lx, ly, lw, { no: 'No. 1', scent: 'Visual guidelines', vals: `${B.edition.n}   ${B.edition.date}   ${P.ctx.total} pages` });
  const sup = B.supports[0].t;
  s += lines(P, a4 ? 'D2' : 'D3', sup, a4 ? 640 : 350, a4 ? { x: 40, base: 640, c: P.T.quiet } : { x: 40, base: 620, c: P.T.quiet }).html;
  return s;
}, { head: false });

// ---------------------------------------------------------------- 2 contents. Layout: shelf list
export const contents = page('wax', (P, L) => {
  const th = P.theme, B = th.brand, secs = P.ctx.sections, a4 = L.a4;
  let s = '';
  const tw = a4 ? 714 : 282;
  const h1 = lines(P, 'D3', "What's in the glass", tw, { x: 40, base: a4 ? 160 : 156, c: 'ink' });
  s += h1.html + lines(P, 'TEXT', B.contentsLead.replace('Seven', ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'][secs.length] || 'Seven'), a4 ? 460 : tw, { x: 40, base: h1.last + 52, c: 'quiet' }).html;
  const free = secs.length < 6, y0 = a4 ? 320 : 120, rh = free ? Math.min(a4 ? 250 : 190, Math.floor((L.H - 40 - y0) / secs.length)) : (a4 ? 88 : 72), hf = Math.round(rh / 2), nx = a4 ? 40 : L.cb(3, 1).x, dx = L.cb(5, 1).x;
  secs.forEach((sec, i) => {
    const y = y0 + i * rh;
    s += hr(P, nx, y, L.R - nx);
    s += tx(P, 'D3', { x: nx, base: y + (a4 ? hf : hf + 10), c: 'ink', h: sec.name });
    s += tx(P, 'SMALL', { x: a4 ? nx : dx, base: a4 ? y + hf + 26 : y + hf + 8, c: 'quiet', h: B.sectionNotes[sec.key] });
    s += tx(P, 'VAL', { right: L.R, base: a4 ? y + hf : y + hf + 8, c: 'quiet', h: sec.from === sec.to ? String(sec.from) : `${sec.from} to ${sec.to}` });
  });
  s += hr(P, nx, y0 + secs.length * rh, L.R - nx);
  return s;
});

// ---------------------------------------------------------------- stand-in drawings for slots (p03, p04, p10)
// Flat fills in the brand's own colours; each gives way to the photograph the moment <id>.webp is on disk (slot() in tokens.js).
// Drawn in the frame's own coordinates inside a clip, so a drawing never runs past its slot.
const qq = (P, x, y, w, h, bg, st) => rect(P, { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), bg, st });
export const clipTo = (P, f, inner) => rect(P, { x: f.x, y: f.y, w: f.w, h: f.h, st: 'overflow:hidden;', html: inner });
const rim = () => mix(C.bottle, C.glass, 0.55);
// a tumbler with a glass-edge outline, so Bottle still reads on a dark ground
const glassAt = (P, x, y, w, h, o) => tumbler(P, Math.round(x), Math.round(y), Math.round(w), Math.round(h), o) + rect(P, { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), bd: rim(), bw: 2, st: 'border-radius:0 0 4px 4px;' });
const lab = (no, scent, sz, batch, date) => ({ no, scent, vals: valsOf(sz, batch, date) });
const kOf = (w) => Math.round(w * 0.82) / 588;
// p03: the pour. A high window, a jug tipped over a tumbler on the bench, a thin wax stream, a hand on the handle, labelled glass cooling.
const pourScene = (P, f, a4) => {
  const w = f.w, h = f.h, u = Math.min(w / 781, h / 720), j = 0.9 * u, bench = Math.round(h * 0.83);
  const tw = 220 * u, th = 250 * u, cx = Math.round(w * (a4 ? 0.56 : 0.69)), ty = bench - th, lipY = Math.round(ty - 90 * u);
  const skin = mix(C.pink, C.smoke, 0.5), ww = Math.round(200 * u), wh = Math.round(150 * u), wx = a4 ? 40 : 24, wy = a4 ? 100 : 28;
  let d = qq(P, wx, wy, ww, wh, C.smoke) + qq(P, wx + 8, wy + 8, ww - 16, wh - 16, mix(C.wax, C.glass, 0.4)) + qq(P, wx + ww / 2 - 3, wy + 8, 6, wh - 16, C.smoke) + qq(P, wx + 8, wy + wh / 2 - 3, ww - 16, 6, C.smoke);
  d += qq(P, 0, bench, w, h - bench, mix(C.bottle, C.soot, 0.45)) + qq(P, 0, bench, w, 5, C.glass);
  d += glassAt(P, w * 0.07, bench - 190 * u, 170 * u, 190 * u, { label: lab('No. 1', 'Fig leaf', 'L', 1124, '24.11.26'), k: kOf(Math.round(170 * u)) });
  d += glassAt(P, w * 0.07 + 190 * u, bench - 150 * u, 130 * u, 150 * u, { label: lab('No. 2', 'Hinoki', 'M', 1131, '01.12.26'), k: kOf(Math.round(130 * u)) });
  d += glassAt(P, w - 24 - 100 * u, bench - 115 * u, 100 * u, 115 * u, {});
  d += glassAt(P, cx - tw / 2, ty, tw, th, {});
  // the pour: wax already in the tumbler to a third of the way up, and a stream that is thick at the lip and thins as it falls onto it
  const pool = Math.round(ty + th * 0.42), sx0 = Math.round(cx - 28 * u), sh = pool - lipY, sw = Math.round(56 * u), mid = sw / 2;
  d += qq(P, cx - tw / 2 + 3, pool, tw - 6, ty + th - pool, mix(C.wax, C.glass, 0.3)) + qq(P, cx - tw / 2 + 3, pool, tw - 6, 3, C.wax);
  d += rect(P, { x: sx0, y: lipY, w: sw, h: sh, html: `<svg width="${sw}" height="${sh}" viewBox="0 0 ${sw} ${sh}" style="overflow:visible"><path d="M ${mid - 15 * u} 0 C ${mid - 12 * u} ${sh * 0.45} ${mid - 7 * u} ${sh * 0.7} ${mid - 7 * u} ${sh} L ${mid + 7 * u} ${sh} C ${mid + 7 * u} ${sh * 0.7} ${mid + 12 * u} ${sh * 0.45} ${mid + 15 * u} 0 Z" fill="${C.wax}"/></svg>` });
  d += qq(P, cx - 34 * u, pool - 3, 68 * u, 6, C.wax, 'border-radius:3px;');
  // the jug, drawn upright with its spout at the pivot, then tipped 65 degrees
  const jb = (x, y, a, b, bg, st) => qq(P, x * j, y * j, a * j, b * j, bg, st);
  const jug = jb(0, 0, 200, 140, C.wax, 'border-radius:0 0 12px 12px;') + jb(-16, 0, 20, 12, C.wax) + rect(P, { x: Math.round(190 * j), y: Math.round(24 * j), w: Math.round(60 * j), h: Math.round(90 * j), bd: C.wax, bw: Math.round(16 * j), st: 'border-radius:0 40px 40px 0;' });
  d += rect(P, { x: cx, y: lipY, w: 0, h: 0, st: 'transform:rotate(-65deg);transform-origin:0 0;', html: jug });
  // the hand on the handle: a fist, and a forearm running off the top right of the frame
  const hx = cx + 156 * j, hy = lipY - 170 * j;
  d += rect(P, { x: Math.round(hx), y: Math.round(hy), w: 0, h: 0, st: 'transform:rotate(-38deg);transform-origin:0 0;', html: qq(P, 10 * j, -40 * j, 520 * j, 80 * j, skin, `border-radius:${Math.round(40 * j)}px;`) + qq(P, -34 * j, -38 * j, 96 * j, 76 * j, skin, `border-radius:${Math.round(26 * j)}px;`) + [0, 1, 2].map((i) => qq(P, (-26 + i * 28) * j, 24 * j, 24 * j, 62 * j, skin, `border-radius:${Math.round(12 * j)}px;`)).join('') });
  return d;
};
// p10: the base stamp. A tumbler on its side seen from the base, the stamp pressed into the glass, standing on the bench.
const baseScene = (P, f) => {
  const w = f.w, h = f.h, bench = h - 36, r = Math.round(Math.min((w - 80) / 3.6, (bench - 100) / 2.25)), cyF = bench - r, cxF = Math.round(w / 2 + 0.8 * r), bx = cxF - Math.round(1.6 * r), by = cyF - Math.round(0.25 * r);
  const side = mix(C.bottle, C.glass, 0.32), face = C.bottle, ink = C.wax;
  let d = qq(P, 0, bench, w, h - bench, mix(C.bottle, C.soot, 0.4)) + qq(P, 0, bench, w, 3, C.glass);
  const svg = `<line x1="${bx}" y1="${by}" x2="${cxF}" y2="${cyF}" stroke="${side}" stroke-width="${2 * r}" stroke-linecap="round"/><circle cx="${cxF}" cy="${cyF}" r="${r}" fill="${face}" stroke="${rim()}" stroke-width="3"/><circle cx="${cxF}" cy="${cyF}" r="${Math.round(r * 0.9)}" fill="none" stroke="${mix(C.bottle, C.glass, 0.25)}" stroke-width="2"/>`;
  d += rect(P, { x: 0, y: 0, w, h, html: `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${svg}</svg>` });
  // the pour code, set big along the side of the glass in the batch number's mono (the face circle covers the right of the body, so it sits left of it)
  const cs = Math.floor((1.45 * r) / 2.4), cw = wordPath(P.theme, String(P.theme.brand.pourCode || 1127), cs, { f: 'm', wt: 400, ls: 0 }), cyT = Math.round(cyF - 0.35 * cs);
  d += rect(P, { x: Math.round(bx - 0.95 * r), y: cyT - cs + Math.round(0.7 * cs), w: Math.round(cw.w), h: cs, html: `<svg width="${cw.w.toFixed(1)}" height="${cs}" viewBox="0 0 ${cw.w.toFixed(1)} ${cs}" style="overflow:visible"><path d="${cw.d}" fill="${C.wax}"/></svg>` });
  const sd = Math.round(r * 1.7);
  d += rect(P, { x: cxF - sd / 2, y: cyF - sd / 2, w: sd, h: sd, html: stamp(P.theme, sd, ink, { arc: P.theme.brand.stampArc }) });
  return d;
};

// ---------------------------------------------------------------- open-glass (was open-brand). Layout: the pour, bleeding off the top, right and foot
// The divider hook draws it for the id open-glass; the title is the section's name.
export const openGlass = page('bottle', (P, L) => {
  let s = '';
  if (!L.a4) {
    const f = { x: 499, y: 0, w: 781, h: 720 };
    s += slot(P, { id: 'p1', ...f, label: 'The pour: hands, jug and the wax stream, one high window at left', nocap: true, pos: '50% 50%', draw: () => clipTo(P, f, pourScene(P, f, false)) });
    // the name sits on the left foot; it wraps in the 440 px left of the photograph, and the last line stays on baseline 640
    const n = lines(P, 'D2', P.ctx.title, 440, { x: 40, base: 640, c: 'ink' }).n;
    s += lines(P, 'D2', P.ctx.title, 440, { x: 40, base: 640 - (n - 1) * 72, c: 'ink' }).html + pageRows(P, 40, 112, 26, 'quiet');
  } else {
    const f = { x: 0, y: 500, w: 794, h: 623 };
    s += slot(P, { id: 'p1', ...f, label: 'The pour: hands, jug and the wax stream', nocap: true, draw: () => clipTo(P, f, pourScene(P, f, true)) });
    s += tx(P, 'D2', { x: 40, base: 420, c: 'ink', h: P.ctx.title }) + pageRows(P, 40, 112, 26, 'quiet');
  }
  return s;
});

// ---------------------------------------------------------------- 4 who. Layout: statement and four facts
export const who = page('wax', (P, L) => {
  const B = P.theme.brand, a4 = L.a4;
  const st = lines(P, 'D2', B.statement, a4 ? 714 : L.cb(0, 7).w, { x: 40, base: a4 ? 170 : 160, c: 'ink' });
  let s = st.html;
  // the facts keep to the left; one Large tumbler stands at true size on the right, bleeding off the foot
  const pos = a4 ? [[40, 346, 360], [408, 346, 360], [40, 346, 540], [408, 346, 540]] : [[40, 340, 372], [420, 340, 372], [40, 340, 538], [420, 340, 538]];
  B.facts.forEach(([k, v], i) => {
    const [x, w, y] = pos[i];
    s += hr(P, x, y, w);
    s += tx(P, 'SMALL', { x, base: y + 30, c: 'quiet', h: k });
    s += lines(P, 'TEXT', v, w, { x, base: y + 62, c: 'ink' }).html;
  });
  const tw = 454, thh = 378, tx0 = L.R - tw, ty0 = L.H - 40 - thh;
  s += glassAt(P, tx0, ty0, tw, thh, { label: lab('No. 1', 'Fig leaf', 'L', 1124, '24.11.26'), k: kOf(tw) });
  if (!a4) s += tx(P, 'VAL', { x: tx0, base: ty0 - 16, c: 'quiet', h: 'Large, 120 x 100 mm' });
  else {
    s += tx(P, 'SMALL', { x: 40, base: 822, c: 'quiet', h: 'Three sizes' });
    [['S', '140 g', '30 h'], ['M', '300 g', '60 h'], ['L', '600 g', '110 h']].forEach(([n, g, hh], i) => {
      const y = 840 + i * 48;
      s += hr(P, 40, y, 230) + tx(P, 'VAL', { x: 40, base: y + 30, c: 'ink', h: n }) + tx(P, 'VAL', { x: 76, base: y + 30, c: 'quiet', h: g }) + tx(P, 'VAL', { right: 270, base: y + 30, c: 'quiet', h: hh });
    });
    s += hr(P, 40, 984, 230) + tx(P, 'VAL', { x: 40, base: 1014, c: 'quiet', h: 'Large, 120 x 100 mm' });
  }
  return s;
});

// ---------------------------------------------------------------- 5 lines. Layout: line over label
export const linesPage = page('bottle', (P, L) => {
  const th = P.theme, B = th.brand, a4 = L.a4;
  const parts = ['Keep the glass.', "We'll refill it."];
  let s = '', last;
  // 164 apart, not the 144 of the step: Newsreader's g (below the baseline) and l (above the x-height) would otherwise touch across the two lines
  // A4 is the same ratio (116 apart for size 112)
  parts.forEach((p, i) => { s += tx(P, 'D1', { x: 40, base: a4 ? 200 + i * 116 : 228 + i * 164, c: 'ink', h: p }); });
  const lw = labelW(P, a4 ? 4 : 3), lx = L.W - 40 - lw, ly = a4 ? 940 : 535;
  s += label(P, lx, ly, lw, { no: 'No. 2', scent: 'Hinoki', vals: valsOf('S', 1131, '01.12.26') });
  const sx = 40, sw = a4 ? 346 : 588, b0 = a4 ? 1000 : 584;
  const s1 = lines(P, 'TEXT', B.supports[0].t, sw, { x: sx, base: b0, c: 'quiet' }); s += s1.html;
  s += lines(P, 'TEXT', B.supports[1].t, sw, { x: sx, base: s1.last + 40, c: 'quiet' }).html;
  return s;
});

// ---------------------------------------------------------------- 6 voice. Layout: counter exchange
export const voice = page('wax', (P, L) => {
  const B = P.theme.brand, a4 = L.a4;
  let s = tx(P, 'TEXT', { x: 40, base: a4 ? 140 : 136, c: 'quiet', h: B.exchange.q });
  // the answer is the page's one big line (D2); the four rules answer it in D3
  s += lines(P, 'D2', B.exchange.a, a4 ? 714 : 560, { x: 40, base: a4 ? 240 : 230, c: 'ink' }).html;
  const b = L.cb(4, 4), x = a4 ? 40 : b.x, w = a4 ? 714 : b.w, y0 = a4 ? 460 : 120, pitch = a4 ? 150 : 130;
  B.voice.forEach((v, i) => {
    const y = y0 + i * pitch;
    s += hr(P, x, y, w);
    s += tx(P, 'D3', { x, base: y + 48, c: 'ink', h: v.t });
    s += tx(P, 'SMALL', { x, base: y + 78, c: 'quiet', h: v.ex });
  });
  s += hr(P, x, y0 + B.voice.length * pitch, w);
  return s;
});

// ---------------------------------------------------------------- words (merged from voice + words). Layout: four rules, then the three-column swap
// The first id survives: the four voice rules sit across the top (each a name and an example), the write / not / because table runs under them.
export const words = page('wax', (P, L) => {
  const B = P.theme.brand, W = B.words, V = B.voice, a4 = L.a4;
  let s = '';
  // the four rules: four columns on 16:9, two by two on A4. Each column's height comes from its own wrapped lines;
  // the A4 second row starts under the taller column of the first.
  const cw = a4 ? 346 : 285, rowBot = [0, 0];
  V.forEach((v, i) => {
    const row = a4 && i >= 2 ? 1 : 0, x = a4 ? 40 + (i % 2) * 368 : 40 + i * 305, y = !a4 ? 64 : row ? rowBot[0] + 36 : 100;
    s += hr(P, x, y, cw);
    const t1 = lines(P, 'D3', v.t, cw, { x, base: y + 44, c: 'ink' });
    const t2 = lines(P, 'SMALL', v.ex, cw, { x, base: t1.last + 28, c: 'quiet' });
    s += t1.html + t2.html;
    rowBot[row] = Math.max(rowBot[row], t2.last);
  });
  const bot = a4 ? rowBot[1] : rowBot[0];
  if (!a4) {
    const cols = [[0, 3], [3, 3], [6, 2]].map(([c, n]) => L.cb(c, n)), tag = ['Write', 'Not', 'Because'], ty = bot + 48;
    cols.forEach((c, j) => { s += tx(P, 'SMALL', { x: c.x, base: ty, c: 'quiet', h: tag[j] }); });
    let y = ty + 16;
    W.forEach((r) => {
      s += hr(P, 40, y, 1200);
      const a = lines(P, 'D3', r.write, 435, { x: cols[0].x, base: y + 40, c: 'ink' }), b = lines(P, 'TEXT', r.not, 435, { x: cols[1].x, base: y + 38, c: 'quiet' }), c = lines(P, 'SMALL', r.why, 282, { x: cols[2].x, base: y + 36, c: 'ink' });
      s += a.html + b.html + c.html;
      y = Math.max(a.last, b.last, c.last) + 28;
    });
    s += hr(P, 40, y, 1200);
  } else {
    let y = bot + 44;
    W.forEach((r) => {
      s += hr(P, 40, y, 714);
      const w = lines(P, 'D3', r.write, 714, { x: 40, base: y + 44, c: 'ink' });
      s += w.html + tx(P, 'TEXT', { x: 40, base: w.last + 36, c: 'quiet', h: `Not: ${r.not}` }) + tx(P, 'SMALL', { x: 40, base: w.last + 66, c: 'ink', h: `Because: ${r.why}` });
      y = w.last + 66 + 24;
    });
    s += hr(P, 40, y, 714);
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
  // The guide lines run past the wordmark and the labels sit at their right ends: Newsreader's c and u rise above the x-height line,
  // so a label above its line at the left would sit on the letters.
  const lead = 130, right = a4 ? 754 : 930;
  const size = fitSize(th, 'd', 700, 'cullet', a4 ? 714 - lead : 741, 0), x0 = 40, base = a4 ? 380 : 420;
  const xh = Math.round(xHeight(th, 'd', 700) * size), asc = Math.round((font.charToGlyph('l').getBoundingBox().y2 / u) * size);
  const cons = mix(C.seam, C.soot, 0.3);
  let s = '';
  [[base, 'baseline'], [base - xh, `x-height ${xh} px`], [base - asc, `ascender ${asc} px`]].forEach(([y, k], i) => {
    s += rect(P, { x: x0, y, w: right - x0, h: 1, bg: cons });
    s += tx(P, 'VAL', { right, base: i ? y - 8 : y + 22, c: 'quiet', h: k });
  });
  s += wordmark(P, { x: x0, base, size, c: P.T.ink }).html;
  // the two l's are the glass walls: measure the gap between their stems
  let x = 0, prev = null, xs = [];
  [...'cullet'].forEach((ch) => { const g = font.charToGlyph(ch); if (prev) x += (font.getKerningValue(prev, g) / u) * size; xs.push([ch, x, g]); x += (g.advanceWidth / u) * size - 0.03 * size; prev = g; });
  const ls = xs.filter((q) => q[0] === 'l'), bb = (g) => g.getBoundingBox();
  const r1 = x0 + ls[0][1] + (bb(ls[0][2]).x2 / u) * size, l2 = x0 + ls[1][1] + (bb(ls[1][2]).x1 / u) * size, gy = base - asc - 28;
  s += rect(P, { x: r1, y: gy, w: l2 - r1, h: 1, bg: cons }) + vline(P, r1, gy - 6, 12, cons) + vline(P, l2, gy - 6, 12, cons);
  s += tx(P, 'VAL', { x: r1, base: gy - 14, c: 'ink', h: `wall gap ${((l2 - r1) / xh).toFixed(2)} x` });
  const cap = lines(P, 'TEXT', th.brand.markNote[0], a4 ? 714 : 600, { x: x0, base: a4 ? 520 : 570, c: 'ink' });
  s += cap.html;
  // the base stamp at 240 px (16:9) or 360 px (A4), with its construction as ratios of the diameter d (the values stamp() draws with)
  const sd = a4 ? 360 : 240, sb = a4 ? { x: 40, y: 650 } : { x: L.cb(6, 1).x, y: 150 }, cx = a4 ? 440 : sb.x, cw = a4 ? 314 : 282;
  s += rect(P, { x: sb.x, y: sb.y, w: sd, h: sd, html: stamp(th, sd, P.T.ink, { arc: th.brand.stampArc }) });
  const nt = lines(P, 'TEXT', th.brand.markNote[1], cw, { x: cx, base: a4 ? sb.y + 40 : sb.y + sd + 40, c: 'ink' });
  s += nt.html;
  const ry = nt.last + (a4 ? 40 : 36), rp = a4 ? 40 : 34;
  [['diameter', '1 d'], ['ring', '0.03 d'], ['wordmark', '0.62 d wide'], ['arc text', '0.36 d radius']].forEach(([k, v], i) => {
    const y = ry + i * rp;
    s += hr(P, cx, y, cw) + tx(P, 'VAL', { x: cx, base: y + rp - 12, c: 'quiet', h: k }) + tx(P, 'VAL', { right: cx + cw, base: y + rp - 12, c: 'ink', h: v });
  });
  s += hr(P, cx, ry + 4 * rp, cw);
  return s;
});

// ---------------------------------------------------------------- 10 versions. Layout: where it lives
export const versions = page('bottle', (P, L) => {
  const th = P.theme, a4 = L.a4, B = th.brand;
  const lb = a4 ? { x: 40, w: 714, y: 150 } : { x: 40, w: labelW(P, 4), y: 140 };
  const lh = Math.round(lb.w / 3), mm = adv(th, 'd', 700, 'cullet', 18, 0) / (lb.w / 90);
  let s = label(P, lb.x, lb.y, lb.w, { no: 'No. 1', scent: 'Fig leaf', vals: valsOf('L', 1124, '24.11.26') });
  s += tx(P, 'VAL', { x: lb.x, base: lb.y + lh + 16 + 12, c: 'quiet', h: `Label, 90 x 30 mm, wordmark ${mm.toFixed(0)} mm wide` });
  // the web bar is set as wide as the label, so the two read at one scale; the stamp panel takes the right (16:9) or the foot (A4)
  const bw = lb.w, bx = 40, by = a4 ? 470 : 450, bh = Math.round(56 * bw / 390), wmS = Math.round(18 * bw / 390);
  s += rect(P, { x: bx, y: by, w: bw, h: bh, bg: C.wax });
  const wm = wordmark(P, { x: bx + Math.round(14 * bw / 390), base: by + bh / 2 + Math.round(wmS * 0.33), size: wmS, c: C.soot });
  s += wm.html + tx(P, 'TEXT', { right: bx + bw - Math.round(14 * bw / 390), base: by + bh / 2 + 6, c: C.soot, h: 'Bag (1)' });
  s += tx(P, 'VAL', { x: bx, base: by + bh + 28, c: 'quiet', h: `Web bar, wordmark ${Math.round(wm.w * 390 / bw)} px wide` });
  const m3 = a4 ? { x: 40, y: 660, w: 714, h: 350 } : { ...L.cb(4, 4), y: 140, h: by + bh - 140 };
  s += slot(P, { id: 'm3', ...m3, label: 'A tumbler on its side, the base stamp pressed into the glass, the pour code along the side', nocap: true, draw: () => clipTo(P, m3, baseScene(P, m3)) });
  s += tx(P, 'VAL', { x: m3.x, base: m3.y + m3.h + 28, c: 'quiet', h: 'Base stamp, 24 mm' });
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
  // minimum sizes at true size (96 dpi: 1 mm = 3.78 px), standing on a ruled strip of Wax paper with a millimetre scale
  const mmpx = 96 / 25.4, y0 = a4 ? 720 : 504, sh = a4 ? 230 : 176, bl = y0 + sh - 48, sw = L.R - 40, ink = C.soot;
  const px = a4 ? [64, 208, 352, 496] : [64, 274, 484, 694];
  s += tx(P, 'SMALL', { x: 40, base: y0 - 14, c: 'quiet', h: 'Smallest sizes, at true size on a 1 mm ruler' });
  s += rect(P, { x: 40, y: y0, w: sw, h: sh, bg: C.wax });
  let tk = '';
  for (let i = 0; i * mmpx <= sw - 1; i++) { const len = i % 10 === 0 ? 16 : i % 5 === 0 ? 10 : 5, xx = (i * mmpx).toFixed(2); tk += `<line x1="${xx}" y1="0" x2="${xx}" y2="${len}" stroke="${ink}" stroke-width="1"/>`; }
  s += rect(P, { x: 40, y: y0, w: sw, h: 18, html: `<svg width="${sw}" height="18" viewBox="0 0 ${sw} 18">${tk}</svg>` });
  const lastMm = Math.floor((sw - 60) / mmpx / 10) * 10;
  for (let i = 0; i <= lastMm; i += 10) s += tx(P, 'VAL', { x: Math.round(40 + i * mmpx + 4), base: y0 + 34, c: C.smoke, h: i === lastMm ? `${i} mm` : String(i) });
  s += wordmark(P, { x: px[0], base: bl, size: Math.round(48 / adv(th, 'd', 700, 'cullet', 1, 0)), c: ink }).html;
  s += tx(P, 'VAL', { x: px[0], base: bl + 28, c: C.smoke, h: 'Wordmark, 48 px' });
  s += wordmark(P, { x: px[1], base: bl, size: Math.round(10 * mmpx / adv(th, 'd', 700, 'cullet', 1, 0)), c: ink }).html;
  s += tx(P, 'VAL', { x: px[1], base: bl + 28, c: C.smoke, h: 'Wordmark, 10 mm' });
  s += rect(P, { x: px[2], y: bl - Math.round(16 * mmpx), w: Math.round(16 * mmpx), h: Math.round(16 * mmpx), html: stamp(th, Math.round(16 * mmpx), ink) });
  s += tx(P, 'VAL', { x: px[2], base: bl + 28, c: C.smoke, h: 'Base stamp, 16 mm' });
  const lw = Math.round(60 * mmpx), lh = Math.round(20 * mmpx);
  s += rect(P, { x: px[3], y: bl - lh, w: lw, h: lh, bd: ink }) + tx(P, 'VAL', { x: px[3], base: bl + 28, c: C.smoke, h: 'Outline only, 60 x 20 mm' });
  const q = lines(P, 'TEXT', th.brand.spaceLine, a4 ? 460 : L.cb(6, 2).w, { x: a4 ? 40 : L.cb(6, 2).x, base: a4 ? by + bh + 28 + 56 : 146, c: 'ink' });
  return s + q.html;
});

// ---------------------------------------------------------------- 12 misuse. Layout: three don'ts, unequal
export const misuse = page('wax', (P, L) => {
  const th = P.theme, a4 = L.a4, M = th.misuse;
  const big = a4 ? { x: 40, y: 110, w: 714, h: 440 } : { x: 40, y: 120, w: 588, h: 480 };
  const lw = 435, lh = 145;
  let s = rect(P, { x: big.x, y: big.y, w: big.w, h: big.h, bg: C.waxRaised, bd: P.T.hair, st: 'overflow:hidden;', html: label(P, Math.round((big.w - lw) / 2), Math.round((big.h - lh) / 2), lw, { no: 'No. 4', scent: 'Smoke', vals: valsOf('M', 1127, '27.11.26') }) + cross(P, big.w, big.h) });
  const cap = (x, y, i, text) => tx(P, 'VAL', { x, base: y, c: 'quiet', h: `0${i}` }) + tx(P, 'TEXT', { x: x + 32, base: y, c: 'ink', h: text });
  s += cap(big.x, big.y + big.h + (a4 ? 40 : 30), 1, th.brand.misuseNotes[0]);
  const sm = a4 ? [{ x: 40, y: 690, w: 346, h: 250 }, { x: 408, y: 690, w: 346, h: 250 }] : [{ ...L.cb(5, 3), y: 120, h: 210 }, { ...L.cb(5, 3), y: 390, h: 210 }];
  const ins1 = tx(P, 'D2', { x: 28, base: Math.round(sm[0].h / 2 + 26), size: 72, c: C.wax, h: 'CULLET' }) + cross(P, sm[0].w, sm[0].h, C.pink);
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
