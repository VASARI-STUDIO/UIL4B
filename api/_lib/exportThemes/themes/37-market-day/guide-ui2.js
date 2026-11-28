// Theme 37, Market Day: pages 8 to 13 of the UI style guide (buttons, fields, feedback, overlays, space, handoff), A4 portrait, as a stall's price cards. Every state is the engine's
// own class (is-hover, is-pressed, is-focus, is-disabled, aria-invalid) on its real component, never a drawing of it. A state stands on a counter rule under its card.
import { tokensCss, tokenGroups, statusText } from '../../engine/tokens.js';
import { iconSet } from '../../engine/components.js';
import { fontName } from '../../engine/styleguide.js';
import { groundsOf, tones, at, hr, vr, fill, field, n1, nameOf } from './kit.js';
import { L, R, CW, BY, washOf, sheet, head, U, demo, lb, mono, cap, mk, roleHex, sec, pc, seconds, screenAt, bodyWidth } from './guide-a4.js';

// the engine's field, as the screen builds it
const fld = (id, lab, { value = '', help, error, state, disabled, kind = 'input', opts = [] } = {}) => {
  const d = error ? ` aria-invalid="true" aria-describedby="${id}-m"` : help ? ` aria-describedby="${id}-m"` : '', dis = disabled ? ' disabled' : '';
  const c = `${kind === 'select' ? 'ui-select' : 'ui-input'}${state ? ' is-' + state : ''}`;
  const ctl = kind === 'select' ? `<select class="${c}" id="${id}"${dis}${d}>${opts.map((o) => `<option${o === value ? ' selected' : ''}>${o}</option>`).join('')}</select>`
    : `<input class="${c}" id="${id}" type="text" value="${value}" readonly tabindex="-1"${dis}${d}>`;
  const m = error ? `<p class="ui-error" id="${id}-m">${error}</p>` : help ? `<p class="ui-help" id="${id}-m">${help}</p>` : '';
  return `<div class="ui-field">${lab ? `<label class="ui-label" for="${id}">${lab}</label>` : ''}${ctl}${m}</div>`;
};
const choice = (type, k) => {
  const a = k === 'on' ? ' checked' : k === 'disabled' ? ' disabled' : '', sw = type === 'switch';
  const cl = sw ? ` class="ui-switch${k === 'focus' ? ' is-focus' : ''}"` : k === 'focus' ? ' class="is-focus"' : '';
  const h = `<label class="ui-choice" style="min-height:44px"><input type="${sw ? 'checkbox' : type}"${sw ? ' role="switch"' : ''}${cl}${a} aria-label="${type}"></label>`;
  return k === 'disabled' ? demo(h) : h;
};
// the head of a card: its name in the display face at the left, its token in mono at the right
const cardHead = (w, name, token) => at(14, 12, w - 28 - 100, 20, `<span class="rt">${name}</span>`) + at(w - 114, 14, 100, 16, `<span class="tk" style="display:block;text-align:right">${token}</span>`);

export const pages2 = {
  // ---- 8 Buttons: the primary blown up on a card with its facts; each variant a card on the counter, six states across; the sizes on one baseline ----
  buttons(ctx) {
    const Lt = ctx.roles.light, ui = ctx.ui, ground = washOf(ctx), t0 = tones(ctx, ground), G = groundsOf(ctx);
    const ctl = ctx.uiType.find((x) => x.token === 'control') || { size: 16, line: 16, weight: 500 };
    const sp5 = (ctx.space.find((s) => s.token === 'space-5') || { px: 20 }).px;
    // the zoom is limited so a wide label font still fits its box
    const bw = bodyWidth(ctx, 'Save changes', ctl.size, ctl.weight) + sp5 * 2 + 12, Z = Math.max(1.6, Math.min(3.4, 430 / bw));
    const facts = [['Height', '44 px'], ['Sides', `${sp5} px`], ['Corner', `${ctx.radius.button} px`], ['Label', `${ctl.size}/${ctl.line}, ${ctl.weight}`]];
    const hero = pc(ctx, L, 116, CW, 164, at(18, 14, 450, 140, U(ui.btn('Save changes'), 'light', `zoom:${n1(Z)}`), { style: 'overflow:hidden' }) + at(18, 140, 300, 16, `<span class="tk q">primary, ${n1(Z)}x</span>`)
      + facts.map(([k, v], i) => hr(488, 18 + i * 34, 208, 'var(--hair)', 1) + lb(488, 29 + i * 34, 80, k) + mono(568, 28 + i * 34, 128, v, 'right', 'tk')).join(''));
    const variants = [['Primary', 'primary', 'Save', 'Once per screen'], ['Secondary', 'secondary', 'Cancel', 'Beside the primary'], ['Quiet', 'quiet', 'Skip', 'Inside text'], ['Danger', 'danger', 'Discard', 'Throws work away']];
    const states = [['Default', ''], ['Hover', ''], ['Pressed', ''], ['Focus', ''], ['Disabled', ''], ['Pressed', 'with focus']], keys = ['', 'hover', 'pressed', 'focus', 'disabled', 'pf'];
    const btn = (v, lab, st) => { const h = ui.btn(lab, { variant: v, state: st === 'pf' ? 'pressed' : st || undefined }); return st === 'pf' ? h.replace('is-pressed', 'is-pressed is-focus') : h; };
    const MY = 296, RW = 108, c0 = L + RW, CWc = (CW - RW - 6) / 6, RY = MY + 70, RH = 76;
    let dk = sec(L, MY, CW, 'Variants by state, 1:1', 'sides 10 px, as wide as the cell');
    states.forEach(([a, b], i) => { dk += at(c0 + i * CWc + 2, MY + 32, CWc - 2, 28, `<span class="lb" style="display:block;font-size:10px;letter-spacing:.04em;line-height:14px;white-space:nowrap">${a}<br>${b || '&nbsp;'}</span>`); });
    variants.forEach(([n, v, lab, use], r) => {
      const y = RY + r * (RH + 8);
      let inner = at(14, 14, RW - 18, 22, `<span class="rt">${n}</span>`) + at(14, 38, RW - 18, 28, `<div class="wh" style="line-height:14px;white-space:normal">${use}</div>`);
      keys.forEach((k, c) => {
        const h = btn(v, lab, k).replace(/^<(button|a) /, `<$1 style="padding:0 10px;max-width:${n1(CWc - 8)}px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" `);
        inner += at(RW + c * CWc - 2, 16, CWc - 2, 46, `<div style="display:flex;justify-content:flex-start">${U(k === 'disabled' ? demo(h) : h)}</div>`);
      });
      dk += pc(ctx, L, y, CW, RH, inner) + hr(L, y + RH, CW, t0.ink, 1);
    });
    const fy = RY + 4 * (RH + 8) + 2;
    dk += lb(L, fy + 4, RW - 10, 'Primary fill');
    [roleHex(Lt, 'action'), roleHex(Lt, 'actionHover'), roleHex(Lt, 'actionPressed'), roleHex(Lt, 'focus'), roleHex(Lt, 'disabledBg'), roleHex(Lt, 'actionPressed')].forEach((h, i) => {
      dk += mono(c0 + i * CWc + 2, fy, CWc, h, 'left', 'm') + mono(c0 + i * CWc + 2, fy + 16, CWc, ['fill', 'fill', 'fill', 'ring', 'fill', 'fill + ring'][i], 'left', 'm q');
    });
    dk += at(L, fy + 44, CW, null, `<div class="cap" style="font-size:12px;line-height:17px">A disabled button can't be pressed or focused, so contrast doesn't apply. Pressed with focus keeps the ring of ${roleHex(Lt, 'focus')} round the pressed fill.</div>`);
    // the sizes, standing on one baseline, a cell each
    const sy = fy + 112, sizes = [['Small', 36, { size: 'sm' }, 'Add'], ['Default', 44, {}, 'Add'], ['Large', 52, { size: 'lg' }, 'Add'], ['Icon left', 44, { iconLeft: 'plus' }, 'Add'], ['Icon right', 44, { iconRight: 'arrow-right' }, 'Next'], ['Icon only', 44, { size: 'icon', iconLeft: 'plus', attrs: 'aria-label="Add"' }, '']];
    let sz = sec(L, sy - 30, CW, 'Sizes, on one baseline'); const cw = CW / 6;
    sizes.forEach(([n, h, o, lab], i) => {
      sz += (i ? vr(L + i * cw, sy + 4, 98, t0.hair) : '') + at(L + i * cw + 8, sy + 6 + (52 - h), cw - 12, h, `<div style="display:flex">${U(ui.btn(lab, o))}</div>`)
        + mono(L + i * cw + 8, sy + 66, cw - 12, n.toLowerCase(), 'left', 'm') + mono(L + i * cw + 8, sy + 82, cw - 12, `${h} px`, 'left', 'm q');
    });
    sz += hr(L, sy + 106, CW, 'var(--ink)', 2);
    return sheet(ctx, 'buttons', ground, head(ctx, 'buttons', 'Four variants in six states, in the kit\'s own CSS. Nothing here imitates a button.') + hero + dk + sz);
  },

  // ---- 9 Fields: each state on its own card; the choices, the segmented control and the selects on a dark card ----
  fields(ctx) {
    const G = groundsOf(ctx), Lt = ctx.roles.light, D = ctx.roles.dark, ui = ctx.ui, ground = G.paper, t0 = tones(ctx, ground), bw = ctx.brand.ui.border;
    const cards = [
      ['Default', 'ui-input', fld('d1', 'Website', { help: 'Shown on invoices and emails.' })],
      ['Focus', 'is-focus', fld('d2', 'Organisation name', { value: ctx.esc(nameOf(ctx) || 'Your name'), state: 'focus' })],
      ['Filled', `edge ${roleHex(Lt, 'border')}`, fld('d3', 'Contact email', { value: 'name@example.com' })],
      ['Error', 'aria-invalid', fld('d4', 'Contact email', { value: 'name.example.com', error: 'Enter an email address with an @, like name@example.com.' })],
      ['Disabled', 'disabled', demo(fld('d5', 'Website', { disabled: true }))],
      ['Select', 'ui-select', fld('d6', 'Section', { kind: 'select', opts: ['Profile', 'Notifications', 'Security'], value: 'Profile' })],
    ];
    const wash = Lt.surface;
    let out = '';
    cards.forEach(([name, token, html], i) => {
      const col = i % 2, row = Math.floor(i / 2), x = L + col * 366, y = 116 + row * 176;
      out += pc(ctx, x, y, 348, 162, cardHead(348, name, token) + at(14, 44, 320, null, U(html)), wash, `box-shadow:inset 0 0 0 1px ${t0.hair}`) + hr(x, y + 162, 348, t0.ink, 1);
    });
    // the choices, the segmented control and the selects, on the dark set
    const by = 116 + 3 * 176 + 8, bh = BY - 18 - by, ds = tones(ctx, D.surface), st = ['off', 'on', 'focus', 'disabled'], px = (c) => 108 + c * 60;
    let bk = lb(16, 14, 300, 'Choices, dark set') + hr(16, 36, 330, ds.ink, 2);
    ['Off', 'On', 'Focus', 'Disabled'].forEach((n, c) => { bk += at(px(c) - 6, 42, 62, 14, `<span class="lb" style="display:block;font-size:10px;letter-spacing:.04em;white-space:nowrap">${n}</span>`); });
    [['Checkbox', 'checkbox'], ['Radio', 'radio'], ['Switch', 'switch']].forEach(([n, ty], r) => {
      const y = 58 + r * 46; bk += hr(16, y, 330, ds.hair, 1) + at(16, y + 16, 90, 16, `<span class="lb">${n}</span>`);
      st.forEach((k, c) => { bk += at(px(c) - 6, y + 1, 62, 44, `<div style="display:flex">${U(choice(ty, k), 'dark')}</div>`); });
    });
    const seg = (dis) => ui.segmented(['Day', 'Week', 'Month'], 1, { disabled: dis }), sx = 392;
    bk += lb(sx, 14, 300, 'Segmented') + hr(sx, 36, 306, ds.ink, 2) + at(sx, 48, 260, null, U(seg(false), 'dark')) + mono(sx, 92, 100, 'default', 'left', 'm')
      + at(sx, 118, 260, null, demo(U(seg(true), 'dark'))) + mono(sx, 162, 200, 'disabled', 'left', 'm');
    const so = ['Profile', 'Notifications', 'Security'], sy = 206;
    bk += lb(16, sy, 300, 'Select, dark set') + hr(16, sy + 22, 682, ds.ink, 2);
    [['Default', fld('s1', '', { kind: 'select', opts: so, value: 'Profile' })], ['Focus', fld('s2', '', { kind: 'select', opts: so, value: 'Notifications', state: 'focus' })], ['Disabled', demo(fld('s3', '', { kind: 'select', opts: so, value: 'Security', disabled: true }))]].forEach(([n, h], i) => {
      bk += at(16 + i * 236, sy + 36, 210, null, U(h, 'dark', 'width:210px')) + mono(16 + i * 236, sy + 88, 210, n, 'left', 'm');
    });
    out += field(ctx, L, by, CW, Math.min(bh, 330), D.surface, bk);
    return sheet(ctx, 'fields', ground, head(ctx, 'fields', 'Every state is the engine\'s own class: is-focus, is-disabled, aria-invalid.') + out);
  },

  // ---- 10 Feedback: alerts in both sets, status words, the toast at 2x on the board, then loading and the empty state ----
  feedback(ctx) {
    const G = groundsOf(ctx), Lt = ctx.roles.light, D = ctx.roles.dark, ui = ctx.ui, ground = G.paper, t0 = tones(ctx, ground), N = iconSet(ctx).length;
    const al = [['info', 'Changes apply to every page.'], ['success', 'Profile saved.'], ['warning', 'Your session ends in 5 minutes.'], ['danger', "We couldn't save. Check your connection and try again."]];
    const stack = () => al.map(([k, t], i) => `<div style="margin-bottom:${i < 3 ? 12 : 0}px">${ui.alert(k, t)}</div>`).join('');
    const AY = 116, AH = 292, panel = (set, mode, x, title) => field(ctx, x, AY, 345, AH, set.surface, lb(16, 14, 300, title) + hr(16, 36, 313, tones(ctx, set.surface).ink, 2) + at(16, 50, 313, null, U(stack(), mode)), `box-shadow:0 0 0 1px ${t0.hair}`);
    const stat = ctx.status.slice(0, 6), sy = AY + AH + 22;
    let st = sec(L, sy, CW, 'Status words', 'one colour, never a pill');
    stat.forEach((s, i) => {
      const col = i % 2, r = Math.floor(i / 2), x = L + col * 366, y = sy + 32 + r * 40, hex = String(statusText(ctx, 'light', s).hex).toUpperCase();
      st += hr(x, y, 348, t0.hair, 1) + at(x, y + 6, 130, 28, U(ui.statusChip(s.id))) + mono(x + 150, y + 12, 90, hex, 'left', 'tk') + mono(x + 250, y + 12, 98, `${ctx.fmt(ctx.ratio(hex, Lt.surface))} : 1`, 'right', 'tk q');
    });
    const ty = sy + 32 + Math.ceil(stat.length / 2) * 40 + 18;
    const toast = field(ctx, 0, ty, 794, 112, G.board, at(L, 20, CW - 60, 76, U(ui.toast('Organisation profile saved.'), 'dark', 'zoom:2'), { style: 'overflow:hidden' }) + mono(R - 60, 90, 60, '2x', 'right', 'm q'));
    const ly = ty + 112 + 26;
    const load = sec(L, ly, 330, 'Loading') + at(L, ly + 38, 330, 40, `<div style="display:flex;gap:20px;align-items:center">${U(ui.spinner())}${U(`<div style="display:flex;flex-direction:column;gap:8px;width:220px">${ui.skeleton('100%')}${ui.skeleton('72%')}</div>`)}</div>`);
    const empty = sec(L + 366, ly, 348, 'Empty state') + at(L + 366, ly + 32, 348, null, U(`<div class="ui-empty"><h3 class="ui-empty__title">Gone till February</h3><p class="ui-empty__text">Nothing matches &quot;serif&quot;. Clear the search to see all ${N} icons.</p>${ui.btn('Clear search', { variant: 'secondary' })}</div>`));
    return sheet(ctx, 'feedback', ground, head(ctx, 'feedback', 'Four alerts in both sets, status as plain words, the toast, loading and an empty list.') + panel(Lt, 'light', L, 'Alerts, light set') + panel(D, 'dark', L + 369, 'Alerts, dark set') + st + toast + load + empty);
  },

  // ---- 11 Overlays: the light screen under its scrim with the 480 dialog, three cards outside the scrim, then the table with its hover row ----
  overlays(ctx) {
    const D = ctx.roles.dark, Lt = ctx.roles.light, ground = D.surface, ui = ctx.ui, t = tones(ctx, ground), E = ctx.esc;
    const PY = 150, PH = 420, s = CW / 1024, DW = 480, dx0 = L + (CW - DW) / 2, mid = PY + PH / 2;
    const dlg = ui.dialog({ title: 'Discard your changes?', body: "Your edits to Contact email haven't been saved.", keep: 'Keep editing', confirm: 'Discard', danger: true }).replace('class="ui-dialog"', 'class="ui-dialog" style="max-width:480px;width:480px"');
    const scene = sec(L, PY - 34, CW, 'Dialog over the scrim', 'the light screen under it')
      + `<div class="a" data-contrast="demo" style="left:${L}px;top:${PY}px;width:${CW}px;height:${PH}px;overflow:hidden">${screenAt(ctx, 'light', 'mg-ov', 0, 0, s, PH / s, false)}</div>`
      + `<div class="a ui ui-scrim" data-theme="light" style="left:${L}px;top:${PY}px;width:${CW}px;height:${PH}px;opacity:.78;padding:0" aria-hidden="true"></div>`
      + `<div class="a ui tr" data-theme="light" style="left:${L}px;top:${PY}px;width:${CW}px;height:${PH}px;display:grid;place-items:center">${dlg}</div>`
      + at(L + 10, PY + PH - 30, 20, 20, mk(1)) + at(dx0 + DW - 10, mid - 66, 20, 20, mk(2)) + at(dx0 + DW - 44, mid + 52, 20, 20, mk(3));
    const info = [['Scrim', roleHex(Lt, 'scrim'), 'Laid at 78% over the screen.'], ['Dialog', roleHex(Lt, 'surface'), `Surface, ${ctx.brand.ui.border} px edge, 480 wide.`], ['Danger button', roleHex(Lt, 'danger'), 'The one way to throw work away.']];
    const iy = PY + PH + 20, cw = 222;
    const cards = info.map(([n, hex, d], i) => {
      const x = L + i * (cw + 24);
      return pc(ctx, x, iy, cw, 84, at(10, 10, 24, 20, mk(i + 1)) + at(40, 10, cw - 50, 20, `<span class="rt">${n}</span>`) + at(10, 36, cw - 20, 16, `<span class="tk">${hex}</span>`) + at(10, 56, cw - 20, 16, `<span class="wh">${d}</span>`), D.raised)
        + hr(x, iy + 84, cw, t.ink, 1);
    }).join('');
    const steps = [...ctx.uiType].sort((a, b) => b.size - a.size).slice(0, 3), TY = iy + 84 + 62;
    const rows = steps.map((st, i) => `<tr${i === 1 ? ' class="is-hover"' : ''}><td>${E(st.token)}</td><td style="font-variant-numeric:tabular-nums">${st.size}/${st.line}</td><td>${st.weight}</td><td>${E(st.use)}</td></tr>`).join('');
    const table = sec(L, TY - 34, CW, 'Table, dark set', 'row 2 is the hover row') + `<div class="a ui" data-theme="dark" style="left:${L}px;top:${TY}px;width:${CW}px"><table class="ui-table"><colgroup><col style="width:130px"><col style="width:110px"><col style="width:110px"><col></colgroup><thead><tr><th>Step</th><th>Size / line</th><th>Weight</th><th>Used for</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    return sheet(ctx, 'overlays', ground, head(ctx, 'overlays', 'A dialog sits over a scrim at 78%. The table keeps one row in its hover state.') + scene + cards + table);
  },

  // ---- 12 Space: spacing as punnet squares at true size, largest first; radii as corners; icons in six columns; borders and the float shadow ----
  space(ctx) {
    const G = groundsOf(ctx), Lt = ctx.roles.light, ui = ctx.ui, ground = G.paper, E = ctx.esc, t = tones(ctx, ground), tw = tones(ctx, G.wattle);
    const steps = [...ctx.space].sort((a, b) => b.px - a.px);
    let y = 116, out = sec(L, y, CW, 'Spacing, true size', `${steps.length} steps`); y += 34;
    let x = L, shelf = 0;
    const cells = steps.map((s) => ({ s, sq: Math.min(s.px, 128), w: Math.max(Math.min(s.px, 128), 66) + 14 }));
    const rowsOf = []; let cur = [], used = 0;
    cells.forEach((c) => { if (used + c.w > CW && cur.length) { rowsOf.push(cur); cur = []; used = 0; } cur.push(c); used += c.w; });
    if (cur.length) rowsOf.push(cur);
    rowsOf.forEach((r) => {
      const hmax = Math.max(...r.map((c) => c.sq)); x = L;
      r.forEach((c) => {
        out += at(x, y, c.sq, c.sq, '', { style: `background:${G.wattle};box-shadow:inset 0 0 0 1px ${tw.hair}` }) + mono(x, y + hmax + 6, c.w - 6, E(String(c.s.token)), 'left', 'tk') + mono(x, y + hmax + 22, c.w - 6, `${c.s.px}`, 'left', 'tk q');
        x += c.w;
      });
      y += hmax + 62;
    });
    const radii = [...ctx.radii].sort((a, b) => a.px - b.px).slice(0, 7), rw = CW / Math.max(1, radii.length);
    out += sec(L, y, CW, 'Radius, as the kit sets it'); y += 32;
    radii.forEach((r, i) => { out += at(L + i * rw, y, rw - 14, 56, '', { style: `background:var(--ink);border-radius:${Math.min(r.px, 28)}px` }) + mono(L + i * rw, y + 64, rw, E(String(r.token).replace(/^radius-/, '')), 'left', 'tk') + mono(L + i * rw, y + 80, rw, r.px >= 999 ? 'full' : `${r.px} px`, 'left', 'tk q'); });
    y += 136;
    const B = ctx.brand.ui, sh = E(String(tokenGroups(ctx).shadow['shadow-float'])), icons = iconSet(ctx), CH = 58, cols = 6;
    const avail = Math.max(1, Math.floor((BY - 92 - y - 30) / CH)), shown = icons.slice(0, Math.min(24, avail * cols)), rows = Math.ceil(shown.length / cols);
    out += sec(L, y, CW, 'Icons, 24 px', shown.length === icons.length ? `all ${icons.length}` : `${shown.length} of ${icons.length}`); y += 30;
    shown.forEach((n, i) => {
      let sv = ''; try { sv = ui.icon(n, 24); } catch { /* an icon the loader lacks stays an empty cell */ }
      const cx = L + (i % cols) * (CW / cols), cy = y + Math.floor(i / cols) * CH;
      out += (i % cols === 0 ? hr(L, cy, CW, t.hair, 1) : '') + at(cx, cy + 12, 24, 24, `<div class="ui tr" data-theme="light" style="width:24px;height:24px;color:var(--ink)">${sv}</div>`) + mono(cx + 32, cy + 16, CW / cols - 36, E(n), 'left', 'tk');
    });
    y += rows * CH + 14;
    out += sec(L, y, CW, 'Borders and shadow'); y += 32;
    out += at(L, y + 10, 150, 0, '', { style: `border-top:${B.border}px solid ${Lt.border}` }) + mono(L, y + 20, 160, `Edge, ${B.border} px`, 'left', 'tk')
      + at(L + 190, y + 10, 150, 0, '', { style: `border-top:1px solid ${Lt.divider}` }) + mono(L + 190, y + 20, 160, 'Divider, 1 px', 'left', 'tk')
      + at(L + 400, y - 2, 150, 44, '', { style: `background:${Lt.surface};border:${B.border}px solid ${Lt.border};border-radius:${ctx.radius.card}px;box-shadow:${sh === 'none' ? 'none' : sh}` }) + mono(L + 570, y + 6, 144, 'shadow-float', 'left', 'tk') + mono(L + 570, y + 22, 144, sh === 'none' ? 'none' : 'on a card', 'left', 'tk q');
    return sheet(ctx, 'space', ground, head(ctx, 'space', 'Spacing, radius and icons at true size, as the tokens set them.') + out);
  },

  // ---- 13 Handoff: "Set in" on the board, then the variables of tokens.css as a receipt in three columns, and the files ----
  handoff(ctx) {
    const G = groundsOf(ctx), D = ctx.roles.dark, B = ctx.brand, E = ctx.esc, ground = G.board;
    const tok = tokensCss(ctx), blockCss = tok.slice(tok.indexOf(':root {') + 7, tok.indexOf('}'));
    const grp = (n) => (/^sp-/.test(n) ? 'Space' : /^r-/.test(n) ? 'Radius' : /^w-/.test(n) ? 'Width' : /^ff-/.test(n) ? 'Font' : /^(fs|lh|fw)-/.test(n) ? 'Text' : /^shadow-/.test(n) ? 'Shadow' : /^palette-/.test(n) ? 'Palette' : 'Colour');
    const groups = {};
    blockCss.split('\n').map((l) => /^\s*--([\w-]+):\s*(.+?);\s*$/.exec(l)).filter(Boolean).forEach(([, n, v]) => { (groups[grp(n)] = groups[grp(n)] || []).push([n, v]); });
    const hero = lb(L, 124, 440, 'Set in') + at(L, 148, 440, null, `<div class="d" style="font-size:36px;line-height:1.1;white-space:normal">${E(fontName(B.fonts.display))} and ${E(fontName(B.fonts.body))}.</div>`)
      + at(L, 232, 440, 40, `<div class="m" style="white-space:normal">${E(ctx.versionLine || '')}</div>`)
      + hr(540, 124, 222, 'var(--ink)', 2) + lb(540, 134, 214, 'Files in the kit')
      + at(540, 158, 222, null, '<div class="m" style="white-space:normal;line-height:19px;columns:2;column-gap:12px">tokens.css<br>tokens.json<br>tokens.ts<br>tailwind.css<br>components.css<br>fonts.css<br>example.html<br>README</div>');
    // the receipt: Paper, with a dashed edge at the top and the foot
    const RY = 296, RB = BY - 14, rt = tones(ctx, G.paper), LH = 14, HEAD = 30, CWc = 226, names = Object.keys(groups), cols = [[], [], []], hs = [0, 0, 0];
    names.map((g) => [g, HEAD + groups[g].length * LH + 10]).sort((a, b) => b[1] - a[1]).forEach(([g, h]) => { const c = hs.indexOf(Math.min(...hs)); cols[c].push(g); hs[c] += h; });
    let body = at(14, 12, 300, 16, `<span class="rt">Receipt: the variables of tokens.css</span>`) + at(CW - 214, 14, 200, 16, `<span class="tk q" style="display:block;text-align:right">light set</span>`) + `<div class="a" style="left:14px;top:38px;width:${CW - 28}px;height:0;border-top:1px dashed ${rt.ink}"></div>`;
    const T0 = 50, limit = RB - RY - 34;
    cols.forEach((gs, c) => {
      let y = T0; const x = 14 + c * (CWc + 10);
      gs.forEach((g) => {
        const room = Math.floor((limit - y - HEAD) / LH), list = groups[g], cut = list.length > room, shown = cut ? list.slice(0, Math.max(0, room - 1)) : list;
        body += hr(x, y, CWc - 6, 'var(--ink)', 1) + lb(x, y + 8, CWc - 60, g === 'Colour' ? 'Colour' : g) + mono(x, y + 8, CWc - 6, `${list.length}`, 'right', 'tk q');
        shown.forEach(([nm, v], i) => {
          const yy = y + HEAD + i * LH, sw = /^#[0-9a-f]{6}$/i.test(v) ? `<i style="display:inline-block;width:8px;height:8px;margin-right:4px;background:${v};box-shadow:0 0 0 1px var(--hair)"></i>` : '';
          body += at(x, yy, 108, LH, `<span class="tk" style="display:block;overflow:hidden;text-overflow:ellipsis;font-size:10px">--${nm}</span>`) + at(x + 110, yy, CWc - 116, LH, `<span class="tk q" style="display:block;overflow:hidden;text-overflow:ellipsis;font-size:10px">${sw}${E(v)}</span>`);
        });
        if (cut) body += at(x, y + HEAD + shown.length * LH, CWc - 6, LH, `<span class="tk q" style="font-size:10px">and ${list.length - shown.length} more in tokens.css</span>`);
        y += HEAD + (cut ? shown.length + 1 : shown.length) * LH + 10;
      });
    });
    body += `<div class="a" style="left:14px;top:${RB - RY - 26}px;width:${CW - 28}px;height:0;border-top:1px dashed ${rt.ink}"></div>`
      + at(14, RB - RY - 20, CW - 28, 16, `<span class="tk" style="display:block;white-space:nowrap">Dark set: [data-theme="dark"], where Surface is ${E(String(D.surface).toUpperCase())}.</span>`);
    return sheet(ctx, 'handoff', ground, head(ctx, 'handoff', 'The type, the variables of tokens.css and the files in the kit.') + hero + pc(ctx, L, RY, CW, RB - RY, body, G.paper));
  },
};
