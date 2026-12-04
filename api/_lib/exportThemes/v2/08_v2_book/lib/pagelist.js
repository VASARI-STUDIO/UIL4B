// The page list of the v2 Book (SPEC section 2): 34 Pro pages, 12 Free pages, 7 sections.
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
export const secOf = (id) => SECTIONS.find((s) => s.ids.includes(id));

// ctx for every page of an edition. Pro folios are the Pro numbers; Free folios count the Free list.
export function plan(edition) {
  const free = edition === 'free', list = free ? FREE : PRO, total = list.length;
  const pages = list.map((id, i) => {
    const sec = secOf(id), isOpen = id.startsWith('open-');
    const inSec = sec ? sec.ids.filter((x) => list.includes(x) && !x.startsWith('open-')) : [];
    const pageNo = sec && !isOpen ? inSec.indexOf(id) + 1 : 0;
    return {
      id, folio: i + 1, total, free, edition,
      title: isOpen ? sec.name : (TITLES[id] || id),
      secN: sec ? sec.n : 0, secName: sec ? sec.name : '', secNo: sec && !isOpen ? `${sec.n}.${pageNo}` : '',
    };
  });
  const sections = SECTIONS.map((s) => {
    const ids = s.ids.filter((x) => list.includes(x));
    if (!ids.length) return null;
    const folios = ids.map((x) => list.indexOf(x) + 1);
    return { ...s, ids, from: Math.min(...folios), to: Math.max(...folios) };
  }).filter(Boolean);
  return { list, pages, sections, total, free };
}
