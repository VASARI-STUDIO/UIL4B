import { isLineIcon } from '../data/iconLineNames.js'

// Cap contributions before concatenating so later packs remain reachable.
export function concatenatePackLists(lists, perPackCap = Infinity) {
  return lists.flatMap(list => list.slice(0, perPackCap))
}

// Icons from single-colour packs first, then those from coloured packs. Both halves keep the
// order they came in, so a plain search reads as one run of ink-coloured art before the colour.
// `isColoured(pack)` says which packs draw in their own colours.
export function monoFirst(icons, isColoured) {
  return [...icons.filter(ic => !isColoured(ic.pack)), ...icons.filter(ic => isColoured(ic.pack))]
}

// Stable sorting keeps the search service's relevance order within each pack.
export function orderIconsByPack(icons, packs) {
  const rank = new Map(packs.map((pack, index) => [pack, index]))
  return [...icons].sort((a, b) => (rank.get(a.pack) ?? packs.length) - (rank.get(b.pack) ?? packs.length))
}

// Icons whose lines can be edited first, then the rest. Both halves keep the order they came in.
export function lineFirst(icons) {
  const isLine = (ic) => !!ic.pack && isLineIcon(ic.pack, ic.name)
  return [...icons.filter(isLine), ...icons.filter((ic) => !isLine(ic))]
}

// The list Best match shows. A search comes ranked, editable icons first among equal matches, so only
// a browse of a pack, a group or everything is reordered here. The other sorts set their own order.
export function browseOrder(icons, sort, source) {
  return sort === 'recommended' && ['all', 'pack', 'group'].includes(source) ? lineFirst(icons) : icons
}
