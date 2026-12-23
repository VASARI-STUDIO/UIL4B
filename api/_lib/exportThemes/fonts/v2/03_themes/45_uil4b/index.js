// Toolbook: the UI L4B kit. A brand-guidelines book of the real product: its 14-tool strip, its app panels, its token ramps.
// Sample brand: UI L4B itself. The one live thing on a page is a Hi marker on the tool the page shows. Geist reads and heads; Geist Mono sets literal values.
import { hooksFor } from './pages.js';
import { C, RAMP, track, ICON } from './tokens.js';
import { said, trimList } from '../../08_v2_book/lib/brand/said.js';

const F = (family, weight, file) => ({ family, weight, file });
const RAMP_STEPS_SHOWN = RAMP.filter((s) => s.step !== 500);   // step 500 is the accent itself

// ---- The page list: the 30 pages in book order, plus the four part openers. Free is the full book, so FREE equals PRO and carries the credit.
const PRO = ['cover', 'about',
  'open-mark', 'mark', 'construction', 'mark-grounds', 'misuse',
  'open-colour', 'palette', 'colour-roles',
  'type',
  'open-expression', 'device', 'voice', 'words',
  'open-in-use', 'social', 'email', 'slides', 'co-brand',
  'files', 'contact'];
// The spec pages status, iconography, app-screen, images, buttons, inputs, cards and code are cut; the rest are restyled section by section
const FREE = [...PRO];

// ---- The rules sheet. Six colours, one job each. Hi is a highlight and nothing else.
const RULES = {
  colours: [
    { name: 'Bone', hex: '#F5F5F2', job: 'The page' },
    { name: 'White', hex: '#FFFFFF', job: 'Panels' },
    { name: 'Ink', hex: '#121418', job: 'Text' },
    { name: 'Accent', hex: '#2A60E8', job: 'The brand blue. Fills, the mark, selected things' },
    { name: 'Night', hex: '#0B0C0E', job: 'The dark page' },
    { name: 'Hi', hex: '#E9FF64', job: 'The highlight. Once a page, behind dark text', perPage: 1 },
    { name: 'Stone', hex: '#E4E2DA', of: 'Bone' }, { name: 'Sand', hex: '#D6D3C8', of: 'Bone' },
    { name: 'Hairline', hex: '#DAD8CF', of: 'Bone' }, { name: 'Edge', hex: '#8C897E', of: 'Bone' },
    { name: 'Text 1', hex: '#50504A', of: 'Ink' }, { name: 'Text 2', hex: '#5F5F59', of: 'Ink' }, { name: 'Text 3', hex: '#66665F', of: 'Ink' },
    { name: 'Accent text', hex: '#2654C9', of: 'Accent' }, { name: 'Accent Ink', hex: '#F4F7FF', of: 'Accent' }, { name: 'Dark accent text', hex: '#7999E9', of: 'Accent' },
    { name: 'Dark text', hex: '#F2F1EC', of: 'Night' }, { name: 'Dark secondary', hex: '#BFBEB6', of: 'Night' }, { name: 'Dark muted', hex: '#8E8E88', of: 'Night' },
    { name: 'Night surface', hex: '#111215', of: 'Night' }, { name: 'Page dark', hex: '#060607', of: 'Night' }, { name: 'Night 4', hex: '#17181B', of: 'Night' }, { name: 'Night hairline', hex: '#202125', of: 'Night' },
    { name: 'Hi ink', hex: '#0F0F10', of: 'Hi' },
  ],
  // Status words and dots, the six category hues and the accent ramp: drawn by the book, each with a job in its own page, not a job on the sheet.
  neutrals: [
    { name: 'Ok', hex: '#15803D' }, { name: 'Ok word', hex: '#10622F' }, { name: 'Warn', hex: '#A16207' }, { name: 'Warn word', hex: '#7B4B05' }, { name: 'Err', hex: '#DC2626' }, { name: 'Err word', hex: '#A21A1A' },
    // The app's dark theme lifts status colours so they read on near-black (origin/main [data-theme="dark"] --ok/--warn/--err).
    { name: 'Ok dark', hex: '#4ADE80' }, { name: 'Warn dark', hex: '#FACC15' }, { name: 'Err dark', hex: '#F87171' },
    { name: 'Hue colour', hex: '#205FEB' }, { name: 'Hue type', hex: '#0F766E' }, { name: 'Hue component', hex: '#7C3AED' }, { name: 'Hue imagery', hex: '#AD5009' }, { name: 'Hue AI', hex: '#BE185D' }, { name: 'Hue icons', hex: '#047857' },
    ...RAMP_STEPS_SHOWN.map((s) => ({ name: `Accent ${s.step}`, hex: s.hex })),
  ],
  highlight: { colour: 'Hi', perPage: 1 },
  mark: { colour: 'Accent', clear: 'x on every side, where x is the width of the notch', min: '16 px' },
  money: { face: 'body', size: 24, line: 32, weight: 600, tabular: true },   // no prices are set in this book; the sheet needs the measures
  shadow: '0 12px 40px rgba(0,0,0,.07)',   // the app's one shadow, on a floating dialog only
  rings: 'solid',
  type: [   // the book's scale: 16:9 (A4 has its own in tokens.js SCALE)
    { role: 'Display', face: 'display', size: 96, line: 96, weight: 600 },
    { role: 'Title', face: 'display', size: 48, line: 52, weight: 600 },
    { role: 'Lead', face: 'body', size: 24, line: 32, weight: 400 },
    { role: 'Body', face: 'body', size: 16, line: 24, weight: 400 },
    { role: 'Label', face: 'body', size: 13, line: 18, weight: 500 },
    { role: 'Value', face: 'mono', size: 13, line: 18, weight: 400 },
    { role: 'Foot', face: 'body', size: 12, line: 16, weight: 500 },
  ],
  say: {
    colour: 'Use only the colours on the palette page.',
    accent: 'Blue is for fills, the mark and the thing you picked. Small blue text uses Accent text.',
    hi: 'Hi is a highlight. Once a page, and only behind dark text.',
    greys: 'Text 3 is for the quietest lines on Bone and White. Never on Stone or Sand.',
    mark: 'The mark is Accent on Bone, Accent Ink on blue and Dark text on Night. Leave x clear on every side.',
    type: 'Geist for words. Geist Mono for values: colour codes, ratios and file names.',
    headline: 'Headlines over 43 px are tracked at minus 0.02 em.',
    status: 'A status is a word, an icon and a colour. Never colour alone.',
    credit: 'Free exports carry "Made with UI L4B". Pro exports do not.',
    name: 'Write UI L4B with the space.',
  },
  // Every repeated number has a key and is set once. Counts come from the lists below; no page types them.
  // Hex facts: a name followed by its hex must be the sheet's hex. Lookbehinds keep a name from matching inside a longer one ("Accent Ink").
  facts: [
    { key: 'phone', value: '(07) 7010 0123', match: /(\(07\) 7010 \d{4})/g },
    { key: 'email', value: 'hello@uil4b.example', match: /\b([\w.]+@[\w.]+\.example)\b/g },
    { key: 'tools', value: '13', match: /(\d+) tools and one in beta/gi },
    { key: 'tools-listed', value: '14', match: /All (\d+) tools/gi },
    { key: 'mark-min', value: '16', match: /smaller than (\d+) px/gi },
    // each count is two facts, one per wording (an alternation with two groups reads only the first)
    { key: 'free-pages', value: String(FREE.length), match: /(\d+) pages, Free/gi },
    { key: 'free-is', value: String(FREE.length), match: /Free is (\d+)/gi },
    { key: 'pro-pages', value: String(PRO.length), match: /(\d+) pages, Pro/gi },
    { key: 'pro-is', value: String(PRO.length), match: /Pro is (\d+)/gi },
    { key: 'ink-bone', value: '16.9', match: /Ink on Bone\D{0,10}(\d+\.\d)(?!\d)/g },
    { key: 'accent-ink', value: '4.98', match: /Accent Ink on Accent\D{0,10}(\d+\.\d{2})(?!\d)/g },
    ...[
      ['Bone', '#F5F5F2'], ['White', '#FFFFFF'], ['Ink', '#121418', '(?<!Accent )(?<!Hi )'], ['Accent', '#2A60E8'], ['Night', '#0B0C0E'], ['Hi', '#E9FF64'],
      ['Stone', '#E4E2DA'], ['Sand', '#D6D3C8'], ['Hairline', '#DAD8CF'], ['Edge', '#8C897E'], ['Text 1', '#50504A'], ['Text 2', '#5F5F59'], ['Text 3', '#66665F'],
      ['Accent text', '#2654C9'], ['Accent Ink', '#F4F7FF'], ['Dark accent text', '#7999E9'], ['Dark text', '#F2F1EC'], ['Dark secondary', '#BFBEB6'], ['Dark muted', '#8E8E88'],
      ['Night surface', '#111215'], ['Page dark', '#060607'], ['Night 4', '#17181B'], ['Night hairline', '#202125'], ['Hi ink', '#0F0F10'],
    ].map(([n, h, look = '']) => ({ key: `hex-${n.toLowerCase().replace(/\s+/g, '-')}`, value: h, match: new RegExp(`${look}\\b${n}\\W{0,10}(#[0-9A-Fa-f]{6})`, 'g') })),
  ],
  // Every UI L4B string a customer's book must never print (check_brand_leak). The credit is the one allowed use: a customer's Free book prints "Made with UI L4B".
  sample: [
    { re: '(?<!Made with )UI L4B', flags: '', label: 'UI L4B outside the credit' },
    'UIL4B', 'uil4b', 'uil4b.com', 'uil4b.example', 'hello@uil4b.example', '(07) 7010 0123', '7010 0123',
    'Brand guidelines, Version 1.0', 'Toolbook', 'No more tab hoarding', 'Your UI and brand kit, from one app', 'From small jobs', 'To whole design systems', 'Still here when you return',
    'Create, Discover and Learn', 'Semantic Colour', 'Contrast Checker', 'Font Gallery', 'Font Pair', 'Type Scale', 'File Converter',
    'Pick a kit', 'Ink on Bone', 'Say what the tool did', 'Aspect & Resolution', '3D Model Converter', 'Alt Text', 'Icon Library', 'Emoji Library', 'Kerbside', 'Mobile app', 'Marketing site',
    'Geist', 'Geist Mono', 'Switzer',
    { re: '#2A60E8|#2654C9|#F4F7FF|#F5F5F2|#E4E2DA|#D6D3C8|#121418|#50504A|#5F5F59|#66665F|#0B0C0E|#111215|#060607|#F2F1EC|#BFBEB6|#8E8E88|#E9FF64|#0F0F10|#DAD8CF|#8C897E|#7999E9|#17181B|#202125', flags: 'i', label: "Toolbook's palette hexes" },
    { re: '#205FEB|#0F766E|#7C3AED|#AD5009|#BE185D|#047857|#15803D|#A16207|#DC2626|#10622F|#7B4B05|#A21A1A', flags: 'i', label: 'category and status hexes' },
    { re: RAMP_STEPS_SHOWN.map((s) => s.hex).join('|'), flags: 'i', label: "the accent ramp's hexes" },
    { re: '\\b\\d+(?:\\.\\d+)?\\s?(?:KB|MB)\\b', flags: 'i', label: 'file size (a customer\'s files page prints none)' },
    { re: '\\b(?:Bone|Night|Hi)\\b', flags: '', label: 'colour names Bone, Night, Hi (case-sensitive)' },
  ],
  roles: {
    light: { surface: 'Bone', raised: 'White', sunken: 'Stone', text: 'Ink', textSoft: 'Text 1', quiet: 'Text 3', border: 'Hairline', focus: 'Accent', action: 'Accent', actionLabel: 'Accent Ink', success: 'Ok', warning: 'Warn', danger: 'Err word' }, // Err (#DC2626) is 4.42 on Bone; the status pages set the error as text, so the role is the word tone (7.12), one hex on p13 and p28
    dark: { surface: 'Night', raised: 'Night surface', sunken: 'Page dark', text: 'Dark text', textSoft: 'Dark secondary', quiet: 'Dark muted', border: 'Night hairline', focus: 'Dark accent text', action: 'Accent', actionLabel: 'Accent Ink', success: 'Ok dark', warning: 'Warn dark', danger: 'Err dark' },
  },
};

// ---- The sections: eight, no openers. The foot nav and the contents page read these names; page numbers are computed from the list.
const SECTIONS = [
  { n: 1, name: 'Start', key: 'start', ids: ['cover', 'about'] },
  { n: 2, name: 'Logo', key: 'logo', ids: ['open-mark', 'mark', 'construction', 'mark-grounds', 'misuse'] },
  { n: 3, name: 'Colour and type', key: 'colour', ids: ['open-colour', 'palette', 'colour-roles', 'type'] },
  { n: 4, name: 'Expression', key: 'expression', ids: ['open-expression', 'device', 'voice', 'words'] },
  { n: 5, name: 'In use', key: 'in-use', ids: ['open-in-use', 'social', 'email', 'slides', 'co-brand'] },
  { n: 6, name: 'Files', key: 'files', ids: ['files', 'contact'] },
];
// the seven colours of the palette page, in its order; the shares are a draft until the build measures them. The palette title counts this list, so its number is never typed.
const SAMPLE_COLOURS = [
  { name: 'Bone', hex: C.bone, role: 'The page', share: 60 }, { name: 'White', hex: C.white, role: 'Panels', share: 18 }, { name: 'Ink', hex: C.ink, role: 'Text', share: 9 },
  { name: 'Text 3', hex: C.t3, role: 'The quietest text', share: 1 }, { name: 'Accent', hex: C.accent, role: 'The brand blue', share: 5 },
  { name: 'Night', hex: C.night, role: 'The dark page', share: 6 }, { name: 'Hi', hex: C.hi, role: 'The highlight', share: 1 },
];
const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
// Sample titles: the pages that are drawn keep their sample headline; a page not drawn yet takes the neutral one (its builder may sharpen it).
const TITLES = {
  cover: 'Brand guidelines', 'open-mark': 'Logo', 'open-colour': 'Colour and type', 'open-expression': 'Expression', 'open-in-use': 'In use', about: 'What we make, and who it is for', mark: 'The mark and the lockup', construction: 'How the mark is built', 'mark-grounds': 'The mark on each colour', misuse: 'What not to do', icons: 'App icon and favicon',
  palette: 'The colours, by how much they are used', 'colour-roles': 'Light and dark', grounds: 'Light, dark and brand grounds', 'ink-ladder': 'Four steps of ink', status: 'How a screen reports what happened',
  type: 'Typefaces', scale: 'Sizes for each kind of text', iconography: 'Interface icons on a 24 grid', 'app-screen': 'A product screen, built from the roles', images: 'Crop to four ratios and describe each',
  buttons: 'Every button, from rest to pressed', inputs: 'A field, from empty to error', cards: 'Cards, badges and alerts',
  device: 'The Field and the Strip', voice: 'How we sound', words: 'Words we use, and words we don’t',
  social: 'Shared images, in their real proportions', email: 'Email and documents', slides: 'Slides', 'co-brand': 'Working with partners',
  code: 'Tokens as code', files: 'Files in this download', contact: 'Questions about this book',
};
// A customer's book: no UI L4B tool names, homepage lines or kit vocabulary in a title. One neutral title for every id.
const NEUTRAL = {
  cover: 'Brand guidelines', 'open-mark': 'Logo', 'open-colour': 'Colour and type', 'open-expression': 'Expression', 'open-in-use': 'In use', about: 'About the brand', mark: 'The mark and the lockup', construction: 'How the mark is built', 'mark-grounds': 'The mark on each colour', misuse: 'What not to do', icons: 'App icon and favicon',
  palette: 'The colours, by how much they are used', 'colour-roles': 'Light and dark', grounds: 'Light and dark grounds', 'ink-ladder': 'Text on each ground', status: 'How a screen reports what happened',
  type: 'Typefaces', scale: 'Sizes for each kind of text', iconography: 'Interface icons', 'app-screen': 'A product screen, built from the roles', images: 'Images and their words',
  buttons: 'Buttons and their states', inputs: 'Fields and their states', cards: 'Cards, badges and alerts',
  device: 'The Field and the Strip', voice: 'How we sound', words: 'Words to use and avoid',
  social: 'Social images', email: 'Email and documents', slides: 'Slides', 'co-brand': 'Working with partners',
  code: 'Tokens as code', files: 'Files in this download', contact: 'Questions about this book',
};
const PAGELIST = { PRO, FREE, SECTIONS, TITLES };

const stepHex = (n) => { const c = [...RULES.colours, ...RULES.neutrals].find((x) => x.name === n); if (!c) throw new Error(`rules sheet: no step ${n}`); return c.hex; };
const roleTokens = (set) => Object.fromEntries(Object.entries(set).map(([k, n]) => [k, stepHex(n)]));

export default {
  id: 'uil4b', name: 'Toolbook', dir: new URL('.', import.meta.url), titles: TITLES, pagelist: PAGELIST,
  ground: C.bone, darkGround: C.night, inkDark: C.ink, inkLight: C.darkText, accent: C.accent,
  panels: { light: C.white, dark: C.nightSurf }, button: { fill: C.accent, label: C.accentInk },
  versionGrounds: { light: { bg: C.bone, fg: C.ink }, dark: { bg: C.night, fg: C.darkText }, brand: { bg: C.accent, fg: C.accentInk } },
  misuse: { wrong: C.err, wrong2: C.ok },
  fonts: {
    display: "'Geist', sans-serif", body: "'Geist', sans-serif", mono: "'Geist Mono', monospace",
    files: [F('Geist', 400, 'fonts/Geist-400.woff2'), F('Geist', 500, 'fonts/Geist-500.woff2'), F('Geist', 600, 'fonts/Geist-600.woff2'), F('Geist Mono', 400, 'fonts/GeistMono-400.woff2')],
  },
  type: { displayWeight: 600, track },
  radius: { pill: 999, card: 12, panel: 12, chip: 999 },
  faceInfo: [
    { role: 'Headlines, words and every label', family: 'Geist', weights: '400, 500, 600', source: 'Vercel, the Geist Project Authors', licence: 'SIL Open Font Licence 1.1', link: 'github.com/vercel/geist-font' },
    { role: 'Values: colour codes, ratios, file names', family: 'Geist Mono', weights: '400', source: 'Vercel, the Geist Project Authors', licence: 'SIL Open Font Licence 1.1', link: 'github.com/vercel/geist-font' },
  ],
  weightNames: [[400, 'Regular'], [500, 'Medium'], [600, 'Semibold']],
  chars: ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789', '.,;:!?\'"()$%&@/+=*#'],
  // the brand adapter fills samples by the names Display, Title, Lead, Body, Label and Mono; the sheet calls the mono role Value
  uiType: RULES.type.map((r) => ({ name: r.role === 'Value' ? 'Mono' : r.role, size: r.size, line: r.line, weight: r.weight, f: r.face === 'display' ? 'd' : r.face === 'mono' ? 'm' : 'b', sample: r.role, use: r.role })),
  // the seven colours of the palette page, in its order; the shares are a draft until the build measures them
  colours: SAMPLE_COLOURS,
  roles: { light: roleTokens(RULES.roles.light), dark: roleTokens(RULES.roles.dark) },
  rules: RULES,
  // A customer's book: one neutral title for every page; the section names are already plain.
  // A customer's book: one neutral title for every page. A page whose words the project has not given is left out (voice, words, contact, and about when
  // there is no about); the contents, openers and page numbers follow the pages left.
  fromBrand({ brand: b }) {
    const k = said(b), omit = [...(k.about ? [] : ['about']), ...(k.voice ? [] : ['voice']), ...(k.words ? [] : ['words']), ...(k.contact ? [] : ['contact'])];
    return { titles: { ...NEUTRAL }, pagelist: trimList({ PRO, FREE, SECTIONS: SECTIONS.map((x) => ({ ...x })), TITLES: { ...NEUTRAL } }, omit) };
  },
  brand: {
    // The name has a no-break space (U+00A0): it reads as "UI L4B" and never wraps, and check_brand_leak's own name token (built from brand.name, case-insensitive)
    // then cannot match the credit "Made with UI L4B" that a customer's Free book must print. The sample regex 'UI L4B outside the credit' still catches the name anywhere else.
    name: 'UI L4B', line: 'Your UI and brand kit, from one app.', lineHtml: 'Your UI and brand kit,<br>from one app.',
    description: 'UI L4B is a web app for making UI and brand kits and exporting them as books, sheets and code.',
    audience: 'People who design and build websites and apps.',
    supports: [{ t: 'From small jobs.', use: 'Headlines' }, { t: 'To whole design systems.', use: 'Headlines' }, { t: 'Still here when you return.', use: 'Headlines' }],
    voice: [{ t: 'Say what happened.', ex: 'Your settings are saved.' }, { t: 'Say what the number is.', ex: 'The invite went to 3 people.' }, { t: 'Name the next step.', ex: 'Fix the email address, then send the invite again.' }],
    words: [{ write: 'Invite sent', not: 'Success!', why: 'It says what happened and to whom.' }, { write: 'Needs attention', not: 'Oops', why: 'It says what to look at.' }, { write: 'Saved', not: 'Stored safely', why: 'It says what happened and nothing more.' }],
    contactName: 'UI L4B', contactRole: 'Support', email: 'support@uil4b.com', phone: '', site: 'uil4b.com', // UI L4B's real contact: support address, no phone
    version: 'Version 1.0, December 2026',
  },
  hooks: hooksFor(),
  css: () => '.t{text-wrap:pretty}'
    // the outlined tag on a colour the kit added to the person's own; drawn by CSS, so no name's text holds it
    + '.added{text-align:left;padding-left:10px}.added-start{padding-left:0}'
    + '.added::after{content:"Added by the kit";display:inline-block;padding:0 7px;border:1px solid currentColor;border-radius:4px;font-family:inherit;font-size:13px;line-height:18px;font-weight:500;white-space:nowrap}',
};
