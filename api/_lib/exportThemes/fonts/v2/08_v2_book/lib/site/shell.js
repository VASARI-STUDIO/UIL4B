// buildSite(theme, { edition }) -> { html, files, zip, info }. Pure string work, no browser.
// Pages come from pageFn exactly as buildDoc does it, so the Book and the site cannot drift.
import { fontCss, pageFn } from '../doc.js';
import { WIDE } from '../anatomy.js';
import { plan } from '../pagelist.js';
import { tones } from '../tones.js';
import { esc } from '../blocks.js';
import { baseCss, BOOK_CSS } from './base.css.js';
import { runtime } from './runtime.js';
import { factsFor, cp } from './facts.js';
import { buildDownloads, sizeText, zip } from './downloads.js';
import { site as foundry } from './systems/foundry.js';

const SYSTEMS = { foundry };
// The Book's FIT script (doc.js FIT_JS, not exported, copied unchanged). It fits [data-fit] wordmarks once the fonts are in.
const FIT_JS = `document.fonts.ready.then(()=>document.querySelectorAll('[data-fit]').forEach(e=>{e.dataset.b=e.dataset.b??e.style.transform;e.style.transform=e.dataset.b;const w=e.getBoundingClientRect().width,m=+e.dataset.fit;if(w>m)e.style.transform='scale('+(m/w)+') '+e.dataset.b;}))`;
const NEUTRAL = { ground: null, css: () => '' };
const range = (s) => (s.from === s.to ? String(s.from) : `${s.from} to ${s.to}`);
const folios = (s) => (s.from === s.to ? `p ${s.from}` : `pp ${s.from} to ${s.to}`);
const secLabel = (g) => (g.n ? `<span class="mono">${g.n}</span> ` : '') + esc(g.name);

export function buildSite(theme, { edition = 'pro' } = {}) {
  const site = { ...NEUTRAL, ...(theme.site || SYSTEMS[theme.id] || {}) }, pl = plan(edition, theme), B = theme.brand, pro = edition === 'pro';
  const T = tones(site.ground || theme.ground, theme.inkDark, theme.inkLight);
  const dl = buildDownloads(theme, { edition });

  // pages, as buildDoc builds them
  const html = {};
  for (const ctx of pl.pages) {
    const c = { ...ctx, sections: pl.sections, list: pl.list, size: WIDE }, fn = pageFn(theme, ctx.id);
    if (!fn) throw new Error(`no page function for ${ctx.id}`);
    html[ctx.id] = fn(theme, WIDE, c);
  }

  // groups: Front, then the Book's sections the edition has
  const front = pl.pages.filter((p) => !p.secName);
  // A kit may put its cover in section 1 (no front matter) or list a section 0 (Fieldwork's summary pages, front matter too): each page is listed once.
  const groups = [...(front.length ? [{ key: 'front', n: '', name: 'Front', pages: front, from: front[0].folio, to: front[front.length - 1].folio }] : []),
    ...pl.sections.filter((s) => s.n).map((s) => ({ key: s.key, n: String(s.n).padStart(2, '0'), name: s.name, pages: pl.pages.filter((p) => p.secName && p.secN === s.n), from: s.from, to: s.to }))];

  const nums = groups.filter((g) => g.n).map((g) => Number(g.n)), first = plan('pro', theme).sections[0];
  const numbered = nums.length > 0 && first != null && nums[0] === Number(first.n) && nums.every((v, i) => v === nums[0] + i);
  if (!numbered) for (const g of groups) g.n = '';
  const mark = (h) => theme.hooks.mark(h, T.ink, T.ink, 'site');
  const railHtml = `<nav id="rail" aria-label="Contents"${numbered ? '' : ' class="nn"'}><div class="rh"><a class="brand" href="#/">${mark(32)}<span>${esc(B.name)}</span></a><button class="cn pill sm" type="button">Close</button></div>
<ul class="secs">${groups.map((g) => `<li data-sec="${g.key}"><a class="row" href="#/${g.key}">${numbered ? `<span class="n">${g.n}</span>` : ''}<span class="nm">${esc(g.name)}</span><span class="rg">${range(g)}</span></a>
<ul class="pgs">${g.pages.filter((p) => !p.id.startsWith('open-')).map((p) => `<li><a class="row" href="#/${g.key}/${p.id}" data-id="${p.id}">${numbered ? `<span class="n">${p.secNo}</span>` : ''}<span class="nm">${esc(p.title)}</span></a></li>`).join('')}</ul></li>`).join('')}</ul>
<div class="railfoot"><a class="pill out dlk" href="#/downloads">Downloads</a><button class="tl" type="button" data-print>Print the guidelines</button></div></nav>`;

  const caption = (p) => (!numbered ? `<span>${esc(p.title)}</span>` : p.secNo ? `<span class="no">${p.secNo}</span><span>${esc(p.title)}</span>` : p.id.startsWith('open-') ? `<span class="no"></span><span>Section ${p.secN} of ${pl.sections.length}</span>` : `<span class="no">${p.folio}</span><span>${esc(p.title)}</span>`);
  const coverG = groups.find((g) => g.pages.some((p) => p.id === 'cover'));
  // The home page opens on the kit's own cover, drawn like a plate but full width; the cover is not repeated in its section's plates.
  const indexHtml = `<div id="v-index"><h1 class="vh">${esc(B.name)} Visual guidelines</h1><a class="hero" href="#/${coverG.key}/cover" data-id="cover" aria-label="${esc(B.name)}: cover"><span class="hf"><span class="stage"></span></span></a>
${groups.filter((g) => g.pages.some((p) => p.id !== 'cover')).map((g) => `<section class="srow" aria-label="${esc(g.name)}"><div class="slab">${numbered ? `<span class="mono lb num">${g.n}</span>` : ''}<h2 class="sh"><a class="sname" href="#/${g.key}">${esc(g.name)}</a></h2><span class="lb rng">${folios(g)}</span></div>
<div class="plates">${g.pages.filter((p) => p.id !== 'cover' && !p.id.startsWith('open-')).map((p) => `<a class="plate" href="#/${g.key}/${p.id}" data-id="${p.id}" data-sec="${g.key}" aria-label="${esc(g.name)}: ${esc(p.title)}"><span class="pf"><span class="stage"></span></span><span class="hov"></span><span class="cap">${caption(p)}</span></a>`).join('')}</div></section>`).join('\n')}</div>`;

  const bookHtml = `<div id="book"><h1 class="vh">${esc(B.name)} Visual guidelines</h1>
${groups.map((g, gi) => g.pages.map((p) => {
    const label = p.title + (p.secNo ? '' : '');
    return `<article class="pgw" data-id="${p.id}" data-sec="${g.key}" data-t="${esc(label)}"><div class="sbox"><div class="stage">${html[p.id]}</div><button class="sbtn" type="button" aria-label="${esc(p.title)}, view at full size"></button></div><button class="full tl" type="button">View at full size</button>
<div class="meta"><div class="ttl">${numbered ? `<span class="no">${p.secNo || p.folio}</span>` : ''}<h2>${esc(p.title)}</h2><button class="cl cp" type="button" data-h="#/${g.key}/${p.id}" aria-label="Copy link to ${esc(p.title)}"><span class="c1">Copy link</span><span class="c2" aria-hidden="true">Copied</span></button></div>${factsFor(theme, p.id, { edition, logos: dl.logos })}</div></article>`;
  }).join('\n') + `<footer class="endnav" data-sec="${g.key}">${gi ? `<a class="pv" href="#/${groups[gi - 1].key}"><span class="lb">Previous section</span><span>${secLabel(groups[gi - 1])}</span></a>` : ''}${gi < groups.length - 1 ? `<a class="nx" href="#/${groups[gi + 1].key}"><span class="lb">Next section</span><span>${secLabel(groups[gi + 1])}</span></a>` : ''}</footer>`).join('\n')}</div>`;

  const dlHtml = `<div id="v-dl" class="dl"><h1 class="h1">Downloads</h1>${dl.groups.map((g) => `<section class="grp"><h2 class="gh">${esc(g.name)}</h2>${g.sub ? `<p class="lb" style="padding-bottom:12px">${esc(g.sub)}</p>` : ''}<ul>${g.rows.map((r) => `<li class="file"><div class="fn">${esc(r.name)}</div><div class="fu lb">${esc(r.use)}</div><div class="ff mono">${r.missing ? '' : esc(r.format) + (r.size != null ? ', ' + sizeText(r.size) : '')}</div>${r.missing ? '<div class="fb lb">Not in this export</div>' : r.print ? `<button class="fb tl" type="button" data-print>Print</button>` : `<a class="fb ${r.primary ? 'pill pri ring sm' : 'tl'}" href="${esc(r.path)}" download aria-label="Download ${esc(r.name)}">Download</a>`}</li>`).join('')}</ul></section>`).join('')}</div>`;

  const css = fontCss(theme) + BOOK_CSS + (theme.css ? theme.css(WIDE) : '') + baseCss({ T, theme, site }) + site.css(T, theme);
  const made = pro ? '' : '<p class="made lb"><a href="https://uil4b.com">Made with UI L4B</a></p>';
  const doc = `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(B.name)} Visual guidelines</title><style>${css}</style><noscript><style>html:not(.ready) body{visibility:visible}#rail,.bar,#v-index,#v-dl,.meta,.full,.sbtn,#ov,.endnav{display:none!important}body{display:block;padding:0}#book{padding:24px;overflow-x:auto}</style></noscript></head>
<body data-brand="${esc(B.name)}"><a class="skip" href="#" data-skip>Skip to content</a>
<header class="bar"><a class="brand" href="#/">${mark(32)}<span>${esc(B.name)}</span></a><button id="sb" class="pill sm" type="button" aria-expanded="false" aria-controls="rail">Contents</button></header>
${railHtml}<div id="scrim"></div>
<main id="app" tabindex="-1">${indexHtml}
${bookHtml}
${dlHtml}${made}</main>
<div id="live" class="vh" aria-live="polite"></div>
<dialog id="ov" aria-label="Page at full size"><div class="obar"><button class="fz" type="button" data-m="fit" aria-pressed="true">Fit</button><button class="fl" type="button" data-m="fill" aria-pressed="false" hidden>Fill</button><button class="z1" type="button" data-m="full" aria-pressed="false">100%</button><button class="x" type="button">Close</button></div><p class="rot lb"><span class="r1">Turn your phone sideways for a bigger view</span><span class="r2">Drag sideways to read. Turn your phone for a bigger view.</span></p><div class="pan" role="region" aria-label="Page at full size"></div></dialog>
<script>${runtime(FIT_JS)}</script></body></html>`;

  const files = { ...dl.files };
  const siteZip = zip({ 'index.html': doc, ...files });
  return { html: doc, files, zip: siteZip, pages: html, info: { edition, plates: pl.pages.length, groups: groups.length, outlined: dl.outlined, ids: pl.list } };
}
