// Blocks of the v2 Book: everything a page is made of. All positions are absolute px on the grid from anatomy.js.
// A page is built from a "P" (page kit): the theme, the geometry, the ground and the ink tones of that ground.
import { geom } from './anatomy.js';
import { tones, textOn } from './tones.js';

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (v) => Math.round(v * 100) / 100;

// P: ground is a hex; opts.dark / opts.light choose the ink candidates (defaults come from the theme)
export function kit(theme, size, ctx, ground, opts = {}) {
  const g = geom({ size });
  const T = tones(ground, opts.inkDark || theme.inkDark, opts.inkLight || theme.inkLight);
  return { theme, ctx, g, ground, T, opts, out: [] };
}
export const col = (P, c) => (c && P.T[c]) || (c && P.theme.palette?.[c]) || c || P.T.ink;
const FAM = (P, f) => (f === 'd' ? P.theme.fonts.display : f === 'm' ? P.theme.fonts.mono : P.theme.fonts.body);

// Slot ids. `id` on t() and rect() names a thing a person can change: 'title' on the cover page is "cover.title" (data-slot). An id with a dot is
// shared and kept as written ('all.footer'). The same id drawn twice on one page is numbered after the first: title, title2, title3, in draw order.
// `fixed` marks text the book works out itself (a folio, a section number): nothing to edit. `kind` ('logo' | 'image') says what a rect holds.
// slotProbe.log, when set, is told about every slot as it is drawn, so the registry builder can measure it; the page HTML is the same either way.
const USED = new WeakMap();
export const slotProbe = { log: null, raw: false };
// A slot a kit draws on many pages (the sample invoice rows, a status word) is one shared slot. SHARED_IDS names it by the slot's own id (kit and numbered page id),
// never by the words drawn, so a person's text that happens to read like the sample never changes which slot an element is. slotProbe.raw turns the lookup off.
const SHARED_IDS = {"daybook|booking.kind":"all.open","daybook|booking.kind3":"all.open","daybook|booking.kind5":"all.open","daybook|boxes.label2":"all.open","daybook|cover.text-b":"all.open","daybook|cover.text-d":"all.open","daybook|pairs.word":"all.open","daybook|price-board.text2":"all.open","daybook|status.word":"all.open","daybook|status.word-b":"all.open","daybook|who.label":"all.open","fieldwork|faces.text":"all.tagline","fieldwork|lines.text-b":"all.tagline","fieldwork|mark.text20":"all.report-code","fieldwork|open-brand.write-b4":"all.tagline","fieldwork|open-use.code":"all.report-code","fieldwork|print.code":"all.report-code","fieldwork|print.code-b":"all.report-code","fieldwork|report.code":"all.report-code","fieldwork|scale.sample-b3":"all.tagline","fieldwork|terminal.text-c":"all.tagline","fieldwork|type-use.text":"all.report-code","fieldwork|versions.text-c":"all.report-code","fieldwork|voice.text-g":"all.tagline","fieldwork|words.write4":"all.tagline","foundry|device.lodge-bas":"all.lodge-bas","foundry|device.see-invoices":"all.see-invoices","foundry|device.text-b":"all.date-one","foundry|device.text-b2":"all.date-two","foundry|device.text-b3":"all.date-three","foundry|device.text3":"all.client-one","foundry|device.text4":"all.client-two","foundry|device.text5":"all.client-three","foundry|grid.lodge-bas":"all.lodge-bas","foundry|grid.lodge-bas-b":"all.lodge-bas","foundry|grid.see-invoices":"all.see-invoices","foundry|grid.see-invoices-b":"all.see-invoices","foundry|grid.text-c2":"all.client-one","foundry|grid.text-c3":"all.client-two","foundry|grid.text-c4":"all.client-three","foundry|grid.text-d":"all.date-one","foundry|grid.text-d2":"all.date-two","foundry|grid.text-d3":"all.date-three","foundry|grid.text4":"all.client-one","foundry|grid.text5":"all.client-two","foundry|grid.text6":"all.client-three","foundry|imagery.lodge-bas":"all.lodge-bas","foundry|imagery.text-c2":"all.client-one","foundry|imagery.text-c3":"all.client-two","foundry|imagery.text-c4":"all.client-three","foundry|imagery.text-d":"all.date-one","foundry|imagery.text-d2":"all.date-two","foundry|imagery.text-d3":"all.date-three","foundry|money.text-d":"all.client-one","foundry|money.text-e5":"all.date-one","foundry|pairs.text-s2":"all.client-three","foundry|pairs.text-s3":"all.client-two","foundry|pairs.text-s4":"all.client-one","foundry|pairs.text-t2":"all.date-three","foundry|pairs.text-t3":"all.date-two","foundry|pairs.text-t4":"all.date-one","foundry|social.lodge-bas":"all.lodge-bas","foundry|social.see-invoices":"all.see-invoices","foundry|social.text-c2":"all.client-one","foundry|social.text-c3":"all.client-two","foundry|social.text-c4":"all.client-three","foundry|social.text-c5":"all.client-one","foundry|social.text-c6":"all.client-two","foundry|social.text-c7":"all.client-three","foundry|social.text-d":"all.date-one","foundry|social.text-d2":"all.date-two","foundry|social.text-d3":"all.date-three","foundry|social.text-d4":"all.date-one","foundry|social.text-d5":"all.date-two","foundry|social.text-d6":"all.date-three","foundry|states.label":"all.lodge-bas","foundry|states.label2":"all.lodge-bas","foundry|states.label3":"all.see-invoices","foundry|type-use.lodge-bas":"all.lodge-bas","foundry|type-use.text-b":"all.client-one","foundry|type-use.text-b2":"all.client-two","foundry|type-use.text-b3":"all.client-three","foundry|type-use.text-c2":"all.date-one","foundry|type-use.text-c3":"all.date-two","foundry|type-use.text-c4":"all.date-three","foundry|voice.text-d":"all.client-one","foundry|voice.text-d2":"all.client-two","foundry|voice.text-d3":"all.client-three"};
function slotOf(P, o) {
  if (o.id == null) return null;
  const key = P.ctx || P, seen = USED.get(key) || USED.set(key, new Map()).get(key);
  const base = (String(o.id).includes('.') ? String(o.id) : `${P.ctx?.id ?? ''}.${o.id}`);
  if (o.shared || base.startsWith('all.')) return base;
  const k = (seen.get(base) || 0) + 1;
  seen.set(base, k);
  const id = k > 1 ? base + k : base;
  return (!slotProbe.raw && SHARED_IDS[`${P.theme.id}|${id}`]) || id;
}
// Text with no words in it (a folio, a figure, a colour code, an empty box) is the book's own working: nothing a person would edit.
const hasWords = (x) => /\p{L}{2,}/u.test(String(x).replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/#[0-9a-f]{3,8}\b/gi, ' ').replace(/\d+(?:\.\d+)?\s*(?:px|pt|em|rem|ms|x|%|ch)\b/gi, ' '));
const LOGO_SLOT = { id: 'all.logo', shared: true, kind: 'logo' };
export const logoSlot = (P) => slotAttr(P, LOGO_SLOT, 'logo');
export const slotAttr = (P, o, type) => {
  const id = slotOf(P, o);
  if (id == null) return o.fixed ? ' data-fixed' : '';
  if (type === 'text' && !hasWords(o.html ?? o.h ?? o.label ?? '')) return ' data-fixed';
  if (slotProbe.log) slotProbe.log({ P, o, id, type });
  return ` data-slot="${esc(id)}"${o.kind || type !== 'text' ? ` data-kind="${o.kind || type}"` : ''}`;
};

// Text. base = baseline y (else y = top of the line box). Without w the text does not wrap.
export function t(P, o) {
  const size = o.size ?? 16, line = o.line ?? (size <= 12 ? 16 : size <= 16 ? 24 : size <= 24 ? 32 : Math.round(size * 1.05 / 8) * 8 || 8);
  const f = o.f || 'b', ty = P.theme.type;
  const wt = o.wt ?? (f === 'd' ? ty.displayWeight : f === 'm' ? 400 : 400);
  const ls = o.ls ?? (f === 'd' ? ty.track(size) : f === 'm' ? 0 : 0);
  const lines = o.lines || 1;
  const top = o.base != null ? o.base - line / 2 - (o.asc ?? 0.35) * size - (lines - 1) * line : o.y;
  const w = o.w != null ? `width:${n(o.w)}px;` : 'white-space:nowrap;';
  const x = o.right != null ? `right:${n(P.g.w - o.right)}px;` : `left:${n(o.x)}px;`;
  const ta = o.ta ? `text-align:${o.ta};` : o.right != null ? 'text-align:right;' : '';
  const st = `${x}top:${n(top)}px;${w}font-family:${FAM(P, f)};font-size:${size}px;line-height:${line}px;font-weight:${wt};letter-spacing:${ls}em;color:${col(P, o.c || 'ink')};${ta}${o.up ? 'text-transform:uppercase;' : ''}${o.st || ''}`;
  return `<div class="t${o.cls ? ' ' + o.cls : ''}"${slotAttr(P, o, 'text')} style="${st}">${o.html ?? esc(o.h ?? '')}</div>`;
}
export function rect(P, o) {
  const st = `left:${n(o.x)}px;top:${n(o.y)}px;width:${n(o.w)}px;height:${n(o.h)}px;${o.bg ? `background:${col(P, o.bg)};` : ''}${o.bd ? `border:${o.bw || 1}px solid ${col(P, o.bd)};` : ''}${o.r ? `border-radius:${o.r}px;` : ''}${o.st || ''}`;
  return `<div class="a${o.cls ? ' ' + o.cls : ''}"${slotAttr(P, o, o.kind || (/class="a lg"|data-role="mark"/.test(o.html || '') || /^mark/.test(o.id || '') ? 'logo' : /<img\b/.test(o.html || '') ? 'image' : 'text'))} style="${st}">${o.html || ''}</div>`;
}
export const hr = (P, x, y, w, c = 'hair', h = 1) => rect(P, { x, y, w, h, bg: c, cls: 'hl' });
export const vr = (P, x, y, h, c = 'hair') => rect(P, { x, y, w: 1, h, bg: c, cls: 'hl' });

// Running head and foot
export function head(P) {
  const { g, ctx } = P;
  return hr(P, g.margin, g.headY, g.inner) +
    t(P, { x: g.margin, base: g.headBase, size: 12, c: 'quiet', h: ctx.secNo, cls: 'head-no' }) +
    t(P, { x: g.titleX, base: g.headBase, size: 12, c: 'ink', h: ctx.title, cls: 'head-title' });
}
export function foot(P, o = {}) {
  const { g, ctx, theme } = P, mid = ctx.free ? 'Made with UI L4B' : ctx.secName;
  let s = '';
  if (o.line !== false) s += hr(P, g.margin, g.footY, g.inner);
  s += t(P, { x: g.margin, base: g.footBase, size: 12, c: 'quiet', h: `${theme.brand.name} Visual guidelines` });
  s += t(P, { x: g.footMidX, base: g.footBase, size: 12, c: 'quiet', h: mid });
  s += t(P, { right: g.right, base: g.footBase, size: 12, c: 'quiet', h: `${ctx.folio} / ${ctx.total}`, cls: 'folio' });
  if (theme.hooks?.footDevice) s += theme.hooks.footDevice(P) || '';
  return s;
}
// Wrap a page body: ground, optional head, foot
export function frame(P, body, o = {}) {
  const { g } = P;
  const inner = (o.head === false ? '' : head(P)) + body + (o.foot === false ? '' : foot(P, { line: o.footLine ?? o.head !== false }));
  return `<section class="pg" data-id="${P.ctx.id}" style="width:${g.w}px;height:${g.h}px;background:${P.ground};color:${P.T.ink}">${inner}</section>`;
}

// Section number as a display figure
export const secNum = (P, o) => t(P, { f: o.f || 'd', size: o.size ?? 144, c: o.c || 'ink', ...o, h: o.h });

// Swatch slab: a colour field with its values inside (label mono)
export function slab(P, o) {
  const tx = textOn(o.hex, P.theme.inkDark, P.theme.inkLight), tn = tones(o.hex, P.theme.inkDark, P.theme.inkLight);
  const pad = o.pad ?? 16;
  let s = rect(P, { x: o.x, y: o.y, w: o.w, h: o.h, bg: o.hex, r: o.r || 0, bd: o.bd, cls: 'slab' });
  if (o.name) s += t(P, { id: o.id && o.id + '-name', x: o.x + pad, y: o.y + pad, size: o.nameSize ?? 16, f: o.nameF || 'b', wt: o.nameWt ?? 500, c: tn.ink, h: o.name, w: o.w - 2 * pad, ...(o.nameF === 'd' ? { line: 32 } : {}) });
  const rows = o.rows || [];
  rows.forEach((r, i) => { s += t(P, { id: o.id && o.id + '-row' + (i + 1), x: o.x + pad, base: o.y + o.h - pad - 4 - (rows.length - 1 - i) * 16, size: 12, f: 'm', c: i ? tn.quiet : tn.ink, h: r }); });
  return s;
}
// Type specimen line: the face set in itself
export const specimen = (P, o) => t(P, { f: o.f || 'd', ...o });

// Label / value list: ruled rows, label left (quiet), value right (ink mono)
export function kv(P, o) {
  const rh = o.rh ?? 32; let s = '';
  o.rows.forEach(([k, v], i) => {
    const y = o.y + i * rh;
    s += hr(P, o.x, y + rh - 1, o.w);
    s += t(P, { id: o.id && `${o.id}-label${i + 1}`, x: o.x, base: y + rh - 10, size: 12, c: 'quiet', h: k });
    s += t(P, { id: o.id && `${o.id}-value${i + 1}`, right: o.x + o.w, base: y + rh - 10, size: 12, f: o.mono === false ? 'b' : 'm', c: 'ink', h: v });
  });
  return s;
}
// Figure with caption (caption in label size under the frame)
export function figure(P, o) {
  return rect(P, { x: o.x, y: o.y, w: o.w, h: o.h, bg: o.bg, bd: o.bd, r: o.r, html: o.html, cls: 'fig', st: o.st }) +
    (o.caption ? t(P, { id: o.id && o.id + '-caption', x: o.x, y: o.y + o.h + 8, w: o.w, size: 12, c: 'quiet', h: o.caption }) : '');
}
// Buttons and pills, drawn in CSS. kind: primary | outline | ring | quiet
export function button(P, o) {
  const th = P.theme, h = o.h ?? 40, r = th.radius.pill, kind = o.kind || 'primary', w = o.w ?? Math.round(o.label.length * 8.6 + 40);
  const c = th.button || {}; let st = `left:${n(o.x)}px;top:${n(o.y)}px;width:${w}px;height:${h}px;border-radius:${r}px;`;
  if (kind === 'primary') st += `background:${c.fill || P.T.ink};color:${c.label || P.ground};`;
  else st += `background:${c.outlineBg || 'transparent'};color:${P.T.ink};box-shadow:inset 0 0 0 1px ${P.T.hair};`;
  return `<div class="btn${kind === 'ring' ? ' ring' : ''}"${slotAttr(P, o, 'text')} style="${st}font-family:${FAM(P, 'b')};font-size:${o.size ?? 16}px;font-weight:500">${esc(o.label)}</div>`;
}
export function pill(P, o) {
  const h = o.h ?? 32, w = o.w ?? Math.round(o.label.length * 7.4 + 28);
  const ring = o.ring ? ' ring' : '';
  const st = `left:${n(o.x)}px;top:${n(o.y)}px;width:${w}px;height:${h}px;border-radius:${P.theme.radius.pill}px;background:${o.bg ? col(P, o.bg) : 'transparent'};color:${col(P, o.c || 'ink')};${o.bg ? '' : `box-shadow:inset 0 0 0 1px ${P.T.hair};`}font-family:${FAM(P, o.f || 'b')};font-size:${o.size ?? 12}px;font-weight:500`;
  return `<div class="btn${ring}"${slotAttr(P, o, 'text')} style="${st}">${esc(o.label)}</div>`;
}
// Logos: symbol, wordmark, lockup at a height, in a foreground and accent colour
export function logoHtml(P, kind, o) {
  const th = P.theme, h = o.h, fg = o.fg || P.T.ink, ac = o.ac || fg;
  // a customer's wide logo already holds the name: the lockup and wordmark draw it alone, never the logo and the typed name
  if (kind !== 'symbol' && th.hooks.whole) { const w = th.hooks.whole(h, fg, ac, o.id || 'm', o.ground); if (w) return w; }
  const sym = th.logo ? th.hooks.mark(h, fg, ac, o.id || 'm', o.ground) : th.hooks.mark(h, fg, ac, o.id || 'm');   // a kit's own sample mark takes other arguments after the id
  const wm = (sz) => `<span style="font-family:${th.fonts.display};font-weight:${th.type.displayWeight};${th.type.wordmarkStyle ? `font-style:${th.type.wordmarkStyle};` : ''}font-size:${sz}px;line-height:1;letter-spacing:${th.type.track(sz)}em;color:${fg};white-space:nowrap">${esc(th.brand.name)}</span>`;
  return kind === 'symbol' ? sym : kind === 'wordmark' ? wm(Math.round(h * 0.78)) : `<span style="display:inline-flex;align-items:center;gap:${Math.round(h * 0.28)}px">${sym}${wm(Math.round(h * 0.62))}</span>`;
}
export const logo = (P, kind, o) => `<div class="a lg"${slotAttr(P, LOGO_SLOT, 'logo')} style="left:${n(o.x)}px;top:${n(o.y)}px;${o.w ? `width:${o.w}px;` : ''}">${logoHtml(P, kind, o)}</div>`;
// a logo centred in a box
export const logoIn = (P, kind, o) => rect(P, { ...LOGO_SLOT, x: o.x, y: o.y, w: o.w, h: o.h, st: 'display:flex;align-items:center;justify-content:center;', html: logoHtml(P, kind, { ...o, h: o.lh ?? o.h }) });
// Crop-mark corner ticks etc. are theme business; this is the one generic caption row used under diagrams
export const caption = (P, x, y, w, h) => t(P, { x, y, w, size: 12, c: 'quiet', h });
export { geom, tones, textOn };
