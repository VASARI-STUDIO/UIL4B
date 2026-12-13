// The doc builder: a list of pages becomes one self-contained HTML file. Fonts are inlined as base64 @font-face.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WIDE, A4 } from './anatomy.js';
import { plan } from './pagelist.js';
import { defaults } from './pages.js';
import { esc } from './blocks.js';

const BASE_CSS = (S) => `
@page{size:${S.w}px ${S.h}px;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html{background:#6B6B66}
body{display:flex;flex-direction:column;align-items:center;gap:24px;padding:24px 0}
.pg{position:relative;width:${S.w}px;height:${S.h}px;overflow:hidden;contain:size paint;flex:none;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}
.a,.t,.lg{position:absolute}
.t{overflow-wrap:normal}
svg{display:block;overflow:visible}
.btn{position:absolute;display:flex;align-items:center;justify-content:center;white-space:nowrap}
.ring::before{content:"";position:absolute;inset:-1px;padding:1.5px;border-radius:inherit;background:conic-gradient(from 140deg,var(--ring,#888,#888));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
@media print{html{background:none}body{display:block;padding:0}.pg{break-after:page}}
`;

// Fits any [data-fit="maxWidth"] element inside its box: when its transformed width is over the limit it is scaled down uniformly (misuse tiles).
// Runs once the fonts are in, so it measures the real wordmark.
const FIT_JS = `document.fonts.ready.then(()=>document.querySelectorAll('[data-fit]').forEach(e=>{e.dataset.b=e.dataset.b??e.style.transform;e.style.transform=e.dataset.b;const w=e.getBoundingClientRect().width,m=+e.dataset.fit;if(w>m)e.style.transform='scale('+(m/w)+') '+e.dataset.b;}))`;

export function fontCss(theme) {
  const dir = fileURLToPath(theme.dir);
  return theme.fonts.files.map((f) => {
    const b64 = readFileSync(dir + f.file).toString('base64');
    const fmt = f.file.endsWith('.woff2') ? 'woff2' : f.file.endsWith('.woff') ? 'woff' : 'truetype';
    return `@font-face{font-family:'${f.family}';font-weight:${f.weight};font-style:${f.style || 'normal'};src:url(data:font/${fmt};base64,${b64}) format('${fmt}')}`;
  }).join('\n');
}

export function pageFn(theme, id) {
  const h = theme.hooks.pages || {};
  if (h[id]) return h[id];
  if (id.startsWith('open-')) return theme.hooks.divider || defaults.divider;
  return defaults[id];
}

export function buildDoc(theme, { size = 'wide', edition = 'pro' } = {}) {
  const S = size === 'a4' ? A4 : WIDE, sz = { w: S.w, h: S.h, key: S.key };
  const pl = plan(edition, theme);
  const html = pl.pages.map((ctx) => {
    const c = { ...ctx, sections: pl.sections, list: pl.list, size: sz };
    const fn = pageFn(theme, ctx.id);
    if (!fn) throw new Error(`no page function for ${ctx.id}`);
    return fn(theme, sz, c);
  });
  const doc = `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><title>${esc(theme.brand.name)} Visual guidelines</title><style>${fontCss(theme)}${BASE_CSS(S)}${theme.css ? theme.css(sz) : ''}</style></head><body>${html.join('\n')}<script>${FIT_JS}</script></body></html>`;
  return { html: doc, count: html.length, ids: pl.list, size: sz };
}
