// Toolbook pages, batch B2: images, converter. Same rule as the other drawn pages: the product's own window drawn as vectors, not a specimen sheet.
// images: the Aspect & Resolution panel holds one product shot, the app's window on its Palette tool (a sidebar with one selected tool, a header with the mark, a row of swatches,
// the colour list, the selected colour), cropped to 1:1, 4:5, 16:9 and 9:16. Like a crop tool, every crop keeps the full height of the shot and is placed from the focal point (the
// selected tool and the first swatches, at the left), so the focal point is inside every frame. The alt text for a crop is worked out from what that crop contains.
// A customer's book draws the same window from its own palette (theme.roles.light), its own mark in the header and neutral words.
import { tx, t, rect, esc, sc, frame, page, panel, toolLabel, textOn, CONTENT_TOP, C, DEVICE } from './tokens.js';
import { faceFor, wrap, measure } from '../../08_v2_book/lib/brand/fit.js';
import { clip } from './pages2.js';

const nc = (h) => `<div data-nocheck style="position:absolute;left:0;top:0;width:0;height:0">${h}</div>`;   // a drawn window is art, not a type size of the page
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const SHORT = 1080;                                                  // every crop is exported with its short side at this many px
const CROPS = [['1:1', 1, 1, 'Square'], ['4:5', 4, 5, 'Portrait'], ['16:9', 16, 9, 'Wide'], ['9:16', 9, 16, 'Tall']];   // label, w, h, what the alt text calls the shape
const dims = (r) => (r >= 1 ? [Math.round(SHORT * r), SHORT] : [SHORT, Math.round(SHORT / r)]);

// ---- the product shot: a 1600 x 900 window, drawn in these units and scaled by CSS. Anything that decides what a crop shows is a number here.
// the window is drawn for the size it is shown at (a crop is about a quarter of these units on the page), so no text is under 40 units (about 11 px on the page):
// a sidebar with four tools, one big row of swatches with a name under each, and an Export button. The picked colour comes first, so every crop holds it.
const MW = 1600, MH = 900, HDR = 96, SB = 264;
const ROW_X = SB + 28, TILE = 160, PITCH = 216, TILE_Y = 204;                          // the swatch row (a short palette gets taller tiles, so the window is not left empty)
const FS = 44, FS_MIN = 40;                                                            // the type sizes of the drawn window, in its own units
const EXP_W = 196, EXP_H = 88, EXP_Y = MH - 48 - EXP_H;
const MAXC = 6, FEW = 4;                                                                // the large picked-colour square added to a short palette's 16:9 crop is gone; the crop shows the window as drawn
const LWi = (i) => { const x = ROW_X + i * PITCH; return x >= MH ? PITCH - 24 : Math.min(PITCH - 24, MH - 12 - x); };   // the width of a swatch's name label
const TOOLS = ['Palette', 'Tint', 'Contrast', 'Roles'];

// the crop window on the shot: full height, the ratio's width, put round the focal point (the selected tool, x 120) and held inside the shot
const FOCAL_X = 120;
const windowOf = (r) => { const cw = Math.min(MW, MH * r), x0 = Math.max(0, Math.min(MW - cw, FOCAL_X - cw / 2)); return { x0, cw }; };
// the swatches that show whole in a crop (the row is spaced so no crop shows a sliver of one)
const wholeTiles = (n, win) => { let m = 0; for (let i = 0; i < n; i++) { const a = ROW_X + i * PITCH, b = a + TILE; if (a >= win.x0 && b <= win.x0 + win.cw) m++; } return m; };

function shot(P, th, R, cols, project, markId) {
  const fam = P.theme.fonts, n = cols.length, TILE_H = n <= FEW ? 420 : 360, bh = 'position:absolute;box-sizing:border-box;';
  const txt = (x, y, w, h, size, wt, c, s, mono) => `<div style="${bh}left:${x}px;top:${y}px;${w ? `width:${w}px;` : ''}height:${h}px;line-height:${h}px;font-family:${mono ? fam.mono : fam.body};font-size:${size}px;font-weight:${wt};color:${c};white-space:nowrap;overflow:hidden">${esc(s)}</div>`;
  let s = `<div style="${bh}left:0;top:0;width:${MW}px;height:${MH}px;background:${R.surface}"></div>`
    + `<div style="${bh}left:0;top:0;width:${MW}px;height:${HDR}px;background:${R.sunken};border-bottom:3px solid ${R.border}"></div>`
    + `<div style="${bh}left:0;top:${HDR}px;width:${SB}px;height:${MH - HDR}px;background:${R.sunken};border-right:3px solid ${R.border}"></div>`
    + `<div style="${bh}left:28px;top:0;height:${HDR}px;display:flex;align-items:center;gap:16px">${th.hooks.mark(48, R.text, R.text, markId)}<span style="font-family:${fam.body};font-size:${FS}px;font-weight:600;color:${R.text};white-space:nowrap">${esc(project)}</span></div>`;
  TOOLS.forEach((name, i) => {
    const y = HDR + 28 + i * 88, sel = i === 0;
    s += (sel ? `<div style="${bh}left:16px;top:${y}px;width:${SB - 32}px;height:76px;background:${R.action};border-radius:12px"></div>` : '') + txt(36, y, SB - 56, 76, FS, 500, sel ? R.actionLabel : R.textSoft, name);
  });
  s += txt(ROW_X, 112, 200, 72, 48, 600, R.text, 'Palette');
  cols.forEach((c, i) => {
    const x = ROW_X + i * PITCH;
    s += `<div style="${bh}left:${x}px;top:${TILE_Y}px;width:${TILE}px;height:${TILE_H}px;background:${c.hex};border:3px solid ${R.border};border-radius:16px"></div>`
      + (i === 0 ? `<div style="${bh}left:${x - 10}px;top:${TILE_Y - 10}px;width:${TILE + 20}px;height:${TILE_H + 20}px;border:5px solid ${R.focus};border-radius:24px"></div>` : '')
      + txt(x, TILE_Y + TILE_H + 24, LWi(i), 60, c.ls, i === 0 ? 600 : 500, R.text, c.label);
  });
  s +=`<div style="${bh}left:${ROW_X}px;top:${EXP_Y}px;width:${EXP_W}px;height:${EXP_H}px;background:${R.action};border-radius:12px;display:flex;align-items:center;justify-content:center;font-family:${fam.body};font-size:${FS}px;font-weight:600;color:${R.actionLabel}">Export</div>`;
  return s;
}

export const imagesPage = page((P, g, ctx, th) => {
  const a4 = g.a4, own = !!th.source, M = g.margin, lab = sc(g, "label"), body = a4 ? sc(g, "label") : sc(g, "body");   // A4 sets the alt text at the label size so the two rows fit with the crops at full width
  const y0 = CONTENT_TOP(g), yEnd = DEVICE.liveBottom[a4 ? 'a4' : 'wide'], H = yEnd - y0, top = DEVICE.top[a4 ? 'a4' : 'wide'];
  const R = th.roles.light, bf = faceFor(th, 'body', 400), lf = faceFor(th, 'body', 500);
  const all = th.colours.filter((c) => !C.hi || c.hex.toLowerCase() !== C.hi.toLowerCase()).map((c) => ({ name: c.name, hex: c.hex }));   // the highlight colour stays out: it is once a page, and the strip has it
  const pick = all.find((c) => c.hex.toLowerCase() === String(R.action).toLowerCase());
  // the picked colour comes first so every crop holds it; each name is drawn as large as its tile allows (44 to 40 units), then on its first word, then cut on a word
  const cut = (w, sz, lw) => clip(th, w, sz, lw).replace(/…$/, '');   // a label also stays 12 units inside the square crop's edge   // a label keeps 24 units clear of the next one; a cut name drops the ellipsis (a drawn label, not a field)
  const fitLabel = (name, i) => { const lw = LWi(i); for (const sz of [FS, 42, FS_MIN]) if (measure(name, lf, sz, 0) <= lw) return { label: name, ls: sz }; return { label: cut(name.split(' ')[0], FS_MIN, lw), ls: FS_MIN }; };
  const cols = (pick ? [pick, ...all.filter((c) => c !== pick)] : all).slice(0, MAXC).map((c, i) => ({ ...c, ...fitLabel(c.name, i) })), n = cols.length;
  const project = clip(th, th.brand.name, FS_MIN, 380).replace(/…$/, '');                       // the window header carries the brand's own name (cut on a word if it is long)
  let html = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });

  const Pn = panel(P, { x: M, y: y0, w: g.inner, h: H, title: own ? 'Images' : toolLabel('ratio'), right: own ? 'Crops and descriptions' : 'Crops with alt text' });
  html += Pn.html;
  const IN = Pn.inner, GXMIN = 24, GY = a4 ? 24 : 0, PADT = 12;

  // alt text for a crop, worked out from what is inside it; each shape has its own wording, all under 125 characters
  const sel = cols[0].label, list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
  const altFor = ([, rw, rh], i) => {
    const win = windowOf(rw / rh), m = wholeTiles(n, win), names = cols.slice(0, m).map((c) => c.label), whole = m === n;
    const words = [
      `Square: the tool list, then ${WORDS[m]} swatches (${list(names)}) with ${sel} outlined.`,
      `Portrait: the four tools and the first ${WORDS[m]} swatches, ${list(names)}, with Export at the foot.`,
      whole ? `Wide: the whole ${own ? '' : th.brand.name + ' '}Palette screen, ${WORDS[n]} swatches in one row, ${sel} picked, and an Export button.` : `Wide: the Palette screen with its swatch row, ${sel} picked, and an Export button.`,
      m === 1 ? `Tall and narrow: the tool list, one swatch (${sel}, outlined) and an Export button below it.` : `Tall and narrow: the tool list and ${WORDS[m]} swatches, ${sel} outlined.`,
    ][i];
    return `“${words}”`;
  };
  const alts = CROPS.map(altFor);
  // a 2 x 2 grid, one crop height for all four, the crops of one column on one left edge. Columns: 1:1 over 16:9, and 4:5 over 9:16.
  // 16:9 sets each caption beside its crop (a single row left a dead band under the captions); A4 sets it under the crop.
  const LINE = body.line, GC = 24, GR = a4 ? 40 : 24, PAD = a4 ? 12 : 20, BESIDE = !a4, CAPGAP = 20, CAPMIN = 200, floorW = 170;
  const grid = [[0, 2], [1, 3]];
  const cw = (i, h) => Math.round(h * CROPS[i][1] / CROPS[i][2]);
  const plan = (h) => {
    const base = grid.map((ids) => Math.max(...ids.map((i) => cw(i, h) + (BESIDE ? CAPGAP + CAPMIN : 0)), BESIDE ? 0 : floorW)), slack = IN.w - base[0] - base[1] - GC;
    if (slack < 0) return null;
    const colW = [base[0] + Math.floor(slack / 2), base[1] + slack - Math.floor(slack / 2)];
    const cells = grid.map((ids, c) => ids.map((i) => { const capW = BESIDE ? colW[c] - cw(i, h) - CAPGAP : colW[c]; return { i, capW, n: wrap(alts[i], bf, body.size, capW, 0).length }; }));
    if (BESIDE && cells.some((col) => col.some((x) => 18 + 8 + x.n * LINE > h))) return null;
    const rowCap = [0, 1].map((r) => (BESIDE ? 0 : Math.max(...cells.map((col) => 12 + 18 + 8 + col[r].n * LINE))));
    const total = 2 * h + rowCap[0] + rowCap[1] + GR;
    return total > IN.h - 2 * PAD ? null : { colW, cells, rowCap, total };
  };
  let h = 520, pl = null;
  while (h > 60 && !(pl = plan(h))) h--;
  const cy = IN.y + Math.floor((IN.h - pl.total) / 2);
  pl.cells.forEach((col, c) => col.forEach(({ i, capW }, r) => {
    const [label, rw, rh] = CROPS[i], ratio = rw / rh, win = windowOf(ratio), fh = h, fw = cw(i, h), kk = fh / MH;
    const fx = Math.round(IN.x + (c ? pl.colW[0] + GC : 0)), fy = Math.round(cy + (r ? h + pl.rowCap[0] + GR : 0));
    const board = `<div style="position:absolute;left:0;top:0;width:${MW}px;height:${MH}px;transform-origin:0 0;transform:scale(${kk.toFixed(5)}) translateX(${-win.x0}px)">${shot(P, th, R, cols, project, `im-${i}`)}</div>`;
    html += nc(rect(P, { id: 'box', x: fx, y: fy, w: fw, h: fh, r: 6, st: 'overflow:hidden;', html: board }));
    html += rect(P, { x: fx, y: fy, w: fw, h: fh, bd: C.hair, r: 6 });   // the 1 px outline a content image gets (a sheet colour, so the rules sheet still owns every border)
    const [dw, dh] = dims(ratio), tx0 = BESIDE ? fx + fw + CAPGAP : fx, ty = BESIDE ? fy : fy + fh + 12;
    html += t(P, { fixed: true, f: 'm', x: tx0, y: ty, size: lab.size, line: 18, wt: 400, c: C.ink, html: `<span>${label}</span><span style="color:${C.t2};margin-left:12px">${dw} x ${dh}</span>` });
    html += t(P, { id: 'text', x: tx0, y: ty + 18 + 8, w: capW, size: body.size, line: LINE, wt: 400, c: C.t1, h: alts[i] });
  }));

  return frame(P, html, { ground: 'bone', lit: ['ratio'] });
}, 'bone');

// ---- converter: the File Converter in use, in the app's own window drawn as vectors: the file that was dropped, the formats chosen, the Convert button and the
// result list. Formats and pixel sizes only (a file size would be an invented number). File names are built from the brand's own name; the dropped image is the brand's mark.
// Everything is placed in page coordinates with t() and rect() (no t() inside a rect's html child, which would be placed relative to that rect).
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const fileBase = (name) => { const parts = slug(name).split('-'); let out = parts[0]; for (const p of parts.slice(1)) { if ((out + '-' + p).length > 16) break; out += '-' + p; } return out; };   // whole words of the name, up to 16 characters
const SRC = { w: 2400, h: 1600 }, OUTS = [['WebP', 'webp', true], ['AVIF', 'avif', true], ['JPEG', 'jpg', true], ['GIF', 'gif', false]];   // the picks; each result keeps the source's pixel size
const SIDE = ['Icons', 'Fonts', 'Convert', 'Ratio', 'Alt'];
const mono = (P, s) => `<span style="font-family:${P.theme.fonts.mono}">${esc(s)}</span>`;
const tick = (c, ink, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 16 16" style="display:block"><circle cx="8" cy="8" r="8" fill="${c}"/><path d="M4.5 8.2l2.4 2.4 4.6-4.9" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export const converterPage = page((P, g, ctx, th) => {
  const a4 = g.a4, own = !!th.source, M = g.margin, lab = sc(g, 'label'), body = sc(g, 'body'), val = sc(g, 'value'), R = th.roles.light;
  const y0 = CONTENT_TOP(g), yEnd = DEVICE.liveBottom[a4 ? 'a4' : 'wide'], top = DEVICE.top[a4 ? 'a4' : 'wide'];
  const ww = g.inner, wh = yEnd - y0, CH = 32, SW = a4 ? 150 : 140, pad = a4 ? 20 : 24, mx = M + SW, by = y0 + CH;
  const X0 = mx + pad, W = ww - SW - 2 * pad, Y0 = by + pad, Y1 = y0 + wh - pad;
  const customer = own, px = `${SRC.w} x ${SRC.h} px`;   // the sample shows a pixel size; a customer's book invents none (format names only)
  const file = fileBase(th.brand.name), ln = (n, c, wt = 500, st = '') => ({ size: lab.size, line: lab.line, wt, c, st, h: n });
  const mid = (h) => `height:${h}px;line-height:${h}px;`;
  let html = tx(P, 'title', { id: 'title', x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });

  // the window: title bar, sidebar with Convert selected
  html += rect(P, { x: M, y: y0, w: ww, h: wh, bg: R.surface, bd: R.border, r: 12 })
    + rect(P, { x: M + 1, y: y0 + 1, w: ww - 2, h: CH, bg: R.sunken, st: 'border-radius:11px 11px 0 0;' })
    + rect(P, { x: M + 1, y: by, w: SW - 1, h: wh - CH - 1, bg: R.sunken, st: 'border-radius:0 0 0 11px;' })
    + rect(P, { x: M + 1, y: by - 1, w: ww - 2, h: 1, bg: R.border, cls: 'hl' }) + rect(P, { x: mx, y: by, w: 1, h: wh - CH - 1, bg: R.border, cls: 'hl' })
    + t(P, { id: 'text', x: M + 16, y: y0 + 1, size: lab.size, line: lab.line, wt: 600, c: R.text, h: own ? 'Files' : toolLabel('convert'), st: mid(CH) });
  SIDE.forEach((n, i) => {
    const sel = n === 'Convert', ry = by + 12 + i * 32;
    html += (sel ? rect(P, { x: M + 9, y: ry, w: SW - 18, h: 28, bg: R.action, r: 6 }) : '') + t(P, { id: 'text-b', x: M + 21, y: ry, size: lab.size, line: lab.line, wt: 500, c: sel ? R.actionLabel : R.textSoft, h: n, st: mid(28) });
  });

  // geometry of the four blocks: the dropped file, the formats, the arrow between, the results
  // A4 stacks the blocks with one even gap (G) that holds an arrow; the slack goes into the blocks, not into the gaps, and the results take the remainder so the window is filled exactly
  // both sizes put the dropped file and the output formats side by side on the top row (one arrow between them) and the results at full width below. A4's top row is taller:
  // the file's picture is drawn large above its name, and the formats stand in one column, so the page is filled without stacking three equal panels.
  const GX = a4 ? 48 : 64;
  const IH = a4 ? 360 : 188, FH = IH, RH = Y1 - (Y0 + IH + 24);
  const iw = a4 ? 260 : 340, fx = X0 + iw + GX, fw = W - iw - GX;
  const iy = Y0, fy = Y0, ry = Y0 + IH + 24;

  // 1. the dropped file: a dashed drop area, the mark as the image, its name, format and pixel size
  const ts = a4 ? 200 : 88, tY = iy + 48 + (a4 ? 0 : (IH - 48 - 16 - ts) / 2);
  const tX = a4 ? X0 + 20 : X0 + 20 + ts + 16, tYs = a4 ? tY + ts + 16 : tY + ts / 2 - (customer ? 18 : 27), tStep = a4 ? 20 : 18;   // A4: the name sits under the picture; 16:9: beside it
  html += rect(P, { x: X0, y: iy, w: iw, h: IH, bg: R.raised, bd: R.border, r: 10, st: 'border-style:dashed;' })
    + t(P, { id: 'dropped-file', x: X0 + 20, y: iy + 16, size: lab.size, line: lab.line, wt: 600, c: R.text, h: 'Dropped file' })
    + nc(rect(P, { id: 'mark', x: X0 + 20, y: tY, w: ts, h: ts, bg: R.surface, bd: R.border, r: 8, html: `<div class="a lg" style="left:0;top:0;width:${ts}px;height:${ts}px;display:flex;align-items:center;justify-content:center">${th.hooks.mark(Math.round(ts * 0.34), R.text, R.text, 'cv-in')}</div>` }))
    + t(P, { id: 'png', f: 'm', x: tX, y: tYs, size: val.size, line: 18, wt: 400, c: R.text, h: `${file}.png` })
    + t(P, { id: 'png-b', f: 'm', x: tX, y: tYs + tStep, size: val.size, line: 18, wt: 400, c: R.textSoft, h: 'PNG' })
    + (customer ? '' : t(P, { id: 'text-c', f: 'm', x: tX, y: tYs + 2 * tStep, size: val.size, line: 18, wt: 400, c: R.textSoft, h: px }));

  // arrows: file to formats (both layouts), formats to results (A4 only, where the results sit below)
  const arrow = (x, y) => nc(rect(P, { id: 'box', x, y, w: 24, h: 24, html: `<svg width="24" height="24" viewBox="0 0 24 24" style="display:block"><path d="M3 12h17M14 6l6 6-6 6" fill="none" stroke="${R.textSoft}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>` }));
  html += arrow(X0 + iw + (GX - 24) / 2, iy + IH / 2 - 12);

  // 2. the output formats: a 2 x 2 grid of options, three picked, and the Convert button
  const picked = OUTS.filter((o) => o[2]).length, gw = (fw - 40) / 2, rowH = a4 ? 56 : 36, gy = fy + 52;   // A4: one column of four (the block is narrow and tall); 16:9: 2 x 2
  html += rect(P, { x: fx, y: fy, w: fw, h: FH, bg: R.raised, bd: R.border, r: 10 })
    + t(P, { id: 'output-formats', x: fx + 20, y: fy + 16, size: lab.size, line: lab.line, wt: 600, c: R.text, h: 'Output formats' })
    + t(P, { id: 'chosen', right: fx + fw - 20, y: fy + 16, size: lab.size, line: lab.line, wt: 400, c: R.textSoft, h: `${picked} chosen` });
  OUTS.forEach(([name, , on], i) => {
    const cx = a4 ? fx + 20 : fx + 20 + (i % 2) * gw, cy = a4 ? gy + i * rowH : gy + Math.floor(i / 2) * rowH, bx = cx;
    html += rect(P, { x: bx, y: cy + (rowH - 20) / 2, w: 20, h: 20, bg: on ? R.action : R.surface, bd: on ? R.action : R.border, r: 5 })
      + (on ? nc(rect(P, { id: 'box-b', x: bx + 3, y: cy + (rowH - 20) / 2 + 3, w: 14, h: 14, html: `<svg width="14" height="14" viewBox="0 0 14 14" style="display:block"><path d="M2.5 7.4l2.9 2.9 5.6-6" fill="none" stroke="${R.actionLabel}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>` })) : '')
      + t(P, { id: 'text-d', x: bx + 32, y: cy, size: lab.size, line: lab.line, wt: on ? 600 : 500, c: on ? R.text : R.textSoft, h: name, st: mid(rowH) });
  });
  const bw = a4 ? 140 : 132, bh = 40;
  html += rect(P, { x: fx + fw - 20 - bw, y: fy + FH - 16 - bh, w: bw, h: bh, bg: R.action, r: 8 })
    + t(P, { id: 'convert', x: fx + fw - 20 - bw, y: fy + FH - 16 - bh, w: bw, ta: 'center', size: lab.size, line: lab.line, wt: 600, c: R.actionLabel, h: 'Convert', st: mid(bh) });

  // 3. the result list: one row per chosen format, same pixel size, each marked Done in a word, an icon and the success colour
  const rows = OUTS.filter((o) => o[2]), rw = a4 ? Math.floor((RH - 48) / 3) : (RH - 48 - 12) / 3, rx = X0, rwid = W, th2 = a4 ? Math.min(88, rw - 32) : 36;
  html += rect(P, { x: rx, y: ry, w: rwid, h: RH, bg: R.raised, bd: R.border, r: 10 })
    + t(P, { id: 'results', x: rx + 20, y: ry + 16, size: lab.size, line: lab.line, wt: 600, c: R.text, h: 'Results' })
    + t(P, { id: 'files', right: rx + rwid - 20, y: ry + 16, size: lab.size, line: lab.line, wt: 400, c: R.textSoft, h: `${rows.length} files` })
    + rect(P, { x: rx, y: ry + 47, w: rwid, h: 1, bg: R.border, cls: 'hl' });
  rows.forEach(([name, ext], i) => {
    const cy = ry + 48 + i * rw, ty = cy + (rw - th2) / 2, tx0 = rx + 20;
    html += (i ? rect(P, { x: rx + 20, y: cy, w: rwid - 40, h: 1, bg: R.border, cls: 'hl' }) : '')
      + nc(rect(P, { id: 'mark-b', x: tx0, y: ty, w: th2, h: th2, bg: R.surface, bd: R.border, r: 6, html: `<div class="a lg" style="left:0;top:0;width:${th2}px;height:${th2}px;display:flex;align-items:center;justify-content:center">${th.hooks.mark(Math.round(th2 * 0.36), R.text, R.text, 'cv-' + i)}</div>` }));
    if (a4) {
      html += t(P, { fixed: true, f: 'm', x: tx0 + th2 + 16, y: cy + rw / 2 - 19, size: val.size, line: 18, wt: 400, c: R.text, h: `${file}.${ext}` })
        + t(P, { id: 'text-e', f: 'm', x: tx0 + th2 + 16, y: cy + rw / 2 + 1, size: val.size, line: 18, wt: 400, c: R.textSoft, h: customer ? name : `${name}, ${px}` })
        + nc(rect(P, { id: 'box-c', x: rx + rwid - 20 - 70, y: cy + (rw - 16) / 2, w: 16, h: 16, html: tick(R.success, R.surface) }))
        + t(P, { id: 'done', right: rx + rwid - 20, y: cy, size: lab.size, line: lab.line, wt: 500, c: R.text, h: 'Done', st: mid(rw) });
    } else {
      html += t(P, { fixed: true, f: 'm', x: tx0 + th2 + 16, y: cy, size: val.size, line: 18, wt: 400, c: R.text, h: `${file}.${ext}`, st: mid(rw) })
        + t(P, { id: 'text-f', x: rx + 400, y: cy, size: lab.size, line: lab.line, wt: 500, c: R.text, h: name, st: mid(rw) })
        + (customer ? '' : t(P, { id: 'text-g', f: 'm', x: rx + 520, y: cy, size: val.size, line: 18, wt: 400, c: R.textSoft, h: px, st: mid(rw) }))
        + nc(rect(P, { id: 'box-d', x: rx + (customer ? 520 : 720), y: cy + (rw - 16) / 2, w: 16, h: 16, html: tick(R.success, R.surface) }))
        + t(P, { id: 'done-b', x: rx + (customer ? 544 : 744), y: cy, size: lab.size, line: lab.line, wt: 500, c: R.text, h: 'Done', st: mid(rw) })
        + rect(P, { x: rx + rwid - 20 - 96, y: cy + (rw - 28) / 2, w: 96, h: 28, bg: R.surface, bd: R.border, r: 6 })
        + t(P, { id: 'download', x: rx + rwid - 20 - 96, y: cy + (rw - 28) / 2, w: 96, ta: 'center', size: lab.size, line: lab.line, wt: 500, c: R.text, h: 'Download', st: mid(28) });
    }
  });

  return frame(P, html, { ground: 'bone', lit: ['convert'] });
}, 'bone');
