// Name fitting, measured from the font file with opentype.js (UIL4B/node_modules). Pages call fitName() before they draw a name, so a
// long brand name is shrunk through the type steps, then wrapped on spaces (never inside a word), and a page knows when it still does not fit.
// opentype.js reads TTF, OTF and WOFF. For a WOFF2 file it looks for a sibling TTF, OTF or WOFF of the same name; with none it falls back
// to an average advance (0.56 em) and says so (`approx: true`). Kerning and ligatures are ignored; a 2% margin covers them.
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const MARGIN = 1.02, AVG = 0.56;
let ot = null;
const opentype = () => (ot ??= createRequire(import.meta.url)('opentype.js'));
const cache = new Map();

// Load a font file for measuring. Returns an opentype Font, or null when it cannot be read.
export function loadFace(file) {
  if (cache.has(file)) return cache.get(file);
  let font = null;
  const tries = /\.woff2$/i.test(file) ? ['.ttf', '.otf', '.woff'].map((e) => file.replace(/\.woff2$/i, e)) : [file];
  for (const f of tries) {
    if (!existsSync(f)) continue;
    try { const b = readFileSync(f); font = opentype().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); break; } catch { /* try the next file */ }
  }
  cache.set(file, font);
  return font;
}

// The face a theme uses for a role ('display' | 'body' | 'mono') at a weight, as a measuring handle { font, weight, approx }.
export function faceFor(theme, role = 'display', weight) {
  const fam = (theme.fonts[role].match(/'([^']+)'/) || [])[1];
  const w = weight ?? (role === 'display' ? theme.type?.displayWeight ?? 500 : 400);
  const files = (theme.fonts.files || []).filter((f) => f.family === fam && (f.style || 'normal') === 'normal');
  const num = (f) => (typeof f.weight === 'string' ? parseInt(f.weight, 10) : f.weight);
  const pick = files.slice().sort((a, b) => Math.abs(num(a) - w) - Math.abs(num(b) - w))[0];
  if (!pick) return { font: null, weight: w, approx: true };
  const font = loadFace(fileURLToPath(theme.dir) + pick.file);
  return { font, weight: w, approx: !font };
}

// Width in px of one line of text. `font` is a face handle from faceFor, an opentype Font, or null (average advance).
// `track` is letter-spacing in em, applied after every character.
export function measure(text, font, size, track = 0) {
  const f = font && font.font !== undefined ? font.font : font;
  const weight = font && font.weight;
  let em = 0;
  if (f) {
    for (const ch of text) em += f.charToGlyph(ch).advanceWidth / f.unitsPerEm;
    em *= MARGIN * (weight && weight > 500 ? 1 + (weight - 500) / 4000 : 1);
  } else em = [...text].length * AVG * MARGIN;
  return em * size + [...text].length * track * size;
}

// Break text into lines no wider than maxWidth. Breaks on spaces only: a word is never split. A single word wider than the line sits
// alone on its own line and runs past maxWidth (the caller's box clips it); callers that can pick a size use fitWord or fitName first.
export function wrap(text, font, size, maxWidth, track = 0) {
  const words = String(text).split(/\s+/).filter(Boolean), lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (measure(next, font, size, track) <= maxWidth) { cur = next; continue; }
    if (cur) lines.push(cur);
    cur = w;
    // a word of more than 24 letters that is wider than the line is broken at the width, as the page itself breaks it
    while (w.length > 24 && cur.length > 1 && measure(cur, font, size, track) > maxWidth) {
      let k = cur.length - 1; while (k > 1 && measure(cur.slice(0, k), font, size, track) > maxWidth) k--;
      lines.push(cur.slice(0, k)); cur = cur.slice(k);
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

// Width of the widest word of a text at a size.
export function widestWord(text, font, size, track = 0) {
  return Math.max(0, ...String(text).split(/\s+/).filter(Boolean).map((w) => measure(w, font, size, track)));
}

// The largest size, from `size` down to `floor` in steps of `step`, at which the widest word fits `maxWidth` whole. At the floor the
// answer is the floor even if a word is still too wide (it then overflows on its own line; it is never broken).
export function fitWord(text, font, maxWidth, size, { floor = 12, step = 1, track = 0 } = {}) {
  const tr = (s) => (typeof track === 'function' ? track(s) : track);
  let s = size;
  while (s > floor && widestWord(text, font, s, tr(s)) > maxWidth) s -= step;
  return s;
}

// fitName(text, font, maxWidth, sizes, { track, maxLines }) -> { size, lines, width, fits, wrapped, approx }
// sizes: the type steps to try, largest first. Pass 1: one line at the largest size that fits. Pass 2: wrapped to at most maxLines
// (default 2) at the largest size that fits. Pass 3: the smallest size, wrapped as far as it takes (`fits` is false if over maxLines).
export function fitName(text, font, maxWidth, sizes, { track = 0, maxLines = 2 } = {}) {
  const ss = [...sizes].sort((a, b) => b - a), tr = (s) => (typeof track === 'function' ? track(s) : track);
  const approx = !(font && (font.font !== undefined ? font.font : font));
  const one = (size, lines) => ({ size, lines, width: Math.max(...lines.map((l) => measure(l, font, size, tr(size)))), fits: true, wrapped: lines.length > 1, approx });
  for (const s of ss) if (measure(text, font, s, tr(s)) <= maxWidth) return one(s, [text]);
  for (const s of ss) { if (widestWord(text, font, s, tr(s)) > maxWidth) continue; const ls = wrap(text, font, s, maxWidth, tr(s)); if (ls.length <= maxLines) return one(s, ls); }
  const s = ss[ss.length - 1], ls = wrap(text, font, s, maxWidth, tr(s));
  return { ...one(s, ls), fits: ls.length <= maxLines && widestWord(text, font, s, tr(s)) <= maxWidth };
}

// Convenience for a theme's own display face: fit a name in its display type.
export function fitDisplay(theme, text, maxWidth, sizes, opts = {}) {
  const font = faceFor(theme, 'display');
  const track = opts.track ?? ((s) => (theme.type?.track ? theme.type.track(s) : 0));
  return fitName(text, font, maxWidth, sizes, { ...opts, track });
}
