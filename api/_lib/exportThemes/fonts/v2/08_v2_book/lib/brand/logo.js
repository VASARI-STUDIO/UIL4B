// The brand's logo on a page. When the brand supplies an SVG it is drawn as given (cleaned, one colour by default so it reads on every
// ground); otherwise the symbol is a neutral monogram and the wordmark is the name set in the display face. Same call shapes as
// blocks.js (logoHtml, logo, logoIn) so a theme can swap its import. Without `theme.logo` (no brand applied) it hands back to blocks.js.
//
// theme.logo = { type: 'symbol' | 'lockup' | null, svg, mono }   (set by adapter.applyBrand)
//   symbol: a mark that sits beside the wordmark. lockup: the whole logo (mark and name) as one SVG, used for 'lockup' and 'wordmark'.
import { esc, logoHtml as baseLogoHtml, slotAttr } from '../blocks.js';
const LOGO_SLOT = { id: 'all.logo', shared: true, kind: 'logo' };
import { faceFor, fitName, measure } from './fit.js';
import { contrast } from '../tones.js';
import { paintLayers } from './shape.js';

const n = (v) => Math.round(v * 100) / 100;

// ---- SVG cleaning: the file is the user's, so scripts, event handlers, foreign objects and external references go
export function cleanSvg(svg) {
  let s = String(svg).replace(/<\?xml[\s\S]*?\?>/g, '').replace(/<!DOCTYPE[\s\S]*?>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/<(script|foreignObject|iframe|object|embed)[\s\S]*?<\/\1>/gi, '').replace(/<(script|foreignObject|iframe|object|embed)[^>]*\/>/gi, '');
  s = s.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, '').replace(/(xlink:)?href\s*=\s*("|')\s*(?!#)[^"']*\2/gi, '');
  if (!/<svg[\s>]/i.test(s)) throw new Error('logo.svg is not an SVG document');
  return s.trim();
}
// viewBox and aspect of an SVG string
export function svgBox(svg) {
  const open = svg.match(/<svg[^>]*>/i)[0];
  const vb = (open.match(/viewBox\s*=\s*["']([^"']+)["']/i) || [])[1];
  if (vb) { const [x, y, w, h] = vb.trim().split(/[\s,]+/).map(Number); return { x, y, w, h, aspect: w / h, vb: `${x} ${y} ${w} ${h}` }; }
  const w = parseFloat((open.match(/\swidth\s*=\s*["']([\d.]+)/i) || [])[1]), h = parseFloat((open.match(/\sheight\s*=\s*["']([\d.]+)/i) || [])[1]);
  if (w && h) return { x: 0, y: 0, w, h, aspect: w / h, vb: `0 0 ${w} ${h}` };
  return { x: 0, y: 0, w: 100, h: 100, aspect: 1, vb: '0 0 100 100' };
}
// Place the user's SVG at a size. mono: every fill and stroke becomes currentColor, so `color` (the foreground) paints the mark.
function placeSvg(svg, { w, h, fg, mono = true, uid = 'l', fit = 'meet' }) {
  const box = svgBox(svg), open = svg.match(/<svg[^>]*>/i)[0];
  let body = svg.slice(open.length).replace(/<\/svg>\s*$/i, '');
  if (uid) {                                          // unique ids per drawing, so repeated logos do not share clip paths
    body = body.replace(/\sid="([^"]+)"/g, ` id="${uid}-$1"`).replace(/url\(#([^)]+)\)/g, `url(#${uid}-$1)`).replace(/href="#([^"]+)"/g, `href="#${uid}-$1"`);
  }
  if (mono) {
    const paint = (_, a, v) => (/^(none|currentColor|url\(|transparent)/i.test(v) ? _ : `${a}="currentColor"`);
    const flat = (b) => b.replace(/\b(fill|stroke)="([^"]*)"/g, paint).replace(/\b(fill|stroke)\s*:\s*([^;"']+)/g, (m, a, v) => (/^\s*(none|currentColor|url\()/i.test(v) ? m : `${a}:currentColor`));
    if (hasWhite(body) && !allWhite(svg)) {
      // a near-white part is a hole, not a colour: one fill, cut by a mask in which those paints are black and every other paint white
      const mid = `${uid}-cut`, dye = (b) => b.replace(/\b(fill|stroke)="([^"]*)"/g, (m, a, v) => (/^(none|url\(|transparent)/i.test(v) ? m : `${a}="${nearWhite(v) ? '#000' : '#fff'}"`))
        .replace(/\b(fill|stroke)\s*:\s*([^;"']+)/g, (m, a, v) => (/^\s*(none|url\()/i.test(v) ? m : `${a}:${nearWhite(v) ? '#000' : '#fff'}`));
      const rf = /\sfill\s*=\s*"([^"]*)"/.exec(open), baseFill = rf && nearWhite(rf[1]) ? '#000' : '#fff';
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}" height="${n(h)}" viewBox="${box.vb}" preserveAspectRatio="xMidYMid ${fit}" style="color:${fg}"><mask id="${mid}" maskUnits="userSpaceOnUse" x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}"><g fill="${baseFill}">${dye(body)}</g></mask><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" fill="currentColor" mask="url(#${mid})"/></svg>`;
    }
    body = flat(body);
  }
  const rootFill = /\sfill\s*=/.test(open) ? '' : ' fill="currentColor"';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}" height="${n(h)}" viewBox="${box.vb}" preserveAspectRatio="xMidYMid ${fit}"${rootFill} style="color:${fg}">${body}</svg>`;
}

// A paint that reads as white (each channel 240 or more): the hole in a mark, not a colour of it.
function nearWhite(v) {
  v = String(v).trim().toLowerCase();
  if (v === 'white') return true;
  let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(v);
  if (m) { const x = m[1].length === 3 ? [...m[1]].map((c) => c + c) : m[1].match(/../g); return x.every((c) => parseInt(c, 16) >= 240); }
  m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(v);
  return !!m && [m[1], m[2], m[3]].every((c) => +c >= 240);
}
// How many different paints an SVG uses, not counting near-white (a hole), none, a gradient or a missing paint (black by default).
export function paintCount(svg) {
  const set = new Set();
  for (const m of String(svg).matchAll(/\b(?:fill|stroke)\s*(?:=\s*"([^"]*)"|:\s*([^;"'}]+))/g)) {
    const v = String(m[1] ?? m[2]).trim().toLowerCase();
    if (!v || /^(none|transparent|currentcolor|inherit|url\()/.test(v) || nearWhite(v)) continue;
    set.add(hexOf(v)?.toLowerCase() || v);
  }
  return set.size;
}
// Whether every shape of the logo is near-white: then white is its colour, not a hole in it. Each shape's paint is its own, its class's or
// its group's, black when none is given; a shape with no fill is read by its stroke.
export function allWhite(svg) {
  const text = String(svg), rules = {};
  if (text.length > 60000) return false;   // too long to read shape by shape
  for (const css of text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) for (const r of css[1].matchAll(/(?<![^{}])([^{}]+)\{([^{}]*)\}/g)) for (const c of r[1].matchAll(/\.([\w-]+)/g)) rules[c[1]] = `${rules[c[1]] || ''};${r[2]}`;
  const body = text.replace(/<style\b[\s\S]*?<\/style>/gi, '').replace(/<(defs|clipPath|mask|symbol)\b[\s\S]*?<\/\1>/gi, '');
  const stack = [{ fill: '#000000', stroke: 'none' }];
  let shapes = 0;
  for (const [, close, tag, attrs, self] of body.matchAll(/<(\/?)([a-z]+)\b((?:"[^"]*"|'[^']*'|[^'">])*?)(\/?)>/gi)) {
    const group = /^(?:svg|g|a|text)$/i.test(tag);
    if (close) { if (group && stack.length > 1) stack.pop(); continue; }
    if (!group && !/^(?:path|rect|circle|ellipse|polygon|polyline|line|use)$/i.test(tag)) continue;
    const css = `${((/\bclass\s*=\s*["']([^"']*)/i.exec(attrs) || [])[1] || '').split(/\s+/).map((c) => rules[c] || '').join(';')};${(/\bstyle\s*=\s*["']([^"']*)/i.exec(attrs) || [])[1] || ''}`;
    const top = stack[stack.length - 1], read = (k) => ([...css.matchAll(new RegExp(`(?:^|;)\\s*${k}\\s*:\\s*([^;]+)`, 'gi'))].pop() || [])[1]?.trim() || (new RegExp(`\\s${k}\\s*=\\s*["']([^"']*)`, 'i').exec(attrs) || [])[1] || top[k];
    const paint = { fill: read('fill'), stroke: read('stroke') };
    if (group && !self) stack.push(paint);
    if (/^(?:svg|g|a)$/i.test(tag)) continue;
    const used = [paint.fill, paint.stroke].filter((v) => !/^(?:none|transparent)$/i.test(v));
    if (!used.length) continue;
    if (!used.every(nearWhite)) return false;
    shapes += 1;
  }
  return shapes > 0;
}
const hasWhite = (body) => [...body.matchAll(/\b(?:fill|stroke)\s*(?:=\s*"([^"]*)"|:\s*([^;"']+))/g)].some((m) => nearWhite(m[1] ?? m[2]));
const lum = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return 0.5; const c = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const hexOf = (v) => { const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(v).trim()); return m ? '#' + (m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1]) : null; };

// A logo drawn in its own colours (a picture, or an SVG of two or more paints): as an SVG every page treats like the mark. On any ground but
// the brand's lightest colour it sits on a plate of that colour with room round it. The ground is o.ground where the caller knows it; else it
// is read from the ink: a light ink means a dark ground.
function placeColour(th, L, { w, h, fg, ground, uid }) {
  const colours = (th.colours || []).map((c) => hexOf(c.hex)).filter(Boolean);
  const paper = colours.reduce((a, c) => (lum(c) > lum(a) ? c : a), colours[0] || '#FFFFFF');
  // drawn in a box 100 units high (a width of 100 x w / h) whatever the size on the page, so a page that re-boxes the mark by its outline reads one unit
  const U = 100 / h, W = w * U, g = hexOf(ground || ''), onDark = g ? lum(g) < 0.45 : lum(hexOf(fg) || '#000000') > 0.45;
  // a see-through picture that is all near-white (`image.pale`) is the other way round: it reads on a dark ground, and takes the brand's darkest colour as its plate elsewhere
  const pale = !!L.image?.pale, dark = colours.reduce((a, c) => (lum(c) < lum(a) ? c : a), colours[0] || '#111111');
  const plate = pale ? !onDark : g ? lum(paper) - lum(g) > 0.08 : onDark, pad = plate ? 14 : 0;
  const bw = Math.max(1, W - 2 * pad), bh = 100 - 2 * pad;
  let inner;
  if (L.image) inner = `<image href="${L.image.src}" x="${pad}" y="${pad}" width="${n(bw)}" height="${n(bh)}" preserveAspectRatio="xMidYMid meet"/>`;
  else {
    const box = svgBox(L.svg), open = L.svg.match(/<svg[^>]*>/i)[0], rf = /\sfill\s*=\s*"([^"]*)"/.exec(open);
    const body = placeSvg(L.svg, { w: bw, h: bh, fg, mono: false, uid, fit: 'meet' }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    inner = `<svg x="${pad}" y="${pad}" width="${n(bw)}" height="${n(bh)}" viewBox="${box.vb}" preserveAspectRatio="xMidYMid meet"${rf ? ` fill="${rf[1]}"` : ''}>${body}</svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}" height="${n(h)}" viewBox="0 0 ${n(W)} 100">${plate ? `<rect width="${n(W)}" height="100" rx="${n(Math.min(W, 100) * 0.12)}" fill="${pale ? (lum(dark) < 0.45 ? dark : '#111111') : paper}"/>` : ''}${inner}</svg>`;
}
// A window of the logo's drawing (vb, in its own units) at a size. One paint: drawn in fg. Several paints: each keeps its colour where it reads on the ground (least, 1.6:1 unless given), else takes fg;
// a near-white part is a hole and takes the ground.
// Where one part of a logo is drawn on top of another, the two must still be told apart after a lost colour is changed. When the plain rule would run them
// together, every part's colour is chosen again: its own, the page's ink, the logo's strongest colour or the ground, changing as few as possible. null: nothing to do.
function keepParts(svg, plain0, picks, ground, least) {
  const grads = gradients(svg), flat = (v) => grads[(/^url\(#([^)]+)\)/.exec(v) || [])[1]] || hexOf(v), plain = (p) => (grads[(/^url\(#([^)]+)\)/.exec(p) || [])[1]] ? (contrast(flat(p), ground) >= least ? p : picks[0]) : plain0(p));
  const { paints, over, bare } = paintLayers(svg), fixed = (p) => nearWhite(p) || !flat(p), seen = (a, b) => contrast(flat(a), flat(b)), low = (a, b) => Math.min(least, 1.6, seen(a, b));
  const said = (p, at) => (at ? at[p] : null) ?? plain(p), clash = (at) => over.filter(([a, b]) => flat(a) && flat(b) && flat(said(a, at)) && flat(said(b, at)) && seen(said(a, at), said(b, at)) < low(a, b) - 0.01);
  // a part that never touches the page is judged by what it sits on, so it keeps its own colour there
  const inner = paints.some((p) => !fixed(p) && !bare.has(p) && plain(p) !== p);
  if (!inner && !clash(null).length && !Object.keys(grads).length) return null;
  const free = paints.filter((p) => !fixed(p)); if (!free.length || free.length > 5) return Object.fromEntries(free.map((p) => [p, p]));
  const pale = lum(ground) > 0.45; let best = null, cost = Infinity;
  const walk = (i, at) => {
    if (i < free.length) { for (const c of new Set([free[i], ...picks, ground])) walk(i + 1, { ...at, [free[i]]: c }); return; }
    let q = 0;
    for (const p of free) { const r = contrast(flat(at[p]), ground); if (at[p] !== p) q += at[p] === picks[picks.length - 1] && at[p] !== picks[0] ? 1.3 : 1; if (bare.has(p)) q += r < 1.25 ? 6 : r < least ? (pale ? 0.8 : 1.5) : 0; }
    for (const [a, b] of clash(at)) q += seen(said(a, at), said(b, at)) < 1.25 ? 6 : 3;
    if (q < cost) { cost = q; best = at; }
  };
  walk(0, {});
  return best;
}
// The gradients of a logo: { id: the middle of its stops }, so a gradient part is judged like a flat colour. A gradient counts as a colour of its own.
export function gradients(svg) {
  const out = {}, from = {}, rgb = (v) => { const m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(v); return m ? '#' + [1, 2, 3].map((i) => Math.min(255, +m[i]).toString(16).padStart(2, '0')).join('') : null; };
  for (const [, , attrs, , body = ''] of String(svg).matchAll(/<(linear|radial)Gradient\b([^>]*?)(\/>|>([\s\S]*?)<\/\1Gradient>)/gi)) {
    const id = /(?:^|\s)id=["']([^"']+)/i.exec(attrs)?.[1]; if (!id) continue;
    const stops = [...body.matchAll(/stop-color\s*(?:=\s*["']|:)\s*([^;"']+)/gi)].map((m) => m[1].trim());
    if (!stops.length) { from[id] = /href=["']#([^"']+)/i.exec(attrs)?.[1]; continue; }   // it takes its colours from another gradient
    const c = stops.map((v) => hexOf(v) ?? rgb(v)).filter(Boolean);
    out[id] = c.length ? '#' + [1, 3, 5].map((i) => Math.round(c.reduce((a, h) => a + parseInt(h.slice(i, i + 2), 16), 0) / c.length).toString(16).padStart(2, '0')).join('').toUpperCase() : '#808080';   // colours by name: a middle grey stands in for the reading, the drawing is untouched
  }
  for (const id of Object.keys(from)) { let at = from[id]; for (let i = 0; i < 5 && at && !out[at]; i++) at = from[at]; if (at && out[at]) out[id] = out[at]; }
  return out;
}
export const manyPaints = (svg) => paintCount(svg) > 1 || Object.keys(gradients(svg)).length > 0;   // a gradient is colour of its own: it is never filled with one ink
export function drawPaints(svg, { vb, w, h, fg, ground, uid, least = 1.6 }) {
  const ink = fg, many = manyPaints(svg), box = `${n(vb.x)} ${n(vb.y)} ${n(vb.w)} ${n(vb.h)}`;
  // a part whose own colour is lost here takes the logo's own strongest colour that reads, else fg
  const own = many ? [...new Set([...String(svg).matchAll(/\b(?:fill|stroke)\s*[=:]\s*["']?(#[0-9a-f]{3,6})/gi)].map((m) => hexOf(m[1])).filter((v) => v && !nearWhite(v)))].sort((a, b) => contrast(b, ground) - contrast(a, ground))[0] : null;
  if (own && contrast(own, ground) >= 4.5) fg = own;
  const shaded = Object.keys(gradients(svg)).length > 0;   // on a gradient a white part is a colour of its own: the ground showing through it could match the gradient
  const flatParts = !/stroke/i.test(String(svg));   // parts that now share a colour are closed up, or a hairline shows where they touch
  const plain = (v) => { const x = hexOf(v); return !x ? v : nearWhite(v) ? (shaded ? v : ground) : contrast(x, ground) >= least ? x : fg; };
  const sole = shaded && !paintCount(svg) && !hasWhite(String(svg).replace(/<(linear|radial)Gradient\b[\s\S]*?<\/\1Gradient>/gi, ''));   // nothing but the gradient: there is no part to keep apart, so it stays as it is
  const kept = many && !sole ? keepParts(svg, plain, [ink, own, contrast(ground, '#FFFFFF') < 3 ? '#111111' : '#FFFFFF'].map(hexOf).filter(Boolean), hexOf(ground) || '#FFFFFF', least) : null, one = (v) => { const g = kept && Object.keys(kept).find((k) => k.startsWith('url(#') && v === k.replace('url(#', `url(#${uid}-`)); return g ? (kept[g] === g ? v : kept[g]) : kept?.[hexOf(v)?.toUpperCase()] ?? plain(v); };
  let out = placeSvg(svg, { w, h, fg, mono: !many, uid });
  if (many) out = out.replace(/\b(fill|stroke)="([^"]*)"/g, (m, a, v) => { const c = one(v); return a === 'fill' && c === fg && flatParts && !kept ? `fill="${c}" stroke="${c}" stroke-width="1" vector-effect="non-scaling-stroke"` : `${a}="${c}"`; }).replace(/\b(fill|stroke)\s*:\s*([^;"']+)/g, (m, a, v) => `${a}:${one(v.trim())}`);
  if (!many && flatParts && !/<mask\b/.test(out) && (out.match(/<(path|rect|circle|ellipse|polygon)\b/g) || []).length > 1) out = out.replace(/fill="currentColor"/g, 'fill="currentColor" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"');
  return out.replace(/viewBox="[^"]*"/, `viewBox="${box}"`);
}
export const aspectOf = (L) => (L.image ? L.image.w / L.image.h : svgBox(L.svg).aspect);
const hasLogo = (L) => !!(L && (L.svg || L.image));

// Neutral monogram: the first letter of the name in a rounded square outline, set in the display face. 64 unit box.
function monogram(theme, h, fg) {
  const ch = esc([...theme.brand.name.trim()][0]?.toUpperCase() || '?');
  return `<svg width="${h}" height="${h}" viewBox="0 0 64 64"><rect x="2" y="2" width="60" height="60" rx="14" fill="none" stroke="${fg}" stroke-width="3"/><text x="32" y="45" text-anchor="middle" font-family="${esc(theme.fonts.display)}" font-weight="${theme.type.displayWeight}" font-size="38" fill="${fg}">${ch}</text></svg>`;
}

// The text wordmark. maxW (px): shrink toward 75% of the size, then wrap to two lines. Returns { html, w, h }.
function wordmark(P, size, maxW, fg) {
  const th = P.theme, name = th.brand.name, track = th.type.track(size);
  const style = (sz, extra = '') => `font-family:${th.fonts.display};font-weight:${th.type.displayWeight};${th.type.wordmarkStyle ? `font-style:${th.type.wordmarkStyle};` : ''}font-size:${sz}px;line-height:1;letter-spacing:${th.type.track(sz)}em;color:${fg};${extra}`;
  const face = faceFor(th, 'display');
  const w1 = measure(name, face, size, track);
  if (!maxW || w1 <= maxW) return { html: `<span style="${style(size)}white-space:nowrap">${esc(name)}</span>`, w: w1, h: size };
  const least = /\s/.test(name.trim()) ? 0.75 : 0.4;   // a name of one word has no space to wrap at, so it steps down further
  const sizes = []; for (let s = size; s >= Math.max(12, Math.ceil(size * least)); s--) sizes.push(s);
  const r = fitName(name, face, maxW, sizes, { track: (s) => th.type.track(s), maxLines: 2 });
  if (r.lines.length === 1) return { html: `<span style="${style(r.size)}white-space:nowrap">${esc(name)}</span>`, w: r.width, h: r.size };
  const html = `<span style="${style(r.size, 'display:block;line-height:1.08;')}white-space:nowrap">${r.lines.map(esc).join('<br>')}</span>`;
  return { html, w: r.width, h: Math.round(r.size * 1.08 * r.lines.length) };
}

// layout(P, kind, o) -> { html, w, h }: kind symbol | wordmark | lockup at height o.h; o.maxW limits the width (wordmark shrinks, then wraps)
export function layout(P, kind, o) {
  const th = P.theme, L = th.logo, h = o.h, fg = o.fg || P.T.ink, ac = o.ac || fg, uid = o.id || 'm';
  const own = hasLogo(L);
  const whole = own && L.type === 'lockup';
  const draw = (w, hh) => (L.image || L.mono === false ? placeColour(th, L, { w, h: hh, fg, ground: o.ground, uid }) : placeSvg(L.svg, { w, h: hh, fg, mono: true, uid }));
  // the customer's logo is never replaced by the letter: a square mark fills the square, a wide logo is fitted whole inside it
  const symbol = (hh) => (own ? draw(hh, hh) : th.hooks?.mark && !L ? th.hooks.mark(hh, fg, ac, uid) : monogram(th, hh, fg));
  if (kind === 'symbol') return { html: symbol(h), w: h, h };
  if (whole && (kind === 'lockup' || kind === 'wordmark')) {
    // a tall, narrow logo would fill the whole height and dominate: it takes a shorter height as it gets narrower (never below 45%)
    const ar = aspectOf(L), hh0 = o.whole ? h : Math.round(h * Math.min(1, Math.max(0.45, ar * 1.7)) * 100) / 100; let w = hh0 * ar, hh = hh0;
    if (o.maxW && w > o.maxW) { hh = Math.round((o.maxW / ar) * 100) / 100; w = o.maxW; }
    return { html: draw(w, hh), w, h: hh };
  }
  if (kind === 'wordmark') { const wm = wordmark(P, Math.round(h * 0.78), o.maxW, fg); return { html: wm.html, w: wm.w, h: wm.h }; }
  const gap = Math.round(h * 0.28), wm = wordmark(P, Math.round(h * 0.62), o.maxW ? o.maxW - h - gap : null, fg);
  return { html: `<span style="display:inline-flex;align-items:center;gap:${gap}px">${symbol(h)}${wm.html}</span>`, w: h + gap + wm.w, h: Math.max(h, wm.h) };
}

export function logoHtml(P, kind, o) { return P.theme.logo ? layout(P, kind, o).html : baseLogoHtml(P, kind, o); }
export const logoWidth = (P, kind, o) => layout(P, kind, o).w;
export const logo = (P, kind, o) => `<div class="a lg"${slotAttr(P, LOGO_SLOT, 'logo')} style="left:${n(o.x)}px;top:${n(o.y)}px;${o.w ? `width:${o.w}px;` : ''}">${logoHtml(P, kind, { ...o, maxW: o.maxW ?? o.w })}</div>`;
// a logo centred in a box (o.w and o.h are the box; o.lh is the logo height; 16 px of air each side)
export function logoIn(P, kind, o) {
  const html = logoHtml(P, kind, { ...o, h: o.lh ?? o.h, maxW: o.maxW ?? o.w - 32 });
  return `<div class="a"${slotAttr(P, LOGO_SLOT, 'logo')} style="left:${n(o.x)}px;top:${n(o.y)}px;width:${n(o.w)}px;height:${n(o.h)}px;display:flex;align-items:center;justify-content:center;">${html}</div>`;
}
