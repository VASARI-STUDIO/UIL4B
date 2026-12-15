// Daybook: a brand-guidelines kit whose 31 pages run in the order of a working day: Open, Set up, Make, Hand over, Tell, Close. Every page is a thing any business makes or puts up.
// Sample brand: Marlow Studio, a small design and print studio with a front shop in North Hobart. The one live thing on every page is the stamp in the foot, OPEN 09:00, CLOSE 17:00 (the shop's hours).
// Anybody (800, wide cut) carries the wordmark and one headline a page; Instrument Sans reads and prices; Spline Sans Mono sets literal values.
import { hooksFor, PARTS_NEUTRAL } from './pages.js';
import { TAG_W } from './tokens.js';
import { MENU_FILES } from './menufiles.js';
import { said, trimList } from '../../08_v2_book/lib/brand/said.js';

const F = (family, weight, file) => ({ family, weight, file });

// ---- The rules sheet. Six colours, one job each. Flare is the stamp and nothing else.
const RULES = {
  colours: [
    { name: 'Iron', hex: '#2A2019', job: 'Ink, the mark, the sign panels and the badge' },
    { name: 'Chalk', hex: '#F6F4EE', job: 'Labels, panels, and text on Iron, Rust or Flare' },
    { name: 'Fog', hex: '#DDE3DA', job: 'The page ground' },
    { name: 'Straw', hex: '#CBB28A', job: 'Item panels and the middle of the tone scale' },
    { name: 'Rust', hex: '#7A4A2B', job: 'The dark end of the tone scale, and kraft stock' },
    { name: 'Flare', hex: '#BE2F4A', job: 'The stamp, and nothing else', perPage: 1 },
    { name: 'Straw 100', hex: '#E5DAC6', of: 'Straw' }, { name: 'Straw 200', hex: '#D8C6A8', of: 'Straw' },
    { name: 'Rust 400', hex: '#AB8864', of: 'Rust' },
    { name: 'Iron 600', hex: '#5A4F46', of: 'Iron' },      // secondary text: 6.09 on Fog, 7.23 on Chalk
    { name: 'Fog 400', hex: '#B0B2AA', of: 'Fog' }, // hairlines only: 1.64 on Fog
  ],
  // Status tokens, web order only; never fields; each has a word and an icon. Measured on Chalk: 5.48, 5.39, 5.42.
  neutrals: [{ name: 'Open on Chalk', hex: '#3C6E3B' }, { name: 'Busy on Chalk', hex: '#8A5A00' }, { name: 'Closed on Chalk', hex: '#6B625A' }],
  highlight: { colour: 'Flare', perPage: 1 },
  sample: [
    'Marlow Studio', 'Marlowstudio', 'marlowstudio', 'North Hobart', 'Hobart', 'Tasmania', 'Elizabeth Street', 'TAS 7000',
    'Nell Marlow', 'Founder', '03 7010 4418', '(03) 7010 4418', '7010 4418', 'hello@marlowstudio.example', 'marlowstudio.example', 'Open 09:00',
    { re: '\\bMS\\b', flags: '', label: 'the MS monogram' },
    'Business cards', 'Letterhead', 'Tote bag', 'Swing tag', 'Poster, A2', 'Logo refresh', 'Studio hour', 'Print run',
    { re: '\\b\\d+(?:\\.\\d+)?\\s?(?:KB|MB)\\b', flags: 'i', label: 'file size (a customer\'s files page prints none)' },
    { re: '\\$(?:85(?:\\.50)?|48|120|36|14|22|1200|260|480|30)\\b', flags: '', label: 'sample prices' },
    'Made small, sent on time', 'Made small,', 'sent on time', 'Small studio, front shop', 'Open 09:00, close 17:00', 'Open from 09:00', 'Shut at 17:00', 'Back tomorrow at 09:00', 'Back at 09:00',
    'Say the hour, not the mood', 'Name the stock, then the size', 'Booked out is an answer', 'Proof first', 'Proofs go out by 14:00',
    'OPEN 09:00', 'CLOSE 17:00', 'The mark is a stamp', 'Open, busy, closed', 'Rust, in five steps', 'A working day, in six parts', 'The job sheet at 09:00', 'Open, then close',
    'Hours on the glass', 'Three signs for the door', 'Receipt and invoice, side by side', 'Today’s prices', 'The Friday note', 'A stand at the Saturday market',
    { re: '\\b(?:Fog|Iron|Chalk|Straw|Rust|Flare)\\b', flags: '', label: 'colour names (Fog, Iron, Chalk, Straw, Rust, Flare)' },
    { re: '#DDE3DA|#2A2019|#F6F4EE|#CBB28A|#7A4A2B|#BE2F4A|#3C6E3B|#8A5A00|#6B625A|#E5DAC6|#D8C6A8|#AB8864|#5A4F46|#B0B2AA', flags: 'i', label: "Daybook's palette hexes" },
    'Anybody', 'Instrument Sans', 'Spline Sans Mono',
    'One ink on the bag', 'The box, cut and folded', 'Carrier bag', 'Postal mailer', 'Book ahead for Thursday', 'Thursday 10:00', 'Badges, aprons, tees', 'Cup, tote and tee', 'Labels and stickers', 'Card, letterhead, envelope', 'Back soon is a post', 'Job card', 'Pull-up banner', 'Market stall', { re: '\\bNell\\b', flags: '', label: 'the sample first name' },
  ],
  mark: { colour: 'Iron', clear: '2X, half the mark\'s height' },
  money: { face: 'body', size: 24, line: 32, weight: 600, tabular: true },
  shadow: 'none',   // the 3D cover render's baked hard edge is exempt: data-rule-demo="3d"
  rings: 'solid',
  roles: {
    light: { surface: 'Fog', raised: 'Chalk', sunken: 'Fog', text: 'Iron', textSoft: 'Iron 600', quiet: 'Iron 600', border: 'Fog 400', focus: 'Iron', action: 'Iron', actionLabel: 'Chalk', success: 'Open on Chalk', warning: 'Busy on Chalk', danger: 'Closed on Chalk' },
    // Pipeline only: the book draws no dark page. Steps are the sheet's own; the status tokens are left out (they are 4.5 on Chalk, not on Iron).
    dark: { surface: 'Iron', raised: 'Iron 600', sunken: 'Iron', text: 'Chalk', textSoft: 'Fog', quiet: 'Fog', border: 'Iron 600', focus: 'Chalk', action: 'Chalk', actionLabel: 'Iron' },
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
    // the shop's hours: the stamp, the door and the email all print the same two times
    { key: 'open', value: '09:00', match: /\bopen (?:from )?(\d{2}:\d{2})/gi },
    { key: 'close', value: '17:00', match: /\b(?:close|shut at) (\d{2}:\d{2})/gi },
    { key: 'back', value: '09:00', match: /back (?:tomorrow )?at (\d{2}:\d{2})/gi },
    { key: 'phone', value: '(03) 7010 4418', match: /(\(03\) 7010 \d{4})/g },
    { key: 'email', value: 'hello@marlowstudio.example', match: /\b([\w.]+@[\w.]+\.example)\b/g },
    { key: 'cards', value: '48', match: /Business cards\D{0,16}\$(\d+)/gi },
    { key: 'logo', value: '1200', match: /Logo refresh\D{0,16}\$(\d+)/gi },
    { key: 'paper-mm', value: '80', match: /(\d+)[\s ]mm thermal/g }, { key: 'receipt-mm', value: '80', match: /receipt, (\d+)[\s ]mm wide/g },
    { key: 'bag-carrier', value: '320 x 400', match: /Carrier bag\W+(\d+ x \d+) mm/g }, { key: 'bag-mailer', value: '260 x 360', match: /Postal mailer\W+(\d+ x \d+) mm/g }, { key: 'bag-stock', value: '90', match: /(\d+) gsm paper/g },
    { key: 'box-size', value: '210 x 140 x 60', match: /Box (\d+ x \d+ x \d+) mm/g }, { key: 'box-sheet', value: '560 x 260', match: /Flat sheet (\d+ x \d+) mm/g }, { key: 'box-board', value: '350', match: /(\d+) gsm board/g },
    { key: 'stamp-size', value: `${TAG_W} x 48`, match: /\bstamp (\d{3} x \d{2})\b/g },
    { key: 'type-headline', value: '48 / 52', match: /Headline\W+Anybody\W+800\W+(\d+ \/ \d+)/g }, { key: 'type-lead', value: '24 / 32', match: /Lead\W+Instrument Sans\W+400\W+(\d+ \/ \d+)/g },
    { key: 'type-body', value: '16 / 24', match: /Body\W+Instrument Sans\W+400\W+(\d+ \/ \d+)/g }, { key: 'type-label', value: '13 / 17', match: /Label\W+Instrument Sans\W+600\W+(\d+ \/ \d+)/g },
    { key: 'min-screen', value: '48', match: /(\d+) px wide on screen/g }, { key: 'min-print', value: '16', match: /(\d+) mm wide in print/g },
    { key: 'stamp-clear', value: '24', match: /keeps (\d+) px of/g }, { key: 'clear-x', value: '2', match: /clear space is (\d)X/gi },
    { key: 'flare-on-iron', value: '2.80', match: /Flare on Iron\W+(\d\.\d{2})/g },
    // the price board's files (menufiles.js, read by the price-board page and the files page): a price-board file outside the list, or a size that is not the list's, fails. The price-* keys stay off the rules sheet (pages8.js).
    { key: 'price-files', value: MENU_FILES.map((f) => f[0]).join(', '), match: new RegExp(`price-board\\.(?!(?:${MENU_FILES.map((f) => f[1].toLowerCase()).join('|')})\\b)\\w+`, 'g') },
    ...MENU_FILES.map(([file, , , kb]) => ({ key: `price-size-${file.split('.')[1]}`, value: `${kb} KB`, match: new RegExp(`${file.replace('.', '\\.')}\\s+(\\d+ KB)`, 'g') })),
    ...[['Iron', '#2A2019'], ['Chalk', '#F6F4EE'], ['Fog', '#DDE3DA'], ['Straw', '#CBB28A'], ['Rust', '#7A4A2B'], ['Flare', '#BE2F4A']].map(([n, h]) => ({ key: `hex-${n.toLowerCase()}`, value: h, match: new RegExp(`\\b${n}\\W{0,10}(#[0-9A-Fa-f]{6})`, 'g') })),
  ],
  // Plain words (DU1). The key order is the order the rules sheet prints: stamp, mark, colour, type, money, print. 'roles' cites pages 5 to 7 (palette, pairs, tone-scale in PRO below).
  say: {
    highlight: 'One stamp a page, and the stamp is Flare.',
    tagOrder: 'The stamp reads OPEN, then CLOSE, always in that order.',
    tagTime: 'The stamp always reads OPEN 09:00, CLOSE 17:00.',
    tagGround: 'The stamp sits on Fog or Chalk, never on Iron or Straw.',
    mark: 'The mark is Iron or Chalk. Never Flare.',
    roles: 'Use only the colours on pages 5 to 7.',
    jamText: 'Flare text is big, 24 px or more. Small text is never Flare.',
    status: 'Open, Busy and Closed appear on the website and the door sign, each with a word and an icon.',
    elevation: 'No shadows. An Iron hairline for structure.',
    mono: 'Times in tables and on the stamp, colour codes and file names use the typewriter face.',
    money: 'Prices show whole dollars ($85). Cents appear only when a price has them ($85.50). Use Instrument Sans 600 so the numbers line up.',
    print: 'Print in one ink, Iron, on Chalk or Fog paper.',
  },
};
const stepHex = (n) => { const c = [...RULES.colours, ...RULES.neutrals].find((x) => x.name === n); if (!c) throw new Error(`rules sheet: no step ${n}`); return c.hex; };
const roleTokens = (set) => Object.fromEntries(Object.entries(set).map(([k, n]) => [k, stepHex(n)]));

// ---- The page list: 31 Pro, Free 7 (a strict subset, same order). Six parts of a working day, no openers.
const PRO = ['cover', 'contents', 'who', 'mark', 'palette', 'pairs', 'tone-scale', 'type', 'type-roles', 'space', 'misuse', 'stamp', 'status', 'labels', 'bags', 'boxes', 'job-sheet',
  'price-board', 'receipt', 'stationery', 'merch', 'uniform', 'signs', 'window', 'socials', 'booking', 'newsletter', 'event', 'rules', 'files', 'contact'];
const FREE = ['cover', 'palette', 'tone-scale', 'type', 'status', 'price-board', 'socials'];
const SECTIONS = [
  { n: 1, name: 'Open', key: 'open', ids: ['cover', 'contents', 'who', 'mark'] },
  { n: 2, name: 'Set up', key: 'setup', ids: ['palette', 'pairs', 'tone-scale', 'type', 'type-roles', 'space', 'misuse'] },
  { n: 3, name: 'Make', key: 'make', ids: ['stamp', 'status', 'labels', 'bags', 'boxes', 'job-sheet'] },
  { n: 4, name: 'Hand over', key: 'handover', ids: ['price-board', 'receipt', 'stationery', 'merch', 'uniform', 'signs', 'window'] },
  { n: 5, name: 'Tell', key: 'tell', ids: ['socials', 'booking', 'newsletter', 'event'] },
  { n: 6, name: 'Close', key: 'close', ids: ['rules', 'files', 'contact'] },
];
const TITLES = {
  cover: 'Marlow Studio', contents: 'A working day, in six parts', who: 'Small studio, front shop', mark: 'The mark is a stamp',
  palette: 'Six colours, Flare is the stamp', pairs: 'Which colours read on a label', 'tone-scale': 'Rust, in five steps', type: 'Anybody leads, sans reads', 'type-roles': 'Type, set as it is used',
  space: 'Space around the mark', misuse: 'Spoiling the mark and stamp', stamp: 'Open, then close', status: 'Open, busy, closed', labels: 'Labels and stickers',
  bags: 'One ink on the bag', boxes: 'The box, cut and folded', 'job-sheet': 'The job sheet at 09:00', 'price-board': 'Today’s prices', receipt: 'Receipt and invoice, side by side', stationery: 'Card, letterhead, envelope',
  merch: 'Cup, tote and tee', uniform: 'Badges, aprons, tees', signs: 'Three signs for the door', window: 'Hours on the glass', socials: 'Back soon is a post', booking: 'Book ahead for Thursday',
  newsletter: 'The Friday note', event: 'A stand at the Saturday market', rules: 'The rules sheet', files: 'Files and formats', contact: 'Questions before a print run',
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
    { name: 'Fog', hex: '#DDE3DA', role: 'The page ground', share: 38 }, { name: 'Chalk', hex: '#F6F4EE', role: 'Labels, panels, text on dark', share: 17 },
    { name: 'Iron', hex: '#2A2019', role: 'Ink, the mark, sign panels and the badge', share: 15 }, { name: 'Straw', hex: '#CBB28A', role: 'Item panels, the middle of the tone scale', share: 12 },
    { name: 'Rust', hex: '#7A4A2B', role: 'The dark end of the tone scale, kraft stock', share: 10 }, { name: 'Flare', hex: '#BE2F4A', role: 'The stamp, and nothing else', share: 8 },
  ],
  roles: { light: roleTokens(RULES.roles.light), dark: roleTokens(RULES.roles.dark) },
  rules: RULES,
  // A customer's book: the parts keep their names (they are the day of any business, with no clock times), and every title that carries the sample's story is neutral.
  fromBrand({ brand: b } = {}) {
    const nt = { ...PARTS_NEUTRAL.titles };
    // a page whose words the project has not given is left out: contact always (a project holds none), who until there is an about
    const k = said(b), omit = [...(k.contact ? [] : ['contact']), ...(k.about ? [] : ['who'])];
    return { titles: nt, pagelist: trimList({ PRO, FREE, SECTIONS, TITLES: nt }, omit) };
  },
  brand: {
    name: 'Marlow Studio', line: 'Made small, sent on time.', lineHtml: 'Made small,<br>sent on time.',
    description: 'Marlow Studio is a small design and print studio with a front shop in North Hobart. It makes labels, cards and packaging for local businesses and is open 09:00 to 17:00.',
    audience: 'Staff who print, post and put up signs, and the designers and printers who work for the studio.',
    supports: [{ t: 'Labels, cards and packaging, made small.', use: 'Bag and box' }, { t: 'Open from 09:00, shut at 17:00.', use: 'Window and listing' }],
    voice: [{ t: 'Say the hour, not the mood.', ex: 'Proofs go out by 14:00.' }, { t: 'Name the stock, then the size.', ex: 'Uncoated card, A6.' }, { t: 'Booked out is an answer.', ex: 'Thursday is booked out. Back at 09:00 on Friday.' }, { t: 'Proof first.', ex: 'You see it before we print it.' }],
    words: [{ write: 'Booked out', not: 'Unavailable', why: 'It tells the customer the work is in demand.' }, { write: 'Proofs go out by 14:00', not: 'Fast turnaround', why: 'A time can be checked. Fast cannot.' }, { write: 'Uncoated card, A6', not: 'Premium stock', why: 'A size and a stock a customer can repeat.' }, { write: 'Back at 09:00', not: 'Closed', why: 'It gives the next step.' }, { write: 'Proof first', not: 'Quality assured', why: 'It names what the customer gets to see.' }],
    contactName: 'Nell Marlow', contactRole: 'Founder', email: 'hello@marlowstudio.example', phone: '(03) 7010 4418', site: 'marlowstudio.example',
    version: 'Version 1.0, December 2026',
  },
  hooks: hooksFor(),
  css: () => '',
};
