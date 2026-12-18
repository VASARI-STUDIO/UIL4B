// Toolbook pages, batch B2: colour-roles, type, icons. Each has its own layout family and draws its tools inside the app object they belong in.
// The strip lights one tool per page (tokens.js strip()). A customer's book (theme.source) draws its own colours, fonts and mark into the same objects; a slot with nothing to
// say is left neutral, never filled with the sample's words.
import { tx, t, rect, esc, sc, frame, page, panel, demo, mix, contrast, verdictWord, toolLabel, CONTENT_TOP, C, DEVICE } from './tokens.js';
import { faceFor, measure } from '../../08_v2_book/lib/brand/fit.js';

const centred = (h) => `height:${h}px;line-height:${h}px;`;   // not flex: a flex row drops the space either side of an inline span
const base = (f) => String(f).split('/').pop();
// a name too long for its field is cut on a word and ends in an ellipsis (measured with the body face, so the browser never clips it)
export const clip = (th, s, size, w) => {
  const f = faceFor(th, 'body', 400);
  if (measure(s, f, size, 0) <= w) return s;
  const words = s.split(' ');
  while (words.length > 1 && measure(words.join(' ') + '…', f, size, 0) > w) words.pop();
  return words.join(' ') + '…';
};
const gradeOf =(r) => { const w = verdictWord(r); return w === 'No' ? 'Fail' : w; };
const ratioText = (r) => (r >= 10 ? r.toFixed(1) : r.toFixed(2));

// ---- colour-roles.
// An app window drawn as vectors: a sidebar with a selected tool, a title and a soft line, a field with a focus ring, a primary and a disabled button, and three status toasts.
// Each role is labelled where it is used, with its hex. 16:9 draws the same window twice, light (labelled) and dark. Under it, a small table of the pairs in use, and the Gradient
// tool's output (inside demo(): the one gradient in the book, never behind type, not a sheet colour). Roles come from theme.roles, so a customer's own palette fills the same UI.
const TOOLS_SIDE = ['Palette', 'Tint', 'Gradient', 'Contrast', 'Roles'];
function app(P, x, y, w, h, R, flags, title, valueText) {
  const g = P.g, a4 = g.a4, lab = sc(g, 'label'), body = sc(g, 'body'), CH = 32, SW = a4 ? 150 : 140, by = y + CH, bh = h - CH, mx = x + SW;
  const H = { title: 42, field: 36, btn: 36, toast: 40 }, ew = a4 ? 300 : 250, pad = 16;
  const items = ['title', 'field', 'btn', 'toast', 'toast', 'toast'], total = items.reduce((s, k) => s + H[k], 0), gap = (bh - 2 * pad - total) / (items.length - 1);
  const flag = (fx, fy, fh, name, hex, stack) => (flags ? t(P, { fixed: true, x: fx, y: fy, w: 200, size: lab.size, line: lab.line, wt: 400, c: R.textSoft, st: centred(fh), html: `<b style="font-weight:600;color:${R.text}">${esc(name)}</b>${stack ? '' : `<span style="font-family:${P.theme.fonts.mono};margin-left:8px">${esc(hex.toUpperCase())}</span>`}` })
    + (stack ? t(P, { fixed: true, f: 'm', x: fx, y: fy + 18, size: lab.size, line: lab.line, wt: 400, c: R.textSoft, h: hex.toUpperCase() }) : '') : '');
  const tick = (ty) => (flags ? rect(P, { x: mx + pad + ew + 6, y: ty, w: 16, h: 1, bg: R.border, cls: 'hl' }) : '');
  const fx = mx + pad + ew + 28;
  let s = rect(P, { x, y, w, h, bg: R.surface, bd: R.border, r: 12 })
    + rect(P, { x: x + 1, y: y + 1, w: w - 2, h: CH, bg: R.sunken, st: 'border-radius:11px 11px 0 0;' })
    + rect(P, { x: x + 1, y: by, w: SW - 1, h: bh - 1, bg: R.sunken, st: 'border-radius:0 0 0 11px;' })
    + rect(P, { x: x + 1, y: by - 1, w: w - 2, h: 1, bg: R.border, cls: 'hl' }) + rect(P, { x: mx, y: by, w: 1, h: bh - 1, bg: R.border, cls: 'hl' })
    + t(P, { id: 'title', x: x + 16, y: y + 1, size: lab.size, line: lab.line, wt: 600, c: R.text, h: title, st: centred(CH) });
  TOOLS_SIDE.forEach((n, i) => {
    const sel = i === TOOLS_SIDE.length - 1, ry = by + 12 + i * 32;
    s += (sel ? rect(P, { x: x + 9, y: ry, w: SW - 18, h: 28, bg: R.action, r: 6 }) : '')
      + t(P, { id: 'text', x: x + 21, y: ry, size: lab.size, line: lab.line, wt: 500, c: sel ? R.actionLabel : R.textSoft, h: n, st: centred(28) });
  });
  s += flag(x + 21, by + 12 + 5 * 32 + 6, 18, 'Selected', R.action, true);
  let cy = by + pad;
  const at = (k) => { const yy = cy; cy += H[k] + gap; return yy; };
  const X = mx + pad;
  // title and soft line
  let yy = at('title');
  s += t(P, { id: 'colours', x: X, y: yy, size: body.size, line: body.line, wt: 600, c: R.text, h: 'Colours' }) + t(P, { id: 'pick-colour-for', x: X, y: yy + body.line + (a4 ? 2 : 0), size: lab.size, line: lab.line, wt: 400, c: R.textSoft, h: 'Pick a colour for each job.' })
    + flag(fx, yy, 18, 'Text', R.text) + flag(fx, yy + 22, 18, 'Text soft', R.textSoft) + tick(yy + 9) + tick(yy + 31);
  // field with a focus ring
  yy = at('field');
  s += rect(P, { x: X - 3, y: yy - 3, w: ew + 6, h: H.field + 6, bd: R.focus, bw: 2, r: 10 }) + rect(P, { x: X, y: yy, w: ew, h: H.field, bg: R.raised, bd: R.focus, r: 7 })
    + t(P, { id: 'clip-theme-valuetext', x: X + 12, y: yy, size: body.size, line: body.line, wt: 400, c: R.text, h: clip(P.theme, valueText, body.size, ew - 28), st: centred(H.field) })
    + flag(fx, yy, H.field, 'Focus', R.focus) + tick(yy + H.field / 2);
  // primary and disabled buttons
  yy = at('btn');
  const bw = (ew - 12) / 2;
  s += rect(P, { x: X, y: yy, w: bw, h: H.btn, bg: R.action, r: 7 }) + t(P, { id: 'export', x: X, y: yy, w: bw, ta: 'center', size: lab.size, line: lab.line, wt: 600, c: R.actionLabel, h: 'Export', st: centred(H.btn) })
    + rect(P, { x: X + bw + 12, y: yy, w: bw, h: H.btn, bg: R.sunken, bd: R.border, r: 7 }) + t(P, { id: 'share', x: X + bw + 12, y: yy, w: bw, ta: 'center', size: lab.size, line: lab.line, wt: 500, c: R.quiet, h: 'Share', st: centred(H.btn) })
    + flag(fx, yy, 18, 'Action', R.action) + flag(fx, yy + H.btn - 18, 18, 'Disabled', R.sunken) + tick(yy + 9) + tick(yy + H.btn - 9);
  // three status toasts, on the raised surface
  [['success', 'Success', 'Contrast passed'], ['warning', 'Warning', 'Needs attention'], ['danger', 'Danger', 'Failed']].forEach(([k, name, word]) => {
    yy = at('toast');
    s += rect(P, { x: X, y: yy, w: ew, h: H.toast, bg: R.raised, bd: R.border, r: 8 }) + rect(P, { x: X + 14, y: yy + H.toast / 2 - 5, w: 10, h: 10, bg: R[k], r: 5 })
      + t(P, { id: 'word', x: X + 36, y: yy, size: lab.size, line: lab.line, wt: 500, c: R.text, h: word, st: centred(H.toast) })
      + flag(fx, yy, H.toast, name, R[k]) + tick(yy + H.toast / 2);
  });
  return s;
}

export const colourRoles = page((P, g, ctx, th) => {
  const a4 = g.a4, own = !!th.source, M = g.margin, lab = sc(g, 'label'), val = sc(g, 'value');
  const top = DEVICE.top[a4 ? 'a4' : 'wide'], y0 = CONTENT_TOP(g), yEnd = DEVICE.liveBottom[a4 ? 'a4' : 'wide'];
  // 16:9: light and dark side by side. A4: the same two windows stacked, at the 16:9 object sizes, so the dark pair is not lost.
  const winH = a4 ? 338 : 364, lowY = a4 ? y0 + 2 * winH + 32 : y0 + winH + 16, lowH = yEnd - lowY;
  const title = own ? 'Colour roles' : toolLabel('semantic'), value = own ? th.brand.name.split(' ')[0] : th.brand.name;   // a customer's name is shown by its first word, never cut with an ellipsis
  let body = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });
  const R = th.roles.light, D = th.roles.dark;
  body += app(P, M, y0, a4 ? g.inner : 600, winH, R, true, title, value);
  body += a4 ? app(P, M, y0 + winH + 16, g.inner, winH, D, true, title, value) : app(P, M + 616, y0, g.inner - 616, winH, D, true, title, value);

  // ---- every pair the windows draw, one compact row each: 4 columns by 2 rows on 16:9, 2 by 4 on A4
  const cp = panel(P, { x: M, y: lowY, w: g.inner, h: lowH, title: own ? 'Contrast' : toolLabel('contrast'), right: 'Pairs the windows draw' });
  const pairs = [['Text on surface', R.text, R.surface], ['Text soft on surface', R.textSoft, R.surface], ['Focus on field', R.focus, R.raised], ['Action label on action', R.actionLabel, R.action],
    ['Success on toast', R.success, R.raised], ['Warning on toast', R.warning, R.raised], ['Danger on toast', R.danger, R.raised], [own ? 'Text on dark' : 'Dark text on Night', D.text, D.surface]];
  const cols = a4 ? 2 : 4, rowsN = pairs.length / cols, gapC = 32, cellW = Math.floor((cp.inner.w - (cols - 1) * gapC) / cols), pitch = Math.floor(cp.inner.h / rowsN);
  let rows = '';
  pairs.forEach(([name, fg, bg], i) => {
    const cx = cp.inner.x + (i % cols) * (cellW + gapC), r0 = Math.floor(i / cols), ry = cp.inner.y + r0 * pitch, r = contrast(fg, bg);
    rows += t(P, { id: 'name', x: cx, y: ry, size: lab.size, line: lab.line, wt: 600, c: C.ink, h: name, st: centred(pitch) })
      + t(P, { id: 'ratiotext', f: 'm', right: cx + cellW - 56, y: ry, size: val.size, line: val.line, wt: 400, c: C.ink, h: ratioText(r), st: centred(pitch) })
      + t(P, { id: 'gradeof', right: cx + cellW, y: ry, size: lab.size, line: lab.line, wt: 500, c: C.ink, h: gradeOf(r), st: centred(pitch) })
      + (i % cols === 0 && r0 < rowsN - 1 ? rect(P, { x: cp.inner.x, y: ry + pitch - 1, w: cp.inner.w, h: 1, bg: C.hair, cls: 'hl' }) : '');
  });

  return frame(P, body + cp.html + rows, { ground: 'bone', lit: ['semantic'] });
}, 'bone');

// The palette name of a role colour, or a plain fallback when the role is a derived tone the brand never named.
function nameOf(th, hex, fallback) {
  const k = (th.pal?.all || []).find((c) => c.hex.toUpperCase() === String(hex).toUpperCase());
  return k ? k.name : fallback;
}
