// Quarterday's colour tokens. `C` is the demo data and is read only by the data block in index.js.
// Every page and hook reads colours through tk(theme), which resolves them from theme.colours and theme.roles,
// so a real brand's colours flow through without a fixed hex in a page function.
export const C = { ledger: '#16171A', paper: '#F5F5F2', marigold: '#E8B23A', fern: '#2F6B4F', clay: '#C4664A', marker: '#E9FF64', line: '#DAD8CF' };

// colour roles a page may ask for: ink (the dark neutral), ground (the page), highlight, positive, warning
export function tk(theme) {
  const by = (k, d) => (theme.colours.find((c) => c.key === k) || {}).hex || d;
  const R = theme.roles;
  return {
    ink: by('ink', R.light.action), paper: theme.ground, hi: by('highlight', R.light.warning), pos: by('positive', R.light.success), warn: by('warning', R.light.danger),
    marker: theme.marker, markerInk: theme.inkDark,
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
