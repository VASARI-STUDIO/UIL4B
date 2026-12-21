// Toolbook Pro batch 5 (Applications): social (p24) and email (p25) are built here (Batch 5a); slides and co-brand follow in later batches. Owned by one builder at a time; pages.js spreads PAGES over the placeholders.
// Both pages draw only what a brand supplies: the mark (th.hooks.mark), th.brand.name and th.brand.line, the brand's own grounds (C, refilled from th.pal) and its th.brand contact fields.
// Nothing else is written: no subject line, person, date or message. The sample shows UI L4B's real contact (site and support address, no phone) because that is what th.brand holds.
import { t, num, rect, esc, sc, tx, frame, page, track, CONTENT_TOP, C, DEVICE } from './tokens.js';
import { faceFor, measure, wrap, fitName } from '../../08_v2_book/lib/brand/fit.js';
import { layout } from '../../08_v2_book/lib/brand/logo.js';

export const PAGES = {};
const nc = (h) => `<div data-nocheck style="position:absolute;left:0;top:0;width:0;height:0">${h}</div>`;   // drawn art is not a type size of the page
// y0 follows the title: a wide display face can wrap it to two lines (a face with no readable file is only estimated, so it is padded by 15%)
const geo = (g, th, ctx) => {
  const k = g.a4 ? 'a4' : 'wide', top = DEVICE.top[k], ts = sc(g, 'title');
  const face = faceFor(th, 'display', th.type.displayWeight), n = wrap(ctx.title, face, ts.size, g.inner / (face.approx ? 1.15 : 1), track(ts.size)).length;
  return { a4: g.a4, M: g.margin, top, y0: Math.max(CONTENT_TOP(g), top + n * ts.line + (g.a4 ? 16 : 24)), yEnd: DEVICE.liveBottom[k] };
};

// ---- text that must fit: lines are measured in the brand's own face, then set one per row with no wrapping
const padOf = (f) => (f.approx ? 1.15 : 1);
const clampLines = (face, text, size, w, max, ls = 0) => {   // at most `max` lines; a longer text ends in an ellipsis on the last one
  const k = padOf(face);
  let ln = wrap(text, face, size, w / k, ls);
  if (ln.length > max) {
    ln = ln.slice(0, max);
    let l = ln[max - 1].replace(/[.,;:!?]+$/, '');
    while (l.includes(' ') && measure(l + '…', face, size, ls) * k > w) l = l.slice(0, l.lastIndexOf(' '));
    ln[max - 1] = l + '…';
  }
  return ln;
};
const fitLines = (face, text, sizes, w, max, tr = () => 0) => {   // the largest size that holds the text in `max` lines; clamped only if the smallest still does not
  const r = fitName(text, face, w / padOf(face), sizes, { track: tr, maxLines: max });
  return r.fits ? { size: r.size, lines: r.lines } : { size: r.size, lines: clampLines(face, text, r.size, w, max, tr(r.size)) };
};
const rows = (lines, lh) => lines.map((l) => `<div style="white-space:nowrap;height:${lh}px">${esc(l)}</div>`).join('');
const block = (x, y, lines, size, lh, fam, wt, c, ls = 0, st = '') => `<div style="position:absolute;left:${x}px;top:${y}px;font-family:${fam};font-size:${size}px;line-height:${lh}px;font-weight:${wt};color:${c};letter-spacing:${ls}em;${st}">${rows(lines, lh)}</div>`;
const bg = (w, h, c) => `<div style="position:absolute;left:0;top:0;width:${w}px;height:${h}px;background:${c}"></div>`;
const bar = (x, y, w, h, c) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${c};border-radius:${h / 2}px"></div>`;

// the brand's own grounds, read after usePalette has refilled C for a customer
const grounds = (th) => ({
  brand: { bg: C.accent, fg: C.accentInk, mk: C.accentInk },
  dark: { bg: C.night, fg: C.darkText, mk: C.darkText },
  light: { bg: C.bone, fg: C.ink, mk: th.source ? C.ink : C.accent },
});
const contactOf = (th) => [th.brand.site, th.brand.email, th.brand.phone].map((v) => String(v || '').trim()).filter(Boolean);   // only the fields the brand has

// a drawn art piece: { w, h, html } in its own units, placed at width w on the page with a 1 px inset edge
function artBox(P, x, y, w, art, rad = '8px') {
  const k = w / art.w, h = art.h * k;
  return {
    h, html: nc(rect(P, { id: 'box',
      x, y, w, h, st: `overflow:hidden;border-radius:${rad};`,
      html: `<div style="position:absolute;left:0;top:0;width:${art.w}px;height:${art.h}px;transform-origin:0 0;transform:scale(${k.toFixed(5)})">${art.html}</div><div style="position:absolute;left:0;top:0;right:0;bottom:0;border-radius:${rad};box-shadow:inset 0 0 0 1px ${C.hair}"></div>`,
    })),
  };
}
const markAt = (th, G, x, y, h, id) => `<div style="position:absolute;left:${x}px;top:${y}px;line-height:0">${th.hooks.mark(h, G.mk, G.mk, id)}</div>`;

// ---- the three social images, on a 1200 x 630, 1080 x 1080 and 400 x 400 canvas
function socialArt(th, kind, id) {
  const G = grounds(th), d = th.fonts.display, b = th.fonts.body, dw = th.type.displayWeight, tr = th.type.track, name = th.brand.name, line = th.brand.line;
  const fd = faceFor(th, 'display', dw), fb = faceFor(th, 'body', 600);
  if (kind === 'link') {   // brand ground: mark and name across the top, the primary line at the foot
    const W = 1200, H = 630, pd = 72, MH = 96, g = G.brand, nm = fitLines(fb, name, [44, 40, 36, 32], W - 2 * pd - MH * 1.62 - 28, 2);
    const ln = fitLines(fd, line, [112, 100, 88, 76, 68, 60, 52, 44], 940, 3, tr), lh = Math.round(ln.size * 1.08);
    return { w: W, h: H, bg: g.bg, html: bg(W, H, g.bg)
      + `<div style="position:absolute;left:${pd}px;top:${pd}px;height:${MH}px;display:flex;align-items:center;gap:28px;line-height:0">${th.hooks.mark(MH, g.mk, g.mk, id)}<div style="font-family:${b};font-size:${nm.size}px;line-height:${Math.round(nm.size * 1.25)}px;font-weight:600;color:${g.fg}">${rows(nm.lines, Math.round(nm.size * 1.25))}</div></div>`
      + block(pd, H - pd - ln.lines.length * lh, ln.lines, ln.size, lh, d, dw, g.fg, tr(ln.size)) };
  }
  if (kind === 'post') {   // dark ground: mark at the top, the line in the middle of the lower half, the name at the foot
    const W = 1080, pd = 96, g = G.dark, nm = fitLines(fb, name, [48, 44, 40, 36], W - 2 * pd, 2), nlh = Math.round(nm.size * 1.25);
    const nameY = W - pd - nm.lines.length * nlh;
    const ln = fitLines(fd, line, [150, 136, 120, 104, 92, 80, 72, 64], W - 2 * pd, 3, tr), lh = Math.round(ln.size * 1.08);
    return { w: W, h: W, bg: g.bg, html: bg(W, W, g.bg) + markAt(th, g, pd, pd, 128, id)
      + block(pd, nameY - 72 - ln.lines.length * lh, ln.lines, ln.size, lh, d, dw, g.fg, tr(ln.size))
      + block(pd, nameY, nm.lines, nm.size, nlh, b, 600, g.fg) };
  }
  const W = 400, g = G.light;   // profile: the mark alone, centred, on the light ground
  return { w: W, h: W, bg: g.bg, html: bg(W, W, g.bg) + `<div style="position:absolute;left:0;top:0;width:${W}px;height:${W}px;display:flex;align-items:center;justify-content:center;line-height:0">${th.hooks.mark(120, g.mk, g.mk, id)}</div>` };
}

// a label for an image: its name, then its size set as a literal value
const nameVal = (P, lab, x, y, w, nm, val, stacked) => (stacked
  ? t(P, { id: 'text', x, y, w, size: lab.size, line: lab.line, wt: 500, c: C.ink, h: nm }) + t(P, { id: 'text-b', x, y: y + lab.line, w, size: lab.size, line: lab.line, wt: 400, c: C.t1, html: num(P, val) })
  : t(P, { fixed: true, x, y, w, size: lab.size, line: lab.line, wt: 500, c: C.ink, html: `${esc(nm)}<span style="display:inline-block;width:12px"></span><span style="color:${C.t1}">${num(P, val)}</span>` }));

// ---- social (p24): the link preview inside a plain feed card, with the post and the profile image beside it (16:9) or under it (A4), each at its true ratio.
PAGES.social = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g, th, ctx), lab = sc(g, 'label'), bod = sc(g, 'body'), site = String(th.brand.site || '').trim();
  const fb = faceFor(th, 'body', 600), H = yEnd - y0, LABH = 12 + lab.line, PAD = 20, AV = 44, GAP = 16, BARS = 24;
  const link = socialArt(th, 'link', 'soc-link'), post = socialArt(th, 'post', 'soc-post'), prof = socialArt(th, 'profile', 'soc-prof'), ratio = link.h / link.w;
  let s = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });

  // the card: size the link image so the card (and its label) fills the height on 16:9, or leaves a row for the squares on A4
  const cwMax = a4 ? g.inner - 2 * PAD : 600, cardTarget = a4 ? H - LABH - 28 - 280 : H - LABH;
  let cw = cwMax, nameLines, capH;
  for (let i = 0; i < 4; i++) {
    nameLines = clampLines(fb, th.brand.name, bod.size, cw - 24, 2);
    capH = 12 + (site ? lab.line + 2 : 0) + nameLines.length * bod.line + 12;
    cw = Math.min(cwMax, Math.floor((cardTarget - (PAD + AV + GAP + BARS + GAP + capH + PAD)) / ratio));
  }
  const ch = Math.round(cw * ratio), cardW = cw + 2 * PAD, cardH = PAD + AV + GAP + BARS + GAP + ch + capH + PAD, ix = M + PAD;
  s += rect(P, { x: M, y: y0, w: cardW, h: cardH, bg: C.white, bd: C.hair, r: 12 });
  s += artBox(P, ix, y0 + PAD, AV, prof, '50%').html
    + t(P, { id: 'name', x: ix + AV + 12, y: y0 + PAD + (AV - bod.line) / 2, w: cw - AV - 12, size: bod.size, line: bod.line, wt: 600, c: C.ink, html: rows(clampLines(fb, th.brand.name, bod.size, cw - AV - 12, 1), bod.line), st: 'white-space:nowrap;' });
  const by = y0 + PAD + AV + GAP;   // two grey bars stand for a message nobody has written
  s += rect(P, { x: ix, y: by, w: cw, h: 8, bg: C.stone, r: 4 }) + rect(P, { x: ix, y: by + 16, w: Math.round(cw * 0.62), h: 8, bg: C.stone, r: 4 });
  const ly = by + BARS + GAP;   // the link card: the preview image, then the site and the name
  s += rect(P, { x: ix, y: ly, w: cw, h: ch + capH, bg: C.bone, bd: C.hair, r: 10 });
  s += artBox(P, ix + 1, ly + 1, cw - 2, link, '9px 9px 0 0').html;
  let cy = ly + 1 + Math.round((cw - 2) * ratio) + 12;
  if (site) { s += t(P, { id: 'text-c', f: 'm', x: ix + 12, y: cy, w: cw - 24, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: site, st: 'white-space:nowrap;' }); cy += lab.line + 2; }
  s += t(P, { id: 'text-d', x: ix + 12, y: cy, w: cw - 24, size: bod.size, line: bod.line, wt: 600, c: C.ink, html: rows(nameLines, bod.line), st: 'white-space:nowrap;' });
  s += nameVal(P, lab, M, y0 + cardH + 12, cardW, 'Link preview', '1200 x 630', false);

  if (!a4) {   // right column: the post, large; the profile image under it; each labelled beside it
    const rx = M + cardW + 48, rw = M + g.inner - rx, S = Math.min(rw - 24 - 140, Math.round(H * 0.66)), Q = H - S - 32, lx = (w) => rx + w + 24;
    s += artBox(P, rx, y0, S, post).html + nameVal(P, lab, lx(S), y0, rw - S - 24, 'Post', '1080 x 1080', true)
      + artBox(P, rx, y0 + H - Q, Q, prof).html + nameVal(P, lab, lx(Q), y0 + H - Q, rw - Q - 24, 'Profile image', '400 x 400', true);
  } else {     // a row under the card: the post, then the profile image, each with its label beside it
    const ry = y0 + cardH + LABH + 28, Hb = yEnd - ry, LW = 96, S = Math.min(Hb, Math.floor((g.inner - 2 * (16 + LW) - 28) * 0.66)), Q = Math.round(S * 0.5);
    s += artBox(P, M, ry, S, post).html + nameVal(P, lab, M + S + 16, ry, LW, 'Post', '1080 x 1080', true);
    const qx = M + S + 16 + LW + 28;
    s += artBox(P, qx, ry, Q, prof).html + nameVal(P, lab, qx + Q + 16, ry, LW, 'Profile image', '400 x 400', true);
  }
  return frame(P, s, { ground: 'bone' });
});

// ---- the two documents, on a 595 x 842 canvas (A4 in points)
function docArt(th, kind, id) {
  const W = 595, H = 842, G = grounds(th), d = th.fonts.display, b = th.fonts.body, dw = th.type.displayWeight, tr = th.type.track, mono = th.fonts.mono, name = th.brand.name;
  const fd = faceFor(th, 'display', dw), fb = faceFor(th, 'body', 600), contact = contactOf(th), pd = 56;
  if (kind === 'cover') {
    const g = G.brand, MH = 64, nm = fitLines(fb, name, [26, 24, 22, 20], W - 2 * pd - MH * 1.62 - 20, 2), nlh = Math.round(nm.size * 1.25);
    const ln = fitLines(fd, th.brand.line, [30, 28, 26, 24, 22, 20], W - 2 * pd - 60, 3, tr), lh = Math.round(ln.size * 1.15);
    const dt = fitLines(fd, 'Document title', [60, 54, 48, 44, 40, 36, 32], W - 2 * pd, 1, tr), cH = contact.length * 24, cTop = H - pd - cH, lTop = cTop - 28 - ln.lines.length * lh;
    return { w: W, h: H, bg: g.bg, html: bg(W, H, g.bg)
      + `<div style="position:absolute;left:${pd}px;top:${pd}px;height:${MH}px;display:flex;align-items:center;gap:20px;line-height:0">${th.hooks.mark(MH, g.mk, g.mk, id)}<div style="font-family:${b};font-size:${nm.size}px;line-height:${nlh}px;font-weight:600;color:${g.fg}">${rows(nm.lines, nlh)}</div></div>`
      + block(pd, 300, dt.lines, dt.size, 64, d, dw, g.fg, tr(dt.size))
      + block(pd, lTop, ln.lines, ln.size, lh, d, dw, g.fg, tr(ln.size))
      + `<div style="position:absolute;left:${pd}px;top:${cTop - 14}px;width:${W - 2 * pd}px;height:2px;background:${g.fg};opacity:.45"></div>`
      + block(pd, cTop, contact, 15, 24, mono, 400, g.fg) };
  }
  const MH = 40, nm = fitLines(fb, name, [20, 18, 16], W - 96 - MH * 1.62 - 14 - 120, 2), nlh = Math.round(nm.size * 1.25), PW = W - 2 * 48;   // the header page: mark and name left, a title right, a rule, grey text
  let h = bg(W, H, C.white)
    + `<div style="position:absolute;left:48px;top:44px;height:${MH}px;display:flex;align-items:center;gap:14px;line-height:0">${th.hooks.mark(MH, G.light.mk, G.light.mk, id)}<div style="font-family:${b};font-size:${nm.size}px;line-height:${nlh}px;font-weight:600;color:${C.ink}">${rows(nm.lines, nlh)}</div></div>`
    + block(W - 48 - 200, 44 + (MH - 20) / 2, ['Document title'], 15, 20, b, 400, C.t1, 0, 'width:200px;text-align:right;')
    + `<div style="position:absolute;left:48px;top:104px;width:${PW}px;height:2px;background:${C.hair}"></div>`
    + bar(48, 150, 280, 22, C.sand);
  const wd = [1, 0.94, 0.98, 0.55, 1, 0.9, 0.96, 0.4];
  for (let i = 0, y = 204; y < 700; i++, y += 26) h += bar(48, y, Math.round(PW * wd[i % wd.length]), 10, C.stone);
  h += `<div style="position:absolute;left:48px;top:770px;width:${PW}px;height:2px;background:${C.hair}"></div>`;
  // the footer: the contact fields side by side with a middle dot between them (no-break spaces, so the gaps hold), on a second line when one row is too wide
  const fm = faceFor(th, 'mono', 400), SEP = '  ·  ', fw = (s) => measure(s, fm, 14) * padOf(fm), fl = [];
  contact.forEach((v) => { const cur = fl[fl.length - 1]; if (cur && fw(cur + SEP + v) <= PW) fl[fl.length - 1] = cur + SEP + v; else fl.push(v); });
  h += block(48, 786, fl, 14, 20, mono, 400, C.t1);
  return { w: W, h: H, bg: C.white, html: h };
}

// the email: a brand band with the mark and name, a subject row, grey lines for the message, then the signature block. All coordinates are inside the window.
function emailWindow(P, th, x, y, w, h, two, lab, bod) {
  const G = grounds(th), iw = w - 2, ih = h - 2, PX = 24, BAND = 64, fb = faceFor(th, 'body', 600), fl = faceFor(th, 'body', 400), contact = contactOf(th);
  const nm = clampLines(fb, th.brand.name, bod.size, iw - 2 * PX - 28 * 1.62 - 12, 1);
  let s = rect(P, { x: 0, y: 0, w: iw, h: BAND, bg: G.brand.bg })
    + `<div style="position:absolute;left:${PX}px;top:0;height:${BAND}px;display:flex;align-items:center;gap:12px;line-height:0"><span data-nocheck style="display:block;line-height:0">${th.hooks.mark(28, G.brand.mk, G.brand.mk, 'em-band')}</span><span style="font-family:${th.fonts.body};font-size:${bod.size}px;line-height:${bod.line}px;font-weight:600;color:${G.brand.fg};white-space:nowrap">${esc(nm[0])}</span></div>`;
  const sy = BAND + 20;
  s += t(P, { id: 'subject', x: PX, y: sy, size: lab.size, line: lab.line, wt: 500, c: C.t1, h: 'Subject' }) + rect(P, { x: PX + 72, y: sy + 5, w: Math.min(iw - PX - 72 - PX, 260), h: 8, bg: C.sand, r: 4 })
    + rect(P, { x: PX, y: sy + lab.line + 12, w: iw - 2 * PX, h: 1, bg: C.hair, cls: 'hl' });
  const bodyTop = sy + lab.line + 12 + 1 + 20;
  // the signature: the mark, the name, the line (at most 3 lines), then the contact fields
  const colW = two ? Math.floor((iw - 2 * PX) / 2) - 24 : iw - 2 * PX, lines = clampLines(fl, th.brand.line, lab.size, colW, 3), sn = clampLines(fb, th.brand.name, bod.size, colW, 2);
  const leftH = 28 + 10 + sn.length * bod.line + 4 + lines.length * lab.line, rightH = contact.length * (lab.line + 4) - 4, sigH = 1 + 16 + (two ? Math.max(leftH, rightH) : leftH + 12 + rightH);
  const sigTop = ih - 20 - sigH;
  const wd = [1, 0.94, 0.98, 0.55, 1, 0.9, 0.96, 0.4];
  for (let i = 0, yy = bodyTop; yy + 8 <= sigTop - 24; i++, yy += 20) s += rect(P, { x: PX, y: yy, w: Math.round((iw - 2 * PX) * wd[i % wd.length]), h: 8, bg: C.stone, r: 4 });
  s += rect(P, { x: PX, y: sigTop, w: iw - 2 * PX, h: 1, bg: C.hair, cls: 'hl' });
  let yy = sigTop + 1 + 16;
  s += `<div data-nocheck style="position:absolute;left:${PX}px;top:${yy}px;line-height:0">${th.hooks.mark(28, G.light.mk, G.light.mk, 'em-sig')}</div>`;
  yy += 28 + 10;
  s += t(P, { id: 'text', x: PX, y: yy, w: colW, size: bod.size, line: bod.line, wt: 600, c: C.ink, html: rows(sn, bod.line), st: 'white-space:nowrap;' });
  yy += sn.length * bod.line + 4;
  s += t(P, { id: 'text-b', x: PX, y: yy, w: colW, size: lab.size, line: lab.line, wt: 400, c: C.t1, html: rows(lines, lab.line), st: 'white-space:nowrap;' });
  let cy = two ? sigTop + 1 + 16 : yy + lines.length * lab.line + 12;
  const cx = two ? PX + colW + 48 : PX;
  contact.forEach((v) => { s += t(P, { id: 'text-c', f: 'm', x: cx, y: cy, w: iw - cx - PX, size: lab.size, line: lab.line, wt: 400, c: C.ink, h: v, st: 'white-space:nowrap;' }); cy += lab.line + 4; });
  return rect(P, { id: 'box', x, y, w, h, bg: C.white, bd: C.hair, r: 12, st: 'overflow:hidden;', html: s });
}

// ---- email (p25): the email header and signature as one window; the document cover and a document header as two A4 pages (beside it on 16:9, under it on A4).
PAGES.email = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g, th, ctx), lab = sc(g, 'label'), bod = sc(g, 'body'), H = yEnd - y0, LABH = 12 + lab.line, R = Math.SQRT2;
  const cover = docArt(th, 'cover', 'doc-cover'), head = docArt(th, 'header', 'doc-head');
  let s = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });
  let ex, ey, ew, eh, px, py, pw;
  if (!a4) {
    const EW = 420; pw = Math.floor(Math.min((g.inner - EW - 48 - 24) / 2, (H - LABH) / R)); const ph = Math.round(pw * R);
    ex = M; ey = y0; ew = EW; eh = ph; px = M + g.inner - 2 * pw - 24; py = y0;   // the pages sit against the right margin
    s += emailWindow(P, th, ex, ey, ew, eh, false, lab, bod);
    s += t(P, { id: 'email-header-signature', x: ex, y: ey + eh + 12, w: ew, size: lab.size, line: lab.line, wt: 500, c: C.ink, h: 'Email header and signature' });
    s += artBox(P, px, py, pw, cover).html + t(P, { id: 'document-cover', x: px, y: py + ph + 12, w: pw, size: lab.size, line: lab.line, wt: 500, c: C.ink, h: 'Document cover' });
    s += artBox(P, px + pw + 24, py, pw, head).html + t(P, { id: 'document-header', x: px + pw + 24, y: py + ph + 12, w: pw, size: lab.size, line: lab.line, wt: 500, c: C.ink, h: 'Document header' });
  } else {
    const EH = 346; pw = Math.floor(Math.min((g.inner - 24) / 2, (H - EH - LABH - 24 - LABH) / R)); const ph = Math.round(pw * R);
    s += emailWindow(P, th, M, y0, g.inner, EH, true, lab, bod) + t(P, { id: 'email-header-signature-b', x: M, y: y0 + EH + 12, w: g.inner, size: lab.size, line: lab.line, wt: 500, c: C.ink, h: 'Email header and signature' });
    py = y0 + EH + LABH + 24; px = M;
    const hx = M + g.inner - pw;   // the header page sits on the right margin, so the pair spans the width when the pages are shorter than half
    s += artBox(P, px, py, pw, cover).html + t(P, { id: 'document-cover-b', x: px, y: py + ph + 12, w: pw, size: lab.size, line: lab.line, wt: 500, c: C.ink, h: 'Document cover' });
    s += artBox(P, hx, py, pw, head).html + t(P, { id: 'document-header-b', x: hx, y: py + ph + 12, w: pw, size: lab.size, line: lab.line, wt: 500, c: C.ink, h: 'Document header' });
  }
  return frame(P, s, { ground: 'bone' });
});

// ================= Batch 5b: slides (p26) and co-brand (p27)
// slides: four 16:9 slides on a 1920 x 1080 canvas, drawn at true ratio. Only the brand's name, primary line, supports and contact are used; the content slide adds neutral bars.
const SW = 1920, SH = 1080, SPD = 120;
const S_TITLE = [176, 160, 144, 128, 112, 96, 84, 72], S_SECTION = [168, 152, 136, 120, 104, 92, 80], S_HEAD = [96, 88, 80, 72, 64], S_CONTACT = [80, 72, 64, 56, 48, 40];   // the sizes a line is fitted from, largest first
const range = (a) => `${a[a.length - 1]} to ${a[0]} px`;
function slideArt(th, kind, id) {
  const G = grounds(th), d = th.fonts.display, b = th.fonts.body, mono = th.fonts.mono, dw = th.type.displayWeight, tr = th.type.track, name = th.brand.name;
  const fd = faceFor(th, 'display', dw), fb = faceFor(th, 'body', 600), fm = faceFor(th, 'mono', 400), contact = contactOf(th);
  const sup = (th.brand.supports || []).map((s) => String(s.t || '').trim()).filter(Boolean);
  const nameAt = (g, x, y, MH, sz, w) => {   // the mark with the name beside it
    const nm = fitLines(fb, name, [sz, sz - 4, sz - 8], w - MH * 1.62 - 28, 2), nlh = Math.round(nm.size * 1.25);
    return `<div style="position:absolute;left:${x}px;top:${y}px;height:${MH}px;display:flex;align-items:center;gap:28px;line-height:0">${th.hooks.mark(MH, g.mk, g.mk, id)}<div style="font-family:${b};font-size:${nm.size}px;line-height:${nlh}px;font-weight:600;color:${g.fg}">${rows(nm.lines, nlh)}</div></div>`;
  };
  const head = (g, text, sizes, w, max, y, lhk = 1.06) => {   // a display headline; y null centres it on the slide
    const f = fitLines(fd, text, sizes, w, max, tr), lh = Math.round(f.size * lhk), yy = y == null ? Math.round((SH - f.lines.length * lh) / 2) : y;
    return { f, lh, y: yy, html: block(SPD, yy, f.lines, f.size, lh, d, dw, g.fg, tr(f.size)) };
  };
  if (kind === 'title') {   // brand ground: mark and name across the top, the primary line at the foot
    const g = G.brand, ln = fitLines(fd, th.brand.line, S_TITLE, SW - 2 * SPD - 120, 3, tr), lh = Math.round(ln.size * 1.06);
    return { w: SW, h: SH, html: bg(SW, SH, g.bg) + nameAt(g, SPD, SPD, 112, 48, SW - 2 * SPD) + block(SPD, SH - SPD - ln.lines.length * lh, ln.lines, ln.size, lh, d, dw, g.fg, tr(ln.size)) };
  }
  if (kind === 'section') {   // dark ground: a short rule, then the first support line large, the mark small in the corner
    const g = G.dark, hd = head(g, sup[0] || name, S_SECTION, SW - 2 * SPD - 240, 2, null);
    return { w: SW, h: SH, html: bg(SW, SH, g.bg) + markAt(th, g, SPD, SPD, 72, id)
      + `<div style="position:absolute;left:${SPD}px;top:${hd.y - 64}px;width:160px;height:8px;background:${g.fg};opacity:.45"></div>` + hd.html };
  }
  if (kind === 'content') {   // light ground: the second support line as the heading, grey bars where the text goes, a foot with the name and mark
    const g = G.light, hd = head(g, sup[1] || sup[0] || name, S_HEAD, 1300, 2, SPD);
    let h = bg(SW, SH, g.bg) + hd.html;
    const wd = [1, 0.94, 0.98, 0.58, 1, 0.9], by = hd.y + hd.f.lines.length * hd.lh + 72;
    wd.forEach((k, i) => { h += bar(SPD, by + i * 60, Math.round(1500 * k), 22, C.sand); });
    const nm = clampLines(fb, name, 36, 1000, 1);
    return { w: SW, h: SH, html: h + `<div style="position:absolute;left:${SPD}px;top:${SH - 200}px;width:${SW - 2 * SPD}px;height:2px;background:${C.hair}"></div>`
      + block(SPD, SH - SPD - 44, nm, 36, 44, b, 600, g.fg)
      + `<div style="position:absolute;right:${SPD}px;top:${SH - SPD - 56}px;line-height:0">${th.hooks.mark(56, g.mk, g.mk, id)}</div>` };
  }
  // close: brand ground; the contact fields large and centred on the slide, the mark top right, the name at the foot
  const g = G.brand, nm = fitLines(fb, name, [44, 40, 36], 1100, 2), nlh = Math.round(nm.size * 1.25);
  let mid;
  if (contact.length) {
    const sz = S_CONTACT.find((s) => Math.max(...contact.map((v) => measure(v, fm, s))) * padOf(fm) <= SW - 2 * SPD) || 40, lh = Math.round(sz * 1.5), y = Math.round((SH - contact.length * lh) / 2);
    mid = `<div style="position:absolute;left:${SPD}px;top:${y - 56}px;width:${SW - 2 * SPD}px;height:2px;background:${g.fg};opacity:.45"></div>` + block(SPD, y, contact, sz, lh, mono, 400, g.fg);
  } else mid = head(g, th.brand.line, [120, 104, 92, 80, 68], SW - 2 * SPD, 3, null).html;
  return { w: SW, h: SH, html: bg(SW, SH, g.bg) + mid + `<div style="position:absolute;right:${SPD}px;top:${SPD}px;line-height:0">${th.hooks.mark(160, g.mk, g.mk, id)}</div>` + block(SPD, SH - SPD - nm.lines.length * nlh, nm.lines, nm.size, nlh, b, 600, g.fg) };
}

PAGES.slides = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g, th, ctx), lab = sc(g, 'label'), bod = sc(g, 'body'), H = yEnd - y0, R = SH / SW, GAP = 24, CAP = 12 + 2 * lab.line;
  const items = [['title', 'Title', 'Mark, name, primary line'], ['section', 'Section', 'Support line, dark ground'], ['content', 'Content', 'Support line and bars'], ['close', 'Close', 'Name, mark, contact']];
  const art = Object.fromEntries(items.map(([k]) => [k, slideArt(th, k, `sl-${k}`)]));
  const one = (k, x, y, w) => { const it = items.find((i) => i[0] === k), a = artBox(P, x, y, w, art[k]); return { h: a.h, html: a.html
    + t(P, { id: 'text', x, y: y + a.h + 12, w, size: lab.size, line: lab.line, wt: 500, c: C.ink, h: it[1] }) + t(P, { id: 'text-b', x, y: y + a.h + 12 + lab.line, w, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: it[2] }) }; };
  let s = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });
  const notes = ['Headlines use the display face.', 'Contact fields use the mono face.', 'The mark sits in a corner, away from the text.', 'Grounds come from the palette: brand, dark and light.'];
  const notesBlock = (x, y, w, h) => {   // the setup rows, then the notes; spread over height h
    const RH = a4 ? 34 : 44, cw = a4 ? Math.floor((w - 48) / 2) : w, nx = a4 ? x + cw + 48 : x;   // on A4 the rows and the notes sit side by side
    let yy = y;
    let out = t(P, { id: 'slide-setup', x, y: yy, w: cw, size: lab.size, line: lab.line, wt: 600, c: C.ink, h: 'Slide setup' }); yy += lab.line + 10;
    [['Canvas', '1920 x 1080'], ['Margin', `${SPD} px`], ['Title line', range(S_TITLE)], ['Section line', range(S_SECTION)], ['Heading', range(S_HEAD)], ['Contact', range(S_CONTACT)]].forEach(([k, v]) => {
      out += rect(P, { x, y: yy, w: cw, h: 1, bg: C.hair, cls: 'hl' }) + t(P, { id: 'text-c', x, y: yy, w: cw / 2, size: bod.size, line: RH, wt: 400, c: C.t1, h: k })
        + t(P, { id: 'text-d', right: x + cw, y: yy, size: bod.size, line: RH, wt: 400, c: C.ink, html: num(P, v) }); yy += RH;
    });
    out += rect(P, { x, y: yy, w: cw, h: 1, bg: C.hair, cls: 'hl' });
    const ny = a4 ? y + lab.line + 10 + 1 : yy + 28;   // the notes: plain lines in one flowing block
    out += t(P, { id: 'text-e', x: nx, y: ny, w: a4 ? w - cw - 48 : w, size: bod.size, line: bod.line, wt: 400, c: C.ink, st: 'display:flex;flex-direction:column;gap:16px;', html: notes.map((n) => `<div>${esc(n)}</div>`).join('') });
    return out;
  };
  if (!a4) {
    const sh = Math.floor((H - 2 * CAP - GAP) / 2), sw = Math.round(sh / R), c1 = M + sw + GAP;
    s += one('title', M, y0, sw).html + one('section', c1, y0, sw).html + one('content', M, y0 + sh + CAP + GAP, sw).html + one('close', c1, y0 + sh + CAP + GAP, sw).html;
    const nx = M + 2 * sw + GAP + 48; s += notesBlock(nx, y0, M + g.inner - nx, H);
  } else {   // the title slide across the page, the other three in a row under it, the notes last
    const tw = g.inner, th0 = Math.round(tw * R), sw = Math.floor((g.inner - 2 * GAP) / 3), ry = y0 + th0 + CAP + GAP, sh = Math.round(sw * R);
    s += one('title', M, y0, tw).html + ['section', 'content', 'close'].map((k, i) => one(k, M + i * (sw + GAP), ry, sw).html).join('');
    const ny = ry + sh + CAP + 32; s += notesBlock(M, ny, g.inner, yEnd - ny);
  }
  return frame(P, s, { ground: 'bone' });
});

// ---- co-brand (p27): the brand's mark beside an empty box labelled "Partner mark" (no made-up partner), at one height, x between, a separator rule; then a do and a do not.
// x is the notch width for the sample (98.61 of 200 units, as on p05) and a quarter of the mark's height for a customer.
const SAMPLE_AR = DEVICE.markBox.w / DEVICE.markBox.h, NOTCH = 323.61 - 225;
const markOf = (P, th, h, fg, id) => (!th.source ? { html: th.hooks.mark(h, fg, fg, id), w: Math.round(h * SAMPLE_AR * 100) / 100, h }
  : layout(P, th.logo && th.logo.type === 'lockup' ? 'lockup' : 'symbol', { h, fg, ac: fg, id }));
const isMonogram = (th) => !!th.source && !(th.logo && (th.logo.type === 'symbol' || th.logo.type === 'lockup'));

// the lockup with its top left at (x, y): mark, x, rule, x, partner box. boxH differs from h only in the wrong case.
function lockup(P, th, lab, x, y, h, id, boxH = h) {
  const own = !!th.source, m = markOf(P, th, h, grounds(th).light.mk, id), xg = Math.round(h * (own ? 0.25 : NOTCH / 200)), bw = Math.max(Math.round(h * 1.7), 96);
  const rowH = Math.max(h, boxH), cy = y + rowH / 2, rx = x + m.w + xg, bx = rx + 2 + xg;
  const html = nc(rect(P, { id: 'mark', x, y: cy - h / 2, w: m.w, h, st: 'display:flex;align-items:center;line-height:0;', html: m.html }))
    + rect(P, { x: rx, y: cy - h / 2, w: 2, h, bg: C.edge })
    + rect(P, { x: bx, y: cy - boxH / 2, w: bw, h: boxH, r: 6, st: `border:1.5px dashed ${C.edge};box-sizing:border-box;` })
    + t(P, { id: 'partner-mark', x: bx, y: cy - lab.line / 2, w: bw, size: lab.size, line: lab.line, wt: 500, c: C.t1, ta: 'center', h: 'Partner mark' });
  return { html, w: bx + bw - x, m, xg, rx, bx, bw, rowH, cy };
}
// a thin dimension line: vertical (v) or horizontal, with a short tick at each end
const dim = (P, v, x, y, len) => (v
  ? rect(P, { x, y, w: 1, h: len, bg: C.t3 }) + rect(P, { x: x - 4, y, w: 9, h: 1, bg: C.t3 }) + rect(P, { x: x - 4, y: y + len - 1, w: 9, h: 1, bg: C.t3 })
  : rect(P, { x, y, w: len, h: 1, bg: C.t3 }) + rect(P, { x, y: y - 4, w: 1, h: 9, bg: C.t3 }) + rect(P, { x: x + len - 1, y: y - 4, w: 1, h: 9, bg: C.t3 }));

PAGES['co-brand'] = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g, th, ctx), lab = sc(g, 'label'), bod = sc(g, 'body'), H = yEnd - y0, own = !!th.source, GAP = 24, CAP = 12 + lab.line, danger = th.roles.light.danger;
  const rules = [['Same height', 'Set both marks at the same height, h.'],
    ['Clear space', own ? 'Keep x between each mark and the rule. x is a quarter of the mark’s height.' : 'Keep x between each mark and the rule. x is the width of the notch at the top right of the mark.'],
    ['Separator', 'A thin rule, as tall as the marks, sits in the middle.']];
  const rulesHtml = `<div style="font-family:${th.fonts.body};color:${C.ink};text-wrap:pretty;display:flex;flex-direction:column;gap:20px">${rules.map(([k, v]) =>
    `<div><div style="font-size:${lab.size}px;line-height:${lab.line}px;font-weight:600">${esc(k)}</div><div style="font-size:${bod.size}px;line-height:${bod.line}px;font-weight:400;margin-top:4px">${esc(v)}</div></div>`).join('')}</div>`;
  let s = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });

  // the lockup with its dimension marks: h at each side, x under each gap
  const hero = (hh, id, zx, zw, py, panelH) => {
    const groupH = hh + 22 + 10 + lab.line, ly = Math.round(py + (panelH - groupH) / 2), probe = lockup(P, th, lab, 0, 0, hh, id), lx = Math.round(zx + (zw - probe.w) / 2), L = lockup(P, th, lab, lx, ly, hh, id), by = ly + hh + 22;
    let o = L.html + dim(P, true, lx - 22, ly, hh) + dim(P, true, lx + L.w + 22, ly, hh)
      + t(P, { fixed: true, x: lx - 22 - 24, y: ly + (hh - lab.line) / 2, w: 16, size: lab.size, line: lab.line, wt: 400, c: C.t1, ta: 'right', h: 'h' })
      + t(P, { fixed: true, x: lx + L.w + 22 + 10, y: ly + (hh - lab.line) / 2, w: 16, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: 'h' });
    [lx + L.m.w, L.rx + 2].forEach((gx) => { o += dim(P, false, gx, by, L.xg) + t(P, { fixed: true, x: gx, y: by + 10, w: L.xg, size: lab.size, line: lab.line, wt: 400, c: C.t1, ta: 'center', h: 'x' }); });
    if (isMonogram(th)) o += t(P, { id: 'monogram', x: lx, y: ly + hh + 10, w: L.m.w, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: 'Monogram' });
    return o;
  };
  // a do or do not tile: the lockup centred on White; the wrong one has a taller partner box and a strike in the danger role
  const tile = (x, y, w, h, wrong, hh, id, cap) => {
    const bh = wrong ? Math.round(hh * 1.6) : hh, probe = lockup(P, th, lab, 0, 0, hh, id, bh), lx = Math.round(x + (w - probe.w) / 2), ly = Math.round(y + (h - probe.rowH) / 2);
    let o = rect(P, { x, y, w, h, bg: C.white, bd: C.hair, r: 12 }) + lockup(P, th, lab, lx, ly, hh, id, bh).html;
    if (wrong) o += rect(P, { id: 'box', x, y, w, h, st: 'overflow:hidden;', html: `<svg width="${w}" height="${h}" style="position:absolute;left:0;top:0"><line x1="${lx - x - 14}" y1="${ly - y + probe.rowH + 14}" x2="${lx - x + probe.w + 14}" y2="${ly - y - 14}" fill="none" stroke="${danger}" stroke-width="3" stroke-linecap="round"/></svg>` });
    return o + t(P, { id: 'text', x, y: y + h + 12, w, size: lab.size, line: lab.line, wt: 400, c: C.ink, html: wrong ? `<span style="font-weight:600;color:${danger}">Do not</span> ${esc(cap)}` : `<span style="font-weight:600">Do</span> ${esc(cap)}` });
  };
  const capDo = 'keep both marks at one height.', capDont = 'set one mark taller than the other.';
  if (!a4) {
    const ZW = 560, tileH = 170, heroH = H - tileH - CAP - GAP, tw = Math.floor((g.inner - GAP) / 2), hy = y0 + heroH + GAP;
    s += rect(P, { x: M, y: y0, w: g.inner, h: heroH, bg: C.white, bd: C.hair, r: 12 }) + hero(96, 'cb-hero', M + 32, ZW, y0, heroH);
    const tx0 = M + 32 + ZW + 48;
    s += rect(P, { id: 'box-b', x: tx0, y: y0, w: M + g.inner - 32 - tx0, h: heroH, st: 'display:flex;align-items:center;', html: rulesHtml });
    s += tile(M, hy, tw, tileH, false, 72, 'cb-do', capDo) + tile(M + tw + GAP, hy, tw, tileH, true, 72, 'cb-dont', capDont);
  } else {
    const heroH = 324, tileH = 280, textH = yEnd - y0 - heroH - GAP - tileH - CAP - 2 * GAP, tw = Math.floor((g.inner - GAP) / 2);
    s += rect(P, { x: M, y: y0, w: g.inner, h: heroH, bg: C.white, bd: C.hair, r: 12 }) + hero(120, 'cb-hero', M, g.inner, y0, heroH);
    const ty = y0 + heroH + GAP;
    s += rect(P, { id: 'box-c', x: M, y: ty, w: g.inner, h: textH, st: 'display:flex;align-items:center;', html: rulesHtml });
    const hy = ty + textH + GAP;
    s += tile(M, hy, tw, tileH, false, 56, 'cb-do', capDo) + tile(M + tw + GAP, hy, tw, tileH, true, 56, 'cb-dont', capDont);
  }
  return frame(P, s, { ground: 'bone' });
});
