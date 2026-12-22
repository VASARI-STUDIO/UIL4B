// Fieldwork R5d: assets (6.6), the page that shows the seven tools no other Free page shows: Icon, Emoji, 3D, Gradient, Alt text, Aspect ratio, File converter.
// Fieldwork's own language: ruled clauses (a 1 px Ink rule, the number in mono, the title in 12 / 500), flat modules, square corners, no box round a demo.
// One module is filled with the chapter field (Icon). 16:9 is three columns of stacked modules; A4 is two columns and the converter across the page.
// A customer's book (theme.source) draws the customer's mark, field colours, status tokens and name: nothing on this page is Fernhook's.
import { rect, t, hr, kit, C, tn, clause, fwFrame, fieldList, markFor } from './tokens.js';
import { ramp } from '../../08_v2_book/lib/tones.js';
import { deskSvg, fieldName } from './pages4.js';

const glyph = (k, c) => ({
  ok: `<path d="M14 25l7 7 14-15" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
  late: `<circle cx="24" cy="24" r="14" fill="none" stroke="${c}" stroke-width="3"/><path d="M24 15v9l6 4" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
  bad: `<path d="M24 12v14" fill="none" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/><circle cx="24" cy="35" r="2.25" fill="${c}"/>`,
})[k];
const wOf = (svg, h) => parseFloat((/width="([\d.]+)"/.exec(svg) || [0, h])[1]);

export function assets(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, src = !!theme.source, name = theme.brand.name, R = theme.roles.light, mono = theme.fonts.mono;
  const gap = 16, mw = a4 ? g.span(3) : g.span(4), X = a4 ? [g.col(0), g.col(3)] : [g.col(0), g.col(4), g.col(8)];
  // [key, number, title, caption, column, y, h, filled]
  const L = a4
    ? { icon: [0, 96, 248], emoji: [1, 96, 248], d3: [0, 360, 208], gradient: [1, 360, 208], alt: [0, 584, 248], aspect: [1, 584, 248], convert: [0, 848, 192] }
    : { icon: [0, 96, 256], emoji: [0, 368, 280], d3: [1, 96, 296], gradient: [1, 408, 240], alt: [2, 96, 176], aspect: [2, 288, 168], convert: [2, 472, 176] };
  const words = src ? ['Done', 'Late', 'Failed'] : ['Delivered', 'Late', 'Failed'];
  const MODS = [
    ['icon', 'Icon', 'App icon, 1024 px square, shown at 96, 48 and 24.', true],
    ['emoji', 'Emoji', 'One emoji for each status, always beside the word.'],
    ['d3', '3D', 'The mark with a solid side. Flat fills, never shaded.'],
    ['gradient', 'Gradient', 'No gradients. A blend is seven hard steps.'],
    ['alt', 'Alt text', 'Say what the picture shows, then stop.'],
    ['aspect', 'Aspect ratio', 'Drawn to scale: a square, the post and the page.'],
    ['convert', 'File converter', 'Draw once, then convert for each place it goes.'],
  ];
  let s = '';
  const fieldOne = fieldList()[0];
  const demos = {
    icon: (z, T, bg) => {
      let x = z.x; const base = z.y + Math.round((z.h + 96) / 2) - 12;
      [96, 48, 24].forEach((h) => {
        const m = Math.round(h * 0.6), mk = markFor(theme, m, bg, 'ic' + h), o = Math.round((h - wOf(mk, m)) / 2);
        s += rect(P, { id: 'box', x, y: base - h, w: h, h, bg: T.ink, html: `<div class="a" data-nocheck style="left:${o}px;top:${Math.round((h - m) / 2)}px">${mk}</div>` });
        s += t(P, { id: 'text', f: 'm', x, y: base + 8, size: 12, c: T.ink, h: String(h) });
        x += h + 24;
      });
    },
    emoji: (z, T) => {
      const tok = [[R.success, 'ok', 'Success'], [R.warning, 'late', 'Warning'], [R.danger, 'bad', 'Danger']];
      tok.forEach(([bg, k, role], i) => {
        const gl = tn(bg).ink, tile = `<svg width="48" height="48" viewBox="0 0 48 48">${glyph(k, gl)}</svg>`;
        if (a4) {
          const cw = Math.floor(z.w / 3), x = z.x + i * cw, y = z.y + Math.round((z.h - 100) / 2);
          s += rect(P, { id: 'box-b', x, y, w: 48, h: 48, bg, html: tile }) + t(P, { id: 'text-b', x, y: y + 56, size: 16, line: 24, wt: 500, h: words[i] }) + t(P, { id: 'text-c', f: 'm', x, y: y + 80, size: 12, c: T.quiet, h: role });
        } else {
          const y = z.y + Math.round((z.h - 192) / 2) + i * 72;
          s += rect(P, { id: 'box-c', x: z.x, y, w: 48, h: 48, bg, html: tile }) + t(P, { id: 'text-d', x: z.x + 72, y: y + 2, size: 16, line: 24, wt: 500, h: words[i] }) + t(P, { id: 'text-e', f: 'm', x: z.x + 72, y: y + 28, size: 12, c: T.quiet, h: role });
        }
      });
    },
    d3: (z, T) => {
      // the mark drawn once and stacked 1 px at a time to the lower right: a solid side in the quiet tone, the face in Ink
      const mh = Math.min(z.h - 40, a4 ? 112 : 136), depth = Math.round(mh * 0.12), probe = markFor(theme, mh, C.ink, 'x3p'), mwid = wOf(probe, mh);
      const x0 = z.x + Math.round((z.w - mwid - depth) / 2), y0 = z.y + Math.round((z.h - mh - depth) / 2);
      for (let i = depth; i >= 0; i--) {
        const fg = i === 0 ? C.ink : P.T.quiet;
        s += `<div class="a" data-nocheck style="left:${x0 + i}px;top:${y0 + i}px;width:${mwid}px;height:${mh}px">${markFor(theme, mh, fg, 'x3' + i)}</div>`;
      }
    },
    gradient: (z, T) => {
      // seven hard steps from the first field (its own colour, the base of its ramp) down to Ink: nothing is blended; a dark field starts a few steps lighter so there are seven
      const R10 = ramp(fieldOne), start = Math.min(R10.best, 4), all = [...R10.steps.slice(start).map((x) => x.hex), C.ink];
      const seq = Array.from({ length: 7 }, (_, i) => all[Math.round((i * (all.length - 1)) / 6)]), bh = Math.min(a4 ? 88 : 120, z.h - 32), bw = Math.floor(z.w / 7);
      seq.forEach((hex, i) => { s += rect(P, { x: z.x + i * bw, y: z.y, w: i === 6 ? z.w - 6 * bw : bw, h: bh, bg: hex }); });
      const bi = Math.max(0, seq.indexOf(fieldOne.toUpperCase())), bx = z.x + bi * bw, from = `${fieldName(theme, 0)} ${fieldOne.toUpperCase()}`, to = `Ink ${C.ink.toUpperCase()}`;
      const wide = src && bx + 7.3 * (from.length + to.length + 2) > z.x + z.w, fx = wide ? Math.min(bx, z.x + z.w - 7.3 * from.length) : bx;   // two labels that would meet take a line each
      s += t(P, { fixed: true, f: 'm', x: fx, y: z.y + bh + (wide ? 2 : 8), size: 12, c: T.quiet, h: from }) + t(P, { id: 'ink', f: 'm', right: z.x + z.w, y: z.y + bh + (wide ? 17 : 8), size: 12, c: T.quiet, h: to });
    },
    alt: (z, T) => {
      const th = Math.min(96, z.h), tw = src ? th : Math.round(th * 1.25), y = z.y + Math.round((z.h - th) / 2);
      if (src) {
        const m = Math.round(th * 0.5), mk = markFor(theme, m, P.ground, 'alt');
        s += rect(P, { id: 'box-d', x: z.x, y, w: th, h: th, bg: C.ink, html: `<div class="a" data-nocheck style="left:${Math.round((th - wOf(mk, m)) / 2)}px;top:${Math.round((th - m) / 2)}px">${mk}</div>` });
      } else {
        s += rect(P, { id: 'box-e', x: z.x, y, w: tw, h: th, st: 'overflow:hidden', bd: 'ink', html: deskSvg(tw, th, theme.brand.artefact.heat.after, { cx: 400, cy: 200, vw: 520 }) });
      }
      s += t(P, { id: 'text-f', f: 'm', x: z.x + tw + 16, y, w: z.w - tw - 16, size: 12, line: 16, ...(src ? { st: 'overflow-wrap:anywhere;' } : {}), h: src ? `alt="${name} mark."` : 'alt="The on-call desk in Collingwood: a window, a monitor showing the delivery heatmap, a mug."' });
    },
    aspect: (z, T) => {
      // one height, three widths: 1:1, 4:5 and 16:9 to scale, each named inside and sized under
      const h = Math.min(a4 ? 72 : 64, z.h - 28); let x = z.x;
      [['1:1', 1, '1080 x 1080'], ['4:5', 0.8, '1080 x 1350'], ['16:9', 16 / 9, '1920 x 1080']].forEach(([n, r, px]) => {
        const w = Math.round(h * r);
        s += rect(P, { id: 'box-f', x, y: z.y, w, h, bg: C.sage, bd: 'ink', html: `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font:12px ${mono};color:${tn(C.sage).ink}">${n}</div>` });
        s += t(P, { id: 'text-g', f: 'm', x, y: z.y + h + 8, size: 12, c: T.quiet, h: a4 && w < 90 ? px.split(' ')[0] : px });
        x += (a4 ? w : Math.max(w, 100)) + 16;
      });
    },
    convert: (z, T) => {
      const c = [0, Math.round(z.w * (a4 ? 0.3 : 0.28)), Math.round(z.w * (a4 ? 0.62 : 0.6))];
      ['From', 'To', 'Used for'].forEach((h, i) => { s += t(P, { id: 'text-h', f: 'm', x: z.x + c[i], y: z.y, size: 12, c: T.quiet, h }); });
      [['mark.svg', 'PNG, 1024 px', 'App icon'], ['post.png', 'WebP', 'Web and feed'], ['font.woff', 'TTF', 'Desktop documents']].forEach((r, i) => {
        const ry = z.y + 20 + i * (a4 ? 28 : 26);
        s += hr(P, z.x, ry, z.w, T.hair);
        r.forEach((v, j) => { s += t(P, { id: 'text-i', f: j < 2 ? 'm' : 'b', x: z.x + c[j], y: ry + 8, w: z.w - c[j], size: 12, h: v }); });
      });
    },
  };
  let n = 0;
  MODS.forEach(([key, title, caption, filled]) => {
    const [col, my, mh] = L[key], mx = X[col], w = key === 'convert' && a4 ? g.inner : mw, pi = filled ? 16 : 0, bg = filled ? C.sage : null, T = filled ? tn(C.sage) : P.T;
    n += 1;
    if (filled) s += rect(P, { x: mx, y: my, w, h: mh, bg });
    const lines = Math.ceil((caption.length * 6.4) / (w - 2 * pi)), cy = my + mh - pi - 16 * lines;
    s += clause(P, { x: mx + pi, y: my + pi, w: w - 2 * pi, no: `${ctx.secNo}.${n}`, title, T, rc: T.ink });
    demos[key]({ x: mx + pi, y: my + pi + 56, w: w - 2 * pi, h: cy - 8 - (my + pi + 56) }, T, bg);
    s += t(P, { id: 'caption', x: mx + pi, y: cy, w: w - 2 * pi, size: 12, line: 16, c: T.quiet, h: caption });
  });
  return fwFrame(P, s);
}
