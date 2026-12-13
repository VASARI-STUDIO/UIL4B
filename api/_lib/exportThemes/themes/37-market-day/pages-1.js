// Theme 37, Market Day: pages 1 to 7 (cover, contents, the Brand opener, who we are, voice, words, the Logo opener), the other openers, and a plain stub for every later page.
// The demo brand's words come from showcase.js through copy(); a fallback here is neutral. A slot is set at its real size as ghost type with one mono note.
import { SECTIONS, FULL, FIELDS, fullFolio, fieldIndex, runsOf, freeRun, pad, mix, groundsOf, tones, onTone, at, hr, vr, fill, svgAt, field, measure, word, baseTop, across, berries, ghost, ghostRule, isGhost, isSlot, PHOTO_NOTE, nameOf, titleOf, page } from './kit.js';
import { copy } from './showcase.js';
import { photo } from './photos.js';
import { hexToRgb } from '../../engine/color.js';

const sec = (open) => SECTIONS.find((s) => s.open === open);
const gl = (ctx, line) => ghostRule(ctx, line, '');
const nt = (ctx, s) => `<span class="nt">${ctx.esc(s)}</span>`;
const rgba = (hex, a) => { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; };

// ---- the opener, family SC "season change" ----
// the ground; the twelve columns ruled 1 px at 15%; the field; the section name at 200, baseline y 360, from x 40, crossing the field; the pages listed in rows of 32 from y 520,
// in the first column of the widest run without the field.
function opener(ctx, open) {
  const s = sec(open), n = fullFolio(open), F = FIELDS[fieldIndex(n)], G = groundsOf(ctx), M = measure(ctx), E = ctx.esc;
  const ground = G[s.ground], t = tones(ctx, ground), runs = runsOf(F.months), fr = freeRun(F.months);
  let out = '';
    const lx = fr.x0 + 12, lw = Math.min(fr.x1 - fr.x0 - 24, 360);
  // the rules stop short of the page list so none runs through its text
  for (let k = 0; k <= 12; k++) { const rx = 40 + 100 * k, hit = rx > lx - 12 && rx < lx + lw + 12; out += vr(rx, 0, hit ? 480 : 720, rgba(t.ink, 0.15)) + (hit ? vr(rx, 664, 56, rgba(t.ink, 0.15)) : ''); }
  out += across(ctx, M, 40, 360, s.name, 200, ground, runs);
  const x = fr.x0 + 12, w = Math.min(fr.x1 - fr.x0 - 24, 360);
  out += at(x, 488, w, 16, `<span class="lb">Section ${s.n} of ${SECTIONS.length}</span>`);
  s.pages.forEach(([id, name], i) => {
    const y = 520 + i * 32;
    out += at(x, y + 4, 36, 16, `<span class="m q">${pad(fullFolio(id))}</span>`) + at(x + 40, y, w - 40, 24, `<span class="b" style="line-height:24px">${E(name)}</span>`) + hr(x, y + 31, w, 'var(--hair)');
  });
  return page(ctx, open, ground, out);
}

// ---- 1 Cover, family WF "wordmark across the field" ----
function cover(ctx) {
  const G = groundsOf(ctx), t = tones(ctx, G.paper), M = measure(ctx), E = ctx.esc, slot = isSlot(ctx), runs = runsOf(FIELDS[0].months);
  const nm = nameOf(ctx) || 'Your name', size = M.fit(nm, 1160, 250, -0.02);
  let out = across(ctx, M, 40, 470, nm, size, G.paper, runs) + (slot ? at(40, 482, 600, 16, nt(ctx, 'Your logo, SVG, replaces the name.')) : '');
  out += svgAt(1080, 64, 160, 160, slot ? berries(160, t.wash, t.hair) : berries(160, onTone(ctx, G.price, G.paper, 3), G.board));
  const line = slot ? ghost(ctx, copy(ctx, 'lines.primary'), 'lines.primary', 'Your line, up to 8 words.', { what: false, example: false }) : E(copy(ctx, 'page.cover.line', ''));
  out += at(340, baseTop(590, 48, 50.4), 860, 120, `<div class="h1">${line}</div>`);
  const ver = copy(ctx, 'page.cover.ver', String(ctx.versionLine || 'Version 1.0'));
  out += at(340, baseTop(640, 16, 24), 860, 24, `<span class="b q">${E(copy(ctx, 'page.cover.title', 'Brand guidelines.'))} ${E(ver)}</span>`);
  return page(ctx, 'cover', G.paper, out, { grow: true, cardNote: 'Example: New range, in from March.' });
}

// ---- 2 Contents, family CB "chalkboard list" ----
// the stall board: the title and its line in the field (x 40 to 240), seven section rows of 72 from y 96 at x 340 to 1240, the page names beneath, the page range right-aligned in mono like a price
function contents(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, slot = isSlot(ctx), tw = tones(ctx, G.wattle), t = tones(ctx, G.board);
  const sub = mix(G.board, t.ink, 0.7);
  let out = at(52, 88, 176, 110, `<h1 class="h1" style="color:${tw.ink}">${E(copy(ctx, 'page.contents.title', 'On the board'))}</h1>`);
  const line = slot ? gl(ctx, 'Where to find you, one line.') : E(copy(ctx, 'page.contents.line', ''));
  out += at(52, 214, 176, 100, `<div class="b" style="font-size:14px;line-height:20px;${varsOf2(tw)}">${line}</div>`);
  out += hr(340, 96, 900, 'var(--ink)', 2);
  SECTIONS.forEach((s, i) => {
    const y = 98 + i * 72, last = s.pages[s.pages.length - 1][0];
    out += at(340, y + 6, 700, 34, `<div class="h2" style="line-height:34px">${E(s.name)}</div>`)
      + at(340, y + 42, 700, 20, `<span style="font:400 14px/20px var(--body);color:${sub}">${s.pages.map((p) => E(p[1])).join(', ')}</span>`)
      + at(1040, y + 14, 200, 16, `<span class="m" style="font-size:14px">${pad(fullFolio(s.open))} to ${pad(fullFolio(last))}</span>`, { style: 'text-align:right' })
      + hr(340, y + 70, 900, 'var(--hair)');
  });
  return page(ctx, 'contents', G.board, out);
}
const varsOf2 = (t) => `--ink:${t.ink};--quiet:${t.quiet};--soft:${t.soft}`;

// ---- 4 Who we are, family FL "first light" ----
function who(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, slot = isSlot(ctx), ink = tones(ctx, G.board).ink;
  const desc = copy(ctx, 'description'), ghosted = slot && isGhost(ctx, desc);
  const h1 = ghosted ? ghostRule(ctx, 'What the brand is, in one sentence.', '15 to 25 words.') : E(desc);
  let pic, note = '';
  if (!slot) pic = at(0, 40, 1280, 632, photo(ctx, 'IMG-01', { w: 1280, h: 632, fx: 0.5, fy: 0.25 }));
  else {
    pic = field(ctx, 0, 40, 1280, 632, G.board, svgAt(0, 0, 1280, 632, `<g transform="translate(820 -63)">${berries(758, mix(G.board, ink, 0.1), mix(G.board, ink, 0.1))}</g>`));
    note = at(464, 612, 560, 40, nt(ctx, PHOTO_NOTE), { style: `--ink:${ink}` });
  }
  const head = at(680, 82, 560, 292, `<h1 class="h1" style="color:${ink};--ink:${ink};--quiet:${tones(ctx, G.board).quiet};--soft:${tones(ctx, G.board).soft}">${h1}</h1>`, { style: 'display:flex;align-items:flex-end' });
  const bodyTxt = slot ? gl(ctx, 'One line on who it is for.') : E(copy(ctx, 'page.who.body', ''));
  const body = at(680, baseTop(406, 16, 24), 560, 24, `<div class="b" style="color:${ink};--quiet:${tones(ctx, G.board).quiet}">${bodyTxt}</div>`);
  return page(ctx, 'who', G.paper, pic + head + body + note, {});
}

// ---- 5 Voice, family RC "register cards" ----
// three registers as Paper cards sized by reach, with the rule for each beside or below it
function voice(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, slot = isSlot(ctx), tp = tones(ctx, G.paper), tb = tones(ctx, G.board), price = onTone(ctx, G.price, G.paper, 4.5);
  const sub = mix(G.board, tb.ink, 0.7);
  const line = (k, label) => (slot ? gl(ctx, label) : `${E(copy(ctx, `page.voice.${k}`, ''))}${k < 2 ? ` <span style="color:${price}">${E(copy(ctx, `page.voice.${k}.p`, ''))}</span>` : ''}`);
  const card = (x, y, w, h, label, k, size, ghostLine, extra = '') => field(ctx, x, y, w, h, G.paper,
    `<span class="lb a" style="left:16px;top:14px">${label}</span><div class="a big" style="left:16px;top:44px;width:${w - 32}px;font-size:${size}px;line-height:1.08;text-wrap:pretty">${line(k, ghostLine)}</div>${extra}`);
  let out = card(480, 64, 520, 352, 'Board', 0, 56, 'A line for the board', slot ? `<div class="a" style="left:16px;bottom:14px;width:488px">${nt(ctx, 'One line for each register, set at the size it is set.')}</div>` : '')
    + card(480, 432, 340, 232, 'Card', 1, 32, 'A line for a card')
    + card(840, 512, 200, 152, 'Bag', 2, 24, 'A line for a bag');
  if (!slot) {
    const rule = (x, y, w, k) => at(x, y, w, 48, `<div class="b" style="font-size:16px;color:${sub}">${E(copy(ctx, `page.voice.rule.${k}`, ''))}</div>`);
    out += rule(1016, 64, 224, 0) + rule(840, 440, 400, 1) + rule(1056, 512, 184, 2);
  }
  return page(ctx, 'voice', G.board, out);
}

// ---- 6 Words, family OB "on the board" ----
function words(ctx) {
  const G = groundsOf(ctx), E = ctx.esc, slot = isSlot(ctx);
  const boiler = ghost(ctx, copy(ctx, 'voice.boilerplate25'), 'voice.boilerplate25', 'The brand in about 30 words.');
  let out = at(480, 72, 760, 150, `<p class="big" style="font-size:32px;line-height:40px;text-wrap:pretty">${boiler}</p>`) + hr(480, 248, 760, 'var(--ink)', 2);
  out += at(480, 268, 360, 16, '<span class="lb">On the board</span>') + at(880, 268, 360, 16, '<span class="lb q">Not on the board</span>');
  for (let i = 0; i < 3; i++) {
    const y = 296 + i * 80;
    for (const [x, kind, key] of [[480, 'write', true], [880, 'not', false]]) {
      const v = copy(ctx, `voice.writeThis.${i}.${kind}`);
      const txt = slot && isGhost(ctx, v) ? gl(ctx, key ? 'A line you say' : "A line you don't") : E(v);
      out += at(x, y + 8, 360, 64, `<div class="h2" style="${key ? '' : 'color:var(--quiet)'}">${txt}</div>`) + hr(x, y + 79, 360, 'var(--hair)');
    }
  }
  if (slot) out += at(480, 560, 760, 16, nt(ctx, 'Three lines you say, three you do not, in your own voice.'));
  return page(ctx, 'words', G.paper, out);
}

// a later page, built in a later slice: its title on the section's ground, with the field, head, foot and card of the book
const stub = (id) => (ctx) => {
  const G = groundsOf(ctx), s = SECTIONS.find((x) => x.pages.some((p) => p[0] === id)), ground = G.paper;
  return page(ctx, id, ground, at(480, 96, 700, 60, `<h1 class="h1">${ctx.esc(titleOf(id))}</h1>`)).replace('<section ', '<section data-stub="1" ');
};

export const guidelines = {};
for (const id of FULL) guidelines[id] = stub(id);
Object.assign(guidelines, {
  cover, contents,
  'open-brand': (ctx) => opener(ctx, 'open-brand'), who, voice, words,
  'open-logo': (ctx) => opener(ctx, 'open-logo'),
  'open-colour': (ctx) => opener(ctx, 'open-colour'), 'open-type': (ctx) => opener(ctx, 'open-type'), 'open-layout': (ctx) => opener(ctx, 'open-layout'),
  'open-use': (ctx) => opener(ctx, 'open-use'), 'open-close': (ctx) => opener(ctx, 'open-close'),
});
