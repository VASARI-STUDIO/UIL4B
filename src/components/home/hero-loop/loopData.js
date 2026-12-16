// Data and pure helpers shared by every size of the hero loop. Anything that
// depends on a panel's pixel geometry lives in that size's config instead.

import {
  BLUE, BRAND, COLOUR_NAMES, ICON_SEARCH, INK, LOOP_PALETTES, TYPE, WHITE, hexToHsv,
} from '../uil4bKit.js';
import { KIT_MENU, KIT_SHAPES } from '../../../config/exportKitMenu.js';
import { FREE_KIT } from '../../../data/exportThemes.js';
import { formatFileName } from '../../../utils/exportFileName.js';

// The Export step's rows are the live Export dialog's kits, in its order: the free kit untagged, the rest Pro.
export const EXPORT_KIT_ROWS = KIT_MENU.map((k) => [k.name, k.id === FREE_KIT ? '' : 'Pro']);
// The page shapes the dialog offers under the chosen kit, with its own labels (Web is a tile of its own there).
// The panel's heading, as the Export dialog words it (a literal in ExportKitMenu.jsx).
export const EXPORT_TITLE = 'Export your brand';
// The file the free kit saves, named as the dialog names it.
export const EXPORT_FILE = formatFileName('UI L4B', 'guidelines-html');
export const EXPORT_SWITCH = [KIT_SHAPES['16x9'].label, `${KIT_SHAPES['a4-portrait'].label} tall`, 'Web'];

// Keystrokes: [text after the key, ms until the next key]. Spaces take longer; '⌫' deletes one character.
export const keystrokes = (...parts) => {
  const RHYTHM = [110, 85, 135, 95, 75, 120, 90, 105, 80, 145, 100, 70];
  const out = []; let text = '';
  parts.forEach((part) => (part === '⌫' ? ['⌫'] : [...part]).forEach((ch) => {
    text = ch === '⌫' ? text.slice(0, -1) : text + ch;
    if (ch === '⌫' && out.length) out[out.length - 1][1] += 380;
    out.push([text, ch === '⌫' ? 170 : RHYTHM[out.length % RHYTHM.length] + (ch === ' ' ? 150 : 0)]);
  }));
  return out;
};
// The phone's typist: one string, a quicker rhythm, no deletes.
export const keystrokesPhone = (text) => {
  const RHYTHM = [95, 72, 115, 80, 65, 100, 76, 90, 68, 120, 85, 60];
  return [...text].map((ch, i) => [text.slice(0, i + 1), RHYTHM[i % RHYTHM.length] + (ch === ' ' ? 120 : 0)]);
};
// Two typing beats: the icon search, and the brand's name in the font preview. Everything else pastes or is prefilled.
export const FIELD_KEYS = keystrokes(BRAND);
export const SEARCH = ICON_SEARCH;
export const SEARCH_KEYS = keystrokes(SEARCH);
export const FIELD_KEYS_PHONE = keystrokesPhone(BRAND);
export const SEARCH_KEYS_PHONE = keystrokesPhone(SEARCH);
// The photo the alt-text chapter writes about: the blue-door hallway sample (public/samples/from-image/interior.webp), cut to 400 and 800 wide.
// The sentence says only what is in the picture; the marked words are what a screen reader leans on.
export const LOOP_PHOTO = {
  file: 'hallway.webp',
  alt: 'A cobalt-blue door in a sunlit white hallway, with a wooden bench and an olive tree in a clay pot.',
  altKeys: ['door', 'hallway', 'bench', 'olive', 'tree'],
};
export const ALT_TEXT = LOOP_PHOTO.alt;
export const ALT_WORDS = ALT_TEXT.split(' ');
// The words a search engine and a screen reader lean on: what is in the picture and where.
export const ALT_KEYS = new Set(LOOP_PHOTO.altKeys);

// A run of typing beats at one cursor position.
export const keyBeats = (scene, prefix, x, y, keys) => keys.map(([, ms], i) => [scene, prefix + i, ms, x, y, 0]);
// A drag split into short steps, so the value read-outs keep pace with the thumb.
export const lerp3 = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
export const dragSteps = (scene, prefix, from, to, ms, n, place, press = 2) => Array.from({ length: n }, (_, i) => {
  const [x, y] = place(lerp3(from, to, (i + 1) / n));
  return [scene, prefix + i, Math.round(ms / n), Math.round(x), Math.round(y), press];
});
// The icon colour picker: the hue drag lands on blue, then the pad drag lifts
// saturation and brightness to L4B Blue. Values are [hue, sat, value].
export const PK_FROM = [40, 0.021, 0.937];
const [PK_H, PK_S, PK_V] = hexToHsv(BLUE);
export const PK_HUE = [PK_H, PK_FROM[1], PK_FROM[2]];
export const PK_TO = [PK_H, PK_S, PK_V];
// Where the picker's thumbs sit for a value, from a size's picker geometry:
// { box: [x, y] popover top-left, padW, padH, hueY, inset }.
export const pickerPlacers = ({ box, padW, padH, hueY, inset = 12, padTop = 40 }) => ({
  padAt: ([, sat, val]) => [box[0] + inset + sat * padW, box[1] + padTop + (1 - val) * padH],
  hueAt: ([h]) => [box[0] + inset + h / 360 * padW, box[1] + hueY],
});

// The last palette is the kit's. Its first colour, L4B Blue, is the one that gets locked, so it matches the one before.
export const PALS = LOOP_PALETTES;
export const ADDED = WHITE;
export const ROLES = ['Primary', 'Secondary', 'Accent', 'Subtle'];
export const NAMES = COLOUR_NAMES;
export const TONES = [95, 90, 80, 70, 60, 50, 40, 30, 20, 10];
export const GRID = [
  'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14M20 20l-4-4', 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  'M12 3l2.6 5.6 6 .7-4.4 4.1 1.2 6L12 16.4 6.6 19.4l1.2-6L3.4 9.3l6-.7z', 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4', 'M12 3v12M7 10l5 5 5-5M5 21h14', 'M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4',
  'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5', 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', 'M3 6h18v12H3zM3 7l9 6 9-6',
  'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4',
  'M4 8h4l2-3h4l2 3h4v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2', 'M6 11h12v10H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11', 'M4 5h16v11H9l-5 4z', 'M6 3h12v18l-6-4-6 4z',
  'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1', 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12l3 3 5-6', 'M4 4h16v16H4zM12 8v8M8 12h8', 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  'M3 4h2l2.4 11h11L21 7H6.2M9 20.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM18 20.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2z', 'M6 3h4l2 5-2.5 1.5a11 11 0 0 0 5 5L16 12l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z',
  'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z', 'M7 4l13 8-13 8z', 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  'M3 6h6l2 2h10v11H3z', 'M3 3h8l10 10-8 8L3 11zM7.5 8.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2z', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18',
];
// Real results for the search "palette" in the Icon Library's free packs, drawn at Regular weight by the app's own rules:
// [path, viewBox, 'stroke' or 'fill', stroke width, fill rule]. The third is Lucide's palette, the one picked and
// customised (PICKED_ICON). Licences: Lucide ISC, Tabler MIT, Material Design Icons and Material Symbols Apache 2.0, Phosphor MIT.
// Read from api.iconify.design; Lucide's dots are drawn as zero-length strokes.
export const RESULTS = [
  ["M12 22q-2.05 0-3.875-.788t-3.187-2.15t-2.15-3.187T2 12q0-2.075.813-3.9t2.2-3.175T8.25 2.788T12.2 2q2 0 3.775.688t3.113 1.9t2.125 2.875T22 11.05q0 2.875-1.75 4.413T16 17h-1.85q-.225 0-.312.125t-.088.275q0 .3.375.863t.375 1.287q0 1.25-.687 1.85T12 22m-4.425-9.425Q8 12.15 8 11.5t-.425-1.075T6.5 10t-1.075.425T5 11.5t.425 1.075T6.5 13t1.075-.425m3-4Q11 8.15 11 7.5t-.425-1.075T9.5 6t-1.075.425T8 7.5t.425 1.075T9.5 9t1.075-.425m5 0Q16 8.15 16 7.5t-.425-1.075T14.5 6t-1.075.425T13 7.5t.425 1.075T14.5 9t1.075-.425m3 4Q19 12.15 19 11.5t-.425-1.075T17.5 10t-1.075.425T16 11.5t.425 1.075T17.5 13t1.075-.425","0 0 24 24","fill",0,"nonzero"], // material-symbols:palette
  ["M12 21a9 9 0 0 1 0-18c4.97 0 9 3.582 9 8c0 1.06-.474 2.078-1.318 2.828S17.693 15 16.5 15H14a2 2 0 0 0-1 3.75A1.3 1.3 0 0 1 12 21M7.5 10.5a1 1 0 1 0 2 0a1 1 0 1 0-2 0m4-3a1 1 0 1 0 2 0a1 1 0 1 0-2 0m4 3a1 1 0 1 0 2 0a1 1 0 1 0-2 0","0 0 24 24","stroke",2,"nonzero"], // tabler:palette
  ["M12 22a1 1 0 0 1 0-20a10 9 0 0 1 10 9a5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8zM13 6.5a0.5 0.5 0 1 0 1 0a0.5 0.5 0 1 0 -1 0M17 10.5a0.5 0.5 0 1 0 1 0a0.5 0.5 0 1 0 -1 0M6 12.5a0.5 0.5 0 1 0 1 0a0.5 0.5 0 1 0 -1 0M8 7.5a0.5 0.5 0 1 0 1 0a0.5 0.5 0 1 0 -1 0","0 0 24 24","stroke",2,"nonzero"], // lucide:palette
  ["M17.5 12a1.5 1.5 0 0 1-1.5-1.5A1.5 1.5 0 0 1 17.5 9a1.5 1.5 0 0 1 1.5 1.5a1.5 1.5 0 0 1-1.5 1.5m-3-4A1.5 1.5 0 0 1 13 6.5A1.5 1.5 0 0 1 14.5 5A1.5 1.5 0 0 1 16 6.5A1.5 1.5 0 0 1 14.5 8m-5 0A1.5 1.5 0 0 1 8 6.5A1.5 1.5 0 0 1 9.5 5A1.5 1.5 0 0 1 11 6.5A1.5 1.5 0 0 1 9.5 8m-3 4A1.5 1.5 0 0 1 5 10.5A1.5 1.5 0 0 1 6.5 9A1.5 1.5 0 0 1 8 10.5A1.5 1.5 0 0 1 6.5 12M12 3a9 9 0 0 0-9 9a9 9 0 0 0 9 9a1.5 1.5 0 0 0 1.5-1.5c0-.39-.15-.74-.39-1c-.23-.27-.38-.62-.38-1a1.5 1.5 0 0 1 1.5-1.5H16a5 5 0 0 0 5-5c0-4.42-4.03-8-9-8","0 0 24 24","fill",0,"nonzero"], // mdi:palette
  ["M200.77 53.89A103.27 103.27 0 0 0 128 24h-1.07A104 104 0 0 0 24 128c0 43 26.58 79.06 69.36 94.17A32 32 0 0 0 136 192a16 16 0 0 1 16-16h46.21a31.81 31.81 0 0 0 31.2-24.88a104.4 104.4 0 0 0 2.59-24a103.28 103.28 0 0 0-31.23-73.23m13 93.71a15.89 15.89 0 0 1-15.56 12.4H152a32 32 0 0 0-32 32a16 16 0 0 1-21.31 15.07C62.49 194.3 40 164 40 128a88 88 0 0 1 87.09-88h.9a88.35 88.35 0 0 1 88 87.25a89 89 0 0 1-2.18 20.35ZM140 76a12 12 0 1 1-12-12a12 12 0 0 1 12 12m-44 24a12 12 0 1 1-12-12a12 12 0 0 1 12 12m0 56a12 12 0 1 1-12-12a12 12 0 0 1 12 12m88-56a12 12 0 1 1-12-12a12 12 0 0 1 12 12","0 0 256 256","fill",0,"nonzero"], // ph:palette
  ["M12 22q-2.05 0-3.875-.788t-3.187-2.15t-2.15-3.187T2 12q0-2.075.813-3.9t2.2-3.175T8.25 2.788T12.2 2q2 0 3.775.688t3.113 1.9t2.125 2.875T22 11.05q0 2.875-1.75 4.413T16 17h-1.85q-.225 0-.312.125t-.088.275q0 .3.375.863t.375 1.287q0 1.25-.687 1.85T12 22m-4.425-9.425Q8 12.15 8 11.5t-.425-1.075T6.5 10t-1.075.425T5 11.5t.425 1.075T6.5 13t1.075-.425m3-4Q11 8.15 11 7.5t-.425-1.075T9.5 6t-1.075.425T8 7.5t.425 1.075T9.5 9t1.075-.425m5 0Q16 8.15 16 7.5t-.425-1.075T14.5 6t-1.075.425T13 7.5t.425 1.075T14.5 9t1.075-.425m3 4Q19 12.15 19 11.5t-.425-1.075T17.5 10t-1.075.425T16 11.5t.425 1.075T17.5 13t1.075-.425M12 20q.225 0 .363-.125t.137-.325q0-.35-.375-.825T11.75 17.3q0-1.05.725-1.675T14.25 15H16q1.65 0 2.825-.962T20 11.05q0-3.025-2.312-5.038T12.2 4Q8.8 4 6.4 6.325T4 12q0 3.325 2.338 5.663T12 20","0 0 24 24","fill",0,"nonzero"], // material-symbols:palette-outline
  ["M12 22A10 10 0 0 1 2 12A10 10 0 0 1 12 2c5.5 0 10 4 10 9a6 6 0 0 1-6 6h-1.8c-.3 0-.5.2-.5.5c0 .1.1.2.1.3c.4.5.6 1.1.6 1.7c.1 1.4-1 2.5-2.4 2.5m0-18a8 8 0 0 0-8 8a8 8 0 0 0 8 8c.3 0 .5-.2.5-.5c0-.2-.1-.3-.1-.4c-.4-.5-.6-1-.6-1.6c0-1.4 1.1-2.5 2.5-2.5H16a4 4 0 0 0 4-4c0-3.9-3.6-7-8-7m-5.5 6c.8 0 1.5.7 1.5 1.5S7.3 13 6.5 13S5 12.3 5 11.5S5.7 10 6.5 10m3-4c.8 0 1.5.7 1.5 1.5S10.3 9 9.5 9S8 8.3 8 7.5S8.7 6 9.5 6m5 0c.8 0 1.5.7 1.5 1.5S15.3 9 14.5 9S13 8.3 13 7.5S13.7 6 14.5 6m3 4c.8 0 1.5.7 1.5 1.5s-.7 1.5-1.5 1.5s-1.5-.7-1.5-1.5s.7-1.5 1.5-1.5","0 0 24 24","fill",0,"nonzero"], // mdi:palette-outline
  ["M15 15h-1a2 2 0 0 0-1 3.75A1.3 1.3 0 0 1 12 21A9 9 0 0 1 5.628 5.644M8 4c1.236-.623 2.569-1 4-1c4.97 0 9 3.582 9 8c0 1.06-.474 2.078-1.318 2.828a4.5 4.5 0 0 1-1.127.73M7.5 10.5a1 1 0 1 0 2 0a1 1 0 1 0-2 0m4-3a1 1 0 1 0 2 0a1 1 0 1 0-2 0m4 3a1 1 0 1 0 2 0a1 1 0 1 0-2 0M3 3l18 18","0 0 24 24","stroke",2,"nonzero"], // tabler:palette-off
  ["m2.53 19.65l1.34.56v-9.03l-2.43 5.86c-.41 1.02.06 2.19 1.09 2.61m19.5-3.7L17.07 4a2 2 0 0 0-1.81-1.25c-.26 0-.53.04-.79.15L7.1 5.95a2.02 2.02 0 0 0-1.23 1.8c-.01.25.04.54.13.8l5 11.95c.29.78 1.03 1.24 1.81 1.25c.26 0 .52-.05.77-.15l7.36-3.05a1.994 1.994 0 0 0 1.09-2.6M7.88 8.75a1 1 0 0 1-1-1a1 1 0 0 1 1-1c.55 0 1 .45 1 1s-.45 1-1 1m-2 11a2 2 0 0 0 2 2h1.45l-3.45-8.34z","0 0 24 24","fill",0,"nonzero"], // mdi:palette-swatch
  ["m2.5 19.6l1.3.6v-9L1.4 17c-.4 1.1.1 2.2 1.1 2.6M15.2 4.8l5 12l-7.3 3l-5-11.9v-.1zm.1-2c-.3 0-.5 0-.8.1L7.1 6c-.7.3-1.2 1-1.2 1.8c0 .2 0 .5.1.8l5 11.9c.3.8 1 1.2 1.8 1.2c.3 0 .5 0 .8-.1l7.4-3.1c1-.4 1.5-1.6 1.1-2.6L17.1 4c-.3-.8-1.1-1.2-1.8-1.2m-4.8 7.1c-.6 0-1-.4-1-1s.4-1 1-1s1 .5 1 1s-.4 1-1 1m-4.6 9.9c0 1.1.9 2 2 2h1.4l-3.4-8.3z","0 0 24 24","fill",0,"nonzero"], // mdi:palette-swatch-outline
  ["M22 22H10v-2h12zM2 22v-2h7v2zm16-4v-8h4v8zm0-15h4v6h-4zM2 18V3h14v15zm7-3.44a3 3 0 0 0 3-3c0-2-3-5.37-3-5.37s-3 3.37-3 5.37a3 3 0 0 0 3 3","0 0 24 24","fill",0,"nonzero"], // mdi:palette-advanced
  ["M20 14H6c-2.2 0-4 1.8-4 4s1.8 4 4 4h14c1.1 0 2-.9 2-2v-4c0-1.1-.9-2-2-2M6 20c-1.1 0-2-.9-2-2s.9-2 2-2s2 .9 2 2s-.9 2-2 2m.3-8L13 5.3c.8-.8 2-.8 2.8 0l2.8 2.8c.8.8.8 2 0 2.8l-.9 1.1zM2 13.5V4c0-1.1.9-2 2-2h4c1.1 0 2 .9 2 2v1.5z","0 0 24 24","fill",0,"nonzero"], // mdi:palette-swatch-variant
];
export const PICKED_ICON = RESULTS[2][0];
export const PICK = 2;
export const FONTS = {
  [TYPE.family]: [TYPE.stack, TYPE.headingWeight, TYPE.meta],
  'Bricolage Grotesque': ["'Bricolage Grotesque', sans-serif", 700, 'Sans · 7 weights'],
  'Manrope': ["'Manrope', sans-serif", 700, 'Sans · 7 weights'],
  'Outfit': ["'Outfit', sans-serif", 600, 'Sans · 9 weights'],
  'Syne': ["'Syne', sans-serif", 700, 'Sans · 5 weights'],
  'Anton': ["'Anton', sans-serif", 400, 'Sans · 1 weight'],
  'Geist': ["'Geist', sans-serif", 500, 'Sans · 9 weights'],
  'IBM Plex Sans': ["'IBM Plex Sans', sans-serif", 600, 'Sans · 7 weights'],
};
export const ALL_TILES = ['Manrope', 'Bricolage Grotesque', 'Geist', 'Outfit', 'Syne', 'IBM Plex Sans'];
export const DISPLAY_TILES = [TYPE.family, 'Anton', 'Bricolage Grotesque', 'Syne', 'Outfit', 'Manrope'];
export const RATIOS = [['Minor third', 1.2], ['Major third', 1.25], ['Perfect fourth', 1.333], ['Augmented fourth', 1.414], ['Perfect fifth', 1.5], ['Golden ratio', 1.618]];
export const EASE = 'cubic-bezier(.23,1,.32,1)';

export const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const hsvHex = ([h, sat, val]) => {
  const f = (n) => { const k = (n + h / 60) % 6; return Math.round(255 * (val - val * sat * Math.max(0, Math.min(k, 4 - k, 1)))); };
  return '#' + [f(5), f(3), f(1)].map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase();
};
// Text on a swatch is Ink or White, whichever has the higher WCAG 2 contrast.
export const relLum = (hex) => { const [r, g, b] = rgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [hi, lo] = [relLum(a), relLum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
export const fgFor = (hex) => (contrast(hex, INK) >= contrast(hex, WHITE) ? INK : WHITE);
// A tone is the colour's hue and saturation at a set lightness, as the Tints popover lists them.
export const tone = (hex, l) => {
  let [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0; const s0 = d === 0 ? 0 : d / (1 - Math.abs(max + min - 1));
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60; const L = l / 100, s = Math.min(s0, 0.7), c = (1 - Math.abs(2 * L - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = L - c / 2;
  const [a, bb, cc] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [a, bb, cc].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
};

// The panel accessible name: what the loop shows, in words.
export const PANEL_LABEL =
  "UI L4B in use, building UI L4B's own brand kit in five chapters. Palette: colours are randomised, one is locked, another is added and its tints opened. Icons: a search for palette is typed, and the palette icon is recoloured and flipped. Type: a display heading font is picked and previewed with the name UI L4B, then a type scale is chosen. Alt text: a description of a photo is generated and its keywords marked. Export: the four export kits are listed, Toolbook free and Foundry, Fieldwork and Daybook on Pro, and Toolbook is exported and opened, showing its first three pages: the cover, the palette with its contrast checks, and the type scale."
export const PHONE_PANEL_LABEL =
  "UI L4B in use on a phone, building UI L4B's own brand kit in five short chapters: a palette is randomised with its accent locked, a search for palette is typed and the palette icon is recoloured with the colour picker and flipped, a display heading and type scale are set, alt text is written for a photo, and the four export kits are listed, Toolbook free and Foundry, Fieldwork and Daybook on Pro, and Toolbook is exported and opened on its first three pages: the cover, the palette with its contrast checks, and the type scale."

// The panel pictures, in the widths the asset set holds (public/hero-loop).
export const IMAGES = {
  kit: { path: '/hero-loop/ui-kit', widths: [870, 1740] },
  'guide-1': { path: '/hero-loop/guide-1', widths: [400, 800] },
  'guide-2': { path: '/hero-loop/guide-2', widths: [400, 800] },
  'guide-3': { path: '/hero-loop/guide-3', widths: [400, 800] },
  hallway: { path: '/hero-loop/hallway', widths: [400, 800] },
}

// The loop's chapters and Next stops, the same on every size: each names the
// timeline beats it starts and ends on. SETTLE is the chapter shown finished
// under reduced motion.
export const CHAPTERS = [
  { name: 'Palette', first: 'p0', end: 'h5' },
  { name: 'Icons', first: 'enter3', end: 'h16' },
  { name: 'Type', first: 'enter1', end: 'h11' },
  { name: 'Alt text', first: 'enter6', end: 'h6c' },
  { name: 'Export', first: 'pExp', end: 'guide' },
];
export const EXTRA_STEPS = [{ name: 'Type scale', beat: 'enter2' }];
export const SETTLE = 4;
