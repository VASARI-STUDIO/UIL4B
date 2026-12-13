// Toolbook Pro batch 6, Files: files (p29, replaces the retired converter page), plus overrides for the KEEP pages that needed a fix against the new foot nav.
// Each is PAGES[id] = fn; pages.js spreads PAGES over the placeholders, so this file is the only one the Files batch owns.
// files lists what the download really holds. It mirrors the manifest in 08_v2_book/lib/site/downloads.js (buildDownloads): same names, same editions, same ground dedupe.
// A customer's book gets their own name in the file names (slug of th.brand.name) and prints no sizes and no invented files.
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tx, t, rect, esc, sc, frame, page, CONTENT_TOP, C, DEVICE } from './tokens.js';
import { faceFor, measure } from '../../08_v2_book/lib/brand/fit.js';

export const PAGES = {};
const geo = (g) => { const k = g.a4 ? 'a4' : 'wide'; return { a4: g.a4, M: g.margin, top: DEVICE.top[k], y0: CONTENT_TOP(g), yEnd: DEVICE.liveBottom[k] }; };

// ---- the manifest. free is the Free edition (no ASE, tokens, Tailwind or AI files); the zip name and the logo, palette and AI file names carry the brand's slug.
const slugOf = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export function exportManifest(th, free) {
  const s = slugOf(th.brand.name), vg = th.versionGrounds, groups = [];
  // logo: one SVG per kind and per distinct ink; grounds that share inks share a file, named for the first of them
  const logo = ['symbol', 'wordmark', 'lockup'].map((kind) => {
    const seen = new Map();
    for (const gr of ['light', 'dark', 'brand']) { const key = vg[gr].fg + '|' + (vg[gr].ac || vg[gr].fg); if (!seen.has(key)) seen.set(key, gr); }
    const gs = [...seen.values()];
    return { name: gs.length > 1 ? `${s}-${kind}-{${gs.join(',')}}.svg` : `${s}-${kind}-${gs[0]}.svg`,
      use: { symbol: 'The mark on its own', wordmark: 'The name on its own', lockup: 'The mark and the name together' }[kind] };
  });
  groups.push({ dir: 'logo', note: 'Vector logos for each ground', files: logo });
  const col = [{ name: `${s}-palette.css`, use: 'The brand colours as custom properties' }, { name: `${s}-palette.json`, use: 'Name, hex, RGB and OKLCH for each colour' }];
  if (!free) col.push({ name: `${s}-palette.ase`, use: 'Swatches for Adobe apps' }, { name: 'tokens.css', use: 'Every colour role, light and dark, plus type and radii' },
    { name: 'tokens.json', use: 'The same values as data' }, { name: 'tailwind.css', use: 'The same values as a Tailwind v4 theme' });
  groups.push({ dir: 'colour', note: free ? 'The palette as CSS and JSON' : 'The palette and the colour tokens', files: col });
  const fonts = (th.fonts.files || []).map((f) => ({ name: f.file.split('/').pop(), use: 'Font file for installing or embedding' }));
  let ofl = false;
  try {
    const fdir = fileURLToPath(th.dir) + th.fonts.files[0].file.split('/').slice(0, -1).join('/') + '/';
    ofl = readdirSync(fdir).some((x) => /OFL.*\.txt$/i.test(x));
  } catch { /* no licence file beside the fonts */ }
  if (ofl) fonts.push({ name: 'OFL.txt', use: 'The open font licence for these files' });
  groups.push({ dir: 'fonts', note: ofl ? 'The font files and their licence' : 'The font files', files: fonts });
  if (!free) groups.push({ dir: 'ai', note: 'For an AI agent that builds in the brand', files: [{ name: 'DESIGN.md', use: 'The whole system as one readable file' },
    { name: `${s}-design-skill.zip`, use: 'A Claude skill folder: SKILL.md, DESIGN.md and tokens.css, zipped' }] });
  return { slug: s, zip: `${s}-everything.zip`, groups };
}

const GLYPH = {
  folder: 'M2 4.5A1.5 1.5 0 0 1 3.5 3H6l1.5 1.5h5A1.5 1.5 0 0 1 14 6v6a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 12z',
  file: 'M4 2h5l3 3v8.5a.5.5 0 0 1-.5.5h-7a.5.5 0 0 1-.5-.5v-11a.5.5 0 0 1 .5-.5zM9 2v3h3',
  down: 'M8 2.5v8M4.5 7.5 8 11l3.5-3.5M3 13.5h10',
};
const glyph = (P, kind, c, x, y) => rect(P, { x, y, w: 16, h: 16, st: 'line-height:0;', html: `<svg style="display:block" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="${c}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${GLYPH[kind]}"/></svg>` });

// ---- files (p29): the download as a file tree. The zip and the print command sit on top as the two ways in; under them the folders the zip opens to, each file with what it is for.
PAGES.files = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g), lab = sc(g, 'label'), man = exportManifest(th, !!ctx.free), mono = faceFor(th, 'mono', 400), body = faceFor(th, 'body', 400);
  const wm = (s) => measure(s, mono, lab.size, 0), wb = (s) => measure(s, body, lab.size, 0);
  const HEAD = 28, GAP = 14, pad = 20, TICK = 24, TXT = 48, topH = 56;
  let s = tx(P, 'title', { x: M, y: top, w: g.inner, c: C.ink, h: ctx.title });

  // the two ways in: the zip (dark band) and the print command
  const nm = (x, y, w, h, c) => t(P, { f: 'm', x, y, w, size: lab.size, line: lab.line, wt: 400, c, h, st: 'white-space:nowrap;' });
  const zipW = a4 ? g.inner : Math.floor(g.inner * 0.62), prW = a4 ? g.inner : g.inner - zipW - 12, prX = a4 ? M : M + zipW + 12, prY = a4 ? y0 + topH + 8 : y0;
  s += rect(P, { x: M, y: y0, w: zipW, h: topH, bg: C.ink, r: 10 }) + glyph(P, 'down', C.darkText, M + 16, y0 + topH / 2 - 8)
    + nm(M + TXT, y0 + 10, zipW - TXT - 12, man.zip, C.darkText)
    + t(P, { x: M + TXT, y: y0 + 10 + lab.line, w: zipW - TXT - 12, size: lab.size, line: lab.line, wt: 400, c: C.darkSec, h: 'Every file below, in one download' });
  s += rect(P, { x: prX, y: prY, w: prW, h: topH, bg: C.white, bd: C.hair, r: 10 }) + glyph(P, 'file', C.ink, prX + 16, prY + topH / 2 - 8)
    + t(P, { x: prX + TXT, y: prY + 10, w: prW - TXT - 12, size: lab.size, line: lab.line, wt: 600, c: C.ink, h: 'Print the book' })
    + t(P, { x: prX + TXT, y: prY + 10 + lab.line, w: prW - TXT - 12, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: 'The whole book as a PDF, from the print dialog' });

  // the tree panel
  const py = (a4 ? prY + topH : y0 + topH) + 16, ph = yEnd - py;
  s += rect(P, { x: M, y: py, w: g.inner, h: ph, bg: C.white, bd: C.hair, r: 12 });
  const cols = [];
  if (a4) cols.push(man.groups);
  else {   // two columns: the split (groups keep their own order, the first always opens the left column) where the longer column is shortest
    const gs = man.groups, n = (gr) => 1 + gr.files.length;
    let best = null;
    for (let m = 1; m < (1 << gs.length) - 1; m += 2) {
      const A = gs.filter((_, i) => m & (1 << i)), B = gs.filter((_, i) => !(m & (1 << i))), ha = A.reduce((x, y) => x + n(y), 0), hb = B.reduce((x, y) => x + n(y), 0);
      if (!best || Math.max(ha, hb) < best.max || (Math.max(ha, hb) === best.max && Math.abs(ha - hb) < best.diff)) best = { max: Math.max(ha, hb), diff: Math.abs(ha - hb), A, B };
    }
    cols.push(best.A, best.B);
  }
  const colW = (g.inner - 2 * pad - (cols.length - 1) * 24) / cols.length, textW = colW - TXT;
  // inline (name left, use beside it) only where every name and use fits on one line; otherwise the use sits under the name
  const all = man.groups.flatMap((x) => x.files), nameW = Math.max(...all.map((f) => wm(f.name))) + 1, useW = Math.max(...all.map((f) => wb(f.use))) + 1;
  // the row pitch grows to fill the panel, within a range that keeps rows reading as rows
  const avail = ph - 2 * 16;
  const heightOf = (cs, rh) => Math.max(...cs.map((c) => c.reduce((a, gr) => a + HEAD + gr.files.length * rh, 0) + GAP * (c.length - 1)));
  // inline only when it fits on one line and still fills most of the panel; a short list reads better with the use under the name and a looser pitch
  const inline = a4 && nameW + 28 + useW <= textW && heightOf(cols, 38) >= 0.85 * avail, stack = !inline;
  const lo = stack ? 38 : 26, hi = stack ? 62 : 38;
  let rh = lo; for (let r = lo; r <= hi; r++) if (heightOf(cols, r) <= avail) rh = r;
  const dirW = Math.max(...man.groups.map((x) => wm(x.dir + '/')));
  cols.forEach((c, ci) => {
    const x0 = M + pad + ci * (colW + 24); let y = py + 16;
    c.forEach((gr, gi) => {
      s += glyph(P, 'folder', C.ink, x0, y + (HEAD - 16) / 2)
        + nm(x0 + 24, y + (HEAD - lab.line) / 2, dirW + 4, gr.dir + '/', C.ink)
        + t(P, { x: x0 + 24 + dirW + 12, y: y + (HEAD - lab.line) / 2, w: colW - 24 - dirW - 12, size: lab.size, line: lab.line, wt: 500, c: C.t1, h: gr.note });
      const lineY = (i) => y + HEAD + i * rh + (stack ? 0 : (rh - lab.line) / 2) + lab.line / 2;   // the centre of file i's name line
      s += rect(P, { x: x0 + 8, y: y + HEAD - 2, w: 1, h: lineY(gr.files.length - 1) - (y + HEAD - 2), bg: C.edge, cls: 'hl' });
      gr.files.forEach((f, i) => {
        const cy = lineY(i), ny = cy - lab.line / 2;
        s += rect(P, { x: x0 + 8, y: cy, w: TICK - 8, h: 1, bg: C.edge, cls: 'hl' }) + glyph(P, 'file', C.t1, x0 + TICK, cy - 8)
          + nm(x0 + TXT, ny, nameW, f.name, C.ink)
          + (stack ? t(P, { x: x0 + TXT, y: ny + lab.line, w: textW, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: f.use })
            : t(P, { x: x0 + TXT + nameW + 28, y: ny, w: textW - nameW - 28, size: lab.size, line: lab.line, wt: 400, c: C.t1, h: f.use }));
      });
      y += HEAD + gr.files.length * rh + GAP;
    });
  });
  return frame(P, s, { ground: 'bone' });
});

// ---- contact (p30): the placeholder drew only a headline. One line of what to ask and whom, then the ways to reach them set large at the foot, on the accent ground.
// The sample book prints its real details (site, support address, no phone); a customer's book prints th.brand's own and nothing else.
const SAMPLE_CONTACT = { email: 'support@uil4b.com', site: 'uil4b.com' };
PAGES.contact = page((P, g, ctx, th) => {
  const { a4, M, top, y0, yEnd } = geo(g), lab = sc(g, 'label'), lead = sc(g, 'lead'), big = sc(g, 'title'), own = !!th.source, b = th.brand;
  const rows = [['Email', own ? b.email : SAMPLE_CONTACT.email], ['Site', own ? b.site : SAMPLE_CONTACT.site], ['Phone', own ? b.phone : '']].filter((r) => r[1]);
  const who = own ? [b.contactName, b.contactRole].filter(Boolean).join(', ') : 'UI L4B, Support';
  const mono = faceFor(th, 'mono', 400), labW = a4 ? 0 : 160, valW = g.inner - labW;
  const fits = (v) => measure(v, mono, big.size, 0) <= valW;
  const vs = rows.every((r) => fits(r[1])) ? big : lead;   // a very long address drops to the lead size rather than wrap
  const rowH = vs === big ? (a4 ? 144 : 112) : 80, inkOn = C.accentInk, ask = own ? `If something in this book is unclear, ask ${who}.` : 'If something in this book is unclear, write to the UI L4B support team.', askW = a4 ? g.inner : 620;
  let s = tx(P, 'title', { x: M, y: top, w: g.inner, c: inkOn, h: ctx.title });
  const askLines = Math.ceil(measure(ask, faceFor(th, "body", 400), lead.size, 0) / askW), blockH = askLines * lead.line + 48 + rows.length * rowH, by = y0 + Math.max(0, (yEnd - y0 - blockH) / 2);
  s += t(P, { x: M, y: by, w: askW, size: lead.size, line: lead.line, wt: 400, c: inkOn, bal: true, h: ask });
  const y1 = by + askLines * lead.line + 48;   // the ways to reach them, under the ask, the whole block centred in the space below the title
  rows.forEach(([label, value], i) => {
    const y = y1 + i * rowH;
    s += rect(P, { x: M, y, w: g.inner, h: 1, bg: inkOn, cls: 'hl', st: 'opacity:.45;' });
    if (a4) s += t(P, { x: M, y: y + 28, size: lab.size, line: lab.line, wt: 500, c: inkOn, h: label })
      + t(P, { f: 'm', x: M, y: y + 28 + lab.line + 8, w: g.inner, size: vs.size, line: vs.line, wt: 400, c: inkOn, h: value, st: 'white-space:nowrap;' });
    else s += t(P, { x: M, y: y + (rowH - lab.line) / 2, size: lab.size, line: lab.line, wt: 500, c: inkOn, h: label })
      + t(P, { f: 'm', x: M + labW, y: y + (rowH - vs.line) / 2, w: valW, size: vs.size, line: vs.line, wt: 400, c: inkOn, h: value, st: 'white-space:nowrap;' });
  });
  return frame(P, s, { ground: 'accent' });
}, 'accent');
