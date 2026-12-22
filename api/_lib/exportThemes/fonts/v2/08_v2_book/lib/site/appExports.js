// The files a design app opens, written from a v2 theme (the data the kit pages already draw from): Figma variables (W3C design
// tokens), Tokens Studio, an Adobe ASE with groups, an Adobe ACO, the install note for the desktop fonts and the README.
//   appFiles({ theme, ttf, notShipped, edition }) -> { 'figma/primitives.tokens.json': string, 'adobe/x.ase': Buffer, ... }
// Paths are relative to the kit folder. Nothing here reads the disk: the caller finds the TTF files and passes them in.
import { hex2rgb, cmykText } from '../tones.js';
import { slug } from './facts.js';

const HEX6 = /^#[0-9a-f]{6}$/i;
const kebab = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'x';
const human = (k) => { const s = String(k).replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };
const round4 = (v) => Math.round(v * 10000) / 10000;
const WEIGHT_KEY = { 100: 'thin', 200: 'extra-light', 300: 'light', 400: 'regular', 500: 'medium', 600: 'semibold', 700: 'bold', 800: 'extra-bold', 900: 'black' };
const SPACE = [4, 8, 12, 16, 24, 32, 48, 64];
const TINTS = [80, 60, 40, 20];
const GOOGLE = (family) => `https://fonts.google.com/specimen/${encodeURIComponent(family).replace(/%20/g, '+')}`;

// ---- the model: every colour, role and type step both file families draw from -------------------------------------------------
export function appModel(theme) {
  const brand = [], seen = new Set();
  for (const c of theme.colours || []) {
    if (!c || !HEX6.test(c.hex)) continue;
    let key = kebab(c.name), n = 1;
    while (seen.has(key)) { n += 1; key = `${kebab(c.name)}-${n}`; }
    seen.add(key);
    brand.push({ key, name: String(c.name), hex: c.hex.toUpperCase(), cmyk: Array.isArray(c.cmyk) && c.cmyk.length === 4 && c.cmyk.every((v) => Number.isFinite(v) && v >= 0 && v <= 100) ? c.cmyk : cmykText(c.hex).split(' ').map(Number) });  // a theme's own CMYK wins; else the plain sRGB conversion (a starting point, not a press proof)
  }
  const mix = (hex, pct) => '#' + hex2rgb(hex).map((v) => Math.round(255 - (255 - v) * (pct / 100)).toString(16).padStart(2, '0')).join('').toUpperCase();
  // a project's own ramps, step for step; a kit's sample brand has none, so it takes plain mixes with white
  const ramps = (theme.source?.tintRamps || []).map((r) => ({ key: brand.find((c) => c.hex === r.of)?.key || kebab(r.name), name: r.name, of: r.of, steps: r.steps }));
  const tints = ramps.length ? ramps.flatMap((r) => r.steps.map((s) => ({ key: `${r.key}-${s.step}`, name: `${r.name} ${s.step}`, hex: s.hex })))
    : brand.flatMap((c) => TINTS.map((p) => ({ key: `${c.key}-${p}`, name: `${c.name} ${p}`, hex: mix(c.hex, p) })));
  // the status colours the person chose, as chosen; the roles hold the step of each that reads as text on the mode's surfaces
  const status = theme.status ? [['success', 'Success', 'success'], ['warning', 'Warning', 'warning'], ['error', 'Error', 'danger'], ['information', 'Information', 'info']].map(([key, name, k]) => ({ key, name, hex: String(theme.status.light[k].base).toUpperCase() })) : [];
  const roles = {};
  for (const mode of ['light', 'dark']) {
    roles[mode] = Object.entries(theme.roles?.[mode] || {}).filter(([, v]) => typeof v === 'string' && HEX6.test(v)).map(([k, v]) => ({ key: kebab(k), name: human(k), hex: v.toUpperCase() }));
  }
  // every distinct colour once, named: a brand colour first, then a tint, then a plain shade named by its hex
  const prim = new Map();
  for (const [group, list] of [['brand', brand], ['tint', tints], ['status', status]]) for (const c of list) if (!prim.has(c.hex)) prim.set(c.hex, { path: `color.${group}.${c.key}`, hex: c.hex });
  const all = [...brand.map((c) => ['brand', c]), ...tints.map((c) => ['tint', c]), ...status.map((c) => ['status', c])];
  for (const mode of ['light', 'dark']) for (const r of roles[mode]) if (!prim.has(r.hex)) prim.set(r.hex, { path: `color.shade.${r.hex.slice(1).toLowerCase()}`, hex: r.hex });
  const fam = (css) => /'([^']+)'/.exec(String(css))?.[1] || String(css || '').split(',')[0].replace(/['"]/g, '').trim();
  const families = { display: fam(theme.fonts?.display), body: fam(theme.fonts?.body), mono: fam(theme.fonts?.mono) };
  const steps = (theme.uiType || []).filter((s) => s && Number.isFinite(s.size)).map((s) => ({ key: kebab(s.name), name: String(s.name), size: s.size, line: Number.isFinite(s.line) ? s.line : s.size, weight: Number.isFinite(s.weight) ? s.weight : 400, role: s.f === 'd' ? 'display' : s.f === 'm' ? 'mono' : 'body', ...(Number.isFinite(s.ls) ? { ls: s.ls } : {}) }));
  const weights = [...new Set([...steps.map((s) => s.weight), 400])].sort((a, b) => a - b).map((w) => ({ w, key: WEIGHT_KEY[w] || `w${w}` }));
  const radius = Object.entries(theme.radius || {}).filter(([, v]) => Number.isFinite(v)).map(([k, v]) => ({ key: kebab(k), value: v }));
  return { brand, ramps, tints, status, roles, prim, all, families, steps, weights, radius };
}

// ---- Figma: W3C design tokens (DTCG), one file per mode ----------------------------------------------------------------------
const colour = (hex) => ({ colorSpace: 'srgb', components: hex2rgb(hex).map((v) => round4(v / 255)), alpha: 1, hex: hex.toUpperCase() });
const tok = (type, value, description) => ({ $type: type, $value: value, ...(description ? { $description: description } : {}) });
const put = (root, path, leaf) => { let o = root; const parts = path.split('.'); parts.slice(0, -1).forEach((p) => { o = o[p] ||= {}; }); o[parts.at(-1)] = leaf; };

export function figmaFiles(model, name) {
  const P = {}, ref = (hex) => `{${model.prim.get(hex).path}}`;
  for (const [g, c] of model.all) put(P, `color.${g}.${c.key}`, tok('color', colour(c.hex)));
  for (const { path, hex } of model.prim.values()) if (path.startsWith('color.shade.')) put(P, path, tok('color', colour(hex)));
  for (const v of SPACE) put(P, `space.${v}`, tok('number', v));
  for (const r of model.radius) put(P, `radius.${r.key}`, tok('number', r.value));
  for (const [role, family] of Object.entries(model.families)) if (family) put(P, `font.family.${role}`, tok('fontFamily', family));
  for (const { w, key } of model.weights) put(P, `font.weight.${key}`, tok('fontWeight', w));
  for (const s of model.steps) { put(P, `font.size.${s.key}`, tok('number', s.size)); put(P, `font.line.${s.key}`, tok('number', s.line)); }
  const mode = (m) => { const o = {}; for (const r of model.roles[m]) put(o, `color.role.${r.key}`, tok('color', ref(r.hex))); return o; };
  const wrap = (o, what) => ({ $description: `${name}: ${what}`, ...o });
  return {
    'figma/primitives.tokens.json': JSON.stringify(wrap(P, 'colours, spacing, radius and type'), null, 2) + '\n',
    'figma/light.tokens.json': JSON.stringify(wrap(mode('light'), 'colour roles, light mode'), null, 2) + '\n',
    'figma/dark.tokens.json': JSON.stringify(wrap(mode('dark'), 'colour roles, dark mode'), null, 2) + '\n',
  };
}

// ---- Tokens Studio: the same values, with each type step as a text style ------------------------------------------------------
export function tokensStudioFile(model, name) {
  const t = (type, value) => ({ value: String(value), type });
  const prim = {};
  for (const [g, c] of model.all) put(prim, `color.${g}.${c.key}`, t('color', c.hex));
  for (const { path, hex } of model.prim.values()) if (path.startsWith('color.shade.')) put(prim, path, t('color', hex));
  for (const v of SPACE) put(prim, `space.${v}`, t('spacing', v));
  for (const r of model.radius) put(prim, `radius.${r.key}`, t('borderRadius', r.value));
  for (const [role, family] of Object.entries(model.families)) if (family) put(prim, `font.family.${role}`, t('fontFamilies', family));
  for (const { w, key } of model.weights) put(prim, `font.weight.${key}`, t('fontWeights', w));
  for (const s of model.steps) { put(prim, `font.size.${s.key}`, t('fontSizes', s.size)); put(prim, `font.line.${s.key}`, t('lineHeights', s.line)); }
  const mode = (m) => { const o = {}; for (const r of model.roles[m]) put(o, `color.role.${r.key}`, t('color', `{${model.prim.get(r.hex).path}}`)); return o; };
  const wkey = (w) => model.weights.find((x) => x.w === w)?.key;
  const text = {};
  for (const s of model.steps) text[s.key] = { value: { fontFamily: `{font.family.${s.role}}`, fontWeight: `{font.weight.${wkey(s.weight)}}`, fontSize: `{font.size.${s.key}}`, lineHeight: `{font.line.${s.key}}`, ...(s.ls ? { letterSpacing: `${Math.round(s.ls * 1000) / 10}%` } : {}) }, type: 'typography' };
  const theme = (id, label, modeSet) => ({ id, name: label, selectedTokenSets: { primitives: 'source', text: 'enabled', [modeSet]: 'enabled' } });
  return JSON.stringify({ primitives: prim, light: mode('light'), dark: mode('dark'), text, $themes: [theme(`${slug(name)}-light`, 'Light', 'light'), theme(`${slug(name)}-dark`, 'Dark', 'dark')], $metadata: { tokenSetOrder: ['primitives', 'light', 'dark', 'text'] } }, null, 2) + '\n';
}

// ---- Adobe: ASE (grouped) and ACO (v1 then v2, named) ------------------------------------------------------------------------
const utf16 = (s) => Buffer.from(s + '\0', 'utf16le').swap16();
function block(type, body) { const h = Buffer.alloc(6); h.writeUInt16BE(type, 0); h.writeUInt32BE(body.length, 2); return Buffer.concat([h, body]); }
const nameField = (s) => { const n = utf16(s), l = Buffer.alloc(2); l.writeUInt16BE(s.length + 1, 0); return Buffer.concat([l, n]); };

/** groups: [{ name, colours: [{ name, hex } | { name, cmyk: [c, m, y, k] }] }]. Colour type 2 = normal. */
export function aseBuild(groups) {
  const blocks = [];
  for (const g of groups) {
    blocks.push(block(0xC001, nameField(g.name)));
    for (const c of g.colours) {
      const cm = Array.isArray(c.cmyk), vals = cm ? c.cmyk.map((v) => v / 100) : hex2rgb(c.hex).map((v) => v / 255);
      const f = Buffer.alloc(vals.length * 4); vals.forEach((v, i) => f.writeFloatBE(v, i * 4));
      const t = Buffer.alloc(2); t.writeUInt16BE(2, 0);
      blocks.push(block(0x0001, Buffer.concat([nameField(c.name), Buffer.from(cm ? 'CMYK' : 'RGB ', 'ascii'), f, t])));
    }
    blocks.push(block(0xC002, Buffer.alloc(0)));
  }
  const head = Buffer.alloc(12); head.write('ASEF', 0, 'ascii'); head.writeUInt16BE(1, 4); head.writeUInt16BE(0, 6); head.writeUInt32BE(blocks.length, 8);
  return Buffer.concat([head, ...blocks]);
}

/** entries: [{ name, hex }]. Photoshop reads the v2 section for names and older readers the v1 section. RGB only (colour space 0). */
export function acoBuild(entries) {
  const px = (hex) => { const b = Buffer.alloc(10); b.writeUInt16BE(0, 0); hex2rgb(hex).forEach((v, i) => b.writeUInt16BE(v * 257, 2 + i * 2)); return b; };
  const head = (v) => { const b = Buffer.alloc(4); b.writeUInt16BE(v, 0); b.writeUInt16BE(entries.length, 2); return b; };
  const v1 = Buffer.concat([head(1), ...entries.map((e) => px(e.hex))]);
  const v2 = Buffer.concat([head(2), ...entries.map((e) => { const l = Buffer.alloc(4); l.writeUInt32BE(e.name.length + 1, 0); return Buffer.concat([px(e.hex), l, utf16(e.name)]); })]);
  return Buffer.concat([v1, v2]);
}

export function adobeFiles(model, name) {
  const s = slug(name);
  const groups = [
    { name: 'Brand', colours: model.brand.map((c) => ({ name: c.name, hex: c.hex })) },
    { name: 'Roles light', colours: model.roles.light.map((r) => ({ name: r.name, hex: r.hex })) },
    { name: 'Roles dark', colours: model.roles.dark.map((r) => ({ name: r.name, hex: r.hex })) },
    { name: 'Tints', colours: model.tints.map((c) => ({ name: c.name, hex: c.hex })) },
    { name: 'Status', colours: model.status.map((c) => ({ name: c.name, hex: c.hex })) },
  ].filter((g) => g.colours.length);
  const cm = model.brand.filter((c) => c.cmyk);
  if (cm.length) groups.push({ name: 'CMYK', colours: cm.map((c) => ({ name: `${c.name} CMYK`, cmyk: c.cmyk })) });
  const flat = [];
  for (const g of groups) for (const c of g.colours) if (c.hex) flat.push({ name: g.name === 'Brand' ? c.name : `${g.name}: ${c.name}`, hex: c.hex });
  return { [`adobe/${s}-palette.ase`]: aseBuild(groups), [`adobe/${s}-palette.aco`]: acoBuild(flat) };
}

// ---- the old code-friendly tokens.json, kept for code users -------------------------------------------------------------------
// `full` adds the groups the app files hold (brand colours, tint ramps, status colours) to the roles, fonts and type.
export function codeTokensJson(theme, model = appModel(theme), full = true) {
  const flat = (list) => Object.fromEntries(list.map((c) => [c.key, c.hex]));
  return JSON.stringify({ colour: { ...(full ? { brand: flat(model.brand) } : {}), ...(full && model.ramps.length ? { tint: Object.fromEntries(model.ramps.map((r) => [r.key, Object.fromEntries(r.steps.map((s) => [s.step, s.hex]))])) } : {}), ...(full && model.status.length ? { status: flat(model.status) } : {}), light: theme.roles.light, dark: theme.roles.dark }, font: theme.fonts.display === theme.fonts.body ? { body: theme.fonts.body, mono: theme.fonts.mono } : { display: theme.fonts.display, body: theme.fonts.body, mono: theme.fonts.mono }, radius: theme.radius, type: (theme.uiType || []).map(({ name, size, line, weight }) => ({ name, size, line, weight })) }, null, 2) + '\n';
}

// ---- words ------------------------------------------------------------------------------------------------------------------
export function howToFigma(name) {
  return `Use ${name}'s colours, spacing and type as Figma variables
${'='.repeat(40)}

1. Open a Figma design file. In the Local variables panel, choose Import (the arrow icon).
2. Choose the three files in this folder, primitives.tokens.json first, then light.tokens.json and dark.tokens.json.
3. Figma makes the variables from the files. The role colours (surface, text, action and so on) point at the primitives, so changing a
   primitive changes every role that uses it. Light and dark are two modes of the same role colours.
4. Install the fonts first (see INSTALL FONTS FIRST.txt at the top of this kit), so text shows in the right typeface.

Text styles: tokens-studio.json is for the free Tokens Studio for Figma plugin. Open the plugin, choose Settings, Load from file, and pick
tokens-studio.json. It holds every type step as a text style, with the light and dark themes.

The files follow the W3C Design Tokens format. Spacing, radius and type sizes are numbers in pixels.
`;
}

export function installFonts({ name, ttf, notShipped, notes }) {
  const list = (ttf || []).map((f) => `  ${f.file}`).join('\n');
  const get = (notShipped || []).map((f) => `  ${f}: get it from ${GOOGLE(f)}`).join('\n');
  return `INSTALL FONTS FIRST
===================

${name}'s files use fonts that need to be on your computer. Install them before you open anything else in this kit, or Illustrator,
InDesign, Photoshop, Affinity and Figma's desktop app will swap in a different font.

1. Open the "fonts/desktop" folder.
2. Windows: select every .ttf file, right-click and choose Install for all users. Mac: select every .ttf file, double-click and choose Install Font.
3. Close and reopen your design apps.

The .woff2 files in the "fonts" folder are for websites. Desktop apps cannot install them.
${list ? `\nFiles in "fonts/desktop":\n${list}\n` : ''}${get ? `\nNot in this kit:\n${get}\n` : ''}${(notes || []).length ? `\nNote:\n${notes.map((n) => `  ${n}`).join('\n')}\n` : ''}
Each font's licence is in the "fonts" folder, and fonts/FONTS.txt says which family carries which. All of them let you use, embed and share the font, including commercially.
`;
}

// `appReady` false is the Free edition: the Figma and Adobe files are not in the zip, so the README names neither folder.
export function readme({ name, s, hasFonts, notShipped, logos = false, book = false, appReady = true }) {
  return `${name}: brand files
${'='.repeat(name.length + 13)}

${appReady ? `figma/       Variables for Figma (primitives, light and dark), Tokens Studio, and HOW-TO-figma.txt
adobe/       ${s}-palette.ase (Illustrator, InDesign, Photoshop, Affinity) and ${s}-palette.aco (Photoshop). Brand, role and tint swatches, in groups. The .ase also holds a CMYK group, one swatch per brand colour. CMYK values are a starting conversion from the screen colour, not a press proof: your printer should match them against their own profile. The .aco is RGB only.
` : `The Figma variables, Tokens Studio and Adobe swatch files (.ase, .aco) come with Pro. They are not in this folder.
`}code/       tokens.json, the same values as plain data for code
fonts/       The web fonts (.woff2), each font's licence and FONTS.txt${hasFonts ? '\nfonts/desktop/  The fonts to install on your computer (.ttf)' : ''}${logos ? '\nlogos/      The logo as outlined SVG, PNG (512, 1024, 2048) and vector PDF, no font needed' : ''}${book ? '\nbook/       The brand book as a vector PDF, fonts embedded' : ''}
index.html   The guidelines, as a web page

${hasFonts ? 'Install the fonts first. Read INSTALL FONTS FIRST.txt.\n' : ''}${(notShipped || []).length ? `Fonts to get yourself: ${notShipped.map((f) => `${f} (${GOOGLE(f)})`).join(', ')}.\n` : ''}`;
}

/**
 * Every app file for a kit. `ttf` is [{ file: 'Family-400.ttf', bytes }] already read by the caller; `notShipped` is the families with no
 * TTF to ship, listed in the install note as "get it from". `top` is the folder the files sit in ('' for none).
 */
export function appFiles({ theme, ttf = [], notShipped = [], notes = [], top = '', logos = false, book = false, appReady = true }) {
  const name = String(theme.brand?.name || 'Brand'), s = slug(name), model = appModel(theme), out = {};
  Object.assign(out, figmaFiles(model, name), adobeFiles(model, name));
  out['figma/tokens-studio.json'] = tokensStudioFile(model, name);
  out['figma/HOW-TO-figma.txt'] = howToFigma(name);
  out['code/tokens.json'] = codeTokensJson(theme, model, appReady);
  for (const f of ttf) out[`fonts/desktop/${f.file}`] = f.bytes;
  out['INSTALL FONTS FIRST.txt'] = installFonts({ name, ttf, notShipped, notes });
  out['README.txt'] = readme({ name, s, hasFonts: ttf.length > 0, notShipped, logos, book, appReady });
  return top ? Object.fromEntries(Object.entries(out).map(([k, v]) => [`${top}${k}`, v])) : out;
}
