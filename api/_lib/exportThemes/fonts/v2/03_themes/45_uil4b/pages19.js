// The palette page, drawn from the person's own colours.
import { t, rect, page, C, contrast } from './tokens.js';
import { faceFor, wrap, measure } from '../../08_v2_book/lib/brand/fit.js';
import { GRID } from './pages12.js';
import { nc, runHead, folio, section, partName, markAt, markModel, titleBlock } from './pages14.js';

export const PAGES = {};

export const LAYOUT = { wide: { W: 1280, H: 720, M: 80, TOP: 160 }, a4: { W: 794, H: 1123, M: 79.4, TOP: 238 } };
// The text on a colour: the brand's dark or light if either reads at 4.5:1, else near-black, near-white, black or white.
export const inkOn = (h) => [C.ink, C.bone, '#111111', '#FAFAFA'].find((c) => contrast(h, c) >= 4.5) || (contrast(h, '#000000') >= contrast(h, '#FFFFFF') ? '#000000' : '#FFFFFF');
// cut, never rounded up
export const ratio = (r) => `${r >= 10 ? (Math.floor(r * 10) / 10).toFixed(1) : (Math.floor(r * 100) / 100).toFixed(2)}:1`;
const toneName = (h) => { const k = inkOn(h); return k === C.ink ? 'Dark' : k === C.bone ? 'Light' : contrast(k, '#000000') < contrast(k, '#FFFFFF') ? 'Black' : 'White'; };
export const reads = (h) => `${toneName(h)} text ${ratio(contrast(h, inkOn(h)))}`;
// the height the credit takes at the page's foot
const FOOT = 22;
// the least height of a row for a colour the kit added
const SLIM = 52;
export const nowrap = 'white-space:nowrap;';
const tabular = 'font-variant-numeric:lining-nums tabular-nums;';
export const linesOf = (th, text, size, w, wt) => (text ? wrap(text, faceFor(th, 'body', wt), size, w * 0.95, 0).length : 0);
const widthOf = (th, text, size, wt) => { const f = faceFor(th, 'body', wt); return measure(text, f, size, 0) * (f.approx ? 0.9 : 1); };
export const line = (P, x, y, w, h, c, o = 1) => rect(P, { x, y, w, h, bg: c, cls: 'hl', st: o < 1 ? `opacity:${o};` : '' });
export const txt = (P, o) => t(P, { id: 'text', f: 'b', wt: 400, ls: 0, ...o });
export const value = (P, o) => t(P, { fixed: true, f: 'm', wt: 400, ls: 0, ...o });

// ============================================================ palette
// Column widths in modules by share, none under `min`.
function snap(shares, total, min) {
  const fixed = shares.map(() => false);
  if (shares.length * min >= total) return shares.map(() => Math.floor(total / shares.length));
  for (;;) {
    const free = shares.map((_, i) => i).filter((i) => !fixed[i]), rem = total - (shares.length - free.length) * min, sum = free.reduce((a, i) => a + shares[i], 0);
    const ideal = (i) => (sum > 0 ? (rem * shares[i]) / sum : rem / free.length);
    const low = free.filter((i) => ideal(i) < min);
    if (low.length && low.length < free.length) { low.forEach((i) => { fixed[i] = true; }); continue; }
    const w = shares.map((_, i) => (fixed[i] ? min : Math.floor(ideal(i))));
    w[0] += total - w.reduce((a, b) => a + b, 0);
    return w;
  }
}

PAGES.palette = page((P, g, ctx, th) => {
  const a4 = g.a4, { W, H, M, TOP } = LAYOUT[a4 ? 'a4' : 'wide'], G = GRID[a4 ? 'a4' : 'wide'], mark = markModel(th);
  const own = !!th.source;
  const jobOf = (c) => (own ? c.role || '' : (th.rules.colours.find((r) => r.name === c.name && r.of == null)?.job ?? c.role) || '');
  const all = (th.allColours || th.colours).map((c, i) => ({ ...c, hex: String(c.hex).toUpperCase(), share: Number(c.share) || 0, i }));
  // the person's colours, largest first; the ones the kit added follow as slim rows that hold no share
  const mine = all.filter((c) => !c.added).sort((x, y) => y.share - x.share || x.i - y.i), extra = all.filter((c) => c.added);
  const n = mine.length, nl = n <= 4 ? n : n <= 7 ? 4 : 3, lead = mine.slice(0, nl), more = mine.slice(nl), rest = [...more, ...extra];
  const full = H - TOP;
  // the sizes of the stacked blocks' own lines; a name too long for one line at 16 makes its block taller
  const stackNeed = (c) => {
    const lines = widthOf(th, c.name, 16, 600) > 440 ? 2 : 1;
    return Math.max(jobOf(c) ? 164 : 150, 20 + 34 + lines * 24 + 24 + 18 + (jobOf(c) ? 18 : 0) + 8);
  };
  const stack = !a4 && n <= 7 && more.length > 0 && more.reduce((a, c) => a + stackNeed(c), 0) + extra.length * SLIM + (extra.length ? FOOT : 0) <= full;
  const beside = !a4 && more.length > 0;
  const mods = a4 ? 10 : !beside ? 16 : stack ? 10 : 8;
  // the height of a slim row: the smallest a row may be on this page
  const slim = more.length
    ? Math.min(SLIM, (a4 ? full - 357 : full) / rest.length)
    : full - 56 * extra.length >= 360 ? 56 : SLIM;
  const widths = snap(lead.map((c) => c.share), mods, 2);
  const LH = a4 ? (more.length ? 357 : full - slim * extra.length) : beside ? full : full - slim * extra.length;
  const RX = beside ? mods * M : 0, RY = beside ? TOP : TOP + LH, RW = W - RX;
  // a narrow side pane sets its slim rows from its left edge; the last row beside the columns keeps a strip clear under its text for the credit
  const narrow = RW < 640, foot = beside && extra.length ? FOOT : 0;

  // columns, set from the bottom edge up: the hexes sit on one line, and so do the shares
  const boxes = []; { let x = 0; lead.forEach((c, i) => { const w = i === nl - 1 ? (beside ? RX : W) - x : widths[i] * M; boxes.push({ c, x, w }); x += w; }); }
  const nameZ = a4 ? 19 : 22, nameL = a4 ? 24 : 28, hexZ = a4 ? 16 : 18, readZ = a4 ? 14 : 15, readL = a4 ? 18 : 20;
  const pad = a4 ? (rest.length ? 18 : 44) : LH < 380 ? 18 : 44;
  // one size for every column's name: the largest at which they all fit one line, never under 16
  let size = nameZ;
  while (size > 16 && boxes.some((b) => widthOf(th, b.c.name, size, 600) > b.w - 32)) size -= 1;
  const nameOf = (b) => {
    const two = widthOf(th, b.c.name, size, 600) > b.w - 32;
    return { size, l: size === nameZ ? nameL : size + 6, n: two ? Math.max(2, linesOf(th, b.c.name, size, b.w - 32, 600)) : 1 };
  };
  const names = boxes.map(nameOf), nameH = Math.max(0, ...names.map((f) => f.n * f.l));
  let jobN = Math.max(0, ...boxes.map((b) => linesOf(th, jobOf(b.c), readZ, b.w - 32, 400)));
  const under = () => 24 + readL + (jobN ? 6 + jobN * readL : 0);
  // a description prints whole or not at all: the columns drop theirs together when it would run into the mark
  const shareMax = a4 ? 54 : 74, markEnd = TOP + 28 + (a4 ? 48 : 60);
  if (TOP + LH - pad - under() - nameH - 6 - shareMax < markEnd + 8) jobN = 0;
  const hexY = TOP + LH - pad - under();
  const withMark = hexY - nameH - 6 - shareMax >= markEnd + 4;
  // every share stands on one baseline, 12 above the top of the names' capitals, whatever its size
  const face = faceFor(th, 'body', 600).font, em = face?.unitsPerEm || 1;
  const mid = face ? (face.ascender + face.descender) / 2 / em : 0.36, cap = (face?.tables?.os2?.sCapHeight || 0.7 * em) / em;
  const base = hexY - nameH + names[0].l / 2 + (mid - cap) * size - 12;

  let body = '';
  boxes.forEach(({ c, x, w }, i) => {
    const ink = inkOn(c.hex), wide = w > 240, z = wide ? (a4 ? 52 : 72) : a4 ? 40 : 48, zl = wide ? shareMax : a4 ? 42 : 50;
    const f = names[i], nameY = hexY - nameH;
    body += rect(P, { x, y: TOP, w: w + 1, h: LH + 1, bg: c.hex });
    if (withMark) body += nc(markAt(P, th, mark, x + 20, TOP + 28, Math.min(a4 ? 48 : 60, ((w - 32) * mark.bbox.h) / mark.bbox.w), ink, 'p' + i));
    body += t(P, { fixed: true, f: 'b', x: x + 20, y: Math.round(base - zl / 2 - mid * z), size: z, line: zl, wt: 600, ls: -0.02, c: ink, h: `${c.share}%`, st: nowrap + tabular });
    const nw = f.n > 1 ? Math.min(w - 32, Math.ceil(widthOf(th, c.name, f.size, 600) * 0.85)) : w - 32;
    body += txt(P, { id: 'name', x: x + 20, y: nameY, w: nw, size: f.size, line: f.l, wt: 600, c: ink, h: c.name, st: f.n > 1 ? 'overflow-wrap:anywhere;' : nowrap });
    let y = hexY;
    body += value(P, { x: x + 20, y, size: hexZ, line: 24, c: ink, h: c.hex }); y += 24;
    body += txt(P, { id: 'reads', fixed: true, x: x + 20, y, size: readZ, line: readL, c: ink, h: reads(c.hex), st: nowrap + tabular }); y += readL;
    if (jobN && jobOf(c)) body += txt(P, { id: 'job', x: x + 20, y: y + 6, w: w - 32, size: readZ, line: readL, c: ink, h: jobOf(c), st: 'text-wrap:pretty;' });
    if (contrast(c.hex, C.bone) < 1.5) body += line(P, x, TOP, w, 1, C.hair);
    if (i && contrast(c.hex, boxes[i - 1].c.hex) < 1.5) body += line(P, x, TOP, 1, LH, ink, 0.25);
  });

  // rows (or, for five to seven colours at 16:9, stacked blocks): the person's rows keep a minimum and share the rest by use,
  // the added ones stay slim at the end
  let end = boxes.at(-1).c;
  if (rest.length) {
    const room = H - RY, avg = room / rest.length, forMore = room - slim * extra.length - foot;
    const least = stack ? 0 : Math.min(avg, Math.max(46, avg * 0.7));
    const mins = more.map((c) => (stack ? stackNeed(c) : least));
    const spare = forMore - mins.reduce((a, b) => a + b, 0), used = more.reduce((a, c) => a + c.share, 0), edge = [RY];
    rest.forEach((c, i) => edge.push(edge.at(-1) + (i < more.length ? mins[i] + (used ? (spare * c.share) / used : spare / more.length) : slim + (i === rest.length - 1 ? foot : 0))));
    const big = avg >= 120, mid = avg >= 70, zs = big ? 44 : mid ? 34 : 30, zn = big ? 24 : mid ? 20 : 19, zj = mid ? 16 : 14, hz = big ? 20 : 18, sl = zs + 4, jl = zj + 4;
    rest.forEach((c, i) => {
      const y0 = Math.round(edge[i]), tall = Math.round(edge[i + 1]) - y0, h = tall - (i === rest.length - 1 ? foot : 0), ink = inkOn(c.hex), job = jobOf(c), block = stack && !c.added;
      body += rect(P, { x: RX, y: y0, w: RW, h: tall + 1, bg: c.hex });
      const share = (y) => (c.added ? '' : t(P, { fixed: true, f: 'b', x: RX + 20, y, size: zs, line: sl, wt: 600, ls: -0.02, c: ink, h: `${c.share}%`, st: nowrap + tabular }));
      const hexAt = (x, y) => value(P, { x, y, size: hz, line: 24, c: ink, h: c.hex }) + txt(P, { id: 'reads', fixed: true, x, y: y + 24, size: zj, line: jl, c: ink, h: reads(c.hex), st: nowrap + tabular });
      // a long name steps down to 16, then takes two lines
      const fit = (width) => {
        // the added rows share one size
        const group = c.added ? extra : [c];
        let size = zn;
        while (size > 16 && group.some((o) => widthOf(th, o.name, size, 600) > width)) size -= 1;
        return { size, l: size + 4, n: widthOf(th, c.name, size, 600) > width ? 2 : 1 };
      };
      const name = (x, y, width, f) => {
        const long = f.n > 1;
        const clamp = 'display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere;';
        const tagX = x + (long ? width : widthOf(th, c.name, f.size, 600)) + 10;
        return txt(P, { id: 'name', x, y, ...(long ? { w: Math.min(width, Math.ceil(widthOf(th, c.name, f.size, 600) * 0.85)) } : {}), size: f.size, line: f.l, wt: 600, c: ink, h: c.name, st: long ? clamp : nowrap })
          + (c.added ? rect(P, { x: tagX, y: y + (f.l - 20) / 2, w: 120, h: 20, cls: 'added added-start', st: `color:${ink};font-family:${th.fonts.body};` }) : '');
      };
      if (block) {
        const width = RW - 40, f = fit(width);
        let y = y0 + 20;
        body += share(y); y += sl;
        body += name(RX + 20, y, width, f); y += f.n * f.l;
        body += hexAt(RX + 20, y); y += 24 + jl;
        if (job && linesOf(th, job, zj, width, 400) === 1 && y + jl <= y0 + h) body += txt(P, { id: 'job', x: RX + 20, y, size: zj, line: jl, c: ink, h: job, st: nowrap });
      } else {
        const nx = RX + (narrow || !more.length ? 20 : big ? 130 : 108), hx = RX + (a4 ? 530 : narrow ? RW - 150 : RW > 1000 ? 560 : 406), width = hx - 16 - nx - (c.added ? 122 : 0);
        const f = fit(width);
        const jobFits = job && linesOf(th, job, zj, hx - 16 - nx, 400) === 1 && f.n * f.l + jl <= h - 4;
        const y = y0 + (h - f.n * f.l - (jobFits ? jl : 0)) / 2;
        body += share(y0 + (h - sl) / 2) + name(nx, y, width, f) + hexAt(hx, y0 + (h - 24 - jl) / 2);
        if (jobFits) body += txt(P, { id: 'job', x: nx, y: y + f.n * f.l, size: zj, line: jl, c: ink, h: job, st: nowrap });
      }
      const up = i ? rest[i - 1].hex : beside ? C.bone : lead[0].hex;
      if (contrast(c.hex, up) < 1.5) body += line(P, RX, y0, RW, 1, ink, 0.25);
      end = c;
    });
  }

  const title = titleBlock(P, th, ctx.title, g, G, a4 ? 107 : 97, W - 2 * M);
  body += runHead(P, th, G, { part: partName(ctx), c: C.ink, c2: C.t3 }) + title.html;
  body += folio(P, ctx, G, inkOn(end.hex), 20);
  return section(g, ctx, C.bone, C.ink, body);
}, 'bone');
