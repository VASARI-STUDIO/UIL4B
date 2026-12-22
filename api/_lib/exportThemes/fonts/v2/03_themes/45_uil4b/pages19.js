// The palette page, drawn from the person's own colours.
import { t, rect, page, C, contrast } from './tokens.js';
import { faceFor, wrap, measure } from '../../08_v2_book/lib/brand/fit.js';
import { GRID } from './pages12.js';
import { nc, runHead, folio, section, partName, markAt, markModel, titleBlock } from './pages14.js';

export const PAGES = {};

const LAYOUT = { wide: { W: 1280, H: 720, M: 80, TOP: 160 }, a4: { W: 794, H: 1123, M: 79.4, TOP: 238 } };
// The text on a colour: the brand's dark or light if either reads at 4.5:1, else near-black, near-white, black or white.
const inkOn = (h) => [C.ink, C.bone, '#111111', '#FAFAFA'].find((c) => contrast(h, c) >= 4.5) || (contrast(h, '#000000') >= contrast(h, '#FFFFFF') ? '#000000' : '#FFFFFF');
// cut, never rounded up
const ratio = (r) => `${r >= 10 ? (Math.floor(r * 10) / 10).toFixed(1) : (Math.floor(r * 100) / 100).toFixed(2)}:1`;
const toneName = (h) => { const k = inkOn(h); return k === C.ink ? 'Dark' : k === C.bone ? 'Light' : contrast(k, '#000000') < contrast(k, '#FFFFFF') ? 'Black' : 'White'; };
const reads = (h) => `${toneName(h)} text ${ratio(contrast(h, inkOn(h)))}`;
const nowrap = 'white-space:nowrap;';
const tabular = 'font-variant-numeric:tabular-nums;';
const linesOf = (th, text, size, w, wt) => (text ? wrap(text, faceFor(th, 'body', wt), size, w * 0.95, 0).length : 0);
const widthOf = (th, text, size, wt) => { const f = faceFor(th, 'body', wt); return measure(text, f, size, 0) * (f.approx ? 0.9 : 1); };
const line = (P, x, y, w, h, c, o = 1) => rect(P, { x, y, w, h, bg: c, cls: 'hl', st: o < 1 ? `opacity:${o};` : '' });
const txt = (P, o) => t(P, { id: 'text', f: 'b', wt: 400, ls: 0, ...o });
const value = (P, o) => t(P, { fixed: true, f: 'm', wt: 400, ls: 0, ...o });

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
  const all = (th.allColours || th.colours).map((c, i) => ({ ...c, hex: String(c.hex).toUpperCase(), share: Number(c.share) || 0, i }))
    .sort((x, y) => Number(!!x.added) - Number(!!y.added) || y.share - x.share || x.i - y.i);
  const n = all.length, nl = n <= 4 ? n : n <= 7 ? 4 : 3, lead = all.slice(0, nl), rest = all.slice(nl);
  const mods = a4 ? 10 : !rest.length ? 16 : n <= 7 ? 10 : 8;
  const widths = snap(lead.map((c) => c.share), mods, 2);
  const LH = a4 && rest.length ? 357 : H - TOP, RX = a4 ? 0 : mods * M, RY = a4 ? TOP + LH : TOP, RW = W - RX, stack = !a4 && n <= 7;

  // columns, set from the bottom edge up, so every share sits on one baseline
  const boxes = []; { let x = 0; lead.forEach((c, i) => { const w = i === nl - 1 ? (a4 ? W : rest.length ? RX : W) - x : widths[i] * M; boxes.push({ c, x, w }); x += w; }); }
  const nameZ = a4 ? 19 : 22, nameL = a4 ? 24 : 28, hexZ = a4 ? 16 : 18, readZ = a4 ? 14 : 15, readL = a4 ? 18 : 20, pad = a4 && rest.length ? 18 : 44;
  const nameN = Math.max(...boxes.map((b) => linesOf(th, b.c.name, nameZ, b.w - 32, 600)));
  const tagH = boxes.some((b) => b.c.added) ? 26 : 0;
  let jobN = Math.max(0, ...boxes.map((b) => linesOf(th, jobOf(b.c), readZ, b.w - 32, 400)));
  const under = () => 6 + nameN * nameL + 24 + readL + (jobN ? 6 + jobN * readL : 0) + tagH;
  // a description prints whole or not at all: the columns drop theirs together when it would run into the mark
  const shareMax = a4 ? 54 : 74, markEnd = TOP + 28 + (a4 ? 48 : 60);
  if (TOP + LH - pad - under() - shareMax < markEnd + 8) jobN = 0;
  const nameY = TOP + LH - pad - under() + 6;

  let body = '';
  boxes.forEach(({ c, x, w }, i) => {
    const ink = inkOn(c.hex), wide = w > 240, z = wide ? (a4 ? 52 : 72) : a4 ? 40 : 48, zl = wide ? shareMax : a4 ? 42 : 50, drop = wide ? 0 : a4 ? 4 : 8.5;
    body += rect(P, { x, y: TOP, w: w + 1, h: LH + 1, bg: c.hex });
    const mh = Math.min(a4 ? 48 : 60, ((w - 32) * mark.bbox.h) / mark.bbox.w);
    body += nc(markAt(P, th, mark, x + 20, TOP + 28, mh, ink, 'p' + i));
    body += t(P, { fixed: true, f: 'd', x: x + 20, y: nameY - 6 - zl + drop, size: z, line: zl, wt: 600, ls: -0.02, c: ink, h: `${c.share}%`, st: nowrap + tabular });
    let y = nameY;
    body += txt(P, { id: 'name', x: x + 20, y, w: w - 32, size: nameZ, line: nameL, wt: 600, c: ink, h: c.name }); y += nameN * nameL;
    body += value(P, { x: x + 20, y, size: hexZ, line: 24, c: ink, h: c.hex }); y += 24;
    body += txt(P, { id: 'reads', fixed: true, x: x + 20, y, size: readZ, line: readL, c: ink, h: reads(c.hex), st: nowrap + tabular }); y += readL;
    if (jobN && jobOf(c)) body += txt(P, { id: 'job', x: x + 20, y: y + 6, w: w - 32, size: readZ, line: readL, c: ink, h: jobOf(c), st: 'text-wrap:pretty;' });
    y += jobN ? 6 + jobN * readL : 0;
    if (c.added) body += rect(P, { x: x + 10, y: y + 6, w: w - 20, h: 20, cls: 'added', st: `color:${ink};font-family:${th.fonts.body};` });
    if (contrast(c.hex, C.bone) < 1.5) body += line(P, x, TOP, w, 1, C.hair);
    if (i && contrast(c.hex, boxes[i - 1].c.hex) < 1.5) body += line(P, x, TOP, 1, LH, ink, 0.25);
  });

  // rows (or, for five to seven colours at 16:9, stacked blocks): each keeps a minimum, the rest of the height is shared by use
  let end = boxes.at(-1).c;
  if (rest.length) {
    const room = H - RY, avg = room / rest.length;
    const least = Math.min(avg, stack ? (rest.some(jobOf) ? 164 : 150) : Math.max(46, avg * 0.7));
    const spare = room - least * rest.length, used = rest.reduce((a, c) => a + c.share, 0), edge = [RY];
    rest.forEach((c) => edge.push(edge.at(-1) + least + (used ? (spare * c.share) / used : spare / rest.length)));
    const big = avg >= 120, mid = avg >= 70, zs = big ? 44 : mid ? 34 : 30, zn = big ? 24 : mid ? 20 : 19, zj = big ? 16 : 14, hz = big ? 20 : 18, sl = zs + 4, jl = zj + 4;
    rest.forEach((c, i) => {
      const y0 = Math.round(edge[i]), h = Math.round(edge[i + 1]) - y0, ink = inkOn(c.hex), job = jobOf(c);
      body += rect(P, { x: RX, y: y0, w: RW, h: h + 1, bg: c.hex });
      const share = (y) => t(P, { fixed: true, f: 'd', x: RX + 20, y, size: zs, line: sl, wt: 600, ls: -0.02, c: ink, h: `${c.share}%`, st: nowrap + tabular });
      const hexAt = (x, y) => value(P, { x, y, size: hz, line: 24, c: ink, h: c.hex }) + txt(P, { id: 'reads', fixed: true, x, y: y + 24, size: zj, line: jl, c: ink, h: reads(c.hex), st: nowrap + tabular });
      // a long name steps down to 16, then takes two lines if the row has room, then ends in an ellipsis; the tag keeps its size
      const fit = (width, height) => {
        let size = zn;
        while (size > 16 && widthOf(th, c.name, size, 600) > width) size -= 1;
        const two = widthOf(th, c.name, size, 600) > width && height >= 2 * (size + 4);
        return { size, l: size + 4, n: two ? 2 : 1 };
      };
      const name = (x, y, width, f) => {
        const clamp = f.n > 1 ? 'display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;' : `${nowrap}overflow:hidden;text-overflow:ellipsis;`;
        const long = widthOf(th, c.name, f.size, 600) > width;
        const tagX = x + (long ? width : widthOf(th, c.name, f.size, 600)) + 10;
        return txt(P, { id: 'name', x, y, ...(long ? { w: width } : {}), size: f.size, line: f.l, wt: 600, c: ink, h: c.name, st: long ? clamp : nowrap })
          + (c.added ? rect(P, { x: tagX, y: y + (f.l - 20) / 2, w: 120, h: 20, cls: 'added added-start', st: `color:${ink};font-family:${th.fonts.body};` }) : '');
      };
      if (stack) {
        const f = fit(RW - 40 - (c.added ? 126 : 0), h - 40 - sl - 24 - jl * 2);
        let y = y0 + 20;
        body += share(y); y += sl;
        body += name(RX + 20, y, RW - 40 - (c.added ? 126 : 0), f); y += f.n * f.l;
        body += hexAt(RX + 20, y); y += 24 + jl;
        if (job && linesOf(th, job, zj, RW - 40, 400) === 1 && y + jl <= y0 + h) body += txt(P, { id: 'job', x: RX + 20, y, size: zj, line: jl, c: ink, h: job, st: nowrap });
      } else {
        const nx = RX + (big ? 130 : 108), hx = RX + (a4 ? 530 : 380), width = hx - 16 - nx - (c.added ? 126 : 0);
        const jobFits = job && linesOf(th, job, zj, hx - 16 - nx, 400) === 1;
        const f = fit(width, h - 4 - (jobFits ? jl : 0));
        const y = y0 + (h - f.n * f.l - (jobFits ? jl : 0)) / 2;
        body += share(y0 + (h - sl) / 2) + name(nx, y, width, f) + hexAt(hx, y0 + (h - 24 - jl) / 2);
        if (jobFits) body += txt(P, { id: 'job', x: nx, y: y + f.n * f.l, size: zj, line: jl, c: ink, h: job, st: nowrap });
      }
      const up = i ? rest[i - 1].hex : a4 ? lead[0].hex : C.bone;
      if (contrast(c.hex, up) < 1.5) body += line(P, RX, y0, RW, 1, ink, 0.25);
      end = c;
    });
  }

  const title = titleBlock(P, th, ctx.title, g, G, a4 ? 107 : 97, W - 2 * M);
  body += runHead(P, th, G, { part: partName(ctx), c: C.ink, c2: C.t3 }) + title.html;
  body += folio(P, ctx, G, inkOn(end.hex), 20);
  return section(g, ctx, C.bone, C.ink, body);
}, 'bone');
