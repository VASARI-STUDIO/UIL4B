// Daybook, batch P1 (Pro pages): contents, who, mark, pairs. Each page branches on theme.source: a customer's book prints its own name, colours and mark,
// and neutral slots in place of Marlow Studio's sample. Four type sizes a page at most (48, 24, 16, 13).
// Mono only on a literal value (a time, hex, ratio or size); every word beside it is Instrument Sans. No two pages share a layout:
// contents is a dial, who is a fact row beside a photo frame, mark shows one object large in three settings, pairs is a shelf rail with three hung status tags (SB3).
import { t, frame, page, C, sv, demo, ratio, verdictWord, rect, esc, textOn, contrast, PARTS, num, lab, mix, hair, onGround, inkOn, firstColour } from './tokens.js';
import { pages as pageList } from '../../08_v2_book/lib/pagelist.js';
import { normalise } from '../../08_v2_book/lib/brand/palette.js';
import { faceFor, wrap, measure, fitWord } from '../../08_v2_book/lib/brand/fit.js';
import { paintCount } from '../../08_v2_book/lib/brand/logo.js';
import { wholeMark } from '../../08_v2_book/lib/brand/shape.js';
import { ico } from './pages1.js';

const TITLES = { contents: 'A working day, in six parts', who: 'Small studio, front shop', mark: 'The mark is a stamp', pairs: 'Which colours read on a label' };
const NEUTRAL_TITLES = { contents: 'The book in six parts', who: 'The brand', mark: 'The mark', pairs: 'Which colours read on a label' };
const title = (th, id) => (th.source ? NEUTRAL_TITLES[id] : TITLES[id]);
// Anybody 800 at the wide cut runs about 44 px a character: a rough count of the lines a headline takes in w px
const est = (s, w, k = 44) => { let n = 1, cur = 0; for (const word of s.split(' ')) { const l = (cur ? cur + 1 : 0) + word.length; if (cur && l * k > w) { n++; cur = word.length; } else cur = l; } return n; };
const head = (P, th, id, w, y = 56) => t(P, { id: 'text', f: 'd', x: P.g.margin, y, w, size: 48, line: 52, c: P.T && P.ground !== C.fog ? P.T.ink : C.iron, h: title(th, id) });
const sentences = (s, max) => { const parts = String(s).match(/[^.!?]+[.!?]+/g) || [String(s)]; let out = ''; for (const p of parts) { if (out && (out + p).length > max) break; out += p; } return out.trim(); };
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const pal = (th) => normalise(th.colours);

// ================================================================== contents
// A 24-hour dial, 00:00 at the top: 24 hour ticks, six part boundaries as longer radial lines with their times. The open hours are filled Straw.
// A customer's book gets six equal arcs and no clock times.
function dial(P, { cx, cy, R, parts, br }) {
  const a = (h) => (h / 24) * 2 * Math.PI, pt = (r, h) => [cx + r * Math.sin(a(h)), cy - r * Math.cos(a(h))], f = (n) => Math.round(n * 100) / 100;
  const r1 = R * 0.9, r0 = r1 - R * 0.14, rl = R * 0.6, rn = (r0 + r1) / 2;
  const arc = (h0, h1) => {
    const [a0, b0] = pt(r1, h0), [a1, b1] = pt(r1, h1), [a2, b2] = pt(r0, h1), [a3, b3] = pt(r0, h0), big = h1 - h0 > 12 ? 1 : 0;
    return `M${f(a0)} ${f(b0)}A${f(r1)} ${f(r1)} 0 ${big} 1 ${f(a1)} ${f(b1)}L${f(a2)} ${f(b2)}A${f(r0)} ${f(r0)} 0 ${big} 0 ${f(a3)} ${f(b3)}Z`;
  };
  const line = (r0_, r1_, h, w) => { const [x0, y0] = pt(r0_, h), [x1, y1] = pt(r1_, h); return `<path d="M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}" fill="none" stroke="${C.iron}" stroke-width="${w}"/>`; };
  let svg = parts.map((p) => `<path d="${arc(p.from, p.to)}" fill="${p.fill || 'none'}" stroke="${C.iron}" stroke-width="1"/>`).join('');
  for (let h = 0; h < 24; h++) svg += line(r1, r1 + R * (h % 6 === 0 ? 0.085 : 0.045), h, 1);
  parts.forEach((p) => { svg += line(r0 - R * 0.06, R, p.from % 24, 2); });
  let s = rect(P, { id: 'box', x: cx - R - 2, y: cy - R - 2, w: 2 * R + 4, h: 2 * R + 4, html: `<svg width="${2 * R + 4}" height="${2 * R + 4}" viewBox="${f(cx - R - 2)} ${f(cy - R - 2)} ${2 * R + 4} ${2 * R + 4}" style="display:block;margin-left:0">${svg}</svg>`.replace(/viewBox="[^"]*"/, `viewBox="${f(cx - R - 2)} ${f(cy - R - 2)} ${2 * R + 4} ${2 * R + 4}"`) });
  // the svg above is drawn in page coordinates, so its box starts at the page origin of the dial: shift the user space, not the element
  // FX1a: each label sits 8 px inside the start of the long tick on its own axis (its box is 38 x 17, so the radius allows for the box's reach along the axis); dr nudges it in
  const rIn = r0 - R * 0.06;
  const time = (h, txt, c, w = 400, dr = 0) => { const th_ = a(h), rr = rIn - 8 - (19 * Math.abs(Math.sin(th_)) + 8.5 * Math.abs(Math.cos(th_))) + dr, [x, y] = pt(rr, h); return t(P, { id: 'text', f: 'm', x: x - 24, y: y - 8.5, w: 48, ta: 'center', size: 13, line: 17, wt: w, c, h: txt }); };
  if (!br) {
    PARTS.forEach(([, at], i) => { s += time(parts[i].from, at, C.iron, 400, (at === '10:00' || at === '17:00') ? -8 : 0); });   // 10:00 and 17:00 sit 8 px further in, so each stacks clear of its neighbour hour
    [0, 6, 12, 18].forEach((h) => { s += time(h, `${String(h).padStart(2, '0')}:00`, C.iron6); });
  }
  parts.forEach((p, i) => {
    const [x, y] = pt(rn, (p.from + p.to) / 2), ink = p.fill ? textOn(p.fill, C.iron, C.chalk) : C.iron;
    s += t(P, { id: 'text-b', x: x - 12, y: y - 12, w: 24, ta: 'center', size: 16, line: 24, wt: 600, c: ink, h: String(i + 1) });
  });
  return s;
}

export const contents = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, pl = pageList(th), sample = !br;
  const R = a4 ? 180 : 200, hw = a4 ? g.inner : 400, dy = 56 + est(title(th, 'contents'), hw) * 52 + (a4 ? 24 : 32);
  let s = head(P, th, 'contents', hw);
  const cx = m + R, cy = dy + R + 4;
  // part arcs: Marlow Studio's six, from the clock; a customer's, six equal arcs
  const parts = sample ? PARTS.map(([, at, to], i) => { const from = +at.slice(0, 2), end = +to.slice(0, 2); return { from, to: end > from ? end : end + 24, fill: i === 0 ? C.straw : null }; })
    : [0, 1, 2, 3, 4, 5].map((i) => ({ from: i * 4, to: i * 4 + 4, fill: null }));
  s += dial(P, { cx, cy, R, parts, br });
  // the dial's key, in its hub
  if (sample) {
    s += rect(P, { x: cx - 10, y: cy - 70, w: 20, h: 20, bg: C.straw, bd: C.iron });
    s += lab(P, { id: 'open-hours', x: cx - 80, y: cy - 40, w: 160, ta: 'center', c: C.iron, h: 'Open hours' });
    s += lab(P, { id: 'to', x: cx - 80, y: cy - 22, w: 160, ta: 'center', c: C.iron, html: `${num(P, '09:00')} to ${num(P, '17:00')}` });
    // the hour after close: the doors shut at 17:00 and the last hour is tidy up
    s += lab(P, { id: 'doors-shut-tidy', x: cx - 80, y: cy + 10, w: 160, ta: 'center', c: C.iron, h: 'Doors shut, tidy up' });
    s += lab(P, { id: 'to-b', x: cx - 80, y: cy + 28, w: 160, ta: 'center', c: C.iron, html: `${num(P, '17:00')} to ${num(P, '18:00')}` });
  } else {
    s += lab(P, { id: 'day', x: cx - 60, y: cy - 17, w: 120, ta: 'center', c: C.iron, h: 'One day,' });
    s += lab(P, { id: 'six-equal-parts', x: cx - 60, y: cy + 1, w: 120, ta: 'center', c: C.iron, h: 'six equal parts' });
  }
  // the six parts and their pages
  const lx = a4 ? m : 512, lw = a4 ? g.inner : 720, aW = a4 ? 128 : 136, bW = (lw - aW) / 2, ly = a4 ? Math.max(cy + R + 40, 576) : 56;
  const lead = sample ? 'The book keeps the order of a working day: six parts, twenty-four hours, and a filled arc for the hour the doors open.' : th.brand.contentsLead;
  const leadHtml = esc(lead).replace('twenty-four', '<span style="white-space:nowrap">twenty-four</span>');   // never break at the hyphen
  if (a4) s += t(P, { id: 'text', x: cx + R + 40, y: cy - 60, w: g.right - (cx + R + 40), size: 16, line: 24, c: C.iron, html: leadHtml });
  let y = ly;
  pl.SECTIONS.forEach((sec, i) => {
    const ids = sec.ids.filter((id) => pl.PRO.includes(id)), rows = Math.ceil(ids.length / 2), rh = a4 ? 22 : 24, h = (a4 ? 12 : 16) + rows * rh, o8 = a4 ? 6 : 8;
    s += rect(P, { x: lx, y, w: lw, h: 1, bg: C.iron, cls: 'hl' });
    s += t(P, { fixed: true, x: lx, y: y + o8, size: 16, line: 24, wt: 600, c: C.iron, html: `<span style="display:inline-block;width:22px;color:${C.iron6}">${i + 1}</span>${esc(sec.name)}` });
    s += lab(P, { id: 'label', x: lx + 22, y: y + o8 + 24, c: C.iron6, wt: 400, html: sample ? `${num(P, PARTS[i][1])} to ${num(P, PARTS[i][2])}` : `${ids.length} pages` });
    ids.forEach((id, j) => {
      const col = j < rows ? 0 : 1, row = col ? j - rows : j, name = id === 'cover' ? 'Cover' : pl.TITLES[id];
      s += t(P, { fixed: true, x: lx + aW + col * bW, y: y + o8 + row * rh, size: 16, line: 24, c: C.iron, html: `<span style="display:inline-block;width:28px;font-size:13px;color:${C.iron6}">${num(P, String(pl.PRO.indexOf(id) + 1).padStart(2, '0'))}</span>${esc(name)}` });
    });
    y += h;
  });
  if (!a4) s += t(P, { id: 'text-b', x: lx + aW, y: Math.max(y + 24, 560), w: lw - aW - 80, size: 16, line: 24, c: C.iron, html: leadHtml });
  return frame(P, s);
});

// ================================================================== who
// Lead and the fact row on the left; a designed 4:5 panel on the right. FX2a: the panel is never an empty frame and never an instruction to the customer.
// Marlow Studio's is a rack of its own mark (the stamp, tonal on Straw) with the shop's two times on a Chalk card; a customer's is a rack of its own mark and
// its name on the card, in its own colours. No photograph is asked for.
const FACTS = [['Open', '09:00'], ['Close', '17:00'], ['Proofs', '14:00'], ['Place', 'North Hobart']];
function whoFill(P, th, { x, y, w, h }) {
  const br = !!th.source, pc = contrast(C.straw, P.ground) >= 1.25 ? C.straw : mix(P.ground, inkOn(P.ground), 0.16), tone = mix(pc, C.chalk, 0.3);
  const pad = 28, cw = w - 2 * pad, tw = cw - 40, say = br ? [th.brand.name] : ['Doors open at 09:00.', 'Doors shut at 17:00.'];   // one sentence a line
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
  let s = rect(P, { id: 'box', x, y, w, h, bg: pc, html: `<div data-nocheck style="position:absolute;left:0;top:0;width:${w}px;height:${h}px">${tiles}</div>` });
  s += rect(P, { x: x + pad, y: cy, w: cw, h: ch, bg: C.chalk });
  s += t(P, { id: 'text', x: x + pad + 20, y: cy + 20, w: tw, size: 24, line: 32, c: C.iron, ...(br ? { wt: 600, h: say[0] } : { html: `Doors open at ${num(P, '09:00')}.<br>Doors shut at ${num(P, '17:00')}.` }) });
  return s;
}
// A4: the headline takes the full inner width (balanced lines, "24 hours" held together), the lead runs full width under it, then the four facts
// stack beside a larger 4:5 photo frame, so the page fills from the headline to the foot instead of stranding the fact row.
function whoA4(P, g, th, { lead, aud, facts }) {
  const ink = inkOn(P.ground);
  const br = !!th.source, m = g.margin, ttl = title(th, 'who');
  const hl = br ? est(ttl, g.inner) : wrap(ttl, faceFor(th, 'display'), 48, g.inner, th.type.track(48)).length, hy = 56 + hl * 52;
  let s = t(P, { id: 'text', f: 'd', x: m, y: 56, w: g.inner, size: 48, line: 52, c: ink, st: 'text-wrap:balance;', h: ttl });
  const lw = br ? g.inner : 640, ly = hy + 40, leadLines = Math.ceil((lead.length * 11.6) / lw);
  // FX2a: the lead runs 640 wide, so it breaks "sell out / by 14:00" and never ends on "by 14:00." alone
  s += t(P, { id: 'lead', x: m, y: ly, w: lw, size: 24, line: 32, c: ink, h: lead });
  // the 4:5 panel is 424 wide, so the left column is 250 (was 214) and the audience copy keeps to four lines
  const fw = 424, fh = 530, fx = g.right - fw, fy = ly + leadLines * 32 + 44, cw = fx - m - 40;
  // a customer's project holds no audience copy, so the label and its paragraph are left out and the facts start at once
  if (aud) {
    s += lab(P, { id: 'who-book', x: m, y: fy, c: ink, h: 'Who this book is for' });
    s += t(P, { id: 'text-b', x: m, y: fy + 22, w: cw, size: 16, line: 24, c: ink, h: aud });
  }
  // the four facts start one line under the audience copy and share the rest of the column down to the panel's foot, so the column runs on
  const audLines = aud ? wrap(aud, faceFor(th, 'body'), 16, cw).length : 0, ry0 = aud ? fy + 22 + audLines * 24 + 28 : fy, rh = Math.floor((fy + fh - ry0) / facts.length);
  facts.forEach(([k, v], i) => {
    const y = ry0 + i * rh;
    s += rect(P, { x: m, y, w: cw, h: 1, bg: ink, cls: 'hl' });
    s += lab(P, { id: 'label', x: m, y: y + 12, c: ink, h: k });
    s += t(P, { id: 'text-c', x: m, y: y + 34, size: 24, line: 32, wt: 600, c: ink, st: 'font-variant-numeric:tabular-nums;', h: v, ...(!br && /^\d/.test(v) ? { f: 'm', wt: 400 } : {}) });   // a time or a size is a literal value: mono, as on p01 and p12
  });
  s += rect(P, { x: m, y: fy + fh - 1, w: cw, h: 1, bg: ink, cls: 'hl' });
  s += whoFill(P, th, { x: fx, y: fy, w: fw, h: fh });
  return frame(P, s, { ink });
}

export const who = page((P0, g, ctx, th) => {
  const P = onGround(P0, firstColour(th)), ink = inkOn(P.ground);   // on the first colour
  const a4 = g.a4, br = !!th.source, m = g.margin, pl = pageList(th);
  const lead = sv(th, 'Marlow Studio is a small design and print studio in North Hobart. It makes labels, cards and packaging for local businesses, and the doors are open from 09:00 to 17:00.', sentences(th.brand.description || '', 190));
  const aud = br ? th.brand.audience : th.brand.audience;
  const ver = (String(th.brand.version || '').match(/\d+(?:\.\d+)?/) || ['1.0'])[0];
  const facts = br ? [['Colours', String(pal(th).all.length)], ['Typefaces', String(new Set(th.faceInfo.map((f) => f.family)).size)], ['Pages', String(pl.PRO.length)], ['Version', ver]] : FACTS;
  if (a4) return whoA4(P, g, th, { lead, aud, facts });
  const fw = 360, fh = Math.round(fw * 1.25), fx = g.right - fw, fy = 64, lw = 684;
  const hw = a4 ? fx - m - 40 : fx - m - 56, hl = est(title(th, 'who'), hw), hy = 56 + hl * 52;
  let s = head(P, th, 'who', hw);
  // lead
  const ly = hy + (a4 ? 40 : 32), leadLines = Math.ceil((lead.length * 11.6) / lw);
  s += t(P, { id: 'lead', x: m, y: ly, w: lw, size: 24, line: 32, c: ink, h: lead });
  const ay = ly + leadLines * 32 + 28;
  if (aud) {
    s += lab(P, { id: 'who-book', x: m, y: ay, c: ink, h: 'Who this book is for' });
    s += t(P, { id: 'text', x: m, y: ay + 22, w: Math.min(lw, 520), size: 16, line: 24, c: ink, h: aud });
  }
  // the fact row: four hairline cells, fixed place, fixed order
  const rowW = a4 ? g.inner : lw, cw = rowW / 4, ry = fy + fh - 76;   // the fact row ends level with the panel's foot
  facts.forEach(([k, v], i) => {
    const x = m + i * cw;
    s += rect(P, { x, y: ry, w: cw, h: 1, bg: ink, cls: 'hl' });
    if (i) s += rect(P, { x, y: ry + 12, w: 1, h: 64, bg: ink, cls: 'hl' });
    s += lab(P, { id: 'label', x: x + (i ? 16 : 0), y: ry + 14, c: ink, h: k });
    s += t(P, { id: 'text-b', x: x + (i ? 16 : 0), y: ry + 40, size: 24, line: 32, wt: 600, c: ink, st: 'font-variant-numeric:tabular-nums;', h: v, ...(!br && /^\d/.test(v) ? { f: 'm', wt: 400 } : {}) });
  });
  // the 4:5 panel: the book's own mark, racked, with a card (see whoFill)
  s += whoFill(P, th, { x: fx, y: fy, w: fw, h: fh });
  return frame(P, s, { ink });
});

// ================================================================== mark
// One object, large, in three settings: on the page ground, reversed out of a dark panel, and locked up with the name on a light panel.
// Marlow Studio's mark is the stamp, 3:1, with a slot and the letters cut through it. A customer's is their symbol (or a monogram), square.
export const MARK_D = 'M0 0H30V10H0Z M3 3.5H5V6.5H3Z M14.5 8V2H15.9L17 4.6L18.1 2H19.5V8H18.2V4.5L17.2 6.8H16.8L15.8 4.5V8Z M21.1 2H26.1V3.4H22.5V4.3H26.1V8H21.1V6.6H24.7V5.7H21.1Z';
export const cpMark = (h, fg, role) => `<svg${role ? ' data-role="mark"' : ''} width="${h * 3}" height="${h}" viewBox="0 0 30 10" style="display:block"><path fill-rule="evenodd" fill="${fg}" d="${MARK_D}"/></svg>`;
export const mark = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, p = br ? pal(th) : null;
  const gN = br ? p.ground.name : 'Fog', iN = br ? p.ink.name : 'Iron', lN = br ? 'light' : 'Chalk';
  const mw = a4 ? 480 : 480, mh = br ? 160 : 160, bw = br ? mh : mw;   // the big mark: 480 x 160 (tag) or 160 x 160 (symbol)
  const draw = (h, fg, id, role) => (br ? `<div data-nocheck>${th.hooks.mark(h, fg, fg, id).replace('<svg ', role ? '<svg data-role="mark" ' : '<svg ')}</div>` : cpMark(h, fg, role));
  const w3 = (h) => (br ? h : h * 3);
  const multi = br && !!th.logo?.svg && paintCount(th.logo.svg) > 1;
  const hw = a4 ? g.inner : 560;
  let s = head(P, th, 'mark', hw);
  const hy = 56 + est(title(th, 'mark'), hw) * 52;
  // setting 1: on the page ground
  // FX1a: setting 1 sits in a hairline panel like the other two, and all three captions are inside their panel, top left, 12 px in
  // a customer's one-line headline leaves a 74 px gap at 184, so their panel rises under it and ends level with the reversed panel
  const py1 = a4 ? hy + 32 : br ? hy + 32 : 184, ph1 = a4 ? 216 : br ? 96 + 264 - (hy + 32) : 232, pw1 = a4 ? g.inner : 544;
  s += rect(P, { x: m, y: py1, w: pw1, h: ph1, bd: C.iron });
  s += lab(P, { id: 'on', x: m + 12, y: py1 + 12, c: C.iron6, h: multi ? `On ${gN}` : `${iN} on ${gN}` });
  s += rect(P, { id: 'box', x: m + Math.round((pw1 - bw) / 2), y: py1 + Math.round((ph1 + 24 - mh) / 2), w: bw, h: mh, html: draw(mh, C.iron, 'mk1', true) });
  // setting 2: reversed out of a dark panel (the panel stops 24 px or more above the tag)
  const px = a4 ? m : 640, pw = a4 ? g.inner : g.right - 640, ph2 = a4 ? 200 : br ? ph1 : 264, py2 = a4 ? py1 + ph1 + 16 : br ? py1 : 96;   // a customer's first two panels start and end on the same lines
  s += rect(P, { x: px, y: py2, w: pw, h: ph2, bg: C.iron });
  s += lab(P, { id: 'reversed', x: px + 12, y: py2 + 12, c: C.chalk, h: multi ? `On ${iN}` : `${br ? gN : 'Chalk'} on ${iN}, reversed` });
  const rh = a4 ? 96 : 160, rmw = w3(rh);
  // a logo of several colours: the parts a dark ground would hide turn light, the rest keep their colour
  if (multi) { const k = wholeMark(th, pw * 0.6, rh * 0.54, C.chalk, C.iron, 'mk2'); s += rect(P, { id: 'box-b', x: px, y: py2 + 24, w: pw, h: ph2 - 24, st: 'display:flex;align-items:center;justify-content:center;line-height:0;', html: `<div data-nocheck>${k.html}</div>` }); }
  else s += rect(P, { id: 'box-b', x: px + Math.round((pw - rmw) / 2), y: py2 + Math.round((ph2 + 24 - rh) / 2), w: rmw, h: rh, html: draw(rh, C.chalk, 'mk2', false) });
  // setting 3: the lockup on a light panel
  const py3 = py2 + ph2 + 16, ph3 = a4 ? 152 : 216;
  s += rect(P, { x: px, y: py3, w: pw, h: ph3, bg: C.chalk });
  s += lab(P, { id: 'lockup', x: px + 12, y: py3 + 12, c: C.iron, h: br && th.hooks.whole ? `Full logo on ${lN}` : `Lockup on ${lN}` });
  const lh = br ? 56 : 48, lmw = w3(lh), gap = 24, name = th.brand.name, avail = pw - 2 * 24 - lmw - gap;
  let perLine = Math.floor(avail / 19.5), nl = Math.min(3, Math.ceil(name.length / perLine)), tw = Math.min(avail, Math.ceil(name.length / nl) * 20.5);
  if (br) {   // a customer's name in its own face: measure the real lines, so the lockup centres as one group
    const face = faceFor(th, 'display'), ls = wrap(name, face, 24, avail);
    nl = Math.min(3, ls.length); tw = Math.min(avail, Math.ceil(Math.max(...ls.map((l) => measure(l, face, 24))) / 1.02));
  }
  if (br && th.hooks.whole) {   // a wide logo already holds the name: drawn alone, as big as the panel allows
    const wl = th.hooks.whole, wh = Math.min(Math.round((pw - 48) / wl.aspect), ph3 - 24 - 24, 96), ww = Math.round(wh * wl.aspect);
    s += rect(P, { id: 'box-c', x: px + Math.round((pw - ww) / 2), y: py3 + 24 + Math.round((ph3 - 24 - wh) / 2), w: ww, h: wh, html: `<div data-nocheck>${wl(wh, C.iron, C.iron, 'mk3').replace('<svg ', '<svg data-role="mark" ')}</div>` });
  } else {
    const total = lmw + gap + tw, lx = px + Math.round((pw - total) / 2), ty = py3 + 24 + Math.round((ph3 - 24 - lh) / 2);
    s += rect(P, { id: 'box-d', x: lx, y: ty, w: lmw, h: lh, html: draw(lh, C.iron, 'mk3', true) });
    s += t(P, { id: 'all.name', f: 'd', x: lx + lmw + gap, y: ty + Math.round((lh - nl * 32) / 2), w: br ? tw + 8 : avail, size: 24, line: 32, c: C.iron, h: name });
  }
  // the three notes
  const note = br ? [th.brand.markNote, multi ? 'On a dark ground, any colour that would be lost changes to one that reads.' : `${iN} on ${gN}, and ${gN} on ${iN}. Never a third colour.`] : [th.rules.say.mark, 'The letters and the slot are cut through the shape, so the ground shows in them.'];
  note.push('Clear space, smallest size and misuse each have a page later in the book.');
  let ny = a4 ? py3 + ph3 + 32 : py1 + ph1 + 32;
  const nw = a4 ? 640 : 480;
  note.forEach((n, i) => {
    s += t(P, { id: 'text', x: m, y: ny, w: nw, size: 16, line: 24, c: C.iron, h: n });
    ny += (Math.ceil((n.length * 7.6) / nw)) * 24 + 12;
  });
  return frame(P, s);
});


// ================================================================== pairs (SB3)
// The shelf rail. Three status tags hang from one rail, each as wide as its own word. A tag is the colour role at work: the state word and its icon in the role colour,
// the role's token and hex under a hairline. The pair table lists only the pairs drawn on this page, by role name, measured on the tag's ground (Raised).
// A customer's book invents nothing: every colour is read from th.roles.light, the tags carry no goods and no placeholder, so the icon sits right under the hole.
// Marlow Studio's page adds goods, two times, one product label (printed in words) and the stamp; its pair table uses the rules sheet's own colour names. A customer without a highlight colour has no stamp on this page.
const STATES = [
  { k: 'success', ic: 'fresh', tok: '--success', word: 'Open', good: 'Front desk', note: ['Open until ', '17:00'], pair: 'Success on Raised', on: 'Open label' },
  { k: 'warning', ic: 'low', tok: '--warning', word: 'Busy', good: 'Print room', note: ['Free again at ', '14:00'], pair: 'Warning on Raised', on: 'Busy label' },
  { k: 'danger', ic: 'sold', tok: '--danger', word: 'Closed', good: 'Studio', note: ['Back tomorrow at ', '09:00'], pair: 'Danger on Raised', on: 'Closed label' },
];
const LEAD = 'Each tag gives its state as a word and an icon. The colour repeats it.';
// a customer's page of tags. Their own colours hang from the rail, one tag each, with its name and hex and what reads on it. No sample states, no table.
function hangTags(P, g, ctx, th) {
  const a4 = g.a4, m = g.margin, hasHl = !!pal(th).highlight, ink0 = C.iron;
  const cols = th.colours.slice(0, a4 ? 5 : 4).map((c) => ({ name: c.name, hex: String(c.hex).toUpperCase() })), n = cols.length;
  const hw = a4 ? g.inner : 600, hl = wrap(title(th, 'pairs'), faceFor(th, 'display'), 48, hw, th.type.track(48)).length, headEnd = 56 + hl * 52;
  let s = head(P, th, 'pairs', hw);
  const lead = 'Each colour hangs as a tag: its name, its hex and the text that reads on it.', lw = a4 ? g.inner : 440;
  s += t(P, { id: 'lead', x: a4 ? m : g.right - lw, y: a4 ? headEnd + 24 : 56, w: lw, size: 16, line: 24, c: ink0, st: 'text-wrap:balance;', h: lead });
  const railY = a4 ? headEnd + 24 + 24 * (wrap(lead, faceFor(th, 'body', 400), 16, lw).length) + 40 : 232, CORD = 56, ty = railY + CORD;
  const GAP = a4 ? 16 : 24, PAD = a4 ? 16 : 24, w = Math.floor((g.inner - GAP * (n - 1)) / n);
  const TH = (a4 ? g.footY : g.footY) - 48 - 24 - ty;
  s += rect(P, { x: m, y: railY, w: g.inner, h: 6, bg: ink0 });
  cols.forEach((c, i) => {
    const x = m + i * (w + GAP), cx = x + w / 2, tc = inkOn(c.hex), r = contrast(tc, c.hex), tn = contrast(tc, C.chalk) <= contrast(tc, C.iron) ? 'Paper' : 'Ink';
    s += rect(P, { x: cx - 1, y: railY + 6, w: 2, h: ty + 20 - railY - 6, bg: ink0 });
    s += rect(P, { x, y: ty, w, h: TH, bg: c.hex, bd: ink0 });
    s += rect(P, { x: cx - 12, y: ty + 14, w: 24, h: 12, bg: P.ground, bd: ink0 });
    s += t(P, { id: 'text', f: 'd', x: x + PAD, y: ty + 56, w: w - 2 * PAD, size: fitWord(c.name, faceFor(th, 'display', 600), w - 2 * PAD, a4 ? 24 : 32, { floor: 14 }), line: a4 ? 28 : 36, wt: 600, c: tc, h: c.name });
    s += rect(P, { x: x + PAD, y: ty + TH - 84, w: w - 2 * PAD, h: 1, bg: tc, cls: 'hl' });
    s += t(P, { fixed: true, f: 'm', x: x + PAD, y: ty + TH - 68, size: 13, line: 17, c: tc, h: c.hex });
    s += t(P, { fixed: true, x: x + PAD, y: ty + TH - 44, w: w - 2 * PAD, size: 13, line: 17, c: tc, html: `${tn} text ${num(P, r.toFixed(1))} ${esc(verdictWord(r))}` });
  });
  return frame(P, s, hasHl ? {} : { tag: false });
}
export const pairs = page((P, g, ctx, th) => {
  if (th.source) return hangTags(P, g, ctx, th);
  const a4 = g.a4, br = !!th.source, m = g.margin, R = th.roles.light, hasHl = !br || !!pal(th).highlight;
  const f600 = faceFor(th, 'body', 600), f400 = faceFor(th, 'body', 400), fMono = faceFor(th, 'mono', 400), fDisp = faceFor(th, 'display');
  const ttl = title(th, 'pairs'), hw = a4 ? g.inner : 600;
  const hl = wrap(ttl, fDisp, 48, hw, th.type.track(48)).length, headEnd = 56 + hl * 52;
  let s = head(P, th, 'pairs', hw);

  // ---- the tags: a width from the widest thing in each (its word, its lines, its token), never less than 152
  // A customer's A4 page has the room (no product label), so its tags are taller with a bigger icon and longer cords; the footing of every tag is anchored to its bottom.
  // A customer's tag has no goods line, so the icon starts at 44 under the hole and the tag is only as tall as icon, word and footing need (TH = 220 + icon).
  const big = a4 && br, PAD = 28, GAP = a4 ? 24 : 40, IC = !br ? 80 : big ? 112 : 96, CORD = big ? 64 : br ? 48 : 40, TH = !br ? 352 : 220 + IC, ICY = br ? 44 : 76;
  const soldRole = !br ? ', warm grey' : '';   // Marlow Studio's Sold out is the danger token mapped to a warm grey; say so beside the token
  const tags = STATES.map((st) => {
    const hex = R[st.k].toUpperCase(), role = st.k === 'danger' ? soldRole : '';
    const lines = br ? [] : [measure(st.good, f600, 16), measure(st.note.join(''), f400, 16)];
    const w = Math.ceil(Math.max(measure(st.word, f600, 48), ...lines, measure(st.tok, fMono, 13) + (role ? measure(role, f400, 13) : 0), measure(hex, fMono, 13), 72) / 2) * 2 + 2 * PAD;
    return { ...st, hex, role, w: Math.max(w, big ? 184 : 152) };
  });
  const tagsW = tags.reduce((n, x) => n + x.w, 0) + GAP * (tags.length - 1);

  // ---- above the rail: the lead (customer) or the product label (Marlow Studio)
  // 16:9 customer: the lead sits in the right column at the top, and the pair table hangs from the rail's line under it, so the column reads as one block
  const x0 = a4 ? m + Math.floor((g.inner - tagsW) / 2) : m + 24, txW = x0 + tagsW + 72;
  const lw = a4 ? g.inner : br ? g.right - txW : 532, lx = a4 ? m : g.right - lw;
  let railY;
  if (br) {
    const n = wrap(LEAD, f400, 24, lw).length;
    s += t(P, { id: 'lead', x: lx, y: a4 ? headEnd + 32 : 56, w: lw, size: 24, line: 32, c: C.iron, st: 'text-wrap:balance;', h: LEAD });
    railY = a4 ? headEnd + 32 + n * 32 + 64 : Math.max(248, headEnd + 72);
  } else {
    const ly = a4 ? headEnd + 24 : 56, lh = a4 ? 104 : 156;
    s += rect(P, { x: lx, y: ly, w: lw, h: lh, bg: R.raised, bd: R.text });
    s += t(P, { id: 'uncoated-card', x: lx + 24, y: ly + 24, w: lw - 48, size: 24, line: 32, wt: 600, c: R.text, h: 'Uncoated card, A6.' });
    s += t(P, { id: 'ink-iron-chalk', x: lx + 24, y: ly + 56, w: lw - 48, size: 24, line: 32, c: R.text, h: 'One ink, Iron on Chalk.' });
    s += a4 ? lab(P, { id: 'label-text-set', right: lx + lw - 24, y: ly + 66, c: C.iron6, h: 'Label text is set in the text colour.' }) : lab(P, { id: 'label-text-set-b', x: lx + 24, y: ly + lh - 24 - 17, w: lw - 48, c: C.iron6, h: 'Label text is set in the text colour.' });
    railY = a4 ? ly + lh + 24 : 248;
  }

  // ---- the rail, the cords and the tags
  const ty = railY + CORD;
  s += rect(P, { x: m, y: railY, w: a4 ? g.inner : tagsW + 48, h: 6, bg: R.text });
  let x = x0;
  tags.forEach((tg) => {
    const col = R[tg.k], cx = x + tg.w / 2, wy = ICY + IC + (br ? 16 : 12);
    s += rect(P, { x, y: ty, w: tg.w, h: TH, bg: R.raised, bd: R.text });
    s += rect(P, { x: cx - 12, y: ty + 14, w: 24, h: 12, bg: P.ground, bd: R.text });
    s += rect(P, { x: cx - 1, y: railY + 6, w: 2, h: ty + 20 - railY - 6, bg: R.text });   // the cord runs down to the hole
    // Marlow Studio's goods name sits under the hole, above the icon; a customer's tag has none, so its icon starts there
    if (!br) s += t(P, { id: 'text', x: x + PAD, y: ty + 44, size: 16, line: 24, wt: 600, c: R.text, h: tg.good });
    s += rect(P, { id: 'box', x: x + PAD, y: ty + ICY, w: IC, h: IC, html: ico(tg.ic, IC, col, 1.1) });
    s += t(P, { id: 'word', x: x + PAD, y: ty + wy, size: 48, line: 52, wt: 600, c: col, h: tg.word });
    if (!br) s += t(P, { fixed: true, x: x + PAD, y: ty + wy + 56, size: 16, line: 24, c: R.textSoft, html: `${esc(tg.note[0])}${num(P, tg.note[1])}` });
    s += rect(P, { x: x + PAD, y: ty + TH - 76, w: tg.w - 2 * PAD, h: 1, bg: R.border, cls: 'hl' });
    s += tg.role ? t(P, { fixed: true, x: x + PAD, y: ty + TH - 62, size: 13, line: 17, wt: 400, c: R.text, html: `${num(P, tg.tok)}${esc(tg.role)}` }) : t(P, { id: 'text-b', f: 'm', x: x + PAD, y: ty + TH - 62, size: 13, line: 17, c: R.text, h: tg.tok });
    s += t(P, { fixed: true, f: 'm', x: x + PAD, y: ty + TH - 40, size: 13, line: 17, c: R.textSoft, h: tg.hex });
    x += tg.w + GAP;
  });

  // ---- the pair table: only the pairs drawn above, named by role, measured on the ground they sit on
  const hlOn = contrast(C.flare, P.ground) >= 3, hlFill = hlOn ? C.flare : C.iron, hlInk = hlOn ? C.chalk : P.ground;
  // Marlow Studio's rows carry the rules sheet's own names (Sold out on Chalk, Iron on Chalk); a customer's carry the role names
  const sheet = th.rules && th.rules.neutrals, sn = (i, role) => (!br && sheet && sheet[i] ? sheet[i].name : role);
  const rows = [...STATES.map((st, i) => [sn(i, st.pair), st.on, R[st.k], R.raised]), [br ? 'Text on Raised' : 'Iron on Chalk', 'Token lines', R.text, R.raised], [br ? 'Soft text on Raised' : 'Iron 600 on Chalk', br ? 'Hex lines' : 'Hex and time lines', R.textSoft, R.raised]];
  if (hasHl) rows.push([br ? (hlOn ? 'Tag text on Highlight' : 'Tag text on Text') : (hlOn ? 'Chalk on Flare' : 'Fog on Iron'), 'Stamp', hlInk, hlFill]);
  const tx = a4 ? m : txW, tw = g.right - tx, ty2 = a4 ? ty + TH + (big ? 64 : 28) : br ? railY : ty;
  // The first hairline sits 40 (A4) or 67 (16:9, under the column heads) below the table's title, and each row's text is centred between two hairlines.
  // A4: the last row stops clear of the foot band (a customer's by the live bottom, Marlow Studio's 48 above the stamp); 16:9 customer: the table stops with the tags.
  // a book with a highlight colour has the stamp in the foot band: the last row ends 40 above it
  const hy0 = ty2 + (a4 ? 40 : 67), tagTop = (a4 ? g.footBase : g.footY) - 48, lastRaw = a4 ? (big ? g.liveBottom - 33 : g.footBase - 108) : br ? ty + TH - 17 : 0;
  const last = br && hasHl ? Math.min(lastRaw, tagTop - 57) : lastRaw;
  const fit = Math.floor((last - hy0 + 8.5) / (rows.length - 0.5));
  const pitch = a4 ? Math.max(28, Math.min(big ? 60 : 40, fit)) : br ? Math.max(32, Math.min(52, fit)) : 32, top = hy0 + Math.round((pitch - 17) / 2);
  const c1 = a4 ? 240 : 176, c2 = a4 ? 240 : 140;
  s += t(P, { id: 'pairs-page', x: tx, y: ty2, size: 16, line: 24, wt: 600, c: C.iron, h: 'Pairs on this page' });
  if (!a4) s += lab(P, { id: 'pair', x: tx, y: ty2 + 40, wt: 400, c: C.iron6, h: 'Pair' }) + lab(P, { id: 'drawn', x: tx + c1, y: ty2 + 40, wt: 400, c: C.iron6, h: 'Drawn on' }) + lab(P, { id: 'ratio', x: tx + c1 + c2, y: ty2 + 40, wt: 400, c: C.iron6, h: 'Ratio' });
  rows.forEach(([nm, on, fg, bg], i) => {
    const y = top + i * pitch, r = contrast(fg, bg);
    s += hair(P, tx, y - Math.round((pitch - 17) / 2), tw);
    s += lab(P, { id: 'label', x: tx, y, c: C.iron, h: nm }) + lab(P, { id: 'label-b', x: tx + c1, y, wt: 400, c: C.iron, h: on }) + lab(P, { fixed: true, x: tx + c1 + c2, y, c: C.iron, html: `${num(P, r.toFixed(2))} ${verdictWord(r)}` });
  });
  return frame(P, s, hasHl ? {} : { tag: false });
});
