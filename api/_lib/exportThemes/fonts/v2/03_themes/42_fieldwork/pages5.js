// Fieldwork part 3 (restyle 1 Dec), second half: tints, pairs, grid, imagery, digital, summary, voice, versions, social. Helpers come from pages4.js.
import { logo, logoHtml } from '../../08_v2_book/lib/blocks.js';
import { mix, contrast, lum, verdict, ramp } from '../../08_v2_book/lib/tones.js';
import { normalise } from '../../08_v2_book/lib/brand/palette.js';
import { rect, t, hr, kit, esc, C, tn, clause, rows, fwFrame, fieldOf, fieldList, scaleX, numOf, fmtN, meter, heightAt } from './tokens.js';
import { lg, clauseBody, fieldName, photoSlot, heat, inkTint } from './pages4.js';

const fill = (tpl, o) => tpl.replace(/\{(\w+)\}/g, (_, k) => o[k]);

// ---------------------------------------------------------------- tints (3.3): one latency heatmap strip a field, painted in that field's tint steps
export function tints(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, B = theme.brand, steps = [1, 0.75, 0.5, 0.25, 0.1];
  // R5c: each field is its ramp() of ten steps (50 to 900), the same ramp the rules sheet holds; a branded book gets the ramp of its own field. The strip paints five of them
  // (the field second from the dark end where the ramp has room), darkest first, so nothing on the page is a blend.
  const STEP_NAMES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
  const sh = a4 ? 72 : 64, pitch = a4 ? 140 : 84, y0 = a4 ? 136 : 128, sx = a4 ? g.col(0) : g.col(2), sw = a4 ? g.inner : g.span(5), ch = a4 ? 40 : 42, cg = 4, cw = a4 ? 24 : sh;
  const cx0 = g.right - 10 * ch - 9 * cg, sdraw = Math.floor(sw / 8) * 8;
  let s = t(P, { f: 'm', x: g.col(0), y: 96, size: 12, c: 'quiet', h: 'Colour' });
  s += t(P, { f: 'm', x: a4 ? g.col(0) : sx, y: a4 ? 984 : 96, ...(a4 ? { w: g.inner } : {}), size: 12, c: 'quiet', h: B.copy.tintsNote });
  s += t(P, { f: 'm', x: a4 ? g.col(0) : cx0, y: a4 ? 1008 : 620, size: 12, c: 'quiet', h: B.copy.tintsKey });
  STEP_NAMES.forEach((n, k) => { s += t(P, { f: 'm', x: cx0 + k * (ch + cg), y: 96, w: ch, ta: 'center', size: 12, c: 'quiet', h: String(n) }); });
  fieldList().forEach((field, i) => {
    const y = y0 + i * pitch, sy = a4 ? y + 32 : y, R = ramp(field), lo = Math.max(0, Math.min(R.best - 3, 5)), levels = R.steps.slice(lo, lo + 5).map((x) => x.hex).reverse();
    s += t(P, { x: g.col(0), y, size: a4 ? g.body.size : 16, wt: 500, h: fieldName(theme, i) });
    s += t(P, { f: 'm', ...(a4 ? { x: g.col(1), y: y + 3 } : { x: g.col(0), y: y + 28 }), size: 12, c: 'quiet', h: field.toUpperCase() });
    const sp = heat(P, { ...B.artefact.heat.before, at: 0.2 + (i % 3) * 0.22, mode: B.artefact.heat.before.mode + (i % 3 - 1) * 0.04, x: sx, y: sy, w: sw, h: sh, cell: 8, hi: field, lo: C.paper, seed: i + 1, steps, gain: 1.7, tint: levels });
    s += sp + rect(P, { x: sx, y: sy, w: sdraw, h: sh, bd: 'hair' });
    R.steps.forEach((st, k) => { s += rect(P, { x: cx0 + k * (ch + cg), y: a4 ? y + 2 : sy, w: ch, h: cw, bg: st.hex, bd: st.base ? 'ink' : 'hair' }); });
  });
  s += t(P, { f: 'm', x: sx, y: a4 ? 948 : 620, size: 12, c: 'quiet', h: B.copy.heat.axis[0] }) + t(P, { f: 'm', right: sx + sdraw, y: a4 ? 948 : 620, size: 12, c: 'quiet', h: B.copy.heat.axis[1] });
  return fwFrame(P, s, { sz: g.body.size });
}

// ---------------------------------------------------------------- pairs (3.5): a pass and fail test sheet
function pairColours(cs) {
  const p = normalise(cs), seq = [p.ground, p.ink, p.accent, p.second, p.highlight, ...p.supports, ...p.neutrals].filter(Boolean);
  return [...new Map(seq.map((c) => [c.hex, c])).values()].slice(0, 5).map(({ name, hex }) => ({ name, hex }));
}
export function pairs(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, pc = pairColours(theme.colours), list = [];
  for (let i = 0; i < pc.length; i++) for (let j = i + 1; j < pc.length; j++) { const [fg, bg] = lum(pc[i].hex) <= lum(pc[j].hex) ? [pc[i], pc[j]] : [pc[j], pc[i]]; list.push({ fg, bg, r: contrast(fg.hex, bg.hex) }); }
  // R5g: Ink type sits on Stone, Lilac and Sage all through the book, so those pairs are measured too; the three weakest failing pairs make room (ten rows still).
  if (!theme.source) {
    const ink = pc.reduce((a, b) => (lum(a.hex) <= lum(b.hex) ? a : b));
    theme.colours.filter((c) => !pc.some((p) => p.hex === c.hex)).forEach((c) => list.push({ fg: ink, bg: c, r: contrast(ink.hex, c.hex) }));
  }
  list.sort((x, y) => y.r - x.r);
  list.length = Math.min(list.length, 10);
  const rh = a4 ? 80 : 44, y0 = 128, X = a4 ? { no: 0, sample: 0, name: 0, ratio: 0, b: [g.col(3) - 6, g.col(4) - 6, g.col(5) - 6] } : { no: g.col(0), sample: g.col(1), name: g.col(2), ratio: g.col(5), b: [g.col(6), g.col(7), g.col(8)] };
  let s = '';
  // R5g: the three level heads are two lines, the name over its minimum, centred on the 56 px badges (44 px between columns).
  const heads = a4 ? [[g.col(0), 'Pair'], [g.col(2), 'Ratio']] : [[X.no, 'Test'], [X.sample, 'Sample'], [X.name, 'Pair'], [X.ratio, 'Ratio'], [g.col(9), 'Use']];
  heads.forEach(([x, h]) => { s += t(P, { f: 'm', x, y: 104, size: 12, c: 'quiet', h }); });
  [['AA text', '4.5'], ['AA large', '3'], ['AAA', '7']].forEach(([name, min], k) => {
    s += t(P, { f: 'm', x: X.b[k] - 10, w: 76, ta: 'center', y: 88, size: 12, c: 'quiet', h: name }) + t(P, { f: 'm', x: X.b[k] - 10, w: 76, ta: 'center', y: 104, size: 12, c: 'quiet', h: min });
  });
  s += hr(P, g.col(0), y0, g.inner, 'ink');
  const badge = (x, y, ok) => rect(P, { x, y, w: 56, h: 24, bg: ok ? C.ink : null, bd: 'ink' }) + t(P, { f: 'm', x, y: y + 4, w: 56, ta: 'center', size: 12, c: ok ? C.paper : 'quiet', h: ok ? 'PASS' : 'FAIL' });
  list.forEach(({ fg, bg, r }, i) => {
    const y = y0 + 1 + i * rh, my = y + (rh - 28) / 2;
    s += hr(P, g.col(0), y + rh - 1, g.inner, 'hair');
    const sw = a4 ? 72 : 72;
    s += rect(P, { x: a4 ? g.col(0) : X.sample, y: my, w: sw, h: 28, bg: bg.hex, bd: 'ink' }) + t(P, { x: a4 ? g.col(0) : X.sample, y: my + 2, w: sw, ta: 'center', size: 16, line: 24, wt: 500, c: fg.hex, h: 'Aa' });
    if (!a4) s += t(P, { f: 'm', x: X.no, y: y + rh / 2 - 8, size: 12, c: 'quiet', h: `${ctx.secNo}.${i + 1}` });
    s += t(P, { x: a4 ? g.col(0) + 88 : X.name, y: y + rh / 2 - 12, size: a4 ? g.body.size : 16, wt: 500, h: `${fg.name} on ${bg.name}` });
    s += t(P, { f: 'm', x: a4 ? g.col(2) : X.ratio, y: y + rh / 2 - 8, size: 12, h: r.toFixed(2) + ':1' });
    [4.5, 3, 7].forEach((min, k) => { s += badge(X.b[k], y + (rh - 24) / 2, r >= min); });
    if (!a4) s += t(P, { f: 'm', x: g.col(9), y: y + rh / 2 - 8, size: 12, c: 'quiet', h: verdict(r) });
  });
  s += t(P, { f: 'm', x: g.col(0), y: y0 + list.length * rh + 16, w: g.inner, size: 12, c: 'quiet', h: theme.brand.copy.pairsNote });
  return fwFrame(P, s, { sz: g.body.size });
}

// ---------------------------------------------------------------- grid (5.2): the 90-day status grid (Sydney, then Singapore), and the page grid beside it
export function grid(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, B = theme.brand, Cl = B.artefact.ceiling, inc = C.clay, Ti = tn(inc);   // R5f: the grid sits on Paper; an incident is Clay (the incident report's field) with a 2 px Ink outline
  const u = a4 ? 40 : 36, pw = Cl.cols * u, ph = Cl.rows * u, fx = g.col(0), fy = 96, fw = a4 ? g.inner : g.span(7), px = fx + 24, y1 = fy + 44, y2 = y1 + ph + 36, fh = a4 ? y2 + ph + 44 - fy : 552;
  let s = rect(P, { x: fx, y: fy, w: fw, h: fh, bg: C.paper, bd: 'hair' });
  // One region: 90 day cells read row by row. A day is Paper with a Stone line; an incident is Clay with an Ink outline and its label; a deploy is an Ink tick; a maintenance window is a crossed cell.
  const region = (y, R) => {
    let svg = `<svg width="${pw}" height="${ph}" viewBox="0 0 ${pw} ${ph}">`;
    for (let d = 0; d < Cl.cols * Cl.rows; d++) {
      const cx = (d % Cl.cols) * u, cy = Math.floor(d / Cl.cols) * u, hit = R.incidents.find((q) => q[0] === d);
      svg += hit ? `<rect x="${cx + 2}" y="${cy + 2}" width="${u - 4}" height="${u - 4}" fill="${inc}" stroke="${C.ink}" stroke-width="2"/>` : `<rect x="${cx + .5}" y="${cy + .5}" width="${u - 1}" height="${u - 1}" fill="${C.paper}" stroke="${C.stone}"/>`;
      if (R.deploys.includes(d)) svg += `<rect x="${cx + u / 2 - 2}" y="${cy + 8}" width="4" height="${u - 16}" fill="${C.ink}"/>`;
      if (R.maint.includes(d)) svg += `<line x1="${cx + 8}" y1="${cy + 8}" x2="${cx + u - 8}" y2="${cy + u - 8}" stroke="${C.ink}"/><line x1="${cx + u - 8}" y1="${cy + 8}" x2="${cx + 8}" y2="${cy + u - 8}" stroke="${C.ink}"/>`;
    }
    s += rect(P, { x: px, y, w: pw, h: ph, html: svg + '</svg>' });
    R.incidents.forEach(([d, lab]) => { s += t(P, { f: 'm', x: px + (d % Cl.cols) * u + 6, y: y + Math.floor(d / Cl.cols) * u + 4, size: 12, c: Ti.ink, h: lab }); });
  };
  // each grid has its own caption (region, last 90 days); the incident list is set with 24 px between items so it never runs together
  const gap = (items) => items.map((x) => `<span style="display:inline-block;margin-left:24px">${x}</span>`).join('');
  s += t(P, { f: 'm', x: px, y: y1 - 28, size: 12, c: 'ink', h: `${B.artefact.room}, last 90 days` }) + t(P, { f: 'm', right: px + pw, y: y1 - 28, size: 12, c: 'ink', html: gap(Cl.incidents.map(([, lab, dur]) => `${lab} ${dur}`)) });
  region(y1, Cl);
  s += t(P, { f: 'm', x: px, y: y2 - 28, size: 12, c: 'ink', h: `${Cl.second.name}, last 90 days` }) + t(P, { f: 'm', right: px + pw, y: y2 - 28, size: 12, c: 'quiet', h: 'No incidents' });
  region(y2, Cl.second);
  s += t(P, { f: 'm', x: px, y: y2 + ph + 12, size: 12, c: 'quiet', h: 'One cell is one day.' });
  const lx = a4 ? g.col(0) : g.col(7), ly = a4 ? fy + fh + 32 : 96, lw = a4 ? g.span(3) : g.span(5), n = Cl.cols * Cl.rows;
  // Day and Incident lead the key, as the grid reads; Uptime is November's figure and counts failed deliveries only (C21)
  const legend = [['Day', 'One cell'], ['Incident', `${Cl.incidents.length} in ${n} days`], ['Deploy', `${Cl.deploys.length} marked`], ['Maintenance', `${Cl.maint.length} window${Cl.maint.length > 1 ? 's' : ''}`], ['Uptime, November', B.artefact.slip[1][1]]], lp = a4 ? 32 : 36;
  s += clause(P, { x: lx, y: ly, w: lw, no: `${ctx.secNo}.1`, title: 'Status' });
  legend.forEach(([k, v], i) => {
    const y = ly + 40 + i * lp;
    if (i === 0) s += rect(P, { x: lx, y: y + 6, w: 20, h: 20, bg: C.paper, html: `<svg width="20" height="20" viewBox="0 0 20 20"><rect x=".5" y=".5" width="19" height="19" fill="${C.paper}" stroke="${C.stone}"/></svg>` });
    else if (i === 1) s += rect(P, { x: lx, y: y + 6, w: 20, h: 20, bg: inc, html: `<svg width="20" height="20" viewBox="0 0 20 20"><rect x="1" y="1" width="18" height="18" fill="${inc}" stroke="${C.ink}" stroke-width="2"/></svg>` });
    else if (i === 2) s += rect(P, { x: lx, y: y + 6, w: 20, h: 20, bg: C.paper, bd: 'hair' }) + rect(P, { x: lx + 8, y: y + 10, w: 4, h: 12, bg: C.ink });
    else if (i === 3) s += rect(P, { x: lx, y: y + 6, w: 20, h: 20, bg: C.paper, bd: 'hair', html: `<svg width="20" height="20" viewBox="0 0 20 20"><line x1="4" y1="4" x2="16" y2="16" stroke="${C.ink}"/><line x1="16" y1="4" x2="4" y2="16" stroke="${C.ink}"/></svg>` });
    s += hr(P, lx, y + lp - 1, lw, 'hair') + t(P, { x: lx + 32, y: y + 8, size: 12, c: 'quiet', h: k }) + t(P, { f: 'm', right: lx + lw, y: y + 8, size: 12, h: v });
  });
  s += t(P, { x: lx, y: ly + 40 + legend.length * lp + 8, w: lw, size: 12, line: 16, c: 'quiet', h: theme.rules.say.uptime });
  const gx = a4 ? g.col(3) : g.col(7), gy = a4 ? ly : 376, gw = a4 ? g.span(3) : g.span(5);
  s += clause(P, { x: gx, y: gy, w: gw, no: `${ctx.secNo}.2`, title: 'Page grid' });
  s += rows(P, { x: gx, y: gy + 32, w: gw, rh: a4 ? 28 : 32, rows: [['Page', `${g.w} x ${g.h}`], ['Margin', `${g.margin} px`], ['Columns', `${g.cols} x ${g.colW} px`], ['Gutter', `${g.gutter} px`], ['Baseline', `${g.baseline} px`], ['Head hairline', `y ${g.headY}`], ['Foot hairline', `y ${g.footY}`]] });
  return fwFrame(P, s, { sz: g.lead.size });
}

// ---------------------------------------------------------------- imagery (5.3): a photo slot, and delivery time as a latency heatmap, before and after the fix
export function imagery(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, B = theme.brand, A = B.artefact, cap = B.copy.photo, H = B.copy.heat;
  // R5g: a reading wears one job colour: Clay while the incident is open, Sage (the status field) once it is fixed. Butter is the changelog and stays off the strips.
  const fieldBefore = fieldOf(2), fieldAfter = fieldOf(6);
  const px = g.col(0), py = 96, pw = a4 ? g.inner : g.span(7), ph = a4 ? 600 : 520;
  let s = photoSlot(P, { x: px, y: py, w: pw, h: ph, id: 'imagery-desk', field: fieldOf(5), label: 'Photo: imagery-desk', desk: { shape: A.heat.after, hi: fieldAfter } });
  s += t(P, { f: 'm', x: px, y: py + ph + 8, w: pw, size: 12, c: 'quiet', h: cap[0] });
  const mw = a4 ? g.span(3) : g.span(5), mh = 216, my = a4 ? py + ph + 48 : py;
  [[H.before, A.heat.before, A.slip[0][1], 3, fieldBefore], [H.after, A.heat.after, A.slip[3][1], 4, fieldAfter]].forEach(([lab, shape, reading, seed, field], i) => {
    const x = a4 ? g.col(i * 3) : g.col(7), y = a4 ? my : my + i * (mh + 16), T = tn(C.ink);
    s += rect(P, { x, y, w: mw, h: mh, bg: C.ink });
    s += t(P, { f: 'm', x: x + 24, y: y + 16, size: 12, c: C.paper, h: `${H.yTitle}, ${lab.toLowerCase()}` }) + t(P, { f: 'm', right: x + mw - 24, y: y + 16, size: 12, c: T.quiet, h: reading });
    const cell = 8, aw = Math.floor((mw - 48 - 48) / cell) * cell, ax = x + 24 + 48, ay = y + 48, hh = 128, rn = hh / cell;
    s += heat(P, { ...shape, x: ax, y: ay, w: aw, h: hh, cell, hi: field, lo: C.ink, seed, tint: inkTint(field) });
    H.bands.forEach(([lb, ms]) => { const f = Math.log10(ms / H.bands[H.bands.length - 1][1]) / Math.log10(H.bands[0][1] / H.bands[H.bands.length - 1][1]); s += t(P, { f: 'm', right: ax - 8, y: ay + Math.round((1 - f) * (rn - 1)) * cell - 4, size: 12, c: T.quiet, h: lb }); });
    s += t(P, { f: 'm', x: ax, y: ay + hh + 8, size: 12, c: T.quiet, h: H.axis[0] }) + t(P, { f: 'm', right: ax + aw, y: ay + hh + 8, size: 12, c: T.quiet, h: H.axis[1] });
  });
  s += t(P, { f: 'm', x: a4 ? g.col(0) : g.col(7), y: a4 ? my + mh + 8 : my + 2 * (mh + 16) + 0, w: a4 ? g.inner : g.span(5), size: 12, c: 'quiet', h: cap[1] });
  return fwFrame(P, s, { sz: g.lead.size });
}

// ---------------------------------------------------------------- digital (6.1): the public status page on screen, its chart the delivery-time curve by percentile
export function digital(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, B = theme.brand, R = B.artefact.pctile, D = B.copy.digital, field = fieldOf(6), T = tn(field);
  const x = g.col(0), y = 96, w = a4 ? g.inner : g.span(8), h = a4 ? 600 : 552, lw = w - 344, sc = x + 32;
  let s = rect(P, { x, y, w, h, bg: C.paper, bd: 'ink' });
  s += lg(P, 'lockup', { x: x + 24, y: y + 14, h: 28, fg: C.ink, id: 'dg' });
  D.nav.forEach((n, i) => { s += t(P, { x: x + w - 140 - (D.nav.length - 1 - i) * 84, base: y + 32, size: 12, c: 'ink', h: n }); });
  s += hr(P, x, y + 56, w, 'ink');
  s += t(P, { f: 'd', x: sc, y: y + 80, w: lw, size: g.display(48), line: g.display(48), h: B.artefact.room });
  s += t(P, { x: sc, y: y + 152, w: lw, size: g.body.size, line: 24, html: `${esc(B.artefact.site)}.<br>${esc(D.lead)}` });
  // the percentile curve: 0 to 2 s up, six percentiles across
  const ax = sc + 40, aw = lw - 64, top = y + 224, ph = a4 ? 240 : 192, k = ph / 2, step = aw / (R.bands.length - 1), px = (i) => ax + i * step, py = (v) => top + ph - v * k;
  // R5g: the axis is in milliseconds, like every reading in the book: 0, 500, 1,000, 1,500, 2,000 (the data stays in seconds).
  [0, 0.5, 1, 1.5, 2].forEach((v) => { s += (v === R.target ? '' : hr(P, ax, py(v), aw + 1, v === 0 ? 'ink' : 'hair')) + t(P, { f: 'm', right: ax - 8, base: py(v) + 4, size: 12, c: 'ink', h: fmtN(v * 1000) }); });
  const pts = (arr) => arr.map((v, i) => `${(i * step).toFixed(1)},${(ph - v * k).toFixed(1)}`).join(' ');
  const svg = `<svg width="${aw + 8}" height="${ph + 8}" viewBox="-4 -4 ${aw + 8} ${ph + 8}"><polygon points="0,${ph} ${pts(R.after)} ${aw},${ph}" fill="${field}"/><line x1="0" y1="${ph - R.target * k}" x2="${aw}" y2="${ph - R.target * k}" stroke="${C.ink}" stroke-dasharray="4 4"/><polyline points="${pts(R.before)}" fill="none" stroke="${C.ink}" stroke-width="2"/><polyline points="${pts(R.after)}" fill="none" stroke="${C.ink}" stroke-width="2"/>${R.before.map((v, i) => `<rect x="${i * step - 3}" y="${ph - v * k - 3}" width="6" height="6" fill="${C.ink}"/>`).join('')}</svg>`;
  s += rect(P, { x: ax - 4, y: top - 4, w: aw + 8, h: ph + 8, html: svg });
  R.bands.forEach((b, i) => { s += t(P, { f: 'm', x: px(i) - 24, w: 48, ta: 'center', y: top + ph + 10, size: 12, c: 'quiet', h: String(b) }); });
  const px2 = x + w - 32 - 256, py2 = y + 80, ph2 = top + ph - (y + 80), i99 = R.bands.indexOf('p99');
  s += rect(P, { x: px2, y: py2, w: 256, h: ph2, bg: field });
  [[D.before, R.before[i99], 24], [D.after, R.after[i99], 144]].forEach(([lab, v, dy]) => { s += t(P, { f: 'm', x: px2 + 24, y: py2 + dy, size: 12, c: T.ink, h: lab }) + t(P, { f: 'd', x: px2 + 24, y: py2 + dy + 24, size: g.display(48), line: g.display(48), c: T.ink, h: `${fmtN(Math.round(v * 1000))} ms` }); });
  s += t(P, { f: 'm', x: px2 + 24, y: py2 + ph2 - 40, size: 12, c: T.ink, h: `${D.target} ${fmtN(Math.round(R.target * 1000))} ms` });
  const by = y + h - 80;
  s += rect(P, { x: sc, y: by, w: 224, h: 40, bg: C.ink }) + t(P, { x: sc, base: by + 25, w: 224, ta: 'center', size: g.body.size, wt: 500, c: C.paper, h: D.cta });
  [[x + w - 44, y + 18], [x + 6, y + 88], [x + 6, y + 236], [px2 - 10, py2 - 10], [x + 6, by + 10]].forEach(([cx, cy], i) => { s += rect(P, { x: cx, y: cy, w: 20, h: 20, bg: C.ink }) + t(P, { f: 'm', x: cx, y: cy + 2, w: 20, ta: 'center', size: 12, c: C.paper, h: String(i + 1) }); });
  B.copy.digitalItems.forEach(([title, body], i) => {
    s += clauseBody(P, { x: a4 ? g.col((i % 2) * 3) : g.col(8), y: a4 ? 736 + Math.floor(i / 2) * 120 : 96 + i * 108, w: a4 ? g.span(3) : g.span(4), no: `${ctx.secNo}.${i + 1}`, title, body: fill(body, { field: fieldName(theme, 5) }) });
  });
  return fwFrame(P, s, { sz: g.body.size });
}

// ---------------------------------------------------------------- summary (7.1): the results table and a certificate of findings with its sign-off block
export function summary(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, B = theme.brand, A = B.artefact, ink = P.T.ink;
  const tx = g.col(0), tw = a4 ? g.inner : g.span(8), ty = 96, vx = g.col(a4 ? 2 : 3), ix = tx + 40;
  const rowsData = [
    ['Mark', theme.source ? '9 x 9 grid' : '5 bars, 9 x 9 grid', '2.1', 'mark'], ['Clear space', theme.source ? 'x, one ninth of the mark' : 'x, one bar wide', '2.3', null], ['Meter', 'Bars 8 px, each 0.8 of the last', '3.1', null],
    ...theme.colours.map((c) => [c.name, c.hex.toUpperCase(), '4.1', c.hex]),
    ['Host Grotesk', '400, 500, 700', '5.1', 'face'], ['Martian Mono', '400', '5.1', 'mono'], ['Type scale', theme.uiType.filter((u, i, a) => a.findIndex((v) => v.size === u.size) === i).map((u) => u.size).join(', ') + ' px', '5.2', null],
  ];
  const rh = Math.min(40, Math.floor(((a4 ? 560 : g.liveBottom - ty) - 24) / rowsData.length));
  let s = '';
  ['Item', 'Value', 'Clause'].forEach((h, i) => { s += t(P, { f: 'm', ...(i === 2 ? { right: tx + tw } : { x: i ? vx : tx }), y: ty, size: 12, c: 'quiet', h }); });
  s += hr(P, tx, ty + 24, tw, 'ink');
  rowsData.forEach(([item, val, cl, chip], i) => {
    const y = ty + 24 + i * rh, mid = y + rh / 2;
    s += hr(P, tx, y + rh - 1, tw, 'hair');
    if (chip === 'mark') s += lg(P, 'symbol', { x: tx, y: mid - 12, h: 24, fg: C.ink, id: 'sm' });
    else if (chip === 'face' || chip === 'mono') s += rect(P, { x: tx, y: mid - 12, w: 24, h: 24, bd: 'ink' }) + t(P, { f: chip === 'mono' ? 'm' : 'b', x: tx, y: mid - 8, w: 24, ta: 'center', size: 12, c: 'ink', h: 'Aa' });
    else if (chip) s += rect(P, { x: tx, y: mid - 12, w: 24, h: 24, bg: chip, bd: chip === C.paper ? 'ink' : null });
    s += t(P, { x: ix, base: mid + 4, size: g.body.size, h: item }) + t(P, { f: 'm', x: vx, base: mid + 4, size: 12, c: ink, h: val }) + t(P, { f: 'm', right: tx + tw, base: mid + 4, size: 12, c: 'quiet', h: cl });
  });
  // the certificate
  const cx = a4 ? g.col(0) : g.col(8), cy = a4 ? ty + 24 + rowsData.length * rh + 32 : 96, cw = a4 ? g.inner : g.span(4), ch = a4 ? 1048 - cy : 552, field = fieldOf(6), Tf = tn(field);
  s += rect(P, { x: cx, y: cy, w: cw, h: ch, bg: C.paper, bd: 'ink' }) + rect(P, { x: cx + 1, y: cy + 1, w: cw - 2, h: 72, bg: field });
  s += lg(P, 'lockup', { x: cx + 24, y: cy + 22, h: 28, fg: C.ink, id: 'ce' }) + t(P, { f: 'm', right: cx + cw - 24, y: cy + 28, size: 12, c: Tf.ink, h: A.covers[2][1] });
  const lx = cx + 24, lw = a4 ? Math.floor((cw - 72) / 2) : cw - 48, rx = a4 ? cx + 48 + lw : lx, ry = a4 ? cy + 96 : cy + 344;
  s += t(P, { f: 'm', x: lx, y: cy + 96, size: 12, c: 'quiet', h: B.copy.certificate.kind });
  s += t(P, { x: lx, y: cy + 120, w: lw, size: g.lead.size, line: 32, wt: 500, h: B.copy.certificate.title });
  s += rows(P, { x: lx, y: cy + 200, w: lw, rows: A.certRows });
  B.rules.forEach((r, i) => { s += t(P, { f: 'm', x: rx, y: ry + i * 20, size: 12, c: 'quiet', h: `${ctx.secNo}.${i + 1}` }) + t(P, { x: rx + 48, y: ry + i * 20, size: 12, h: r }); });
  const sy = a4 ? cy + 200 : cy + 424, sw = a4 ? lw : lw;
  s += t(P, { f: 'm', x: rx, y: sy, size: 12, c: 'quiet', h: 'Signed' });
  s += hr(P, rx, sy + (a4 ? 80 : 48), sw - 88, 'ink') + t(P, { x: rx, y: sy + (a4 ? 88 : 56), size: 16, wt: 500, h: B.contactName }) + t(P, { x: rx, y: sy + (a4 ? 112 : 80), size: 12, c: 'quiet', h: B.contactRole }) + t(P, { f: 'm', x: rx, y: sy + (a4 ? 136 : 100), size: 12, h: A.certDate });
  s += rect(P, { x: rx + sw - 72, y: sy, w: 72, h: 72, bd: 'ink' }) + lg(P, 'symbol', { x: rx + sw - 72 + 16, y: sy + 16, h: 40, fg: C.ink, id: 'cs' });
  return fwFrame(P, s, { sz: g.lead.size });
}

// ---------------------------------------------------------------- device (5.1): three ruled columns that derive the pattern from the product.
// One event (a failed delivery, one bar), its retry schedule (what share is still waiting at each try, 0.8 of the last), then the pattern (those shares as bars). Spacing rules run along the foot.
export function pattern(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, K = theme.brand.copy.pattern, T = tn(C.stone), S = K.sched, pad = 24;
  const step = a4 ? 2 : 4, cw = g.span(step), dy = a4 ? 256 : 224, dh = a4 ? 632 : 296, H0 = a4 ? 416 : 160, fy = a4 ? 920 : 552, fb = dy + dh - pad;
  const X = [0, 1, 2].map((i) => g.col(i * step)), mono = (o) => t(P, { f: 'm', size: 12, ...o });
  let s = '';
  K.cols.forEach(([no, title, body], i) => { s += clauseBody(P, { x: X[i], y: 96, w: cw, no, title, body }); });
  // 5.1.1 One event: a request log on a Stone field, and the one bar it becomes.
  s += rect(P, { x: X[0], y: dy, w: cw, h: dh, bg: C.stone });
  K.log.forEach((l, k) => { s += mono({ x: X[0] + pad, y: dy + pad + k * 16, c: T.ink, h: l }); });
  s += rect(P, { x: X[0] + pad, y: fb - H0, w: 8, h: H0, bg: C.ink });
  K.oneBar.forEach((l, k) => { s += mono({ x: X[0] + pad + 24, y: fb - H0 + k * 16, c: k ? T.quiet : T.ink, h: l }); });
  // 5.1.2 Its retry schedule: ruled table of tries, then the one value that sets the pattern.
  const rp = a4 ? 56 : 24, x2 = X[1], ty = dy + (a4 ? pad : 16);
  s += rect(P, { x: x2, y: dy, w: cw, h: dh, bd: 'hair' });
  S.head.forEach((h, i) => { s += mono({ ...(i === 2 ? { right: x2 + cw - pad } : { x: x2 + pad + (i ? 40 : 0) }), y: ty, c: P.T.quiet, h }); });
  s += hr(P, x2 + pad, ty + 24, cw - 2 * pad, 'ink');
  S.rows.forEach(([no, at], i) => {
    const y = ty + 24 + i * rp;
    s += hr(P, x2 + pad, y + rp, cw - 2 * pad, 'hair');
    s += mono({ x: x2 + pad, base: y + rp / 2 + 3 + (a4 ? 0 : 1), h: no }) + mono({ x: x2 + pad + 40, base: y + rp / 2 + 3 + (a4 ? 0 : 1), h: at });
    s += mono({ right: x2 + cw - pad, base: y + rp / 2 + 3 + (a4 ? 0 : 1), h: `${Math.round(100 * Math.pow(S.k, i))}%` });
  });
  const capLines = Math.ceil((K.figNote.length * 8.6) / (cw - 2 * pad)), capY = dy + dh - pad - 16 * capLines, fs = a4 ? 96 : 48;
  s += t(P, { f: 'd', x: x2 + pad, y: capY - 16 - fs, size: fs, line: fs, h: K.fig });
  s += t(P, { f: 'm', x: x2 + pad, y: capY, w: cw - 2 * pad, size: 12, line: 16, c: P.T.quiet, h: K.figNote });
  // 5.1.3 The pattern: the shares as bars, 8 px wide and 8 px apart, each 0.8 of the last.
  const x3 = X[2];
  s += rect(P, { x: x3, y: dy, w: cw, h: dh, bg: C.stone });
  K.patHead.forEach((h, k) => { s += mono({ x: x3 + pad, y: dy + pad + k * 16, c: k ? T.quiet : T.ink, h }); });
  s += hr(P, x3 + pad, fb, cw - 2 * pad, T.ink) + hr(P, X[0] + pad, fb, cw - 2 * pad, T.ink);
  // the six tries (one bar each) in Ink with their shares; bar 7 on, the pattern running to the floor, in Ink at 40%
  const mw = cw - 2 * pad, bars = [];
  for (let i = 0, px = 0; px + 8 <= mw + 0.01; i++, px += 16) bars.push(`<rect x="${px}" y="${H0 - Math.max(8, heightAt(H0, i))}" width="8" height="${Math.max(8, heightAt(H0, i))}" fill="${C.ink}"${i >= S.rows.length ? ' fill-opacity=".4"' : ''}/>`);
  const mdrawn = bars.length * 16 - 8;
  s += rect(P, { x: x3 + pad, y: fb - H0, w: mdrawn, h: H0, html: `<svg width="${mdrawn}" height="${H0}" viewBox="0 0 ${mdrawn} ${H0}">${bars.join('')}</svg>` });
  S.rows.forEach((r, i) => { s += mono({ x: x3 + pad + i * 16 - 2, base: fb - heightAt(H0, i) - 8, c: T.ink, h: `${Math.round(100 * Math.pow(S.k, i))}%` }); });
  if (!a4) s += mono({ right: x3 + cw - pad, y: fb - 64, w: 168, c: T.ink, h: K.floor });
  // spacing rules along the foot
  K.foot.forEach(([no, title, body], i) => { s += clauseBody(P, { x: X[i], y: fy, w: cw, no, title, body }); });
  return fwFrame(P, s);
}

// ---------------------------------------------------------------- voice (1.3): the four principles, and the sign-off block they end in
export function voice(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, B = theme.brand, V = B.voice, so = B.copy.signoff, field = C.clay, T = tn(field);
  const pitch = a4 ? 124 : 130, y0 = 128;
  let s = t(P, { f: 'm', x: g.col(0), y: 96, size: 12, c: 'quiet', h: 'Clause' }) + t(P, { f: 'm', x: g.col(1), y: 96, size: 12, c: 'quiet', h: 'Principle' }) + t(P, { f: 'm', x: a4 ? g.col(3) : g.col(4), y: 96, size: 12, c: 'quiet', h: 'Example' });
  // R5e: a reading inside a sentence is Strong (Host Grotesk 700), never mono (say.inline). The sign-off card is Clay: Clay is the incident job.
  const measured = (txt) => txt.replace(/(\d[\d,]*(?:\.\d+)? ?(?:ms|%))(?!\w)/, '<span style="font-weight:700">$1</span>');
  V.forEach((v, i) => {
    const y = y0 + i * pitch;
    s += hr(P, g.col(0), y, a4 ? g.inner : g.span(8), 'ink') + t(P, { f: 'm', x: g.col(0), y: y + 12, size: 12, c: 'quiet', h: `${ctx.secNo}.${i + 1}` });
    s += t(P, { x: g.col(1), y: y + 12, w: a4 ? g.span(2) : g.span(3), size: g.lead.size, line: g.lead.line, wt: 500, h: v.t });
    s += t(P, { x: a4 ? g.col(3) : g.col(4), y: y + 12, w: a4 ? g.span(3) : g.span(4), size: g.body.size, line: 24, html: measured(v.ex) });
  });
  const fx = a4 ? g.col(0) : g.col(8), fy = a4 ? y0 + 4 * pitch + 32 : 96, fw = a4 ? g.inner : g.span(4), fh = a4 ? 1048 - fy : 552, lw = a4 ? Math.floor((fw - 72) / 2) : fw - 48;
  s += rect(P, { x: fx, y: fy, w: fw, h: fh, bg: field });
  s += t(P, { f: 'm', x: fx + 24, y: fy + 16, size: 12, c: T.ink, h: B.copy.signoffLabel });
  s += t(P, { x: fx + 24, y: fy + 48, w: lw, size: g.lead.size, line: 32, c: T.ink, h: so.lead });
  const rx = a4 ? fx + 48 + lw : fx + 24, ry = a4 ? fy + 48 : fy + 256;
  s += hr(P, rx, ry, lw, T.ink) + t(P, { x: rx, y: ry + 16, size: 16, wt: 500, c: T.ink, h: B.contactName }) + t(P, { x: rx, y: ry + 44, size: 12, c: T.ink, h: B.contactRole });
  s += t(P, { f: 'm', x: rx, y: ry + 80, size: 12, c: T.ink, h: B.phone }) + t(P, { f: 'm', x: rx, y: ry + 100, size: 12, c: T.ink, h: B.email });
  s += lg(P, 'symbol', { x: fx + 24, y: fy + fh - 64, h: 40, fg: C.ink, id: 'vs' }) + t(P, { x: fx + 80, base: fy + fh - 44, size: 16, wt: 500, c: T.ink, h: so.close });
  return fwFrame(P, s, { sz: g.lead.size });
}

// ---------------------------------------------------------------- versions (2.2): three report headers, one a ground, each carrying the lockup, the wordmark and the symbol where a report puts them
export function versions(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, B = theme.brand, A = B.artefact, vg = theme.versionGrounds;
  const docs = [0, 5, 2], grounds = [[theme.source ? "Paper" : "Clay", theme.source ? vg.light : { bg: C.clay, fg: C.ink }], ["Butter", theme.source ? { bg: C.butter, fg: C.ink } : vg.brand], ["Sage", { bg: C.sage, fg: C.ink }]], cw = g.span(a4 ? 2 : 4), y = 96, h = g.liveBottom - y, pad = a4 ? 20 : 24, lh = a4 ? 28 : 32;
  let s = '';
  grounds.forEach(([name, gr], c) => {
    const x = g.col(c * (a4 ? 2 : 4)), Tg = tn(gr.bg), inW = cw - 2 * pad;
    s += rect(P, { x, y, w: cw, h, bg: gr.bg, bd: gr.bg.toUpperCase() === C.paper ? 'hair' : null });
    s += lg(P, 'lockup', { x: x + pad, y: y + pad, h: lh, fg: gr.fg, id: `vh${c}` }) + t(P, { f: 'm', x: x + pad, y: y + pad + lh + 12, size: 12, c: Tg.quiet, h: a4 ? 'Lockup, header' : `Lockup, Ink on ${name}, header` });
    s += hr(P, x + pad, y + (a4 ? 104 : 96), inW, Tg.ink) + t(P, { f: 'm', x: x + pad, y: y + (a4 ? 116 : 108), size: 12, c: Tg.quiet, h: A.covers[docs[c]][0] });
    s += t(P, { f: 'd', x: x + pad, y: y + (a4 ? 148 : 136), w: inW, size: g.display(48), line: a4 ? 40 : 56, c: Tg.ink, h: A.covers[docs[c]][1] });
    s += t(P, { x: x + pad, y: y + (a4 ? 196 : 192), w: inW, size: g.body.size, line: 24, c: Tg.ink, h: A.covers[docs[c]][2] });
    // R5f: the incident report keeps 18 November; the changelog and the SLA certificate are issued 1 December (C16). Each card has its own author line, and the Mark row is on the first card only.
    const issued = c === 0 || theme.source ? A.date : (A.certDate || A.date), by = theme.source ? B.contactName : ['Mei Lin Toh', 'Release team', 'Reliability'][c];
    const vr = [['Issued', issued], ['Prepared by', by]];
    if (a4) vr.push(['Ground', name]);
    if (c === 0) vr.push(['Mark', 'Ink']);
    s += rows(P, { x: x + pad, y: y + (a4 ? 380 : 256), w: inW, T: Tg, rh: a4 ? 40 : 32, rows: vr });
    s += lg(P, 'wordmark', { x: x + pad, y: y + h - (a4 ? 196 : 176), h: lh, fg: gr.fg, id: `vw${c}` }) + t(P, { f: 'm', x: x + pad, y: y + h - (a4 ? 196 : 176) + lh + 12, size: 12, c: Tg.quiet, h: 'Wordmark, sign-off' });
    s += hr(P, x + pad, y + h - 104, inW, Tg.ink) + lg(P, 'symbol', { x: x + pad, y: y + h - 80, h: 40, fg: gr.fg, id: `vy${c}` }) + t(P, { f: 'm', right: x + cw - pad, y: y + h - 64, size: 12, c: Tg.quiet, h: 'Symbol, folio' });
  });
  return fwFrame(P, s, { sz: g.body.size });
}

// ---------------------------------------------------------------- social (6.3): one photo post at 4:5, its rules beside it
export function social(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, B = theme.brand, y = 96;
  // Two posts when the brand has a before reading: the incident post (the Mark field, Clay) and the fixed one (the Documents field, Sage). One post otherwise.
  const both = !!B.copy.postBefore, gap = a4 ? 24 : 32, pw = a4 ? (both ? Math.floor((g.inner - gap) / 2) : g.span(4)) : 400, ph = Math.round(pw * 1.25), photoH = Math.round(pw * (a4 ? (both ? 0.43 : 0.6) : 0.46));
  const [rdLabel, rdText] = B.artefact.slip[3], bfText = B.artefact.slip[0][1];
  const post = ({ x, field, label, text, caption, note, shape, id }) => {
    const T = tn(field), pitch = (pw - 48 - 44) / 2000, base = y + ph - 48, x0 = x + 24, at = (n) => x0 + n * pitch, v = numOf(text), unit = text.replace(/^[\d.,\s]+/, '');
    let s = rect(P, { x, y, w: pw, h: ph, bg: C.paper, bd: 'ink' }) + rect(P, { x, y, w: pw, h: 56, bg: field });
    s += t(P, { f: 'm', x: x + 24, y: y + 8, size: 12, c: T.ink, h: B.artefact.room }) + t(P, { f: 'm', x: x + 24, y: y + 28, size: 12, c: T.quiet, h: label }) + lg(P, 'symbol', { x: x + pw - 24 - 24, y: y + 16, h: 24, fg: C.ink, id: `sp${id}` }); // R5g: the mark (Ink, 24 px, over the 18 px floor) stands for the name
    s += photoSlot(P, { x, y: y + 56, w: pw, h: photoH, id, field, label: `Photo: ${id}`, desk: { shape, hi: field, crop: a4 && !both ? { cx: 440, cy: 215, vw: 400 } : { cx: 400, cy: 200, vw: 520 } } });
    const ny = y + 56 + photoH + (a4 ? 16 : 12);
    s += t(P, { f: 'd', x: x + 24, y: ny, size: g.display(96), line: a4 ? 64 : 96, html: `${fmtN(v)}<span style="font:400 12px ${theme.fonts.mono};letter-spacing:0"> ${unit}</span>` });
    s += t(P, { x: x + 24, y: ny + (a4 ? 72 : 104), w: pw - 48, size: g.body.size, line: 24, h: caption });
    s += scaleX(P, { x: x0, y: base, from: 0, to: 2000, pitch, T: P.T, step: 100, mid: 500, major: 500, fmt: fmtN });
    s += rect(P, { x: at(v) - 4, y: base - 36, w: 8, h: 36, bg: C.ink }) + t(P, { f: 'm', x: at(v) - 4, base: base - 36 - 12, size: 12, c: 'ink', h: fmtN(v) });
    return s + t(P, { f: 'm', x, y: y + ph + 8, size: 12, c: 'quiet', h: note });
  };
  const ax = a4 ? (both ? g.col(0) + pw + gap : g.col(0)) : g.right - pw;
  let s = post({ x: ax, field: fieldOf(6), label: rdLabel, text: rdText, caption: B.copy.post, note: B.copy.postNote, shape: B.artefact.heat.after, id: 'social-talk' });
  if (both) s += post({ x: a4 ? g.col(0) : ax - gap - pw, field: fieldOf(2), label: B.copy.heat.before, text: bfText, caption: B.copy.postBefore, note: B.copy.postNoteBefore, shape: B.artefact.heat.before, id: 'social-talk-before' });
  const colours = { field: fieldName(theme, 5), open: fieldName(theme, 1) };
  B.copy.postRules.forEach(([title, body], i) => {
    const t2 = fill(body, colours);
    if (!a4) {
      const yy = y + i * 188, rw = both ? ax - gap * 2 - pw - g.col(0) : g.span(7);
      s += clause(P, { x: g.col(0), y: yy, w: rw, no: `${ctx.secNo}.${i + 1}`, title }) + t(P, { x: g.col(0), y: yy + 40, w: both ? rw : g.span(5), size: g.lead.size, line: 32, h: t2 });
    } else {
      const yy = y + ph + 48 + i * (both ? 96 : 104);
      s += clause(P, { x: g.col(0), y: yy, w: g.inner, no: `${ctx.secNo}.${i + 1}`, title }) + t(P, { x: g.col(0), y: yy + 40, w: g.inner, size: g.lead.size, line: 32, h: t2 });
    }
  });
  if (a4) s += rows(P, both ? { x: g.col(0), y: y + ph + 48 + 3 * 96 + 24, w: g.inner, rows: B.copy.postSpec } : { x: g.col(4), y: y, w: g.span(2), rows: B.copy.postSpec });
  return fwFrame(P, s, { sz: g.lead.size });
}
