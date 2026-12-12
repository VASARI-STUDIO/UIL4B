// Daybook: a brand-guidelines kit whose 30 pages run in the order of a bakery's day.
// Sample brand: Cold Prove, a bakery and cafe in North Hobart. The one live thing on every page is the bread tag in the foot, stamped BAKED 05:40, BEST BEFORE 14:00 (one loaf, on the book's clock).
// Anybody (800, wide cut) carries the wordmark and one headline a page; Instrument Sans reads and prices; Spline Sans Mono sets literal values.
import { hooksFor, PARTS_NEUTRAL } from './pages.js';
import { TAG_W } from './tokens.js';
import { MENU_FILES } from './menufiles.js';
import { said, trimList } from '../../08_v2_book/lib/brand/said.js';

const F = (family, weight, file) => ({ family, weight, file });

// ---- The rules sheet. Six colours, one job each. Jam is the bread tag and nothing else.
const RULES = {
  colours: [
    { name: 'Rye', hex: '#2A2019', job: 'Ink, the mark, the board and the apron' },
    { name: 'Flour', hex: '#F6F4EE', job: 'Labels, panels, and text on Rye, Crust or Jam' },
    { name: 'Fridge', hex: '#DDE3DA', job: 'The page ground: the cold room' },
    { name: 'Crumb', hex: '#CBB28A', job: 'Item panels and the middle of the bake scale' },
    { name: 'Crust', hex: '#7A4A2B', job: 'The dark end of the bake scale, and coffee items' },
    { name: 'Jam', hex: '#BE2F4A', job: 'The bread tag, and nothing else', perPage: 1 },
    { name: 'Crumb 100', hex: '#E5DAC6', of: 'Crumb' }, { name: 'Crumb 200', hex: '#D8C6A8', of: 'Crumb' },
    { name: 'Crust 400', hex: '#AB8864', of: 'Crust' },
    { name: 'Rye 600', hex: '#5A4F46', of: 'Rye' },      // secondary text: 6.09 on Fridge, 7.23 on Flour
    { name: 'Fridge 400', hex: '#B0B2AA', of: 'Fridge' }, // hairlines only: 1.64 on Fridge
  ],
  // Status tokens, web order only; never fields; each has a word and an icon. Measured on Flour: 5.48, 5.39, 5.42.
  neutrals: [{ name: 'Fresh on Flour', hex: '#3C6E3B' }, { name: 'Low on Flour', hex: '#8A5A00' }, { name: 'Sold out on Flour', hex: '#6B625A' }],
  highlight: { colour: 'Jam', perPage: 1 },
  sample: [
    'Cold Prove', 'Coldprove', 'coldprove', 'North Hobart', 'Hobart', 'Tasmania', 'Elizabeth Street', 'TAS 7000',
    'Ines Tolland', 'Head baker', '03 7010 4418', '(03) 7010 4418', '7010 4418', 'hello@coldprove.example', 'coldprove.example', 'Open 07:00',
    { re: '\\bCP\\b', flags: '', label: 'the CP monogram' },
    'Country sourdough', 'Rye and caraway', 'Cardamom bun', 'Salmon pie', 'Cheese and chive scroll', 'Olive and rosemary', 'Flat white', 'Long black', 'Baguette',
    { re: '\\b\\d+(?:\\.\\d+)?\\s?(?:KB|MB)\\b', flags: 'i', label: 'file size (a customer\'s files page prints none)' },
    { re: '\\$4\\.80|\\$9\\.40|\\$9\\.80|\\$5\\.20|\\$5\\.80|\\$4\\.40', flags: '', label: 'sample prices' },
    'Proved cold, gone by two', 'Dough cold-proved for 7 hours', 'cold-proved', 'cold-prove', 'Cold-proved 7 hours',
    'Open from 07:00', 'sold out by 14:00', 'Sold out by 14:00', 'Back tomorrow at 07:00', 'Baked 05:40', 'Rested overnight',
    'Say the time, not the mood', 'Name the loaf, then the flour', 'Sold out is an answer', 'Allergens first',
    'BAKED', 'BEST BEFORE', 'The mark is a bread tag', 'Fresh, low, sold out', 'Five stages of crust', 'The Saturday bake list', 'The bake sheet at 05:00', 'A day, in six parts', 'gone by two', 'bread tag', 'The walk-in', 'trays of dough', 'dough proves cold',
    'Hours on the glass', 'Four signs for the counter', 'The receipt, 80 mm wide', 'Hot chocolate', 'Back tomorrow at 07:00', 'Back at 07:00', 'Mix, 22:00', 'Prove, 02:00', 'Bake, 05:00', 'Open, 07:00', 'Sell out, 14:00', 'Close, 15:00',
    { re: '\\b(?:Fridge|Rye|Flour|Crumb|Crust|Jam)\\b', flags: '', label: 'colour names (Fridge, Rye, Flour, Crumb, Crust, Jam)' },
    { re: '#DDE3DA|#2A2019|#F6F4EE|#CBB28A|#7A4A2B|#BE2F4A|#3C6E3B|#8A5A00|#6B625A|#E5DAC6|#D8C6A8|#AB8864|#5A4F46|#B0B2AA', flags: 'i', label: "Daybook's palette hexes" },
    'Anybody', 'Instrument Sans', 'Spline Sans Mono',
    'One ink on the bag', 'The box, cut and folded', 'Baked, then best before', 'Baguette bag', 'Pastry bag', 'Bake sheet', 'What is in each loaf', 'Spoiling the mark and tag', 'Stoneground wheat', 'our own starter', 'Contains gluten', 'May contain tree nuts', 'Made in a shared kitchen', 'Salmon pie', 'Out of the oven at 05:40',
    'Aprons, tees, name badges', 'Order ahead for tomorrow', 'Tomorrow’s order', 'Order for Saturday', 'Saturday bake list', 'Five loaves', 'Loaves on the rack', 'Across the counter', 'The tray from above', 'The door before opening', 'Four loaves cooling', 'Four round sourdough', 'Gone by', { re: '\\bInes\\b', flags: '', label: 'the sample first name' },
  ],
  mark: { colour: 'Rye', clear: '2X, half the mark\'s height' },
  money: { face: 'body', size: 24, line: 32, weight: 600, tabular: true },
  shadow: 'none',   // the 3D cover render's baked hard edge is exempt: data-rule-demo="3d"
  rings: 'solid',
  roles: {
    light: { surface: 'Fridge', raised: 'Flour', sunken: 'Fridge', text: 'Rye', textSoft: 'Rye 600', quiet: 'Rye 600', border: 'Fridge 400', focus: 'Rye', action: 'Rye', actionLabel: 'Flour', success: 'Fresh on Flour', warning: 'Low on Flour', danger: 'Sold out on Flour' },
    // Pipeline only: the book draws no dark page. Steps are the sheet's own; the status tokens are left out (they are 4.5 on Flour, not on Rye).
    dark: { surface: 'Rye', raised: 'Rye 600', sunken: 'Rye', text: 'Flour', textSoft: 'Fridge', quiet: 'Fridge', border: 'Rye 600', focus: 'Flour', action: 'Flour', actionLabel: 'Rye' },
  },
  type: [   // the book's scale is 96, 48, 24, 16, 13; four sizes a page at most
    { role: 'Display', face: 'display', size: 96, line: 96, weight: 800 },
    { role: 'Headline', face: 'display', size: 48, line: 52, weight: 800 },
    { role: 'Lead', face: 'body', size: 24, line: 32, weight: 400 },
    { role: 'Price', face: 'body', size: 24, line: 32, weight: 600 },
    { role: 'Body', face: 'body', size: 16, line: 24, weight: 400 },
    { role: 'Strong', face: 'body', size: 16, line: 24, weight: 600 },
    { role: 'Label', face: 'body', size: 13, line: 17, weight: 600 },
    { role: 'Stamp', face: 'mono', size: 12, line: 16, weight: 400 },   // Spline Sans Mono: only the 400 static is on disk (spec asked for 500)
  ],
  facts: [
    // the clock is Mix 22:00 to Bake 05:00: 7 hours, never 24 (the dough is mixed the night before, not the day before)
    { key: 'proof-hours', value: '7', match: /(?:cold-proved(?: for)?|cold for)[\s ]+(\d+)[\s ]+hours?/gi },
    { key: 'proof-h', value: '7', match: /\bproof[\s ]+(\d+)[\s ]*h\b/gi },
    { key: 'mix-start', value: '22:00', match: /\bmix (\d{2}:\d{2})/gi }, { key: 'prove-start', value: '02:00', match: /\bprove (\d{2}:\d{2})/gi },
    { key: 'bake-start', value: '05:00', match: /\bbake (\d{2}:\d{2})/gi }, { key: 'sell-out-start', value: '14:00', match: /\bsell out (\d{2}:\d{2})/gi }, { key: 'close-start', value: '15:00', match: /\bclose (\d{2}:\d{2})/gi },
    { key: 'open', value: '07:00', match: /open(?: from)? (\d{2}:\d{2})/gi },
    { key: 'sold-out', value: '14:00', match: /sold out (?:by|at) (\d{2}:\d{2})/gi },
    { key: 'tag-baked', value: '05:40', match: /\bbaked (\d{2}:\d{2})/gi },   // the tag and the cards print the same bake time
    { key: 'tag-best-before', value: '14:00', match: /(?<!to )best before (\d{2}:\d{2})/gi },   // "oven to best before" on p14 is the span's name, not a stamp
    { key: 'bread-out', value: '05:40', match: /(?<!sold )(?:out|baked) at (\d{2}:\d{2})/gi },    { key: 'phone', value: '(03) 7010 4418', match: /(\(03\) 7010 \d{4})/g },
    { key: 'email', value: 'hello@coldprove.example', match: /\b([\w.]+@[\w.]+\.example)\b/g },
    { key: 'flat-white', value: '4.80', match: /Flat white\D{0,16}\$(\d\.\d{2})/gi },
    { key: 'country', value: '9.40', match: /Country sourdough\D{0,16}\$(\d\.\d{2})/gi },
    { key: 'baguette', value: '5.20', match: /Baguette\D{0,16}\$(\d\.\d{2})/gi }, { key: 'salmon', value: '9.80', match: /Salmon pie\D{0,16}\$(\d\.\d{2})/gi },
    { key: 'rye-loaf', value: '12', match: /Rye and caraway\D{0,16}\$(\d{2})(?!\.)/gi },
    { key: 'cardamom', value: '5.80', match: /Cardamom bun\D{0,16}\$(\d\.\d{2})/gi },
    { key: 'paper-mm', value: '80', match: /(\d+)[\s ]mm thermal/g }, { key: 'receipt-mm', value: '80', match: /receipt, (\d+)[\s ]mm wide/g },
    { key: 'oven', value: '230', match: /(\d{3}) ?°C\b/g },
    { key: 'bag-baguette', value: '120 x 600', match: /Baguette bag\W+(\d+ x \d+) mm/g }, { key: 'bag-loaf', value: '260 x 420', match: /Loaf bag\W+(\d+ x \d+) mm/g }, { key: 'bag-pastry', value: '180 x 230', match: /Pastry bag\W+(\d+ x \d+) mm/g }, { key: 'bag-stock', value: '90', match: /(\d+) gsm paper/g },
    { key: 'box-size', value: '210 x 140 x 60', match: /Box (\d+ x \d+ x \d+) mm/g }, { key: 'box-sheet', value: '560 x 260', match: /Flat sheet (\d+ x \d+) mm/g }, { key: 'box-board', value: '350', match: /(\d+) gsm board/g }, { key: 'box-count', value: '6', match: /(\d+) (?:pastries|cells|items)/g },
    { key: 'tag-shelf', value: '8 h 20', match: /(\d+ h \d+) min/g },
    { key: 'sourdough-count', value: '18', match: /Country sourdough\s+(\d+)\s/g }, { key: 'sourdough-in', value: '05:00', match: /Country sourdough\s+\d+\s+(\d{2}:\d{2})/g }, { key: 'sourdough-out', value: '05:40', match: /Country sourdough\s+\d+\s+\d{2}:\d{2}\s+(\d{2}:\d{2})/g },
    { key: 'rack-in', value: '05:00', match: /\bIn (\d{2}:\d{2})/g }, { key: 'rack-out', value: '05:40', match: /\bOut (\d{2}:\d{2})/g },
    { key: 'tag-size', value: `${TAG_W} x 48`, match: /\btag (\d{3} x \d{2})\b/g },
    { key: 'type-headline', value: '48 / 52', match: /Headline\W+Anybody\W+800\W+(\d+ \/ \d+)/g }, { key: 'type-lead', value: '24 / 32', match: /Lead\W+Instrument Sans\W+400\W+(\d+ \/ \d+)/g },
    { key: 'type-body', value: '16 / 24', match: /Body\W+Instrument Sans\W+400\W+(\d+ \/ \d+)/g }, { key: 'type-label', value: '13 / 17', match: /Label\W+Instrument Sans\W+600\W+(\d+ \/ \d+)/g },
    { key: 'min-screen', value: '48', match: /(\d+) px wide on screen/g }, { key: 'min-print', value: '16', match: /(\d+) mm wide in print/g },
    { key: 'tag-clear', value: '24', match: /keeps (\d+) px of/g }, { key: 'clear-x', value: '2', match: /clear space is (\d)X/gi },
    { key: 'jam-on-rye', value: '2.80', match: /Jam on Rye\W+(\d\.\d{2})/g },
    // the menu board's files (menufiles.js, read by p18 and p29): a menu-board file outside the list, or a size that is not the list's, fails. The menu-* keys stay off the rules sheet (pages8.js).
    { key: 'menu-files', value: MENU_FILES.map((f) => f[0]).join(', '), match: new RegExp(`menu-board\\.(?!(?:${MENU_FILES.map((f) => f[1].toLowerCase()).join('|')})\\b)\\w+`, 'g') },
    ...MENU_FILES.map(([file, , , kb]) => ({ key: `menu-size-${file.split('.')[1]}`, value: `${kb} KB`, match: new RegExp(`${file.replace('.', '\\.')}\\s+(\\d+ KB)`, 'g') })),
    ...[['Rye', '#2A2019'], ['Flour', '#F6F4EE'], ['Fridge', '#DDE3DA'], ['Crumb', '#CBB28A'], ['Crust', '#7A4A2B'], ['Jam', '#BE2F4A']].map(([n, h]) => ({ key: `hex-${n.toLowerCase()}`, value: h, match: new RegExp(`\\b${n}\\W{0,10}(#[0-9A-Fa-f]{6})`, 'g') })),
  ],
  // Plain words (DU1). The key order is the order the rules sheet prints: tag, mark, colour, type, money, print. 'roles' cites pages 5 to 7 (palette, pairs, bake-scale in PRO below).
  say: {
    highlight: 'One tag a page, and the tag is Jam.',
    tagOrder: 'The stamp reads BAKED, then BEST BEFORE, always in that order.',
    tagTime: 'The tag always reads BAKED 05:40, BEST BEFORE 14:00.',
    tagGround: 'The tag sits on Fridge or Flour, never on Rye or Crumb.',
    mark: 'The mark is Rye or Flour. Never Jam.',
    roles: 'Use only the colours on pages 5 to 7.',
    jamText: 'Jam text is big, 24 px or more. Small text is never Jam.',
    status: 'Fresh, Low and Sold out appear on the online order, each with a word and an icon.',
    elevation: 'No shadows. A Rye hairline for structure.',
    mono: 'Times in tables and on the tag, colour codes and file names use the typewriter face.',
    money: 'Prices under $10 show cents ($4.80). $10 and over do not ($12). Use Instrument Sans 600 so the numbers line up.',
    print: 'Print in one ink, Rye, on Flour or Fridge paper.',
  },
};
const stepHex = (n) => { const c = [...RULES.colours, ...RULES.neutrals].find((x) => x.name === n); if (!c) throw new Error(`rules sheet: no step ${n}`); return c.hex; };
const roleTokens = (set) => Object.fromEntries(Object.entries(set).map(([k, n]) => [k, stepHex(n)]));

// ---- The page list: 30 Pro, Free 7 (a strict subset, same order). Six parts of the day, no openers.
const PRO = ['cover', 'contents', 'who', 'mark', 'palette', 'pairs', 'bake-scale', 'type', 'type-roles', 'space', 'misuse', 'cabinet', 'allergens', 'tag', 'bags', 'boxes', 'trays',
  'menu-board', 'cups', 'signs', 'receipt', 'window', 'uniform', 'socials', 'preorder', 'newsletter', 'photos', 'rules', 'files', 'contact'];
const FREE = ['cover', 'palette', 'bake-scale', 'type', 'cabinet', 'menu-board', 'socials'];   // the spec lists cabinet before type, but its own Pro order has type first (pagelist needs Pro order)
const SECTIONS = [
  { n: 1, name: 'Mix', key: 'mix', ids: ['cover', 'contents', 'who', 'mark'] },
  { n: 2, name: 'Prove', key: 'prove', ids: ['palette', 'pairs', 'bake-scale', 'type', 'type-roles', 'space', 'misuse'] },
  { n: 3, name: 'Bake', key: 'bake', ids: ['cabinet', 'allergens', 'tag', 'bags', 'boxes', 'trays'] },
  { n: 4, name: 'Open', key: 'open', ids: ['menu-board', 'cups', 'signs', 'receipt', 'window', 'uniform'] },
  { n: 5, name: 'Sell out', key: 'sellout', ids: ['socials', 'preorder', 'newsletter', 'photos'] },
  { n: 6, name: 'Close', key: 'close', ids: ['rules', 'files', 'contact'] },
];
const TITLES = {
  cover: 'Cold Prove', contents: 'A day, in six parts', who: 'Rested overnight, gone by two', mark: 'The mark is a bread tag',
  palette: 'Six colours, Jam is the tag', pairs: 'Which colours read on a shelf tag', 'bake-scale': 'Crust follows the clock', type: 'Anybody leads, sans reads', 'type-roles': 'Type, set as it is used',
  space: 'Space around the mark', misuse: 'Spoiling the mark and tag', cabinet: 'Fresh, low, sold out', allergens: 'What is in each loaf', tag: 'Baked, then best before',
  bags: 'One ink on the bag', boxes: 'The box, cut and folded', trays: 'The bake sheet at 05:00', 'menu-board': 'Today’s board', cups: 'Cups and sleeves', signs: 'Four signs for the counter',
  receipt: 'The receipt, 80 mm wide', window: 'Hours on the glass', uniform: 'Aprons, tees, name badges', socials: 'Sold out is a post', preorder: 'Order ahead for tomorrow',
  newsletter: 'The Saturday bake list', photos: 'Photographs and their words', rules: 'The rules sheet', files: 'Files and formats', contact: 'Questions before a print run',
};
const PAGELIST = { PRO, FREE, SECTIONS, TITLES };

export default {
  id: 'daybook', name: 'Daybook', dir: new URL('.', import.meta.url), titles: TITLES, pagelist: PAGELIST,
  ground: '#DDE3DA', darkGround: '#2A2019', inkDark: '#2A2019', inkLight: '#F6F4EE', accent: '#2A2019',
  panels: { light: '#F6F4EE', dark: '#2A2019' }, button: { fill: '#2A2019', label: '#F6F4EE' },
  versionGrounds: { light: { bg: '#DDE3DA', fg: '#2A2019' }, dark: { bg: '#2A2019', fg: '#F6F4EE' }, brand: { bg: '#F6F4EE', fg: '#2A2019' } },
  misuse: { wrong: '#B83A3A', wrong2: '#2F8F5B' },
  fonts: {
    display: "'Anybody', sans-serif", body: "'Instrument Sans', sans-serif", mono: "'Spline Sans Mono', monospace",
    files: [F('Anybody', 800, 'fonts/Anybody-150-800.woff2'), F('Instrument Sans', 400, 'fonts/InstrumentSans-400.woff2'), F('Instrument Sans', 600, 'fonts/InstrumentSans-600.woff2'), F('Spline Sans Mono', 400, 'fonts/SplineSansMono-400.woff2')],
  },
  type: { displayWeight: 800, track: () => 0 },
  radius: { pill: 0, card: 0, panel: 0, chip: 0 },
  faceInfo: [
    { role: 'Wordmark and headline', family: 'Anybody', weights: '800, wide cut', source: 'Etcetera Type Co, Google Fonts', licence: 'SIL Open Font Licence 1.1', link: 'fonts.google.com/specimen/Anybody' },
    { role: 'Reading and every price', family: 'Instrument Sans', weights: '400, 600', source: 'Instrument, Google Fonts', licence: 'SIL Open Font Licence 1.1', link: 'fonts.google.com/specimen/Instrument+Sans' },
    { role: 'Times, hex and file names', family: 'Spline Sans Mono', weights: '400', source: 'Spline, Google Fonts', licence: 'SIL Open Font Licence 1.1', link: 'fonts.google.com/specimen/Spline+Sans+Mono' },
  ],
  weightNames: [[400, 'Regular'], [600, 'Semibold'], [800, 'ExtraBold']],
  chars: ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789', '.,;:!?\'"()$%&@/+=*#'],
  uiType: RULES.type.map((r) => ({ name: r.role, size: r.size, line: r.line, weight: r.weight, f: r.face === 'display' ? 'd' : r.face === 'mono' ? 'm' : 'b', sample: r.role, use: r.role })),
  colours: [
    { name: 'Fridge', hex: '#DDE3DA', role: 'The page ground: the cold room', share: 38 }, { name: 'Flour', hex: '#F6F4EE', role: 'Labels, panels, text on dark', share: 17 },
    { name: 'Rye', hex: '#2A2019', role: 'Ink, the mark, the board and the apron', share: 15 }, { name: 'Crumb', hex: '#CBB28A', role: 'Item panels, the middle of the bake scale', share: 12 },
    { name: 'Crust', hex: '#7A4A2B', role: 'The dark end of the bake scale, coffee items', share: 10 }, { name: 'Jam', hex: '#BE2F4A', role: 'The bread tag, and nothing else', share: 8 },
  ],
  roles: { light: roleTokens(RULES.roles.light), dark: roleTokens(RULES.roles.dark) },
  rules: RULES,
  // A customer's book: the six parts take generic names with no clock times, and every title that carries Cold Prove's story is neutral.
  fromBrand({ brand: b } = {}) {
    const neutral = ['Start', 'Foundations', 'Product', 'Places', 'Channels', 'Close'];
    const nt = { ...PARTS_NEUTRAL.titles };
    const secs = SECTIONS.map((s, i) => ({ ...s, name: neutral[i] }));
    // a customer's book leaves out the six bakery-only pages; contents, folios and part counts follow from the list
    const BAKERY = ['allergens', 'boxes', 'trays', 'menu-board', 'receipt', 'preorder'], keep = (l) => l.filter((x) => !BAKERY.includes(x));
    // a page whose words the project has not given is left out: contact always (a project holds none), photos always (a project holds no pictures), who until there is an about
    const k = said(b), omit = ['photos', ...(k.contact ? [] : ['contact']), ...(k.about ? [] : ['who'])];
    return { titles: nt, pagelist: trimList({ PRO: keep(PRO), FREE: keep(FREE), SECTIONS: secs, TITLES: nt }, omit) };
  },
  brand: {
    name: 'Cold Prove', line: 'Proved cold, gone by two.', lineHtml: 'Proved cold,<br>gone by two.',
    description: 'Cold Prove is a bakery and cafe in North Hobart that proves its dough cold for 7 hours and sells out by 14:00.',
    audience: 'Staff who print, post and put up signs, and the designers and printers who work for the shop.',
    supports: [{ t: 'Dough cold-proved for 7 hours.', use: 'Bag and box' }, { t: 'Open from 07:00, sold out by 14:00.', use: 'Window and listing' }],
    voice: [{ t: 'Say the time, not the mood.', ex: 'Out of the oven at 05:40.' }, { t: 'Name the loaf, then the flour.', ex: 'Country sourdough, stoneground wheat.' }, { t: 'Sold out is an answer.', ex: 'Rye and caraway is gone. Back tomorrow at 07:00.' }, { t: 'Allergens first.', ex: 'Contains gluten, sesame. May contain tree nuts.' }],
    words: [{ write: 'Sold out', not: 'Unavailable', why: 'It tells the customer the loaf was worth waiting for.' }, { write: 'Baked 05:40', not: 'Freshly baked', why: 'A time can be checked. Fresh cannot.' }, { write: 'Cold-proved 7 hours', not: 'Artisan', why: 'A number a customer can repeat.' }, { write: 'Back tomorrow at 07:00', not: 'Out of stock', why: 'It gives the next step.' }, { write: 'Contains sesame', not: 'May include allergens', why: 'Name the allergen.' }],
    contactName: 'Ines Tolland', contactRole: 'Head baker', email: 'hello@coldprove.example', phone: '(03) 7010 4418', site: 'coldprove.example',
    version: 'Version 1.0, December 2026',
  },
  hooks: hooksFor(),
  css: () => '',
};
