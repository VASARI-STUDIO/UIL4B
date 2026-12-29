// projectToBrand: a saved project's design -> slot-edition brand data for the export themes.
// Colours, fonts, type scale and radii come from the design; every other string is generic skeleton copy that the slot
// edition swaps for placeholders. Any failure leaves as a BrandInputError. A last loadBrand call proves the result renders.
import { kitPalette, kitSemantic, interfaceRoles } from '../../../src/utils/systemRoles.js';
import { brandLetters, fileWord } from '../../../src/config/kitLetters.js';
import { colorName } from '../../../src/utils/paletteNames.js';
import { readDesign, typeLadder } from '../../../src/utils/styleGuideExport.js';
import { semanticShades, BASE_STEPS } from '../../../src/data/semanticPresets.js';
import { SPACING, RADIUS } from '../../../src/data/uiKitFoundations.js';
import { activeColour, tintLabelsFor, tintRampForHex } from '../../../src/utils/paletteRoles.js';
import { exportRampOf } from '../../../src/utils/projectTints.js';
import { toOklch, fromOklch, ratio, luminance } from './engine/color.js';
import { loadBrand } from './engine/brand.js';
import { BrandInputError } from './engine/validate.js';
import { TTF_FAMILIES, CATEGORIES, standInFor, isKnownFamily, catalogueEntry } from './fontCatalogue.js';

const HEX = /^#[0-9A-F]{6}$/;

// The share of the whole each colour holds on the palette pages (a project has no share field, so this always applies): the ground (the
// Subtle colour) holds 40%, a label colour (text on the primary, not a surface) holds a small floor of 3%, the primary holds twice what each
// of the others does, and the others split the rest. No colour holds 0: a kit that treats 0 as "unset" would draw that colour as the
// largest band. Three decimals, summing to 1.
const LABEL_SHARE = 0.03;
export function colourShares(roles) {
  const weight = (r) => (r === 'ground' || r === 'label' ? 0 : r === 'action' ? 2 : 1);
  const units = roles.reduce((a, r) => a + weight(r), 0), hasGround = roles.includes('ground');
  const rest = (hasGround ? 0.6 : 1) - roles.filter((r) => r === 'label').length * LABEL_SHARE;
  const out = roles.map((r) => (r === 'ground' ? 0.4 : r === 'label' ? LABEL_SHARE : units ? Math.round((weight(r) / units) * rest * 1000) / 1000 : 0));
  const i = hasGround ? roles.indexOf('ground') : roles.findIndex((r) => weight(r) > 0);
  if (i >= 0) out[i] = Math.round((out[i] + 1 - out.reduce((a, b) => a + b, 0)) * 1000) / 1000;
  return out;
}
const up = (h) => String(h).toUpperCase();
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round1 = (v) => Math.round(v * 10) / 10;

// ---- colour ----
// Moves a colour's lightness away from its grounds until it reaches `min` on every one; black or white if no lightness does.
function reach(hex, grounds, min) {
  const ok = (c) => grounds.every((g) => ratio(c, g) >= min);
  if (ok(hex)) return hex;
  const { L, C, H } = toOklch(hex);
  const avg = grounds.reduce((s, g) => s + luminance(g), 0) / grounds.length;
  const lighten = luminance(hex) >= avg;
  for (const dir of [lighten ? 1 : -1, lighten ? -1 : 1]) {
    for (let l = L + dir * 0.01; l >= 0 && l <= 1; l += dir * 0.01) { const c = fromOklch(clamp(l, 0, 1), C, H); if (ok(c)) return c; }
  }
  const floor = (c) => Math.min(...grounds.map((g) => ratio(c, g)));
  return ['#000000', '#FFFFFF'].find(ok) || (floor('#000000') >= floor('#FFFFFF') ? '#000000' : '#FFFFFF');
}
const shiftL = (hex, dl) => { const { L, C, H } = toOklch(hex); return fromOklch(clamp(L + dl, 0, 1), C, H); };

// Kits lay text on the person's own colours (primary, support, accent) in ink or canvas, whichever reads better. A mid colour can fail both
// (a pink at 4.38 to 1 for the ink, 4.44 for the canvas), so the ink goes darker, toward black, until one of the two reads on each.
// It only ever darkens: a dark mid-tone (a teal at 3.5 to 1 for the ink, 4.4 for the canvas) is out of reach of any darker ink, and lightening
// the ink for it would break the next colour, so that ground keeps the ink as given.
function fitInk(ink, canvas, grounds) {
  let out = ink;
  for (const g of grounds) {
    if (Math.max(ratio(out, g), ratio(canvas, g)) >= 4.5) continue;
    const { L, C, H } = toOklch(out);
    for (let l = L - 0.01; l >= 0; l -= 0.01) { const c = fromOklch(Math.max(l, 0), C, H); if (ratio(c, g) >= 4.5) { out = c; break; } }
  }
  return up(out);
}

// Action fill, its hover and pressed states, and a label that reads on all three.
function actionStates(action, labels, hoverSeed) {
  const label = labels.find((c) => ratio(c, action) >= 4.5) || (ratio('#FFFFFF', action) >= ratio('#000000', action) ? '#FFFFFF' : '#000000');
  const dl = luminance(label) > luminance(action) ? -1 : 1;
  return { action, actionHover: reach(hoverSeed || shiftL(action, dl * 0.05), [label], 4.5), actionPressed: reach(shiftL(action, dl * 0.1), [label], 4.5), actionLabel: label };
}

// The Studio's default information colour is a stock blue and its focus ring follows it, so a brand whose own colours are green and gold shipped a blue ring and a blue
// information message. Where the design does not choose an information colour it takes the primary's hue, and the focus ring is the brand's ink in both modes.
const ownInfo = (design) => design?.states && ((design.states.info !== undefined && design.states.info !== null) || design.states.infoHue !== undefined);
const infoTone = (primary, bgL, fgL, grounds) => {
  const { C, H } = toOklch(primary), c = Math.min(C, 0.14), bg = up(fromOklch(bgL, Math.min(c, 0.035), H));
  return { fg: reach(fromOklch(fgL, c, H), [bg, ...grounds], 4.5), bg };
};

function lightRoles(palette, slots, semantic, design) {
  // raised is a lighter step of the surface, never pure white: a white card on a cream page is the one cold thing in the set
  const R = interfaceRoles(palette, semantic), surface = up(R.background), raised = up(shiftL(surface, 0.03)), sunken = shiftL(surface, -0.04);
  const all = [surface, raised, sunken];
  const text = reach(up(R.onSurface), all, 4.5), quiet = reach(up(R.onSurfaceMuted), [surface, raised], 4.5);
  const a = actionStates(slots.pine.hex, [text, raised, '#FFFFFF', '#000000'], up(R.primaryHover));
  const dis = up(R.disabled);
  const tone = (s) => { const bg = up(s.background); return { fg: reach(up(s.hex), [bg, surface], 4.5), bg }; };
  const by = Object.fromEntries(semantic.map((s) => [s.id, tone(s)]));
  const r = {
    surface, raised, sunken, text, textSoft: reach(shiftL(text, 0.08), all, 4.5), quiet, quietOnSunken: reach(quiet, [sunken], 4.5),
    border: reach(fromOklch(clamp((toOklch(text).L + toOklch(surface).L) / 2, 0, 1), toOklch(text).C, toOklch(text).H), [surface], 3), divider: up(R.border),
    ...a, focus: ownInfo(design) ? reach(up(R.focus), [...all], 3) : reach(text, [...all], 3), disabledBg: dis, disabledText: reach(up(R.onDisabled), [dis], 4.5), scrim: text,
    success: by.success, warning: by.warning, danger: by.danger, info: ownInfo(design) ? by.info : infoTone(slots.pine.hex, 0.96, 0.45, [surface]), neutral: { fg: text, bg: sunken },
  };
  // A pale action fill gets an edge that reads on the surface, so the button is still seen.
  if (ratio(r.action, surface) < 3) r.actionEdge = r.border;
  return r;
}

function darkRoles(design, primary) {
  // The dark grounds take a trace of the primary's hue; a grey, white or black primary has none to give, so they stay neutral.
  const { C: chroma, H } = toOklch(primary), tint = chroma < 0.02 ? 0 : 1, dk = (L, C = 0.012) => fromOklch(L, C * tint, H);
  const surface = dk(0.19), raised = dk(0.235), sunken = dk(0.15), all = [surface, raised, sunken];
  const text = reach(dk(0.95, 0.01), all, 4.5), quiet = reach(dk(0.72), [surface, raised], 4.5), dis = dk(0.26);
  const a = actionStates(reach(primary, [surface], 3), [surface, text, '#FFFFFF', '#000000']);
  const shades = semanticShades(design?.states);
  // one preset's darkest step is still a mid orange: it is deepened until white reads on it, so the choice is drawn and never refused
  const tone = (role) => { const bg = reach(shades[role][9], ['#FFFFFF'], 4.5); return { fg: reach(shades[role][3], [bg, surface], 4.5), bg }; };
  return {
    surface, raised, sunken, text, textSoft: reach(dk(0.86), all, 4.5), quiet, quietOnSunken: reach(quiet, [sunken], 4.5),
    border: reach(dk(0.6), [surface], 3), divider: dk(0.3), ...a, focus: ownInfo(design) ? reach(fromOklch(0.78, 0.1, 250), all, 3) : reach(text, all, 3),
    disabledBg: dis, disabledText: reach(dk(0.62), [dis], 4.5), scrim: sunken,
    success: tone('success'), warning: tone('warning'), danger: tone('error'), info: ownInfo(design) ? tone('info') : infoTone(primary, 0.28, 0.82, [surface]), neutral: { fg: text, bg: raised },
  };
}

// ---- fonts ----
const nearest = (ws, want) => ws.reduce((b, w) => (Math.abs(w - want) < Math.abs(b - want) || (Math.abs(w - want) === Math.abs(b - want) && w > b) ? w : b));
const query = (family, ws) => `${family.replace(/ /g, '+')}:wght@${ws.join(';')}`;

// One font role. A family with a .ttf here is used as it is; any other takes its category's stand-in files and weights.
function fontFace(role, family, wantWeight, category) {
  const own = Object.hasOwn(TTF_FAMILIES, family) ? TTF_FAMILIES[family] : undefined;  // a family called "toString" is not a table entry
  const cat = CATEGORIES.includes(category) ? category : (catalogueEntry(family) || {}).category;
  const standIn = !own;
  const useFamily = own ? family : standInFor(CATEGORIES.includes(cat) ? cat : 'sans-serif', role === 'display' ? 'heading' : 'body');
  const src = TTF_FAMILIES[useFamily];
  const pool = role === 'display' ? src.weights : (src.weights.filter((w) => w <= 600).length ? src.weights.filter((w) => w <= 600) : src.weights);
  const weights = role === 'display' ? [nearest(src.weights, wantWeight)] : pool;
  const face = { family: own ? family : (isKnownFamily(family) ? family : useFamily), weights, file: src.file, css: query(useFamily, weights) };
  if (standIn && face.family !== useFamily) face.standIn = true;
  // a font we have never heard of is drawn, and named, as its stand-in: the page still says which font the person chose
  else if (standIn && /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,59}$/u.test(family)) face.asked = family;
  if (role === 'display') { face.logoWeight = weights[0]; face.headingWeight = weights[0]; }
  return face;
}

// ---- text ----
// The longest name the kit library draws; the app itself takes 60 letters.
const NAME_MAX = 80;
export const wordmarkOf = (name) => {
  const all = brandLetters(String(name ?? '').slice(0, 400)).text.replace(/\s+/g, ' ').replace(/^[^\p{L}\p{N}]+/u, '').trim();  // no leading punctuation: "../x" is "x"
  const cut = all.slice(0, NAME_MAX + 1).lastIndexOf(' ');
  const out = all.length <= NAME_MAX ? all : all.slice(0, cut >= 12 ? cut : NAME_MAX).replace(/[ .,&'-]+$/, '');  // a longer name ends after a whole word
  return /[\p{L}\p{N}]/u.test(out) ? out : 'Your brand';
};
const slugOf = (word) => {
  const s = fileWord(word, 38);
  return `p-${s || 'brand'}`;
};

const T = (token, face, size, line, weight, use) => ({ token, face, size, line, weight, use });
const rule = (a, b) => ({ do: a, dont: b });

// The generic copy; shapes and counts follow the sample brands, wording is the user's to write.
function skeleton(word, date) {
  const w = 'Write this in your own words.';
  return {
    name: word, theme: '04-standards', edition: 'slot', version: { number: '1.0', date },
    description: w, product: w, audience: w, city: 'Your city',
    lines: { primary: 'Your main line goes here.', others: ['A second line.', 'A third line.'] },
    personality: [1, 2, 3].map((i) => ({ trait: `Trait ${i}`, means: w })),
    voice: {
      principles: [1, 2, 3, 4].map((i) => ({ title: `Writing rule ${i}`, example: w })),
      writeThis: [1, 2, 3, 4, 5].map((i) => ({ write: `Write this ${i}`, not: `Not this ${i}`, because: w })),
      boilerplate25: w, boilerplate50: w, nameRules: w,
    },
    imagery: {
      direction: { subject: w, light: w, crop: w, colour: w, people: w },
      shots: ['queue', 'door', 'stage', 'phone', 'wristband', 'after'].map((id) => ({ id, slot: w })),
      rules: [1, 2, 3, 4].map((i) => rule(`Photo habit ${i}.`, `Photo mistake ${i}.`)),
    },
    layout: { page: { w: 794, h: 1123 }, margin: 56, columns: 6, gutter: 16, base: 4 },
    applications: {
      card: { person: 'Your name', role: 'Your title', contact: 'you@brand.example' }, social: [1, 2, 3].map((i) => `Social line ${i}.`),
      signage: 'Sign, 594 x 841 mm: your line here.', email: { person: 'Your name', role: 'Your title' }, site: { url: 'brand.example' },
    },
    guideB: {
      studioSlot: w, examples: [1, 2, 3, 4].map((i) => ({ do: `Example ${i}, do this.`, dont: `Example ${i}, not this.` })), rules: [1, 2, 3].map((i) => ({ title: `Brand rule ${i}`, text: w })),
      email: { to: 'Customer name', subject: 'Your subject line', time: '10:44', body: ['Hi there,', w] },
      notIn: [1, 2, 3].map((i) => `Left out of this document ${i}.`),
    },
    contact: { owner: 'Brand team', email: 'brand@brand.example' },
  };
}

function uiBlock(light, dark) {
  const when = (i, t) => `${String(8 + i).padStart(2, '0')}:30, ${t}`;
  const st = ['new', 'active', 'waiting', 'closed'];
  return {
    radius: { control: RADIUS.control, card: RADIUS.card }, border: 1, spacingBase: 4, spacing: [...SPACING], shadows: 'none',
    light, dark,
    status: [['new', 'New', 'action'], ['active', 'Active', 'success'], ['waiting', 'Waiting', 'warning'], ['closed', 'Closed', 'neutral']].map(([id, label, tone]) => ({ id, label, tone })),
    elevationNote: 'Surfaces step in tone; anything that floats gets a 1 px edge.',
    screen: {
      title: 'Your screen',
      content: {
        time: '10:44', status: 'Active', eta: 'Ready by 10:44', pickup: 'A live update goes here.', from: 'Start', to: 'Finish', progress: 0.6,
        rider: 'Name Surname', initials: 'NS', riderNote: 'A progress note', call: 'Call', deliverToLabel: 'Address', deliverTo: '12 Example Street',
        paidLabel: 'Total', paid: '$24.50', share: 'Share link',
        deliveries: [...st, st[0], st[1]].map((s, i) => ({ to: `Item ${i + 1}`, when: when(i, 'A short note'), price: `$${20 + i}.50`, status: s })),
        form: {
          title: 'Form title', pickup: 'First field', pickupValue: 'First value', dropoff: 'Second field', dropoffValue: 'Second value',
          ready: 'Third field', readyValue: '61', readyError: 'Say how to fix it.', size: 'Choice', sizes: ['Option one', 'Option two'],
          notes: 'Notes', notesHelp: 'A hint under the notes.', book: 'Main action', bookWhy: 'Say why it is off.',
        },
        empty: { title: 'Nothing here yet', body: 'Say what to do next.', cta: 'Get started' },
        dialog: { title: 'Dialog question?', body: 'Say what happens next.', confirm: 'Confirm', keep: 'Keep' },
        toast: 'A short confirmation.', alert: 'A short notice.', inline: 'A short hint.',
        example: {
          secondary: 'Back', quiet: 'Skip', danger: 'Remove', small: 'Add', account: 'Account', checks: ['Check one', 'Check two', 'Check three'],
          switches: ['Switch one', 'Switch two'], radios: ['Option one', 'Option two'], statLabel: 'Count', crumbs: ['Home', 'Section'],
          tabs: ['First', 'Second', 'Third'], links: [['First', 'house'], ['Second', 'search'], ['Third', 'user']],
        },
      },
    },
  };
}

// The code tokens (ui.type) follow the project's own scale: each UI role takes the ladder step it sits on, in whole px and never
// under 12, so the CSS and JSON in the download match the sizes the user set rather than a house default.
const UI_STEPS = [['caption', 7, 'body', 400, 'Captions and small notes'], ['label', 6, 'body', 500, 'Labels and table heads'],
  ['body', 5, 'body', 400, 'Running text'], ['control', 5, 'body', 500, 'Buttons and inputs'],
  ['title-s', 3, 'display', 0, 'Titles on cards and dialogs'], ['title', 2, 'display', 0, 'Screen titles'], ['headline', 1, 'display', 0, 'The largest screen heading']];
export function uiTypeFrom(d, faces, ts = {}) {
  const lad = typeLadder(d).map((x) => x.px), body = clamp(d.lineHeight, 1.2, 1.8);
  return UI_STEPS.map(([token, step, face, want, use]) => {
    const size = Math.round(clamp(lad[step], 12, 120)), lead = face === 'display' ? 1.15 : body;
    const weight = nearest(faces[face].weights, face === 'display' ? d.headingWeight : (want === 500 ? 500 : d.bodyWeight));
    // the project's letter spacing, in em as the Type Scale tool saves it
    const em = Number(face === 'display' ? ts.headingSpacing : ts.bodySpacing);
    return { token, face, size, line: Math.round(size * lead), weight, use, tracking: Number.isFinite(em) ? Math.round(clamp(em, -0.1, 0.3) * 1000) / 1000 : 0 };
  });
}

function typeBlock(d, faces) {
  const lad = typeLadder(d).map((x) => x.px);
  const fw = (face, want) => nearest(faces[face].weights, want);
  const body = clamp(d.lineHeight, 1.2, 1.8);
  // whole pixels, and nothing under 12: a fractional size reads as computed, not decided, and a smaller caption cannot be read
  const s = (v, lo, hi) => Math.round(clamp(v, lo, hi));
  return {
    scale: [
      T('display', 'display', s(lad[0], 24, 96), 1.05, fw('display', d.headingWeight), 'The largest line'),
      T('headline', 'display', s(lad[1], 20, 80), 1.1, fw('display', d.headingWeight), 'A page headline'),
      T('title', 'display', s(lad[3], 16, 40), 1.2, fw('display', d.headingWeight), 'A section title'),
      T('body', 'body', s(lad[5], 12, 24), round1(body * 100) / 100, fw('body', d.bodyWeight), 'Running copy'),
      T('label', 'body', s(lad[6], 12, 18), 1.3, fw('body', 500), 'Labels and small text'),
      T('caption', 'body', s(lad[7], 12, 16), 1.4, fw('body', 400), 'Notes and folios'),
    ],
    sample: { headline: 'Your headline here', paragraph: 'A short paragraph of ordinary copy.', caption: 'A short caption.' },
    rules: [1, 2, 3, 4, 5, 6].map((i) => rule(`Type habit ${i}.`, `Type mistake ${i}.`)),
  };
}

// A colourway can colour a second part of the mark (a rule, a wedge, a plate) apart from the name; themes name those parts in their
// colour tables. The plain wordmark has one colour, so each of those parts takes the name's.
const DETAIL_KEYS = ['kerb', 'wake', 'cut', 'sun', 'plate', 'plumb', 'lane', 'rule', 'mark'];

// Themes lay the logo on a coloured ground by a colourway named for it. Every name they look up is made here, on the primary, the accent
// or the support colour, with the mark in whichever of ink, canvas, black or white reads on that ground.
const ON_PRIMARY = ['on-signal', 'on-brick', 'on-vermilion', 'on-quandong', 'on-lane', 'on-toolbox', 'on-sunbelt'];
const ON_ACCENT = ['on-buoy', 'on-blush', 'on-wattle', 'on-timber', 'on-float'];
const ON_SUPPORT = ['on-concrete', 'on-steel', 'on-white'];
function onColourways(cw, onGround, label, primary, accent, support) {
  const out = {};
  for (const k of ON_PRIMARY) out[k] = cw(label, primary);
  for (const k of ON_ACCENT) out[k] = cw(onGround(accent), accent);
  for (const k of ON_SUPPORT) out[k] = cw(onGround(support), support);
  return out;
}

// ---- the brand ----
const plain = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
// readDesign and the kit helpers expect objects and an array of colours; any other shape in the request counts as absent.
// The Semantic Colour tool's choices (design.states), reduced to what the shade lookup reads: a preset index 0 to 9 or { custom: hue } per role, and
// the Information hue family. Anything else is dropped, so a role the project did not choose keeps its default.
const STATE_ROLES = ['success', 'warning', 'error', 'info'];
const cleanStates = (v) => {
  const s = plain(v), out = {};
  for (const r of STATE_ROLES) {
    const x = s[r];
    if (Number.isInteger(x) && x >= 0 && x <= 9) out[r] = x;
    else if (x && typeof x === 'object' && !Array.isArray(x) && typeof x.custom === 'number' && Number.isFinite(x.custom)) out[r] = { custom: ((x.custom % 360) + 360) % 360 };
  }
  if (s.infoHue === 'purple' || s.infoHue === 'blue') out.infoHue = s.infoHue;
  return out;
};
// The Tints tool's scale (design.tints.scale): 5 to 13 hex colours, light to dark, or null. Resampled to the lengths the kit pages draw.
const TINT_MIN = 5, TINT_MAX = 13;
export const cleanTintScale = (tints) => {
  const sc = plain(tints).scale;
  if (!Array.isArray(sc) || sc.length < TINT_MIN || sc.length > TINT_MAX) return null;
  const hexes = sc.map((h) => (typeof h === 'string' ? up(h.trim()) : ''));
  return hexes.every((h) => HEX.test(h)) ? hexes : null;
};
const resample = (scale, n) => Array.from({ length: n }, (_, i) => scale[Math.round((i * (scale.length - 1)) / (n - 1))]);
const TEN = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900'];
const FIVE = ['50', '300', '500', '800', '950'];
// The active colour's ramp by the app's own download rule (exportRampOf): the saved one when it records that colour, else the one made from it.
// `ten` and `five` are picked by step name, never by position, and a step the ramp lacks is built from its darkest named step, so it stays darker
// than that one. `of` names the colour the scale belongs to.
const tintScaleBlock = (design) => {
  const hex = activeColour(design), scale = hex && cleanTintScale({ scale: exportRampOf(design, hex) });
  if (!scale) return null;
  const labels = tintLabelsFor(scale.length);
  const named = new Map(labels.map((label, i) => [label, scale[i]]));
  const last = ['950', '900', '800'].find((l) => named.has(l));
  const fill = new Map(tintRampForHex(named.get(last), 11, 0, { at: last }).map((s) => [s.label, up(s.hex)]));
  const at = (label) => named.get(label) || fill.get(label);
  return { of: up(hex), five: FIVE.map(at), nine: resample(scale, 9), ten: TEN.map(at) };
};
// The same choices for the kit pages' status colours, which also read the shade step the roles sit on. Nothing else passes.
export const cleanPageStates = (v) => { const out = cleanStates(v), b = plain(v).baseStep; return BASE_STEPS.includes(b) ? { ...out, baseStep: b } : out; };
const cleanDesign = (design) => { const d = plain(design), p = plain(d.palette); return { ...d, palette: { ...p, colors: Array.isArray(p.colors) ? p.colors : [] }, fonts: plain(d.fonts), states: d.states === undefined ? undefined : cleanStates(d.states) }; };

// What the project has said about itself (design.identity, the name and description the UI kit is personalised with), trimmed. Anything it
// has not said stays the skeleton's example copy.
const said = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const ownWords = (design) => { const i = plain(design.identity); return { name: said(i.name, 120), line: said(i.line, 60), description: said(i.description, 280) }; };
// The project's name; its identity name when the project has none; the example name when there is neither.
const ownName = (projectName, own) => { const w = wordmarkOf(projectName); return w === 'Your brand' ? wordmarkOf(own.name) : w; };

function build({ design: rawDesign, projectName, date, fit = false }) {
  const design = cleanDesign(rawDesign), d = readDesign(design), own = ownWords(design), word = ownName(projectName, own);
  const palette = kitPalette(design || {}), slot = Object.fromEntries(palette.map((p) => [p.id, p]));
  // A text colour the person chose is drawn and listed as chosen: the pages find their own readable ink on a mid colour. Only one made here is darkened.
  if (fit && slot.ink.derived) {
    const hex = fitInk(slot.ink.hex, slot.chalk.hex, [slot.pine.hex, slot.lilac.hex, slot.citron.hex]);
    if (hex !== up(slot.ink.hex)) {
      // the darkened ink is a new colour with its own name; the colour the person chose keeps the name the app shows for it
      const name = colorName(hex) || slot.ink.name, theirs = new Set(d.palette.map((h) => colorName(up(h))));
      slot.ink.name = theirs.has(name) ? `${name} 2` : name;
    }
    slot.ink.hex = hex;
  }
  const light = lightRoles(palette, slot, kitSemantic(design || {}), design), dark = darkRoles(design, slot.pine.hex);
  const faces = {
    display: fontFace('display', d.heading, d.headingWeight, design?.fonts?.heading?.category),
    body: fontFace('body', d.body, d.bodyWeight, design?.fonts?.body?.category),
    mono: { family: 'IBM Plex Mono', weights: [400], file: 'IBMPlexMono', css: 'IBM+Plex+Mono:wght@400' },
  };
  const ink = slot.ink.hex, canvas = slot.chalk.hex, prim = slot.pine.hex;
  const kit = [['primary', slot.pine, 'action', 0.08], ['ink', slot.ink, 'text', 0.1], ['support', slot.lilac, 'panel', 0.1], ['canvas', slot.chalk, 'ground', 0.55], ['accent', slot.citron, 'highlight', 0.07]];
  const seen = new Set(kit.map(([, s]) => s.hex));
  // Every colour the person chose appears: one the five slots did not take (a fourth that is too dark to be a canvas, a fifth that cannot carry text) is listed as an alternative, never dropped.
  const extra = d.palette.map(up).filter((h) => HEX.test(h) && !seen.has(h) && seen.add(h)).slice(0, 7);   // with the five slots, the twelve the kits list
  // an extra carries its colour's name, as the five slots do; a second colour of the same name is numbered, "Moss 2"
  const taken = new Set([...kit.map(([, s]) => s.name), 'Label']), extraNames = extra.map((hex) => { const n = colorName(hex); let name = n || 'Colour', k = 2; while (taken.has(name)) name = `${n || 'Colour'} ${k++}`; taken.add(name); return name; });
  const shares = colourShares([...kit.map(([, , role]) => role), 'label', ...extra.map(() => 'alternative')]);
  const colours = [
    ...kit.map(([id, s, role], i) => ({ id, name: s.name, hex: s.hex, role, lands: s.lands, share: shares[i] })),
    { id: 'label', name: 'Label', hex: actionStates(prim, [canvas, ink, '#FFFFFF', '#000000']).actionLabel, role: 'label', lands: 'Text on the primary colour.', share: shares[5] },
    ...extra.map((hex, i) => ({ id: `alt-${i + 1}`, name: extraNames[i], hex, role: 'alternative', lands: 'Where the main colours need a companion.', share: shares[6 + i] })),
  ];
  const pairs = [['ink', 'canvas', ink, canvas, 'Body text and headlines'], ['canvas', 'ink', canvas, ink, 'Reversed text'], ['ink', 'support', ink, slot.lilac.hex, 'Text on panels'],
    ['ink', 'accent', ink, slot.citron.hex, 'Text on the accent'], ['canvas', 'primary', canvas, prim, 'Text on the primary'], ['primary', 'canvas', prim, canvas, 'Links']]
    .filter(([, , fg, bg]) => ratio(fg, bg) >= 4.5).map(([fg, bg, , , use]) => ({ fg, bg, use }));
  const onGround = (g) => [ink, canvas, '#000000', '#FFFFFF'].find((c) => ratio(c, g) >= 4.5) || '#000000';
  const a = actionStates(prim, [canvas, ink, '#FFFFFF', '#000000']);
  const cw = (name, ground, mark = name) => ({ name, ground, ...Object.fromEntries(DETAIL_KEYS.map((k) => [k, name])), sign: mark, tile: mark, tileInk: onGround(mark) });
  const tints = tintScaleBlock(design);
  const brand = {
    ...skeleton(word, date), ...(own.description ? { description: own.description, product: own.description } : null), ...(own.line ? { lines: { ...skeleton(word, date).lines, primary: own.line } } : null), slug: slugOf(word), colours, tones: [], pairs, ...(tints ? { tintScale: tints } : null),
    fonts: faces, type: typeBlock(d, faces),
    logo: {
      idea: 'Write this in your own words.',
      showcase: { wordmark: word, symbolNote: 'Write this in your own words.', minScreenPx: 96, minPrintMm: 24 },
      colourways: {
        colour: cw(ink, canvas, prim), 'mono-dark': cw(ink, canvas), 'mono-light': cw(canvas, ink), reversed: cw(a.actionLabel, prim, a.actionLabel),
        'on-stage': cw(canvas, ink, prim), ...onColourways(cw, onGround, a.actionLabel, prim, slot.citron.hex, slot.lilac.hex),
      },
      when: Object.fromEntries(['colour', 'mono-dark', 'mono-light', 'reversed', 'horizontal', 'stacked', 'symbol'].map((k) => [k, 'Say where this version goes.'])),
    },
    // infoOwn: the design picked its own information colour, so a theme's house info tone (meta.statusTones) must not replace it
    ui: { ...uiBlock(light, dark), type: uiTypeFrom(d, faces, plain(design.typeScale)), infoOwn: !!ownInfo(design) },
  };
  return brand;
}

// design and projectName are the body of an export request; both are untrusted. `fit` (the guideline kits set it) fits the ink to the
// person's own colours with fitInk; the engine themes leave the ink as the palette gave it, since a changed ink moves their interface roles.
export function projectToBrand(input) {
  const { design, projectName, fit = false, date = new Date().toISOString().slice(0, 10) } = input && typeof input === 'object' ? input : {};
  try {
    const brand = build({ design, projectName, date, fit });
    loadBrand(brand, null);  // contrast, ids and shape: throws if any rule is missed
    // The brand paths the project wrote itself: the slot edition prints these as written and boxes only the rest (applyPlaceholders).
    // Not part of the brand data (whose shape is closed), so it is set after the check and kept out of enumeration.
    const own = ownWords(cleanDesign(design));
    const ownCopy = [...(brand.name !== 'Your brand' ? ['name'] : []), ...(own.description ? ['description', 'product'] : []), ...(own.line ? ['lines.primary'] : [])];
    Object.defineProperty(brand, 'ownCopy', { value: Object.freeze(ownCopy), enumerable: false })
    return brand;
  } catch (e) {
    if (e instanceof BrandInputError) throw e;
    const err = new BrandInputError('', `could not be made from the project: ${e && e.message ? e.message : e}`);
    err.cause = e;
    throw err;
  }
}
