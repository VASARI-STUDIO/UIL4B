// Default page functions of the v2 Book: (theme, size, ctx) => html for one fixed-size page.
// A theme overrides any of them through theme.hooks.pages[id] (and hooks.divider for the six dividers).
import { kit, t, rect, hr, vr, frame, slab, kv, button, pill, logoHtml, logoIn, logo, esc, col } from './blocks.js';
import { pages } from './pagelist.js';
import { tones, textOn, contrast, ratioText, oklch, oklchText, rgbText, cmykText, ramp, verdict, mix } from './tones.js';

const mk = (theme, size, ctx, ground, opts) => kit(theme, size, ctx, ground ?? theme.ground, opts);
const hexOf = (c) => c.hex.toUpperCase();
// Two regions: wide = left cols 0..a-1 and right cols (12-b)..11; A4 = left on top (height lh), right below
function regions(P, a, b, lh = 372) {
  const g = P.g;
  if (!g.a4) return { L: { x: g.col(0), y: g.liveTop, w: g.span(a), h: g.liveBottom - g.liveTop }, R: { x: g.col(12 - b), y: g.liveTop, w: g.span(b), h: g.liveBottom - g.liveTop } };
  return { L: { x: g.col(0), y: g.liveTop, w: g.inner, h: lh }, R: { x: g.col(0), y: g.liveTop + lh + 24, w: g.inner, h: g.liveBottom - g.liveTop - lh - 24 } };
}
const lead = (P) => P.g.lead, body = (P) => P.g.body;
// share of columns per colour by proportion of use: min 2 columns each, 12 in all
function colsByShare(cs) {
  const n = cs.length, rest = 12 - 2 * n, tot = cs.reduce((a, c) => a + c.share, 0);
  const raw = cs.map((c) => (c.share / tot) * rest), k = raw.map(Math.floor);
  let left = rest - k.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r - k[i], i]).sort((a, b) => b[0] - a[0]).slice(0, left).forEach(([, i]) => k[i]++);
  return k.map((v) => v + 2);
}
const colourRows = (c) => [c.role || '', `HEX ${hexOf(c)}`, `RGB ${rgbText(c.hex)}`, `CMYK ${cmykText(c.hex)}`, `OKLCH ${oklchText(c.hex)}`];
const needsEdge = (P, hex) => contrast(hex, P.ground) < 1.3;

export const defaults = {
  // ---------------------------------------------------------------- cover and contents
  cover(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, B = theme.brand;
    let s = logo(P, 'symbol', { x: g.col(0), y: 48, h: 32, fg: P.T.ink, ac: theme.accent });
    s += t(P, { id: 'visual-guidelines', f: 'd', x: g.col(0), base: g.a4 ? 960 : 600, size: g.display(96), line: g.display(96) + 8, lines: 2, w: g.span(g.a4 ? 6 : 9), h: 'Visual guidelines', c: 'ink' });
    return frame(P, s, { head: false, footLine: false });
  },
  contents(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, B = theme.brand, free = ctx.free;
    let s = t(P, { id: 'contents', f: 'd', x: g.col(0), y: 96, size: g.display(64), h: 'Contents' });
    const y0 = g.a4 ? 232 : 200, rh = free ? 32 : g.a4 ? 64 : 48, xr = g.a4 ? g.right : g.col(0) + g.span(6);
    const rows = free ? ctx.list.map((id, i) => ({ no: String(i + 1).padStart(2, '0'), name: pages(theme).TITLES[id] || id, range: String(i + 1), key: '' })) :
      ctx.sections.map((x) => ({ no: String(x.n).padStart(2, '0'), name: x.name, range: x.from === x.to ? `${x.from}` : `${x.from} to ${x.to}`, key: x.key }));
    rows.forEach((r, i) => {
      const y = y0 + i * rh, big = !free;
      s += hr(P, g.col(0), y + rh - 1, xr - g.col(0));
      s += t(P, { id: 'no', f: 'm', x: g.col(0) + (theme.marker && r.key === theme.markerSection ? 12 : 0), base: y + rh / 2 + 4, size: 12, c: 'quiet', h: r.no });
      s += t(P, { id: 'name', f: 'd', x: g.col(g.a4 ? 1 : 1), base: y + rh / 2 + (big ? 8 : 5), size: big ? 24 : 16, line: big ? 32 : 24, wt: 500, ls: 0, c: 'ink', h: r.name });
      s += t(P, { id: 'range', f: 'm', right: xr, base: y + rh / 2 + 4, size: 12, c: 'quiet', h: r.range });
      if (theme.marker && r.key === theme.markerSection) s += rect(P, { x: g.col(0) - 8, y: y + (rh - 24) / 2, w: 4, h: 24, bg: theme.marker });
    });
    const lx = g.a4 ? g.col(0) : g.col(7), ly = g.a4 ? y0 + rows.length * rh + 40 : y0;
    s += t(P, { id: 'contents-lead', x: lx, y: ly, w: g.a4 ? g.inner : g.span(5), size: free ? 16 : lead(P).size, line: free ? 24 : lead(P).line, c: 'ink', h: B.contentsLead });
    return frame(P, s, { head: false, footLine: false });
  },
  // ---------------------------------------------------------------- divider (dark page, the section's page list as sidebar rows)
  divider(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.darkGround), g = P.g;
    const sec = ctx.sections.find((x) => x.n === ctx.secN), rows = sec.ids.filter((x) => !x.startsWith('open-'));
    let s = t(P, { id: 'string-sec-padstart', f: 'm', x: g.col(0), y: 96, size: 12, c: 'quiet', h: String(sec.n).padStart(2, '0') });
    s += t(P, { id: 'name-b', f: 'd', x: g.col(0), base: g.a4 ? 1000 : 600, size: g.display(144), line: g.display(144) + 8, c: 'ink', h: sec.name });
    const b = g.cb(8, 4);
    rows.forEach((id, i) => {
      const y = 96 + i * 36;
      s += hr(P, b.x, y + 35, b.w);
      s += t(P, { id: 'string-ctx-list', f: 'm', x: b.x, base: y + 22, size: 12, c: 'quiet', h: String(ctx.list.indexOf(id) + 1).padStart(2, '0') });
      s += t(P, { id: 'pages-theme-titles', x: b.x + 40, base: y + 22, size: 12, c: 'ink', h: pages(theme).TITLES[id] });
    });
    return frame(P, s, { head: false, footLine: false });
  },
  // ---------------------------------------------------------------- 1 Brand
  who(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, B = theme.brand, { L, R } = regions(P, 5, 6, 360);
    let s = t(P, { id: 'description', x: L.x, y: L.y, w: L.w, size: lead(P).size, line: lead(P).line, h: B.description });
    const ay = g.a4 ? L.y + 200 : 384;
    s += hr(P, L.x, ay - 16, L.w);
    s += t(P, { id: 'who-it-is', x: L.x, y: ay, size: 12, c: 'quiet', h: 'Who it is for' });
    s += t(P, { id: 'audience', x: L.x, y: ay + 24, w: g.a4 ? g.span(4) : g.span(4), size: body(P).size, line: 24, h: B.audience });
    s += theme.hooks.device(P, R, 'who');
    return frame(P, s);
  },
  lines(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, B = theme.brand;
    let s = t(P, { id: 'line', f: 'd', x: g.col(0), y: 96, w: g.a4 ? g.inner : g.span(10), size: g.display(96), line: g.display(96) + 8, html: B.lineHtml || esc(B.line) });
    const y = g.a4 ? 520 : 456, k = g.a4 ? 2 : 4;
    B.supports.forEach((x, i) => {
      const bx = g.a4 ? g.col(0) : g.col(i * 4), by = g.a4 ? y + i * 160 : y, w = g.a4 ? g.inner : g.span(4);
      s += hr(P, bx, by, w);
      s += t(P, { id: 'text', x: bx, y: by + 16, w: g.span(g.a4 ? 4 : 3), size: body(P).size, line: 24, h: x.t });
      s += t(P, { id: 'use', x: bx, y: by + 80, size: 12, c: 'quiet', h: x.use });
    });
    return frame(P, s);
  },
  voice(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, V = theme.brand.voice, rh = g.a4 ? 200 : Math.floor(552 / V.length);
    let s = '';
    V.forEach((v, i) => {
      const y = g.liveTop + i * rh;
      s += hr(P, g.col(0), y, g.inner);
      s += t(P, { id: 'text-b', x: g.col(0), y: y + 16, w: g.span(g.a4 ? 2 : 3), size: body(P).size, line: 24, h: v.t });
      const b = g.cb(4, 8);
      s += t(P, { id: 'ex', x: g.a4 ? g.col(2) : b.x, y: y + 16, w: g.a4 ? g.span(4) : g.span(7), size: lead(P).size, line: lead(P).line, h: v.ex });
    });
    return frame(P, s);
  },
  words(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, W = theme.brand.words, rh = g.a4 ? 144 : 88;
    let s = '';
    const cols = g.a4 ? [[0, 2], [2, 2], [4, 2]] : [[0, 4], [4, 4], [8, 4]], heads = ['Write', 'Not', 'Because'];
    cols.forEach(([c, k], j) => { s += t(P, { id: 'heads', x: g.col(c), y: 96, size: 12, c: 'quiet', h: heads[j] }); });
    W.forEach((r, i) => {
      const y = 136 + i * rh;
      s += hr(P, g.col(0), y, g.inner);
      [r.write, r.not, r.why].forEach((txt, j) => { s += t(P, { id: 'txt', x: g.col(cols[j][0]), y: y + 16, w: g.span(cols[j][1] === 4 ? 3 : cols[j][1]) - (g.a4 ? 8 : 0), size: body(P).size, line: 24, c: j === 1 ? 'quiet' : 'ink', h: txt }); });
    });
    return frame(P, s);
  },
  // ---------------------------------------------------------------- 2 Logo
  mark(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, M = theme.markGrid, H = 240;
    const box = g.cb(4, 8), bx = g.a4 ? g.col(0) : box.x, bw = g.a4 ? g.inner : box.w;
    const by = g.a4 ? 240 : g.liveTop, bh = g.a4 ? 640 : 552;
    const mx = bx + Math.round((bw - H) / 2), my = by + Math.round((bh - H) / 2) - 16;
    let s = t(P, { id: 'mark-note', x: g.col(0), y: 96, w: g.span(g.a4 ? 4 : 3), size: body(P).size, line: 24, h: theme.brand.markNote });
    let grid = '';
    for (let i = 0; i <= M.n; i++) { const p = (H / M.n) * i; grid += rect(P, { x: mx, y: my + p, w: H, h: 1, bg: 'hair' }) + rect(P, { x: mx + p, y: my, w: 1, h: H, bg: 'hair' }); }
    s += grid + logo(P, 'symbol', { x: mx, y: my, h: H, fg: P.T.ink, ac: theme.accent });
    s += t(P, { id: 'grid-unit-px', f: 'm', x: mx, y: my + H + 16, size: 12, c: 'quiet', h: `${M.n} x ${M.n} grid, unit ${H / M.n} px at ${H} px` });
    s += t(P, { id: 'note', f: 'm', x: mx, y: my + H + 40, size: 12, c: 'quiet', h: M.note });
    return frame(P, s);
  },
  versions(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g;
    const vg = theme.versionGrounds, grounds = [{ n: 'Light', ...vg.light }, { n: 'Dark', ...vg.dark }, { n: 'Brand', ...vg.brand }];
    const kinds = ['symbol', 'wordmark', 'lockup'], rh = Math.floor((g.liveBottom - g.liveTop - 48) / 3), colSpan = g.a4 ? 2 : 4;
    let s = '';
    kinds.forEach((k, r) => grounds.forEach((gr, c) => {
      const x = g.col(c * colSpan), y = g.liveTop + r * (rh + 24), w = g.span(colSpan);
      s += rect(P, { x, y, w, h: rh, bg: gr.bg, bd: needsEdge(P, gr.bg) ? 'hair' : null, r: theme.radius.card });
      s += logoIn(P, k, { x, y, w, h: rh, fg: gr.fg, ac: gr.ac || gr.fg, id: `v${r}${c}`, lh: k === 'symbol' ? 72 : k === 'wordmark' ? 48 : 56 });
      s += t(P, { fixed: true, x: x + 16, y: y + 12, size: 12, c: tones(gr.bg, theme.inkDark, theme.inkLight).quiet, h: `${k[0].toUpperCase() + k.slice(1)}, ${gr.n.toLowerCase()}` });
    }));
    return frame(P, s);
  },
  space(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, hh = 72, xx = Math.round(hh * 0.62 * 0.72);
    const left = g.a4 ? g.col(0) : g.col(0), cw = g.a4 ? g.inner : g.span(7), cy = g.liveTop + (g.a4 ? 120 : 160);
    const sq = (pos) => `<div class="a" style="${pos};width:${xx}px;height:${xx}px;background:${P.T.wash};display:flex;align-items:center;justify-content:center;font:12px ${theme.fonts.mono};color:${P.T.quiet}">x</div>`;
    const diag = `<div class="a" style="left:${left}px;top:${cy}px;width:max-content;padding:${xx}px;box-shadow:inset 0 0 0 1px ${P.T.hair}">${sq('left:0;top:0')}${sq(`right:0;top:0`)}${sq('left:0;bottom:0')}${sq('right:0;bottom:0')}<div style="box-shadow:0 0 0 1px ${P.T.hair};display:block">${logoHtml(P, 'lockup', { h: hh, fg: P.T.ink, ac: theme.accent, id: 'sp' })}</div></div>`;
    let s = diag + t(P, { id: 'clear-space-on', x: left, y: cy + hh + 2 * xx + 24, w: g.span(g.a4 ? 5 : 5), size: body(P).size, line: 24, h: `Clear space on every side is x, the cap height of the wordmark. Keep other marks, edges and text outside it.` });
    const b = g.a4 ? { x: g.col(0), w: g.inner } : g.cb(8, 4), ry = g.a4 ? 640 : g.liveTop;
    s += t(P, { id: 'minimum-sizes-true', x: b.x, y: ry, size: 12, c: 'quiet', h: 'Minimum sizes, true size' });
    const rows = [['Symbol, screen', '16 px'], ['Symbol, print', '5 mm'], ['Lockup, screen', '24 px tall'], ['Lockup, print', '8 mm tall']];
    s += kv(P, { id: 'rows', x: b.x, y: ry + 24, w: b.w, rows });
    const ty = ry + 24 + rows.length * 32 + 32;
    s += logo(P, 'symbol', { x: b.x, y: ty, h: 16, fg: P.T.ink, ac: theme.accent, id: 's16' });
    s += logo(P, 'symbol', { x: b.x + 48, y: ty, h: 19, fg: P.T.ink, ac: theme.accent, id: 's19' });
    s += logo(P, 'lockup', { x: b.x + 104, y: ty, h: 24, fg: P.T.ink, ac: theme.accent, id: 'l24' });
    return frame(P, s);
  },
  misuse(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, cs = theme.colours, M = theme.misuse;
    const faults = [
      { cap: 'Do not stretch or squash it.', wrap: 'transform:scaleX(1.55)' },
      { cap: 'Do not recolour it outside the palette.', fg: M.wrong, ac: M.wrong2 },
      { cap: 'Do not rotate it.', wrap: 'transform:rotate(-14deg)' },
      { cap: 'Do not crowd it with other marks.', crowd: true },
      { cap: 'Do not set it on a ground that hides it.', fg: mix(P.ground, '#888888', 0.12), ac: mix(P.ground, '#888888', 0.12) },
      { cap: 'Do not redraw the wordmark in another face.', serif: true },
    ];
    const cw = g.a4 ? 3 : 4, per = g.a4 ? 2 : 3, th = g.a4 ? 232 : 232, rowPitch = g.a4 ? 304 : 296;
    let s = '';
    faults.forEach((f, i) => {
      const r = Math.floor(i / per), c = i % per, x = g.col(c * cw), y = g.liveTop + r * rowPitch, w = g.span(cw);
      s += rect(P, { x, y, w, h: th, bd: 'hair', r: theme.radius.card });
      let inner = logoHtml(P, 'lockup', { h: 48, fg: f.fg || P.T.ink, ac: f.ac || theme.accent, id: 'm' + i });
      if (f.serif) inner = `<span style="display:inline-flex;align-items:center;gap:13px">${theme.hooks.mark(48, P.T.ink, theme.accent, 'ms')}<span style="font:italic 400 30px Georgia,serif;color:${P.T.ink}">${esc(theme.brand.name)}</span></span>`;
      if (f.crowd) inner = `<span style="display:inline-flex;align-items:center;gap:6px;font:500 14px ${theme.fonts.body};color:${P.T.quiet}">${theme.hooks.mark(24, P.T.quiet, P.T.quiet, 'mc')}${logoHtml(P, 'lockup', { h: 48, fg: P.T.ink, ac: theme.accent, id: 'mk' })}</span>`;
      s += rect(P, { id: 'th', x, y, w, h: th, st: `display:flex;align-items:center;justify-content:center;${f.wrap ? '' : ''}`, html: `<span data-fit="${w - 48}" style="display:block;${f.wrap || ''}">${inner}</span>` });
      s += t(P, { id: 'cap', x, y: y + th + 8, w, size: 12, c: 'ink', h: f.cap });
    });
    return frame(P, s);
  },
  // ---------------------------------------------------------------- 3 Colour
  palette(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, cs = theme.colours, ks = colsByShare(cs);
    let s = '';
    if (!g.a4) {
      let c0 = 0;
      cs.forEach((c, i) => {
        s += slab(P, { id: 'name-c', x: g.col(c0), y: g.liveTop, w: g.span(ks[i]), h: 552, hex: c.hex, name: c.name, rows: colourRows(c), bd: needsEdge(P, c.hex) ? 'hair' : null, r: theme.radius.card, nameWt: 500, nameSize: 16 });
        c0 += ks[i];
      });
    } else {
      const tot = cs.reduce((a, c) => a + c.share, 0), avail = 952 - (cs.length - 1) * 16, min = 152; let used = 0, y = g.liveTop;
      const spare = avail - cs.length * min;
      const hs = cs.map((c) => min + Math.round((c.share / tot) * spare));
      hs[0] += avail - hs.reduce((a, b) => a + b, 0);
      cs.forEach((c, i) => { s += slab(P, { id: 'name-d', x: g.col(0), y, w: g.inner, h: hs[i], hex: c.hex, name: c.name, rows: colourRows(c).slice(1), bd: needsEdge(P, c.hex) ? 'hair' : null, r: theme.radius.card }); y += hs[i] + 16; });
    }
    return frame(P, s);
  },
  system(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, R = theme.roles, pans = [['Light', R.light, theme.panels.light], ['Dark', R.dark, theme.panels.dark]];
    const rows = [['surface', 'Surface', 'surface'], ['raised', 'Raised', 'raised'], ['sunken', 'Sunken', 'sunken'], ['text', 'Text', 'text'], ['textSoft', 'Text soft', 'text-soft'], ['quiet', 'Quiet', 'quiet'], ['border', 'Border', 'border'], ['focus', 'Focus', 'focus'], ['action', 'Action', 'action'], ['actionLabel', 'Action label', 'action-label'], ['success', 'Success', 'success'], ['warning', 'Warning', 'warning'], ['danger', 'Danger', 'danger']];
    const against = { text: 'surface', textSoft: 'surface', quiet: 'surface', success: 'surface', warning: 'surface', danger: 'surface', actionLabel: 'action' };
    let s = '';
    pans.forEach(([name, roles, bg], i) => {
      const a = g.a4 ? { x: g.col(0), w: g.inner } : { x: g.col(i * 6), w: g.span(6) };
      const ph = g.a4 ? 464 : 552, ay = g.a4 ? g.liveTop + i * (ph + 24) : g.liveTop, T = tones(bg, theme.inkDark, theme.inkLight), pad = 24;
      s += rect(P, { x: a.x, y: ay, w: a.w, h: ph, bg, r: theme.radius.card, bd: needsEdge(P, bg) ? 'hair' : null });
      s += t(P, { id: 'theme', x: a.x + pad, y: ay + pad, size: 12, c: T.quiet, h: `${name} theme` });
      s += t(P, { id: 'contrast-on-its', right: a.x + a.w - pad, y: ay + pad, size: 12, c: T.quiet, h: 'Contrast on its ground' });
      const rh = g.a4 ? 28 : 32;
      rows.forEach(([k, label, token], j) => {
        const y = ay + 56 + j * rh, hex = roles[k], ink = T.ink;
        s += hr(P, a.x + pad, y, a.w - 2 * pad, T.hair);
        s += rect(P, { x: a.x + pad, y: y + (rh - 16) / 2, w: 16, h: 16, bg: hex, r: 4, bd: T.hair });
        s += t(P, { id: 'label', x: a.x + pad + 28, base: y + rh / 2 + 5, size: 12, c: ink, h: label });
        s += t(P, { fixed: true, f: 'm', x: a.x + pad + (g.a4 ? 160 : 148), base: y + rh / 2 + 5, size: 12, c: T.quiet, h: `--${token}` });
        if (against[k]) s += t(P, { fixed: true, f: 'm', x: a.x + a.w - pad - 144, base: y + rh / 2 + 5, size: 12, c: T.quiet, h: ratioText(hex, roles[against[k]]) });
        s += t(P, { fixed: true, f: 'm', right: a.x + a.w - pad, base: y + rh / 2 + 5, size: 12, c: ink, h: hex.toUpperCase() });
      });
    });
    return frame(P, s);
  },
  tints(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, cs = theme.colours;
    const wide = !g.a4, x0 = wide ? g.col(2) : g.col(0), pitch = wide ? 100 : 71.4, cw = wide ? 84 : 62;
    const n = cs.length, rp = wide ? Math.min(96, Math.floor(520 / n)) : 120, y0 = 136;
    let s = '';
    [50, 100, 200, 300, 400, 500, 600, 700, 800, 900].forEach((st, i) => { s += t(P, { id: 'string-st', f: 'm', x: x0 + i * pitch, y: 96, size: 12, c: 'quiet', h: String(st) }); });
    cs.forEach((c, r) => {
      const y = y0 + r * rp, rpx = ramp(c.hex);
      if (wide) s += t(P, { id: 'name-e', x: g.col(0), y: y + 14, size: 16, line: 24, wt: 500, h: c.name });
      else s += t(P, { id: 'name-f', x: g.col(0), y: y - 4 + 0, size: 16, line: 24, wt: 500, h: c.name });
      const cy = wide ? y : y + 24;
      rpx.steps.forEach((st, i) => {
        s += rect(P, { x: x0 + i * pitch, y: cy, w: cw, h: 48, bg: st.hex, r: theme.radius.chip ?? 0, bd: needsEdge(P, st.hex) ? 'hair' : null });
        s += t(P, { fixed: true, f: 'm', x: x0 + i * pitch, y: cy + 54, size: 12, c: st.base ? 'ink' : 'quiet', h: wide ? st.hex : st.hex.slice(1) });
        if (st.base) s += rect(P, { x: x0 + i * pitch, y: cy + 72, w: cw, h: 2, bg: 'ink' });
      });
    });
    s += t(P, { id: 'the-rule-under', x: g.col(0), y: g.a4 ? 1008 : 636, size: 12, c: 'quiet', h: 'The rule under a step marks the brand colour.' });
    return frame(P, s);
  },
  wheel(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, { L, R } = regions(P, 4, 7, 300);
    let s = t(P, { id: 'harmony', x: L.x, y: L.y, w: g.span(g.a4 ? 5 : 4), size: lead(P).size, line: lead(P).line, h: theme.brand.harmony });
    const cs = theme.colours.map((c) => ({ ...c, o: oklch(c.hex) }));
    cs.forEach((c, i) => { s += t(P, { fixed: true, f: 'm', x: L.x, y: (g.a4 ? L.y + 150 : 400) + i * 24, size: 12, c: 'ink', h: `${c.name.padEnd(9)} ${Math.round(c.o.h)} deg  C ${c.o.c.toFixed(2)}` }); });
    s += theme.hooks.wheel(P, R, cs);
    return frame(P, s);
  },
  pairs(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, cs = theme.colours, n = cs.length;
    const x0 = g.a4 ? g.col(0) + 100 : g.col(2), cw = Math.floor(((g.a4 ? g.inner - 100 : g.span(10)) - (n - 1) * 8) / n), rh = g.a4 ? 120 : 80, y0 = 144;
    let s = t(P, { id: 'text-colour-down', x: g.col(0), y: g.a4 ? 1008 : 96, size: 12, c: 'quiet', h: 'Text colour down, ground across' });
    cs.forEach((c, j) => { s += t(P, { id: 'name-g', x: x0 + j * (cw + 8), y: 96, w: cw, size: 12, c: 'ink', h: c.name }); });
    cs.forEach((fgc, i) => {
      const y = y0 + i * (rh + 8);
      s += t(P, { id: 'name-h', x: g.col(0), y: y + 8, w: 96, size: 12, c: 'ink', h: fgc.name });
      cs.forEach((bgc, j) => {
        const x = x0 + j * (cw + 8), T = tones(bgc.hex, theme.inkDark, theme.inkLight), same = i === j, r = contrast(fgc.hex, bgc.hex);
        s += rect(P, { x, y, w: cw, h: rh, bg: bgc.hex, bd: needsEdge(P, bgc.hex) ? 'hair' : null, r: theme.radius.chip ?? 0 });
        if (same) { s += t(P, { id: 'same-colour', x: x + 12, y: y + 12, size: 12, c: T.quiet, h: 'Same colour' }); return; }
        s += t(P, { id: 'aa', f: 'd', x: x + 12, y: y + 8, size: 24, line: 32, wt: theme.type.displayWeight, ls: 0, c: fgc.hex, h: 'Aa' });
        s += t(P, { fixed: true, f: 'm', x: x + 12, base: y + rh - 28, size: 12, c: T.ink, h: ratioText(fgc.hex, bgc.hex) });
        s += t(P, { id: 'verdict', x: x + 12, base: y + rh - 12, w: cw - 16, size: 12, c: T.quiet, h: verdict(r) });
      });
    });
    return frame(P, s);
  },
  proportion(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, cs = [...theme.colours].sort((a, b) => b.share - a.share), tot = cs.reduce((a, c) => a + c.share, 0);
    const first = cs[0], restC = cs.slice(1);
    let s = '';
    const restTot = restC.reduce((a, c) => a + c.share, 0);
    if (!g.a4) {
      s += rect(P, { x: g.col(0), y: 96, w: g.span(7), h: 552, bg: first.hex, bd: needsEdge(P, first.hex) ? 'hair' : null, r: theme.radius.card });
      const T0 = tones(first.hex, theme.inkDark, theme.inkLight);
      s += t(P, { fixed: true, f: 'd', x: g.col(0) + 24, base: 96 + 552 - 24, size: 96, line: 104, c: T0.ink, h: `${Math.round((first.share / tot) * 100)}%` });
      s += t(P, { id: 'name-i', f: 'm', x: g.col(0) + 24, y: 96 + 24, size: 12, c: T0.quiet, h: first.name });
      const gap = 8, avail = 552 - gap * (restC.length - 1); let y = 96;
      restC.forEach((c, i) => {
        const h = i === restC.length - 1 ? 96 + 552 - y : Math.max(32, Math.round((c.share / restTot) * avail)), T = tones(c.hex, theme.inkDark, theme.inkLight);
        s += rect(P, { x: g.col(7), y, w: g.span(5), h, bg: c.hex, bd: needsEdge(P, c.hex) ? 'hair' : null, r: theme.radius.card });
        s += t(P, { fixed: true, f: 'm', x: g.col(7) + 16, base: y + h / 2 + 4, size: 12, c: T.ink, h: `${Math.round((c.share / tot) * 100)}%  ${c.name}` });
        y += h + gap;
      });
    } else {
      s += rect(P, { x: g.col(0), y: 96, w: g.inner, h: 520, bg: first.hex, bd: needsEdge(P, first.hex) ? 'hair' : null, r: theme.radius.card });
      const T0 = tones(first.hex, theme.inkDark, theme.inkLight);
      s += t(P, { fixed: true, f: 'd', x: g.col(0) + 24, base: 96 + 520 - 24, size: g.display(96), line: 64, c: T0.ink, h: `${Math.round((first.share / tot) * 100)}%` });
      s += t(P, { id: 'name-j', f: 'm', x: g.col(0) + 24, y: 120, size: 12, c: T0.quiet, h: first.name });
      const gap = 8, avail = 952 - 520 - 24 - gap * (restC.length - 1); let y = 96 + 520 + 24;
      restC.forEach((c, i) => {
        const h = i === restC.length - 1 ? 1048 - y : Math.max(40, Math.round((c.share / restTot) * avail)), T = tones(c.hex, theme.inkDark, theme.inkLight);
        s += rect(P, { x: g.col(0), y, w: g.inner, h, bg: c.hex, bd: needsEdge(P, c.hex) ? 'hair' : null, r: theme.radius.card });
        s += t(P, { fixed: true, f: 'm', x: g.col(0) + 16, base: y + h / 2 + 4, size: 12, c: T.ink, h: `${Math.round((c.share / tot) * 100)}%  ${c.name}` });
        y += h + gap;
      });
    }
    return frame(P, s);
  },
  // ---------------------------------------------------------------- 4 Type
  faces(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, F = theme.faceInfo, d = theme.fonts;
    const big = g.a4 ? 240 : 240;
    let s = t(P, { id: 'aa-b', f: 'd', x: g.col(0) - (g.a4 ? 8 : 12), base: g.a4 ? 560 : 660, size: 400, line: 400, wt: theme.type.displayWeight, c: 'ink', ls: -0.04, html: '<span data-bleed>Aa</span>' });
    const b = g.a4 ? { x: g.col(0), w: g.inner } : g.cb(7, 5), y0 = g.a4 ? 520 : 96;
    s += t(P, { id: 'face-sample', x: b.x, y: y0, w: b.w, size: lead(P).size, line: lead(P).line, f: 'b', c: 'ink', h: theme.brand.faceSample });
    F.forEach((f, i) => {
      const y = y0 + 96 + i * 168;
      s += t(P, { id: 'role', x: b.x, y, size: 12, c: 'quiet', h: f.role });
      s += kv(P, { id: 'family-family-weights', x: b.x, y: y + 20, w: b.w, rows: [['Family', f.family], ['Weights', f.weights], ['Source', f.source], ['Licence', f.licence]], mono: false });
    });
    return frame(P, s);
  },
  weights(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, W = theme.weightNames, sz = g.display(64);
    let s = '';
    W.forEach((w, i) => { s += t(P, { fixed: true, f: 'd', x: g.col(0), y: 96 + i * 96, size: sz, line: 72, wt: w[0], c: 'ink', h: `${w[0]} ${w[1]}` }); });
    const cy = g.a4 ? 96 + W.length * 96 + 56 : 96 + W.length * 96 + 40;
    s += t(P, { id: 'characters', x: g.col(0), y: cy, size: 12, c: 'quiet', h: 'Characters' });
    const w = g.a4 ? g.inner : g.span(8);
    s += t(P, { id: 'theme-chars-map', x: g.col(0), y: cy + 24, w, size: body(P).size, line: 24, c: 'ink', ls: 0.04, html: theme.chars.map(esc).join('<br>') });
    return frame(P, s);
  },
  scale(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, U = theme.uiType;
    let s = '';
    const pitch = g.a4 ? 120 : Math.floor(552 / U.length);
    const sx = g.a4 ? g.col(0) : g.col(8), sw = g.a4 ? g.inner : g.span(4);
    U.forEach((u, i) => {
      const y = g.liveTop + i * pitch;
      s += hr(P, g.col(0), y, g.inner);
      s += t(P, { id: 'sample', f: u.f || 'b', x: g.col(0), y: y + 12, w: g.a4 ? g.inner : g.span(8), size: u.size, line: u.line, wt: u.weight, ls: u.ls ?? 0, cls: 'ladder', c: 'ink', h: u.sample });
      s += t(P, { fixed: true, f: 'm', x: sx, y: y + (g.a4 ? 72 : 12), size: 12, c: 'ink', h: `${u.name}   ${u.size} / ${u.line} / ${u.weight}` });
      s += t(P, { id: 'use-b', x: sx, y: y + (g.a4 ? 92 : 32), w: sw, size: 12, c: 'quiet', h: u.use });
    });
    return frame(P, s).replace('<section class="pg"', '<section data-ladder="1" class="pg"');
  },
  'type-use'(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, U = theme.brand.typeUse, w = g.a4 ? g.inner : g.span(7);
    const hs = g.display(48), ann = g.a4 ? null : g.cb(8, 4);
    let y = 96, s = '';
    const items = [];
    s += t(P, { id: 'heading', f: 'd', x: g.col(0), y, w, size: hs, line: hs, h: U.heading }); items.push(['Heading', `${hs} / ${hs} / ${theme.type.displayWeight}`, y + hs / 2]); y += hs + 40;
    s += t(P, { id: 'standfirst', x: g.col(0), y, w, size: lead(P).size, line: lead(P).line, c: 'ink', h: U.standfirst }); items.push(['Standfirst', `${lead(P).size} / ${lead(P).line} / 400`, y + 16]); y += 64 + 40;
    s += t(P, { id: 'body', x: g.col(0), y, w: g.span(g.a4 ? 4 : 5), size: body(P).size, line: 24, h: U.body }); items.push(['Body', `${body(P).size} / 24 / 400`, y + 12]); y += 24 * 5 + 40;
    s += t(P, { id: 'caption', x: g.col(0), y, w: g.span(5), size: 12, c: 'quiet', h: U.caption }); items.push(['Caption', '12 / 16 / 400', y + 8]);
    if (!g.a4) items.forEach(([n, v, yy]) => {
      s += hr(P, g.col(0) + g.span(7) + 16, yy, 100, 'hair');
      s += t(P, { fixed: true, f: 'm', x: ann.x, y: yy - 8, size: 12, c: 'ink', h: `${n}  ${v}` });
    });
    else s += kv(P, { id: 'items-map', x: g.col(0), y: 800, w: g.inner, rows: items.map(([n, v]) => [n, v]) });
    return frame(P, s);
  },
  // ---------------------------------------------------------------- 5 Graphic system
  device(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, D = theme.brand.deviceNote, { L, R } = regions(P, 4, 8, 400);
    let s = t(P, { id: 'what-it-is', x: L.x, y: L.y, size: 12, c: 'quiet', h: 'What it is' });
    s += t(P, { id: 'what', x: L.x, y: L.y + 24, w: g.span(4), size: body(P).size, line: 24, h: D.what });
    s += t(P, { id: 'where-it-goes', x: L.x, y: L.y + 160, size: 12, c: 'quiet', h: 'Where it goes' });
    s += t(P, { id: 'where', x: L.x, y: L.y + 184, w: g.span(4), size: body(P).size, line: 24, h: D.where });
    s += t(P, { id: 'do', x: L.x, y: L.y + 296, size: 12, c: 'quiet', h: 'Do' });
    D.dos.forEach((d, i) => { s += t(P, { id: 'text-c', x: L.x, y: L.y + 320 + i * 24, w: g.span(g.a4 ? 6 : 4), size: body(P).size, line: 24, h: d }); });
    s += theme.hooks.device(P, R, 'device');
    return frame(P, s);
  },
  grid(theme, size, ctx) {
    // The sample is the page at its true shape, sized to whole columns of this page (16:9: 8 columns, A4: 4), so its outer edges sit on column edges
    const P = mk(theme, size, ctx, theme.ground), g = P.g, sw = g.span(g.a4 ? 4 : 8), k = sw / g.w, sh = Math.round(g.h * k), sx = g.col(0), sy = 96;
    let s = rect(P, { x: sx, y: sy, w: sw, h: sh, bd: 'hair', bg: 'ground' });
    for (let c = 0; c < g.cols; c++) s += rect(P, { x: sx + (g.margin + g.step * c) * k, y: sy, w: g.colW * k, h: sh, bg: 'wash' });
    for (let y = g.headY + 8; y < g.footY; y += 8) if ((y - g.headY) % 8 === 0 && (y - g.headY) % 32 === 0) s += rect(P, { x: sx + g.margin * k, y: sy + y * k, w: g.inner * k, h: 1, bg: 'hair', st: 'opacity:.55' });
    s += rect(P, { x: sx, y: sy + g.headY * k, w: sw, h: 1, bg: 'ink' }) + rect(P, { x: sx, y: sy + g.footY * k, w: sw, h: 1, bg: 'ink' });
    const b = g.a4 ? { x: g.col(0), w: g.inner } : g.cb(8, 4), by = g.a4 ? sy + sh + 40 : 96;
    s += kv(P, { fixed: true, x: b.x, y: by, w: b.w, rows: [['Page', `${g.w} x ${g.h}`], ['Margin', `${g.margin} px`], ['Columns', `${g.cols} x ${g.colW} px`], ['Gutter', `${g.gutter} px`], ['Baseline', `${g.baseline} px`], ['Head hairline', `y ${g.headY}`], ['Foot hairline', `y ${g.footY}`]] });
    s += t(P, { id: 'the-book-own', x: sx, y: sy + sh + 16, size: 12, c: 'quiet', h: `The book's own grid at ${Math.round(k * 1000) / 1000}:1. Shaded bands are the columns.` });
    return frame(P, s);
  },
  imagery(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, I = theme.hooks.imagery;
    let s = '';
    const tiles = g.a4 ? [{ x: g.col(0), y: 96, w: g.inner, h: 440 }, { x: g.col(0), y: 600, w: g.span(3), h: 392 }, { x: g.col(3), y: 600, w: g.span(3), h: 392 }]
      : [{ x: g.col(0), y: 96, w: g.span(8), h: 520 }, { x: g.col(8), y: 96, w: g.span(4), h: 248 }, { x: g.col(8), y: 368, w: g.span(4), h: 248 }];
    I(P, tiles).forEach((html, i) => { s += html; });
    return frame(P, s);
  },
  // ---------------------------------------------------------------- 6 In use
  digital(theme, size, ctx) { const P = mk(theme, size, ctx, theme.ground); return frame(P, theme.hooks.digital(P)); },
  print(theme, size, ctx) { const P = mk(theme, size, ctx, theme.ground); return frame(P, theme.hooks.print(P)); },
  social(theme, size, ctx) { const P = mk(theme, size, ctx, theme.ground); return frame(P, theme.hooks.social(P)); },
  // ---------------------------------------------------------------- Close
  summary(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.ground), g = P.g, B = theme.brand, cs = theme.colours;
    let s = logo(P, 'symbol', { x: g.col(0), y: 96, h: 48, fg: P.T.ink, ac: theme.accent, id: 'su' });
    s += t(P, { id: 'line-b', f: 'd', x: g.col(0), y: 176, w: g.a4 ? g.inner : g.span(11), size: g.display(64), line: g.display(64) + 8, h: B.line });
    const py = g.a4 ? 400 : 312, ks = colsByShare(cs);
    if (!g.a4) { let c0 = 0; cs.forEach((c, i) => { s += rect(P, { x: g.col(c0), y: py, w: g.span(ks[i]), h: 64, bg: c.hex, bd: needsEdge(P, c.hex) ? 'hair' : null, r: theme.radius.chip ?? 0 }); s += t(P, { id: 'name-hexof', f: 'm', x: g.col(c0), y: py + 72, size: 12, c: 'quiet', h: c.name + ' ' + hexOf(c) }); c0 += ks[i]; }); }
    else { const w = g.inner / cs.length; cs.forEach((c, i) => { s += rect(P, { x: g.col(0) + i * w, y: py, w: w - 8, h: 64, bg: c.hex, bd: needsEdge(P, c.hex) ? 'hair' : null }); s += t(P, { id: 'hexof', f: 'm', x: g.col(0) + i * w, y: py + 72, size: 12, c: 'quiet', h: hexOf(c) }); }); }
    const fy = g.a4 ? 540 : 440;
    s += t(P, { id: 'typefaces', x: g.col(0), y: fy, size: 12, c: 'quiet', h: 'Typefaces' });
    s += t(P, { id: 'theme-faceinfo-map', x: g.col(0), y: fy + 24, w: g.inner, size: body(P).size, line: 24, h: theme.faceInfo.map((f) => `${f.family} ${f.weights}`).join(', ') + '.' });
    const ry = g.a4 ? 680 : 520, rw = g.a4 ? g.inner : g.span(4);
    B.rules.forEach((r, i) => {
      const x = g.a4 ? g.col(0) : g.col(i * 4), y = g.a4 ? ry + i * 120 : ry;
      s += hr(P, x, y, rw);
      s += t(P, { id: 'string-padstart', f: 'm', x, y: y + 12, size: 12, c: 'quiet', h: String(i + 1).padStart(2, '0') });
      s += t(P, { id: 'text-d', x, y: y + 36, w: g.span(g.a4 ? 5 : 3), size: body(P).size, line: 24, h: r });
    });
    return frame(P, s);
  },
  contact(theme, size, ctx) {
    const P = mk(theme, size, ctx, theme.darkGround), g = P.g, B = theme.brand;
    let s = t(P, { id: 'questions-about-the', f: 'd', x: g.col(0), y: 96, w: g.a4 ? g.inner : g.span(8), size: g.display(64), line: g.display(64) + 8, h: 'Questions about the brand?' });
    const y0 = g.a4 ? 360 : 336, w = g.a4 ? g.inner : g.span(5);
    s += kv(P, { id: 'ask-email-email', x: g.col(0), y: y0, w, rows: [['Ask', `${B.contactName}, ${B.contactRole}`], ['Email', B.email], ['Phone', B.phone], ['Website', B.site]], rh: 40 });
    s += t(P, { id: 'version', f: 'm', x: g.col(0), base: g.a4 ? 1040 : 640, size: 12, c: 'quiet', h: B.version });
    return frame(P, s, { footLine: false });
  },
};
