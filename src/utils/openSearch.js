// Lets a page open the header's search, holding what it should start with.
export const SEARCH_EVENT = 'uil4b:search'
export const openSearch = (query = '') => window.dispatchEvent(new CustomEvent(SEARCH_EVENT, { detail: { query } }))
