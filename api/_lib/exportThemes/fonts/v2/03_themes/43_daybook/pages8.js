// Daybook, batch P6 (the last Pro pages): rules, files, contact. The appendix and the back cover.
// rules prints the sheet itself (RULES: colours with their jobs, steps, status tokens, type roles, the say sentences, the facts), nothing retyped.
// files is a tree of the delivered folder and the three faces with licence and link, read from faceInfo. contact is the back cover on Fog.
// Each page branches on theme.source: a customer's book prints its own colours, faces and contact, with neutral slots in place of Marlow Studio's sample.
// Four type sizes a page at most (48, 24, 16, 13). Mono only on a literal value (hex, a size, a time, a file name); every word beside it is Instrument Sans.
import { t, frame, page, C, rect, esc, num, lab, demo, hair, onGround, inkOn } from './tokens.js';
import { rule as ruleSpan } from '../../08_v2_book/lib/rules.js';
import { normalise } from '../../08_v2_book/lib/brand/palette.js';
import { cpMark } from './pages3.js';
import { faceFor, wrap } from '../../08_v2_book/lib/brand/fit.js';
import { MENU_FILES } from './menufiles.js';

const R = Math.round;
const TITLES = { rules: 'The rules sheet', files: 'Files and formats', contact: 'Questions before a print run' };
const title = (th, id) => TITLES[id];   // the neutral titles are the same words (PARTS_NEUTRAL)
const head = (P, th, id, w) => t(P, { id: 'text', f: 'd', x: P.g.margin, y: 56, w, size: 48, line: 52, c: P.inkC || C.iron, st: 'text-wrap:balance;', h: title(th, id) });
const hl1 = (P, x, y, w, c = P.inkC || C.iron) => rect(P, { x, y, w, h: 1, bg: c, cls: 'hl' });
const first = (s) => String(s).replace(/["']/g, '').split(',')[0].trim();
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
// average advance of Instrument Sans and Spline Sans Mono at 13 px, to place flowing text (the audit catches a miss)
const CW = 6.3;
const sect = (P, x, y, w, text) => lab(P, { id: 'label', x, y, w, c: C.iron6, h: text }) + hl1(P, x, y + 21, w);

// ================================================================== rules
// The sheet as a page, in three blocks: "The rules" (one list, in plain words: tag, mark, colour, type, money, print), "For designers and printers" (colour jobs,
// steps, status, type roles) and "Times, sizes and where to look". Wide: the rules fill the left column, the other two blocks the right. A4: the three stack.
// Everything comes from theme.rules. A customer's book prints its own colours, faces and neutral rules built from its colour names.
function sheetModel(P, th) {
  const r = th.rules, br = !!th.source;
  if (!br) {
    const roleOf = (n) => Object.entries(r.roles.light).filter(([, v]) => v === n).map(([k]) => k);
    return {
      main: r.colours.filter((c) => c.of == null).map((c) => ({ name: c.name, hex: c.hex, job: ruleSpan(th, `job.${c.name}`), per: c.perPage, hl: same(c.name, r.highlight.colour) })),
      steps: r.colours.filter((c) => c.of != null).map((c) => ({ name: c.name, hex: c.hex })),
      status: r.neutrals.map((n) => ({ name: n.name, hex: n.hex, role: roleOf(n.name)[0] })),
      type: r.type.map((x) => ({ role: x.role, face: first(th.fonts[x.face]), weight: x.weight, size: x.size, line: x.line })),
      say: Object.keys(r.say).map((k) => ({ k, html: ruleSpan(th, k) })),   // the order of RULES.say is the order printed: tag, mark, colour, type, money, print
      roles: Object.entries(r.roles.light).filter(([k]) => !['success', 'warning', 'danger'].includes(k)),
      // off the sheet: the colour and type keys (printed above), the price files (p30), contact details (p31 sets them in sans), and keys that repeat another fact's value or are a page's own count
      facts: r.facts.filter((f) => !/^(hex-|type-|price-)/.test(f.key) && !/^(phone|email|open|close|back|paper-mm|box-count)$/.test(f.key)).map((f) => [f.key, f.value]),
      money: ['$4.80', '$12'], per: r.highlight.perPage, mark: r.mark, hlName: r.highlight.colour,
    };
  }
  const p = normalise(th.colours), ink = p.ink.name, gr = p.ground.name, hlN = (p.highlight || p.accent || p.ink).name, ac = (p.accent || p.ink).name;
  const body = first(th.fonts.body), mono = first(th.fonts.mono), per = r.highlight.perPage;
  const only = new Set(['stamp-size', 'stamp-clear', 'clear-x', 'min-screen', 'min-print']);
  return {
    main: th.colours.map((c) => ({ name: c.name, hex: String(c.hex).toUpperCase(), job: ruleSpan(th, `job.${c.name}`), per: same(c.name, hlN) ? per : null, hl: same(c.name, hlN) })),
    steps: [],
    status: [['Success', 'success', 'success'], ['Warning', 'warning', 'warning'], ['Error', 'danger', 'error']].map(([name, key, role]) => [name, th.status ? th.status.light[key].base : th.roles.light[key], role]).map(([name, hex, role]) => ({ name, hex: hex.toUpperCase(), role })),
    type: r.type.map((x) => ({ role: x.role === 'Price' ? 'Figure' : x.role, face: first(th.fonts[x.face]), weight: x.face === 'display' ? th.type.displayWeight : x.weight, size: x.size, line: x.line })),
    say: [['highlight', `One ${hlN} moment on a page, never two.`], ['tagOrder', `The stamp reads ISSUED, then PART, always in that order.`], ['tagGround', `The stamp sits on ${gr}, never on ${ink}.`], ['mark', `The mark is ${ink} or ${gr}. Never ${hlN}.`],
      ['roles', 'Use only the colours in this book’s colour part.'], ['flareText', `${hlN} text is big, 24 px or more. Small text is never ${hlN}.`], ['status', 'Success, Warning and Error each carry a word and an icon, never colour alone.'],
      ['elevation', 'No shadows. A hairline for structure.'],
      ['mono', `Colour codes, sizes and file names use ${mono.replace(/ /g, ' ')} 400.`], ['body', `Body text is set in ${body.replace(/ /g, ' ')}.`]].map(([k, h]) => ({ k, html: esc(h) })),
    roles: [['surface', gr], ['text', ink], ['action', ac], ['focus', ink], ['highlight', hlN]],
    facts: r.facts.filter((f) => only.has(f.key)).map((f) => [f.key, f.value]),
    money: ['$5.50', '$12'], per, mark: r.mark, hlName: hlN,
  };
}

const chip = (P, x, y, s, hex, hlc) => { const b = rect(P, { x, y, w: s, h: s, bg: hex, bd: P.inkC || C.iron, bw: 1, st: 'box-sizing:border-box;' }); return hlc ? demo('swatch', b) : b; };
const plain = (h) => String(h).replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;/g, "'").replace(/&amp;/g, '&');

export const rules = page((P0, g, ctx, th) => {
  // a customer's book prints this sheet on its ink ground (chalk strip at the foot); the sample keeps Fog
  const br0 = !!th.source, INK = br0 ? inkOn(C.iron) : C.iron, P = br0 ? { ...onGround(P0, C.iron), inkC: INK } : P0, QT = br0 ? P.T.quiet : C.iron6;
  const a4 = g.a4, m = g.margin, M = sheetModel(P, th), fam = P.theme.fonts.mono;
  const monoSpan = (v) => `<span style="font-family:${fam};font-weight:400">${esc(v)}</span>`;
  const PT = 16;   // row pitch of the 13 px reference rows
  let s = head(P, th, 'rules', a4 ? g.inner : 700);
  // A block head: 16 px, a Iron hairline under it; content starts 34 px below. A sub head is the 13 px label with its hairline; content 28 px below.
  const topHead = (x, y, w, text) => t(P, { id: 'text', x, y, w, size: 16, line: 24, wt: 600, c: INK, h: text }) + hl1(P, x, y + 27, w);
  const sub = (x, y, w, text) => lab(P, { id: 'label', x, y, w, c: QT, h: text }) + hl1(P, x, y + 20, w);
  // colours, one job each (a row: chip, name, hex, job), one line a row
  const colours = (x, y, w) => {
    let b = sub(x, y, w, 'Colours, one job each'), yy = y + 28;
    // The name column is as wide as the longest name (13 px, semibold, about 7.6 px a letter), kept to a third of the block; the hex and the job follow it.
    const nmW = Math.min(Math.round(w / 3), Math.max(76, Math.ceil(Math.max(...M.main.map((c) => String(c.name).length)) * 7.6))), jobX = 24 + nmW + 8 + 70;
    for (const c of M.main) {
      b += chip(P, x, yy + 1, 14, c.hex, c.hl);
      b += t(P, { id: 'text-b', x: x + 24, y: yy, w: nmW, size: 13, line: 17, wt: 600, c: INK, h: c.name });
      b += t(P, { fixed: true, x: x + 24 + nmW + 8, y: yy, size: 13, line: 17, c: INK, html: monoSpan(c.hex) });
      const jobHtml = c.job + (c.per ? `${/\.\s*(<\/span>)?$/.test(String(c.job)) ? ' ' : '. '}${c.per === 1 ? 'One' : c.per} a page.` : '');   // FX2c: the count rides in its sentence, never a cell of its own
      b += t(P, { id: 'text-c', x: x + jobX, y: yy, w: w - jobX, size: 13, line: 17, c: INK, html: jobHtml }); yy += PT;
    }
    return [b, yy - y];
  };
  const steps = (x, y, w) => {
    let b = sub(x, y, w, 'Steps of a colour'), yy = y + 28;
    for (const c of M.steps) { b += chip(P, x, yy + 2, 12, c.hex) + t(P, { id: 'text-d', x: x + 22, y: yy, w: 110, size: 13, line: 17, c: INK, h: c.name }) + t(P, { fixed: true, x: x + w - 56, y: yy, size: 13, line: 17, c: INK, html: monoSpan(c.hex) }); yy += PT; }
    return [b, yy - y];
  };
  const status = (x, y, w) => {
    let b = sub(x, y, w, br0 ? 'Status colours' : 'Status, for the online order'), yy = y + 28;
    for (const c of M.status) { b += chip(P, x, yy + 2, 12, c.hex) + t(P, { id: 'text-e', x: x + 22, y: yy, w: 110, size: 13, line: 17, c: INK, h: c.name }) + t(P, { id: 'text-f', right: x + w - 68, y: yy, size: 13, line: 17, c: QT, h: c.role === 'danger' ? 'unavailable' : c.role }) + t(P, { fixed: true, x: x + w - 56, y: yy, size: 13, line: 17, c: INK, html: monoSpan(c.hex) }); yy += PT; }
    return [b, yy - y];
  };
  const types = (x, y, w) => {
    let b = sub(x, y, w, 'Type roles'), yy = y + 28;
    const bx = x + w - 66, bk = 0.66, fx = x + 72, sx = x + 226;
    for (const r of M.type) {
      b += t(P, { id: 'text-g', x, y: yy, w: 70, size: 13, line: 17, wt: 600, c: INK, h: r.role }) + t(P, { fixed: true, x: fx, y: yy, w: 150, size: 13, line: 17, c: INK, h: `${r.face} ${r.weight}` });
      b += t(P, { id: 'text-h', x: sx, y: yy, size: 13, line: 17, c: INK, html: monoSpan(`${r.size} / ${r.line}`) }) + rect(P, { x: bx, y: yy + 6, w: R(r.size * bk), h: 5, bg: INK });
      yy += PT;
    }
    return [b, yy - y];
  };
  // The rules, one list at 16 px. The price rule carries its two example figures at the right (Money is not a block of its own any more).
  const GROUP = { highlight: 'tag', tagOrder: 'tag', tagTime: 'tag', tagGround: 'tag', mark: 'mark', roles: 'colour', flareText: 'colour', status: 'colour', elevation: 'colour', mono: 'type', money: 'money', print: 'print' };
  const ruleList = (x, y, w, [near, far]) => {
    const face = faceFor(th, 'body', 400), figW = 128;
    let b = topHead(x, y, w, 'The rules'), yy = y + 34;
    M.say.forEach(({ k, html }, i) => {
      const money = k === 'money', tw = money ? w - figW - 24 : w, n = wrap(plain(html), face, 16, tw + 8).length, h = n * 24;
      b += t(P, { id: 'text-i', x, y: yy, w: tw, size: 16, line: 24, c: INK, html });
      if (money) {
        const fy = yy + R((h - 32) / 2), fig = (v, right) => t(P, { fixed: true, right, y: fy, size: 24, line: 32, wt: 600, c: INK, st: 'font-variant-numeric:tabular-nums;', html: `<span data-role="money" style="font-variant-numeric:tabular-nums">${esc(v)}</span>` });
        b += fig(M.money[1], x + w) + fig(M.money[0], x + w - 72);
      }
      const nx = M.say[i + 1], gap = nx && GROUP[nx.k] === GROUP[k] ? near : far;   // a rule sits closer to its own group's next rule than to the next group
      yy += Math.max(h, money ? 32 : 0) + (nx ? gap : 0);
    });
    return [b, yy - y];
  };
  // FX2c: the facts as plain rules, three small heads (Times, Sizes, Where to look): a words label on the left, the value on the right (mono when it is a literal, its unit with it).
  // Values come from th.rules.facts so they cannot drift; what another page already prints is a pointer to that page.
  const fv = (k) => (th.rules.facts.find((f) => f.key === k) || {}).value;
  const mo = monoSpan, br = !!th.source;
  const row = (label, k, fmt) => (fv(k) == null ? null : [label, fmt(fv(k))]);
  // more than seven colours leave less room on a wide page: the facts lose their head and run three across
  const dense = br && !a4 && M.main.length > 7;
  let FACT_GROUPS = (br ? [] : [['Times', [row('Open from', 'open', mo), row('Close at', 'close', mo)]]]).concat([
    ['Sizes', [row('Stamp size', 'stamp-size', (v) => mo(`${v} px`)), row('Stamp clear space', 'stamp-clear', (v) => mo(`${v} px`)), row('Space around the mark', 'clear-x', () => 'Half its height'),
      row('Smallest mark on screen', 'min-screen', (v) => mo(`${v} px`)), row('Smallest mark in print', 'min-print', (v) => mo(`${v} mm`)), br ? null : row('Receipt paper', 'receipt-mm', (v) => mo(`${v} mm`))]],
    ['Where to look', br ? [['Contact', `page ${ctx.total}`]] : [['Price board', 'page 18'], ['Bags and boxes', 'pages 15 and 16'], ['Contact', 'page 31']]],
  ]).map(([hd, rs]) => [hd, rs.filter(Boolean)]);
  if (dense) FACT_GROUPS = [['Sizes', FACT_GROUPS[0][1].slice(0, 3)], ['Smallest sizes', FACT_GROUPS[0][1].slice(3)], FACT_GROUPS[1]];
  const facts = (x, y, w) => {
    let b = dense ? hl1(P, x, y - 4, w) : topHead(x, y, w, br ? 'Sizes and where to look' : 'Times, sizes and where to look');
    const n = FACT_GROUPS.length, gap = 24, fr = dense ? [0.38, 0.38, 0.24] : n === 3 ? [0.24, 0.44, 0.32] : [0.6, 0.4], top = dense ? y : y + 34;
    let h = 0, cx = x;
    FACT_GROUPS.forEach(([hd, rs], gi) => {
      const cw = Math.floor((w - gap * (n - 1)) * fr[gi]);
      if (gi) cx += Math.floor((w - gap * (n - 1)) * fr[gi - 1]) + gap;
      b += lab(P, { id: 'label-b', x: cx, y: top, w: cw, c: QT, h: hd });
      rs.forEach(([k, v], i) => {
        const cy = top + 22 + i * PT;
        b += t(P, { id: 'text-j', x: cx, y: cy, size: 13, line: 17, c: INK, st: 'white-space:nowrap;', h: k });
        b += t(P, { id: 'text-k', right: cx + cw, y: cy, size: 13, line: 17, c: INK, st: 'white-space:nowrap;', html: v });
      });
      h = Math.max(h, 22 + rs.length * PT);
    });
    return [b, 34 + h];
  };
  const put = (blk, at) => { s += blk[0]; return at + blk[1]; };
  if (!a4) {
    // Wide: the rules on the left (480), the specs on the right: colours across the top, steps and status beside the type roles, then the facts across the foot.
    const LW = 490, RX = m + LW + 30, RW = g.right - RX, CW2 = 290, BX = RX + CW2 + 24, CWB = RW - CW2 - 24;
    put(ruleList(m, 120, LW, [4, 4]), 120);   // DU2: one pitch down the list
    s += topHead(RX, 120, RW, 'For designers and printers');
    const y = put(colours(RX, 154, RW), 154) + (dense ? 6 : 10);
    let ya = y;
    if (M.steps.length) ya = put(steps(RX, ya, CW2), ya) + 8;
    ya = put(status(RX, ya, CW2), ya);
    const yb = put(types(BX, y, CWB), y);
    put(facts(RX, Math.max(ya, yb) + 12, RW), 0);
  } else {
    // A4: the rules full width, then the specs, then the facts. Steps and status stack on the left, beside the type roles.
    const G = 12, hw = 300, rx = m + hw + 34, tw = g.inner - hw - 34;
    let y = 120;
    y = put(ruleList(m, y, g.inner, [2, 2]), y) + G;   // DU2: uniform 26 px pitch
    s += topHead(m, y, g.inner, 'For designers and printers'); y += 34;
    y = put(colours(m, y, g.inner), y) + 8 + 12;   // DU2: 12 px more above the Steps and Type roles blocks, and 12 above Status
    let ya = y;
    if (M.steps.length) ya = put(steps(m, ya, hw), ya) + 8 + 12;
    ya = put(status(m, ya, hw), ya);
    const yb = put(types(rx, y, tw), y);
    put(facts(m, Math.max(ya, yb) + G, g.inner), 0);
  }
  return br0 ? frame(P, s, { ink: INK, strip: true }) : frame(P, s);
});

// ================================================================== files
// An appendix page, laid out on its own. Wide: the delivered folder as five branches hung from one root line (one column a folder), the three faces in a row under it.
// A4: the same tree as one column of rows, the three faces stacked under it. The folder and file names are neutral (no Marlow Studio word); the font leaves are the book's own files.
// Sizes print for Marlow Studio's sample book only, and they are constants (no disk read at render time, so the app's API bundle prints the same page): the four font files were
// measured, the rest are the typical export size of each file. A customer's book prints no size at all (they would be wrong for it): format and use only.
// A customer's book has no link slot, so it prints source and licence; the sample prints the link.
const KB = (n) => `${Math.max(1, Math.round(n))} KB`;
const FOLDERS = [
  ['mark', [['mark.svg', 'SVG', 'Vector, any size', 2], ['mark-reversed.svg', 'SVG', 'Vector, on dark', 2], ['mark.png', 'PNG', 'Image, slides, web', 12]]],
  ['stamp', [['stamp.svg', 'SVG', 'Vector, stamped', 3], ['stamp-blank.svg', 'SVG', 'Vector, no stamp', 2], ['stamp.png', 'PNG', 'Image, for screens', 9]]],
  ['labels', [['labels-sheet.pdf', 'PDF', 'Print, A4 sheet', 184], ['labels-status.svg', 'SVG', 'Vector, per state', 7], ['labels-status.png', 'PNG', 'Image, for web', 31]]],
  ['price', MENU_FILES],   // the same list p18 prints (menufiles.js)
];
const FONT_BYTES = { 'Anybody-150-800.woff2': 13096, 'InstrumentSans-400.woff2': 16860, 'InstrumentSans-600.woff2': 17408, 'SplineSansMono-400.woff2': 12888 };
// A project's folders, as its download holds them. A name with * stands for the files of that kind.
function ownTree(th) {
  const { fonts } = th.deliver(), web = fonts.web.length > 3 ? ['*.woff2'] : fonts.web;
  return [
    ['logos', 'Every logo version', [['svg/*.svg', 'SVG', 'Vector, any size'], ['png/*.png', 'PNG', 'Image, slides, web'], ['pdf/*.pdf', 'PDF', 'Vector, for print']]],
    ['figma', 'For Figma', [...['primitives', 'light', 'dark'].map((n) => [`${n}.tokens.json`, 'JSON', 'Variables']), ['tokens-studio.json', 'JSON', 'Tokens Studio']]],
    ['adobe', 'For Adobe apps', [['*-palette.ase', 'ASE', 'Swatches'], ['*-palette.aco', 'ACO', 'Photoshop']]],
    ['code', 'For developers', [['tokens.json', 'JSON', 'All values']]],
    ['fonts', 'Web and desktop', [...web.map((n) => [n, 'WOFF2', 'Web font']), ...(fonts.desktop.length ? [['desktop/*.ttf', 'TTF', 'To install']] : [])]],
  ].map(([name, note, leaves]) => ({ name, note, leaves: leaves.map((l) => [...l, null]), total: null }));
}
function fileTree(th) {
  const br = !!th.source;
  if (br && th.deliver) return ownTree(th);
  const bytes = (f) => (br ? null : (FONT_BYTES[String(f).split('/').pop()] ?? 0) / 1024 || null);
  const fonts = (th.fonts.files || []).slice(0, 4).map((f) => {
    const ext = String(f.file).split('.').pop().toLowerCase();
    return [String(f.file).split('/').pop(), ext.toUpperCase(), /^woff2?$/.test(ext) ? 'Web font' : 'Desktop font', bytes(f.file)];
  });
  // a customer's book: no size on any leaf, so no folder total either
  return [...FOLDERS.filter(([n]) => !(br && n === 'price')), ['fonts', fonts]].map(([name, leaves]) => ({ name, leaves: br ? leaves.map((l) => [l[0], l[1], l[2], null]) : leaves, total: br ? null : leaves.reduce((n, l) => n + (l[3] || 0), 0) }));
}

export const files = page((P, g, ctx, th) => {
  const a4 = g.a4, m = g.margin, br = !!th.source, fam = P.theme.fonts.mono, tree = fileTree(th), info = th.faceInfo.slice(0, 3);
  const mono = (v) => `<span style="font-family:${fam};font-weight:400">${esc(v)}</span>`;
  const size = (v) => (v ? mono(KB(v)) : '');
  const plural = (n) => `${n} file${n === 1 ? '' : 's'}`;
  // the headline: one line on the wide page; on A4 it is wider than the 714 px measure, so it breaks after "Files" and no word stands alone
  let s = a4 ? t(P, { id: 'files-formats', f: 'd', x: m, y: 56, w: g.inner, size: 48, line: 52, c: C.iron, html: 'Files<br>and formats' }) : head(P, th, 'files', g.inner);
  const trunk = (x, y, h) => rect(P, { x, y, w: 1, h, bg: C.iron, cls: 'hl' });
  const tick = (x, y) => rect(P, { x, y, w: 12, h: 1, bg: C.iron, cls: 'hl' });
  // the three faces: the family name (Instrument Sans, so mono stays on file names and sizes), its job, then weights, licence and the link (a customer's book: source instead)
  const rowsOf = (f) => (br ? (f.note ? [['Weights', f.weights], ['Note', f.note]] : [['Weights', f.weights], ['Source', f.source], ['Licence', f.licence]]) : [['Weights', f.weights], ['Licence', f.licence], f.link ? ['Link', f.link] : ['Source', f.source]]);
  const face = (f, x, y, w, wide) => {
    const rows = rowsOf(f);
    let b = t(P, { id: 'family', x, y, w: wide ? w : 330, size: 24, line: 32, wt: 600, c: C.iron, h: f.family });
    const rx = wide ? x : x + 300, ry = wide ? y + 38 : y;
    b += t(P, { id: 'text', x: wide ? x : x, y: wide ? ry : y + 36, w: wide ? w : 330, size: 16, line: 24, wt: 600, c: C.iron, h: f.role });
    const rowY = wide ? ry + 32 : y, rw = wide ? w : g.right - rx;
    let yy = rowY;
    for (const [k2, v] of rows) {
      const lines = Math.max(1, Math.ceil(String(v).length * CW / (rw - 72)));
      b += lab(P, { id: 'label', x: rx, y: yy, w: 70, h: k2 }) + t(P, { id: 'text-b', x: rx + 72, y: yy, w: rw - 72, size: 13, line: 17, c: C.iron, h: v });
      yy += lines * 17 + 5;
    }
    return [b, yy - y];
  };
  if (!a4) {
    const cw = 216, step = 242, ty = 128;
    s += sect(P, m, ty, g.inner, 'The delivered folder');
    tree.forEach((fo, i) => {
      const x = m + i * step, last = fo.leaves.length - 1, y0 = ty + 72, pitch = 40;
      s += trunk(x + 5, ty + 22, y0 + last * pitch + 9 - (ty + 22));
      s += tick(x + 5, ty + 45) + t(P, { id: 'text-c', x: x + 22, y: ty + 34, w: cw - 22, size: 16, line: 24, wt: 600, c: C.iron, h: fo.name });
      fo.leaves.forEach(([name, fmt, use, kb], k) => {
        const y = y0 + k * pitch;
        s += tick(x + 5, y + 8);
        s += t(P, { id: 'text-d', x: x + 22, y, size: 13, line: 17, c: C.iron, html: mono(name) }) + t(P, { id: 'text-e', right: x + cw, y: y + 18, size: 13, line: 17, c: C.iron, html: size(kb) });
        s += t(P, { fixed: true, x: x + 22, y: y + 18, w: cw - 22 - (kb ? 52 : 0), size: 13, line: 17, c: C.iron6, h: `${fmt}. ${use}` });
      });
    });
    const ty2 = ty + 72 + 3 * 40 + 20 + 24;   // totals row, under the longest column (the fonts)
    tree.forEach((fo, i) => {
      const x = m + i * step;
      s += hair(P, x, ty2, cw);
      s += t(P, { id: 'text-f', x, y: ty2 + 8, size: 13, line: 17, wt: 600, c: C.iron6, h: fo.note || plural(fo.leaves.length) }) + t(P, { id: 'text-g', right: x + cw, y: ty2 + 8, size: 13, line: 17, c: C.iron, html: size(fo.total) });
    });
    const fy = ty2 + 56, fw = 368;
    s += sect(P, m, fy, g.inner, 'Typefaces and their licences');
    info.forEach((f, i) => { s += face(f, m + i * (fw + 40), fy + 38, fw, true)[0]; });
  } else {
    const ty = 176, pitch = 22, x = m;
    s += sect(P, m, ty, g.inner, 'The delivered folder');
    let y = ty + 34;
    tree.forEach((fo, i) => {
      const top = y;
      s += trunk(x + 5, top, 28 + (fo.leaves.length - 1) * pitch + 9);
      s += tick(x + 5, top + 11) + t(P, { id: 'text-h', x: x + 22, y: top, size: 16, line: 24, wt: 600, c: C.iron, h: fo.name });
      s += t(P, { id: 'text-i', x: x + 250, y: top + 3, size: 13, line: 17, wt: 600, c: C.iron6, h: fo.note || plural(fo.leaves.length) }) + t(P, { id: 'text-j', right: g.right, y: top + 3, size: 13, line: 17, c: C.iron, html: size(fo.total) });
      fo.leaves.forEach(([name, fmt, use, kb], k) => {
        const ly = top + 28 + k * pitch;
        s += tick(x + 5, ly + 8);
        s += t(P, { id: 'text-k', x: x + 30, y: ly, size: 13, line: 17, c: C.iron, html: mono(name) }) + t(P, { fixed: true, x: x + 250, y: ly, w: 300, size: 13, line: 17, c: C.iron6, h: `${fmt}. ${use}` }) + t(P, { id: 'text-l', right: g.right, y: ly, size: 13, line: 17, c: C.iron, html: size(kb) });
      });
      y += 28 + fo.leaves.length * pitch + 6;
    });
    const fy = y + 8;
    s += sect(P, m, fy, g.inner, 'Typefaces and their licences');
    let yy = fy + 34;
    info.forEach((f, i) => { if (i) s += hair(P, m, yy - 6, g.inner); const [b, h] = face(f, m, yy, g.inner, false); s += b; yy += Math.max(h, 64) + 12; });
  }
  return frame(P, s);
});
// ================================================================== contact
// The back cover, on Fog. The lockup (mark and name) at top left, the headline broken in two, one lead line, then the details as hairline cells.
// Wide: the headline on the left, the lead on the right, the cells in a grid under them (three across; two across when there are four).
// A4: one column, the cells as ruled rows (label left, value right), spaced to end clear of the tag.
// The slots come from theme.brand (contactName, contactRole, email, phone, site). Place and hours are Marlow Studio's own, so a customer's book shows its four slots and nothing else.
// No street address, ever. Three type sizes (48, 24, 13): the headline, the name, lead and values, the labels. Mono only on the two times.
export const contact = page((P, g, ctx, th) => {
  const a4 = g.a4, br = !!th.source, m = g.margin, b = th.brand, fam = P.theme.fonts.mono;
  const draw = (h, fg, id) => (br ? `<div data-nocheck>${th.hooks.mark(h, fg, fg, id).replace('<svg ', '<svg data-role="mark" ')}</div>` : cpMark(h, fg, true));
  let s = '';
  // the lockup, as on the mark page: the mark, a 24 px gap, the name in Anybody 24
  const lh = 48, lmw = br ? lh : lh * 3, gap = 24, name = String(b.name || ''), avail = (a4 ? g.inner : 640) - lmw - gap;
  const perLine = Math.max(1, Math.floor(avail / 19.5)), nl = Math.min(3, Math.ceil(name.length / perLine)), ly = 56;
  s += rect(P, { id: 'box', x: m, y: ly, w: lmw, h: lh, html: draw(lh, C.iron, 'mkc') });
  s += t(P, { id: 'all.name', f: 'd', x: m + lmw + gap, y: ly + Math.round((lh - nl * 32) / 2), w: avail, size: 24, line: 32, c: C.iron, h: name });
  // the headline: wide breaks after "before" (two lines); A4 is 714 wide, "Questions before" runs about 720, so it takes three balanced lines. No word stands alone.
  const hy = a4 ? 176 : 176;
  s += t(P, { id: 'text', f: 'd', x: m, y: hy, w: a4 ? g.inner : 760, size: 48, line: 52, c: C.iron, html: a4 ? 'Questions<br>before a<br>print run' : 'Questions before<br>a print run' });
  const lead = 'Name the page you are working from and the date you need it by.';
  s += a4 ? t(P, { id: 'lead', x: m, y: hy + 156 + 32, w: 440, size: 24, line: 32, c: C.iron, h: lead }) : t(P, { id: 'lead-b', x: m + 811, y: hy + 6, w: g.inner - 811, size: 24, line: 32, c: C.iron, h: lead });
  // the details: label and value; each slot is skipped if the brand has none
  const time = (v) => `<span style="font-family:${fam};font-weight:400">${esc(v)}</span>`;
  const cells = [[b.contactRole, esc(b.contactName || '')], ['Email', esc(b.email || '')], ['Phone', esc(b.phone || '')], ['Website', esc(b.site || '')]];
  if (!br) cells.push(['Shop', 'North Hobart'], ['Hours', `Open ${time('09:00')}, closed ${time('17:00')}`]);
  const list = cells.filter(([k, v]) => k && v);
  const val = (x, y, w, html) => t(P, { id: 'text-b', x, y, w, size: 24, line: 32, wt: 600, c: C.iron, st: 'font-variant-numeric:tabular-nums;', html });
  if (!a4) {
    const cols = list.length > 4 ? 3 : 2, cg = 32, cw = (g.inner - (cols - 1) * cg) / cols, top = 368, pitch = 120;
    list.forEach(([k, v], i) => {
      const x = m + (i % cols) * (cw + cg), y = top + Math.floor(i / cols) * pitch;
      s += hl1(P, x, y, cw) + lab(P, { id: 'label', x, y: y + 16, c: C.iron6, h: k }) + val(x, y + 44, cw, v);
    });
  } else {
    const top = 496, pitch = Math.min(112, Math.floor((984 - top) / list.length)), vx = m + 200;
    list.forEach(([k, v], i) => {
      const y = top + i * pitch;
      s += hl1(P, m, y, g.inner) + lab(P, { id: 'label-b', x: m, y: y + Math.round(pitch / 2) - 8, w: 180, c: C.iron6, h: k }) + val(vx, y + Math.round(pitch / 2) - 16, g.inner - 200, v);
    });
    s += hl1(P, m, top + list.length * pitch, g.inner);
  }
  return frame(P, s);
});
