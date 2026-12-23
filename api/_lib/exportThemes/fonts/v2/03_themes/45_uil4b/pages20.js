// Toolbook's tool-only pages, drawn for one tool's PNG and listed in no book: the status colours and the tints.
import { rect, page, C, contrast } from './tokens.js';
import { mix } from '../../08_v2_book/lib/tones.js';
import { section } from './pages14.js';
import { CREDIT_W, creditAt, inkOn, ratio, reads, p, val, calc, wide, fit, one, title, kick, col, area, seams } from './pages19.js';
import { statusTones } from '../../../../v2/statusRoles.js';

export const PAGES = {};

// ============================================================ status
// a small shop's orders in light, the same orders on a phone in dark, then the codes
const CARD = '#FFFFFF', PHONE = '#121614', PHONE_INK = '#F5F8F6';
const ROLES = [
  ['success', 'Success', 'M5 12.5l4.5 4.5L19 7.5', '1048', 'Walnut tray', 'Delivered', 'Order 1048 delivered', 'Signed for at 10:42'],
  ['warning', 'Warning', 'M12 8v5M12 17v.1', '1050', 'Oak stool', 'Low stock', 'Only 3 oak stools left', 'Order more by Thursday'],
  ['danger', 'Error', 'M7.5 7.5l9 9M16.5 7.5l-9 9', '1052', 'Clay lamp', 'Declined', 'Payment for order 1052 declined', 'No money was taken'],
  ['info', 'Information', 'M12 11v6M12 7.5v.1', '1053', 'Side table', 'Packing', 'Courier comes at 3 pm', 'Pack two orders first'],
];
const icon = (key, d, c, s) => `<svg style="flex:none;display:block" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${key === 'warning' ? '<path d="M12 2.5 22.5 21h-21z"/>' : '<circle cx="12" cy="12" r="10.5"/>'}<path d="${d}"/></svg>`;
// the colour's own tint behind its words, thinner when they would not read on it
const tint = (ground, c, most) => [most, 0.05, 0.03].map((n) => mix(ground, c, n)).find((bg) => contrast(c, bg) >= 4.5) || ground;

PAGES['status-colours'] = page((P, g, ctx, th) => {
  const a4 = g.a4, W = g.w, H = g.h;
  // the person's states, or the usual hues at step 500
  const states = th.states && Object.keys(th.states).length ? th.states : { baseStep: '500' }, base = String(states.baseStep || '500');
  const grounds = { light: { surface: CARD, raised: C.bone }, dark: { surface: PHONE } };
  const tones = (o) => statusTones(states, grounds, o) || statusTones({ baseStep: '500' }, grounds, o);
  // on light, the Semantic Colour tool's own text colours; on dark, the lightest-touch step that reads on the phone and its tint
  const light = tones({ asTool: true }).light, dark = tones({ darkCard: PHONE }).dark;
  const sw = a4 ? W : 800, sh = a4 ? 623 : H, stage = mix(C.bone, C.ink, 0.07), k = inkOn(stage);
  const T = (c, z, l, h, o) => p(P, c, z, l, h, { fixed: true, id: undefined, ...o });
  const bz = one(th, ROLES[2][6], 300, 18, 600);

  const E = ROLES[2], el = light.danger.hex, soft = 'opacity:.72;';
  const winRow = ([key, , d, no, item, word], i) => { const c = light[key].hex, z = one(th, word, 86, 16, 600);
    return `<div style="display:flex;align-items:center;gap:14px;height:56px;${i < 3 ? 'border-bottom:1px solid #E4E9E6;' : ''}">${val(P, PHONE, 17, 24, no)}${T(PHONE, one(th, item, 150, 17, 500), 24, item, { wt: 500, st: 'flex:1;' })}<div style="display:flex;flex:none;align-items:center;gap:6px;padding:5px 12px 5px 8px;border-radius:99px;background:${tint(CARD, c, 0.08)}">${icon(key, d, c, 18)}${T(c, z, 22, word, { wt: 600 })}</div></div>`; };
  const win = `<div style="position:absolute;left:32px;top:${a4 ? 136 : 140}px;width:424px;box-sizing:border-box;padding:24px 24px ${a4 ? 20 : 28}px;border-radius:16px;background:${CARD};box-shadow:0 1px 2px rgba(7,9,8,.08),0 24px 48px -16px rgba(7,9,8,.28)">`
    + `<div style="display:flex;align-items:baseline;justify-content:space-between;margin-bottom:16px">${T(PHONE, 24, 28, 'Orders', { wt: 600 })}${T(PHONE, 15, 20, '4 updates', { st: soft })}</div>`
    + `<div style="display:flex;align-items:flex-start;gap:12px;padding:16px;border-radius:12px;margin:10px 0 8px;background:${tint(CARD, el, 0.08)}"><div style="margin-top:1px">${icon(E[0], E[2], el, 22)}</div>${col(T(el, bz, 24, E[6], { wt: 600, w: 308 }) + T(PHONE, 16, 22, E[7])
      + `<div style="align-self:flex-start;margin-top:10px;padding:8px 16px;border-radius:99px;background:${el}">${T(CARD, 15, 20, 'Ask for another card', { wt: 600 })}</div>`)}</div>${ROLES.map(winRow).join('')}</div>`;
  const note = ([key, , d, , , , head, line]) => { const c = dark[key].hex;
    return `<div style="display:flex;align-items:flex-start;gap:10px;padding:12px;border-radius:12px;margin-top:10px;background:${tint(PHONE, c, 0.07)}"><div style="margin-top:1px">${icon(key, d, c, 20)}</div>${col(T(c, 16, 22, head, { wt: 600, w: 204 }) + T(PHONE_INK, one(th, line, 200, 16), 22, line, { st: 'opacity:.8;' }))}</div>`; };
  const phone = `<div style="position:absolute;right:32px;top:${a4 ? 150 : 212}px;width:290px;height:520px;box-sizing:border-box;padding:28px 16px;border-radius:32px;background:${PHONE};box-shadow:0 0 0 6px #070908,0 32px 56px -12px rgba(7,9,8,.5)"><div style="margin-bottom:16px">${T(PHONE_INK, 24, 28, 'Today', { wt: 600 })}</div>${ROLES.map(note).join('')}</div>`;
  let body = rect(P, { x: 0, y: 0, w: sw, h: sh, bg: stage, st: 'overflow:hidden;', html: `<div style="position:absolute;left:32px;top:28px">${kick(P, th, k, sw - 64 - CREDIT_W)}<div style="height:12px"></div>${title(P, th, k, 'Status colours, at work', sw - 64, 46, 1).html}</div>${win}${phone}` });

  const boxes = [];
  ROLES.forEach(([key, name], i) => {
    const w = a4 ? W / 2 : 480, h = a4 ? 250 : 180, x = a4 ? (i % 2) * w : 800, y = a4 ? 623 + Math.floor(i / 2) * h : i * h, half = w / 2;
    [[light[key], CARD, 'light'], [dark[key], PHONE, 'dark']].forEach(([tone, on, word], j) => {
      const hex = tone.hex.toUpperCase(), c = inkOn(hex), b = { x: x + j * half, y, w: half, h, hex }, iw = half - 40, mine = String(tone.step) === base;
      const other = String((j ? light : dark)[key].step) === base;
      const step = mine ? (wide(th, `Your colour, step ${base}`, 16) <= iw ? `Your colour, step ${base}` : `Yours, step ${base}`) : j && !other ? [`Step ${tone.step}, from your ${base}`, `${tone.step}, from your ${base}`, `${tone.step}, from ${base}`].find((s, n) => n === 2 || wide(th, s, 16) <= iw) : `Step ${tone.step}`;
      body += area(P, b, (j ? '<span></span>' : calc(P, c, one(th, name, iw, 24, 600), 28, name, { wt: 600 })) + col(val(P, c, a4 ? 24 : 28, 34, hex) + calc(P, c, one(th, step, iw, 16), 22, step) + calc(P, c, 16, 22, `On ${word} ${ratio(contrast(hex, on))}`)), '20px');
      boxes.push(b);
    });
  });
  return creditAt(section(g, ctx, stage, k, body + seams(P, boxes)), { top: 28, right: W - sw + 32 });
}, 'bone');

// ============================================================ tints
// The step names the tint tool gives a scale of each length, and what each step is good for.
const STEPS = { 9: '50 100 200 300 400 500 600 700 800', 11: '50 100 200 300 400 500 600 700 800 900 950', 13: '25 50 100 200 300 400 500 600 700 800 900 950 975' };
const JOB = { 25: 'Page', 50: 'Page', 100: 'Card', 200: 'Line', 300: 'Border', 400: 'Fill', 500: 'Button', 600: 'Hover', 700: 'Pressed', 800: 'Text', 900: 'Heading', 950: 'Night' };
const JOB13 = { ...JOB, 50: 'Panel', 975: 'Deep' };
const COUNT = { 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten', 11: 'eleven', 12: 'twelve', 13: 'thirteen' };
// A project with no scale: the accent from near white to near black.
const ownAccent = () => [0.9, 0.75, 0.6, 0.45, 0.25].map((n) => mix(C.accent, '#FFFFFF', n)).concat(C.accent, [0.15, 0.3, 0.45, 0.6, 0.72].map((n) => mix(C.accent, '#000000', n)));
const nameOf = (th, hex) => (th.allColours || th.colours || []).find((c) => String(c.hex).toUpperCase() === hex)?.name || '';

PAGES['tint-steps'] = page((P, g, ctx, th) => {
  const a4 = g.a4, W = g.w, H = g.h, side = a4 ? 32 : 28;
  const scale = (th.tintSteps || ownAccent()).map((h) => h.toUpperCase()), n = scale.length, many = n > 11;
  const names = STEPS[n]?.split(' ') || scale.map((_, i) => String((i + 1) * 100)), jobs = names.map((s) => (n === 13 ? JOB13 : JOB)[s] || '');
  // the person's colour is the widest step and holds the title; with no match step 500 does, and is not called theirs
  const mine = scale.indexOf(th.tintMark), at = mine >= 0 ? mine : Math.max(0, names.indexOf('500'));
  const big = a4 ? 330 : 400, small = ((a4 ? H : W) - big) / (n - 1), jz = Math.min(...jobs.map((j) => one(th, j, small - 11, many ? 17 : 18, 500))), rz = Math.min(...scale.map((h) => one(th, ratio(contrast(h, inkOn(h))), small - 11, many ? 17 : 18)));
  const boxes = []; let body = '', pos = 0, credit;
  scale.forEach((hex, i) => {
    const from = Math.round(pos); pos += i === at ? big : small;
    const len = Math.round(pos) - from, k = inkOn(hex), b = a4 ? { x: 0, y: from, w: W, h: len, hex } : { x: from, y: 0, w: len, h: H, hex };
    if (i === at) {
      credit = a4 ? { top: from + 32, right: 32 } : { top: 28, right: W - from - len + 28 };
      const w = b.w - 2 * side, name = nameOf(th, hex), at1 = `${mine >= 0 ? 'Your colour, at' : 'Step'} ${names[i]}.`, said = `${at1} ${reads(hex)}.`, oneLine = wide(th, said, 18) <= (a4 ? 320 : 310), broken = `${at1}<br>${reads(hex)}.`, sw = a4 ? Math.min(320, Math.ceil(wide(th, said, 18) * 1.04)) : 310, nw = a4 ? w - sw - 32 : w, f = name ? fit(th, name, nw, [28, 24, 20, 16]) : null;
      const words = p(P, k, 18, 24, a4 ? said : '', { fixed: true, id: undefined, w: sw, st: `margin-top:16px;${a4 && oneLine ? 'text-align:right;' : ''}`, ...(a4 ? (oneLine ? {} : { html: broken }) : { html: `${oneLine ? said : broken}<br>Each ratio is the contrast of the words printed on that step.` }) });
      const id = (f ? p(P, k, f.size, f.size + 6, name, { id: 'name', wt: 600, w: nw, st: f.st }) : '') + val(P, k, 44, 56, hex);
      body += area(P, b, col(kick(P, th, k, w - CREDIT_W) + '<div style="height:16px"></div>' + title(P, th, k, `One colour, ${COUNT[n] || n} steps`, w, a4 ? 48 : 46).html) + (a4 ? `<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:32px">${col(id)}${words}</div>` : col(id + words)), `${side}px`);
    } else if (a4) {
      const z = many ? 24 : 28, cell = (html, st) => `<div style="${st}">${html}</div>`;
      body += area(P, b, cell(calc(P, k, z, 32, names[i], { wt: 600 }), 'width:110px') + cell(val(P, k, z, 32, hex), 'width:190px') + cell(calc(P, k, 18, 24, jobs[i]), 'flex:1') + calc(P, k, 18, 24, reads(hex)), '0 32px', 'align-items:center;');
    } else {
      body += area(P, b, calc(P, k, many ? 22 : 26, 30, names[i], { wt: 600 }) + col(calc(P, k, jz, 24, jobs[i], { wt: 500 }) + val(P, k, many ? 17 : 20, 28, hex.slice(1)) + calc(P, k, rz, 24, ratio(contrast(hex, k)))), '28px 0 28px 8px');
    }
    boxes.push(b);
  });
  return creditAt(section(g, ctx, C.bone, C.ink, body + seams(P, boxes, 1.04)), credit);
}, 'bone');
