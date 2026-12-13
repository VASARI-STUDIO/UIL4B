// Dispatch reference pages as forms that the restyle files do not replace: scale, misuse, system, pairs. The others are in restyle.js and restyle2.js. Every page is boxed, numbered cells that run
// edge to edge across the live area (16:9: x 48 to 1232, y 96 to 648; A4: x 40 to 754, y 96 to 1048), with a 16:9 and an A4 variant each.
// Same grammar as pages.js: 1 px Asphalt rules, a numbered mono label in each cell's top-left corner, one Signal element a page.
import { rect, t, logoHtml, esc, tones, textOn } from '../../08_v2_book/lib/blocks.js';
import { oklch, ramp, ratioText, contrast, mix } from '../../08_v2_book/lib/tones.js';
import { C, D, QUIET, pad2, bars } from './tokens.js';
import { cell, mk, mono, bigCaps, fit, INK, STOCK } from './pages.js';
const art = (h) => h.replace('class="a lg"', 'data-nocheck class="a lg"');

const up = (s) => s.toUpperCase();

// Text centred vertically (or start / end) in a box. The browser wraps it; the box is only the frame.
function vtext(P, x, y, w, h, o) {
  const size = o.size || 16, line = o.line || (size <= 12 ? 16 : size <= 16 ? 24 : 32), f = o.f || 'b', T = P.theme.fonts;
  const fam = f === 'd' ? T.display : f === 'm' ? T.mono : T.body, wt = o.wt ?? (f === 'd' ? 800 : 400);
  const al = o.va === 'end' ? 'flex-end' : o.va === 'start' ? 'flex-start' : 'center';
  return rect(P, { x, y, w, h, st: `display:flex;align-items:${al};`, html: `<div style="width:100%;font-family:${fam};font-size:${size}px;line-height:${line}px;font-weight:${wt};letter-spacing:0;color:${o.c || INK};${o.st || ''}">${o.html ?? esc(o.h)}</div>` });
}

// ---------------------------------------------------------------- scale: the six UI roles, each sample with its spec
const scale = mk((P, { g, a4, X }, ctx, theme) => {
  const U = theme.uiType;
  let s = '', y = 96;
  const sample = (x, y0, w, h, u, no) => cell(P, x, y0, x + w, y0 + h, { no, label: 'SAMPLE' }) + vtext(P, x + 16, y0 + 20, w - 32, h - 20, { size: u.size, line: u.line, f: u.f || 'b', wt: u.weight, h: u.sample, st: u.f === 'd' ? 'white-space:nowrap' : '' });
  if (!a4) {
    const hs = [136, 88, 88, 88, 76, 76];
    U.forEach((u, i) => {
      const b = y + hs[i];
      s += cell(P, X(0), y, X(2), b, { no: String(i + 1), label: up(u.name), bg: i === 0 ? C.signal : STOCK, lc: i === 0 ? INK : QUIET }) + mono(P, X(0) + 8, y + 28, `${u.size} / ${u.line} / ${u.weight}`, { c: INK });
      s += sample(X(2), y, X(8) - X(2), hs[i], u, `${i + 1}A`);
      s += cell(P, X(8), y, g.right, b, { no: `${i + 1}B`, label: 'USE' }) + vtext(P, X(8) + 8, y + 22, g.right - X(8) - 16, hs[i] - 26, { size: 16, line: 24, h: u.use, va: 'start' });
      y = b;
    });
  } else {
    const hs = [170, 104, 104, 96, 96, 94];
    U.forEach((u, i) => {
      s += cell(P, X(0), y, X(2), y + 48, { no: String(i + 1), label: up(u.name), bg: i === 0 ? C.signal : STOCK, lc: i === 0 ? INK : QUIET }) + mono(P, X(0) + 88, y + 6, `${u.size} / ${u.line} / ${u.weight}`, { c: INK });
      s += cell(P, X(2), y, g.right, y + 48, { no: `${i + 1}A`, label: 'USE' }) + t(P, { x: X(2) + 8, y: y + 20, size: 16, line: 24, c: INK, h: u.use });
      s += sample(X(0), y + 48, g.inner, hs[i], u, `${i + 1}B`);
      y += 48 + hs[i];
    });
  }
  return s;
});

// Export rules: every colour is read from theme.colours (3 to 9, any hue) or theme.roles, never by name or index; the form ink and stock come from
// theme.inkDark and theme.panels.light; all copy is in theme.brand.refs; the brand name is only ever set by the browser (logoHtml, or one text node).
const fm = (theme) => {
  const ink = theme.inkDark, stock = theme.panels.light, T = tones(stock, ink, theme.inkLight), Dk = tones(ink, ink, theme.inkLight);
  const cs = theme.colours, acc = cs.reduce((m, c) => (oklch(c.hex).c > oklch(m.hex).c ? c : m), cs[0]);
  return { ink, stock, quiet: T.quiet, hair: T.hair, wash: T.wash, onInk: Dk.ink, onInkQuiet: Dk.quiet, accent: acc.hex, onAccent: textOn(acc.hex, ink, theme.inkLight), light: theme.inkLight };
};
const bx = (P, f, x0, y0, x1, y1, o = {}) => cell(P, x0, y0, x1, y1, { bg: f.stock, bd: f.ink, lc: f.quiet, ...o });
const hd = (P, f, x0, y0, x1, y1, no, label) => bx(P, f, x0, y0, x1, y1, { bg: f.ink, lc: f.onInkQuiet }) + vt(P, f, x0 + 8, y0 + 4, x1 - x0 - 16, y1 - y0 - 8, { f: 'm', size: 12, line: 16, c: f.onInk, html: `${no}${NBS}${esc(label)}` });
const vt = (P, f, x, y, w, h, o) => vtext(P, x, y, w, h, { c: f.ink, ...o });
const mn = (P, f, x, y, h, o = {}) => mono(P, x, y, h, { c: f.ink, ...o });
const NBS = '  ';

// ---------------------------------------------------------------- misuse: a failed job notice, one stamped line per wrong use
function faultArt(P, theme, f, key, i, bg) {
  const h = 39, M = theme.misuse, plain = (o = {}) => logoHtml(P, 'lockup', { h, fg: f.ink, ac: theme.accent, id: `mx${i}`, ...o });
  let inner = plain(), wrap = '';
  if (key === 'stretch') wrap = 'transform:scaleX(1.55)';
  else if (key === 'recolour') inner = plain({ fg: M.wrong, ac: M.wrong2 });
  else if (key === 'rotate') wrap = 'transform:rotate(-14deg)';
  else if (key === 'crowd') inner = `<span style="display:inline-flex;align-items:center;gap:6px">${theme.hooks.mark(24, f.quiet, f.quiet, 'mc' + i)}${plain()}</span>`;
  else if (key === 'ground') { const c = mix(bg, f.ink, 0.1); inner = plain({ fg: c, ac: c }); }
  else if (key === 'face') inner = `<span style="display:inline-flex;align-items:center;gap:${Math.round(h * 0.28)}px">${theme.hooks.mark(h, f.ink, theme.accent || f.ink, 'mf' + i)}<span style="font:italic 400 24px/1 Georgia,serif;color:${f.ink}">${esc(theme.brand.name)}</span></span>`;
  return { inner, wrap };
}
const misuse = mk((P, { g, a4, X }, ctx, theme) => {
  const f = fm(theme), R = theme.brand.refs.misuse, fl = R.faults, n = fl.length, hy = 96, hb = 168, hx = a4 ? [0, 2, 4, 6] : [0, 4, 8, 12];
  let s = bx(P, f, X(hx[0]), hy, X(hx[1]), hb, { no: '1', label: R.reportHead }) + vt(P, f, X(hx[0]) + 8, hy + 24, X(hx[1]) - X(hx[0]) - 16, hb - hy - 28, { f: 'd', size: 16, line: 24, va: 'start', h: R.report });
  s += bx(P, f, X(hx[1]), hy, X(hx[2]), hb, { no: '2', label: R.noHead }) + mn(P, f, X(hx[1]) + 8, hy + 38, R.no) + bars(P, X(hx[2]) - 8 - 112, hy + 28, 112, 32, R.no, f.ink);
  s += bx(P, f, X(hx[2]), hy, X(hx[3]), hb, { bg: f.accent, lc: f.onAccent, no: '3', label: R.rulingHead }) + vt(P, f, X(hx[2]) + 8, hy + 24, X(hx[3]) - X(hx[2]) - 16, hb - hy - 28, { f: 'd', size: 16, line: 24, va: 'start', c: f.onAccent, h: R.ruling.replaceAll('{n}', n) });
  const per = a4 ? 1 : 3, cw = a4 ? 6 : 4, rows = Math.ceil(n / per), ry = (r) => hb + Math.round((((!a4 && n <= 3) ? 480 : g.liveBottom - hb) * r) / rows), bh = a4 ? 112 : 96;
  fl.forEach((x, i) => {
    const r = Math.floor(i / per), c = i % per, x0 = X(c * cw), x1 = X((c + 1) * cw), xc = X(c * cw + 1), y0 = ry(r), y1 = ry(r + 1), ly = y1 - bh, art = faultArt(P, theme, f, x.key, i, f.stock);
    s += bx(P, f, x0, y0, x1, ly, { no: `${i + 1}A`, label: `${R.itemHead}${NBS}${pad2(i + 1)}` });
    const box = rect(P, { x: x0 + 1, y: y0 + 1, w: x1 - x0 - 1, h: ly - y0 - 1, st: 'display:flex;align-items:center;justify-content:center;padding-top:28px;overflow:hidden;', html: `<span data-fit="${x1 - x0 - 48}" style="display:block;${art.wrap}">${art.inner}</span>` });
    s += box;
    s += t(P, { f: 'd', size: 16, line: 24, right: x1 - 10, y: y0 + 10, c: f.stock, st: `background:${f.ink};padding:4px 10px;`, h: R.stamp });
    s += bx(P, f, x0, ly, xc, y1, { no: `${i + 1}B`, label: R.codeHead }) + bigCaps(P, { x: x0 + 8, y: ly + 24, size: 24, line: 32, c: f.ink, h: x.code }) + mn(P, f, x0 + 8, ly + 60, x.name, { c: f.quiet });
    s += bx(P, f, xc, ly, x1, y1, { no: `${i + 1}C`, label: R.reasonHead }) + vt(P, f, xc + 8, ly + 24, x1 - xc - 16, bh - 28, { size: 16, line: 24, va: 'start', h: x.cap });
  });
  return s;
});

// ---------------------------------------------------------------- system: the colour roles as a job card legend
const system = mk((P, { g, a4, X }, ctx, theme) => {
  const f = fm(theme), S = theme.brand.refs.system, H = S.heads, n = S.roles.length, cs = theme.colours;
  const nameOf = (hex) => cs.find((c) => c.hex.toLowerCase() === hex.toLowerCase())?.name;
  const C2 = a4 ? { role: [0, 2], light: [2, 3], dark: [3, 4], rl: [4, 5], rd: [5, 6] } : { no: [0, 1], role: [1, 4], token: [4, 6], light: [6, 8], rl: [8, 9], dark: [9, 11], rd: [11, 12] };
  const heads = { no: H.no, role: H.role, token: H.token, light: H.light, dark: H.dark, rl: H.ratio, rd: H.ratio };
  // merged from system, tints and pairs: the ratio cells carry the contrast class (A, B, C), and a neutral ramp strip closes the page
  const SH = a4 ? 140 : 64, hy1 = 96 + (a4 ? 36 : 28), yEnd = g.liveBottom - SH, ry = (i) => hy1 + Math.round(((yEnd - hy1) * i) / n), ks = Object.keys(C2);
  const cls = (a, b) => { const r = contrast(a, b); return r >= 4.5 ? 'A' : r >= 3 ? 'B' : 'C'; };
  let s = '';
  ks.forEach((k, j) => { s += hd(P, f, X(C2[k][0]), 96, X(C2[k][1]), hy1, j + 1, heads[k]); });
  S.roles.forEach((role, i) => {
    const a = ry(i), b = ry(i + 1), rh = b - a, sig = !!role.signal;
    if (!a4) {
      s += bx(P, f, X(0), a, X(1), b, { bg: sig ? f.accent : f.stock }) + vt(P, f, X(0) + 8, a, X(1) - X(0) - 16, rh, { f: 'd', size: 16, line: 24, c: sig ? f.onAccent : f.ink, h: pad2(i + 1) });
      s += bx(P, f, X(C2.role[0]), a, X(C2.role[1]), b) + vt(P, f, X(C2.role[0]) + 8, a, X(C2.role[1]) - X(C2.role[0]) - 16, rh, { f: 'd', size: 16, line: 24, h: role.label });
      s += bx(P, f, X(C2.token[0]), a, X(C2.token[1]), b) + mn(P, f, X(C2.token[0]) + 8, a + rh / 2 - 8, role.token);
    } else {
      s += bx(P, f, X(0), a, X(2), b, { bg: sig ? f.accent : f.stock }) + mn(P, f, X(0) + 8, a + 6, pad2(i + 1), { c: sig ? f.onAccent : f.quiet });
      s += vt(P, f, X(0) + 8, a + 24, X(2) - X(0) - 16, 24, { f: 'd', size: 16, line: 24, c: sig ? f.onAccent : f.ink, h: role.label }) + mn(P, f, X(0) + 8, a + 50, role.token, { c: sig ? f.onAccent : f.quiet });
    }
    [['light', 'rl'], ['dark', 'rd']].forEach(([th, rk]) => {
      const hex = theme.roles[th][role.key], tc = textOn(hex, f.ink, f.light), x0 = X(C2[th][0]), x1 = X(C2[th][1]), y = a + Math.round((rh - 32) / 2);
      const tight = rh < 44, nm = (nameOf(hex) || S.derived).toUpperCase(), onHex = role.on && theme.roles[th][role.on];
      s += bx(P, f, x0, a, x1, b, { bg: hex });
      s += tight ? mn(P, f, x0 + 8, a + rh / 2 - 8, `${hex.toUpperCase()}  ${nm}`, { c: tc }) : mn(P, f, x0 + 8, y, hex.toUpperCase(), { c: tc }) + mn(P, f, x0 + 8, y + 16, nm, { c: tc });
      s += bx(P, f, X(C2[rk][0]), a, X(C2[rk][1]), b);
      if (role.on) {
        const on = `${S.on} ${S.roles.find((r) => r.key === role.on).label}`.toUpperCase(), rt = `${cls(hex, onHex)}  ${ratioText(hex, onHex)}`;
        s += tight ? mn(P, f, X(C2[rk][0]) + 8, a + rh / 2 - 8, rt) : mn(P, f, X(C2[rk][0]) + 8, y, rt) + mn(P, f, X(C2[rk][0]) + 8, y + 16, on, { c: f.quiet });
      }
    });
  });
  // the strip: the darkest neutral's ramp, 50 to 900, and the three contrast classes the ratio cells use
  const neu = [...cs].filter((c) => oklch(c.hex).c < 0.03).sort((p, q) => oklch(p.hex).l - oklch(q.hex).l)[0] || cs[0], sy = yEnd + 8, sh = a4 ? 44 : 24;
  s += mono(P, X(0), sy, S.ramp, { c: f.quiet });
  if (a4) S.classes.forEach((k, i) => { s += mono(P, X(0), sy + 24 + i * 16, k, { c: f.ink }); });
  else s += t(P, { f: 'm', right: g.right, y: sy, size: 12, c: f.quiet, h: S.classes.join('  /  ') });
  const ry0 = a4 ? sy + 84 : sy + 20;
  ramp(neu.hex).steps.forEach((st, i) => {
    const x0 = X(0) + Math.round((g.inner * i) / 10), x1 = X(0) + Math.round((g.inner * (i + 1)) / 10);
    s += rect(P, { x: x0, y: ry0, w: x1 - x0, h: sh, bg: st.hex }) + mn(P, f, x0 + 4, ry0 + (sh - 16) / 2, String(st.step), { c: textOn(st.hex, f.ink, f.light) });
  });
  return s;
});

// ---------------------------------------------------------------- pairs: a load-compatibility table, the contrast ratio is the weight
const pairs = mk((P, { g, a4, X }, ctx, theme) => {
  const f = fm(theme), Q = theme.brand.refs.pairs, cs = theme.colours, n = cs.length, lx = X(a4 ? 1 : 2), hy1 = 96 + (a4 ? 56 : 40), kt = g.liveBottom - 64;
  const ex = (j) => Math.round(lx + ((g.right - lx) * j) / n), ey = (i) => Math.round(hy1 + ((kt - hy1) * i) / n);
  let s = bx(P, f, X(0), 96, lx, hy1, { bg: f.ink }) + vt(P, f, X(0) + 8, 100, lx - X(0) - 16, hy1 - 104, { f: 'm', size: 12, line: 16, c: f.onInk, h: Q.axis, va: 'start' });
  cs.forEach((c, j) => { s += hd(P, f, ex(j), 96, ex(j + 1), hy1, j + 1, c.name.toUpperCase()); });
  cs.forEach((fg, i) => {
    const a = ey(i), b = ey(i + 1);
    s += bx(P, f, X(0), a, lx, b, { no: String(i + 1), label: Q.rowHead });
    s += rect(P, { x: X(0) + 8, y: a + 30, w: 20, h: 20, bg: fg.hex, bd: f.ink }) + vt(P, f, X(0) + 36, a + 26, lx - X(0) - 44, 56, { f: a4 ? 'm' : 'b', size: a4 ? 12 : 16, line: a4 ? 16 : 24, wt: a4 ? 400 : 500, va: 'start', h: a4 ? fg.name.toUpperCase() : fg.name });
    cs.forEach((bg, j) => {
      const x0 = ex(j), x1 = ex(j + 1), cw = x1 - x0, ch = b - a, T = tones(bg.hex, f.ink, f.light), r = contrast(fg.hex, bg.hex);
      s += bx(P, f, x0, a, x1, b, { bg: bg.hex });
      if (i === j) { s += vt(P, f, x0 + 8, a + 6, cw - 16, ch - 12, { f: 'm', size: 12, line: 16, c: T.quiet, va: 'start', h: Q.same }); return; }
      const cl = r >= 4.5 ? 0 : r >= 3 ? 1 : 2, sa = ch >= 72 ? 24 : 16;
      s += t(P, { f: 'd', x: x0 + 8, y: a + 6, size: sa, line: sa === 24 ? 32 : 24, c: fg.hex, h: 'Aa' });
      s += mono(P, x1 - 8 - 7.2 * Q.classes[cl].code.length, a + 8, Q.classes[cl].code, { c: T.ink });
      s += mn(P, f, x0 + 8, b - 30, ratioText(fg.hex, bg.hex), { c: T.ink });
      s += rect(P, { x: x0 + 8, y: b - 12, w: Math.max(2, Math.round((cw - 16) * Math.min(r, 21) / 21)), h: 4, bg: T.ink });
    });
  });
  s += bx(P, f, X(0), kt, g.right, kt + 32, { no: String(n + 2), label: Q.gauge });
  const kx = a4 ? [0, 2, 4, 6] : [0, 4, 8, 12];
  Q.classes.forEach((k, i) => { s += bx(P, f, X(kx[i]), kt + 32, X(kx[i + 1]), g.liveBottom, { no: k.code, label: `${k.t.toUpperCase()}${NBS}${k.from.toUpperCase()}` }); });
  return s;
});


export const refPages = { scale, misuse, system, pairs };
