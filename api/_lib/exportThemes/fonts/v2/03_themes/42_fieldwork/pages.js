// Fieldwork page layouts (PLAN 2.5): a Swiss incident report. Strict modules, flush left, a colour field per module, plots on labelled axes, decimal clause numbers.
// Built here (16:9 and A4): cover, contents, divider and lines. The rest are in pages2 to pages5 or index.js, with Fieldwork's head and foot swapped in by wrapLib where a library page is used.
import { rect, t, hr, kit, C, fieldOf, fieldList, secField, tn, meter, scaleX, clause, fwFrame, numOf, esc, mark, markFor, firstColour, secondColour } from './tokens.js';
import { heat, lg } from './pages4.js';
import { fitDisplay, faceFor, measure, wrap } from '../../08_v2_book/lib/brand/fit.js';

// ---------------------------------------------------------------- cover: one meter, with a delivery-time axis (0 to 2,000 ms) at column 4
export function cover(theme, size, ctx) {
  const P = kit(theme, size, ctx, C.butter), g = P.g, T = P.T, a4 = g.a4;
  const bottom = a4 ? 1000 : 616, h0 = a4 ? 640 : 256;
  let s = t(P, { id: 'name', f: 'd', x: g.col(0), base: a4 ? 240 : 280, lines: 2, size: g.display(96), line: a4 ? 64 : 104, c: C.ink, html: `${esc(theme.brand.name)}<br>Visual guidelines` });
  // BL1b: a customer's long name is fitted to the page (the line above is kept as it is for the unbranded book): 96 on one line, else 48 on up to two, then "Visual guidelines" last.
  if (theme.source) {
    const r = fitDisplay(theme, theme.brand.name, g.inner, [g.display(96), g.display(48)], { maxLines: 2 }), big = r.size === g.display(96);
    s = t(P, { id: 'text', f: 'd', x: g.col(0), base: a4 ? 240 : 280, lines: r.lines.length + 1, size: r.size, line: big ? (a4 ? 64 : 104) : r.size + 8, c: C.ink, html: [...r.lines, 'Visual guidelines'].map(esc).join('<br>') });
  }
  // R5c: the meter runs the full measure from the left margin, bars 8 wide and 8 apart, no axis (it is a share, never a time). The caption sits under its left end; the lockup (mark, Ink, 24 tall) is top right.
  s += meter(P, { x: g.col(0), bottom, h0, width: g.inner, fill: C.ink, flush: true });
  s += t(P, { id: 'text-b', f: 'm', x: g.col(0), y: bottom + 12, w: g.span(4), size: 12, line: 16, c: T.ink, h: theme.brand.copy.coverNote });
  s += lg(P, 'lockup', { x: g.right - 320, y: a4 ? 40 : 48, w: 320, h: 24, fg: C.ink, id: 'cv' }).replace('style="', 'style="text-align:right;');
  // The receipt band: a perforated rule along the bottom edge, then version, date and region as one line each, like the foot of a delivery receipt.
  const by = a4 ? 1076 : 672, cells = theme.brand.copy.coverBand;
  s += rect(P, { x: g.col(0), y: by, w: g.inner, h: 0, st: `border-top:1px dashed ${C.ink}` });
  cells.forEach(([k, v], i) => {
    const pos = i === 0 ? { x: g.col(0) } : i === cells.length - 1 ? { right: g.right } : { x: g.col(a4 ? 2 : 4) };
    // the Free edition's cover carries the credit in the middle cell, as every Free foot does
    if (P.ctx && P.ctx.free && i > 0 && i < cells.length - 1) { s += t(P, { id: 'made-ui', f: 'm', ...pos, base: by + 24, size: 12, c: T.quiet, h: 'Made with UI L4B' }); return; }
    s += t(P, { fixed: true, f: 'm', ...pos, base: by + 24, size: 12, c: T.quiet, html: `${esc(k)}&nbsp;&nbsp;<span style="color:${T.ink}">${esc(v)}</span>` });
  });
  return fwFrame(P, s, { head: false, foot: false });
}

// ---------------------------------------------------------------- contents: the sections as display rows at c 0-7, the field at c 8-11
// No chart. The list runs the page width and each row's field becomes a full-height band at the right, so the contents is also the colour key.
export function contents(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, secs = ctx.sections, n = secs.length, ds = g.display(48);
  const bfc = faceFor(theme, "body", 400), iw = g.inner, il = wrap(String(theme.brand.contentsLead).replace(/<[^>]+>/g, ""), bfc, g.lead.size, iw).length, y0 = a4 ? 64 + il * 32 + 24 : 72 + il * 32 + 40, pitch = Math.min(n < 7 ? (a4 ? 176 : 112) : a4 ? 120 : 80, Math.floor(((a4 ? 1048 : 648) - y0) / n / 8) * 8), bx = a4 ? g.col(4) : g.col(9), bw = a4 ? g.span(2) : g.span(3);
  const nameOf = (hex) => (theme.colours.find((c) => c.hex.toUpperCase() === hex.toUpperCase()) || {}).name || '';
  // R5e: the intro runs the width on A4 (two lines) and sits higher (y 72 on 16:9, 64 on A4); 16:9 keeps 48 px (two steps of 24) between it and the first rule, A4 24 px, which also gives the page titles room under each name.
  let s = t(P, { id: 'text', x: g.col(0), y: a4 ? 64 : 72, w: iw, size: g.lead.size, line: g.lead.line, h: theme.brand.contentsLead });
  const last = secs[n - 1].to;
  secs.forEach((x, i) => {
    // The back page (On call) is Butter, so its swatch is Butter; the Butter row lists the cover and the back page with the section's own.
    const y = y0 + i * pitch, F = x.ids.includes('contact') ? C.butter : secField(x.n), Tf = tn(F);
    // FF1: every row owns its own pages only. The cover and the back page are named in the key line under the list.
    const range = x.from === x.to ? `p ${x.from}` : `pp ${x.from} to ${x.to}`;
    s += hr(P, g.col(0), y, bx - g.col(0) - 16, 'ink');
    if (a4) {
      // A4: number and name share a baseline, and the section's page titles run under the name, so the rows read as a real contents list.
      s += t(P, { fixed: true, f: 'm', x: g.col(0), base: y + 48, size: 12, c: 'quiet', h: `${x.n}.0` });
      s += t(P, { id: 'text-b', f: 'd', x: g.col(1), base: y + 48, size: ds, line: ds, c: 'ink', h: x.name });
      s += t(P, { id: 'text-c', x: g.col(1), y: y + 60, w: bx - g.col(1) - 32, size: 12, line: 16, c: 'quiet', h: x.ids.filter((id) => !id.startsWith('open-')).map((id) => theme.titles[id] || id).join(', ') });
    } else {
      s += t(P, { fixed: true, f: 'm', x: g.col(0), y: y + 12, size: 12, c: 'quiet', h: `${x.n}.0` });
      s += t(P, { id: 'text-d', f: 'd', x: g.col(1), base: y + pitch - 16, size: ds, line: ds, c: 'ink', h: x.name });
    }
    s += rect(P, { x: bx, y, w: bw, h: pitch, bg: F, bd: F.toUpperCase() === C.paper.toUpperCase() ? 'ink' : null });
    s += t(P, { id: 'text-e', f: 'm', x: bx + 16, y: y + 12, size: 12, c: Tf.ink, h: range }) + t(P, { fixed: true, f: 'm', x: bx + 16, base: y + pitch - 14, size: 12, c: Tf.quiet, h: `${nameOf(F)}  ${F}` });
  });
  // FF1: the key under the list. The Butter row owns pp 5 to 8 only; the cover and the back page wear the same field.
  s += t(P, { id: 'also-cover-document', f: 'm', x: g.col(0), y: y0 + n * pitch + 8, size: 12, c: 'quiet', h: `Also ${nameOf(secField(1))}: cover (p 1) and ${secs[n - 1].name} (p ${last}). On a document, one field is one job (4.1).` });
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
    s += hr(P, b.x, y, b.w, T.ink) + t(P, { id: 'write', f: 'm', x: b.x, y: y + 12, size: 12, c: T.ink, h: 'Write' }) + t(P, { id: 'write-b', x: b.x + 72, y: y + 8, w: tw, size: sz, line: 32, c: T.ink, h: w.write });
    s += t(P, { id: 'not', f: 'm', x: b.x, y: y + 12 + wl * 32, size: 12, c: T.quiet, h: 'Not' }) + t(P, { id: 'text', x: b.x + 72, y: y + 8 + wl * 32, w: tw, size: sz, line: 32, c: T.quiet, st: 'text-decoration:line-through;', h: w.not });
    y += rh;
  }
  return s;
}
// 2 Mark: the mark on its 9 by 9 grid with its heights and the 45 degree line through the tops, then the same mark stepped down to its 16 px floor.
function figMark(P, b, theme) {
  const a4 = b.a4, T = b.T, u = a4 ? 32 : 24, mw = 9 * u, B = theme.brand.copy.construct;
  const my = a4 ? b.y + 28 : b.y + b.h - mw, base = my + mw;
  const bars = [9, 7, 5, 3, 1].map((v, i) => `<rect x="${i * 2 * u}" y="${(9 - v) * u}" width="${u}" height="${v * u}" fill="${T.ink}"/>`).join('');
  let s = rect(P, { id: 'box', x: b.x, y: my, w: mw, h: mw, html: `<svg width="${mw}" height="${mw}" viewBox="0 0 ${mw} ${mw}" style="overflow:visible">${bars}<line x1="0" y1="0" x2="${mw}" y2="${mw}" stroke="${T.ink}" stroke-width="1" stroke-dasharray="4 4"/></svg>` });
  [9, 7, 5, 3, 1].forEach((v, i) => { s += t(P, { id: 'text', f: 'm', x: b.x + i * 2 * u, y: my + (9 - v) * u - 20, size: 12, c: T.ink, h: String(v) }); });
  // BL1b2: a branded book shows the customer's own mark here, with no bar heights or 45 degree line
  if (theme.source) s = rect(P, { id: 'box-b', x: b.x, y: my, w: mw, h: mw, html: `<div data-nocheck>${markFor(theme, mw, T.ink, 'fgm')}</div>` });
  const cap = theme.source ? [B.x[0], B.diag[0]] : [B.x[0], B.diag[0], 'Heights 9, 7, 5, 3 and 1 X'], cx = a4 ? b.x : b.x + mw + 32, cy = a4 ? base + 16 : my + 8;
  cap.forEach((c, i) => { s += t(P, { id: 'text-b', f: 'm', x: cx, y: cy + i * 20, w: a4 ? b.w : 232, size: 12, c: i ? T.quiet : T.ink, h: c }); });
  const sizes = a4 ? [80, 56, 40, 24, 16] : [128, 96, 64, 32, 16], gap = a4 ? 16 : 32, sb = a4 ? b.y + b.h - 32 : base;
  // R5h: each size takes a slot at least as wide as its label ("16 px" is about 42 px of mono), so no label runs into the next and the last ends on the margin.
  const slot = (h) => Math.max(h, 42);
  let x = a4 ? b.x : b.x + b.w - (sizes.reduce((q, h) => q + slot(h), 0) + gap * 4);
  sizes.forEach((h) => { s += rect(P, { id: 'box-c', x, y: sb - h, w: h, h, html: markFor(theme, h, T.ink, 'dv' + h) }) + t(P, { id: 'px', f: 'm', x, y: sb + 8, size: 12, c: T.quiet, h: `${h} px` }); x += slot(h) + gap; });
  return s;
}
// 3 Meter: the retry table, one bar a try, each 0.8 of the last (the schedule on the 3.1 page).
function figMeter(P, b, theme) {
  const T = b.T, S = theme.brand.copy.pattern.sched, cw = b.w / S.rows.length, top = b.y + 44, base = b.y + b.h - 64, h0 = Math.min(base - top, b.a4 ? 440 : 120);
  let s = t(P, { id: 'share-still-waiting', f: 'm', x: b.x, y: b.y, w: b.w, size: 12, c: T.quiet, h: 'Share still waiting, by try, spaced by time. Each bar is 0.8 of the last.' });
  s += hr(P, b.x, base, b.w, T.ink);
  S.rows.forEach(([n, at], i) => {
    const x = b.x + Math.round(i * cw), h = Math.max(8, Math.round(h0 * Math.pow(S.k, i)));
    s += rect(P, { x, y: base - h, w: 8, h, bg: T.ink });
    s += t(P, { id: 'try', f: 'm', x, y: base + 8, size: 12, c: T.quiet, h: `Try ${n}` }) + t(P, { id: 'text', f: 'm', x, y: base + 28, size: 12, c: T.quiet, h: b.a4 ? at.replace(" min", "m").replace(" ", "") : at }) + t(P, { fixed: true, f: 'm', x, y: base + 48, size: 12, c: T.ink, h: `${Math.round(100 * Math.pow(S.k, i))}%` });
  });
  return s;
}
// 4 Fields: a latency heat strip, 20 ms to 2 s up the side, a day along the foot, painted in Ink over the field.
function figFields(P, b, theme) {
  const T = b.T, A = theme.brand.artefact, H = theme.brand.copy.heat, lw = 64, hw = Math.floor((b.w - lw) / 8) * 8, hh = Math.floor(Math.min(b.h - 32, b.a4 ? 320 : 192) / 8) * 8, hx = b.x + lw, hy = b.y;
  let s = heat(P, { ...A.heat.before, x: hx, y: hy, w: hw, h: hh, cell: 8, hi: C.ink, lo: b.field, seed: 5 });
  H.bands.forEach(([lab, v]) => {
    const yy = Math.round(hy + hh - (Math.log(v / 20) / Math.log(100)) * hh);
    s += hr(P, hx - 8, yy, 8, T.ink) + t(P, { id: 'text', f: 'm', right: hx - 16, base: yy + 4, size: 12, c: T.ink, h: lab });
  });
  s += t(P, { id: 'text-b', f: 'm', x: hx, y: hy + hh + 8, size: 12, c: T.ink, h: H.axis[0] }) + t(P, { id: 'text-c', f: 'm', right: hx + hw, y: hy + hh + 8, size: 12, c: T.ink, h: H.axis[1] });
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
    s += t(P, { id: 'code', f: 'm', x: x + 16, y: y + 16, size: 12, c: Tf.ink, h: code }) + t(P, { id: 'text', f: 'm', x: x + 16, y: y + 36, size: 12, c: Tf.quiet, h: name });
    s += meter(P, { x: x + 16, bottom: y + h - 16, h0: Math.min(64, Math.floor(h / 3)), width: w - 32, fill: C.ink });
  });
  return s;
}
// 5 Type and readings: the one reading, set to the page (not Aa, which every type divider does). R5h: 144, the divider size on the scale, in the display weight (Medium), right-aligned to the margin.
// It is measured: a wider face steps down (144, 96, 48) until the reading sits clear of the name, beside it or under it, and inside the margin.
function figType(P, b, theme) {
  const g = P.g, T = b.T, a4 = b.a4, txt = theme.brand.artefact.slip[0][1], wt = theme.type.displayWeight, df = faceFor(theme, 'display', wt);
  const wid = (z) => measure(txt, df, z, theme.type.track(z)), wname = wt >= 700 ? 'Bold' : wt >= 500 ? 'Medium' : 'Regular';
  const base = a4 ? 912 : 560;
  let sz = g.display(144);
  if (a4) { while (wid(sz) > g.inner && sz > 48) sz = g.display(sz - 48); }
  else {
    const clear = (z) => wid(z) <= g.inner && (g.right - wid(z) >= b.nameRight + 16 || base - 0.72 * z >= b.nameBottom + 8);
    while (!clear(sz) && sz > 48) sz = g.display(sz - 48);
  }
  const x = a4 ? g.col(0) : Math.max(g.col(0), g.right - wid(sz)), top = Math.round(base - 0.82 * sz);
  return `<div class="t" data-bleed style="${a4 ? `left:${x - 6}px;` : `right:${g.w - g.right}px;text-align:right;`}top:${top}px;white-space:nowrap;font:${wt} ${sz}px/${sz}px ${theme.fonts.display};letter-spacing:${theme.type.track(sz)}em;color:${T.ink}">${esc(txt)}</div>` +
    t(P, { id: 'slowest-host-grotesk', f: 'm', ...(a4 ? { x, y: 932 } : { right: g.right, y: top - 28 }), size: 12, c: T.quiet, h: `Slowest, p99. Host Grotesk ${wname}, set to the page.` });
}
const FIGS = { 1: figTerms, 2: figMark, 3: figMeter, 4: figFields, 5: figType, 6: figDocs };

// R5h: three of the six chapters set the page the other way up: the chapter's figure runs across the top and the name sits low on the left, level with the list. Same grid, same scale, same list.
const LOW = new Set([2, 4, 6]);
export function divider(theme, size, ctx) {
  const n = ctx.secN, field = secField(n), P = kit(theme, size, ctx, field), g = P.g, T = P.T, a4 = g.a4, sec = ctx.sections.find((x) => x.n === n), secs = ctx.sections, last = secs[secs.length - 1].n;
  // A4 takes the 240 display step (152 px) so the name carries the page; the list and the chapter's figure then share one top and fill the page down to the scale.
  const list = sec.ids.filter((x) => !x.startsWith('open-')), words = sec.name.split(' '), two = words.length > 1, longest = (w) => Math.max(...w.map((x) => x.length));
  // Split a long name where the two lines come out most even (Type and / readings); a line over 8 characters takes the next size down.
  const cut = two ? words.map((_, k) => k).slice(1).sort((p, q) => Math.abs(words.slice(0, p).join(' ').length - words.slice(p).join(' ').length) - Math.abs(words.slice(0, q).join(' ').length - words.slice(q).join(' ').length))[0] : 0;
  const nameLines = two ? [words.slice(0, cut).join(' '), words.slice(cut).join(' ')] : [sec.name], low = !a4 && LOW.has(n);
  let sz = g.display((a4 ? 240 : 144) - (longest(nameLines) > 8 ? 48 : 0));
  const lx = a4 ? g.col(3) : g.col(8), lw = a4 ? g.span(3) : g.span(4), df = faceFor(theme, 'display'), room = a4 ? g.inner : lx - 32 - g.col(0);
  // R5h: a wider face (a customer's) steps the name down until its longest line clears the list.
  const nameW = (z) => Math.max(...nameLines.map((l) => measure(l, df, z, theme.type.track(z))));
  while (nameW(sz) > room && sz > 48) sz = g.display(sz - 48);
  const line = Math.round((sz * 1.05) / 8) * 8, nl = nameLines.length, sb = a4 ? 936 : 576, nameY = low ? sb - nl * line : 144, nameBottom = nameY + nl * line, top = 144 + nl * line + 32;
  // The eyebrow counts against the contents: chapter n.0 of the last chapter (0 Summary runs to 7 On call).
  let s = t(P, { id: 'chapter', f: 'm', x: g.col(0), y: 96, size: 12, c: T.ink, h: `Chapter ${n}.0 of ${last}.0` });
  s += t(P, { id: 'text', f: 'd', x: g.col(0), y: nameY, lines: nl, size: sz, line, c: T.ink, html: nameLines.join('<br>') });
  const lpw = low && list.length > 5 ? 36 : 40, ly = a4 ? top : low ? sb - list.length * lpw : 96;
  const lp = a4 ? Math.min(144, Math.floor((sb - top) / list.length / 8) * 8) : lpw, ls = a4 ? g.lead.size : g.body.size, ll = a4 ? g.lead.line : 24;
  list.forEach((id, i) => {
    const y = ly + i * lp, no = ctx.list.indexOf(id) + 1;
    s += hr(P, lx, y, lw, T.ink) + t(P, { fixed: true, f: 'm', x: lx, y: y + 12, size: 12, c: T.quiet, h: `${n}.${i + 1}` }) + t(P, { id: 'text-b', x: lx + 56, y: y + 8, w: lw - 112, size: ls, line: ll, c: T.ink, h: theme.titles[id] || id }) + t(P, { id: 'text-c', f: 'm', right: lx + lw, y: y + 12, size: 12, c: T.ink, h: String(no) });
  });
  // The chapter's own figure: wide, a strip across the middle (or across the top, when the name sits low); A4, the column under the name, left of the list.
  const box = a4 ? { x: g.col(0), y: top, w: g.col(3) - g.col(0) - 32, h: sb - top } : low ? { x: g.col(0), y: 152, w: g.inner, h: ly - 48 - 152 } : { x: g.col(0), y: 328, w: g.inner, h: 232 };
  if (FIGS[n]) s += FIGS[n](P, { ...box, a4, T, field, nameRight: g.col(0) + nameW(sz), nameBottom }, theme);
  // The progress scale: one cell for each chapter, Summary to On call, filled up to this one. Labels are mono 400; the current chapter is the one with its name.
  const sy = a4 ? 984 : 600, gap = 8, cw = Math.floor((g.inner - gap * (secs.length - 1)) / secs.length);
  secs.forEach((q, k) => {
    const x = g.col(0) + k * (cw + gap), cur = q.n === n;
    s += rect(P, { x, y: sy, w: cw, h: 16, bg: q.n <= n ? C.ink : null, bd: T.ink });
    s += t(P, { id: 'text-d', f: 'm', x, y: sy + 24, size: 12, c: cur ? T.ink : T.quiet, wt: 400, h: a4 || !cur ? String(q.n) : `${q.n} ${q.name.length > 12 ? q.name.split(" ")[0] : q.name}` });
  });
  return fwFrame(P, s, { head: false, footLine: false });
}

// ---------------------------------------------------------------- lines: the brand line alone, as large as fits (up to 150 px, three lines), low on a full bleed of the first colour; the supporting lines small at the top
// bigLine: the largest size (step 6, from `max`) at which the line sets in `maxLines` rows no wider than `w`: the authored breaks first, else a plain wrap.
// A word is never split: a size where the widest word is wider than `w` is skipped, so the size steps down until it fits. At the floor
// (`min`) a word that still does not fit stays whole and overflows its row; rows past `maxLines` are dropped with one ellipsis on the last.
export function bigLine(theme, text, rowsHtml, w, { max = 150, min = 48, maxLines = 3 } = {}) {
  const df = faceFor(theme, 'display'), strip = (r) => r.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
  const authored = String(rowsHtml || text).split(/<br\s*\/?>/i).map(strip).filter(Boolean);
  const words = (t) => String(t).split(/\s+/).filter(Boolean), widest = (t, sz) => Math.max(0, ...words(t).map((x) => measure(x, df, sz)));
  let ra = null, rw = null;
  const sizes = []; for (let sz = max; sz > min; sz -= 6) sizes.push(sz); sizes.push(min);   // steps of 6 from max, and always the floor itself
  for (const sz of sizes) {
    if (ra && rw) break;
    if (!ra && authored.length <= maxLines && authored.every((r) => measure(r, df, sz) <= w && widest(r, sz) <= w)) ra = { size: sz, rows: authored };
    if (!rw && widest(text, sz) <= w) { const rows = wrap(text, df, sz, w); if (rows.length <= maxLines) rw = { size: sz, rows }; }
  }
  // the authored breaks win unless they cost a quarter of the size
  if (ra && (!rw || ra.size >= rw.size * 0.75)) return ra;
  if (rw) return rw;
  // nothing fits at the floor: a word wider than `w` stays whole on its own row and runs past the box (the page clips it); it is never cut.
  // Rows past maxLines are dropped and the last kept row ends with an ellipsis after a whole word.
  const rows = wrap(text, df, min, w);
  if (rows.length <= maxLines) return { size: min, rows };
  const kept = rows.slice(0, maxLines); let last = kept[maxLines - 1];
  while (words(last).length > 1 && measure(last + '…', df, min) > w) last = words(last).slice(0, -1).join(' ');
  kept[maxLines - 1] = last + '…';
  return { size: min, rows: kept };
}
export function lines(theme, size, ctx) {
  const field = firstColour(theme), P = kit(theme, size, ctx, field), g = P.g, B = theme.brand, a4 = g.a4, T = P.T;
  const { size: hs, rows } = bigLine(theme, B.line, B.lineHtml, g.inner - 16, { max: a4 ? 120 : 150 });
  const lh = Math.round(hs * 0.98), top = g.footY - 40 - rows.length * lh;
  let s = '';
  // the two supporting lines, 20 px, at the top under the head
  const sw = a4 ? g.span(3) : g.span(5);
  B.supports.slice(0, 2).forEach((x, i) => { s += t(P, { id: 'text', x: i ? g.col(a4 ? 3 : 6) : g.col(0), y: g.liveTop + 8, w: sw, size: 20, line: 28, c: T.ink, h: x.t }); });
  s += t(P, { id: 'text-b', f: 'd', x: g.col(0), y: top, w: g.inner, size: hs, line: lh, c: T.ink, html: rows.map(esc).join('<br>') });
  return fwFrame(P, s, { mk: T.ink });
}
