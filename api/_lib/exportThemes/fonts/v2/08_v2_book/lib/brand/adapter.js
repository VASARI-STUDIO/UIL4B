// The brand adapter: applyBrand(theme, brand) returns a theme object whose data comes from one brand instead of the
// theme's demo brand. It never edits the theme it is given. Generic work happens here (copy, colours, roles, fonts, face info, logo);
// anything specific to one theme's chrome is done by that theme's optional `fromBrand({ brand, pal, theme, helpers })`, which returns
// the theme fields to override. A theme without `fromBrand` still gets the brand's name, copy, colours, fonts and logo, but keeps its
// own chrome colours (its demo colours), which is what "not converted yet" looks like.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { esc } from '../blocks.js';
import { mix } from '../tones.js';
import { normalise, rolesFrom } from './palette.js';
import { aspectOf, cleanSvg, layout, paintCount } from './logo.js';

export const KITS = new URL('../../../', import.meta.url);      // 24_studio_kits/ : font paths in a brand are relative to this
const KITS_DIR = fileURLToPath(KITS);
const ACMA = /^(03 7010 \d{4}|0491 570 15[6-9])$/;
const DASH = /[–—]/;

export function loadBrand(file) { return JSON.parse(readFileSync(file, 'utf8')); }

// validate(brand) -> { errors[], warnings[] }. Errors stop a render; warnings are for the person writing the brand file.
export function validate(b) {
  const errors = [], warnings = [], need = (ok, msg) => { if (!ok) errors.push(msg); };
  need(b && typeof b === 'object', 'brand is not an object');
  if (errors.length) return { errors, warnings };
  need(typeof b.name === 'string' && b.name.trim().length > 0 && b.name.length <= 80, 'name: 1 to 80 characters');
  // A sparse brand (a customer's project) holds only what the project has said: copy it has none of is empty, and the kits leave those pages out.
  const sparse = b.sparse === true, c = b.contact || {};
  if (sparse) {
    need(typeof b.description === 'string' && typeof b.audience === 'string', 'description and audience are strings');
    need(b.lines && typeof b.lines.primary === 'string' && Array.isArray(b.lines.supports), 'lines.primary is a string and lines.supports a list');
    need(Array.isArray(b.voice) && Array.isArray(b.words), 'voice and words are lists');
  } else {
    need(typeof b.description === 'string' && b.description.trim(), 'description is required');
    need(typeof b.audience === 'string' && b.audience.trim(), 'audience is required');
    need(b.lines && typeof b.lines.primary === 'string', 'lines.primary is required');
    need(b.lines && Array.isArray(b.lines.supports) && b.lines.supports.length >= 2 && b.lines.supports.every((s) => s.text && s.use), 'lines.supports: 2 entries of { text, use }');
    need(Array.isArray(b.voice) && b.voice.length >= 3 && b.voice.length <= 4 && b.voice.every((v) => v.title && v.example), 'voice: 3 or 4 entries of { title, example }');
    need(Array.isArray(b.words) && b.words.length >= 3 && b.words.every((w) => w.write && w.not && w.why), 'words: at least 3 entries of { write, not, why }');
    need(c.name && c.role && c.email && c.phone && c.site, 'contact: name, role, email, phone and site are required');
  }
  need(Array.isArray(b.colours) && b.colours.length >= 3 && b.colours.length <= 12, `colours: 3 to 12, got ${b.colours?.length}`);
  const names = new Set();
  (b.colours || []).forEach((k, i) => {
    need(/^#[0-9a-f]{6}$/i.test(k.hex || ''), `colours[${i}].hex must be #RRGGBB`);
    need(k.name && k.role, `colours[${i}] needs a name and a role`);
    if (names.has((k.name || '').toLowerCase())) errors.push(`colours[${i}].name "${k.name}" is used twice`);
    names.add((k.name || '').toLowerCase());
  });
  const f = b.fonts || {};
  need(f.display && f.body, 'fonts.display and fonts.body are required (family names)');
  need(Array.isArray(f.files) && f.files.length > 0, 'fonts.files: at least one file');
  for (const fl of f.files || []) if (!existsSync(KITS_DIR + fl.file)) errors.push(`fonts.files: ${fl.file} is not on disk (paths are relative to 24_studio_kits/)`);
  for (const role of ['display', 'body', 'mono']) if (f[role] && !(f.files || []).some((x) => x.family === f[role])) errors.push(`fonts.${role} "${f[role]}" has no file in fonts.files`);
  if (b.logo != null) {
    need(['symbol', 'lockup'].includes(b.logo.type), 'logo.type is "symbol" or "lockup"');
    if (b.logo.image) need(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(b.logo.image.src || '') && b.logo.image.w > 0 && b.logo.image.h > 0, 'logo.image is a checked data URL with a size');
    else try { cleanSvg(b.logo.svg); } catch (e) { errors.push(e.message); }
  }
  need(['showcase', 'slot'].includes(b.edition || 'showcase'), 'edition is "showcase" or "slot"');
  if (b.fictional) {
    if (c.phone && !ACMA.test(c.phone)) warnings.push(`contact.phone ${c.phone} is not an ACMA fictional number`);
    const bad = []; JSON.stringify(b, (k, v) => { if (typeof v === 'string' && k !== 'svg' && DASH.test(v)) bad.push(v.slice(0, 30)); return v; });
    if (bad.length) warnings.push(`em or en dash in copy: ${bad.slice(0, 3).join(' | ')}`);
  }
  return { errors, warnings };
}

// ---- small helpers the copy defaults use
const sentence = (s) => (String(s).match(/^.*?[.!?](\s|$)/) || [s])[0].trim();
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const SERIF = /serif/;
export const stack = (kind) => (kind === 'serif' ? 'serif' : kind === 'mono' ? 'monospace' : 'sans-serif');
const WNAME = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' };
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// The primary line as lines of text, with `highlight` found in the last line that holds it. Returns plain lines and a function that
// makes the HTML for a given marker style.
export function lineParts(lines) {
  const text = lines.primary.trim();
  let out = lines.lineBreaks && lines.lineBreaks.length ? lines.lineBreaks.slice() : null;
  if (!out) {
    if (text.length <= 16 || !text.includes(' ')) out = [text];
    else { const mid = text.length / 2; let best = -1; [...text].forEach((ch, i) => { if (ch === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i; }); out = [text.slice(0, best), text.slice(best + 1)]; }
  }
  const words = text.split(/\s+/), hl = lines.highlight || words[words.length - 1];
  const html = (style) => {
    let done = false;
    return out.slice().reverse().map((ln) => { const i = !done ? ln.lastIndexOf(hl) : -1; if (i < 0) return esc(ln); done = true; return esc(ln.slice(0, i)) + `<span style="${style}">${esc(hl)}</span>` + esc(ln.slice(i + hl.length)); }).reverse().join('<br>');
  };
  return { lines: out, highlight: hl, html };
}

function buildFonts(b) {
  const f = b.fonts, kinds = f.kinds || {};
  const css = (fam, kind) => `'${fam}', ${stack(kind)}`;
  return {
    display: css(f.display, kinds.display || 'sans'), body: css(f.body, kinds.body || 'sans'), mono: css(f.mono || f.body, f.mono ? 'mono' : kinds.body || 'sans'),
    files: f.files.map((x) => ({ family: x.family, weight: x.weight, ...(x.style ? { style: x.style } : {}), file: x.file })),
  };
}
function faceInfo(b) {
  const f = b.fonts;
  if (f.info && f.info.length) return f.info;
  const fams = [...new Set([f.display, f.body, f.mono].filter(Boolean))];
  return fams.map((fam) => {
    const roles = ['display', 'body', 'mono'].filter((r) => (r === 'mono' ? f.mono : f[r]) === fam).map((r) => ({ display: 'Display', body: 'Text', mono: 'Values' }[r]));
    const ws = f.files.filter((x) => x.family === fam).map((x) => x.weight);
    return { role: roles.join(' and '), family: fam, weights: ws.join(', '), source: f.source || 'Supplied with the brand', licence: f.licence || 'SIL Open Font Licence 1.1' };
  });
}
// weight names for the weights page: the numeric weights of the display and body files (a range such as "100 900" offers 400, 500 and 600)
function weightNames(b) {
  const set = new Set();
  for (const x of b.fonts.files) {
    if (x.family === b.fonts.mono && x.family !== b.fonts.display && x.family !== b.fonts.body) continue;
    const ws = typeof x.weight === 'string' ? x.weight.split(/\s+/).map(Number) : [x.weight];
    if (ws.length === 2) [400, 500, 600].forEach((w) => w >= ws[0] && w <= ws[1] && set.add(w)); else ws.forEach((w) => set.add(w));
  }
  const list = [...set].sort((a, c) => a - c).filter((w) => WNAME[w]);
  return (list.length > 4 ? list.filter((w) => w >= 400).slice(0, 4) : list).map((w) => [w, WNAME[w]]);
}

// The copy a theme reads from `theme.brand`, in the shape the five themes already use. Anything the brand file leaves out gets a plain default.
export function themeBrand(b, pal, lp, markerStyle) {
  const c = b.copy || {}, name = b.name, hex = pal.all.map((k) => k.hex);
  const first = sentence(b.description);
  const hue = pal.all.filter((k) => k.o.c >= 0.045).length, neu = pal.all.length - hue;
  const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'], num = (n) => NUM[n] || String(n);
  const when = new Date();
  return {
    name, line: b.lines.primary, lineHtml: lp.html(markerStyle), description: b.description, audience: b.audience,
    contentsLead: c.contentsLead || `${name}'s visual guidelines: the mark, the colours and the type, with the rules for using them.`,
    supports: b.lines.supports.map((s) => ({ t: s.text, use: s.use })),
    voice: b.voice.map((v) => ({ t: v.title, ex: v.example })),
    words: b.words,
    markNote: c.markNote || (b.logo ? `The ${name} ${b.logo.image ? "logo, drawn as supplied" : (b.logo.mono !== false && paintCount(b.logo.svg) < 2 ? "mark, drawn as supplied and shown in one colour" : "mark, drawn as supplied in its own colours")}.` : `A monogram: the first letter of ${name}.${b.sparse ? '' : ' It stands in until a mark is supplied.'}`),
    harmony: c.harmony || `${num(pal.all.length)} colours: ${neu ? `${num(neu).toLowerCase()} ${neu === 1 ? 'neutral' : 'neutrals'}` : 'no neutrals'} and ${hue ? `${num(hue).toLowerCase()} ${hue === 1 ? 'hue' : 'hues'}` : 'no hues'}.`,
    faceSample: c.faceSample || b.lines.primary,
    typeUse: c.typeUse || { heading: name, standfirst: first, body: b.description, caption: 'Figures are tabular, so columns line up.' },
    deviceNote: c.deviceNote || { what: `The parts ${name} builds its screens from: buttons, ruled rows and one highlight.`, where: 'On covers, in screens and on every page that needs an action or a list.', dos: ['Keep actions to one colour.', 'Use rules, not boxes, for lists.', 'Make the result the biggest thing on the page.'] },
    rules: c.rules || [`One ${pal.accent.name} moment on a page, never two.`, `${pal.ink.name} on ${pal.ground.name} for every line of text.`, 'Keep clear space round the mark, as the Logo section shows.'],
    contactName: b.contact.name, contactRole: b.contact.role, email: b.contact.email, phone: b.contact.phone, site: b.contact.site,
    version: b.version || `Version 1.0, ${MONTH[when.getMonth()]} ${when.getFullYear()}`,
    hex,
  };
}
function uiType(theme, b, pal) {
  const s = (b.copy && b.copy.typeSamples) || {}, name = b.name, primary = b.lines.primary;
  const short = primary.length > 26 ? (primary.split(/[,.;:]\s/)[0] || primary).slice(0, 26) : primary;
  const dflt = { Display: short, Title: name, Lead: sentence(b.description).slice(0, 48), Body: b.description.slice(0, 80), Label: `${name} Visual guidelines`.slice(0, 40), Mono: `${pal.all[0].hex}   ${pal.all[1].hex}   --${slug(pal.all[0].name)}` };
  return theme.uiType.map((u) => ({ ...u, sample: s[u.name] ?? dflt[u.name] ?? u.sample }));
}

// applyBrand(theme, brand) -> a new theme object. brand is a parsed brand object or a path to a brand JSON file.
export function applyBrand(theme, brandIn) {
  const b = typeof brandIn === 'string' ? loadBrand(brandIn) : brandIn;
  const v = validate(b);
  if (v.errors.length) throw new Error(`brand "${b?.id || b?.name}" is not valid:\n  ` + v.errors.join('\n  '));
  const pal = normalise(b.colours), lp = lineParts(b.lines);
  const roles = rolesFrom(pal, b.pins?.roles);
  const fonts = buildFonts(b), info = faceInfo(b);
  const wn = weightNames(b);
  const markerStyle = `background:${(pal.highlight || pal.accent).hex};padding:0 8px;margin:0 -8px`;
  const t = {
    ...theme,
    brandId: b.id || slug(b.name), edition: b.edition || 'showcase', dir: KITS, pal,
    fonts, type: { ...theme.type, displayWeight: b.fonts.displayWeight ?? theme.type.displayWeight, wordmarkStyle: b.fonts.wordmarkStyle },
    colours: pal.all.map((k) => ({ name: k.name, hex: k.hex, role: k.role, share: k.share, ...(k.main ? { main: true } : {}) })),
    roles, faceInfo: info, weightNames: wn.length ? wn : theme.weightNames, chars: theme.chars,
    logo: b.logo ? (b.logo.image ? { type: b.logo.type, svg: null, image: b.logo.image, mono: false } : { type: b.logo.type, svg: cleanSvg(b.logo.svg), mono: b.logo.mono !== false && paintCount(b.logo.svg) < 2 }) : { type: null, svg: null },
    brand: themeBrand(b, pal, lp, markerStyle), source: b,
    hooks: { ...theme.hooks, pages: theme.hooks.pages },
    ...(b.pins?.theme || {}),
  };
  t.uiType = uiType(theme, b, pal);
  // the mark hook other themes draw through blocks.logoHtml: the brand's symbol, or the monogram
  t.hooks.mark = (h, fg, ac, id, ground) => layout({ theme: t, T: { ink: fg } }, 'symbol', { h, fg, ac, id, ground }).html;
  if (b.logo && b.logo.type === 'lockup') t.hooks.whole = (h, fg, ac, id, ground) => layout({ theme: t, T: { ink: fg } }, 'lockup', { h, fg, ac, id, ground }).html;
  if (t.hooks.whole) t.hooks.whole.aspect = aspectOf(t.logo);
  const helpers = { lineParts: lp, mix, esc, markerStyle };
  const over = theme.fromBrand ? theme.fromBrand({ brand: b, pal, theme: t, helpers }) : null;
  return over ? { ...t, ...over, hooks: { ...t.hooks, ...(over.hooks || {}) } } : t;
}
