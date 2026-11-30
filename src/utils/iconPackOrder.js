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
