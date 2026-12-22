// What a person typed, turned into what the index can answer. No DOM and no
// imports, so every search (and `node --test`) reads the same rules.

// Pages a visitor looks for by name that are not tools.
export const SEARCH_PAGES = [
  { id: 'go-plans', label: 'Plans and pricing', path: '/plans', keywords: ['pricing', 'price', 'prices', 'plans', 'upgrade', 'pro', 'subscription', 'billing', 'cost'] },
  { id: 'go-login', label: 'Log in', path: '/login', keywords: ['login', 'log in', 'sign in', 'signin', 'sign up', 'signup', 'register', 'account'] },
]

// Everyday words for things the index names differently. Tried only when the
// words as typed find nothing.
const SYNONYMS = {
  jpg: 'jpeg',
  photo: 'image',
  photos: 'image',
  picture: 'image',
  pictures: 'image',
}

// Both spellings of colour, singular and plural, are always the same question.
export function spellings(query) {
  if (!/colou?r/.test(query)) return [query]
  const us = query.replace(/colour/g, 'color')
  const au = us.replace(/color/g, 'colour')
  const singular = [us, au].map(q => q.replace(/colou?rs\b/g, (word) => word.slice(0, -1)))
  return [...new Set([query, us, au, ...singular])]
}

// Edits between two words, a swap of neighbouring letters counting as one.
export function editDistance(a, b) {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i])
  for (let j = 1; j <= b.length; j += 1) rows[0][j] = j
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let best = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) best = Math.min(best, rows[i - 2][j - 2] + 1)
      rows[i][j] = best
    }
  }
  return rows[a.length][b.length]
}

// The closest word the index knows. Short words are left alone: one letter turns
// "logo" into "log", which is a different question.
function correct(word, vocabulary) {
  if (word.length < 5 || vocabulary.some(v => v.startsWith(word))) return word
  const limit = word.length >= 7 ? 2 : 1
  let found = word
  let best = limit + 1
  for (const candidate of vocabulary) {
    if (candidate[0] !== word[0]) continue
    const distance = editDistance(word, candidate)
    if (distance < best) { best = distance; found = candidate }
  }
  return found
}

/**
 * The query strings to match `items` against. The words as typed win; synonyms,
 * then typo corrections, are tried only when those find nothing, so a query that
 * works today gives the same results in the same order.
 */
export function searchQueries(query, items, matches) {
  const found = (queries) => queries.some(q => items.some(item => matches(item, q)))
  const typed = spellings(query)
  if (!query || found(typed)) return typed
  const synonym = query.split(' ').map(word => SYNONYMS[word] || word).join(' ')
  if (synonym !== query && found(spellings(synonym))) return spellings(synonym)
  const vocabulary = [...new Set(items.flatMap(item => (
    [item.label, ...(item.keywords || [])].join(' ').toLowerCase().split(/[^a-z0-9]+/)
  )).filter(word => word.length > 3))]
  const corrected = synonym.split(' ').map(word => correct(word, vocabulary)).join(' ')
  return found(spellings(corrected)) ? spellings(corrected) : typed
}
