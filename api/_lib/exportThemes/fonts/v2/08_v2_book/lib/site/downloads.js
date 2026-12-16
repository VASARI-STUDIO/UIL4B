// The file list of the Website format (SPEC 2.4): builds every download from v2 theme data and measures the real byte size.
// The engine writers (kitFiles, codePackageFiles in engine/files.js) need an engine ctx (ctx.logo, ctx.faces, loaders) that a v2 theme
// does not have, so they are not imported here. The writers below are small and take the v2 theme directly. A later pass can swap
// them for the engine's where a ctx exists.
// buildDownloads(theme, { edition }) -> { files: { 'assets/..': string | Buffer }, groups, logos }
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { deflateRawSync, crc32 } from 'node:zlib';
import { hex2rgb, oklchText } from '../tones.js';
import { slug } from './facts.js';
import { esc } from '../blocks.js';
import { aiFiles, tokensCss } from './ai-design.js';
import { appFiles } from './appExports.js';
import { sfntOf } from './fontFiles.js';

const UIL4B = import.meta.url;

// A small zip writer: deflate, fixed date, sorted entries, so the same files give the same bytes.
export function zip(files) {
  const names = Object.keys(files).sort(), parts = [], cd = [];
  const time = 0, date = ((2026 - 1980) << 9) | (1 << 5) | 1;
  let off = 0;
  for (const name of names) {
    const raw = typeof files[name] === 'string' ? Buffer.from(files[name], 'utf8') : files[name], comp = deflateRawSync(raw), nm = Buffer.from(name, 'utf8'), crc = crc32(raw) >>> 0;
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8); lh.writeUInt16LE(time, 10); lh.writeUInt16LE(date, 12);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nm.length, 26); lh.writeUInt16LE(0, 28);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10); ch.writeUInt16LE(time, 12); ch.writeUInt16LE(date, 14);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(off, 42);
    parts.push(lh, nm, comp); cd.push(ch, nm); off += lh.length + nm.length + comp.length;
  }
  const cdBuf = Buffer.concat(cd), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(names.length, 8); end.writeUInt16LE(names.length, 10); end.writeUInt32LE(cdBuf.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cdBuf, end]);
}

export const sizeText = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);
const byteLen = (v) => (typeof v === 'string' ? Buffer.byteLength(v) : v.length);

// ---- logos: real SVG files. Text is turned into outlines with opentype.js when the display face is a ttf, otf or woff beside the woff2.
function displayFont(theme) {
  try {
    const fam = /'([^']+)'/.exec(theme.fonts.display)?.[1];
    const f = theme.fonts.files.find((x) => x.family === fam && x.weight === theme.type.displayWeight && !x.style);
    if (!f || theme.type.wordmarkStyle) return null;
    const dir = fileURLToPath(theme.dir), ot = createRequire(UIL4B)('opentype.js');
    for (const ext of ['.ttf', '.otf', '.woff']) {
      try { const b = sfntOf(readFileSync(dir + f.file.replace(/\.[^.]+$/, ext))); if (b) { const font = ot.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); if (!/NaN/.test(setText(font, theme.brand.name + 'Aa', 0, 0, 50).d)) return font; } } catch { /* next */ }
    }
  } catch { /* no outlines: text fallback */ }
  return null;
}

const n2 = (v) => Math.round(v * 100) / 100;
// The text as one path, glyph by glyph. opentype.js's own getPath writes NaN into some glyphs' curves (and kerning can come back
// empty), which breaks the file in an app; here the outline is scaled by hand and a kerning value that is not a number counts as none.
export function setText(font, text, x, y, size, ls = 0) {
  const k = size / font.unitsPerEm, ds = [];
  let at = x, prev = null;
  for (const g of font.stringToGlyphs(text)) {
    if (prev) { const kv = font.getKerningValue(prev, g); if (Number.isFinite(kv)) at += kv * k; }
    const d = g.path.commands.map((c) => { const X = (v) => n2(at + v * k), Y = (v) => n2(y - v * k); return c.type === 'Z' ? 'Z' : c.type === 'Q' ? `Q${X(c.x1)} ${Y(c.y1)} ${X(c.x)} ${Y(c.y)}` : c.type === 'C' ? `C${X(c.x1)} ${Y(c.y1)} ${X(c.x2)} ${Y(c.y2)} ${X(c.x)} ${Y(c.y)}` : `${c.type}${X(c.x)} ${Y(c.y)}`; }).join('');
    if (d) ds.push(d);
    at += (g.advanceWidth || 0) * k + ls; prev = g;
  }
  return { d: ds.join(''), w: at - x };
}
function wordmark(theme, font, text, size, x, boxH, fg) {
  const ls = theme.type.track(size);
  if (!font) return { w: Math.round(text.length * size * 0.56), svg: `<text x="${x}" y="${n2(boxH / 2 + size * 0.35)}" font-family="${theme.fonts.display.replace(/"/g, "'")}" font-size="${size}" font-weight="${theme.type.displayWeight}" letter-spacing="${n2(ls * size)}" fill="${fg}">${esc(text)}</text>` };
  const upm = font.unitsPerEm, A = (font.ascender / upm) * size, D = (-font.descender / upm) * size;
  const base = (boxH - size) / 2 + (size - (A + D)) / 2 + A;
  const { d, w } = setText(font, text, x, base, size, ls);
  return { w, svg: `<path d="${d}" fill="${fg}"/>` };
}

// The monogram draws its letter as <text>; set it as a path in the display face so the file opens without the font. Any <text> left (a
// supplied logo with live text, or no outlines for the face) stays, and the caller treats that logo as not outlined.
const unesc = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');
export function outlineText(svg, font) {
  if (!font) return svg;
  return svg.replace(/<text\b([^>]*)>([^<]*)<\/text>/g, (all, attrs, body) => {
    const a = (k) => new RegExp('\\b' + k + '="([^"]*)"').exec(attrs)?.[1];
    const size = parseFloat(a('font-size')), x = parseFloat(a('x') ?? '0'), y = parseFloat(a('y') ?? '0'), text = unesc(body);
    if (!(size > 0) || !Number.isFinite(x) || !Number.isFinite(y) || a('transform') || a('dy') || a('dx') || /italic|oblique/.test(a('font-style') || '')) return all;
    const ls = parseFloat(a('letter-spacing') || '0') || 0, w = setText(font, text, 0, 0, size, ls).w, anchor = a('text-anchor');
    const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
    const d = setText(font, text, x0, y, size, ls).d;
    return `<path d="${d}" fill="${a('fill') || '#000000'}"/>`;
  });
}
export const hasLiveText = (svg) => /<text\b/i.test(svg);

function logoSvg(theme, font, kind, fg, ac, label) {
  const name = theme.brand.name, H = 64, head = '<?xml version="1.0" encoding="UTF-8"?>\n';
  const sym = theme.hooks.mark(H, fg, ac, 'dl').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  if (kind === 'symbol') return head + outlineText(sym.replace('<svg ', `<svg role="img" aria-label="${esc(label)}" `), font) + '\n';
  const gap = Math.round(H * 0.28), size = kind === 'wordmark' ? Math.round(H * 0.78) : Math.round(H * 0.62), x0 = kind === 'wordmark' ? 0 : H + gap;
  const wm = (() => { try { return wordmark(theme, font, name, size, x0, H, fg); } catch { return wordmark(theme, null, name, size, x0, H, fg); } })(), W = Math.ceil(x0 + wm.w);
  const inner = (kind === 'lockup' ? outlineText(sym, font).replace('<svg ', '<svg x="0" y="0" ').replace(' xmlns="http://www.w3.org/2000/svg"', '') : '') + wm.svg;
  return head + `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(label)}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${inner}</svg>\n`;
}

export function logoFiles(theme) {
  const vg = theme.versionGrounds, font = displayFont(theme), s = slug(theme.brand.name), out = [], files = {};
  for (const kind of ['symbol', 'wordmark', 'lockup']) {
    const seen = new Map();
    for (const g of ['light', 'dark', 'brand']) {
      const fg = vg[g].fg, ac = vg[g].ac || fg, key = fg + '|' + ac;
      if (!seen.has(key)) seen.set(key, { fg, ac, grounds: [] });
      seen.get(key).grounds.push(g);
    }
    for (const v of seen.values()) {
      const K = kind[0].toUpperCase() + kind.slice(1), name = `${K}, ${v.grounds.join(' and ')}`, path = `assets/logo/${s}-${kind}-${v.grounds[0]}.svg`;
      files[path] = logoSvg(theme, font, kind, v.fg, v.ac, `${theme.brand.name} ${name.toLowerCase()}`);
      out.push({ kind, name, path, use: `${K} for ${v.grounds.join(' and ')} grounds` });
    }
  }
  return { files, list: out, outlined: !!font };
}

// ---- colour files
const paletteCss = (theme) => `/* ${theme.brand.name} palette */\n:root {\n${theme.colours.map((c) => `  --${slug(c.name)}: ${c.hex}; /* ${c.role} */`).join('\n')}\n}\n`;
const paletteJson = (theme) => JSON.stringify(theme.colours.map((c) => ({ name: c.name, hex: c.hex, rgb: hex2rgb(c.hex), oklch: `oklch(${oklchText(c.hex)})`, role: c.role, share: c.share })), null, 2) + '\n';
const kebab = (k) => k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
const tokensJson = (theme) => appFiles({ theme })['code/tokens.json'];
const tailwindCss = (theme) => `/* ${theme.brand.name} for Tailwind CSS v4: light values in @theme, dark values on [data-theme="dark"]. */\n@theme {\n${Object.entries(theme.roles.light).map(([k, v]) => `  --color-${kebab(k)}: ${v};`).join('\n')}\n  --font-display: ${theme.fonts.display};\n  --font-sans: ${theme.fonts.body};\n  --font-mono: ${theme.fonts.mono};\n${Object.entries(theme.radius).map(([k, v]) => `  --radius-${kebab(k)}: ${v}px;`).join('\n')}\n}\n[data-theme="dark"] {\n${Object.entries(theme.roles.dark).map(([k, v]) => `  --color-${kebab(k)}: ${v};`).join('\n')}\n}\n`;

export function buildDownloads(theme, { edition = 'pro', bookPdf = false } = {}) {
  const pro = edition === 'pro', s = slug(theme.brand.name), files = {}, B = theme.brand.name;
  const groups = [], row = (g, r) => g.rows.push(r);
  const add = (path, data) => { files[path] = data; return path; };
  const fileRow = (g, name, use, format, path) => row(g, { name, use, format, path, size: byteLen(files[path]) });
  const missing = (g, name, use, format) => row(g, { name, use, format, missing: true });

  // The book: the browser prints it (SPEC 9.1 default). Where the export holds the book as a PDF file (bookPdf), the print row is left out.
  if (!bookPdf) {
    const book = { name: 'The guidelines', rows: [] };
    row(book, { name: 'Print the guidelines', use: 'Every page, 16:9, from your browser\'s print dialog', format: 'PDF', print: true });
    groups.push(book);
  }

  // Logo
  const lg = logoFiles(theme), logo = { name: 'Logo', rows: [] };
  for (const [p, d] of Object.entries(lg.files)) add(p, d);
  for (const l of lg.list) fileRow(logo, l.name, l.use, 'SVG', l.path);
  groups.push(logo);

  // Desktop fonts: the TTF beside each web font, where there is one
  const dirF = fileURLToPath(theme.dir), desktop = { ttf: [], notShipped: [] };
  let figma = null;
  for (const f of theme.fonts.files) {
    const ttfPath = f.file.replace(/\.[^.]+$/, '.ttf'), ttfName = ttfPath.split('/').pop();
    let bytes = null;
    try { bytes = sfntOf(readFileSync(dirF + ttfPath)); } catch { /* none beside it */ }
    if (bytes) { if (!desktop.ttf.some((x) => x.file === ttfName)) desktop.ttf.push({ family: f.family, file: ttfName, bytes }); } else if (!desktop.notShipped.includes(f.family)) desktop.notShipped.push(f.family);
  }
  desktop.notShipped = desktop.notShipped.filter((x) => !desktop.ttf.some((t) => t.family === x));
  const app = appFiles({ theme, ttf: desktop.ttf, notShipped: desktop.notShipped, notes: [] });

  // Colour: the grouped ASE is in every edition; the ACO and the Figma files are Pro
  const col = { name: 'Colour', rows: [] };
  fileRow(col, 'Palette, CSS', 'The brand colours as custom properties', 'CSS', add(`assets/colour/${s}-palette.css`, paletteCss(theme)));
  fileRow(col, 'Palette, JSON', 'Name, hex, RGB and OKLCH for each colour', 'JSON', add(`assets/colour/${s}-palette.json`, paletteJson(theme)));
  fileRow(col, 'Palette, ASE', 'Swatches for Adobe apps and Affinity, in groups: brand, roles light and dark, tints, and CMYK. The CMYK values are a starting conversion, not a press proof; your printer should match them against their own profile', 'ASE', add(`assets/colour/${s}-palette.ase`, app[`adobe/${s}-palette.ase`]));
  if (pro) {
    fileRow(col, 'Palette, ACO', 'Swatches for Photoshop, with names', 'ACO', add(`assets/colour/${s}-palette.aco`, app[`adobe/${s}-palette.aco`]));
    fileRow(col, 'tokens.css', 'Every colour role, light and dark, plus type and radii', 'CSS', add('assets/colour/tokens.css', tokensCss(theme)));
    fileRow(col, 'tokens.json', 'The same values as data, for code', 'JSON', add('assets/colour/tokens.json', tokensJson(theme)));
    fileRow(col, 'tailwind.css', 'The same values as a Tailwind v4 theme', 'CSS', add('assets/colour/tailwind.css', tailwindCss(theme)));
    figma = { name: 'Figma', sub: "Variables for Figma's own import: primitives, then light and dark.", rows: [] };
    for (const [n, use, f] of [['primitives.tokens.json', 'Colours, spacing, radius and type as variables', 'JSON'], ['light.tokens.json', 'Colour roles, light mode, pointing at the primitives', 'JSON'], ['dark.tokens.json', 'Colour roles, dark mode', 'JSON'], ['tokens-studio.json', 'For the Tokens Studio plugin, with text styles', 'JSON'], ['HOW-TO-figma.txt', 'Four steps to import', 'TXT']]) fileRow(figma, n, use, f, add(`assets/figma/${n}`, app[`figma/${n}`]));
  }
  groups.push(col);

  // Type: the font files the Book itself embeds, and the licence
  const type = { name: 'Type', rows: [] }, dir = fileURLToPath(theme.dir), fontUse = (f) => { const wn = (theme.weightNames || []).find(([w]) => w === f.weight), info = (theme.faceInfo || []).find((i) => i.family === f.family); return [wn ? wn[1] : `Weight ${f.weight}`, info ? info.role.charAt(0).toLowerCase() + info.role.slice(1) : ''].filter(Boolean).join(', '); };
  for (const f of theme.fonts.files) {
    const base = f.file.split('/').pop();
    fileRow(type, `${f.family} ${f.weight}`, fontUse(f), base.split('.').pop().toUpperCase(), add(`assets/fonts/${base}`, readFileSync(dir + f.file)));
  }
  try {
    const fdir = dir + theme.fonts.files[0].file.split('/').slice(0, -1).join('/') + '/';
    const ofl = readdirSync(fdir).filter((x) => /OFL.*\.txt$/i.test(x)).sort();
    if (ofl.length) fileRow(type, 'OFL.txt', 'The open font licence for these files', 'TXT', add('assets/fonts/OFL.txt', ofl.map((x) => readFileSync(fdir + x, 'utf8').trim()).join('\n\n----\n\n') + '\n'));
  } catch { /* no licence file beside the fonts */ }
  for (const f of desktop.ttf) fileRow(type, f.file, 'Install this one on your computer', 'TTF', add(`assets/fonts/desktop/${f.file}`, f.bytes));
  fileRow(type, 'INSTALL FONTS FIRST.txt', 'How to install the fonts before opening the other files', 'TXT', add('assets/INSTALL FONTS FIRST.txt', app['INSTALL FONTS FIRST.txt']));
  groups.push(type);
  if (figma) groups.push(figma);

  // Design system for AI (Pro only)
  if (pro) {
    const ai = aiFiles(theme), g = { name: 'Design system for AI tools', sub: `A DESIGN.md and an agent skill (Claude), so an AI agent builds in ${B}'s colours, type and voice.`, rows: [] };
    fileRow(g, 'DESIGN.md', 'The whole system as one readable file', 'MD', add('assets/ai/DESIGN.md', ai.design));
    fileRow(g, 'Agent skill (Claude)', 'A skill folder: SKILL.md, DESIGN.md and tokens.css, zipped', 'ZIP', add(`assets/ai/${s}-design-skill.zip`, zip(ai.skill)));
    groups.push(g);
  }

  // Everything: one zip of every file above
  const all = {}; for (const [p, d] of Object.entries(files)) all[`${s}-visual-guidelines/${p.replace(/^assets\//, '')}`] = d;
  const every = { name: 'Everything', rows: [] };
  fileRow(every, 'Everything, zipped', 'Every file on this page in one folder', 'ZIP', add(`assets/${s}-everything.zip`, zip(all)));
  every.rows[0].primary = true; groups.unshift(every);

  return { files, groups, logos: lg.list, outlined: lg.outlined };
}
