// How an icon search is asked and answered, shared by the Icon Library and the icon groups.
//
// Iconify's /search matches icon names and nothing else: no typos, no plurals, and a word
// like "bin" finds `binary` while the trash icons stay out of reach. So a query is rewritten
// here into at most three requests (the words as typed, the singular, and a synonym), their
// answers are merged, and the merge is ranked so an icon named exactly what was asked for
// comes first, with the sets mixed in the top rows.
//
//   tokenise(query)        the words that count: lowercase, no filler, at most four
//   stemWord(word)         plural to singular
//   rankIds(sources, ...)  merge and order the answers
//   planSearch(query, ..)  put misspelt words right before anything is asked
//   searchIcons(...)       ask, merge and rank
//   localMatches(...)      the same words, for the lists searched in the browser
//
// The word lists (synonyms and a vocabulary of icon-name words) are a separate chunk, loaded
// by loadLexicon() when the search field is first used. A search waits briefly for them, so a
// misspelt word can be asked for as the word meant; without them it goes out as typed.

import { RIGHT_SPELLING, respellName } from '../data/iconSpellings.js'
import { STRANGERS } from '../data/iconLookalikes.js'

/** The most /search requests one query may cost. */
export const MAX_SEARCH_REQUESTS = 3
/** The longest a search waits for the word lists, in milliseconds. */
export const LEXICON_WAIT = 1500
/** The most words of a query that are used. */
export const MAX_QUERY_WORDS = 4
/** Answers remembered per (scope, query), oldest dropped first. */
export const SEARCH_CACHE_MAX = 60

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

const VOWELS = 'aeiouy'
// Letters often written for one another.
const ALIKE = new Set(['ck', 'kc', 'cs', 'sc', 'sz', 'zs', 'gj', 'jg', 'fv', 'vf', 'fp'])

/**
 * How unlikely a slip is, from `typed` to `meant`: less for the slips people make (a letter
 * doubled or not, two swapped, one vowel for another), more for a wrong first letter.
 */
export function typoCost(typed, meant) {
  const skip = (word, i) => {
    const c = word[i]
    const cost = c === word[i - 1] || c === word[i + 1] ? 0.3
      : (c === 'c' && word[i + 1] === 'k') || (c === 'k' && word[i - 1] === 'c') ? 0.4
        : VOWELS.includes(c) || c === 'h' ? 0.5 : 1
    return cost + (i === 0 ? 0.5 : i === word.length - 1 && cost > 0.3 ? 0.2 : 0)
  }
  const swapIn = (a, b, at) => {
    const cost = VOWELS.includes(a) && VOWELS.includes(b) ? 0.55 : ALIKE.has(a + b) ? 0.6 : 1
    return cost + (at === 0 ? 0.5 : 0)
  }
  const d = Array.from({ length: typed.length + 1 }, () => new Array(meant.length + 1).fill(0))
  for (let i = 1; i <= typed.length; i++) d[i][0] = d[i - 1][0] + skip(typed, i - 1)
  for (let j = 1; j <= meant.length; j++) d[0][j] = d[0][j - 1] + skip(meant, j - 1)
  for (let i = 1; i <= typed.length; i++) {
    for (let j = 1; j <= meant.length; j++) {
      const a = typed[i - 1]
      const b = meant[j - 1]
      let best = Math.min(d[i - 1][j] + skip(typed, i - 1), d[i][j - 1] + skip(meant, j - 1), d[i - 1][j - 1] + (a === b ? 0 : swapIn(a, b, j - 1)))
      if (i > 1 && j > 1 && a !== b && a === meant[j - 2] && typed[i - 2] === b) best = Math.min(best, d[i - 2][j - 2] + 0.5)
      d[i][j] = best
    }
  }
  return d[typed.length][meant.length]
}

/** The bits that stand for a word in the filter of words to keep, out of `size`. `salt` picks the pattern. */
export function keptWordBits(word, size, salt) {
  let a = 2166136261 ^ salt
  let b = 5381
  for (let i = 0; i < word.length; i++) {
    a = Math.imul(a ^ word.charCodeAt(i), 16777619)
    b = (Math.imul(b, 33) + word.charCodeAt(i)) | 0
  }
  return Array.from({ length: 5 }, (_, i) => ((a >>> 0) + i * ((b | 1) >>> 0)) % size)
}

// One bit per letter a word holds, to pass over words too different to measure.
function lettersOf(word) {
  let mask = 0
  for (let i = 0; i < word.length; i++) mask |= 1 << ((word.charCodeAt(i) - 97) & 31)
  return mask
}
const moreThanTwo = (mask) => {
  let m = mask & (mask - 1)
  m &= m - 1
  return m !== 0
}

/**
 * The lookups the search needs from the word lists: a word's synonyms and the correction
 * for a misspelt word. `groups` is an array of arrays of terms; `vocabulary` is a
 * space-separated string, most common word first.
 */
export function buildLexicon({ groups = [], vocabulary = '', curated = [], everyday = '', realWords = '', misspelt = '', kept = '', keptSalt = 0 } = {}) {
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
  for (const word of [...curated, ...everyday.split(' ')]) if (/^\p{L}+$/u.test(word) && !rank.has(word)) rank.set(word, rank.size)
  // A wrong spelling is never a word to correct to.
  for (const wrong of RIGHT_SPELLING.keys()) rank.delete(wrong)
  const real = new Set(realWords.split(' '))

  // Candidates bucketed by length, so a lookup only measures words close in length.
  let byLength = null
  const buckets = () => {
    if (byLength) return byLength
    byLength = new Map()
    for (const [word, r] of rank) {
      if (!byLength.has(word.length)) byLength.set(word.length, [])
      byLength.get(word.length).push([word, r, lettersOf(word)])
    }
    return byLength
  }

  const known = (word) => rank.has(word) || termGroups.has(word) || real.has(word)

  const keptBits = Uint8Array.from(atob(kept), (c) => c.charCodeAt(0))
  const holds = (word) => keptWordBits(word, keptBits.length * 8, keptSalt).every((bit) => keptBits[bit >> 3] & (1 << (bit & 7)))
  const isKept = (word) => keptBits.length > 0 && (holds(word) || (stemWord(word) !== word && holds(stemWord(word))))
  const found = new Map()
  /**
   * The likeliest words meant by a misspelling, as [{ word, cost }]: one, two when they are
   * equally likely, or none.
   */
  const guesses = (word) => {
    if (found.has(word)) return found.get(word)
    let out = []
    const listed = RIGHT_SPELLING.get(word) ?? RIGHT_SPELLING.get(stemWord(word))
    if (listed) out = [{ word: listed, cost: 0, listed: true }]
    else if (typoLimit(word) && !known(word) && /^[a-z]+$/.test(word) && !isKept(word)) {
      const limit = word.length >= 6 ? 2 : 1
      const most = word.length >= 8 ? 1.6 : word.length >= 5 ? 1.2 : 0.6
      const letters = lettersOf(word)
      const near = []
      for (let len = word.length - limit; len <= word.length + limit; len++) {
        for (const [cand, r, mask] of buckets().get(len) || []) {
          if (moreThanTwo(letters & ~mask) || moreThanTwo(mask & ~letters)) continue
          if (editDistance(word, cand, limit) > limit) continue
          const cost = typoCost(word, cand)
          // Commonness only settles slips that are about as likely as each other.
          if (cost <= most) near.push({ word: cand, cost, score: cost + Math.min(r, 6000) / 40000 })
        }
      }
      near.sort((x, y) => x.score - y.score)
      out = near.filter((n, i) => i === 0 || (i === 1 && n.score - near[0].score < 0.02 && stemWord(n.word) !== stemWord(near[0].word)))
    }
    // A misspelt plural is looked for as one thing too (bateries).
    if (!out.length && !known(word) && !isKept(word) && stemWord(word) !== word && !known(stemWord(word))) out = guesses(stemWord(word))
    found.set(word, out)
    return out
  }

  /** The likeliest intended word for a misspelling, or ''. */
  const correct = (word) => guesses(word)[0]?.word ?? ''

  return { synonymsOf, known, correct, guesses, misspelt: misspelt.split(' ').filter(Boolean) }
}

let lexiconPromise = null
let lexiconLoaded = null

/**
 * Load the word lists (a separate chunk) and build the lookups. Resolves null when the chunk
 * cannot be fetched, so a search carries on without synonyms and corrections.
 */
export function loadLexicon() {
  if (!lexiconPromise) {
    lexiconPromise = import('../data/iconLexicon.js')
      .then((m) => {
        lexiconLoaded = buildLexicon({
          groups: m.ICON_SYNONYM_GROUPS, vocabulary: m.ICON_VOCABULARY, curated: m.ICON_CURATED_WORDS, everyday: m.ICON_EVERYDAY_WORDS, realWords: m.ICON_REAL_WORDS, misspelt: m.ICON_MISSPELT_NAMES, kept: m.ICON_KEPT_WORDS, keptSalt: m.ICON_KEPT_SALT,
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

/** The word lists, waited for only so long: null when they have not arrived. */
export function lexiconSoon(wait = LEXICON_WAIT) {
  if (lexiconLoaded) return Promise.resolve(lexiconLoaded)
  let timer
  return Promise.race([loadLexicon(), new Promise((resolve) => { timer = setTimeout(resolve, wait, null) })])
    .finally(() => clearTimeout(timer))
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

/**
 * What to search for, with every misspelt word put right:
 *   words, query  the words to ask for
 *   other         a second, equally likely reading, or ''
 *   typed         the words as typed, when they were changed and may yet be meant, or ''
 *   cost          how unlikely the slips are, for the worst of them
 */
export function planSearch(query, lexicon) {
  const typed = tokenise(query)
  const guesses = typed.map((word) => {
    // Words joined by a hyphen are an icon's own name, pasted in: they are meant as they are.
    if (!lexicon || /[a-z]-[a-z]/i.test(query)) return []
    // A plural of a known word is that word, not a slip.
    if (!RIGHT_SPELLING.has(word) && lexicon.known(stemWord(word))) return []
    return lexicon.guesses(word)
  })
  const words = typed.map((word, i) => guesses[i][0]?.word ?? word)
  const at = guesses.findIndex((g) => g.length > 1)
  const other = at < 0 ? '' : words.map((word, i) => (i === at ? guesses[i][1].word : word)).join(' ')
  // A listed wrong spelling is certain, and is asked for as one of the right word's spellings.
  const unsure = guesses.some((g) => g.length && !g[0].listed)
  return {
    words,
    query: words.join(' '),
    other,
    typed: unsure ? typed.join(' ') : '',
    cost: Math.max(0, ...guesses.map((g) => g[0]?.cost ?? 0)),
  }
}

/** The icons filed under a wrong spelling of these words, from the saved list, so nothing is asked for them. */
export function misspeltIds(words, lexicon, packs = null) {
  const forms = words.map((word) => [word, stemWord(word)])
  const holds = (parts) => forms.every((form) => form.some((word) => parts.includes(word)))
  return (lexicon?.misspelt ?? []).filter((id) => {
    const [pack, name] = id.split(':')
    return (!packs || packs.includes(pack)) && holds(respellName(name).split('-')) && !holds(name.split('-'))
  })
}

/** A word with this many icons of its own is a real word, and is left as typed. */
export const PLENTY = 20

// Whether the words as typed have enough of their own to be meant as they are. Real words and the
// names in our saved lists never get this far; this is for sets only an unscoped search reaches.
function meantAsTyped(typed, ids, cost) {
  const words = typed.split(' ')
  let whole = 0
  let exact = false
  for (const id of ids) {
    const { parts, core } = nameParts(id.slice(id.indexOf(':') + 1))
    if (!words.every((w) => parts.includes(w))) continue
    whole += 1
    if (core.length === words.length) exact = true
  }
  return whole >= PLENTY || (exact && cost > 0.6)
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
  const { parts, core } = nameParts(respellName(name))
  if (source.kind === 'typo') return { tier: 6, sub: 0 }
  const words = source.words
  const exact = core.length === words.length && words.every((w) => core.includes(w))
  const whole = words.every((w) => parts.includes(w))
  if (source.kind === 'literal' || source.kind === 'spelling') return exact ? { tier: 1, sub: 0 } : whole ? { tier: 2, sub: 0 } : { tier: 4, sub: 0 }
  return exact ? { tier: 3, sub: 0 } : whole ? { tier: 3, sub: 1 } : { tier: 5, sub: 0 }
}

/**
 * Merge and order the answers. `sources` is `[{ kind, words, ids }]` with kind 'literal',
 * 'spelling', 'stem', 'synonym' or 'typo', the literal first. An icon found by several keeps its best tier.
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

function asker(scopeKey, fetchIds) {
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
 * Is this icon really one for the synonym asked? The service matches a word anywhere in a name, so
 * a short synonym also brings strangers: `bot` for robot finds bottle and bottom, `host` finds
 * ghost. A synonym of up to three letters must be a whole part of the name; one of four
 * must start a part (`signin` counts for `sign in`). Two words run together count too (`doghouse`
 * for dog, `chatbot` for bot), told by `known`. The words typed, and names holding one, are never held to this.
 */
export function holdsSynonym(id, asked, typed, known = () => false) {
  const parts = respellName(String(id).split(':')[1] ?? '').split('-').map((part) => part.replace(/\d+$/, ''))
  if (typed.length && typed.every((word) => parts.some((part) => part.includes(word) || part.includes(stemWord(word))))) return true
  const joined = asked.join('')
  if (asked.length > 1 && parts.some((part) => part.includes(joined))) return true
  return asked.every((word) => word.length > 4 || typed.includes(word)
    || parts.some((part) => (word.length === 4 ? part.startsWith(word)
      : part === word || part === `${word}s` || (word.length === 3 && part.length > 6
        && ((part.startsWith(word) && known(part.slice(3))) || (part.endsWith(word) && known(part.slice(0, -3))))))))
}

/** Is the icon named for an unrelated word that only begins like the one searched (category for cat)? */
function isStranger(id, words) {
  const starts = words.length === 1 ? STRANGERS[words[0]] ?? STRANGERS[stemWord(words[0])] : null
  if (!starts) return false
  const parts = id.slice(id.indexOf(':') + 1).split('-')
  return parts.some((part) => starts.some((start) => part.startsWith(start)))
    && !parts.some((part) => stemWord(part) === stemWord(words[0]))
}

/** The answer without strangers, unless they are all there is. */
function withoutStrangers(ids, words) {
  const kept = ids.filter((id) => !isStranger(id, words))
  return kept.length ? kept : ids
}

/**
 * Is a match in a set the viewer cannot open one worth counting or showing? A short, whole word
 * typed (`pet`) must be a word of the name, not letters inside another (`trumpet`). Part of a word
 * still being typed is left to the service.
 */
export function isRealMatch(id, query, lexicon = loadedLexicon()) {
  if (isStranger(id, tokenise(query))) return false
  const short = lexicon ? tokenise(query).filter((word) => word.length < 5 && lexicon.known(word)) : []
  return !short.length || holdsSynonym(id, short, [], lexicon.known)
}

/**
 * Ask for a query and return the ranked answer. Misspelt words are searched as the words meant.
 *
 *   query     what was typed
 *   scopeKey  names the scope the answers are for (the sets searched), so answers for one
 *             scope are never served for another
 *   fetchIds  (words) => Promise<string[]>: one /search for the words, as 'pack:name' ids.
 *             Its rejection for the first words asked rejects the search; for any other
 *             variant it is treated as no answer.
 *   packOrder preferred pack order for ranking
 *   packs     the packs this search may show, or null for any
 *   lexicon   the loaded word lists, null to do without, or omitted to load them
 *
 * Resolves { ids, query, requests }. `query` is the words the answer is for. `requests` counts
 * the fetchIds calls this search made or would have made, never above MAX_SEARCH_REQUESTS.
 */
export async function searchIcons({ query, scopeKey = '', fetchIds, packOrder = [], packs = null, lexicon } = {}) {
  if (!tokenise(query).length) return { ids: [], query: '', requests: 0 }
  const ask = asker(scopeKey, fetchIds)
  const quiet = (p) => p.catch(() => [])

  // The lists say what is misspelt, so they come before the first request, but not for long.
  const lex = lexicon === undefined ? await lexiconSoon() : lexicon
  const plan = planSearch(query, lex)
  const { words } = plan

  const literal = { kind: 'literal', words, query: plan.query }
  // One request is kept for the words as typed, when they were changed.
  const room = MAX_SEARCH_REQUESTS - 1 - (plan.typed ? 1 : 0)
  const stem = stemVariant(words)
  const stemKey = stem ? [...stem.words].sort().join(' ') : ''
  const variants = [
    ...(plan.other ? [{ kind: 'literal', words: plan.other.split(' '), query: plan.other }] : []),
    ...(stem ? [stem] : []),
    // A synonym that spells the singular again is the same request; it must not take a slot.
    ...synonymVariants(words, lex).filter((v) => [...v.words].sort().join(' ') !== stemKey),
  ].slice(0, room)

  const literalAnswer = ask(literal.query)
  const typedAnswer = plan.typed ? quiet(ask(plan.typed)) : null
  const [literalIds, typedIds, ...rest] = await Promise.all([literalAnswer, typedAnswer || [], ...variants.map((v) => quiet(ask(v.query)))])
  const requests = 1 + (plan.typed ? 1 : 0) + variants.length
  const sources = [{ ...literal, ids: literalIds }, ...variants.map((v, i) => (
    { ...v, ids: v.kind === 'synonym' ? rest[i].filter((id) => holdsSynonym(id, v.words, words, lex?.known)) : rest[i] }
  ))]
  sources.push({ ...(stem ?? literal), kind: 'spelling', ids: misspeltIds(words, lex, packs) })

  if (plan.typed) {
    const own = { kind: 'literal', words: tokenise(query), query: plan.typed, ids: typedIds }
    // Nothing for the word meant, something for the words typed: theirs is the answer.
    const onlyTyped = typedIds.length > 0 && !sources.some((s) => s.ids.length)
    if (onlyTyped || meantAsTyped(plan.typed, typedIds, plan.cost)) {
      return { ids: rankIds([own], packOrder), query: plan.typed, requests }
    }
    // The few icons filed under the slip itself come last.
    sources.push({ ...own, kind: 'typo' })
  }
  return { ids: withoutStrangers(rankIds(sources, packOrder), words), query: plan.query, requests }
}

// ── Lists searched in the browser ───────────────────────────────────────────

/**
 * Does `haystack` (an icon name, or a name and its category) hold every word of the query,
 * in any order? A word also counts through its singular and, when the word lists are
 * loaded, its synonyms. For the animated sets and the built-in fallback, which are
 * searched here rather than by the service.
 */
export function localMatches(haystack, words, lexicon = loadedLexicon()) {
  const hay = respellName(String(haystack).toLowerCase())
  return words.every((word) => {
    if (hay.includes(word)) return true
    const stem = stemWord(word)
    if (stem !== word && hay.includes(stem)) return true
    if (!lexicon) return false
    return [...lexicon.synonymsOf(word), ...(stem !== word ? lexicon.synonymsOf(stem) : [])].some((alt) => hay.includes(alt))
  })
}
