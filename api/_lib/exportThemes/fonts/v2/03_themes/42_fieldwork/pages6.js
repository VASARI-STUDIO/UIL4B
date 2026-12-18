// Fieldwork restructure, stage 1 (5 Dec 2026): the pages that came out of a split or are new in the incident-report order.
//   report    (6.1) split from print: the A4 incident report at 1:2, four callouts with bracket lines into the sheet.
//   print     (6.2) re-cut: six document covers, one field each.
//   terminal  (6.4) NEW: a placeholder until stage 2 draws the CLI banner, the log lines and the code blocks.
import { rect, t, hr, kit, C, tn, clause, fwFrame, meter, fieldList, esc } from './tokens.js';
import { lg, fieldName } from './pages4.js';

const clauseBody = (P, o) => clause(P, o) + t(P, { id: 'body', x: o.x, y: o.y + 40, w: o.w, size: o.size ?? P.g.body.size, line: 24, c: (o.T || P.T).ink, h: o.body });

// A leader: a dot on the sheet, a rule out to a rail, up or down the rail, then a rule to the callout.
function leader(P, { x0, y0, xe, x1, y1 }) {
  const c = P.T.ink;
  let s = rect(P, { x: x0 - 2, y: y0 - 2, w: 5, h: 5, bg: c });
  if (Math.abs(y1 - y0) < 1) return s + hr(P, x0, y0, x1 - x0, c);
  return s + hr(P, x0, y0, xe - x0 + 1, c) + rect(P, { x: xe, y: Math.min(y0, y1), w: 1, h: Math.abs(y1 - y0) + 1, bg: c }) + hr(P, xe, y1, x1 - xe, c);
}

// ---------------------------------------------------------------- report: the A4 sheet at 1:2 on Paper, a Clay header, six clauses, the meter, the on-call number
export function report(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, T = P.T, B = theme.brand, A = B.artefact, K = B.copy.report, Tc = tn(C.clay);
  const sx = g.col(0), sy = a4 ? 96 : 88, sh = a4 ? 608 : 544, sw = Math.round(sh / 1.414), pad = 24, iw = sw - 2 * pad;
  const L = a4 ? { band: 72, titleY: 96, lineY: 136, rowY: 184, pitch: 36, meterBottom: 520, meterH: 80, footY: 576, promiseY: 536 } : { band: 72, titleY: 92, lineY: 132, rowY: 176, pitch: 32, meterBottom: 448, meterH: 56, footY: 508, promiseY: 464 };
  // the sheet
  let s = rect(P, { x: sx, y: sy, w: sw, h: sh, bg: C.paper, bd: 'ink' });
  s += rect(P, { x: sx + 1, y: sy + 1, w: sw - 2, h: L.band, bg: C.clay });
  s += lg(P, 'symbol', { x: sx + pad, y: sy + (L.band - 32) / 2, h: 32, fg: C.ink, id: 'rp' });
  s += t(P, { id: 'code', f: 'm', right: sx + sw - pad, base: sy + L.band / 2 + 4, size: 12, c: Tc.ink, h: K.code });
  s += t(P, { id: 'title', f: 'd', x: sx + pad, y: sy + L.titleY, w: iw, size: 24, line: 32, wt: theme.type.displayWeight, ls: -0.02, h: B.copy.construct.title });
  s += t(P, { id: 'report-line', x: sx + pad, y: sy + L.lineY, w: iw, size: 12, line: 16, c: 'quiet', h: B.copy.reportLine });
  K.clauses.forEach(([title, reading], i) => {
    const y = sy + L.rowY + i * L.pitch;
    s += hr(P, sx + pad, y, iw, 'hair') + t(P, { id: 'string', f: 'm', x: sx + pad, y: y + 8, size: 12, c: 'quiet', h: String(i + 1) });
    s += t(P, { id: 'title-b', x: sx + pad + 24, y: y + 8, size: 12, wt: 500, h: title }) + t(P, { id: 'reading', f: 'm', right: sx + pad + iw, y: y + 8, size: 12, h: reading });
  });
  s += meter(P, { x: sx + pad, bottom: sy + L.meterBottom, h0: L.meterH, width: iw, fill: C.ink });
  // R5g: the promise to publish sits above the foot rule, where the empty run of sheet was; the foot then holds the number and the line (the sign-off: reading, promise, line).
  if (B.copy.signoff.promise) s += t(P, { id: 'promise', x: sx + pad, y: sy + L.promiseY, w: iw, size: 12, line: 16, h: B.copy.signoff.promise });
  s += hr(P, sx + pad, sy + L.footY - 16, iw, 'ink');
  s += t(P, { fixed: true, f: 'm', x: sx + pad, y: sy + L.footY, size: 12, h: B.phone }) + t(P, { fixed: true, right: sx + pad + iw, y: sy + L.footY, size: 12, wt: 500, h: B.copy.signoff.close });
  s += t(P, { id: 'note', f: 'm', x: sx, y: sy + sh + 8, size: 12, c: 'quiet', h: K.note });
  // four callouts, each with a bracket line to its part of the sheet
  const cx = a4 ? sx + sw + 56 : g.col(5), cw = a4 ? g.right - cx : g.span(7), xe = Math.round((sx + sw + cx - 8) / 2), dx = sx + sw - 12;
  const dots = [sy + L.band / 2, sy + L.titleY + 16, sy + L.rowY + 2 * L.pitch + L.pitch / 2, sy + L.footY + 8];
  const Y = a4 ? [96, 232, 400, 600] : [104, 216, 328, 440];
  K.callouts.forEach(([title, body], i) => {
    s += leader(P, { x0: dx, y0: dots[i], xe, x1: cx - 8, y1: Y[i] });
    s += clause(P, { x: cx, y: Y[i], w: cw, no: `${ctx.secNo}.${i + 1}`, title, nw: 56 }) + t(P, { id: 'body', x: cx, y: Y[i] + 40, w: cw, size: g.body.size, line: 24, h: body });
  });
  // A4 only: the bottom of the page reads the six clauses as a table, what each one holds and the reading it carries
  if (a4) {
    const ty = 768, ix = g.col(0);
    s += clause(P, { x: ix, y: ty, w: g.inner, no: `${ctx.secNo}.5`, title: K.tableTitle, nw: 56 });
    K.clauses.forEach(([title, reading], i) => {
      const y = ty + 40 + i * 38, base = y + 19 + 5;
      s += t(P, { id: 'string-b', f: 'm', x: ix, base, size: 12, c: 'quiet', h: String(i + 1) }) + t(P, { id: 'title-c', x: ix + 56, base, size: 12, wt: 500, h: title }) + t(P, { id: 'holds', x: g.col(2) + 18, base, size: g.body.size, h: K.holds[i] }) + t(P, { id: 'reading-b', f: 'm', right: g.right, base, size: 12, h: reading });
      s += hr(P, ix, y + 37, g.inner, 'hair');
    });
  }
  return fwFrame(P, s, { sz: g.body.size });
}

// ---------------------------------------------------------------- print: six covers at 1:4.5 (1:4 on A4), one field each, then the list of what each is for
// BL1b2: the field and its hex on one line; a branded book's longer field name drops to the hex alone when the line would run into the next column (8.4 px a character).
const fieldLabel = (name, hex, room) => (`${name}  ${hex}`.length * 8.4 <= room || room <= 0 ? `${name}  ${hex}` : hex);
export function print(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, B = theme.brand, A = B.artefact;
  const k = a4 ? 1 / 4 : 1 / 4.5, cw = Math.round(794 * k), ch = Math.round(1123 * k), pad = 16, slots = [1, 4, 5, 3, 2, 0];
  const per = a4 ? 3 : 6, y0 = 96, rowH = ch + 32;
  let s = '';
  A.covers.forEach(([name, code, note, rdLabel, rdValue], i) => {
    const hex = fieldList()[slots[i]], Tf = tn(hex), x = g.col(0) + (i % per) * g.step * 2, y = y0 + Math.floor(i / per) * rowH, band = Math.round(ch * (a4 ? 0.3 : 0.26));
    s += rect(P, { x, y, w: cw, h: ch, bg: C.paper, bd: 'ink' }) + rect(P, { x: x + 1, y: y + 1, w: cw - 2, h: band, bg: hex });
    s += lg(P, 'symbol', { x: x + pad, y: y + pad, h: 16, fg: C.ink, id: `pc${i}` });
    s += t(P, { id: 'code', f: 'm', right: x + cw - pad, y: y + pad, size: 12, c: Tf.ink, h: code });
    s += t(P, { id: 'name', f: 'd', x: x + pad, y: y + band + 12, w: cw - 2 * pad, size: g.body.size, line: 24, wt: 700, ls: 0, c: 'ink', h: name });
    s += t(P, { id: 'rd-label', f: 'm', x: x + pad, y: y + band + 48, size: 12, c: 'quiet', h: rdLabel }) + t(P, { id: 'rd-value', f: 'm', x: x + pad, y: y + band + 64, size: g.lead.size, line: 32, c: 'ink', h: rdValue });
    s += meter(P, { x: x + pad, bottom: y + ch - pad, h0: Math.round(ch * 0.18), width: cw - 2 * pad, fill: C.ink });
    s += t(P, { fixed: true, f: 'm', x, y: y + ch + 8, size: 12, c: 'quiet', h: `${i + 1}` });
  });
  // the list: document, code, field and hex, what it is for
  const ty = y0 + (a4 ? 2 : 1) * rowH + (a4 ? 16 : 24), tw = g.inner, rh = a4 ? 36 : 32;
  const cols = [0, a4 ? 2 : 2, a4 ? 3 : 4, a4 ? 3 : theme.source ? 7 : 6];   // BL1b2: a branded book has longer field names, so "Used for" starts a column later
  s += hr(P, g.col(0), ty, tw, 'ink');
  [['Document', cols[0]], ['Code', cols[1]], ['Field', cols[2]]].forEach(([h, c]) => { s += t(P, { id: 'text', f: 'm', x: g.col(c), y: ty + 8, size: 12, c: 'quiet', h }); });
  if (!a4) s += t(P, { id: 'used-for', f: 'm', x: g.col(cols[3]), y: ty + 8, size: 12, c: 'quiet', h: 'Used for' });
  A.covers.forEach(([name, code, note], i) => {
    const y = ty + 32 + i * rh, hex = fieldList()[slots[i]];
    s += hr(P, g.col(0), y, tw, 'hair');
    s += t(P, { fixed: true, x: g.col(0), y: y + 8, size: 12, wt: 500, h: `${i + 1}  ${name}` }) + t(P, { id: 'code-b', f: 'm', x: g.col(cols[1]), y: y + 8, size: 12, h: code });
    s += rect(P, { x: g.col(cols[2]), y: y + 8, w: 16, h: 16, bg: hex, bd: 'hair' }) + t(P, { fixed: true, f: 'm', x: g.col(cols[2]) + 28, y: y + 8, size: 12, h: fieldLabel(fieldName(theme, slots[i]), hex.toUpperCase(), theme.source ? (a4 ? g.right : g.col(cols[3])) - g.col(cols[2]) - 28 - 12 : 0) });
    if (!a4) s += t(P, { id: 'note', x: g.col(cols[3]), y: y + 8, size: 12, c: 'quiet', h: note });
  });
  s += t(P, { id: 'copy-coversnote-replace', f: 'm', x: g.col(0), y: ty + 32 + 6 * rh + 16, w: g.inner, size: 12, line: 16, c: 'quiet', h: B.copy.coversNote.replace('1:4.5', a4 ? '1:4' : '1:4.5') });
  return fwFrame(P, s, { sz: g.body.size });
}

// ---------------------------------------------------------------- terminal (6.4): the brand in a developer's terminal.
// An Ink panel (square, no window chrome): the command as a one-line title over a 1 px Paper rule, the banner (the mark in block cells, then the version),
// four log lines in fixed columns, a prompt. Under it the same columns on a Stone ground, as a docs code block. The log status uses the danger and success tokens (4.2), the only colours.
// Martian Mono has no block glyphs, so the banner cells are drawn as rects on the text grid: 12 px mono is 8.4 px a character, two characters to a mark column.
// R5i: Martian Mono ships Regular only, so no faked bold. Its hyphen fills the cell, so "--region" sits as one (unbranded only; a brand's own mono is proportional).
const MONO = "font-synthesis:none;font-variant-ligatures:none;font-feature-settings:'calt' 0,'liga' 0;";
const CW = 8.4, COLS = { time: 0, request: 6, event: 27, tryAt: 45, status: 52, end: 67 };
function logRows(P, o) {
  // o: x, y (first row), pitch, rows [[time, request, event, try, status, duration]], head (draw the column labels at y - pitch), T (ink tones of the ground), status (status -> colour or null)
  const { x, y, pitch, rows, T } = o, at = (c) => x + c * CW, row = (r, yy, c0, col) => {
    let s = t(P, { id: 'text', f: 'm', st: MONO, x: at(COLS.time), y: yy, size: 12, c: c0, h: r[0] }) + t(P, { id: 'text-b', f: 'm', st: MONO, x: at(COLS.request), y: yy, size: 12, c: c0, h: r[1] });
    s += t(P, { id: 'text-c', f: 'm', st: MONO, x: at(COLS.event), y: yy, size: 12, c: c0, h: r[2] }) + t(P, { id: 'text-d', f: 'm', st: MONO, x: at(COLS.tryAt), y: yy, size: 12, c: c0, h: r[3] });
    s += t(P, { id: 'text-e', f: 'm', st: MONO, x: at(COLS.status), y: yy, size: 12, c: col || c0, h: r[4] }) + t(P, { id: 'text-f', f: 'm', st: MONO, right: at(COLS.end), y: yy, size: 12, c: c0, h: r[5] });
    return s;
  };
  let s = o.head ? row(o.head, y - pitch, T.quiet) : '';
  rows.forEach((r, i) => { s += row(r, y + i * pitch, T.ink, o.status?.[r[4]]); });
  return s;
}
export function terminal(theme, size, ctx) {
  const P = kit(theme, size, ctx, theme.ground), g = P.g, a4 = g.a4, K = theme.brand.copy.terminal, Tp = tn(C.ink), Ts = tn(C.stone);
  const px = g.col(0), py = 96, pw = a4 ? g.inner : g.span(7), ph = a4 ? 464 : 424, pad = 24, pitch = a4 ? 28 : 24, x0 = px + pad;
  let s = rect(P, { x: px, y: py, w: pw, h: ph, bg: C.ink });
  s += t(P, { id: 'theme-source-esc', f: 'm', st: MONO, x: x0, y: py + 16, size: 12, c: Tp.ink, html: theme.source ? esc(K.cmd) : esc(K.cmd).replace(/--(\w)/g,'<span style="letter-spacing:0">--</span>$1') });   // BF1: the two hyphens touch (letter-spacing 0 on that run), so the flag reads as one
  s += hr(P, x0, py + 48, pw - 2 * pad, Tp.ink);
  // the banner: five bars of 9, 7, 5, 3 and 1 rows, a column of two characters (17 px) wide and a row 16 px tall, then the version and two facts
  const by = py + (a4 ? 80 : 72), cell = 17, rowH = 16;
  // the mark is always Ink: on the Ink panel it sits on a Paper plate, the way a terminal prints it in reverse video
  const tp = 12;
  s += rect(P, { x: x0, y: by - tp, w: 9 * cell + 2 * tp, h: 9 * rowH + 2 * tp, bg: C.paper });
  if (theme.source) s += lg(P, 'symbol', { x: x0 + tp + 4, y: by, h: 9 * rowH, fg: C.ink, id: 'tbm' });   // BL1b2: the customer's own mark on the plate, not Fernhook's five bars
  else [9, 7, 5, 3, 1].forEach((n, i) => { s += rect(P, { x: x0 + tp + i * 2 * cell, y: by + (9 - n) * rowH, w: cell, h: n * rowH, bg: C.ink }); });
  const bx = x0 + 9 * cell + 2 * tp + 24;
  s += t(P, { id: 'name', f: 'm', st: MONO, x: bx, y: by, size: 12, c: Tp.ink, h: K.name }) + t(P, { id: 'tag', f: 'm', st: MONO, x: bx, y: by + 24, size: 12, c: Tp.quiet, h: K.tag });
  K.meta.forEach(([k, v], i) => { s += t(P, { id: 'text', f: 'm', st: MONO, x: bx, y: by + 96 + i * 24, size: 12, c: Tp.quiet, h: k }) + t(P, { id: 'text-b', f: 'm', st: MONO, x: bx + 10 * CW, y: by + 96 + i * 24, size: 12, c: Tp.ink, h: v }); });
  // the log: labels, then four lines; the danger token for the failure, the success token for the success
  const ly = by + 9 * rowH + (a4 ? 56 : 40) + pitch;
  s += logRows(P, { x: x0, y: ly, pitch, rows: K.log, head: K.head, T: Tp, status: { 503: theme.roles.dark.danger, 200: theme.roles.dark.success } });
  const prompt = ly + 4 * pitch + 8;
  s += t(P, { fixed: true, f: 'm', st: MONO, x: x0, y: prompt, size: 12, c: Tp.quiet, h: '$' }) + rect(P, { x: x0 + 2 * CW, y: prompt, w: CW, h: 16, bg: C.paper });
  // the same columns in the docs, on Stone
  const sy = py + ph + 24, sh = a4 ? 120 : 104, sp = a4 ? 28 : 24, sTop = sy + (a4 ? 28 : 20);
  s += rect(P, { x: px, y: sy, w: pw, h: sh, bg: C.stone });
  s += t(P, { id: 'doc', f: 'm', st: MONO, x: x0, y: sTop, size: 12, c: Ts.quiet, h: K.doc });
  s += logRows(P, { x: x0, y: sTop + sp, pitch: sp, rows: K.docRows.map((i) => K.log[i]), T: Ts });
  const cx = a4 ? g.col(0) : g.col(8), cy = a4 ? sy + sh + 40 : 96, cw = a4 ? g.span(3) : g.span(4);
  K.clauses.forEach(([title, body], i) => {
    const x = a4 ? (i % 2 ? g.col(3) : cx) : cx, y = a4 ? cy + Math.floor(i / 2) * 120 : [96, 240, 392, 544][i];
    s += clauseBody(P, { x, y, w: cw, no: `${ctx.secNo}.${i + 1}`, title, body });
  });
  return fwFrame(P, s, { sz: g.body.size });
}
