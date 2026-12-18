// The page list of the v2 Book (SPEC section 2): 34 Pro pages, 12 Free pages, 7 sections.
// These are the DEFAULTS. A theme may declare its own as theme.pagelist = { PRO, FREE, SECTIONS, TITLES }; read them through pages(theme).
export const PRO = ['cover', 'contents',
  'open-brand', 'who', 'lines', 'voice', 'words',
  'open-logo', 'mark', 'versions', 'space', 'misuse',
  'open-colour', 'palette', 'system', 'tints', 'wheel', 'pairs', 'proportion',
  'open-type', 'faces', 'weights', 'scale', 'type-use',
  'open-graphic', 'device', 'grid', 'imagery',
  'open-use', 'digital', 'print', 'social',
  'summary', 'contact'];
export const FREE = ['cover', 'contents', 'mark', 'versions', 'palette', 'system', 'tints', 'wheel', 'faces', 'scale', 'summary', 'contact'];

export const SECTIONS = [
  { n: 1, name: 'Brand', key: 'brand', ids: ['open-brand', 'who', 'lines', 'voice', 'words'] },
  { n: 2, name: 'Logo', key: 'logo', ids: ['open-logo', 'mark', 'versions', 'space', 'misuse'] },
  { n: 3, name: 'Colour', key: 'colour', ids: ['open-colour', 'palette', 'system', 'tints', 'wheel', 'pairs', 'proportion'] },
  { n: 4, name: 'Type', key: 'type', ids: ['open-type', 'faces', 'weights', 'scale', 'type-use'] },
  { n: 5, name: 'Graphic system', key: 'graphic', ids: ['open-graphic', 'device', 'grid', 'imagery'] },
  { n: 6, name: 'In use', key: 'use', ids: ['open-use', 'digital', 'print', 'social'] },
  { n: 7, name: 'Close', key: 'close', ids: ['summary', 'contact'] },
];
export const TITLES = {
  cover: 'Cover', contents: 'Contents', who: 'The brand', lines: 'Lines', voice: 'Voice', words: 'Write this, not this',
  mark: 'The mark', versions: 'Lockups', space: 'Clear space and minimum size', misuse: 'What not to do',
  palette: 'Brand colours', system: 'Colour system', tints: 'Tint ramps', wheel: 'Colour wheel', pairs: 'Contrast pairs', proportion: 'Proportion',
  faces: 'Typefaces', weights: 'Weights and characters', scale: 'Type scale', 'type-use': 'Type in use',
  device: 'The drawn device', grid: 'Layout grid', imagery: 'Imagery', digital: 'On screen', print: 'In print', social: 'In a feed',
  summary: 'The book on one page', contact: 'Contact',
};

// ---- per-theme page lists -------------------------------------------------------------------------------------------------
// theme.pagelist = { PRO, FREE, SECTIONS, TITLES }, every key optional (a missing one falls back to the default above).
//   PRO, FREE   page ids in book order. Pro order is the order of <section class="pg"> in the document. FREE must be a subset of PRO.
//   SECTIONS    [{ n, name, key, ids }]: n defaults to index + 1, key to a slug of the name. ids lists the section's pages in order.
//               An opener is the section's id that starts with `open-` (pageFn draws it with the theme's divider hook); a section
//               with no `open-` id has no opener. An id in no section is front matter: empty secNo and secName, so the running
//               head shows the page title alone.
//   TITLES      id -> title, merged over the default TITLES: a theme lists only the titles it changes.
// pages(themeOrId) returns { PRO, FREE, SECTIONS, TITLES }. A theme object with no pagelist (or an unknown id) gets the defaults,
// the same objects as the exports above. A string id resolves to a pagelist an earlier pages(theme) call has seen.
const REG = new Map(), CACHE = new WeakMap();
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const DEFAULTS = { PRO, FREE, SECTIONS, TITLES };

function declared(theme) {
  const pl = theme.pagelist, who = `theme ${theme.id || '?'} pagelist`;
  const pro = pl.PRO || PRO, free = pl.FREE || FREE;
  const dup = (a) => a.find((x, i) => a.indexOf(x) !== i);
  for (const [k, l] of [['PRO', pro], ['FREE', free]]) { const d = dup(l); if (d) throw new Error(`${who}: ${k} lists ${d} twice`); }
  for (const must of ['cover', 'palette']) if (!pro.includes(must)) throw new Error(`${who}: PRO must keep ${must}`);
  const stray = free.find((x) => !pro.includes(x));
  if (stray) throw new Error(`${who}: FREE has ${stray}, which is not in PRO`);
  const secs = (pl.SECTIONS || SECTIONS).map((s, i) => ({ ...s, n: s.n ?? i + 1, key: s.key || slug(s.name) }));
  const seen = new Map();
  for (const s of secs) for (const x of s.ids) {
    if (seen.has(x)) throw new Error(`${who}: ${x} is in sections ${seen.get(x)} and ${s.n}`);
    seen.set(x, s.n);
  }
  // The site groups pages by section (front matter first), so a list must run front matter, then each section's pages together and in order.
  for (const [k, l] of [['PRO', pro], ['FREE', free]]) {
    let last = null;
    const runs = new Map();
    l.forEach((x, i) => {
      const n = seen.get(x) ?? 0;
      if (n !== last) {
        if (runs.has(n)) throw new Error(`${who}: ${k} splits ${n ? `section ${n}` : 'the front matter'} (${x} is not next to the rest)`);
        runs.set(n, i);
        if (!n && last) throw new Error(`${who}: ${k} has front matter (${x}) after a section; front matter goes first`);
      }
      last = n;
    });
    for (const s of secs) {
      const ids = s.ids.filter((x) => l.includes(x));
      if (ids.some((x, i) => l.indexOf(x) !== l.indexOf(ids[0]) + i)) throw new Error(`${who}: ${k} lists section ${s.n} out of its SECTIONS order`);
    }
  }
  return { PRO: pro, FREE: free, SECTIONS: secs, TITLES: pl.TITLES ? { ...TITLES, ...pl.TITLES } : TITLES };
}

// theme.pageEdit = { order, off }: pages named in order come first, in that order, then the rest in the kit's order; off pages are left out.
// A person may move a page across sections, so the edited lists are not held to the section order the kit's own list is.
const EDITED = new WeakMap();
function edited(theme, r) {
  let e = EDITED.get(theme);
  if (e) return e;
  const { order = [], off = [] } = theme.pageEdit;
  const sort = (list) => {
    const head = order.filter((x) => list.includes(x)), rest = list.filter((x) => !head.includes(x));
    const all = [...head, ...rest].filter((x) => !off.includes(x) || x === 'cover');
    return all.includes('cover') ? ['cover', ...all.filter((x) => x !== 'cover')] : all;
  };
  const pro = sort(r.PRO);
  e = { ...r, PRO: pro, FREE: sort(r.FREE).filter((x) => pro.includes(x)) };
  EDITED.set(theme, e);
  return e;
}
export function pages(themeOrId) {
  const r = basePages(themeOrId);
  return themeOrId && typeof themeOrId === 'object' && themeOrId.pageEdit ? edited(themeOrId, r) : r;
}
function basePages(themeOrId) {
  if (themeOrId && typeof themeOrId === 'object') {
    const theme = themeOrId;
    if (!theme.pagelist) return DEFAULTS;
    let r = CACHE.get(theme);
    if (!r) { r = declared(theme); CACHE.set(theme, r); if (theme.id) REG.set(theme.id, r); }
    return r;
  }
  return REG.get(themeOrId) || DEFAULTS;
}
export const secOf = (id, themeOrId) => pages(themeOrId).SECTIONS.find((s) => s.ids.includes(id));

// ctx for every page of an edition. Pro folios are the Pro numbers; Free folios count the Free list.
// plan(edition, themeOrId): the lists come from pages(themeOrId), so a theme's own list sets the order, titles and sections.
export function plan(edition, themeOrId) {
  const { PRO: P, FREE: F, SECTIONS: SECS, TITLES: T } = pages(themeOrId);
  const free = edition === 'free', list = free ? F : P, total = list.length;
  const pg = list.map((id, i) => {
    const sec = secOf(id, themeOrId), isOpen = id.startsWith('open-');
    const inSec = sec ? list.filter((x) => sec.ids.includes(x) && !x.startsWith('open-')) : [];
    const pageNo = sec && !isOpen ? inSec.indexOf(id) + 1 : 0;
    return {
      id, folio: i + 1, total, free, edition,
      title: isOpen && sec ? sec.name : (T[id] || id),
      secN: sec ? sec.n : 0, secName: sec ? sec.name : '', secNo: sec && !isOpen ? `${sec.n}.${pageNo}` : '',
    };
  });
  const sections = SECS.map((s) => {
    const ids = s.ids.filter((x) => list.includes(x));
    if (!ids.length) return null;
    const folios = ids.map((x) => list.indexOf(x) + 1);
    return { ...s, ids, from: Math.min(...folios), to: Math.max(...folios) };
  }).filter(Boolean).sort((a, b) => a.from - b.from);
  return { list, pages: pg, sections, total, free };
}
