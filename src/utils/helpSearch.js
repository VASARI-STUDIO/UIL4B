// Search for /learn/help. The word matching is learnSearch's (the one /learn
// uses); this file only prepares what people type and says where else an answer
// already lives. It writes no answers of its own.
import { searchGuides, termsOf } from './learnSearch.js'

// Words that make a question a question and name nothing.
const FILLER = new Set(('a an and are am at be can could do does for from get have how i in is it me my of on or our '
  + 'please should the there this that to want need what when where which who why will with would you your we with').split(' '))

/** American spellings and plurals folded, so both sides of a match agree. */
export function foldWords(text) {
  return String(text || '').replace(/color/gi, 'colour')
}

/** What is worth searching for in a query: no punctuation, filler or plural s. */
export function helpTerms(query) {
  return termsOf(foldWords(query).replace(/[^\p{L}\p{N}'’\s-]/gu, ' '))
    .filter((t) => !FILLER.has(t))
    .map((t) => (t.length > 3 && t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t))
}

/**
 * Sections elsewhere on the site that answer account and money questions.
 * `words` is only searched, never shown.
 */
export const HELP_PAGES = Object.freeze([
  { slug: 'cancel', title: 'Cancelling or deleting your account', dek: 'Terms of Service, section 5', to: '/terms#terms-s5', words: 'cancel cancellation subscription unsubscribe stop paying billing delete remove close account' },
  { slug: 'refunds', title: 'Refunds', dek: 'Terms of Service, section 6', to: '/terms#terms-s6', words: 'refund money back charged charge payment' },
  { slug: 'sign-in', title: 'Accounts and sign-in', dek: 'Info centre', to: '/info#accounts', words: 'password sign in log in login email google reset forgot account' },
])

const JOB_WORDS = {
  cost: 'price pricing pay payment billing subscription upgrade',
  save: 'save sync export data account delete',
  report: 'bug problem broken contact support',
}

const asArticle = (slug, title, dek, description, sections) => ({
  slug, title: foldWords(title), dek: foldWords(dek), description: foldWords(description), sections,
})

/**
 * @param {string} query
 * @param {{ jobs: Array<{ job, texts: string[] }>, guides: Array, bodies?: object }} index
 * @returns {{ hits: Array<{ kind: 'page'|'job'|'guide', item, snippet }>, closest: boolean }}
 *   `closest` is true when nothing carried every word and these carry some.
 */
export function searchHelp(query, { jobs, guides, bodies = {} }) {
  const terms = helpTerms(query)
  if (!terms.length) return { hits: [], closest: false }

  const entries = [
    ...HELP_PAGES.map((p) => ({ kind: 'page', item: p, article: asArticle(`page:${p.slug}`, p.title, p.dek, p.words) })),
    ...jobs.map(({ job, texts }) => ({
      kind: 'job',
      item: job,
      texts,
      article: asArticle(`job:${job.id}`, job.label, job.heading, `${texts.join(' ')} ${JOB_WORDS[job.id] || ''}`),
    })),
    ...guides.map((g) => ({ kind: 'guide', item: g, article: asArticle(g.slug, g.title, g.dek, g.description, g.sections) })),
  ]
  const byArticle = new Map(entries.map((e) => [e.article, e]))
  const match = (words, prose = {}) => searchGuides(words, entries.map((e) => e.article), prose)

  // Pages first, then help answers, then guides; learnSearch's ranking within each.
  const order = { page: 0, job: 1, guide: 2 }
  const shape = (found) => found
    .map(({ article, snippet }) => ({ ...byArticle.get(article), snippet }))
    .sort((a, b) => order[a.kind] - order[b.kind])

  const all = terms.join(' ')
  const found = match(all)
  if (found.length) return { hits: shape(found), closest: false }

  const scores = new Map()
  for (const term of terms.filter((t) => t.length > 2)) {
    for (const { article } of match(term)) scores.set(article, (scores.get(article) || 0) + 1)
  }
  const best = [...scores].sort((a, b) => b[1] - a[1] || order[byArticle.get(a[0]).kind] - order[byArticle.get(b[0]).kind])
  // A word only a guide's prose carries: better that guide than nothing, but
  // never ahead of a policy or help answer that carries some of the words.
  if (!best.some(([article]) => byArticle.get(article).kind !== 'guide')) {
    const prose = Object.fromEntries(Object.entries(bodies).map(([slug, text]) => [slug, foldWords(text)]))
    const inProse = match(all, prose)
    if (inProse.length) return { hits: shape(inProse), closest: false }
  }
  return { hits: shape(best.slice(0, 3).map(([article]) => ({ article, snippet: null }))), closest: best.length > 0 }
}
