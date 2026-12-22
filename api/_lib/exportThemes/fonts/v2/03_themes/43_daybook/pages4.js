// Daybook, batch P2 (Pro pages): type-roles, space, misuse. Each page branches on theme.source: a customer's book prints its own name, colours
// and mark, with neutral slots in place of Marlow Studio's sample. Four type sizes a page at most (48, 24, 16, 13).
// Mono only on a literal value (a time, hex, ratio or size); every word beside it is Instrument Sans. Four layout families, none shared with P1 or the Free pages:
// type-roles is one shelf label with its specs run out to the right edge, space is a dimensioned drawing, misuse is six drawn specimens with the right shape
// ghosted behind each wrong one.
import { t, frame, page, C, TAG_W, sv, demo, ratio, rect, esc, textOn, contrast, mix, num, lab, onGround, inkOn } from './tokens.js';
import { cpMark, MARK_D } from './pages3.js';
import { ico } from './pages1.js';
import { normalise } from '../../08_v2_book/lib/brand/palette.js';
import { faceFor, wrap, fitWord } from '../../08_v2_book/lib/brand/fit.js';

const TITLES = { 'type-roles': 'Type, set as it is used', space: 'Space around the mark', misuse: 'Spoiling the mark and stamp' };
const NEUTRAL = { 'type-roles': 'Type, set as it is used', space: 'Space around the mark', misuse: 'Ways to spoil the mark' };
const title = (th, id) => (th.source ? NEUTRAL[id] : TITLES[id]);
// Anybody 800 at the wide cut runs about 44 px a character: a rough count of the lines a headline takes in w px
const est = (s, w, k = 44) => { let n = 1, cur = 0; for (const word of s.split(' ')) { const l = (cur ? cur + 1 : 0) + word.length; if (cur && l * k > w) { n++; cur = word.length; } else cur = l; } return n; };
const head = (P, th, id, w) => t(P, { id: 'text', f: 'd', x: P.g.margin, y: 56, w, size: 48, line: 52, c: P.ground === C.iron ? inkOn(C.iron) : C.iron, h: title(th, id) });
const sentences = (s, max) => { const parts = String(s).match(/[^.!?]+[.!?]+/g) || [String(s)]; let out = ''; for (const p of parts) { if (out && (out + p).length > max) break; out += p; } return out.trim(); };
const pal = (th) => normalise(th.colours);
const fam = (css) => String(css).split(',')[0].replace(/['"]/g, '').trim();
const abs = (x, y, w, h, html, st = '') => `<div class="a" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${st}">${html}</div>`;
const svgBox = (P, x, y, w, h, inner) => rect(P, { id: 'box', x, y, w, h, html: `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block;overflow:visible">${inner}</svg>` });
const dashed = (w, h, c, r = 0) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block"><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="${r}" fill="none" stroke="${c}" stroke-dasharray="5 4"/></svg>`;
// the mark: Marlow Studio's tag, or a customer's symbol (square) drawn by their hook
const drawMark = (th, h, fg, id, role) => (th.source ? `<div data-nocheck>${th.hooks.mark(h, fg, fg, id).replace('<svg ', role ? '<svg data-role="mark" ' : '<svg ')}</div>` : cpMark(h, fg, role));
const markW = (th, h) => (th.source ? h : h * 3);

// ================================================================== type-roles
// One real shelf label, set in the book's four roles. Each line's face, weight and size run out to the right edge, joined by a leader.
export const typeRoles = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin;
  const dF = fam(th.fonts.display), bF = fam(th.fonts.body), dW = String(th.type.displayWeight || 800), tu = th.brand.typeUse || {};
  const cp = br ? { head: tu.heading || th.brand.name, lead: sentences(tu.standfirst || th.brand.description, 110) || 'Aa Bb Cc Dd Ee Ff Gg Hh', body: sentences(th.brand.audience || th.brand.description, 150) || 'abcdefghijklmnopqrstuvwxyz', label: tu.caption || 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' }
    : { head: 'Business cards', lead: 'Printed small, sent on time.', body: 'Uncoated card, printed in one ink. Proofs go out by 14:00, and we are open from 09:00.', label: 'Name the stock, then the size.' };
  const roles = [
    { role: 'Headline', f: 'd', size: 48, line: 52, wt: +dW, face: dF, wtx: dW, set: '48 / 52', text: cp.head },
    { role: 'Lead', f: 'b', size: 24, line: 32, wt: 400, face: bF, wtx: '400', set: '24 / 32', text: cp.lead },
    { role: 'Body', f: 'b', size: 16, line: 24, wt: 400, face: bF, wtx: '400', set: '16 / 24', text: cp.body },
    { role: 'Label', f: 'b', size: 13, line: 17, wt: 600, face: bF, wtx: '600', set: '13 / 17', text: cp.label },
  ];
  // the person's own steps (typeSteps): the drawn size stays inside the band, the printed numbers are the true ones
  for (const r of roles) { const u = (th.uiType || []).find((x) => x.name === r.role); if (u && u.draw !== undefined) { r.size = u.draw; r.line = u.drawLine; r.set = `${u.size} / ${u.line}`; if (u.weight) { r.wt = r.f === 'd' ? r.wt : u.weight; r.wtx = r.f === 'd' ? r.wtx : String(u.weight) } } }
  const cw = a4 ? g.inner : 840, pad = 32, tw = cw - 2 * pad, tx = m + pad, padV = a4 ? 36 : 28, hdr = a4 ? 36 : 0;
  // A branded book's own faces are measured (a long name wraps to the lines it really takes); Marlow Studio's sample keeps its estimate.
  const lines = (r) => (br ? wrap(r.text, faceFor(th, r.f === 'd' ? 'display' : 'body', r.wt), r.size, tw, r.f === 'd' ? th.type.track(r.size) : 0).length
    : r.role === 'Headline' ? est(r.text, tw, 52) : Math.ceil(r.text.length * (r.size === 24 ? 11.6 : r.size === 16 ? 7.6 : 7.2) / tw));
  const hl0 = 56 + est(title(th, 'type-roles'), a4 ? g.inner : 1184) * 52, cy = a4 ? hl0 + 40 : 136;
  let top = cy + 8; const bands = roles.map((r) => { const nl = lines(r), th_ = nl * r.line, h = 2 * padV + hdr + th_; const b = { ...r, y: top, h, ty: top + padV + hdr, nl }; top += h; return b; });
  let s = head(P, th, 'type-roles', a4 ? g.inner : 1184);
  s += rect(P, { x: m, y: cy, w: cw, h: top - cy, bg: C.chalk });
  s += rect(P, { x: m, y: cy, w: cw, h: 8, bg: C.iron });
  bands.forEach((b, i) => {
    if (i) s += rect(P, { x: m + pad, y: b.y, w: tw, h: 1, bg: C.fog4, cls: 'hl' });
    // FX1a: the sold-out time never wraps alone ("by 14:00." stays together)
    s += t(P, { id: 'text', f: b.f, x: tx, y: b.ty, w: tw, size: b.size, line: b.line, wt: b.wt, c: C.iron, ...(b.role === 'Body' && !br ? { html: esc(b.text).replace('open from 09:00.', '<span style="white-space:nowrap">sold out by 14:00.</span>') } : { h: b.text }) });
    const spec = `${esc(b.face)} ${num(P, b.wtx)}, ${num(P, b.set)}`;
    if (a4) {
      s += t(P, { id: 'text-b', x: tx, y: b.y + padV, size: 16, line: 24, wt: 600, c: C.iron, h: b.role });
      s += lab(P, { id: 'label', right: g.right - pad, y: b.y + padV + 3.5, wt: 400, c: C.iron6, html: spec });
    } else {
      const ym = b.ty + (b.nl * b.line) / 2, gx = m + cw + 48;
      s += rect(P, { x: m + cw, y: Math.round(ym), w: 32, h: 1, bg: C.iron, cls: 'hl' });
      s += t(P, { id: 'text-c', x: gx, y: Math.round(ym) - 28, size: 16, line: 24, wt: 600, c: C.iron, h: b.role });
      s += lab(P, { id: 'label-b', x: gx, y: Math.round(ym) + 6, wt: 400, c: C.iron6, html: spec });
    }
  });
  const ny = top + (a4 ? 32 : 28), nw = a4 ? Math.floor((g.inner - 40) / 2) : 400;   // FX1a: the two notes are one row of two equal columns
  const n1 = br ? 'Mono sets only literal values: a time, a hex, a ratio or a size.' : th.rules.say.mono, n2 = br ? 'Sizes and line heights are in pixels.' : th.rules.say.money;
  s += t(P, { id: 'text-d', x: m, y: ny, w: nw, size: 16, line: 24, c: C.iron, h: n1 });
  s += t(P, { id: 'text-e', x: m + nw + 40, y: ny, w: nw, size: 16, line: 24, c: C.iron, h: n2 });
  return frame(P, s);
});

// ================================================================== space
// A dimensioned drawing: the mark on a grid of X (a quarter of its height), the 2X clear zone, and the two smaller measures beside it.
export const space = page((P0, g, ctx, th) => {
  const P = onGround(P0, C.iron), ink = inkOn(C.iron);   // an ink page; the foot is the chalk strip
  const a4 = g.a4, br = !!th.source, m = g.margin, p = br ? pal(th) : null;
  const gN = br ? p.ground.name : 'Fog', lN = br ? 'light' : 'Chalk';
  const mu = br ? 4 : 12, X = a4 ? 40 : 36, zw = (mu + 4) * X, zh = 8 * X, mw = mu * X, mh = 4 * X;
  const hw = a4 ? g.inner : 1184, hy = 56 + est(title(th, 'space'), hw) * 52;
  let s = head(P, th, 'space', hw);
  const zx = m, zy = hy + 60, oy = zy - 36, L = 36, W = zw + 64, H = zh + 36;   // drawing box: zone starts L px down
  const k = C.iron, hairC = C.fog4;
  let grid = `<rect x="0" y="${L}" width="${zw}" height="${zh}" fill="${C.chalk}"/>`;
  for (let i = 1; i < zw / X; i++) grid += `<path d="M${i * X} ${L}V${L + zh}" stroke="${hairC}" stroke-width="1" fill="none"/>`;
  for (let j = 1; j < 8; j++) grid += `<path d="M0 ${L + j * X}H${zw}" stroke="${hairC}" stroke-width="1" fill="none"/>`;
  grid += `<rect x=".5" y="${L + .5}" width="${zw - 1}" height="${zh - 1}" fill="none" stroke="${k}" stroke-dasharray="6 4"/>`;
  s += rect(P, { x: zx, y: oy - 8, w: W + 8, h: H + 16, bg: C.chalk });   // a chalk plate, so the dimensions read as they did on the pale ground
  s += svgBox(P, zx, oy, W, H, grid);
  s += rect(P, { id: 'box', x: zx + 2 * X, y: zy + 2 * X, w: mw, h: mh, html: drawMark(th, mh, C.iron, 'sp1', true) });
  // construction over the mark (Chalk lines), then the dimension lines
  const mx0 = 2 * X, mx1 = 2 * X + mw, my0 = L + 2 * X, my1 = L + 6 * X;
  let over = '';
  for (let i = 1; i < mu; i++) over += `<path d="M${mx0 + i * X} ${my0}V${my1}" stroke="${C.chalk}" stroke-width="1" fill="none"/>`;
  for (let j = 1; j < 4; j++) over += `<path d="M${mx0} ${my0 + j * X}H${mx1}" stroke="${C.chalk}" stroke-width="1" fill="none"/>`;
  const dH = (x0, x1, y) => `<path d="M${x0} ${y}H${x1}M${x0} ${y - 5}V${y + 5}M${x1} ${y - 5}V${y + 5}" stroke="${k}" stroke-width="1" fill="none"/>`;
  const dV = (x, y0, y1) => `<path d="M${x} ${y0}V${y1}M${x - 5} ${y0}H${x + 5}M${x - 5} ${y1}H${x + 5}" stroke="${k}" stroke-width="1" fill="none"/>`;
  const lead = (d) => `<path d="${d}" stroke="${k}" stroke-width="1" stroke-dasharray="3 3" fill="none"/>`;
  over += dH(mx0, mx1, 20) + lead(`M${mx0} 20V${my0}M${mx1} 20V${my0}`);           // the mark's width
  over += dV(zw + 24, my0, my1) + lead(`M${mx1} ${my0}H${zw + 24}M${mx1} ${my1}H${zw + 24}`); // its height
  over += dH(0, mx0, L + 4 * X) + dV(X, my0, my0 + X) + dV(mx0 + mw / 2, my1, L + zh);
  s += svgBox(P, zx, oy, W, H, over);
  const dl = (x, y, w, txt, ta = 'center', bg = false) => lab(P, { id: 'label', x, y, w, ta, c: C.iron, st: bg ? `background:${C.chalk};` : '', html: num(P, txt) });
  s += dl(zx + (mx0 + mx1) / 2 - 24, oy - 2, 48, `${mu}X`);
  s += dl(zx + zw + 34, zy + 4 * X - 8.5, 32, '4X', 'left');
  s += dl(zx + X - 16, zy + 4 * X - 26, 32, '2X', 'center', true);
  s += dl(zx + X + 10, zy + 2.5 * X - 8.5, 20, 'X', 'left', true);
  s += dl(zx + mx0 + mw / 2 + 10, zy + 7 * X - 8.5, 32, '2X', 'left', true);
  // below the drawing: what X is
  const capY = zy + zh + 24;
  s += t(P, { id: 'quarter-mark-height', x: zx, y: capY, w: a4 ? g.inner : 560, size: 16, line: 24, c: ink, html: `${num(P, 'X')} is a quarter of the mark's height. Clear space is ${num(P, '2X')} on every side, and nothing enters it: no type, no photo edge, no other mark.` });
  // the two smaller measures, ruled
  const rx = a4 ? m : 784, rw = a4 ? g.inner : g.right - 784, r1 = a4 ? capY + 96 : zy;
  s += rect(P, { x: rx, y: r1, w: rw, h: 1, bg: ink, cls: 'hl' });
  s += t(P, { id: 'smallest-size', x: rx, y: r1 + 12, size: 16, line: 24, wt: 600, c: ink, h: 'Smallest size' });
  const bigH = br ? 96 : 64, smH = br ? 48 : 16, my = r1 + 56;
  s += rect(P, { id: 'box-b', x: rx, y: my + bigH - smH, w: markW(th, smH), h: smH, html: drawMark(th, smH, ink, 'sp2', true) });
  s += rect(P, { id: 'box-c', x: rx + 96, y: my, w: markW(th, bigH), h: bigH, html: drawMark(th, bigH, ink, 'sp3', true) });
  s += lab(P, { id: 'actual-size', x: rx, y: my + bigH + 8, c: ink, h: 'Actual size' }) + lab(P, { id: 'label-b', x: rx + 96, y: my + bigH + 8, c: ink, h: br ? 'Twice' : 'Four times' });
  const minTxt = `${num(P, '48 px')} wide on screen, ${num(P, '16 mm')} wide in print.`;
  s += a4 ? t(P, { id: 'text', x: rx + 360, y: my, w: rw - 360, size: 16, line: 24, c: ink, html: minTxt }) : t(P, { id: 'text-b', x: rx, y: my + bigH + 36, w: rw, size: 16, line: 24, c: ink, html: minTxt });
  const r2 = a4 ? r1 + 188 : my + bigH + 36 + 24 + 28;
  s += rect(P, { x: rx, y: r2, w: rw, h: 1, bg: ink, cls: 'hl' });
  s += t(P, { id: 'stamp-own-space', x: rx, y: r2 + 12, size: 16, line: 24, wt: 600, c: ink, h: 'The stamp has its own space' });
  const ty = r2 + 52;
  s += rect(P, { id: 'box-d', x: rx, y: ty, w: TAG_W + 48, h: 96, html: dashed(TAG_W + 48, 96, k) });
  s += rect(P, { id: 'box-e', x: rx + 24, y: ty + 24, w: TAG_W, h: 48, html: `<svg width="${TAG_W}" height="48" viewBox="0 0 ${TAG_W} 48" style="display:block"><rect x=".5" y=".5" width="${TAG_W - 1}" height="47" fill="none" stroke="${ink}"/><rect x="10.5" y="16.5" width="7" height="15" fill="none" stroke="${ink}"/></svg>` });
  s += svgBox(P, rx + 104, ty, 12, 24, `<path d="M6 0V24M1 .5H11M1 23.5H11" stroke="${ink}" fill="none"/>`);
  s += lab(P, { id: 'label-c', x: rx + 120, y: ty + 3.5, c: ink, html: num(P, '24 px') });
  s += t(P, { id: 'stamp-keeps-every', x: rx + TAG_W + 72, y: ty - 4, w: rw - TAG_W - 72, size: 16, line: 24, c: ink, html: `The stamp ${num(P, `${TAG_W} x 48`)} keeps ${num(P, '24 px')} of ${gN} or ${lN} on every side.` });
  return frame(P, s, { ink, strip: true });
});

// ================================================================== misuse
// Six drawn specimens. Each wrong one is drawn (all inside data-rule-demo="dont") with a dashed ghost of the right shape where the fault is one of shape;
// under it the fix, as a sentence. Marlow Studio's six are the tag's; a customer's are the mark's.
export const misuse = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, p = br ? pal(th) : null, say = th.rules?.say || {};
  // FX1a: Marlow Studio's six are two groups (the mark's four, then the tag's two), each under its own label, and every piece of art sits in a fixed 100 px box so a row's art shares one centre line
  const cols = a4 ? 2 : 3, gap = a4 ? 18 : 28, cw0 = Math.floor((g.inner - (cols - 1) * gap) / cols), stH = br ? (a4 ? 128 : 112) : (a4 ? 128 : 76), mh = br ? 48 : (a4 ? 64 : 56), stT = 168;   // FX2b: Marlow Studio's marks are 56 (A4 64) high, the tag row's art box is 168
  let cw = cw0;
  const hw = a4 ? g.inner : 1184, hy = 56 + est(title(th, 'misuse'), hw) * 52;
  const y0 = hy + (a4 ? 40 : 28), pitch = (a4 ? 36 + stH + 12 + 48 + 28 : 232);
  const ghost = (w, h) => dashed(w, h, C.iron);
  const shape = (w, h, fill) => `<svg width="${w}" height="${h}" viewBox="0 0 160 48" preserveAspectRatio="none" style="display:block"><path fill-rule="evenodd" fill="${fill}" d="M0 0H160V48H0Z M10 16H18V32H10Z"/></svg>`;
  const mw = markW(th, mh), cyy = (stH - mh) / 2;
  let cx = (cw - mw) / 2;
  const hlName = br ? (p.highlight || p.accent || p.ink).name : 'Flare';
  // FX2b: Marlow Studio's "Two tags" page thumbnail is 240 x 168 with two 108 x 32 tags; a customer's keeps 132 x 92
  const faint = mix(C.iron, P.ground, 0.72), thumb = () => {
    const w = br ? 132 : 240, h = br ? 92 : 168, bh = br ? stH : stT, e = br ? 12 : 16, tw = br ? markW(th, 20) : 108, thh = br ? 20 : 32;
    const one = (x, y) => abs(x, y, tw, thh, br ? drawMark(th, 20, C.iron, 'mm' + x + y, false) : shape(tw, thh, C.flare));
    return abs((cw - w) / 2, (bh - h) / 2, w, h, `<div class="a" style="left:0;top:0;width:${w}px;height:${h}px;background:${C.chalk};border:1px solid ${C.iron}"></div>${one(e, e)}${one(w - e - tw, h - e - thh)}`);
  };
  const cell = {
    // Marlow Studio: the tag's six
    r1: () => abs(cx, cyy, mw, mh, `<svg width="${mw}" height="${mh}" viewBox="0 0 30 10" style="display:block"><defs><clipPath id="rc1"><rect width="30" height="10" rx="2.6"/></clipPath></defs><path clip-path="url(#rc1)" fill-rule="evenodd" fill="${C.iron}" d="${MARK_D}"/></svg>`),
    r2: () => abs(cx, cyy, mw, mh, cpMark(mh, C.flare, false)),
    r3: () => abs(cx - mw * 0.25, cyy, mw * 1.5, mh, `<div style="width:${mw * 1.5}px;height:${mh}px">${cpMark(mh, C.iron, false).replace(/width="\d+"/, `width="${mw * 1.5}"`).replace('<svg ', '<svg preserveAspectRatio="none" ')}</div>`),
    r4: () => abs(cx, cyy, mw, mh, `<svg width="${mw}" height="${mh}" viewBox="0 0 30 10" style="display:block"><path fill-rule="evenodd" fill="${C.iron}" d="${MARK_D.replace('M3 3.5H5V6.5H3Z ', '')}"/></svg>`),
    r5: () => thumb(),
    r6: () => abs((cw - 280) / 2, (stT - 100) / 2, 280, 100, `<div class="a" style="left:0;top:0;width:280px;height:100px;background:${C.iron}"></div>` + abs(64, 17, 152, 46, shape(152, 46, C.flare))),
    // a customer's six: the mark's
    b1: () => abs(cx - 36, cyy, mw * 1.6, mh, `<div style="transform:scale(1.6,1);transform-origin:0 0">${drawMark(th, mh, C.iron, 'ms1', false)}</div>`),
    b2: () => abs(cx, cyy, mw, mh, `<div style="transform:rotate(-14deg)">${drawMark(th, mh, C.iron, 'ms2', false)}</div>`),
    b3: () => abs(cx, cyy, mw, mh, drawMark(th, mh, th.logo?.image ? C.iron : C.flare, 'ms3', false)),
    b4: () => abs(cx, cyy, mw, mh, drawMark(th, mh, faint, 'ms4', false)),
    b5: () => abs(cx - 40, cyy, mw, mh, drawMark(th, mh, C.iron, 'ms5', false)) + abs(cx - 40 + mw + 2, cyy + 10, 160, 28, `<div style="font-family:${th.fonts.display};font-size:${fitWord((th.brand.name.length <= 10 ? th.brand.name : th.brand.name.split(/\s+/)[0]), faceFor(th, 'display'), 160, 24, { floor: 12 })}px;line-height:28px;color:${C.iron};white-space:nowrap">${esc((th.brand.name.length <= 10 ? th.brand.name : th.brand.name.split(/\s+/)[0]))}</div>`),
    b6: () => thumb(),
  };
  const tgRatio = ratio(C.flare, C.iron);
  const items = br ? [
    ['Stretched', 'b1', 'Scale from a corner and keep the proportions. Never pull one side.'],
    ['Tilted', 'b2', 'Keep the mark level. It never turns.'],
    ['Wrong colour', 'b3', `The mark is ${p.ink.name} or light. Never ${hlName}.`],
    ['Low contrast', 'b4', `Keep the mark at ${num(P, '3:1')} or more against its ground.`],
    ['Crowded', 'b5', 'Leave the clear space. Nothing touches the mark.'],
    ['Two marks', 'b6', 'Show the mark once a page. The stamp is the only repeat.'],
  ] : [
    ['Rounded corners', 'r1', 'Keep the corners square. The stamp is cut, never moulded.'],
    ['Flare mark', 'r2', 'A red mark reads as a second stamp.'],
    ['Stretched', 'r3', `Scale from a corner and keep ${num(P, '3:1')}. Never pull it wider.`],
    ['Slot removed', 'r4', 'Keep the slot. It is what makes the mark a stamp.'],
    ['Two stamps', 'r5', say.highlight],
    ['Stamp on Iron', 'r6', 'On Iron the stamp sinks and its hours go unread.'],
  ];
  let s = head(P, th, 'misuse', hw);
  // Marlow Studio: 16:9 is four mark cells in one row, then two tag cells half a page each; A4 is two columns, the mark's two rows, then the tag's row
  const G = { hd: 44 + stH + 12 + 48 + 28 }, gm = hy + (a4 ? 24 : 28), g1 = gm + 24, g2 = a4 ? g1 + 2 * G.hd + 16 + 24 : g1 + 204 + 20 + 24;
  if (!br) { s += lab(P, { id: 'mark', x: m, y: gm, c: C.iron6, h: 'Mark' }) + lab(P, { id: 'stamp', x: m, y: g2 - 24, c: C.iron6, h: 'Stamp' }); }
  items.forEach(([name, key, fix], i) => {
    let x = m + (i % cols) * (cw0 + gap), y = y0 + Math.floor(i / cols) * pitch;
    cw = cw0;
    if (!br && !a4) { const c4 = Math.floor((g.inner - 3 * gap) / 4), c2 = Math.floor((g.inner - gap) / 2); if (i < 4) { cw = c4; x = m + i * (c4 + gap); y = g1; } else { cw = c2; x = m + (i - 4) * (c2 + gap); y = g2; } }
    else if (!br) y = i < 4 ? g1 + Math.floor(i / 2) * G.hd : g2;
    cx = (cw - mw) / 2;
    s += rect(P, { x, y, w: cw, h: 1, bg: C.iron, cls: 'hl' });
    s += rect(P, { id: 'box', x, y: y + 10, w: 24, h: 24, html: ico('sold', 24, C.iron) });
    s += t(P, { id: 'text', x: x + 34, y: y + 10, size: 16, line: 24, wt: 600, c: C.iron, h: name });
    const bh = !br && (key === 'r5' || key === 'r6') ? stT : stH;   // the tag row's art box is taller
    s += demo('dont', rect(P, { id: 'box-b', x, y: y + 44, w: cw, h: bh, html: cell[key]() }));
    if (key === 'r6') s += lab(P, { id: 'flare-iron', x: x + (cw - 280) / 2, y: y + 44 + (bh - 100) / 2 + 78, w: 280, ta: 'center', c: C.chalk, wt: 600, html: `Flare on Iron ${num(P, tgRatio)}` });
    const fixAttr = typeof fix === 'string' && !fix.includes('<') ? { h: fix } : { html: fix };
    s += t(P, { id: 'text-b', x, y: y + 44 + bh + 12, w: !br && !a4 && key === 'r6' ? 380 : cw, size: 16, line: 24, c: C.iron, ...fixAttr });   // 16:9: the tag-on-Iron line stops short of the stamp
  });
  return frame(P, s);
});
