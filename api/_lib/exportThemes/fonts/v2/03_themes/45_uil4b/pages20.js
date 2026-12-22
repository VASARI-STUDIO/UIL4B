// Toolbook's tool-only pages, drawn for one tool's PNG and listed in no book: the status colours.
import { rect, page, C, contrast } from './tokens.js';
import { GRID } from './pages12.js';
import { runHead, section, titleBlock } from './pages14.js';
import { LAYOUT, inkOn, ratio, nowrap, line, txt, value } from './pages19.js';
import { statusTones } from '../../../../v2/statusRoles.js';

export const PAGES = {};

const PART = 'Colour and type';

// ============================================================ status
const ROLES = [
  ['success', 'Success', 'It worked.', '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>'],
  ['warning', 'Warning', 'Check this first.', '<path d="M12 3.5L21.5 20h-19z"/><path d="M12 10v4.5M12 17.4v.1"/>'],
  ['danger', 'Error', 'This needs fixing.', '<path d="M8.2 3h7.6L21 8.2v7.6L15.8 21H8.2L3 15.8V8.2z"/><path d="M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6"/>'],
  ['info', 'Information', 'Good to know.', '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>'],
];
const icon = (x, y, c, d) => `<div style="position:absolute;left:${x}px;top:${y}px;width:28px;height:28px"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block">${d}</svg></div>`;

PAGES['status-colours'] = page((P, g, ctx, th) => {
  const a4 = g.a4, { W, H, M } = LAYOUT[a4 ? 'a4' : 'wide'], G = GRID[a4 ? 'a4' : 'wide'];
  // the person's states, or the usual hues at step 500
  const states = th.states && Object.keys(th.states).length ? th.states : { baseStep: '500' };
  const grounds = { light: { surface: C.bone, raised: C.white, sunken: C.stone }, dark: { surface: C.night, raised: C.nightSurf, sunken: C.pageDark } };
  const tones = statusTones(states, grounds) || statusTones({ baseStep: '500' }, grounds);
  const base = states.baseStep || '500';
  let body = a4 ? rect(P, { x: 0, y: 670, w: W, h: H - 670, bg: C.night }) : rect(P, { x: 640, y: 0, w: W - 640, h: H, bg: C.night });

  ROLES.forEach(([key, word, use, d], i) => {
    const L = tones.light[key], D = tones.dark[key], sameL = String(L.step) === String(base), sameD = String(D.step) === String(base);
    // the icon, the status in its own colour, what it means and its ratio on this page
    const say = (x, y, w, c, ground, ink, on) => icon(x, y, c, d)
      + txt(P, { x: a4 ? x : x + 40, y: a4 ? y + 34 : y - 2, size: 26, line: 32, wt: 600, c, h: word, st: nowrap })
      + txt(P, { x, y: y + (a4 ? 70 : 34), w, size: 16, line: 22, c: ink, h: use, st: nowrap })
      + txt(P, { x, y: y + (a4 ? 92 : 56), w, size: 16, line: 22, wt: 500, c: ink, h: `${ratio(contrast(c, ground))} on ${on}`, st: nowrap });
    const cell = (hex, label, step, x, y, w, h) => {
      const k = inkOn(hex), tx = x + (a4 ? 20 : 16), ty = y + Math.round((h - 68) / 2);
      return rect(P, { x, y, w: w + (a4 ? 1 : 0), h: h + 1, bg: hex })
        + value(P, { x: tx, y: ty, size: 20, line: 28, c: k, h: hex.toUpperCase() })
        + txt(P, { x: tx, y: ty + 28, size: 14, line: 20, wt: 500, c: k, h: label, st: nowrap })
        + txt(P, { x: tx, y: ty + 48, size: 14, line: 20, c: k, h: `Step ${step}`, st: nowrap });
    };
    // One value is one cell. When the chosen colour already reads on a page, its cell grows over that place.
    const chosen = L.base;
    const both = sameL && sameD ? 'Chosen, on light and dark' : sameL ? 'Chosen, also on light' : sameD ? 'Chosen, also on dark' : 'Chosen';
    const cells = [
      ...(sameL ? [] : [[L.hex, 'On light', L.step, 0, 1]]),
      [chosen, both, base, sameL ? 0 : 1, sameD ? 3 : 2],
      ...(sameD ? [] : [[D.hex, 'On dark', D.step, 2, 3]]),
    ];
    if (a4) {
      const w = W / 4, x = i * w, Y = [420, 600, 740, 920];
      body += cells.map(([hex, label, step, a, b]) => cell(hex, label, step, x, Y[a], w, Y[b] - Y[a])).join('')
        + say(x + 20, 262, w - 28, L.hex, C.bone, C.ink, 'light') + say(x + 20, 946, w - 28, D.hex, C.night, C.darkText, 'dark');
    } else {
      const y = 180 + i * 124, h = 124;
      body += cells.map(([hex, label, step, a, b]) => cell(hex, label, step, 400 + a * 160, y, (b - a) * 160, h)).join('')
        + say(M, y + 24, 300, L.hex, C.bone, C.ink, 'light') + say(920, y + 24, 300, D.hex, C.night, C.darkText, 'dark');
      if (i) body += line(P, M, y, 320, 1, C.hair) + line(P, 880, y, 320, 1, C.darkText, 0.14);
    }
  });

  const title = titleBlock(P, th, ctx.title, g, G, a4 ? 107 : 97, a4 ? W - 2 * M : 480);
  body += runHead(P, th, G, { part: PART, c: C.ink, c2: C.t3 }) + title.html;
  return section(g, ctx, C.bone, C.ink, body);
}, 'bone');
