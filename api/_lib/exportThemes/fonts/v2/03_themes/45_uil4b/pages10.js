// Toolbook Pro batch 4 (Interface and voice): buttons (p19), inputs (p20), cards, voice, words. Owned by one builder at a time; pages.js spreads PAGES over the placeholders.
// Both pages are one drawn matrix of the product's own controls, in the light roles of whichever brand the book is for (th.roles.light, radius from th.radius.card).
// A customer's book invents nothing: neutral words (Save, Cancel, Name, Plan, Check this field) and the brand's own name for a filled field.
import { tx, t, rect, esc, sc, frame, page, contrast, verdictWord, textOn, mix, CONTENT_TOP, C, DEVICE } from './tokens.js';
import { clip } from './pages2.js';
import { faceFor, measure } from '../../08_v2_book/lib/brand/fit.js';

export const PAGES = {};
const centred = (h) => `height:${h}px;line-height:${h}px;`;
const geo = (g) => { const k = g.a4 ? 'a4' : 'wide'; return { a4: g.a4, M: g.margin, top: DEVICE.top[k], y0: CONTENT_TOP(g), yEnd: DEVICE.liveBottom[k] }; };
const ratioTxt = (r) => (r >= 10 ? r.toFixed(1) : r.toFixed(2));
const grade = (r) => { const w = verdictWord(r); return w === 'No' ? 'Fail' : w; };
// Every colour drawn is a role colour: a hover or pressed tint is a layer of the text (or label) colour at low opacity over the fill, and a disabled control is its own colours at low opacity.
const DIS = 0.45;
const svgBox = (P, x, y, w, h, body, view, st = '') => rect(P, { id: 'text', x, y, w, h, st: 'line-height:0;' + st, html: `<svg style="display:block" width="${w}" height="${h}" viewBox="${view}" fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</svg>` });
const hline = (P, x, y, w, c) => rect(P, { x, y, w, h: 1, bg: c, cls: 'hl' });
// A focus ring in the danger colour (or a colour within an RGB distance of 60 of it) reads as an error, so it is drawn in the text role instead. Ninecolour is the brand that triggers it.
const rgbOf = (h) => { const m = String(h).replace('#', ''), f = m.length === 3 ? m.replace(/./g, '$&$&') : m; return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16)); };
const focusSwap = (R) => { const a = rgbOf(R.focus), b = rgbOf(R.danger); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= 60; };
const focusOf = (R) => (focusSwap(R) ? R.text : R.focus);
const ratioHtml = (P, r) => `<span style="font-family:${P.theme.fonts.mono};font-weight:400;margin-right:10px">${ratioTxt(r)}</span>${grade(r)}`;

// one matrix frame for both pages: a surface panel, a band of column heads, then the rows. Returns the geometry the page draws into.
function matrixFrame(P, th, { a4, M, y0, yEnd, pad, headBand }) {
  const R = th.roles.light;
  return { R, x: M, y: y0, w: P.g.inner, h: yEnd - y0, pad, headBand, html: rect(P, { x: M, y: y0, w: P.g.inner, h: yEnd - y0, bg: R.surface, bd: R.border, r: 12 }) };
}

// ---- buttons (p19): four kinds (primary, secondary, quiet, destructive) in five states (default, hover, focus, pressed, disabled).
// 16:9 reads kinds down the side and states across; A4 turns it so the five states run down the page and the four kinds across.
// Each kind prints its label contrast once: the lowest of its default, hover and pressed states, measured against the fill under the label.
const KINDS = [
  { key: 'primary', name: 'Primary', role: 'Action fill', word: 'Save' }, { key: 'secondary', name: 'Secondary', role: 'Border edge', word: 'Cancel' },
  { key: 'quiet', name: 'Quiet', role: 'No fill, no edge', word: 'Edit' }, { key: 'danger', name: 'Destructive', role: 'Danger fill', word: 'Delete' },
];
const BSTATES = [['default', 'Default', 'At rest'], ['hover', 'Hover', 'Pointer over'], ['focus', 'Focus', 'Keyboard'], ['pressed', 'Pressed', 'Held down'], ['disabled', 'Disabled', 'Not available']];

// fill, edge, tint layer and label of one button in one state. bg is the fill; ov is the tint laid over it (colour and opacity); eff is the colour the label is measured against.
// Hover and pressed tint a solid fill toward the text colour (toward the label colour when the fill is already dark). A disabled control is a quiet tint with a faded label.
function look(R, kind, state) {
  const solid = kind === 'primary' || kind === 'danger', base = kind === 'primary' ? R.action : R.danger;
  const toward = kind === 'primary' && contrast(R.action, R.text) <= 3 ? R.actionLabel : R.text;
  if (state === 'disabled') return { bg: null, ov: solid ? { c: R.text, a: 0.1 } : null, bd: kind === 'secondary' ? R.border : null, fade: true, label: R.text };
  if (solid) {
    const a = state === 'hover' ? 0.14 : state === 'pressed' ? 0.28 : 0, eff = a ? mix(base, toward, a) : base;
    const want = kind === 'primary' ? R.actionLabel : textOn(eff, R.text, R.raised);
    return { bg: base, ov: a ? { c: toward, a } : null, bd: null, eff, label: contrast(want, eff) >= 4.5 ? want : textOn(eff, R.text, R.raised) };
  }
  const tinted = state === 'hover' || state === 'pressed', bg = tinted ? R.sunken : kind === 'secondary' ? R.raised : null;
  const a = state === 'pressed' ? (kind === 'secondary' ? 0.07 : 0.08) : 0;
  return { bg, ov: a ? { c: R.text, a } : null, bd: kind === 'secondary' ? R.border : null, eff: a ? mix(R.sunken, R.text, a) : bg || R.surface, label: R.text };
}
const labelRatio = (R, kind) => Math.min(...['default', 'hover', 'pressed'].map((s) => { const l = look(R, kind, s); return contrast(l.label, l.eff); }));

PAGES.buttons = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g), lab = sc(g, 'label'), body = sc(g, 'body'), R = th.roles.light, rb = Math.round(th.radius.card * 2 / 3);
  const pad = a4 ? 16 : 24, headBand = 60, bh = a4 ? 44 : 48, headW = a4 ? 118 : 190, contW = a4 ? 0 : 140, contRow = a4 ? 76 : 0;
  const F = matrixFrame(P, th, { a4, M, y0, yEnd, pad, headBand });
  let s = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title }) + F.html;
  const cols = a4 ? KINDS.map((k) => [k.key, k.name, k.role]) : BSTATES, rows = a4 ? BSTATES : KINDS.map((k) => [k.key, k.name, k.role]);
  const x0 = M + pad + headW, pitch = (g.inner - 2 * pad - headW - contW) / cols.length, rowTop = y0 + headBand, rowH = (yEnd - y0 - headBand - contRow) / rows.length;
  const bw = Math.min(a4 ? 100 : 132, pitch - (a4 ? 20 : 22));

  // column heads, then the row heads and the hairlines between rows
  cols.forEach(([, name, sub], i) => {
    s += t(P, { id: 'name', x: x0 + i * pitch, y: y0 + 10, w: pitch - 8, size: lab.size, line: lab.line, wt: 600, c: R.text, h: name })
      + t(P, { id: 'sub', x: x0 + i * pitch, y: y0 + 10 + lab.line, w: pitch - 8, size: lab.size, line: lab.line, wt: 400, c: R.textSoft, h: sub });
  });
  s += hline(P, M, y0 + headBand - 1, g.inner, R.border);
  rows.forEach(([, name, sub], j) => {
    const cy = rowTop + rowH * (j + 0.5);
    s += t(P, { id: 'name-b', x: M + pad, y: cy - (body.line + lab.line) / 2, w: headW - 8, size: body.size, line: body.line, wt: 600, c: R.text, h: name })
      + t(P, { id: 'sub-b', x: M + pad, y: cy - (body.line + lab.line) / 2 + body.line, w: headW - 8, size: lab.size, line: lab.line, wt: 400, c: R.textSoft, h: sub });
    if (j < rows.length - 1) s += hline(P, M, rowTop + rowH * (j + 1), g.inner, R.border);
  });

  // the buttons
  const button = (kind, state, x, cy) => {
    const L = look(R, kind.key, state), sc2 = state === 'pressed' ? 0.97 : 1, w = bw * sc2, h = bh * sc2, bx = x + (bw - w) / 2, by = cy - h / 2;
    let h2 = '';
    if (state === 'focus') h2 += rect(P, { x: x - 5, y: cy - bh / 2 - 5, w: bw + 10, h: bh + 10, bd: focusOf(R), bw: 2, r: rb + 5 });
    if (L.bg || L.bd) h2 += rect(P, { x: bx, y: by, w, h, bg: L.bg, bd: L.bd, r: rb, st: L.fade ? 'opacity:0.5;' : '' });
    if (L.ov) h2 += rect(P, { x: bx, y: by, w, h, bg: L.ov.c, r: rb, st: `opacity:${L.ov.a};` });
    h2 += t(P, { id: 'word', x: bx, y: by, w, ta: 'center', size: body.size, line: body.line, wt: 600, c: L.label, h: kind.word, st: centred(h) + (L.fade ? `opacity:${DIS};` : '') });
    if (state === 'hover' || state === 'pressed') h2 += svgBox(P, x + bw - 24, cy + bh / 2 - 16, 16, 20, `<path d="M2 1.5v14l3.6-3.4 2.7 5.6 2.4-1.1-2.7-5.5h5z" fill="${R.text}" stroke="${R.surface}" stroke-width="1.4"/>`, '0 0 16 20');
    return h2;
  };
  KINDS.forEach((k, ki) => BSTATES.forEach(([sk], si) => {
    const ci = a4 ? ki : si, rj = a4 ? si : ki;
    s += button(k, sk, x0 + ci * pitch, rowTop + rowH * (rj + 0.5));
  }));

  // the contrast, once per kind: a right-hand column at 16:9, a closing row on A4
  const cap = (x, y, w) => t(P, { id: 'label-contrast', x, y, w, size: lab.size, line: lab.line, wt: 600, c: R.text, h: 'Label contrast' }) + t(P, { id: 'lowest-state', x, y: y + lab.line, w, size: lab.size, line: lab.line, wt: 400, c: R.textSoft, h: 'Lowest state' });
  if (a4) {
    const ry = yEnd - contRow;
    s += hline(P, M, ry, g.inner, R.border) + cap(M + pad, ry + (contRow - 2 * lab.line) / 2, headW - 8);
    KINDS.forEach((k, ki) => { s += t(P, { id: 'ratiohtml-labelratio-key', x: x0 + ki * pitch, y: ry, size: lab.size, line: lab.line, wt: 500, c: R.text, html: ratioHtml(P, labelRatio(R, k.key)), st: centred(contRow) }); });
  } else {
    const cx = M + g.inner - pad - contW + 20;
    s += cap(cx, y0 + 10, contW - 20);
    KINDS.forEach((k, ki) => { s += t(P, { id: 'ratiohtml-labelratio-key-b', x: cx, y: rowTop + rowH * ki, size: lab.size, line: lab.line, wt: 500, c: R.text, html: ratioHtml(P, labelRatio(R, k.key)), st: centred(rowH) }); });
  }
  return frame(P, s, { ground: 'bone' });
}, 'bone');

// ---- inputs (p20): a text field, select, checkbox, radio and toggle in five states: default, focus, filled, error, disabled.
// Focus is a border in the focus colour, never a shadow. The error is the danger colour on the edge plus the words "Check this field". A filled field shows the brand's own name; a select shows "Option 1".
const CONTROLS = [
  { key: 'text', name: 'Text field', sub: 'Label above', label: 'Name' }, { key: 'select', name: 'Select', sub: 'Label above', label: 'Plan' },
  { key: 'check', name: 'Checkbox', sub: 'Label beside', label: 'Email' }, { key: 'radio', name: 'Radio', sub: 'Label beside', label: 'Option' },
  { key: 'toggle', name: 'Toggle', sub: 'Label beside', label: 'Alerts' },
];
const ISTATES = [['default', 'Default', 'Empty or off'], ['focus', 'Focus', 'Focus colour'], ['filled', 'Filled', 'Value or on'], ['error', 'Error', 'Danger colour'], ['disabled', 'Disabled', 'Dimmed']];
const DANGER = '<path d="M8.2 3h7.6L21 8.2v7.6L15.8 21H8.2L3 15.8V8.2z"/><path d="M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6"/>';

PAGES.inputs = page((P, g, ctx, th) => {
  const G0 = geo(g), { a4, M, top, y0 } = G0, lab = sc(g, 'label'), body = sc(g, 'body'), R = th.roles.light, swapped = focusSwap(R), yEnd = G0.yEnd - (swapped ? 36 : 0), own = !!th.source, rb = Math.round(th.radius.card * 2 / 3);
  const pad = a4 ? 16 : 24, headBand = 60, headW = a4 ? 0 : 150, fh = a4 ? 44 : 36, CS = 20, TW = 36;
  const edge = contrast(R.border, R.surface) >= 3 ? R.border : R.textSoft;
  const F = matrixFrame(P, th, { a4, M, y0, yEnd, pad, headBand });
  let s = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title }) + F.html;
  const x0 = M + pad + headW, pitch = (g.inner - 2 * pad - headW) / ISTATES.length, rowTop = y0 + headBand, rowH = (yEnd - y0 - headBand) / CONTROLS.length;
  const fw = Math.min(180, pitch - (a4 ? 12 : 28)), val = own ? th.brand.name.split(' ')[0] : th.brand.name;
  const msgH = lab.line, fieldBlock = lab.line + 4 + fh + 6 + msgH, inlineBlock = CS + 8 + msgH;
  const headRow = a4 ? 34 : 0;   // A4 puts each control's name on a line above its row, so the five states get the full width

  ISTATES.forEach(([, name, sub], i) => {
    s += t(P, { id: 'name', x: x0 + i * pitch, y: y0 + 10, w: pitch - 6, size: lab.size, line: lab.line, wt: 600, c: R.text, h: name })
      + t(P, { id: 'sub', x: x0 + i * pitch, y: y0 + 10 + lab.line, w: pitch - 6, size: lab.size, line: lab.line, wt: 400, c: R.textSoft, h: sub });
  });
  s += hline(P, M, y0 + headBand - 1, g.inner, R.border);

  const message = (x, y) => svgBox(P, x, y + (msgH - 14) / 2, 14, 14, DANGER, '0 0 24 24').replace('<svg ', `<svg stroke="${R.danger}" stroke-width="2.4" `)
    + t(P, { id: 'check-this-field', x: x + 20, y, size: lab.size, line: lab.line, wt: 500, c: R.danger, h: 'Check this field', st: 'white-space:nowrap;' });
  const ring = (x, y, w, h, r) => rect(P, { x: x - 5, y: y - 5, w: w + 10, h: h + 10, bd: focusOf(R), bw: 2, r: r + 5 });

  const field = (c, st, x, y) => {
    const dis = st === 'disabled', fy = y + lab.line + 4;
    const bg = dis ? R.sunken : R.raised, bd = st === 'focus' ? focusOf(R) : st === 'error' ? R.danger : edge, bwid = st === 'focus' || st === 'error' ? 2 : 1;
    let h = t(P, { id: 'label', x, y, w: fw, size: lab.size, line: lab.line, wt: 600, c: R.text, h: c.label })
      + rect(P, { x, y: fy, w: fw, h: fh, bg, bd, bw: bwid, r: rb });
    if (c.key === 'text') {
      if (st === 'filled') h += t(P, { id: 'clip-th-val', x: x + 12, y: fy, size: body.size, line: body.line, wt: 400, c: R.text, h: clip(th, val, body.size, fw - 28), st: centred(fh) });
      if (st === 'focus') h += rect(P, { x: x + 12, y: fy + (fh - 20) / 2, w: 1.5, h: 20, bg: R.text });
    } else {
      const set = st === 'filled';
      h += t(P, { id: 'set-option-select', x: x + 12, y: fy, size: body.size, line: body.line, wt: 400, c: set ? R.text : R.textSoft, h: set ? 'Option 1' : 'Select', st: centred(fh) })
        + svgBox(P, x + fw - 28, fy + (fh - 16) / 2, 16, 16, `<path d="M4 6l4 4 4-4" stroke="${R.textSoft}" stroke-width="1.6"/>`, '0 0 16 16');
    }
    if (st === 'error') h += message(x, fy + fh + 6);
    return h;
  };
  const inline = (c, st, x, y) => {
    const dis = st === 'disabled', on = st === 'filled', w = c.key === 'toggle' ? TW : CS, r = c.key === 'check' ? Math.round(rb / 2) : CS / 2, wb = st === 'error' ? 2 : 1;
    const bd = st === 'error' ? R.danger : edge;
    let h = '';
    if (st === 'focus') h += ring(x, y, w, CS, r);
    if (c.key === 'check') {
      h += rect(P, { x, y, w, h: CS, bg: on ? R.action : dis ? R.sunken : R.raised, bd: on ? R.action : bd, bw: wb, r });
      if (on) h += svgBox(P, x, y, CS, CS, `<path d="M5.2 10.4l3.3 3.3 6.3-6.6" stroke="${R.actionLabel}" stroke-width="2"/>`, '0 0 20 20');
    } else if (c.key === 'radio') {
      h += rect(P, { x, y, w, h: CS, bg: dis ? R.sunken : R.raised, bd: on ? R.action : bd, bw: on ? 2 : wb, r });
      if (on) h += rect(P, { x: x + 5, y: y + 5, w: 10, h: 10, bg: R.action, r: 5 });
    } else {
      h += rect(P, { x, y, w, h: CS, bg: on ? R.action : R.sunken, bd: on ? R.action : bd, bw: wb, r })
        + rect(P, { x: on ? x + TW - 16 : x + 4, y: y + 4, w: 12, h: 12, bg: on ? R.actionLabel : R.textSoft, r: 6 });
    }
    h += t(P, { id: 'label-b', x: x + w + 10, y: y + CS / 2 - body.line / 2, size: body.size, line: body.line, wt: 400, c: R.text, h: c.label, st: 'white-space:nowrap;' });
    if (st === 'error') h += message(x, y + CS + 8);
    return h;
  };

  CONTROLS.forEach((c, j) => {
    const rt = rowTop + rowH * j, isField = c.key === 'text' || c.key === 'select', block = isField ? fieldBlock : inlineBlock;
    if (j > 0) s += hline(P, M, rt, g.inner, R.border);
    let by;
    if (a4) {
      s += t(P, { fixed: true, x: M + pad, y: rt + 12, size: body.size, line: body.line, wt: 600, c: R.text, html: `${esc(c.name)}<span style="font-weight:400;color:${R.textSoft};font-size:${lab.size}px;margin-left:10px">${esc(c.sub)}</span>` });
      by = rt + headRow + (rowH - headRow - block) / 2;
    } else {
      s += t(P, { id: 'name-b', x: M + pad, y: rt + rowH / 2 - (body.line + lab.line) / 2, w: headW - 8, size: body.size, line: body.line, wt: 600, c: R.text, h: c.name })
        + t(P, { id: 'sub-b', x: M + pad, y: rt + rowH / 2 - (body.line + lab.line) / 2 + body.line, w: headW - 8, size: lab.size, line: lab.line, wt: 400, c: R.textSoft, h: c.sub });
      by = rt + (rowH - block) / 2;
    }
    ISTATES.forEach(([sk], i) => { const cell = (isField ? field : inline)(c, sk, x0 + i * pitch, by);
      s += sk === 'disabled' ? rect(P, { id: 'text', x: 0, y: 0, w: 0, h: 0, st: `opacity:${DIS};`, html: cell }) : cell;; });   // a disabled control is the same drawing at low opacity
  });
  if (swapped) s += t(P, { id: 'focus-uses-the', x: M, y: yEnd + 12, w: g.inner, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: 'Focus uses the text colour because the accent is also the error colour.' });
  return frame(P, s, { ground: 'bone' });
}, 'bone');

// ---- cards (p21): one card, three badges, one alert per status and one tab set, composed as a fragment of a settings screen in the light roles.
// The card holds the brand's own name, line and supporting lines (th.brand); every other word is a neutral UI word. Status colours are th.roles.light.success, warning and danger, as on p13.
const STAT = [
  { key: 'success', kind: 'Success', word: 'Saved', act: 'Undo', badge: 'Active' },
  { key: 'warning', kind: 'Warning', word: 'Needs attention', act: 'Review', badge: 'Pending' },
  { key: 'danger', kind: 'Error', word: 'Could not connect', act: 'Try again', badge: 'Failed' },
];
const SICON = {
  success: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>',
  warning: '<path d="M12 3.5L21.5 20h-19z"/><path d="M12 10v4.5M12 17.4v.1"/>',
  danger: DANGER,
};
const sico = (k, c, size) => `<svg style="display:block;flex:none;position:relative" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${SICON[k]}</svg>`;
const ts = (z, wt, c, extra = '') => `font-size:${z.size}px;line-height:${z.line}px;font-weight:${wt};color:${c};${extra}`;
const hang = (s) => `<span style="margin-left:-0.42em">&ldquo;</span>${esc(s)}&rdquo;`;   // an opening quote that hangs outside the text edge

PAGES.cards = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g), lab = sc(g, 'label'), body = sc(g, 'body'), R = th.roles.light, B = th.brand, own = !!th.source;
  const rc = th.radius.card, rb = Math.round(rc * 2 / 3), rbadge = Math.round(rc / 2), pad = a4 ? 20 : 28;
  const S = { ...R };   // as on p13: the sample's status colours that miss 4.5 on the surface use the rules sheet's word tones
  if (!own) for (const [k, w] of [['success', C.okText], ['warning', C.warnText], ['danger', C.errText]]) if (contrast(R[k], R.surface) < 4.5) S[k] = w;
  const fam = th.fonts.body, dfam = th.fonts.display, dls = th.type.track(body.size);
  const supports = (B.supports || []).filter((s) => s.t).slice(0, 3);
  const group = (name, note, inner, st = '') => `<div style="display:flex;flex-direction:column;gap:12px;min-height:0;${st}"><div style="display:flex;gap:10px;align-items:baseline;${ts(lab, 600, R.text)}">${esc(name)}<span style="font-weight:400;color:${R.textSoft}">${esc(note)}</span></div>${inner}</div>`;
  const badge = (s) => `<span style="display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 10px;border:1px solid ${S[s.key]};border-radius:${rbadge}px;white-space:nowrap;${ts(lab, 600, S[s.key])}">${sico(s.key, S[s.key], 14)}${esc(s.badge)}</span>`;
  const alert = (s) => `<div style="position:relative;flex:1 1 0;min-height:${a4 ? 60 : 56}px;max-height:96px;display:flex;align-items:center;gap:14px;padding:0 16px;border:1px solid ${S[s.key]};border-radius:${rb}px;overflow:hidden">`
    + `<div style="position:absolute;left:0;top:0;right:0;bottom:0;background:${S[s.key]};opacity:0.08"></div>${sico(s.key, S[s.key], 20)}`
    + `<div style="position:relative;flex:1;min-width:0"><div style="${ts(body, 600, R.text)}">${esc(s.word)}</div><div style="${ts(lab, 400, R.textSoft)}">${esc(s.kind)}</div></div>`
    + `<div style="position:relative;${ts(lab, 600, R.text, 'text-decoration:underline;text-underline-offset:3px;')}">${esc(s.act)}</div></div>`;
  const chevron = `<svg style="flex:none" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="${R.textSoft}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5L10.5 8 6 12.5"/></svg>`;
  const rows = supports.map((s) => `<div style="flex:1 1 0;min-height:0;display:flex;align-items:center;justify-content:space-between;gap:16px;border-top:1px solid ${R.border}"><div style="min-width:0"><div style="${ts(body, 500, R.text, 'text-wrap:pretty;')}">${esc(s.t)}</div>${s.use ? `<div style="${ts(lab, 400, R.textSoft)}">${esc(s.use)}</div>` : ''}</div>${chevron}</div>`).join('');
  const card = `<div style="flex:1 1 0;min-height:0;display:flex;flex-direction:column;background:${R.raised};border:1px solid ${R.border};border-radius:${rc}px;padding:${pad}px">`
    + `<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px"><div style="font-family:${dfam};${ts(body, th.type.displayWeight, R.text, `letter-spacing:${dls}em;text-wrap:balance;`)}">${esc(B.name)}</div>${badge(STAT[0])}</div>`
    + `<div style="margin:8px 0 ${supports.length ? 16 : 0}px;${ts(body, 400, R.textSoft, 'text-wrap:pretty;')}">${esc(B.line || '')}</div>`
    + (supports.length ? `<div style="flex:1 1 0;min-height:0;display:flex;flex-direction:column">${rows}</div>` : '<div style="flex:1 1 0"></div>')
    + `<div style="display:flex;align-items:center;gap:12px;border-top:1px solid ${R.border};padding-top:16px;margin-top:0"><div style="display:flex;align-items:center;height:40px;padding:0 20px;border-radius:${rb}px;background:${R.action};${ts(body, 600, R.actionLabel)}">Save</div><div style="display:flex;align-items:center;height:40px;padding:0 12px;${ts(body, 500, R.text)}">Cancel</div></div></div>`;
  const tabs = ['Overview', 'Activity', 'Settings'].map((n, i) => `<div style="display:flex;align-items:center;height:100%;margin-bottom:-1px;border-bottom:2px solid ${i === 0 ? (contrast(R.action, R.surface) >= 3 ? R.action : R.text) : 'transparent'};${ts(body, i === 0 ? 600 : 500, i === 0 ? R.text : R.textSoft)}">${n}</div>`).join('');
  const inner = `<div style="width:100%;height:100%;display:flex;flex-direction:column;font-family:${fam}">`
    + `<div style="flex:none;height:52px;display:flex;align-items:stretch;gap:28px;padding:0 ${pad}px;background:${R.sunken};border-bottom:1px solid ${R.border}">${tabs}</div>`
    + `<div style="flex:1 1 0;min-height:0;display:flex;flex-direction:${a4 ? 'column' : 'row'};gap:${a4 ? 24 : 40}px;padding:${pad}px">`
    + group('Card', 'Raised fill, border edge', card, a4 ? 'flex:1 1 0;' : 'flex:1.35 1 0;')
    + `<div style="display:flex;flex-direction:column;gap:${a4 ? 24 : 32}px;min-height:0;${a4 ? 'flex:none;' : 'flex:1 1 0;'}">`
    + group('Alerts', 'One for each status', `<div style="display:flex;flex-direction:column;gap:12px;flex:${a4 ? 'none' : '1 1 0'};min-height:0">${STAT.map(alert).join('')}</div>`, a4 ? '' : 'flex:1 1 0;')
    + group('Badges', 'Icon and word, never colour alone', `<div style="display:flex;flex-wrap:wrap;gap:12px">${STAT.map(badge).join('')}</div>`)
    + '</div></div></div>';
  return frame(P, tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title })
    + rect(P, { id: 'yend', x: M, y: y0, w: g.inner, h: yEnd - y0, bg: R.surface, bd: R.border, r: rc, st: 'overflow:hidden;', html: inner }), { ground: 'bone' });
}, 'bone');

// ---- voice (p22): the brand's 3 or 4 voice principles, each with its example line (th.brand.voice, { t, ex }). Set as type, not cards: the first principle is the lead, large, with its example set under it;
// the others run as a ruled list beside it (16:9) or under it (A4). The principles and the lead's example are display specimens (data-nocheck); the list examples are body text.
// The lead's size is the largest that sets the principle on at most three lines in its column, measured in the display face.
const wrapLines = (th, text, size, w) => {
  const f = faceFor(th, 'display', th.type.displayWeight), sp = measure(' ', f, size, 0); let n = 1, cur = 0;
  for (const word of String(text).split(/\s+/)) { const ww = measure(word, f, size, 0) * 1.05; if (cur && cur + sp + ww > w) { n++; cur = ww; } else cur += (cur ? sp : 0) + ww; }
  return n;
};
const fitLead = (th, text, w, maxH, sizes) => sizes.find((z) => { const n = wrapLines(th, text, z, w); return n <= 3 && n * z * 1.05 <= maxH; }) || sizes[sizes.length - 1];

PAGES.voice = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g), lab = sc(g, 'label'), body = sc(g, 'body'), B = th.brand, fam = th.fonts.body, dfam = th.fonts.display, dw = th.type.displayWeight;
  const vs = (B.voice || []).filter((v) => v.t).slice(0, 4), H = yEnd - y0;
  let s = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });
  if (!vs.length) return frame(P, s, { ground: 'bone' });
  const [first, ...rest] = vs;
  const leadW = a4 ? g.inner : Math.round(g.inner * 0.6);
  const quoteZ = a4 ? { size: 28, line: 36 } : { size: 32, line: 40 };
  const listZ = a4 ? (rest.length <= 2 ? { size: 56, line: 60, q: 28, ql: 36 } : { size: 36, line: 40, q: 20, ql: 28 }) : rest.length <= 2 ? { size: 36, line: 40, q: 24, ql: 32 } : { size: 32, line: 36, q: 20, ql: 28 };
  // The lead takes the height the page leaves: what the example under it needs, and on A4 the list under that, come off the top. A gap of at least 40 stays, so the example sits right under the lead.
  const exLines = first.ex ? wrapLines(th, first.ex, quoteZ.size, leadW) : 0, exNeed = first.ex ? 40 + lab.line + 8 + exLines * quoteZ.line : 0;
  const listNeed = a4 ? 40 + rest.reduce((n, v, i) => n + 72 + (i ? 1 : 2) + wrapLines(th, v.t, listZ.size, (g.inner - 40) * 1.08) * listZ.line + (v.ex ? 12 + wrapLines(th, v.ex, listZ.q, (g.inner - 40) * 1.08) * listZ.ql : 0), 0) : 0;
  const leadMax = H - (36 + lab.line) - exNeed - listNeed;
  const bigSizes = a4 ? [176, 160, 144, 128, 112, 96, 80, 64, 52] : [160, 144, 128, 104, 88, 76, 64, 56, 48], big = fitLead(th, first.t, leadW, leadMax, bigSizes);
  const num = (i, c) => `<div style="${ts(lab, 600, c)}font-variant-numeric:tabular-nums">${i}</div>`;
  const lead = `<div style="${a4 ? 'flex:none;' : `flex:0 0 ${leadW}px;`}display:flex;flex-direction:column;border-top:2px solid ${C.ink};padding-top:14px">`
    + num(1, C.t2)
    + `<div data-nocheck style="margin-top:20px;font-family:${dfam};font-size:${big}px;line-height:${Math.round(big * 1.05)}px;font-weight:${dw};letter-spacing:${th.type.track(big)}em;color:${C.ink};text-wrap:balance">${esc(first.t)}</div>`
    + (first.ex ? `<div style="margin-top:40px;${ts(lab, 600, C.t2)}">Example</div><div data-nocheck style="margin-top:8px;font-size:${quoteZ.size}px;line-height:${quoteZ.line}px;font-weight:400;color:${C.t1};text-wrap:balance">&ldquo;${esc(first.ex)}&rdquo;</div>` : '')
    + '</div>';
  const row = (v, i) => `<div style="flex:1 1 0;min-height:0;display:flex;gap:${a4 ? 20 : 24}px;border-top:${i ? 1 : 2}px solid ${i ? C.hair : C.ink};padding:${a4 ? '32px 0 40px' : '14px 0 0'}">`
    + `<div style="flex:none;width:20px">${num(i + 2, C.t2)}</div><div style="flex:1;min-width:0">`
    + `<div data-nocheck style="font-family:${dfam};font-size:${listZ.size}px;line-height:${listZ.line}px;font-weight:${dw};letter-spacing:${th.type.track(listZ.size)}em;color:${C.ink};text-wrap:balance">${esc(v.t)}</div>`
    + (v.ex ? `<div data-nocheck style="margin-top:12px;font-size:${listZ.q}px;line-height:${listZ.ql}px;font-weight:400;color:${C.t1};text-wrap:balance">${hang(v.ex)}</div>` : '') + '</div></div>';
  const list = `<div style="flex:1 1 0;min-width:0;display:flex;flex-direction:column;${a4 ? 'margin-top:40px;' : ''}">${rest.map(row).join('')}</div>`;
  s += rect(P, { id: 'text', x: M, y: y0, w: g.inner, h: H, html: `<div style="width:100%;height:100%;display:flex;flex-direction:${a4 ? 'column' : 'row'};gap:${a4 ? 0 : 64}px;font-family:${fam};justify-content:space-between">${lead}${list}</div>` });
  return frame(P, s, { ground: 'bone' });
}, 'bone');

// ---- words (p23): the brand's write / not / why rows (th.brand.words, at most 5) and its supporting lines with where each is used (th.brand.supports).
// Set as an editorial table, not cards: the word we write is the large one, the word we don't is struck through in the danger colour on a muted line, the reason is body text.
// 16:9 puts the table beside the supporting lines; A4 stacks them. Row height follows the row count, and the write size is the largest (40 or more) that keeps every write word on one line, else the largest that keeps every row to two lines.
PAGES.words = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g), lab = sc(g, 'label'), body = sc(g, 'body'), B = th.brand, fam = th.fonts.body, dfam = th.fonts.display, dw = th.type.displayWeight;
  const rows = (B.words || []).filter((w) => w.write).slice(0, 5), sup = (B.supports || []).filter((x) => x.t).slice(0, 3), H = yEnd - y0, strike = th.roles.light.danger;
  let s = tx(P, 'title', { id: 'title-b', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });
  if (!rows.length && !sup.length) return frame(P, s, { ground: 'bone' });
  const gap = a4 ? 0 : 64, tableW = a4 ? g.inner : Math.round(g.inner * 0.68), cg = a4 ? 24 : 28;
  const colW = (a4 ? [0.40, 0.29, 0.31] : [0.38, 0.28, 0.34]).map((f) => Math.floor((tableW - 2 * cg) * f));
  const sz = 28, headH = lab.line + 24;
  const supNeed = headH + sup.reduce((n, x) => n + wrapLines(th, x.t, sz, g.inner) * Math.round(sz * 1.12) + (x.use ? 8 + lab.line : 0) + 36, 0);   // A4: the supporting lines take what they need, the table the rest
  const supH = a4 ? Math.min(Math.round(H * 0.4), supNeed) : H, tblH = a4 ? H - (sup.length ? supH + 48 : 0) : H;
  const rowH = rows.length ? (tblH - headH) / rows.length : 0;
  const sizes = [56, 48, 44, 40, 36, 32, 28, 24, 22];
  const fits = (z, n) => rows.every((r) => wrapLines(th, r.write, z, colW[0]) <= n && wrapLines(th, r.write, z, colW[0]) * z * 1.08 <= rowH - 20);
  const wz = sizes.find((z) => z >= 40 && fits(z, 1)) || sizes.find((z) => fits(z, 2)) || sizes.find((z) => fits(z, 3)) || sizes[sizes.length - 1];
  const nz = Math.max(22, Math.round(wz * 0.5));   // the struck word is smaller and lighter than the one we write
  const ni = (i) => `<div style="${ts(lab, 600, C.t2)}">${i}</div>`;
  const head = `<div style="display:grid;grid-template-columns:${colW.join('px ')}px;column-gap:${cg}px;border-top:2px solid ${C.ink};padding-top:12px;height:${headH}px;box-sizing:border-box">${['We write', 'Not', 'Why'].map(ni).join('')}</div>`;
  const row = (r, i) => `<div style="flex:1 1 0;min-height:0;display:grid;grid-template-columns:${colW.join('px ')}px;column-gap:${cg}px;align-items:center;border-top:1px solid ${C.hair};padding:0">`
    + `<div data-nocheck style="font-family:${dfam};font-size:${wz}px;line-height:${Math.round(wz * 1.08)}px;font-weight:${dw};letter-spacing:${th.type.track(wz)}em;color:${C.ink};text-wrap:balance">${esc(r.write)}</div>`
    + `<div data-nocheck style="font-size:${nz}px;line-height:${Math.round(nz * 1.15)}px;font-weight:400;color:${C.t2};text-decoration:line-through;text-decoration-color:${strike};text-decoration-thickness:2px;text-wrap:balance">${esc(r.not || '')}</div>`
    + `<div style="${ts(body, 400, C.t1, 'text-wrap:pretty;')}">${esc(r.why || '')}</div></div>`;
  const table = rows.length ? `<div style="${a4 ? `height:${tblH}px;` : `flex:0 0 ${tableW}px;`}display:flex;flex-direction:column;min-height:0">${head}${rows.map(row).join('')}</div>` : '';
  const supRow = (x, i) => `<div style="flex:1 1 0;min-height:0;display:flex;flex-direction:column;justify-content:center;border-top:1px solid ${C.hair}">`
    + `<div data-nocheck style="font-family:${dfam};font-size:${sz}px;line-height:${Math.round(sz * 1.12)}px;font-weight:${dw};letter-spacing:${th.type.track(sz)}em;color:${C.ink};text-wrap:balance">${esc(x.t)}</div>`
    + (x.use ? `<div style="margin-top:8px;${ts(lab, 400, C.t2)}">Used in: ${esc(x.use)}</div>` : '') + '</div>';
  const supports = sup.length ? `<div style="${a4 ? `height:${supH}px;` : 'flex:1 1 0;'}min-width:0;min-height:0;display:flex;flex-direction:column"><div style="border-top:2px solid ${C.ink};padding-top:12px;height:${headH}px;box-sizing:border-box;${ts(lab, 600, C.t2)}">Supporting lines</div>${sup.map(supRow).join('')}</div>` : '';
  s += rect(P, { id: 'text-b', x: M, y: y0, w: g.inner, h: H, html: `<div style="width:100%;height:100%;display:flex;flex-direction:${a4 ? 'column' : 'row'};gap:${a4 ? 48 : gap}px;font-family:${fam}">${table}${supports}</div>` });
  return frame(P, s, { ground: 'bone' });
}, 'bone');
