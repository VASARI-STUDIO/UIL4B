// Toolbook Pro batch 3, Type and imagery: type (p14, rework of pages3.js typePage), scale (p15), iconography (p16), app-screen (p17), images (p18, rework of pages4.js imagesPage).
// Each page is a PAGES[id] = fn; pages.js spreads PAGES over the old keys, so this file is the only one the batch owns.
// The sample is UI L4B; a customer's book (theme.source) draws their own faces (th.fonts, th.faceInfo), their roles (th.roles.light), their mark and name, and neutral words only.
import { tx, t, num, rect, esc, sc, frame, page, panel, track, CONTENT_TOP, C, DEVICE, SCALE, ICON } from './tokens.js';
import { faceFor, measure, wrap } from '../../08_v2_book/lib/brand/fit.js';
import { clip } from './pages2.js';

export const PAGES = {};
const nc = (h) => `<div data-nocheck style="position:absolute;left:0;top:0;width:0;height:0">${h}</div>`;   // large specimens and drawn art are not type sizes of the page
const base = (f) => String(f).split('/').pop();
const famOf = (th, role) => ((th.fonts[role].match(/'([^']+)'/) || [])[1]);
// y0 follows the title: a wide display face can wrap it to two lines (the width of a face with no readable file is only estimated, so it is padded by 15%)
const geo = (g, th, ctx) => {
  const k = g.a4 ? 'a4' : 'wide', top = DEVICE.top[k], ts = sc(g, 'title');
  let y0 = CONTENT_TOP(g);
  if (th && ctx) {
    const face = faceFor(th, 'display', th.type.displayWeight), n = wrap(ctx.title, face, ts.size, g.inner / (face.approx ? 1.15 : 1), track(ts.size)).length;
    y0 = Math.max(y0, top + n * ts.line + (g.a4 ? 16 : 24));
  }
  return { a4: g.a4, M: g.margin, top, y0, yEnd: DEVICE.liveBottom[k] };
};
const WNAME = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' };
const hr = (P, x, y, w) => rect(P, { x, y, w, h: 1, bg: C.hair, cls: 'hl' });
const sentence = (s) => (String(s).match(/^.*?[.!?](\s|$)/) || [s])[0].trim();
// text cut on a word so it fits one line at its true size (no ellipsis: a specimen is the real size or it is not shown)
const fitWords = (th, s, role, wt, size, w, ls = 0) => {
  const f = faceFor(th, role, wt), words = String(s).split(/\s+/);
  while (words.length > 1 && measure(words.join(' '), f, size, ls) > w) words.pop();
  return words.join(' ');
};
// two lines: break where the longer line is shortest, so no word sits alone
const balance2 = (text, face, size, ls) => {
  const ws = text.split(' '); let best = null;
  for (let k = 1; k < ws.length; k++) { const a = ws.slice(0, k).join(' '), b = ws.slice(k).join(' '), m = Math.max(measure(a, face, size, ls), measure(b, face, size, ls)); if (!best || m < best.m) best = { m, ls: [a, b] }; }
  return best ? best.ls : [text];
};

// ---- type (p14). One specimen per face with its job, its weights, its source and its licence. Only the weights that have a file are shown.
// A face-info row names its family its own way ("Archivo, width 125"): match the files by family name, else by the row's role.
function facesOf(th) {
  const dispFam = famOf(th, 'display'), bodyFam = famOf(th, 'body'), monoFam = famOf(th, 'mono'), info = th.faceInfo || [];
  const monoSeparate = monoFam !== dispFam && monoFam !== bodyFam;
  const rowFam = (i, k) => ([dispFam, bodyFam, monoFam].includes(i.family) ? i.family : /^display/i.test(i.role) ? dispFam : /^(text|body)/i.test(i.role) ? bodyFam : monoSeparate && k === info.length - 1 ? monoFam : null);
  const names = new Map((th.weightNames || []).map(([w, n]) => [w, n]));
  const seen = new Set(), out = [];
  info.forEach((i, k) => {
    const fam = rowFam(i, k) || bodyFam;
    if (seen.has(fam)) return;
    seen.add(fam);
    const role = fam === dispFam ? 'display' : fam === bodyFam ? 'body' : 'mono';
    const files = (th.fonts.files || []).filter((x) => x.family === fam);
    const covers = (w) => files.some((x) => { const p = String(x.weight).split(/\s+/).map(Number); return p.length === 2 ? w >= p[0] && w <= p[1] : p[0] === w; });
    let ws = String(i.weights || '').split(/[,\s]+/).map(Number).filter((w) => w > 0 && covers(w));
    if (!ws.length) ws = [...new Set(files.map((x) => parseInt(String(x.weight), 10)))].filter((w) => w > 0).sort((a, b) => a - b);
    if (!ws.length) ws = [400];
    const want = role === 'display' ? th.type.displayWeight : 400;
    const wt = ws.slice().sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0];
    out.push({ fam, role, info: i, wt, weights: ws.map((w) => [w, names.get(w) || WNAME[w] || String(w)]), files: i.note ? [] : [...new Set(files.map((x) => base(x.file)))] });
  });
  return out;
}

PAGES.type = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g, th, ctx), H = yEnd - y0, lab = sc(g, 'label'), body = sc(g, 'body');
  let html = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });
  const fs = facesOf(th), n = fs.length, GAPB = 40;
  const Hf = Math.floor((H - (n - 1) * GAPB) / n), stacked = a4 && n <= 2;
  const colAw = stacked ? g.inner : a4 ? 270 : 600, colBx = stacked ? M : M + colAw + (a4 ? 24 : 64), colBw = stacked ? g.inner : g.inner - (colBx - M);
  const ladder = n === 1, labW = 88, valW = colBw - labW - 16, PADMIN = 4, PADMAX = n === 1 && a4 ? 24 : 14;
  const dwt = th.type.displayWeight;

  fs.forEach((f, k) => {
    const y = y0 + k * (Hf + GAPB), face = faceFor(th, f.role, f.wt), fkey = f.role === 'display' ? 'd' : f.role === 'mono' ? 'm' : 'b';
    const tr = (s) => (f.role === 'display' ? th.type.track(s) : 0);
    if (k) html += hr(P, M, y - GAPB / 2, g.inner);

    // ---- the list: Job, Weights (a row, or a ladder when there is only one face), Source, Licence, Files, Link
    const monoF = faceFor(th, 'mono', 400);
    const wRow = f.weights.map(([w, nm]) => ({ w, nm, wd: measure(nm, faceFor(th, f.role, w), body.size, 0) + 8 + measure(String(w), monoF, lab.size, 0) }));
    const wLines = (() => { let ln = 1, cur = 0; for (const x of wRow) { const need = (cur ? 16 : 0) + x.wd; if (cur + need > valW && cur) { ln++; cur = x.wd; } else cur += need; } return ln; })();
    const rows = [];
    if (f.info.role) rows.push({ k: 'Job', lines: wrap(f.info.role, faceFor(th, 'body', 400), body.size, valW, 0).length, lh: 24, html: esc(f.info.role) });
    if (!ladder) rows.push({ k: 'Weights', lines: wLines, lh: 24, weights: true });
    if (f.info.note) rows.push({ k: 'Note', lines: wrap(f.info.note, faceFor(th, 'body', 400), body.size, valW, 0).length, lh: 24, html: esc(f.info.note) });
    if (f.info.source) rows.push({ k: 'Source', lines: wrap(f.info.source, faceFor(th, 'body', 400), body.size, valW, 0).length, lh: 24, html: esc(f.info.source) });
    if (f.info.licence) rows.push({ k: 'Licence', lines: wrap(f.info.licence, faceFor(th, 'body', 400), body.size, valW, 0).length, lh: 24, html: esc(f.info.licence) });
    if (f.files.length) rows.push({ k: 'Files', lines: wrap(f.files.join(' '), monoF, lab.size, valW, 0).length, lh: 18, mono: true, html: f.files.map(esc).join(' ') });
    if (f.info.link) rows.push({ k: 'Link', lines: 1, lh: 18, mono: true, html: esc(f.info.link) });
    const rowsH = (p) => rows.reduce((s, r) => s + r.lines * r.lh + 2 * p, 0);
    const lh0 = ladder ? f.weights.length * 40 + 24 : 0;
    const listBudget = stacked ? 0 : Hf - lh0;
    let p = 10;
    if (!stacked) { while (rowsH(p) > listBudget && p > PADMIN) p--; while (rows.length > 4 && rowsH(p) > listBudget) rows.pop(); }

    // ---- the specimen: the family name at the largest size that fits, then the glyph rows that fit under it
    const listH0 = stacked ? rowsH(10) + lh0 : 0;
    const budgetA = stacked ? Hf - listH0 - 28 : Hf;
    const sizes = a4 ? (n === 1 ? [160, 144, 128, 112, 96, 80, 72, 64, 56, 48] : [88, 72, 64, 56, 48, 40, 36, 32]) : (n === 1 ? [168, 144, 120, 104, 96, 80, 72, 64, 56] : n === 2 ? [96, 80, 72, 64, 56, 48] : [56, 48, 44, 40, 36]);
    const glyphMin = 0, GLH = 32;
    let spec = null;
    for (const s of sizes) {
      const lh = s >= 96 ? s : Math.round(s * 1.1), lines = wrap(f.fam, face, s, colAw * 0.97, tr(s));
      spec = { s, lh, lines: lines.length === 2 ? balance2(f.fam, face, s, tr(s)) : lines };
      const widest = Math.max(...spec.lines.map((l) => measure(l, face, s, tr(s)))) * (face.approx ? 1.3 : 1);   // a single long word cannot wrap: it must fit the column as it is
      if (spec.lines.length <= 2 && widest <= colAw * 0.97 && spec.lines.length * lh <= budgetA - glyphMin) break;
    }
    const nameH = spec.lines.length * spec.lh;
    const glyphs = (th.chars || []).filter((c) => measure(c, face, 24, 0) <= colAw * 0.97);
    const nGl = Math.max(0, Math.min(glyphs.length, 4, Math.floor((budgetA - nameH - 16) / GLH)));
    html += nc(t(P, { id: 'spec-lines-map', f: fkey, x: M, y, size: spec.s, line: spec.lh, wt: f.wt, c: C.ink, ls: tr(spec.s), html: spec.lines.map(esc).join('<br>') }));
    const gy0 = stacked ? y + nameH + 16 : y + Hf - nGl * GLH;
    for (let i = 0; i < nGl; i++) html += nc(t(P, { id: 'glyphs', f: fkey, x: M, y: gy0 + i * GLH, size: 24, line: GLH, wt: f.wt, c: C.t1, h: glyphs[i] }));
    const colAh = stacked ? nameH + 16 + nGl * GLH : Hf;

    // ---- place the list: beside the specimen (wide), or under it (A4); spare height goes into the row padding
    let by = stacked ? y + colAh + 28 : y;
    const space = stacked ? Hf - colAh - 28 - lh0 : listBudget;
    p = Math.min(PADMAX, Math.max(p, Math.floor((space / rows.length - 0) / 2 - 0)));
    while (rowsH(p) > space && p > PADMIN) p--;
    rows.forEach((r, i) => {
      const rh = r.lines * r.lh + 2 * p;
      html += t(P, { id: 'text', x: colBx, y: by + p + (r.lh === 24 ? 3 : 0), size: lab.size, line: lab.line, wt: 500, c: C.t2, h: r.k });
      if (r.weights) html += t(P, { id: 'wrow-map-join', x: colBx + labW + 16, y: by + p, w: valW + 40, size: body.size, line: 24, wt: 400, c: C.ink, st: 'display:flex;flex-wrap:wrap;gap:0 16px;', html: wRow.map((x) => `<span style="white-space:nowrap"><span style="font-weight:${x.w}">${esc(x.nm)}</span><span style="font-family:${th.fonts.mono};font-weight:400;font-size:${lab.size}px;color:${C.t2};margin-left:8px">${x.w}</span></span>`).join('') });
      else if (r.mono) html += t(P, { id: 'html', f: 'm', x: colBx + labW + 16, y: by + p, w: valW, size: lab.size, line: 18, wt: 400, c: C.ink, st: 'overflow-wrap:anywhere;', html: r.html });
      else html += t(P, { id: 'html-b', x: colBx + labW + 16, y: by + p, w: valW, size: body.size, line: 24, wt: 400, c: C.ink, html: r.html });
      by += rh;
      if (i < rows.length - 1) html += hr(P, colBx, by - 1, colBw);
    });
    if (ladder) {
      by += 24;
      f.weights.forEach(([w, nm], i) => { html += nc(t(P, { fixed: true, f: fkey, x: colBx + labW + 16, y: by + i * 40, size: 32, line: 40, wt: w, c: C.ink, ls: 0, html: `<span>${esc(nm)}</span><span style="font-family:${th.fonts.mono};font-weight:400;font-size:${lab.size}px;color:${C.t2};margin-left:12px">${w}</span>` })); });
      html += t(P, { id: 'weights', x: colBx, y: by + 6, size: lab.size, line: lab.line, wt: 500, c: C.t2, h: 'Weights' });
    }
  });
  return frame(P, html, { ground: 'bone', lit: ['fonts'] });
}, 'bone');

// ---- scale (p15). The kit's own type scale, one ruled row per role, each specimen set at true size in the face that role uses.
// Specimen text is the brand's own (name, primary line, first sentence of the description, accent hex), cut on a word so it fits one line at its real size.
// The printed size, line height and weight are the SCALE numbers (display and title take th.type.displayWeight); tracking is track(size). A weight with no file falls to the nearest one that has.
const haveWt = (th, role, w) => {
  const fam = famOf(th, role), files = (th.fonts.files || []).filter((x) => x.family === fam && (x.style || 'normal') === 'normal');
  if (!files.length) return w;
  const cands = files.map((x) => { const p = String(x.weight).split(/\s+/).map(Number); return p.length === 2 ? Math.min(Math.max(w, p[0]), p[1]) : p[0]; });
  return cands.sort((a, b) => Math.abs(a - w) - Math.abs(b - w))[0];
};
// a cut that ends on a joining word reads as broken: drop those and any trailing punctuation
const tidy = (s) => { const w = String(s).replace(/[,;:\s]+$/, '').split(' '); while (w.length > 1 && /^(and|or|the|a|an|of|to|for|in|on|with|that|is|are|by|as|who|which|can|cannot|will|not|we|you|your|our|from|at|it|its)$/i.test(w[w.length - 1].replace(/[,;:]$/, ''))) w.pop(); return w.join(' ').replace(/[,;:]+$/, ''); };
const fmtTrack = (v) => `${v === 0 ? '0' : String(v)} em`;

PAGES.scale = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g, th, ctx), H = yEnd - y0, lab = sc(g, 'label'), val = sc(g, 'value');
  let html = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });
  const B = th.brand, dwt = th.type.displayWeight;
  const rowsDef = [
    { k: 'Display', role: 'display', text: B.line },
    { k: 'Title', role: 'display', text: B.name },
    { k: 'Lead', role: 'body', text: sentence(B.description) },
    { k: 'Body', role: 'body', text: B.description },
    { k: 'Label', role: 'body', text: B.name },
    { k: 'Value', role: 'mono', text: C.accent.toUpperCase() },
  ];
  const roleKey = (k) => k.toLowerCase();
  const rows = rowsDef.map((r) => {
    const { size, line, wt } = sc(g, roleKey(r.k)), want = r.k === 'Display' || r.k === 'Title' ? dwt : wt, w = haveWt(th, r.role, want);
    return { ...r, size, line, wt: w, ls: r.role === 'display' ? track(size) : 0, f: r.role === 'display' ? 'd' : r.role === 'mono' ? 'm' : 'b' };
  });
  const body = sc(g, 'body'), bw = haveWt(th, 'body', body.wt);
  rows.push({ k: 'Figures', figures: true, role: 'body', size: body.size, line: body.line, lines: 3, wt: bw, ls: 0, f: 'b' });

  // geometry. Wide: role, specimen and the three values on one line. A4: a meta line over each specimen.
  const roleW = 104, gap = 24, cSize = 96, cTrack = 88, cWt = 56, specX = M + roleW, valsW = cSize + cTrack + cWt + 2 * 16;
  const specW = a4 ? g.inner : g.inner - roleW - valsW - gap;
  const headH = a4 ? 0 : 28, META = 18, MGAP = 6;
  const content = rows.reduce((s, r) => s + (r.figures ? r.lines * r.line : r.line) + (a4 ? META + MGAP : 0), 0);
  const pad = Math.max(6, Math.min(a4 ? 40 : 20, Math.floor((H - headH - content) / (rows.length * 2))));
  let y = y0;
  if (!a4) {
    const hx = [specX, M + g.inner - valsW, M + g.inner - valsW + cSize + 16, M + g.inner - cWt];
    html += t(P, { id: 'role', x: M, y: y + 4, size: lab.size, line: lab.line, wt: 500, c: C.t2, h: 'Role' });
    ['Specimen', 'Size / line', 'Tracking', 'Weight'].forEach((h, i) => { html += t(P, { id: 'text', x: hx[i], y: y + 4, size: lab.size, line: lab.line, wt: 500, c: C.t2, h }); });
    y += headH; html += hr(P, M, y - 4, g.inner);
  }
  rows.forEach((r, i) => {
    const bodyH = r.figures ? r.lines * r.line : r.line, rowH = bodyH + 2 * pad + (a4 ? META + MGAP : 0);
    const spy = y + pad + (a4 ? META + MGAP : 0), mid = (h) => y + pad + (a4 ? 0 : (bodyH - h) / 2);
    const vals = r.figures ? [`${r.size} / ${r.line}`, fmtTrack(0), String(r.wt)] : [`${r.size} / ${r.line}`, fmtTrack(r.ls), String(r.wt)];
    const unit = (a4 ? ' px' : '');
    if (a4) {
      html += t(P, { id: 'text-b', x: M, y: y + pad, size: lab.size, line: lab.line, wt: 500, c: C.t2, h: r.k });
      html += t(P, { id: 'unit', f: 'm', x: M + 80, y: y + pad, size: val.size, line: val.line, wt: 400, c: C.ink, h: vals[0] + unit });
      html += t(P, { id: 'vals', f: 'm', x: M + 80 + 120, y: y + pad, size: val.size, line: val.line, wt: 400, c: C.ink, h: vals[1] });
      html += t(P, { id: 'vals-b', f: 'm', x: M + 80 + 120 + 96, y: y + pad, size: val.size, line: val.line, wt: 400, c: C.ink, h: vals[2] });
      if (r.figures) html += t(P, { id: 'tabular-nums', f: 'm', x: M + 80 + 120 + 96 + 56, y: y + pad, size: val.size, line: val.line, wt: 400, c: C.t2, h: 'tabular-nums' });
    } else {
      html += t(P, { id: 'text-c', x: M, y: mid(r.figures ? lab.line + val.line : lab.line), size: lab.size, line: lab.line, wt: 500, c: C.t2, h: r.k });
      if (r.figures) html += t(P, { id: 'tabular-nums-b', f: 'm', x: M, y: mid(lab.line + val.line) + lab.line, size: val.size, line: val.line, wt: 400, c: C.t2, h: 'tabular-nums' });
      const vx = [M + g.inner - valsW, M + g.inner - valsW + cSize + 16, M + g.inner - cWt];
      vals.forEach((v, j) => { html += t(P, { id: 'text-d', f: 'm', x: vx[j], y: mid(val.line), size: val.size, line: val.line, wt: 400, c: C.ink, h: v }); });
    }
    if (r.figures) {
      const lines = ['0123456789', '1111111111', '9999999999'];
      html += nc(t(P, { id: 'lines-map-esc', f: 'b', x: a4 ? M : specX, y: spy, w: specW, size: r.size, line: r.line, wt: r.wt, c: C.ink, ls: 0, st: 'font-variant-numeric:tabular-nums;white-space:nowrap;', html: lines.map(esc).join('<br>') }));
    } else {
      const raw = fitWords(th, r.text, r.role, r.wt, r.size, specW * 0.98, r.ls);
      const cut = tidy(raw === r.text ? raw : tidy(raw).replace(/,\s*\S+$/, '').replace(/\s+(who|which|that|where|when)\b.*$/i, ''));   // a cut line does not end on a lone word after a comma
      html += nc(t(P, { id: 'cut', f: r.f, x: a4 ? M : specX, y: spy, w: specW, size: r.size, line: r.line, wt: r.wt, c: C.ink, ls: r.ls, st: 'white-space:nowrap;', h: cut }));
    }
    y += rowH;
    if (i < rows.length - 1) html += hr(P, M, y - 1, g.inner);
  });
  return frame(P, html, { ground: 'bone', lit: ['fonts'] });
}, 'bone');

// ---- app-screen (p17). One product screen drawn as an anatomy wireframe on a 1600 x 900 unit canvas: header with the mark and name, Navigation, Content, a Field in focus and one
// Action button. Neutral placeholder bars only (no rows, numbers or names). Every colour is a th.roles.light role. appScreenArt is exported so the images page can crop it.
// Units: the drawn text is 36 to 44 units, so a crop on the images page (about a quarter of these units) keeps it readable.
const MW = 1600, MH = 900, HDR = 96, SB = 312, CX = 368, CW = 504, BAR = 'position:absolute;box-sizing:border-box;';
// the part boxes (x, y, w, h in units) the images page reads to write alt text; the brand block is measured per brand
export const APP_PARTS = (th, lab = 44) => {
  const f = faceFor(th, 'body', 600), nameW = Math.min(420, measure(fitWords(th, th.brand.name, 'body', 600, lab, 420), f, lab, 0) * (f.approx ? 1.15 : 1));
  return [
    { id: 'header', name: 'the mark and name', x: 28, y: 24, w: 80 + 16 + nameW, h: 48 },
    { id: 'nav', name: 'Navigation', x: 16, y: 124, w: 280, h: 416 },
    { id: 'content', name: 'Content', x: CX, y: 124, w: CW, h: 276 },
    { id: 'image', name: 'an image area', x: 1000, y: 212, w: 536, h: 444 },
    { id: 'field', name: 'the Field in focus', x: CX - 18, y: 444, w: CW + 36, h: 194 },
    { id: 'action', name: 'the Action button', x: CX, y: 700, w: 260, h: 96 },
  ];
};
export function appScreenArt(P, th, opts = {}) {
  const R = th.roles.light, fam = th.fonts, id = opts.id || 'app-screen';
  const T = (x, y, w, h, size, wt, c, s, st = '') => `<div style="${BAR}left:${x}px;top:${y}px;${w ? `width:${w}px;` : ''}height:${h}px;line-height:${h}px;font-family:${fam.body};font-size:${size}px;font-weight:${wt};color:${c};white-space:nowrap;${st}">${esc(s)}</div>`;
  const B = (x, y, w, h, bg, r = 0, st = '') => `<div style="${BAR}left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${bg};border-radius:${r}px;${st}"></div>`;
  // one label size for every part label: 44 units, or the largest that lets the longest label fit the navigation column
  const f6 = faceFor(th, 'body', 600), fit = (s) => measure(s, f6, 44, 0) * (f6.approx ? 1.15 : 1);
  const LAB = [44, 40, 36].find((z) => z / 44 * Math.max(fit('Navigation'), fit('Content'), fit('Field'), fit('Action')) <= SB - 64) || 36;
  const name = fitWords(th, th.brand.name, 'body', 600, LAB, 420);
  let s = B(0, 0, MW, MH, R.surface)
    + B(0, 0, MW, HDR, R.sunken, 0, `border-bottom:3px solid ${R.border};`)
    + `<div style="${BAR}left:28px;top:0;height:${HDR}px;display:flex;align-items:center;gap:16px">${th.hooks.mark(48, R.text, R.text, id)}<span style="font-family:${fam.body};font-size:${LAB}px;font-weight:600;color:${R.text};white-space:nowrap">${esc(name)}</span></div>`
    + B(MW - 28 - 56, 20, 56, 56, R.border, 28)
    + B(0, HDR, SB, MH - HDR, R.sunken, 0, `border-right:3px solid ${R.border};`);
  // Navigation: its label, then four rows (an icon square and a bar), the first one selected
  s += T(28, 124, 260, 56, LAB, 600, R.text, 'Navigation');
  [140, 112, 156, 100].forEach((w, i) => {
    const y = 212 + i * 88, sel = i === 0;
    s += (sel ? B(16, y, 280, 64, R.raised, 12, `border:3px solid ${R.border};`) : '') + B(44, y + 18, 28, 28, sel ? R.text : R.border, 6) + B(92, y + 22, w, 20, sel ? R.text : R.border, 10);
  });
  // Content: its label, a heading bar, three text bars, and an image area with two caption bars
  s += T(CX, 124, 260, 56, LAB, 600, R.text, 'Content')
    + B(CX, 212, 380, 36, R.border, 18) + B(CX, 284, CW, 20, R.border, 10) + B(CX, 332, 470, 20, R.border, 10) + B(CX, 380, 330, 20, R.border, 10);
  s += B(1000, 212, 536, 340, R.raised, 16, `border:3px solid ${R.border};overflow:hidden;`)
    + `<svg style="position:absolute;left:1003px;top:215px" width="530" height="334" viewBox="0 0 530 334"><line x1="0" y1="0" x2="530" y2="334" fill="none" stroke="${R.border}" stroke-width="3"/><line x1="530" y1="0" x2="0" y2="334" fill="none" stroke="${R.border}" stroke-width="3"/></svg>`
    + B(1000, 588, 420, 20, R.border, 10) + B(1000, 636, 300, 20, R.border, 10);
  // Field: label, the field, and its focus ring drawn as a border round it
  s += T(CX, 444, 260, 56, LAB, 600, R.text, 'Field')
    + B(CX - 18, 516 - 18, CW + 36, 104 + 36, 'transparent', 26, `border:6px solid ${R.focus};`)
    + B(CX, 516, CW, 104, R.raised, 14, `border:4px solid ${R.focus};`) + B(CX + 32, 516 + 42, 220, 20, R.border, 10) + B(CX + 32 + 220 + 12, 516 + 28, 6, 48, R.text, 3);
  // Action: the one primary button
  s += `<div style="${BAR}left:${CX}px;top:700px;width:260px;height:96px;background:${R.action};border-radius:14px;display:flex;align-items:center;justify-content:center;font-family:${fam.body};font-size:${LAB}px;font-weight:600;color:${R.actionLabel};white-space:nowrap">Action</div>`;
  return s;
}
// the art, placed on a page: a clipped box of `w` page px holding the board at w / 1600, showing the window `win` ({x, y, w, h} in units) when given
const board = (P, th, id, win) => `<div style="position:absolute;left:0;top:0;width:${MW}px;height:${MH}px;transform-origin:0 0;transform:scale(__K__) translate(${-(win ? win.x : 0)}px,${-(win ? win.y : 0)}px)">${appScreenArt(P, th, { id })}</div>`;

const ROLE_ROWS = [['Surface', 'surface', 'Page and content background'], ['Sunken', 'sunken', 'Header and navigation panel'], ['Raised', 'raised', 'Field, selected item, image area'],
  ['Text', 'text', 'Names, labels and the caret'], ['Border', 'border', 'Outlines and placeholder bars'], ['Action', 'action', 'The one primary button'], ['Focus', 'focus', 'The ring round the active field']];

PAGES['app-screen'] = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g, th, ctx), lab = sc(g, 'label'), body = sc(g, 'body'), R = th.roles.light;
  let html = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });
  const H = yEnd - y0, LEG = 232, GAP = 40;
  const Ws = a4 ? g.inner : g.inner - LEG - GAP, Hs = Math.round(Ws * MH / MW);
  const ys = a4 ? y0 : y0 + Math.max(0, Math.floor((H - Hs) / 2));
  const k = Ws / MW;
  html += nc(rect(P, { id: 'hs', x: M, y: ys, w: Ws, h: Hs, r: 12, st: 'overflow:hidden;', html: board(P, th, 'app-screen').replace('__K__', k.toFixed(5)) }));
  html += rect(P, { x: M, y: ys, w: Ws, h: Hs, bd: C.hair, r: 12 });
  // the role legend: swatch, name, hex, job. 16:9 stacks it to the right of the screen; A4 sets one line per role under it.
  const ROWH = a4 ? Math.floor((yEnd - (ys + Hs + 32)) / 7) : Math.floor(Hs / 7), ly = a4 ? ys + Hs + 32 : ys, lx = a4 ? M : M + Ws + GAP, lw = a4 ? g.inner : LEG;
  const bf = faceFor(th, 'body', 400), jlMax = Math.max(...ROLE_ROWS.map((r) => wrap(r[2], bf, lab.size, LEG - 24 - 12, 0).length));   // every row is set for the longest job, so the names sit at one height in each row
  ROLE_ROWS.forEach(([nm, key, job], i) => {
    const y = ly + i * ROWH, hex = String(R[key]).toUpperCase(), sw = a4 ? 28 : 24;
    html += hr(P, lx, y, lw);
    html += rect(P, { x: lx, y: y + (ROWH - sw) / 2, w: sw, h: sw, bg: R[key], bd: C.hair, r: 6 });
    if (a4) {
      const mid = (h) => y + (ROWH - h) / 2, nx = lx + sw + 16, hx = nx + 112, jx = hx + 96;
      html += t(P, { id: 'nm', x: nx, y: mid(body.line), size: body.size, line: body.line, wt: 600, c: C.ink, h: nm });
      html += t(P, { fixed: true, f: 'm', x: hx, y: mid(lab.line), size: lab.size, line: lab.line, wt: 400, c: C.ink, html: num(P, hex) });
      html += t(P, { id: 'job', x: jx, y: mid(lab.line), w: lx + lw - jx, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: job });
    } else {
      const tx0 = lx + sw + 12, tw = lw - sw - 12, bh = body.line + jlMax * lab.line, y1 = y + Math.floor((ROWH - bh) / 2);
      html += t(P, { id: 'nm-b', x: tx0, y: y1, size: body.size, line: body.line, wt: 600, c: C.ink, h: nm });
      html += t(P, { fixed: true, right: lx + lw, y: y1 + (body.line - lab.line) / 2, size: lab.size, line: lab.line, wt: 400, c: C.t1, html: num(P, hex) });
      html += t(P, { id: 'job-b', x: tx0, y: y1 + body.line, w: tw, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: job });
    }
  });
  html += hr(P, lx, ly + 7 * ROWH, lw);
  return frame(P, html, { ground: 'bone', lit: [] });
}, 'bone');

// ---- images (p18, rework of pages4.js imagesPage). Four crops of the p17 screen, 1:1, 4:5, 16:9 and 9:16, each with its alt text.
// The crop windows are chosen by hand (units on the 1600 x 900 screen) so that no label or the brand name is cut: a window either holds a part whole or misses it. The alt text is
// worked out from the parts a window holds whole; a part that a window only touches is a fault (checked below, at build time).
const SHORT = 1080;                                                     // every crop is exported with its short side at this many px
const CROPS = [
  { label: '1:1', rw: 1, rh: 1, shape: 'Square', win: { x: 0, y: 0, w: 900, h: 900 } },
  { label: '4:5', rw: 4, rh: 5, shape: 'Portrait', win: { x: 300, y: 96, w: 600, h: 750 } },
  { label: '16:9', rw: 16, rh: 9, shape: 'Wide', win: { x: 0, y: 0, w: 1600, h: 900 } },
  { label: '9:16', rw: 9, rh: 16, shape: 'Tall and narrow', win: { x: 0, y: 96, w: 342, h: 608 } },
];
const dims = (r) => (r >= 1 ? [Math.round(SHORT * r), SHORT] : [SHORT, Math.round(SHORT / r)]);
const hold = (win, p) => p.x >= win.x && p.y >= win.y && p.x + p.w <= win.x + win.w && p.y + p.h <= win.y + win.h;
const touch = (win, p) => p.x < win.x + win.w && p.x + p.w > win.x && p.y < win.y + win.h && p.y + p.h > win.y;
const joinList = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const altOf = (th, c) => {
  const parts = APP_PARTS(th), inside = parts.filter((p) => hold(c.win, p));
  const cut = parts.filter((p) => touch(c.win, p) && !hold(c.win, p) && p.id !== 'image');   // the image area is a shape, not text: a crop may take part of it
  if (cut.length) throw new Error(`images: crop ${c.label} cuts ${cut.map((p) => p.id).join(', ')}`);
  const words = inside.length === 1 ? `${inside[0].name} on its own` : joinList(inside.map((p) => p.name));
  return `${c.shape}: ${words}.`;
};

PAGES.images = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g, th, ctx), H = yEnd - y0, lab = sc(g, 'label'), body = a4 ? sc(g, 'label') : sc(g, 'body');   // A4 sets the alt text at the label size so the crops stay large
  const bf = faceFor(th, 'body', 400);
  let html = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });
  const Pn = panel(P, { x: M, y: y0, w: g.inner, h: H, title: 'Images', right: 'Crops and descriptions' });
  html += Pn.html;
  const IN = Pn.inner;
  const alts = CROPS.map((c) => `\u201c${altOf(th, c)}\u201d`);
  // one crop height for all four, each caption under its crop. 16:9: one row of four, the gaps even across the panel. A4: a 2 x 2 grid, 1:1 over 16:9 and 4:5 over 9:16, the crops of a column on one left edge.
  const LINE = body.line, GC = 24, GR = a4 ? 40 : 24, PAD = a4 ? 12 : 20, floorW = a4 ? 170 : 190;
  const rows = a4 ? [[2], [0, 1, 3]] : [[0, 1, 2, 3]], avail = IN.h - 2 * PAD;
  const cw = (i, h) => Math.round(h * CROPS[i].rw / CROPS[i].rh);
  // a row at crop height h: the crops side by side with even gaps, each caption under its crop at the crop's width (no less than floorW); null if the row is wider than the panel
  const rowPlan = (ids, h) => {
    const base = ids.map((i) => Math.max(cw(i, h), floorW)), slack = IN.w - base.reduce((s, x) => s + x, 0) - GC * (ids.length - 1);
    if (slack < 0) return null;
    const cells = ids.map((i, k) => ({ i, w: base[k], n: wrap(alts[i], bf, body.size, base[k], 0).length }));
    return { ids, h, cells, gap: ids.length > 1 ? GC + slack / (ids.length - 1) : 0, cap: Math.max(...cells.map((x) => 12 + 18 + 8 + x.n * LINE)) };
  };
  const fits = (rps) => rps.every(Boolean) && rps.reduce((s, r) => s + r.h + r.cap, 0) + (rps.length - 1) * GR <= avail;
  let plans = null;
  if (!a4) { for (let h = 520; h > 60 && !plans; h--) { const r = [rowPlan(rows[0], h)]; if (fits(r)) plans = r; } }
  else for (let h2 = 400; h2 > 100 && !plans; h2--) for (let h1 = 401; h1 >= h2 && !plans; h1--) { const r = [rowPlan(rows[0], h1), rowPlan(rows[1], h2)]; if (fits(r)) plans = r; }
  const totalH = plans.reduce((s, r) => s + r.h + r.cap, 0) + (plans.length - 1) * GR;
  let cy = IN.y + Math.floor((IN.h - totalH) / 2);
  plans.forEach((rp) => {
    let cx = IN.x;
    rp.cells.forEach(({ i, w: capW }) => {
    const cr = CROPS[i], ratio = cr.rw / cr.rh, fh = rp.h, fw = cw(i, rp.h), kk = fh / cr.win.h, BESIDE = false, CAPGAP = 0;
    const fx = Math.round(cx), fy = Math.round(cy);
    cx += capW + rp.gap;
    html += nc(rect(P, { id: 'fh', x: fx, y: fy, w: fw, h: fh, r: 6, st: 'overflow:hidden;', html: board(P, th, `im-${i}`, cr.win).replace('__K__', kk.toFixed(5)) }));
    html += rect(P, { x: fx, y: fy, w: fw, h: fh, bd: C.hair, r: 6 });   // the 1 px outline a content image gets (a sheet colour, so the rules sheet still owns every border)
    const [dw, dh] = dims(ratio), tx0 = BESIDE ? fx + fw + CAPGAP : fx, ty = BESIDE ? fy : fy + fh + 12;
    html += t(P, { fixed: true, f: 'm', x: tx0, y: ty, size: lab.size, line: 18, wt: 400, c: C.ink, html: `<span>${cr.label}</span><span style="color:${C.t2};margin-left:12px">${dw} x ${dh}</span>` });
    html += t(P, { id: 'alts', x: tx0, y: ty + 18 + 8, w: capW, size: body.size, line: LINE, wt: 400, c: C.t1, h: alts[i] });
    });
    cy += rp.h + rp.cap + GR;
  });
  return frame(P, html, { ground: 'bone', lit: [] });
}, 'bone');

// ---- iconography (p16). A hand-drawn line set of 24 glyphs on a 24 grid, one 1.5 stroke, round caps, in four groups; the four sizes with their computed stroke; five states coloured from th.roles.light
// (focus is a border, never a shadow). The set is neutral (no brand data), so a customer's book labels it "Example set". Every stroked shape carries fill="none".
const GROUPS = [
  ['Navigation', [
    ['Menu', '<path d="M4 7h16M4 12h16M4 17h16"/>'],
    ['Home', '<path d="M4 11l8-7 8 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-6h4v6"/>'],
    ['Search', '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'],
    ['Back', '<path d="M20 12H4"/><path d="M10 6l-6 6 6 6"/>'],
    ['Forward', '<path d="M4 12h16"/><path d="M14 6l6 6-6 6"/>'],
    ['Expand', '<path d="M6 9l6 6 6-6"/>'],
  ]],
  ['Actions', [
    ['Add', '<path d="M12 5v14M5 12h14"/>'],
    ['Edit', '<path d="M4 20l1.2-4.2L16.3 4.7a2.1 2.1 0 013 3L8.2 18.8z"/><path d="M14.5 6.5l3 3"/>'],
    ['Copy', '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7a2 2 0 002 2h3"/>'],
    ['Delete', '<path d="M4 7h16"/><path d="M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2"/><path d="M6 7l1 12a1 1 0 001 1h8a1 1 0 001-1l1-12"/><path d="M10 11v5M14 11v5"/>'],
    ['Download', '<path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/>'],
    ['Share', '<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1"/>'],
  ]],
  ['Account and alerts', [
    ['Account', '<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0116 0"/>'],
    ['Settings', '<path d="M4 7h9M17 7h3"/><circle cx="15" cy="7" r="2"/><path d="M4 17h3M11 17h9"/><circle cx="9" cy="17" r="2"/>'],
    ['Alerts', '<path d="M6 16v-5a6 6 0 0112 0v5l2 2H4z"/><path d="M10 21a2 2 0 004 0"/>'],
    ['Mail', '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 7.5l8.5 6 8.5-6"/>'],
    ['Lock', '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'],
    ['Sign out', '<path d="M10 4H6a2 2 0 00-2 2v12a2 2 0 002 2h4"/><path d="M16 8l4 4-4 4"/><path d="M20 12H9"/>'],
  ]],
  ['Status', [
    ['Success', '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>'],
    ['Info', '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6v.1"/>'],
    ['Warning', '<path d="M12 3.5L21.5 20h-19z"/><path d="M12 10v4.5M12 17.4v.1"/>'],
    ['Error', '<path d="M8.2 3h7.6L21 8.2v7.6L15.8 21H8.2L3 15.8V8.2z"/><path d="M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6"/>'],
    ['Time', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],
    ['Help', '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.6a2.4 2.4 0 114.5 1.2c-.7 1-2.1 1.3-2.1 2.8"/><path d="M12 16.9v.1"/>'],
  ]],
];
const SIZES = [16, 20, 24, 32];
const strokeOf = (size) => String(+(size * ICON.stroke / ICON.size).toFixed(2));   // the stroke in px at a size: size x 1.5 / 24
// one glyph at a size: the 24 grid scaled by size / 24, so the 1.5 stroke scales with it
const glyph = (P, inner, c, x, y, size) => rect(P, { id: 'size', x, y, w: size, h: size, st: 'line-height:0;', html: `<svg style="display:block" width="${size}" height="${size}" viewBox="0 0 ${ICON.size} ${ICON.size}" fill="none" stroke="${c}" stroke-width="${ICON.stroke}" stroke-linecap="round" stroke-linejoin="round">${inner.replace(/<(path|circle|rect)/g, '<$1 fill="none"')}</svg>` });

PAGES.iconography = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g, th, ctx), lab = sc(g, 'label'), body = sc(g, 'body'), R = th.roles.light, H = yEnd - y0;
  const bf6 = faceFor(th, 'body', 600), HEAD = 30, GAPV = a4 ? 32 : 24;
  const lbl = (x, y, w, h, o = {}) => t(P, { id: 'text', x, y, w, size: lab.size, line: lab.line, wt: 400, c: C.t1, h, ...o });
  const gl = (inner, c, x, y, size) => glyph(P, inner, c, x, y, size);
  let html = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });

  // geometry: 16:9 is two columns (the sheet left, sizes over states right); A4 stacks the sheet, the sizes and the states
  const sheetW = a4 ? g.inner : 700, colX = a4 ? M : M + sheetW + 48, colW = a4 ? g.inner : g.inner - sheetW - 48;
  const bandH = a4 ? 108 : Math.floor((H - HEAD) / 4), sheetH = HEAD + 4 * bandH;
  const statesBox = a4 ? 190 : 166, statesH = HEAD + statesBox;
  const sizesY = a4 ? y0 + sheetH + GAPV : y0, sizesH = a4 ? H - sheetH - 2 * GAPV - statesH : H - GAPV - statesH;
  const statesY = a4 ? sizesY + sizesH + GAPV : y0 + sizesH + GAPV;

  // the sheet: a head line, then four bands, each a group name on the left and six glyphs over their names
  html += t(P, { id: 'example-set-px', x: M, y: y0 + (HEAD - body.line) / 2 - 2, w: sheetW, size: lab.size, line: lab.line, wt: 400, c: C.t1,
    html: `${th.source ? `<span style="font-weight:600;color:${C.ink}">Example set</span> ` : ''}${num(P, ICON.size)} px grid, ${num(P, ICON.stroke)} px stroke, round caps` });
  const labW = a4 ? 124 : 128, cw = (sheetW - labW) / 6;
  GROUPS.forEach(([name, list], gi) => {
    const by = y0 + HEAD + gi * bandH, gy = by + Math.round((bandH - (32 + 10 + lab.line)) / 2);
    html += hr(P, M, by, sheetW);
    const nl = wrap(name, bf6, body.size, labW - 12, 0).length;
    html += t(P, { id: 'name', x: M, y: gy + 4, w: labW - 12, size: body.size, line: body.line, wt: 600, c: C.ink, h: name });
    html += lbl(M, gy + 4 + nl * body.line, labW, `${list.length} icons`);
    list.forEach(([nm, inner], k) => {
      const cx = M + labW + (k + 0.5) * cw;
      html += gl(inner, R.text, Math.round(cx - 16), gy, 32);
      html += t(P, { id: 'nm', x: cx - cw / 2, y: gy + 32 + 10, w: cw, size: lab.size, line: lab.line, wt: 400, c: C.ink, ta: 'center', h: nm });
    });
  });
  html += hr(P, M, y0 + sheetH, sheetW);

  // sizes: each glyph sits in a square of its own size (the grid at that size) with its computed stroke. 16:9 stacks them as rows; A4 sets them across, left on a baseline.
  html += t(P, { id: 'sizes', x: a4 ? M : colX, y: sizesY + (HEAD - body.line) / 2 - 2, w: colW, size: body.size, line: body.line, wt: 600, c: C.ink, h: 'Sizes' });
  const area = sizesH - HEAD, note = (y) => t(P, { id: 'stroke-is', x: a4 ? M : colX, y, w: colW, size: lab.size, line: lab.line, wt: 400, c: C.t1, html: `Stroke is ${num(P, 'size x 1.5 / 24')}` });
  const sq = (size, x, y) => rect(P, { x, y, w: size, h: size, bg: R.sunken }) + gl(GROUPS[0][1][2][1], R.text, x, y, size);
  const noteH = lab.line + 12;
  if (!a4) {
    const rowH = Math.min(72, Math.floor((area - noteH) / 4)), ry0 = sizesY + HEAD;
    SIZES.forEach((s, i) => {
      const y = ry0 + i * rowH, mid = y + rowH / 2;
      html += hr(P, colX, y, colW) + sq(s, colX + Math.round((48 - s) / 2), Math.round(mid - s / 2));
      html += t(P, { id: 'px', f: 'm', x: colX + 72, y: mid - lab.line / 2, size: lab.size, line: lab.line, wt: 400, c: C.ink, h: `${s} px` });
      html += t(P, { id: 'px-stroke', f: 'm', right: colX + colW, y: mid - lab.line / 2, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: `${strokeOf(s)} px stroke` });
    });
    html += hr(P, colX, ry0 + 4 * rowH, colW);
    html += note(ry0 + 4 * rowH + 12);
  } else {
    const colA = g.inner / 4, cH = 32 + 10 + lab.line + 4 + lab.line + 16 + noteH, cy0 = sizesY + HEAD + Math.max(0, Math.floor((area - cH) / 2)), base = cy0 + 32;
    SIZES.forEach((s, i) => {
      const x = M + i * colA;
      html += sq(s, x, base - s);
      html += t(P, { id: 'px-b', f: 'm', x, y: base + 10, size: lab.size, line: lab.line, wt: 400, c: C.ink, h: `${s} px` });
      html += t(P, { id: 'px-stroke-b', f: 'm', x, y: base + 10 + lab.line + 4, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: `${strokeOf(s)} px stroke` });
    });
    html += note(base + 10 + 2 * lab.line + 4 + 16);
  }

  // states: five tiles on a sunken strip. Default, hover, selected, focus (a border, no shadow) and disabled, every colour a light role
  const STATES = [
    { name: 'Default', role: 'Soft text', tile: { bg: R.surface, bd: R.border, bw: 1 }, c: R.textSoft },
    { name: 'Hover', role: 'Text', tile: { bg: R.raised, bd: R.border, bw: 1 }, c: R.text },
    { name: 'Selected', role: 'Action', tile: { bg: R.action, bd: R.action, bw: 1 }, c: R.actionLabel },
    { name: 'Focus', role: 'Focus', tile: { bg: R.surface, bd: R.focus, bw: 2 }, c: R.text },
    { name: 'Disabled', role: 'Border', tile: { bg: R.surface, bd: R.border, bw: 1 }, c: R.border },
  ];
  html += t(P, { id: 'states', x: a4 ? M : colX, y: statesY + (HEAD - body.line) / 2 - 2, w: colW, size: body.size, line: body.line, wt: 600, c: C.ink, h: 'States' });
  const by = statesY + HEAD, pad = a4 ? 32 : 16, tile = a4 ? 72 : 64, cell = (colW - 2 * pad) / 5, cH2 = tile + 10 + 2 * lab.line, ty = by + Math.round((statesBox - cH2) / 2);
  html += rect(P, { x: a4 ? M : colX, y: by, w: colW, h: statesBox, bg: R.sunken, bd: C.hair, r: 12 });
  STATES.forEach((s, i) => {
    const cx = (a4 ? M : colX) + pad + (i + 0.5) * cell;
    html += rect(P, { x: Math.round(cx - tile / 2), y: ty, w: tile, h: tile, r: 12, ...s.tile }) + gl(GROUPS[2][1][2][1], s.c, Math.round(cx - 16), ty + (tile - 32) / 2, 32);
    html += t(P, { id: 'name-b', x: cx - cell / 2, y: ty + tile + 10, w: cell, size: lab.size, line: lab.line, wt: 500, c: C.ink, ta: 'center', h: s.name });
    html += t(P, { id: 'role', x: cx - cell / 2, y: ty + tile + 10 + lab.line, w: cell, size: lab.size, line: lab.line, wt: 400, c: C.t1, ta: 'center', h: s.role });
  });
  return frame(P, html, { ground: 'bone', lit: [] });
}, 'bone');
