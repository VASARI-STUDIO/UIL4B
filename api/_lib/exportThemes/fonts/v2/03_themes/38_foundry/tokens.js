// Quarterday's colour tokens. `C` is the demo data and is read only by the data block in index.js.
// Every page and hook reads colours through tk(theme), which resolves them from theme.colours and theme.roles,
// so a real brand's colours flow through without a fixed hex in a page function.
import { ramp, mix, contrast, textOn, oklch, fromOklch } from '../../08_v2_book/lib/tones.js';
import { ensureContrast } from '../../08_v2_book/lib/brand/palette.js';
export const C = { ledger: '#16171A', paper: '#F5F5F2', marigold: '#E8B23A', fern: '#2F6B4F', clay: '#C4664A', marker: '#E9FF64', line: '#DAD8CF' };

// colour roles a page may ask for: ink (the dark neutral), ground (the page), highlight, positive, warning
export function tk(theme) {
  const by = (k, d) => (theme.colours.find((c) => c.key === k) || {}).hex || d;
  const R = theme.roles;
  return {
    ink: by('ink', R.light.action), paper: theme.ground, hi: by('highlight', R.light.warning), pos: by('positive', R.light.success), warn: by('warning', R.light.danger),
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
// The unbranded book (no theme.source) is returned untouched. Amounts, dates and figures stay: they are layout specimens, not the brand.
const two = (s) => { const w = s.split(' '); if (w.length < 2) return s; const k = Math.ceil(w.length / 2); return `${w.slice(0, k).join(' ')}<br>${w.slice(k).join(' ')}`; };
const LITERAL = [
  ['Set aside $312 from invoice 0048', 'Saved $312 on item 0048'],
  ['Your BAS is due on 28 October. Your set-aside is ready.', 'Your item is due on 28 October. It is ready.'],
  ['Due in 6 days. Lodge by 28 October.', 'Due in 6 days, on 28 October.'],
  ['A sole trader reads these numbers to pay tax. Write them the same way everywhere.', 'A customer reads these numbers to act on them. Write them the same way everywhere.'],
  ['The trader\'s calendar, not the tax office\'s.', 'Your own calendar, not a code.'],
  ['The website, the app and the printed quarter statement.', 'Website, app and print.'],
  ['The first quarter of 2024.', 'Add the year, for example 2024.'],
  ['The September quarter, July to September', 'Period one, July to September'],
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
  ['in Fern', 'in the positive colour'],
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
const COLOUR_WORDS = [['Ledger', 'Ink'], ['Paper', 'Ground'], ['Marigold', 'Warning'], ['Fern', 'Positive'], ['Clay', 'Danger'], ['Lime', 'Highlight']];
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
  for (const [a, b] of LITERAL) s = s.split(a).join(b);
  for (const [a, b] of REGEX) s = s.replace(a, b);
  // Quarterday's six colour names become role words, unless the customer's own palette uses that name
  const own = new Set((theme.colours || []).map((c) => c.name));
  for (const [a, b] of COLOUR_WORDS) if (!own.has(a)) s = s.replace(new RegExp('\\b' + a + '\\b', 'g'), b);
  return s;
}

// ---- BL1a2: the colours a customer's book draws with. Only called when theme.source is set; the unbranded book never reaches it.
// Text on a fill: the brand's ink or ground, whichever reads better, moved along lightness (same hue) until it passes 4.5:1.
export function onFill(theme, bg) {
  const ink = theme.pal.ink.hex, ground = theme.pal.ground.hex, c = textOn(bg, ink, ground);
  return contrast(c, bg) >= 4.5 ? c : ensureContrast(c, bg, 4.5);
}
// The rules sheet rebuilt from the customer's palette, under the sheet's own names so every page that reads a step by name keeps working
// (Ledger = the ink scale, Paper = the ground scale, Fern, Clay and Marigold = the success, danger and warning roles, Lime = the highlight).
// The accent gets a scale of its own, named for the brand's accent colour, and takes the place of the Marigold row on the scales page.
export function brandRules(R, theme, pal) {
  const L = theme.roles.light;
  const ink = pal.ink.hex, ground = pal.ground.hex, hl = (pal.highlight || pal.accent).hex;
  const steps = (name, hexes) => hexes.map((hex, i) => ({ name: `${name} ${[50, 100, 200, 300, 400, 500, 600, 700, 800, 900][i]}`, hex, of: name }));
  const hexOf = (hex) => ramp(hex).steps.map((s) => s.hex);
  const PAPER = [mix(ground, '#FFFFFF', 0.7), ground, ...[0.06, 0.14, 0.28, 0.44, 0.62, 0.76, 0.88, 0.96].map((t) => mix(ground, ink, t))];
  const accName = 'Accent';
  const colours = [
    { name: 'Ledger', hex: ink, job: R.colours[0].job }, { name: 'Paper', hex: ground, job: R.colours[1].job },
    { name: 'Marigold', hex: L.warning, job: R.colours[2].job }, { name: 'Fern', hex: L.success, job: R.colours[3].job }, { name: 'Clay', hex: L.danger, job: R.colours[4].job },
    { name: 'Lime', hex: hl, job: R.colours[5].job },
    { name: accName, hex: pal.accent.hex, job: 'The accent' },
    ...steps('Ledger', hexOf(ink)), ...steps('Paper', PAPER), ...steps(accName, hexOf(pal.accent.hex)), ...steps('Fern', hexOf(L.success)), ...steps('Clay', hexOf(L.danger)),
  ];
  return { ...R, colours, accentKey: accName };
}
// a hue well away from the palette's accent, for the "do not recolour it" specimens
export const offPalette = (pal, turn) => { const o = oklch(pal.accent.hex); return fromOklch(0.55, 0.16, (o.h + turn) % 360); };
