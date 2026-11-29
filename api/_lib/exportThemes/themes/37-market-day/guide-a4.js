// Theme 37, Market Day: pages 1 to 7 of the UI style guide (cover, contents, screen, dark, colour roles, tints and pairs, type), A4 portrait (794 x 1123), weighed, priced and rung up.
// The device: each page's one thing sits on a Wattle field (fill only), gets a Paper price card (what it is, where it lands, its value), is weighed out on a
// scale ticket (its measurements), and the page's lists and totals are rung up on a till receipt (Paper, torn at both ends, CSS only). The foot is a hair, the brand line, the page
// name and the folio; there is no month band.
// The pages draw the engine's real components (componentsCss and the tokens, scoped to `.ui` inside `.pg.mg`). `.pg.mg` is used instead of `.pg.md` on purpose: the brand pages'
// reset (`.pg.md :where(div,span){padding:0}`) would strip the components' padding.
import { ratio as ratioOf } from '../../engine/color.js';
import { rampBase } from '../../engine/color.js';
import { tokensCss } from '../../engine/tokens.js';
import { componentsCss } from '../../engine/components.js';
import { GRADE_NOTE, fontName } from '../../engine/styleguide.js';
import { css as kitCss, groundsOf, tones, varsOf, onTone, pad, at, hr, vr, fill, field, measure, n1, nameOf, isGhost, mix } from './kit.js';
import { UI_PAGES, NAMES, SHOWS, CREDIT, uiOrder } from './guide-helpers.js';

export const L = 48, R = 762, CW = 714, BY = 1080; // BY: the lowest y a page's content may reach (the foot hair is at 1088)
const SW = 1024, SH = 900; // the screen is built at 1024 wide and drawn scaled
export const standIn = (ctx) => ctx.edition === 'slot' && (!nameOf(ctx) || nameOf(ctx) === 'Your brand');  // the engine names an unnamed project 'Your brand'
export const washOf = (ctx) => { const G = groundsOf(ctx); return mix(G.paper, G.board, 0.13); };
// the brand book's grid: twelve month rows of 86 from y 48 (J 48, F 134, M 220, A 306, M 392, J 478, J 564, A 650, S 736, O 822, N 908, D 994, ending 1080), four columns of 165
export const rowY = (i) => 48 + 86 * i;
export const COLS = [48, 231, 414, 597];
// the field: the Wattle, or when Bluebush's resolves to a near-Paper cream, Paper mixed toward the price colour until the two are 1.3 apart
export function fieldOf(ctx) {
  const G = groundsOf(ctx);
  if (ratioOf(G.wattle, G.paper) >= 1.3) return G.wattle;
  let c = G.wattle;
  for (let t = 0.25; t <= 1.001; t += 0.05) { c = mix(G.paper, G.price, t); if (ratioOf(c, G.paper) >= 1.3) return c; }
  return c;
}
// a field band, full bleed, between row lines (r0 to r1 are row indexes, both included)
export const bandRows = (ctx, r0, r1) => fill(0, rowY(r0), 794, rowY(r1 + 1) - rowY(r0), fieldOf(ctx));
// the dotted leader's colour: 40% ink on its ground
export const leadOf = (ctx, ground) => mix(ground, tones(ctx, ground).ink, 0.4);
// the baseline of a face in a line box: top of a box of line-height lh that puts the first baseline on y
export function faceTop(ctx, role, base, size, lh) {
  try {
    const face = ctx.faces.find((f) => f.role === role && f.style !== 'italic' && f.weight === (role === 'display' ? ctx.weights.heading : ctx.weights.regular)) || ctx.faces.find((f) => f.role === role);
    const font = ctx.loadFont(face.stem), upm = font.unitsPerEm, hh = font.tables.hhea || {};
    const asc = (hh.ascender ?? font.ascender) / upm, desc = Math.abs((hh.descender ?? font.descender) / upm);
    return base - ((lh - (asc + desc) * size) / 2 + asc * size);
  } catch (e) { return base - (lh - size) / 2 - size * 0.8; }
}

// ---- css: the brand pages' own css under `.pg.mg`, the tokens scoped to `.ui`, and the engine's components ----
export function guideCss(ctx) {
  const tok = tokensCss(ctx), cut = tok.indexOf('@media (prefers-color-scheme'), G = groundsOf(ctx);
  const scoped = tok.slice(0, cut).replace(/^:root \{/m, '.pg.mg .ui {').replace(/^\[data-theme="dark"\] \{/m, '.pg.mg .ui[data-theme="dark"] {');
  const base = kitCss(ctx, '').replace(/\.pg\.md/g, '.pg.mg').replace(':where(h1,h2,h3,p,div,span){margin:0;padding:0}', ':where(h1,h2,h3,p){margin:0}');
  return `${scoped}\n${componentsCss(ctx)}\n${base}
.pg.mg .gs-in{transform-origin:0 0}
.pg.mg .ui.tr{background:transparent}
.pg.mg .strike{text-decoration:line-through;text-decoration-thickness:2px}
.pg.mg .pc{padding:0;color:var(--ink);overflow:hidden}
.pg.mg .rt{font:400 16px/20px var(--display);color:var(--ink);white-space:nowrap}
.pg.mg .tk{font:400 11px/16px var(--mono);color:var(--ink);white-space:nowrap;font-variant-numeric:tabular-nums}
.pg.mg .wh{font:400 11px/16px var(--body);color:var(--quiet)}
.pg.mg .sc{font:600 10px/12px var(--body);letter-spacing:.08em;text-transform:uppercase;white-space:nowrap}
.pg.mg .mk{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 4px;box-sizing:border-box;background:var(--ink);color:var(--g);font:400 11px/1 var(--mono);letter-spacing:0}
.pg.mg .ph-c{border:0;padding:0;background:none;color:var(--quiet);font:inherit;letter-spacing:0;text-transform:none;white-space:inherit}
.pg.mg .ghostval{color:${G.board}}
.pg.mg .nt{font:400 11px/16px var(--mono);color:var(--ink);white-space:normal}
.pg.mg .ln{display:flex;align-items:flex-end;gap:6px;white-space:nowrap;width:100%}
.pg.mg .ln .li{font:400 13px/18px var(--body);color:var(--ink)}
.pg.mg .ln .lb{font:600 10px/16px var(--body);letter-spacing:.08em;text-transform:uppercase;color:var(--ink)}
.pg.mg .ln .ld{flex:1 1 12px;min-width:12px;height:0;border-bottom:1px dotted;margin-bottom:5px}
.pg.mg .ln .lv{font:400 12px/16px var(--mono);color:var(--ink);font-variant-numeric:tabular-nums}
.pg.mg .dbl{border-top:1px solid;border-bottom:1px solid;height:4px;box-sizing:border-box}`;
}

// ---- the page: ground, body, the foot ----
export const place = (ctx, id) => uiOrder(ctx).indexOf(id) + 1;
// the release month, read from the version line ("Version 1.0, December 2026."); December when there is none
export function releaseMonth(ctx) {
  const m = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i.exec(String(ctx.versionLine || ''));
  return m ? ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m[1].toLowerCase()) + 1 : 12;
}
// y 1088 to 1123: a 1 px hair, the brand line at the left, the page name at x 414, the folio at the right edge
function foot(ctx, id, ground) {
  const t = tones(ctx, ground), n = place(ctx, id), free = !!ctx.skeleton, E = ctx.esc, name = nameOf(ctx);
  const brand = free ? CREDIT : standIn(ctx) ? `<span style="color:${t.quiet}">Your name</span>. UI style guide.` : name ? `${E(name)}. UI style guide.` : 'UI style guide';
  return hr(L, 1088, CW, t.hair) + at(L, 1096, 340, 16, `<span class="ft" style="color:${t.ink}">${brand}</span>`)
    + at(414, 1096, 250, 16, `<span class="ft" style="color:${t.ink}">${NAMES[id]}</span>`)
    + at(R - 100, 1096, 100, 16, `<span class="m" style="color:${t.ink};font-size:11px;display:block;text-align:right">${pad(n)}</span>`);
}
export function sheet(ctx, id, ground, body, over = '') {
  return `<section class="pg mg" data-page="${id}" style="${varsOf(tones(ctx, ground))}">${body}${foot(ctx, id, ground)}${over}</section>`;
}
// the head of a page (y 48 to 110): its name in Young Serif 40/44 with the baseline on y 96, and one answer line in Karla 13/18 at x 414 to 762, two lines at most. No rule.
export const head = (ctx, id, sub) => at(L, faceTop(ctx, 'display', 96, 40, 44), 360, 44, `<h1 class="h1" style="font-size:40px;line-height:44px;white-space:nowrap">${NAMES[id]}</h1>`)
  + at(414, 62, 348, 40, `<div class="cap" style="display:flex;align-items:flex-end;height:40px;overflow:hidden"><span>${sub}</span></div>`);

// ---- small parts, shared with guide-ui2.js ----
export const U = (html, mode = 'light', style = '') => `<div class="ui tr" data-theme="${mode}" style="${style}">${html}</div>`;
export const demo = (html) => `<span data-contrast="demo" style="display:contents">${html}</span>`; // a disabled control is exempt from contrast
export const lb = (x, y, w, html, al = 'left') => at(x, y, w, 16, `<span class="lb" style="display:block;text-align:${al}">${html}</span>`);
export const mono = (x, y, w, html, al = 'left', cls = 'm') => at(x, y, w, 16, `<span class="${cls}" style="display:block;text-align:${al}">${html}</span>`);
export const cap = (x, y, w, html, style = '') => at(x, y, w, null, `<div class="cap" style="${style}">${html}</div>`);
export const mk = (n) => `<span class="mk">${n}</span>`;
export const roleHex = (set, k) => String(typeof set[k] === 'object' ? set[k].fg : set[k]).toUpperCase();
// a section head: a 2 px rule, then the label (and a value at the right)
export const sec = (x, y, w, text, right = '') => hr(x, y, w, 'var(--ink)', 2) + lb(x, y + 10, w, text) + (right ? mono(x, y + 10, w, right, 'right') : '');
// a Paper card: the ground is Paper unless `bg` says otherwise; its parts are placed from its own top left
export function pc(ctx, x, y, w, h, inner, bg, extra = '') {
  const b = bg || groundsOf(ctx).paper;
  return at(x, y, w, h, inner, { cls: 'pc', style: `background:${b};${varsOf(tones(ctx, b))};${extra}` });
}
// the stall's word for a pair that fails
export const seconds = (ctx, ground) => `<span class="sc" style="color:${onTone(ctx, groundsOf(ctx).price, ground, 4.5)}">Seconds</span>`;
// a colour's name, or its ghost when the project has not named it (one slot note per page explains)
export const cname = (ctx, c) => (isGhost(ctx, c.name) ? `<span class="ph-c">${ctx.esc(String(ctx.real ? ctx.real(c.name) : c.name) || 'Your colour')}</span>` : ctx.esc(c.name));
// the slot notes: one Space Mono 11 line each, once per page (the spec's words; customer copy is neutral)
export const SLOT_NOTES = {
  name: 'Your brand name. 1 to 3 words. Example: Margin.',
  logo: 'Your logo, SVG, about 120 x 32. Example: the wordmark.',
  colour: 'Your name for this colour. 1 or 2 words. Example: Plum.',
  empty: 'Your words for an empty list. 2 to 5 words. Example: Nothing here yet.',
};
export const slotNote = (x, y, w, text, style = '') => at(x, y, w, null, `<div class="nt" style="${style}">${text}</div>`);
export const hasColourGhost = (ctx) => !!ctx.placeholders && ctx.colours.some((c) => isGhost(ctx, c.name));
// the width of a line in the body face (for fitting a label at a zoom)
export function bodyWidth(ctx, s, size, weight) {
  try {
    const face = ctx.faces.find((f) => f.role === 'body' && f.style !== 'italic' && f.weight === weight) || ctx.faces.find((f) => f.role === 'body'), font = ctx.loadFont(face.stem), upm = font.unitsPerEm;
    return [...String(s)].reduce((a, ch) => a + font.charToGlyph(ch).advanceWidth * size / upm, 0);
  } catch (e) { return String(s).length * size * 0.62; }
}
const monoW = (s, size) => String(s).length * size * 0.612;

// ---- the three printed objects ----
// the price card: Paper, square, flat; food (Young Serif 20 to 40), grower (Karla 13/18), distance (Space Mono 12), price (Young Serif 24 to 32, in the price tone). `edge`: a 1 px hair
// when it sits on Paper. `extra` is placed from the card's top left. The tops are placed by the caller's `at`.
export function pcard(ctx, x, y, w, h, { food, grower = '', distance = '', price = '', foodSize = 28, priceSize = 28, pin = '', extra = '', edge = false, pad: p = 16 } = {}) {
  const G = groundsOf(ctx), paper = G.paper, t = tones(ctx, paper), pt = onTone(ctx, G.price, paper, 4.5), fh = Math.round(foodSize * 1.1), x0 = pin ? p + 28 : p;
  const inner = (pin ? at(p, p + (fh - 20) / 2, 22, 20, mk(pin)) : '')
    + at(x0, p, w - x0 - p, fh, `<span style="font:400 ${foodSize}px/${fh}px var(--display);letter-spacing:-.01em;color:${t.ink};white-space:nowrap">${food}</span>`)
    + (grower ? at(p, p + fh + 8, w - 2 * p, 18, `<span style="font:400 13px/18px var(--body);color:${t.ink}">${grower}</span>`) : '')
    + (distance ? at(p, p + fh + 8 + (grower ? 22 : 0), w - 2 * p, 16, `<span class="m">${distance}</span>`) : '')
    + extra
    + (price ? at(p, h - p - Math.round(priceSize * 1.1), w - 2 * p, Math.round(priceSize * 1.1), `<span style="font:400 ${priceSize}px/${Math.round(priceSize * 1.1)}px var(--display);color:${pt};white-space:nowrap">${price}</span>`) : '');
  return pc(ctx, x, y, w, h, inner, paper, edge ? `box-shadow:inset 0 0 0 1px ${t.hair}` : '');
}
// the scale ticket: Paper, square-cut, a 40 px head (name in Young Serif 18, token in Space Mono 11 at the right) with a 2 px Board rule under it, then rows of 26: a caps label, a dotted
// leader and the value in Space Mono 12. `rows` are [label, valueHtml, rowHeight?]; `after` is placed from the card's top left.
export function ticket(ctx, x, y, w, h, name, token, rows, { edge = false, y0 = 48, after = '' } = {}) {
  const G = groundsOf(ctx), t = tones(ctx, G.paper), lead = leadOf(ctx, G.paper), tw = token ? Math.ceil(monoW(token, 11)) + 2 : 0;
  let yy = y0;
  const body = rows.map(([l, v, rh = 26]) => { const o = at(12, yy, w - 24, rh, `<div class="ln" style="height:${rh}px;align-items:center"><span class="lb">${l}</span><i class="ld" style="border-color:${lead};margin-bottom:0"></i><span class="lv">${v}</span></div>`); yy += rh; return o; }).join('');
  const inner = at(12, 10, w - 24 - (token ? tw + 6 : 0), 24, `<span style="font:400 18px/24px var(--display);color:${t.ink};white-space:nowrap;display:block;overflow:hidden;text-overflow:ellipsis">${name}</span>`)
    + (token ? at(w - 12 - tw, 14, tw, 16, `<span class="tk" style="display:block;text-align:right">${token}</span>`) : '')
    + hr(0, 40, w, G.board, 2) + body + after;
  return pc(ctx, x, y, w, h, inner, G.paper, edge ? `box-shadow:inset 0 0 0 1px ${t.hair}` : '');
}
// the tear: a zigzag of an 8 px pitch and 4 px depth along the top and bottom edges, as a clip-path polygon computed from the width (no images, no gradients)
export function tearPath(w, h) {
  const k = Math.ceil(w / 4), top = [], bot = [];
  for (let j = 0; j <= k; j++) { const x = Math.min(w, j * 4); top.push(`${n1(x)}px ${j % 2 ? 4 : 0}px`); bot.unshift(`${n1(x)}px ${n1(h - (j % 2 ? 4 : 0))}px`); }
  return `polygon(${[...top, ...bot].join(',')})`;
}
// a line of the receipt: an item at the left, a dotted leader, the value at the right. `ground` is the colour the line is drawn on (Paper, or the field behind a Free line).
export function rline(ctx, x, y, w, left, right, { ground = null, h = 24 } = {}) {
  const g = ground || groundsOf(ctx).paper;
  return at(x, y, w, h, `<div class="ln" style="height:${h}px"><span class="li">${left}</span><i class="ld" style="border-color:${leadOf(ctx, g)}"></i><span class="lv">${right}</span></div>`);
}
// the till receipt: Paper, torn top and bottom. `title` is centred in Young Serif 20 over a 1 px dashed rule (null for none); parts are placed from the receipt's top left, below its 4 px tear.
export function receipt(ctx, x, y, w, h, title, body, { ruleY = 52 } = {}) {
  const G = groundsOf(ctx), t = tones(ctx, G.paper);
  const inner = (title != null ? at(12, 14, w - 24, 28, `<span style="display:block;text-align:center;font:400 20px/28px var(--display);color:${t.ink};white-space:nowrap">${title}</span>`)
    + `<div class="a" style="left:16px;top:${ruleY}px;width:${w - 32}px;height:0;border-top:1px dashed ${t.ink}"></div>` : '') + body;
  return pc(ctx, x, y, w, h, inner, G.paper, `clip-path:${tearPath(w, h)}`);
}
// a double rule (1 px, 2 px gap, 1 px) and a single rule, inside a receipt
export const dbl = (x, y, w, c) => `<div class="a dbl" style="left:${x}px;top:${y}px;width:${w}px;border-color:${c}"></div>`;

// ---- the screen: the Organisation profile, built at 1024 x 900 and drawn scaled ----
function screenHtml(ctx, mode, uid, gp = null) {
  const ui = ctx.ui, E = ctx.esc, name = nameOf(ctx), slot = standIn(ctx);
  const links = ['Profile', 'Notifications', 'Security'].map((t, i) => `<a class="ui-link" href="#"${i === 0 ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  const fld = (id, label, value, { help, state, ghostv } = {}) => `<div class="ui-field"><label class="ui-label" for="${id}">${label}</label><div style="position:relative"><input class="ui-input${state ? ' is-' + state : ''}" id="${id}" type="text" value="${value}" readonly tabindex="-1"${ghostv ? ' style="color:var(--quiet)"' : ''}${help ? ` aria-describedby="${id}-m"` : ''}></div>${help ? `<p class="ui-help" id="${id}-m">${help}</p>` : ''}</div>`;
  // page 12 draws the screen's own gaps: a gap is a spacer of its token's height (so the fill equals the gap by construction), filled with the field and pinned
  const sp = (t) => (ctx.space.find((x) => x.token === t.replace('sp-', 'space-')) || { px: 0 }).px;
  const gapEl = (tok, n, pin, h) => `<div style="position:relative;height:${h};background:${gp.c};color:${gp.ink};display:flex;align-items:center;gap:6px;padding-left:4px;font:400 11px/16px var(--mono);letter-spacing:0;white-space:nowrap;overflow:hidden">${pin ? mk(pin) : ''}${pin ? `${tok}  ${n}` : ''}</div>`;
  const fieldsHtml = [fld(`${uid}-o`, 'Organisation name', slot ? 'Your name' : E(name), { state: 'focus', ghostv: slot }), fld(`${uid}-e`, 'Contact email', 'name@example.com'), fld(`${uid}-w`, 'Website', '', { help: 'Shown on invoices and emails.' })];
  // a slot edition has no logo yet: a ghost wordmark of about 120 x 32 stands in its place
  const logo = slot ? `<span class="ui-display" style="display:inline-flex;align-items:center;width:120px;height:32px;font-size:22px;color:var(--quiet)">Your name</span>` : `<strong class="ui-display" style="font-size:22px">${E(name)}</strong>`;
  // the gaps are tokens by name: --sp-8 (64) the padding, --sp-6 (32) the top bar's sides and between fields, --sp-5 heading to alert, --sp-7 alert to fields and fields to buttons, --sp-3 between buttons
  return `<div class="ui" data-theme="${mode}" style="width:${SW}px;height:${SH}px;position:relative;overflow:hidden"><nav class="ui-topbar" aria-label="Main" style="padding:0 var(--sp-6);position:relative">${gp ? `<div style="position:absolute;left:0;top:0;width:var(--sp-6);height:56px;background:${gp.c};display:grid;place-items:center">${mk(2)}</div>` : ''}${logo}<div class="ui-topbar__links">${links}</div></nav>
${gp ? `<div style="position:absolute;left:4px;top:60px;color:${gp.ink};font:400 11px/16px var(--mono);letter-spacing:0;white-space:nowrap">sp-6  ${sp('sp-6')}</div>` : ''}<div style="position:relative;display:grid;grid-template-columns:560px 1fr;column-gap:var(--sp-8);padding:var(--sp-8) var(--sp-8) 0">${gp ? `<div style="position:absolute;left:0;top:var(--sp-8);width:var(--sp-8);height:var(--lh-headline);background:${gp.c};color:${gp.ink};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font:400 11px/16px var(--mono);letter-spacing:0;white-space:nowrap">${mk(1)}<span>sp-8  ${sp('sp-8')}</span></div>` : ''}
<div><h1 class="ui-display" style="margin:0;font-size:var(--fs-headline);line-height:var(--lh-headline)">Organisation profile</h1>${gp ? gapEl('sp-5', sp('sp-5'), 3, 'var(--sp-5)') : ''}<div${gp ? '' : ' style="margin-top:var(--sp-5)"'}>${ui.alert('info', 'Changes apply to every page.')}</div>
${gp ? gapEl('sp-7', sp('sp-7'), 4, 'var(--sp-7)') : ''}<div style="${gp ? '' : 'margin-top:var(--sp-7);'}display:flex;flex-direction:column;gap:${gp ? '0' : 'var(--sp-6)'}">${gp ? `${fieldsHtml[0]}${gapEl('sp-6', sp('sp-6'), 5, 'var(--sp-6)')}${fieldsHtml[1]}${gapEl('sp-6', sp('sp-6'), 0, 'var(--sp-6)')}${fieldsHtml[2]}` : fieldsHtml.join('')}</div>
<div style="margin-top:var(--sp-7);display:flex;gap:var(--sp-3);align-items:flex-start">${ui.btn('Save changes')}${ui.btn('Cancel', { variant: 'secondary' })}</div></div>
<div style="display:flex;flex-direction:column;gap:16px;padding-top:8px">${ui.alert('success', 'Profile saved.')}${ui.alert('warning', 'Your session ends in 5 minutes.')}${ui.alert('danger', "We couldn't save. Check your connection and try again.")}</div></div>
<div style="position:absolute;left:64px;bottom:40px">${ui.toast('Organisation profile saved.')}</div></div>`;
}
// the screen at a scale, at (x, y) with a hairline round it; `crop` is the height in screen px that shows
export const screenAt = (ctx, mode, uid, x, y, s, crop = SH, ring = true, gp = null, cropW = SW) => `<div class="a" style="left:${n1(x)}px;top:${n1(y)}px;width:${n1(cropW * s)}px;height:${n1(crop * s)}px;overflow:hidden;${ring ? `box-shadow:0 0 0 1px ${mode === 'dark' ? tones(ctx, ctx.roles.dark.surface).hair : tones(ctx, ctx.roles.light.surface).hair}` : ''}"><div class="gs-in" style="width:${SW}px;height:${SH}px;transform:scale(${s.toFixed(5)})">${screenHtml(ctx, mode, uid, gp)}</div></div>`;

// ---- eight parts of the screen ----
// dot: where the pin sits on the screen at 1024 wide
const MARKS = [
  ['Surface', 'surface', [640, 10], 'The page ground'], ['Text soft', 'textSoft', [1000, 28], 'Top bar links'], ['Danger', 'danger', [992, 280], 'Alert and error edge'], ['Focus', 'focus', [624, 338], 'Ring on the field'],
  ['Edge', 'border', [636, 438], 'Field outline'], ['Text', 'text', [440, 143], 'Headings and body'], ['Quiet', 'quiet', [276, 556], 'Help text'], ['Action', 'action', [58, 612], 'Primary button fill'],
];
const TOKEN = { surface: '--surface', textSoft: '--text-soft', danger: '--danger', focus: '--focus', border: '--edge', text: '--text', quiet: '--quiet', action: '--action' };
// a ratio, struck and marked Seconds when it is under its need
function ratioHtml(ctx, r, need, ground) {
  const txt = `${ctx.fmt(r)}:1`;
  return need && r < need ? `<span class="strike" data-contrast="demo">${txt}</span>` : txt;
}

function screenPage(ctx, id, mode) {
  const dark = mode === 'dark', G = groundsOf(ctx), F = fieldOf(ctx), set = ctx.roles[mode], other = ctx.roles[dark ? 'light' : 'dark'];
  const ground = dark ? G.board : G.paper, t = tones(ctx, ground), pt = tones(ctx, G.paper);
  const sub = dark ? 'The same screen in the dark set.' : 'The Organisation profile, built from the kit\'s tokens. Each pin is a role.';
  const slot = standIn(ctx), s = dark ? 714 / SW : 676 / SW, Y = dark ? 134 : 150, X = L;
  const pins = MARKS.map(([, , d], i) => at(X + d[0] * s - 10, Y + d[1] * s - 10, 20, 20, mk(i + 1))).join('');
  if (dark) {
    const tix = [['Surface', 'surface', 'text', 'surface', 'Text on Surface', 4.5], ['Text', 'text', 'text', 'surface', 'On Surface', 4.5], ['Action', 'action', 'actionLabel', 'action', 'Label on Action', 4.5], ['Focus', 'focus', 'focus', 'surface', 'Ring on Surface', 3]].map(([name, k, fg, bg, cap_, need], i) => {
      const x = COLS[i], lt = ctx.roles.light, dk = ctx.roles.dark, w = 165, chip = (set_, wx) => fill(wx, 54, 69, 56, set_[k], `box-shadow:0 0 0 1px ${pt.hair}`);
      const rl = ctx.ratio(lt[fg], lt[bg]), rd = ctx.ratio(dk[fg], dk[bg]);
      return ticket(ctx, x, 792, w, 272, name, TOKEN[k], [['Light', roleHex(lt, k)], ['Dark', roleHex(dk, k)], ['On light', ratioHtml(ctx, rl, need)], ['On dark', ratioHtml(ctx, rd, need)]],
        { y0: 124, after: chip(lt, 12) + chip(dk, 84) + at(12, 236, w - 24, 16, `<span class="wh">${cap_}</span>`) });
    }).join('');
    const note = at(L, 769, CW, 16, `<span class="m" style="font-size:11px">Dark set: [data-theme="dark"]</span>`);
    return sheet(ctx, id, ground, head(ctx, id, sub) + screenAt(ctx, mode, `mg-${id}`, X, Y, s) + pins + note + tix);
  }
  // the light screen: on the field, rows F to J, with pins; the Action card and the receipt of roles below
  const act = MARKS[7], hex = roleHex(set, 'action');
  const actionCard = pcard(ctx, L, 768, 348, 296, { food: 'Action', foodSize: 40, grower: 'Primary button fill. Once per screen.', distance: '--action', price: hex, priceSize: 32, pin: 8, edge: true,
    extra: fill(16, 148, 96, 44, set.action) });
  const rows = MARKS.slice(0, 7), RW = 348, rh = 26, rt = pt;
  let rb = '';
  rows.forEach(([name, key], i) => { rb += rline(ctx, 16, 58 + i * rh, RW - 32, `<span style="display:inline-flex;align-items:center;gap:8px">${mk(i + 1)}${name}</span>`, roleHex(set, key), { h: rh }); });
  const ty = 58 + 7 * rh + 4;
  rb += dbl(16, ty, RW - 32, rt.ink) + at(16, ty + 10, RW - 32, 32, `<div class="ln" style="height:32px;align-items:center"><span class="li" style="font-weight:600">Roles on this screen</span><i class="ld" style="border-color:${leadOf(ctx, G.paper)}"></i><span style="font:400 24px/28px var(--display);color:${onTone(ctx, G.price, G.paper, 4.5)}">8 of 15</span></div>`);
  const rc = receipt(ctx, 414, 768, RW, 296, 'Roles on this screen', rb, { ruleY: 46 });
  const logoNote = slot ? slotNote(L, 750, 348, SLOT_NOTES.logo) : '';
  return sheet(ctx, id, ground, bandRows(ctx, 1, 6) + head(ctx, id, sub) + screenAt(ctx, mode, `mg-${id}`, X, Y, s) + pins + actionCard + rc + logoNote);
}

// ---- the pages ----
export const pages = {
  // ---- 1 Cover: the light screen over the calendar, the name fitted to the full measure on the field, four facts ----
  cover(ctx) {
    const G = groundsOf(ctx), F = fieldOf(ctx), tf = tones(ctx, F), M = measure(ctx), N = UI_PAGES.length, slot = standIn(ctx), nm = ctx.esc(slot ? 'Your name' : nameOf(ctx)), ver = String(ctx.versionLine || 'Version 1.0, December 2026');
    const size = Math.max(64, Math.min(150, M.fit(slot ? 'Your name' : nameOf(ctx), CW, 150, -0.02))), s = 0.62, rm = releaseMonth(ctx), tb = tones(ctx, G.board), t = tones(ctx, G.paper);
    // the twelve month initials at x 16: the release month is a Board tab
    const inits = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'].map((m, i) => {
      const on = i + 1 === rm, y = rowY(i) + 8, onField = i >= 8, tt = onField ? tf : t;
      return at(8, y, 24, 20, `<span class="lb" style="display:block;text-align:center;line-height:20px;${on ? `background:${G.board};color:${tb.ink}` : `color:${tt.ink}`}">${m}</span>`);
    }).join('');
    const facts = [['Pages', ctx.skeleton ? `${uiOrder(ctx).length} of ${N}` : `${N}`], ['Sets', 'Light and dark'], ['Size', 'A4 portrait'], ['Version', ctx.esc(ver.replace(/^Version\s+/, '').replace(/\.$/, ''))]]
      .map(([l, v], i) => at(COLS[i], 978, 165, 16, `<span class="lb" style="display:block;color:${tf.ink}">${l}</span>`) + at(COLS[i], 1000, 165, 16, `<span class="m" style="display:block;color:${tf.ink}">${v}</span>`)).join('');
    const nameEl = at(L, faceTop(ctx, 'display', 940, size, size) , CW, size, nm, { cls: 'd', style: `font-size:${n1(size)}px;line-height:1;color:${slot ? tf.soft : tf.ink}` });
    const body = fill(0, 736, 794, 344, F) + inits
      + screenAt(ctx, 'light', 'mg-cover', 127, 48, s)
      + at(L, faceTop(ctx, 'display', 690, 48, 52), 360, 52, '<h1 class="h1" style="font-size:48px;line-height:52px;white-space:nowrap">UI style guide</h1>')
      + at(414, 660, 348, null, '<div class="b" style="font-size:15px;line-height:22px">Colour, type and components, drawn as the interface ships them.</div>')
      + (slot ? slotNote(414, 704, 348, SLOT_NOTES.logo) : '')
      + nameEl + facts + (slot ? slotNote(L, 1028, CW, SLOT_NOTES.name, `color:${tf.ink}`) : '');
    return sheet(ctx, 'cover', G.paper, body);
  },

  // ---- 2 Contents: the till roll on Board; the Free pages sit on a field ----
  contents(ctx) {
    const G = groundsOf(ctx), F = fieldOf(ctx), ground = G.board, tp = tones(ctx, G.paper), tf = tones(ctx, F), t = tones(ctx, ground), E = ctx.esc, slot = standIn(ctx), name = nameOf(ctx);
    const free = new Set(['cover', 'screen', 'roles', 'type', 'buttons', 'fields', 'handoff']);
    const RW = 348, RY = 134, RH = 52, Y0 = 252 - RY;
    const tokenCount = (tokensCss(ctx).split('[data-theme="dark"]')[0].match(/^\s*--[\w-]+:/gm) || []).length;
    const counts = { cover: 'A4', contents: `${UI_PAGES.length} pages`, screen: `${MARKS.length} roles`, dark: `${MARKS.length} roles`, roles: '15 x 2', tints: '4 ramps', type: `${ctx.uiType.length} steps`, buttons: '24 states', fields: '6 states',
      feedback: '4 alerts', overlays: '3 parts', space: `${ctx.space.length} steps`, handoff: `${tokenCount} variables` };
    let b = '';
    UI_PAGES.forEach((id, i) => {
      const y = Y0 + i * RH, isFree = free.has(id), tt = isFree ? tf : tp, g = isFree ? F : G.paper;
      const line = at(0, y, RW, RH, `<div style="position:relative;${varsOf(tt)};color:var(--ink)">${at(16, 8, RW - 32, 20, `<div class="ln" style="height:20px"><span class="li" style="font-weight:600"><span class="m" style="margin-right:10px">${pad(i + 1)}</span>${NAMES[id]}</span><i class="ld" style="border-color:${leadOf(ctx, g)}"></i><span class="lv">${counts[id]}</span></div>`)}${at(16, 30, RW - 32, 16, `<span class="wh">${SHOWS[id]}</span>`)}</div>`);
      b += (isFree ? fill(8, y, RW - 16, RH, F) : '') + line;
    });
    const ey = Y0 + UI_PAGES.length * RH;
    b += hr(16, ey + 2, RW - 32, tp.ink, 1) + rline(ctx, 16, ey + 8, RW - 32, 'Free edition', '7', { h: 24 })
      + dbl(16, ey + 40, RW - 32, tp.ink)
      + at(16, ey + 52, RW - 32, 32, `<div class="ln" style="height:32px;align-items:center"><span class="li" style="font-weight:600">Pages</span><i class="ld" style="border-color:${leadOf(ctx, G.paper)}"></i><span style="font:400 24px/28px var(--display);color:${onTone(ctx, G.price, G.paper, 4.5)}">${UI_PAGES.length}</span></div>`);
    const title = slot ? `<span style="color:${tp.quiet}">Your name</span>` : E(name);
    b += at(12, 66, RW - 24, 18, `<span class="wh" style="display:block;text-align:center">UI style guide</span>`) + at(16, 94, RW - 32, 16, `<div class="ln" style="height:16px;align-items:center"><span class="lb">Page</span><i class="ld" style="border-color:${leadOf(ctx, G.paper)}"></i><span class="lb">Count</span></div>`);
    const rc = receipt(ctx, 231, RY, RW, 930, title, b, { ruleY: 56 });
    // the key, on Board, at the left
    const kx = L, kw = 165, ky = 760, tb = t;
    const key = fill(kx, ky, 14, 14, F) + at(kx, ky + 24, kw, 20, `<span class="rt">In the Free edition.</span>`)
      + at(kx, ky + 60, kw, 16, `<span class="sc" style="color:${onTone(ctx, G.price, ground, 4.5)}">Seconds</span>`) + cap(kx, ky + 80, kw, 'A pair under its need. 4.5 for text, 3 for a ring.', `color:${tb.ink};font-size:13px`);
    return sheet(ctx, 'contents', ground, head(ctx, 'contents', `${UI_PAGES.length} pages. Wattle marks the 7 in the Free edition.`) + rc + key + (slot ? slotNote(L, 150, 165, SLOT_NOTES.name) : ''));
  },

  screen: (ctx) => screenPage(ctx, 'screen', 'light'),
  dark: (ctx) => screenPage(ctx, 'dark', 'dark'),

  // ---- 5 Colour roles: a price list on a receipt, a chip column beside it; a ratio under its need is struck and marked Seconds ----
  roles(ctx) {
    const Lt = ctx.roles.light, D = ctx.roles.dark, G = groundsOf(ctx), ground = G.board, t = tones(ctx, ground), tp = tones(ctx, G.paper), lead = leadOf(ctx, G.paper);
    const R_ = [['surface', 'Surface', 'text', 'surface', 'Text on it', 4.5], ['raised', 'Raised', 'text', 'raised', 'Text on it', 4.5], ['sunken', 'Sunken', 'text', 'sunken', 'Text on it', 4.5], ['text', 'Text', 'text', 'surface', 'On surface', 4.5], ['textSoft', 'Text soft', 'textSoft', 'surface', 'On surface', 4.5], ['quiet', 'Quiet', 'quiet', 'surface', 'On surface', 4.5], ['border', 'Edge', 'border', 'surface', 'Outline, 3', 3], ['divider', 'Divider', 'divider', 'surface', 'Hairline', 0], ['action', 'Action', 'actionLabel', 'action', 'Label on it', 4.5], ['actionHover', 'Action hover', 'actionLabel', 'actionHover', 'Label on it', 4.5], ['actionPressed', 'Action pressed', 'actionLabel', 'actionPressed', 'Label on it', 4.5], ['actionLabel', 'Action label', 'actionLabel', 'action', 'On action', 4.5], ['focus', 'Focus', 'focus', 'surface', 'Ring, 3', 3], ['disabledBg', 'Disabled fill', 'disabledText', 'disabledBg', 'Exempt', 0], ['disabledText', 'Disabled text', 'disabledText', 'disabledBg', 'Exempt', 0]];
    const RW = 472, RY = 134, LY = 176 - RY, LH = 52;
    let seconds_ = 0;
    const cell = (set, fg, bg, need) => {
      if (!need) return `<span class="lv" style="color:${tp.quiet}">none</span>`;
      const r = ctx.ratio(set[fg], set[bg]), fail = r < need;
      if (fail) seconds_++;
      return fail ? `<span style="display:inline-flex;flex-direction:column;align-items:flex-end;gap:2px"><span class="lv strike" data-contrast="demo">${ctx.fmt(r)} : 1</span><span data-contrast="demo">${seconds(ctx, G.paper)}</span></span>` : `<span class="lv">${ctx.fmt(r)} : 1</span>`;
    };
    let b = at(16, 12, RW - 32, 16, `<div class="ln" style="height:16px"><span class="lb">Role</span><i style="flex:1"></i><span class="lb" style="width:62px">Light</span><span class="lb" style="width:70px;text-align:right">Ratio</span><span class="lb" style="width:62px;margin-left:12px">Dark</span><span class="lb" style="width:70px;text-align:right">Ratio</span></div>`)
      + `<div class="a" style="left:16px;top:36px;width:${RW - 32}px;height:0;border-top:1px dashed ${tp.ink}"></div>`;
    let chips = at(538, 148, 112, 16, `<span class="lb" style="display:block">Light set</span>`) + at(650, 148, 112, 16, `<span class="lb" style="display:block">Dark set</span>`);
    R_.forEach(([k, name, fg, bg, nt, need], i) => {
      const y = LY + i * LH;
      b += at(16, y, RW - 32, LH, `<div class="ln" style="height:${LH}px;align-items:center"><span style="display:block"><span class="li" style="display:block;font-weight:600;line-height:18px">${name}</span><span class="wh" style="display:block">${nt}</span></span><i class="ld" style="border-color:${lead};margin-bottom:0"></i><span class="lv" style="width:62px">${roleHex(Lt, k)}</span><span style="width:70px;text-align:right">${cell(Lt, fg, bg, need)}</span><span class="lv" style="width:62px;margin-left:12px">${roleHex(D, k)}</span><span style="width:70px;text-align:right">${cell(D, fg, bg, need)}</span></div>`)
        + (i ? `<div class="a" style="left:16px;top:${y}px;width:${RW - 32}px;border-top:1px solid ${tp.hair}"></div>` : '');
      const cy = 176 + i * LH + 1;
      chips += fill(538, cy, 112, LH - 2, Lt[k], `box-shadow:0 0 0 1px ${t.hair}`) + fill(650, cy, 112, LH - 2, D[k], `box-shadow:0 0 0 1px ${t.hair}`);
    });
    const ty = LY + R_.length * LH + 6;
    b += dbl(16, ty, RW - 32, tp.ink) + at(16, ty + 12, RW - 32, 32, `<div class="ln" style="height:32px;align-items:center"><span class="li" style="font-weight:600">15 roles, 2 sets</span><i class="ld" style="border-color:${lead}"></i><span style="font:400 24px/28px var(--display);color:${onTone(ctx, G.price, G.paper, 4.5)}">${seconds_} Seconds</span></div>`)
      + at(16, ty + 52, RW - 32, null, `<div class="wh" style="line-height:14px">${ctx.esc(GRADE_NOTE)}</div>`);
    const rc = receipt(ctx, L, RY, RW, 930, null, b);
    const keyCard = pcard(ctx, 538, 972, 224, 92, { food: '', pad: 12, extra: at(12, 12, 100, 16, `<span class="m strike" data-contrast="demo">3.1 : 1</span>`) + at(12, 34, 100, 14, `<span data-contrast="demo">${seconds(ctx, G.paper)}</span>`) + at(12, 54, 200, 28, `<span class="wh" style="display:block;line-height:14px">Seconds: under its need, struck. Hairlines and disabled parts are exempt.</span>`) });
    return sheet(ctx, 'roles', ground, head(ctx, 'roles', 'Fifteen roles in each set. Each ratio is the role on the ground it sits on.') + rc + chips + keyCard + (hasColourGhost(ctx) ? '' : ''));
  },

  // ---- 6 Tints and pairs: a scale ticket for each ramp on the field, then pairs as portrait cards (the failing ones are Seconds) ----
  tints(ctx) {
    const G = groundsOf(ctx), F = fieldOf(ctx), ground = G.paper, W = ctx.weights, tp = tones(ctx, G.paper);
    const all = [...ctx.colours].filter((c) => c.role !== 'label').sort((a, b) => b.share - a.share);
    const seen = new Set(), cs = [];
    const add = (hex, c, name) => { const h = String(hex).toLowerCase(); if (seen.has(h)) return; seen.add(h); cs.push({ hex: String(hex).toUpperCase(), c, name }); };
    all.forEach((c) => add(c.hex, c, null)); add(ctx.roles.light.surface, null, 'Surface'); add(ctx.roles.light.text, null, 'Text');
    const nameOfC = (p) => (p.c ? cname(ctx, p.c) : p.name);
    const prim = cs.find((c) => c.hex.toLowerCase() === G.price.toLowerCase()) || cs[0], others = cs.filter((c) => c !== prim).slice(0, 3), ramps = [prim, ...others];
    const tix = ramps.map((p, i) => {
      const r = ctx.C.ramp(p.hex), ks = Object.keys(r), base = String(rampBase(p.hex)), rh = Math.min(40, Math.floor(408 / ks.length));
      const rows = ks.map((k, j) => at(12, 48 + j * rh, 141, rh, `<div class="ln" style="height:${rh}px;align-items:center;gap:6px"><i style="display:block;flex:none;width:28px;height:${rh - 10}px;background:${r[k]};box-shadow:0 0 0 1px ${tp.hair}"></i><span style="display:block;flex:none;width:28px"><span class="tk" style="display:block">${k}</span>${k === base ? `<span class="lb" style="display:block;font-size:10px;line-height:12px">base</span>` : ''}</span><i class="ld" style="border-color:${leadOf(ctx, G.paper)};margin-bottom:0"></i><span class="lv">${r[k].toUpperCase()}</span></div>`)).join('');
      return ticket(ctx, COLS[i], 150, 165, 464, nameOfC(p), '', [], { after: rows });
    }).join('');
    const legal = [], bad = [];
    cs.forEach((bg) => cs.forEach((fg) => { if (fg === bg) return; const r = ctx.ratio(fg.hex, bg.hex); (r >= 4.5 ? legal : bad).push({ fg, bg, r }); }));
    legal.sort((a, b) => b.r - a.r); bad.sort((a, b) => b.r - a.r);
    const sample = (p, fail, size) => `<span${fail ? ' data-contrast="demo"' : ''} style="display:block;font:${W.heading} ${size}px/${size + 4}px var(--display);letter-spacing:-.02em;color:${p.fg.hex};white-space:nowrap${fail ? ';text-decoration:line-through;text-decoration-thickness:2px' : ''}">${ctx.fmt(p.r)}</span><span${fail ? ' data-contrast="demo"' : ''} class="m" style="display:block;color:${p.fg.hex}">: 1</span>`;
    const pcard_ = (p, x, y, h, fail) => {
      const tb = tones(ctx, p.bg.hex), cl = `color:${tb.ink}`;
      return field(ctx, x, y, 112, h, p.bg.hex, at(10, 10, 96, 64, sample(p, fail, 40))
        + (fail ? at(10, 74, 96, 12, `<span class="sc" style="${cl}">Seconds</span>`) + (p.r >= 3 ? at(10, 88, 96, 14, `<span style="font:400 11px/14px var(--body);${cl}">24 px and up</span>`) : '') : '')
        + at(10, h - 36, 96, 30, `<div style="font:400 11px/15px var(--body);${cl};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${nameOfC(p.fg)}</div><div style="font:400 11px/15px var(--body);${cl};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">on ${nameOfC(p.bg)}</div>`), `box-shadow:0 0 0 1px ${tp.hair}`);
    };
    const pstep = (CW - 112) / 5;
    let out = lb(L, 660, 400, 'Pairs in: 4.5 : 1 or more');
    legal.slice(0, 6).forEach((p, i) => { out += pcard_(p, L + i * pstep, 682, 200, false); });
    const need = 6, row2 = bad.slice(0, need), extra = need - row2.length;
    let out2 = '';
    if (row2.length) {
      out2 += lb(L, 884, 500, extra ? 'Pairs in, the next best' : 'Seconds: never set as text');
      row2.forEach((p, i) => { out2 += pcard_(p, L + i * pstep, 906, 150, true); });
      legal.slice(6, 6 + extra).forEach((p, i) => { out2 += pcard_(p, L + (row2.length + i) * pstep, 906, 150, false); });
    }
    const note = hasColourGhost(ctx) ? slotNote(L, 1062, CW, SLOT_NOTES.colour) : '';
    return sheet(ctx, 'tints', ground, bandRows(ctx, 1, 6) + head(ctx, 'tints', 'A ticket for each ramp, then text on each ground.') + tix + out + out2 + note);
  },

  // ---- 7 Type: the display face on the field, the body face on a band, every step at true size on shelves, each a price card ----
  type(ctx) {
    const G = groundsOf(ctx), F = fieldOf(ctx), ground = G.paper, B = ctx.brand, W = ctx.weights, E = ctx.esc, tf = tones(ctx, F), tp = tones(ctx, G.paper), M = measure(ctx);
    const steps = [...ctx.uiType].sort((a, b) => b.size - a.size);
    const words = { headline: 'Nothing matches &quot;serif&quot;', title: 'Organisation profile', 'title-s': 'Discard your changes?', control: 'Save changes', body: 'Your edits to Contact email haven&#39;t been saved.', label: 'Contact email', caption: 'Shown on invoices and emails.' };
    const raw = { headline: 'Nothing matches "serif"', title: 'Organisation profile', 'title-s': 'Discard your changes?', control: 'Save changes', body: "Your edits to Contact email haven't been saved.", label: 'Contact email', caption: 'Shown on invoices and emails.' };
    const wt = (s) => (s.face === 'display' ? W.heading : s.weight);
    // the display face's name on the field, fitted to the measure (cap 140), baseline y 318
    const dn = fontName(B.fonts.display), dsize = Math.max(48, M.fit(dn, CW, 140, -0.02));
    const dBase = faceTop(ctx, 'display', 318, dsize, dsize);
    const hero = field(ctx, 0, 134, 794, 258, F, at(L, dBase - 134, CW, dsize, E(dn), { cls: 'd', style: `font-size:${n1(dsize)}px;line-height:1;color:${tf.ink}` })
      + at(L, faceTop(ctx, 'body', 362, 15, 20) - 134, 400, 20, `<span style="font:400 15px/20px var(--body);color:${tf.ink}">Headings, titles and every price.</span>`)
      + at(R - 300, 362 - 134 - 14, 300, 16, `<span class="m" style="display:block;text-align:right;color:${tf.ink}">--ff-display  ${W.heading}</span>`));
    // the body band, Paper, y 392 to 500
    const bn = fontName(B.fonts.body), bw = B.fonts.body.weights.join('  ');
    const band = fill(0, 392, 794, 108, G.paper) + at(L, faceTop(ctx, 'body', 468, 64, 64), 360, 64, `<span style="font:${W.regular} 64px/64px var(--body);letter-spacing:-.02em;color:${tp.ink};white-space:nowrap">${E(bn)}</span>`)
      + at(414, 410, 348, 20, `<span style="font:400 13px/18px var(--body);color:${tp.ink}">Reading, labels and buttons.</span>`) + at(414, 432, 348, 16, `<span class="m">--ff-body  ${bw}</span>`)
      + at(414, 458, 348, 24, `<span style="font:${W.regular} 20px/24px var(--body);font-variant-numeric:tabular-nums;color:${tp.ink};letter-spacing:.02em">0123456789</span>`);
    // the shelves: one Paper price card per step, largest first, packed greedily into shelves with an 18 px gap, each shelf widened so it runs x 48 to 762
    const wash = mix(G.paper, G.board, 0.06), pt = onTone(ctx, G.price, G.paper, 4.5);
    const natural = steps.map((s) => {
      const tw = s.face === 'display' ? M.width(raw[s.token] || s.use, s.size, -0.01) : bodyWidth(ctx, raw[s.token] || s.use, s.size, wt(s)), pw = M.width(String(s.size), 28, 0);
      const gw = bodyWidth(ctx, s.use, 13, W.regular), dw = monoW(`fs-${s.token}  ${s.size}/${s.line}  ${wt(s)}`, 12);
      return { s, w: Math.min(CW, Math.max(tw + 20 + pw, gw, dw) + 32), pw };
    });
    let shelves = [], cur = [], cw = 0;
    natural.forEach((c) => { const add = c.w + (cur.length ? 18 : 0); if (cur.length && cw + add > CW) { shelves.push(cur); cur = []; cw = 0; } cur.push(c); cw += c.w + (cur.length > 1 ? 18 : 0); });
    if (cur.length) shelves.push(cur);
    let grower = true;
    const heights = () => shelves.map((sh) => Math.max(...sh.map((c) => c.s.line + (grower ? 76 : 58))));
    let hs = heights(), gap = 24;
    const top0 = 524, target = 1048;
    if (top0 + hs.reduce((a, b) => a + b, 0) + (shelves.length - 1) * gap > target) { grower = false; hs = heights(); }
    let surplus = target - (top0 + hs.reduce((a, b) => a + b, 0) + (shelves.length - 1) * gap), extraPad = 0;
    if (surplus > 0 && shelves.length > 1) { const add = Math.min(56 - 24, surplus / (shelves.length - 1)); gap += add; surplus -= add * (shelves.length - 1); }
    if (surplus > 0) extraPad = surplus / shelves.length;
    let out = fill(0, 500, 794, 580, wash), y = top0;
    shelves.forEach((sh, k) => {
      const free = CW - (sh.length - 1) * 18, sum = sh.reduce((a, c) => a + c.w, 0), H = hs[k] + extraPad;
      let x = L;
      sh.forEach((c) => {
        const w = c.w * free / sum, s = c.s, h = s.line + (grower ? 76 : 58) + extraPad, cy = y + H - h;
        const face = `font:${wt(s)} ${s.size}px/${s.line}px var(--${s.face === 'display' ? 'display' : 'body'});${s.face === 'display' ? 'letter-spacing:-.01em;' : ''}color:${tp.ink};white-space:nowrap`;
        out += pc(ctx, x, cy, w, h, at(16, 16, w - 32 - c.pw - 12, s.line, `<span style="${face};display:block;overflow:hidden;text-overflow:ellipsis">${words[s.token] || E(s.use)}</span>`)
          + at(w - 16 - c.pw - 4, 16, c.pw + 4, 32, `<span style="font:400 28px/32px var(--display);color:${pt};display:block;text-align:right">${s.size}</span>`)
          + (grower ? at(16, 16 + s.line + 8, w - 32, 18, `<span style="font:400 13px/18px var(--body);color:${tp.ink};white-space:nowrap;display:block;overflow:hidden;text-overflow:ellipsis">${E(s.use)}</span>`) : '')
          + at(16, 16 + s.line + (grower ? 30 : 8), w - 32, 16, `<span class="m" style="white-space:pre">fs-${s.token}  ${s.size}/${s.line}  ${wt(s)}</span>`), G.paper);
        x += w + 18;
      });
      out += hr(L, y + H, CW, tp.ink, 1);
      y += H + gap;
    });
    return sheet(ctx, 'type', ground, hero + band + out + head(ctx, 'type', 'Every step at its true size, in the screen\'s own words. The price is the size.'));
  },
};
