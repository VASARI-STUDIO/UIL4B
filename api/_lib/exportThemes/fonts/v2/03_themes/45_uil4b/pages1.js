// Toolbook pages, batch B1: cover and palette (both drawn). The plain headline page is kept for the pages not yet built.
import { tx, t, rect, esc, sc, markSvg, frame, page, panel, demo, mix, accentRamp, RAMP, contrast, verdictWord, toolLabel, CONTENT_TOP, C, DEVICE } from './tokens.js';
import { faceFor, fitName, wrap } from '../../08_v2_book/lib/brand/fit.js';

// ground of each page: Accent for cover and contact, Night for mark, slides, code and app-ready, Bone for the rest
export const GROUNDS = { cover: 'accent', contact: 'accent', mark: 'night', slides: 'night', code: 'night', 'app-ready': 'night' };
const INK = { bone: () => C.ink, accent: () => C.accentInk, night: () => C.darkText };

// A page not yet drawn: its title as the one headline, on its own ground, with the strip and the foot. The title comes from the theme's own list,
// so a customer's book shows the neutral title and its own name on the cover.
export const plain = (gk = 'bone') => page((P, g, ctx, th) => {
  const title = ctx.id === 'cover' && th.source ? th.brand.name : ctx.title;
  return frame(P, tx(P, 'title', { id: 'text', x: g.margin, y: DEVICE.top[g.a4 ? 'a4' : 'wide'], w: g.inner, c: INK[gk](), h: title }), { ground: gk });
}, gk);

// ---- cover. Accent ground, Accent Ink type. Four sizes on 16:9 (96, 24, 20, 12), three on A4 (64, 20, 12).
// The stack is anchored to the version line and built upward: version, lead, headline, so a lead or a name that takes a second line pushes the headline up
// instead of into the strip. The sample draws a giant Accent Ink mark that bleeds off the right edge, clear of the headline and of the strip and foot.
// A customer's cover is the same stack with their own name as the headline (fitted, never overflowing), their line as the lead and their mark at 260 px.
const SAMPLE_LEAD = 'Palette, type, icons and gradients, exported as a book.';
// At 760 tall at x 900 on 16:9 the crop shows only the left form's bar, a pale rounded panel that does not read as the mark.
// At 560 tall from x 704 the 16:9 crop keeps the left form and the notched block's edge, as the A4 crop does, and clears the headline by `gap`.
const MARK = { wide: { h: 400, gap: 40 }, a4: { gap: 40 } };
const OWN_MARK = 120;                                  // a customer's mark is the identifier, the name is the cover's focal point

export const cover = page((P, g, ctx, th) => {
  const a4 = g.a4, own = !!th.source, ink = C.accentInk, M = g.margin, top = DEVICE.top[a4 ? 'a4' : 'wide'];
  const dis = sc(g, 'display'), ttl = sc(g, 'title'), lead = sc(g, 'lead'), foot = sc(g, 'foot');
  const verY = a4 ? 1016 : 640, gapLead = a4 ? 16 : 12, gapHead = 16, leadW = a4 ? g.inner : 760;
  const slack = 0.97;                                            // fit.js measures Geist with an average advance, so keep 3% in hand

  // lead, wrapped by measure so its line count is known before the headline is placed
  const leadText = own ? th.brand.line : SAMPLE_LEAD;
  // the sample's own line is known to sit on one line (fit.js's average advance over-measures Geist by about 15%); a customer's line is measured, and left to the browser to balance
  const leadN = own ? wrap(leadText, faceFor(th, 'body', 400), lead.size, leadW * slack, 0).length : 1;
  const leadY = verY - gapLead - lead.line * leadN;

  // headline: the sample is "Brand guidelines" (A4 breaks it after "Brand"); a customer's name is fitted at Display on at most two lines, then at Title
  const dface = faceFor(th, 'display');
  let head = { size: dis.size, line: dis.line, lines: a4 && !own ? ctx.title.split(' ') : [ctx.title] };
  if (own) {
    const tr = (s) => th.type.track(s);
    let fit = fitName(th.brand.name, dface, g.inner * slack, [dis.size], { track: tr, maxLines: 2 });
    head = { size: dis.size, line: dis.line };
    if (!fit.fits) { fit = fitName(th.brand.name, dface, g.inner * slack, [ttl.size], { track: tr, maxLines: 3 }); head = { size: ttl.size, line: ttl.line }; }
    head.lines = fit.lines;
  }
  const headY = leadY - gapHead - head.line * head.lines.length;
  const headline = t(P, { id: 'text',
    f: 'd', x: M, y: headY, w: g.inner, size: head.size, line: head.line, c: ink, html: head.lines.map(esc).join('<br>'), bal: true,
    ...(own ? {} : { wt: dis.wt, ls: -0.025 }),
  });

  let top_ = '', mark = '';
  if (own) {
    // their mark, whole, top left; the neutral title sits opposite, top right. data-nocheck: a monogram's letter is drawn art (SVG font-size 38), not a type size of the page.
    mark = rect(P, { id: 'mark', x: M, y: top, w: OWN_MARK, h: OWN_MARK, html: `<div class="a lg" data-nocheck style="left:0;top:0">${th.hooks.mark(OWN_MARK, ink, ink, 'cv')}</div>` });
    top_ = t(P, { id: 'title', f: 'b', right: g.right, y: top, size: 20, line: 24, wt: 500, c: ink, h: ctx.title });
    // the customer's own palette as a full-bleed band of plain swatches (no labels) between the mark and the name, so the cover is not a flat field. The ground colour is left out (it is the page).
    const sws = [...new Set(th.colours.map((c) => String(c.hex).toUpperCase()))].filter((h) => h !== String(C.accent).toUpperCase());
    if (sws.length) {
      const y1 = top + OWN_MARK, space = headY - y1, bh = Math.max(72, Math.min(a4 ? 300 : 160, Math.round(space * 0.42))), by = y1 + Math.round((space - bh) / 2), PW = g.right + M;
      sws.forEach((hex, i) => { const x0 = Math.round((i * PW) / sws.length), x1 = Math.round(((i + 1) * PW) / sws.length); mark += rect(P, { x: x0, y: by, w: x1 - x0, h: bh, bg: hex }); });
    }
  } else {
    top_ = t(P, { id: 'all.name', f: 'd', x: M, y: top, size: 20, line: 24, wt: 600, ls: -0.02, c: ink, h: th.brand.name });
    // the mark, whole and unclipped: 400 tall at the right on 16:9, the full inner width on A4. Its bottom sits MARK.gap above the headline, so it also clears the lead, version, strip and foot.
    const m = MARK[a4 ? 'a4' : 'wide'], mh = a4 ? Math.round((g.inner * 200) / 324) : m.h, mw = Math.round((mh * 324) / 200), my = headY - m.gap - mh;
    mark = rect(P, { id: 'box', x: a4 ? M : g.right - mw, y: my, w: mw, h: mh, html: `<div class="a lg" style="left:0;top:0">${markSvg(mh, ink, 'data-role="mark"')}</div>` });
  }

  const body = mark + top_ + headline
    + t(P, { id: 'text-b', x: M, y: leadY, w: leadW, size: lead.size, line: lead.line, wt: lead.wt, c: ink, h: leadText, bal: true })
    + t(P, { id: 'version', x: M, y: verY, size: foot.size, line: foot.line, wt: foot.wt, c: ink, h: th.brand.version });
  return frame(P, body, { ground: 'accent' });
}, 'accent');

// ---- palette. Two app panels side by side (A4: stacked), a share bar under both.
// Left, the Palette panel: a row per colour (swatch, name, job, hex). Right, the Tint panel: the accent ramp, ten bands that fill the panel edge to edge.
// Every figure is read from the theme: the colours and shares from `theme.colours`, the ramp from the accent, the grades from the contrast of the better ink.
// A customer's book draws their own colours (3 to 9) and their own accent ramp; the row pitch is the panel's height over the colour count, so a short palette
// gets taller rows instead of an empty panel. The sample's Hi swatch, share segment and legend dot sit inside demo() (Hi is one marker per page: the strip's).
// The better of Ink and Accent Ink. Only when neither reaches 4.5 (a customer's dark accent, or a mid step) does it look wider: a lighter or a deeper ink from the same palette.
const bestInk = (hex) => {
  const base = contrast(hex, C.ink) >= contrast(hex, C.accentInk) ? C.ink : C.accentInk;
  if (contrast(hex, base) >= 4.5) return base;
  return [C.ink, C.accentInk, C.white, C.darkText, C.night, mix(C.ink, '#000000', 0.7), '#000000', '#FFFFFF'].sort((a, b) => contrast(hex, b) - contrast(hex, a))[0];
};
const sameHex = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
const edgeOf = (hex) => (contrast(hex, C.white) < 3 ? C.edge : hex);          // a pale swatch needs an outline on White; a dark one is its own edge
const centred = (h) => `height:${h}px;display:flex;align-items:center;`;

export const palette = page((P, g, ctx, th) => {
  const a4 = g.a4, own = !!th.source, M = g.margin, body = sc(g, 'body'), lab = sc(g, 'label'), val = sc(g, 'value'), HEAD = DEVICE.panel.headH;
  const cols = th.colours.map((c) => ({ ...c, hex: c.hex.toUpperCase() })), n = cols.length;
  const guard = (c, html) => (sameHex(c.hex, C.hi) ? demo('hi', html) : html);

  // geometry: 16:9 has the two panels at y 124 (h 436), the share bar at y 604; A4 stacks them, the ramp columns 220 tall, the bar at y 952
  const top = DEVICE.top[a4 ? 'a4' : 'wide'], y0 = CONTENT_TOP(g);
  const tintH = a4 ? HEAD + 220 : 436, barY = a4 ? 952 : 604, labelY = a4 ? 928 : 576, legendY = a4 ? 988 : 640;
  const tintY = a4 ? labelY - 16 - tintH : y0;
  const pal = a4 ? { x: M, y: y0, w: g.inner, h: tintY - 16 - y0 } : { x: M, y: y0, w: 640, h: 436 };
  const tint = a4 ? { x: M, y: tintY, w: g.inner, h: tintH } : { x: M + 656, y: y0, w: g.inner - 656, h: 436 };

  // ---- the Palette panel
  const pn = panel(P, { ...pal, title: own ? 'Colours' : toolLabel('palette'), right: `${n} colours` });
  const pitch = Math.floor(pn.inner.h / n), sw = Math.min(pitch - (pitch > 80 ? 24 : 16), 120), nameX = pn.inner.x + sw + 16, nameW = a4 ? 120 : 128;
  const hexW = 72, jobX = nameX + nameW, jobW = pn.inner.x + pn.inner.w - hexW - 16 - jobX;
  let rows = ''; const bodyFace = faceFor(th, 'body', 600);
  cols.forEach((c, i) => {
    const ry = pn.inner.y + i * pitch;
    // a long colour name steps down a size and wraps to two lines inside its column, never clipped by the row
    const nf = fitName(c.name, bodyFace, nameW, [body.size, lab.size], { maxLines: 2 }), nm = { size: nf.size, line: nf.lines.length > 1 ? Math.floor(nf.size * 1.2) : body.line, html: nf.lines.map(esc).join('<br>') };
    const job = own ? c.role || '' : (th.rules.colours.find((r) => r.name === c.name && r.of == null)?.job ?? c.role);
    rows += guard(c, rect(P, { x: pn.inner.x, y: ry + (pitch - sw) / 2, w: sw, h: sw, bg: c.hex, bd: edgeOf(c.hex), r: 6 }))
      + t(P, { id: 'text', x: nameX, y: ry, w: nameW, size: nm.size, line: nm.line, wt: 600, c: C.ink, h: nm.html, st: centred(pitch) })
      + t(P, { id: 'job', x: jobX, y: ry, w: jobW, size: lab.size, line: lab.line, wt: 400, c: C.t2, h: job, st: centred(pitch) })
      + t(P, { fixed: true, f: 'm', right: pn.inner.x + pn.inner.w, y: ry, size: val.size, line: val.line, wt: 400, c: C.ink, h: c.hex, st: centred(pitch) })
      + (i < n - 1 ? rect(P, { x: pn.inner.x, y: ry + pitch - 1, w: pn.inner.w, h: 1, bg: C.hair, cls: 'hl' }) : '');
  });

  // ---- the Tint panel: ten bands, edge to edge under the head. 16:9 stacks them (step, hex, grade across); A4 sets them as columns (step top, hex and grade at the foot)
  const ramp = own ? accentRamp(C.accent) : RAMP;
  const tp = panel(P, { ...tint, title: own ? 'Accent ramp' : toolLabel('tint'), right: `${own ? th.pal.accent.name : 'Accent'}, ${ramp[0].step} to ${ramp[ramp.length - 1].step}` });
  const cw = tp.w - 2, ch = tp.h - HEAD - 1, steps = ramp.length;
  let bands = '';
  ramp.forEach((s, i) => {
    const ink = bestInk(s.hex), r = contrast(s.hex, ink), grade = `${verdictWord(r)} ${r.toFixed(1)}`;
    if (!a4) {
      const by = Math.round((i * ch) / steps), h = Math.round(((i + 1) * ch) / steps) - by, ty = by + (h - lab.line) / 2;
      bands += rect(P, { x: 0, y: by, w: cw, h, bg: s.hex })
        + t(P, { id: 'step', x: 15, y: ty, size: lab.size, line: lab.line, wt: 600, c: ink, h: String(s.step) })
        + t(P, { fixed: true, f: 'm', x: 15 + 64, y: ty, size: val.size, line: val.line, wt: 400, c: ink, h: s.hex })
        + t(P, { id: 'text-b', x: cw - 15 - 80, y: ty, w: 80, ta: 'right', size: lab.size, line: lab.line, wt: 500, c: ink, h: grade });
    } else {
      const x0 = Math.round((i * cw) / steps), x1 = Math.round(((i + 1) * cw) / steps), px = x0 + 7;
      bands += rect(P, { x: x0, y: 0, w: x1 - x0, h: ch, bg: s.hex })
        + t(P, { id: 'step-b', x: px, y: 12, size: lab.size, line: lab.line, wt: 600, c: ink, h: String(s.step) })
        + t(P, { fixed: true, f: 'm', x: px, y: ch - 12 - lab.line - val.line, size: val.size, line: val.line, wt: 400, c: ink, h: s.hex })
        + t(P, { id: 'text-c', x: px, y: ch - 12 - lab.line, size: lab.size, line: lab.line, wt: 500, c: ink, h: grade });
    }
  });
  const rampHtml = rect(P, { id: 'box', x: tp.x + 1, y: tp.y + HEAD, w: cw, h: ch, st: 'overflow:hidden;border-radius:0 0 11px 11px;', html: bands });

  // ---- the share bar: segments by share, largest first, outlined in Edge; a legend under it. A customer's shares are theirs, or marked as suggested when the brand gave none.
  const given = !own || th.source.colours.every((c) => Number.isFinite(c.share));
  const order = cols.map((c, i) => ({ ...c, i })).sort((a, b) => b.share - a.share || a.i - b.i), total = order.reduce((s, c) => s + c.share, 0), BH = 24, iw = g.inner - 2;
  let bar = rect(P, { x: M, y: barY, w: g.inner, h: BH, bd: C.edge, r: 6 }), cum = 0;
  order.forEach((c, k) => {
    const x0 = Math.round((iw * cum) / total); cum += c.share; const x1 = Math.round((iw * cum) / total), w = x1 - x0;
    const radius = k === 0 ? 'border-radius:5px 0 0 5px;' : k === order.length - 1 ? 'border-radius:0 5px 5px 0;' : '';
    bar += guard(c, rect(P, { x: M + 1 + x0, y: barY + 1, w, h: BH - 2, bg: c.hex, st: radius }))
      + (k > 0 ? rect(P, { x: M + 1 + x0, y: barY + 1, w: 1, h: BH - 2, bg: C.edge, cls: 'hl' }) : '')
      + (w >= 32 ? t(P, { fixed: true, x: M + 1 + x0, y: barY + (BH - lab.line) / 2, w, ta: 'center', size: lab.size, line: lab.line, wt: 500, c: bestInk(c.hex), h: `${c.share}%` }) : '');
  });
  const per = a4 ? (n <= 4 ? n : Math.ceil(n / 2)) : n, cell = Math.min(Math.floor(g.inner / per), 190);
  let legend = '';
  order.forEach((c, k) => {
    const x = M + (k % per) * cell, y = legendY + Math.floor(k / per) * lab.line;
    // Hi is already a swatch and a bar segment on this page: its legend dot is an outline only, so the name carries it
    legend += rect(P, { x, y: y + 4, w: 10, h: 10, bg: sameHex(c.hex, C.hi) ? '' : c.hex, bd: sameHex(c.hex, C.hi) ? C.edge : edgeOf(c.hex), r: 2 })
      + t(P, { fixed: true, x: x + 18, y, size: lab.size, line: lab.line, wt: 500, c: C.ink, html: `${esc(c.name)} <span style="color:${C.t2};font-weight:400">${c.share}%</span>` });
  });
  const barLabel = t(P, { id: 'suggested-share-page', x: M, y: labelY, size: lab.size, line: lab.line, wt: 600, c: C.ink, h: 'Suggested share of a page' });

  return frame(P, tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title }) + pn.html + rows + tp.html + rampHtml + barLabel + bar + legend, { ground: 'bone', lit: ['palette'] });
}, 'bone');
