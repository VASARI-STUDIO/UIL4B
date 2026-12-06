// Daybook, batch P3 (Pro pages): tag, bags, boxes, trays. Each page branches on theme.source: a customer's book prints its own name, colours and mark,
// with neutral slots in place of Cold Prove's bakery sample (BUILD_SPEC section 8). Four type sizes a page at most (48, 24, 16, 13).
// Mono only on a literal value (a time, a size, a hex or a ratio); every word beside it is Instrument Sans. Four layout families, none shared with earlier pages:
// tag is the folio tag enlarged with its anatomy pinned to it, bags are three elevations standing on one line, boxes are a flat dieline with a folded elevation,
// trays are a production sheet with a rack card clipped to it. The one Jam on tag is the folio tag itself, enlarged (the page draws no second one).
import { t, frame, page, C, demo, ratio, rect, esc, contrast, num, lab } from './tokens.js';
import { cpMark } from './pages3.js';
import { normalise } from '../../08_v2_book/lib/brand/palette.js';
import { faceFor, fitName, wrap, measure } from '../../08_v2_book/lib/brand/fit.js';

const NBSP = ' ';
const TITLES = { tag: `Baked, then best${NBSP}before`, bags: `One ink on${NBSP}the${NBSP}bag`, boxes: `The box, cut and${NBSP}folded`, trays: `The bake sheet at${NBSP}05:00` };
const NEUTRAL = { tag: 'The folio tag', bags: 'Bags', boxes: 'Boxes', trays: 'Production sheets' };
const title = (th, id) => (th.source ? NEUTRAL[id] : TITLES[id]);
// Anybody 800 at the wide cut runs about 44 px a character: a rough count of the lines a headline takes in w px
const est = (s, w, k = 44) => { let n = 1, cur = 0; for (const word of s.split(' ')) { const l = (cur ? cur + 1 : 0) + word.length; if (cur && l * k > w) { n++; cur = word.length; } else cur = l; } return n; };
const head = (P, th, id, w) => t(P, { f: 'd', x: P.g.margin, y: 56, w, size: 48, line: 52, c: C.rye, h: title(th, id) });
const pal = (th) => normalise(th.colours);
const abs = (x, y, w, h, html, st = '') => `<div class="a" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${st}">${html}</div>`;
const svgBox = (P, x, y, w, h, inner) => rect(P, { x, y, w, h, html: `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block;overflow:visible">${inner}</svg>` });
const dashed = (w, h, c) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block"><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" fill="none" stroke="${c}" stroke-dasharray="5 4"/></svg>`;
const drawMark = (th, h, fg, id) => (th.source ? `<div data-nocheck>${th.hooks.mark(h, fg, fg, id).replace('<svg ', '<svg data-role="mark" ')}</div>` : cpMark(h, fg, true));
const markW = (th, h) => (th.source ? h : h * 3);
const pin = (P, x, y, n) => rect(P, { x, y, w: 24, h: 24, bg: C.rye }) + lab(P, { x, y: y + 3.5, w: 24, ta: 'center', c: C.flour, h: String(n) });
const rule = (P, x, y, w, c = C.rye) => rect(P, { x, y, w, h: 1, bg: c, cls: 'hl' });

// ================================================================== tag
// The folio tag at 3x, pinned: each pin points at a part of the tag and the ledger above names it. Left (wide) or above (A4): the loaf's day on a clock line
// (the two times on the tag are one loaf, 8 h 20 min apart) and the grounds the tag may sit on, each with Jam's ratio. A customer's book swaps the clock for the six parts.
function loafDay(P, th, x, y, w, br) {
  const a4 = P.g.a4, pitch = Math.floor((w - 48) / 10), hx = (h) => x + 24 + (h - 5) * pitch;
  let s = rule(P, x, y, w);
  s += t(P, { x, y: y + 12, size: 16, line: 24, wt: 600, c: C.rye, h: br ? 'The book in six parts' : 'From the oven to best before' });
  if (br) {
    const names = ['Start', 'Foundations', 'Product', 'Places', 'Channels', 'Close'], cw = Math.floor(w / 6), n = P.ctx.secN || 1;
    names.forEach((nm, i) => {
      const on = i + 1 === n;
      s += rect(P, { x: x + i * cw, y: y + 60, w: cw - (i < 5 ? 4 : 0), h: 56, bg: on ? C.rye : C.flour, bd: on ? C.rye : C.fridge4 });
      s += lab(P, { x: x + i * cw, y: y + 60 + 6, w: cw - 4, ta: 'center', c: on ? C.flour : C.rye6, html: `${i + 1}` });
      s += lab(P, { x: x + i * cw, y: y + 60 + 30, w: cw - 4, ta: 'center', c: on ? C.flour : C.rye, h: nm });
    });
    s += t(P, { x, y: y + 132, w, size: 16, line: 24, c: C.rye, h: 'The second line of the tag counts the part the page is in.' });
    return s;
  }
  const bx0 = hx(5 + 40 / 60), bx1 = hx(14), by = y + 76;
  s += t(P, { x: bx0, y: y + 40, size: 16, line: 24, wt: 600, c: C.rye, html: `Baked ${num(P, '05:40')}` });
  s += t(P, { right: bx1, y: y + 40, size: 16, line: 24, wt: 600, c: C.rye, html: `Best before ${num(P, '14:00')}` });
  s += rect(P, { x: bx0, y: y + 66, w: 2, h: 10, bg: C.rye }) + rect(P, { x: bx1 - 2, y: y + 66, w: 2, h: 10, bg: C.rye });
  s += rect(P, { x: bx0, y: by, w: bx1 - bx0, h: 56, bg: C.crumb, bd: C.rye });
  s += t(P, { x: bx0, y: by + 16, w: bx1 - bx0, ta: 'center', size: 16, line: 24, c: C.rye, html: `${num(P, '8 h 20 min')}, oven to best before` });
  for (let h = 5; h <= 15; h++) {
    s += rect(P, { x: hx(h), y: by + 56, w: 1, h: 8, bg: C.rye, cls: 'hl' });
    s += lab(P, { x: hx(h) - pitch / 2, y: by + 70, w: pitch, ta: 'center', c: C.rye6, wt: 400, html: num(P, `${String(h).padStart(2, '0')}:00`) });
  }
  s += rule(P, hx(5), by + 56, hx(15) - hx(5));
  return s;
}

function grounds(P, th, x, y, w, br) {
  const p = br ? pal(th) : null, fillC = contrast(C.jam, P.ground) >= 3 ? C.jam : C.rye, fn = br ? 'The tag' : 'Jam';
  const list = br ? [['ground', C.fridge], ['the light panel', C.flour], ['the ink', C.rye], ['the mid tone', C.crumb]] : [['Fridge', C.fridge], ['Flour', C.flour], ['Rye', C.rye], ['Crumb', C.crumb]];
  void p;
  let s = rule(P, x, y, w);
  s += t(P, { x, y: y + 12, size: 16, line: 24, wt: 600, c: C.rye, h: 'Where it may sit' });
  // A customer's sentence follows the measured verdicts, so the words never contradict the ticks.
  const okOf = (hex) => contrast(fillC, hex) >= 3, or = (a) => a.map(([nm]) => nm).join(' or ');
  const yes = list.filter(([, h]) => okOf(h)), no = list.filter(([, h]) => !okOf(h));
  const brSay = yes.length ? `The tag sits on ${or(yes)}${no.length ? `, never on ${or(no)}` : ''}.` : 'Check the tag colour: it reads on none of these.';
  s += t(P, { x, y: y + 36, w, size: 16, line: 24, c: C.rye, h: br ? brSay : th.rules.say.tagGround });
  const gap = 16, cw = Math.floor((w - 3 * gap) / 4), sy = y + 72;
  let sw = '';
  list.forEach(([nm, hex], i) => {
    const r = contrast(fillC, hex), ok = r >= 3, x0 = x + i * (cw + gap), ink = contrast(C.rye, hex) > contrast(C.flour, hex) ? C.rye : C.flour;
    sw += rect(P, { x: x0, y: sy, w: cw, h: 48, bg: hex, bd: C.rye });
    sw += svgBox(P, x0 + cw - 28, sy + 12, 16, 24, `<path d="${ok ? 'M1 13l5 5L15 5' : 'M2 7l12 12M14 7L2 19'}" stroke="${ink}" stroke-width="2" fill="none"/>`);
    sw += lab(P, { x: x0, y: sy + 56, w: cw, c: C.rye, h: br ? `On ${nm}` : `${fn} on ${nm}` });
    sw += lab(P, { x: x0, y: sy + 73, w: cw, c: C.rye6, wt: 400, html: `${num(P, r.toFixed(2))} ${ok ? 'Yes' : 'No'}` });
  });
  return s + demo('swatch', sw);
}

export const tagPage = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, say = th.rules?.say || {};
  const hw = a4 ? g.inner : 1184, hl = est(title(th, 'tag'), hw), hy = 56 + hl * 52;
  let s = head(P, th, 'tag', hw);
  const tw = 480, tx = g.right - tw, ty = g.footY - 144, py = ty - 40;
  // pins on the tag: the slot, line one's words, the time
  // Cold Prove's three pins sit at fixed spots (slot, words, times). A customer's tag prints its own two lines, so its pins come from the measured lines:
  // pin 1 over the slot, then pins 2 and 3 sit inside the tag's right end, level with the line each names, with a leader from the end of that line's text.
  const pins = br ? [[tx + 14 * (tw / TAG_W), 1]] : [[tx + 54, 1], [tx + 150, 2], [tx + 408, 3]];
  pins.forEach(([px, n]) => { s += rect(P, { x: px, y: py + 24, w: 1, h: 16, bg: C.rye, cls: 'hl' }) + pin(P, px - 12, py, n); });
  let tagIn = '';
  if (br) {
    const face = faceFor(th, 'body', 600), sc = tw / TAG_W, onJam = contrast(C.jam, P.ground) >= 3, fill = onJam ? C.jam : C.rye, ink = onJam ? C.flour : P.ground;
    stampOf(th, ctx.secN).forEach((l, i) => {
      const cy = ty + (16 + 16 * i) * sc, x1 = tx + (30 + measure(l, face, 13, -0.03) / 1.02 + (l.split(' ').length - 1) * 1.3) * sc, bx = tx + tw - 12 - 24;
      tagIn += rect(P, { x: Math.round(x1 + 8), y: Math.round(cy), w: Math.round(bx - x1 - 8), h: 1, bg: ink, cls: 'hl' });
      tagIn += rect(P, { x: bx, y: Math.round(cy - 12), w: 24, h: 24, bg: ink }) + lab(P, { x: bx, y: Math.round(cy - 12) + 3.5, w: 24, ta: 'center', c: fill, h: String(i + 2) });
    });
  }
  const rows = br
    ? [['The slot', 'The bag tie goes through it. It stays at the left end.'], ['Line one', 'The month and year this issue of the book went out.'], ['Line two', 'The part of the book the page is in, counted out of six.']]
    : [['The slot', 'The bag tie goes through it. It stays at the left end.'], ['The words', say.tagOrder], ['The times', say.tagTime]];
  const lead = br ? 'One tag closes every page. It says when the book was issued and which part the page is in.' : 'One loaf, two times: when it came out of the oven and when to eat it by.';
  if (!a4) {
    s += t(P, { x: m, y: 136, w: 640, size: 24, line: 32, c: C.rye, h: lead });
    s += loafDay(P, th, m, 232, 640, br);
    s += grounds(P, th, m, 428, 640, br);
    const rx = tx, rw = tw, rp = 104;
    rows.forEach(([nm, ds], i) => {
      const y = 136 + i * rp;
      s += rule(P, rx, y, rw) + pin(P, rx, y + 12, i + 1);
      s += t(P, { x: rx + 40, y: y + 12, size: 16, line: 24, wt: 600, c: C.rye, h: nm });
      s += t(P, { x: rx + 40, y: y + 40, w: rw - 40, size: 16, line: 24, c: C.rye, h: ds });
    });
  } else {
    s += t(P, { x: m, y: hy + 28, w: g.inner, size: 24, line: 32, c: C.rye, h: lead });
    const ly = hy + 28 + (br ? 3 : 2) * 32 + 28;
    s += loafDay(P, th, m, ly, g.inner, br);
    const ry = ly + 188;
    rows.forEach(([nm, ds], i) => {
      const y = ry + i * 72;
      s += rule(P, m, y, g.inner) + pin(P, m, y + 12, i + 1);
      s += t(P, { x: m + 40, y: y + 12, w: 130, size: 16, line: 24, wt: 600, c: C.rye, h: nm });
      s += t(P, { x: m + 190, y: y + 12, w: g.inner - 190, size: 16, line: 24, c: C.rye, h: ds });
    });
    s += grounds(P, th, m, ry + 3 * 72 + 12, g.inner, br);
  }
  s += tagBig(P, tx, ty, tw) + tagIn;
  return frame(P, s, { tag: false });
});
import { tag, TAG_W, stampOf } from './tokens.js';
const tagBig = (P, x, y, w) => tag(P, { x, y, s: w / TAG_W });

// ================================================================== bags
// Three paper bags in elevation on one line: unequal heights, Rye hairlines for the folds, the mark in Rye. Names and sizes under the line; the spec runs beside (wide) or below (A4).
export const bags = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, say = th.rules?.say || {};
  const k = a4 ? 0.945 : 0.756, base = a4 ? 776 : 592;   // px per mm (about 1:4 on A4, 1:5 wide at 96 dpi) and the standing line
  const list = [
    { nm: br ? 'Tall bag' : 'Baguette bag', w: 120, h: 600, mk: 20, id: 'bg1' },
    { nm: br ? 'Standard bag' : 'Loaf bag', w: 260, h: 420, mk: 36, id: 'bg2', line: true },
    { nm: br ? 'Small bag' : 'Pastry bag', w: 180, h: 230, mk: 24, id: 'bg3' },
  ];
  const gap = a4 ? 72 : 80, tot = list.reduce((a, b) => a + Math.round(b.w * k), 0) + 2 * gap;
  const hw = a4 ? g.inner : 1184;
  let s = head(P, th, 'bags', hw);
  let x = a4 ? m + Math.round((g.inner - tot) / 2) : m + 16;
  const lx0 = x;
  list.forEach((b) => {
    const w = Math.round(b.w * k), h = Math.round(b.h * k), y = base - h, fold = Math.round(h * 0.07), gus = Math.round(w * 0.13), bf = Math.round(w * 0.12);
    s += svgBox(P, x, y, w + 1, h + 1, `<rect x=".5" y=".5" width="${w}" height="${h}" fill="${C.flour}" stroke="${C.rye}"/><path d="M.5 ${fold}H${w}M.5 ${h - bf}H${w}M${gus} ${fold}V${h - bf}M${w - gus} ${fold}V${h - bf}" stroke="${C.rye}" stroke-width="1" fill="none"/>`);
    const mh = br ? Math.min(w * 0.4, b.mk * 1.6) : b.mk * (a4 ? 1.2 : 1), mw = markW(th, mh);
    s += rect(P, { x: x + Math.round((w - mw) / 2), y: y + fold + Math.round(h * 0.1), w: mw, h: mh, html: drawMark(th, mh, C.rye, b.id) });
    if (b.line) s += t(P, { x: x + gus + 6, y: y + fold + Math.round(h * 0.1) + mh + 16, w: w - 2 * gus - 12, ta: 'center', size: 13, line: 17, wt: 600, c: C.rye, h: br ? (th.brand.line || '') : `Dough cold-proved for${NBSP}7${NBSP}hours.` });
    s += t(P, { x, y: base + 12, w: Math.max(w, 140), size: 16, line: 24, wt: 600, c: C.rye, h: b.nm });
    s += lab(P, { x, y: base + 36, w: Math.max(w, 140), c: C.rye6, wt: 400, html: num(P, `${b.w} x ${b.h} mm`) });
    x += w + gap;
  });
  s += rect(P, { x: lx0 - 16, y: base, w: x - gap - lx0 + 32, h: 2, bg: C.rye, cls: 'hl' });
  // the spec
  const sp = [
    ['Stock', `${num(P, '90 gsm')} paper, light, uncoated.`.replace('light, uncoated', br ? 'light, uncoated' : 'Flour, uncoated')],
    ['Print', null],
    ['Folds', 'A Rye hairline marks the top fold, the base fold and the side gussets.'.replace('A Rye', br ? 'A' : 'A Rye')],
    ['The line', br ? 'The standard bag carries the brand line under the mark.' : 'The loaf bag carries the line under the mark.'],
  ];
  const printTxt = br ? 'One ink on one stock.' : 'One ink, Rye, on Flour or Fridge stock.';
  const sx = a4 ? m : 744, sw = a4 ? g.inner : g.right - 744, cols = a4 ? 2 : 1, gutter = a4 ? 16 : 24, cw = a4 ? Math.floor((sw - gutter) / 2) : sw;
  const sy0 = a4 ? 884 : 136, rowH = a4 ? 64 : 80;
  if (a4) {
    // the scale bar under the three captions, as on the wide page: 100 mm at this drawing's scale
    const len = Math.round(100 * k), by = base + 76;
    s += svgBox(P, m, by + 4, len, 12, `<path d="M.5 0V12M${len - .5} 0V12M.5 6H${len}" stroke="${C.rye}" fill="none"/>`);
    s += t(P, { x: m + len + 16, y: by - 2, size: 16, line: 24, c: C.rye, html: `${num(P, '100 mm')} on the drawing` });
  }
  sp.forEach(([key, val], i) => {
    const cx = sx + (i % cols) * (cw + gutter), y = sy0 + Math.floor(i / cols) * rowH;
    s += rule(P, cx, y, cw);
    s += t(P, { x: cx, y: y + 12, size: 16, line: 24, wt: 600, c: C.rye, h: key });
    const vx = cx + (a4 ? 72 : 104);
    if (key === 'Print') s += t(P, { x: vx, y: y + 12, w: cw - (vx - cx), size: 16, line: 24, c: C.rye, st: 'text-wrap:balance;', h: printTxt });
    else s += t(P, { x: vx, y: y + 12, w: cw - (vx - cx), size: 16, line: 24, c: C.rye, st: 'text-wrap:pretty;', html: key === 'Stock' ? val : esc(val) });
  });
  if (!a4) {
    // a scale bar: 100 mm at this drawing's scale
    const by = sy0 + 4 * rowH + 8, len = Math.round(100 * k);
    s += rule(P, sx, by, sw);
    s += svgBox(P, sx, by + 24, len, 12, `<path d="M.5 0V12M${len - .5} 0V12M.5 6H${len}" stroke="${C.rye}" fill="none"/>`);
    s += t(P, { x: sx + len + 16, y: by + 18, size: 16, line: 24, c: C.rye, html: `${num(P, '100 mm')} on the drawing` });
    s += t(P, { x: sx, y: by + 48, w: sw, size: 16, line: 24, c: C.rye, h: 'Every bag is drawn at the same scale, so their sizes read against each other.' });
  }
  return frame(P, s);
});

// ================================================================== boxes
// The flat net of a six-cell box, cross-shaped, with the lid hinged to the right wall so it carries the facts. Cut lines solid, folds dashed, glue tabs hatched. A folded elevation beside.
export const boxes = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, say = th.rules?.say || {};
  const L = 210, W = 140, H = 60, T = 20, G = 12, k = a4 ? (g.inner - 56) / 560 : 1.3;   // DU3: 56 px of the width goes to the vertical dimension chain left of the net (A4 1.175 px/mm = 1 : 3.2)
  const hw = a4 ? g.inner : 1184, hl = est(title(th, 'boxes'), hw), hy = 56 + hl * 52;
  let s = head(P, th, 'boxes', hw);
  const nx = m + 56, ny = a4 ? hy + 60 : 160, ox = nx + H * k, oy = ny + H * k;   // base top-left
  const X = (v) => +(ox + v * k).toFixed(1), Y = (v) => +(oy + v * k).toFixed(1), q = (x, y) => `${X(x)} ${Y(y)}`;
  const nw = Math.round(560 * k), nh = Math.round(260 * k);
  // panels first (Flour), then the grid, glue tabs, folds, cuts
  let d = '';
  const panel = (x0, y0, x1, y1) => `<rect x="${X(x0)}" y="${Y(y0)}" width="${+((x1 - x0) * k).toFixed(1)}" height="${+((y1 - y0) * k).toFixed(1)}" fill="${C.flour}"/>`;
  d += panel(-H, 0, 0, W) + panel(0, 0, L, W) + panel(L, 0, L + H, W) + panel(L + H, 0, 2 * L + H, W) + panel(0, -H, L, 0) + panel(0, W, L, W + H);
  const tab = (pts) => `<path d="M${pts.map(([a, b]) => q(a, b)).join('L')}Z" fill="${C.crumb200}" stroke="none"/>`;
  const gl = [
    [[0, -H], [-G, -H + 6], [-G, -6], [0, 0]], [[L, -H], [L + G, -H + 6], [L + G, -6], [L, 0]],
    [[0, W + H], [-G, W + H - 6], [-G, W + 6], [0, W]], [[L, W + H], [L + G, W + H - 6], [L + G, W + 6], [L, W]],
  ];
  gl.forEach((p) => { d += tab(p); });
  const lt = [[2 * L + H, .1 * W], [2 * L + H + T, .1 * W + 8], [2 * L + H + T, .9 * W - 8], [2 * L + H, .9 * W]];
  d += tab(lt);
  // six cells in the base (3 by 2)
  for (let i = 1; i < 3; i++) d += `<path d="M${X(i * L / 3)} ${Y(0)}V${Y(W)}" stroke="${C.fridge4}" fill="none"/>`;
  d += `<path d="M${X(0)} ${Y(W / 2)}H${X(L)}" stroke="${C.fridge4}" fill="none"/>`;
  // folds, dashed
  const f = (a, b, c2, d2) => `M${X(a)} ${Y(b)}L${X(c2)} ${Y(d2)}`;
  d += `<path d="${f(0, -H, 0, W + H)}${f(L, -H, L, W + H)}${f(0, 0, L, 0)}${f(0, W, L, W)}${f(L + H, 0, L + H, W)}${f(2 * L + H, .1 * W, 2 * L + H, .9 * W)}" stroke="${C.rye}" stroke-width="1" stroke-dasharray="6 4" fill="none"/>`;
  // cuts, solid: the outline of the whole sheet
  const cut = [[0, -H], [L, -H], [L + G, -H + 6], [L + G, -6], [L, 0], [L + H, 0], [2 * L + H, 0], [2 * L + H, .1 * W], [2 * L + H + T, .1 * W + 8], [2 * L + H + T, .9 * W - 8], [2 * L + H, .9 * W], [2 * L + H, W], [L + H, W], [L, W],
    [L + G, W + 6], [L + G, W + H - 6], [L, W + H], [0, W + H], [-G, W + H - 6], [-G, W + 6], [0, W], [-H, W], [-H, 0], [0, 0], [-G, -6], [-G, -H + 6]];
  d += `<path d="M${cut.map(([a, b]) => q(a, b)).join('L')}Z" stroke="${C.rye}" stroke-width="2" stroke-linejoin="miter" fill="none"/>`;
  const defs = `<defs><pattern id="bxh" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" fill="none" stroke="${C.rye}" stroke-width="1"/></pattern></defs>`;
  s += svgBox(P, nx, ny, nw + 24, nh + 24, `<g transform="translate(${-nx} ${-ny})">${defs}${d}</g>`);
  // names inside the panels
  s += lab(P, { x: X(0), y: Y(-H) + (H * k - 17) / 2, w: L * k, ta: 'center', c: C.rye6, h: 'Back wall' });
  s += lab(P, { x: X(0), y: Y(W) + (H * k - 17) / 2, w: L * k, ta: 'center', c: C.rye6, h: 'Front wall' });
  s += lab(P, { x: X(-H), y: Y(0) + 8, w: H * k, ta: 'center', c: C.rye6, h: 'Side' }) + lab(P, { x: X(L), y: Y(0) + 8, w: H * k, ta: 'center', c: C.rye6, h: 'Side' });
  // DU2: two lines inside the last cell, clear of the grid line at two thirds
  s += lab(P, { x: X(2 * L / 3) + 6, y: Y(W) - 42, w: L * k / 3 - 18, ta: 'right', c: C.rye6, html: `Base,<br>${num(P, '6')} ${br ? 'cells' : 'pastries'}` });
  // the lid: the mark, then the four facts (or the brand's own words)
  const lx = X(L + H), ly = Y(0), lw = L * k, lh = W * k, pad = a4 ? 12 : 16;
  const mh = br ? 40 : a4 ? 24 : 28;
  s += rect(P, { x: lx + pad, y: ly + pad, w: markW(th, mh), h: mh, html: drawMark(th, mh, C.rye, 'bx1') });
  s += lab(P, { x: lx + lw - pad - 80, y: ly + pad, w: 80, ta: 'right', c: C.rye6, h: 'Lid, outside' });
  if (br) {
    // The name is measured in the book's own face: it wraps at 16 (two lines at most), then steps to 13 (the page's own sizes), and the line under it sits below its last line.
    const nmFace = faceFor(th, 'body', 600), nm16 = wrap(th.brand.name, nmFace, 16, lw - 2 * pad);
    const nmFit = nm16.length <= 2 ? { size: 16, lines: nm16 } : fitName(th.brand.name, nmFace, lw - 2 * pad, [13], { maxLines: 3 }), nmLine = nmFit.size === 16 ? 24 : 17;
    const nmY = ly + pad + mh + 16;
    s += t(P, { x: lx + pad, y: nmY, w: lw - 2 * pad, size: nmFit.size, line: nmLine, wt: 600, c: C.rye, h: th.brand.name });
    s += t(P, { x: lx + pad, y: nmY + nmFit.lines.length * nmLine + 4, w: lw - 2 * pad, size: 13, line: 17, c: C.rye, h: th.brand.line || '' });
  } else {
    const cy = ly + lh - 2 * (a4 ? 56 : 62) - pad, ch = a4 ? 56 : 62, cw2 = (lw - 2 * pad) / 2;
    const facts = [['Proof', num(P, '7 h')], ['Open', num(P, '07:00')], ['Sold out', num(P, '14:00')], ['Place', 'North Hobart']];
    s += rect(P, { x: lx + pad, y: cy, w: lw - 2 * pad, h: 1, bg: C.rye, cls: 'hl' }) + rect(P, { x: lx + pad, y: cy + ch, w: lw - 2 * pad, h: 1, bg: C.fridge4, cls: 'hl' }) + rect(P, { x: lx + pad + cw2, y: cy, w: 1, h: 2 * ch, bg: C.fridge4, cls: 'hl' });
    facts.forEach(([key, val], i) => {
      const fx = lx + pad + (i % 2) * cw2 + (i % 2 ? 10 : 0), fy = cy + Math.floor(i / 2) * ch;
      s += lab(P, { x: fx, y: fy + 8, w: cw2 - 12, c: C.rye6, h: key });
      s += t(P, { x: fx, y: fy + 28, w: cw2 - (i % 2 ? 8 : 12), size: 16, line: 24, wt: 600, c: C.rye, html: val });
    });
  }
  // dimensions under the net
  const dy = Y(W + H) + 20;
  const seg = [[-H, 0, '60'], [0, L, '210'], [L, L + H, '60'], [L + H, 2 * L + H, '210'], [2 * L + H, 2 * L + H + T, '20']];
  let dm = '';
  seg.forEach(([a, b]) => { dm += `<path d="M${X(a)} ${dy}H${X(b)}M${X(a)} ${dy - 5}V${dy + 5}M${X(b)} ${dy - 5}V${dy + 5}" stroke="${C.rye}" stroke-width="1" fill="none"/>`; });
  // DU3: the sheet height as a chain too (60 + 140 + 60 = 260), left of the net, same tick style as the one below
  const vx = nx - 16, vseg = [[-H, 0, '60'], [0, W, '140'], [W, W + H, '60']];
  vseg.forEach(([a, b]) => { dm += `<path d="M${vx} ${Y(a)}V${Y(b)}M${vx - 5} ${Y(a)}H${vx + 5}M${vx - 5} ${Y(b)}H${vx + 5}" stroke="${C.rye}" stroke-width="1" fill="none"/>`; });
  s += svgBox(P, 0, 0, g.w, g.h, dm);
  seg.forEach(([a, b, v]) => { s += lab(P, { x: (X(a) + X(b)) / 2 - 20, y: dy + 8, w: 40, ta: 'center', c: C.rye, html: num(P, v) }); });
  vseg.forEach(([a, b, v]) => { s += lab(P, { x: vx - 12 - 40, y: (Y(a) + Y(b)) / 2 - 8.5, w: 40, ta: 'right', c: C.rye, html: num(P, v) }); });
  const scaleSay = a4 ? `Drawn at ${num(P, '1 : ' + (96 / 25.4 / k).toFixed(1))}; print at ${num(P, '1 : 1')}.` : 'Not to scale.';
  const capH = a4 ? 48 : 24;
  s += t(P, { x: m, y: dy + 32, w: a4 ? g.inner : 830, size: 16, line: 24, c: C.rye, html: `All sizes are millimetres. ${scaleSay} The lid hinges on the right wall and its tab tucks under the front.` });
  // the right column (wide) or the lower half (A4): the folded box, the legend, the spec
  const rx = a4 ? m : 896, rw = a4 ? g.inner : g.right - 896, ry = a4 ? dy + 32 + capH + 40 + 24 : 128;
  const ew = Math.round(L * k), eh = Math.round(H * k), ey = ry + 32;
  s += rule(P, rx, ry, a4 ? 340 : rw) + t(P, { x: rx, y: ry + 12, size: 16, line: 24, wt: 600, c: C.rye, h: 'Folded, front' });
  s += svgBox(P, rx, ry + 48, ew + 1, eh + 1, `<rect x=".5" y=".5" width="${ew}" height="${eh}" fill="${C.flour}" stroke="${C.rye}"/><path d="M.5 14H${ew}" stroke="${C.rye}" fill="none"/>`);
  const emh = br ? Math.min(eh - 32, 36) : 24;
  s += rect(P, { x: rx + Math.round((ew - markW(th, emh)) / 2), y: ry + 48 + 14 + Math.round((eh - 14 - emh) / 2), w: markW(th, emh), h: emh, html: drawMark(th, emh, C.rye, 'bx2') });
  const lgx = a4 ? m + 380 : rx, lgy = a4 ? ry : ry + 48 + eh + 28, lgw = a4 ? g.inner - 380 : rw;
  s += rule(P, lgx, lgy, lgw) + t(P, { x: lgx, y: lgy + 12, size: 16, line: 24, wt: 600, c: C.rye, h: 'Line types' });
  const lg = [['Cut', `<path d="M0 6H56" fill="none" stroke="${C.rye}" stroke-width="2"/>`], ['Fold', `<path d="M0 6H56" fill="none" stroke="${C.rye}" stroke-width="1" stroke-dasharray="6 4"/>`], ['Glue tab', `<rect x=".5" y=".5" width="55" height="11" fill="${C.crumb200}" stroke="${C.rye}"/>`],
    [br ? 'Cell guide, not cut' : 'Pastry guide, not cut', `<path d="M0 6H56" fill="none" stroke="${C.fridge4}" stroke-width="1"/>`]];
  lg.forEach(([nm, art], i) => {
    const y = lgy + 44 + i * 28;
    s += svgBox(P, lgx, y + 6, 56, 12, `<defs><pattern id="bxh2" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" fill="none" stroke="${C.rye}" stroke-width="1"/></pattern></defs>${art}`);
    s += t(P, { x: lgx + 72, y, size: 16, line: 24, c: C.rye, h: nm });
  });
  const spy = lgy + 44 + 4 * 28 + (a4 ? 16 : 12), spx = a4 ? m : rx, spw = a4 ? g.inner : rw;
  const spec = [['Box', `${num(P, '210 x 140 x 60 mm')}`], ['Flat sheet', `${num(P, '560 x 260 mm')}`], ['Stock', `${num(P, '350 gsm')} board`], ['Holds', `${num(P, '6')} ${br ? 'items' : 'pastries'}, 3 by 2`]];
  const sc = a4 ? 2 : 1, scw0 = a4 ? Math.floor((spw - 24) / 2) : spw, sy2 = a4 ? Math.max(spy, ey + eh + 60) + 24 : spy;
  spec.forEach(([key, val], i) => {
    // DU2: on A4 the right spec column starts where "Line types" starts (lgx), so the two hairlines share one x
    const col = i % sc, cx = a4 ? (col ? lgx : spx) : spx, scw = a4 ? (col ? spx + spw - lgx : lgx - 40 - spx) : scw0, y = sy2 + Math.floor(i / sc) * 40;
    s += rule(P, cx, y, scw, i < sc ? C.rye : C.fridge4) + t(P, { x: cx, y: y + 8, size: 16, line: 24, wt: 600, c: C.rye, h: key }) + t(P, { x: cx + 104, y: y + 8, w: scw - 104, size: 16, line: 24, c: C.rye, html: val });
  });
  const py = sy2 + Math.ceil(spec.length / sc) * 40 + 12;
  if (a4) s += t(P, { x: spx, y: py, w: spw, size: 16, line: 24, c: C.rye, h: br ? 'Print is one ink on one stock.' : say.print });
  return frame(P, s);
});

// ================================================================== trays
// A production sheet: ruled rows of item, count, in and out, a binder clip on top, and a rack card clipped to its edge. One ink, Rye, on Flour. A customer's sheet is the blank form.
const SHEET = [
  ['Country sourdough', 18, '05:00', '05:40'], ['Rye and caraway', 12, '05:00', '05:45'], ['Baguette', 30, '05:05', '05:40'], ['Olive and rosemary', 16, '05:20', '06:00'],
  ['Cardamom bun', 24, '05:40', '06:15'], ['Cheese and chive scroll', 20, '06:00', '06:35'], ['Salmon pie', 12, '06:00', '06:45'],
];
export const trays = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, say = th.rules?.say || {};
  const hw = a4 ? g.inner : 1184, hl = est(title(th, 'trays'), hw), hy = 56 + hl * 52;
  let s = head(P, th, 'trays', hw);
  const sx = m, sy = a4 ? hy + 56 : 150, sw = a4 ? 560 : 744, rowH = a4 ? 64 : 44, n = 7;
  const cItem = sx + 24, cCount = sx + (a4 ? 280 : 440), cIn = sx + (a4 ? 306 : 470), cOut = sx + (a4 ? 380 : 560), cDone = sx + (a4 ? 460 : 650);
  const hdrY = sy + 76, rowsY = hdrY + 36, sh = rowsY - sy + n * rowH + 20;
  s += rect(P, { x: sx, y: sy, w: sw, h: sh, bg: C.flour, bd: C.rye });
  // binder clip on the top edge
  s += svgBox(P, sx + (a4 ? 256 : 280), sy - 24, 72, 40, `<rect x="0" y="12" width="72" height="28" fill="${C.rye}"/><path d="M14 12V4H58V12" stroke="${C.rye}" stroke-width="3" fill="none"/>`);
  // head: sheet name, the oven, date and baker lines
  s += t(P, { x: cItem, y: sy + 16, size: 16, line: 24, wt: 600, c: C.rye, h: br ? 'Production sheet' : 'Bake sheet' });
  s += t(P, { right: sx + sw - 24, y: sy + 16, size: 16, line: 24, c: C.rye, html: br ? 'Oven ' + '<span style="display:inline-block;width:64px;border-bottom:1px solid ' + C.rye + '">&nbsp;</span>' : `Oven ${num(P, '230 °C')}` });
  s += lab(P, { x: cItem, y: sy + 48, c: C.rye6, h: 'Date' }) + rect(P, { x: cItem + 40, y: sy + 60, w: 120, h: 1, bg: C.rye, cls: 'hl' });
  s += lab(P, { x: cItem + 200, y: sy + 48, c: C.rye6, h: 'Baker' }) + rect(P, { x: cItem + 248, y: sy + 60, w: 120, h: 1, bg: C.rye, cls: 'hl' });
  // column heads
  s += lab(P, { x: cItem, y: hdrY + 8, c: C.rye, h: 'Item' }) + lab(P, { x: cCount - 48, y: hdrY + 8, w: 64, ta: 'right', c: C.rye, h: 'Count' });
  s += lab(P, { x: cIn, y: hdrY + 8, c: C.rye, h: 'In' }) + lab(P, { x: cOut, y: hdrY + 8, c: C.rye, h: 'Out' }) + lab(P, { x: cDone - 6, y: hdrY + 8, c: C.rye, h: 'Done' });
  s += rect(P, { x: sx + 12, y: hdrY + 32, w: sw - 24, h: 2, bg: C.rye, cls: 'hl' });
  for (let i = 0; i < n; i++) {
    const y = rowsY + i * rowH;
    if (i) s += rect(P, { x: sx + 12, y, w: sw - 24, h: 1, bg: C.fridge4, cls: 'hl' });
    s += rect(P, { x: cDone, y: y + (rowH - 18) / 2, w: 18, h: 18, bd: C.rye });
    if (br) { if (i === 0) s += rect(P, { x: cItem, y: y + (rowH - 24) / 2, w: 240, h: 24, html: dashed(240, 24, C.rye6) }) + lab(P, { x: cItem + 252, y: y + (rowH - 17) / 2, c: C.rye6, wt: 400, h: 'Add each item here' }); continue; }
    const [nm, c, a, b] = SHEET[i], ty = y + (rowH - 24) / 2;
    s += t(P, { x: cItem, y: ty, size: 16, line: 24, wt: 600, c: C.rye, h: nm });
    s += t(P, { x: cCount - 48, y: ty, w: 64, ta: 'right', size: 16, line: 24, wt: 600, c: C.rye, st: 'font-variant-numeric:tabular-nums;', h: String(c) });
    s += t(P, { x: cIn, y: ty, size: 16, line: 24, c: C.rye, html: num(P, a) }) + t(P, { x: cOut, y: ty, size: 16, line: 24, c: C.rye, html: num(P, b) });
  }
  // the rack card, clipped across the sheet's right edge
  const cx = sx + sw - 36, cy = a4 ? sy + 120 : sy + 64, cw = a4 ? 794 - m - (sx + sw - 36) : 200, ch = 300;   // the card's clip starts 22 px past the Done boxes, in the sheet's empty margin
  s += rect(P, { x: cx, y: cy, w: cw, h: ch, bg: C.flour, bd: C.rye });
  s += svgBox(P, cx + Math.round(cw / 2) - 20, cy - 24, 40, 36, `<rect x="0" y="12" width="40" height="24" fill="${C.rye}"/><path d="M8 12V4H32V12" stroke="${C.rye}" stroke-width="3" fill="none"/>`);   // the hanger sits on the card's top edge, centred
  const px = cx + 32, pw = cw - 48;
  if (br) {
    s += lab(P, { x: px, y: cy + 20, c: C.rye6, h: 'Rack card' });
    ['Item', 'Count', 'In', 'Out'].forEach((nm, i) => { s += lab(P, { x: px, y: cy + 60 + i * 56, c: C.rye6, h: nm }) + rect(P, { x: px, y: cy + 84 + i * 56, w: pw, h: 24, html: dashed(pw, 24, C.rye6) }); });
  } else {
    s += lab(P, { x: px, y: cy + 20, c: C.rye6, h: 'Rack card' });
    s += t(P, { x: px, y: cy + 48, w: pw, size: 24, line: 32, c: C.rye, h: 'Country sourdough' });
    s += t(P, { x: px, y: cy + 116, w: pw, size: 16, line: 24, wt: 600, c: C.rye, html: `${num(P, '18')} loaves` });
    s += rect(P, { x: px, y: cy + 152, w: pw, h: 1, bg: C.fridge4, cls: 'hl' });
    s += t(P, { x: px, y: cy + 164, size: 16, line: 24, c: C.rye, html: `In ${num(P, '05:00')}` }) + t(P, { x: px, y: cy + 192, size: 16, line: 24, c: C.rye, html: `Out ${num(P, '05:40')}` });
    s += t(P, { x: px, y: cy + 232, w: pw, size: 13, line: 17, wt: 600, c: C.rye6, h: 'Cool on the rack, then to the cabinet.' });
  }
  // how it runs: three steps, then the ink
  const steps = br
    ? ['Write the count and the in time as each tray goes in.', 'Write the out time when it comes out.', 'Clip the rack card to the sheet. It moves with the tray.']
    : ['Write the count and the in time as each tray goes in.', 'Write the out time when it comes out.', 'The first loaf out sets the tag: Baked 05:40.'];
  const rx = a4 ? m : cx + cw + 40, rw = a4 ? g.inner : g.right - (cx + cw + 40), ry = a4 ? sy + sh + 48 : 136;
  const sc = a4 ? 3 : 1, scw = a4 ? Math.floor((rw - 2 * 24) / 3) : rw;
  steps.forEach((st, i) => {
    const x = rx + (i % sc) * (scw + 24), y = ry + Math.floor(i / sc) * 96;
    s += rule(P, x, y, scw) + pin(P, x, y + 12, i + 1) + t(P, { x: x + 40, y: y + 12, w: scw - 40, size: 16, line: 24, c: C.rye, st: 'text-wrap:pretty;', h: st });
  });
  const iy = ry + Math.ceil(steps.length / sc) * 96 + (a4 ? 8 : 16);
  s += rule(P, rx, iy, rw) + t(P, { x: rx, y: iy + 12, w: rw, size: 16, line: 24, c: C.rye, h: br ? 'Print is one ink on one stock.' : say.print });
  return frame(P, s);
});
