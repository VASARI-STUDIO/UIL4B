// Theme 37, Market Day: pages 8 to 13 of the UI style guide (buttons, fields, feedback, overlays, space, handoff), A4 portrait, drawn with the stall's shared parts from guide-a4.js:
// the Wattle field (fill only), the Paper price card, the scale ticket and the till receipt. Every state is the engine's own class (is-hover, is-pressed,
// is-focus, is-disabled, aria-invalid) on its real component, never a drawing of it. Contrast rule 1: a component sits only on its own set's surface, so each one is drawn on a box
// of `ctx.roles.light.surface` or `ctx.roles.dark.surface`, never on Paper, the field or Board.
import { tokensCss, tokenGroups, statusText } from '../../engine/tokens.js';
import { iconSet } from '../../engine/components.js';
import { fontName } from '../../engine/styleguide.js';
import { groundsOf, tones, onTone, at, hr, fill, field, n1, nameOf, pad } from './kit.js';
import { L, R, CW, COLS, fieldOf, bandRows, standIn, leadOf, faceTop, sheet, head, U, demo, lb, mono, cap, mk, roleHex, pc, pcard, ticket, receipt, rline, dbl, tearPath, slotNote, SLOT_NOTES, screenAt, bodyWidth } from './guide-a4.js';

// the engine's field, as the screen builds it
const fld = (id, lab, { value = '', help, error, state, disabled, kind = 'input', opts = [], ghost = false } = {}) => {
  const d = error ? ` aria-invalid="true" aria-describedby="${id}-m"` : help ? ` aria-describedby="${id}-m"` : '', dis = disabled ? ' disabled' : '';
  const c = `${kind === 'select' ? 'ui-select' : 'ui-input'}${state ? ' is-' + state : ''}`;
  const ctl = kind === 'select' ? `<select class="${c}" id="${id}"${dis}${d}>${opts.map((o) => `<option${o === value ? ' selected' : ''}>${o}</option>`).join('')}</select>`
    : `<input class="${c}" id="${id}" type="text" value="${value}" readonly tabindex="-1"${dis}${d}${ghost ? ' style="color:var(--quiet)"' : ''}>`;
  const m = error ? `<p class="ui-error" id="${id}-m">${error}</p>` : help ? `<p class="ui-help" id="${id}-m">${help}</p>` : '';
  return `<div class="ui-field">${lab ? `<label class="ui-label" for="${id}">${lab}</label>` : ''}${ctl}${m}</div>`;
};
const choice = (type, k) => {
  const a = k === 'on' ? ' checked' : k === 'disabled' ? ' disabled' : '', sw = type === 'switch';
  const cl = sw ? ` class="ui-switch${k === 'focus' ? ' is-focus' : ''}"` : k === 'focus' ? ' class="is-focus"' : '';
  const h = `<label class="ui-choice" style="min-height:44px"><input type="${sw ? 'checkbox' : type}"${sw ? ' role="switch"' : ''}${cl}${a} aria-label="${type}"></label>`;
  return k === 'disabled' ? demo(h) : h;
};
// a box of a set's own surface (the only ground a component is drawn on), with a hair ring
const surf = (ctx, mode, x, y, w, h, inner) => field(ctx, x, y, w, h, ctx.roles[mode].surface, inner, `box-shadow:0 0 0 1px ${tones(ctx, ctx.roles[mode].surface).hair}`);
// a section head inside a box: a caps label with a 2 px rule under it
const secIn = (ctx, ground, x, y, w, text, right = '') => hr(x, y + 22, w, tones(ctx, ground).ink, 2) + lb(x, y, w, text) + (right ? mono(x, y, w, right, 'right', 'tk') : '');
// a line of a ticket-like total: a label, a dotted leader and a Young Serif figure in the price tone
const totalLine = (ctx, x, y, w, label, fig, ground) => at(x, y, w, 32, `<div class="ln" style="height:32px;align-items:center"><span class="li" style="font-weight:600">${label}</span><i class="ld" style="border-color:${leadOf(ctx, ground)};margin-bottom:0"></i><span style="font:400 24px/28px var(--display);color:${onTone(ctx, groundsOf(ctx).price, ground, 4.5)}">${fig}</span></div>`);

export const pages2 = {
  // ---- 8 Buttons: the primary column. The primary at a zoom with its sizes on a counter and its ticket; the variants across the top, six state rows down ----
  buttons(ctx) {
    const Lt = ctx.roles.light, ui = ctx.ui, G = groundsOf(ctx), F = fieldOf(ctx), tf = tones(ctx, F), tp = tones(ctx, G.paper), ground = G.paper, tl = tones(ctx, Lt.surface);
    const ctl = ctx.uiType.find((x) => x.token === 'control') || { size: 16, line: 16, weight: 500 };
    const sp5 = (ctx.space.find((s) => s.token === 'space-5') || { px: 20 }).px;
    const bw = bodyWidth(ctx, 'Save changes', ctl.size, ctl.weight) + sp5 * 2 + 12, Z = Math.max(1.6, Math.min(2.5, 430 / bw));
    // the hero box: the primary at a zoom, then the sizes standing on one counter
    const sizes = [['Small', 36, { size: 'sm' }, 'Add'], ['Default', 44, {}, 'Add'], ['Large', 52, { size: 'lg' }, 'Add'], ['Icon left', 44, { iconLeft: 'plus' }, 'Add'], ['Icon only', 44, { size: 'icon', iconLeft: 'plus', attrs: 'aria-label="Add"' }, '']];
    const row = `<div style="display:flex;gap:20px;align-items:flex-start">${sizes.map(([n, h, o, lab]) => `<div style="display:flex;flex-direction:column"><div style="height:52px;display:flex;align-items:flex-end">${ui.btn(lab, o)}</div><span class="tk" style="margin-top:12px">${n.toLowerCase()}</span><span class="tk q">${h} px</span></div>`).join('')}</div>`;
    const hero = surf(ctx, 'light', L, 150, 524, 240, at(16, 14, 380, 110, U(ui.btn('Save changes'), 'light', `zoom:${n1(Z)}`), { style: 'overflow:hidden' })
      + mono(380, 16, 128, `primary, ${n1(Z)}x`, 'right', 'tk q') + at(16, 140, 492, 100, U(row)) + hr(16, 192, 492, tl.ink, 2));
    const tix = ticket(ctx, 597, 142, 165, 234, 'Primary', '.ui-btn', [['Height', '44 px'], ['Sides', `${sp5} px`], ['Corner', `${ctx.radius.button} px`], ['Label', `${ctl.size}/${ctl.line}, ${ctl.weight}`],
      ['Fill', roleHex(Lt, 'action')], ['Hover', roleHex(Lt, 'actionHover')], ['Pressed', roleHex(Lt, 'actionPressed')]], { edge: false });
    // the matrix, transposed: variants across (cards), six states down (rows of 92), buttons at 1:1 on the light surface; the state names stand in column 1 on the field
    const variants = [['Primary', 'primary', 'Save', 'Once per screen'], ['Secondary', 'secondary', 'Cancel', 'Beside the primary'], ['Quiet', 'quiet', 'Skip', 'Inside text'], ['Danger', 'danger', 'Discard', 'Throws work away']];
    const states = [['Default', 'is-default'], ['Hover', 'is-hover'], ['Pressed', 'is-pressed'], ['Focus', 'is-focus'], ['Disabled', 'is-disabled'], ['Pressed with focus', 'is-pressed is-focus']], keys = ['', 'hover', 'pressed', 'focus', 'disabled', 'pf'];
    const btn = (v, lab, st) => { const h = ui.btn(lab, { variant: v, state: st === 'pf' ? 'pressed' : st || undefined }); return st === 'pf' ? h.replace('is-pressed', 'is-pressed is-focus') : h; };
    const VX = 231, vcw = (R - VX) / 4, RY = 512, RH = 92;
    let out = fill(0, 392, 222, 672, F) + at(L, 416, 165, 60, `<div class="cap" style="color:${tf.ink}">Four variants in six states, at 1:1.</div>`)
      + lb(VX, 394, 300, 'Variants by state');
    variants.forEach(([n, , , use], i) => {
      out += pc(ctx, VX + i * vcw, 416, 124, 80, at(12, 10, 104, 24, `<span style="font:400 20px/24px var(--display);color:${tp.ink};white-space:nowrap">${n}</span>`)
        + at(12, 38, 104, 34, `<span style="display:block;font:400 13px/16px var(--body);color:${tp.ink}">${use}</span>`), G.paper, `box-shadow:inset 0 0 0 1px ${tp.hair}`);
    });
    let grid = '';
    states.forEach(([a, cls], r) => {
      const y = r * RH;
      grid += (r ? hr(0, y, R - VX, tl.hair, 1) : '');
      variants.forEach(([, v, lab], c) => {
        const h = btn(v, lab, keys[r]);
        grid += at(c * vcw + 4, y + 24, 124, 44, U(keys[r] === 'disabled' ? demo(h) : h));
      });
      out += at(L, RY + y + 22, 165, 18, `<span style="font:600 13px/18px var(--body);color:${tf.ink};white-space:nowrap">${a}</span>`) + at(L, RY + y + 42, 165, 16, `<span class="tk" style="color:${tf.ink}">${cls}</span>`)
        + (keys[r] === 'disabled' ? at(L, RY + y + 66, 165, 28, `<span style="display:block;font:400 11px/14px var(--body);color:${tf.quiet}">Can't be pressed or focused, so no contrast need.</span>`) : '');
    });
    out += surf(ctx, 'light', VX, RY, R - VX, 552, grid);
    return sheet(ctx, 'buttons', ground, bandRows(ctx, 1, 3) + head(ctx, 'buttons', 'Four variants in six states, in the kit\'s own CSS. Nothing here imitates a button.') + hero + tix + out);
  },

  // ---- 9 Fields: an order docket of six states on the light surface, a dark panel of choices, segmented and select, a ticket of the field's facts ----
  fields(ctx) {
    const G = groundsOf(ctx), Lt = ctx.roles.light, D = ctx.roles.dark, ui = ctx.ui, ground = G.board, tb = tones(ctx, ground), B = ctx.brand.ui, tl = tones(ctx, Lt.surface), slot = standIn(ctx);
    const rows = [
      ['Default', 'ui-input', fld('d1', 'Website', { help: 'Shown on invoices and emails.' })],
      ['Focus', 'is-focus', fld('d2', 'Organisation name', { value: ctx.esc(slot ? 'Your name' : nameOf(ctx)), state: 'focus', ghost: slot })],
      ['Filled', 'ui-input', fld('d3', 'Contact email', { value: 'name@example.com' })],
      ['Error', 'aria-invalid', fld('d4', 'Contact email', { value: 'name.example.com', error: 'Enter an email address with an @, like name@example.com.' })],
      ['Disabled', 'is-disabled', demo(fld('d5', 'Website', { disabled: true }))],
      ['Select', 'ui-select', fld('d6', 'Section', { kind: 'select', opts: ['Profile', 'Notifications', 'Security'], value: 'Profile' })],
    ];
    const DW = 384, DH = 930, RH = 136, Y0 = 60;
    let dk = at(12, 14, DW - 24, 28, `<span style="display:block;text-align:center;font:400 20px/28px var(--display);color:${tl.ink};white-space:nowrap">Order docket</span>`) + `<div class="a" style="left:16px;top:52px;width:${DW - 32}px;height:0;border-top:1px dashed ${tl.ink}"></div>`;
    rows.forEach(([name, token, html], i) => {
      const y = Y0 + i * RH;
      dk += at(16, y + 8, 200, 18, `<span style="font:600 13px/18px var(--body);color:${tl.ink}">${name}</span>`) + at(DW - 16 - 150, y + 10, 150, 16, `<span class="tk" style="display:block;text-align:right">${token}</span>`)
        + at(16, y + 36, DW - 32, null, U(html)) + `<div class="a" style="left:16px;top:${y + RH - 2}px;width:${DW - 32}px;height:0;border-top:1px dotted ${tl.hair}"></div>`;
    });
    const ty = Y0 + 6 * RH + 4;
    dk += dbl(16, ty, DW - 32, tl.ink) + at(16, ty + 12, DW - 32, 32, `<div class="ln" style="height:32px;align-items:center"><span class="li" style="font-weight:600">Fields on this docket</span><i class="ld" style="border-color:${leadOf(ctx, Lt.surface)};margin-bottom:0"></i><span style="font:400 24px/28px var(--display);color:${onTone(ctx, G.price, Lt.surface, 4.5)}">6</span></div>`);
    const docket = pc(ctx, L, 134, DW, DH, dk, Lt.surface, `clip-path:${tearPath(DW, DH)}`);
    // the dark panel: choices by state, the segmented control and the select
    const ds = tones(ctx, D.surface), st = ['off', 'on', 'focus', 'disabled'], px = (c) => 92 + c * 52, PX = 450, PW = R - PX;
    let bk = secIn(ctx, D.surface, 16, 14, PW - 32, 'Choices');
    ['Off', 'On', 'Focus', 'Disabled'].forEach((n, c) => { bk += at(px(c) - 4, 44, 52, 14, `<span class="lb" style="display:block;font-size:10px;letter-spacing:.04em;white-space:nowrap">${n}</span>`); });
    [['Checkbox', 'checkbox'], ['Radio', 'radio'], ['Switch', 'switch']].forEach(([n, ty2], r) => {
      const y = 62 + r * 48; bk += hr(16, y, PW - 32, ds.hair, 1) + at(16, y + 16, 76, 16, `<span class="lb">${n}</span>`);
      st.forEach((k, c) => { bk += at(px(c) - 4, y + 2, 52, 44, `<div style="display:flex">${U(choice(ty2, k), 'dark')}</div>`); });
    });
    const seg = (dis) => ui.segmented(['Day', 'Week', 'Month'], 1, { disabled: dis });
    bk += secIn(ctx, D.surface, 16, 224, PW - 32, 'Segmented') + at(16, 262, 260, null, U(seg(false), 'dark')) + mono(16 + 220, 276, 70, 'default', 'left', 'tk')
      + at(16, 320, 260, null, demo(U(seg(true), 'dark'))) + mono(16 + 220, 334, 70, 'disabled', 'left', 'tk');
    const so = ['Profile', 'Notifications', 'Security'];
    bk += secIn(ctx, D.surface, 16, 394, PW - 32, 'Select');
    [['default', fld('s1', '', { kind: 'select', opts: so, value: 'Profile' })], ['focus', fld('s2', '', { kind: 'select', opts: so, value: 'Notifications', state: 'focus' })], ['disabled', demo(fld('s3', '', { kind: 'select', opts: so, value: 'Security', disabled: true }))]].forEach(([n, h], i) => {
      bk += at(16, 432 + i * 56, 170, null, U(h, 'dark', 'width:170px')) + mono(16 + 186, 446 + i * 56, 90, n, 'left', 'tk');
    });
    const panel = field(ctx, PX, 134, PW, 610, D.surface, bk, `box-shadow:0 0 0 1px ${ds.hair}`);
    const facts = ticket(ctx, PX, 784, PW, 280, 'Field facts', '.ui-input', [['Height', '44 px'], ['Edge', `${B.border} px ${roleHex(Lt, 'border')}`], ['Focus ring', '2 px'], ['Error', roleHex(Lt, 'danger')],
      ['Help', '12/16'], ['Label', '13/18, 500'], ['Corner', `${ctx.radius.input} px`], ['Disabled fill', roleHex(Lt, 'disabledBg')]]);
    return sheet(ctx, 'fields', ground, head(ctx, 'fields', 'Every state is the engine\'s own class: is-focus, is-disabled, aria-invalid.') + docket + panel + facts + (slot ? slotNote(PX, 750, PW, SLOT_NOTES.name, `color:${tb.ink}`) : ''));
  },

  // ---- 10 Feedback: the sold-out tile. The empty state and its price card, alerts in both sets, a toast, status on a receipt, loading ----
  feedback(ctx) {
    const G = groundsOf(ctx), F = fieldOf(ctx), Lt = ctx.roles.light, D = ctx.roles.dark, ui = ctx.ui, ground = G.paper, N = iconSet(ctx).length, slot = standIn(ctx), tl = tones(ctx, Lt.surface), pt = tones(ctx, G.paper);
    const empty = surf(ctx, 'light', L, 150, 432, 226, at(0, 0, 432, 226, `<div style="display:grid;place-items:center;height:226px">${U(`<div class="ui-empty"><h3 class="ui-empty__title">Nothing matches &quot;serif&quot;</h3><p class="ui-empty__text">Clear the search to see all ${N} icons.</p>${ui.btn('Clear search', { variant: 'secondary' })}</div>`)}</div>`));
    const price = pcard(ctx, 498, 150, 264, 226, { food: 'Empty state', foodSize: 28, grower: 'A list with nothing in it', distance: 'ui-empty', priceSize: 24, edge: true,
      price: slot ? `<span style="color:${tones(ctx, G.paper).soft}">Gone till February</span>` : 'Gone till February', extra: slot ? slotNote(16, 100, 232, SLOT_NOTES.empty) : '' });
    const al = [['info', 'Changes apply to every page.'], ['success', 'Profile saved.'], ['warning', 'Your session ends in 5 minutes.'], ['danger', "We couldn't save. Check your connection and try again."]];
    const stack = (gap) => al.map(([k, t], i) => `<div style="margin-bottom:${i < 3 ? gap : 0}px">${ui.alert(k, t)}</div>`).join('');
    const panel = (set, mode, y, h, title, gap) => surf(ctx, mode, L, y, 432, h, secIn(ctx, set.surface, 16, 14, 400, title) + at(16, 54, 400, null, U(stack(gap), mode)));
    const toast = surf(ctx, 'dark', 498, 416, 264, 128, secIn(ctx, D.surface, 16, 14, 232, 'Toast') + at(16, 58, 232, null, U(ui.toast('Profile saved.'), 'dark')));
    // the status receipt, on the light surface, torn, with a field behind it
    const stat = ctx.status.slice(0, 6), RW = 264, RH = 288;
    let rb = '';
    stat.forEach((s, i) => {
      const pitch = Math.min(44, Math.floor(176 / stat.length)), y = 58 + i * pitch, hex = String(statusText(ctx, 'light', s).hex).toUpperCase();
      rb += at(14, y + 4, 84, 28, U(ui.statusChip(s.id), 'light', 'display:flex;align-items:center;height:28px')) + mono(104, y + 10, 72, hex, 'left', 'tk') + mono(RW - 14 - 62, y + 10, 62, `${ctx.fmt(ctx.ratio(hex, Lt.surface))} : 1`, 'right', 'tk q');
    });
    rb += dbl(14, 244, RW - 28, tl.ink) + totalLine(ctx, 14, 252, RW - 28, 'Status words', stat.length, Lt.surface);
    const rcpt = pc(ctx, 498 + 0, 560, RW, RH, at(12, 14, RW - 24, 28, `<span style="display:block;text-align:center;font:400 20px/28px var(--display);color:${tl.ink}">Status, in words</span>`)
      + `<div class="a" style="left:16px;top:50px;width:${RW - 32}px;height:0;border-top:1px dashed ${tl.ink}"></div>` + rb, Lt.surface, `clip-path:${tearPath(RW, RH)}`);
    const back = fill(490, 548, 304, 312, F);
    const load = surf(ctx, 'light', 498, 872, 264, 192, secIn(ctx, Lt.surface, 16, 14, 232, 'Loading') + at(16, 56, 232, 40, `<div style="display:flex;gap:16px;align-items:center">${U(ui.spinner())}${U(`<div style="display:flex;flex-direction:column;gap:8px;width:170px">${ui.skeleton('100%')}${ui.skeleton('72%')}</div>`)}</div>`)
      + at(16, 108, 232, null, U(`<div style="display:flex;flex-direction:column;gap:8px;width:232px">${ui.skeleton('100%')}${ui.skeleton('88%')}${ui.skeleton('46%')}</div>`)) + mono(16, 168, 232, 'spinner, then skeleton rows', 'left', 'tk q'));
    return sheet(ctx, 'feedback', ground, bandRows(ctx, 1, 3) + head(ctx, 'feedback', 'Alerts in both sets, status as plain words, the toast, loading and an empty list.') + empty + price
      + panel(Lt, 'light', 416, 288, 'Alerts, light set', 10) + panel(D, 'dark', 728, 336, 'Alerts, dark set', 24) + toast + back + rcpt + load);
  },

  // ---- 11 Overlays: the light screen under its scrim with the 480 dialog; below, a table, the danger card and the parts on a receipt ----
  overlays(ctx) {
    const G = groundsOf(ctx), Lt = ctx.roles.light, ui = ctx.ui, ground = G.paper, E = ctx.esc, tp = tones(ctx, G.paper), tl = tones(ctx, Lt.surface), slot = standIn(ctx);
    const s = 794 / 1024, PH = 640, DW = 480, dx0 = (794 - DW) / 2, mid = PH / 2;
    const dlg = ui.dialog({ title: 'Discard your changes?', body: "Your edits to Contact email haven't been saved.", keep: 'Keep editing', confirm: 'Discard', danger: true }).replace('class="ui-dialog"', 'class="ui-dialog" style="max-width:480px;width:480px"');
    const scene = `<div class="a" data-contrast="demo" style="left:0;top:0;width:794px;height:${PH}px;overflow:hidden">${screenAt(ctx, 'light', 'mg-ov', 0, 0, s, PH / s, false)}</div>`
      + `<div class="a ui ui-scrim" data-theme="light" style="left:0;top:0;width:794px;height:${PH}px;opacity:.78;padding:0" aria-hidden="true"></div>`
      + `<div class="a ui tr" data-theme="light" style="left:0;top:0;width:794px;height:${PH}px;display:grid;place-items:center">${dlg}</div>`
      + at(20, 62, 20, 20, mk(1)) + at(dx0 + DW - 10, mid - 66, 20, 20, mk(2)) + at(dx0 + DW - 44, mid + 52, 20, 20, mk(3));
    // the head sits under the scene: baseline y 712
    const hd = at(0, 616, 794, 0, head(ctx, 'overlays', 'A dialog sits over a scrim at 78%. The table keeps one row in its hover state.'));
    const steps = [...ctx.uiType].sort((a, b) => b.size - a.size).slice(0, 2);
    const rows = steps.map((st, i) => `<tr${i === 1 ? ' class="is-hover"' : ''}><td>${E(st.token)}</td><td style="font-variant-numeric:tabular-nums">${st.size}/${st.line}</td><td>${st.weight}</td><td>${E(st.use)}</td></tr>`).join('');
    const table = surf(ctx, 'light', L, 744, 456, 156, at(0, 4, 456, null, U(`<table class="ui-table" style="white-space:nowrap"><colgroup><col style="width:84px"><col style="width:92px"><col style="width:68px"><col></colgroup><thead><tr><th>Step</th><th>Size / line</th><th>Weight</th><th>Used for</th></tr></thead><tbody>${rows}</tbody></table>`)));
    const danger = pcard(ctx, L, 924, 456, 140, { food: 'Danger button', foodSize: 28, grower: 'The one way to throw work away.', distance: '--danger', price: roleHex(Lt, 'danger'), priceSize: 24, pin: 3, edge: true,
      extra: fill(456 - 16 - 96, 20, 96, 44, roleHex(Lt, 'danger')) });
    const sh = String(tokenGroups(ctx).shadow['shadow-float']);
    const lines = [[1, 'Scrim, 78%', roleHex(Lt, 'scrim')], [2, 'Dialog surface', roleHex(Lt, 'surface')], [0, 'Width', '480 px'], [0, 'Corner', `${ctx.radius.card} px`], [3, 'Danger', roleHex(Lt, 'danger')], [0, 'Shadow', sh === 'none' ? 'none' : 'set']];
    let rb = lines.map(([pin, a, v], i) => rline(ctx, 16, 58 + i * 34, 208, pin ? `<span style="display:inline-flex;align-items:center;gap:8px">${mk(pin)}${a}</span>` : a, v, { h: 34 })).join('');
    rb += dbl(16, 268, 208, tp.ink) + totalLine(ctx, 16, 278, 208, 'Parts', '3', G.paper);
    const rc = receipt(ctx, 522, 744, 240, 320, 'Overlay parts', rb, { ruleY: 46 });
    return sheet(ctx, 'overlays', ground, scene + hd + table + danger + rc + (slot ? slotNote(L, 908, 456, SLOT_NOTES.logo) : ''));
  },

  // ---- 12 Space: the gap map (the screen's own gaps, filled), punnets at true size, the edges ticket, radius cards and the icon band ----
  space(ctx) {
    const G = groundsOf(ctx), F = fieldOf(ctx), Lt = ctx.roles.light, ui = ctx.ui, ground = G.paper, E = ctx.esc, tp = tones(ctx, G.paper), tf = tones(ctx, F), tb = tones(ctx, G.board), B = ctx.brand.ui, slot = standIn(ctx);
    const map = screenAt(ctx, 'light', 'mg-sp', L, 134, 1, 440, true, { c: F, ink: tf.ink }, 714) + (slot ? slotNote(L, 580, CW, SLOT_NOTES.logo) : '');
    // punnets: every step as a field-filled square at true px, largest first, 16 apart, bottoms on a counter at y 726
    const steps = [...ctx.space].sort((a, b) => b.px - a.px), pins = { 'space-8': '1', 'space-6': '2  5', 'space-5': '3', 'space-7': '4' };
    let out = lb(L, 598, 300, 'Spacing, true size') + mono(L, 598, 432, `${steps.length} steps`, 'right', 'tk') + hr(L, 620, 432, 'var(--ink)', 2);
    let x = L;
    steps.forEach((s) => {
      const w = Math.max(s.px, 30), tok = String(s.token).replace(/^space-/, 'sp-');
      out += fill(x, 726 - s.px, s.px, s.px, F, `box-shadow:inset 0 0 0 1px ${tf.hair}`) + (pins[s.token] ? at(x, 726 - s.px - 24, 56, 20, pins[s.token].split('  ').map((n) => mk(n)).join('')) : '')
        + mono(x, 734, w + 8, tok, 'left', 'tk') + mono(x, 750, w + 8, `${s.px}`, 'left', 'tk q');
      x += w + 16;
    });
    out += hr(L, 726, Math.min(432, x - 16 - L), 'var(--ink)', 2);
    const sh = String(tokenGroups(ctx).shadow['shadow-float']);
    out += ticket(ctx, 516, 598, 246, 168, 'Edges', '--edge', [['Edge', `${B.border} px ${roleHex(Lt, 'border')}`], ['Divider', `1 px ${String(Lt.divider).toUpperCase()}`], ['Focus ring', '2 px'], ['Shadow float', sh === 'none' ? 'none' : 'set']]);
    // radius: a Paper card for each, its corner at the token's radius
    const radii = [...ctx.radii].sort((a, b) => a.px - b.px).slice(0, 6), n = radii.length, w = n <= 4 ? 165 : 112, step = n <= 4 ? 183 : (CW - w) / Math.max(1, n - 1);
    out += lb(L, 782, 400, 'Radius, as the kit sets it');
    radii.forEach((r, i) => {
      const full = r.px >= 999;
      out += pc(ctx, L + i * step, 804, w, 88, at(12, 10, w - 24, 16, `<span class="tk">${E(String(r.token).replace(/^radius-/, 'r-'))}</span>`) + at(12, 40, w - 24, 32, `<span style="font:400 24px/32px var(--display);color:${tp.ink};white-space:nowrap">${full ? 'full' : `${r.px} px`}</span>`), G.paper, `box-shadow:inset 0 0 0 1px ${tp.ink};border-radius:${full ? 44 : r.px}px`);
    });
    // the icon band, on Board
    const icons = iconSet(ctx), shown = icons.slice(0, icons.length > 16 ? 15 : 16);
    let band = lb(L, 916, 300, 'Icons, 24 px').replace('class="lb"', 'class="sc"') + mono(R - 200, 914, 200, `${icons.length} in the set`, 'right', 'tk');
    shown.forEach((nm, i) => {
      let sv = ''; try { sv = ui.icon(nm, 24); } catch { /* an icon the loader lacks stays an empty cell */ }
      const cx = L + (i % 8) * 89, cy = 936 + Math.floor(i / 8) * 72;
      band += at(cx + 4, cy + 10, 24, 24, `<div class="ui tr" data-theme="dark" style="width:24px;height:24px;color:${tb.ink}">${sv}</div>`) + at(cx + 4, cy + 42, 90, 14, `<span style="font:400 10px/14px var(--mono);color:${tb.quiet};white-space:nowrap">${E(nm)}</span>`);
    });
    if (icons.length > 16) band += at(L + 7 * 89 + 4, 936 + 72 + 10, 85, 40, `<span style="font:400 10px/14px var(--mono);color:${tb.ink}">and ${icons.length - 15} more</span>`);
    band = field(ctx, 0, 908, 794, 172, G.board, band.replace(/top:(\d+(?:\.\d+)?)px/g, (m, v) => `top:${n1(Number(v) - 908)}px`));
    return sheet(ctx, 'space', ground, head(ctx, 'space', 'Spacing measured on the screen itself, then the scale, corners, edges and icons.') + map + out + band);
  },

  // ---- 13 Handoff: two till rolls (colour; type, space and shape), the files and the setting on a field ----
  handoff(ctx) {
    const G = groundsOf(ctx), F = fieldOf(ctx), D = ctx.roles.dark, B = ctx.brand, E = ctx.esc, ground = G.board, tf = tones(ctx, F), tp = tones(ctx, G.paper);
    const tok = tokensCss(ctx), blockCss = tok.slice(tok.indexOf(':root {') + 7, tok.indexOf('}'));
    const grp = (nm) => (/^sp-/.test(nm) ? 'Space' : /^r-/.test(nm) ? 'Radius' : /^w-/.test(nm) ? 'Width' : /^ff-/.test(nm) ? 'Font' : /^(fs|lh|fw)-/.test(nm) ? 'Text' : /^shadow-/.test(nm) ? 'Shadow' : /^palette-/.test(nm) ? 'Palette' : 'Colour');
    const groups = {};
    blockCss.split('\n').map((l) => /^\s*--([\w-]+):\s*(.+?);\s*$/.exec(l)).filter(Boolean).forEach(([, nm, v]) => { (groups[grp(nm)] = groups[grp(nm)] || []).push([nm, v]); });
    const colourG = ['Colour', 'Palette'].filter((g) => groups[g]), shapeG = Object.keys(groups).filter((g) => !colourG.includes(g));
    const count = (gs) => gs.reduce((a, g) => a + groups[g].length, 0);
    const lead = leadOf(ctx, G.paper);
    // one till roll of variables: group heads and lines of Space Mono 10/14, the lines spread to fill the roll; a double rule and a total
    const roll = (x, y, w, h, title, gs, totalLabel) => {
      const N = count(gs), avail = h - 62 - 70, pitch = Math.max(14, Math.min(18, Math.floor((avail - gs.length * 24) / N))), gap = (avail - gs.length * 24 - N * pitch) / gs.length;
      let b = '', yy = 62;
      gs.forEach((g) => {
        b += hr(16, yy, w - 32, tp.ink, 1) + lb(16, yy + 5, w - 80, g) + mono(16, yy + 5, w - 32, `${groups[g].length}`, 'right', 'tk q');
        yy += 24;
        groups[g].forEach(([nm, v]) => {
          const sw = /^#[0-9a-f]{6}$/i.test(v) ? `<i style="display:inline-block;flex:none;width:8px;height:8px;margin-right:6px;background:${v};box-shadow:0 0 0 1px ${tp.hair}"></i>` : '';
          b += at(16, yy, w - 32, pitch, `<div class="ln" style="height:${pitch}px;align-items:center;gap:6px"><span style="flex:none;font:400 10px/14px var(--mono);color:${tp.ink}">--${nm}</span><i class="ld" style="border-color:${lead};margin-bottom:0"></i>${sw}<span style="min-width:0;max-width:58%;overflow:hidden;text-overflow:ellipsis;font:400 10px/14px var(--mono);color:${tp.ink};font-variant-numeric:tabular-nums">${E(v)}</span></div>`);
          yy += pitch;
        });
        yy += Math.max(0, gap);
      });
      b += dbl(16, h - 60, w - 32, tp.ink) + totalLine(ctx, 16, h - 50, w - 32, totalLabel, count(gs), G.paper);
      return receipt(ctx, x, y, w, h, title, b, { ruleY: 50 });
    };
    const A = roll(L, 134, 330, 632, 'Colour', colourG, colourG.length > 1 ? 'Colour and palette' : 'Colour');
    const Bv = roll(414, 134, 348, 890, 'Type, space and shape', shapeG, 'Everything else');
    const files = ['tokens.css', 'tokens.json', 'tokens.ts', 'tailwind.css', 'components.css', 'fonts.css', 'example.html', 'README'];
    const blk = field(ctx, L, 790, 330, 274, F, lb(14, 14, 200, 'Set in') + at(14, 34, 302, 70, `<div class="d" style="font-size:28px;line-height:1.15;white-space:normal;color:${tf.ink}">${E(fontName(B.fonts.display))} and ${E(fontName(B.fonts.body))}.</div>`)
      + at(14, 104, 302, 16, `<span class="m" style="color:${tf.ink}">${E(ctx.versionLine || '')}</span>`) + hr(14, 130, 302, tf.ink, 2) + lb(14, 138, 302, 'Files in the kit')
      + files.map((f, i) => at(14 + (i % 2) * 150, 160 + Math.floor(i / 2) * 18, 148, 16, `<span class="m" style="color:${tf.ink}">${f}</span>`)).join('')
      + at(14, 238, 302, 32, `<span class="m" style="display:block;white-space:normal;line-height:16px;color:${tf.ink}">Dark set: [data-theme="dark"], where Surface is ${E(String(D.surface).toUpperCase())}.</span>`));
    return sheet(ctx, 'handoff', ground, head(ctx, 'handoff', 'The variables of tokens.css, the files in the kit and the faces they are set in.') + A + Bv + blk);
  },
};
