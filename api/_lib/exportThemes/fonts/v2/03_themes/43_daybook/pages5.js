// Daybook, batch P3 (Pro pages): tag, bags, boxes, trays. Each page branches on theme.source: a customer's book prints its own name, colours and mark,
// with neutral slots in place of Marlow Studio's sample. Four type sizes a page at most (48, 24, 16, 13).
// Mono only on a literal value (a time, a size, a hex or a ratio); every word beside it is Instrument Sans. Four layout families, none shared with earlier pages:
// tag is the stamp enlarged with its anatomy pinned to it, bags are three elevations standing on one line, boxes are a flat dieline with a folded elevation,
// trays are a job sheet with a job card clipped to it. The one Flare on tag is the stamp itself, enlarged (the page draws no second one).
import { stampOn, t, frame, page, C, demo, ratio, rect, esc, contrast, num, lab, mix, onGround, inkOn, firstColour } from './tokens.js';
import { cpMark } from './pages3.js';
import { normalise } from '../../08_v2_book/lib/brand/palette.js';
import { gradients, paintCount } from '../../08_v2_book/lib/brand/logo.js';
import { fillText, losesColour, wholeMark } from '../../08_v2_book/lib/brand/shape.js';
import { faceFor, fitName, wrap, measure } from '../../08_v2_book/lib/brand/fit.js';

const NBSP = ' ';
const TITLES = { tag: `Open at nine, close at${NBSP}five`, bags: `One ink on${NBSP}the${NBSP}bag`, boxes: `The box, cut and${NBSP}folded`, trays: `The job card at${NBSP}09:00` };
const NEUTRAL = { tag: 'The stamp', bags: 'Bags', boxes: 'Boxes', trays: 'Job cards' };
const title = (th, id) => (th.source ? NEUTRAL[id] : TITLES[id]);
// Anybody 800 at the wide cut runs about 44 px a character: a rough count of the lines a headline takes in w px
const est = (s, w, k = 44) => { let n = 1, cur = 0; for (const word of s.split(' ')) { const l = (cur ? cur + 1 : 0) + word.length; if (cur && l * k > w) { n++; cur = word.length; } else cur = l; } return n; };
const head = (P, th, id, w) => t(P, { id: 'text', f: 'd', x: P.g.margin, y: 56, w, size: 48, line: 52, c: C.iron, h: title(th, id) });
const pal = (th) => normalise(th.colours);
const abs = (x, y, w, h, html, st = '') => `<div class="a" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${st}">${html}</div>`;
const svgBox = (P, x, y, w, h, inner) => rect(P, { id: 'box', x, y, w, h, html: `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block;overflow:visible">${inner}</svg>` });
const dashed = (w, h, c) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block"><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" fill="none" stroke="${c}" stroke-dasharray="5 4"/></svg>`;
const drawMark = (th, h, fg, id) => (th.source ? `<div data-nocheck>${th.hooks.mark(h, fg, fg, id).replace('<svg ', '<svg data-role="mark" ')}</div>` : cpMark(h, fg, true));
const markW = (th, h) => (th.source ? h : h * 3);
const pin = (P, x, y, n) => rect(P, { x, y, w: 24, h: 24, bg: C.iron }) + lab(P, { id: 'label', x, y: y + 3.5, w: 24, ta: 'center', c: C.chalk, h: String(n) });
const rule = (P, x, y, w, c = C.iron) => rect(P, { x, y, w, h: 1, bg: c, cls: 'hl' });

// ================================================================== tag
// The stamp at 3x, pinned: each pin points at a part of the tag and the ledger above names it. Left (wide) or above (A4): the day on a clock line
// (the two times on the stamp are one day, 8 h apart) and the grounds the tag may sit on, each with Flare's ratio. A customer's book swaps the clock for the six parts.
function openDay(P, th, x, y, w, br) {
  const a4 = P.g.a4, pitch = Math.floor((w - 48) / 10), hx = (h) => x + 24 + (h - 8) * pitch;
  let s = rule(P, x, y, w);
  s += t(P, { id: 'text', x, y: y + 12, size: 16, line: 24, wt: 600, c: C.iron, h: br ? 'The book in six parts' : 'From open to close' });
  if (br) {
    const names = ['Open', 'Set up', 'Make', 'Hand over', 'Tell', 'Close'], cw = Math.floor(w / 6), n = P.ctx.secN || 1;
    names.forEach((nm, i) => {
      const on = i + 1 === n;
      s += rect(P, { x: x + i * cw, y: y + 60, w: cw - (i < 5 ? 4 : 0), h: 56, bg: on ? C.iron : C.chalk, bd: on ? C.iron : C.fog4 });
      s += lab(P, { fixed: true, x: x + i * cw, y: y + 60 + 6, w: cw - 4, ta: 'center', c: on ? C.chalk : C.iron6, html: `${i + 1}` });
      s += lab(P, { id: 'label', x: x + i * cw, y: y + 60 + 30, w: cw - 4, ta: 'center', c: on ? C.chalk : C.iron, h: nm });
    });
    s += t(P, { id: 'second-line-tag', x, y: y + 132, w, size: 16, line: 24, c: C.iron, h: 'The second line of the tag counts the part the page is in.' });
    return s;
  }
  const bx0 = hx(9), bx1 = hx(17), by = y + 76;
  s += t(P, { id: 'open', x: bx0, y: y + 40, size: 16, line: 24, wt: 600, c: C.iron, html: `Open ${num(P, '09:00')}` });
  s += t(P, { id: 'close', right: bx1, y: y + 40, size: 16, line: 24, wt: 600, c: C.iron, html: `Close ${num(P, '17:00')}` });
  s += rect(P, { x: bx0, y: y + 66, w: 2, h: 10, bg: C.iron }) + rect(P, { x: bx1 - 2, y: y + 66, w: 2, h: 10, bg: C.iron });
  s += rect(P, { x: bx0, y: by, w: bx1 - bx0, h: 56, bg: C.straw, bd: C.iron });
  s += t(P, { id: 'open-day', x: bx0, y: by + 16, w: bx1 - bx0, ta: 'center', size: 16, line: 24, c: C.iron, html: `${num(P, '8 h')}, the open day` });
  for (let h = 8; h <= 18; h++) {
    s += rect(P, { x: hx(h), y: by + 56, w: 1, h: 8, bg: C.iron, cls: 'hl' });
    s += lab(P, { id: 'label-b', x: hx(h) - pitch / 2, y: by + 70, w: pitch, ta: 'center', c: C.iron6, wt: 400, html: num(P, `${String(h).padStart(2, '0')}:00`) });
  }
  s += rule(P, hx(8), by + 56, hx(18) - hx(8));
  return s;
}

function grounds(P, th, x, y, w, br) {
  const p = br ? pal(th) : null, [fillC] = stampOn(P.ground), fn = br ? 'The tag' : 'Flare';
  const list = br ? [['ground', C.fog], ['the light panel', C.chalk], ['the ink', C.iron], ['the mid tone', C.straw]] : [['Fog', C.fog], ['Chalk', C.chalk], ['Iron', C.iron], ['Straw', C.straw]];
  void p;
  let s = rule(P, x, y, w);
  s += t(P, { id: 'where-may-sit', x, y: y + 12, size: 16, line: 24, wt: 600, c: C.iron, h: 'Where it may sit' });
  // A customer's sentence follows the measured verdicts, so the words never contradict the ticks.
  const okOf = (hex) => contrast(fillC, hex) >= 3, or = (a) => a.map(([nm]) => nm).join(' or ');
  const yes = list.filter(([, h]) => okOf(h)), no = list.filter(([, h]) => !okOf(h));
  const brSay = yes.length ? `The tag stands out on ${or(yes)}.` : 'Its edge is soft on all of these. Its words still read.';
  s += t(P, { id: 'text', x, y: y + 36, w, size: 16, line: 24, c: C.iron, h: br ? brSay : th.rules.say.tagGround });
  const gap = 16, cw = Math.floor((w - 3 * gap) / 4), sy = y + 72;
  let sw = '';
  list.forEach(([nm, hex], i) => {
    const r = contrast(fillC, hex), ok = r >= 3, x0 = x + i * (cw + gap), ink = contrast(C.iron, hex) > contrast(C.chalk, hex) ? C.iron : C.chalk;
    sw += rect(P, { x: x0, y: sy, w: cw, h: 48, bg: hex, bd: C.iron });
    sw += svgBox(P, x0 + cw - 28, sy + 12, 16, 24, `<path d="${ok ? 'M1 13l5 5L15 5' : br ? 'M2 13h12' : 'M2 7l12 12M14 7L2 19'}" stroke="${ink}" stroke-width="2" fill="none"/>`);
    sw += lab(P, { id: 'label', x: x0, y: sy + 56, w: cw, c: C.iron, h: br ? `On ${nm}` : `${fn} on ${nm}` });
    sw += lab(P, { fixed: true, x: x0, y: sy + 73, w: cw, c: C.iron6, wt: 400, html: `${num(P, r.toFixed(2))} ${ok ? 'Yes' : br ? 'Soft edge' : 'No'}` });
  });
  return s + demo('swatch', sw);
}

export const tagPage = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, say = th.rules?.say || {};
  const hw = a4 ? g.inner : 1184, hl = est(title(th, 'tag'), hw), hy = 56 + hl * 52;
  let s = head(P, th, 'tag', hw);
  const tw = 480, tx = g.right - tw, ty = g.footY - 144, py = ty - 40;
  // pins on the tag: the slot, line one's words, the time
  // Marlow Studio's three pins sit at fixed spots (slot, words, times). A customer's tag prints its own two lines, so its pins come from the measured lines:
  // pin 1 over the slot, then pins 2 and 3 sit inside the tag's right end, level with the line each names, with a leader from the end of that line's text.
  const pins = br ? [[tx + 14 * (tw / TAG_W), 1]] : [[tx + 54, 1], [tx + 150, 2], [tx + 408, 3]];
  pins.forEach(([px, n]) => { s += rect(P, { x: px, y: py + 24, w: 1, h: 16, bg: C.iron, cls: 'hl' }) + pin(P, px - 12, py, n); });
  let tagIn = '';
  if (br) {
    const face = faceFor(th, 'body', 600), sc = tw / TAG_W, [fill, ink] = stampOn(P.ground);
    stampOf(th, ctx.secN).forEach((l, i) => {
      const cy = ty + (16 + 16 * i) * sc, x1 = tx + (30 + measure(l, face, 13, -0.03) / 1.02 + (l.split(' ').length - 1) * 1.3) * sc, bx = tx + tw - 12 - 24;
      tagIn += rect(P, { x: Math.round(x1 + 8), y: Math.round(cy), w: Math.round(bx - x1 - 8), h: 1, bg: ink, cls: 'hl' });
      tagIn += rect(P, { x: bx, y: Math.round(cy - 12), w: 24, h: 24, bg: ink }) + lab(P, { id: 'label', x: bx, y: Math.round(cy - 12) + 3.5, w: 24, ta: 'center', c: fill, h: String(i + 2) });
    });
  }
  const rows = br
    ? [['The slot', 'The cord goes through it. It stays at the left end.'], ['Line one', 'The month and year this issue of the book went out.']]
    : [['The slot', 'The cord goes through it. It stays at the left end.'], ['The words', say.tagOrder], ['The times', say.tagTime]];
  const lead = br ? 'One tag closes every page. It says when the book was issued.' : 'One day, two times: when the doors open and when they close.';
  if (!a4) {
    s += t(P, { id: 'lead', x: m, y: 136, w: 640, size: 24, line: 32, c: C.iron, h: lead });
    s += openDay(P, th, m, 232, 640, br);
    s += grounds(P, th, m, 428, 640, br);
    const rx = tx, rw = tw, rp = 104;
    rows.forEach(([nm, ds], i) => {
      const y = 136 + i * rp;
      s += rule(P, rx, y, rw) + pin(P, rx, y + 12, i + 1);
      s += t(P, { id: 'text', x: rx + 40, y: y + 12, size: 16, line: 24, wt: 600, c: C.iron, h: nm });
      s += t(P, { id: 'text-b', x: rx + 40, y: y + 40, w: rw - 40, size: 16, line: 24, c: C.iron, h: ds });
    });
  } else {
    s += t(P, { id: 'lead-b', x: m, y: hy + 28, w: g.inner, size: 24, line: 32, c: C.iron, h: lead });
    const ly = hy + 28 + (br ? 3 : 2) * 32 + 28;
    s += openDay(P, th, m, ly, g.inner, br);
    const ry = ly + 188;
    rows.forEach(([nm, ds], i) => {
      const y = ry + i * 72;
      s += rule(P, m, y, g.inner) + pin(P, m, y + 12, i + 1);
      s += t(P, { id: 'text-c', x: m + 40, y: y + 12, w: 130, size: 16, line: 24, wt: 600, c: C.iron, h: nm });
      s += t(P, { id: 'text-d', x: m + 190, y: y + 12, w: g.inner - 190, size: 16, line: 24, c: C.iron, h: ds });
    });
    s += grounds(P, th, m, ry + 3 * 72 + 12, g.inner, br);
  }
  s += tagBig(P, tx, ty, tw) + tagIn;
  return frame(P, s, { tag: false });
});
import { tag, TAG_W, stampOf } from './tokens.js';
const tagBig = (P, x, y, w) => tag(P, { x, y, s: w / TAG_W });

// ================================================================== bags
// one bag, flat colour, standing on the bottom edge, on the brand's first colour; the mark large on it. Stock and Print as two lines at left.
// a paper carrier seen a little from its left: front, folded side, turned top, twisted handles front and back, the light from the left and a soft shadow on the floor. No words in it.
function carrier(w, h, gus, colour, id) {
  const lift = contrast(colour, '#000000') < 3, dk = (v) => mix(colour, '#000000', v), lt = (v) => mix(colour, '#FFFFFF', v), W = w + gus, x1 = w * 0.3, x2 = w * 0.7, d = gus * 0.5, up = Math.round(w * 0.27), T = up + 10, B = T + h, s = Math.max(5, w * 0.017), cord = lift ? lt(0.3) : dk(0.32), hi = lift ? lt(0.5) : dk(0.16);
  const loop = (ox, oy) => `M${x1 + ox} ${T + 26 + oy}C${x1 + ox} ${T - up * 0.9 + oy} ${x1 + w * 0.06 + ox} ${10 + oy} ${w / 2 + ox} ${10 + oy}S${x2 + ox} ${T - up * 0.9 + oy} ${x2 + ox} ${T + 26 + oy}`;
  const g = (n, x, y, stops) => `<linearGradient id="${id}${n}" x1="0" y1="0" x2="${x}" y2="${y}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const defs = `<defs>${g('f', 1, 0.18, lift ? [[0, lt(0.13)], [0.5, lt(0.05)], [1, colour]] : [[0, colour], [0.6, dk(0.02)], [1, dk(0.07)]])}${g('a', 1, 0, lift ? [[0, dk(0.25)], [1, dk(0.45)]] : [[0, dk(0.2)], [1, dk(0.13)]])}${g('b', 1, 0, lift ? [[0, dk(0.6)], [1, dk(0.38)]] : [[0, dk(0.27)], [1, dk(0.17)]])}<radialGradient id="${id}s"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset=".6" stop-color="#000" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>`;
  const drop = gus * 0.3, c = gus * 0.5, svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W + 80}" height="${B + 40}" viewBox="-20 0 ${W + 80} ${B + 40}" style="display:block;overflow:visible">${defs}`
    + `<ellipse cx="${W * 0.54}" cy="${B - 4}" rx="${W * 0.6}" ry="${gus * 0.34}" fill="url(#${id}s)"/>`
    + `<path d="${loop(d * 0.7, -drop * 0.7)}" fill="none" stroke="${dk(0.42)}" stroke-width="${s}" stroke-linecap="round"/>`
    + `<path fill="${dk(lift ? 0.5 : 0.34)}" d="M0 ${T}L${gus} ${T - drop}H${W}L${w} ${T}Z"/>`
    + `<path fill="${dk(lift ? 0.5 : 0.34)}" d="M${w} ${T}L${W} ${T - drop}L${w + c} ${T - drop / 2 + gus * 0.18}Z"/>`
    + `<path fill="url(#${id}f)" d="M0 ${T}H${w}V${B}H0Z"/>`
    + `<path fill="url(#${id}a)" d="M${w} ${T}L${w + c} ${T - drop / 2 + gus * 0.16}V${B - gus * 0.62}L${w} ${B}Z"/><path fill="url(#${id}b)" d="M${w + c} ${T - drop / 2 + gus * 0.16}L${W} ${T - drop}V${B - gus * 0.34}L${w + c} ${B - gus * 0.62}Z"/><path fill="${lift ? dk(0.5) : dk(0.22)}" d="M${w} ${B}L${w + c} ${B - gus * 0.62}L${W} ${B - gus * 0.34}Z"/>`
    + `<path stroke="${lift ? lt(0.16) : dk(0.1)}" stroke-width="1" d="M0 ${T + 40}H${w}" fill="none"/><path stroke="${lt(lift ? 0.2 : 0.4)}" stroke-width="1.5" d="M0 ${T + 0.75}H${w}" fill="none"/>`
    + [x1, x2].map((v) => `<circle cx="${v}" cy="${T + 22}" r="${s * 0.95}" fill="${dk(lift ? 0.6 : 0.45)}"/>`).join('')
    + `<path d="${loop(0, 0)}" fill="none" stroke="${cord}" stroke-width="${s}" stroke-linecap="round"/><path d="${loop(-s * 0.2, -s * 0.15)}" fill="none" stroke="${hi}" stroke-width="${s * 0.3}" stroke-linecap="round" stroke-dasharray="${s * 1.1} ${s * 0.7}"/></svg>`;
  return { svg, top: T, w: W, h: B };
}
// a customer's bags: a large carrier and a small one in two of their colours, standing on one floor
function carriers(P0, g, ctx, th) {
  const ground = mix(C.chalk, C.iron, 0.09), P = onGround(P0, ground), ink = C.iron, m = g.margin, first = firstColour(th), own = [first, ...normalise(th.colours).all.map((c) => c.hex)].map((h) => h.toUpperCase()).filter((h, i, l) => l.indexOf(h) === i && contrast(h, ground) >= 1.25), free = own.filter((h) => !losesColour(th, h));
  const c1 = free[0] ?? C.chalk, c2 = free.find((h) => h !== c1 && contrast(h, c1) >= 1.4) ?? own.find((h) => contrast(h, c1) >= 1.4) ?? C.iron, none = !th.logo?.svg && !th.logo?.image, line = th.brand.line || th.brand.name;
  const mk = (w, h, fg, bg, id) => (none ? th.hooks.mark(Math.min(w, h), fg, fg, id) : wholeMark(th, w, h, fg, bg, id).html);
  let s = rect(P, { fixed: true, x: 0, y: 560, w: g.w, h: g.h - 560, bg: mix(C.chalk, C.iron, 0.15) });
  s += t(P, { id: 'text', f: 'd', x: m, y: 56, w: 300, size: 48, line: 52, c: ink, h: 'Bags' });
  const inks = th.logo?.svg ? paintCount(th.logo.svg) + Object.keys(gradients(th.logo.svg)).length : 1;
  [['Stock', '90 gsm paper, uncoated.'], ['Print', inks > 1 ? `${['', '', 'Two', 'Three', 'Four'][inks] || inks} inks on one stock.` : 'One ink on one stock.'], ['Sizes', 'Large and small, one layout.']].forEach(([k, v], i) => {
    const y = 190 + i * 96; s += rule(P, m, y, 250, ink) + t(P, { id: 'text-c', x: m, y: y + 12, size: 18, line: 24, wt: 600, c: ink, h: k }) + t(P, { id: 'text-d', x: m, y: y + 40, w: 270, size: 18, line: 24, c: ink, h: v });
  });
  const one = (x, floor, w, h, gus, colour, id, words) => {
    const on = inkOn(colour), b = carrier(w, h, gus, colour, id), y = floor - b.h, face = y + b.top, mw = w * 0.62, mh = words ? h * 0.36 : h * 0.4;
    let q = rect(P, { fixed: true, x: x - 20, y, w: b.w + 80, h: b.h + 40, st: 'line-height:0;', html: `<div data-nocheck>${b.svg}</div>` });
    q += rect(P, { id: 'box', x: x + (w - mw) / 2, y: face + h * (words ? 0.17 : 0.3), w: mw, h: mh, st: 'display:flex;align-items:center;justify-content:center;line-height:0;', html: `<div data-nocheck>${mk(mw, mh, on, colour, id)}</div>` });
    if (words) { const L = fillText(th, line, w * 0.8, h * 0.24, { max: 52 }); q += t(P, { fixed: true, f: 'd', x: x + w * 0.08, y: face + h * 0.9 - L.rows.length * L.line, w: w * 0.84, ta: 'center', size: L.size, line: L.line, c: on, html: L.rows.map(esc).join('<br>') }).replace('class="t', 'data-nocheck class="t'); }
    return q;
  };
  s += one(410, 622, 380, 444, 84, c1, 'bga', true) + one(930, 600, 212, 262, 52, c2, 'bgb', false);
  return frame(P, s, { ink });
}
export const bags = page((P0, g, ctx, th) => {
  if (th.source && !g.a4) return carriers(P0, g, ctx, th);
  const ground = firstColour(th), P = onGround(P0, ground), ink = inkOn(ground), a4 = g.a4, br = !!th.source, m = g.margin;
  const bag = contrast(C.chalk, ground) >= contrast(C.iron, ground) ? C.chalk : C.iron, onBag = inkOn(bag);
  const strip = a4 || ground.toUpperCase() === C.iron.toUpperCase(), floor = strip ? g.h - 88 : g.h;
  const bodyW = a4 ? 400 : 456, gusW = a4 ? 60 : 64, W = bodyW + gusW, bx = a4 ? g.w - m - W : 424, top0 = a4 ? 336 : 56, ty = 84, H = floor - top0;
  const dk = (k) => mix(bag, onBag === C.iron ? C.iron : C.chalk, k), hand = mix(bag, C.iron, 0.35);
  const hx1 = Math.round(bodyW * 0.3), hx2 = Math.round(bodyW * 0.7);
  let s = t(P, { id: 'text', f: 'd', x: m, y: 56, w: a4 ? g.inner : 320, size: 48, line: 52, c: ink, h: th.source ? 'Bags' : 'One ink on the bag' });
  s += svgBox(P, bx, top0, W, H, `<path d="M${hx1} ${ty + 6}V44Q${hx1} 6 ${hx1 + 38} 6H${hx2 - 38}Q${hx2} 6 ${hx2} 44V${ty + 6}" fill="none" stroke="${hand}" stroke-width="12"/>`
    + `<path fill="${bag}" d="M0 ${ty}H${bodyW}V${H}H0Z"/><path fill="${dk(0.14)}" d="M${bodyW} ${ty}L${W} ${ty + 22}V${H}H${bodyW}Z"/><path fill="${dk(0.07)}" d="M0 ${ty}H${bodyW}V${ty + 30}H0Z"/>`);
  s += rect(P, { x: bx, y: top0 + ty + 30, w: bodyW, h: H - ty - 30, bg: bag });   // the bag's face as a real fill under the words, so the contrast check reads the bag and not the page
  const mh = br ? Math.round(bodyW * 0.5) : Math.round(bodyW * 0.62 / 3), mw = markW(th, mh), my = top0 + ty + Math.round((H - ty) * 0.2);
  s += rect(P, { id: 'box', x: bx + Math.round((bodyW - mw) / 2), y: my, w: mw, h: mh, html: drawMark(th, mh, onBag, 'bg1') });
  const line = br ? th.brand.line || '' : 'Made in North Hobart, printed in one ink.';
  if (line) s += t(P, { id: 'text-b', x: bx + 40, y: my + mh + 32, w: bodyW - 80, ta: 'center', size: 24, line: 32, wt: 600, c: onBag, h: line });
  const inks = br && th.logo?.svg ? paintCount(th.logo.svg) + Object.keys(gradients(th.logo.svg)).length : 1, sy = a4 ? 192 : 268, sw = a4 ? 300 : 320;
  [['Stock', br ? '90 gsm paper, uncoated.' : `${num(P, '90 gsm')} paper, light, uncoated.`], ['Print', inks > 1 ? `${['', '', 'Two', 'Three', 'Four'][inks] || inks} inks on one stock.` : 'One ink on one stock.']].forEach(([k, v], i) => {
    const y = sy + i * 96;
    s += rule(P, m, y, sw, ink);
    s += t(P, { id: 'text-c', x: m, y: y + 12, size: 16, line: 24, wt: 600, c: ink, h: k });
    s += t(P, { id: 'text-d', x: m, y: y + 40, w: sw, size: 16, line: 24, c: ink, html: v });
  });
  return frame(P, s, { ink, strip });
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
  // panels first (Chalk), then the grid, glue tabs, folds, cuts
  let d = '';
  const panel = (x0, y0, x1, y1) => `<rect x="${X(x0)}" y="${Y(y0)}" width="${+((x1 - x0) * k).toFixed(1)}" height="${+((y1 - y0) * k).toFixed(1)}" fill="${C.chalk}"/>`;
  d += panel(-H, 0, 0, W) + panel(0, 0, L, W) + panel(L, 0, L + H, W) + panel(L + H, 0, 2 * L + H, W) + panel(0, -H, L, 0) + panel(0, W, L, W + H);
  const tab = (pts) => `<path d="M${pts.map(([a, b]) => q(a, b)).join('L')}Z" fill="${C.straw200}" stroke="none"/>`;
  const gl = [
    [[0, -H], [-G, -H + 6], [-G, -6], [0, 0]], [[L, -H], [L + G, -H + 6], [L + G, -6], [L, 0]],
    [[0, W + H], [-G, W + H - 6], [-G, W + 6], [0, W]], [[L, W + H], [L + G, W + H - 6], [L + G, W + 6], [L, W]],
  ];
  gl.forEach((p) => { d += tab(p); });
  const lt = [[2 * L + H, .1 * W], [2 * L + H + T, .1 * W + 8], [2 * L + H + T, .9 * W - 8], [2 * L + H, .9 * W]];
  d += tab(lt);
  // six cells in the base (3 by 2)
  for (let i = 1; i < 3; i++) d += `<path d="M${X(i * L / 3)} ${Y(0)}V${Y(W)}" stroke="${C.fog4}" fill="none"/>`;
  d += `<path d="M${X(0)} ${Y(W / 2)}H${X(L)}" stroke="${C.fog4}" fill="none"/>`;
  // folds, dashed
  const f = (a, b, c2, d2) => `M${X(a)} ${Y(b)}L${X(c2)} ${Y(d2)}`;
  d += `<path d="${f(0, -H, 0, W + H)}${f(L, -H, L, W + H)}${f(0, 0, L, 0)}${f(0, W, L, W)}${f(L + H, 0, L + H, W)}${f(2 * L + H, .1 * W, 2 * L + H, .9 * W)}" stroke="${C.iron}" stroke-width="1" stroke-dasharray="6 4" fill="none"/>`;
  // cuts, solid: the outline of the whole sheet
  const cut = [[0, -H], [L, -H], [L + G, -H + 6], [L + G, -6], [L, 0], [L + H, 0], [2 * L + H, 0], [2 * L + H, .1 * W], [2 * L + H + T, .1 * W + 8], [2 * L + H + T, .9 * W - 8], [2 * L + H, .9 * W], [2 * L + H, W], [L + H, W], [L, W],
    [L + G, W + 6], [L + G, W + H - 6], [L, W + H], [0, W + H], [-G, W + H - 6], [-G, W + 6], [0, W], [-H, W], [-H, 0], [0, 0], [-G, -6], [-G, -H + 6]];
  d += `<path d="M${cut.map(([a, b]) => q(a, b)).join('L')}Z" stroke="${C.iron}" stroke-width="2" stroke-linejoin="miter" fill="none"/>`;
  const defs = `<defs><pattern id="bxh" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" fill="none" stroke="${C.iron}" stroke-width="1"/></pattern></defs>`;
  s += svgBox(P, nx, ny, nw + 24, nh + 24, `<g transform="translate(${-nx} ${-ny})">${defs}${d}</g>`);
  // names inside the panels
  s += lab(P, { id: 'back-wall', x: X(0), y: Y(-H) + (H * k - 17) / 2, w: L * k, ta: 'center', c: C.iron6, h: 'Back wall' });
  s += lab(P, { id: 'front-wall', x: X(0), y: Y(W) + (H * k - 17) / 2, w: L * k, ta: 'center', c: C.iron6, h: 'Front wall' });
  s += lab(P, { id: 'side', x: X(-H), y: Y(0) + 8, w: H * k, ta: 'center', c: C.iron6, h: 'Side' }) + lab(P, { id: 'side-b', x: X(L), y: Y(0) + 8, w: H * k, ta: 'center', c: C.iron6, h: 'Side' });
  // DU2: two lines inside the last cell, clear of the grid line at two thirds
  s += lab(P, { id: 'base', x: X(2 * L / 3) + 6, y: Y(W) - 42, w: L * k / 3 - 18, ta: 'right', c: C.iron6, html: `Base,<br>${num(P, '6')} ${br ? 'cells' : 'items'}` });
  // the lid: the mark, then the four facts (or the brand's own words)
  const lx = X(L + H), ly = Y(0), lw = L * k, lh = W * k, pad = a4 ? 12 : 16;
  const mh = br ? 40 : a4 ? 24 : 28;
  s += rect(P, { id: 'box', x: lx + pad, y: ly + pad, w: markW(th, mh), h: mh, html: drawMark(th, mh, C.iron, 'bx1') });
  s += lab(P, { id: 'lid-outside', x: lx + lw - pad - 80, y: ly + pad, w: 80, ta: 'right', c: C.iron6, h: 'Lid, outside' });
  if (br) {
    // The name is measured in the book's own face: it wraps at 16 (two lines at most), then steps to 13 (the page's own sizes), and the line under it sits below its last line.
    const nmFace = faceFor(th, 'body', 600), nm16 = wrap(th.brand.name, nmFace, 16, lw - 2 * pad);
    const nmFit = nm16.length <= 2 ? { size: 16, lines: nm16 } : fitName(th.brand.name, nmFace, lw - 2 * pad, [13], { maxLines: 3 }), nmLine = nmFit.size === 16 ? 24 : 17;
    const nmY = ly + pad + mh + 16;
    s += t(P, { id: 'all.name', x: lx + pad, y: nmY, w: lw - 2 * pad, size: nmFit.size, line: nmLine, wt: 600, c: C.iron, h: th.brand.name });
    s += t(P, { id: 'line', x: lx + pad, y: nmY + nmFit.lines.length * nmLine + 4, w: lw - 2 * pad, size: 13, line: 17, c: C.iron, h: th.brand.line || '' });
  } else {
    const cy = ly + lh - 2 * (a4 ? 56 : 62) - pad, ch = a4 ? 56 : 62, cw2 = (lw - 2 * pad) / 2;
    const facts = [['Stock', num(P, '350 gsm')], ['Open', num(P, '09:00')], ['Close', num(P, '17:00')], ['Place', 'North Hobart']];
    s += rect(P, { x: lx + pad, y: cy, w: lw - 2 * pad, h: 1, bg: C.iron, cls: 'hl' }) + rect(P, { x: lx + pad, y: cy + ch, w: lw - 2 * pad, h: 1, bg: C.fog4, cls: 'hl' }) + rect(P, { x: lx + pad + cw2, y: cy, w: 1, h: 2 * ch, bg: C.fog4, cls: 'hl' });
    facts.forEach(([key, val], i) => {
      const fx = lx + pad + (i % 2) * cw2 + (i % 2 ? 10 : 0), fy = cy + Math.floor(i / 2) * ch;
      s += lab(P, { id: 'label', x: fx, y: fy + 8, w: cw2 - 12, c: C.iron6, h: key });
      s += t(P, { id: 'text', x: fx, y: fy + 28, w: cw2 - (i % 2 ? 8 : 12), size: 16, line: 24, wt: 600, c: C.iron, html: val });
    });
  }
  // dimensions under the net
  const dy = Y(W + H) + 20;
  const seg = [[-H, 0, '60'], [0, L, '210'], [L, L + H, '60'], [L + H, 2 * L + H, '210'], [2 * L + H, 2 * L + H + T, '20']];
  let dm = '';
  seg.forEach(([a, b]) => { dm += `<path d="M${X(a)} ${dy}H${X(b)}M${X(a)} ${dy - 5}V${dy + 5}M${X(b)} ${dy - 5}V${dy + 5}" stroke="${C.iron}" stroke-width="1" fill="none"/>`; });
  // DU3: the sheet height as a chain too (60 + 140 + 60 = 260), left of the net, same tick style as the one below
  const vx = nx - 16, vseg = [[-H, 0, '60'], [0, W, '140'], [W, W + H, '60']];
  vseg.forEach(([a, b]) => { dm += `<path d="M${vx} ${Y(a)}V${Y(b)}M${vx - 5} ${Y(a)}H${vx + 5}M${vx - 5} ${Y(b)}H${vx + 5}" stroke="${C.iron}" stroke-width="1" fill="none"/>`; });
  s += svgBox(P, 0, 0, g.w, g.h, dm);
  seg.forEach(([a, b, v]) => { s += lab(P, { id: 'label-b', x: (X(a) + X(b)) / 2 - 20, y: dy + 8, w: 40, ta: 'center', c: C.iron, html: num(P, v) }); });
  vseg.forEach(([a, b, v]) => { s += lab(P, { id: 'label-c', x: vx - 12 - 40, y: (Y(a) + Y(b)) / 2 - 8.5, w: 40, ta: 'right', c: C.iron, html: num(P, v) }); });
  const scaleSay = a4 ? `Drawn at ${num(P, '1 : ' + (96 / 25.4 / k).toFixed(1))}; print at ${num(P, '1 : 1')}.` : 'Not to scale.';
  const capH = a4 ? 48 : 24;
  s += t(P, { id: 'sizes-millimetres-lid', x: m, y: dy + 32, w: a4 ? g.inner : 830, size: 16, line: 24, c: C.iron, html: `All sizes are millimetres. ${scaleSay} The lid hinges on the right wall and its tab tucks under the front.` });
  // the right column (wide) or the lower half (A4): the folded box, the legend, the spec
  const rx = a4 ? m : 896, rw = a4 ? g.inner : g.right - 896, ry = a4 ? dy + 32 + capH + 40 + 24 : 128;
  const ew = Math.round(L * k), eh = Math.round(H * k), ey = ry + 32;
  s += rule(P, rx, ry, a4 ? 340 : rw) + t(P, { id: 'folded-front', x: rx, y: ry + 12, size: 16, line: 24, wt: 600, c: C.iron, h: 'Folded, front' });
  s += svgBox(P, rx, ry + 48, ew + 1, eh + 1, `<rect x=".5" y=".5" width="${ew}" height="${eh}" fill="${C.chalk}" stroke="${C.iron}"/><path d="M.5 14H${ew}" stroke="${C.iron}" fill="none"/>`);
  const emh = br ? Math.min(eh - 32, 36) : 24;
  s += rect(P, { id: 'box-b', x: rx + Math.round((ew - markW(th, emh)) / 2), y: ry + 48 + 14 + Math.round((eh - 14 - emh) / 2), w: markW(th, emh), h: emh, html: drawMark(th, emh, C.iron, 'bx2') });
  const lgx = a4 ? m + 380 : rx, lgy = a4 ? ry : ry + 48 + eh + 28, lgw = a4 ? g.inner - 380 : rw;
  s += rule(P, lgx, lgy, lgw) + t(P, { id: 'line-types', x: lgx, y: lgy + 12, size: 16, line: 24, wt: 600, c: C.iron, h: 'Line types' });
  const lg = [['Cut', `<path d="M0 6H56" fill="none" stroke="${C.iron}" stroke-width="2"/>`], ['Fold', `<path d="M0 6H56" fill="none" stroke="${C.iron}" stroke-width="1" stroke-dasharray="6 4"/>`], ['Glue tab', `<rect x=".5" y=".5" width="55" height="11" fill="${C.straw200}" stroke="${C.iron}"/>`],
    [br ? 'Cell guide, not cut' : 'Insert guide, not cut', `<path d="M0 6H56" fill="none" stroke="${C.fog4}" stroke-width="1"/>`]];
  lg.forEach(([nm, art], i) => {
    const y = lgy + 44 + i * 28;
    s += svgBox(P, lgx, y + 6, 56, 12, `<defs><pattern id="bxh2" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" fill="none" stroke="${C.iron}" stroke-width="1"/></pattern></defs>${art}`);
    s += t(P, { id: 'text-b', x: lgx + 72, y, size: 16, line: 24, c: C.iron, h: nm });
  });
  const spy = lgy + 44 + 4 * 28 + (a4 ? 16 : 12), spx = a4 ? m : rx, spw = a4 ? g.inner : rw;
  const spec = [['Box', `${num(P, '210 x 140 x 60 mm')}`], ['Flat sheet', `${num(P, '560 x 260 mm')}`], ['Stock', `${num(P, '350 gsm')} board`], ['Holds', `${num(P, '6')} ${br ? 'items' : 'inserts'}, 3 by 2`]];
  const sc = a4 ? 2 : 1, scw0 = a4 ? Math.floor((spw - 24) / 2) : spw, sy2 = a4 ? Math.max(spy, ey + eh + 60) + 24 : spy;
  spec.forEach(([key, val], i) => {
    // DU2: on A4 the right spec column starts where "Line types" starts (lgx), so the two hairlines share one x
    const col = i % sc, cx = a4 ? (col ? lgx : spx) : spx, scw = a4 ? (col ? spx + spw - lgx : lgx - 40 - spx) : scw0, y = sy2 + Math.floor(i / sc) * 40;
    s += rule(P, cx, y, scw, i < sc ? C.iron : C.fog4) + t(P, { id: 'text-c', x: cx, y: y + 8, size: 16, line: 24, wt: 600, c: C.iron, h: key }) + t(P, { id: 'text-d', x: cx + 104, y: y + 8, w: scw - 104, size: 16, line: 24, c: C.iron, html: val });
  });
  const py = sy2 + Math.ceil(spec.length / sc) * 40 + 12;
  if (a4) s += t(P, { id: 'text-e', x: spx, y: py, w: spw, size: 16, line: 24, c: C.iron, h: br ? 'Print is one ink on one stock.' : say.print });
  return frame(P, s);
});

// ================================================================== trays
// A job sheet: ruled rows of job, quantity, start and due, a binder clip on top, and a job card clipped to its edge. One ink, Iron, on Chalk. A customer's sheet is the blank form.
const SHEET = [
  ['Business cards', 250, '09:00', '10:30'], ['Letterhead', 500, '09:00', '11:00'], ['Tote bags', 40, '09:30', '12:00'], ['Poster, A2', 12, '10:30', '11:30'],
  ['Swing tags', 300, '11:00', '13:00'], ['Logo refresh', 1, '13:00', '16:00'], ['Print run', 80, '14:00', '17:00'],
];
export const trays = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, say = th.rules?.say || {};
  const hw = a4 ? g.inner : 1184, hl = est(title(th, 'trays'), hw), hy = 56 + hl * 52;
  let s = head(P, th, 'trays', hw);
  const sx = m, sy = a4 ? hy + 56 : 150, sw = a4 ? 560 : 744, rowH = a4 ? 64 : 44, n = 7;
  const cItem = sx + 24, cCount = sx + (a4 ? 280 : 440), cIn = sx + (a4 ? 306 : 470), cOut = sx + (a4 ? 380 : 560), cDone = sx + (a4 ? 460 : 650);
  const hdrY = sy + 76, rowsY = hdrY + 36, sh = rowsY - sy + n * rowH + 20;
  s += rect(P, { x: sx, y: sy, w: sw, h: sh, bg: C.chalk, bd: C.iron });
  // binder clip on the top edge
  s += svgBox(P, sx + (a4 ? 256 : 280), sy - 24, 72, 40, `<rect x="0" y="12" width="72" height="28" fill="${C.iron}"/><path d="M14 12V4H58V12" stroke="${C.iron}" stroke-width="3" fill="none"/>`);
  // head: sheet name, the order, date and owner lines
  s += t(P, { id: 'text', x: cItem, y: sy + 16, size: 16, line: 24, wt: 600, c: C.iron, h: br ? 'Job sheet' : 'Job sheet' });
  s += t(P, { id: 'text-b', right: sx + sw - 24, y: sy + 16, size: 16, line: 24, c: C.iron, html: br ? 'Order ' + '<span style="display:inline-block;width:64px;border-bottom:1px solid ' + C.iron + '">&nbsp;</span>' : `Order ${num(P, '0417')}` });
  s += lab(P, { id: 'date', x: cItem, y: sy + 48, c: C.iron6, h: 'Date' }) + rect(P, { x: cItem + 40, y: sy + 60, w: 120, h: 1, bg: C.iron, cls: 'hl' });
  s += lab(P, { id: 'owner', x: cItem + 200, y: sy + 48, c: C.iron6, h: 'Owner' }) + rect(P, { x: cItem + 248, y: sy + 60, w: 120, h: 1, bg: C.iron, cls: 'hl' });
  // column heads
  s += lab(P, { id: 'item', x: cItem, y: hdrY + 8, c: C.iron, h: 'Item' }) + lab(P, { id: 'qty', x: cCount - 48, y: hdrY + 8, w: 64, ta: 'right', c: C.iron, h: 'Qty' });
  s += lab(P, { id: 'start', x: cIn, y: hdrY + 8, c: C.iron, h: 'Start' }) + lab(P, { id: 'due', x: cOut, y: hdrY + 8, c: C.iron, h: 'Due' }) + lab(P, { id: 'done', x: cDone - 6, y: hdrY + 8, c: C.iron, h: 'Done' });
  s += rect(P, { x: sx + 12, y: hdrY + 32, w: sw - 24, h: 2, bg: C.iron, cls: 'hl' });
  for (let i = 0; i < n; i++) {
    const y = rowsY + i * rowH;
    if (i) s += rect(P, { x: sx + 12, y, w: sw - 24, h: 1, bg: C.fog4, cls: 'hl' });
    s += rect(P, { x: cDone, y: y + (rowH - 18) / 2, w: 18, h: 18, bd: C.iron });
    if (br) { if (i === 0) s += rect(P, { id: 'box', x: cItem, y: y + (rowH - 24) / 2, w: 240, h: 24, html: dashed(240, 24, C.iron6) }) + lab(P, { id: 'add-each-job', x: cItem + 252, y: y + (rowH - 17) / 2, c: C.iron6, wt: 400, h: 'Add each job here' }); continue; }
    const [nm, c, a, b] = SHEET[i], ty = y + (rowH - 24) / 2;
    s += t(P, { id: 'text-c', x: cItem, y: ty, size: 16, line: 24, wt: 600, c: C.iron, h: nm });
    s += t(P, { id: 'text-d', x: cCount - 48, y: ty, w: 64, ta: 'right', size: 16, line: 24, wt: 600, c: C.iron, st: 'font-variant-numeric:tabular-nums;', h: String(c) });
    s += t(P, { id: 'text-e', x: cIn, y: ty, size: 16, line: 24, c: C.iron, html: num(P, a) }) + t(P, { id: 'text-f', x: cOut, y: ty, size: 16, line: 24, c: C.iron, html: num(P, b) });
  }
  // the job card, clipped across the sheet's right edge
  const cx = sx + sw - 36, cy = a4 ? sy + 120 : sy + 64, cw = a4 ? 794 - m - (sx + sw - 36) : 200, ch = 300;   // the card's clip starts 22 px past the Done boxes, in the sheet's empty margin
  s += rect(P, { x: cx, y: cy, w: cw, h: ch, bg: C.chalk, bd: C.iron });
  s += svgBox(P, cx + Math.round(cw / 2) - 20, cy - 24, 40, 36, `<rect x="0" y="12" width="40" height="24" fill="${C.iron}"/><path d="M8 12V4H32V12" stroke="${C.iron}" stroke-width="3" fill="none"/>`);   // the hanger sits on the card's top edge, centred
  const px = cx + 32, pw = cw - 48;
  if (br) {
    s += lab(P, { id: 'job-card', x: px, y: cy + 20, c: C.iron6, h: 'Job card' });
    ['Job', 'Qty', 'Start', 'Due'].forEach((nm, i) => { s += lab(P, { id: 'label', x: px, y: cy + 60 + i * 56, c: C.iron6, h: nm }) + rect(P, { id: 'box-b', x: px, y: cy + 84 + i * 56, w: pw, h: 24, html: dashed(pw, 24, C.iron6) }); });
  } else {
    s += lab(P, { id: 'job-card-b', x: px, y: cy + 20, c: C.iron6, h: 'Job card' });
    s += t(P, { id: 'business-cards', x: px, y: cy + 48, w: pw, size: 24, line: 32, c: C.iron, h: 'Business cards' });
    s += t(P, { id: 'cards', x: px, y: cy + 116, w: pw, size: 16, line: 24, wt: 600, c: C.iron, html: `${num(P, '250')} cards` });
    s += rect(P, { x: px, y: cy + 152, w: pw, h: 1, bg: C.fog4, cls: 'hl' });
    s += t(P, { id: 'start-b', x: px, y: cy + 164, size: 16, line: 24, c: C.iron, html: `Start ${num(P, '09:00')}` }) + t(P, { id: 'due-b', x: px, y: cy + 192, size: 16, line: 24, c: C.iron, html: `Due ${num(P, '10:30')}` });
    s += t(P, { id: 'pack-flat-then', x: px, y: cy + 232, w: pw, size: 13, line: 17, wt: 600, c: C.iron6, h: 'Pack flat, then to the counter.' });
  }
  // how it runs: three steps, then the ink
  const steps = br
    ? ['Write the quantity and the start time as each job goes on.', 'Write the due time when it is done.', 'Clip the job card to the work. It moves with the job.']
    : ['Write the quantity and the start time as each job goes on.', 'Write the due time when it is done.', 'The first job on sets the day: Open 09:00.'];
  const rx = a4 ? m : cx + cw + 40, rw = a4 ? g.inner : g.right - (cx + cw + 40), ry = a4 ? sy + sh + 48 : 136;
  const sc = a4 ? 3 : 1, scw = a4 ? Math.floor((rw - 2 * 24) / 3) : rw;
  steps.forEach((st, i) => {
    const x = rx + (i % sc) * (scw + 24), y = ry + Math.floor(i / sc) * 96;
    s += rule(P, x, y, scw) + pin(P, x, y + 12, i + 1) + t(P, { id: 'text-g', x: x + 40, y: y + 12, w: scw - 40, size: 16, line: 24, c: C.iron, st: 'text-wrap:pretty;', h: st });
  });
  const iy = ry + Math.ceil(steps.length / sc) * 96 + (a4 ? 8 : 16);
  s += rule(P, rx, iy, rw) + t(P, { id: 'text-h', x: rx, y: iy + 12, w: rw, size: 16, line: 24, c: C.iron, h: br ? 'Print is one ink on one stock.' : say.print });
  return frame(P, s);
});
