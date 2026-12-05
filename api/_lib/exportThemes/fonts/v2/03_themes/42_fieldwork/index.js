// Fieldwork: colour fields and a delivery-time meter (SPEC 3.5). Demo brand: Fernhook, an event delivery API company in Melbourne.
// Chrome: Paper pages, one full Ink-on-colour field per section, square corners, no photos. The device is the meter: bars 8 px wide, 8 px apart, each 0.8 of the last.
// Host Grotesk (400, 500, 700) carries display and text; Martian Mono carries readings, hex values and numbers.
import { rect, t, hr, kv, kit, frame, logo, logoHtml, esc, tones } from '../../08_v2_book/lib/blocks.js';
import { defaults } from '../../08_v2_book/lib/pages.js';
import { oklch, oklchText, rgbText, cmykText, contrast, mix } from '../../08_v2_book/lib/tones.js';
import { TITLES } from '../../08_v2_book/lib/pagelist.js';
import { wrapLib, usePalette, C, fieldOf, ownerOf } from './tokens.js';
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
  return rect(P, { x, y: bottom - h0, w: drawn, h: h0, html: `<svg width="${drawn}" height="${h0}" viewBox="0 0 ${drawn} ${h0}">${bars}</svg>` });
}
const heightAt = (h0, i) => Math.round(h0 * Math.pow(0.8, i));

// A field panel carrying the meter: the hero of who and of the device page.
function meterPanel(P, R, field, o) {
  const T = tones(field, C.ink, C.paper), pad = 32, bottom = R.y + R.h - pad, h0 = o.h0;
  let s = rect(P, { x: R.x, y: R.y, w: R.w, h: R.h, bg: field });
  s += t(P, { f: 'm', x: R.x + pad, y: R.y + 24, size: 12, c: T.ink, h: o.label });
  s += meter(P, { x: R.x + pad, bottom, h0, width: R.w - 2 * pad, fill: C.ink });
  (o.callouts || 0) && [0, 1, 2, 3, 4, 5].forEach((i) => {
    s += t(P, { f: 'm', x: R.x + pad + i * 16 - 2, base: bottom - heightAt(h0, i) - 8, size: 12, c: T.ink, h: String(heightAt(h0, i)) });
  });
  if (o.floorLabel) s += t(P, { f: 'm', right: R.x + R.w - pad, base: bottom - 24, size: 12, c: T.ink, h: o.floorLabel });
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
      s += t(P, { f: 'm', right: x, base: R.y + 36 + i * 16, size: 12, c: i ? T.quiet : T.ink, h: `${k}  ${v}` });
    });
    return s;
  }
  return meterPanel(P, R, C.butter, { h0: Math.min(392, R.h - 128), label: P.theme.brand.copy.deviceLabel, floorLabel: P.theme.brand.copy.deviceFloor });
}

// The foot device: five bars, as many filled as the section number (six and seven fill all five).
function footDevice(P) {
  const g = P.g, n = P.ctx.secN;
  if (!n) return '';
  const x = g.a4 ? g.col(4) : g.col(9), top = g.footBase - 20, filled = Math.min(n, 5);
  const bars = [4, 8, 12, 16, 20].map((h, i) => `<rect x="${i * 16}" y="${20 - h}" width="8" height="${h}" fill="${i < filled ? P.T.ink : P.T.hair}"/>`).join('');
  return rect(P, { x, y: top, w: 72, h: 20, html: `<svg width="72" height="20" viewBox="0 0 72 20">${bars}</svg>` });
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
  let s = rect(P, { x: cx - r - 4, y: cy - r - 4, w: S, h: S, html: svg });
  // Ring labels sit on the horizontal axis to the left (hue 270, where no colour reaches), just inside each ring, on a wash backing that masks the spoke.
  (g.a4 ? [4, 8] : [4, 7]).forEach((k) => {
    s += rect(P, { x: cx - k * 24 + 4, y: cy - 8, w: 58, h: 16, bg: P.T.wash });
    s += t(P, { f: 'm', x: cx - k * 24 + 8, base: cy + 4, size: 12, c: 'ink', h: `C ${(k * 0.015).toFixed(3)}` });
  });
  chroma.forEach((c) => {
    const a = ((c.o.h - 90) * Math.PI) / 180, ex = cx + Math.cos(a) * (r + 12), ey = cy + Math.sin(a) * (r + 12), right = Math.cos(a) >= -0.05;
    s += hr(P, right ? ex - 12 : ex, ey, 12, P.T.ink);
    s += t(P, { f: 'm', ...(right ? { x: ex + 4 } : { right: ex - 4 }), base: ey + 4, size: 12, c: 'ink', h: c.name });
    s += t(P, { f: 'm', ...(right ? { x: ex + 4 } : { right: ex - 4 }), base: ey + 20, size: 12, c: 'quiet', h: `${Math.round(c.o.h)} deg` });
  });
  return s;
}

// Wheel: the sentence, then every colour's hue and chroma ruled, beside the plot.
function wheelPage(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4;
  const cs = theme.colours.map((c) => ({ ...c, o: oklch(c.hex) }));
  let s = t(P, { x: g.col(0), y: g.liveTop, w: a4 ? g.span(5) : g.span(4), size: g.lead.size, line: g.lead.line, h: theme.brand.harmony });
  const rowsKv = cs.map((c) => [c.name, `${Math.round(c.o.h)} deg, C ${c.o.c.toFixed(3)}`]);
  if (!a4) {
    s += kv(P, { x: g.col(0), y: g.liveBottom - 32 * cs.length - 32, w: g.span(4), rows: rowsKv });
    s += t(P, { x: g.col(0), y: g.liveBottom - 16, size: 12, c: 'quiet', h: 'Hue runs clockwise from the top. Rings every 0.015 chroma.' });
    s += wheel(P, { x: g.col(4), y: g.liveTop, w: g.span(8), h: g.liveBottom - g.liveTop }, cs);
  } else {
    s += wheel(P, { x: g.col(0), y: 232, w: g.inner, h: 560 }, cs);
    s += kv(P, { x: g.col(0), y: 800, w: g.inner, rows: rowsKv.slice(0, 8), rh: 28 });
  }
  return frame(P, s);
}

// Contact: the back cover on Butter, the details left, the meter running out along the foot.
function contact(theme, size, ctx) {
  const P = kit(theme, size, ctx, C.butter), g = P.g, B = theme.brand, a4 = g.a4;
  let s = t(P, { f: 'd', x: g.col(0), y: 96, w: g.inner, size: g.display(64), line: g.display(64) + 8, html: B.copy.contactLead });
  s += kv(P, { x: g.col(0), y: a4 ? 296 : 320, w: a4 ? g.inner : g.span(5), rows: [['Ask', `${B.contactName}, ${B.contactRole}`], ['Email', B.email], ['Phone', B.phone], ['Website', B.site]], rh: 40 });
  if (!a4) s += meter(P, { x: g.col(7), bottom: 648, h0: 360, width: g.span(5), fill: C.ink });
  else s += meter(P, { x: g.col(0), bottom: 1048, h0: 400, width: g.inner, fill: C.ink });
  s += t(P, { f: 'm', x: g.col(0), base: a4 ? 1048 - 424 : 640, size: 12, c: 'ink', h: B.version });
  return frame(P, s, { head: false, footLine: false });
}

// Every page refills the shared colours from the theme's palette first, so a brand with 3 to 9 colours of any hue gets its own fields.
const pal = (fn) => (th, sz, c) => { usePalette(th); return fn(th, sz, c); };
const palAll = (o) => Object.fromEntries(Object.entries(o).map(([k, f]) => [k, pal(f)]));

// The book's own order (STRUCTURES.md, 42_fieldwork): findings first, clauses after, an incident report. Sections 0 and 7 have no opener.
const PAGELIST = {
  PRO: ['cover', 'contents', 'summary', 'who',
    'open-brand', 'lines', 'voice', 'words',
    'open-logo', 'mark', 'versions', 'space', 'misuse',
    'open-graphic', 'device', 'grid', 'imagery',
    'open-colour', 'palette', 'system', 'tints', 'pairs', 'proportion',
    'open-type', 'faces', 'scale', 'type-use',
    'open-use', 'report', 'print', 'digital', 'terminal', 'social',
    'contact'],
  FREE: ['cover', 'contents', 'summary', 'mark', 'versions', 'device', 'palette', 'system', 'faces', 'scale', 'report', 'contact'],
  SECTIONS: [
    { n: 0, name: 'Summary', key: 'summary', ids: ['summary', 'who'] },
    { n: 1, name: 'Terms', key: 'brand', ids: ['open-brand', 'lines', 'voice', 'words'] },
    { n: 2, name: 'Mark', key: 'logo', ids: ['open-logo', 'mark', 'versions', 'space', 'misuse'] },
    { n: 3, name: 'Meter', key: 'graphic', ids: ['open-graphic', 'device', 'grid', 'imagery'] },
    { n: 4, name: 'Fields', key: 'colour', ids: ['open-colour', 'palette', 'system', 'tints', 'pairs', 'proportion'] },
    { n: 5, name: 'Type and readings', key: 'type', ids: ['open-type', 'faces', 'scale', 'type-use'] },
    { n: 6, name: 'Documents', key: 'use', ids: ['open-use', 'report', 'print', 'digital', 'terminal', 'social'] },
    { n: 7, name: 'On call', key: 'oncall', ids: ['contact'] },
  ],
  TITLES: {
    cover: 'Cover', contents: 'Clauses', summary: 'Summary', who: 'Scope',
    lines: 'The line', voice: 'Lead with the reading', words: 'Terms we use',
    mark: 'Construction, in X', versions: 'Lockups', space: 'Clearance and minimum size', misuse: 'Checks, pass and fail',
    device: 'From one retry to the meter', grid: '90 days and the page grid', imagery: 'Readings as pictures',
    palette: 'Eight colours and where they land', system: 'Tokens, light and dark', tints: 'Heat strips', pairs: 'Contrast, WCAG 2.2', proportion: 'Shares on a report spread',
    faces: 'Host Grotesk and Martian Mono', scale: 'Scale', 'type-use': 'Setting a reading',
    report: 'Incident report 0214', print: 'Six covers, one field each', digital: 'The status page', terminal: 'In the terminal', social: 'The reading, posted',
    contact: 'Ask the team',
  },
};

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
    { name: 'Display', size: 48, line: 48, weight: 500, f: 'd', ls: -0.02, sample: 'Incident 0214', use: 'Page titles and the one big line' },
    { name: 'Lead', size: 24, line: 32, weight: 400, sample: 'Every event, delivered.', use: 'Introductions, two lines at most' },
    { name: 'Body', size: 16, line: 24, weight: 400, sample: 'A queue in Sydney fell behind for 47 minutes.', use: 'Running text and buttons' },
    { name: 'Strong', size: 16, line: 24, weight: 700, sample: 'Slowest reading: 1,840 ms.', use: 'The one phrase to catch the eye' },
    { name: 'Label', size: 12, line: 16, weight: 500, sample: 'Sydney region, ap-southeast-2', use: 'Captions, heads and feet' },
    { name: 'Mono', size: 12, line: 16, weight: 400, f: 'm', sample: '1,840 ms   99.982%   #E8CF6E', use: 'Readings, values and numbers' },
  ],
  colours: [
    { name: 'Butter', hex: C.butter, role: 'Field: Contents and 1 Terms', share: 15 },
    { name: 'Clay', hex: C.clay, role: 'Field: 2 Mark', share: 6 },
    { name: 'Moss', hex: C.moss, role: 'Field: 4 Fields', share: 6 },
    { name: 'Lilac', hex: C.lilac, role: 'Field: 5 Type and readings', share: 6 },
    { name: 'Stone', hex: C.stone, role: 'Field: 3 Meter', share: 6 },
    { name: 'Sage', hex: C.sage, role: 'Field: 6 Documents', share: 6 },
    { name: 'Paper', hex: C.paper, role: 'Ground: every content page', share: 40 },
    { name: 'Ink', hex: C.ink, role: 'All text, and the mark', share: 15 },
  ],
  roles: {
    light: { surface: C.paper, raised: '#FAF9F6', sunken: '#E6E4DE', text: C.ink, textSoft: '#3B3C3E', quiet: '#5F6062', border: '#CDCAC2', focus: C.ink, action: C.ink, actionLabel: C.paper, success: '#4A6B2E', warning: '#8A5A00', danger: '#A8381F', info: '#6C5B8F' },
    dark: { surface: C.ink, raised: '#232426', sunken: '#111213', text: C.paper, textSoft: '#D8D6D0', quiet: '#A6A49E', border: '#3B3C3F', focus: C.butter, action: C.butter, actionLabel: C.ink, success: '#A9C27A', warning: C.butter, danger: '#E8896E', info: C.lilac },
  },
  markGrid: { n: 9, note: 'Five bars, one unit wide, one apart.' },
  brand: {
    name: 'Fernhook', line: 'Every event, delivered.', lineHtml: 'Every event,<br>delivered.',
    description: 'Fernhook sends your product\'s webhooks, retries the ones that fail and shows how long each took.',
    audience: 'Engineering leads at SaaS companies whose customers need to know the moment something happens.',
    contentsLead: 'Read it like an incident report: the summary first, then the terms, the mark, the meter, the fields, the type, the documents, and who to ring.',
    // Copy for the pages rebuilt 1 Dec; every sentence here is Fernhook's own and appears in no other book.
    copy: {
      contactLead: 'Ask the<br>team.',
      contactNote: 'Not sure an event type is covered? Write or ring, and an engineer answers within a working day.',
      clearSpace: 'Leave one bar\'s width, x, free on every side of the mark. Nothing else enters that strip.',
      minSize: 'The symbol stays at 16 px or more on screen and 5 mm in print. The lockup stays at 24 px or 8 mm tall.',
      weightSample: 'Sydney, p99 1,840 ms', weightsUse: 'Bold for the reading, Medium for the region, Regular for everything else.',
      spread: 'An incident report spread at 1:4. Every field is cut to its real share of the surface.',
      wallNote: 'Status page, sydney.status.fernhook.example, at 1:4. Twelve by six modules.', ceilingNote: 'Sydney region, last 90 days. One cell is one day.',
      photo: ['The on-call desk, Collingwood, the morning after 0214.', 'Latency as image: Sydney deliveries, before the fix and after.'],
      signoff: { lead: 'p99 reached 1,840 ms. We will publish the next week\'s numbers on the status page.', close: 'Every event, delivered.' },
      certificate: { title: 'Sydney is back inside its target.', kind: 'Service level certificate' },
      post: 'Sydney p99, the week after the fix.',
      tintsNote: 'Deliveries over 24 hours, 20 ms up to 2 s, one strip a field. Steps are tints of the field.',
      pairsNote: 'Ratios are WCAG 2.2, from relative luminance. Each row sets the darker colour on the lighter one.',
      digitalItems: [['Bar', 'Paper, 56 px tall, the lockup at the left.'], ['Headline', 'Host Grotesk 500 at 48, the region first.'], ['Curve', 'Delivery time by percentile: Ink before, the field after, a dashed target.'], ['Field', '{field}, one field a screen: p99 before and after.'], ['Button', 'Ink, square, one a screen.']],
      postRules: [['The reading first', 'A photograph, then the number at 96, the unit set small.'], ['One axis', 'A 0 to 2,000 ms scale at the foot, the reading as one bar.'], ['Ink and one field', '{field} on the strip, Ink on the type. No other colours.']],
      postSpec: [['Format', '4:5, 1080 x 1350'], ['Photo', '1080 x 810 px'], ['Reading', 'Display 96'], ['Scale', '0 to 2,000 ms']],
      imagery: ['Type as image. One word, set to the frame.', 'Colour as image. Each field at its real share of the page.', 'The incident slip, drawn in code.'],
      // Added for the tech rebrand: strings the page files used to hold as literals.
      reportLine: 'Sydney region. 18 November, 47 minutes.',
      coverNote: 'Sydney, after the fix. Each bar is 0.8 of the last.',
      axisUnit: 'p99, ms',
      signoffLabel: 'Sign-off, every incident report',
      deviceLabel: 'Sydney p99, after the fix. Each bar is 0.8 of the last.', deviceFloor: 'Network floor, 140 ms',
      archLabel: 'Services S1 to S5, p99 ms', archSlow: 'Slowest, S3', archScale: '4 regions, 11 services',
      // Added in run B (p14, p15, p16, p28, p30, p31, p32).
      roles: { light: 'Light, on Paper', dark: 'Dark, on Ink', cols: ['Role', 'Token', 'Contrast', 'Hex'], on: 'on', action: 'Retry delivery', focus: 'Focus', states: ['Delivered', 'Late', 'Failed'] },
      usedOn: 'Used on', wallWidth: 'px', coversNote: 'Covers at 1:6. One field a document type; the mark top left, the title and the meter on the cover.',
      heat: { before: 'Before the fix', after: 'After the fix', yTitle: 'Sent', bands: [['2 s', 2000], ['500', 500], ['100', 100], ['20 ms', 20]], axis: ['00:00', '24:00'] },
      digital: { nav: ['Status', 'Docs', 'Changelog'], lead: 'Delivery time by percentile.', before: 'p99, before', after: 'p99, after the fix', target: 'Target', cta: 'Subscribe to updates' },
      // Added in the references pass (4 Dec): the cover receipt band, the mark construction page (p9) and the pattern page (p26).
      coverBand: [['Version', '1.0'], ['Issued', 'December 2026'], ['Region', 'Sydney, ap-southeast-2']],
      construct: {
        x: ['X = bar width', 'X = {u} px here'], diag: ['Tops on one 45 deg line', 'Each bar drops 2 X'], bar: '1 X', gap: '1 X', width: '9 X = {w} px', height: '9 X',
        inUse: 'Same mark, same {h} px: an incident report cover.', title: 'p99 reached 1,840 ms.',
        clauses: [['2.1.1', 'Grid', 'Nine by nine X, X one bar wide.'], ['2.1.2', 'Bars', 'Five bars, X wide and X apart.'], ['2.1.3', 'Heights', '9, 7, 5, 3 and 1 X, left to right.'], ['2.1.4', 'Colour', 'Ink, never a field, on every surface.']],
      },
      pattern: {
        cols: [['3.1.1', 'One event', 'Fernhook posts invoice.paid to a customer\'s endpoint. The endpoint answers 503.'], ['3.1.2', 'Its retry schedule', 'Fernhook sends it again, up to six tries. Each try clears one in five of the events still waiting.'], ['3.1.3', 'The pattern', 'One bar a try, 8 px wide and 8 px apart. Each bar is 0.8 of the last.']],
        log: ['POST /hooks/orders', 'invoice.paid', 'Try 1, at 0 s', '503 Unavailable'], oneBar: ['100% waiting', 'One event, one bar', '8 px wide'],
        sched: { head: ['Try', 'At', 'Waiting'], rows: [['1', '0 s'], ['2', '30 s'], ['3', '2 min'], ['4', '10 min'], ['5', '1 h'], ['6', '6 h']], k: 0.8 }, fig: '0.8', figNote: 'Each try leaves 0.8 of those waiting.',
        patHead: ['Share waiting, by try', 'Bar 8 px, gap 8 px', 'Each bar x 0.8'], floor: 'Floor: an 8 px square',
        foot: [['3.1.4', 'Where it goes', 'Dividers, the cover, the incident slip and the foot of every page.'], ['3.1.5', 'Spacing', 'Bars 8 px wide and 8 px apart. The floor is an 8 px square.'], ['3.1.6', 'Colour', 'Ink only, on a field or on Paper.']],
      },
      // Added in the restructure (5 Dec): the incident report page (report) and the terminal placeholder (terminal).
      report: {
        code: 'IR 0214', note: 'Incident report, A4, at 1:2.',
        tableTitle: 'The six clauses',
        holds: ['One line, the reading first.', 'Who was affected, as a share of events.', 'Start to end, in minutes.', 'The service and the region, by name.', 'What changed, with the new reading.', 'The date the next numbers go up.'],
        clauses: [['Summary', 'p99 1,840 ms'], ['Impact', '1.3% over 1 s'], ['Timeline', '47 min'], ['Cause', 'S3, Sydney queue'], ['Fix', 'p99 310 ms'], ['Follow-up', 'Next week']],
        callouts: [['The field', 'The field goes on the header, never the body.'], ['The title', 'Readings lead the title.'], ['The readings', 'One reading a line.'], ['The sign-off', 'Every report closes on Every event, delivered.']],
      },
      terminal: {
        cmd: 'fernhook tail --region sydney', name: 'fernhook 4.12', tag: 'Every event, delivered.', meta: [['region', 'sydney'], ['endpoints', '3']],
        head: ['time', 'request', 'event', 'try', 'status', 'duration'],
        log: [['0 s', 'POST /hooks/billing', 'invoice.paid', 'try 1', '503', '1,840 ms'], ['0 s', 'POST /hooks/accounts', 'customer.created', 'try 1', '200', '212 ms'], ['18 s', 'POST /hooks/refunds', 'charge.refunded', 'try 1', '200', '204 ms'], ['30 s', 'POST /hooks/billing', 'invoice.paid', 'try 2', '200', '310 ms']],
        doc: '# invoice.paid, retried once', docRows: [0, 3],
        clauses: [['Banner', 'The mark in block characters, five bars of 9, 7, 5, 3 and 1 rows, then the version.'], ['Log line order', 'Time, method and path, event, try, status, duration.'], ['Colour in the terminal', 'Clay for failure and Moss for success, never decoration.'], ['Code blocks in the docs', 'Stone ground, Ink text, the same column order.']],
      },
      printNote: 'A4 incident report', postNote: 'Post, 4:5. The reading, after.',
      printItems: [['Field', '{field} on the header, never the body.'], ['Print', 'One colour, Ink, on Paper stock.'], ['Stock', '120 gsm uncoated, A4, trimmed.'], ['Numbers', 'Readings in Martian Mono, one a line.'], ['Meter', 'p99 after the fix, at the foot, bottom left.'], ['Contact', 'The on-call phone number, bottom left.']],
    },
    // Where each field lands in the product (the palette key header reads "Used on").
    material: { Butter: 'Changelog headers', Clay: 'Incident reports', Moss: 'Status: operational', Lilac: 'API reference', Stone: 'Code blocks', Sage: 'Pricing table', Paper: 'Page ground', Ink: 'Text and terminal' },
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
      // The status page at 1:4 (p14): 12 x 6 modules, a module is 100 px of page. Panels: [field slot, x, y, w, h, texture], in modules.
      // Slot 0 is the header band (lockup), 1 the incident notice, 2 the 90-day bar, 3 the component list, 4 a code sample, 5 the subscribe panel.
      // Textures: lines are 1 px text lines, cells are the day cells, rows are list rows.
      wall: { mod: 100, cols: 12, rows: 6, panels: [[0, 0.5, 0.5, 11, 0.9, 'lines'], [1, 0.5, 1.6, 11, 0.9, 'lines'], [2, 0.5, 2.7, 11, 0.8, 'cells'], [3, 0.5, 3.7, 6, 1.8, 'rows'], [4, 6.7, 3.7, 2.8, 1.8, 'lines'], [5, 9.7, 3.7, 1.8, 1.8, 'button']] },
      // The latency heatmaps (p16, p28): per strip, the mode of the delivery time (0 to 1 up a log scale, 20 ms to 2 s), the length of the tail above it, and the incident plume (strength, place in the day, width).
      heat: { before: { mode: 0.5, tail: 0.34, spike: 1, at: 0.36, span: 0.09 }, after: { mode: 0.46, tail: 0.12, spike: 0, at: 0.36, span: 0.09 } },
      covers: [['Incident report', 'IR 0214', 'Written after every incident, within five days.'], ['Release notes', 'RN 4.12', 'What changed, what it fixes, what to update.'], ['SLA certificate', 'SLA 2027', 'The month\'s uptime against the promise.'], ['API reference', 'API v4', 'Every endpoint, with a request and a reply.'], ['Security review', 'SEC 07', 'For buyers and their auditors.'], ['Changelog', 'CL 2026.11', 'One page a month, newest first.']],
      checks: [
        { t: 'Heights fall', rule: 'Each bar is shorter than the one before it: 9, 7, 5, 3, 1 units.', pass: '9 7 5 3 1 u', fail: 'Bars rise: 1 3 5 7 9 u', failHs: [1, 3, 5, 7, 9] },
        { t: 'One unit apart', rule: 'Bars are one unit wide, and one unit apart.', pass: 'gap 1 u', fail: 'Bars drift: gap 2 u', failPos: [0, 3, 6, 9, 12] },
        { t: 'Ink on a field', rule: 'The mark is Ink, on Paper or on a field. Never another colour.', pass: 'Ink on field', fail: 'Paper on field', failFg: 'paper' },
      ],
    },
    supports: [{ t: 'We publish delivery times, not only uptime.', use: 'Docs footer and the pricing page' }, { t: 'Every incident ends with a written report and the numbers.', use: 'Incident reports and the status page' }],
    voice: [
      { t: 'Lead with the reading.', ex: 'p99 delivery reached 1,840 ms in Sydney.' },
      { t: 'Say what the number means.', ex: 'Your customers saw some events almost two seconds late.' },
      { t: 'Plain words before jargon.', ex: 'p99: the slowest one in a hundred deliveries.' },
      { t: 'Promise the outcome, not the stack.', ex: 'Your customer hears about the refund before they refresh.' },
    ],
    words: [
      { write: 'p99 rose to 1,840 ms for 47 minutes.', not: 'Some users may have seen degraded performance.', why: 'A reading beats an adjective.' },
      { write: 'Events waited in the Sydney queue.', not: 'An issue occurred.', why: 'Say what the system did.' },
      { write: 'We will publish next week\'s numbers.', not: 'This will never happen again.', why: 'Promise the method, not the result.' },
      { write: 'Every event, delivered.', not: 'Enterprise-grade event infrastructure.', why: 'Say what we do in three words.' },
      { write: 'Call 03 7010 4417.', not: 'Please do not hesitate to reach out.', why: 'Short lines for an engineer on call.' },
    ],
    markNote: 'Five vertical bars of falling height on a 9 by 9 grid: delivery time coming down after a fix. It goes on the status page, the incident report and the CLI banner.',
    harmony: 'Six mid fields, with Ink and Paper doing all the text. Butter and Stone share a warm hue; Moss, Sage and Lilac sit round them.',
    faceSample: 'Every event, delivered.',
    typeUse: { heading: 'Incident 0214', standfirst: 'Sydney, 18 November. p99 delivery reached 1,840 ms, and 310 ms after the fix.', body: 'A queue in the Sydney region fell behind for 47 minutes. No events were lost; 1.3% arrived more than a second late. We added a second worker pool and will publish the next week\'s numbers on the status page.', caption: 'Readings are set in Martian Mono so the digits line up.', sheet: 'The incident report, A4 at 1:2.', notes: [['Heading', 'The incident number, on one line, set tight.'], ['Standfirst', 'Where, when and the reading, in one sentence.'], ['Body', 'What happened and what changed, in plain lines.'], ['Caption', 'How the readings are set. Never carries news.']], families: [['Display and text', 'Host Grotesk 400, 500'], ['Readings', 'Martian Mono 400']] },
    deviceNote: { what: 'The meter: vertical bars 8 px wide and 8 px apart, each 0.8 of the height of the last, in Ink.', where: 'On every divider, the cover, the incident slip and the foot of every page, where five bars count the section.', dos: ['Bars are 8 px wide, 8 px apart.', 'Each bar is 0.8 of the last.', 'Ink only, on a field or on Paper.'] },
    rules: ['Lead with the reading.', 'One field a section, Ink for the text.', 'Square and flat, with no shadow.'],
    contactName: 'Mei Lin Toh', contactRole: 'Head of developer relations', email: 'hello@fernhook.example', phone: '03 7010 4417', site: 'fernhook.example',
    version: 'Version 1.0, December 2026',
  },
  hooks: {
    mark, device, wheel, divider: pal(PG.divider),
    // Rebuilt in pages.js (PG): cover, contents, who, lines, voice. The rest are the first build (above) or library defaults, with Fieldwork's head and foot swapped in by wrapLib.
    pages: palAll({
      cover: PG.cover, contents: PG.contents, who: PG4.who, lines: PG.lines, voice: PG5.voice,
      grid: PG5.grid, tints: PG5.tints,
      pairs: PG5.pairs,
      palette: PG4.palette, mark: PG2.mark, versions: PG5.versions, space: PG2.space, misuse: PG4.misuse, wheel: wrapLib(wheelPage), summary: PG5.summary, report: PG6.report, terminal: PG6.terminal, contact: wrapLib(contact),
      words: PG3.words, system: PG4.system, scale: PG3.scale, 'type-use': PG3.typeUse, proportion: PG4.proportion,
      faces: PG2.faces, weights: PG4.weights, device: PG5.pattern, imagery: PG5.imagery, digital: PG5.digital, print: PG6.print, social: PG5.social,
    }),
  },
  css: () => '',
};
