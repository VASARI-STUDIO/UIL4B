// Palette normaliser: 3 to 9 brand colours in any hue become the roles the pages need, chosen by lightness and chroma (OKLCH),
// never by position in the list. Everything here is pure: hex in, hex and numbers out.
import { oklch, fromOklch, mix, contrast, lum, hex2rgb } from '../tones.js';

const NEUTRAL_C = 0.045;          // below this OKLCH chroma a colour reads as a neutral
const up = (h) => h.toUpperCase();

// Move a colour along OKLCH lightness (same hue and chroma) until it reaches `min` contrast on `bg`.
export function ensureContrast(hex, bg, min = 4.5) {
  if (contrast(hex, bg) >= min) return up(hex);
  const o = oklch(hex), darker = lum(bg) > 0.4;
  let best = hex;
  for (let L = o.l; darker ? L >= 0.05 : L <= 0.98; L += darker ? -0.01 : 0.01) {
    best = fromOklch(L, o.c, o.h);
    if (contrast(best, bg) >= min) return best;
  }
  return darker ? '#000000' : '#FFFFFF';
}

// One entry per colour, with its OKLCH reading. `o` is {l, c, h}.
const annotate = (cs) => cs.map((c, i) => ({ ...c, hex: up(c.hex), i, o: oklch(c.hex), lum: lum(c.hex) }));

// Fill missing shares from the roles the colours play (ground biggest, ink next, accents small). Sums to 100.
function fillShares(all, role) {
  if (all.every((c) => Number.isFinite(c.share))) return all.map((c) => c.share);
  const w = all.map((c) => (c === role.ground ? 50 : c === role.ink ? 22 : c === role.second ? 10 : c === role.accent ? 8 : c.o.c < NEUTRAL_C ? 8 : 5));
  const sum = w.reduce((a, b) => a + b, 0), out = w.map((v) => Math.max(1, Math.round((v / sum) * 100)));
  out[all.indexOf(role.ground)] += 100 - out.reduce((a, b) => a + b, 0);
  return out;
}

// normalise(colours) -> { all, ground, ink, second, accent, highlight, supports, neutrals, chromatic, synth }
// ground: the lightest, least saturated colour. ink: the darkest, least saturated. accent: the most chromatic that is neither of those.
// second: the next dark after ink. highlight: the lightest chromatic colour that is not the accent. A role the palette cannot supply
// is built from the nearest colour and flagged in `synth`, so a page can say so.
export function normalise(colours) {
  if (!Array.isArray(colours) || colours.length < 3 || colours.length > 12) throw new Error(`palette needs 3 to 12 colours, got ${colours?.length}`);
  const all = annotate(colours), synth = {};
  const pick = (list, score) => list.slice().sort((a, b) => score(a) - score(b))[0];
  // the colour marked main (a customer's own) is the accent, whatever its chroma: it is the ground or the ink only when nothing else can be
  const main = all.find((c) => c.main) || null, not = (list) => (list.length > 1 ? list.filter((c) => c !== main) : list);
  const pale = not(all.filter((c) => c.o.l >= 0.82)), dark = not(all.filter((c) => c.o.l <= 0.42));
  let ground = pale.length ? pick(pale, (c) => -c.o.l + 3 * c.o.c) : null;
  let ink = dark.length ? pick(dark, (c) => c.o.l + 1.5 * c.o.c) : null;
  const hue0 = (pick(all, (c) => -c.o.c) || all[0]).o.h;
  if (!ground) { const hex = fromOklch(0.97, 0.01, hue0); ground = { ...annotate([{ name: 'Ground', hex }])[0], i: -1 }; synth.ground = true; }
  if (!ink) { const hex = fromOklch(0.2, 0.02, hue0); ink = { ...annotate([{ name: 'Ink', hex }])[0], i: -1 }; synth.ink = true; }
  const rest = all.filter((c) => c !== ground && c !== ink);
  const chromatic = rest.filter((c) => c.o.c >= NEUTRAL_C).sort((a, b) => b.o.c - a.o.c);
  const neutrals = all.filter((c) => c.o.c < NEUTRAL_C);
  // accent: highest chroma among colours with a usable lightness (not near-white, not near-black) when there is a choice
  const usable = chromatic.filter((c) => c.o.l > 0.3 && c.o.l < 0.85);
  const accent = (main && main !== ground && main !== ink ? main : usable[0] || chromatic[0]) || ink;
  const secondPool = rest.filter((c) => c !== accent && c.o.l <= 0.5 && c.lum < ink.lum + 0.3);
  const second = secondPool.length ? pick(secondPool, (c) => c.o.l) : ink;
  const hl = chromatic.filter((c) => c !== accent && c.o.l >= 0.7).sort((a, b) => b.o.l - a.o.l)[0] || null;
  // lead: the one loud colour (a highlight, a stamp). The main colour, unless it cannot be told from the ground
  const lead = main && contrast(main.hex, ground.hex) >= 1.05 ? main : hl || (main ? usable.find((c) => c !== main) : null) || accent;
  const supports = chromatic.filter((c) => c !== accent && c !== hl);
  const role = { ground, ink, second, accent };
  const shares = fillShares(all, role);
  all.forEach((c, k) => { c.share = shares[k]; });
  return { all, ground, ink, second, accent, highlight: hl, lead, supports, neutrals, chromatic, synth };
}

// Ranked foreground/ground pairs for the contrast page: every ordered pair of distinct colours with a readable result.
// Returns [{fg, bg, ratio}] best first. `minRatio` 4.5 is "any size"; `n` pairs; each colour used at most `maxUse` times as the foreground.
export function bestPairs(colours, n = 5, { minRatio = 4.5, maxUse = 2 } = {}) {
  const all = Array.isArray(colours) ? colours : normalise(colours).all;
  const cand = [];
  all.forEach((fg) => all.forEach((bg) => { if (fg !== bg && fg.hex !== bg.hex) cand.push({ fg, bg, ratio: contrast(fg.hex, bg.hex) }); }));
  // a pair earns its place by being readable and by involving a colour that is not a pure neutral on a pure neutral
  const score = (p) => Math.min(p.ratio, 12) + (p.fg.o.c >= NEUTRAL_C ? 2 : 0) + (p.bg.o.c >= NEUTRAL_C ? 1 : 0);
  cand.sort((a, b) => score(b) - score(a));
  const used = new Map(), seen = new Set(), out = [];
  for (const p of cand) {
    if (p.ratio < minRatio) continue;
    const key = [p.fg.hex, p.bg.hex].sort().join('|');
    if (seen.has(key)) continue;                       // the reverse pair says the same thing
    if ((used.get(p.fg.hex) || 0) >= maxUse) continue;
    out.push(p); seen.add(key); used.set(p.fg.hex, (used.get(p.fg.hex) || 0) + 1);
    if (out.length === n) return out;
  }
  for (const p of cand) { if (out.length === n) break; if (!out.includes(p) && !seen.has([p.fg.hex, p.bg.hex].sort().join('|'))) { out.push(p); seen.add([p.fg.hex, p.bg.hex].sort().join('|')); } }
  return out;
}

// Section fields (Fieldwork): `k` distinct fields from the palette, chromatic first, then pale neutrals, repeating a tint when short.
export function fields(pal, k = 6) {
  const base = [...pal.chromatic, ...pal.neutrals.filter((c) => c.o.l > 0.6 && c !== pal.ground), pal.ground];
  const uniq = [...new Map(base.map((c) => [c.hex, c])).values()], out = [];
  for (let i = 0; i < k; i++) {
    const c = uniq[i % uniq.length], lap = Math.floor(i / uniq.length);
    out.push(lap ? { ...c, hex: mix(c.hex, pal.ground.hex, Math.min(0.6, 0.3 * lap)), tinted: true } : c);
  }
  return out;
}

// Semantic hues for status roles. A palette colour (saturated enough) serves only the status whose hue is nearest to it, within 40 degrees.
// Each status takes the closest of its own colours; else the default.
const SEM = { success: { h: 150, d: '#2F6B4F' }, warning: { h: 75, d: '#8A5F00' }, danger: { h: 28, d: '#A8432A' } };
const hdist = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

// Info where a project set no status colours: the first brand colour with real colour whose hue is at least `gap` degrees from
// every status colour drawn beside it; none clear, undefined (the kit uses its ink).
export function infoColourFrom(candidates, statuses, gap = 40) {
  const used = statuses.map((s) => oklch(s).h);
  return candidates.find((hex) => { const o = oklch(hex); return o.c > 0.03 && used.every((h) => hdist(o.h, h) >= gap); });
}

// roles { light, dark }: the 13 role colours the system page lists, derived from the palette. `pins` (demo brands only) win.
export function rolesFrom(pal, pins) {
  if (pins?.light && pins?.dark) return pins;
  const g = pal.ground.hex, ik = pal.ink.hex, acc = pal.accent.hex, hue = pal.accent.o.h;
  const nearest = (h) => Object.keys(SEM).reduce((a, b) => (hdist(h, SEM[b].h) < hdist(h, SEM[a].h) ? b : a));
  const sem = (key, bg) => {
    const [m] = pal.chromatic.filter((c) => c.o.c > 0.07 && nearest(c.o.h) === key && hdist(c.o.h, SEM[key].h) < 40)
      .sort((a, b) => hdist(a.o.h, SEM[key].h) - hdist(b.o.h, SEM[key].h));
    return ensureContrast(m ? m.hex : SEM[key].d, bg, 4.5);
  };
  const surface = g, raised = mix(g, '#FFFFFF', 0.7), sunken = mix(g, ik, 0.05);
  const light = {
    surface, raised, sunken, text: ensureContrast(ik, surface, 12), textSoft: ensureContrast(mix(ik, g, 0.25), surface, 7), quiet: ensureContrast(mix(ik, g, 0.4), surface, 4.6),
    border: mix(g, ik, 0.16), focus: ensureContrast(acc, surface, 3), action: ik, actionLabel: g,
    success: sem('success', surface), warning: sem('warning', surface), danger: sem('danger', surface),
  };
  const dsurf = lum(ik) < 0.06 ? ik : fromOklch(0.17, Math.min(0.02, pal.ink.o.c), pal.ink.o.h || hue);
  const draised = mix(dsurf, '#FFFFFF', 0.06), dsunk = mix(dsurf, '#000000', 0.45);
  const dark = {
    surface: dsurf, raised: draised, sunken: dsunk, text: ensureContrast(g, dsurf, 12), textSoft: ensureContrast(mix(g, dsurf, 0.22), dsurf, 7), quiet: ensureContrast(mix(g, dsurf, 0.4), dsurf, 4.6),
    border: mix(dsurf, g, 0.2), focus: ensureContrast(pal.highlight ? pal.highlight.hex : acc, dsurf, 3), action: g, actionLabel: dsurf,
    success: sem('success', dsurf), warning: ensureContrast(SEM.warning.d, dsurf, 4.5), danger: sem('danger', dsurf),
  };
  return { light, dark };
}

export { oklch, hex2rgb };
