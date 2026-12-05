// Fieldwork page layouts (PLAN 2.5): a Swiss incident report. Strict modules, flush left, a colour field per module, plots on labelled axes, decimal clause numbers.
// Built here (16:9 and A4): cover, contents, divider and lines. The rest are in pages2 to pages5 or index.js, with Fieldwork's head and foot swapped in by wrapLib where a library page is used.
import { rect, t, hr, kit, C, fieldOf, fieldList, secField, tn, meter, scaleX, clause, fwFrame, numOf, esc, mark, markFor } from './tokens.js';
import { heat } from './pages4.js';
import { fitDisplay } from '../../08_v2_book/lib/brand/fit.js';

// ---------------------------------------------------------------- cover: one meter, with a delivery-time axis (0 to 2,000 ms) at column 4
export function cover(theme, size, ctx) {
  const P = kit(theme, size, ctx, C.butter), g = P.g, T = P.T, a4 = g.a4;
  const bottom = a4 ? 1048 : 648, h0 = a4 ? 640 : 240, step = a4 ? 80 : 30, ax = a4 ? g.col(0) : g.col(4), bx = a4 ? g.col(1) : g.col(6);
  let s = t(P, { f: 'd', x: g.col(0), base: a4 ? 240 : 280, lines: 2, size: g.display(96), line: a4 ? 64 : 104, c: C.ink, html: `${esc(theme.brand.name)}<br>Visual guidelines` });
  // BL1b: a customer's long name is fitted to the page (the line above is kept as it is for the unbranded book): 96 on one line, else 48 on up to two, then "Visual guidelines" last.
  if (theme.source) {
    const r = fitDisplay(theme, theme.brand.name, g.inner, [g.display(96), g.display(48)], { maxLines: 2 }), big = r.size === g.display(96);
    s = t(P, { f: 'd', x: g.col(0), base: a4 ? 240 : 280, lines: r.lines.length + 1, size: r.size, line: big ? (a4 ? 64 : 104) : r.size + 8, c: C.ink, html: [...r.lines, 'Visual guidelines'].map(esc).join('<br>') });
  }
  for (let i = 0; i * step <= h0; i++) {
    const yy = bottom - i * step;
    s += hr(P, ax + 40, yy, g.right - ax - 40, T.hair);
    s += t(P, { f: 'm', x: ax, base: yy + 4, size: 12, c: T.ink, h: (i * 250).toLocaleString('en-AU') });
  }
  s += t(P, { f: 'm', x: ax, base: bottom - h0 - 20, size: 12, c: T.quiet, h: theme.brand.copy.axisUnit });
  s += meter(P, { x: bx, bottom, h0, width: g.right - bx, fill: C.ink });
  if (!a4) s += t(P, { f: 'm', x: g.col(0), y: 536, w: g.span(3), size: 12, line: 16, c: T.ink, h: theme.brand.copy.coverNote });
  // The receipt band: a perforated rule along the bottom edge, then version, date and region as one line each, like the foot of a delivery receipt.
  const by = a4 ? 1076 : 672, cells = theme.brand.copy.coverBand;
  s += rect(P, { x: g.col(0), y: by, w: g.inner, h: 0, st: `border-top:1px dashed ${C.ink}` });
  cells.forEach(([k, v], i) => {
    const pos = i === 0 ? { x: g.col(0) } : i === cells.length - 1 ? { right: g.right } : { x: g.col(a4 ? 2 : 4) };
    s += t(P, { f: 'm', ...pos, base: by + 24, size: 12, c: T.quiet, html: `${esc(k)}&nbsp;&nbsp;<span style="color:${T.ink}">${esc(v)}</span>` });
  });
  return fwFrame(P, s, { head: false, foot: false });
}

// ---------------------------------------------------------------- contents: the sections as display rows at c 0-7, the field at c 8-11
// Restyle 1 Dec: no chart. The list runs the page width and each row's field becomes a full-height band at the right, so the contents is also the colour key.
export function contents(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, secs = ctx.sections, n = secs.length, ds = g.display(48);
  const y0 = a4 ? 208 : 184, pitch = Math.min(n < 7 ? (a4 ? 176 : 112) : a4 ? 120 : 80, Math.floor(((a4 ? 1048 : 648) - y0) / n / 8) * 8), bx = a4 ? g.col(4) : g.col(9), bw = a4 ? g.span(2) : g.span(3);
  const nameOf = (hex) => (theme.colours.find((c) => c.hex.toUpperCase() === hex.toUpperCase()) || {}).name || '';
  let s = t(P, { x: g.col(0), y: 96, w: a4 ? g.span(5) : g.span(8), size: g.lead.size, line: g.lead.line, h: theme.brand.contentsLead });
  secs.forEach((x, i) => {
    const y = y0 + i * pitch, F = secField(x.n), Tf = tn(F), range = x.from === x.to ? `p ${x.from}` : `pp ${x.from} to ${x.to}`;
    s += hr(P, g.col(0), y, bx - g.col(0) - 16, 'ink');
    if (a4) {
      // A4: number and name share a baseline, and the section's page titles run under the name, so the rows read as a real contents list.
      s += t(P, { f: 'm', x: g.col(0), base: y + 48, size: 12, c: 'quiet', h: `${x.n}.0` });
      s += t(P, { f: 'd', x: g.col(1), base: y + 48, size: ds, line: ds, c: 'ink', h: x.name });
      s += t(P, { x: g.col(1), y: y + 60, w: bx - g.col(1) - 32, size: 12, line: 16, c: 'quiet', h: x.ids.filter((id) => !id.startsWith('open-')).map((id) => theme.titles[id] || id).join(', ') });
    } else {
      s += t(P, { f: 'm', x: g.col(0), y: y + 12, size: 12, c: 'quiet', h: `${x.n}.0` });
      s += t(P, { f: 'd', x: g.col(1), base: y + pitch - 16, size: ds, line: ds, c: 'ink', h: x.name });
    }
    s += rect(P, { x: bx, y, w: bw, h: pitch, bg: F, bd: F.toUpperCase() === C.paper.toUpperCase() ? 'ink' : null });
    s += t(P, { f: 'm', x: bx + 16, y: y + 12, size: 12, c: Tf.ink, h: range }) + t(P, { f: 'm', x: bx + 16, base: y + pitch - 14, size: 12, c: Tf.quiet, h: `${nameOf(F)}  ${F}` });
  });
  return fwFrame(P, s, { head: false, footLine: false });
}
// ---------------------------------------------------------------- dividers: one opener for the six chapters. The field, the name, the page list at the right,
// then that chapter's own reading in the middle (figs below), and a progress scale of all eight chapters (0 Summary to 7 On call) along the foot.
// 1 Terms: three of the book's own write / not pairs, the wrong one struck through.
function figTerms(P, b, theme) {
  const T = b.T, W = theme.brand.words, sz = P.g.lead.size, tw = b.w - 72, est = (s) => Math.max(1, Math.ceil((s.length * sz * 0.6) / tw));
  let y = b.y, s = '';
  for (const w of W) {
    const wl = est(w.write), nl = est(w.not), rh = 8 + (wl + nl) * 32 + 8;
    if (y + rh > b.y + b.h + 1) break;
    s += hr(P, b.x, y, b.w, T.ink) + t(P, { f: 'm', x: b.x, y: y + 12, size: 12, c: T.ink, h: 'Write' }) + t(P, { x: b.x + 72, y: y + 8, w: tw, size: sz, line: 32, c: T.ink, h: w.write });
    s += t(P, { f: 'm', x: b.x, y: y + 12 + wl * 32, size: 12, c: T.quiet, h: 'Not' }) + t(P, { x: b.x + 72, y: y + 8 + wl * 32, w: tw, size: sz, line: 32, c: T.quiet, st: 'text-decoration:line-through;', h: w.not });
    y += rh;
  }
  return s;
}
// 2 Mark: the mark on its 9 by 9 grid with its heights and the 45 degree line through the tops, then the same mark stepped down to its 16 px floor.
function figMark(P, b, theme) {
  const a4 = b.a4, T = b.T, u = a4 ? 32 : 24, mw = 9 * u, B = theme.brand.copy.construct;
  const my = a4 ? b.y + 28 : b.y + b.h - mw, base = my + mw;
  const bars = [9, 7, 5, 3, 1].map((v, i) => `<rect x="${i * 2 * u}" y="${(9 - v) * u}" width="${u}" height="${v * u}" fill="${T.ink}"/>`).join('');
  let s = rect(P, { x: b.x, y: my, w: mw, h: mw, html: `<svg width="${mw}" height="${mw}" viewBox="0 0 ${mw} ${mw}" style="overflow:visible">${bars}<line x1="0" y1="0" x2="${mw}" y2="${mw}" stroke="${T.ink}" stroke-width="1" stroke-dasharray="4 4"/></svg>` });
  [9, 7, 5, 3, 1].forEach((v, i) => { s += t(P, { f: 'm', x: b.x + i * 2 * u, y: my + (9 - v) * u - 20, size: 12, c: T.ink, h: String(v) }); });
  // BL1b2: a branded book shows the customer's own mark here, with no bar heights or 45 degree line
  if (theme.source) s = rect(P, { x: b.x, y: my, w: mw, h: mw, html: `<div data-nocheck>${markFor(theme, mw, T.ink, 'fgm')}</div>` });
  const cap = theme.source ? [B.x[0], B.diag[0]] : [B.x[0], B.diag[0], 'Heights 9, 7, 5, 3 and 1 X'], cx = a4 ? b.x : b.x + mw + 32, cy = a4 ? base + 16 : my + 8;
  cap.forEach((c, i) => { s += t(P, { f: 'm', x: cx, y: cy + i * 20, w: a4 ? b.w : 232, size: 12, c: i ? T.quiet : T.ink, h: c }); });
  const sizes = a4 ? [80, 56, 40, 24, 16] : [128, 96, 64, 32, 16], gap = a4 ? 24 : 32, sb = a4 ? b.y + b.h - 32 : base;
  let x = a4 ? b.x : P.g.right - (sizes.reduce((q, h) => q + h, 0) + gap * 4);
  sizes.forEach((h) => { s += rect(P, { x, y: sb - h, w: h, h, html: markFor(theme, h, T.ink, 'dv' + h) }) + t(P, { f: 'm', x, y: sb + 8, size: 12, c: T.quiet, h: `${h} px` }); x += h + gap; });
  return s;
}
// 3 Meter: the retry table, one bar a try, each 0.8 of the last (the schedule on the 3.1 page).
function figMeter(P, b, theme) {
  const T = b.T, S = theme.brand.copy.pattern.sched, cw = b.w / S.rows.length, top = b.y + 44, base = b.y + b.h - 64, h0 = Math.min(base - top, b.a4 ? 440 : 120);
  let s = t(P, { f: 'm', x: b.x, y: b.y, w: b.w, size: 12, c: T.quiet, h: 'Share still waiting, by try. Each bar is 0.8 of the last.' });
  s += hr(P, b.x, base, b.w, T.ink);
  S.rows.forEach(([n, at], i) => {
    const x = b.x + Math.round(i * cw), h = Math.max(8, Math.round(h0 * Math.pow(S.k, i)));
    s += rect(P, { x, y: base - h, w: 8, h, bg: T.ink });
    s += t(P, { f: 'm', x, y: base + 8, size: 12, c: T.quiet, h: `Try ${n}` }) + t(P, { f: 'm', x, y: base + 28, size: 12, c: T.quiet, h: b.a4 ? at.replace(" min", "m").replace(" ", "") : at }) + t(P, { f: 'm', x, y: base + 48, size: 12, c: T.ink, h: `${Math.round(100 * Math.pow(S.k, i))}%` });
  });
  return s;
}
// 4 Fields: a latency heat strip, 20 ms to 2 s up the side, a day along the foot, painted in Ink over the field.
function figFields(P, b, theme) {
  const T = b.T, A = theme.brand.artefact, H = theme.brand.copy.heat, lw = 64, hw = Math.floor((b.w - lw) / 8) * 8, hh = Math.floor(Math.min(b.h - 32, b.a4 ? 320 : 192) / 8) * 8, hx = b.x + lw, hy = b.y;
  let s = heat(P, { ...A.heat.before, x: hx, y: hy, w: hw, h: hh, cell: 8, hi: C.ink, lo: b.field, seed: 5 });
  H.bands.forEach(([lab, v]) => {
    const yy = Math.round(hy + hh - (Math.log(v / 20) / Math.log(100)) * hh);
    s += hr(P, hx - 8, yy, 8, T.ink) + t(P, { f: 'm', right: hx - 16, base: yy + 4, size: 12, c: T.ink, h: lab });
  });
  s += t(P, { f: 'm', x: hx, y: hy + hh + 8, size: 12, c: T.ink, h: H.axis[0] }) + t(P, { f: 'm', right: hx + hw, y: hy + hh + 8, size: 12, c: T.ink, h: H.axis[1] });
  return s;
}
// 6 Documents: the six document covers at their field, each with its code and the meter at the foot.
function figDocs(P, b, theme) {
  const T = b.T, covers = theme.brand.artefact.covers, cols = b.a4 ? 2 : 6, rowsN = covers.length / cols, gx = b.a4 ? 16 : 56, gy = 16;
  const w = Math.floor((b.w - gx * (cols - 1)) / cols), h = Math.min(Math.round(w * 1.4), Math.floor((b.h - gy * (rowsN - 1)) / rowsN));
  let s = '';
  covers.forEach(([name, code], i) => {
    const x = b.x + (i % cols) * (w + gx), y = b.y + Math.floor(i / cols) * (h + gy), F = fieldList()[[1, 4, 5, 3, 2, 0][i]], Tf = tn(F);
    s += rect(P, { x, y, w, h, bg: F, bd: T.ink });
    s += t(P, { f: 'm', x: x + 16, y: y + 16, size: 12, c: Tf.ink, h: code }) + t(P, { f: 'm', x: x + 16, y: y + 36, size: 12, c: Tf.quiet, h: name });
    s += meter(P, { x: x + 16, bottom: y + h - 16, h0: Math.min(64, Math.floor(h / 3)), width: w - 32, fill: C.ink });
  });
  return s;
}
// 5 Type and readings: the one reading, set to the page (not Aa, which every type divider does).
function figType(P, b, theme) {
  const g = P.g, T = b.T, a4 = b.a4, sz = g.display(a4 ? 144 : 128), x = a4 ? g.col(0) : g.col(6), base = a4 ? 912 : 560, txt = theme.brand.artefact.slip[0][1];
  return `<div class="t" data-bleed style="left:${x - 6}px;top:${Math.round(base - 0.82 * sz)}px;white-space:nowrap;font:700 ${sz}px/${sz}px ${theme.fonts.display};letter-spacing:-0.02em;color:${T.ink}">${esc(txt)}</div>` +
    t(P, { f: 'm', x, y: a4 ? 932 : base - 0.82 * sz - 28, size: 12, c: T.quiet, h: 'Slowest, p99. Host Grotesk Bold, set to the page.' });
}
const FIGS = { 1: figTerms, 2: figMark, 3: figMeter, 4: figFields, 5: figType, 6: figDocs };

export function divider(theme, size, ctx) {
  const n = ctx.secN, field = secField(n), P = kit(theme, size, ctx, field), g = P.g, T = P.T, a4 = g.a4, sec = ctx.sections.find((x) => x.n === n), secs = ctx.sections, last = secs[secs.length - 1].n;
  // A4 takes the 240 display step (152 px) so the name carries the page; the list and the chapter's figure then share one top and fill the page down to the scale.
  const list = sec.ids.filter((x) => !x.startsWith('open-')), words = sec.name.split(' '), two = words.length > 1, longest = (w) => Math.max(...w.map((x) => x.length));
  // Split a long name where the two lines come out most even (Type and / readings); a line over 8 characters takes the next size down.
  const cut = two ? words.map((_, k) => k).slice(1).sort((p, q) => Math.abs(words.slice(0, p).join(' ').length - words.slice(p).join(' ').length) - Math.abs(words.slice(0, q).join(' ').length - words.slice(q).join(' ').length))[0] : 0;
  const nameLines = two ? [words.slice(0, cut).join(' '), words.slice(cut).join(' ')] : [sec.name], sz = g.display((a4 ? 240 : 144) - (longest(nameLines) > 8 ? 48 : 0)), line = Math.round((sz * 1.05) / 8) * 8;
  const nameBottom = 144 + (two ? 2 : 1) * line, sb = a4 ? 936 : 576, top = nameBottom + 32;
  // The eyebrow counts against the contents: chapter n.0 of the last chapter (0 Summary runs to 7 On call).
  let s = t(P, { f: 'm', x: g.col(0), y: 96, size: 12, c: T.ink, h: `Chapter ${n}.0 of ${last}.0` });
  s += t(P, { f: 'd', x: g.col(0), y: 144, lines: two ? 2 : 1, size: sz, line, c: T.ink, html: nameLines.join('<br>') });
  const lx = a4 ? g.col(3) : g.col(8), lw = a4 ? g.span(3) : g.span(4), ly = a4 ? top : 96;
  const lp = a4 ? Math.min(144, Math.floor((sb - top) / list.length / 8) * 8) : 40, ls = a4 ? g.lead.size : g.body.size, ll = a4 ? g.lead.line : 24;
  list.forEach((id, i) => {
    const y = ly + i * lp, no = ctx.list.indexOf(id) + 1;
    s += hr(P, lx, y, lw, T.ink) + t(P, { f: 'm', x: lx, y: y + 12, size: 12, c: T.quiet, h: `${n}.${i + 1}` }) + t(P, { x: lx + 56, y: y + 8, w: lw - 112, size: ls, line: ll, c: T.ink, h: theme.titles[id] || id }) + t(P, { f: 'm', right: lx + lw, y: y + 12, size: 12, c: T.ink, h: String(no) });
  });
  // The chapter's own figure: wide, a strip across the middle; A4, the column under the name, left of the list.
  const box = a4 ? { x: g.col(0), y: top, w: g.col(3) - g.col(0) - 32, h: sb - top } : { x: g.col(0), y: 328, w: g.inner, h: 232 };
  if (FIGS[n]) s += FIGS[n](P, { ...box, a4, T, field }, theme);
  // The progress scale: one cell for each chapter, Summary to On call, filled up to this one.
  const sy = a4 ? 984 : 600, gap = a4 ? 8 : 8, cw = Math.floor((g.inner - gap * (secs.length - 1)) / secs.length);
  secs.forEach((q, k) => {
    const x = g.col(0) + k * (cw + gap), cur = q.n === n;
    s += rect(P, { x, y: sy, w: cw, h: 16, bg: q.n <= n ? C.ink : null, bd: T.ink });
    s += t(P, { f: 'm', x, y: sy + 24, size: 12, c: T.ink, wt: cur ? 700 : 400, h: a4 || !cur ? String(q.n) : `${q.n} ${q.name.length > 12 ? q.name.split(" ")[0] : q.name}` });
  });
  return fwFrame(P, s, { head: false, footLine: false });
}

// ---------------------------------------------------------------- lines: a reading. The line, a delivery-time scale (0 to 2,000 ms) with the Sydney readings plotted, the supporting lines as clauses in a field
export function lines(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, B = theme.brand, a4 = g.a4, T = tn(C.butter), ds = g.display(96);
  let s = t(P, { f: 'd', x: g.col(0), y: 96, w: a4 ? g.inner : g.span(8), size: ds, line: ds + 8, html: B.lineHtml });
  const A = B.artefact, rd = Object.fromEntries(A.slip.map(([k, v]) => [k, v]));
  const pitch = a4 ? 0.28 : 0.3, base = a4 ? 640 : 560, x0 = g.col(0), at = (v) => x0 + v * pitch;
  s += scaleX(P, { x: x0, y: base, from: 0, to: 2000, pitch, T: P.T, step: 100, mid: 500, major: 500, fmt: (v) => v.toLocaleString('en-AU') });
  s += t(P, { f: 'm', right: at(2000), base: base + 60, size: 12, c: 'quiet', h: `${B.copy.axisUnit}, ${A.room}` });
  [['After the fix', a4 ? 336 : 224, 'r'], ['Target', a4 ? 240 : 160, 'r'], ['Slowest, p99', a4 ? 144 : 96, 'l']].forEach(([nm, h, side]) => {
    const txt = rd[nm], v = numOf(txt), bx = Math.round(at(v)) - 4, top = base - h;
    s += rect(P, { x: bx, y: top, w: 8, h, bg: C.ink });
    const lab = side === 'l' ? { right: bx - 8 } : { x: bx + 16 };
    s += t(P, { f: 'm', ...lab, y: top, size: 12, c: 'ink', h: txt }) + t(P, { ...lab, y: top + 16, size: 12, c: 'quiet', h: nm.replace(', p99', '') });
  });
  const fx = a4 ? g.col(0) : g.col(8), fy = a4 ? 776 : 96, fw = a4 ? g.inner : g.span(4), fh = a4 ? 272 : 552;
  s += rect(P, { x: fx, y: fy, w: fw, h: fh, bg: C.butter });
  B.supports.forEach((x, i) => {
    const cx = a4 ? fx + 24 + i * g.step * 3 : fx + 24, cy = a4 ? fy + 24 : fy + 24 + i * 264, cw = a4 ? g.span(3) - 48 : fw - 48;
    s += clause(P, { x: cx, y: cy, w: cw, no: `${ctx.secNo}.${i + 1}`, title: 'Supporting line', nw: 64, T });
    s += t(P, { x: cx, y: cy + 40, w: cw, size: g.lead.size, line: g.lead.line, c: T.ink, h: x.t });
    s += t(P, { f: 'm', x: cx, y: cy + 40 + (a4 ? 128 : 112), w: cw, size: 12, c: T.quiet, h: x.use });
  });
  return fwFrame(P, s);
}
