// Toolbook tokens: the app's real palette, the 16:9 and A4 type scales, the foot nav and its lit marker, the panel, the frame and the foot.
// Sample brand: UI L4B itself. Every page reads colour through C, so a customer brand can refill it.
import { t as blockT, rect, esc, kit } from '../../08_v2_book/lib/blocks.js';
import { mix, contrast, readableOn as textOn, oklch, fromOklch } from '../../08_v2_book/lib/tones.js';
import { normalise, ensureContrast } from '../../08_v2_book/lib/brand/palette.js';

// ---- colour
const BASE = {
  bone: '#F5F5F2', white: '#FFFFFF', stone: '#E4E2DA', sand: '#D6D3C8',
  ink: '#121418', t1: '#50504A', t2: '#5F5F59', t3: '#66665F',
  accent: '#2A60E8', accentInk: '#F4F7FF', accentText: '#2654C9',
  night: '#0B0C0E', nightSurf: '#111215', pageDark: '#060607', night4: '#17181B', nightHair: '#202125',
  darkText: '#F2F1EC', darkSec: '#BFBEB6', darkMuted: '#8E8E88', darkAccentText: '#7999E9',
  hi: '#E9FF64', hiInk: '#0F0F10', hair: '#DAD8CF', edge: '#8C897E',
  ok: '#15803D', okText: '#10622F', warn: '#A16207', warnText: '#7B4B05', err: '#DC2626', errText: '#A21A1A',
  hueColour: '#205FEB', hueType: '#0F766E', hueComponent: '#7C3AED', hueImagery: '#AD5009', hueAi: '#BE185D', hueIcons: '#047857',
};
export const C = { ...BASE };

// A customer's palette (3 to 9 colours) refills the same names: bone is its ground, ink its ink, accent its accent, hi its highlight (null when it has none).
export const usePalette = (theme) => {
  Object.assign(C, BASE);
  if (!theme.source) return C;
  const p = normalise(theme.colours), g = p.ground.hex, ik = p.ink.hex, ac = (p.accent || p.ink).hex, hl = p.highlight ? p.highlight.hex : null;
  const white = mix(g, '#FFFFFF', 0.6), stone = mix(g, ik, 0.08), sand = mix(g, ik, 0.16);
  const t1 = ensureContrast(mix(ik, g, 0.2), sand, 4.5), t2 = ensureContrast(mix(ik, g, 0.3), stone, 4.5), t3 = ensureContrast(mix(ik, g, 0.4), stone, 4.5);
  const night = mix(ik, '#000000', 0.25);
  Object.assign(C, {
    bone: g, white, stone, sand, ink: ik, t1, t2, t3, accent: ac, accentInk: textOn(ac, ik, white), accentText: ensureContrast(ac, g, 4.5),
    night, nightSurf: mix(night, '#FFFFFF', 0.06), pageDark: mix(night, '#000000', 0.4), darkText: mix(g, '#FFFFFF', 0.4), darkMuted: [ik, mix(night, '#FFFFFF', 0.06)].reduce((c, bg) => ensureContrast(c, bg, 4.5), ensureContrast(mix(g, night, 0.5), night, 4.5)),
    hi: hl, hiInk: hl ? textOn(hl, ik, white) : ik, hair: mix(g, ik, 0.12), edge: ensureContrast(mix(g, ik, 0.5), g, 3),
  });
  return C;
};

// ---- the contrast gate: the build re-measures every pair the book draws with tones.js contrast() and refuses to load below the floor.
// floor 4.5 for text, 3 for large text, marks and controls. A pair that is banned is measured too and must stay under the floor it is banned for.
const T = BASE;
export const PAIRS = [
  ['Ink on Bone', T.ink, T.bone, 4.5], ['Ink on White', T.ink, T.white, 4.5], ['Ink on Stone', T.ink, T.stone, 4.5], ['Ink on Sand', T.ink, T.sand, 4.5],
  ['Text 1 on Bone', T.t1, T.bone, 4.5], ['Text 1 on White', T.t1, T.white, 4.5], ['Text 1 on Stone', T.t1, T.stone, 4.5], ['Text 1 on Sand', T.t1, T.sand, 4.5],
  ['Text 2 on Bone', T.t2, T.bone, 4.5], ['Text 2 on White', T.t2, T.white, 4.5], ['Text 2 on Stone', T.t2, T.stone, 4.5],
  ['Text 3 on Bone', T.t3, T.bone, 4.5], ['Text 3 on White', T.t3, T.white, 4.5],
  ['Accent on Bone', T.accent, T.bone, 4.5], ['Accent on White', T.accent, T.white, 4.5],
  ['Accent text on Bone', T.accentText, T.bone, 4.5], ['Accent text on White', T.accentText, T.white, 4.5],
  ['Accent Ink on Accent', T.accentInk, T.accent, 4.5],
  ['Accent on Ink (mark)', T.accent, T.ink, 3], ['Accent on Night (mark)', T.accent, T.night, 3], ['Accent on Page dark (mark)', T.accent, T.pageDark, 3],
  ['Dark text on Night', T.darkText, T.night, 4.5], ['Dark text on Page dark', T.darkText, T.pageDark, 4.5], ['Dark text on Night surface', T.darkText, T.nightSurf, 4.5],
  ['Dark muted on Page dark', T.darkMuted, T.pageDark, 4.5], ['Dark muted on Night', T.darkMuted, T.night, 4.5], ['Dark muted on Night surface', T.darkMuted, T.nightSurf, 4.5],
  ['Dark accent text on Night', T.darkAccentText, T.night, 4.5], ['Dark accent text on Night surface', T.darkAccentText, T.nightSurf, 4.5],
  ['Hi ink on Hi', T.hiInk, T.hi, 4.5], ['Hi on Night (fill)', T.hi, T.night, 3], ['Hi on Accent (fill)', T.hi, T.accent, 3],
  ['Edge on Bone', T.edge, T.bone, 3], ['Edge on White', T.edge, T.white, 3],
  ['Ok word on Bone', T.okText, T.bone, 4.5], ['Warn word on Bone', T.warnText, T.bone, 4.5], ['Err word on Bone', T.errText, T.bone, 4.5],
  ['Ok word on White', T.okText, T.white, 4.5], ['Warn word on White', T.warnText, T.white, 4.5], ['Err word on White', T.errText, T.white, 4.5],
  ['Ok dot on Bone', T.ok, T.bone, 3], ['Warn dot on Bone', T.warn, T.bone, 3], ['Err dot on Bone', T.err, T.bone, 3],
  ...[['colour', T.hueColour], ['type', T.hueType], ['component', T.hueComponent], ['imagery', T.hueImagery], ['ai', T.hueAi], ['icons', T.hueIcons]].map(([n, h]) => [`Hue ${n} on Bone`, h, T.bone, 3]),
];
// Pairs the spec bans for text; they are measured so the rule's words stay true (under 4.5).
export const BANNED = [['Text 2 on Sand', T.t2, T.sand], ['Text 3 on Stone', T.t3, T.stone], ['Text 3 on Sand', T.t3, T.sand], ['Hi on Bone', T.hi, T.bone]];
export const MEASURED = PAIRS.map(([name, fg, bg, floor]) => ({ name, fg, bg, floor, ratio: contrast(fg, bg) }));
export const MEASURED_BANNED = BANNED.map(([name, fg, bg]) => ({ name, fg, bg, ratio: contrast(fg, bg) }));
{
  const bad = MEASURED.filter((m) => m.ratio < m.floor);
  if (bad.length) throw new Error(`contrast gate: ${bad.map((m) => `${m.name} ${m.ratio.toFixed(2)} (floor ${m.floor})`).join('; ')}`);
  const open = MEASURED_BANNED.filter((m) => m.name !== 'Hi on Bone' && m.ratio >= 4.5);
  if (open.length) throw new Error(`contrast gate: banned pair now passes, fix the rule: ${open.map((m) => m.name).join(', ')}`);
}
export const ratio = (a, b) => contrast(a, b);
export const verdictWord = (r) => (r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'Large' : 'No');

// ---- the accent ramp (page palette): ten steps, 50 to 900, the accent's OKLCH hue held, step 500 exactly the accent.
export const RAMP_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
const linRgb = (L, c, h) => {
  const a = c * Math.cos((h * Math.PI) / 180), b = c * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
};
const inGamut = (L, c, h) => linRgb(L, c, h).every((v) => v >= -0.0004 && v <= 1.0004);
const okHex = (L, c, h) => { for (let k = c; k > 0; k -= 0.002) if (inGamut(L, k, h)) return fromOklch(L, k, h); return fromOklch(L, 0, h); };
export function accentRamp(accent) {
  const o = oklch(accent), lights = [0.25, 0.45, 0.65, 0.8, 0.92], darks = [0.95, 0.85, 0.75, 0.65];
  return RAMP_STEPS.map((step, i) => {
    if (i === 5) return { step, hex: accent.toUpperCase() };
    if (i < 5) return { step, hex: okHex(0.97 + (o.l - 0.97) * (i / 5), o.c * lights[i], o.h) };
    const k = i - 5;
    return { step, hex: okHex(o.l + (0.24 - o.l) * (k / 4), o.c * darks[k - 1], o.h) };
  });
}
export const RAMP = accentRamp(BASE.accent);
export const RAMP_HUE_DRIFT = Math.max(...RAMP.map((s) => { const d = Math.abs(oklch(s.hex).h - oklch(BASE.accent).h); return d > 180 ? 360 - d : d; }));

// ---- the 14 tools, in the app's nav order (UIL4B src/data/toolTree.js). `short` is the strip's name; `label` is the panel head; `cat` is the category.
export const TOOLS = [
  { id: 'palette', short: 'Palette', label: 'Palette', route: '/create/palette', cat: 'colour' },
  { id: 'semantic', short: 'Semantic', label: 'Semantic Colour', route: '/create/semantic-color', cat: 'colour' },
  { id: 'tint', short: 'Tint', label: 'Tint', route: '/create/tint', cat: 'colour' },
  { id: 'gradient', short: 'Gradient', label: 'Gradient', route: '/create/gradient', cat: 'colour' },
  { id: 'contrast', short: 'Contrast', label: 'Contrast Checker', route: '/create/contrast', cat: 'colour' },
  { id: 'icons', short: 'Icons', label: 'Icon Library', route: '/create/icons', cat: 'icons' },
  { id: 'emoji', short: 'Emoji', label: 'Emoji Library', route: '/create/emoji', cat: 'icons' },
  { id: 'fonts', short: 'Fonts', label: 'Font Gallery', route: '/create/font-gallery', cat: 'type' },
  { id: 'pairs', short: 'Pairs', label: 'Font Pair', route: '/create/font-pair', cat: 'type' },
  { id: 'scale', short: 'Scale', label: 'Type Scale', route: '/create/type-scale', cat: 'type' },
  { id: 'convert', short: 'Convert', label: 'File Converter', route: '/create/file-converter', cat: 'imagery' },
  { id: 'ratio', short: 'Ratio', label: 'Aspect & Resolution', route: '/create/aspect-ratio', cat: 'imagery' },
  { id: '3d', short: '3D', label: '3D Model Converter', route: '/create/3d-converter', cat: 'imagery', beta: true },
  { id: 'alt', short: 'Alt', label: 'Alt Text', route: '/create/alt-text', cat: 'ai' },
];
export const toolLabel = (id) => TOOLS.find((x) => x.id === id).label;

// ---- measures, each defined once
export const SCALE = {
  wide: { display: [96, 96, 600], title: [48, 52, 600], lead: [24, 32, 400], body: [16, 24, 400], label: [13, 18, 500], value: [13, 18, 400], foot: [12, 16, 500] },
  a4: { display: [64, 64, 600], title: [36, 40, 600], lead: [20, 28, 400], body: [15, 22, 400], label: [13, 18, 500], value: [13, 18, 400], foot: [12, 16, 500] },
};
export const sc = (g, role) => { const [size, line, wt] = SCALE[g.a4 ? 'a4' : 'wide'][role]; return { size, line, wt }; };
// Real app rule: 28 to 42 px headings -0.015em, 43 and up -0.02em, the cover headline -0.025em at most; under 28 keeps 0.
export const track = (size) => (size >= 43 ? -0.02 : size >= 28 ? -0.015 : 0);
export const DEVICE = {
  strip: { size: 12, line: 16, gapWide: 16, gapA4: 10, padX: 4, padY: 1 },   // the lit band is line + 2 x padY = 18 high, 4 px either side of the name
  stripY: { wide: 686, a4: 1056 }, footY: { wide: 686, a4: 1080 },           // the strip's top; the foot line (credit and page count)
  folioClear: 24,                                                             // the credit and the page count never sit closer than this
  liveBottom: { wide: 662, a4: 1032 },                                        // body content ends 24 px above the strip
  panel: { radius: 12, pad: 16, headH: 56 },                                  // a drawn app panel: 1 px hairline, White, 12 px radius, a head line
  top: { wide: 48, a4: 40 },                                                  // the headline's top (the page margin)
  markBox: { w: 324, h: 200 },
};
export const CREDIT = 'Made with UI L4B';
export const ICON = { size: 24, stroke: 1.5 };   // the product's icon pack: drawn on a 24 grid, one 1.5 stroke (the icons headline and page read these)
export const CONTENT_TOP = (g) => (g.a4 ? 112 : 124);

// The real mark: two filled paths from UIL4B public/favicon.svg, unchanged, in a 324 x 200 box.
export const MARK_PATHS = ['M0 0H100V123.61A123.61 123.61 0 0 0 126.43 200H76.39A76.39 76.39 0 0 1 0 123.61Z', 'M125 0H177.79A47.21 47.21 0 0 1 225 47.21V125H276.39A47.21 47.21 0 0 1 323.61 172.21V200H201.39A76.39 76.39 0 0 1 125 123.61Z'];
export const markSvg = (h, fg, attrs = '') => `<svg ${attrs} width="${(h * DEVICE.markBox.w) / DEVICE.markBox.h}" height="${h}" viewBox="0 0 324 200">${MARK_PATHS.map((d) => `<path fill="${fg}" d="${d}"/>`).join('')}</svg>`;

// ---- the text block. A string that holds a sheet sentence is set inside <span data-rule="key"> (check 7 sees it as the sheet's own text).
const PHRASES = new WeakMap();
function phrasesOf(rules) {
  if (!PHRASES.has(rules)) PHRASES.set(rules, [...Object.entries(rules.say || {}), ...rules.colours.filter((c) => c.of == null).map((c) => [`job.${c.name}`, c.job])]
    .map(([k, v]) => [k, v.toLowerCase().replace(/[.\s]+$/, '')]).filter(([, v]) => v.length >= 8).sort((a, b) => b[1].length - a[1].length));
  return PHRASES.get(rules);
}
// Wrapping: a headline (display face, 24 px or more) balances; a boxed run of body text (13 px or more) wraps "pretty", so neither ends on a lone word. A block with no w does not wrap.
const wrapped = (P, o) => {
  if (o.w == null || /text-wrap/.test(o.st || '')) return o;
  const size = o.size ?? 16, f = o.f || 'b', mode = (f === 'd' && size >= 24) || o.bal ? 'balance' : f !== 'm' && size >= 12 ? 'pretty' : '';
  return mode ? { ...o, st: `text-wrap:${mode};${o.st || ''}` } : o;
};
export function t(P, o) {
  const rules = P.theme.rules;
  if (!rules || o.html != null || typeof o.h !== 'string') return blockT(P, wrapped(P, o));
  const low = o.h.toLowerCase(), hits = [];
  for (const [key, text] of phrasesOf(rules)) for (let i = low.indexOf(text); i >= 0; i = low.indexOf(text, i + text.length)) if (!hits.some((h) => i < h.j && i + text.length > h.i)) hits.push({ i, j: i + text.length, key });
  if (!hits.length) return blockT(P, wrapped(P, o));
  hits.sort((a, b) => a.i - b.i);
  let html = '', at = 0;
  for (const h of hits) { html += esc(o.h.slice(at, h.i)) + `<span data-rule="${esc(h.key)}">${esc(o.h.slice(h.i, h.j))}</span>`; at = h.j; }
  return blockT(P, wrapped(P, { ...o, html: html + esc(o.h.slice(at)) }));
}
// A role from the scale, set as a block: tx(P, 'title', { x, y, w, h })
export const tx = (P, role, o) => {
  const { size, line, wt } = sc(P.g, role), f = role === 'value' ? 'm' : role === 'display' || role === 'title' ? 'd' : 'b';
  return t(P, { id: 'text', f, size, line, wt, ls: f === 'd' ? track(size) : 0, ...o });
};
// mono is for literal values only: set the value in a span, every word around it in the body face
export const num = (P, v) => `<span style="font-family:${P.theme.fonts.mono};font-weight:400">${esc(v)}</span>`;
export const demo = (kind, html) => `<div data-rule-demo="${kind}" style="position:absolute;left:0;top:0;width:0;height:0">${html}</div>`;
export const sv = (theme, sample, neutral) => (theme.source ? neutral : sample);

// ---- the foot nav: the book's own sections, one line, in the brand's body face at the strip's size. The names come from ctx.sections (the edition's list of SECTIONS, so a section
// with no page in this edition is dropped), and the page's own section (ctx.secN) is underlined in the strip's own ink, in every book. A page in no section lights nothing.
// Pages still pass `lit` to frame(); it is ignored, because the section is read from the page list.
export function strip(P, { colour }) {
  const { g, ctx } = P, d = DEVICE.strip, gap = g.a4 ? d.gapA4 : d.gapWide;
  const html = (ctx.sections || []).map((sec) => (sec.n === ctx.secN
    ? `<span data-role="lit" style="white-space:nowrap;text-decoration:underline;text-decoration-thickness:1.5px;text-underline-offset:4px">${esc(sec.name)}</span>`
    : `<span style="white-space:nowrap">${esc(sec.name)}</span>`)).join('');
  return blockT(P, { f: 'b', x: g.margin, y: DEVICE.stripY[g.a4 ? 'a4' : 'wide'], size: d.size, line: d.line, wt: 400, c: colour, ls: 0, html, st: `display:flex;align-items:center;gap:${gap}px;` });
}

// ---- the frame: ground, body, foot nav and foot. The foot is the credit (Free only) and the page count; on 16:9 they share the strip's row on the right,
// DEVICE.folioClear apart; on A4 the strip has its own line and the foot sits under it (credit left, count right).
export function foot(P, { colour }) {
  const { g, ctx } = P, f = sc(g, 'foot'), wide = !g.a4, digits = String(ctx.total).length;
  const count = `page ${String(ctx.folio).padStart(digits, '0')} of ${ctx.total}`;
  const y = DEVICE.footY[wide ? 'wide' : 'a4'];
  if (ctx.single) return '';   // one page on its own carries no page count
  if (wide) return t(P, { fixed: true, x: 0, right: g.right, y, size: f.size, line: f.line, wt: f.wt, c: colour, cls: 'folio', html: `${ctx.free ? `<span>${esc(CREDIT)}</span>` : ''}<span>${esc(count)}</span>`, st: `display:flex;gap:${DEVICE.folioClear}px;` });
  return (ctx.free ? t(P, { fixed: true, x: g.margin, y, size: f.size, line: f.line, wt: f.wt, c: colour, h: CREDIT }) : '') + t(P, { id: 'text', right: g.right, y, size: f.size, line: f.line, wt: f.wt, c: colour, cls: 'folio', h: count });
}
// the strip and foot colour for a ground
export const furniture = (ground) => (ground === 'accent' ? C.accentInk : ground === 'night' ? C.darkMuted : C.t3);
export function frame(P, body, o = {}) {
  const { g, ctx } = P, gk = o.ground || 'bone', colour = furniture(gk);
  const s = body + strip(P, { colour }) + foot(P, { colour });
  const ink = gk === 'accent' ? C.accentInk : gk === 'night' ? C.darkText : C.ink;
  return `<section class="pg" data-id="${ctx.id}" style="width:${g.w}px;height:${g.h}px;background:${C[gk]};color:${ink}">${s}</section>`;
}
export const page = (fn, gk = 'bone') => (theme, size, ctx) => {
  usePalette(theme);
  const P = kit(theme, size, ctx, C[gk], { inkDark: C.ink, inkLight: C.darkText });
  return fn(P, P.g, ctx, theme);
};

// ---- the drawn app panel: White, 1 px hairline, 12 px radius, a head line (the tool's name left in 600, its control labels right), then the output.
// Returns { html, x, y, w, h, inner: { x, y, w, h } } where inner is the area under the head.
export function panel(P, { x, y, w, h, title, right = '' }) {
  const { g } = P, pd = DEVICE.panel.pad, f = sc(g, 'label');
  const html = rect(P, { x, y, w, h, bg: C.white, bd: C.hair, r: DEVICE.panel.radius })
    + t(P, { id: 'text', x: x + pd, y: y + pd, size: f.size, line: f.line, wt: 600, c: C.ink, h: title })
    + (right ? t(P, { id: 'text-b', right: x + w - pd, y: y + pd, size: f.size, line: f.line, wt: f.wt, c: C.t2, h: right }) : '')
    + rect(P, { x, y: y + DEVICE.panel.headH - 1, w, h: 1, bg: C.hair, cls: 'hl' });
  return { html, x, y, w, h, inner: { x: x + pd, y: y + DEVICE.panel.headH, w: w - 2 * pd, h: h - DEVICE.panel.headH - pd } };
}
export { rect, esc, mix, contrast, textOn, oklch };
