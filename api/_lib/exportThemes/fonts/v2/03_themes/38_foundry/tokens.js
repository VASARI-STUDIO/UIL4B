// Quarterday's colour tokens. `C` is the demo data and is read only by the data block in index.js.
// Every page and hook reads colours through tk(theme), which resolves them from theme.colours and theme.roles,
// so a real brand's colours flow through without a fixed hex in a page function.
import { ramp, ownRamp, mix, contrast, textOn, oklch, fromOklch } from '../../08_v2_book/lib/tones.js';
import { ensureContrast } from '../../08_v2_book/lib/brand/palette.js';
import { esc } from '../../08_v2_book/lib/blocks.js';
export const C = { ledger: '#16171A', paper: '#F5F5F2', marigold: '#E8B23A', fern: '#2F6B4F', clay: '#C4664A', marker: '#E9FF64', line: '#DAD8CF' };

// colour roles a page may ask for: ink (the dark neutral), ground (the page), highlight, positive, warning
export function tk(theme) {
  const by = (k, d) => (theme.colours.find((c) => c.key === k) || {}).hex || d;
  const R = theme.roles;
  return {
    ink: by('ink', theme.source && theme.pal ? theme.pal.ink.hex : R.light.action), paper: theme.ground, hi: by('highlight', R.light.warning), pos: by('positive', R.light.success), warn: by('warning', R.light.danger),
    marker: theme.marker, markerInk: theme.markerInk || theme.inkDark,
    // the one big figure: Fern in the Quarterday book; a customer's book uses its own accent, darkened until it reads on the ground (BL1a2)
    money: theme.source && theme.pal ? ensureContrast(theme.pal.accent.hex, theme.ground, 4.5) : by('positive', R.light.success),
    line: R.light.border, raised: R.light.raised, sunk: R.light.sunken, text: R.light.text, quiet: R.light.quiet,
    dline: R.dark.border, draised: R.dark.raised, dsurface: R.dark.surface,
  };
}

// a colour's share of use as a page prints it; under one point it reads "<1%" (Lime, the highlight)
export const sharePct = (share, tot) => { const p = (share / tot) * 100; return p < 1 ? '<1%' : `${Math.round(p)}%`; };

// ---- Sample content (BL1a). The pages draw Quarterday's own sample app: invoices, clients, "set aside", BAS, the five quarter states.
// A customer's export must never show it. When a brand is applied (theme.source is set) every page, divider and hook output passes
// through swapSample, the one place that says what each sample string becomes: neutral template words (Client one, Item, Done, Due 28 Oct).
// The unbranded book (no theme.source) is returned untouched. AT2b: the sample's money, dates, durations and numbers go too (SLOTS below): a customer's book
// carries a zero slot in the quiet colour, never a figure from Quarterday's world.
const two = (s) => { const w = s.split(' '); if (w.length < 2) return s; const k = Math.ceil(w.length / 2); return `${w.slice(0, k).join(' ')}<br>${w.slice(k).join(' ')}`; };
const LITERAL = [
  ['Set aside $312 from invoice 0048', 'Saved $312 on item 0048'],
  ['Your BAS is due on 28 October. Your set-aside is ready.', 'Your item is due on 28 October. It is ready.'],
  ['Due in 6 days. Lodge by 28 October.', 'Due in 6 days, on 28 October.'],
  ['A sole trader reads these numbers to pay tax. Write them the same way everywhere.', 'A customer reads these numbers to act on them. Write them the same way everywhere.'],
  ['The trader\'s calendar, not the tax office\'s.', 'Your own calendar, not a code.'],
  ['The website, the app and the printed quarter statement.', 'Website, app and print.'],
  ['The first quarter of 2024.', 'Add the year.'],
  ['The September quarter, July to September', 'Period one, start to end'],
  ['Nothing to pay this quarter', 'Nothing due this period'],
  ['We could not reach your bank. Try again.', 'We could not connect. Try again.'],
  ['Tax set aside', 'Total saved'],
  ['Next BAS due', 'Next due'],
  ['Ready to lodge', 'Ready'],
  ['Bank not reached', 'Not connected'],
  ['Setting aside', 'Saving'],
  ['Tax component', 'Fee part'],
  ['Lodged 21 October.', 'Done 21 October.'],
  ['Allocated $312', 'Assigned $312'],
  ['Do not fill a second quarter. One is sorted, three are not.', 'Do not fill a second quarter. One carries the highlight.'],
  ['Do not move the filled quarter. It sits top right.', 'Do not move the filled quarter. It keeps its place.'],
  ['Do not stretch it. The circle stays a circle.', 'Do not stretch it. Keep its proportions.'],
  ['Only the sorted quarter may take Lime.', 'Only the filled quarter may take Lime.'],
  ['The filled quarter is the sorted one.', 'One quarter carries the highlight.'],
  ['Put the real This quarter screen in the phone.', 'Put your real screen in the phone.'],
  ['in Fern', 'in the accent'], // the customer's big figure takes the brand accent (tk.money); shorter, so a wide mono callout stays clear of the phone
  ['The six fields at the share we use them. Mostly Paper.', 'The brand colours as fields, at the share we use them.'],
  ['Harlow Joinery', 'Client one'], ['Mende Studio', 'Client two'], ['Okoro Print', 'Client three'], ['Lindqvist Studio', 'Client four'],
  ['Tran Ceramics', 'Client five'], ['Pell and Dunn', 'Client six'], ['Wicks Bakery', 'Client seven'], ['Ashby Cycles', 'Client eight'], ['Okafor Stone', 'Client nine'],
];
const REGEX = [
  [/Lodge BAS/g, 'Submit'], [/Lodge by/g, 'Due'], [/Lodged/g, 'Done'], [/\bLodge\b/g, 'Submit'], [/\blodge\b/g, 'submit'],
  [/a BAS quarter/g, 'a period'], [/Your BAS/g, 'Your item'], [/\bBAS\b/g, 'order'],
  [/Search invoices/g, 'Search items'], [/See invoices/g, 'View items'], [/Invoiced/g, 'Total'], [/\bInvoices\b/g, 'Items'], [/\binvoices\b/g, 'items'], [/\binvoice\b/g, 'item'],
  [/\bGST\b/g, 'Fee'],
  [/\bSet aside\b/g, 'Saved'], [/\bset aside\b/g, 'saved'], [/\bset-aside\b/g, 'saved'],
  [/This quarter/g, 'This period'], [/\bthis quarter\b/g, 'this period'],
  [/\bsole trader\b/g, 'customer'],
];
// a made-up money, date or number inside a phrase becomes plain words (never a run of zeros); a line that is only a date, period or figure is removed
// (see DROP). The aligned columns of amounts stay: their zero digits demonstrate tabular alignment.
const PHRASES = [
  [/Due in\s?(<span data-role="highlight"[^>]*>)6 days(<\/span>)/g, 'Due $1soon$2'], // a highlight chip keeps its shape and carries a word
  [/(<span data-role="highlight"[^>]*>)28 Oct(?:ober)?(<\/span>)/g, '$1soon$2'],
  [/Due in<br>6 days/g, 'Due<br>soon'],
  [/Due<br>28 October\./g, 'Check it,<br>then submit.'],
  [/>28 October</g, '>Soon<'], // a lone date on a statement row ("Next due")
  [/Saved \$312 on item 0048/g, 'Item saved'],
  [/Saved \$312\b/g, 'Item saved'],
  [/Saved, July to September/g, 'Saved this period'],
  [/Your item is due on 28 October\. It is ready\./g, 'Your item is ready.'],
  [/Due in 6 days, on 28 October\./g, 'Due soon.'],
  [/Due in 6 days\. (?:Lodge by|Due) 28 October\./g, 'Due soon.'],
  [/Due in 6 days/g, 'Due soon'],
  [/Done 21 October\b/g, 'Done'],
  [/\bDue 28 Oct(?:ober)?\b/g, 'Due soon'],
  [/Assigned \$312/g, 'Assigned to it'],
  [/30% of \$4,180/g, '30% of the total'],
  [/\bQ1 FY27\b/g, 'A period code'],
  [/Statement 00\d\d/g, 'Statement'],
];
// sample-world data becomes a neutral slot in the quiet colour. Money keeps its shape (digits to 0, no sign), a date reads "00 Mon", a duration "0 days",
// a number "0000". Applied to text nodes only (never an attribute or a path), so a hex colour or a coordinate is never touched.
const MON = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
const SLOTS = [
  [/\$(\d[\d,]*)(\.\d\d)?/g, (m, a, b) => a.replace(/\d/g, '0') + (b ? '.00' : '')], // $4,180: digits to 0, no sign
  [new RegExp('\\b\\d{1,2} ' + MON + '\\b', 'g'), () => '00 Mon'],
  [/\b(?:Jul|July) to (?:Sep|September)\b/g, () => 'Start to end'],
  [/\b\d+ days\b/g, () => '0 days'],
  [/\bQ\d FY\d\d\b/g, () => 'Q0 FY00'],
  [/\b00\d\d\b(?!\s?\d)/g, () => '0000'], // invoice and statement numbers (a phone number's first group is followed by more digits)
];
// a slot is marked with control characters while the regexes run, then wrapped once, so no slot is ever matched inside another's span
const slotText = (txt, quiet) => {
  let o = txt;
  if (/^\s*\d[\d,]*\.\d\d\s*$/.test(txt)) o = `\u0001${txt.replace(/\d/g, '0')}\u0002`; // a whole text node that is one amount without its sign (a contrast ratio always carries ":1")
  for (const [re, fn] of SLOTS) o = o.replace(re, (...a) => `\u0001${fn(...a)}\u0002`);
  return o.replace(/\u0001/g, `<span style="opacity:.55">`).replace(/\u0002/g, '</span>');
};
// a text line that is only a date, a period, a count of days, a number or the big figure is dropped from a customer's book (with the figure's own caption)
const DROP = /<div (?:data-role="money" )?class="t[^"]*"(?: data-slot="[^"]*"| data-fixed)? style="[^"]*">\s*(?:<span style="opacity:\.55">(?:00 Mon|Start to end|Q0 FY00|0 days|0000|0,000)<\/span>|(?:saved so far|saved))\s*<\/div>/g;
const COLOUR_WORDS = [['Ledger', 'Ink'], ['Paper', 'Ground'], ['Marigold', 'Warning'], ['Fern', 'Positive'], ['Clay', 'Danger'], ['Lime', 'Highlight']];
// The customer's own words are never sample words: a brand called Paper & Clay, a colour called Sun-Bleached Fern or a line that says "in 3 days" keeps
// every letter. Each of their strings that a rule below would touch is lifted out of the page before the rules run and put back after them.
const OURS = [...COLOUR_WORDS.map(([a]) => new RegExp('\\b' + a + '\\b')), ...[...REGEX, ...SLOTS].map(([re]) => new RegExp(re.source, re.flags.replace('g', '')))];
const touched = (s) => OURS.some((re) => re.test(s)) || LITERAL.some(([a]) => s.includes(a) || s.includes(a.replace(/\.$/, '')));
const SHIELDS = new WeakMap();
const stringsOf = (v, out = new Set()) => {
  // a page may print one sentence of a longer text, so each sentence counts as well as the whole
  if (typeof v === 'string') { for (const s of [v, ...v.split(/(?<=[.!?])\s+|\n+/)]) { const w = s.trim().replace(/[.!?]+$/, ''); if (w && touched(w)) out.add(w); } }
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (k !== 'logo' && k !== 'fonts') stringsOf(x, out);
  return out;
};
function shieldsOf(theme) {
  if (!SHIELDS.has(theme.source)) {
    const all = [...stringsOf([theme.source, theme.brand.name, theme.brand.line, (theme.colours || []).map((c) => c.name)])].sort((a, b) => b.length - a.length);
    const re = (s) => new RegExp('(?<![\\w-])' + s.split(/\s+/).map((w) => esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(?:\\s|&nbsp;|<[^>]{0,400}>)+') + (/\s/.test(s) ? '' : '(?! \\d)') + '(?![\\w-])', 'g');
    SHIELDS.set(theme.source, { many: all.filter((s) => /\s/.test(s)).map(re), one: all.filter((s) => !/\s/.test(s)).map(re) });   // one word ("Paper 100") is still a step of a scale when a number follows
  }
  return SHIELDS.get(theme.source);
}
export function swapSample(html, theme) {
  if (!theme || !theme.source) return html;
  if (Array.isArray(html)) return html.map((h) => swapSample(h, theme));
  if (typeof html !== 'string') return html;
  const D = ((theme.uiType || []).find((u) => u.name === 'Display') || {}).sample || theme.brand.name;
  const words = D.split(' '), last = words.pop();
  let s = html;
  s = s.replace(/Every quarter, already (<span[^>]*>)sorted\.(<\/span>)/g, (m, a, b) => (words.length ? `${words.join(' ')} ` : '') + `${a}${last}${b}`);
  s = s.split('Every quarter,<br>already sorted.').join(two(D)).split('Every quarter, already sorted.').join(D).split('Every quarter, sorted.').join(D);
  s = s.split('Tax set aside from every invoice.').join(D);
  // a customer's letter mark is an SVG glyph set at 38; at 100 px or less it is artwork, not a size of the book's type, so the size audit skips it (the big mark on p02 stays counted)
  s = s.replace(/<svg width="(\d+)" height="\1" viewBox="0 0 64 64">(<rect [^>]*\/>)<text /g, (m, w, r) => (+w <= 100 ? `<svg data-nocheck width="${w}" height="${w}" viewBox="0 0 64 64">${r}<text ` : m));
  const kept = [], shields = shieldsOf(theme), lift = (list) => { for (const re of list) s = s.replace(re, (m) => `\u0003${kept.push(m) - 1}\u0004`); };
  lift(shields.many);
  for (const [a, b] of LITERAL) s = s.split(a).join(b);
  lift(shields.one);
  for (const [a, b] of REGEX) s = s.replace(a, b);
  // Quarterday's six colour names become role words, unless the customer's own palette uses that name
  const own = new Set((theme.colours || []).map((c) => c.name));
  for (const [a, b] of COLOUR_WORDS) if (!own.has(a)) s = s.replace(new RegExp('\\b' + a + '\\b', 'g'), b);
  for (const [a, b] of PHRASES) s = s.replace(a, b);
  const quiet = theme.roles.light.quiet;
  s = s.replace(/>([^<>]+)</g, (m, txt) => '>' + slotText(txt, quiet) + '<');
  s = s.replace(DROP, '');
  while (/\u0003\d+\u0004/.test(s)) s = s.replace(/\u0003(\d+)\u0004/g, (m, i) => kept[i]);   // a shorter string can sit inside a longer one
  return s;
}

// the faces a customer's book names. The sample says Geist and Geist Mono; a customer's pages read the names from theme.faceInfo, never from here.
// A face name drops its axis note ("Archivo, width 125" is Archivo). `mono` is empty when the book has no mono face of its own.
const famName = (f) => String(f.family).split(',')[0].trim();
export function faceNames(theme) {
  const F = theme.faceInfo || [], isMono = (f) => /mono/i.test(f.family) || /^(values|times)/i.test(f.role);
  const mono = F.find(isMono), body = F.find((f) => !isMono(f) && /text|body/i.test(f.role)) || F.find((f) => !isMono(f)) || F[0];
  const names = [...new Set(F.map(famName))], list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] || '';
  const wts = (n) => [...new Set(F.filter((f) => famName(f) === n).flatMap((f) => String(f.weights).split(/\s*,\s*/)))].sort((a, b) => a - b).join(', ');
  return { body: body ? famName(body) : '', mono: mono ? famName(mono) : '', all: names, line: names.map((n) => `${n} ${wts(n)}`).join('. ') + '.', title: list && list.length <= 34 ? list : 'The typefaces' };
}

// ---- BL1a2: the colours a customer's book draws with. Only called when theme.source is set; the unbranded book never reaches it.
// Text on a fill: the brand's ink or ground, whichever reads better, moved along lightness (same hue) until it passes 4.5:1.
export function onFill(theme, bg) {
  const ink = theme.pal.ink.hex, ground = theme.pal.ground.hex, c = textOn(bg, ink, ground);
  return contrast(c, bg) >= 4.5 ? c : ensureContrast(c, bg, 4.5);
}
// The rules sheet rebuilt from the customer's palette, under the sheet's own names so every page that reads a step by name keeps working
// (Ledger = the ink scale, Paper = the ground scale, Fern, Clay and Marigold = the success, danger and warning roles, Lime = the highlight).
// The greys the brand's text, surfaces and lines are drawn in sit on the scales at the steps the sheet names for them, and `roles` names the
// step that holds each token's own colour. A token no step holds (a status colour moved until it reads on dark, say) says so instead.
const GREYS = { Paper: { 200: ['light', 'sunken'], 300: ['light', 'border'], 400: ['dark', 'textSoft'], 500: ['dark', 'quiet'], 600: ['light', 'quiet'], 700: ['light', 'textSoft'], 900: ['light', 'text'] }, Ledger: { 600: ['dark', 'border'], 700: ['dark', 'raised'], 800: ['dark', 'surface'], 900: ['dark', 'sunken'] } };
const AT = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900], same = (a, b) => String(a).toUpperCase() === String(b).toUpperCase();
function withGreys(name, hexes, roles) {
  const out = hexes.map((hex, i) => { const [mode, key] = GREYS[name][AT[i]] || []; return (mode && roles[mode][key]) || hex; });
  const l = out.map((hex) => oklch(hex).l);
  return l.every((v, i) => !i || v <= l[i - 1]) ? out : hexes;   // a scale still runs from light to dark
}
export const OFF_SCALE = 'Adjusted';
function rolesAt(named, roles, colours) {
  const steps = colours.filter((c) => c.of), keys = colours.filter((c) => !c.of);
  const find = (hex, step) => (steps.find((c) => c.name === step && same(c.hex, hex)) || steps.find((c) => same(c.hex, hex)) || keys.find((c) => same(c.hex, hex)))?.name || OFF_SCALE;
  return Object.fromEntries(['light', 'dark'].map((m) => [m, Object.fromEntries(Object.entries(named[m]).map(([k, step]) => [k, find(roles[m][k], step)]))]));
}
// The accent gets a scale of its own, named for the brand's accent colour, and takes the place of the Marigold row on the scales page.
// a customer's action colour is their main colour, with whichever words read on it; one that cannot be seen on the page, or whose label would not read, leaves the action as it was
export const actionOf = (role, acc, pal) => (contrast(acc, role.surface) >= 3 && contrast(onFill({ pal }, acc), acc) >= 4.5 ? { ...role, action: acc, actionLabel: onFill({ pal }, acc) } : role);
// six ways to break any mark (the sample's own six speak of its quarters)
export const CUSTOMER_MISUSE = [
  { cap: 'Do not tilt it.', kind: 'tilt' }, { cap: 'Do not add a shadow.', kind: 'shadow' }, { cap: 'Do not stretch it. Keep its proportions.', kind: 'stretch' },
  { cap: 'Do not tint it with a colour outside the palette.', kind: 'tint' }, { cap: 'Do not set it on a ground that swallows it.', kind: 'hide' }, { cap: 'Do not set the name in a serif.', kind: 'serif' },
];

export function brandRules(R, theme, pal) {
  const L = theme.roles.light;
  const ink = pal.ink.hex, ground = pal.ground.hex, hl = pal.lead.hex;
  const steps = (name, hexes, at = AT) => hexes.map((hex, i) => ({ name: `${name} ${at[i]}`, hex, of: name }));
  const mine = theme.source?.tintRamps?.find((r) => r.mine), scaled = mine ? mine.of : pal.accent.hex, accSteps = ownRamp(scaled, theme.source).steps;
  const hexOf = (hex) => ramp(hex).steps.map((s) => s.hex);
  const PAPER = [mix(ground, '#FFFFFF', 0.7), ground, ...[0.06, 0.14, 0.28, 0.44, 0.62, 0.76, 0.88, 0.96].map((t) => mix(ground, ink, t))];
  const accName = 'Accent', set = theme.source?.statusRamps;   // the status shades the person chose
  const colours = [
    { name: 'Ledger', hex: ink, job: R.colours[0].job }, { name: 'Paper', hex: ground, job: R.colours[1].job },
    { name: 'Marigold', hex: L.warning, job: R.colours[2].job }, { name: 'Fern', hex: L.success, job: R.colours[3].job }, { name: 'Clay', hex: L.danger, job: R.colours[4].job },
    { name: 'Lime', hex: hl, job: R.colours[5].job },
    { name: accName, hex: pal.accent.hex, job: 'The accent' },
    ...steps('Ledger', withGreys('Ledger', hexOf(ink), theme.roles)), ...steps('Paper', withGreys('Paper', PAPER, theme.roles)), ...steps(accName, accSteps.map((s) => s.hex), accSteps.map((s) => s.step)), ...steps('Fern', set?.success || hexOf(L.success)), ...steps('Clay', set?.danger || hexOf(L.danger)),
  ];
  const fn = faceNames(theme);
  return { ...R, colours, lineOnDark: hexOf(ink)[6], coinSide: hexOf(ink)[7], roles: rolesAt(R.roles, theme.roles, colours), accentKey: accName, ...(scaled === pal.accent.hex ? {} : { accentRow: 'Tints' }), say: { ...R.say, amounts: `Amounts in lists are ${fn.body || 'the body face'} with tabular figures, so the digits line up.` } };
}
// a hue well away from the palette's accent, for the "do not recolour it" specimens
export const offPalette = (pal, turn) => { const o = oklch(pal.accent.hex); return fromOklch(0.55, 0.16, (o.h + turn) % 360); };
