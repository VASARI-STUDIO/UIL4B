// What a "nothing matches" reset calls itself: it names only what is narrowing
// the list. `search` is the typed query, `filtered` whether any filter is set.
export function clearLabel(search, filtered) {
  if (!search.trim()) return 'Clear filters'
  return filtered ? 'Clear search and filters' : 'Clear search'
}

// The same rule for the sentence beside the button: "clear the search".
export function clearPhrase(search, filtered) {
  return clearLabel(search, filtered).replace('Clear ', 'clear the ')
}

// Why a family list is empty. A chosen category hides families the search would
// otherwise find, so the sentence names it rather than blaming the catalogue.
export function noFamilyReason(search, category) {
  const q = search.trim()
  if (!q) return `Nothing in the loaded catalogue ${category ? 'is in this category' : 'matches'}.`
  return category ? `No ${category} family contains “${q}”.` : `Nothing in the loaded catalogue contains “${q}”.`
}
