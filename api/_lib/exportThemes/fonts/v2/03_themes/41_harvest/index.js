// Harvest, demo brand Cullet: a small candle maker in Marrickville, candles in recycled bottle glass, one pink paper label (DIRECTION.md, 05_board/18_harvest_candle_2026_12_01).
// Run A built the Front, Brand and Logo pages (cullet.js); run B built Colour, Type, Graphic system, In use and Close (cullet2.js).
// Faces: Familjen Grotesk 400 to 700 (all text) and Chivo Mono 400 (values only), both SIL OFL 1.1, in fonts/.
import { TITLES as PAGE_TITLES } from '../../08_v2_book/lib/pagelist.js';
import { mix, oklch, fromOklch, contrast } from '../../08_v2_book/lib/tones.js';
import { ensureContrast } from '../../08_v2_book/lib/brand/palette.js';
import { mark } from './tokens.js';
import * as PG from './cullet.js';
import * as P2 from './cullet2.js';

const F = (family, weight, file) => ({ family, weight, file });
const HEX = { bottle: '#26372B', glass: '#9DB09A', wax: '#ECECE6', soot: '#1E1C19', smoke: '#6B675F', pink: '#EBC3BC', seam: '#CFCDC5' };
const hue = (hex) => Math.round(oklch(hex).h);

// Bottle, the dark theme surface; Wax, the light one. Success and warning exist only on the website, derived in OKLCH.
const roles = {
  light: { surface: HEX.wax, raised: mix(HEX.wax, '#FFFFFF', 0.55), sunken: mix(HEX.wax, HEX.soot, 0.06), text: HEX.soot, textSoft: mix(HEX.soot, HEX.wax, 0.25), quiet: HEX.smoke, border: HEX.seam, focus: HEX.bottle, action: HEX.pink, actionLabel: HEX.soot,
    success: ensureContrast(fromOklch(0.45, 0.08, 154), HEX.wax, 4.5), warning: ensureContrast(fromOklch(0.5, 0.08, 65), HEX.wax, 4.5), danger: ensureContrast(fromOklch(0.45, 0.12, 35), HEX.wax, 4.5), info: HEX.bottle },
  dark: { surface: HEX.bottle, raised: mix(HEX.bottle, HEX.glass, 0.12), sunken: mix(HEX.bottle, HEX.soot, 0.4), text: HEX.wax, textSoft: mix(HEX.wax, HEX.bottle, 0.22), quiet: HEX.glass, border: mix(HEX.bottle, HEX.glass, 0.3), focus: HEX.pink, action: HEX.pink, actionLabel: HEX.soot,
    success: ensureContrast(fromOklch(0.75, 0.1, 154), HEX.bottle, 4.5), warning: ensureContrast(fromOklch(0.78, 0.08, 65), HEX.bottle, 4.5), danger: ensureContrast(fromOklch(0.75, 0.1, 35), HEX.bottle, 4.5), info: HEX.glass },
};

const theme = {
  id: 'harvest', name: 'Harvest', dir: new URL('.', import.meta.url),
  titles: { ...PAGE_TITLES, summary: 'Cullet on one sheet', contact: 'Saturday counter', who: 'Who it is', lines: 'The line' },
  ground: HEX.wax, darkGround: HEX.bottle, inkDark: HEX.soot, inkLight: HEX.wax, accent: HEX.pink,
  panels: { light: HEX.wax, dark: HEX.bottle },
  button: { fill: HEX.pink, label: HEX.soot },
  versionGrounds: { light: { bg: HEX.wax, fg: HEX.soot, ac: HEX.soot }, dark: { bg: HEX.bottle, fg: HEX.wax, ac: HEX.wax }, brand: { bg: HEX.pink, fg: HEX.soot, ac: HEX.soot } },
  misuse: { wrong: '#B9772E', wrong2: '#8A4B2A' },
  fonts: {
    display: "'Familjen Grotesk', sans-serif", body: "'Familjen Grotesk', sans-serif", mono: "'Chivo Mono', monospace",
    files: [F('Familjen Grotesk', 400, 'fonts/FamiljenGrotesk-400.woff2'), F('Familjen Grotesk', 500, 'fonts/FamiljenGrotesk-500.woff2'), F('Familjen Grotesk', 600, 'fonts/FamiljenGrotesk-600.woff2'), F('Familjen Grotesk', 700, 'fonts/FamiljenGrotesk-700.woff2'), F('Chivo Mono', 400, 'fonts/ChivoMono-400.woff2')],
  },
  type: { displayWeight: 700, track: () => -0.03 },
  radius: { pill: 0, card: 0, panel: 0, chip: 0 },
  faceInfo: [
    { role: 'Display and text', family: 'Familjen Grotesk', weights: '400, 500, 600, 700', source: 'Familjen STHLM, Google Fonts', licence: 'SIL Open Font Licence 1.1' },
    { role: 'Values only', family: 'Chivo Mono', weights: '400', source: 'Omnibus-Type, Google Fonts', licence: 'SIL Open Font Licence 1.1' },
  ],
  weightNames: [[400, 'Regular'], [500, 'Medium'], [600, 'Semibold'], [700, 'Bold']],
  chars: ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789', '.,;:!?\'"()$%&@/+=*#'],
  uiType: [
    { name: 'D1', size: 160, line: 144, weight: 700, f: 'd', ls: -0.03, sample: 'Refill', use: 'The wordmark at scale, the cover' },
    { name: 'D2', size: 72, line: 72, weight: 600, f: 'd', ls: -0.02, sample: 'Fig leaf', use: 'Page heroes and section words' },
    { name: 'D3', size: 32, line: 36, weight: 600, f: 'd', ls: -0.01, sample: 'Green tomato and cedar', use: 'Names: scents, colours, faces' },
    { name: 'Text', size: 18, line: 26, weight: 400, sample: 'Trim the wick to 5 mm before you light it.', use: 'Descriptions, 56 characters at most' },
    { name: 'Small', size: 13, line: 18, weight: 500, sample: 'Poured in Marrickville', use: 'Captions, the running head' },
    { name: 'Value', size: 13, line: 16, weight: 400, f: 'm', sample: '300 g  about 60 h  Batch 1127', use: 'Weights, hours, hex, batch' },
  ],
  colours: [
    { name: 'Bottle', hex: HEX.bottle, role: 'The glass at its thickest: the book\'s main ground', share: 440 },
    { name: 'Wax', hex: HEX.wax, role: 'Poured soy wax, set: the light ground', share: 220 },
    { name: 'Soot', hex: HEX.soot, role: 'The wick after the first burn: ink on Wax and Pink', share: 150 },
    { name: 'Glass', hex: HEX.glass, role: 'The glass wall against daylight: quiet type on Bottle', share: 130 },
    { name: 'Pink', hex: HEX.pink, role: 'The uncoated label stock: the label', share: 110 },
    { name: 'Smoke', hex: HEX.smoke, role: 'A trimmed wick: quiet type on Wax', share: 90 },
    { name: 'Seam', hex: HEX.seam, role: 'The mould line on pressed glass: hairlines on Wax', share: 60 },
  ],
  roles,
  markGrid: { n: 10, note: 'The two l\'s stand as the walls of the glass.' },
  brand: {
    name: 'cullet', line: "Keep the glass. We'll refill it.", lineHtml: "Keep the glass.<br>We'll refill it.",
    description: 'Cullet pours scented candles into glass made from old bottles, in a unit in Marrickville, Sydney.',
    audience: 'People who keep one good candle and refill it. Gift buyers. Shops by the case.',
    contentsLead: 'Seven parts, from the studio to the shelf.',
    edition: { n: 'Edition 1', date: 'December 2026' },
    sectionNotes: { brand: 'Who pours it and how they talk', logo: 'The wordmark and the base stamp', colour: 'Bottle, Wax, Soot and one pink', type: 'One family, one mono', graphic: 'The label and the photographs', use: 'Phone, packaging, feed', close: 'One sheet and the Saturday counter' },
    statement: 'Candles poured into glass made from old bottles.',
    facts: [['Studio', 'Marrickville, Sydney. Three people pour on weekdays.'], ['Sells', 'The Saturday refill counter, stockists, cullet.example.'], ['Buys', 'People who keep one good candle and refill it. Gift buyers. Shops by the case.'], ['Range', 'Six scents in three sizes, 30 to 110 hours.']],
    supports: [{ t: 'Poured in Marrickville into old bottle glass.', use: 'Cover, label sheet, packaging' }, { t: 'Refills on Saturdays, 10 to 3, or by post.', use: 'Counter sign, web footer' }],
    exchange: { q: 'Which one burns longest?', a: "The large, about 110 hours. Trim the wick to 5 mm each time and it'll get there." },
    voice: [
      { t: 'Give the hours.', ex: 'About 60 hours, not "long-lasting".' },
      { t: 'Name the note.', ex: 'Fig leaf and green tomato, not "fresh".' },
      { t: 'Say what to do.', ex: 'Trim to 5 mm. Burn for two hours the first time.' },
      { t: 'Keep the glass in it.', ex: 'Bring it back on Saturday.' },
    ],
    words: [
      { write: 'About 60 hours.', not: 'Long-lasting luxury burn.', why: 'Hours are a fact.' },
      { write: 'Fig leaf, green tomato, cedar.', not: 'A fresh, uplifting blend.', why: 'Notes, not moods.' },
      { write: 'Bring the glass back.', not: 'Join our sustainability journey.', why: 'Say the action.' },
      { write: 'Poured 27 November.', not: 'Handcrafted with love.', why: 'A date beats a claim.' },
      { write: 'Refill for $44.', not: 'Save the planet and save 30%!', why: 'Price it plainly.' },
    ],
    markNote: ["The wordmark: lowercase, tight, the two l's as the glass walls.", 'The base stamp: pressed into every tumbler, never printed.'],
    stampArc: 'bottle glass  Marrickville',
    spaceLine: "Give the wordmark one 'c' of glass on every side.",
    misuseNotes: ["The label goes on glass. On a pale ground it's a sticker.", 'Lowercase, always.', 'The glass is only ever Bottle.'],
    harmony: `One green family and one pink: Bottle, Glass, Wax, Soot, Smoke and Seam sit between hue ${hue(HEX.soot)} and ${hue(HEX.bottle)}, and the Pink label stands apart at ${hue(HEX.pink)}.`,
    faceSample: 'Fig leaf, green tomato, cedar.',
    typeUse: { heading: 'Fig leaf', standfirst: 'Fig leaf, green tomato and cedar, poured into Bottle glass.', body: 'Trim the wick to 5 mm before you light it. Burn for two hours the first time so the wax melts to the edge of the glass. When it is done, bring the glass back on Saturday.', caption: 'Weights, hours and batch numbers are set in Chivo Mono, so the figures line up.' },
    deviceNote: { what: 'The label: a 90 x 30 mm strip of uncoated pale-pink stock, one third up the glass. Three rows: wordmark and number, scent, values.', where: 'On every tumbler, and on the glass in photographs.', dos: ['One label per object.', 'Real data in all three rows.', 'On glass or a photograph of glass.'] },
    rules: ['One label per object.', 'Label on glass only.', 'Glass is always Bottle.'],
    contactName: 'Hana Kovac', contactRole: 'Founder', email: 'hana@cullet.example', phone: '0491 570 158', site: 'cullet.example',
    version: 'Edition 1, December 2026',
  },
  hooks: {
    mark: (h, fg) => mark(h, fg),
    pages: {
      cover: PG.cover, contents: PG.contents, 'open-brand': PG.openBrand, who: PG.who, lines: PG.linesPage, voice: PG.voice, words: PG.words,
      'open-logo': PG.openLogo, mark: PG.mark, versions: PG.versions, space: PG.space, misuse: PG.misuse,
      'open-colour': P2.openColour, palette: P2.palette, system: P2.system, tints: P2.tints, wheel: P2.wheel, pairs: P2.pairs, proportion: P2.proportion,
      'open-type': P2.openType, faces: P2.faces, weights: P2.weights, scale: P2.scale, 'type-use': P2.typeUse,
      'open-graphic': P2.openGraphic, device: P2.device, grid: P2.grid, imagery: P2.imagery,
      'open-use': P2.openUse, digital: P2.digital, print: P2.print, social: P2.social, summary: P2.summary, contact: P2.contact,
    },
  },
  css: () => '',
};
export default theme;
