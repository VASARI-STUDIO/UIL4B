// Fieldwork page layouts (PLAN 2.5): a Swiss incident report. Strict modules, flush left, a colour field per module, plots on labelled axes, decimal clause numbers.
// Built here (16:9 and A4): cover, contents, divider and lines. The rest are in pages2 to pages5 or index.js, with Fieldwork's head and foot swapped in by wrapLib where a library page is used.
import { rect, t, hr, kit, C, fieldOf, tn, meter, scaleX, clause, fwFrame, numOf, esc } from './tokens.js';

// ---------------------------------------------------------------- cover: one meter, with a delivery-time axis (0 to 2,000 ms) at column 4
export function cover(theme, size, ctx) {
  const P = kit(theme, size, ctx, C.butter), g = P.g, T = P.T, a4 = g.a4;
  const bottom = a4 ? 1048 : 648, h0 = a4 ? 640 : 240, step = a4 ? 80 : 30, ax = a4 ? g.col(0) : g.col(4), bx = a4 ? g.col(1) : g.col(6);
  let s = t(P, { f: 'd', x: g.col(0), base: a4 ? 240 : 280, lines: 2, size: g.display(96), line: a4 ? 64 : 104, c: C.ink, html: `${esc(theme.brand.name)}<br>Visual guidelines` });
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
    const y = y0 + i * pitch, F = fieldOf(x.n), Tf = tn(F), range = x.from === x.to ? `p ${x.from}` : `pp ${x.from} to ${x.to}`;
    s += hr(P, g.col(0), y, bx - g.col(0) - 16, 'ink');
    if (a4) {
      // A4: number and name share a baseline, and the section's page titles run under the name, so the rows read as a real contents list.
      s += t(P, { f: 'm', x: g.col(0), base: y + 56, size: 12, c: 'quiet', h: `${x.n}.0` });
      s += t(P, { f: 'd', x: g.col(1), base: y + 56, size: ds, line: ds, c: 'ink', h: x.name });
      s += t(P, { x: g.col(1), y: y + 72, w: bx - g.col(1) - 32, size: 12, line: 16, c: 'quiet', h: x.ids.filter((id) => !id.startsWith('open-')).map((id) => theme.titles[id] || id).join(', ') });
    } else {
      s += t(P, { f: 'm', x: g.col(0), y: y + 12, size: 12, c: 'quiet', h: `${x.n}.0` });
      s += t(P, { f: 'd', x: g.col(1), base: y + pitch - 16, size: ds, line: ds, c: 'ink', h: x.name });
    }
    s += rect(P, { x: bx, y, w: bw, h: pitch, bg: F });
    s += t(P, { f: 'm', x: bx + 16, y: y + 12, size: 12, c: Tf.ink, h: range }) + t(P, { f: 'm', x: bx + 16, base: y + pitch - 14, size: 12, c: Tf.quiet, h: `${nameOf(F)}  ${F}` });
  });
  return fwFrame(P, s, { head: false, footLine: false });
}
// ---------------------------------------------------------------- dividers: the section's field, the name at 144 flush left, the page list at the right, a six-step scale along the foot
export function divider(theme, size, ctx) {
  const n = ctx.secN, field = fieldOf(n), P = kit(theme, size, ctx, field), g = P.g, T = P.T, a4 = g.a4, sec = ctx.sections.find((x) => x.n === n);
  // A4 takes the 240 display step (152 px) so the name carries the page; the list and the meter then share one top and fill the page down to the scale.
  const list = sec.ids.filter((x) => !x.startsWith('open-')), two = sec.name.includes(' '), sz = g.display(a4 ? 240 : 144), line = Math.round((sz * 1.05) / 8) * 8;
  const nameBottom = 144 + (two ? 2 : 1) * line, sb = a4 ? 936 : 576, top = nameBottom + 32, h0 = a4 ? sb - top : Math.max(48, Math.min(240, sb - nameBottom - 24));
  let s = t(P, { f: 'm', x: g.col(0), y: 96, size: 12, c: T.ink, h: `${n}.0  Section ${n} of 6` });
  s += t(P, { f: 'd', x: g.col(0), y: 144, lines: two ? 2 : 1, size: sz, line, c: T.ink, html: two ? sec.name.replace(' ', '<br>') : sec.name });
  const lx = a4 ? g.col(3) : g.col(8), lw = a4 ? g.span(3) : g.span(4), ly = a4 ? top : 96;
  const lp = a4 ? Math.min(144, Math.floor((sb - top) / list.length / 8) * 8) : 40, ls = a4 ? g.lead.size : g.body.size, ll = a4 ? g.lead.line : 24;
  list.forEach((id, i) => {
    const y = ly + i * lp, no = ctx.list.indexOf(id) + 1;
    s += hr(P, lx, y, lw, T.ink) + t(P, { f: 'm', x: lx, y: y + 12, size: 12, c: T.quiet, h: `${n}.${i + 1}` }) + t(P, { x: lx + 56, y: y + 8, w: lw - 112, size: ls, line: ll, c: T.ink, h: theme.titles[id] || id }) + t(P, { f: 'm', right: lx + lw, y: y + 12, size: 12, c: T.ink, h: String(no) });
  });
  // Restyle 1 Dec: a divider shows the section's progress scale and nothing else, bar the type divider's one big specimen (Aa, 700).
  if (n === 4) { const aa = g.display(400); s += `<div class="t" data-bleed style="left:${a4 ? g.col(0) - 8 : g.col(3)}px;top:${Math.round((a4 ? 872 : 560) - 0.82 * aa)}px;white-space:nowrap;font:700 ${aa}px/${aa}px ${theme.fonts.display};letter-spacing:-0.02em;color:${T.ink}">Aa</div>`; }
  const sy = a4 ? 984 : 600, sw = a4 ? g.span(1) : g.span(2);
  for (let k = 0; k < 6; k++) {
    const x = g.col(a4 ? k : k * 2), cur = k + 1 === n;
    s += rect(P, { x, y: sy, w: sw, h: 16, bg: k + 1 <= n ? C.ink : null, bd: T.ink });
    s += t(P, { f: 'm', x, y: sy + 24, size: 12, c: T.ink, wt: cur ? 700 : 400, h: a4 ? String(k + 1) : `${k + 1} ${(ctx.sections.find((q) => q.n === k + 1) || { name: '' }).name || ['Brand', 'Logo', 'Colour', 'Type', 'Graphic system', 'In use'][k]}` });
  }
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
    s += clause(P, { x: cx, y: cy, w: cw, no: `1.2.${i + 1}`, title: 'Supporting line', nw: 64, T });
    s += t(P, { x: cx, y: cy + 40, w: cw, size: g.lead.size, line: g.lead.line, c: T.ink, h: x.t });
    s += t(P, { f: 'm', x: cx, y: cy + 40 + (a4 ? 128 : 112), w: cw, size: 12, c: T.quiet, h: x.use });
  });
  return fwFrame(P, s);
}
