// Toolbook Pro batch B1: contents, about, mark, grounds, ink-ladder. Generic for any SaaS brand: the sample is UI L4B, a customer's book draws its own data and invents nothing.
// Each page is a PAGES[id] = fn; pages.js spreads PAGES over the placeholders, so this file is the only one B1 owns.
import { tx, t, rect, esc, sc, markSvg, frame, page, demo, mix, contrast, verdictWord, CONTENT_TOP, C, DEVICE, panel } from './tokens.js';
import { clip } from './pages2.js';
import { plan } from '../../08_v2_book/lib/pagelist.js';
import { faceFor, measure } from '../../08_v2_book/lib/brand/fit.js';
import { logoHtml } from '../../08_v2_book/lib/brand/logo.js';

export const PAGES = {};
// fit.js measures Geist with an average advance about 15% wide; a title is cut only when it would not fit at the true width
const TRUE = 0.87;
const centred = (h) => `height:${h}px;line-height:${h}px;`;
const geo = (g) => { const k = g.a4 ? 'a4' : 'wide'; return { a4: g.a4, M: g.margin, top: DEVICE.top[k], y0: CONTENT_TOP(g), yEnd: DEVICE.liveBottom[k] }; };

// ---- contents (p02): the book's own page list as a navigator: a panel with the sections as group heads and every page a row with its number, the current page selected.
// Everything comes from plan() for the edition being rendered, so the list, the numbers and the sections follow the theme's page list. Sections are packed into columns by row count.
PAGES.contents = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g), lab = sc(g, 'label'), body = sc(g, 'body'), val = sc(g, 'value'), HEAD = DEVICE.panel.headH, pd = DEVICE.panel.pad;
  const pl = plan(ctx.edition || (ctx.free ? 'free' : 'pro'), th), digits = String(pl.total).length, pad2 = (n) => String(n).padStart(digits, '0');
  // groups of consecutive pages that share a section (a page in no section forms a group with no head)
  const groups = [];
  pl.pages.forEach((p) => { const last = groups[groups.length - 1]; if (last && last.n === p.secN) last.rows.push(p); else groups.push({ n: p.secN, name: p.secName, rows: [p] }); });
  const cols = Math.min(a4 ? 2 : 3, groups.length), cost = (gp) => gp.rows.length + (gp.name ? 1 : 0);
  // the contiguous split into `cols` columns that keeps the tallest column shortest
  let best = null;
  const split = (from, left, acc) => {
    if (left === 1) { const cuts = [...acc, groups.length], parts = cuts.map((c, i) => groups.slice(i ? cuts[i - 1] : 0, c)); const h = Math.max(...parts.map((p) => p.reduce((s, gp) => s + cost(gp), 0))); if (!best || h < best.h) best = { h, parts }; return; }
    for (let c = from + 1; c <= groups.length - (left - 1); c++) split(c, left - 1, [...acc, c]);
  };
  split(0, cols, []);
  const GAP_HEAD = 0.5, units = (part) => part.reduce((s, gp, i) => s + cost(gp) + (i && gp.name ? GAP_HEAD : 0), 0), maxU = Math.max(...best.parts.map(units));
  const availH = yEnd - y0 - HEAD - pd, pitch = Math.min(Math.floor(availH / maxU), a4 ? 44 : 48), panelH = HEAD + Math.ceil(maxU * pitch) + pd;
  const pn = panel(P, { x: M, y: y0, w: g.inner, h: panelH, title: 'Contents', right: `${pl.total} pages in ${pl.sections.length} sections` });
  const colGap = 32, colW = Math.floor((pn.inner.w - (cols - 1) * colGap) / cols), numW = 36, titleW = colW - numW - 8;
  // the row size: body when every title fits its column, otherwise the label size (a title is never cut unless it still does not fit)
  const face = faceFor(th, 'body', 400), fits = pl.pages.every((p) => measure(p.title, face, body.size, 0) * TRUE <= titleW), rs = fits ? body : lab;
  let rows = '';
  best.parts.forEach((part, ci) => {
    const cx = pn.inner.x + ci * (colW + colGap);
    let u = 0;
    part.forEach((gp, gi) => {
      if (gi && gp.name) u += GAP_HEAD;
      if (gp.name) {
        const hy = pn.inner.y + u * pitch;
        rows += t(P, { id: 'text', x: cx, y: hy, w: colW, size: lab.size, line: lab.line, wt: 600, c: C.ink, h: gp.name, st: centred(pitch) }) + rect(P, { x: cx, y: hy + pitch - 1, w: colW, h: 1, bg: C.hair, cls: 'hl' });
        u += 1;
      }
      gp.rows.forEach((p) => {
        const ry = pn.inner.y + u * pitch, here = p.id === ctx.id;
        rows += (here ? rect(P, { x: cx - 8, y: ry + 2, w: colW + 16, h: pitch - 4, bg: C.accent, r: 6 }) : '')
          + t(P, { id: 'text-b', x: cx, y: ry, size: rs.size, line: rs.line, wt: here ? 600 : 400, c: here ? C.accentInk : C.ink, h: clip(th, p.title, rs.size, titleW / TRUE), st: centred(pitch) })
          + t(P, { fixed: true, f: 'm', right: cx + colW, y: ry, size: val.size, line: val.line, wt: 400, c: here ? C.accentInk : C.t2, h: pad2(p.folio), st: centred(pitch) });
        u += 1;
      });
    });
  });
  return frame(P, tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title }) + pn.html + rows, { ground: 'bone' });
}, 'bone');

// ---- about (p03): who the brand is for and how it speaks. Left, the brand's own words (what it does, who it is for, the lines it uses) set as three blocks spread over the page's height;
// right (A4: under), a Voice panel with each voice rule and an example drawn as the message a person would read in the product. Every word is `th.brand` (a customer's own data).
PAGES.about = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g), lab = sc(g, 'label'), body = sc(g, 'body'), HEAD = DEVICE.panel.headH, pd = DEVICE.panel.pad, B = th.brand;
  const fam = th.fonts.body, ts = (r, wt, c) => `font-size:${r.size}px;line-height:${r.line}px;font-weight:${wt};color:${c};`;
  // a ruled row: the label in a fixed column, the words beside it; each row takes its content plus an equal share of the slack, so the three fill the height
  const blk = (label, inner, grow = 1) => `<div style="flex:${grow} 1 auto;border-top:1px solid ${C.hair};padding:16px 0;display:flex;gap:24px"><div style="width:${a4 ? 104 : 132}px;flex:none;${ts(lab, 600, C.t2)}">${esc(label)}</div><div style="flex:1;min-width:0">${inner}</div></div>`;
  const para = (s) => `<div style="${ts(body, 400, C.ink)}text-wrap:pretty">${esc(s)}</div>`;
  const supports = (B.supports || []).filter((s) => s.t);
  const left = [
    B.description ? blk('What we do', para(B.description)) : '',
    B.audience ? blk('Who it is for', para(B.audience)) : '',
    supports.length ? blk('Lines we use', supports.map((s, i) => `<div style="padding:${i ? 12 : 0}px 0 ${i < supports.length - 1 ? 12 : 0}px;${i < supports.length - 1 ? `border-bottom:1px solid ${C.hair};` : ''}"><div style="${ts(body, 600, C.ink)}">${esc(s.t)}</div>${s.use ? `<div style="${ts(lab, 400, C.t2)}">${esc(s.use)}</div>` : ''}</div>`).join('')) : '',
  ].filter(Boolean).join('');
  const leftH = a4 ? 330 : yEnd - y0, leftW = a4 ? g.inner : 540;
  const lx = rect(P, { id: 'box', x: M, y: y0, w: leftW, h: leftH, html: `<div style="width:${leftW}px;height:${leftH}px;display:flex;flex-direction:column;font-family:${fam}">${left}</div>` });

  const voice = (B.voice || []).filter((v) => v.t);
  const py = a4 ? y0 + leftH + 32 : y0, pw = a4 ? g.inner : g.inner - leftW - 56, px = a4 ? M : M + leftW + 56;
  const pn = panel(P, { x: px, y: py, w: pw, h: yEnd - py, title: 'Voice', right: `${voice.length} rules` });
  const pitch = Math.floor(pn.inner.h / Math.max(voice.length, 1)), TH = Math.min(a4 ? 56 : 64, pitch - body.line - 8 - 32), cell = body.line + 8 + TH;
  let rows = '';
  voice.forEach((v, i) => {
    const cy = pn.inner.y + i * pitch, y1 = cy + Math.round((pitch - cell) / 2);
    rows += t(P, { id: 'text-c', x: pn.inner.x, y: y1, w: pn.inner.w, size: body.size, line: body.line, wt: 600, c: C.ink, h: v.t })
      + rect(P, { x: pn.inner.x, y: y1 + body.line + 8, w: pn.inner.w, h: TH, bg: C.bone, bd: C.hair, r: 8 })
      + (v.ex ? t(P, { id: 'text-d', x: pn.inner.x + 16, y: y1 + body.line + 8, w: pn.inner.w - 32, size: lab.size, line: lab.line, wt: 400, c: C.ink, h: v.ex, st: centred(TH) }) : '')
      + (i < voice.length - 1 ? rect(P, { x: pn.inner.x, y: cy + pitch - 1, w: pn.inner.w, h: 1, bg: C.hair, cls: 'hl' }) : '');
  });
  return frame(P, tx(P, 'title', { id: 'title-b', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title }) + lx + (voice.length ? pn.html + rows : ''), { ground: 'bone' });
}, 'bone');

// ---- mark (p04): Night ground. The logo itself and nothing else: the primary mark on the light ground, the symbol on its own, the lockup (mark and name) on the brand ground.
// Clear space and misuse have their own pages (clear-space, misuse), so this page carries neither. A customer's mark is whatever they supplied (th.hooks.mark, or the monogram); the sample's is UI L4B's.
PAGES.mark = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g), lab = sc(g, 'label'), RAISED = C.nightSurf, L = th.roles.light, ink = (bg, c) => (contrast(c, bg) >= 3 ? c : L.text);
  const mono = th.logo && th.logo.type == null, gap = 24, capH = 2 * lab.line + 12, bandH = yEnd - y0;
  // 16:9: the primary tile on the left, symbol and lockup stacked on the right. A4: the primary tile on top, symbol and lockup side by side below.
  const wide = !a4, pw = wide ? Math.round((g.inner - gap) * 0.58) : g.inner, rw = wide ? g.inner - gap - pw : (g.inner - gap) / 2;
  const ph = wide ? bandH - capH : Math.round((bandH - 2 * capH - gap) * 0.55), sh = wide ? Math.floor((bandH - 2 * capH - gap) / 2) : bandH - ph - 2 * capH - gap;
  const slots = [
    { name: 'Primary', why: mono ? 'The monogram, set from the name, on the light ground.' : 'The mark on the light ground. Use it first.', x: M, y: y0, w: pw, h: ph, bg: L.surface, bd: L.border, fg: ink(L.surface, L.action), kind: 'symbol', lh: Math.min(ph * 0.42, wide ? 200 : 180) },
    { name: 'Symbol', why: 'The mark alone, where there is no room for the name.', x: wide ? M + pw + gap : M, y: wide ? y0 : y0 + ph + capH + gap, w: rw, h: sh, bg: RAISED, bd: C.nightHair, fg: C.darkText, kind: 'symbol', lh: Math.min(sh * 0.42, 96) },
    { name: 'Lockup', why: 'The mark beside the name.', x: wide ? M + pw + gap : M + rw + gap, y: wide ? y0 + sh + capH + gap : y0 + ph + capH + gap, w: rw, h: sh, bg: L.action, bd: L.action, fg: L.actionLabel, kind: 'lockup', lh: Math.min(sh * 0.3, 56), maxW: rw - 48 },
  ];
  let body = '';
  slots.forEach((s, i) => {
    body += rect(P, { x: s.x, y: s.y, w: s.w, h: s.h, bg: s.bg, bd: s.bd, r: 12 })
      + rect(P, { id: 'box-b', x: s.x, y: s.y, w: s.w, h: s.h, st: 'display:flex;align-items:center;justify-content:center;', html: `<div data-nocheck style="display:flex;align-items:center;justify-content:center">${logoHtml(P, s.kind, { h: Math.round(s.lh), fg: s.fg, ac: s.fg, id: `mk${i}`, maxW: s.maxW })}</div>` })
      + t(P, { id: 'text-e', x: s.x, y: s.y + s.h + 12, w: s.w, size: lab.size, line: lab.line, wt: 600, c: C.darkText, h: s.name })
      + t(P, { id: 'why', x: s.x, y: s.y + s.h + 12 + lab.line, w: s.w, size: lab.size, line: lab.line, wt: 400, c: C.darkMuted, h: s.why });
  });
  return frame(P, tx(P, 'title', { id: 'title-c', x: M, y: top, w: g.inner, c: C.darkText, h: ctx.title }) + body, { ground: 'night' });
}, 'night');

// ---- grounds (p06): the three grounds a page can sit on (versionGrounds: light, dark, brand), each drawn as a small screen in use (the mark, the brand's line, a panel with its own words, a button),
// with its measured values beside it (ground, text, contrast). A customer's grounds come from their palette (C), every word from th.brand.
const ratioTxt = (r) => (r >= 10 ? r.toFixed(1) : r.toFixed(2));
PAGES.grounds = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g), own = !!th.source, lab = sc(g, 'label'), val = sc(g, 'value'), body = sc(g, 'body'), B = th.brand;
  const vg = own ? { light: { bg: C.bone, fg: C.ink }, dark: { bg: C.night, fg: C.darkText }, brand: { bg: C.accent, fg: C.accentInk } } : th.versionGrounds;
  const names = new Map((own ? th.pal.all : th.rules.colours).map((c) => [c.hex.toUpperCase(), c.name]));
  const nm = (hex, plain) => names.get(String(hex).toUpperCase()) || plain;
  const R = th.roles;
  const items = [
    { key: 'Light', ...vg.light, panel: R.light.raised, line: R.light.border, btn: R.light.action, btnInk: R.light.actionLabel, mark: contrast(C.accent, vg.light.bg) >= 3 ? C.accent : vg.light.fg },
    { key: 'Dark', ...vg.dark, panel: R.dark.raised, line: R.dark.border, btn: R.dark.action, btnInk: R.dark.actionLabel, mark: vg.dark.fg },
    { key: 'Brand', ...vg.brand, panel: null, line: vg.brand.fg, btn: vg.brand.fg, btnInk: vg.brand.bg, mark: vg.brand.fg },
  ];
  // geometry: 16:9 is three cards across (weights 5, 4, 3) with the values under each; A4 is three rows, card left and values beside it
  const gap = a4 ? 24 : 24;
  const cardH = a4 ? Math.floor((yEnd - y0 - 2 * gap) / 3) : 410, cardW = a4 ? 470 : null;
  const wts = [5, 4, 3], inner = g.inner - 2 * gap, unit = inner / 12;
  let s = '';
  items.forEach((it, i) => {
    const x = a4 ? M : M + wts.slice(0, i).reduce((a, b) => a + b, 0) * unit + i * gap, y = a4 ? y0 + i * (cardH + gap) : y0, w = a4 ? cardW : wts[i] * unit;
    const pd = 24, mh = 32, mw = own ? mh : (mh * 324) / 200, btnH = 36, btnW = 120, panH = a4 ? 84 : 96;
    const lineW = w - 2 * pd, bY = cardH - pd - btnH, pY = bY - 16 - panH;
    s += rect(P, { x, y, w, h: cardH, bg: it.bg, bd: it.line, r: 12 });
    const fl = (r, wt) => `font-size:${r.size}px;line-height:${r.line}px;font-weight:${wt};color:${it.fg};`;
    s += rect(P, { id: 'mark', x: x + pd, y: y + pd, w: lineW, h: pY - pd - 16, html: `<div style="width:${lineW}px;display:flex;flex-direction:column;gap:12px;font-family:${th.fonts.body}">${a4 ? '<div style="display:flex;align-items:center;gap:12px">' : ''}<div data-nocheck style="height:${mh}px">${th.hooks.mark(mh, it.mark, it.mark, `g${i}`)}</div><div style="${fl(body, 600)}">${esc(B.name)}</div>${a4 ? '</div>' : ''}<div style="${fl(body, 400)}text-wrap:balance;max-width:360px">${esc(B.line)}</div></div>` });
    s += rect(P, { x: x + pd, y: y + pY, w: lineW, h: panH, bg: it.panel || '', bd: it.panel ? it.line : it.line, r: 8 });
    if (B.description) s += t(P, { id: 'description', x: x + pd + 16, y: y + pY + 12, w: lineW - 32, size: lab.size, line: lab.line, wt: 400, c: it.fg, h: B.description });
    s += rect(P, { x: x + pd, y: y + bY, w: btnW, h: btnH, bg: it.btn, r: 999 }) + t(P, { id: 'continue', x: x + pd, y: y + bY, w: btnW, ta: 'center', size: lab.size, line: lab.line, wt: 600, c: it.btnInk, h: 'Continue', st: centred(btnH) });
    // the measured values
    const rows = [[`${it.key} ground`, null, null], [nm(it.bg, 'Ground'), it.bg.toUpperCase()], [nm(it.fg, 'Text'), it.fg.toUpperCase()], ['Contrast', `${ratioTxt(contrast(it.fg, it.bg))} ${verdictWord(contrast(it.fg, it.bg))}`]];
    const vx = a4 ? x + cardW + 32 : x, vw = a4 ? g.right - vx : w, rowH = 26, vy = a4 ? y + Math.round((cardH - rows.length * rowH) / 2) : y + cardH + 16;
    rows.forEach(([a, b], k) => {
      const ry = vy + k * rowH;
      s += t(P, { id: 'text', x: vx, y: ry, w: vw, size: lab.size, line: lab.line, wt: k ? 400 : 600, c: k ? C.t2 : C.ink, h: a, st: centred(rowH) });
      if (b) s += t(P, { id: 'text-b', f: 'm', right: vx + vw, y: ry, size: val.size, line: val.line, wt: 400, c: C.ink, h: b, st: centred(rowH) });
      if (k && k < rows.length - 1) s += rect(P, { x: vx, y: ry + rowH - 1, w: vw, h: 1, bg: C.hair, cls: 'hl' });
    });
  });
  return frame(P, tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title }) + s, { ground: 'bone' });
}, 'bone');

// ---- ink-ladder (p07): the four text steps (ink, then three softer) set on the three light grounds, one ruled matrix, each cell the brand's own name in that step on that ground with its measured ratio;
// a pair under 4.5 shows its ratio struck through and the word No. The dark ladder runs under it on the dark ground. Values are C (a customer's palette refills it); the steps are never typed.
PAGES['ink-ladder'] = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g), own = !!th.source, lab = sc(g, 'label'), val = sc(g, 'value'), body = sc(g, 'body'), B = th.brand;
  const steps = [[own ? th.pal.ink.name : 'Ink', C.ink], ['Text 1', C.t1], ['Text 2', C.t2], ['Text 3', C.t3]];
  const grounds = [[own ? th.pal.ground.name : 'Bone', C.bone], [own ? 'Panel' : 'White', C.white], [own ? 'Inset' : 'Stone', C.stone]];
  const darkSec = own ? mix(C.darkText, C.night, 0.3) : C.darkSec;
  const dark = [['Dark text', C.darkText], ['Dark secondary', darkSec], ['Dark muted', C.darkMuted]];
  const labW = a4 ? 150 : 200, headH = 32, bandH = a4 ? 130 : 150, gap = a4 ? 24 : 16, cw = Math.floor((g.inner - labW) / 3);
  const rowH = Math.floor((yEnd - y0 - headH - gap - bandH) / 4), hx = (i) => M + labW + i * cw;
  const cell = (x, y, w, h, bg, fg, name, r, ink) => {
    const fails = r < 4.5, word = fails ? 'No' : verdictWord(r), rt = `${ratioTxt(r)}`;
    return rect(P, { x, y, w, h, bg, bd: bg === C.night ? C.nightHair : C.hair })
      + t(P, { id: 'all.name', x: x + 16, y: y + 14, w: w - 32, size: body.size, line: body.line, wt: 400, c: fg, h: B.name })
      + t(P, { id: 'text-c', f: 'm', x: x + 16, y: y + h - 14 - val.line, size: val.size, line: val.line, wt: 400, c: ink, html: fails ? `<s>${esc(rt)}</s> ${word}` : `${esc(rt)} ${word}` });
  };
  let s = '';
  grounds.forEach(([n, hex], i) => { s += t(P, { id: 'text-d', x: hx(i), y: y0, w: cw, size: lab.size, line: lab.line, wt: 600, c: C.ink, h: n, st: centred(headH) }) + t(P, { fixed: true, f: 'm', right: hx(i) + cw - 16, y: y0, size: val.size, line: val.line, wt: 400, c: C.t2, h: hex.toUpperCase(), st: centred(headH) }); });
  steps.forEach(([n, hex], k) => {
    const ry = y0 + headH + k * rowH;
    s += t(P, { id: 'text-e', x: M, y: ry + 14, size: body.size, line: body.line, wt: 600, c: C.ink, h: n }) + t(P, { fixed: true, f: 'm', x: M, y: ry + 14 + body.line, size: val.size, line: val.line, wt: 400, c: C.t2, h: hex.toUpperCase() });
    grounds.forEach(([gn, gh], i) => { s += cell(hx(i), ry, cw, rowH, gh, hex, B.name, contrast(hex, gh), C.ink); });
  });
  const by = yEnd - bandH, dw = Math.floor(g.inner / 3);
  s += rect(P, { x: M, y: by, w: g.inner, h: bandH, bg: C.night, r: 12 });
  dark.forEach(([n, hex], i) => {
    const x = M + i * dw, r = contrast(hex, C.night);
    s += t(P, { id: 'all.name', x: x + 20, y: by + 18, w: dw - 40, size: body.size, line: body.line, wt: 400, c: hex, h: B.name })
      + t(P, { id: 'text-f', x: x + 20, y: by + bandH - 18 - lab.line * 2, w: dw - 40, size: lab.size, line: lab.line, wt: 600, c: C.darkText, h: n })
      + t(P, { fixed: true, f: 'm', x: x + 20, y: by + bandH - 18 - lab.line, size: val.size, line: val.line, wt: 400, c: C.darkMuted, h: `${hex.toUpperCase()}  ${ratioTxt(r)} ${verdictWord(r)}` });
  });
  return frame(P, tx(P, 'title', { id: 'title-b', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title }) + s, { ground: 'bone' });
}, 'bone');
