// Doorlist library pages rebuilt in Doorlist form (refs pass): versions, misuse, system, tints, pairs, grid, imagery, device.
// Each has a 16:9 and an A4 variant. Colours come from theme.colours, theme.roles and theme.versionGrounds; Encore copy comes from theme.brand (refs and deviceNote);
// the brand name is never measured or split here: logos and the poster headline are scaled by the page's data-fit.
import { rect, t, hr, kv, kit, logoHtml, esc, tones } from '../../08_v2_book/lib/blocks.js';
import { contrast, ratioText, verdict, ramp, mix } from '../../08_v2_book/lib/tones.js';
import { pad2, pad4, edge, perf, notch, ticket, dsp, cen, bleed, dlFrame } from './tokens.js';

const up = (s) => String(s).toUpperCase();
const fill = (str, o) => str.replace(/\{(\w+)\}/g, (_, k) => o[k]);
// the theme's own roles, read from its data: dark ink, ticket paper, and the lightest other colour (the ticket body on dark)
const pal = (theme) => {
  const night = theme.inkDark, stock = theme.inkLight, same = (a, b) => a.toLowerCase() === b.toLowerCase(), sk = (hex) => tones(hex, night, stock);
  const rest = theme.colours.filter((c) => ![night, stock, theme.accent, theme.ground].some((h) => same(h, c.hex))).sort((a, b) => contrast(b.hex, night) - contrast(a.hex, night));
  const rgba = (hex, a) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;
  return { night, stock, band: rest.length ? rest[0].hex : stock, sk, N: sk(night), rgba };
};
// the name of the accent colour, from the colour list
const accName = (theme) => theme.colours.find((c) => c.hex.toLowerCase() === theme.accent.toLowerCase())?.name ?? 'Accent';
const STRIKE = 'text-decoration:line-through;text-decoration-thickness:2px;';
// the stub colour for a body: the accent behind a dark body, the dark ink behind a light one or behind the accent itself
const stubFor = (theme, hex) => (hex.toUpperCase() === theme.accent.toUpperCase() ? theme.inkDark : pal(theme).sk(hex).dark ? theme.accent : theme.inkDark);
// anything that scales to fit a box at run time (the page's data-fit), centred in the box
const fitBox = (P, x, y, w, h, html, max, wrap = '') => rect(P, { x, y, w, h, st: 'display:flex;align-items:center;justify-content:center;', html: `<span data-fit="${max}" style="display:block;${wrap}">${html}</span>` });
const marker = (P, x, y, n, m) => rect(P, { x, y, w: 24, h: 24, bg: m.bg }) + t(P, { f: 'm', x, y: y + 4, w: 24, ta: 'center', size: 12, c: m.fg, h: pad2(n) });

// ---------------------------------------------------------------- versions: nine lockup tickets (kind down, ground across)
export function versions(theme, size, ctx) {
  const { night, stock, band, sk, N, rgba } = pal(theme);
  const P = kit(theme, size, ctx, stock), g = P.g, a4 = g.a4, VG = theme.versionGrounds, H = a4 ? 952 : 552;
  const tw = g.span(a4 ? 2 : 4), th = Math.floor((H - 48) / 3), sw = a4 ? 56 : 96, bw = a4 ? tw : tw - sw, bh = a4 ? th - sw : th;
  const kinds = [['Symbol', 'symbol', a4 ? 96 : 72], ['Wordmark', 'wordmark', 48], ['Lockup', 'lockup', 48]];
  const STUB = { light: theme.inkDark, dark: band, brand: theme.inkDark };
  let s = '';
  kinds.forEach(([name, kind, lh], r) => ['light', 'dark', 'brand'].forEach((gk, c) => {
    const G = VG[gk], x = g.col(c * (a4 ? 2 : 4)), y = 96 + r * (th + 24), n = r * 3 + c + 1, K = sk(STUB[gk]);
    s += ticket(P, { x, y, w: tw, h: th, body: G.bg, stub: STUB[gk], sw, at: a4 ? 'bottom' : 'right' });
    s += fitBox(P, x, y, bw, bh, logoHtml(P, kind, { h: lh, fg: G.fg, ac: G.ac || G.fg, id: `v${r}${c}` }), bw - 48);
    if (!a4) {
      const px = x + bw + 16;
      s += t(P, { f: 'm', x: px, y: y + 16, size: 12, c: K.ink, h: up(name) }) + t(P, { f: 'm', x: px, y: y + 34, size: 12, c: K.quiet, h: up(gk) });
      s += dsp(P, { x: px, base: y + th - 24, size: 24, line: 32, c: K.ink, h: pad2(n) });
    } else {
      const py = y + th - sw;
      s += t(P, { f: 'm', x: x + 16, y: py + 20, size: 12, c: K.ink, h: `${up(name)}, ${up(gk)}` });
      s += dsp(P, { right: x + tw - 16, base: py + 36, size: 24, line: 32, c: K.ink, h: pad2(n) });
    }
  }));
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- misuse: each wrong use on a voided ticket
export function misuse(theme, size, ctx) {
  const { night, stock, band, sk, N, rgba } = pal(theme);
  const P = kit(theme, size, ctx, stock), g = P.g, a4 = g.a4, M = theme.misuse, acc = theme.accent, B = theme.brand, M2 = B.refs.misuse, Nt = sk(night);
  const faults = [
    { cap: M2[0], wrap: 'transform:scaleX(1.55)' },
    { cap: M2[1], fg: M.wrong, ac: M.wrong2 },
    { cap: M2[2], wrap: 'transform:rotate(-14deg)' },
    { cap: M2[3], crowd: true },
    { cap: M2[4], fg: mix(P.ground, '#888888', 0.12), ac: mix(P.ground, '#888888', 0.12) },
    { cap: M2[5], serif: true },
  ];
  const per = a4 ? 2 : 3, tw = g.span(a4 ? 3 : 4), th = a4 ? 301 : 264, sw = 64, bh = th - sw, zh = bh - 104, bsz = a4 ? 15 : 16, LH = 39;
  let s = '';
  faults.forEach((f, i) => {
    const r = Math.floor(i / per), c = i % per, x = g.col(c * (a4 ? 3 : 4)), y = 96 + r * (th + 24), py = y + bh;
    s += ticket(P, { x, y, w: tw, h: th, body: stock, stub: night, sw, at: 'bottom' });
    s += t(P, { f: 'm', x: x + 20, y: y + 16, size: 12, c: 'quiet', h: fill(B.refs.misuseTag, { n: pad2(i + 1), m: pad2(faults.length) }) });
    s += rect(P, { x: x + tw - 36, y: y + 14, w: 16, h: 16, r: 8, bg: P.ground, bd: 'hair' });
    let inner = logoHtml(P, 'lockup', { h: LH, fg: f.fg || P.T.ink, ac: f.ac || acc, id: 'm' + i });
    if (f.serif) inner = `<span style="display:inline-flex;align-items:center;gap:11px">${theme.hooks.mark(LH, P.T.ink, acc, 'ms')}<span style="font:italic 400 24px Georgia,serif;color:${P.T.ink}">${esc(B.name)}</span></span>`;
    if (f.crowd) inner = `<span style="display:inline-flex;align-items:center;gap:6px">${theme.hooks.mark(24, P.T.quiet, P.T.quiet, 'mc')}${logoHtml(P, 'lockup', { h: LH, fg: P.T.ink, ac: acc, id: 'mk' })}</span>`;
    s += fitBox(P, x, y + 36, tw, zh, inner, tw - 48, f.wrap || '');
    s += hr(P, x + 20, y + bh - 68, tw - 40);
    s += t(P, { x: x + 20, y: y + bh - 60, w: tw - 40, size: bsz, line: 24, c: 'ink', h: f.cap });
    s += dsp(P, { x: x + 20, base: py + 40, size: 24, line: 32, c: acc, h: B.refs.misuseVoid });
    s += t(P, { f: 'm', right: x + tw - 20, y: py + 24, size: 12, c: Nt.quiet, h: `No. ${pad4(i + 1)}` });
  });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- system: the role colours as a ticket anatomy, light and dark
const ROLES = [['surface', 'Surface', 'surface'], ['raised', 'Raised', 'raised'], ['sunken', 'Sunken', 'sunken'], ['text', 'Text', 'text'], ['textSoft', 'Text soft', 'text-soft'], ['quiet', 'Quiet', 'quiet'], ['border', 'Border', 'border'], ['focus', 'Focus', 'focus'], ['action', 'Action', 'action'], ['actionLabel', 'Action label', 'action-label'], ['success', 'Success', 'success'], ['warning', 'Warning', 'warning'], ['danger', 'Danger', 'danger']];
const AGAINST = { text: 'surface', textSoft: 'surface', quiet: 'surface', success: 'surface', warning: 'surface', danger: 'surface', actionLabel: 'action' };
function roleTicket(P, o) {
  const { night, stock, sk } = pal(P.theme);
  const { x, y, w, h, name, roles, a4, ctx } = o, theme = P.theme, RF = theme.brand.refs, sw = a4 ? 48 : 56, pad = a4 ? 16 : 24, bsz = a4 ? 15 : 16;
  const T = tones(roles.surface, night, stock), m = T.dark ? { bg: stock, fg: night } : { bg: night, fg: stock }, Kt = sk(theme.accent);
  let s = ticket(P, { x, y, w, h, body: roles.surface, stub: theme.accent, sw, at: 'bottom' });
  const ax = x + 48, ay = y + pad, ch = a4 ? 104 : 136, cw = 296, wx = ax + cw + 24, ww = x + w - 24 - wx, by = ay + ch + (a4 ? 16 : 24);
  const [hb, sy, cy] = a4 ? [40, 48, 80] : [44, 60, 96];
  // the raised card with the three text tones
  s += rect(P, { x: ax, y: ay, w: cw, h: ch, bg: roles.raised, bd: roles.border });
  s += dsp(P, { x: ax + 16, base: ay + hb, size: 24, line: 32, c: roles.text, h: RF.headline });
  s += t(P, { x: ax + 16, y: ay + sy, size: bsz, line: 24, c: roles.textSoft, h: RF.standfirst });
  s += t(P, { x: ax + 16, y: ay + cy, size: 12, line: 16, c: roles.quiet, h: RF.note });
  // the sunken well with the three status colours
  s += rect(P, { x: wx, y: ay, w: ww, h: ch, bg: roles.sunken });
  const st = a4 ? 32 : 40, s0 = a4 ? 10 : 16;
  ['success', 'warning', 'danger'].forEach((k, i) => { s += t(P, { x: wx + 16, y: ay + s0 + i * st + 4, size: 12, line: 16, c: roles[k], h: RF.status[i] }); });
  // the button, with its focus ring
  s += rect(P, { x: ax - 4, y: by - 4, w: 208, h: 48, bd: roles.focus, bw: 2 });
  s += rect(P, { x: ax, y: by, w: 200, h: 40, bg: roles.action });
  s += t(P, { x: ax, y: by + 8, w: 200, ta: 'center', size: bsz, line: 24, wt: 500, c: roles.actionLabel, h: RF.button });
  // markers, one per role, beside the part each names
  const mk = (n, mx, my) => { s += marker(P, mx, my, n, m); };
  mk(1, x + 12, y + 12); mk(2, ax + cw - 12, ay - 12); mk(3, wx + ww - 12, ay - 12);
  mk(4, ax + cw - 36, ay + hb - 20); mk(5, ax + cw - 36, ay + sy); mk(6, ax + cw - 36, ay + cy - 4);
  mk(7, ax - 12, ay + ch - 12); mk(8, ax + 192, by - 16); mk(9, ax + 216, by + 8); mk(10, ax + 168, by + 8);
  [11, 12, 13].forEach((n, i) => mk(n, wx + ww - 36, ay + s0 + i * st));
  // the key: number, swatch, role, token, hex and ratio
  const kw = (w - 72) / 2, ky = by + 60, rh = a4 ? 28 : 32;
  ROLES.forEach(([k, label, token], i) => {
    const kx = x + 24 + (i < 7 ? 0 : kw + 24), ry = ky + (i % 7) * rh, hex = roles[k], ag = AGAINST[k];
    s += hr(P, kx, ry, kw, T.hair);
    s += marker(P, kx, ry + (rh - 24) / 2, i + 1, m);
    s += rect(P, { x: kx + 32, y: ry + (rh - 16) / 2, w: 16, h: 16, bg: hex, bd: T.hair });
    s += t(P, { x: kx + 56, y: ry + 1, size: 12, line: 16, c: T.ink, h: label }) + t(P, { f: 'm', x: kx + 56, y: ry + 14, size: 12, line: 16, c: T.quiet, h: `--${token}` });
    s += t(P, { f: 'm', right: kx + kw, y: ry + 1, size: 12, line: 16, c: T.ink, h: hex.toUpperCase() });
    if (ag) s += t(P, { f: 'm', right: kx + kw, y: ry + 14, size: 12, line: 16, c: T.quiet, h: ratioText(hex, roles[ag]) });
  });
  const py = y + h - sw;
  s += t(P, { f: 'm', x: x + 24, y: py + (sw - 16) / 2, size: 12, c: Kt.ink, h: `${theme.brand.refs.admitOne}. ${up(name)}` });
  s += t(P, { f: 'm', right: x + w - 24 - 80, y: py + (sw - 16) / 2, size: 12, c: Kt.ink, h: RF.system.foot });
  s += t(P, { f: 'm', right: x + w - 24, y: py + (sw - 16) / 2, size: 12, c: Kt.ink, h: `No. ${pad4(ctx.folio)}` });
  return s;
}
export function system(theme, size, ctx) {
  const { night, stock, band, sk, N, rgba } = pal(theme);
  const P = kit(theme, size, ctx, stock), g = P.g, a4 = g.a4, R = theme.roles;
  let s = '';
  [[theme.brand.refs.system.light, R.light], [theme.brand.refs.system.dark, R.dark]].forEach(([name, roles], i) => {
    s += roleTicket(P, a4 ? { x: g.col(0), y: 96 + i * 488, w: g.inner, h: 464, name, roles, a4, ctx } : { x: g.col(i * 6), y: 96, w: g.span(6), h: 552, name, roles, a4, ctx });
  });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- tints: each colour a strip of ten stubs on a perforated roll
export function tints(theme, size, ctx) {
  const { night, stock, band, sk, N, rgba } = pal(theme);
  const P = kit(theme, size, ctx, stock), g = P.g, a4 = g.a4, cs = theme.colours, n = cs.length, R = theme.brand.refs;
  let pitch, h, label;
  if (a4) { pitch = Math.min(180, Math.floor(912 / n)); h = Math.min(116, pitch - 56); label = 40; }
  else { h = Math.max(40, Math.min(88, Math.floor((516 - (n - 1) * 18) / n))); pitch = h + 18; label = 0; }
  const sx = a4 ? g.col(0) : g.col(3), pw = (g.right - sx) / 10;
  let s = '';
  cs.forEach((c, r) => {
    const y = 96 + r * pitch + label, rp = ramp(c.hex), base = rp.steps.find((q) => q.base);
    if (a4) s += dsp(P, { x: g.col(0), base: y - 12, size: 24, line: 32, c: 'ink', h: c.name }) + t(P, { f: 'm', right: g.right, y: y - 28, size: 12, c: 'quiet', h: fill(R.brandStep, { n: base.step }) });
    else {
      s += dsp(P, { x: g.col(0), base: y + h / 2 + (h >= 56 ? -4 : 8), size: 24, line: 32, c: 'ink', h: c.name });
      if (h >= 56) s += t(P, { f: 'm', x: g.col(0), y: y + h / 2 + 12, size: 12, c: 'quiet', h: fill(R.brandStep, { n: base.step }) });
      else s += t(P, { f: 'm', x: g.col(0) + 224, y: y + (h - 16) / 2, size: 12, c: 'quiet', h: '' });
    }
    rp.steps.forEach((q, i) => {
      const x = sx + i * pw, K = sk(q.hex);
      s += rect(P, { x, y, w: pw, h, bg: q.hex, bd: edge(q.hex, P.ground) ? 'hair' : null });
      if (i) s += perf(P, x, y + 12, h - 24, P.ground) + notch(P, x, y, P.ground) + notch(P, x, y + h, P.ground);
      if (h < 64) s += t(P, { f: 'm', x: x + 12, y: y + (h - 32) / 2, size: 12, c: K.ink, h: String(q.step) }) + t(P, { f: 'm', x: x + 12, y: y + (h - 32) / 2 + 16, size: 12, c: K.quiet, h: q.hex });
      else {
        if (a4) s += t(P, { f: 'm', x: x + 12, y: y + 12, size: 12, c: K.ink, h: String(q.step) });
        else s += dsp(P, { x: x + 12, base: y + 36, size: 24, line: 32, c: K.ink, h: String(q.step) });
        if (q.base && (a4 ? h >= 80 : true)) s += t(P, { f: 'm', x: x + 12, y: y + h - 44, size: 12, c: K.ink, h: R.brand });
        s += t(P, { f: 'm', x: x + 12, y: y + h - 28, size: 12, c: K.quiet, h: q.hex });
      }
      if (q.base) s += rect(P, { x, y: y + h + 5, w: pw, h: 2, bg: 'ink' });
    });
  });
  s += t(P, { x: g.col(0), y: a4 ? 1016 : 628, size: 12, c: 'quiet', h: R.tintsNote });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- pairs: one admit-one ticket per ground, every other colour set on it with its ratio
export function pairs(theme, size, ctx) {
  const { night, stock, band, sk, N, rgba } = pal(theme);
  const P = kit(theme, size, ctx, night), g = P.g, a4 = g.a4, cs = theme.colours, n = cs.length, R = theme.brand.refs;
  const sw = a4 ? g.span(1) : g.span(2), gap = 8, y0 = 124, yEnd = a4 ? 1004 : 608;
  const rh = Math.min(a4 ? 160 : 120, Math.floor((yEnd - y0 - (n - 1) * gap) / n));
  const cx0 = g.col(0) + 16, cellW = (g.inner - sw - 32) / n, inline = cellW >= 134, az = cellW >= 156 ? 24 : 16;
  let s = '';
  cs.forEach((c, j) => { s += t(P, { f: 'm', x: cx0 + j * cellW, y: 100, size: 12, c: 'quiet', h: up(c.name) }); });
  cs.forEach((gc, i) => {
    const y = y0 + i * (rh + gap), T = sk(gc.hex), sc = stubFor(theme, gc.hex), K = sk(sc), sx = g.col(0) + g.inner - sw;
    s += ticket(P, { x: g.col(0), y, w: g.inner, h: rh, body: gc.hex, stub: sc, sw });
    cs.forEach((fc, j) => {
      const x = cx0 + j * cellW;
      if (i === j) { s += t(P, { f: 'm', x, y: y + (rh - 16) / 2, size: 12, c: T.quiet, h: R.same }); return; }
      const r = contrast(fc.hex, gc.hex), v = verdict(r), st = v === 'Not for text' ? STRIKE : '';
      if (inline) {
        s += dsp(P, { x, base: y + rh / 2 + az * 0.33, size: az, line: az === 24 ? 32 : 24, c: fc.hex, st, h: R.sample });
        const rx = x + (az === 24 ? 64 : 44);
        if (rh >= 72) s += t(P, { f: 'm', x: rx, y: y + rh / 2 - 18, size: 12, c: T.ink, h: ratioText(fc.hex, gc.hex) }) + t(P, { x: rx, y: y + rh / 2 + 2, size: 12, wt: 500, c: T.quiet, h: v });
        else s += t(P, { f: 'm', x: rx, y: y + (rh - 16) / 2, size: 12, c: T.ink, h: ratioText(fc.hex, gc.hex) });
      } else {
        const three = rh >= 96, top = y + (rh - (three ? 72 : 48)) / 2;
        s += dsp(P, { x, base: top + 22, size: 24, line: 32, c: fc.hex, st, h: R.sample }) + t(P, { f: 'm', x, y: top + 32, size: 12, c: T.ink, h: ratioText(fc.hex, gc.hex) });
        if (three) s += t(P, { x, y: top + 52, size: 12, wt: 500, c: T.quiet, h: v });
      }
    });
    // the stub: admit one, the ground's name and its number
    if (rh >= 96) s += t(P, { f: 'm', x: sx + 16, y: y + 14, size: 12, c: K.quiet, h: theme.brand.refs.admitOne }) + t(P, { f: 'm', x: sx + 16, y: y + 32, size: 12, c: K.ink, h: up(gc.name) }) + dsp(P, { x: sx + 16, base: y + rh - 14, size: 24, line: 32, c: K.ink, h: `No. ${pad2(i + 1)}`.slice(a4 ? 4 : 0) });
    else if (rh >= 72) s += t(P, { f: 'm', x: sx + 16, y: y + 10, size: 12, c: K.ink, h: up(gc.name) }) + dsp(P, { x: sx + 16, base: y + rh - 12, size: 24, line: 32, c: K.ink, h: `No. ${pad2(i + 1)}`.slice(a4 ? 4 : 0) });
    else if (sw >= 150) s += t(P, { f: 'm', x: sx + 16, y: y + (rh - 16) / 2, size: 12, c: K.ink, h: up(gc.name) }) + t(P, { f: 'm', right: sx + sw - 16, y: y + (rh - 16) / 2, size: 12, c: K.quiet, h: `No. ${pad2(i + 1)}` });
    else s += t(P, { f: 'm', x: sx + 16, y: y + rh / 2 - 15, size: 12, c: K.ink, h: up(gc.name) }) + t(P, { f: 'm', x: sx + 16, y: y + rh / 2, size: 12, c: K.quiet, h: `No. ${pad2(i + 1)}` });
  });
  s += t(P, { x: g.col(0), y: a4 ? 1012 : 628, w: g.inner, size: 12, line: 16, c: 'quiet', h: R.pairsKey });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- grid: the book's own grid drawn over a poster
export function grid(theme, size, ctx) {
  const { night, stock, band, sk, N, rgba } = pal(theme);
  const P = kit(theme, size, ctx, stock), PN = kit(theme, size, ctx, night), g = P.g, a4 = g.a4, B = theme.brand, RF = B.refs, GR = RF.grid;
  const sw = g.span(a4 ? 4 : 9), k = sw / g.w, sh = Math.round(g.h * k), sx = g.col(0), sy = 96, acc = theme.accent;
  const bandc = rgba(acc, 0.28), line = rgba(stock, 0.16);
  // the poster in miniature: headliner, support rule, date strip, then the grid over it
  let p = '';
  const ly = (a4 ? 128 : 120) * k;
  p += perf(PN, g.margin * k, ly + 8 * k, g.inner * k * 0.36, N.quiet, false) + perf(PN, g.margin * k + g.inner * k * 0.64, ly + 8 * k, g.inner * k * 0.36, N.quiet, false);
  const hz = a4 ? 80 : 144, hbase = (a4 ? 420 : 380) * k;
  for (let c = 0; c < g.cols; c++) p += rect(P, { x: (g.margin + g.step * c) * k, y: 0, w: g.colW * k, h: sh, bg: bandc });
  p += cen(PN, { dsp: 1, cx: sw / 2, base: hbase, size: hz, line: hz, c: 'ink', html: bleed(`<span data-fit="${Math.round(sw - 24)}" style="display:inline-block">${esc(up(B.name))}</span>`) });
  const stY = (a4 ? 936 : 560) * k, stH = (a4 ? 112 : 88) * k;
  p += ticket(PN, { x: g.margin * k, y: stY, w: g.inner * k, h: stH, body: stock, stub: acc, sw: (a4 ? 160 : 184) * k, ground: night });
  const Sk = sk(stock), Ka = sk(acc), tyy = stY + (stH - 16) / 2;
  p += t(P, { f: 'm', x: g.margin * k + 16, y: tyy, size: 12, c: Sk.ink, h: RF.date }) + t(P, { f: 'm', x: g.margin * k + g.inner * k - (a4 ? 160 : 184) * k + 12, y: tyy, size: 12, c: Ka.ink, h: RF.admitOne });
  for (let y = g.headY + 32; y < g.footY; y += 32) p += rect(P, { x: g.margin * k, y: y * k, w: g.inner * k, h: 1, bg: line });
  p += rect(P, { x: 0, y: g.headY * k, w: sw, h: 1, bg: rgba(stock, 0.55) });
  p += perf(PN, g.margin * k, g.footY * k, g.inner * k, stock, false);
  let s =rect(P, { x: sx, y: sy, w: sw, h: sh, bg: night, st: 'overflow:hidden', html: p });
  s += t(P, { f: 'm', x: sx, y: sy + sh + 16, size: 12, c: 'quiet', h: fill(GR.caption, { k: Math.round(k * 1000) / 1000 }) });
  // the spec ticket
  const tx = a4 ? g.col(4) : g.col(9), tw = g.right - tx, th = sh, ssw = 72, Kt = sk(acc);
  const rows = [['Page', `${g.w} x ${g.h}`], ['Margin', `${g.margin} px`], ['Columns', `${g.cols} x ${g.colW} px`], ['Gutter', `${g.gutter} px`], ['Baseline', `${g.baseline} px`], ['Head hairline', `y ${g.headY}`], ['Foot hairline', `y ${g.footY}`]];
  const shown = a4 ? [rows[0], rows[1], rows[5], rows[6]] : rows;
  s += ticket(P, { x: tx, y: sy, w: tw, h: th, body: night, stub: acc, sw: ssw, at: 'bottom' });
  s += t(P, { f: 'm', x: tx + 24, y: sy + 20, size: 12, c: N.quiet, h: GR.title });
  s += kv(PN, { x: tx + 24, y: sy + 44, w: tw - 48, rows: shown, rh: a4 ? 56 : 32 });
  const ly0 = sy + 44 + shown.length * (a4 ? 56 : 32) + 32, leg = [['band', GR.column], ['line', fill(GR.baseline, { n: g.baseline * 4 })], ['perf', GR.foot]];
  leg.forEach(([kind, txt], i) => {
    const yy = ly0 + i * (a4 ? 72 : 36);
    if (kind === 'band') s += rect(P, { x: tx + 24, y: yy, w: 24, h: 16, bg: bandc, bd: N.hair });
    else if (kind === 'line') s += rect(P, { x: tx + 24, y: yy + 8, w: 24, h: 1, bg: N.ink });
    else s += perf(P, tx + 24, yy + 8, 24, N.ink, false);
    s += t(P, { f: 'm', x: tx + 64, y: yy, w: tw - 88, size: 12, line: 16, c: N.ink, h: txt });
  });
  const py = sy + th - ssw;
  s += t(P, { f: 'm', x: tx + 24, y: py + 28, size: 12, c: Kt.ink, h: theme.brand.refs.admitOne }) + t(P, { f: 'm', right: tx + tw - 24, y: py + 28, size: 12, c: Kt.ink, h: `No. ${pad4(ctx.folio)}` });
  if (a4) {
    // A4: the three numbers the poster is built on, as stubs under it
    const vals = [[String(g.cols), fill(GR.stats[0], { w: g.colW })], [String(g.gutter), GR.stats[1]], [String(g.baseline), GR.stats[2]]], bh = 208, by = 1048 - bh;
    vals.forEach(([v, lab], i) => {
      const x = g.col(i * 2), w = g.span(2);
      s += ticket(P, { x, y: by, w, h: bh, body: night, stub: acc, sw: 56, at: 'bottom' });
      s += t(P, { f: 'm', x: x + 20, y: by + 20, size: 12, c: N.quiet, h: lab }) + dsp(P, { x: x + 20, base: by + 112, size: 48, line: 48, c: N.ink, h: v });
      s += t(P, { f: 'm', x: x + 20, y: by + bh - 56 + 20, size: 12, c: Kt.ink, h: theme.brand.refs.admitOne }) + t(P, { f: 'm', right: x + w - 20, y: by + bh - 56 + 20, size: 12, c: Kt.ink, h: `${pad2(i + 1)} OF ${pad2(vals.length)}` });
    });
  }
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- imagery: three posters as the image frames
export function imagery(theme, size, ctx) {
  const { night, stock, band, sk, N, rgba } = pal(theme);
  const P = kit(theme, size, ctx, stock), g = P.g, a4 = g.a4, B = theme.brand, RF = B.refs, acc = theme.accent, FOOT = 72;
  const poster = (x, y, w, h, bg, no, inner, clip = '') => {
    let s = rect(P, { x, y, w, h: h - FOOT, bg, bd: edge(bg, P.ground) ? 'hair' : null, st: 'overflow:hidden', html: clip });
    s += rect(P, { x, y: y + h - FOOT, w, h: FOOT, bg: night });
    s += perf(P, x + 12, y + h - FOOT, w - 24, P.ground, false) + notch(P, x, y + h - FOOT, P.ground) + notch(P, x + w, y + h - FOOT, P.ground);
    s += inner;
    s += t(P, { f: 'm', x: x + 20, y: y + h - FOOT + 28, size: 12, c: N.quiet, h: RF.date }) + t(P, { f: 'm', right: x + w - 20, y: y + h - FOOT + 28, size: 12, c: N.ink, h: `No. ${pad4(no)}` });
    return s;
  };
  const pw = g.span(a4 ? 3 : 4), ph = a4 ? 520 : 504, y = 96;
  // 1: type as image. The mark's own symbol, large, under an ENCORE PRESENTS line.
  const x1 = g.col(0), c1 = x1 + pw / 2, ih = ph - FOOT, ms = a4 ? 232 : 232;
  let s = poster(x1, y, pw, ph, night, 1,
    cen(P, { f: 'm', cx: c1, y: y + 24, size: 12, c: N.quiet, h: RF.presents, w: 160 }) + perf(P, x1 + 16, y + 32, pw / 2 - 80 - 16 - 8, N.quiet, false) + perf(P, c1 + 88, y + 32, pw / 2 - 80 - 16 - 8, N.quiet, false) +
    rect(P, { x: c1 - ms / 2, y: y + (ih - ms) / 2 + 12, w: ms, h: ms, html: theme.hooks.mark(ms, stock, acc, 'im1') }));
  s += t(P, { x: x1, y: y + ph + 8, w: pw, size: 12, c: 'quiet', h: RF.captions[0] });
  // 2: colour as image. Fields at the brand's own proportion.
  const x2 = g.col(a4 ? 3 : 4), tot = theme.colours.reduce((a, c) => a + c.share, 0);
  let hx = 0, bs = '';
  theme.colours.forEach((c, i, arr) => { const ww = i === arr.length - 1 ? pw - hx : Math.round((c.share / tot) * pw); bs += `<div class="a" style="left:${hx}px;top:0;width:${ww}px;height:${ih}px;background:${c.hex}"></div>`; hx += ww; });
  s += poster(x2, y, pw, ph, night, 2, '', bs) + rect(P, { x: x2, y, w: pw, h: ph - FOOT, bd: 'hair' });
  s += t(P, { x: x2, y: y + ph + 8, w: pw, size: 12, c: 'quiet', h: RF.captions[1] });
  // 3: product UI drawn in code. The pass on a phone.
  const x3 = a4 ? g.col(0) : g.col(8), y3 = a4 ? 696 : y, w3 = a4 ? g.inner : pw, h3 = a4 ? 314 : ph, ih3 = h3 - FOOT, PS = RF.pass, Sk = sk(stock), Kt = sk(acc);
  let u = t(P, { f: 'm', x: x3 + 24, y: y3 + 24, size: 12, c: N.quiet, h: PS.head }) + t(P, { x: x3 + 24, y: y3 + 48, size: 16, line: 24, c: N.ink, h: PS.who });
  const tkw = a4 ? 330 : w3 - 48, tkx = a4 ? x3 + w3 - 24 - tkw : x3 + 24, tky = a4 ? y3 + 24 : y3 + 96, tkh = a4 ? ih3 - 48 : 200;
  u += ticket(P, { x: tkx, y: tky, w: tkw, h: tkh, body: stock, stub: acc, sw: 96, ground: night });
  u += t(P, { f: 'm', x: tkx + 20, y: tky + 20, size: 12, c: Sk.quiet, h: PS.room }) + dsp(P, { x: tkx + 20, base: tky + 84, size: 24, line: 32, c: Sk.ink, h: RF.headline }) + t(P, { f: 'm', x: tkx + 20, y: tky + tkh - 36, size: 12, c: Sk.quiet, h: PS.when });
  u += t(P, { f: 'm', x: tkx + tkw - 96 + 16, y: tky + 20, size: 12, c: Kt.ink, h: PS.admit }) + t(P, { f: 'm', x: tkx + tkw - 96 + 16, y: tky + tkh - 36, size: 12, c: Kt.ink, h: `No. ${pad4(1)}` });
  const bw3 = a4 ? 240 : w3 - 48, bx3 = x3 + 24, by3 = y3 + ih3 - 64;
  u += rect(P, { x: bx3, y: by3, w: bw3, h: 40, bg: acc }) + t(P, { x: bx3, y: by3 + 8, w: bw3, ta: 'center', size: 16, line: 24, wt: 500, c: Kt.ink, h: PS.button });
  s += poster(x3, y3, w3, h3, night, 3, u, '');
  s += t(P, { x: x3, y: y3 + h3 + 8, w: w3, size: 12, c: 'quiet', h: RF.captions[2] });
  return dlFrame(P, s);
}

// ---------------------------------------------------------------- device: the perforation and the stub
export function device(theme, size, ctx) {
  const { night, stock, band, sk, N, rgba } = pal(theme);
  const P = kit(theme, size, ctx, stock), g = P.g, a4 = g.a4, D = theme.brand.deviceNote, RF = theme.brand.refs, DV = RF.device, acc = theme.accent, Kt = sk(acc);
  let s = '';
  // the hero: one ticket, the device named on the body, the stub beside it
  const hy = 96, hh = a4 ? 384 : 232, hsw = a4 ? 96 : g.right - g.col(9), hx = g.col(0), hbw = a4 ? g.inner : g.inner - hsw, tsz = a4 ? 40 : 48, bsz = a4 ? 15 : 16;
  s += ticket(P, { x: hx, y: hy, w: g.inner, h: hh, body: night, stub: acc, sw: hsw, at: a4 ? 'bottom' : 'right' });
  s += t(P, { f: 'm', x: hx + 32, y: hy + 24, size: 12, c: N.quiet, h: RF.deviceHead });
  s += dsp(P, { x: hx + 32, base: hy + (a4 ? 76 : 88), size: tsz, line: tsz, c: N.ink, h: DV.title });
  if (!a4) {
    const cw = (hbw - 64 - 32) / 2;
    [['WHAT IT IS', D.what], ['WHERE IT GOES', D.where]].forEach(([k, v], i) => { const x = hx + 32 + i * (cw + 32); s += t(P, { f: 'm', x, y: hy + 112, size: 12, c: N.quiet, h: k }) + t(P, { x, y: hy + 136, w: cw, size: bsz, line: 24, c: N.ink, h: v }); });
    const sx = hx + hbw + 24;
    s += t(P, { f: 'm', x: sx, y: hy + 24, size: 12, c: Kt.ink, h: theme.brand.refs.admitOne }) + dsp(P, { x: sx, base: hy + 88, size: 24, line: 32, c: Kt.ink, h: DV.stub });
    s += t(P, { x: sx, y: hy + 112, w: hsw - 48, size: bsz, line: 24, c: Kt.ink, h: D.dos[2] }) + t(P, { f: 'm', x: sx, y: hy + hh - 40, size: 12, c: Kt.ink, h: `No. ${pad4(ctx.folio)}` });
  } else {
    [['WHAT IT IS', D.what, 104], ['WHERE IT GOES', D.where, 192]].forEach(([k, v, dy]) => { s += t(P, { f: 'm', x: hx + 32, y: hy + dy, size: 12, c: N.quiet, h: k }) + t(P, { x: hx + 32, y: hy + dy + 24, w: g.inner - 64, size: bsz, line: 24, c: N.ink, h: v }); });
    const py = hy + hh - hsw;
    s += dsp(P, { x: hx + 32, base: py + 74, size: 24, line: 32, c: Kt.ink, h: DV.stub }) + t(P, { f: 'm', x: hx + 32, y: py + 14, size: 12, c: Kt.ink, h: theme.brand.refs.admitOne });
    s += t(P, { f: 'm', right: hx + g.inner - 32, y: py + 14, size: 12, c: Kt.ink, h: `No. ${pad4(ctx.folio)}` }) + t(P, { x: hx + g.inner / 2, y: py + 40, w: g.inner / 2 - 32, size: bsz, line: 24, ta: 'right', c: Kt.ink, h: D.dos[2] });
  }
  // row two: the perforation at 8 times, the stub at life size, the rules
  const ry = hy + hh + 24, rh = a4 ? 280 : 648 - ry, tw = g.span(a4 ? 3 : 4), x2 = g.col(a4 ? 3 : 4), x3 = g.col(8);
  const zx = g.col(0), sx0 = zx + (a4 ? 196 : 220), cy0 = ry + 36 + 16, zN = Math.floor((rh - 56) / 64);
  s += rect(P, { x: zx, y: ry, w: sx0 - zx, h: rh, bg: night }) + rect(P, { x: sx0, y: ry, w: zx + tw - sx0, h: rh, bg: acc });
  for (let i = 0; i < zN; i++) s += rect(P, { x: sx0 - 16, y: cy0 + i * 64 - 16, w: 32, h: 32, r: 16, bg: P.ground });
  s += t(P, { f: 'm', x: zx + 20, y: cy0 - 28, size: 12, c: N.ink, h: DV.hole }) + hr(P, sx0 - 16 - 48, cy0, 48, N.quiet);
  s += rect(P, { x: sx0 - 40, y: cy0 + 64, w: 1, h: 64, bg: N.quiet }) + hr(P, sx0 - 44, cy0 + 64, 9, N.quiet) + hr(P, sx0 - 44, cy0 + 128, 9, N.quiet);
  s += t(P, { f: 'm', right: sx0 - 52, y: cy0 + 80, size: 12, c: N.ink, h: DV.pitch }) + t(P, { f: 'm', right: sx0 - 52, y: cy0 + 96, size: 12, c: N.quiet, h: DV.pitchOf });
  s += t(P, { f: 'm', x: zx + 20, y: ry + rh - 36, size: 12, c: N.quiet, h: DV.zoom });
  s += t(P, { f: 'm', x: sx0 + 24, y: ry + 24, size: 12, c: Kt.ink, h: DV.stubTag }) + t(P, { f: 'm', x: sx0 + 24, y: ry + rh - 36, size: 12, c: Kt.ink, h: up(accName(theme)) });
  // life size
  const Bt = sk(band), lh = 240, lw = tw, lsw = 96;
  s += ticket(P, { x: x2, y: ry, w: lw, h: lh, body: band, stub: acc, sw: lsw });
  s += t(P, { f: 'm', x: x2 + 20, y: ry + 20, size: 12, c: Bt.quiet, h: RF.pass.room }) + dsp(P, { x: x2 + 20, base: ry + lh - 64, size: 24, line: 32, c: Bt.ink, h: RF.headline }) + t(P, { f: 'm', x: x2 + 20, y: ry + lh - 36, size: 12, c: Bt.quiet, h: RF.admit });
  s += t(P, { f: 'm', x: x2 + lw - lsw + 16, y: ry + 20, size: 12, c: Kt.ink, h: 'No.' }) + t(P, { f: 'm', x: x2 + lw - lsw + 16, y: ry + lh - 36, size: 12, c: Kt.ink, h: pad4(1) });
  s += t(P, { f: 'm', x: x2, y: ry + lh + 16, size: 12, c: 'quiet', h: DV.life });
  // the rules
  const rx = a4 ? g.col(0) : x3, ryy = a4 ? ry + rh + 24 : ry, rw = a4 ? g.inner : tw, rhh = a4 ? 1048 - ryy : rh, rsw = 64, rbh = rhh - rsw, step = Math.floor((rbh - 48) / D.dos.length);
  s += ticket(P, { x: rx, y: ryy, w: rw, h: rhh, body: night, stub: acc, sw: rsw, at: 'bottom' });
  s += t(P, { f: 'm', x: rx + 24, y: ryy + 20, size: 12, c: N.quiet, h: DV.rules });
  D.dos.forEach((d, i) => {
    const yy = ryy + 48 + i * step;
    s += hr(P, rx + 24, yy, rw - 48, N.hair) + t(P, { f: 'm', x: rx + 24, y: yy + 14, size: 12, c: N.quiet, h: pad2(i + 1) }) + t(P, { x: rx + 64, y: yy + 10, w: rw - 88, size: bsz, line: 24, c: N.ink, h: d });
  });
  s += t(P, { f: 'm', x: rx + 24, y: ryy + rhh - rsw + 24, size: 12, c: Kt.ink, h: theme.brand.refs.admitOne }) + t(P, { f: 'm', right: rx + rw - 24, y: ryy + rhh - rsw + 24, size: 12, c: Kt.ink, h: `No. ${pad4(ctx.folio)}` });
  return dlFrame(P, s, { perf: true });
}
