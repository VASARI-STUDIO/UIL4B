// Theme 37, Market Day: pages 1 to 7 of the UI style guide (cover, contents, screen, dark, colour roles, tints and pairs, type), A4 portrait (794 x 1123), as a stall's price cards.
// The device: each part of the screen stands on a 1 px counter rule with a Paper card above it (role in the display face, token in mono, where it lands in the body face), a pair
// under its contrast need is marked "Seconds" (the book's word for don't), and the foot is a year strip: twelve month initials on a Wattle band with the release month filled.
// The pages draw the engine's real components (componentsCss and the tokens, scoped to `.ui` inside `.pg.mg`). `.pg.mg` is used instead of `.pg.md` on purpose: the brand pages'
// reset (`.pg.md :where(div,span){padding:0}`) would strip the components' padding.
import { rampBase } from '../../engine/color.js';
import { tokensCss } from '../../engine/tokens.js';
import { componentsCss } from '../../engine/components.js';
import { GRADE_NOTE, fontName } from '../../engine/styleguide.js';
import { css as kitCss, groundsOf, tones, varsOf, onTone, pad, at, hr, vr, fill, field, measure, n1, MONTHS, nameOf, isGhost, mix } from './kit.js';
import { UI_PAGES, NAMES, SHOWS, CREDIT, uiOrder } from './guide-helpers.js';

export const L = 48, R = 762, CW = 714, BY = 996, BH = 84; // the band's top and height; content ends by y 984
const SW = 1024, SH = 900; // the screen is built at 1024 wide and drawn scaled
const standIn = (ctx) => ctx.edition === 'slot' && !nameOf(ctx);
export const washOf = (ctx) => { const G = groundsOf(ctx); return mix(G.paper, G.board, 0.13); };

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
.pg.mg .ph-c{border:0;padding:0;background:none;color:var(--quiet);font:inherit;letter-spacing:0;text-transform:none;font-style:italic}
.pg.mg .ghostval{color:${G.board};font-style:italic}`;
}

// ---- the page: ground, body, the year strip band, the foot ----
export const place = (ctx, id) => uiOrder(ctx).indexOf(id) + 1;
// the release month, read from the version line ("Version 1.0, December 2026."); December when there is none
function releaseMonth(ctx) {
  const m = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i.exec(String(ctx.versionLine || ''));
  return m ? ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m[1].toLowerCase()) + 1 : 12;
}
// y 996 to 1123: the Wattle band (twelve initials with the release month filled, the page's name, its place in the list) and the foot
function band(ctx, id, ground) {
  const G = groundsOf(ctx), tw = tones(ctx, G.wattle), t = tones(ctx, ground), n = place(ctx, id), N = uiOrder(ctx).length, rm = releaseMonth(ctx), free = !!ctx.skeleton, E = ctx.esc;
  const step = CW / 12;
  const inner = MONTHS.map((m, i) => {
    const on = i + 1 === rm;
    return on ? at(L + i * step + step / 2 - 12, 10, 24, 20, `<span class="lb" style="display:block;text-align:center;line-height:20px;background:${tw.ink};color:${G.wattle}">${m}</span>`)
      : at(L + i * step, 12, step, 16, `<span class="lb" style="display:block;text-align:center">${m}</span>`);
  }).join('') + hr(L, 38, CW, tw.hair, 1)
    + at(L, 44, 470, 34, `<span class="h2" style="font-size:26px;line-height:34px;white-space:nowrap">${NAMES[id]}</span>`)
    + at(R - 200, 52, 200, 16, `<span class="m" style="display:block;text-align:right">${n} of ${N}</span>`);
  const name = nameOf(ctx);
  const brand = free ? CREDIT : name ? `${E(name)}. UI style guide.` : 'UI style guide';
  return field(ctx, 0, BY, 794, BH, G.wattle, inner)
    + hr(L, 1085, CW, t.hair) + at(L, 1096, 420, 16, `<span class="ft" style="color:${t.ink}">${brand}</span>`)
    + at(R - 100, 1096, 100, 16, `<span class="m" style="color:${t.ink};font-size:11px;display:block;text-align:right">${pad(n)}</span>`);
}
export function sheet(ctx, id, ground, body, over = '') {
  return `<section class="pg mg" data-page="${id}" style="${varsOf(tones(ctx, ground))}">${body}${band(ctx, id, ground)}${over}</section>`;
}
// the head of a page: its name in display, one line under it, a 2 px rule
export const head = (ctx, id, sub) => at(L, 32, CW, 44, `<h1 class="h1" style="font-size:38px;line-height:44px">${NAMES[id]}</h1>`)
  + at(L, 78, CW, 18, `<span class="cap" style="display:block;color:var(--quiet);white-space:nowrap">${sub}</span>`) + hr(L, 104, CW, 'var(--ink)', 2);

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
// a price card: the ground is Paper unless `bg` says otherwise; its parts are placed from its own top left
export function pc(ctx, x, y, w, h, inner, bg, extra = '') {
  const b = bg || groundsOf(ctx).paper;
  return at(x, y, w, h, inner, { cls: 'pc', style: `background:${b};${varsOf(tones(ctx, b))};${extra}` });
}
// the stall's word for a pair that fails
export const seconds = (ctx, ground) => `<span class="sc" style="color:${onTone(ctx, groundsOf(ctx).price, ground, 4.5)}">Seconds</span>`;
// a colour's name, or its ghost when the project has not named it (one slotNote per page explains)
export const cname = (ctx, c) => (isGhost(ctx, c.name) ? `<span class="ph-c">${ctx.esc(String(ctx.real ? ctx.real(c.name) : c.name) || 'Your colour')}</span>` : ctx.esc(c.name));
export const slotNote = (ctx, path, lead = '') => {
  const en = ctx.placeholders && ctx.placeholders.entries.find((x) => x.path === path);
  return en ? `<div class="nt">${lead}${ctx.esc(en.what)} ${ctx.esc(en.length)}.${en.example ? ` Example: ${ctx.esc(en.example)}.` : ''}</div>` : '';
};
// the width of a line in the body face (for fitting a label at a zoom)
export function bodyWidth(ctx, s, size, weight) {
  try {
    const face = ctx.faces.find((f) => f.role === 'body' && f.style !== 'italic' && f.weight === weight) || ctx.faces.find((f) => f.role === 'body'), font = ctx.loadFont(face.stem), upm = font.unitsPerEm;
    return [...String(s)].reduce((a, ch) => a + font.charToGlyph(ch).advanceWidth * size / upm, 0);
  } catch (e) { return String(s).length * size * 0.62; }
}

// ---- the screen: the Organisation profile, built at 1024 x 900 and drawn scaled ----
function screenHtml(ctx, mode, uid) {
  const ui = ctx.ui, E = ctx.esc, name = nameOf(ctx), slot = standIn(ctx), Lt = ctx.roles.light;
  const links = ['Profile', 'Notifications', 'Security'].map((t, i) => `<a class="ui-link" href="#"${i === 0 ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  const fld = (id, label, value, { help, state, ghostv } = {}) => `<div class="ui-field"><label class="ui-label" for="${id}">${label}</label><div style="position:relative"><input class="ui-input${state ? ' is-' + state : ''}" id="${id}" type="text" value="${value}" readonly tabindex="-1"${ghostv ? ' style="font-style:italic"' : ''}${help ? ` aria-describedby="${id}-m"` : ''}></div>${help ? `<p class="ui-help" id="${id}-m">${help}</p>` : ''}</div>`;
  // a slot edition has no logo yet: a ghost wordmark of about 120 x 32 stands in its place
  const logo = slot ? `<span class="ui-display" style="display:inline-flex;align-items:center;width:120px;height:32px;font-size:22px;color:var(--quiet);font-style:italic">Your logo</span>` : `<strong class="ui-display" style="font-size:22px">${E(name)}</strong>`;
  return `<div class="ui" data-theme="${mode}" style="width:${SW}px;height:${SH}px;position:relative;overflow:hidden"><nav class="ui-topbar" aria-label="Main" style="padding:0 32px">${logo}<div class="ui-topbar__links">${links}</div></nav>
<div style="position:relative;display:grid;grid-template-columns:560px 1fr;column-gap:64px;padding:64px 64px 0">
<div><h1 class="ui-display" style="margin:0;font-size:var(--fs-headline);line-height:var(--lh-headline)">Organisation profile</h1><div style="margin-top:20px">${ui.alert('info', 'Changes apply to every page.')}</div>
<div style="margin-top:44px;display:flex;flex-direction:column;gap:36px">${fld(`${uid}-o`, 'Organisation name', slot ? 'Your name' : E(name), { state: 'focus', ghostv: slot })}${fld(`${uid}-e`, 'Contact email', 'name@example.com')}${fld(`${uid}-w`, 'Website', '', { help: 'Shown on invoices and emails.' })}</div>
<div style="margin-top:48px;display:flex;gap:12px;align-items:flex-start">${ui.btn('Save changes')}${ui.btn('Cancel', { variant: 'secondary' })}</div></div>
<div style="display:flex;flex-direction:column;gap:16px;padding-top:8px">${ui.alert('success', 'Profile saved.')}${ui.alert('warning', 'Your session ends in 5 minutes.')}${ui.alert('danger', "We couldn't save. Check your connection and try again.")}</div></div>
<div style="position:absolute;left:64px;bottom:40px">${ui.toast('Organisation profile saved.')}</div></div>`;
}
// the screen at a scale, at (x, y) with a hairline round it; `crop` is the height in screen px that shows
export const screenAt = (ctx, mode, uid, x, y, s, crop = SH, ring = true) => `<div class="a" style="left:${n1(x)}px;top:${n1(y)}px;width:${n1(SW * s)}px;height:${n1(crop * s)}px;overflow:hidden;${ring ? `box-shadow:0 0 0 1px ${mode === 'dark' ? tones(ctx, ctx.roles.dark.surface).hair : tones(ctx, ctx.roles.light.surface).hair}` : ''}"><div class="gs-in" style="width:${SW}px;height:${SH}px;transform:scale(${s.toFixed(5)})">${screenHtml(ctx, mode, uid)}</div></div>`;

// ---- eight parts of the screen, each a card on the counter under it ----
// dot: where the pin sits on the screen at 1024 wide
const MARKS = [
  ['Surface', 'surface', [640, 10], 'The page ground'], ['Text soft', 'textSoft', [1000, 28], 'Top bar links'], ['Danger', 'danger', [992, 280], 'Alert and error edge'], ['Focus', 'focus', [624, 312], 'Ring on the field'],
  ['Edge', 'border', [636, 416], 'Field outline'], ['Text', 'text', [440, 143], 'Headings and body'], ['Quiet', 'quiet', [276, 556], 'Help text'], ['Action', 'action', [58, 606], 'Primary button fill'],
];
function screenPage(ctx, id, mode) {
  const dark = mode === 'dark', ground = dark ? ctx.roles.dark.surface : washOf(ctx), set = ctx.roles[mode], s = CW / SW, Y = 116, t = tones(ctx, ground);
  const sub = dark ? 'The same screen in the dark set, in the same frame as the light one.' : 'The Organisation profile, drawn from the kit\'s own tokens. Each pin is a role.';
  const pins = MARKS.map(([, , d], i) => at(L + d[0] * s - 10, Y + d[1] * s - 10, 20, 20, mk(i + 1))).join('');
  const cardBg = dark ? ctx.roles.dark.raised : groundsOf(ctx).paper, CWd = 165, CH = 88, y0 = Y + SH * s + 28;
  const cards = MARKS.map(([name, key, , lands], i) => {
    const col = i % 4, r = Math.floor(i / 4), x = L + col * (CWd + 18), y = y0 + r * (CH + 14), hex = roleHex(set, key), bc = ctx.colours.find((c) => c.hex.toLowerCase() === hex.toLowerCase());
    const tb = tones(ctx, cardBg);
    return pc(ctx, x, y, CWd, CH, at(10, 10, 22, 20, mk(i + 1)) + at(38, 10, CWd - 48, 20, `<span class="rt">${name}</span>`) + at(10, 36, CWd - 20, 16, `<span class="tk">${hex}</span>`)
      + at(10, 54, CWd - 20, 16, `<span class="wh" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${lands}${bc ? ` &middot; ${cname(ctx, bc)}` : ''}</span>`)
      + fill(CWd - 34, 38, 24, 14, set[key], `box-shadow:0 0 0 1px ${tb.hair}`), cardBg) + hr(x, y + CH, CWd, t.ink, 1);
  }).join('');
  const note = [standIn(ctx) ? '<div class="nt">Your logo, SVG. Example: the wordmark.</div>' : '', slotNote(ctx, 'colours.0.name', 'Colour names: ')].filter(Boolean).join('');
  return sheet(ctx, id, ground, head(ctx, id, sub) + screenAt(ctx, mode, `mg-${id}`, L, Y, s) + pins + cards + at(L, y0 + 2 * (CH + 14) + 2, CW, null, note));
}

// ---- the pages ----
export const pages = {
  // ---- 1 Cover: the name at the full measure, the screen bleeding off the right edge, four facts on a counter ----
  cover(ctx) {
    const G = groundsOf(ctx), M = measure(ctx), N = UI_PAGES.length, slot = standIn(ctx), nm = ctx.esc(slot ? 'Your name' : nameOf(ctx)), ver = String(ctx.versionLine || 'Version 1.0, December 2026');
    const size = Math.max(64, Math.min(150, M.fit(slot ? 'Your name' : nameOf(ctx), CW, 150, -0.02))), top = 84, y1 = top + size + 14, s = 0.64;
    const facts = [['Pages', ctx.skeleton ? `${uiOrder(ctx).length} of ${N}` : `${N}`], ['Sets', 'Light and dark'], ['Size', 'A4 portrait'], ['Version', ctx.esc(ver.replace(/^Version\s+/, '').replace(/\.$/, ''))]]
      .map(([l, v], i) => lb(L, 704 + i * 62, 120, l) + at(L, 722 + i * 62, 230, 34, `<span class="m" style="white-space:normal;display:block">${v}</span>`) + hr(L, 758 + i * 62 - 4, 230, 'var(--hair)', 1)).join('');
    return sheet(ctx, 'cover', G.paper, lb(L, 36, 400, 'UI style guide') + hr(L, 60, CW, 'var(--ink)', 2)
      + at(L, top, CW, size * 1.05, nm, { cls: 'd', style: `font-size:${n1(size)}px;${slot ? 'color:var(--soft)' : ''}` })
      + at(L, y1, 300, 56, '<h1 class="h1" style="font-size:44px;line-height:48px">UI style guide</h1>')
      + at(L, y1 + 104, 240, null, '<div class="b" style="font-size:15px;line-height:22px">Colour, type and components, drawn as the interface ships them. Every part is the kit\'s own tokens.</div>')
      + at(L, y1 + 202, 240, null, [slot ? '<div class="nt">Your brand name. 1 to 3 words. Example: Margin.</div><div class="nt" style="margin-top:8px">Your logo, SVG. Example: the wordmark.</div>' : ''].join(''))
      + hr(L, 700, 230, 'var(--ink)', 2) + facts.replace(hr(L, 758 + 3 * 62 - 4, 230, 'var(--hair)', 1), '')
      + screenAt(ctx, 'light', 'mg-cover', 306, 372, s, 900));
  },

  // ---- 2 Contents: the chalkboard, thirteen names in display, the Free seven marked with a Wattle chip ----
  contents(ctx) {
    const G = groundsOf(ctx), ground = G.board, t = tones(ctx, ground), Y = 124, RH = 50, free = new Set(['cover', 'screen', 'roles', 'type', 'buttons', 'fields', 'handoff']);
    const rows = UI_PAGES.map((id, i) => {
      const y = Y + i * RH;
      return hr(L, y, CW, i ? 'var(--hair)' : 'var(--ink)', i ? 1 : 2) + at(L, y + 17, 40, 16, `<span class="m q">${pad(i + 1)}</span>`)
        + at(L + 56, y + 9, 260, 32, `<span class="h2" style="font-size:24px;line-height:32px;white-space:nowrap">${NAMES[id]}</span>`)
        + at(L + 330, y + 16, 330, 18, `<span class="cap" style="color:var(--quiet);white-space:nowrap">${SHOWS[id]}</span>`)
        + (free.has(id) ? fill(R - 12, y + 19, 12, 12, G.wattle) : '');
    }).join('') + hr(L, Y + UI_PAGES.length * RH, CW, 'var(--ink)', 2);
    const ky = Y + UI_PAGES.length * RH + 28, kw = 222;
    const key = [[fill(0, 0, 14, 14, G.wattle).replace('class="a"', 'class="a" data-k="1"'), 'In the Free edition', 'The Free edition draws these seven pages in full.'],
      [`<span class="sc" style="color:${onTone(ctx, G.price, ground, 4.5)}">Seconds</span>`, 'A pair under its need', 'Marked Seconds: under 4.5 for text, 3 for an outline or ring.'],
      [`<span class="pcmini" style="display:block;width:44px;height:26px;background:${G.paper}"></span>`, 'A part, on a card', 'Role, token, and where it lands, standing on a counter rule.']]
      .map(([mark, title, txt], i) => at(L + i * (kw + 24), ky, kw, 28, mark) + at(L + i * (kw + 24), ky + 38, kw, 20, `<span class="rt">${title}</span>`) + cap(L + i * (kw + 24), ky + 60, kw, txt, 'color:var(--quiet);font-size:12px;line-height:17px')).join('');
    return sheet(ctx, 'contents', ground, head(ctx, 'contents', `${UI_PAGES.length} pages. The Free edition draws seven of them.`) + rows + key);
  },

  screen: (ctx) => screenPage(ctx, 'screen', 'light'),
  dark: (ctx) => screenPage(ctx, 'dark', 'dark'),

  // ---- 5 Colour roles: a price list, one row a role, hex and ratio set at the right like prices; a ratio under its need is Seconds ----
  roles(ctx) {
    const Lt = ctx.roles.light, D = ctx.roles.dark, G = groundsOf(ctx), ground = G.paper, t = tones(ctx, ground), RH = 48, Y0 = 118;
    const R_ = [['surface', 'Surface', 'text', 'surface', 'Text on it', 4.5], ['raised', 'Raised', 'text', 'raised', 'Text on it', 4.5], ['sunken', 'Sunken', 'text', 'sunken', 'Text on it', 4.5], ['text', 'Text', 'text', 'surface', 'On surface', 4.5], ['textSoft', 'Text soft', 'textSoft', 'surface', 'On surface', 4.5], ['quiet', 'Quiet', 'quiet', 'surface', 'On surface', 4.5], ['border', 'Edge', 'border', 'surface', 'Outline, 3', 3], ['divider', 'Divider', 'divider', 'surface', 'Hairline', 0], ['action', 'Action', 'actionLabel', 'action', 'Label on it', 4.5], ['actionHover', 'Action hover', 'actionLabel', 'actionHover', 'Label on it', 4.5], ['actionPressed', 'Action pressed', 'actionLabel', 'actionPressed', 'Label on it', 4.5], ['actionLabel', 'Action label', 'actionLabel', 'action', 'On action', 4.5], ['focus', 'Focus', 'focus', 'surface', 'Ring, 3', 3], ['disabledBg', 'Disabled fill', 'disabledText', 'disabledBg', 'Exempt', 0], ['disabledText', 'Disabled text', 'disabledText', 'disabledBg', 'Exempt', 0]];
    const cx = { lc: 232, lh: 266, lr: 346, dc: 452, dh: 486, dr: 566 }; // light chip, hex, ratio; dark chip, hex, ratio (ratio boxes end at lr + 74 and dr + 74 + 122)
    let out = lb(cx.lc, Y0 + 8, 100, 'Light set') + lb(cx.lr, Y0 + 8, 82, 'Ratio', 'right') + lb(cx.dc, Y0 + 8, 100, 'Dark set') + lb(R - 90, Y0 + 8, 90, 'Ratio', 'right') + lb(L, Y0 + 8, 120, 'Role') + hr(L, Y0 + 30, CW, 'var(--ink)', 2);
    const ratioCell = (set, fg, bg, need, x, w, y, mode) => {
      const r = ctx.ratio(set[fg], set[bg]), fail = need && r < need, txt = `${ctx.fmt(r)} : 1`;
      if (!need) return at(x, y + 14, w, 16, `<span class="m q" style="display:block;text-align:right">none</span>`);
      return fail ? at(x, y + 6, w, 16, `<span class="m strike" data-contrast="demo" style="display:block;text-align:right">${txt}</span>`) + at(x, y + 25, w, 12, `<span data-contrast="demo" style="display:block;text-align:right">${seconds(ctx, ground)}</span>`)
        : at(x, y + 14, w, 16, `<span class="m" style="display:block;text-align:right">${txt}</span>`);
    };
    R_.forEach(([k, name, fg, bg, nt, need], i) => {
      const y = Y0 + 32 + i * RH;
      out += (i ? hr(L, y, CW, 'var(--hair)', 1) : '')
        + at(L, y + 6, 180, 20, `<span class="b" style="font-weight:600;font-size:14px;line-height:20px">${name}</span>`) + at(L, y + 27, 180, 16, `<span class="wh">${nt}</span>`)
        + at(L + 124, y + 22, cx.lc - L - 136, 0, '', { style: 'border-top:1px dotted var(--quiet)' })
        + fill(cx.lc, y + 10, 28, 28, Lt[k], `box-shadow:0 0 0 1px ${t.hair}`) + mono(cx.lh, y + 16, 76, roleHex(Lt, k), 'left', 'm')
        + fill(cx.dc, y + 10, 28, 28, D[k], `box-shadow:0 0 0 1px ${t.hair}`) + mono(cx.dh, y + 16, 76, roleHex(D, k), 'left', 'm');
      // the ratios sit at the right as prices do: the light set's before the dark chips, the dark set's at the margin
      out += ratioCell(Lt, fg, bg, need, cx.lr, 82, y, 'light') + ratioCell(D, fg, bg, need, cx.dr + 104, R - cx.dr - 104, y, 'dark');
    });
    const ey = Y0 + 32 + R_.length * RH;
    out += hr(L, ey, CW, 'var(--ink)', 2) + at(L, ey + 14, CW, null, `<div class="cap" style="font-size:12px;line-height:17px">${ctx.esc(GRADE_NOTE)} A ratio marked Seconds is under its need: 4.5 for text, 3 for an outline or ring. Hairlines and disabled parts are exempt.</div>`)
      + at(L, ey + 66, CW, null, slotNote(ctx, 'colours.0.name', 'Colour names: '));
    return sheet(ctx, 'roles', ground, head(ctx, 'roles', 'Fifteen roles in each set. The ratio is the role against the ground it sits on.') + out);
  },

  // ---- 6 Tints and pairs: a weigh ticket for each ramp, then the pairs as price cards (the failing ones are Seconds) ----
  tints(ctx) {
    const G = groundsOf(ctx), ground = washOf(ctx), E = ctx.esc, W = ctx.weights, t = tones(ctx, ground);
    const all = [...ctx.colours].filter((c) => c.role !== 'label').sort((a, b) => b.share - a.share);
    const seen = new Set(), cs = [];
    const add = (hex, c, name) => { const h = String(hex).toLowerCase(); if (seen.has(h)) return; seen.add(h); cs.push({ hex: String(hex).toUpperCase(), c, name }); };
    all.forEach((c) => add(c.hex, c, null)); add(ctx.roles.light.surface, null, 'Surface'); add(ctx.roles.light.text, null, 'Text');
    const nameOfC = (p) => (p.c ? cname(ctx, p.c) : p.name);
    const prim = cs.find((c) => c.hex.toLowerCase() === G.price.toLowerCase()) || cs[0], others = cs.filter((c) => c !== prim).slice(0, 3), ramps = [prim, ...others];
    const TH = 92;
    const tickets = ramps.map((p, i) => {
      const y = 116 + i * (TH + 10), r = ctx.C.ramp(p.hex), ks = Object.keys(r), w = 480 / ks.length, base = String(rampBase(p.hex));
      return pc(ctx, L, y, CW, TH, at(14, 12, 170, 22, `<span class="rt" style="display:block;overflow:hidden;text-overflow:ellipsis">${nameOfC(p)}</span>`) + at(14, 36, 170, 16, `<span class="tk">${p.hex}</span>`)
        + at(14, 56, 170, 16, `<span class="wh">${i ? 'Ramp' : 'Primary ramp'}, ${ks.length} steps</span>`)
        + ks.map((k, j) => fill(204 + j * w, 14, w, 44, r[k]) + at(204 + j * w, 64, w, 14, `<span class="tk" style="display:block;font-size:9px;line-height:14px;text-align:center${k === base ? ';font-weight:700' : ''}">${k}${k === base ? '*' : ''}</span>`)).join('')
        + vr(190, 12, TH - 24, t.hair), groundsOf(ctx).paper);
    }).join('');
    const legal = [], bad = [];
    cs.forEach((bg) => cs.forEach((fg) => { if (fg === bg) return; const r = ctx.ratio(fg.hex, bg.hex); (r >= 4.5 ? legal : bad).push({ fg, bg, r }); }));
    legal.sort((a, b) => b.r - a.r); bad.sort((a, b) => b.r - a.r);
    const PW = 165, PH = 100, card = (p, x, y, fail) => {
      const tb = tones(ctx, p.bg.hex), nm = (n) => `<div class="cap" style="font-size:12px;line-height:15px;color:${tb.ink};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${n}</div>`;
      return field(ctx, x, y, PW, PH, p.bg.hex, `<span${fail ? ' data-contrast="demo"' : ''} style="position:absolute;left:12px;top:8px;font:${W.heading} 40px/1 var(--display);letter-spacing:-.02em;color:${p.fg.hex}">Aa</span>`
        + at(82, 14, 76, 16, `<span class="m${fail ? ' strike' : ''}" style="display:block"${fail ? ' data-contrast="demo"' : ''}>${ctx.fmt(p.r)} : 1</span>`) + (fail ? at(82, 34, 76, 12, `<span data-contrast="demo">${seconds(ctx, p.bg.hex)}</span>`) : '')
        + at(12, 62, PW - 24, 32, nm(nameOfC(p.fg)) + nm(`on ${nameOfC(p.bg)}`)), `box-shadow:0 0 0 1px ${t.hair}`);
    };
    let y = 116 + 4 * (TH + 10) + 6, out = sec(L, y, CW, 'Pairs in', '4.5 : 1 or more'); y += 30;
    legal.slice(0, 8).forEach((p, i) => { out += card(p, L + (i % 4) * 183, y + Math.floor(i / 4) * (PH + 12), false); });
    y += Math.ceil(Math.min(legal.length, 8) / 4) * (PH + 12) + 4;
    if (bad.length) { out += sec(L, y, CW, 'Seconds', 'never set as text'); y += 30; bad.slice(0, 4).forEach((p, i) => { out += card(p, L + i * 183, y, true); }); y += PH + 10; }
    out += at(L, Math.min(y, 944), CW, null, slotNote(ctx, 'colours.0.name', 'Colour names: '));
    return sheet(ctx, 'tints', ground, head(ctx, 'tints', 'A ticket for each ramp (* is the base), then each pair of colours on a card.') + tickets + out);
  },

  // ---- 7 Type: the largest step blown up as one card, then each step at its true size with its token at the left ----
  type(ctx) {
    const G = groundsOf(ctx), ground = G.paper, B = ctx.brand, W = ctx.weights, E = ctx.esc, t = tones(ctx, ground);
    const steps = [...ctx.uiType].sort((a, b) => b.size - a.size), N = steps.length, big = steps[0];
    const words = { headline: 'Nothing matches &quot;serif&quot;', title: 'Organisation profile', 'title-s': 'Discard your changes?', control: 'Save changes', body: 'Your edits to Contact email haven&#39;t been saved.', label: 'Contact email', caption: 'Shown on invoices and emails.' };
    const face = (s) => `font-size:${s.size}px;line-height:${s.line}px;font-weight:${s.face === 'display' ? W.heading : s.weight};font-family:var(--${s.face === 'display' ? 'display' : 'body'});${s.face === 'display' ? 'letter-spacing:-.01em;' : ''}`;
    const dTone = tones(ctx, G.board), hero = field(ctx, L, 116, 350, 164, G.board, at(18, 14, 300, 16, `<span class="lb">Display</span>`) + at(14, 30, 320, 84, `<span style="font:${W.heading} 84px/1 var(--display);letter-spacing:-.03em;white-space:nowrap;color:${dTone.ink}">Aa</span>`)
      + at(18, 118, 320, 20, `<span class="rt" style="color:${dTone.ink}">${E(fontName(B.fonts.display))}</span>`) + at(18, 140, 320, 16, `<span class="tk" style="color:${dTone.quiet}">${B.fonts.display.weights.join(', ')}</span>`));
    const bTone = tones(ctx, G.wattle), hero2 = field(ctx, L + 364, 116, 350, 164, G.wattle, at(18, 14, 300, 16, `<span class="lb">Body</span>`) + at(14, 30, 320, 84, `<span style="font:${W.regular} 84px/1 var(--body);letter-spacing:-.03em;white-space:nowrap">Aa</span>`)
      + at(18, 118, 320, 20, `<span class="rt" style="color:${bTone.ink}">${E(fontName(B.fonts.body))}</span>`) + at(18, 140, 320, 16, `<span class="tk" style="color:${bTone.ink}">${B.fonts.body.weights.join(', ')}</span>`));
    const top = 116 + 164 + 24, sum = steps.reduce((a, s) => a + s.line, 0), gap = Math.max(12, Math.min(44, Math.floor((BY - 12 - top - sum) / N)));
    let y = top; const rows = steps.map((s, i) => {
      const ry = y; y += s.line + gap;
      return hr(L, ry, CW, i ? 'var(--hair)' : 'var(--ink)', i ? 1 : 2)
        + at(L, ry + gap / 2 + Math.max(0, (s.line - 32) / 2), 130, 32, `<div class="tk">${s.token}</div><div class="tk q">${s.size} / ${s.line}</div>`)
        + at(L + 150, ry + gap / 2, CW - 150, s.line, `<div style="${face(s)}white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--ink)">${words[s.token] || E(s.use)}</div>`);
    }).join('') + hr(L, y, CW, 'var(--ink)', 2);
    return sheet(ctx, 'type', ground, head(ctx, 'type', 'Each step at its true size, in the screen\'s own words. Token, size and line height at the left.') + hero + hero2 + rows);
  },
};
