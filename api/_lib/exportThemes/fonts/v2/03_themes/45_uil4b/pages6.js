// Toolbook Pro batch, Logo section: clear-space (p05), mark-grounds (p06), misuse (p07), icons (p08, rework of pages3.js iconsPage).
// Each page is a PAGES[id] = fn; pages.js spreads PAGES over the placeholders, so this file is the only one the Logo batch owns (see the one-line change in pages.js for icons).
// The sample is UI L4B; a customer's book draws only their own mark (th.hooks.mark, or their monogram) and their palette, and invents nothing.
import { tx, t, num, rect, esc, sc, frame, page, demo, contrast, verdictWord, CONTENT_TOP, C, DEVICE, oklch } from './tokens.js';
import { fromOklch } from '../../08_v2_book/lib/tones.js';
import { layout } from '../../08_v2_book/lib/brand/logo.js';
import { clip } from './pages2.js';

export const PAGES = {};
const centred = (h) => `height:${h}px;line-height:${h}px;`;
const geo = (g) => { const k = g.a4 ? 'a4' : 'wide'; return { a4: g.a4, M: g.margin, top: DEVICE.top[k], y0: CONTENT_TOP(g), yEnd: DEVICE.liveBottom[k] }; };
const nc = (h) => `<div data-nocheck style="position:absolute;left:0;top:0;width:0;height:0">${h}</div>`;   // a drawn mark is not page text: its letters are not a type size
const ratioTxt = (r) => (r >= 10 ? r.toFixed(1) : r.toFixed(2));
const SAMPLE_AR = DEVICE.markBox.w / DEVICE.markBox.h;
// x for the sample: the notch at the top right of UI L4B's mark is empty from x 225 to the right edge of the second path (323.61) in MARK_PATHS, in a mark 200 high.
const NOTCH = 323.61 - 225, MARK_H = 200;
const NOTCH_TXT = NOTCH.toFixed(2);
const ink2 = (bg) => (contrast(C.ink, bg) >= contrast(C.bone, bg) ? { name: 'ink', hex: C.ink } : { name: 'bone', hex: C.bone });

// The brand's own mark at height h: { html, w, h }. The sample's is UI L4B's; a customer's is their symbol, their whole lockup, or their monogram.
const mk = (P, th, h, fg, id) => {
  if (!th.source) return { html: th.hooks.mark(h, fg, fg, id), w: Math.round(h * SAMPLE_AR * 100) / 100, h };
  return layout(P, th.logo && th.logo.type === 'lockup' ? 'lockup' : 'symbol', { h, fg, ac: fg, id });
};
// the mark placed with its top left at (x, y)
const markAt = (P, th, x, y, h, fg, id) => { const m = mk(P, th, h, fg, id); return { m, html: nc(rect(P, { id: 'mark', x, y, w: m.w, h: m.h, st: 'display:flex;align-items:center;line-height:0;', html: m.html })) }; };
// the colour the mark is normally drawn in on a ground: the brand's accent when it holds 3 to 1, else the better of the ink and the ground
const markOn = (bg) => (contrast(C.accent, bg) >= 3 ? C.accent : ink2(bg).hex);
// a customer with no symbol of their own gets the monogram, and the page says so
const isMono = (th) => !!th.source && !(th.logo && (th.logo.type === 'symbol' || th.logo.type === 'lockup'));

// ---- clear-space (p05): the mark inside its clear space with x drawn true, then the smallest sizes at true size.
// The sample's x is the notch width (98.61 of 200 units); a customer's x is a quarter of the mark's height.
PAGES['clear-space'] = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g), own = !!th.source, lab = sc(g, 'label'), body = sc(g, 'body'), val = sc(g, 'value'), H = yEnd - y0, gap = 24;
  const xr = own ? 0.25 : NOTCH / MARK_H, ar = own ? mk(P, th, 100, '#000000', 'pr').w / 100 : SAMPLE_AR;
  // the smallest sizes block (rows of the mark at true size)
  const sizes = [[48, 'Page headers'], [32, 'Toolbars and cards'], [24, 'Menus and lists'], [16, 'Browser tabs']];
  const pitch = a4 ? 52 : 64, sizesH = lab.line + 6 + body.line + 14 + sizes.length * pitch, mcw = Math.min(200, Math.max(...sizes.map(([s]) => mk(P, th, s, '#000000', 'pr').w)));
  const sizesBlock = (x, y, w) => {
    let s = t(P, { id: 'smallest-size', x, y, w, size: lab.size, line: lab.line, wt: 600, c: C.ink, h: 'Smallest size' })
      + t(P, { id: 'set-mark-smaller', x, y: y + lab.line + 6, w, size: body.size, line: body.line, wt: 400, c: C.ink, h: 'Do not set the mark smaller than 16 px high.' });
    const y1 = y + lab.line + 6 + body.line + 14;
    sizes.forEach(([sz, use], i) => {
      const ry = y1 + i * pitch, m = markAt(P, th, x, ry + Math.round((pitch - sz) / 2), sz, markOn(C.bone), `cs${sz}`);
      s += rect(P, { x, y: ry, w, h: 1, bg: C.hair, cls: 'hl' }) + m.html
        + t(P, { id: 'px', f: 'm', x: x + mcw + 20, y: ry, size: val.size, line: val.line, wt: 400, c: C.ink, h: `${sz} px`, st: centred(pitch) })
        + t(P, { id: 'text', x: x + mcw + 20 + 64, y: ry, w: w - mcw - 84, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: use, st: centred(pitch) });
    });
    return s + rect(P, { x, y: y1 + sizes.length * pitch, w, h: 1, bg: C.hair, cls: 'hl' });
  };
  // the words
  const rule = own ? 'Keep a space of x clear on every side of the mark, with no text, edges or other marks inside the dashed line. x is a quarter of the mark’s height.'
    : 'Keep a space of x clear on every side of the mark, with no text, edges or other marks inside the dashed line. x is the width of the notch at the mark’s top right.';
  const textBlock = (x, y, w) => t(P, { id: 'clear-space', x, y, w, size: lab.size, line: lab.line, wt: 600, c: C.ink, h: 'Clear space' })
    + t(P, { id: 'text-b', x, y: y + lab.line + 6, w, size: body.size, line: body.line, wt: 400, c: C.ink, html: esc(rule) + (own ? '' : ` In this mark, ${num(P, `x = ${NOTCH_TXT}`)} of ${num(P, `${MARK_H}`)} units high.`) });

  // geometry: 16:9 the diagram tile left (60%) and the words and sizes right; A4 the tile on top, words and sizes in two columns below
  const dw = a4 ? g.inner : Math.round(g.inner * 0.6), tileH = a4 ? H - gap - sizesH : H;
  const T = { x: M, y: y0, w: dw, h: tileH };
  let s = rect(P, { x: T.x, y: T.y, w: T.w, h: T.h, bg: C.white, bd: C.hair, r: 12 });
  // the diagram
  const padV = 48, padH = 48, ruler = own ? 72 : 0;
  const mh = Math.floor(Math.min(own ? 300 : 260, (T.h - 2 * padV) / (1 + 2 * xr), (T.w - 2 * padH - ruler) / (ar + 2 * xr)));
  const x = mh * xr, col = markOn(C.white), m0 = mk(P, th, mh, col, 'csd'), mw = m0.w, zw = mw + 2 * x, zh = mh + 2 * x;
  const zx = T.x + (T.w - zw - ruler) / 2, zy = T.y + (T.h - zh) / 2, mx = zx + x, my = zy + x;
  s += rect(P, { x: zx, y: zy, w: zw, h: zh, bg: C.bone, st: `border:1px dashed ${C.edge};box-sizing:border-box;` });
  s += rect(P, { x: mx, y: my, w: mw, h: mh, bg: C.white, bd: C.hair });
  s += markAt(P, th, mx, my, mh, col, 'csd').html;
  const sq = (qx, qy, ring) => rect(P, { x: qx, y: qy, w: x, h: x, bg: ring ? '' : C.stone, bd: ring ? C.accent : C.edge, bw: ring ? 2 : 1, st: 'box-sizing:border-box;' })
    + t(P, { fixed: true, x: qx, y: qy, w: x, ta: 'center', size: lab.size, line: lab.line, wt: 600, c: ring ? C.accentText : C.ink, h: 'x', st: centred(x) });
  s += sq(zx, my + (mh - x) / 2) + sq(mx + mw, my + (mh - x) / 2) + sq(mx + (mw - x) / 2, zy) + sq(mx + (mw - x) / 2, my + mh);
  if (!own) s += sq(mx + (225 / MARK_H) * mh, my, true);   // the notch itself, one x wide
  else {   // a ruler beside the mark: its height is four x
    const rx = zx + zw + 28;
    s += rect(P, { x: rx, y: my, w: 1, h: mh, bg: C.edge }) + [0, 1, 2, 3, 4].map((i) => rect(P, { x: rx - 4, y: Math.round(my + i * x), w: 9, h: 1, bg: C.edge })).join('');
    for (let i = 0; i < 4; i++) s += t(P, { fixed: true, x: rx + 14, y: my + i * x, size: lab.size, line: lab.line, wt: 600, c: C.t1, h: 'x', st: centred(x) });
  }
  if (a4) {
    const cw = Math.floor((g.inner - gap) / 2), by = T.y + T.h + gap;
    s += textBlock(M, by, cw) + sizesBlock(M + cw + gap, by, cw);
  } else {
    const rx = M + dw + gap, rw = g.inner - dw - gap;
    s += textBlock(rx, y0, rw) + sizesBlock(rx, yEnd - sizesH, rw);
  }
  return frame(P, tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title }) + s, { ground: 'bone' });
}, 'bone');

// ---- mark-grounds (p06): the mark on every palette colour where it holds 3 to 1, in one colour (the better of the ink and the ground), each with its measured ratio.
// The page ground gets the big tile with the mark in its normal colour. A colour where neither holds is named at the foot, with its ratio, and never drawn.
PAGES['mark-grounds'] = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g), own = !!th.source, lab = sc(g, 'label'), body = sc(g, 'body'), val = sc(g, 'value'), H = yEnd - y0, gap = 24;
  const all = own ? th.pal.all.map((c) => ({ name: c.name, hex: c.hex })) : th.rules.colours.filter((c) => c.of == null).map((c) => ({ name: c.name, hex: c.hex }));
  const same = (a, b) => a.toUpperCase() === b.toUpperCase();
  const groundC = all.find((c) => same(c.hex, C.bone)) || { name: own ? th.pal.ground.name : 'Bone', hex: C.bone };
  const inkName = (all.find((c) => same(c.hex, C.ink)) || { name: 'Ink' }).name, nameOf = (k) => (k.name === 'ink' ? inkName : groundC.name);
  const accName = (all.find((c) => same(c.hex, C.accent)) || { name: 'Accent' }).name;
  const rest = all.filter((c) => !same(c.hex, groundC.hex)).map((c) => { const k = ink2(c.hex); return { ...c, fg: k.hex, fgName: nameOf(k), r: contrast(k.hex, c.hex) }; });
  const ok = rest.filter((c) => c.r >= 3), bad = rest.filter((c) => c.r < 3);
  const dark = (hex) => contrast(hex, C.night) < contrast(hex, C.bone);

  const tile = (x, y, w, h, o, big) => {
    const pd = 24, txtH = body.line + lab.line, mh = big ? Math.round(Math.min((h - txtH - 2 * pd) * 0.5, ((w - 2 * pd) * 0.6) / (own ? 1 : SAMPLE_AR), 170)) : Math.max(28, Math.min(Math.round(h * 0.5), 72));
    let s = rect(P, { x, y, w, h, bg: o.hex, bd: dark(o.hex) && !same(o.hex, C.night) ? o.hex : (same(o.hex, C.night) ? C.nightHair : C.hair), r: 12 });
    const m = mk(P, th, mh, o.mark, `mg${Math.round(x)}${Math.round(y)}`);
    const tc = ink2(o.hex).hex;
    const mx = big ? x + Math.round((w - m.w) / 2) : x + pd, my = big ? y + Math.round((h - txtH - pd - mh) / 2) : y + Math.round((h - mh) / 2);
    s += nc(rect(P, { id: 'mark', x: mx, y: my, w: m.w, h: m.h, st: 'display:flex;align-items:center;line-height:0;', html: m.html }));
    const tx0 = big ? x + pd : x + pd + Math.min(m.w, 130) + 24, ty = big ? y + h - pd - txtH : y + Math.round((h - txtH) / 2), rw = x + w - pd;
    s += t(P, { id: 'text-c', x: tx0, y: ty, w: Math.max(80, (rw - tx0) * 0.6), size: body.size, line: body.line, wt: 600, c: tc, h: o.name })
      + t(P, { fixed: true, x: tx0, y: ty + body.line, w: Math.max(80, (rw - tx0) * 0.6), size: lab.size, line: lab.line, wt: 400, c: tc, h: `${o.fgName} ${isMono(th) ? 'monogram' : 'mark'}` })
      + t(P, { fixed: true, f: 'm', right: rw, y: ty, size: val.size, line: body.line, wt: 400, c: tc, h: `${ratioTxt(o.r)} ${verdictWord(o.r)}`, st: centred(body.line) })
      + t(P, { fixed: true, f: 'm', right: rw, y: ty + body.line, size: val.size, line: lab.line, wt: 400, c: tc, h: o.hex.toUpperCase(), st: centred(lab.line) });
    return s;
  };
  const prim = markOn(groundC.hex), primName = same(prim, C.accent) ? accName : inkName;
  const big = { name: groundC.name, hex: groundC.hex, mark: prim, fgName: primName, r: contrast(prim, groundC.hex) };
  const failH = bad.length ? lab.line + 12 : 0;
  let s = '';
  if (a4) {
    const bigH = Math.round((H - failH) * 0.3);
    s += tile(M, y0, g.inner, bigH, big, true);
    const cw = Math.floor((g.inner - gap) / 2), rows = Math.ceil(ok.length / 2), by = y0 + bigH + gap, bh = Math.floor((yEnd - failH - by - (rows - 1) * 16) / rows);
    ok.forEach((c, i) => {
      const last = i === ok.length - 1 && ok.length % 2 === 1, r = Math.floor(i / 2), col = i % 2;
      s += tile(last ? M : M + col * (cw + gap), by + r * (bh + 16), last ? g.inner : cw, bh, { ...c, mark: c.fg }, false);
    });
  } else {
    const bw = Math.round(g.inner * 0.4), sx = M + bw + gap, sw = g.inner - bw - gap, bh = Math.floor((H - failH - (ok.length - 1) * 16) / Math.max(ok.length, 1));
    s += tile(M, y0, bw, H - failH, big, true);
    ok.forEach((c, i) => { s += tile(sx, y0 + i * (bh + 16), sw, bh, { ...c, mark: c.fg }, false); });
  }
  if (bad.length) s += t(P, { id: 'mark-under-join', x: M, y: yEnd - lab.line, w: g.inner, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: `Not for the mark, under 3 to 1: ${bad.map((c) => `${c.name} ${ratioTxt(c.r)}`).join(', ')}.` });
  return frame(P, tx(P, 'title', { id: 'title-b', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title }) + s, { ground: 'bone' });
}, 'bone');

// ---- misuse (p07): six "do not" tiles made by distorting the brand's own mark, each struck in the error red. Tile grounds and widths vary; the distorted marks sit in demo()
// (check_rules skips them, because they are drawn wrong on purpose). A wide lockup shrinks to fit its tile and is never cropped.
const outline = (html, sw) => html.replace(/\bfill="(#[0-9A-Fa-f]{3,8}|currentColor)"/g, `fill="none" stroke="$1" stroke-width="${sw}" vector-effect="non-scaling-stroke"`);
PAGES.misuse = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g), own = !!th.source, lab = sc(g, 'label'), H = yEnd - y0, gap = 24, cap = lab.line * 2 + 10, ar = own ? mk(P, th, 100, '#000000', 'pr').w / 100 : SAMPLE_AR;
  const hue = (oklch(C.accent).h + 150) % 360, odd = fromOklch(0.62, 0.17, hue);
  const rad = (d) => (d * Math.PI) / 180, ROT = -20;
  const items = [
    { k: 'stretch', say: 'stretch or squash the mark', why: 'Scale it with its height and width together.', bg: C.white, sx: 1.6, sy: 0.7 },
    { k: 'recolour', say: 'recolour the mark', why: 'Use only the colours shown for each ground.', bg: C.bone, odd: true },
    { k: 'rotate', say: 'rotate or tilt the mark', why: 'Keep it upright, level with the text.', bg: C.accent, rot: ROT },
    { k: 'outline', say: 'outline the mark', why: 'Draw it solid, in one colour.', bg: C.stone, outline: true },
    { k: 'crowd', say: 'crowd the mark', why: 'Keep its clear space free of text and edges.', bg: C.white, crowd: true },
    { k: 'effects', say: 'add shadows or effects', why: 'No shadows, copies or glows. Keep it flat.', bg: C.night, fx: true },
  ];
  const wts = a4 ? [[7, 5], [5, 7], [6, 6]] : [[5, 4, 3], [3, 4, 5]], rows = wts.length, tileH = Math.floor((H - rows * cap - (rows - 1) * gap) / rows);
  let s = '', n = 0;
  wts.forEach((row, ri) => {
    const sum = row.reduce((a, b) => a + b, 0), unit = (g.inner - (row.length - 1) * gap) / sum;
    let cx = M;
    row.forEach((wt) => {
      const it = items[n++], w = wt * unit, y = y0 + ri * (tileH + cap + gap), mcx = cx + w / 2, mcy = y + tileH / 2;
      const dk = contrast(C.bone, it.bg) > contrast(C.ink, it.bg), base = it.odd ? odd : it.bg === C.accent ? C.accentInk : markOn(it.bg);
      s += rect(P, { x: cx, y, w, h: tileH, bg: it.bg, bd: it.bg === C.night ? C.nightHair : C.hair, r: 12 });
      // the drawn size: the transformed mark must fit the tile with 32 px each side
      const availW = w - 64, availH = tileH - 64, c = Math.cos(rad(-ROT)), sn = Math.sin(rad(-ROT));
      let mh = Math.min(own ? 96 : 84, availH);
      const fitW = it.sx ? availW / (ar * it.sx) : it.rot ? availW / (ar * c + sn) : it.crowd ? availW / (ar + 0.9) : it.fx ? (availW - 12) / ar : availW / ar;
      mh = Math.floor(Math.min(mh, fitW, it.sy ? availH / it.sy : it.rot ? availH / (ar * sn + c) : availH));
      const probe = mk(P, th, mh, base, `ms${n}`), mw = probe.w;
      let html = probe.html;
      if (it.outline) html = outline(html, 2);
      const ox = it.crowd ? -(mw * 0.5 + 6) / 2 : 0;
      let tf = '';
      if (it.sx) tf = `transform:scale(${it.sx},${it.sy});`; else if (it.rot) tf = `transform:rotate(${ROT}deg);`;
      let inner = nc(rect(P, { id: 'box', x: mcx - mw / 2 + ox, y: mcy - mh / 2, w: mw, h: mh, st: `display:flex;align-items:center;line-height:0;${tf}${it.fx ? 'filter:drop-shadow(5px 6px 3px rgba(0,0,0,.45));' : ''}`, html }));
      if (it.fx) inner += nc(rect(P, { id: 'box-b', x: mcx - mw / 2 + 9, y: mcy - mh / 2 + 9, w: mw, h: mh, st: 'display:flex;align-items:center;line-height:0;opacity:.45;', html: mk(P, th, mh, C.edge, `msx${n}`).html }));
      if (it.crowd) {   // text bars pressed against the mark: the neighbours that break the clear space
        const bx = mcx - mw / 2 + ox + mw + 5, bc = dk ? C.darkMuted : C.t2;
        inner += rect(P, { x: bx, y: mcy - mh / 2 + 2, w: mw * 0.5, h: 8, bg: bc, r: 4 }) + rect(P, { x: bx, y: mcy - mh / 2 + 18, w: mw * 0.38, h: 8, bg: bc, r: 4 }) + rect(P, { x: mcx - mw / 2 + ox, y: mcy + mh / 2 + 5, w: mw * 0.8, h: 8, bg: bc, r: 4 });
      }
      s += demo('misuse', inner);
      // the strike: one diagonal across the distorted mark, in the book's danger role (the customer's own error colour)
      const ex = Math.min(w / 2 - 12, (it.sx ? mw * it.sx : mw) / 2 + 28), ey = Math.min(tileH / 2 - 10, (it.sy ? mh * it.sy : mh) / 2 + 22);
      s += rect(P, { id: 'box-c', x: cx, y, w, h: tileH, html: `<svg width="${w}" height="${tileH}" style="position:absolute;left:0;top:0"><line x1="${w / 2 - ex}" y1="${tileH / 2 + ey}" x2="${w / 2 + ex}" y2="${tileH / 2 - ey}" fill="none" stroke="${th.roles.light.danger}" stroke-width="3" stroke-linecap="round"/></svg>` });
      s += t(P, { id: 'do-not', x: cx, y: y + tileH + 8, w, size: lab.size, line: lab.line, wt: 600, c: C.ink, html: `<span style="color:${th.roles.light.danger}">Do not</span> ${esc(it.say)}` })
        + t(P, { id: 'why', x: cx, y: y + tileH + 8 + lab.line, w, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: it.why });
      cx += w + gap;
    });
  });
  return frame(P, tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title }) + s, { ground: 'bone' });
}, 'bone');

// ---- icons (p08): the mark as an app icon and a favicon. Moved here from pages3.js (the Icon Library window is gone). The mark sits in a rounded square in the action colour at
// 512 (shown at a stated scale), 180, 32 and 16 px, true size from 180 down, a 4x copy of the 16 so the favicon can be judged, and a browser tab drawn with the 16 in it.
// A mark that already has its own container (a rounded square) is drawn as itself, not set in a tile.
PAGES.icons = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g), own = !!th.source, lab = sc(g, 'label'), body = sc(g, 'body'), val = sc(g, 'value'), H = yEnd - y0, B = th.brand;
  const framed = own && /<rect[^>]*\srx="/.test(th.hooks.mark(48, '#000000', '#000000', 'probe')), mono = isMono(th);
  const tile = (x, y, sz, id) => {
    if (framed) return nc(rect(P, { id: 'mark', x, y, w: sz, h: sz, html: `<div class="a lg" style="left:0;top:0;width:${sz}px;height:${sz}px">${th.hooks.mark(sz, C.accent, C.accent, id)}</div>` }));
    const mh = Math.max(6, Math.round(sz * 0.36));
    return rect(P, { x, y, w: sz, h: sz, bg: C.accent, r: Math.round(sz * 0.2237) })
      + nc(rect(P, { id: 'mark-b', x, y, w: sz, h: sz, html: `<div class="a lg" style="left:0;top:0;width:${sz}px;height:${sz}px;display:flex;align-items:center;justify-content:center">${th.hooks.mark(mh, C.accentInk, C.accentInk, id)}</div>` }));
  };
  const labelAt = (x, y, w, px, note) => t(P, { id: 'text', f: 'm', x, y, w, size: val.size, line: lab.line, wt: 400, c: C.ink, h: px }) + (note ? t(P, { id: 'note', x, y: y + lab.line, w, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: note }) : '');
  const LBL = 14, labH = lab.line * 2 + LBL;
  // the big tile: left; true-size tiles on its baseline: right
  const S = a4 ? 360 : Math.min(H - labH, 480), by = y0 + S, rx = M + S + (a4 ? 36 : 48), rw = g.inner - S - (a4 ? 36 : 48);
  let s = tile(M, y0, S, 'ic512') + labelAt(M, by + LBL, S, S < 512 ? `512 px, shown at ${Math.round((S / 512) * 100)}%` : '512 px', mono ? 'App store, using the monogram' : 'App store');
  const GX = 44, x32 = a4 ? rx : rx + 180 + GX, x16 = x32 + 32 + GX, x4 = x16 + 16 + GX;
  s += tile(rx, a4 ? y0 : by - 180, 180, 'ic180') + labelAt(rx, (a4 ? y0 + 180 : by) + LBL, 180, '180 px', 'Home screen');
  s += tile(x32, by - 32, 32, 'ic32') + labelAt(x32, by + LBL, 80, '32 px', 'Browser tab')
    + tile(x16, by - 16, 16, 'ic16') + labelAt(x16, by + LBL, 60, '16 px', '')
    + tile(x4, by - 64, 64, 'ic16x') + labelAt(x4, by + LBL, 150, '16 px at 4x', 'Favicon, enlarged');
  // the browser window, at true size
  const wx = a4 ? M : rx, wy = a4 ? by + labH + 28 : y0, ww = a4 ? g.inner : rw, wh = a4 ? yEnd - wy - lab.line - 12 : 236;
  s += rect(P, { x: wx, y: wy, w: ww, h: wh, bg: C.white, bd: C.hair, r: 12 })
    + rect(P, { x: wx + 1, y: wy + 1, w: ww - 2, h: 48, bg: C.stone, st: 'border-radius:11px 11px 0 0;' })
    + rect(P, { x: wx + 16, y: wy + 9, w: Math.min(260, ww - 48), h: 40, bg: C.white, st: 'border-radius:10px 10px 0 0;' })
    + tile(wx + 30, wy + 21, 16, 'ictab')
    + t(P, { id: 'text-b', x: wx + 56, y: wy + 9, w: Math.min(260, ww - 48) - 56, size: lab.size, line: lab.line, wt: 500, c: C.ink, h: clip(th, B.name, lab.size, Math.min(260, ww - 48) - 64), st: centred(40) })
    + rect(P, { x: wx + 16, y: wy + 57, w: ww - 32, h: 28, bg: C.bone, r: 999 })
    + rect(P, { x: wx, y: wy + 93, w: ww, h: 1, bg: C.hair, cls: 'hl' });
  // the page in the window: the brand's own mark, name and line
  const mh = a4 ? 56 : 40, px = wx + 32, py = wy + 94 + (a4 ? 40 : 24), pw = Math.min(ww - 64, 420);
  s += markAt(P, th, px, py, mh, markOn(C.white), 'icpg').html
    + t(P, { id: 'all.name', x: px, y: py + mh + 16, w: pw, size: body.size, line: body.line, wt: 600, c: C.ink, h: B.name })
    + t(P, { id: 'text-c', x: px, y: py + mh + 16 + body.line, w: pw, size: body.size, line: body.line, wt: 400, c: C.t1, h: B.line });
  s += t(P, { id: 'px-icon-browser', x: wx, y: wy + wh + 12, w: ww, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: 'The 16 px icon in a browser tab, at true size.' });
  return frame(P, tx(P, 'title', { id: 'title-b', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title }) + s, { ground: 'bone' });
}, 'bone');
