// Fieldwork part 3, second half: tints, pairs, grid, imagery, digital, summary, voice, versions, social. Helpers come from pages4.js.
import { logo, logoHtml } from '../../08_v2_book/lib/blocks.js';
import { fillText, losesColour, wholeMark } from '../../08_v2_book/lib/brand/shape.js';
import { mix, contrast, oklch, lum, verdict, ownRamp, ratioText } from '../../08_v2_book/lib/tones.js';
import { fitDisplay } from '../../08_v2_book/lib/brand/fit.js';
import { rect, t, hr, kit, esc, C, tn, clause, rows, fwFrame, fieldOf, fieldList, scaleX, numOf, fmtN, meter, heightAt, firstColour, secondColour, chapterColours, markFor } from './tokens.js';
import { bigLine } from './pages.js';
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
  let s = t(P, { id: 'colour', f: 'm', x: g.col(0), y: 96, size: 12, c: 'quiet', h: 'Colour' });
  s += t(P, { id: 'text', f: 'm', x: a4 ? g.col(0) : sx, y: a4 ? 984 : 96, ...(a4 ? { w: g.inner } : {}), size: 12, c: 'quiet', h: B.copy.tintsNote });
  s += t(P, { id: 'text-b', f: 'm', x: a4 ? g.col(0) : cx0, y: a4 ? 1008 : 620, size: 12, c: 'quiet', h: B.copy.tintsKey });
  STEP_NAMES.forEach((n, k) => { s += t(P, { id: 'text-c', f: 'm', x: cx0 + k * (ch + cg), y: 96, w: ch, ta: 'center', size: 12, c: 'quiet', h: String(n) }); });
  fieldList().forEach((field, i) => {
    const y = y0 + i * pitch, sy = a4 ? y + 32 : y, R = ownRamp(field, theme.source), lo = Math.max(0, Math.min(R.best - 3, 5)), levels = R.steps.slice(lo, lo + 5).map((x) => x.hex).reverse();
    s += t(P, { id: 'text-d', x: g.col(0), y, size: a4 ? g.body.size : 16, wt: 500, h: fieldName(theme, i) });
    s += t(P, { id: 'text-e', f: 'm', ...(a4 ? { x: g.col(1), y: y + 3 } : { x: g.col(0), y: y + 28 }), size: 12, c: 'quiet', h: field.toUpperCase() });
    const sp = heat(P, { ...B.artefact.heat.before, at: 0.2 + (i % 3) * 0.22, mode: B.artefact.heat.before.mode + (i % 3 - 1) * 0.04, x: sx, y: sy, w: sw, h: sh, cell: 8, hi: field, lo: C.paper, seed: i + 1, steps, gain: 1.7, tint: levels });
    s += sp + rect(P, { x: sx, y: sy, w: sdraw, h: sh, bd: 'hair' });
    R.steps.forEach((st, k) => { s += rect(P, { x: cx0 + k * (ch + cg), y: a4 ? y + 2 : sy, w: ch, h: cw, bg: st.hex, bd: st.base ? 'ink' : 'hair' }); });
  });
  s += t(P, { id: 'text-f', f: 'm', x: sx, y: a4 ? 948 : 620, size: 12, c: 'quiet', h: B.copy.heat.axis[0] }) + t(P, { id: 'text-g', f: 'm', right: sx + sdraw, y: a4 ? 948 : 620, size: 12, c: 'quiet', h: B.copy.heat.axis[1] });
  return fwFrame(P, s, { sz: g.body.size });
}

// ---------------------------------------------------------------- pairs (4.4, SB2R): the four statuses on one incident's timeline
// Not a contrast matrix and no table. Incident 0214 runs along a time axis in its four statuses (a word, an icon and the token colour each, with the token's
// measured ratio beside it), a terminal strip prints the danger and success tokens on Ink with elapsed times that match the axis, and one line under it
// gives those two terminal pairs. At A4 the axis runs down one thin track with a status icon as each node, spaced by minutes. A customer's book
// (theme.source) invents nothing: equal stages, the stage names set large in their role colours, quiet ruled dashes in the terminal and only the status words;
// rolesFrom always resolves success, warning and danger but has no info, so Monitoring wears Quiet there, with its eye icon and its word.
const stGlyph = (kind, c, px = 16) => {
  const a = `fill="none" stroke="${c}" stroke-width="${+(((1.5 + (px - 16) * 0.04) * 16) / px).toFixed(3)}" stroke-linecap="round" stroke-linejoin="round"`;
  const inner = {
    alert: `<path d="M8 2.4 14.2 13.4H1.8Z" ${a}/><path d="M8 6.6v3" ${a}/><circle cx="8" cy="11.5" r=".9" fill="${c}"/>`,
    dot: `<circle cx="8" cy="8" r="6.2" ${a}/><circle cx="8" cy="8" r="2" fill="${c}"/>`,
    eye: `<path d="M1.5 8C3 5.2 5.3 3.8 8 3.8S13 5.2 14.5 8C13 10.8 10.7 12.2 8 12.2S3 10.8 1.5 8Z" ${a}/><circle cx="8" cy="8" r="1.9" ${a}/>`,
    tick: `<circle cx="8" cy="8" r="6.2" ${a}/><path d="M5.2 8.2 7.2 10.2 10.9 6" ${a}/>`,
  }[kind];
  return `<svg width="${px}" height="${px}" viewBox="0 0 16 16">${inner}</svg>`;
};
const TERM_MONO = "font-synthesis:none;font-variant-ligatures:none;font-feature-settings:'calt' 0,'liga' 0;";
export function pairs(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, src = !!theme.source, K = theme.brand.copy.terminal;
  const R = theme.roles.light, D = theme.roles.dark, ground = P.ground, dground = D.surface;
  const x0 = g.col(0), x1 = g.right, W = g.inner, monoFam = theme.fonts.mono;
  let s = '';
  // headline: plain description, balanced, one line at 16:9 and two on A4; a branded book's display face steps down until it fits
  const head = src ? 'Four statuses, from first alert to resolved' : 'Incident 0214 from first alert to resolved';
  // a customer's book steps the headline to 38 first, the size its foot mark already counts, so the large stage names (24) keep the page to four sizes
  const hSizes = src ? [38, 32, 24] : a4 ? [g.display(48), g.display(40)] : [48, 40, 32];
  const hfit = fitDisplay(theme, head, W, hSizes, { maxLines: a4 ? 2 : 1 }), hs = hfit.size, hl = hs, bs = g.body.size;
  s += t(P, { id: 'text', f: 'd', x: x0, y: 96, w: W, size: hs, line: hl, st: 'text-wrap:balance', h: head });
  // the four statuses, in the order they happen. fr is where each one starts along the axis (minutes of 47; equal stages in a customer's book).
  const mon = src && !theme.status ? { c: R.quiet, tok: 'quiet' } : { c: R.info, tok: 'info' };
  const PH = [
    { name: 'Investigating', icon: 'alert', c: R.danger, tok: 'danger', fr: 0, min: '0 min', note: 'First alert, p99 1,840 ms.' },
    { name: 'Identified', icon: 'dot', c: R.warning, tok: 'warning', fr: src ? 1 / 3 : 8 / 47, min: '8 min', note: 'The Sydney queue, S3, was behind.' },
    { name: 'Monitoring', icon: 'eye', c: mon.c, tok: mon.tok, fr: src ? 2 / 3 : 23 / 47, min: '23 min', note: 'p99 at 310 ms after the fix, then watched.' },
    { name: 'Resolved', icon: 'tick', c: R.success, tok: 'success', fr: 1, min: '47 min', note: 'No events were lost.' },
  ];
  const noteC = R.textSoft;
  const glyph = (x, y, kind, c) => rect(P, { id: 'box', x, y, w: 16, h: 16, html: stGlyph(kind, c) });
  const tokenText = (p) => `--${p.tok}&nbsp;&nbsp;${p.c.toUpperCase()}`;
  const ratioOf = (p) => ratioText(p.c, ground);
  const ns = src ? 24 : bs, nl = src ? 32 : 24, ic = src ? 8 : 4;   // the stage name: larger in a customer's book, where it is the content
  if (src) {
    // SB4: a customer's book has no incident to log, so the terminal is gone. Each status is one block hanging from its stretch of the track (equal stages):
    // icon, the stage word large in its colour, its token and hex (Mono, literal values) and its measured ratio on the page ground. The two dark-surface
    // pairs follow as two small chips on that surface, each under its light twin at 16:9 (Failed under Investigating, Done under Resolved).
    const gp = 8, cols = a4 ? 2 : 4, bw = Math.floor((W - (cols - 1) * gp) / cols), bh = a4 ? 320 : 304, rg = a4 ? 24 : 0, top0 = a4 ? 176 : 184, bp = a4 ? 24 : 20, ic = a4 ? 56 : 40;
    const sub = (x, y, c, h, o = {}) => t(P, { id: 'text-b', x, y, size: 12, c, h, ...o });
    PH.forEach((p, i) => {
      const cx = x0 + (i % cols) * (bw + gp), cy = top0 + Math.floor(i / cols) * (bh + rg);
      s += rect(P, { x: cx, y: cy, w: bw, h: bh, bd: R.border }) + rect(P, { x: cx, y: cy, w: bw, h: 6, bg: p.c });
      s += rect(P, { id: 'box-b', x: cx + bp, y: cy + 6 + bp, w: ic, h: ic, html: stGlyph(p.icon, p.c, ic) });
      s += t(P, { id: 'text-c', x: cx + bp, y: cy + 6 + bp + ic + 16, size: 38, line: 44, wt: 700, c: p.c, h: p.name });
      const ty = cy + bh - bp - 16;
      s += t(P, { id: 'text-d', f: 'm', x: cx + bp, y: ty, size: 12, c: noteC, html: tokenText(p) });
      s += t(P, { id: 'surface', x: cx + bp, y: ty - 8 - 32, size: 24, line: 32, wt: 600, c: R.text, st: 'font-variant-numeric:tabular-nums', html: `${ratioOf(p)}<span style="font-size:12px;font-weight:400;color:${noteC}">&nbsp;&nbsp;on Surface</span>` });
    });
    const chipH = a4 ? 96 : 88, chipY = top0 + (a4 ? 2 * bh + rg + 24 + 24 : bh + 20);
    const chip = (x, y, word, c, tok) => {
      const ok = contrast(c, dground) >= 4.5;
      return rect(P, { x, y, w: bw, h: chipH, bg: dground })
        + t(P, { id: 'word', x: x + bp, y: y + 16, size: 24, line: 32, wt: 700, c, h: word })
        + t(P, { id: 'text-e', right: x + bw - bp, y: y + 20, size: bs, wt: 600, c: D.text, st: 'font-variant-numeric:tabular-nums', h: ratioText(c, dground) })
        + t(P, { fixed: true, f: 'm', x: x + bp, y: y + chipH - 16 - 16, size: 12, c: D.textSoft, html: `--${tok}&nbsp;&nbsp;${c.toUpperCase()}` })
        + (ok ? t(P, { id: 'passes', right: x + bw - bp, y: y + chipH - 16 - 16, size: 12, c: D.textSoft, h: 'Passes 4.5:1' }) : '');
    };
    const x2 = a4 ? x0 + bw + gp : x0 + 3 * (bw + gp);
    s += chip(x0, chipY, 'Failed', D.danger, 'danger') + chip(x2, chipY, 'Done', D.success, 'success');
    if (a4) s += sub(x0, chipY - 24, noteC, 'On the dark surface');
    else {
      const mid = chipY + chipH / 2, lx0 = x0 + bw + 16, lx1 = x2 - 16;
      s += hr(P, lx0, mid, lx1 - lx0, R.border) + sub(lx0, mid - 24, noteC, 'On the dark surface', { w: lx1 - lx0, ta: 'center' });
    }
    return fwFrame(P, s, { sz: g.body.size });
  }
  let tlEnd;
  if (!a4) {
    const wy = src ? 184 : 192, ly = 232, span = x1 - x0, fx = PH.map((p) => x0 + span * p.fr);
    PH.forEach((p, i) => {
      const last = i === 3, tx = last ? x1 - 10 : fx[i] + 10, cw = last ? 220 : Math.round(fx[i + 1] - fx[i] - 28);
      const at = last ? { right: tx, ta: 'right', w: cw } : { x: tx, w: cw };
      // the status: its segment of the axis, then icon, word, minute, note, token and ratio hanging from the segment's start
      s += rect(P, { x: last ? x1 - 6 : fx[i] + (i ? 2 : 0), y: ly - (last ? 9 : 0), w: last ? 6 : Math.round(fx[i + 1] - fx[i]) - (i ? 4 : 2), h: last ? 24 : 6, bg: p.c });
      s += glyph(last ? x1 - 10 - 16 : tx, wy + ic, p.icon, p.c);
      s += t(P, { id: 'text-f', ...(last ? { right: x1 - 10 - 24, ta: 'right', w: 160 } : { x: tx + 24 }), y: wy, size: ns, line: nl, wt: 700, c: p.c, h: p.name });
      let ty = ly + 22;
      if (!src) {
        s += t(P, { id: 'text-g', f: 'm', ...at, y: ly + 22, size: 12, c: R.quiet, h: p.min });
        s += t(P, { id: 'note', ...at, y: ly + 46, size: 12, line: 16, c: noteC, h: p.note });
        ty = ly + 78;
      }
      s += t(P, { id: 'text-h', f: 'm', ...at, y: ty, size: 12, c: R.quiet, html: tokenText(p) });
      s += t(P, { id: 'text-i', f: 'm', ...at, y: ty + 16, size: 12, c: R.quiet, h: ratioOf(p) });
    });
    tlEnd = src ? ly + 22 + 32 : ly + 78 + 32;
  } else {
    // SB4: the track is compressed. Minutes 0, 8 and 23 stay to scale (10.2 px a minute, as before); a break mark (two short slanted lines) stands for the 24 min between Monitoring and Resolved, so no dead band
    const k = 480 / 47, BG = 120, pos = [0, 8 * k, 23 * k, 23 * k + BG], sc = Math.round(pos[3]), brk = Math.round(pos[2] + 84);
    const ay = hfit.lines.length > 1 ? 232 : 184, ax = x0 + (src ? 8 : 88), tx = ax + 28, yc = nl / 2;
    // one thin track; each stage is a node on it (its status icon on a ground-coloured pad), placed by minutes
    const by = ay + brk;
    s += rect(P, { x: ax, y: ay + yc, w: 1, h: by - 8 - (ay + yc), bg: R.border }) + rect(P, { x: ax, y: by + 8, w: 1, h: ay + sc + yc - (by + 8), bg: R.border });
    s += rect(P, { id: 'box-c', x: ax - 12, y: by - 10, w: 24, h: 20, html: `<svg width="24" height="20" viewBox="0 0 24 20"><path d="M3 8 21 2M3 18 21 12" stroke="${R.quiet}" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>` });
    PH.forEach((p, i) => {
      const y = Math.round(ay + pos[i]);
      s += rect(P, { x: ax - 12, y: y + yc - 12, w: 24, h: 24, bg: ground });
      s += glyph(ax - 8, y + yc - 8, p.icon, p.c);
      s += t(P, { id: 'text-j', x: tx, y, size: ns, line: nl, wt: 700, c: p.c, h: p.name });
      if (!src) {
        s += t(P, { id: 'text-k', f: 'm', x: x0, y: y + 4, size: 12, c: R.quiet, h: p.min });
        s += t(P, { id: 'note-b', x: tx, y: y + 26, w: x1 - tx, size: 12, line: 16, c: noteC, h: p.note });
      }
      s += t(P, { fixed: true, f: 'm', x: tx, y: y + (src ? 38 : 46), size: 12, c: R.quiet, html: `${tokenText(p)}&nbsp;&nbsp;${ratioOf(p)}` });
    });
    tlEnd = ay + sc + (src ? 38 + 16 : 62);
  }
  // the terminal: Ink ground, the danger and success tokens of the dark set. Times are elapsed mm:ss on the same clock as the axis (0, 8, 23 and 47 minutes).
  // A customer's book keeps the header row and prints only the status words; every other cell is a quiet ruled dash.
  const pitch = a4 ? (src ? 28 : 32) : (src ? 32 : 24), pad = 24, tmx = x0, tmy = tlEnd + (a4 ? (src ? 44 : 64) : 40), lx = tmx + pad;
  const cols = a4 ? [0, 64, 276, 440, 666] : [0, 112, 400, 700, 980];
  const hy = tmy + 68, ry0 = hy + pitch, py = ry0 + 4 * pitch + 4, tmh = py + 16 + 20 - tmy;
  s += rect(P, { x: tmx, y: tmy, w: W, h: tmh, bg: dground });
  s += hr(P, lx, tmy + 52, W - 2 * pad, D.border);
  const mt = (o) => t(P, { id: 'text-l', f: 'm', st: TERM_MONO, size: 12, ...o });
  const dash = (x, y, w, right) => rect(P, { x: right ? x - w : x, y: y + 8, w, h: 1, bg: D.quiet });
  const row = (r, y, c0, sc) => [[r[0], cols[0]], [r[1], cols[1]], [r[2], cols[2]]].map(([v, cx]) => mt({ x: lx + cx, y, c: c0, h: v })).join('')
    + mt({ x: lx + cols[3], y, c: sc || c0, h: r[4] }) + mt({ right: lx + cols[4], y, c: c0, h: r[5] });
  if (src) s += dash(lx, tmy + 20, 96);
  else s += mt({ x: lx, y: tmy + 20, c: D.text, h: K.cmd });
  s += row(K.head, hy, D.quiet);
  if (src) {
    [['Failed', D.danger], ['Done', D.success], ['Done', D.success], ['Done', D.success]].forEach(([w, c], i) => {
      const y = ry0 + i * pitch;
      s += dash(lx + cols[0], y, 24) + dash(lx + cols[1], y, 72) + dash(lx + cols[2], y, 72) + mt({ x: lx + cols[3], y, c, h: w }) + dash(lx + cols[4], y, 32, true);
    });
  } else {
    const TIMES = ['0:00', '8:12', '23:40', '47:00'];
    [0, 1, 3, 2].map((k) => K.log[k]).forEach((r, i) => { s += row([TIMES[i], ...r.slice(1)], ry0 + i * pitch, D.text, r[4] === '503' ? D.danger : D.success); });
  }
  s += mt({ x: lx, y: py, c: D.quiet, h: '$' }) + rect(P, { x: lx + 2 * 8.4, y: py, w: 8.4, h: 16, bg: D.text });
  // the two terminal pairs, measured by the kit's own ratio helper on the ground each sits on, on one line under the terminal
  const dN = src ? 'Dark surface' : 'Ink', ly2 = tmy + tmh + 16, half = Math.round(W / 2);
  [['Danger', D.danger], ['Success', D.success]].forEach(([n, f], i) => {
    s += t(P, { id: 'on', x: x0 + i * half, y: ly2, size: 12, c: R.textSoft, html: `${n} on ${dN}&nbsp;&nbsp;<span style="font-family:${monoFam};color:${R.text}">${ratioText(f, dground)}</span>` });
  });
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
    s += rect(P, { id: 'box', x: px, y, w: pw, h: ph, html: svg + '</svg>' });
    R.incidents.forEach(([d, lab]) => { s += t(P, { id: 'text', f: 'm', x: px + (d % Cl.cols) * u + 6, y: y + Math.floor(d / Cl.cols) * u + 4, size: 12, c: Ti.ink, h: lab }); });
  };
  // each grid has its own caption (region, last 90 days); the incident list is set with 24 px between items so it never runs together
  const gap = (items) => items.map((x) => `<span style="display:inline-block;margin-left:24px">${x}</span>`).join('');
  s += t(P, { id: 'last-days', f: 'm', x: px, y: y1 - 28, size: 12, c: 'ink', h: `${B.artefact.room}, last 90 days` }) + t(P, { id: 'text-b', f: 'm', right: px + pw, y: y1 - 28, size: 12, c: 'ink', html: gap(Cl.incidents.map(([, lab, dur]) => `${lab} ${dur}`)) });
  region(y1, Cl);
  s += t(P, { id: 'last-days-b', f: 'm', x: px, y: y2 - 28, size: 12, c: 'ink', h: `${Cl.second.name}, last 90 days` }) + t(P, { id: 'incidents', f: 'm', right: px + pw, y: y2 - 28, size: 12, c: 'quiet', h: 'No incidents' });
  region(y2, Cl.second);
  s += t(P, { id: 'cell-day', f: 'm', x: px, y: y2 + ph + 12, size: 12, c: 'quiet', h: 'One cell is one day.' });
  const lx = a4 ? g.col(0) : g.col(7), ly = a4 ? fy + fh + 32 : 96, lw = a4 ? g.span(3) : g.span(5), n = Cl.cols * Cl.rows;
  // Day and Incident lead the key, as the grid reads; Uptime is November's figure and counts failed deliveries only (C21)
  const legend = [['Day', 'One cell'], ['Incident', `${Cl.incidents.length} in ${n} days`], ['Deploy', `${Cl.deploys.length} marked`], ['Maintenance', `${Cl.maint.length} window${Cl.maint.length > 1 ? 's' : ''}`], ['Uptime, November', B.artefact.slip[1][1]]], lp = a4 ? 32 : 36;
  s += clause(P, { x: lx, y: ly, w: lw, no: `${ctx.secNo}.1`, title: 'Status' });
  legend.forEach(([k, v], i) => {
    const y = ly + 40 + i * lp;
    if (i === 0) s += rect(P, { id: 'box-b', x: lx, y: y + 6, w: 20, h: 20, bg: C.paper, html: `<svg width="20" height="20" viewBox="0 0 20 20"><rect x=".5" y=".5" width="19" height="19" fill="${C.paper}" stroke="${C.stone}"/></svg>` });
    else if (i === 1) s += rect(P, { id: 'box-c', x: lx, y: y + 6, w: 20, h: 20, bg: inc, html: `<svg width="20" height="20" viewBox="0 0 20 20"><rect x="1" y="1" width="18" height="18" fill="${inc}" stroke="${C.ink}" stroke-width="2"/></svg>` });
    else if (i === 2) s += rect(P, { x: lx, y: y + 6, w: 20, h: 20, bg: C.paper, bd: 'hair' }) + rect(P, { x: lx + 8, y: y + 10, w: 4, h: 12, bg: C.ink });
    else if (i === 3) s += rect(P, { id: 'box-d', x: lx, y: y + 6, w: 20, h: 20, bg: C.paper, bd: 'hair', html: `<svg width="20" height="20" viewBox="0 0 20 20"><line x1="4" y1="4" x2="16" y2="16" stroke="${C.ink}"/><line x1="16" y1="4" x2="4" y2="16" stroke="${C.ink}"/></svg>` });
    s += hr(P, lx, y + lp - 1, lw, 'hair') + t(P, { id: 'text-c', x: lx + 32, y: y + 8, size: 12, c: 'quiet', h: k }) + t(P, { id: 'text-d', f: 'm', right: lx + lw, y: y + 8, size: 12, h: v });
  });
  s += t(P, { id: 'text-e', x: lx, y: ly + 40 + legend.length * lp + 8, w: lw, size: 12, line: 16, c: 'quiet', h: theme.rules.say.uptime });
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
  s += t(P, { id: 'text', f: 'm', x: px, y: py + ph + 8, w: pw, size: 12, c: 'quiet', h: cap[0] });
  const mw = a4 ? g.span(3) : g.span(5), mh = 216, my = a4 ? py + ph + 48 : py;
  [[H.before, A.heat.before, A.slip[0][1], 3, fieldBefore], [H.after, A.heat.after, A.slip[3][1], 4, fieldAfter]].forEach(([lab, shape, reading, seed, field], i) => {
    const x = a4 ? g.col(i * 3) : g.col(7), y = a4 ? my : my + i * (mh + 16), T = tn(C.ink);
    s += rect(P, { x, y, w: mw, h: mh, bg: C.ink });
    s += t(P, { fixed: true, f: 'm', x: x + 24, y: y + 16, size: 12, c: C.paper, h: `${H.yTitle}, ${lab.toLowerCase()}` }) + t(P, { id: 'reading', f: 'm', right: x + mw - 24, y: y + 16, size: 12, c: T.quiet, h: reading });
    const cell = 8, aw = Math.floor((mw - 48 - 48) / cell) * cell, ax = x + 24 + 48, ay = y + 48, hh = 128, rn = hh / cell;
    s += heat(P, { ...shape, x: ax, y: ay, w: aw, h: hh, cell, hi: field, lo: C.ink, seed, tint: inkTint(field) });
    H.bands.forEach(([lb, ms]) => { const f = Math.log10(ms / H.bands[H.bands.length - 1][1]) / Math.log10(H.bands[0][1] / H.bands[H.bands.length - 1][1]); s += t(P, { id: 'text-b', f: 'm', right: ax - 8, y: ay + Math.round((1 - f) * (rn - 1)) * cell - 4, size: 12, c: T.quiet, h: lb }); });
    s += t(P, { id: 'text-c', f: 'm', x: ax, y: ay + hh + 8, size: 12, c: T.quiet, h: H.axis[0] }) + t(P, { id: 'text-d', f: 'm', right: ax + aw, y: ay + hh + 8, size: 12, c: T.quiet, h: H.axis[1] });
  });
  s += t(P, { id: 'text-e', f: 'm', x: a4 ? g.col(0) : g.col(7), y: a4 ? my + mh + 8 : my + 2 * (mh + 16) + 0, w: a4 ? g.inner : g.span(5), size: 12, c: 'quiet', h: cap[1] });
  return fwFrame(P, s, { sz: g.lead.size });
}

// ---------------------------------------------------------------- digital (6.1): the public status page on screen, its chart the delivery-time curve by percentile
export function digital(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, B = theme.brand, R = B.artefact.pctile, D = B.copy.digital, field = fieldOf(6), T = tn(field);
  const x = g.col(0), y = 96, w = a4 ? g.inner : g.span(8), h = a4 ? 600 : 552, lw = w - 344, sc = x + 32;
  let s = rect(P, { x, y, w, h, bg: C.paper, bd: 'ink' });
  s += lg(P, 'lockup', { x: x + 24, y: y + 14, h: 28, fg: C.ink, id: 'dg' });
  D.nav.forEach((n, i) => { s += t(P, { id: 'text', x: x + w - 140 - (D.nav.length - 1 - i) * 84, base: y + 32, size: 12, c: 'ink', h: n }); });
  s += hr(P, x, y + 56, w, 'ink');
  s += t(P, { id: 'text-b', f: 'd', x: sc, y: y + 80, w: lw, size: g.display(48), line: g.display(48), h: B.artefact.room });
  s += t(P, { fixed: true, x: sc, y: y + 152, w: lw, size: g.body.size, line: 24, html: `${esc(B.artefact.site)}.<br>${esc(D.lead)}` });
  // the percentile curve: 0 to 2 s up, six percentiles across
  const ax = sc + 40, aw = lw - 64, top = y + 224, ph = a4 ? 240 : 192, k = ph / 2, step = aw / (R.bands.length - 1), px = (i) => ax + i * step, py = (v) => top + ph - v * k;
  // R5g: the axis is in milliseconds, like every reading in the book: 0, 500, 1,000, 1,500, 2,000 (the data stays in seconds).
  [0, 0.5, 1, 1.5, 2].forEach((v) => { s += (v === R.target ? '' : hr(P, ax, py(v), aw + 1, v === 0 ? 'ink' : 'hair')) + t(P, { id: 'text-c', f: 'm', right: ax - 8, base: py(v) + 4, size: 12, c: 'ink', h: fmtN(v * 1000) }); });
  const pts = (arr) => arr.map((v, i) => `${(i * step).toFixed(1)},${(ph - v * k).toFixed(1)}`).join(' ');
  const svg = `<svg width="${aw + 8}" height="${ph + 8}" viewBox="-4 -4 ${aw + 8} ${ph + 8}"><polygon points="0,${ph} ${pts(R.after)} ${aw},${ph}" fill="${field}"/><line x1="0" y1="${ph - R.target * k}" x2="${aw}" y2="${ph - R.target * k}" stroke="${C.ink}" stroke-dasharray="4 4"/><polyline points="${pts(R.before)}" fill="none" stroke="${C.ink}" stroke-width="2"/><polyline points="${pts(R.after)}" fill="none" stroke="${C.ink}" stroke-width="2"/>${R.before.map((v, i) => `<rect x="${i * step - 3}" y="${ph - v * k - 3}" width="6" height="6" fill="${C.ink}"/>`).join('')}</svg>`;
  s += rect(P, { id: 'box', x: ax - 4, y: top - 4, w: aw + 8, h: ph + 8, html: svg });
  R.bands.forEach((b, i) => { s += t(P, { id: 'text-d', f: 'm', x: px(i) - 24, w: 48, ta: 'center', y: top + ph + 10, size: 12, c: 'quiet', h: String(b) }); });
  const px2 = x + w - 32 - 256, py2 = y + 80, ph2 = top + ph - (y + 80), i99 = R.bands.indexOf('p99');
  s += rect(P, { x: px2, y: py2, w: 256, h: ph2, bg: field });
  [[D.before, R.before[i99], 24], [D.after, R.after[i99], 144]].forEach(([lab, v, dy]) => { s += t(P, { id: 'text-e', f: 'm', x: px2 + 24, y: py2 + dy, size: 12, c: T.ink, h: lab }) + t(P, { id: 'ms', f: 'd', x: px2 + 24, y: py2 + dy + 24, size: g.display(48), line: g.display(48), c: T.ink, h: `${fmtN(Math.round(v * 1000))} ms` }); });
  s += t(P, { id: 'ms-b', f: 'm', x: px2 + 24, y: py2 + ph2 - 40, size: 12, c: T.ink, h: `${D.target} ${fmtN(Math.round(R.target * 1000))} ms` });
  const by = y + h - 80;
  s += rect(P, { x: sc, y: by, w: 224, h: 40, bg: C.ink }) + t(P, { id: 'text-f', x: sc, base: by + 25, w: 224, ta: 'center', size: g.body.size, wt: 500, c: C.paper, h: D.cta });
  [[x + w - 44, y + 18], [x + 6, y + 88], [x + 6, y + 236], [px2 - 10, py2 - 10], [x + 6, by + 10]].forEach(([cx, cy], i) => { s += rect(P, { x: cx, y: cy, w: 20, h: 20, bg: C.ink }) + t(P, { id: 'text-g', f: 'm', x: cx, y: cy + 2, w: 20, ta: 'center', size: 12, c: C.paper, h: String(i + 1) }); });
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
  ['Item', 'Value', 'Clause'].forEach((h, i) => { s += t(P, { id: 'text', f: 'm', ...(i === 2 ? { right: tx + tw } : { x: i ? vx : tx }), y: ty, size: 12, c: 'quiet', h }); });
  s += hr(P, tx, ty + 24, tw, 'ink');
  rowsData.forEach(([item, val, cl, chip], i) => {
    const y = ty + 24 + i * rh, mid = y + rh / 2;
    s += hr(P, tx, y + rh - 1, tw, 'hair');
    if (chip === 'mark') s += lg(P, 'symbol', { x: tx, y: mid - 12, h: 24, fg: C.ink, id: 'sm' });
    else if (chip === 'face' || chip === 'mono') s += rect(P, { x: tx, y: mid - 12, w: 24, h: 24, bd: 'ink' }) + t(P, { id: 'aa', f: chip === 'mono' ? 'm' : 'b', x: tx, y: mid - 8, w: 24, ta: 'center', size: 12, c: 'ink', h: 'Aa' });
    else if (chip) s += rect(P, { x: tx, y: mid - 12, w: 24, h: 24, bg: chip, bd: chip === C.paper ? 'ink' : null });
    s += t(P, { id: 'item', x: ix, base: mid + 4, size: g.body.size, h: item }) + t(P, { id: 'text-b', f: 'm', x: vx, base: mid + 4, size: 12, c: ink, h: val }) + t(P, { id: 'text-c', f: 'm', right: tx + tw, base: mid + 4, size: 12, c: 'quiet', h: cl });
  });
  // the certificate
  const cx = a4 ? g.col(0) : g.col(8), cy = a4 ? ty + 24 + rowsData.length * rh + 32 : 96, cw = a4 ? g.inner : g.span(4), ch = a4 ? 1048 - cy : 552, field = fieldOf(6), Tf = tn(field);
  s += rect(P, { x: cx, y: cy, w: cw, h: ch, bg: C.paper, bd: 'ink' }) + rect(P, { x: cx + 1, y: cy + 1, w: cw - 2, h: 72, bg: field });
  s += lg(P, 'lockup', { x: cx + 24, y: cy + 22, h: 28, fg: C.ink, id: 'ce' }) + t(P, { id: 'text-d', f: 'm', right: cx + cw - 24, y: cy + 28, size: 12, c: Tf.ink, h: A.covers[2][1] });
  const lx = cx + 24, lw = a4 ? Math.floor((cw - 72) / 2) : cw - 48, rx = a4 ? cx + 48 + lw : lx, ry = a4 ? cy + 96 : cy + 344;
  s += t(P, { id: 'kind', f: 'm', x: lx, y: cy + 96, size: 12, c: 'quiet', h: B.copy.certificate.kind });
  s += t(P, { id: 'text-e', x: lx, y: cy + 120, w: lw, size: g.lead.size, line: 32, wt: 500, h: B.copy.certificate.title });
  s += rows(P, { x: lx, y: cy + 200, w: lw, rows: A.certRows });
  B.rules.forEach((r, i) => { s += t(P, { fixed: true, f: 'm', x: rx, y: ry + i * 20, size: 12, c: 'quiet', h: `${ctx.secNo}.${i + 1}` }) + t(P, { id: 'text-f', x: rx + 48, y: ry + i * 20, size: 12, h: r }); });
  const sy = a4 ? cy + 200 : cy + 424, sw = a4 ? lw : lw;
  s += t(P, { id: 'signed', f: 'm', x: rx, y: sy, size: 12, c: 'quiet', h: 'Signed' });
  s += hr(P, rx, sy + (a4 ? 80 : 48), sw - 88, 'ink') + t(P, { id: 'text-g', x: rx, y: sy + (a4 ? 88 : 56), size: 16, wt: 500, h: B.contactName }) + t(P, { id: 'text-h', x: rx, y: sy + (a4 ? 112 : 80), size: 12, c: 'quiet', h: B.contactRole }) + t(P, { id: 'text-i', f: 'm', x: rx, y: sy + (a4 ? 136 : 100), size: 12, h: A.certDate });
  s += rect(P, { x: rx + sw - 72, y: sy, w: 72, h: 72, bd: 'ink' }) + lg(P, 'symbol', { x: rx + sw - 72 + 16, y: sy + 16, h: 40, fg: C.ink, id: 'cs' });
  return fwFrame(P, s, { sz: g.lead.size });
}

// ---------------------------------------------------------------- device: one picture, the falling bars off both sides on the second colour, and one line.
export function pattern(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, field = secondColour(theme), T = tn(field);
  const py = a4 ? 168 : 144, ph = g.footY - py, bx = -4;
  let s = t(P, { id: 'each-bar-last', f: 'd', x: g.col(0), y: a4 ? 96 : 84, w: g.inner, size: a4 ? 32 : 32, line: 40, c: P.T.ink, h: theme.source ? theme.brand.line || theme.brand.name : 'Each bar is 0.8 of the last.' });
  s += rect(P, { x: 0, y: py, w: g.w, h: ph, bg: field });
  // 14 wide bars, bar and gap equal (27 steps across the page), each 0.8 of the last; the first starts on the left edge, the last ends on the right
  const bw = g.w / 27;
  s += meter(P, { x: 0, bottom: g.footY, h0: ph, width: g.w, fill: T.ink, w: bw, gap: bw, floor: 0 });
  return fwFrame(P, s, { sz: g.lead.size });
}

// ---------------------------------------------------------------- voice (1.3): the four principles, and the sign-off block they end in
export function voice(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, B = theme.brand, V = B.voice, so = B.copy.signoff, field = C.clay, T = tn(field);
  const pitch = a4 ? 124 : 130, y0 = 128;
  let s = t(P, { id: 'clause', f: 'm', x: g.col(0), y: 96, size: 12, c: 'quiet', h: 'Clause' }) + t(P, { id: 'principle', f: 'm', x: g.col(1), y: 96, size: 12, c: 'quiet', h: 'Principle' }) + t(P, { id: 'example', f: 'm', x: a4 ? g.col(3) : g.col(4), y: 96, size: 12, c: 'quiet', h: 'Example' });
  // R5e: a reading inside a sentence is Strong (Host Grotesk 700), never mono (say.inline). The sign-off card is Clay: Clay is the incident job.
  const measured = (txt) => txt.replace(/(\d[\d,]*(?:\.\d+)? ?(?:ms|%))(?!\w)/, '<span style="font-weight:700">$1</span>');
  V.forEach((v, i) => {
    const y = y0 + i * pitch;
    s += hr(P, g.col(0), y, a4 ? g.inner : g.span(8), 'ink') + t(P, { fixed: true, f: 'm', x: g.col(0), y: y + 12, size: 12, c: 'quiet', h: `${ctx.secNo}.${i + 1}` });
    s += t(P, { id: 'text', x: g.col(1), y: y + 12, w: a4 ? g.span(2) : g.span(3), size: g.lead.size, line: g.lead.line, wt: 500, h: v.t });
    s += t(P, { id: 'text-b', x: a4 ? g.col(3) : g.col(4), y: y + 12, w: a4 ? g.span(3) : g.span(4), size: g.body.size, line: 24, html: measured(v.ex) });
  });
  const fx = a4 ? g.col(0) : g.col(8), fy = a4 ? y0 + 4 * pitch + 32 : 96, fw = a4 ? g.inner : g.span(4), fh = a4 ? 1048 - fy : 552, lw = a4 ? Math.floor((fw - 72) / 2) : fw - 48;
  s += rect(P, { x: fx, y: fy, w: fw, h: fh, bg: field });
  s += t(P, { id: 'text-c', f: 'm', x: fx + 24, y: fy + 16, size: 12, c: T.ink, h: B.copy.signoffLabel });
  s += t(P, { id: 'lead', x: fx + 24, y: fy + 48, w: lw, size: g.lead.size, line: 32, c: T.ink, h: so.lead });
  const rx = a4 ? fx + 48 + lw : fx + 24, ry = a4 ? fy + 48 : fy + 256;
  s += hr(P, rx, ry, lw, T.ink) + t(P, { id: 'text-d', x: rx, y: ry + 16, size: 16, wt: 500, c: T.ink, h: B.contactName }) + t(P, { id: 'text-e', x: rx, y: ry + 44, size: 12, c: T.ink, h: B.contactRole });
  s += t(P, { id: 'text-f', f: 'm', x: rx, y: ry + 80, size: 12, c: T.ink, h: B.phone }) + t(P, { id: 'email', f: 'm', x: rx, y: ry + 100, size: 12, c: T.ink, h: B.email });
  s += lg(P, 'symbol', { x: fx + 24, y: fy + fh - 64, h: 40, fg: C.ink, id: 'vs' }) + t(P, { id: 'text-g', x: fx + 80, base: fy + fh - 44, size: 16, wt: 500, c: T.ink, h: so.close });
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
    s += lg(P, 'lockup', { x: x + pad, y: y + pad, h: lh, fg: gr.fg, id: `vh${c}` }) + t(P, { id: 'text', f: 'm', x: x + pad, y: y + pad + lh + 12, size: 12, c: Tg.quiet, h: a4 ? 'Lockup, header' : `Lockup, Ink on ${name}, header` });
    s += hr(P, x + pad, y + (a4 ? 104 : 96), inW, Tg.ink) + t(P, { id: 'text-b', f: 'm', x: x + pad, y: y + (a4 ? 116 : 108), size: 12, c: Tg.quiet, h: A.covers[docs[c]][0] });
    s += t(P, { id: 'text-c', f: 'd', x: x + pad, y: y + (a4 ? 148 : 136), w: inW, size: g.display(48), line: a4 ? 40 : 56, c: Tg.ink, h: A.covers[docs[c]][1] });
    s += t(P, { id: 'text-d', x: x + pad, y: y + (a4 ? 196 : 192), w: inW, size: g.body.size, line: 24, c: Tg.ink, h: A.covers[docs[c]][2] });
    // R5f: the incident report keeps 18 November; the changelog and the SLA certificate are issued 1 December (C16). Each card has its own author line, and the Mark row is on the first card only.
    const issued = c === 0 || theme.source ? A.date : (A.certDate || A.date), by = theme.source ? B.contactName : ['Mei Lin Toh', 'Release team', 'Reliability'][c];
    const vr = [['Issued', issued], ['Prepared by', by]];
    if (a4) vr.push(['Ground', name]);
    if (c === 0) vr.push(['Mark', 'Ink']);
    s += rows(P, { x: x + pad, y: y + (a4 ? 380 : 256), w: inW, T: Tg, rh: a4 ? 40 : 32, rows: vr });
    s += lg(P, 'wordmark', { x: x + pad, y: y + h - (a4 ? 196 : 176), h: lh, fg: gr.fg, id: `vw${c}` }) + t(P, { id: 'wordmark-sign-off', f: 'm', x: x + pad, y: y + h - (a4 ? 196 : 176) + lh + 12, size: 12, c: Tg.quiet, h: 'Wordmark, sign-off' });
    s += hr(P, x + pad, y + h - 104, inW, Tg.ink) + lg(P, 'symbol', { x: x + pad, y: y + h - 80, h: 40, fg: gr.fg, id: `vy${c}` }) + t(P, { fixed: true, f: 'm', right: x + cw - pad, y: y + h - 64, size: 12, c: Tg.quiet, h: 'Symbol, folio' });
  });
  return fwFrame(P, s, { sz: g.body.size });
}

// ---------------------------------------------------------------- social (6.3): one photo post at 4:5, its rules beside it
// ---------------------------------------------------------------- social, a customer's book: "Outdoors". One rule across the page, a billboard standing on it, a poster beside it that ends at the right margin.
function outdoors(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, B = theme.brand, bf = firstColour(theme), TB = tn(bf), TI = tn(C.ink);
  const ry = a4 ? Math.round(g.h * 2 / 3) : 592, bw = a4 ? g.inner : 760, bh = Math.round(bw / (a4 ? 1.2 : 1.75)), bx = g.col(0), by = ry - bh, ah = Math.round(bh * 0.76), lw = Math.round(bw * 0.03);
  const pw = a4 ? 290 : 320, px = a4 ? 550 : g.w - g.margin - pw, ph = Math.round(pw / 0.68), py = ry - ph;   // the poster stays inside the right content margin
  let s = hr(P, 0, ry, g.w, 'ink', 2);
  // the billboard: two legs, the panel in the first colour, the line on the left, the mark on the right
  s += rect(P, { x: bx + Math.round(bw * 0.14), y: by + ah, w: lw, h: ry - by - ah, bg: C.ink }) + rect(P, { x: bx + bw - Math.round(bw * 0.14) - lw, y: by + ah, w: lw, h: ry - by - ah, bg: C.ink });
  s += rect(P, { x: bx, y: by, w: bw, h: ah, bg: bf });
  const tw = Math.round(bw * 0.61), l1 = bigLine(theme, B.line, B.lineHtml, tw - 16, { max: Math.round(bw * 0.088), min: 14, maxLines: 3 }), lh1 = Math.round(l1.size * 1.0);
  s += t(P, { id: 'text', f: 'd', x: bx + Math.round(bw * 0.045), y: by + Math.round(bw * 0.045), w: tw, size: l1.size, line: lh1, c: TB.ink, html: l1.rows.map(esc).join('<br>') });
  const mh = Math.round(ah * 0.56);
  s += rect(P, { id: 'box', x: bx + bw - mh - Math.round(bw * 0.07), y: by + Math.round((ah - mh) / 2), w: mh, h: mh, html: markFor(theme, mh, TB.ink, 'ob1') });
  if (a4) return fwFrame(P, s, { sz: g.lead.size });   // A4 drops the poster; the billboard fills the text width
  // the poster: Ink, the line at the top, the mark below; it ends at the right margin
  s += rect(P, { x: px, y: py, w: pw, h: ph, bg: C.ink });
  const pt = Math.round(pw * 0.08), l2 = bigLine(theme, B.line, B.lineHtml, pw - 2 * pt - 8, { max: Math.round(pw * 0.145), min: 14, maxLines: 5 });
  s += t(P, { id: 'text-b', f: 'd', x: px + pt, y: py + pt, w: pw - 2 * pt, size: l2.size, line: l2.size, c: TI.ink, html: l2.rows.map(esc).join('<br>') });
  const pm = Math.min(pw - 2 * pt - 8, ph - 2 * pt - l2.rows.length * l2.size - 24);
  s += rect(P, { id: 'box-b', x: px + pt, y: py + ph - pt - pm, w: pm, h: pm, html: markFor(theme, pm, TI.ink, 'ob2') });
  return fwFrame(P, s, { sz: g.lead.size });
}
// a wide page shows the two pieces of artwork themselves, large, flat and named, never a drawing of a street
function sites(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, B = theme.brand, bf = firstColour(theme), TB = tn(bf), text = B.line || B.name, top = g.liveTop - 4, h = g.footY - 52 - top, pw = Math.round(h * 0.7), gap = 24, bw = g.inner - pw - gap, bx = g.col(0), px = bx + bw + gap, pad = 40;
  const others = chapterColours(theme, C.ink, C.paper).filter((c) => contrast(c, bf) >= 1.35 && !losesColour(theme, c)), pc = others.find((c) => oklch(c).c >= 0.04) ?? C.ink, TP = tn(pc);
  let s = rect(P, { x: bx, y: top, w: bw, h, bg: bf }) + rect(P, { x: px, y: top, w: pw, h, bg: pc });
  // the billboard: the line takes the lower two thirds, the mark stands top left
  const mh = 112, l1 = fillText(theme, text, bw - 2 * pad, h - mh - 3 * pad + 8, { max: 168 }), l2 = fillText(theme, text, pw - 2 * 32, h * 0.44, { max: 96 });
  const mk = (w, q, fg, bg, id) => (!theme.logo?.svg && !theme.logo?.image ? theme.hooks.mark(Math.min(w, q), fg, fg, id) : wholeMark(theme, w, q, fg, bg, id).html);
  s += rect(P, { id: 'box', x: bx + pad, y: top + pad, w: 340, h: mh, st: 'line-height:0;', html: `<div data-nocheck>${mk(340, mh, TB.ink, bf, 'ob1')}</div>` });
  s += t(P, { id: 'text', f: 'd', x: bx + pad, y: top + h - pad + 6 - l1.rows.length * l1.line, w: bw - pad, size: l1.size, line: l1.line, c: TB.ink, st: 'white-space:nowrap;', html: l1.rows.map(esc).join('<br>') });
  // the poster: the line at the top, the mark as wide as the sheet allows at the foot
  const mw = pw - 64, q = h - 32 * 2 - l2.rows.length * l2.line - 32;
  s += t(P, { id: 'text-b', f: 'd', x: px + 32, y: top + 28, w: pw - 40, size: l2.size, line: l2.line, c: TP.ink, st: 'white-space:nowrap;', html: l2.rows.map(esc).join('<br>') });
  s += rect(P, { id: 'box-b', x: px + 32, y: top + h - 32 - q, w: mw, h: q, st: 'display:flex;align-items:flex-end;line-height:0;', html: `<div data-nocheck>${mk(mw, q, TP.ink, pc, 'ob2')}</div>` });
  s += t(P, { fixed: true, x: bx, y: top + h + 12, size: 16, line: 24, c: C.ink, h: 'Billboard' }) + t(P, { fixed: true, x: px, y: top + h + 12, size: 16, line: 24, c: C.ink, h: 'Poster' });
  return fwFrame(P, s, { sz: g.lead.size });
}
export function social(theme, size, ctx) {
  if (theme.source) return (kit(theme, size, ctx, theme.ground).g.a4 ? outdoors : sites)(theme, size, ctx);
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, B = theme.brand, y = 96;
  // Two posts when the brand has a before reading: the incident post (the Mark field, Clay) and the fixed one (the Documents field, Sage). One post otherwise.
  const both = !!B.copy.postBefore, gap = a4 ? 24 : 32, pw = a4 ? (both ? Math.floor((g.inner - gap) / 2) : g.span(4)) : 400, ph = Math.round(pw * 1.25), photoH = Math.round(pw * (a4 ? (both ? 0.43 : 0.6) : 0.46));
  const cust = !!theme.source; // a customer's book shows generic round readings and its own name, not Fernhook's 1,840 ms and Site A
  const [rdLabel, rdText0] = B.artefact.slip[3], rdText = cust ? '300 ms' : rdText0, bfText = cust ? '1,200 ms' : B.artefact.slip[0][1];
  const post = ({ x, field, label, text, caption, note, shape, id }) => {
    const T = tn(field), pitch = (pw - 48 - 44) / 2000, base = y + ph - 48, x0 = x + 24, at = (n) => x0 + n * pitch, v = numOf(text), unit = text.replace(/^[\d.,\s]+/, '');
    let s = rect(P, { x, y, w: pw, h: ph, bg: C.paper, bd: 'ink' }) + rect(P, { x, y, w: pw, h: 56, bg: field });
    s += t(P, { id: 'name', f: 'm', x: x + 24, y: y + 8, size: 12, c: T.ink, h: cust ? theme.brand.name : B.artefact.room }) + t(P, { id: 'label', f: 'm', x: x + 24, y: y + 28, size: 12, c: T.quiet, h: label }) + lg(P, 'symbol', { x: x + pw - 24 - 24, y: y + 16, h: 24, fg: C.ink, id: `sp${id}` }); // R5g: the mark (Ink, 24 px, over the 18 px floor) stands for the name
    s += photoSlot(P, { x, y: y + 56, w: pw, h: photoH, id, field, label: `Photo: ${id}`, desk: { shape, hi: field, crop: a4 && !both ? { cx: 440, cy: 215, vw: 400 } : { cx: 400, cy: 200, vw: 520 } } });
    const ny = y + 56 + photoH + (a4 ? 16 : 12);
    s += t(P, { fixed: true, f: 'd', x: x + 24, y: ny, size: g.display(96), line: a4 ? 64 : 96, html: `${fmtN(v)}<span style="font:400 12px ${theme.fonts.mono};letter-spacing:0"> ${unit}</span>` });
    s += t(P, { id: 'caption', x: x + 24, y: ny + (a4 ? 72 : 104), w: pw - 48, size: g.body.size, line: 24, h: caption });
    s += scaleX(P, { x: x0, y: base, from: 0, to: 2000, pitch, T: P.T, step: 100, mid: 500, major: 500, fmt: fmtN });
    s += rect(P, { x: at(v) - 4, y: base - 36, w: 8, h: 36, bg: C.ink }) + t(P, { id: 'text', f: 'm', x: at(v) - 4, base: base - 36 - 12, size: 12, c: 'ink', h: fmtN(v) });
    return s + t(P, { id: 'note', f: 'm', x, y: y + ph + 8, size: 12, c: 'quiet', h: note });
  };
  const ax = a4 ? (both ? g.col(0) + pw + gap : g.col(0)) : g.right - pw;
  let s = post({ x: ax, field: fieldOf(6), label: rdLabel, text: rdText, caption: B.copy.post, note: B.copy.postNote, shape: B.artefact.heat.after, id: 'social-talk' });
  if (both) s += post({ x: a4 ? g.col(0) : ax - gap - pw, field: fieldOf(2), label: B.copy.heat.before, text: bfText, caption: B.copy.postBefore, note: B.copy.postNoteBefore, shape: B.artefact.heat.before, id: 'social-talk-before' });
  const colours = { field: fieldName(theme, 5), open: fieldName(theme, 1) };
  B.copy.postRules.forEach(([title, body], i) => {
    const t2 = fill(body, colours);
    if (!a4) {
      const yy = y + i * 188, rw = both ? ax - gap * 2 - pw - g.col(0) : g.span(7);
      s += clause(P, { x: g.col(0), y: yy, w: rw, no: `${ctx.secNo}.${i + 1}`, title }) + t(P, { id: 'text-b', x: g.col(0), y: yy + 40, w: both ? rw : g.span(5), size: g.lead.size, line: 32, h: t2 });
    } else {
      const yy = y + ph + 48 + i * (both ? 96 : 104);
      s += clause(P, { x: g.col(0), y: yy, w: g.inner, no: `${ctx.secNo}.${i + 1}`, title }) + t(P, { id: 'text-c', x: g.col(0), y: yy + 40, w: g.inner, size: g.lead.size, line: 32, h: t2 });
    }
  });
  if (a4) s += rows(P, both ? { x: g.col(0), y: y + ph + 48 + 3 * 96 + 24, w: g.inner, rows: B.copy.postSpec } : { x: g.col(4), y: y, w: g.span(2), rows: B.copy.postSpec });
  return fwFrame(P, s, { sz: g.lead.size });
}
