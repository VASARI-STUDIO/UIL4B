// Daybook, batch P1 (Pro pages): contents, who, mark, pairs. Each page branches on theme.source: a customer's book prints its own name, colours and mark,
// and neutral slots in place of Cold Prove's bakery sample (BUILD_SPEC section 8). Four type sizes a page at most (48, 24, 16, 13).
// Mono only on a literal value (a time, hex, ratio or size); every word beside it is Instrument Sans. No two pages share a layout:
// contents is a dial, who is a fact row beside a photo frame, mark shows one object large in three settings, pairs is a 6 by 6 matrix.
import { t, frame, page, C, sv, demo, ratio, verdictWord, rect, esc, textOn, contrast, PARTS, num, lab, mix } from './tokens.js';
import { pages as pageList } from '../../08_v2_book/lib/pagelist.js';
import { normalise } from '../../08_v2_book/lib/brand/palette.js';
import { faceFor, wrap, measure } from '../../08_v2_book/lib/brand/fit.js';

const TITLES = { contents: 'A day, in six parts', who: 'Rested overnight, gone by two', mark: 'The mark is a bread tag', pairs: 'Which colour reads on which' };
const NEUTRAL_TITLES = { contents: 'The book in six parts', who: 'The brand', mark: 'The mark', pairs: 'Which colour reads on which' };
const title = (th, id) => (th.source ? NEUTRAL_TITLES[id] : TITLES[id]);
// Anybody 800 at the wide cut runs about 44 px a character: a rough count of the lines a headline takes in w px
const est = (s, w, k = 44) => { let n = 1, cur = 0; for (const word of s.split(' ')) { const l = (cur ? cur + 1 : 0) + word.length; if (cur && l * k > w) { n++; cur = word.length; } else cur = l; } return n; };
const head = (P, th, id, w, y = 56) => t(P, { f: 'd', x: P.g.margin, y, w, size: 48, line: 52, c: C.rye, h: title(th, id) });
const sentences = (s, max) => { const parts = String(s).match(/[^.!?]+[.!?]+/g) || [String(s)]; let out = ''; for (const p of parts) { if (out && (out + p).length > max) break; out += p; } return out.trim(); };
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const pal = (th) => normalise(th.colours);

// ================================================================== contents
// A 24-hour dial, 00:00 at the top: 24 hour ticks, six part boundaries as longer radial lines with their times. The open hours are filled Crumb.
// A customer's book gets six equal arcs and no clock times (BUILD_SPEC section 8).
function dial(P, { cx, cy, R, parts, br }) {
  const a = (h) => (h / 24) * 2 * Math.PI, pt = (r, h) => [cx + r * Math.sin(a(h)), cy - r * Math.cos(a(h))], f = (n) => Math.round(n * 100) / 100;
  const r1 = R * 0.9, r0 = r1 - R * 0.14, rl = R * 0.6, rn = (r0 + r1) / 2;
  const arc = (h0, h1) => {
    const [a0, b0] = pt(r1, h0), [a1, b1] = pt(r1, h1), [a2, b2] = pt(r0, h1), [a3, b3] = pt(r0, h0), big = h1 - h0 > 12 ? 1 : 0;
    return `M${f(a0)} ${f(b0)}A${f(r1)} ${f(r1)} 0 ${big} 1 ${f(a1)} ${f(b1)}L${f(a2)} ${f(b2)}A${f(r0)} ${f(r0)} 0 ${big} 0 ${f(a3)} ${f(b3)}Z`;
  };
  const line = (r0_, r1_, h, w) => { const [x0, y0] = pt(r0_, h), [x1, y1] = pt(r1_, h); return `<path d="M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}" fill="none" stroke="${C.rye}" stroke-width="${w}"/>`; };
  let svg = parts.map((p) => `<path d="${arc(p.from, p.to)}" fill="${p.fill || 'none'}" stroke="${C.rye}" stroke-width="1"/>`).join('');
  for (let h = 0; h < 24; h++) svg += line(r1, r1 + R * (h % 6 === 0 ? 0.085 : 0.045), h, 1);
  parts.forEach((p) => { svg += line(r0 - R * 0.06, R, p.from % 24, 2); });
  let s = rect(P, { x: cx - R - 2, y: cy - R - 2, w: 2 * R + 4, h: 2 * R + 4, html: `<svg width="${2 * R + 4}" height="${2 * R + 4}" viewBox="${f(cx - R - 2)} ${f(cy - R - 2)} ${2 * R + 4} ${2 * R + 4}" style="display:block;margin-left:0">${svg}</svg>`.replace(/viewBox="[^"]*"/, `viewBox="${f(cx - R - 2)} ${f(cy - R - 2)} ${2 * R + 4} ${2 * R + 4}"`) });
  // the svg above is drawn in page coordinates, so its box starts at the page origin of the dial: shift the user space, not the element
  // FX1a: each label sits 8 px inside the start of the long tick on its own axis (its box is 38 x 17, so the radius allows for the box's reach along the axis); dr nudges it in
  const rIn = r0 - R * 0.06;
  const time = (h, txt, c, w = 400, dr = 0) => { const th_ = a(h), rr = rIn - 8 - (19 * Math.abs(Math.sin(th_)) + 8.5 * Math.abs(Math.cos(th_))) + dr, [x, y] = pt(rr, h); return t(P, { f: 'm', x: x - 24, y: y - 8.5, w: 48, ta: 'center', size: 13, line: 17, wt: w, c, h: txt }); };
  if (!br) {
    PARTS.forEach(([, at], i) => { s += time(parts[i].from, at, C.rye, 400, at === '15:00' ? -8 : 0); });   // 15:00 sits 8 px further in, so it stacks clear of 14:00
    [0, 6, 12, 18].forEach((h) => { s += time(h, `${String(h).padStart(2, '0')}:00`, C.rye6); });
  }
  parts.forEach((p, i) => {
    const [x, y] = pt(rn, (p.from + p.to) / 2), ink = p.fill ? textOn(p.fill, C.rye, C.flour) : C.rye;
    s += t(P, { x: x - 12, y: y - 12, w: 24, ta: 'center', size: 16, line: 24, wt: 600, c: ink, h: String(i + 1) });
  });
  return s;
}

export const contents = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, pl = pageList(th), sample = !br;
  const R = a4 ? 180 : 200, hw = a4 ? g.inner : 400, dy = 56 + est(title(th, 'contents'), hw) * 52 + (a4 ? 24 : 32);
  let s = head(P, th, 'contents', hw);
  const cx = m + R, cy = dy + R + 4;
  // part arcs: Cold Prove's six, from the clock; a customer's, six equal arcs
  const parts = sample ? PARTS.map(([, at, to], i) => { const from = +at.slice(0, 2), end = +to.slice(0, 2); return { from, to: end > from ? end : end + 24, fill: i === 3 ? C.crumb : null }; })
    : [0, 1, 2, 3, 4, 5].map((i) => ({ from: i * 4, to: i * 4 + 4, fill: null }));
  s += dial(P, { cx, cy, R, parts, br });
  // the dial's key, in its hub
  if (sample) {
    s += rect(P, { x: cx - 10, y: cy - 70, w: 20, h: 20, bg: C.crumb, bd: C.rye });
    s += lab(P, { x: cx - 80, y: cy - 40, w: 160, ta: 'center', c: C.rye, h: 'Open hours' });
    s += lab(P, { x: cx - 80, y: cy - 22, w: 160, ta: 'center', c: C.rye, html: `${num(P, '07:00')} to ${num(P, '14:00')}` });
    // the span between sell out and close: the doors shut at 14:00 and the hour after is cleaning
    s += lab(P, { x: cx - 80, y: cy + 10, w: 160, ta: 'center', c: C.rye, h: 'Doors shut, clean down' });
    s += lab(P, { x: cx - 80, y: cy + 28, w: 160, ta: 'center', c: C.rye, html: `${num(P, '14:00')} to ${num(P, '15:00')}` });
  } else {
    s += lab(P, { x: cx - 60, y: cy - 17, w: 120, ta: 'center', c: C.rye, h: 'One day,' });
    s += lab(P, { x: cx - 60, y: cy + 1, w: 120, ta: 'center', c: C.rye, h: 'six equal parts' });
  }
  // the six parts and their pages
  const lx = a4 ? m : 512, lw = a4 ? g.inner : 720, aW = a4 ? 128 : 136, bW = (lw - aW) / 2, ly = a4 ? Math.max(cy + R + 40, 576) : 56;
  const lead = sample ? 'The book keeps the order of a day at the bakery: six parts, twenty-four hours, and a filled arc for the hours the doors are open.' : th.brand.contentsLead;
  const leadHtml = esc(lead).replace('twenty-four', '<span style="white-space:nowrap">twenty-four</span>');   // never break at the hyphen
  if (a4) s += t(P, { x: cx + R + 40, y: cy - 60, w: g.right - (cx + R + 40), size: 16, line: 24, c: C.rye, html: leadHtml });
  let y = ly;
  pl.SECTIONS.forEach((sec, i) => {
    const ids = sec.ids.filter((id) => pl.PRO.includes(id)), rows = Math.ceil(ids.length / 2), rh = a4 ? 22 : 24, h = (a4 ? 12 : 16) + rows * rh, o8 = a4 ? 6 : 8;
    s += rect(P, { x: lx, y, w: lw, h: 1, bg: C.rye, cls: 'hl' });
    s += t(P, { x: lx, y: y + o8, size: 16, line: 24, wt: 600, c: C.rye, html: `<span style="display:inline-block;width:22px;color:${C.rye6}">${i + 1}</span>${esc(sec.name)}` });
    s += lab(P, { x: lx + 22, y: y + o8 + 24, c: C.rye6, wt: 400, html: sample ? `${num(P, PARTS[i][1])} to ${num(P, PARTS[i][2])}` : `${ids.length} pages` });
    ids.forEach((id, j) => {
      const col = j < rows ? 0 : 1, row = col ? j - rows : j, name = id === 'cover' ? 'Cover' : pl.TITLES[id];
      s += t(P, { x: lx + aW + col * bW, y: y + o8 + row * rh, size: 16, line: 24, c: C.rye, html: `<span style="display:inline-block;width:28px;font-size:13px;color:${C.rye6}">${num(P, String(pl.PRO.indexOf(id) + 1).padStart(2, '0'))}</span>${esc(name)}` });
    });
    y += h;
  });
  if (!a4) s += t(P, { x: lx + aW, y: Math.max(y + 24, 560), w: lw - aW - 80, size: 16, line: 24, c: C.rye, html: leadHtml });
  return frame(P, s);
});

// ================================================================== who
// Lead and the fact row on the left; a designed 4:5 panel on the right. FX2a: the panel is never an empty frame and never an instruction to the customer.
// Cold Prove's is a rack of its own mark (the bread tag, tonal on Crumb) with the night's two times on a Flour card; a customer's is a rack of its own mark and
// its name on the card, in its own colours. No photograph is asked for.
const FACTS = [['Proof', '7 h'], ['Open', '07:00'], ['Sold out', '14:00'], ['Place', 'North Hobart']];
function whoFill(P, th, { x, y, w, h }) {
  const br = !!th.source, tone = mix(C.crumb, C.flour, 0.3);
  const pad = 28, cw = w - 2 * pad, tw = cw - 40, say = br ? [th.brand.name] : ['Dough in at 22:00.', 'Bread out at 05:40.'];   // one sentence a line
  const nl = say.reduce((n, l) => n + wrap(l, faceFor(th, 'body', br ? 600 : 400), 24, tw * 1.05).length, 0), ch = nl * 32 + 40, cy = y + h - pad - ch;
  // the rack: whole marks only, evenly spaced, filling the panel above the card (no mark is cropped)
  const gap = 24, rw = cw, rh = cy - 24 - (y + pad);
  const mw = br ? 44 : Math.floor((rw - gap) / 2), mh = br ? 44 : mw / 3;
  const cols = Math.max(1, Math.floor((rw + gap) / (mw + gap))), rows = Math.max(1, Math.floor((rh + gap) / (mh + gap)));
  const gx = cols > 1 ? (rw - cols * mw) / (cols - 1) : 0, gy = rows > 1 ? (rh - rows * mh) / (rows - 1) : 0;
  let tiles = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const tx = Math.round(pad + c * (mw + gx)), ty = Math.round(pad + r * (mh + gy));
    tiles += br
      ? `<div style="position:absolute;left:${tx}px;top:${ty}px;width:${mh}px;height:${mh}px">${th.hooks.mark(mh, tone, tone, 'wf')}</div>`
      : `<svg style="position:absolute;left:${tx}px;top:${ty}px" width="${mw}" height="${mh}" viewBox="0 0 30 10"><path fill-rule="evenodd" fill="${tone}" d="${MARK_D}"/></svg>`;
  }
  let s = rect(P, { x, y, w, h, bg: C.crumb, html: `<div data-nocheck style="position:absolute;left:0;top:0;width:${w}px;height:${h}px">${tiles}</div>` });
  s += rect(P, { x: x + pad, y: cy, w: cw, h: ch, bg: C.flour });
  s += t(P, { x: x + pad + 20, y: cy + 20, w: tw, size: 24, line: 32, c: C.rye, ...(br ? { wt: 600, h: say[0] } : { html: `Dough in at ${num(P, '22:00')}.<br>Bread out at ${num(P, '05:40')}.` }) });
  return s;
}
// A4: the headline takes the full inner width (balanced lines, "24 hours" held together), the lead runs full width under it, then the four facts
// stack beside a larger 4:5 photo frame, so the page fills from the headline to the foot instead of stranding the fact row.
function whoA4(P, g, th, { lead, aud, facts }) {
  const br = !!th.source, m = g.margin, ttl = title(th, 'who');
  const hl = br ? est(ttl, g.inner) : wrap(ttl, faceFor(th, 'display'), 48, g.inner, th.type.track(48)).length, hy = 56 + hl * 52;
  let s = t(P, { f: 'd', x: m, y: 56, w: g.inner, size: 48, line: 52, c: C.rye, st: 'text-wrap:balance;', h: ttl });
  const lw = br ? g.inner : 640, ly = hy + 40, leadLines = Math.ceil((lead.length * 11.6) / lw);
  // FX2a: the lead runs 640 wide, so it breaks "sell out / by 14:00" and never ends on "by 14:00." alone
  s += t(P, { x: m, y: ly, w: lw, size: 24, line: 32, c: C.rye, h: lead });
  // the 4:5 panel is 424 wide, so the left column is 250 (was 214) and the audience copy keeps to four lines
  const fw = 424, fh = 530, fx = g.right - fw, fy = ly + leadLines * 32 + 44, cw = fx - m - 40;
  s += lab(P, { x: m, y: fy, c: C.rye6, h: 'Who this book is for' });
  s += t(P, { x: m, y: fy + 22, w: cw, size: 16, line: 24, c: C.rye, h: aud });
  // the four facts start one line under the audience copy and share the rest of the column down to the panel's foot, so the column runs on
  const audLines = wrap(aud, faceFor(th, 'body'), 16, cw).length, ry0 = fy + 22 + audLines * 24 + 28, rh = Math.floor((fy + fh - ry0) / facts.length);
  facts.forEach(([k, v], i) => {
    const y = ry0 + i * rh;
    s += rect(P, { x: m, y, w: cw, h: 1, bg: C.rye, cls: 'hl' });
    s += lab(P, { x: m, y: y + 12, c: C.rye6, h: k });
    s += t(P, { x: m, y: y + 34, size: 24, line: 32, wt: 600, c: C.rye, st: 'font-variant-numeric:tabular-nums;', h: v, ...(!br && /^\d/.test(v) ? { f: 'm', wt: 400 } : {}) });   // a time or a size is a literal value: mono, as on p01 and p12
  });
  s += rect(P, { x: m, y: fy + fh - 1, w: cw, h: 1, bg: C.rye, cls: 'hl' });
  s += whoFill(P, th, { x: fx, y: fy, w: fw, h: fh });
  return frame(P, s);
}

export const who = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, pl = pageList(th);
  const lead = sv(th, 'Cold Prove is a bakery and cafe in North Hobart. The dough proves cold overnight, the bread is out at 05:40, and we sell out by 14:00.', sentences(th.brand.description || '', 190));
  const aud = br ? th.brand.audience : th.brand.audience;
  const ver = (String(th.brand.version || '').match(/\d+(?:\.\d+)?/) || ['1.0'])[0];
  const facts = br ? [['Colours', String(pal(th).all.length)], ['Typefaces', String(th.faceInfo.length)], ['Pages', String(pl.PRO.length)], ['Version', ver]] : FACTS;
  if (a4) return whoA4(P, g, th, { lead, aud, facts });
  const fw = 360, fh = Math.round(fw * 1.25), fx = g.right - fw, fy = 64, lw = 684;
  const hw = a4 ? fx - m - 40 : fx - m - 56, hl = est(title(th, 'who'), hw), hy = 56 + hl * 52;
  let s = head(P, th, 'who', hw);
  // lead
  const ly = hy + (a4 ? 40 : 32), leadLines = Math.ceil((lead.length * 11.6) / lw);
  s += t(P, { x: m, y: ly, w: lw, size: 24, line: 32, c: C.rye, h: lead });
  const ay = ly + leadLines * 32 + 28;
  s += lab(P, { x: m, y: ay, c: C.rye6, h: 'Who this book is for' });
  s += t(P, { x: m, y: ay + 22, w: Math.min(lw, 520), size: 16, line: 24, c: C.rye, h: aud });
  // the fact row: four hairline cells, fixed place, fixed order
  const rowW = a4 ? g.inner : lw, cw = rowW / 4, ry = fy + fh - 76;   // the fact row ends level with the panel's foot
  facts.forEach(([k, v], i) => {
    const x = m + i * cw;
    s += rect(P, { x, y: ry, w: cw, h: 1, bg: C.rye, cls: 'hl' });
    if (i) s += rect(P, { x, y: ry + 12, w: 1, h: 64, bg: C.fridge4, cls: 'hl' });
    s += lab(P, { x: x + (i ? 16 : 0), y: ry + 14, c: C.rye6, h: k });
    s += t(P, { x: x + (i ? 16 : 0), y: ry + 40, size: 24, line: 32, wt: 600, c: C.rye, st: 'font-variant-numeric:tabular-nums;', h: v, ...(!br && /^\d/.test(v) ? { f: 'm', wt: 400 } : {}) });
  });
  // the 4:5 panel: the book's own mark, racked, with a card (see whoFill)
  s += whoFill(P, th, { x: fx, y: fy, w: fw, h: fh });
  return frame(P, s);
});

// ================================================================== mark
// One object, large, in three settings: on the page ground, reversed out of a dark panel, and locked up with the name on a light panel.
// Cold Prove's mark is the bread tag, 3:1, with a slot and the letters cut through it. A customer's is their symbol (or a monogram), square.
export const MARK_D = 'M0 0H30V10H0Z M3 3.5H5V6.5H3Z M14.5 2H19.5V3.4H15.9V6.6H19.5V8H14.5Z M21.1 2H26.1V5.8H22.5V8H21.1Z M22.5 3.4H24.7V4.4H22.5Z';
export const cpMark = (h, fg, role) => `<svg${role ? ' data-role="mark"' : ''} width="${h * 3}" height="${h}" viewBox="0 0 30 10" style="display:block"><path fill-rule="evenodd" fill="${fg}" d="${MARK_D}"/></svg>`;
export const mark = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, p = br ? pal(th) : null;
  const gN = br ? p.ground.name : 'Fridge', iN = br ? p.ink.name : 'Rye', lN = br ? 'light' : 'Flour';
  const mw = a4 ? 480 : 480, mh = br ? 160 : 160, bw = br ? mh : mw;   // the big mark: 480 x 160 (tag) or 160 x 160 (symbol)
  const draw = (h, fg, id, role) => (br ? `<div data-nocheck>${th.hooks.mark(h, fg, fg, id).replace('<svg ', role ? '<svg data-role="mark" ' : '<svg ')}</div>` : cpMark(h, fg, role));
  const w3 = (h) => (br ? h : h * 3);
  const hw = a4 ? g.inner : 560;
  let s = head(P, th, 'mark', hw);
  const hy = 56 + est(title(th, 'mark'), hw) * 52;
  // setting 1: on the page ground
  // FX1a: setting 1 sits in a hairline panel like the other two, and all three captions are inside their panel, top left, 12 px in
  // a customer's one-line headline leaves a 74 px gap at 184, so their panel rises under it and ends level with the reversed panel
  const py1 = a4 ? hy + 32 : br ? hy + 32 : 184, ph1 = a4 ? 216 : br ? 96 + 264 - (hy + 32) : 232, pw1 = a4 ? g.inner : 544;
  s += rect(P, { x: m, y: py1, w: pw1, h: ph1, bd: C.rye });
  s += lab(P, { x: m + 12, y: py1 + 12, c: C.rye6, h: `${iN} on ${gN}` });
  s += rect(P, { x: m + Math.round((pw1 - bw) / 2), y: py1 + Math.round((ph1 + 24 - mh) / 2), w: bw, h: mh, html: draw(mh, C.rye, 'mk1', true) });
  // setting 2: reversed out of a dark panel (the panel stops 24 px or more above the tag)
  const px = a4 ? m : 640, pw = a4 ? g.inner : g.right - 640, ph2 = a4 ? 200 : 264, py2 = a4 ? py1 + ph1 + 16 : 96;
  s += rect(P, { x: px, y: py2, w: pw, h: ph2, bg: C.rye });
  s += lab(P, { x: px + 12, y: py2 + 12, c: C.flour, h: `${br ? gN : 'Flour'} on ${iN}, reversed` });
  const rh = a4 ? 96 : 160, rmw = w3(rh);
  s += rect(P, { x: px + Math.round((pw - rmw) / 2), y: py2 + Math.round((ph2 + 24 - rh) / 2), w: rmw, h: rh, html: draw(rh, C.flour, 'mk2', false) });
  // setting 3: the lockup on a light panel
  const py3 = py2 + ph2 + 16, ph3 = a4 ? 152 : 216;
  s += rect(P, { x: px, y: py3, w: pw, h: ph3, bg: C.flour });
  s += lab(P, { x: px + 12, y: py3 + 12, c: C.rye, h: `Lockup on ${lN}` });
  const lh = br ? 56 : 48, lmw = w3(lh), gap = 24, name = th.brand.name, avail = pw - 2 * 24 - lmw - gap;
  let perLine = Math.floor(avail / 19.5), nl = Math.min(3, Math.ceil(name.length / perLine)), tw = Math.min(avail, Math.ceil(name.length / nl) * 20.5);
  if (br) {   // a customer's name in its own face: measure the real lines, so the lockup centres as one group
    const face = faceFor(th, 'display'), ls = wrap(name, face, 24, avail);
    nl = Math.min(3, ls.length); tw = Math.min(avail, Math.ceil(Math.max(...ls.map((l) => measure(l, face, 24))) / 1.02));
  }
  const total = lmw + gap + tw, lx = px + Math.round((pw - total) / 2), ty = py3 + 24 + Math.round((ph3 - 24 - lh) / 2);
  s += rect(P, { x: lx, y: ty, w: lmw, h: lh, html: draw(lh, C.rye, 'mk3', true) });
  s += t(P, { f: 'd', x: lx + lmw + gap, y: ty + Math.round((lh - nl * 32) / 2), w: br ? tw + 8 : avail, size: 24, line: 32, c: C.rye, h: name });
  // the three notes
  const note = br ? [th.brand.markNote, `${iN} on ${gN}, and ${gN} on ${iN}. Never a third colour.`] : [th.rules.say.mark, 'The letters and the slot are cut through the shape, so the ground shows in them.'];
  note.push('Clear space, smallest size and misuse each have a page later in the book.');
  let ny = a4 ? py3 + ph3 + 32 : py1 + ph1 + 32;
  const nw = a4 ? 640 : 480;
  note.forEach((n, i) => {
    s += t(P, { x: m, y: ny, w: nw, size: 16, line: 24, c: C.rye, h: n });
    ny += (Math.ceil((n.length * 7.6) / nw)) * 24 + 12;
  });
  return frame(P, s);
});

// ================================================================== pairs
// 6 by 6: text colour by ground. Each cell is the ground with "Aa" in the text colour; under it the ratio (mono) and one word. A failing pair is drawn struck.
const verdict = (r) => (r < 1.01 ? 'Same' : verdictWord(r));
export const pairs = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin;
  const list = br ? pal(th).all.slice().sort((x, y) => y.share - x.share).slice(0, 6).map((c) => ({ name: c.name, hex: c.hex.toUpperCase() })) : th.colours.map((c) => ({ name: c.name, hex: c.hex }));
  const n = list.length, lw = a4 ? 80 : 104, gx = a4 ? m + lw : 464 + lw, gy = a4 ? 216 : 112, cw = Math.floor((g.right - gx) / 6), sw = cw - 8, sh = a4 ? 56 : 48, rp = a4 ? 92 : 82;
  const hw = a4 ? g.inner : 392;
  let s = head(P, th, 'pairs', hw);
  const nm = (x) => (x.length > 12 ? x.slice(0, 11) + '.' : x);
  // FX2b: the column heads are 16 px (a size the page already uses); on 16:9 their baseline is y96, the baseline of the headline's first line. A4 keeps 13 px heads, its pitch is tighter.
  const hs = a4 ? 13 : 16, hy2 = a4 ? gy - 28 : 78, hn = (x) => (!a4 && x.length > 9 ? x.slice(0, 8) + '.' : nm(x));
  s += lab(P, { x: a4 ? m : 464, y: hy2, size: hs, line: a4 ? 17 : 24, c: C.rye6, h: 'Text colour' });
  list.forEach((c, j) => { s += lab(P, { x: gx + j * cw, y: hy2, w: sw, size: hs, line: a4 ? 17 : 24, c: C.rye, h: `on ${hn(c.name)}` }); });
  list.forEach((fg, i) => {
    const y = gy + i * rp;
    s += t(P, { x: a4 ? m : 464, y: y + (sh - 17) / 2, w: lw - 8, size: 13, line: 17, wt: 600, c: C.rye, h: nm(fg.name) });
    list.forEach((bg, j) => {
      const x = gx + j * cw, r = contrast(fg.hex, bg.hex), w = verdict(r), fail = w === 'No', self = w === 'Same';
      let cell = rect(P, { x, y, w: sw, h: sh, bg: bg.hex, bd: C.rye });
      if (!self) cell += t(P, { x: x + 12, y: y + (sh - 32) / 2, size: 24, line: 32, wt: 600, c: fg.hex, h: 'Aa' });
      if (fail) cell += rect(P, { x, y, w: sw, h: sh, html: `<svg width="${sw}" height="${sh}" viewBox="0 0 ${sw} ${sh}" style="display:block"><path d="M2 ${sh - 2}L${sw - 2} 2" stroke="${textOn(bg.hex, C.rye, C.flour)}" stroke-width="2"/></svg>` });
      s += fail ? demo('dont', cell) : (same(fg.hex, C.jam) || same(bg.hex, C.jam)) ? demo('swatch', cell) : cell;
      s += lab(P, { x, y: y + sh + 6, w: sw, c: C.rye, html: self ? 'Same' : `${num(P, r.toFixed(2))} ${w}` });
    });
  });
  // the key: what the four words mean
  const kx = m, ky = a4 ? hw && 176 : 56 + est(title(th, 'pairs'), hw) * 52 + 32;
  if (!a4) {
    // FX2b: legend at 16 px. The ranges are prose, so the numerals are Instrument Sans with tabular figures (mono is for the hex and the ratio results).
    const rows = [['AAA', '7 and over. Any text.'], ['AA', '4.5 to 7. Body text.'], ['Large', '3 to 4.5, at 24 px and over.'], ['No', 'Under 3. Struck, and never used.']];
    rows.forEach(([k, v], i) => { s += lab(P, { x: kx, y: ky + i * 24, size: 16, line: 24, c: C.rye, h: k }) + lab(P, { x: kx + 64, y: ky + i * 24, size: 16, line: 24, c: C.rye, wt: 400, st: 'font-variant-numeric:tabular-nums;', h: v }); });
  }
  // below: Rye 600 and the three status tokens, on both grounds
  const sy = a4 ? gy + 6 * rp + 24 : ky + 4 * 24 + 36, nameC = br ? 'Soft text' : 'Rye 600';
  const sec = [[nameC, C.rye6], ['Fresh', C.fresh], ['Low', C.low], ['Sold out', C.sold]], grounds = [[br ? 'ground' : 'Fridge', C.fridge], [br ? 'light' : 'Flour', C.flour]];
  const tw = a4 ? g.inner : 392, col0 = a4 ? 200 : 112, colW = (tw - col0) / 2;
  s += rect(P, { x: m, y: sy, w: tw, h: 1, bg: C.rye, cls: 'hl' });
  // FX2b: the heading (24) is the larger of the two; the row labels stay 16.
  s += t(P, { x: m, y: sy + 8, size: 24, line: 32, wt: 600, c: C.rye, h: 'Secondary text and status' });
  grounds.forEach(([gn, gc], j) => { s += lab(P, { x: m + col0 + j * colW, y: sy + 48, c: C.rye6, h: `On ${gn}` }); });
  sec.forEach(([nmx, hex], i) => {
    const y = sy + 72 + i * (a4 ? 44 : 40);
    s += t(P, { x: m, y: y + 4, size: 16, line: 24, wt: 600, c: C.rye, h: nmx });
    grounds.forEach(([, gc], j) => {
      const x = m + col0 + j * colW, r = contrast(hex, gc);
      s += rect(P, { x, y, w: 56, h: 32, bg: gc, bd: C.rye }) + t(P, { x: x + 8, y: y + 4, size: 16, line: 24, wt: 600, c: hex, h: 'Aa' });
      s += lab(P, { x: x + 68, y: y + 7.5, c: C.rye, html: `${num(P, r.toFixed(2))} ${verdictWord(r)}` });
    });
  });
  return frame(P, s);
});
