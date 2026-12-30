// The colours page: each of the person's colours is a block as big as its share. Also the text helpers it shares with pages20.js.
import { t, rect, page, C, contrast } from './tokens.js';
import { faceFor, wrap, measure, widestWord } from '../../08_v2_book/lib/brand/fit.js';
import { GRID } from './pages12.js';
import { oklch, rgbText, cmykText } from '../../08_v2_book/lib/tones.js';
import { folio, section } from './pages14.js';

export const PAGES = {};

// The text on a colour: the brand's dark or light if either reads at 4.5:1, else black or white.
export const inkOn = (h) => [C.ink, C.bone].find((c) => contrast(h, c) >= 4.5) || (contrast(h, '#000000') >= contrast(h, '#FFFFFF') ? '#000000' : '#FFFFFF');
// cut, never rounded up
export const ratio = (r) => `${r >= 10 ? (Math.floor(r * 10) / 10).toFixed(1) : (Math.floor(r * 100) / 100).toFixed(2)}:1`;
export const reads = (h) => { const k = inkOn(h); return `${k === C.ink ? 'Dark' : k === C.bone ? 'Light' : k === '#000000' ? 'Black' : 'White'} text ${ratio(contrast(h, k))}`; };

// ---- text set in the page's own flow. With `w` it wraps there; without, it stays on one line.
export const p = (P, c, size, line, h, o = {}) => t(P, { id: 'text', f: 'b', wt: 400, ls: 0, x: 0, y: 0, c, size, line, h, ...o, st: `position:static;flex:none;${o.st || ''}` });
export const val = (P, c, size, line, h, o = {}) => p(P, c, size, line, h, { id: undefined, fixed: true, f: 'm', ls: -0.02, ...o });
export const calc = (P, c, size, line, h, o = {}) => p(P, c, size, line, h, { id: undefined, fixed: true, ...o });
const EDGE = 0.97;
export const wide = (th, text, size, wt = 400, role = 'body') => measure(text, faceFor(th, role, wt), size, 0);
// the largest of `sizes` that holds the text in `max` lines with every word whole
export function fit(th, text, w, sizes, { wt = 600, max = 2, role = 'body' } = {}) {
  const face = faceFor(th, role, wt), n = (s) => wrap(text, face, s, w * EDGE, 0).length;
  const size = sizes.find((s) => widestWord(text, face, s, 0) <= w * EDGE && n(s) <= max) || sizes.at(-1);
  return { size, n: n(size), st: size === sizes.at(-1) ? 'overflow-wrap:anywhere;' : '' };
}
// one line: the size steps down until the text fits
export const one = (th, text, w, size, wt = 400) => { let s = size; while (s > 11 && wide(th, text, s, wt) > w) s -= 1; return s; };
export const title = (P, th, c, text, w, z, max = 3) => {
  const f = fit(th, text, w, [z, z - 4, z - 8, z - 12, 24, 20], { wt: th.type.displayWeight, max, role: 'display' });
  return { n: f.n, l: f.size + 4, html: p(P, c, f.size, f.size + 4, text, { id: 'title', f: 'd', wt: th.type.displayWeight, ls: -0.015, w, st: `text-wrap:balance;${f.st}` }) };
};
// the brand's name: one line, or as many as it needs at 16, always whole
export const kickFit = (th, w) => { const f = fit(th, th.brand.name, w, [18, 16], { max: 1 }), one = f.n === 1; return one ? { ...f, st: '', line: 24, h: 24 } : { ...f, line: 20, h: f.n * 20 }; };
export const kick = (P, th, c, w) => { const f = kickFit(th, w); return calc(P, c, f.size, f.line, th.brand.name, { id: 'all.name', fixed: false, wt: 600, w, st: f.st }); };
// where the Free credit sits on a page drawn on its own; CREDIT_W is the room the brand's name leaves it
export const CREDIT_W = 140;
export const creditAt = (html, at) => html.replace('style="', `style="${Object.entries({ bottom: 'auto', ...at }).map(([k, v]) => `--credit-${k}:${v === 'auto' ? v : `${v}px`};`).join('')}`);
export const col = (html, st = '') => `<div style="display:flex;flex-direction:column;${st}">${html}</div>`;
// a coloured area with its text inside a padding
export const area = (P, b, html, pad, st = 'flex-direction:column;justify-content:space-between;') => rect(P, { x: b.x, y: b.y, w: b.w, h: b.h, bg: b.hex, html: `<div style="box-sizing:border-box;height:100%;padding:${pad};display:flex;${st}">${html}</div>`, st: 'overflow:hidden;' });
// a quiet line wherever two neighbours are too close to tell apart: as light as each other, and the same hue
const sameHue = (a, b) => { const [p, q] = [a, b].map((x) => { const o = oklch(x), r = (o.h * Math.PI) / 180; return [o.c * Math.cos(r), o.c * Math.sin(r)]; }); return Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.05; };
export function seams(P, boxes, least = 1.12) {
  let out = '';
  for (const a of boxes) for (const b of boxes) {
    if (a === b || contrast(a.hex, b.hex) >= least || !sameHue(a.hex, b.hex)) continue;
    const x0 = Math.max(a.x, b.x), x1 = Math.min(a.x + a.w, b.x + b.w), y0 = Math.max(a.y, b.y), y1 = Math.min(a.y + a.h, b.y + b.h), st = 'opacity:.25;';
    if (a.x + a.w === b.x && y1 > y0) out += rect(P, { x: b.x, y: y0, w: 1, h: y1 - y0, bg: inkOn(b.hex), cls: 'hl', st });
    if (a.y + a.h === b.y && x1 > x0) out += rect(P, { x: x0, y: b.y, w: x1 - x0, h: 1, bg: inkOn(b.hex), cls: 'hl', st });
  }
  return out;
}

// `total` shared by weight, in whole pixels, none under its minimum
function spread(total, weights, mins) {
  const need = mins.reduce((a, b) => a + b, 0);
  let size = mins.map((m) => (m * total) / need);
  if (need < total) {
    const held = weights.map(() => false);
    for (;;) {
      const free = weights.reduce((a, w, i) => a + (held[i] ? 0 : w), 0) || 1, room = total - mins.reduce((a, m, i) => a + (held[i] ? m : 0), 0);
      size = weights.map((w, i) => (held[i] ? mins[i] : (room * w) / free));
      const low = size.findIndex((s, i) => !held[i] && s < mins[i] - 0.01);
      if (low < 0) break;
      held[low] = true;
    }
  }
  let at = 0, last = 0;
  return size.map((s, i) => { at += s; const to = i === size.length - 1 ? total : Math.round(at), out = to - last; last = to; return out; });
}

// ============================================================ palette
const WORDS = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
const NAMES = [26, 24, 22, 20, 18, 16];

PAGES.palette = page((P, g, ctx, th) => {
  const a4 = g.a4, W = g.w, H = g.h, side = a4 ? 32 : 28, foot = a4 ? 88 : 72;
  const jobOf = (c) => String((th.source ? c.role : th.rules.colours.find((r) => r.name === c.name && r.of == null)?.job ?? c.role) || '').trim().replace(/\.$/, '');
  const all = (th.allColours || th.colours).map((c, i) => ({ name: c.name, hex: String(c.hex).toUpperCase(), sh: Number(c.share) || 0, part: c.part, added: c.added, job: jobOf(c), i }));
  const set = all.filter((c) => !c.added).sort((x, y) => y.sh - x.sh || x.i - y.i), n = set.length;
  // the shares as whole numbers give the largest what is left over, so equal parts are read from the parts themselves
  const parts = set.map((c) => c.part ?? c.sh / 100), equal = n > 1 && Math.max(...parts) - Math.min(...parts) < 0.008;
  if (equal) set.forEach((c) => { c.sh = 100 / n; });
  // one colour chosen: the page shows it large, and the text and page colours the kit adds beside it at a real size
  const lone = n === 1 && !a4 ? [[th.pal?.ink?.hex, 'Text and lines'], [th.pal?.ground?.hex, 'Most pages']].flatMap(([hex, job]) => { const c = all.find((x) => x.added && x.hex === String(hex).toUpperCase()); return c ? [{ ...c, job, sh: 20 }] : []; }) : [];
  const first = set[0], rest = equal ? set : lone.length ? lone : set.slice(1), even = rest.every((c) => c.sh === rest[0].sh), figure = !equal && !even;
  const band = equal ? (a4 ? 176 : 128) : 0, h = H - foot - band, head = n === 1 ? 'Our colour' : equal ? 'Our colours, in equal parts' : even && n > 2 ? 'Our colours' : 'Our colours, by share';
  const others = n === 2 ? `The other one takes the rest, about ${Math.round(rest[0].sh)}%.` : `The other ${WORDS[n - 1] || n - 1} share the rest evenly, about ${Math.round(rest[0]?.sh)}% each.`;
  const say = [n > 1 && even ? `${first.sh}% of the design.` : '', first.job ? `${first.job}.` : '', n > 1 && even ? others : ''].filter(Boolean).join(' ');
  let top = 32;
  const boxes = [], ground = C.bone, kw = (w) => (a4 && ctx.single ? w - CREDIT_W : w);
  let body = '';

  // ---- the largest colour holds the title
  const lead = { x: 0, y: 0, hex: first.hex }, ink = inkOn(first.hex);
  const id = (c, k, z, w, max = 2) => { const f = fit(th, c.name, w, [z, z - 4, z - 8, 20, 16], { max }); return { h: f.n * (f.size + 4) + 62, html: p(P, k, f.size, f.size + 4, c.name, { id: 'name', wt: 600, w, st: f.st }) + val(P, k, Math.min(30, z), 38, c.hex) + calc(P, k, one(th, reads(c.hex), w, 18), 24, reads(c.hex)) + (a4 || w < 200 ? '' : [`RGB ${rgbText(c.hex)}`, `CMYK ${cmykText(c.hex)}`].map((q) => val(P, k, w < 240 ? 16 : 18, 24, q)).join('')) }; };
  if (equal) {
    const b = { x: 0, y: 0, w: W, h: band, hex: ground }, k = inkOn(ground), text = `Each colour has an equal share, about ${Math.round(first.sh)}%.`, tw = a4 ? W - 64 : Math.ceil(wide(th, text, 18) * 1.03);
    const hw = a4 ? W - 64 : W - 88 - tw;
    body += area(P, b, col(kick(P, th, k, kw(hw)) + `<div style="height:12px"></div>${title(P, th, k, head, hw, 40, 1).html}`) + p(P, k, 18, 24, text, { w: tw, fixed: true, id: undefined, st: a4 ? '' : 'text-align:right;' }), `24px ${side}px`, a4 ? 'flex-direction:column;justify-content:space-between;' : 'justify-content:space-between;align-items:flex-end;');
    boxes.push(b);
  } else {
    const gap = '<div style="height:12px"></div>', part = lone.length ? 0.6 : n === 1 ? 1 : first.sh / 100;
    lead.w = a4 ? W : Math.max(n === 1 && !lone.length ? W : 243, Math.round(W * part)); lead.h = a4 ? Math.round(h * part) : h;
    if (a4 && lead.h < 270) {
      top = 24;
      const lw = 418, rw = W - 64 - lw - 32, T = title(P, th, ink, head, lw, 32, 1), who = id(first, ink, 28, rw), f = fit(th, say, lw, [18, 17, 16], { wt: 400, max: 4 });
      lead.h = Math.max(lead.h, 48 + kickFit(th, kw(lw)).h + 12 + T.l + 8 + f.n * 24, 48 + 32 + who.h);
      body += area(P, lead, col(kick(P, th, ink, lw) + gap + T.html + '<div style="height:8px"></div>' + p(P, ink, f.size, 24, say, { fixed: true, id: undefined, w: lw })) + col(who.html, 'justify-content:flex-end;'), '24px 32px', 'gap:32px;');
    } else {
      const lw = lead.w - 2 * side, sw = Math.min(lw, 350), oneLine = a4 && wide(th, say, 18) <= sw, who = id(first, ink, a4 ? 36 : 32, a4 && say ? lw - sw - 32 : lw), T = title(P, th, ink, head, lw, a4 ? 40 : 38);
      const big = figure ? calc(P, ink, 56, 60, `${first.sh}%`, { wt: 600 }) : '';
      if (a4) lead.h = Math.max(lead.h, 64 + 12 + kickFit(th, kw(lw)).h + T.n * T.l + 20 + who.h + (big ? 60 : 0));
      const words = say ? p(P, ink, 18, 24, say, { fixed: true, id: undefined, w: sw, st: `margin-top:16px;${oneLine ? 'text-align:right;' : ''}` }) : '';
      body += area(P, lead, col(kick(P, th, ink, kw(lw)) + gap + T.html) + (a4 ? `<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:32px">${col(big + who.html)}${words}</div>` : col(big + who.html + words)), `${side}px`);
    }
    boxes.push(lead);
  }

  // ---- the rest: a row is as tall as its colours' shares together, a block as wide as its own; very small shares are thin full rows
  if (rest.length) {
    const X0 = equal || a4 ? 0 : lead.w, Y0 = equal ? band : a4 ? lead.h : 0, rw = W - X0, rh = H - foot - Y0;
    const big = rest.filter((c) => c.sh >= 6), thin = rest.filter((c) => c.sh < 6);
    const least = Math.ceil(Math.max(wide(th, 'Light text 15.5:1', 18) * 1.02, 104)) + 2 * side;
    const cols = Math.max(1, Math.min(a4 ? (big.length > 8 ? 3 : 2) : big.length > 9 ? 4 : big.length > 1 ? Math.ceil(big.length / 2) : 1, Math.floor(rw / least))), rows = [];
    for (let i = 0; i < big.length; i += cols) rows.push(big.slice(i, i + cols));
    const laid = rows.map((row) => {
      const ws = spread(rw, row.map((c) => c.sh), row.map(() => Math.min(least, rw / row.length)));
      return row.map((c, i) => {
        const w = ws[i], narrow = w < 250, iw = w - 2 * side, pct = figure ? `${c.sh}%` : '', nw = pct && !narrow ? iw - 12 - Math.ceil(wide(th, pct, 26, 600) * 1.03) : iw;
        const f = fit(th, c.name, nw, NAMES.filter((s) => s <= (narrow ? 22 : 26)));
        const need = 48 + f.n * (f.size + 4) + (pct && narrow ? 30 : 0) + 60 + 4, lines = (z) => (c.job ? wrap(c.job, faceFor(th, 'body', 400), z, iw * EDGE, 0).length : 0);
        return { c, w, iw, nw, narrow, pct, f, need, jobs: c.job ? [[18, 24], [16, 20]].map(([z, l]) => ({ z, l, h: 4 + lines(z) * l })) : [] };
      });
    });
    // a row makes room for its colours' jobs, unless the page has none to give
    const thinH = thin.length * 36, full = laid.map((r) => Math.max(...r.map((q) => q.need + (q.jobs[1]?.h || 0)))), roomy = full.reduce((a, b) => a + b, thinH) <= rh;
    const hs = spread(rh, [...rows.map((r) => r.reduce((a, c) => a + c.sh, 0)), ...thin.map((c) => c.sh)], [...(roomy ? full : laid.map((r) => Math.max(...r.map((q) => q.need)))), ...thin.map(() => 36)]);
    let y = Y0;
    laid.forEach((row, ri) => {
      let x = X0; const tall = hs[ri];
      row.forEach(({ c, w, iw, nw, narrow, pct, f, need, jobs }) => {
        const k = inkOn(c.hex), b = { x, y, w, h: tall, hex: c.hex }, fits = jobs.find((q) => need + q.h <= tall);
        const name = p(P, k, f.size, f.size + 4, c.name, { id: 'name', wt: 600, w: nw, st: f.st }), share = pct ? calc(P, k, narrow ? 22 : 26, 30, pct, { wt: 600 }) : '';
        const top = narrow ? name + share : `<div style="display:flex;justify-content:space-between;gap:12px">${name}${share}</div>`;
        const job = fits ? p(P, k, fits.z, fits.l, c.job, { id: 'job', w: iw, st: 'margin-top:4px;' }) : '';
        const more = !a4 && iw >= 160 && tall >= need + (fits?.h || 0) + 52 ? [`RGB ${rgbText(c.hex)}`, `CMYK ${cmykText(c.hex)}`].map((q) => val(P, k, iw < 190 ? 14 : iw < 240 ? 16 : 18, 24, q)).join('') : '';
        body += area(P, b, col(top + job) + col(val(P, k, narrow ? 24 : 30, 36, c.hex) + more + calc(P, k, one(th, reads(c.hex), iw, 18), 24, reads(c.hex))), `24px ${side}px`);
        boxes.push(b); x += w;
      });
      y += tall;
    });
    // the thin rows keep their figures in columns
    const rz = 18, pw = Math.ceil(wide(th, '88%', rz, 600) * 1.03), hw = 76, tw = Math.ceil(Math.max(...thin.map((c) => wide(th, reads(c.hex), rz)), 0) * 1.03), mw = rw - 2 * side - 60 - pw - hw - tw;
    thin.forEach((c, i) => {
      const k = inkOn(c.hex), b = { x: X0, y, w: rw, h: hs[rows.length + i], hex: c.hex }, z = one(th, c.name, mw, rz, 600);
      body += area(P, b, p(P, k, z, 24, c.name, { id: 'name', wt: 600, w: mw, st: 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' }) + calc(P, k, rz, 24, `${c.sh}%`, { wt: 600, w: pw, st: 'text-align:right;' }) + val(P, k, rz, 24, c.hex, { w: hw, st: 'white-space:nowrap;' }) + calc(P, k, rz, 24, reads(c.hex), { w: tw, st: 'white-space:nowrap;text-align:right;' }), `0 ${side}px`, 'align-items:center;gap:20px;');
      boxes.push(b); y += b.h;
    });
  }

  // ---- the foot: the text and page colours, when the kit had to add them
  const k = inkOn(ground), added = [[th.pal?.ink?.hex, 'Text and lines'], [th.pal?.ground?.hex, 'Most pages']].flatMap(([hex, job]) => { const c = all.find((x) => x.added && x.hex === String(hex).toUpperCase()); return c && !lone.length ? [{ ...c, job }] : []; });
  const f = { x: 0, y: H - foot, w: W, h: foot, hex: ground }, gap = a4 ? 10 : 12, before = a4 ? 14 : 32;
  const both = added.length === 2 ? `${ratio(contrast(added[0].hex, added[1].hex))} together` : '', room = W - side - (a4 && ctx.single ? side : 150) - added.length * (32 + before + 2 * gap);
  let z = 16; while (z > 11 && wide(th, 'Also in use', z) + added.reduce((a, c) => a + Math.max(wide(th, c.name, z, 600) + z * 4.6, wide(th, c.job, z)), 0) > room) z -= 1;
  const entry = (c) => `<i style="flex:none;box-sizing:border-box;width:32px;height:32px;border-radius:50%;margin-left:${before}px;background:${c.hex};${contrast(c.hex, ground) < 1.5 ? `border:1px solid ${k}3D;` : ''}"></i>`
    + col(`<div style="display:flex;gap:4px">${p(P, k, z, 22, c.name, { id: 'name', wt: 600 })}${val(P, k, z, 22, c.hex)}</div>${calc(P, k, z, 22, c.job)}`);
  body += area(P, f, lone.length ? `<div style="display:flex;gap:12px">${calc(P, k, 16, 22, 'Also in use')}${p(P, k, 16, 22, lone.length === 2 ? `${lone[0].name} for text, ${lone[1].name} for pages. Contrast ${ratio(contrast(lone[0].hex, lone[1].hex))}.` : `${lone[0].name}.`, { fixed: true, id: undefined })}</div>` : added.length ? col(calc(P, k, z, 22, 'Also in use') + (both ? calc(P, k, z, 22, both) : '')) + added.map(entry).join('') : '', `0 ${side}px`, `align-items:center;gap:${gap}px;`) + folio(P, ctx, GRID[a4 ? 'a4' : 'wide'], k);
  boxes.push(f);
  const html = section(g, ctx, ground, k, body + seams(P, boxes));
  if (!ctx.single) return html;
  return creditAt(html, a4 ? { top: equal ? 24 : top, right: equal ? 24 : 32 } : { bottom: 24, right: 20 });
}, 'bone');
