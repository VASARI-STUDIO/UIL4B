// Patches to the copied book library that let a person's page edits (theme.pageEdit = { order, off }) set the page list.
// sync-v2-kits.mjs runs them after its own patches. In the text below § stands for a backtick.
const L = '08_v2_book/lib/pagelist.js'

export const EDIT_PATCHES = [
  // the page list a theme draws: its own, then the person's order and the pages they turned off (the cover stays first)
  [L, `export function pages(themeOrId) {
  if (themeOrId && typeof themeOrId === 'object') {`, `// theme.pageEdit = { order, off }: pages named in order come first, in that order, then the rest in the kit's order; off pages are left out.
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
  if (themeOrId && typeof themeOrId === 'object') {`],
  // a section's page numbers follow the order the pages are drawn in
  [L, `const inSec = sec ? sec.ids.filter((x) => list.includes(x) && !x.startsWith('open-')) : [];`, `const inSec = sec ? list.filter((x) => sec.ids.includes(x) && !x.startsWith('open-')) : [];`],
]
