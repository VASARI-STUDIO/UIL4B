// Dispatch: trade paperwork, a job card (SPEC 3.2, rebuilt per PLAN 2.2). Demo brand: Earthed, an electrician in Melbourne's inner north.
// Chrome: Conduit pages, Docket card stock, Asphalt job-line dividers, square corners, one Signal element per page, ruled numbered form boxes.
// Archivo Expanded (width 125, 800) is the display face and is always set in capitals; Archivo 400 and 500 carry the text; IBM Plex Mono carries times, codes and readings.
// Page layouts are in pages.js, tokens and small helpers in tokens.js.
import { rect, t, hr, esc } from '../../08_v2_book/lib/blocks.js';
import { C, D, pad2, hhmm, mark, stopSq } from './tokens.js';
import { pages, libPages } from './pages.js';
import { refPages } from './refs.js';
import * as RS1 from './restyle.js';
import * as RS2 from './restyle2.js';
import { resetImages, imgCss } from './images.js';
import { palette } from './palette.js';
import { quote, invoice, van } from './stage2.js';
const { divider: _d1, HAIR: _h1, SUNK: _s1, vt: _v1, ...R1 } = RS1;
const { ...R2 } = RS2;
const RESTYLE = { ...R1, ...R2, van, palette, quote, invoice, 'type-use': R1.typeUse };

const F = (family, weight, file) => ({ family, weight, file });

function device(P, R, kind) {
  const rs = P.theme.brand.rs, sig = rs.stops.findIndex(([, ev]) => ev === rs.signalStop);
  const STOPS = kind === 'device' ? [...rs.stops, rs.device.after] : rs.stops;   // the device page adds the stop after the job: Van stock
  const pad = 56, lx = R.x + pad, y0 = R.y + 56, pitch = (R.h - 112) / (STOPS.length - 1);
  let s = rect(P, { x: R.x, y: R.y, w: R.w, h: R.h, bg: C.asphalt });
  s += rect(P, { x: lx - 1, y: R.y + 24, w: 2, h: R.h - 48, bg: C.line });
  STOPS.forEach(([tm, ev, ad], i) => {
    const y = y0 + i * pitch, now = i === sig;
    s += i === rs.stops.length ? rect(P, { x: lx - 4, y: y - 4, w: 8, h: 8, bd: C.line }) : stopSq(P, lx, y, now ? C.signal : C.line, now ? 16 : 8);   // the stop after the job is an open square
    s += t(P, { f: 'm', x: lx + 32, base: y + 4, size: 16, c: D.ink, h: tm });
    s += t(P, { x: lx + 112, base: y + 4, size: 16, wt: 500, c: D.ink, h: ev });
    s += t(P, { x: lx + 112, base: y + 28, size: 12, c: D.quiet, h: ad });
  });
  if (kind === 'device') {
    const ax = R.x + (P.g.a4 ? 400 : 440), aw = R.x + R.w - 40 - ax;
    // the route: one callout per section in this edition, level with the stop it opens (copy: rs.device.stops, by section key)
    P.ctx.sections.forEach((sc) => {
      const [i, body] = rs.device.stops[sc.key] || [0, ''], y = y0 + i * pitch;
      s += hr(P, ax, y - 20, aw, D.hair);
      s += t(P, { f: 'm', x: ax, base: y + 4, size: 12, c: D.quiet, h: pad2(sc.n) });
      s += t(P, { f: 'd', x: ax + 32, base: y + 6, size: 16, line: 24, c: D.ink, h: sc.name });
      s += t(P, { f: 'm', right: ax + aw, base: y + 4, size: 12, c: D.quiet, h: sc.from === sc.to ? pad2(sc.from) : `${pad2(sc.from)} TO ${pad2(sc.to)}` });
      s += t(P, { x: ax + 32, y: y + 14, w: aw - 32, size: 16, line: 24, c: D.ink, h: body });
    });
  }
  return s;
}

// Wheel: a 24-hour dispatch clock. Hue angle is the clock position (360 degrees is 24 hours); radius is chroma. Neutrals sit on the hub.
function wheel(P, R, cs) {
  const g = P.g, r = g.a4 ? 232 : 200, cx = R.x + R.w / 2, cy = R.y + R.h / 2, font = P.theme.fonts.mono;
  const pt = (hue, rad) => { const a = ((hue - 90) * Math.PI) / 180; return [r + 140 + Math.cos(a) * rad, r + 140 + Math.sin(a) * rad]; };
  const S = 2 * (r + 140), o = r + 140;
  let svg = `<svg width="${S}" height="${S}" viewBox="0 0 ${S} ${S}"><circle cx="${o}" cy="${o}" r="${r}" fill="${C.asphalt}"/><circle cx="${o}" cy="${o}" r="${r}" fill="none" stroke="${C.line}" stroke-width="2"/><circle cx="${o}" cy="${o}" r="${r / 2}" fill="none" stroke="${D.hair}" stroke-width="1"/>`;
  for (let i = 0; i < 24; i++) { const hu = i * 15, long = i % 6 === 0, [x1, y1] = pt(hu, r - 2), [x2, y2] = pt(hu, r - (long ? 22 : 10)); svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${long ? D.ink : D.quiet}" stroke-width="${long ? 2 : 1}"/>`; }
  // numerals sit a little past their tick (clockwise), so a hue line that lands on an hour never runs through its number
  [0, 6, 12, 18].forEach((hr24) => { const [x, y] = pt(hr24 * 15 + 7, r - 40); svg += `<text x="${x}" y="${y + 4}" text-anchor="middle" font-family="${font}" font-size="12" fill="${D.quiet}">${pad2(hr24)}</text>`; });
  const chroma = cs.filter((c) => c.o.c >= 0.03), neutral = cs.filter((c) => c.o.c < 0.03);
  chroma.forEach((c) => {
    const rad = Math.min(1, c.o.c / 0.22) * r * 0.86, [x, y] = pt(c.o.h, rad), [x1, y1] = pt(c.o.h, r), [x2, y2] = pt(c.o.h, r + 28), [lx, ly] = pt(c.o.h, r + 40), right = Math.sin((c.o.h * Math.PI) / 180) >= 0;
    svg += `<line x1="${o}" y1="${o}" x2="${x1}" y2="${y1}" stroke="${D.quiet}" stroke-width="1"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${P.T.ink}" stroke-width="1"/>`;
    svg += `<rect x="${x - 10}" y="${y - 10}" width="20" height="20" fill="${c.hex}" stroke="${C.docket}" stroke-width="1.5"/>`;
    const tx = right ? lx : lx, anchor = right ? 'start' : 'end';
    svg += `<text x="${tx}" y="${ly + 4}" text-anchor="${anchor}" font-family="${font}" font-size="12" fill="${P.T.ink}">${esc(c.name)} ${Math.round(c.o.h)}°</text><text x="${tx}" y="${ly + 20}" text-anchor="${anchor}" font-family="${font}" font-size="12" fill="${P.T.quiet}">${hhmm(Math.round((c.o.h / 15) * 60))} on the dial</text>`;
  });
  svg += `<rect x="${o - 28}" y="${o - 28}" width="56" height="56" fill="${C.asphalt}" stroke="${D.hair}"/>`;
  neutral.slice(0, 4).forEach((c, i) => { svg += `<rect x="${o - 24 + (i % 2) * 26}" y="${o - 24 + Math.floor(i / 2) * 26}" width="22" height="22" fill="${c.hex}" stroke="${D.quiet}" stroke-width="1"/>`; });
  svg += `<text x="${o}" y="${o + 52}" text-anchor="middle" font-family="${font}" font-size="12" fill="${D.quiet}">neutral axis</text></svg>`;
  return rect(P, { x: cx - S / 2, y: cy - S / 2, w: S, h: S, html: svg });
}

// Titles the reader sees (STRUCTURES.md, 39_dispatch). The whole map: theme.titles and theme.pagelist.TITLES both read it.
const TITLES = {
  cover: 'Cover', contents: 'Job sheet', device: 'The job line',
  who: 'One electrician', lines: 'The promise', voice: 'Texts, one line each', words: 'Give the minute', quote: 'The quote', digital: 'The job page on a phone',
  van: 'Van 2, three sides', imagery: 'On the fixtures', 'type-use': 'The job card', grid: 'Card grid, 4 by 6',
  print: 'The test sheet you keep', invoice: 'The invoice', social: 'Posted after sign-off',
  mark: 'The E', versions: 'Lockups', space: 'Clear space and minimum sizes', misuse: 'Wrong', palette: 'Six colours, one signal', system: 'Colour roles',
  faces: 'Archivo and Plex Mono', weights: 'Signed off, three weights', scale: 'Van door to docket', summary: 'The job on one card', contact: 'Unsure? Ask before you print.',
};

// The page list (STRUCTURES.md, 39_dispatch): the stops on the job line. Front matter first, then one section per stop. To reorder the book, move a
// section object in SECTIONS and its ids in PRO and FREE (the founder call on Van stock last is open; moving it up changes nothing else).
const PRO = ['cover', 'contents', 'device',
  'open-brand', 'who', 'lines', 'voice', 'words', 'quote', 'digital',
  'open-use', 'van', 'imagery', 'type-use', 'grid',
  'open-signed', 'print', 'invoice', 'social',
  'open-stock', 'mark', 'versions', 'space', 'misuse', 'palette', 'system', 'faces', 'weights', 'scale', 'summary', 'contact'];
const FREE = ['cover', 'contents', 'device', 'who', 'quote', 'type-use', 'mark', 'versions', 'palette', 'system', 'faces', 'contact'];
const SECTIONS = [
  { n: 1, name: 'Booked', key: 'brand', ids: ['open-brand', 'who', 'lines', 'voice', 'words', 'quote', 'digital'] },
  { n: 2, name: 'On site', key: 'use', ids: ['open-use', 'van', 'imagery', 'type-use', 'grid'] },
  { n: 3, name: 'Signed off', key: 'signed', ids: ['open-signed', 'print', 'invoice', 'social'] },
  { n: 4, name: 'Van stock', key: 'stock', ids: ['open-stock', 'mark', 'versions', 'space', 'misuse', 'palette', 'system', 'faces', 'weights', 'scale', 'summary', 'contact'] },
];

export default {
  id: 'dispatch', name: 'Dispatch', dir: new URL('.', import.meta.url), titles: TITLES, pagelist: { PRO, FREE, SECTIONS, TITLES },
  ground: C.kerb, darkGround: C.asphalt, inkDark: C.asphalt, inkLight: C.docket, accent: null,
  panels: { light: C.docket, dark: C.asphalt },
  button: { fill: C.asphalt, label: C.docket },
  versionGrounds: { light: { bg: C.docket, fg: C.asphalt }, dark: { bg: C.asphalt, fg: C.kerb }, brand: { bg: C.signal, fg: C.asphalt } },
  misuse: { wrong: '#2E6B45', wrong2: C.line },
  fonts: {
    display: "'Archivo Expanded', sans-serif", body: "'Archivo', sans-serif", mono: "'IBM Plex Mono', monospace",
    files: [F('Archivo Expanded', 800, 'fonts/Archivo-125-800.woff2'), F('Archivo', 400, 'fonts/Archivo-400.woff'), F('Archivo', 500, 'fonts/Archivo-500.woff'), F('IBM Plex Mono', 400, 'fonts/IBMPlexMono-400.woff2')],
  },
  type: { displayWeight: 800, track: () => 0 },
  radius: { pill: 0, card: 0, panel: 0, chip: 0 },
  faceInfo: [
    { role: 'Display', family: 'Archivo, width 125', weights: '800', source: 'Omnibus-Type', licence: 'SIL Open Font Licence 1.1' },
    { role: 'Text', family: 'Archivo, width 100', weights: '400, 500', source: 'Omnibus-Type', licence: 'SIL Open Font Licence 1.1' },
    { role: 'Times and codes', family: 'IBM Plex Mono', weights: '400', source: 'IBM', licence: 'SIL Open Font Licence 1.1' },
  ],
  weightNames: [[400, 'Regular'], [500, 'Medium'], [800, 'Extra Bold']],
  chars: ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789', '.,;:!?\'"()$%&@/+=*#'],
  uiType: [
    { name: 'Display', size: 48, line: 48, weight: 800, f: 'd', ls: 0, sample: 'On site at 7:30.', use: 'Page titles and the one big line' },
    { name: 'Title', size: 24, line: 32, weight: 800, f: 'd', ls: 0, sample: 'Tested by five.', use: 'Card and screen headings' },
    { name: 'Lead', size: 24, line: 32, weight: 400, sample: 'Josh is on the way.', use: 'Introductions, two lines at most' },
    { name: 'Body', size: 16, line: 24, weight: 400, sample: 'Book by 4 pm and we are on site at 7:30 the next weekday.', use: 'Running text and buttons' },
    { name: 'Label', size: 12, line: 16, weight: 500, sample: 'On site at 112 Gladstone Avenue', use: 'Captions, heads and feet' },
    { name: 'Mono', size: 12, line: 16, weight: 400, f: 'm', sample: '07:30   ETD1203-047   #FF5A1F', use: 'Times, codes and readings' },
  ],
  colours: [
    { name: 'Signal', hex: C.signal, role: 'Accent', share: 7 },
    { name: 'Asphalt', hex: C.asphalt, role: 'Ink and dividers', share: 25 },
    { name: 'Bitumen', hex: C.bitumen, role: 'Second dark ground', share: 8 },
    { name: 'Conduit', hex: C.kerb, role: 'Page ground', share: 45 },
    { name: 'Docket', hex: C.docket, role: 'Job card stock', share: 12 },
    { name: 'Hazard', hex: C.line, role: 'Job line', share: 3 },
  ],
  roles: {
    light: { surface: C.kerb, raised: C.docket, sunken: '#D9D6CE', text: C.asphalt, textSoft: '#3F3E3A', quiet: '#5C5A54', border: '#BDBAB1', focus: C.asphalt, action: C.asphalt, actionLabel: C.docket, success: '#2E6B45', warning: '#8A5F00', danger: '#A8321A' },
    dark: { surface: C.asphalt, raised: C.bitumen, sunken: '#111111', text: C.kerb, textSoft: '#C9C6BE', quiet: '#A8A59D', border: '#4A4944', focus: C.line, action: C.signal, actionLabel: C.asphalt, success: '#6FBF8A', warning: C.line, danger: '#FF7A55' },
  },
  markGrid: { n: 6, rows: 5, note: 'The arms step down 5, 4 and 3 units, as the earth symbol does.' },
  brand: {
    name: 'Earthed', line: 'On site at 7:30. Tested by five.',
    description: "Earthed is an electrician in Melbourne's inner north. Book by 4 pm and we are on site at 7:30 the next weekday.",
    audience: 'Households, landlords and shopfronts in the inner north with a job that cannot wait a week.',
    contentsLead: 'Every page, in the order the job runs. Check the count before you sign off.',
    supports: [{ t: 'One electrician from quote to certificate.', use: 'Website hero, under the line' }, { t: 'Every job ends with a test sheet you keep.', use: 'Van rear doors' }],
    voice: [
      { t: 'Give the minute, not the morning.', ex: 'On site at 7:30 tomorrow.' },
      { t: 'One line per update.', ex: 'Josh is ten minutes away.' },
      { t: 'Name the circuit.', ex: 'Found it: the oven circuit.' },
      { t: 'Say what we did.', ex: 'Tested six circuits. All passed.' },
    ],
    words: [
      { write: 'On site at 7:30.', not: "We'll be there in the morning.", why: 'A time goes in a diary. The morning does not.' },
      { write: 'The oven circuit tripped the safety switch.', not: 'There was an electrical fault.', why: 'Name the circuit. It is their house.' },
      { write: 'On site at 7:30. Tested by five.', not: 'Fast, reliable, professional service!', why: 'Say the promise, not the adjective.' },
      { write: 'Josh, Van 2', not: 'Your technician', why: 'Name who is coming. People open the door to a name.' },
      { write: 'We could not get in. Call 03 7010 4418.', not: 'Job status: on hold', why: 'Say what happened and what to do next.' },
    ],
    markNote: 'An E whose three arms step down like the earth symbol. It is cut from a 6 by 5 grid.',
    harmony: 'Signal and Hazard yellow on a ring of neutrals: two hues, read as a clock.',
    faceSample: 'On site at 7:30. Tested by five.',
    typeUse: { heading: 'On site at 7:30', standfirst: 'Josh was on site at 112 Gladstone Avenue at 7:30. Six circuits passed by 9:55.', body: "Earthed is an electrician in Melbourne's inner north. Book by 4 pm and we are on site at 7:30 the next weekday. The electrician who quotes is the one who does the work and signs it off, and you see each time as it happens.", caption: 'Readings are set in Plex Mono, so 18 ms sits over 22 ms digit for digit.' },
    deviceNote: { what: 'The job line: a 2 px line with 8 px square stops and a time at each one.', where: 'On dividers, job pages, job cards and the foot of every page.', dos: ['Every stop carries a time.', 'One Signal stop: the sign-off.', 'Yellow line on Asphalt only.'] },
    rules: ['Every claim is a time or a reading.', 'Signal once a page, never as body text on Conduit.', 'Square corners, no shadow, no rotation.'],
    contactName: 'Tess Kovac', contactRole: 'Owner', email: 'tess@earthed.example', phone: '03 7010 4418', site: 'earthed.example',
    licence: 'REC 24518',
    version: 'Version 1.0, December 2026', spaceRule: 'Leave x clear on every side, x being the cap height of the name. On a van, that includes the door seam and the handle.', docNo: 'ETD-GUIDE-01', contactLine: 'Unsure? Ask before you print.',
    // Copy for the restyle pages (restyle.js, restyle2.js) and every string the pages used to hard-code (stops, cover, contents, lines, voice, dividers, shots). A rebrand edits this block.
    rs: {
      fromTo: [['JOB', '112 GLADSTONE AVENUE'], ['BOARD', 'METER BOX, FRONT WALL']], times: ['15:12', '07:30', '09:55', '10:10'], code: 'ETD1203-047',
      // the job line: time, stop, place. The Signal stop is the one named in signalStop (restyle.js who, the device hook and the divider all read it).
      stops: [['15:12', 'Booked', 'Tuesday, online'], ['07:30', 'On site', '112 Gladstone Avenue, Northcote'], ['09:55', 'Tested', 'Six circuits, all passed'], ['10:10', 'Signed off', 'Certificate issued on site'], ['10:14', 'Invoiced', 'Sent to your phone']],
      signalStop: 'Signed off',
      contents: { title: 'Job sheet', doc: 'DOCUMENT', party: 'CONTRACTOR', role: 'ELECTRICIAN, INNER NORTH', docNo: 'DOCUMENT NO', prefix: 'ETD', heads: ['JOB NO', 'ITEM', 'TASKS', 'PAGES', 'START'], total: 'TOTAL PAGES' },
      lines: { head: 'PRIMARY LINE', size: '4 X 6', rows: ['On site', 'at 7:30.', 'Tested', 'by five.'], use: 'COVER, VAN, THE FIRST SCREEN', by: 'BY', byTime: '17:00', supporting: 'SUPPORTING' },
      voice: { times: ['15:12', '07:20', '08:40', '09:55'], heads: ['TIME', 'STATUS', 'MESSAGE'], note: 'UPDATES', noteText: 'Four texts. The last one is the test result.', noteTextA4: 'Four texts. The last one is the test result. Every update gets one line, a time and a place.', rule: 'RULE', ruleText: 'One line per update.' },
      divider: { card: 'JOB CARD', sign: 'CERTIFICATE ISSUED', signLine: 'SIGNED' },
      // the four openers by section key (restyle.js divider): how filled the card is (1 to 6), the job-line stop it is stamped with, the boxes ticked
      openers: { brand: { stage: 1, stop: 0, ticks: 0 }, use: { stage: 1, stop: 1, ticks: 1 }, signed: { stage: 6, stop: 3 }, stock: { stage: 'check', stamp: 'ALL CHECKED' } },
      // the van-stock opener (restyle.js stageLabel 'check'): a ticked checklist, each row the thing drawn small
      stockCard: { head: 'VAN STOCK CHECKLIST', rows: [['THE E', '6 BY 5 GRID'], ['SIX COLOURS', 'SIGNAL, 7 IN 100'], ['TWO FACES', 'ARCHIVO AND PLEX'], ['THE JOB LINE', 'FOUR STOPS']], faces: ['AG', '09:55'], foot: '4 OF 4 CHECKED' },
      // the quote and the invoice (stage2.js): one A4 sheet each. The amounts are fictional, AUD, GST included: 1540 + 290 + 220 = 2050, GST 2050 / 11 = 186.36.
      paper: {
        aud: 'AUD, INCLUDES GST OF', gst: 'GST INCLUDED', total: 'TOTAL', heads: ['NO', 'ITEM', 'PRICE'], job: ['JOB', 'SITE'],
        run: { from: 'BOARD', to: 'OVEN', len: '14 M' },
        items: [
          { t: ['07:30', '09:10'], price: 1540, quote: 'New switchboard, six breakers.', done: 'Switchboard replaced, six breakers.', read: 'TRIP 22 MS' },
          { t: ['09:10', '09:30'], price: 290, quote: 'Fit two double power points in the kitchen.', done: 'Two double power points fitted in the kitchen.' },
          { t: ['09:30', '10:10'], price: 220, quote: 'Test all six circuits and issue the certificate.', done: 'Six circuits tested, certificate issued on site.', read: 'SIX OF SIX PASSED' },
        ],
        quote: {
          word: 'QUOTE', row: [['QUOTED', 'TUE 15:12'], ['VALID', '14 DAYS'], ['ELECTRICIAN', 'JOSH, VAN 2']],
          line: 'Valid for 14 days from 15:12 on Tuesday. Prices include GST. Nothing is added after you accept.',
          act: 'ACCEPT', actText: 'REPLY YES BY TEXT',
          strip: 'THE JOB LINE, STOP 1 OF 5',
          callouts: [['JOB', 'The job number and the address. Quote them when you call.'], ['CABLE RUN', 'One run, 14 m, from the board to the oven circuit.'], ['PRICES', 'Each item has a start time and a finish time, then one price.'], ['ACCEPT', 'Reply YES. We are on site at 7:30 the next weekday.']],
        },
        invoice: {
          word: 'TAX INVOICE', row: [['INVOICED', 'WED 10:14'], ['DUE', '14 DAYS'], ['ELECTRICIAN', 'JOSH, VAN 2']],
          line: 'Due within 14 days of 10:14 on Wednesday. Prices include GST. The certificate was issued on site.',
          act: 'PAID BY', actText: 'CARD OR BANK TRANSFER',
          strip: 'THE JOB LINE, CLOSED AT 10:14',
          callouts: [['JOB', 'The same header as the quote. Same job number, same address.'], ['ITEMS', 'The times are the real ones. The readings are from the test.'], ['TOTAL', 'GST is one eleventh of the total. It is shown, not added.'], ['INVOICED', 'The last stop on the line, sent to your phone at 10:14.']],
        },
      },
      // the van page (stage2.js): three elevations to one scale. {w} in a spec line is the lockup width in mm, measured from the name.
      van: {
        views: ['LEFT SIDE', 'RIGHT SIDE', 'REAR DOORS'], scale: 'ALL THREE TO ONE SCALE',
        spec: [['LOCKUP', '{w} mm wide, 235 mm tall, above the handle on the left.'], ['CLEAR SPACE', '105 mm on every side, clear of the seam.'], ['JOB LINE', 'A 110 mm band across the side doors, five stops.'], ['SIGNAL', 'One stop, the sign-off. Never the whole band.']],
      },
      shots: {
        p1: ['E-P1', 'PHOTOGRAPH TO COME', 'Switchboard', 'An electrician testing at an open board.'],
        p2: ['E-P2', 'PHOTOGRAPH TO COME', 'Van street', 'The van small in a long street.'],
        p3: ['E-P3', 'PHOTOGRAPH TO COME', 'Meter box', 'The meter box door open at 7:20.'],
        m1: ['E-M1', 'MOCKUP TO COME', 'Phone quote', 'The job page on a kitchen bench.'],
        m2: ['E-M2', 'MOCKUP TO COME', 'Job card clipboard', 'The customer copy in the van door.'],
        m3: ['E-M3', 'MOCKUP TO COME', 'Van livery', 'The rear doors, mark and line.'],
        f1: ['E-P4', 'PHOTOGRAPH TO COME', 'Meter box lid', 'The job line on the lid of the meter box.'],
        f2: ['E-P5', 'PHOTOGRAPH TO COME', 'Switchboard door', 'The job line down a closed switchboard door.'],
        f3: ['E-P6', 'PHOTOGRAPH TO COME', 'Power point', 'The job line beside a power point at skirting height.'],
      },
      card: { rows: [['JOB', '112 GLADSTONE AVENUE'], ['BOARD', 'METER BOX, FRONT WALL'], ['BOOKED', '15:12, TUESDAY, ONLINE'], ['ELECTRICIAN', 'JOSH, VAN 2'], ['CIRCUITS', 'SIX TO TEST']], checks: ['ISOLATE THE BOARD', 'TEST EACH CIRCUIT', 'SIGN OFF'] },
      who: { eyebrow: 'JOB CARD ETD1203-047', stamp: 'Signed off 10:10', caption: 'Josh, Northcote, 09:41' },
      wordsHeads: ['WRITE', 'NOT', 'BECAUSE'],
      mark: { dims: [['GRID', '6 X 5'], ['UNIT', '80 PX AT THIS SIZE'], ['ARMS', '5, 4 AND 3 UNITS']], sizes: 'TRUE SIZES, PX' },
      space: { clear: 'CLEAR SPACE, X ON EVERY SIDE', van: { seam: 'SEAM', handle: 'HANDLE', sill: 'SILL', panel: 'VAN 01, REAR DOORS' }, door: { panel: 'VAN 01, SIDE DOOR', note: 'LOCKUP ABOVE THE HANDLE, X CLEAR OF THE SEAM AND THE SILL' }, head: 'MINIMUM SIZES', mins: [['SYMBOL, SCREEN', '16 px', 'Smallest the symbol is used on a screen.'], ['SYMBOL, PRINT', '5 mm', 'Smallest the symbol is printed.'], ['LOCKUP, SCREEN', '24 px tall', 'Smallest the lockup is used on a screen.'], ['LOCKUP, PRINT', '8 mm tall', 'Smallest the lockup is printed.']] },
      wheel: { ruler: { head: 'THE DAY ON ONE LINE', key: 'BAR, NEUTRALS' }, heads: ['COLOUR', 'HUE', 'CHROMA', 'DIAL', 'HEX'], read: 'HUE IS THE HOUR. RADIUS IS CHROMA.' },
      weights: { sample: 'Signed off.', sets: ['CAPITALS', 'LOWER CASE', 'FIGURES', 'PUNCTUATION'] },
      typeUse: { rules: [['MEASURE', 'No more than 70 characters.'], ['FIGURES', 'Tabular, so readings line up.'], ['CASE', 'Display is always capitals.']] },
      device: { route: 'THE ROUTE', routeText: 'Every job runs one line, so this book does too. Read down the line and the sections follow: each stop opens the part you need next.', spec: 'HOW IT IS DRAWN', after: ['THEN', 'Van stock', 'Back in the van for the next job'], stops: { brand: [0, 'The promise, the texts and the quote.'], use: [1, 'The van, the fixtures and the job card.'], signed: [3, 'The test sheet, invoice and post.'], stock: [5, 'The E, colours and type.'] }, what: 'WHAT IT IS', where: 'WHERE IT GOES', dos: 'DO', notes: [['Line', '2 px, Hazard yellow'], ['Stop', '8 px square, never round'], ['Time', 'Plex Mono, to the minute'], ['Now', 'One Signal stop: the sign-off']] },
      summary: { keys: ['MARK', 'LINE', 'COLOURS', 'FACES', 'RULES', 'CONTACT'] },
      contact: { keys: ['ASK', 'EMAIL', 'PHONE', 'WEBSITE'], issue: 'ISSUE' },
      palette: { title: 'Six colours, one signal.', cap: 'Tags hang to their share: Signal 7, Docket 12, tint 7. Signal holds licence and phone, Docket promise and lockup, the tint the device. No body text on Conduit.', keys: ['ROLE', 'HEX', 'RGB', 'CMYK', 'OKLCH', 'SHARE'], tintName: 'Signal tint', tags: [{ head: 'LICENCE', head2: 'PHONE' }, { head: 'PROMISE', head2: 'LOCKUP' }, { head: 'DEVICE' }] },
      tints: { neutral: 'ONE RAMP FOR EVERY NEUTRAL' },
      proportion: { lead: 'Conduit carries nearly half of any page. Signal is seven in a hundred.', foot: 'ONE JOB CARD, 4 X 6. HEIGHT IS SHARE.' },
      grid: { label: '4 X 6', width: 'W', height: 'H', gutter: 'GUTTER', keys: ['PAGE', 'MARGIN', 'COLUMNS', 'GUTTER', 'BASELINE', 'LIVE AREA', 'CARD'], note: 'Every card in this book closes on a column edge and on the 8 px baseline. The shaded bands are the columns.' },
      versions: { tags: ['L1', 'L2', 'L3'], tagHead: 'PHASE', ground: 'GROUND', field: 'FIELD', mark: 'MARK', ratio: 'RATIO', uses: { LIGHT: 'Print, job cards and the van.', DARK: 'Screens and dividers.', BRAND: 'Signs and covers, one a page.' } },
      imagery: {
        cap: 'Flat morning light. Show the work, never a pose. Keep the top of the frame open for the line.', foot: 'DRAWING UNTIL THE PHOTO ARRIVES',
        // One placement per frame. stops are indices into rs.stops; signal puts the Signal stop on the sign-off. dim is the height from the floor in mm (power point).
        frames: [
          { key: 'f1', kind: 'meter', name: 'Meter box lid', place: 'The job line on the lid, below the meter window. Door shut, 7:20 light.', stops: [1, 2, 3], specs: [['HEIGHT', '1500 mm to centre'], ['LABEL', 'Asphalt, 144 x 56 mm'], ['CAMERA', 'Square on, at label height']] },
          { key: 'f2', kind: 'board', name: 'Switchboard door', place: 'The line down the door, clear of the handle. Signal on the sign-off stop.', stops: [1, 2, 3], signal: true, specs: [['HEIGHT', '1500 mm to the top'], ['LABEL', 'Asphalt, 104 x 184 mm'], ['CAMERA', 'Straight on, door closed']] },
          { key: 'f3', kind: 'point', name: 'Power point', place: 'The job line beside the plate, at skirting height. Low, along the wall.', stops: [1, 2, 3], dim: '300', specs: [['HEIGHT', '300 mm from the floor'], ['LABEL', 'Asphalt, 140 x 56 mm'], ['CAMERA', 'Low, along the wall']] },
        ],
      },
      digital: { eyebrow: 'JOB ETD1203-047', headline: 'On site at 7:30', lead: 'The job page, 390 wide. One Signal button, one job line, a time at every stop.', rows: [['BAR', '56 px, Asphalt', 'FILL ' + C.asphalt], ['HEADLINE', 'Display 48, capitals', 'ARCHIVO EXPANDED 800'], ['BUTTON', '40 px, Signal, square', 'FILL ' + C.signal], ['JOB LINE', 'Job line, 8 px stops', 'LINE ' + C.line], ['TIMES', 'Plex Mono, to the minute', 'IBM PLEX MONO 400']] },
      print: { eyebrow: 'JOB CARD, CUSTOMER COPY, A5', copy: 'The office copy is the same card on carbon.', rows: [['SIZE', 'A5, 148 x 210 mm'], ['STOCK', 'Carbonless, two part'], ['PRINT', 'One colour: Asphalt'], ['SIGNAL', 'The job number only'], ['READINGS', 'Plex Mono, one per circuit'], ['FOLD', 'Once. It lives in the meter box']] },
      social: { van: { stops: [1, 2, 3] }, cap: 'POST, 1:1 OR 4:5', rules: [['FORMAT', 'Square or 4:5. The post is a job: a time, a street, a reading.'], ['SIGNAL', 'One Signal field a post, drawn flat, never a gradient.'], ['READINGS', 'Readings are real. Nothing is posted that was not tested.'], ['CAPITALS', 'Display lines are capitals. Times and codes are Plex Mono.']] },
    },
    // Copy for the five form pages in refs.js (misuse, system, pairs, proportion, imagery). Colours are never named here: the pages read theme.colours and theme.roles.
    refs: {
      misuse: {
        reportHead: 'NOTICE', report: 'Defect notice', noHead: 'NOTICE NO', no: 'ETD-DEF-01', rulingHead: 'RESULT', ruling: '{n} of {n} failed',
        itemHead: 'ITEM', codeHead: 'CODE', reasonHead: 'REASON', stamp: 'Failed',
        faults: [
          { key: 'stretch', code: 'D-01', name: 'Stretched', cap: 'Never stretch it. Each arm is one unit tall and stays one unit.' },
          { key: 'rotate', code: 'D-02', name: 'Tilted', cap: 'Never tilt it. A switchboard is level.' },
          { key: 'ground', code: 'D-03', name: 'Hidden', cap: 'Never set it where you cannot read it from the footpath.' },
        ],
      },
      system: {
        ramp: 'ONE RAMP FOR EVERY NEUTRAL', classes: ['A  4.5:1 AND UP, ANY SIZE', 'B  3:1 AND UP, 24 PX AND UP', 'C  UNDER 3:1, NOT FOR TEXT'],
        heads: { no: 'NO', role: 'ROLE', token: 'TOKEN', light: 'LIGHT', dark: 'DARK', ratio: 'RATIO' }, on: 'on', derived: 'Derived',
        roles: [
          { key: 'surface', label: 'Surface', token: '--surface' }, { key: 'raised', label: 'Raised', token: '--raised' }, { key: 'sunken', label: 'Sunken', token: '--sunken' },
          { key: 'text', label: 'Text', token: '--text', on: 'surface' }, { key: 'textSoft', label: 'Text soft', token: '--text-soft', on: 'surface' }, { key: 'quiet', label: 'Quiet', token: '--quiet', on: 'surface' },
          { key: 'border', label: 'Border', token: '--border' }, { key: 'focus', label: 'Focus', token: '--focus' },
          { key: 'action', label: 'Action', token: '--action', signal: true }, { key: 'actionLabel', label: 'Action label', token: '--action-label', on: 'action' },
          { key: 'success', label: 'Success', token: '--success', on: 'surface' }, { key: 'warning', label: 'Warning', token: '--warning', on: 'surface' }, { key: 'danger', label: 'Danger', token: '--danger', on: 'surface' },
        ],
      },
      pairs: {
        axis: 'Text colour down, ground across', rowHead: 'TEXT', same: 'Same colour', gauge: 'THE BAR IS THE RATIO OUT OF 21',
        classes: [{ code: 'A', t: 'Any size', from: '4.5:1 and up' }, { code: 'B', t: '24 px and up', from: '3:1 and up' }, { code: 'C', t: 'Not for text', from: 'Under 3:1' }],
      },
    },
  },
  hooks: {
    mark, device, wheel, divider: RS1.divider,
    pages: { ...libPages(), ...pages, ...refPages, ...RESTYLE, cover: (th, sz, cx) => { resetImages(); return pages.cover(th, sz, cx); } },
  },
  // Display type is capitals. On A4 the lockup tiles are 226 px wide, so the wordmark inside them is scaled down.
  css: (size) => `[style*="Archivo Expanded"]{text-transform:uppercase}\n${imgCss()}`,
};
