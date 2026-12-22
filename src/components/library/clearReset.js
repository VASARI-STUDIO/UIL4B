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
