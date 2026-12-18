// Toolbook Pro batch 2, Colour: colour-roles (p10, rework of pages2.js colourRoles), status (p13, new), code (p28, rework).
// Each is PAGES[id] = fn; pages.js spreads PAGES over the placeholders, so this file is the only one the Colour batch owns.
// The sample is UI L4B; a customer's book draws only th.roles, th.pal, th.colours, th.fonts and th.uiType, plus neutral UI words ("Saved", "Check this field"), and invents nothing.
import { tx, t, num, rect, esc, sc, frame, page, contrast, verdictWord, textOn, CONTENT_TOP, C, DEVICE, ICON } from './tokens.js';
import { clip } from './pages2.js';
import { faceFor, measure } from '../../08_v2_book/lib/brand/fit.js';

export const PAGES = {};
const centred = (h) => `height:${h}px;line-height:${h}px;`;
const geo = (g) => { const k = g.a4 ? 'a4' : 'wide'; return { a4: g.a4, M: g.margin, top: DEVICE.top[k], y0: CONTENT_TOP(g), yEnd: DEVICE.liveBottom[k] }; };
const up = (h) => String(h).toUpperCase();
const mono = (P) => P.theme.fonts.mono;
const ratioTxt = (r) => (r >= 10 ? r.toFixed(1) : r.toFixed(2));
const grade = (r) => { const w = verdictWord(r); return w === 'No' ? 'Fail' : w; };
// the palette name of a hex, or null: a customer's palette is th.pal.all, the sample has none (its names live on the rules sheet)
const palName = (th, hex) => { const k = (th.pal?.all || []).find((c) => up(c.hex) === up(hex)); return k ? k.name : null; };
// the name a role colour goes by: the sample's from its rules sheet, a customer's from their palette (null when the role is a tone the palette never named)
const colourName = (th, mode, key, hex) => (th.source ? palName(th, hex) : th.rules.roles[mode][key]);
const hexSpan = (P, hex, extra = '') => `<span style="font-family:${mono(P)};font-weight:400;${extra}">${esc(up(hex))}</span>`;

// the job of each role, in plain words that fit any product
const JOB = {
  sunken: 'Headers, sidebars and wells that sit below the page.', text: 'Headings and body copy.', border: 'Dividers and the edge of a field.',
  focus: 'The ring on the field you are in.', raised: 'Cards and fields that sit above the page.', action: 'The main button on a screen.', surface: 'The page behind everything.',
};

// ---- colour-roles (p10): seven roles as named chips, each joined by a hairline to the place a flat sample surface uses it. Light roles only; the dark set is on the status and code pages.
// The sample surface is one plain screen drawn in the roles themselves: a header in sunken, a line of text, a divider in border, a raised card holding two fields (the first focused), the action button
// and the bare surface. Under it, the pairs the screen relies on, measured.
const ROLE_ORDER = ['sunken', 'text', 'border', 'focus', 'raised', 'action', 'surface'];
PAGES['colour-roles'] = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g), own = !!th.source, lab = sc(g, 'label'), body = sc(g, 'body'), R = th.roles.light;
  const pairs = [['Text on surface', R.text, R.surface], ['Text soft on surface', R.textSoft, R.surface], ['Quiet text on surface', R.quiet, R.surface],
    ['Text on raised', R.text, R.raised], ['Text on sunken', R.text, R.sunken], ['Action label on action', R.actionLabel, R.action]];
  const pCols = a4 ? 2 : 3, pRows = pairs.length / pCols, pPitch = a4 ? 48 : 44, pairsH = pRows * pPitch + 8, gapV = a4 ? 24 : 16;
  const fH = yEnd - y0 - pairsH - gapV, chipH = a4 ? 56 : 48, pitch = (fH - chipH) / 6, cy = (i) => y0 + chipH / 2 + pitch * i;
  const chipW = a4 ? 150 : 190, jobX = M + chipW + 16, jobW = a4 ? 190 : 270, leadX = jobX + jobW + 12, fw = a4 ? 314 : 632, fx = g.right - fw, pad = a4 ? 20 : 28, ix = fx + pad, iw = fw - 2 * pad;
  let s = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });

  // the flat sample surface
  const fh = a4 ? 40 : 36, bh = fh, cardPad = 12, ringOut = 3, row = (i) => cy(i);
  s += rect(P, { x: fx, y: y0, w: fw, h: fH, bg: R.surface, bd: R.border, r: 12 });
  s += rect(P, { x: fx + 1, y: y0 + 1, w: fw - 2, h: chipH - 1, bg: R.sunken, st: 'border-radius:11px 11px 0 0;' })
    + t(P, { id: 'notifications', x: ix, y: y0 + 1, size: body.size, line: body.line, wt: 600, c: R.text, h: 'Notifications', st: centred(chipH - 1) });
  s += t(P, { id: 'choose-when-we', x: ix, y: row(1) - body.line / 2, w: iw, size: body.size, line: body.line, wt: 400, c: R.text, h: 'Choose when we email you.' });
  s += rect(P, { x: ix, y: row(2), w: iw, h: 1, bg: R.border, cls: 'hl' });
  const f1 = row(3) - fh / 2, f2 = row(4) - fh / 2, cardTop = f1 - cardPad, cardBot = f2 + fh + cardPad, fieldX = ix + cardPad, fieldW = iw - 2 * cardPad;
  const val = own ? th.brand.name.split(' ')[0] : th.brand.name;
  s += rect(P, { x: ix, y: cardTop, w: iw, h: cardBot - cardTop, bg: R.raised, bd: R.border, r: 10 });
  s += rect(P, { x: fieldX - ringOut, y: f1 - ringOut, w: fieldW + 2 * ringOut, h: fh + 2 * ringOut, bd: R.focus, bw: 2, r: 10 })
    + rect(P, { x: fieldX, y: f1, w: fieldW, h: fh, bg: R.surface, bd: R.focus, r: 7 })
    + t(P, { id: 'clip-th-val', x: fieldX + 12, y: f1, size: body.size, line: body.line, wt: 400, c: R.text, h: clip(th, val, body.size, fieldW - 28), st: centred(fh) })
    + rect(P, { x: fieldX, y: f2, w: fieldW, h: fh, bg: R.surface, bd: R.border, r: 7 })
    + t(P, { id: 'email', x: fieldX + 12, y: f2, size: body.size, line: body.line, wt: 400, c: R.quiet, h: 'Email', st: centred(fh) });
  const bw = a4 ? 104 : 120;
  s += rect(P, { x: ix, y: row(5) - bh / 2, w: bw, h: bh, bg: R.action, r: 8 })
    + t(P, { id: 'save', x: ix, y: row(5) - bh / 2, w: bw, ta: 'center', size: body.size, line: body.line, wt: 600, c: R.actionLabel, h: 'Save', st: centred(bh) })
    + t(P, { id: 'cancel', x: ix + bw + 20, y: row(5) - bh / 2, size: body.size, line: body.line, wt: 500, c: R.text, h: 'Cancel', st: centred(bh) });

  // the chips, the jobs and the hairlines to the surface; each line ends in a dot on the thing it names
  const ends = { sunken: fx + 14, text: ix - 8, border: ix, focus: fieldX - ringOut, raised: ix, action: ix, surface: ix };
  ROLE_ORDER.forEach((key, i) => {
    const hex = R[key], c = cy(i), ty = c - chipH / 2, tc = textOn(hex, C.ink, C.bone), nm = colourName(th, 'light', key, hex), pt = (chipH - 2 * lab.line) / 2;
    s += rect(P, { x: M, y: ty, w: chipW, h: chipH, bg: hex, bd: C.hair, r: 8 })
      + t(P, { id: 'key-touppercase-key', x: M + 12, y: ty + pt, w: chipW - 24, size: lab.size, line: lab.line, wt: 600, c: tc, h: key[0].toUpperCase() + key.slice(1) })
      + t(P, { fixed: true, x: M + 12, y: ty + pt + lab.line, w: chipW - 24, size: lab.size, line: lab.line, wt: 400, c: tc, html: (nm ? `${esc(clip(th, nm, lab.size, a4 ? 84 : 96))}<span style="margin-left:8px">${hexSpan(P, hex)}</span>` : hexSpan(P, hex)) })
      + t(P, { id: 'job-key', x: jobX, y: ty + pt, w: jobW, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: JOB[key] })
      + rect(P, { x: leadX, y: c, w: ends[key] - leadX, h: 1, bg: C.edge, cls: 'hl' })
      + rect(P, { x: ends[key] - 5, y: c - 5, w: 10, h: 10, bg: C.ink, bd: R.surface, bw: 2, r: 5 });
  });

  // the pairs the sample surface relies on, measured
  const py = yEnd - pairsH, cw = Math.floor((g.inner - 32) / pCols);
  s += rect(P, { x: M, y: py, w: g.inner, h: pairsH, bg: C.white, bd: C.hair, r: 12 });
  pairs.forEach(([name, fgc, bgc], i) => {
    const cx = M + 16 + (i % pCols) * cw, ry = py + 4 + Math.floor(i / pCols) * pPitch, r = contrast(fgc, bgc), right = cx + cw - (i % pCols === pCols - 1 ? 0 : 20);
    s += t(P, { id: 'name', x: cx, y: ry, size: lab.size, line: lab.line, wt: 600, c: C.ink, h: name, st: centred(pPitch) })
      + t(P, { fixed: true, right, y: ry, size: lab.size, line: lab.line, wt: 500, c: C.ink, html: `<span style="font-family:${mono(P)};font-weight:400;margin-right:10px">${ratioTxt(r)}</span>${grade(r)}`, st: centred(pPitch) });
  });
  return frame(P, s, { ground: 'bone' });
}, 'bone');

// ---- status (p13): success, warning and error as a word, an icon and a colour, on a light ground and on a dark one. Under the three rows, real moments for each: an inline message, a badge and a field error.
// A colour is labelled with its palette name when the brand's palette holds it, and "Suggested" when it does not (a customer's status colours are suggested from their palette).
const STATUS = [{ key: 'success', kind: 'Success', word: 'Saved' }, { key: 'warning', kind: 'Warning', word: 'Needs attention' }, { key: 'danger', kind: 'Error', word: 'Could not connect' }];
const ICONS = {
  success: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>',
  warning: '<path d="M12 3.5L21.5 20h-19z"/><path d="M12 10v4.5M12 17.4v.1"/>',
  danger: '<path d="M8.2 3h7.6L21 8.2v7.6L15.8 21H8.2L3 15.8V8.2z"/><path d="M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6"/>',
};
const icon = (P, kind, c, x, y, size) => rect(P, { id: 'size', x, y, w: size, h: size, st: 'line-height:0;', html: `<svg style="display:block" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="${Math.max(ICON.stroke, +(42 / size).toFixed(2))}" stroke-linecap="round" stroke-linejoin="round">${ICONS[kind]}</svg>` });

function statusPanel(P, th, { x, y, w, h, mode, a4 }) {
  const R = th.roles[mode], own = !!th.source, lab = sc(P.g, 'label'), body = sc(P.g, 'body'), pad = 20, headH = 44, rowH = a4 ? 52 : 60, bannerH = a4 ? 48 : 52, badgeH = 28, inH = 40;
  const gName = colourName(th, mode, 'surface', R.surface);
  const S = { ...R }, WORD = { success: 'Ok word', warning: 'Warn word', danger: 'Err word' };   // the sample's status colours that miss 4.5 on this ground use the rules sheet's word tone; a customer's already pass
  if (!own) for (const [k, w] of [['success', C.okText], ['warning', C.warnText], ['danger', C.errText]]) if (mode === 'light' && contrast(R[k], R.surface) < 4.5) S[k] = w;
  let s = rect(P, { x, y, w, h, bg: R.surface, bd: R.border, r: 12 })
    + t(P, { id: 'mode-light-light', x: x + pad, y, size: lab.size, line: lab.line, wt: 600, c: R.text, h: mode === 'light' ? 'Light ground' : 'Dark ground', st: centred(headH) })
    + t(P, { id: 'surface', right: x + w - pad, y, size: lab.size, line: lab.line, wt: 400, c: R.textSoft, html: gName ? `${esc(gName)}<span style="margin-left:8px">${hexSpan(P, R.surface)}</span>` : hexSpan(P, R.surface), st: centred(headH) })
    + rect(P, { x, y: y + headH - 1, w, h: 1, bg: R.border, cls: 'hl' });
  // the three statuses: icon, word, kind, colour name and hex, ratio on this ground
  const col2 = x + (a4 ? 300 : 280);
  STATUS.forEach(({ key, kind, word }, i) => {
    const ry = y + headH + 4 + i * rowH, hex = S[key], nm = hex === R[key] ? colourName(th, mode, key, hex) : WORD[key], r = contrast(hex, R.surface), label = nm || (own ? 'Suggested' : '');
    s += icon(P, key, hex, x + pad, ry + (rowH - 28) / 2, 28)
      + t(P, { id: 'word', x: x + pad + 44, y: ry + (rowH - body.line - lab.line) / 2, w: 200, size: body.size, line: body.line, wt: 600, c: hex, h: word })
      + t(P, { id: 'kind', x: x + pad + 44, y: ry + (rowH - body.line - lab.line) / 2 + body.line, w: 200, size: lab.size, line: lab.line, wt: 400, c: R.textSoft, h: kind })
      + t(P, { id: 'clip-th-label', x: col2, y: ry + (rowH - 2 * lab.line) / 2, w: 120, size: lab.size, line: lab.line, wt: 500, c: nm ? R.text : R.textSoft, h: clip(th, label, lab.size, 112) })
      + t(P, { fixed: true, x: col2, y: ry + (rowH - 2 * lab.line) / 2 + lab.line, size: lab.size, line: lab.line, wt: 400, c: R.textSoft, html: hexSpan(P, hex) })
      + t(P, { fixed: true, right: x + w - pad, y: ry, size: lab.size, line: lab.line, wt: 500, c: R.text, html: `<span style="font-family:${mono(P)};font-weight:400;margin-right:10px">${ratioTxt(r)}</span>${grade(r)}`, st: centred(rowH) })
      + (i < 2 ? rect(P, { x: x + pad, y: ry + rowH - 1, w: w - 2 * pad, h: 1, bg: R.border, cls: 'hl' }) : '');
  });
  // the moments: an inline message, a badge, a field with an error
  const fieldH = lab.line + 4 + inH + 8 + lab.line, usedTop = headH + 4 + 3 * rowH, avail = h - usedTop - 20, gap = Math.max(12, Math.min(28, Math.round((avail - bannerH - badgeH - fieldH) / 3)));
  let cy = y + usedTop + gap;
  const mw = w - 2 * pad, mx = x + pad;
  s += rect(P, { x: mx, y: cy, w: mw, h: bannerH, bg: R.raised, bd: R.border, r: 8 }) + icon(P, 'success', S.success, mx + 14, cy + (bannerH - 20) / 2, 20)
    + t(P, { id: 'word-b', x: mx + 46, y: cy, size: body.size, line: body.line, wt: 600, c: R.text, h: STATUS[0].word, st: centred(bannerH) })
    + t(P, { id: 'undo', right: mx + mw - 14, y: cy, size: lab.size, line: lab.line, wt: 500, c: R.textSoft, h: 'Undo', st: centred(bannerH) });
  cy += bannerH + gap;
  const bf = faceFor(th, 'body', 600), tw = Math.ceil(measure(STATUS[1].word, bf, lab.size, 0)), bw = 12 + 14 + 6 + tw + 14;
  s += t(P, { id: 'status', x: mx, y: cy, size: lab.size, line: lab.line, wt: 500, c: R.textSoft, h: 'Status', st: centred(badgeH) })
    + rect(P, { x: mx + 64, y: cy, w: bw, h: badgeH, bg: R.surface, bd: S.warning, r: badgeH / 2 }) + icon(P, 'warning', S.warning, mx + 64 + 12, cy + (badgeH - 14) / 2, 14)
    + t(P, { id: 'word-c', x: mx + 64 + 32, y: cy, size: lab.size, line: lab.line, wt: 600, c: S.warning, h: STATUS[1].word, st: centred(badgeH) });
  cy += badgeH + gap;
  s += t(P, { id: 'name', x: mx, y: cy, size: lab.size, line: lab.line, wt: 600, c: R.text, h: 'Name' })
    + rect(P, { x: mx, y: cy + lab.line + 4, w: mw, h: inH, bg: R.raised, bd: S.danger, bw: 2, r: 8 })
    + icon(P, 'danger', S.danger, mx, cy + lab.line + 4 + inH + 8 + 2, 14)
    + t(P, { id: 'check-this-field', x: mx + 22, y: cy + lab.line + 4 + inH + 8, size: lab.size, line: lab.line, wt: 500, c: S.danger, h: 'Check this field' });
  return s;
}

PAGES.status = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g), body = sc(g, 'body'), say = th.rules?.say?.status || 'A status is a word, an icon and a colour. Never colour alone.';
  let s = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title })
    + t(P, { id: 'say', x: M, y: y0, w: g.inner, size: body.size, line: body.line, wt: 400, c: C.ink, h: say });
  const py = y0 + body.line + 16, gap = 16;
  if (a4) { const ph = Math.floor((yEnd - py - gap) / 2); s += statusPanel(P, th, { x: M, y: py, w: g.inner, h: ph, mode: 'light', a4 }) + statusPanel(P, th, { x: M, y: py + ph + gap, w: g.inner, h: yEnd - py - gap - ph, mode: 'dark', a4 }); }
  else { const pw = (g.inner - gap) / 2; s += statusPanel(P, th, { x: M, y: py, w: pw, h: yEnd - py, mode: 'light', a4 }) + statusPanel(P, th, { x: M + pw + gap, y: py, w: pw, h: yEnd - py, mode: 'dark', a4 }); }
  return frame(P, s, { ground: 'bone' });
}, 'bone');

// ---- code (p28): the palette, roles and type as CSS variables (dark panel) and as JSON (light panel), printed from th.colours, th.roles, th.fonts and th.uiType.
// Mono is for the code only. The two panels differ in ground, width and height: the CSS is the full height, the JSON is shorter and sits under a one-line note.
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'colour';
const CORE = ['surface', 'raised', 'sunken', 'text', 'border', 'action', 'focus'], STAT = ['success', 'warning', 'danger'];
const sp = (c, s) => `<span style="color:${c}">${esc(s)}</span>`;
const swatch = (hex, ring) => `<span style="display:inline-block;width:10px;height:10px;margin-right:6px;border-radius:2px;background:${hex};border:1px solid ${ring};vertical-align:-1px"></span>`;

function cssLines(th, K) {
  const pal = th.colours, fonts = th.fonts, out = [], R = th.roles.light;
  const decl = (name, valHtml, comment) => `  ${sp(K.name, name)}${sp(K.punct, ': ')}${valHtml}${sp(K.punct, ';')}${comment ? '  ' + sp(K.punct, `/* ${comment} */`) : ''}`;
  const ref = (hex) => { const k = pal.find((c) => up(c.hex) === up(hex)); return `${swatch(hex, K.ring)}${sp(K.val, k ? `var(--colour-${slug(k.name)})` : up(hex))}`; };
  out.push(sp(K.name, ':root') + sp(K.punct, ' {'));
  out.push('  ' + sp(K.punct, '/* palette */'));
  pal.forEach((c) => out.push(decl(`--colour-${slug(c.name)}`, `${swatch(c.hex, K.ring)}${sp(K.val, up(c.hex))}`, '')));
  out.push('  ' + sp(K.punct, '/* roles */'));
  [...CORE, ...STAT].forEach((k) => out.push(decl(`--${k}`, ref(R[k]), JOB[k] && k !== 'surface' && JOB[k].length <= 40 ? JOB[k].replace(/\.$/, '') : '')));
  out.push('  ' + sp(K.punct, '/* fonts */'));
  ['display', 'body', 'mono'].forEach((k) => out.push(decl(`--font-${k}`, sp(K.val, fonts[k]), '')));
  out.push(sp(K.punct, '}'));
  return out;
}
function jsonLines(th, K, withType = true) {
  const L = th.roles.light, D = th.roles.dark, ty = th.uiType, out = [];
  const q = (s) => sp(K.name, `"${s}"`), v = (s) => sp(K.val, s), p = (s) => sp(K.punct, s);
  const pair = (k, last) => `    ${q(k)}${p(': { ')}${q('light')}${p(': ')}${v(`"${up(L[k])}"`)}${p(', ')}${q('dark')}${p(': ')}${v(`"${up(D[k])}"`)}${p(last ? ' }' : ' },')}`;
  out.push(p('{'), `  ${q('role')}${p(': {')}`);
  CORE.forEach((k, i) => out.push(pair(k, i === CORE.length - 1)));
  out.push(`  ${p('},')}`, `  ${q('status')}${p(': {')}`);
  STAT.forEach((k, i) => out.push(pair(k, i === STAT.length - 1)));
  if (!withType) { out.push(`  ${p('}')}`, p('}')); return out; }
  out.push(`  ${p('},')}`, `  ${q('type')}${p(': {')}`);
  ty.forEach((u, i) => out.push(`    ${q(u.name.toLowerCase())}${p(': { ')}${q('size')}${p(': ')}${v(String(u.size))}${p(', ')}${q('line')}${p(': ')}${v(String(u.line))}${p(', ')}${q('weight')}${p(': ')}${v(String(u.weight))}${p(i === ty.length - 1 ? ' }' : ' },')}`));
  out.push(`  ${p('}')}`, p('}'));
  return out;
}

function codePanel(P, { x, y, w, h, R, title, file, lines, fs, lh, hh, ff = '' }) {
  const lab = sc(P.g, 'label'), padX = 16, padT = 12;
  let s = rect(P, { x, y, w, h, bg: R.bg, bd: R.border, r: 12 })
    + t(P, { id: 'title', x: x + padX, y, size: lab.size, line: lab.line, wt: 600, c: R.text, h: title, st: centred(hh) })
    + t(P, { id: 'file', f: 'm', right: x + w - padX, y, size: fs, line: lab.line, wt: 400, c: R.textSoft, h: file, st: centred(hh) })
    + rect(P, { x, y: y + hh - 1, w, h: 1, bg: R.border, cls: 'hl' });
  lines.forEach((html, i) => { s += t(P, { id: 'html', f: 'm', x: x + padX, y: y + hh + padT + i * lh, size: fs, line: lh, wt: 400, c: R.text, html, st: 'white-space:pre;' + ff }); });
  return s;
}

PAGES.code = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g), lab = sc(g, 'label'), H = yEnd - y0, fs = a4 ? 12 : 13, hh = a4 ? 36 : 40, padV = 12 + 12, gap = 16;
  const D = th.roles.dark, L = th.roles.light;
  const kd = { name: D.text, val: D.textSoft, punct: D.quiet, ring: D.border }, kl = { name: L.text, val: L.textSoft, punct: L.quiet, ring: L.border };
  const css = cssLines(th, kd); let json = jsonLines(th, kl);
  let s = tx(P, 'title', { id: 'title-b', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });
  const dark = { ...D, bg: D.surface }, light = { ...L, bg: L.raised };
  // a brand whose mono role is its text face (no true mono): code lines fall back to the system monospace, so the indents line up and "--" reads as two hyphens
  const fam = (v) => String(v || '').split(',')[0].replace(/['"]/g, '').trim().toLowerCase(), fm = fam(th.fonts && th.fonts.mono);
  const ff = fm && (fm === fam(th.fonts.body) || fm === fam(th.fonts.display)) ? 'font-family:ui-monospace,Consolas,Menlo,monospace;' : '';
  if (!a4) {
    const lh = 18, cssW = Math.round(g.inner * 0.57), jw = g.inner - cssW - gap, jh = hh + padV + json.length * lh, cssH = H;
    s += codePanel(P, { x: M, y: y0, w: cssW, h: cssH, R: dark, title: 'CSS variables', file: 'tokens.css', lines: css, fs, lh, hh, ff });
    s += codePanel(P, { x: M + cssW + gap, y: yEnd - jh, w: jw, h: jh, R: light, title: 'JSON', file: 'tokens.json', lines: json, fs, lh, hh, ff });
    s += t(P, { id: 'every-role-has', x: M + cssW + gap, y: y0, w: jw, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: 'Every role has a light and a dark value.' });
  } else {
    // a long palette on A4: the JSON keeps roles and status and leaves the type sizes to the CSS file's neighbour page (scale), so both panels fit
    if (css.length + json.length > Math.floor((H - gap - 2 * (hh + padV)) / 16)) json = jsonLines(th, kl, false);
    const total = css.length + json.length, lh = Math.max(16, Math.min(18, Math.floor((H - gap - 2 * (hh + padV)) / total)));
    const ch = hh + padV + css.length * lh, jh = hh + padV + json.length * lh;
    s += codePanel(P, { x: M, y: y0, w: g.inner, h: ch, R: dark, title: 'CSS variables', file: 'tokens.css', lines: css, fs, lh, hh, ff });
    s += codePanel(P, { x: M, y: y0 + ch + gap, w: g.inner, h: jh, R: light, title: 'JSON', file: 'tokens.json', lines: json, fs, lh, hh, ff });
  }
  return frame(P, s, { ground: 'bone' });
}, 'bone');
