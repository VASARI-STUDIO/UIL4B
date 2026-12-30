// Colour maths for the v2 Book: contrast, ink tones per ground (SPEC 1.5), OKLCH, CMYK, tint ramps.

export const hex2rgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
export const rgb2hex = (r) => '#' + r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
export const mix = (a, b, t) => { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A.map((v, i) => v + (B[i] - v) * t)); };
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
// a book asks for the same few hundred colours thousands of times, so each is worked out once
const LUM = new Map();
export const lum = (h) => { let v = LUM.get(h); if (v === undefined) { const [r, g, b] = hex2rgb(h).map(lin); v = 0.2126 * r + 0.7152 * g + 0.0722 * b; if (LUM.size > 5000) LUM.clear(); LUM.set(h, v); } return v; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const ratioText = (a, b) => contrast(a, b).toFixed(2).replace(/\.?0+$/, (m) => (m === '.00' ? '' : m)) + ':1';

// hex -> OKLCH {l, c, h}
export function oklch(hex) {
  const [r, g, b] = hex2rgb(hex).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const c = Math.hypot(A, B); let h = (Math.atan2(B, A) * 180) / Math.PI; if (h < 0) h += 360;
  return { l: L, c, h };
}
export const oklchText = (hex) => { const o = oklch(hex); return `${(o.l * 100).toFixed(0)}% ${o.c.toFixed(3)} ${Math.round(o.h)}`; };
export function fromOklch(L, C, H) {
  const a = C * Math.cos((H * Math.PI) / 180), b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return rgb2hex(rgb.map((v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055)));
}
export const rgbText = (hex) => hex2rgb(hex).join(' ');
export function cmykText(hex) {
  const [r, g, b] = hex2rgb(hex).map((v) => v / 255), k = 1 - Math.max(r, g, b);
  if (k >= 1) return '0 0 0 100';
  return [(1 - r - k) / (1 - k), (1 - g - k) / (1 - k), (1 - b - k) / (1 - k), k].map((v) => Math.round(v * 100)).join(' ');
}
// 10 steps, 50 to 900. Lightness walks from 0.97 to 0.22 in OKLCH; the step nearest the brand colour is the colour itself.
export const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
export function ramp(hex) {
  const o = oklch(hex), Ls = [0.97, 0.93, 0.86, 0.78, 0.69, 0.6, 0.51, 0.42, 0.33, 0.24];
  let best = 0; Ls.forEach((L, i) => { if (Math.abs(L - o.l) < Math.abs(Ls[best] - o.l)) best = i; });
  const out = Ls.map((L, i) => (i === best ? hex.toUpperCase() : fromOklch(L, o.c * (i < 2 ? 0.35 : i < 4 ? 0.8 : 1), o.h)));
  return { steps: STEPS.map((s, i) => ({ step: s, hex: out[i], base: i === best })), best };
}

// A project's own ramp of `hex` (source.tintRamps), at the length it was saved with; the ramp built here when the project has none for it.
export function ownRamp(hex, source) {
  const own = source?.tintRamps?.find((r) => r.of === hex.toUpperCase());
  if (!own) return ramp(hex);
  const at = own.steps.findIndex((s) => s.hex === hex.toUpperCase()), near = (s) => Math.abs(lum(s.hex) - lum(hex));
  const best = at < 0 ? own.steps.reduce((b, s, i) => (near(s) < near(own.steps[b]) ? i : b), 0) : at;
  return { steps: own.steps.map((s, i) => ({ step: s.step, hex: s.hex, base: i === best })), best };
}

// Ink tones for a ground (SPEC 1.5): ink >= 7:1, quiet >= 5:1, soft >= 3.4:1, hair 30% of ink, wash 8%.
const TONES = new Map();
export function tones(ground, dark = '#0F0F10', light = '#F2F1EC') {
  const k = ground + dark + light;
  if (!TONES.has(k)) { if (TONES.size > 1000) TONES.clear(); TONES.set(k, tonesOf(ground, dark, light)); }
  return { ...TONES.get(k) };
}
function tonesOf(ground, dark, light) {
  let ink = contrast(dark, ground) >= contrast(light, ground) ? dark : light;
  const away = lum(ink) < 0.4 ? '#000000' : '#FFFFFF';
  for (let t = 0; contrast(ink, ground) < 7 && t <= 1; t += 0.05) ink = mix(ink, away, 0.05);
  const find = (min) => { let best = ink; for (let t = 0; t <= 1.0001; t += 0.01) { const c = mix(ink, ground, t); if (contrast(c, ground) >= min) best = c; else break; } return best; };
  return { ground, ink, quiet: find(5), soft: find(3.4), hair: mix(ground, ink, 0.3), wash: mix(ground, ink, 0.08), dark: lum(ground) < 0.3 };
}
export const textOn = (bg, dark = '#0F0F10', light = '#F5F5F2') => (contrast(dark, bg) >= contrast(light, bg) ? dark : light);
// textOn, held to 4.5:1 for small text: where neither ink reaches it (a mid-tone fill such as a dark teal, 3.5 and 4.4 to 1), the better of pure black and white.
// Where either ink already reaches 4.5:1 the pick is textOn's, so only the failing fills change.
export const readableOn = (bg, dark = '#0F0F10', light = '#F5F5F2') => {
  const pick = textOn(bg, dark, light);
  return contrast(pick, bg) >= 4.5 ? pick : contrast('#000000', bg) >= contrast('#FFFFFF', bg) ? '#000000' : '#FFFFFF';
};
export const verdict =(c) => (c >= 7 ? 'Any size' : c >= 4.5 ? 'Any size' : c >= 3 ? '24 px and up' : 'Not for text');
