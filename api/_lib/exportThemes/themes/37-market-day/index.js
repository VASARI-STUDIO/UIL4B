// Theme 37, Market Day: a year of a stall's season calendar. Every page is twelve month columns wide, a Wattle field fills the months in season, and a price card at its foot
// says what is in. The showcase brand is the engine's deck brand (data under the slug in meta.brand), with its name and words replaced from showcase.js; the real export is the
// slot edition, which never prints them. Pages live in pages-1.js and the files after it.
import { guidelines as pages1 } from './pages-1.js';
import { guidelines as pages2 } from './pages-2.js';
import { guidelines as pages3 } from './pages-3.js';
import { guidelines as pages4 } from './pages-4.js';
import { a4 } from './pages-a4.js';
import { brandOrder, css as kitCss, portrait } from './kit.js';
import { photoCss } from './photos.js';
import { guide as uiGuide } from './lane-guide.js';
import { uiOrder } from './guide-helpers.js';
import { realCopy } from './real-copy.js';

export const meta = {
  id: '37-market-day', name: 'Market Day', tier: 'Free',
  brand: 'saltbush', // the engine's sample brand with this theme's palette and faces; its name and copy are overridden in showcase.js
  project: 'bluebush', // the showcase's demo project slug
  pages: ['16x9', 'a4-portrait'],  // the sizes a request may ask for (EXPORT_PAGES); the table entry in src/data/exportThemes.js lists the same
  fontLicences: ['SpaceMono-OFL.txt'],  // the SIL Open Font License travels in every zip beside the Space Mono file
  realCopy,  // the project's own name and colours print as words in the slot edition, not as placeholder boxes (see real-copy.js)
  mockups: false, // photo scenes on the mockup pages: false in a real export; the harness turns it on for the showcase
  guidelinesPage: { w: 1280, h: 720 }, uikitPage: { w: 1280, h: 720 }, guidePage: { w: 794, h: 1123 },
  // the theme's mono is Space Mono (OFL), for literal values and the slot notes only; its licence is named in fontLicences above
  chrome: { family: 'Space Mono', q: 'Space+Mono:wght@400', faces: [{ weight: 400, stem: 'SpaceMono-400' }] },
};

export const guidelines = { ...pages1, ...pages2, ...pages3, ...pages4 };
// the A4 portrait edition (pages-a4.js) takes its pages in a portrait ctx; a 16:9 ctx keeps its own page
for (const id of Object.keys(a4)) { const prev = guidelines[id]; guidelines[id] = (ctx) => (portrait(ctx) ? a4[id](ctx) : prev(ctx)); }
export const uikit = {};
export const guide = { ...uiGuide, order: (edition, ctx) => uiOrder(ctx) };
// the page list the document draws: only the pages that exist (the route also skips an id with no function)
export const order = (kind, ctx) => (kind === 'guide' ? uiOrder(ctx) : brandOrder(ctx).filter((id) => typeof guidelines[id] === 'function'));
export const previewId = {
  cover: 'cover', contents: 'contents', intro: 'who', personality: 'voice', voice: 'voice', 'write-this': 'words', messaging: 'words',
  logo: 'mark', 'logo-versions': 'versions', 'clear-space': 'space', 'min-size': 'space', 'logo-grounds': 'versions', 'logo-misuse': 'misuse',
  palette: 'palette', colour: 'palette', proportion: 'tints', contrast: 'pairs', 'colour-values': 'values',
  typefaces: 'faces', hierarchy: 'scale', 'type-in-use': 'hierarchy', 'type-rules': 'type-rules',
  grid: 'grid', layouts: 'compositions', 'business-card': 'print', social: 'social', digital: 'digital', summary: 'summary', 'contact-scope': 'contact',
};
// the guide row's preview ids: the old guide ids map to the page that replaced them, every other id passes through (used only for the guide row)
export const guidePreviewId = { interface: 'screen', colour: 'roles', contrast: 'roles', components: 'buttons', icons: 'space' };
export const css = (ctx) => kitCss(ctx, photoCss(ctx));
export { guideCss } from './guide-a4.js';
