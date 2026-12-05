// How an icon search is asked and answered, shared by the Icon Library and the icon groups.
//
// Iconify's /search matches icon names and nothing else: no typos, no plurals, and a word
// like "bin" finds `binary` while the trash icons stay out of reach. So a query is rewritten
// here into at most three requests (the words as typed, the singular, and a synonym), their
// answers are merged, and the merge is ranked so an icon named exactly what was asked for
// comes first, with the sets mixed in the top rows. iconSourceMix.js adds the other
// sources (multi-weight packs, brands, flags, emoji, animated) around this one; the whole
// query may cost MAX_SEARCH_REQUESTS.
//
//   tokenise(query)        the words that count: lowercase, no filler, at most four
//   stemWord(word)         plural to singular
//   rankIds(sources, ...)  merge and order the answers
//   searchIcons(...)       ask, merge, rank, and correct a typo when little came back
//   localMatches(...)      the same words, for the lists searched in the browser
//
// The word lists (synonyms and a vocabulary of icon-name words) are a separate chunk, loaded
// by loadLexicon() when the search field is first used. Searching never needs them to start:
// the words as typed and their singular go out at once.

/** The most /search requests the open search (searchIcons) may spend on one query. */
export const OPEN_SEARCH_REQUESTS = 3
/** The most /search requests a whole query may cost across every source (iconSourceMix.js). */
export const MAX_SEARCH_REQUESTS = 6
/** A typo is looked for only when the other answers hold fewer icons than this. */
export const TYPO_BELOW = 8
/** The most words of a query that are used. */
export const MAX_QUERY_WORDS = 4
/** Answers remembered per (scope, query), oldest dropped first. */
export const SEARCH_CACHE_MAX = 120

const FILLER = new Set(['icon', 'icons', 'symbol', 'the', 'a', 'an'])
const STYLE_SUFFIXES = new Set(['outline', 'filled', 'fill', 'bold', 'solid', 'line', 'light', 'thin', 'duotone', '2'])

/** The words of a query: lowercase, split on spaces, hyphens and underscores, filler dropped. */
export function tokenise(query) {
  const all = String(query ?? '')
    .toLowerCase()
    .split(/[\s_-]+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter(Boolean)
  const kept = all.filter((w) => !FILLER.has(w))
  return (kept.length ? kept : all).slice(0, MAX_QUERY_WORDS)
}

/**
 * Plural to singular, for words of four letters or more. A stem is only ever searched
 * alongside the word as typed, so a wrong one ("news" to "new") adds lower-ranked icons
 * and takes none away.
 */
export function stemWord(word) {
  const w = String(word)
  if (w.length < 4) return w
  let stem = w
  if (w.endsWith('ies')) stem = `${w.slice(0, -3)}y`
  else if (/(ch|sh|ss|x)es$/.test(w)) stem = w.slice(0, -2)
  else if (w.endsWith('s') && !/(ss|us|is)$/.test(w)) stem = w.slice(0, -1)
  return stem.length < 3 ? w : stem
}

/** Damerau-Levenshtein distance (adjacent swaps count as one edit), or `limit + 1` once it is past `limit`. */
export function editDistance(a, b, limit = 2) {
  if (a === b) return 0
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  const rows = []
  for (let i = 0; i <= a.length; i++) {
    rows.push(new Array(b.length + 1).fill(0))
    rows[i][0] = i
  }
  for (let j = 0; j <= b.length; j++) rows[0][j] = j
  let prevMin = 0
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let d = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, rows[i - 2][j - 2] + 1)
      rows[i][j] = d
      if (d < rowMin) rowMin = d
    }
    // A swap reads two rows back, so a path is only dead once two rows in a row are past the limit.
    if (rowMin > limit && prevMin > limit) return limit + 1
    prevMin = rowMin
  }
  return Math.min(rows[a.length][b.length], limit + 1)
}

/** How far a word may be from a correction: one edit for 4 to 7 letters, two from 8, none below 4. */
export function typoLimit(word) {
  if (word.length < 4) return 0
  return word.length >= 8 ? 2 : 1
}

/**
 * The lookups the search needs from the word lists: a word's synonyms and the correction
 * for a misspelt word. `groups` is an array of arrays of terms; `vocabulary` is a
 * space-separated string, most common word first. `confident` is an optional
 * `(words, { isKnown }) => { correctedFrom, to, words } | null`, the confident typo
 * correction (see iconSearchScore.js); without it nothing is ever corrected with confidence.
 */
export function buildLexicon({ groups = [], vocabulary = '', confident = null } = {}) {
  const termGroups = new Map()
  groups.forEach((group, gi) => {
    for (const term of group) {
      if (!termGroups.has(term)) termGroups.set(term, [])
      termGroups.get(term).push(gi)
    }
  })
  const synonymCache = new Map()
  const synonymsOf = (term) => {
    if (synonymCache.has(term)) return synonymCache.get(term)
    const out = []
    for (const gi of termGroups.get(term) || []) {
      for (const other of groups[gi]) if (other !== term && !out.includes(other)) out.push(other)
    }
    synonymCache.set(term, out)
    return out
  }

  // Commonness is a word's place in the vocabulary; a word only the synonyms know comes after.
  const rank = new Map()
  vocabulary.split(' ').filter(Boolean).forEach((w) => { if (!rank.has(w)) rank.set(w, rank.size) })
  for (const term of termGroups.keys()) {
    for (const part of term.split('-')) if (/^\p{L}+$/u.test(part) && !rank.has(part)) rank.set(part, rank.size)
  }

  // Candidates bucketed by length, so a lookup only measures words close in length.
  let byLength = null
  const buckets = () => {
    if (byLength) return byLength
    byLength = new Map()
    for (const [word, r] of rank) {
      if (!byLength.has(word.length)) byLength.set(word.length, [])
      byLength.get(word.length).push([word, r])
    }
    return byLength
  }

  const known = (word) => rank.has(word) || termGroups.has(word)

  /** The likeliest intended word for a misspelling, or ''. */
  const correct = (word) => {
    const limit = typoLimit(word)
    if (!limit || known(word)) return ''
    let best = null
    for (let len = word.length - limit; len <= word.length + limit; len++) {
      for (const [cand, r] of buckets().get(len) || []) {
        const dist = editDistance(word, cand, limit)
        if (dist > limit) continue
        // Same first letter first, then the nearer word, then the commoner one.
        const score = [cand[0] === word[0] ? 0 : 1, dist, r]
        if (!best || score[0] < best.score[0]
          || (score[0] === best.score[0] && (score[1] < best.score[1] || (score[1] === best.score[1] && score[2] < best.score[2])))) {
          best = { cand, score }
        }
      }
    }
    return best ? best.cand : ''
  }

  /** The query with a rare word swapped for a far commoner near one, or null. */
  const confidentCorrection = (words) => (confident ? confident(words, { isKnown: known }) : null)

  return { synonymsOf, known, correct, confidentCorrection }
}

let lexiconPromise = null
let lexiconLoaded = null

/**
 * Load the word lists (a separate chunk) and build the lookups. Resolves null when the chunk
 * cannot be fetched, so a search carries on without synonyms and corrections.
 */
export function loadLexicon() {
  if (!lexiconPromise) {
    // The frequency table and the correction rule are their own chunks, loaded with the word lists.
    // If either cannot be fetched the lists still load, only without confident correction.
    lexiconPromise = Promise.all([
      import('../data/iconLexicon.js'),
      import('../data/iconWordFrequency.js').catch(() => null),
      import('./iconSearchScore.js').catch(() => null),
    ])
      .then(([m, freq, score]) => {
        lexiconLoaded = buildLexicon({
          groups: m.ICON_SYNONYM_GROUPS,
          vocabulary: m.ICON_VOCABULARY,
          confident: freq && score
            ? (words, opts) => score.confidentCorrection(words, freq.ICON_WORD_FREQUENCY, opts)
            : null,
        })
        return lexiconLoaded
      })
      .catch(() => { lexiconPromise = null; return null })
  }
  return lexiconPromise
}

/** Start loading the word lists without waiting for them. Safe to call on every keystroke. */
export function preloadIconLexicon() {
  loadLexicon()
}

/** The lookups once loaded, else null. For searches that cannot wait. */
export function loadedLexicon() {
  return lexiconLoaded
}

const asTerm = (words) => words.join('-')
const termWords = (term) => tokenise(term)

/** The singular of the query as a variant to ask, or null when no word changes. */
export function stemVariant(words) {
  const stems = words.map(stemWord)
  const query = stems.join(' ')
  return query === words.join(' ') ? null : { kind: 'stem', words: stems, query }
}

/**
 * Other ways to say the query, best first: the whole phrase, then each word in turn (as typed,
 * then its singular). Needs the word lists.
 */
export function synonymVariants(words, lexicon) {
  if (!lexicon) return []
  // The same words in another order are the same search, so a variant is keyed by its sorted words.
  const keyOf = (ws) => [...ws].sort().join(' ')
  const seen = new Set([keyOf(words)])
  const out = []
  const add = (all) => {
    const ws = [...new Set(all)]
    const key = keyOf(ws)
    if (seen.has(key) || key.length < 2) return
    seen.add(key)
    out.push({ kind: 'synonym', words: ws, query: ws.join(' ') })
  }
  for (const alt of lexicon.synonymsOf(asTerm(words))) add(termWords(alt))
  words.forEach((word, i) => {
    const forms = [word]
    const stem = stemWord(word)
    if (stem !== word) forms.push(stem)
    for (const form of forms) {
      for (const alt of lexicon.synonymsOf(form)) add([...words.slice(0, i), ...termWords(alt), ...words.slice(i + 1)])
    }
  })
  return out
}

/** The query with its first unknown word corrected, as { words, query }, or null. One correction per query. */
export function correctQuery(words, lexicon) {
  if (!lexicon) return null
  for (let i = 0; i < words.length; i++) {
    const word = words[i]
    if (lexicon.known(word) || lexicon.known(stemWord(word))) continue
    const fix = lexicon.correct(word)
    if (fix) {
      const fixed = [...words.slice(0, i), fix, ...words.slice(i + 1)]
      return { kind: 'typo', words: fixed, query: fixed.join(' ') }
    }
  }
  return null
}

// ── Ranking ─────────────────────────────────────────────────────────────────

function nameParts(name) {
  const parts = name.toLowerCase().split('-')
  const core = parts.length > 1 && STYLE_SUFFIXES.has(parts[parts.length - 1]) ? parts.slice(0, -1) : parts
  return { parts, core, variant: core.length !== parts.length }
}

/**
 * Which tier an icon name falls in for the words that found it.
 *   1  the name is the words as typed, in any order, with or without one style suffix
 *   2  every typed word is a whole part of the name
 *   3  the same for the singular or a synonym (exact name first)
 *   4  found by the words as typed, in part of a name only
 *   5  found by a variant, in part of a name only
 *   6  found by a typo correction
 */
function tierFor(name, source) {
  const { parts, core } = nameParts(name)
  if (source.kind === 'typo') return { tier: 6, sub: 0 }
  const words = source.words
  const exact = core.length === words.length && words.every((w) => core.includes(w))
  const whole = words.every((w) => parts.includes(w))
  if (source.kind === 'literal') return exact ? { tier: 1, sub: 0 } : whole ? { tier: 2, sub: 0 } : { tier: 4, sub: 0 }
  return exact ? { tier: 3, sub: 0 } : whole ? { tier: 3, sub: 1 } : { tier: 5, sub: 0 }
}

/**
 * Merge and order the answers. `sources` is `[{ kind, words, ids }]` with kind 'literal',
 * 'stem', 'synonym' or 'typo', the literal first. An icon found by several keeps its best tier.
 * Within a tier the base glyph comes before its own style variants. In the first three tiers
 * the sets take turns, one icon each, in `packOrder`, so the top rows show several sets
 * rather than ten variants from one. Below that, `packOrder`, then the shorter name, then
 * the order the service gave. `packOrder` is a list of pack prefixes, most preferred first.
 */
export function rankIds(sources, packOrder = []) {
  const packRank = new Map(packOrder.map((p, i) => [p, i]))
  const found = new Map()
  let seq = 0
  for (const source of sources) {
    for (const id of source.ids || []) {
      if (typeof id !== 'string') continue
      const at = id.indexOf(':')
      if (at <= 0 || at === id.length - 1) continue
      const name = id.slice(at + 1)
      const { tier, sub } = tierFor(name, source)
      const score = tier * 10 + sub
      const cur = found.get(id)
      if (cur) { if (score < cur.score) cur.score = score; continue }
      const { variant } = nameParts(name)
      found.set(id, { id, pack: id.slice(0, at), name, score, variant, index: seq++ })
    }
  }

  const buckets = new Map()
  for (const item of found.values()) {
    if (!buckets.has(item.score)) buckets.set(item.score, [])
    buckets.get(item.score).push(item)
  }
  // A pack the order does not name comes after the ones it does, in the order first seen.
  const rankOf = (pack) => (packRank.has(pack) ? packRank.get(pack) : packOrder.length)
  const byName = (a, b) => (a.variant - b.variant) || (a.name.length - b.name.length) || (a.index - b.index)

  const out = []
  for (const score of [...buckets.keys()].sort((a, b) => a - b)) {
    const items = buckets.get(score)
    if (score >= 40) {
      items.sort((a, b) => (rankOf(a.pack) - rankOf(b.pack)) || (a.name.length - b.name.length) || (a.index - b.index))
      for (const it of items) out.push(it.id)
      continue
    }
    const perPack = new Map()
    for (const it of items) {
      if (!perPack.has(it.pack)) perPack.set(it.pack, [])
      perPack.get(it.pack).push(it)
    }
    const lanes = [...perPack.entries()]
      .sort((a, b) => (rankOf(a[0]) - rankOf(b[0])) || (a[1][0].index - b[1][0].index))
      .map(([, list]) => list.sort(byName))
    for (let round = 0; lanes.some((l) => round < l.length); round++) {
      for (const lane of lanes) if (round < lane.length) out.push(lane[round].id)
    }
  }
  return out
}

// ── Searching ───────────────────────────────────────────────────────────────

const answerCache = new Map()

/** Forget every remembered answer. For tests. */
export function clearSearchCache() {
  answerCache.clear()
}

/**
 * `ask(query)` for one scope: the remembered answer when there is one, else `fetchIds(query)`.
 * The memory is shared by every scope (keyed by scope and words), so the other sources of a
 * query use it too.
 */
export function asker(scopeKey, fetchIds) {
  return (query) => {
    const key = `${scopeKey}\u0001${query}`
    if (answerCache.has(key)) {
      const hit = answerCache.get(key)
      answerCache.delete(key)
      answerCache.set(key, hit)
      return hit
    }
    const pending = Promise.resolve(fetchIds(query)).then((ids) => (Array.isArray(ids) ? ids : []))
    answerCache.set(key, pending)
    while (answerCache.size > SEARCH_CACHE_MAX) answerCache.delete(answerCache.keys().next().value)
    // A failed ask is not remembered, so the next try goes out again.
    pending.catch(() => { if (answerCache.get(key) === pending) answerCache.delete(key) })
    return pending
  }
}

/**
 * Ask for a query and return the ranked answer.
 *
 *   query     what was typed
 *   scopeKey  names the scope the answers are for (the sets searched), so answers for one
 *             scope are never served for another
 *   fetchIds  (words) => Promise<string[]>: one /search for the words, as 'pack:name' ids.
 *             Its rejection for the words as typed rejects the search; for any other
 *             variant it is treated as no answer.
 *   packOrder preferred pack order for ranking
 *   lexicon   the loaded word lists, or omitted to load them
 *
 *   exact     true to search the words as typed, with no confident correction
 *
 * Resolves { ids, correction, correctedFrom, to, sources, requests }.
 *   correctedFrom, to  the typed and the corrected query, as phrases, when a confident correction
 *                      ran; '' for both otherwise. A rare word near a far commoner one
 *                      ("calender", "calendar") is corrected even when icons named as typed
 *                      exist, and `ids` then holds the corrected answer instead of the typed
 *                      one. If the corrected query finds nothing, nothing is corrected.
 *   correction         a corrected spelling to offer, and only when nothing else matched; when
 *                      something did, the corrected spelling's icons are already in `ids`, last
 *   sources            the answers ids were ranked from, for rankScored (iconSearchScore.js)
 *   requests           the fetchIds calls this search made or would have made, never above
 *                      OPEN_SEARCH_REQUESTS
 */
export async function searchIcons({ query, scopeKey = '', fetchIds, packOrder = [], lexicon, exact = false } = {}) {
  const words = tokenise(query)
  if (!words.length) return { ids: [], correction: '', correctedFrom: '', to: '', sources: [], requests: 0 }
  const ask = asker(scopeKey, fetchIds)
  const quiet = (p) => p.catch(() => [])

  const literal = { kind: 'literal', words, query: words.join(' ') }
  const literalAnswer = ask(literal.query)
  // Nothing may wait on the word lists before the first request is out, and a rejection
  // here is reported through Promise.all below, not as an unhandled one.
  literalAnswer.catch(() => {})
  const stem = stemVariant(words)
  const stemAnswer = stem ? quiet(ask(stem.query)) : null

  const lex = lexicon || await loadLexicon()
  // A confident correction is asked for whatever the typed words found, and takes a request.
  const confident = exact || !lex?.confidentCorrection ? null : lex.confidentCorrection(words)
  const fixAnswer = confident ? quiet(ask(confident.words.join(' '))) : null
  const used = 1 + (stem ? 1 : 0) + (confident ? 1 : 0)
  // A synonym that spells the singular again is the same request; it must not take a slot.
  const stemKey = stem ? [...stem.words].sort().join(' ') : ''
  // Synonyms are of the corrected words when there is a correction, so they are ready if it holds.
  const synonyms = synonymVariants(confident ? confident.words : words, lex)
    .filter((v) => [...v.words].sort().join(' ') !== stemKey)
    .slice(0, Math.max(0, OPEN_SEARCH_REQUESTS - used))
  const synonymAnswers = synonyms.map((v) => quiet(ask(v.query)))

  const [literalIds, stemIds, fixIds, ...synonymIds] = await Promise.all([literalAnswer, stemAnswer || [], fixAnswer || [], ...synonymAnswers])
  const corrected = !!confident && fixIds.length > 0
  const sources = []
  if (corrected) {
    // The corrected words stand in for the typed ones, so they rank as typed.
    sources.push({ kind: 'literal', words: confident.words, query: confident.to, ids: fixIds })
  } else {
    sources.push({ ...literal, ids: literalIds })
    if (stem) sources.push({ ...stem, ids: stemIds })
  }
  synonyms.forEach((v, i) => sources.push({ ...v, ids: synonymIds[i] }))

  let requests = used + synonyms.length
  const total = new Set(sources.flatMap((s) => s.ids)).size
  let correction = ''
  if (!corrected && total < TYPO_BELOW && requests < OPEN_SEARCH_REQUESTS) {
    const fix = correctQuery(words, lex)
    if (fix) {
      requests += 1
      const ids = await quiet(ask(fix.query))
      if (ids.length) {
        if (total === 0) correction = fix.query
        else sources.push({ ...fix, ids })
      }
    }
  }
  return {
    ids: rankIds(sources, packOrder),
    correction,
    correctedFrom: corrected ? confident.correctedFrom : '',
    to: corrected ? confident.to : '',
    sources,
    requests,
  }
}

// ── Lists searched in the browser ───────────────────────────────────────────

/**
 * Does `haystack` (an icon name, or a name and its category) hold every word of the query,
 * in any order? A word also counts through its singular and, when the word lists are
 * loaded, its synonyms. For the animated sets and the built-in fallback, which are
 * searched here rather than by the service.
 */
export function localMatches(haystack, words, lexicon = loadedLexicon()) {
  const hay = String(haystack).toLowerCase()
  return words.every((word) => {
    if (hay.includes(word)) return true
    const stem = stemWord(word)
    if (stem !== word && hay.includes(stem)) return true
    if (!lexicon) return false
    return [...lexicon.synonymsOf(word), ...(stem !== word ? lexicon.synonymsOf(stem) : [])].some((alt) => hay.includes(alt))
  })
}
