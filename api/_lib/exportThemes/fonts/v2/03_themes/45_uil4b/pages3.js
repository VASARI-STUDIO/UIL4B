// Toolbook pages, batch B2: type and icons. Same rule as colour-roles (pages2.js): the tools are drawn as the app draws them, with the type and the icons in use,
// not as specimen grids. A customer's book (theme.source) draws its own faces, files, line, colours and mark into the same panels; a slot with nothing to say is left out.
import { plainLetters } from '../../../../../../../src/utils/brandLetters.js';
import { tx, t, rect, esc, sc, frame, page, panel, contrast, toolLabel, CONTENT_TOP, C, DEVICE, SCALE, ICON } from './tokens.js';
import { faceFor, measure, wrap } from '../../08_v2_book/lib/brand/fit.js';

const base = (f) => String(f).split('/').pop();
const nc = (h) => `<div data-nocheck style="position:absolute;left:0;top:0;width:0;height:0">${h}</div>`;   // large specimens are not type sizes of the page chrome
const ratioText = (r) => (r >= 10 ? r.toFixed(1) : r.toFixed(2));
const famOf = (th, role) => ((th.fonts[role].match(/'([^']+)'/) || [])[1]);
// a name too long for its field is cut on a word and ends in an ellipsis (measured, so the browser never clips it)
const clip = (th, s, size, w) => {
  const f = faceFor(th, 'body', 400);
  if (measure(s, f, size, 0) <= w) return s;
  const words = s.split(' ');
  while (words.length > 1 && measure(words.join(' ') + '…', f, size, 0) > w) words.pop();
  return words.join(' ') + '…';
};
// text kept to `max` lines: the rest of the last line is cut on a word
const lines = (th, s, role, wt, size, w, max, track = 0) => {
  const ls = wrap(s, faceFor(th, role, wt), size, w, track);
  if (ls.length <= max) return { text: s, n: ls.length };
  return { text: ls.slice(0, max - 1).join(' ') + ' ' + clip(th, ls.slice(max - 1).join(' '), size, w), n: max };
};
const SAMPLE_LEAD = 'Palette, type, icons and gradients, exported as a book.';

// ---- type.
// Font Gallery: the display family at the largest size it fits, its weights set in themselves, the licence and the real file names. A values panel set in the mono face with
// real values (the accent as a code, a measured ratio, the site). Font Pair: a headline over its lead. Type Scale: the five sizes as ruled rows with their values.
export const typePage = page((P, g, ctx, th) => {
  const a4 = g.a4, own = !!th.source, M = g.margin, lab = sc(g, 'label'), body = sc(g, 'body'), val = sc(g, 'value');
  const top = DEVICE.top[a4 ? 'a4' : 'wide'], y0 = CONTENT_TOP(g), yEnd = DEVICE.liveBottom[a4 ? 'a4' : 'wide'], H = yEnd - y0, GAP = 16;
  const dispFam = famOf(th, 'display'), bodyFam = famOf(th, 'body'), monoFam = famOf(th, 'mono'), dwt = th.type.displayWeight, tr = th.type.track;
  const info = th.faceInfo;
  const monoSeparate = monoFam !== dispFam && monoFam !== bodyFam;
  // a face-info row names its family its own way ("Archivo, width 125"): match the files by family name, else by the row's role
  const rowFam = (i, k) => ([dispFam, bodyFam, monoFam].includes(i.family) ? i.family : /^display/i.test(i.role) ? dispFam : /^(text|body)/i.test(i.role) ? bodyFam : monoSeparate && k === info.length - 1 ? monoFam : null);
  const hero = info.find((i, k) => rowFam(i, k) === dispFam) || info[0];
  const monoInfo = monoSeparate ? info.find((i, k) => rowFam(i, k) === monoFam) : null;
  const filesOf = (i) => { if (i.note) return []; const fam = rowFam(i, info.indexOf(i)); return [...new Set((th.fonts.files || []).filter((f) => f.family === fam).map((f) => base(f.file)))]; };
  const T = { fonts: own ? 'Typefaces' : toolLabel('fonts'), pairs: own ? 'Pairing' : toolLabel('pairs'), scale: own ? 'Type sizes' : toolLabel('scale') };
  let body_ = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });
  let html = '';

  // ---------- geometry
  const LW = a4 ? g.inner : 600, RX = a4 ? M : M + LW + GAP, RW = a4 ? g.inner : g.inner - LW - GAP;
  // gallery: the licence block (one line for each family shown here, a second for its files), then the name at the largest size left over
  const shown = info.filter((i) => i !== monoInfo);
  const licLines = shown.map((i) => ({ i, files: filesOf(i) }));
  const licH = licLines.reduce((s, l) => s + 18 + (l.files.length ? 18 : 0), 0) + 6 * (licLines.length - 1);
  const weights = th.weightNames;
  const colW = 150, innerW = LW - 32, nameW = innerW - colW - 24;
  const rowN = a4 ? 3 : 3, VP = a4 ? 56 : 52;   // value rows
  const monoNeed = 56 + 12 + rowN * (a4 ? 56 : 48) + (monoInfo ? 8 + 18 : 0) + 16;   // the smallest the values panel can be
  const wantA = a4 ? 0 : H - GAP - monoNeed;
  const dface = faceFor(th, 'display', dwt);
  const maxNameH = (a4 ? 300 : wantA) - (56 + 12 + 16 + licH + 16);
  let hs = { size: 40, lh: 44, ls: [hero.family] };
  for (const s of [120, 96, 72, 64, 56, 48, 44, 40, 36, 32]) {
    const lh = s >= 96 ? s : Math.round(s * 1.1), ls = wrap(hero.family, dface, s, nameW * 0.97, tr(s));
    hs = { size: s, lh, ls };
    if (ls.length <= 2 && ls.length * lh <= maxNameH) break;
  }
  if (hs.ls.length === 2) {   // two lines: break where the longer line is shortest, so no word sits alone
    const ws = hero.family.split(' ');
    let best = null;
    for (let k = 1; k < ws.length; k++) {
      const a = ws.slice(0, k).join(' '), b = ws.slice(k).join(' '), m = Math.max(measure(a, dface, hs.size, tr(hs.size)), measure(b, dface, hs.size, tr(hs.size)));
      if (!best || m < best.m) best = { m, ls: [a, b] };
    }
    if (best) hs.ls = best.ls;
  }
  const nameH = Math.max(hs.ls.length * hs.lh, weights.length * 24);
  const hA = Math.max(56 + 12 + nameH + 16 + licH + 16, a4 ? 0 : wantA);

  // ---------- Font Gallery
  const A = panel(P, { x: M, y: y0, w: LW, h: hA, title: T.fonts, right: hero.role });
  const nameY = A.inner.y + 12;
  html += A.html + nc(t(P, { id: 'text', f: 'd', x: A.inner.x, y: nameY, size: hs.size, line: hs.lh, wt: dwt, c: C.ink, html: hs.ls.map(esc).join('<br>') }));
  const wy = nameY + nameH - weights.length * 24;
  weights.forEach(([w, name], i) => {
    html += t(P, { fixed: true, x: A.inner.x + innerW - colW, y: wy + i * 24, size: body.size, line: 24, wt: w, c: C.ink, html: `<span>${esc(name)}</span><span style="font-family:${th.fonts.mono};font-weight:400;font-size:${val.size}px;color:${C.t2};margin-left:8px">${w}</span>` });
  });
  let ly = A.y + hA - 16 - licH;
  licLines.forEach(({ i, files }) => {
    html += t(P, { fixed: true, x: A.inner.x, y: ly, size: lab.size, line: 18, wt: 400, c: C.t1, html: `<b style="font-weight:600;color:${C.ink}">${esc(i.family)}</b>, ${esc(i.note || i.licence)}` });
    if (files.length) html += t(P, { id: 'text-b', f: 'm', x: A.inner.x, y: ly + 18, size: val.size, line: 18, wt: 400, c: C.t1, html: files.map((f) => `<span style="margin-right:16px">${esc(f)}</span>`).join('') });
    ly += 18 + (files.length ? 18 : 0) + 6;
  });

  // ---------- values, set in the mono face
  const bx = a4 ? M : M, bw = a4 ? Math.floor((g.inner - GAP) / 2) : LW;
  const ratio = contrast(C.accentInk, C.accent);
  const values = [['Colour code', C.accent.toUpperCase()], ['Contrast ratio', ratioText(ratio)], ['Site', th.brand.site]].filter((v) => v[1]);
  const rowH = a4 ? 260 : 0;   // A4: the values panel and the pair panel share one row
  const by = a4 ? y0 + hA + GAP : y0 + hA + GAP, bh = a4 ? 262 : y0 + H - by;
  const B = panel(P, { x: bx, y: by, w: bw, h: bh, title: monoSeparate ? monoFam : (own ? 'Values' : monoFam), right: monoSeparate ? 'Values' : bodyFam });
  const footH = monoInfo ? 8 + 18 : 0, top0 = a4 ? 12 : 4, vp = Math.floor((B.inner.h - footH - top0) / values.length);
  html += B.html;
  values.forEach(([label, v], i) => {
    const ry = B.inner.y + top0 + i * vp;
    if (a4) {
      html += t(P, { id: 'label', x: B.inner.x, y: ry + 2, size: lab.size, line: 18, wt: 400, c: C.t2, h: label });
      html += t(P, { id: 'text-c', f: 'm', x: B.inner.x, y: ry + 20, size: body.size, line: body.line, wt: 400, c: C.ink, h: v });
    } else {
      html += t(P, { id: 'label-b', x: B.inner.x, y: ry, size: lab.size, line: lab.line, wt: 400, c: C.t2, h: label, st: `height:${vp + 8}px;line-height:${vp + 8}px;` });
      html += t(P, { id: 'text-d', f: 'm', x: B.inner.x + 170, y: ry, size: body.size, line: vp, wt: 400, c: C.ink, h: v, st: `height:${vp}px;line-height:${vp}px;` });
    }
    if (i < values.length - 1) html += rect(P, { x: B.inner.x, y: ry + vp - 1, w: B.inner.w, h: 1, bg: C.hair, cls: 'hl' });
  });
  if (monoInfo) {
    const fy = B.y + bh - 16 - 18, files = filesOf(monoInfo);
    html += rect(P, { x: B.inner.x, y: fy - 6, w: B.inner.w, h: 1, bg: C.hair, cls: 'hl' });
    html += t(P, { id: 'font-size-px', x: B.inner.x, y: fy, size: lab.size, line: 18, wt: 400, c: C.t1, html: `${esc(monoInfo.note || monoInfo.licence)}${files.length ? `<span style="margin-left:16px;font-family:${th.fonts.mono};font-size:${val.size}px">${files.map(esc).join('  ')}</span>` : ''}` });
  }

  // ---------- Font Pair: a headline over its lead
  const cx = a4 ? M + bw + GAP : RX, cw = a4 ? g.inner - bw - GAP : RW;
  const headText = th.brand.line, leadSrc = own ? (th.brand.typeUse && th.brand.typeUse.standfirst) || '' : `${bodyFam} sets the words, headlines and labels. ${monoFam} sets values such as colour codes, ratios and file names.`;
  const cInner = cw - 32, hFace = faceFor(th, 'display', dwt);
  // the pair's headline is set at the body step in the display weight: the page keeps to four sizes and the weight carries the hierarchy
  const hp = { size: body.size, lh: body.line, ls: wrap(headText, hFace, body.size, cInner, tr(body.size)) };
  if (hp.ls.length === 2) {   // two lines: break where the longer line is shortest, so no word sits alone
    const ws = headText.split(' ');
    let best = null;
    for (let k = 1; k < ws.length; k++) {
      const a = ws.slice(0, k).join(' '), b = ws.slice(k).join(' '), m = Math.max(measure(a, hFace, hp.size, tr(hp.size)), measure(b, hFace, hp.size, tr(hp.size)));
      if (!best || m < best.m) best = { m, ls: [a, b] };
    }
    if (best) hp.ls = best.ls;
  }
  const lead = lines(th, leadSrc, 'body', 400, body.size, cInner * 0.97, a4 ? 5 : 2);
  const pairNeed = 56 + 12 + hp.ls.length * hp.lh + 10 + (leadSrc ? lead.n * body.line : 0) + 16;
  const ch = a4 ? bh : Math.max(pairNeed, 0), cy = a4 ? by : y0;
  const Cp = panel(P, { x: cx, y: cy, w: cw, h: ch, title: T.pairs, right: dispFam === bodyFam ? `${dispFam} ${dwt} over 400` : `${dispFam} over ${bodyFam}` });
  const off = a4 ? Math.max(12, Math.round((Cp.inner.h - (hp.ls.length * hp.lh + 10 + (leadSrc ? lead.n * body.line : 0))) / 2)) : 12;
  html += Cp.html + t(P, { id: 'text-e', f: 'd', x: Cp.inner.x, y: Cp.inner.y + off, w: cInner, size: hp.size, line: hp.lh, wt: dwt, c: C.ink, html: hp.ls.map(esc).join('<br>') });
  if (leadSrc) html += t(P, { id: 'text-f', x: Cp.inner.x, y: Cp.inner.y + off + hp.ls.length * hp.lh + 10, w: cInner, size: body.size, line: body.line, wt: 400, c: C.t1, h: lead.text });

  // ---------- Type Scale: five rows, the sample set at its size, the value on the right
  const dx = a4 ? M : RX, dw = a4 ? g.inner : RW, dy = a4 ? by + bh + GAP : cy + ch + GAP, dh = y0 + H - dy;
  const D = panel(P, { x: dx, y: dy, w: dw, h: dh, title: T.scale, right: '5 sizes' });
  const S = SCALE[a4 ? 'a4' : 'wide'], roles = [['display', 'Cover', 'd'], ['title', 'Page title', 'd'], ['lead', 'Lead line', 'b'], ['body', 'Body text', 'b'], ['label', 'Label', 'b']];
  // the person's own steps (typeSteps): drawn inside a row, printed true
  const ownStep = Object.fromEntries(roles.map(([r]) => [r, (th.uiType || []).find((u) => u.name.toLowerCase() === r && u.draw !== undefined)]))
  const rh = roles.map(([r]) => (ownStep[r] ? ownStep[r].drawLine : r === 'display' ? Math.round(S.display[0] * 0.9) : S[r][1]));
  const free = D.inner.h - 12 - rh.reduce((s, v) => s + v, 0), pitchGap = free / (roles.length - 1);
  html += D.html;
  let ry = D.inner.y + 12;
  roles.forEach(([r, word, f], i) => {
    const u = ownStep[r], [size, line, wt] = u ? [u.draw, u.drawLine, u.weight] : S[r], w = f === 'd' ? dwt : wt;
    const rowTxt = t(P, { id: 'word', f, x: D.inner.x, y: ry, size, line: rh[i], wt: w, c: C.ink, h: word });
    html += nc(rowTxt) + t(P, { fixed: true, f: 'm', right: D.inner.x + D.inner.w, y: Math.round(ry + rh[i] / 2 + 0.35 * size - 13.5), size: val.size, line: 18, wt: 400, c: C.t1, h: `${u ? u.size : size}/${u ? u.line : line} ${w}` });
    if (i < roles.length - 1) html += rect(P, { x: D.inner.x, y: ry + rh[i] + pitchGap / 2, w: D.inner.w, h: 1, bg: C.hair, cls: 'hl' });
    ry += rh[i] + pitchGap;
  });

  return frame(P, body_ + html, { ground: 'bone', lit: ['fonts'] });
}, 'bone');

// ---- icons.
// The window: a search field with a query in it, the result count, the matches as the tool lists them (glyph over name), one selected in the Accent. Beside it (A4: under it)
// the export options for that icon: format, size, stroke width, colour, the file name, Copy SVG. The glyphs are drawn here as plain vectors on a 24 grid, one 1.5 stroke, currentColor.
// A customer's book has no icon data: the same window with neutral slots, their mark in the first slot, selected.
const GLYPHS = [
  ['arrow-right', 'M5 12h14 M13 6l6 6-6 6'], ['arrow-left', 'M19 12H5 M11 6l-6 6 6 6'], ['arrow-up', 'M12 19V5 M6 11l6-6 6 6'], ['arrow-down', 'M12 5v14 M6 13l6 6 6-6'],
  ['arrow-up-right', 'M7 17L17 7 M8 7h9v9'], ['arrow-down-left', 'M17 7L7 17 M16 17H7V8'],
  ['arrow-right-left', 'M4 8h16 M16 4l4 4-4 4 M20 16H4 M8 12l-4 4 4 4'], ['arrow-up-down', 'M7 4v16 M3 8l4-4 4 4 M17 20V4 M13 16l4 4 4-4'], ['arrow-big-right', 'M4 9h9V5l7 7-7 7v-4H4z'],
  ['arrow-bar-right', 'M4 12h11 M10 6l6 6-6 6 M20 5v14'], ['arrow-bar-left', 'M20 12H9 M14 6l-6 6 6 6 M4 5v14'], ['arrow-bar-up', 'M12 20V9 M6 14l6-6 6 6 M5 4h14'],
  ['arrow-line-down', 'M12 4v11 M7 10l5 5 5-5 M5 20h14'], ['arrow-line-up', 'M12 20V9 M7 14l5-5 5 5 M5 4h14'], ['arrow-elbow', 'M5 4v6a4 4 0 0 0 4 4h10 M15 9l4 5-4 5'],
  ['arrow-undo', 'M9 14L4 9l5-5 M4 9h10a6 6 0 0 1 0 12h-3'], ['arrow-trend-up', 'M3 17l6-6 4 4 8-8 M15 7h6v6'], ['arrow-square-out', 'M14 4h6v6 M20 4l-9 9 M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5'],
  ['arrow-up-left', 'M17 17L7 7 M16 7H7v9'], ['arrow-big-left', 'M20 9h-9V5l-7 7 7 7v-4h9z'], ['arrow-big-up', 'M9 20v-9H5l7-7 7 7h-4v9z'],
  ['arrow-big-down', 'M9 4v9H5l7 7 7-7h-4V4z'], ['arrow-redo', 'M15 14l5-5-5-5 M20 9H10a6 6 0 0 0 0 12h3'], ['arrow-trend-down', 'M3 7l6 6 4-4 8 8 M15 17h6v-6'],
];
const SEL = 4;
const MAGNIFIER = 'M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0z M21 21l-4.35-4.35';
const glyph = (P, d, x, y, s, color, sw = 1.5) => rect(P, { id: 'box', x, y, w: s, h: s, html: `<svg style="position:absolute;left:0;top:0" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>` });
const slug = (s) => plainLetters(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const iconsPage = page((P, g, ctx, th) => {
  const a4 = g.a4, own = !!th.source, M = g.margin, lab = sc(g, 'label'), body = sc(g, 'body'), val = sc(g, 'value');
  const top = DEVICE.top[a4 ? 'a4' : 'wide'], y0 = CONTENT_TOP(g), yEnd = DEVICE.liveBottom[a4 ? 'a4' : 'wide'], H = yEnd - y0, GAP = 16, mono = th.fonts.mono;
  let html = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });
  const selName = own ? slug(String(th.brand.name).split(' ')[0]) + '-icon-512' : GLYPHS[SEL][0];

  // ---------- the library window
  // A customer's A4 window is cut to its content (the mark tiles and their labels, 24 above and below); the export panel takes the rest
  const framed = own && /<rect[^>]*\srx="/.test(th.hooks.mark(48, '#000000', '#000000', 'probe'));
  const GAPX = 36, big = framed && a4 ? 120 : 180, fav = [16, 32];   // one gap between all four tiles, every tile and label left-aligned on one baseline
  // a mark that already has its own container (a rounded square) is drawn as itself on the plain ground, not set in an app-icon tile; the 16 gets a 4x copy so the favicon can be judged
  const ZW = 150, EXTRA = framed ? GAPX + ZW : 0;
  const FLOOR = framed ? 140 : 180;   // the 512 tile's smallest drawn size (a framed mark gives room to the 4x copy)
  const s512w = Math.max(FLOOR, Math.floor((a4 ? g.inner : 760) - 32 - GAPX * (fav.length + 1) - big - fav.reduce((s, v) => s + v, 0) - EXTRA));
  const expH = a4 ? (own ? H - GAP - (72 + s512w + 14 + 36 + 48) : 360) : 0, WW = a4 ? g.inner : 760, WH = a4 ? H - GAP - expH : H;
  const W = panel(P, { x: M, y: y0, w: WW, h: WH, title: own ? 'Icons' : toolLabel('icons'), right: own ? 'Favicon and app icon' : `Stroke width ${ICON.stroke}` });
  html += W.html;
  const mono13 = (x, y, w, s, c = C.ink, ta) => t(P, { id: 'text', f: 'm', x, y, w, ta, size: val.size, line: 18, wt: 400, c, h: s });
  // an app icon tile at `s` px: the brand fill, the mark in its label colour (the one shape at every size)
  const tile = (x, y, s, id) => {
    if (framed) return nc(rect(P, { id: 'mark', x, y, w: s, h: s, html: `<div class="a lg" style="left:0;top:0;width:${s}px;height:${s}px">${th.hooks.mark(s, C.accent, C.accent, id)}</div>` }));
    const mh = Math.max(6, Math.round(s * 0.36));
    return rect(P, { x, y, w: s, h: s, bg: C.accent, r: Math.round(s * 0.2237) })
      + nc(rect(P, { id: 'mark-b', x, y, w: s, h: s, html: `<div class="a lg" style="left:0;top:0;width:${s}px;height:${s}px;display:flex;align-items:center;justify-content:center">${th.hooks.mark(mh, C.accentInk, C.accentInk, id)}</div>` }));
  };
  if (own) {
    // A customer supplies no icon set, so the window shows their mark as it is used: one tile at the sizes a favicon and an app icon are cut to.
    // Smaller sizes are true size; the 512 is drawn at a stated scale. All sit on one baseline, each labelled in px.

    const s512 = Math.max(FLOOR, Math.min(s512w, W.inner.h - 24 - 14 - 18 - 18 - 16));
    const total = s512 + GAPX + big + GAPX + fav[0] + GAPX + fav[1] + EXTRA;
    const left = W.inner.x + Math.round((W.inner.w - total) / 2);
    const blockH = s512 + 14 + 18 + 18;
    const top0 = W.inner.y + Math.round((W.inner.h - blockH) / 2), base = top0 + s512;
    // under each tile its size in px, then one plain line of where that size is used (the two favicon sizes share the line: a browser tab uses 16 and 32)
    const label = (x, w, px, note, nw = w) => mono13(x, base + 14, w, px, C.ink) + (note ? t(P, { id: 'note', x, y: base + 14 + 18, w: nw, size: lab.size, line: 18, wt: 400, c: C.t1, h: note }) : '');
    html += tile(left, top0, s512, 'ic-512') + label(left, s512, s512 < 512 ? `512 px, shown at ${Math.round(s512 / 512 * 100)}%` : '512 px', 'App store');
    const bx2 = left + s512 + GAPX;
    html += tile(bx2, base - big, big, 'ic-180') + label(bx2, big, '180 px', 'Home screen');
    let fx = bx2 + big + GAPX;
    fav.forEach((s, i) => { html += tile(fx, base - s, s, `ic-${s}`) + label(fx, s + GAPX - 4, `${s} px`, i === 0 ? 'Browser tab' : '', fav[0] + GAPX + fav[1]); fx += s + GAPX; });
    if (framed) html += tile(fx, base - 64, 64, 'ic-16x4') + label(fx, ZW, '16 px, shown at 4x', 'Favicon, enlarged');
  } else {
  const fy = W.inner.y + 4, fh = 40;
  html += rect(P, { x: W.inner.x, y: fy, w: W.inner.w, h: fh, bg: C.bone, bd: C.accent, bw: 2, r: 8 });
  html += glyph(P, MAGNIFIER, W.inner.x + 12, fy + 8, ICON.size, C.t2);
  html += t(P, { id: 'arrow', x: W.inner.x + 48, y: fy, size: body.size, line: body.line, wt: 400, c: C.ink, h: 'arrow', st: `height:${fh}px;line-height:${fh}px;` });
  const cy = fy + fh + 12;
  html += t(P, { id: 'icons-carrow', x: W.inner.x, y: cy, size: lab.size, line: 18, wt: 400, c: C.t2, h: `${GLYPHS.length} icons for \u201Carrow\u201D` });
  const gy = cy + 18 + 10, cols = 6, rows = Math.ceil(GLYPHS.length / cols), cw = W.inner.w / cols, rh = (W.inner.y + W.inner.h - gy) / rows;
  for (let i = 0; i < GLYPHS.length; i++) {
    const c = i % cols, r = Math.floor(i / cols), cx = W.inner.x + c * cw, cyy = gy + r * rh, sel = i === SEL;
    const ix = cx + cw / 2 - ICON.size / 2, iy = cyy + (rh - ICON.size - 8 - 18) / 2;
    if (sel) html += rect(P, { x: cx + 4, y: cyy + 4, w: cw - 8, h: rh - 8, bg: C.accent, r: 10 });
    const fg = sel ? C.accentInk : C.ink;
    html += glyph(P, GLYPHS[i][1], ix, iy, ICON.size, fg, ICON.stroke);
    html += t(P, { id: 'text-b', x: cx, y: iy + 32, w: cw, ta: 'center', size: lab.size, line: 18, wt: 400, c: sel ? C.accentInk : C.t2, h: GLYPHS[i][0], st: 'white-space:nowrap;' });
  }
  }

  // ---------- the export options for the selected icon
  const ex = a4 ? M : M + WW + GAP, ew = a4 ? g.inner : g.inner - WW - GAP, ey = a4 ? y0 + WH + GAP : y0, eh = a4 ? expH : H;
  const E = panel(P, { x: ex, y: ey, w: ew, h: eh, title: selName, right: 'Export' });
  html += E.html;
  const prevW = a4 ? 200 : E.inner.w, prevH = a4 ? E.inner.h - 8 : 150, px = E.inner.x, py = E.inner.y + 8;
  html += rect(P, { x: px, y: py, w: prevW, h: prevH, bg: C.bone, bd: C.hair, r: 8 });
  const PV = Math.min(own && a4 ? 152 : 96, prevH - 16, prevW - 24);   // the preview is drawn at 96 px: four times the 24 px grid, so its stroke is four times too, and the box says so
  if (own) html += tile(px + prevW / 2 - PV / 2, py + prevH / 2 - PV / 2, PV, 'ic-prev');
  else html += glyph(P, GLYPHS[SEL][1], px + prevW / 2 - PV / 2, py + prevH / 2 - PV / 2, PV, C.ink, ICON.stroke) + t(P, { id: 'shown', x: px + 10, y: py + prevH - 26, size: lab.size, line: 18, wt: 400, c: C.t2, h: `Shown at ${PV / ICON.size}x` });
  const ox = a4 ? px + prevW + 24 : px, ow = a4 ? E.inner.w - prevW - 24 : E.inner.w, oy = a4 ? py : py + prevH + 14, R = ox + ow;
  const opts = own ? ['Format', 'Size', 'Colour', 'File'] : ['Format', 'Size', 'Stroke width', 'Colour', 'File'];
  const by = E.y + eh - 16 - 40, pitch = Math.max(44, Math.min(a4 ? (own ? 110 : 72) : 54, Math.floor((by - 10 - oy) / opts.length)));   // the rows share the room above the buttons
  const M13 = (x, y, w, h, s, c = C.ink, o = {}) => t(P, { id: 'text-c', f: 'm', x, y, w, ta: o.ta, size: val.size, line: 18, wt: 400, c, h: s, st: `height:${h}px;line-height:${h}px;` });
  opts.forEach((name, i) => {
    const ry = oy + i * pitch + Math.round((pitch - 44) / 2);   // a roomy row keeps its content centred between its rules
    html += t(P, { id: 'text-d', x: ox, y: ry, size: lab.size, line: 18, wt: 500, c: C.ink, h: name, st: 'height:32px;line-height:32px;' });
    if (name === 'Format') {
      const on = own ? 52 : 0;   // a customer's icon is a PNG: the right half is the one on
      html += rect(P, { x: R - 104, y: ry + 2, w: 104, h: 28, bd: C.hair, r: 8 }) + rect(P, { x: R - 104 + on, y: ry + 2, w: 52, h: 28, bg: C.ink, r: 8 });
      html += t(P, { id: 'svg', x: R - 104, y: ry + 2, w: 52, ta: 'center', size: lab.size, line: 28, wt: own ? 500 : 600, c: own ? C.t1 : C.white, h: 'SVG' }) + t(P, { id: 'png', x: R - 52, y: ry + 2, w: 52, ta: 'center', size: lab.size, line: 28, wt: own ? 600 : 500, c: own ? C.white : C.t1, h: 'PNG' });
    } else if (name === 'Size') {
      html += rect(P, { x: R - 104, y: ry + 2, w: 104, h: 28, bg: C.white, bd: C.hair, r: 6 }) + M13(R - 104, ry + 2, 92, 28, own ? '512 px' : `${ICON.size} px`, C.ink, { ta: 'right' });
    } else if (name === 'Stroke width') {
      html += rect(P, { x: R - 170, y: ry + 14, w: 120, h: 4, bg: C.hair, r: 2 }) + rect(P, { x: R - 170, y: ry + 14, w: 48, h: 4, bg: C.accent, r: 2 }) + rect(P, { x: R - 130, y: ry + 8, w: 16, h: 16, bg: C.white, bd: C.accent, bw: 2, r: 8 });
      html += M13(R - 40, ry, 40, 32, String(ICON.stroke), C.ink, { ta: 'right' });
    } else if (name === 'Colour') {
      const sw = own ? C.accent : C.ink;
      html += rect(P, { x: R - 98, y: ry + 8, w: 16, h: 16, bg: sw, bd: C.hair, r: 4 }) + M13(R - 76, ry, 76, 32, sw.toUpperCase(), C.ink, { ta: 'right' });
    } else {
      html += M13(R - 220, ry, 220, 32, clip(th, selName, val.size, 220) + (own ? '.png' : '.svg'), C.ink, { ta: 'right' });
    }
    html += rect(P, { x: ox, y: oy + (i + 1) * pitch - 6, w: ow, h: 1, bg: C.hair, cls: 'hl' });
  });
  const b1 = Math.round(ow * 0.6) - 6, b2 = ow - b1 - 12;
  html += rect(P, { x: ox, y: by, w: b1, h: 40, bg: C.accent, r: 8 }) + t(P, { id: 'text-e', x: ox, y: by, w: b1, ta: 'center', size: lab.size, line: 40, wt: 600, c: C.accentInk, h: own ? 'Download PNG' : 'Copy SVG' });
  html += rect(P, { x: ox + b1 + 12, y: by, w: b2, h: 40, bg: C.white, bd: C.hair, r: 8 }) + t(P, { id: 'text-f', x: ox + b1 + 12, y: by, w: b2, ta: 'center', size: lab.size, line: 40, wt: 600, c: C.ink, h: own ? 'Copy' : 'Download' });

  return frame(P, html, { ground: 'bone', lit: ['icons'] });
}, 'bone');
