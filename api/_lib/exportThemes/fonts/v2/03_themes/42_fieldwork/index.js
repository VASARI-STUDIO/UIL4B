// Fieldwork: colour fields and a delivery-time meter. Demo brand: Fernhook, an event delivery API company in Melbourne.
// Chrome: Paper pages, one full Ink-on-colour field per section, square corners, no photos. The device is the meter: bars 8 px wide, 8 px apart, each 0.8 of the last.
// Host Grotesk (400, 500, 700) carries display and text; Martian Mono carries readings, hex values and numbers.
import { rect, hr, kv, kit, frame, logo, logoHtml, esc } from '../../08_v2_book/lib/blocks.js';
import { tones } from './tokens.js';
import { defaults } from '../../08_v2_book/lib/pages.js';
import { oklch, oklchText, rgbText, cmykText, contrast, mix, ramp } from '../../08_v2_book/lib/tones.js';
import { TITLES } from '../../08_v2_book/lib/pagelist.js';
import { t, wrapLib, usePalette, brandFields, snapPage, swapSample, C, fieldOf, ownerOf } from './tokens.js';
import { normalise } from '../../08_v2_book/lib/brand/palette.js';

// The five colours the pairs matrix compares, chosen by role (ground, ink, accent, second dark, then the rest) from any 3 to 9 colour palette, not by list position.
function pairColours(cs) {
  const p = normalise(cs), seq = [p.ground, p.ink, p.accent, p.second, p.highlight, ...p.supports, ...p.neutrals].filter(Boolean);
  return [...new Map(seq.map((c) => [c.hex, c])).values()].slice(0, 5).map(({ name, hex, role, share }) => ({ name, hex, role, share }));
}
import * as PG from './pages.js';
import * as PG2 from './pages2.js';
import * as PG3 from './pages3.js';
import * as PG4 from './pages4.js';
import * as PG5 from './pages5.js';
import * as PG6 from './pages6.js';
import * as PG7 from './pages7.js';
import { CUSTOMER_PAGES, CUSTOMER_TITLES, customerList, customerDivider } from './customer.js';
import { said, trimList } from '../../08_v2_book/lib/brand/said.js';

// Clay is nudged 7% toward white from the spec's #D98C6B so Ink reaches 7:1 on it (6.56 before, 7.08 now).
// C and fieldOf are shared with tokens.js: usePalette(theme) refills them from theme.colours before every page (the values here are the demo palette's).
const edge = (hex, ground) => contrast(hex, ground) < 1.3;
const pad2 = (n) => String(n).padStart(2, '0');
const F = (family, weight, file) => ({ family, weight, file });

// The mark: five bars of falling height on a 9 x 9 grid (a meter reading going down).
function mark(h, fg) {
  const bars = [9, 7, 5, 3, 1].map((v, i) => `<rect x="${i * 2}" y="${9 - v}" width="1" height="${v}" fill="${fg}"/>`).join('');
  return `<svg width="${h}" height="${h}" viewBox="0 0 9 9">${bars}</svg>`;
}

// The meter: bars 8 px wide, 8 px apart, each 0.8 of the last. stop: end at the first bar under the floor; else the floor bars (8 px squares) run on.
function meter(P, { x, bottom, h0, width, fill, stop = false, floor = 8, w = 8, gap = 8 }) {
  let bars = '', px = 0, i = 0, drawn = 0;
  while (px + w <= width + 0.01) {
    let h = Math.round(h0 * Math.pow(0.8, i));
    if (h < floor) { if (stop) break; h = floor; }
    bars += `<rect x="${px}" y="${h0 - h}" width="${w}" height="${h}" fill="${fill}"/>`;
    px += w + gap; i++; drawn = px - gap;
  }
  return rect(P, { id: 'text', x, y: bottom - h0, w: drawn, h: h0, html: `<svg width="${drawn}" height="${h0}" viewBox="0 0 ${drawn} ${h0}">${bars}</svg>` });
}
const heightAt = (h0, i) => Math.round(h0 * Math.pow(0.8, i));

// A field panel carrying the meter: the hero of who and of the device page.
function meterPanel(P, R, field, o) {
  const T = tones(field, C.ink, C.paper), pad = 32, bottom = R.y + R.h - pad, h0 = o.h0;
  let s = rect(P, { x: R.x, y: R.y, w: R.w, h: R.h, bg: field });
  s += t(P, { id: 'label', f: 'm', x: R.x + pad, y: R.y + 24, size: 12, c: T.ink, h: o.label });
  s += meter(P, { x: R.x + pad, bottom, h0, width: R.w - 2 * pad, fill: C.ink });
  (o.callouts || 0) && [0, 1, 2, 3, 4, 5].forEach((i) => {
    s += t(P, { id: 'string-heightat', f: 'm', x: R.x + pad + i * 16 - 2, base: bottom - heightAt(h0, i) - 8, size: 12, c: T.ink, h: String(heightAt(h0, i)) });
  });
  if (o.floorLabel) s += t(P, { id: 'floor-label', f: 'm', right: R.x + R.w - pad, base: bottom - 24, size: 12, c: T.ink, h: o.floorLabel });
  return s;
}

// ---- the device hook: who (the room, measured) and device (the meter with its numbers)
function device(P, R, kind) {
  const g = P.g;
  if (kind === 'device') {
    const h0 = Math.min(400, R.h - 128);
    let s = meterPanel(P, R, C.stone, { h0, label: 'The meter. Heights in px.', callouts: 1, floorLabel: 'Floor: an 8 px square' });
    const T = tones(C.stone, C.ink, C.paper), x = R.x + R.w - 32;
    [['Bar', '8 px wide'], ['Gap', '8 px'], ['Each bar', 'x 0.8 of the last']].forEach(([k, v], i) => {
      s += t(P, { fixed: true, f: 'm', right: x, base: R.y + 36 + i * 16, size: 12, c: i ? T.quiet : T.ink, h: `${k}  ${v}` });
    });
    return s;
  }
  return meterPanel(P, R, C.butter, { h0: Math.min(392, R.h - 128), label: P.theme.brand.copy.deviceLabel, floorLabel: P.theme.brand.copy.deviceFloor });
}

// Wheel: a polar plot like a microphone pickup pattern. Rings every 24 px (0.015 chroma each), hue clockwise from the top, each colour a wedge reaching its chroma.
function wheel(P, R, cs) {
  const g = P.g, rings = g.a4 ? 10 : 9, r = rings * 24, cx = R.x + R.w / 2, cy = R.y + R.h / 2, S = 2 * r + 8;
  const pt = (hue, rad) => { const a = ((hue - 90) * Math.PI) / 180; return [r + 4 + Math.cos(a) * rad, r + 4 + Math.sin(a) * rad]; };
  const hair = P.T.hair, wash = P.T.wash;
  let svg = `<svg width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">`;
  svg += `<circle cx="${r + 4}" cy="${r + 4}" r="${r}" fill="${wash}"/>`;
  for (let i = 1; i <= rings; i++) svg += `<circle cx="${r + 4}" cy="${r + 4}" r="${i * 24}" fill="none" stroke="${hair}" stroke-width="1"/>`;
  for (let hu = 0; hu < 360; hu += 30) { const [x, y] = pt(hu, r); svg += `<line x1="${r + 4}" y1="${r + 4}" x2="${x}" y2="${y}" stroke="${hair}" stroke-width="1"/>`; }
  const chroma = cs.filter((c) => c.o.c >= 0.015).sort((a, b) => b.o.c - a.o.c);
  chroma.forEach((c) => {
    const rad = Math.max(16, (c.o.c / 0.015) * 24), [x1, y1] = pt(c.o.h - 14, rad), [x2, y2] = pt(c.o.h + 14, rad);
    svg += `<path d="M${r + 4} ${r + 4} L${x1} ${y1} A${rad} ${rad} 0 0 1 ${x2} ${y2} Z" fill="${c.hex}" stroke="${P.ground}" stroke-width="1.5"/>`;
  });
  svg += `<circle cx="${r + 4}" cy="${r + 4}" r="13" fill="${C.paper}" stroke="${P.T.ink}" stroke-width="1"/><circle cx="${r + 4}" cy="${r + 4}" r="6" fill="${C.ink}"/></svg>`;
  let s = rect(P, { id: 'text', x: cx - r - 4, y: cy - r - 4, w: S, h: S, html: svg });
  // Ring labels sit on the horizontal axis to the left (hue 270, where no colour reaches), just inside each ring, on a wash backing that masks the spoke.
  (g.a4 ? [4, 8] : [4, 7]).forEach((k) => {
    s += rect(P, { x: cx - k * 24 + 4, y: cy - 8, w: 58, h: 16, bg: P.T.wash });
    s += t(P, { fixed: true, f: 'm', x: cx - k * 24 + 8, base: cy + 4, size: 12, c: 'ink', h: `C ${(k * 0.015).toFixed(3)}` });
  });
  chroma.forEach((c) => {
    const a = ((c.o.h - 90) * Math.PI) / 180, ex = cx + Math.cos(a) * (r + 12), ey = cy + Math.sin(a) * (r + 12), right = Math.cos(a) >= -0.05;
    s += hr(P, right ? ex - 12 : ex, ey, 12, P.T.ink);
    s += t(P, { id: 'name', f: 'm', ...(right ? { x: ex + 4 } : { right: ex - 4 }), base: ey + 4, size: 12, c: 'ink', h: c.name });
    s += t(P, { id: 'deg', f: 'm', ...(right ? { x: ex + 4 } : { right: ex - 4 }), base: ey + 20, size: 12, c: 'quiet', h: `${Math.round(c.o.h)} deg` });
  });
  return s;
}

// Wheel: the sentence, then every colour's hue and chroma ruled, beside the plot.
function wheelPage(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4;
  const cs = theme.colours.map((c) => ({ ...c, o: oklch(c.hex) }));
  let s = t(P, { id: 'harmony', x: g.col(0), y: g.liveTop, w: a4 ? g.span(5) : g.span(4), size: g.lead.size, line: g.lead.line, h: theme.brand.harmony });
  const rowsKv = cs.map((c) => [c.name, `${Math.round(c.o.h)} deg, C ${c.o.c.toFixed(3)}`]);
  if (!a4) {
    s += kv(P, { id: 'rows-kv', x: g.col(0), y: g.liveBottom - 32 * cs.length - 32, w: g.span(4), rows: rowsKv });
    s += t(P, { id: 'hue-runs-clockwise', x: g.col(0), y: g.liveBottom - 16, size: 12, c: 'quiet', h: 'Hue runs clockwise from the top. Rings every 0.015 chroma.' });
    s += wheel(P, { x: g.col(4), y: g.liveTop, w: g.span(8), h: g.liveBottom - g.liveTop }, cs);
  } else {
    s += wheel(P, { x: g.col(0), y: 232, w: g.inner, h: 560 }, cs);
    s += kv(P, { id: 'rowskv-slice', x: g.col(0), y: 800, w: g.inner, rows: rowsKv.slice(0, 8), rh: 28 });
  }
  return frame(P, s);
}

// Contact: the back cover on Butter, the details left, the meter running out along the foot.
function contact(theme, size, ctx) {
  const P = kit(theme, size, ctx, C.butter), g = P.g, B = theme.brand, a4 = g.a4;
  const rd = theme.source ? P.T.ink : C.ink;   // a customer's bars and small logo take the colour that reads on the ground
  // R5i: the headline is the book's Reading step, 96 on both sizes (not 64, not scaled on A4); the lockup top right matches the cover.
  let s = t(P, { id: 'contact-lead', f: 'd', x: g.col(0), y: 96, w: g.inner, size: 96, line: 104, html: B.copy.contactLead });
  s += PG4.lg(P, 'lockup', { x: g.right - 320, y: a4 ? 40 : 48, w: 320, h: 24, fg: rd, id: 'ct' }).replace('style="', 'style="text-align:right;');
  // On call: the incident contacts first (the status page, the on-call line), then the people to ask. 48 px under the headline.
  const incidents = B.statusSite && B.oncallPhone ? [['Incidents', B.statusSite], ['On call', B.oncallPhone]] : [];
  s += kv(P, { id: 'incidents-ask-email', x: g.col(0), y: a4 ? 336 : 352, w: a4 ? g.inner : g.span(5), rows: [...incidents, ['Ask', `${B.contactName}, ${B.contactRole}`], ['Email', B.email], ['Phone', B.phone], ['Website', B.site]], rh: 40 });
  if (!a4) s += meter(P, { x: g.col(7), bottom: 648, h0: 360, width: g.span(5), fill: rd });
  else s += meter(P, { x: g.col(0), bottom: 1048, h0: 400, width: g.inner, fill: rd });
  s += t(P, { id: 'version', f: 'm', x: g.col(0), base: a4 ? 1048 - 424 : 640, size: 12, c: 'ink', h: B.version });
  return frame(P, s, { head: false, footLine: false });
}

// Every page refills the shared colours from the theme's palette first, so a brand with 3 to 9 colours of any hue gets its own fields.
// The page is snapped to the rules sheet on the way out (tokens.js snapPage): mixed fills to the nearest step, bare <line> fills, the p12 ring.
// BL1b: with a brand applied (theme.source), the page also passes through swapSample (tokens.js), so no Fernhook sample word reaches a customer's book.
const pal = (fn) => (th, sz, c) => { usePalette(th); return swapSample(snapPage(th, fn(th, sz, c)), th); };
const palWrap = pal;
const palAll = (o) => Object.fromEntries(Object.entries(o).map(([k, f]) => [k, pal(f)]));

// The book's own order: findings first, clauses after, an incident report. Sections 0 and 7 have no opener.
const PAGELIST = {
  PRO: ['cover', 'contents', 'summary', 'who',
    'open-brand', 'lines', 'voice', 'words',
    'open-logo', 'mark', 'versions', 'space', 'misuse',
    'open-graphic', 'device', 'grid', 'imagery',
    'open-colour', 'palette', 'system', 'tints', 'pairs', 'proportion',
    'open-type', 'faces', 'scale', 'type-use',
    'open-use', 'report', 'print', 'digital', 'terminal', 'social', 'assets',
    'contact'],
  FREE: ['cover', 'palette', 'system', 'tints', 'faces', 'scale', 'assets'],
  SECTIONS: [
    { n: 0, name: 'Summary', key: 'summary', ids: ['summary', 'who'] },
    { n: 1, name: 'Terms', key: 'brand', ids: ['open-brand', 'lines', 'voice', 'words'] },
    { n: 2, name: 'Mark', key: 'logo', ids: ['open-logo', 'mark', 'versions', 'space', 'misuse'] },
    { n: 3, name: 'Meter', key: 'graphic', ids: ['open-graphic', 'device', 'grid', 'imagery'] },
    { n: 4, name: 'Fields', key: 'colour', ids: ['open-colour', 'palette', 'system', 'tints', 'pairs', 'proportion'] },
    { n: 5, name: 'Type and readings', key: 'type', ids: ['open-type', 'faces', 'scale', 'type-use'] },
    { n: 6, name: 'Documents', key: 'use', ids: ['open-use', 'report', 'print', 'digital', 'terminal', 'social', 'assets'] },
    { n: 7, name: 'On call', key: 'oncall', ids: ['contact'] },
  ],
  TITLES: {
    cover: 'Cover', contents: 'Clauses', summary: 'Summary', who: 'Scope',
    lines: 'The line', voice: 'Lead with the reading', words: 'Terms we use',
    mark: 'Construction, in X', versions: 'Lockups', space: 'Clearance and minimum size', misuse: 'Checks, pass and fail',
    device: 'From one retry to the meter', grid: '90 days and the page grid', imagery: 'Readings as pictures',
    palette: 'Eight colours and where they land', system: 'Tokens, light and dark', tints: 'Heat strips', pairs: 'Status colours', proportion: 'Shares of the surface, 100 in all',
    faces: 'Host Grotesk and Martian Mono', scale: 'Scale', 'type-use': 'Setting a reading',
    report: 'Incident report 0214', print: 'Six covers, one field each', digital: 'The status page', terminal: 'In the terminal', social: 'The reading, posted', assets: 'Assets and exports',
    contact: 'Ask the team',
  },
};

// ---- The rules sheet.
// check_rules.mjs fails the build when a page disagrees. R5b: theme.roles is built from the sheet's role steps (roleTokens), the brand copy below takes its rule
// sentences and colour jobs from RULES.say and RULES.colours, and tokens.js t() sets any sheet sentence a page prints inside data-rule.
// Eight colours, one job each. Six fields, one document each (Clay is incident reports on every page that shows one). The book itself wears one field a chapter
// for wayfinding only (say.chapters). Dark-mode action and focus are Paper, so Butter keeps its one job. Status tokens are neutrals: tokens on 4.2, never fields.
// Scales: each field is ramp() of its hex, so the base is a step. Ink and Paper are written out, so every grey a token uses is a step.
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
const tintsOf = (name, hexes, steps = STEPS) => hexes.map((hex, i) => ({ name: `${name} ${steps[i]}`, hex, of: name }));
const PAPER_STEPS = ['#FAF9F6', C.paper, '#E6E4DE', '#D8D6D0', '#CDCAC2', '#A6A49E'];
const INK_STEPS = ['#5F6062', '#3B3C3E', '#232426', C.ink, '#111213'];
const RULES = {
  colours: [
    { name: 'Ink', hex: C.ink, job: 'Text, mark, terminal' },
    { name: 'Paper', hex: C.paper, job: 'Page ground, light text' },
    { name: 'Butter', hex: C.butter, job: 'The changelog' },
    { name: 'Clay', hex: C.clay, job: 'Incident reports' },
    { name: 'Moss', hex: C.moss, job: 'Security reviews' },
    { name: 'Lilac', hex: C.lilac, job: 'The API reference' },
    { name: 'Stone', hex: C.stone, job: 'Release notes and docs' },
    { name: 'Sage', hex: C.sage, job: 'SLA and status page' },
    ...tintsOf('Paper', PAPER_STEPS, [50, 100, 200, 300, 400, 500]), ...tintsOf('Ink', INK_STEPS, [500, 600, 700, 800, 900]),
    ...['Butter', 'Clay', 'Moss', 'Lilac', 'Stone', 'Sage'].flatMap((n) => tintsOf(n, ramp(C[n.toLowerCase()]).steps.map((s) => s.hex))),
  ],
  // The status tokens (4.2). Warning in dark is its own amber, not Butter.
  neutrals: [
    { name: 'Success on Paper', hex: '#4A6B2E' }, { name: 'Warning on Paper', hex: '#8A5A00' }, { name: 'Danger on Paper', hex: '#A8381F' }, { name: 'Info on Paper', hex: '#6C5B8F' },
    { name: 'Success on Ink', hex: '#A9C27A' }, { name: 'Warning on Ink', hex: '#E3A93B' }, { name: 'Danger on Ink', hex: '#E8896E' }, { name: 'Info on Ink', hex: '#BDAEDB' },
  ],
  highlight: null,
  // BL1b: every token of Fernhook's sample brand (names, places, people, product and API terms, incident text, voice lines, colour names, fonts).
  // check_brand_leak.mjs fails a branded book that prints any of them. Colour names are case-sensitive, so "Stone ground" is caught but "stone" is not.
  sample: [
    'Fernhook', 'Mei Lin Toh', 'Sydney', 'Singapore', 'Frankfurt', 'Virginia', 'Collingwood', 'Melbourne', 'ap-southeast-2', 'Event delivery',
    'webhook', 'invoice.paid', 'customer.created', 'charge.refunded', '/hooks/', 'endpoint', 'retry', 'retries', 'retried', 'p99', 'p98', 'p95', 'p90', 'p75', 'p50',
    'status page', 'on call', 'on-call', 'incident', 'Every event, delivered', 'delivery time', 'deliveries', 'delivered', 'uptime', 'latency', 'SLA', 'Release notes', 'Changelog', 'Security review', 'API reference', 'SLA certificate',
    '0214', 'IR 0214', 'RN 4.12', 'SLA 2027', 'API v4', 'SEC 07', 'CL 2026',
    'Host Grotesk', 'Martian Mono', 'Hanken Grotesk',
    'Lead with the reading', 'Say what the number means', 'Plain words before jargon', 'Promise the outcome', 'We publish delivery times', 'A reading beats an adjective', 'Say what the system did',
    'Short lines for an engineer', 'Your customer hears about the refund', 'Enterprise-grade event infrastructure', 'Some users may have seen degraded', 'An issue occurred',
    { re: '\\b(?:Butter|Clay|Moss|Lilac|Stone|Sage)\\b', flags: '', label: 'colour names (Butter, Clay, Moss, Lilac, Stone, Sage)' },
    { re: '#E8CF6E|#DC9475|#9DAF72|#B9A6D3|#B8B2A6|#A9C2B4', flags: 'i', label: "Fernhook's six field hexes" },
  ],
  mark: { colour: 'Ink', clear: 'one bar width, x' },
  // No money figure: the book sets readings at three sizes (144, 96, 48) by role in `type`, and one made-up size would be a false rule.
  shadow: 'none',
  rings: 'solid',
  // Role tokens as steps. p20 prints these. The focus ring is Ink (Paper on dark), never a field.
  roles: {
    light: { surface: 'Paper 100', raised: 'Paper 50', sunken: 'Paper 200', text: 'Ink 800', textSoft: 'Ink 600', quiet: 'Ink 500', border: 'Paper 400', focus: 'Ink 800', action: 'Ink 800', actionLabel: 'Paper 100', success: 'Success on Paper', warning: 'Warning on Paper', danger: 'Danger on Paper', info: 'Info on Paper' },
    dark: { surface: 'Ink 800', raised: 'Ink 700', sunken: 'Ink 900', text: 'Paper 100', textSoft: 'Paper 300', quiet: 'Paper 500', border: 'Ink 600', focus: 'Paper 100', action: 'Paper 100', actionLabel: 'Ink 800', success: 'Success on Ink', warning: 'Warning on Ink', danger: 'Danger on Ink', info: 'Info on Ink' },
  },
  // The nine type roles (p26, p27, p03). A page uses four at most. Martian Mono ships Regular only, so no mono is ever bold.
  type: [
    { role: 'Divider', face: 'display', size: 144, line: 144, weight: 500 },
    { role: 'Reading', face: 'display', size: 96, line: 96, weight: 500 },
    { role: 'Display', face: 'display', size: 48, line: 48, weight: 500 },
    { role: 'Clause', face: 'mono', size: 24, line: 24, weight: 400 },
    { role: 'Lead', face: 'body', size: 24, line: 32, weight: 400 },
    { role: 'Body', face: 'body', size: 16, line: 24, weight: 400 },
    { role: 'Strong', face: 'body', size: 16, line: 24, weight: 700 },
    { role: 'Label', face: 'body', size: 12, line: 16, weight: 500 },
    { role: 'Mono', face: 'mono', size: 12, line: 16, weight: 400 },
  ],
  // The kit facts the copy repeats. The check reads the first group of each match.
  facts: [
    { key: 'incident-no', value: '0214', match: /\b(?:IR|Incident) (\d{4})\b/g },
    { key: 'incident-minutes', value: '47', match: /\b(\d+) minutes\b/gi },
    { key: 'worst-p99', value: '1,840', match: /p99[^\d]{0,24}(\d,\d{3}) ms/gi },
    { key: 'fixed-p99', value: '310', match: /after the fix(?:, p99)?\s{0,3}(\d{3}) ms(?!\s*(?:Target|Slowest|After))/gi },
    { key: 'target-p99', value: '500', match: /\btarget[^\d]{0,16}(\d{3}) ms/gi },
    { key: 'uptime', value: '99.982', match: /\b(99\.\d{3})%/g },
    { key: 'sla', value: '99.95', match: /\bSLA[^\d]{0,12}(99\.\d{2})%/g },
    { key: 'meter-factor', value: '0.8', match: /(0\.\d) of the last/gi },
    { key: 'bar-width', value: '8', match: /\bbars? (?:are |is )?(\d+) px wide/gi },
    { key: 'symbol-min', value: '18', match: /symbol stays at (\d+) px/gi },
    { key: 'lockup-min', value: '24', match: /lockup stays at (\d+) px/gi },
    { key: 'invoice-path', value: '/hooks/billing', match: /(\/hooks\/\w+)(?=\W{0,24}invoice\.paid)/g },
    { key: 'email', value: 'hello@fernhook.example', match: /\b([\w.]+@[\w.]+\.example)\b/g },
    { key: 'status-site', value: 'status.fernhook.example', match: /\b(status\.[\w.]+\.example)/g },
    { key: 'oncall-phone', value: '03 5550 0100', match: /(03 \d{4} \d{4})(?=, any hour)/g },
    { key: 'phone', value: '03 5550 0117', match: /(03 \d{4} \d{4})(?!, any hour)/g },
    ...[['Butter', C.butter], ['Clay', C.clay], ['Moss', C.moss], ['Lilac', C.lilac], ['Stone', C.stone], ['Sage', C.sage], ['Paper', C.paper], ['Ink', C.ink]]
      .map(([n, h]) => ({ key: `hex-${n.toLowerCase()}`, value: h.toUpperCase(), match: new RegExp(`\\b${n}\\W{0,10}(#[0-9A-Fa-f]{6})`, 'g') })),
  ],
  // Every rule sentence a page prints, in one place. Pages call rule(theme, key); check 7 flags the same words typed by hand.
  say: {
    field: 'One field a document, Ink for the text.',
    chapters: 'This book wears one field a chapter, for wayfinding only.',
    elevation: 'Square and flat, with no shadow.',
    meterBars: 'Bars are 8 px wide, 8 px apart.',
    meterFactor: 'Each bar is 0.8 of the last.',
    meterInk: 'Ink only, on a field or on Paper.',
    meterIs: 'A bar is the share of events still waiting after a try.',
    markInk: 'The mark is Ink, on Paper or on a field. Never another colour.',
    markFall: 'Each bar is shorter than the one before it: 9, 7, 5, 3, 1 units.',
    markGap: 'Bars are one unit wide, and one unit apart.',
    clear: 'Leave one bar\'s width, x, free on every side of the mark. Nothing else enters that strip.',
    min: 'The symbol stays at 18 px or more on screen and 5 mm in print. The lockup stays at 24 px or 8 mm tall.',
    reading: 'The one big reading on a page is Host Grotesk Medium: 96 on a cover or post, 144 on a divider.',
    inline: 'A reading inside a sentence is set in Strong, never in mono.',
    mono: 'Martian Mono is for values in tables, logs and code, and for small readings.',
    monoWeight: 'Martian Mono is Regular only.',
    weights: 'Medium for headings, labels and the reading. Bold for the one phrase to catch the eye. Regular for everything else.',
    scale: 'The scale is 144, 96, 48, 24, 16 and 12.',
    uptime: 'Uptime counts failed deliveries, not slow ones.',
    signoff: 'Every report closes with the reading, the promise to publish, and the line: Every event, delivered.',
    status: 'Status colours are tokens from 4.2, never fields.',
    print: 'One colour, Ink, on Paper stock.',
    roles: 'Every colour token is a step on the scales.',
  },
};

// theme.roles: each role's step name on the sheet (RULES.roles) turned into its hex, so p20 and the dark tokens can never drift from the scales.
const stepHex = (name) => { const c = [...RULES.colours, ...RULES.neutrals].find((x) => x.name === name); if (!c) throw new Error(`rules sheet: no step ${name}`); return c.hex; };
const roleTokens = (set) => Object.fromEntries(Object.entries(set).map(([k, name]) => [k, stepHex(name)]));
const say = RULES.say;
const jobOf = (name) => RULES.colours.find((c) => c.name === name && c.of == null).job;

export default {
  id: 'fieldwork', name: 'Fieldwork', dir: new URL('.', import.meta.url), titles: { ...TITLES, ...PAGELIST.TITLES },
  pagelist: PAGELIST,
  ground: C.paper, darkGround: C.ink, inkDark: C.ink, inkLight: C.paper, accent: C.ink,
  panels: { light: C.paper, dark: C.ink },
  button: { fill: C.ink, label: C.paper },
  versionGrounds: { light: { bg: C.paper, fg: C.ink }, dark: { bg: C.ink, fg: C.paper }, brand: { bg: C.butter, fg: C.ink } },
  misuse: { wrong: '#B83A3A', wrong2: '#2F8F5B' },
  fonts: {
    display: "'Host Grotesk', sans-serif", body: "'Host Grotesk', sans-serif", mono: "'Martian Mono', monospace",
    files: [F('Host Grotesk', 400, 'fonts/HostGrotesk-400.woff'), F('Host Grotesk', 500, 'fonts/HostGrotesk-500.woff'), F('Host Grotesk', 700, 'fonts/HostGrotesk-700.woff'), F('Martian Mono', 400, 'fonts/MartianMono-400.woff')],
  },
  type: { displayWeight: 500, track: () => -0.02 },
  radius: { pill: 0, card: 0, panel: 0, chip: 0 },
  faceInfo: [
    { role: 'Display and text', family: 'Host Grotesk', weights: '400, 500, 700', source: 'Element Type, Google Fonts', licence: 'SIL Open Font Licence 1.1' },
    { role: 'Readings, values and numbers', family: 'Martian Mono', weights: '400', source: 'Evil Martians, Google Fonts', licence: 'SIL Open Font Licence 1.1' },
  ],
  weightNames: [[400, 'Regular'], [500, 'Medium'], [700, 'Bold']],
  chars: ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789', '.,;:!?\'"()$%&@/+=*#'],
  uiType: [
    { name: 'Divider', size: 144, line: 144, weight: 500, f: 'd', ls: -0.02, sample: 'Mark', use: 'Chapter titles' },
    { name: 'Reading', size: 96, line: 96, weight: 500, f: 'd', ls: -0.02, sample: '1,840', use: 'The one number on a post or cover' },
    { name: 'Display', size: 48, line: 48, weight: 500, f: 'd', ls: -0.02, sample: 'Incident 0214', use: 'Document titles and the one big line' },
    { name: 'Clause', size: 24, line: 24, weight: 400, f: 'm', sample: '5.2', use: 'The clause number in the head' },
    { name: 'Lead', size: 24, line: 32, weight: 400, sample: 'Every event, delivered.', use: 'Introductions, two lines at most' },
    { name: 'Body', size: 16, line: 24, weight: 400, sample: 'A queue in Sydney fell behind for 47 minutes.', use: 'Running text and buttons' },
    { name: 'Strong', size: 16, line: 24, weight: 700, sample: 'Slowest reading: 1,840 ms.', use: 'The one phrase to catch the eye' },
    { name: 'Label', size: 12, line: 16, weight: 500, sample: 'Sydney region, ap-southeast-2', use: 'Captions, heads and feet' },
    { name: 'Mono', size: 12, line: 16, weight: 400, f: 'm', sample: '1,840 ms   99.982%   #E8CF6E', use: say.mono },
  ],
  colours: [
    { name: 'Butter', hex: C.butter, role: `Cover, 1 Terms, On call. ${jobOf('Butter')} on a document.`, share: 15 },
    { name: 'Clay', hex: C.clay, role: `2 Mark. ${jobOf('Clay')} on a document.`, share: 6 },
    { name: 'Moss', hex: C.moss, role: `4 Fields. ${jobOf('Moss')} on a document.`, share: 6 },
    { name: 'Lilac', hex: C.lilac, role: `5 Type and readings. ${jobOf('Lilac')} on a document.`, share: 6 },
    { name: 'Stone', hex: C.stone, role: `3 Meter. ${jobOf('Stone')} on a document.`, share: 6 },
    { name: 'Sage', hex: C.sage, role: `6 Documents. ${jobOf('Sage')} on a document.`, share: 6 },
    { name: 'Paper', hex: C.paper, role: 'Ground: every content page', share: 40 },
    { name: 'Ink', hex: C.ink, role: 'Text, the mark and the terminal', share: 15 },
  ],
  roles: { light: roleTokens(RULES.roles.light), dark: roleTokens(RULES.roles.dark) },
  rules: RULES,
  // BL1b: what a customer's book calls the pages that carry Fernhook's story, and the contact lines Fernhook alone has (a status page, an on-call number).
  // The brand's own copy still wins: these only fill what the project leaves empty. The palette title follows the palette's own count.
  fromBrand({ brand: b, theme: t, pal }) {
    // a page whose words the project has not given is left out: voice, words and contact, lines until there is a line, who until there is an about
    const k = said(b), omit = [...(k.voice ? [] : ['voice']), ...(k.words ? [] : ['words']), ...(k.contact ? [] : ['contact']), ...(k.line ? [] : ['lines']), ...(k.about ? [] : ['who'])];
    const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
    const TITLES = { ...t.pagelist.TITLES, palette: `${NUM[pal.all.length]} colours and where they land`, voice: 'How we sound', digital: 'The web page', social: 'Outdoors', report: 'The report, annotated' };
    // BL1b2: the mark is the customer's, not five bars, so its construction, checks and clear space are written for any mark (a ninth of its height, scaled evenly, kept level, in Ink).
    const K0 = this.brand.copy, construct = {
      ...K0.construct, x: ['X = one unit', 'X = {u} px here'], diag: ['Every length on this page is a whole number of X'], bar: '1 X', gap: '1 X',
      rows: [['Height', '9 X'], ['Width', '9 X'], ['Unit X', '1 / 9'], ['Clear space', '1 X']],
      clauses: [['2.1.1', 'Grid', 'Nine by nine X, X one ninth of the mark.'], ['2.1.2', 'Unit', 'X is one ninth of the mark\'s height, so it scales with it.'], ['2.1.3', 'Clear space', 'One X, free on every side of the mark.'], K0.construct.clauses[3]],
    };
    const checks = [
      { t: 'Even scale', rule: 'Scale the mark evenly. Never stretch or squash it.', pass: 'Even scale', fail: 'Stretched 150%', failScale: 1.5 },
      { t: 'Level', rule: 'Set the mark level. Never rotate or tilt it.', pass: 'Level', fail: 'Tilted 12 deg', failRot: 12 },
      this.brand.artefact.checks[2],
    ];
    const grd = { light: { bg: pal.ground.hex, fg: pal.ink.hex }, dark: { bg: pal.ink.hex, fg: pal.ground.hex }, brand: { bg: pal.ink.hex, fg: pal.ground.hex } };
    return {
      titles: { ...t.titles, ...TITLES, ...CUSTOMER_TITLES }, pagelist: trimList(customerList(t.pagelist, { ...TITLES, ...CUSTOMER_TITLES }), omit),
      // a customer's book draws its chapters and the redrawn pages from customer.js.
      hooks: { pages: { ...t.hooks.pages, ...Object.fromEntries(Object.entries(CUSTOMER_PAGES).map(([k, f]) => [k, palWrap(f)])) }, divider: palWrap(customerDivider) },
      // BL1b2: the page ground, text colours and button are the customer's (they were Fernhook's Paper and Ink), whatever the sheet holds.
      ground: pal.ground.hex, darkGround: pal.ink.hex, inkDark: pal.ink.hex, inkLight: pal.ground.hex, accent: pal.ink.hex,
      panels: { light: pal.ground.hex, dark: pal.ink.hex }, button: { fill: pal.ink.hex, label: pal.ground.hex }, versionGrounds: grd,
      brand: {
        // the pages that set the line big (faces, outdoors) set the name when the project has no line
        ...t.brand, ...(k.line ? {} : { line: t.brand.name, lineHtml: '', faceSample: t.brand.name }), statusSite: null, oncallPhone: null, material: Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`Field ${n}`, 'Add where this field is used'])),
        // BF1: the palette caption names the brand's own text colour (the ink role, not "Ink"), and the wayfinding sentence stays only when the brand has six colours to give six chapters.
        copy: { ...K0, wallNote: `Where each colour lands, not to scale. One colour a document, ${pal.ink.name} for the text.${brandFields(pal.all, pal.ink.hex, pal.ground.hex).length >= 6 ? ` ${say.chapters}` : ''}`, construct, clearSpace: 'Leave one X, a ninth of the mark\'s height, free on every side of the mark. Nothing else enters that strip.' },
        artefact: { ...this.brand.artefact, checks },
      },
    };
  },
  markGrid: { n: 9, note: 'Five bars, one unit wide, one apart.' },
  brand: {
    name: 'Fernhook', line: 'Every event, delivered.', lineHtml: 'Every event,<br>delivered.',
    description: 'Fernhook sends your product\'s webhooks, retries the ones that fail and shows how long each took.',
    audience: 'Engineering leads at SaaS companies whose customers need to know the moment something happens.',
    contentsLead: `Read it like an incident report: summary first, then the chapters. ${say.chapters}`,
    // Copy for the rebuilt pages; every sentence here is Fernhook's own and appears in no other book.
    copy: {
      contactLead: 'Ask the<br>team.',
      contactNote: 'Not sure an event type is covered? Write or ring, and an engineer answers within a working day.',
      clearSpace: say.clear,
      minSize: say.min,
      weightSample: 'Sydney, p99 1,840 ms', weightsUse: say.weights,
      spread: 'Each field is cut to its share of the book, 100 in all. Ink is type, so its cell holds type.',
      wallNote: `Where each field lands, not to scale. ${say.field} ${say.chapters}`, ceilingNote: 'Sydney region, last 90 days. One cell is one day.',
      photo: ['The on-call desk, Collingwood, the morning after 0214.', 'Latency as image: Sydney deliveries, before the fix and after.'],
      signoff: { lead: 'p99 reached 1,840 ms. We will publish the next week\'s numbers on the status page.', promise: 'We will publish next week\'s numbers.', close: 'Every event, delivered.' },
      certificate: { title: 'Sydney is back inside its target.', kind: 'Service level certificate' },
      post: 'Sydney p99, the week after the fix.', postBefore: 'Sydney p99, the day of the incident.',
      tintsNote: 'Deliveries over 24 hours, 20 ms up to 2 s, one strip a field.', tintsKey: 'The outlined step is the field.',
      pairsNote: 'Ratios are WCAG 2.2, from relative luminance. Each row sets the darker colour on the lighter one.',
      digitalItems: [['Bar', 'Paper, 56 px tall, the lockup at the left.'], ['Headline', 'Host Grotesk 500 at 48, the region first.'], ['Curve', 'Delivery time by percentile: Ink before, the field after, a dashed target.'], ['Field', '{field}, the SLA and status field, one a screen: p99 before and after.'], ['Button', 'Ink, square, one a screen.']],
      postRules: [['The reading first', 'A picture, then the number at 96, the unit set small.'], ['One axis', 'A 0 to 2,000 ms scale at the foot, the reading as one bar.'], ['Ink and one field', 'Ink on the type. {field} on the strip once fixed, {open} while open. The drawing keeps its own colours.']],
      postSpec: [['Format', '4:5, 1080 x 1350'], ['Photo', '1080 x 810 px'], ['Reading', 'Display 96'], ['Scale', '0 to 2,000 ms']],
      imagery: ['Type as image. One word, set to the frame.', 'Colour as image. Each field at its real share of the page.', 'The incident slip, drawn in code.'],
      // Added for the tech rebrand: strings the page files used to hold as literals.
      reportLine: 'Sydney region. 18 November, 47 minutes.',
      coverNote: `The meter. ${say.meterFactor}`,
      axisUnit: 'p99, ms',
      signoffLabel: 'Sign-off, every incident report',
      deviceLabel: `Share waiting, by try. ${say.meterFactor}`, deviceFloor: 'Network floor, 140 ms',
      archLabel: 'Services S1 to S5, p99 ms', archSlow: 'Slowest, S3', archScale: '4 regions, 11 services',
      // Added in run B (p14, p15, p16, p28, p30, p31, p32).
      roles: { light: 'Light, on Paper', dark: 'Dark, on Ink', cols: ['Role', 'Token', 'Contrast', 'Hex'], on: 'on', action: 'Retry delivery', focus: 'Focus', states: ['Delivered', 'Late', 'Failed'] },
      usedOn: 'Used on', wallWidth: 'px', coversNote: 'Covers at 1:4.5. One field a document type; the mark top left, the title, its reading and the meter on the cover.',
      heat: { before: 'Before the fix', after: 'After the fix', yTitle: 'Sent', bands: [['2,000', 2000], ['500', 500], ['100', 100], ['20 ms', 20]], axis: ['00:00', '24:00'] },
      digital: { nav: ['Status', 'Docs', 'Changelog'], lead: 'Delivery time by percentile, in ms.', before: 'p99, before', after: 'p99, after the fix', target: 'Target', cta: 'Subscribe to updates' },
      // Added later: the cover receipt band, the mark construction page (p9) and the pattern page (p26).
      coverBand: [['Version', '1.0'], ['Issued', 'December 2026'], ['Region', 'Sydney, ap-southeast-2']],
      construct: {
        x: ['X = bar width', 'X = {u} px here'], diag: ['Tops on one 45 deg line', 'Each bar drops 2 X'], bar: '1 X', gap: '1 X', width: '9 X = {w} px', height: '9 X',
        inUse: 'Same mark, same {h} px: an incident report cover.', tail: 'Beside the mark, the meter runs on to its 8 px floor.', title: 'p99 reached 1,840 ms.',
        clauses: [['2.1.1', 'Grid', 'Nine by nine X, X one bar wide.'], ['2.1.2', 'Bars', 'Five bars, X wide and X apart.'], ['2.1.3', 'Heights', '9, 7, 5, 3 and 1 X, left to right.'], ['2.1.4', 'Colour', 'Ink, never a field, on every surface.']],
      },
      pattern: {
        cols: [['3.1.1', 'One event', 'Fernhook posts invoice.paid to a customer\'s endpoint. The endpoint answers 503.'], ['3.1.2', 'Its retry schedule', 'Fernhook sends it again, up to six tries. Each try clears one in five of the events still waiting.'], ['3.1.3', 'The pattern', `One bar a try. ${say.meterFactor}`]],
        log: ['POST /hooks/billing', 'invoice.paid', 'Try 1, at 0 s', '503 Unavailable'], oneBar: ['100% waiting', 'One event, one bar', '8 px wide'],
        sched: { head: ['Try', 'At', 'Waiting'], rows: [['1', '0 s'], ['2', '30 s'], ['3', '2 min'], ['4', '10 min'], ['5', '1 h'], ['6', '6 h']], k: 0.8 }, fig: '0.8', figNote: 'Each try leaves 0.8 of those waiting.',
        patHead: ['Share waiting, by try', 'Bar 8 px, gap 8 px', 'Each bar x 0.8'], floor: 'The pattern runs on to the 8 px floor.',
        foot: [['3.1.4', 'Where it goes', 'The cover, every divider and the incident slip.'], ['3.1.5', 'Spacing', `${say.meterBars} The floor is an 8 px square.`], ['3.1.6', 'Colour', say.meterInk]],
      },
      // Added later: the incident report page (report) and the terminal placeholder (terminal).
      report: {
        code: 'IR 0214', note: 'Incident report, A4, at 1:2.',
        tableTitle: 'The six clauses',
        holds: ['One line, the reading first.', 'Who was affected, as a share of events.', 'Start to end, in minutes.', 'The service and the region, by name.', 'What changed, with the new reading.', 'The date the next numbers go up.'],
        clauses: [['Summary', 'p99 1,840 ms'], ['Impact', '1.3% over 1 s'], ['Timeline', '47 min'], ['Cause', 'S3, Sydney queue'], ['Fix', 'p99 310 ms'], ['Follow-up', 'Next week']],
        callouts: [['The field', 'The field goes on the header, never the body.'], ['The title', 'Readings lead the title.'], ['The readings', 'One reading a line.'], ['The sign-off', say.signoff]],
      },
      terminal: {
        cmd: 'fernhook tail --region sydney', name: 'fernhook 4.12', tag: 'Every event, delivered.', meta: [['region', 'sydney'], ['endpoints', '3']],
        head: ['time', 'request', 'event', 'try', 'status', 'duration'],
        log: [['0 s', 'POST /hooks/billing', 'invoice.paid', 'try 1', '503', '1,840 ms'], ['0 s', 'POST /hooks/accounts', 'customer.created', 'try 1', '200', '212 ms'], ['18 s', 'POST /hooks/refunds', 'charge.refunded', 'try 1', '200', '204 ms'], ['30 s', 'POST /hooks/billing', 'invoice.paid', 'try 2', '200', '310 ms']],
        doc: '# invoice.paid, retried once', docRows: [0, 3],
        clauses: [['Banner', 'The mark in block characters, five bars of 9, 7, 5, 3 and 1 rows, then the version.'], ['Log line order', 'Time, method and path, event, try, status, duration.'], ['Colour in the terminal', 'The danger and success tokens from 4.2, never a field.'], ['Code blocks in the docs', 'Stone ground, Ink text, the same column order.']],
      },
      printNote: 'A4 incident report', postNote: 'Post, 4:5. The reading, after.', postNoteBefore: 'Post, 4:5. The reading, before.',
      printItems: [['Field', '{field} on the header, never the body.'], ['Print', say.print], ['Stock', '120 gsm uncoated, A4, trimmed.'], ['Numbers', 'Readings in Martian Mono, one a line.'], ['Meter', 'p99 after the fix, at the foot, bottom left.'], ['Contact', 'The on-call phone number, bottom left.']],
    },
    // Where each field lands in the product (the palette key header reads "Used on").
    material: Object.fromEntries(RULES.colours.filter((c) => c.of == null).map((c) => [c.name, c.job])),
    // The readings and layouts behind the artefact pages (architecture diagram, percentile curve, 90-day status grid, status page, document covers). Incident 0214 is the one event the whole book measures.
    artefact: {
      room: 'Sydney', site: 'Sydney region, ap-southeast-2', no: 'Incident 0214', size: '4 regions, 11 services', date: '18 November 2026', certDate: '1 December 2026',
      // The four readings every report carries (p10, p31, p32, p33): [label, value]. Readings read back with numOf.
      slip: [['Slowest, p99', '1,840 ms'], ['Uptime, Nov', '99.982%'], ['Target', '500 ms'], ['After the fix', '310 ms']],
      // The SLA certificate rows (p33).
      certRows: [['Uptime, November', '99.982%'], ['SLA', '99.95%'], ['Slowest p99', '1,840 ms'], ['p99 after the fix', '310 ms']],
      facts: [['Office', 'Collingwood, Melbourne'], ['Runs', 'Event delivery API'], ['Regions', 'Sydney, Singapore, Frankfurt, Virginia']],
      // The services on the architecture diagram: [name, x, y (0 to 1 of the plot), p99 ms]. The Sydney queue is the slowest. flow: [from, to] pairs; retry loops back to the queue.
      mics: [['API, ingest', 0.12, 0.2, 140], ['Signer', 0.88, 0.2, 160], ['Sydney queue', 0.5, 0.5, 1840], ['Retry worker', 0.12, 0.82, 420], ['Sender', 0.88, 0.82, 310]],
      flow: [[0, 1], [1, 2], [2, 4], [4, 3], [3, 2]],
      // Delivery time by percentile, in seconds so the 0 to 2 s axis holds (read by p30 and p33).
      pctile: { bands: ['p50', 'p75', 'p90', 'p95', 'p98', 'p99'], before: [0.21, 0.26, 0.38, 0.62, 1.1, 1.84], after: [0.17, 0.19, 0.22, 0.26, 0.29, 0.31], target: 0.5 },
      // 90 days of status, 15 x 6 cells, one a day, read row by row. incidents: [day index, label, duration] (I3 is incident 0214, day 77); deploys and maint are day indexes.
      // The I1 and I2 durations (9 and 14 minutes) are invented for the book; I3 is the 47 minutes of 0214. second: the same 90 days for Singapore.
      ceiling: { cols: 15, rows: 6, mod: 1, incidents: [[19, 'I1', '9 min'], [51, 'I2', '14 min'], [77, 'I3', '47 min']], deploys: [4, 40, 81], maint: [26], second: { name: 'Singapore', incidents: [], deploys: [4, 40, 81], maint: [58] } },
      // The field map (p19, not to scale): 12 x 6 modules. Panels in key order (1 to 6): [field slot, x, y, w, h, texture], in modules.
      // Slot 0 Butter is the changelog header, 1 Clay the incident report, 5 Sage the SLA (the 90 days of uptime), 4 Stone the release notes list, 3 Lilac the API reference, 2 Moss the security review checklist.
      // Textures: lines are 1 px text lines, cells are the day cells, rows are list rows, checks are ticked rows.
      wall: { mod: 100, cols: 12, rows: 6, panels: [[0, 0.5, 0.5, 11, 0.9, 'lines'], [1, 0.5, 1.6, 11, 0.9, 'lines'], [5, 0.5, 2.7, 11, 0.8, 'cells'], [4, 0.5, 3.7, 6, 1.8, 'rows'], [3, 6.7, 3.7, 2.8, 1.8, 'lines'], [2, 9.7, 3.7, 1.8, 1.8, 'checks']] },
      // The latency heatmaps (p16, p28): per strip, the mode of the delivery time (0 to 1 up a log scale, 20 ms to 2 s), the length of the tail above it, and the incident plume (strength, place in the day, width).
      heat: { before: { mode: 0.5, tail: 0.34, spike: 1, at: 0.36, span: 0.09 }, after: { mode: 0.46, tail: 0.12, spike: 0, at: 0.36, span: 0.09 } },
      // [document, code, what it is for, the reading its cover carries: label, value]. Field by document: Incident report Clay, Release notes Stone, SLA certificate Sage, API reference Lilac, Security review Moss, Changelog Butter (the palette page, p19).
      covers: [['Incident report', 'IR 0214', 'Written after every incident, within five days.', 'Slowest, p99', '1,840 ms'], ['Release notes', 'RN 4.12', 'What changed, what it fixes, what to update.', 'Version', '4.12'], ['SLA certificate', 'SLA 2027', 'The month\'s uptime against the promise.', 'Uptime, November', '99.982%'], ['API reference', 'API v4', 'Every endpoint, with a request and a reply.', 'Target, p99', '500 ms'], ['Security review', 'SEC 07', 'For buyers and their auditors.', 'Open findings', '0'], ['Changelog', 'CL 2026.11', 'One page a month, newest first.', 'Month', '2026.11']],
      checks: [
        { t: 'Heights fall', rule: say.markFall, pass: '9 7 5 3 1 u', fail: 'Bars rise: 1 3 5 7 9 u', failHs: [1, 3, 5, 7, 9] },
        { t: 'One unit apart', rule: say.markGap, pass: 'gap 1 u', fail: 'Bars drift: gap 2 u', failPos: [0, 3, 6, 9, 12] },
        { t: 'Ink on a field', rule: say.markInk, pass: 'Ink on Paper', passOn: 'paper', fail: 'Paper on field', failFg: 'paper' },
      ],
    },
    supports: [{ t: 'We publish delivery times next to uptime.', use: 'Docs footer and the pricing page' }, { t: 'Every incident ends with a written report and the numbers.', use: 'Incident reports and the status page' }],
    voice: [
      { t: 'Lead with the reading.', ex: 'p99 delivery reached 1,840 ms in Sydney.' },
      { t: 'Say what the number means.', ex: 'Your customers saw some events almost two seconds late.' },
      { t: 'Plain words before jargon.', ex: 'p99: the slowest one in a hundred deliveries.' },
      { t: 'Promise the outcome, not the stack.', ex: 'Your customer hears about the refund before they refresh.' },
    ],
    words: [
      { write: 'p99 rose to 1,840 ms for 47 minutes.', not: 'Some users may have seen degraded performance.', why: 'A reading beats an adjective.' },
      { write: 'Events waited in the Sydney queue.', not: 'An issue occurred.', why: 'Say what the system did.' },
      { write: 'We will publish next week\'s numbers.', not: 'This will never happen again.', why: 'Promise what you will do, never that it won\'t recur.' },
      { write: 'Every event, delivered.', not: 'Enterprise-grade event infrastructure.', why: 'Say what we do in one short line.' },
      { write: 'Call 03 5550 0117.', not: 'Please do not hesitate to reach out.', why: 'Short lines for an engineer on call.' },
    ],
    markNote: 'Five vertical bars of falling height on a 9 by 9 grid: delivery time coming down after a fix. It goes on the status page, the incident report and the CLI banner.',
    harmony: 'Six mid fields, with Ink and Paper doing all the text. Butter and Stone share a warm hue; Moss, Sage and Lilac sit round them.',
    faceSample: 'Every event, delivered.',
    typeUse: { heading: 'Incident 0214', standfirst: 'Sydney, 18 November. p99 delivery reached 1,840 ms, and 310 ms after the fix.', body: 'A queue in the Sydney region fell behind for 47 minutes. No events were lost; 1.3% arrived more than a second late. We added a second worker pool and will publish the next week\'s numbers on the status page.', caption: 'Readings are set in Martian Mono so the digits line up.', sheet: 'The incident report, A4 at 1:2.', notes: [['Display', 'The incident number, on one line, set tight.'], ['Lead', 'Where, when and the reading, in one sentence.'], ['Body', 'What happened and what changed, in plain lines.'], ['Label', 'How the readings are set. Never carries news.']], families: [['Display and text', 'Host Grotesk 400, 500'], ['Readings', 'Martian Mono 400']] },
    deviceNote: { what: 'The meter: vertical bars 8 px wide and 8 px apart, each 0.8 of the height of the last, in Ink.', where: 'On the cover, every divider and the incident slip.', dos: [say.meterBars, say.meterFactor, say.meterInk] },
    rules: ['Lead with the reading.', say.field, say.elevation],
    contactName: 'Mei Lin Toh', contactRole: 'Head of developer relations', email: 'hello@fernhook.example', phone: '03 5550 0117', statusSite: 'status.fernhook.example', oncallPhone: '03 5550 0100, any hour', site: 'fernhook.example',
    version: 'Version 1.0, December 2026',
  },
  hooks: {
    mark, device: (P, R, kind) => swapSample(device(P, R, kind), P.theme), wheel, divider: pal(PG.divider),
    // Rebuilt in pages.js (PG): cover, contents, who, lines, voice. The rest are the first build (above) or library defaults, with Fieldwork's head and foot swapped in by wrapLib.
    pages: palAll({
      cover: PG.cover, contents: PG.contents, who: PG4.who, lines: PG.lines, voice: PG5.voice,
      grid: PG5.grid, tints: PG5.tints,
      pairs: PG5.pairs,
      assets: PG7.assets, palette: PG4.palette, mark: PG2.mark, versions: PG5.versions, space: PG2.space, misuse: PG4.misuse, wheel: wrapLib(wheelPage), summary: PG5.summary, report: PG6.report, terminal: PG6.terminal, contact: wrapLib(contact),
      words: PG3.words, system: PG4.system, scale: PG3.scale, 'type-use': PG3.typeUse, proportion: PG4.proportion,
      faces: PG2.faces, weights: PG4.weights, device: PG5.pattern, imagery: PG5.imagery, digital: PG5.digital, print: PG6.print, social: PG5.social,
    }),
  },
  css: () => '',
};
