// How the icon search orders what it found, and when it corrects a typo with confidence.
// Pure functions: no network, no DOM, no word lists loaded here.
//
//   confidentCorrection(words, frequency, ...)  the typed words with a rare word swapped for a common near one
//   conceptOf(name)                             an icon name without its style and size words
//   styleProfile(recentIds)                     the style, pack and corners a person keeps picking
//   rankScored(sources, ...)                    merge the answers and order them by tier, then points
//
// Order is lexicographic: tier first, then the points inside the tier. A style match is
// points, so it can reorder icons inside a tier and can never lift one across a tier.
import { classify } from './iconStyleMap.js'
import { editDistance, stemWord, typoLimit } from './iconSearch.js'

// ── Confident correction ────────────────────────────────────────────────────

/** A correction must be at least this many times as common (in packs) as the word it replaces. */
export const CORRECTION_RATIO = 10
/** A word counts as one pack when the table does not list it, so no correction is reached by a word seen in under this many packs. */
const MIN_CANDIDATE_PACKS = CORRECTION_RATIO

// Words every pack repeats to name a weight or a shape; they are never a correction.
const STYLE_WORDS = new Set([
  'outline', 'regular', 'duotone', 'duo', 'twotone', 'linear', 'broken', 'sharp', 'rounded', 'solid',
  'filled', 'fill', 'medium', 'thin', 'light', 'bold', 'line', 'hairline',
])

// frequency table -> words bucketed by length, so a lookup only measures words close in length.
const bucketCache = new WeakMap()
function bucketsOf(frequency) {
  let byLength = bucketCache.get(frequency)
  if (byLength) return byLength
  byLength = new Map()
  for (const word of Object.keys(frequency)) {
    if (STYLE_WORDS.has(word)) continue
    if (!byLength.has(word.length)) byLength.set(word.length, [])
    byLength.get(word.length).push(word)
  }
  bucketCache.set(frequency, byLength)
  return byLength
}

/**
 * Packs that use a word or its plural. "setting" and "settings" are one word for this, so
 * a plural does not make its singular look rare.
 */
function packsUsing(frequency, word) {
  const own = frequency[word] || 0
  const plural = frequency[`${word}s`] || 0
  const singular = word.endsWith('s') ? frequency[word.slice(0, -1)] || 0 : 0
  return own + plural + singular
}

/**
 * Swap the first word of the query that is rare for a near word at least ten times as common.
 *
 *   words      the tokenised query
 *   frequency  word to pack count, from src/data/iconWordFrequency.js (a word it omits is in one pack)
 *   isKnown    optional (word) => boolean for words the search already treats as real, never corrected
 *
 * A word is a candidate for correction only when it is four letters or longer and within
 * `typoLimit` edits of the replacement. A real word is common in the table, or is known to the
 * word lists, so it stays as typed; a plural of the replacement is not a typo either (the
 * singular is searched alongside). Returns `{ correctedFrom, to, words }` or null. The first
 * two are the typed and the corrected query as phrases.
 */
export function confidentCorrection(words, frequency, { isKnown } = {}) {
  if (!Array.isArray(words) || !frequency) return null
  const buckets = bucketsOf(frequency)
  for (let i = 0; i < words.length; i++) {
    const word = words[i]
    const limit = typoLimit(word)
    if (!limit) continue
    if (isKnown && (isKnown(word) || isKnown(stemWord(word)))) continue
    const typed = Math.max(1, packsUsing(frequency, word))
    const needed = Math.max(MIN_CANDIDATE_PACKS, typed * CORRECTION_RATIO)
    let best = null
    for (let len = word.length - limit; len <= word.length + limit; len++) {
      for (const cand of buckets.get(len) || []) {
        if (cand === word || cand === stemWord(word)) continue
        const packs = packsUsing(frequency, cand)
        if (packs < needed) continue
        const dist = editDistance(word, cand, limit)
        if (dist > limit) continue
        // Same first letter first (people rarely miss it), then the nearer word, then the commoner.
        const rank = [cand[0] === word[0] ? 0 : 1, dist, -packs]
        if (!best || rank[0] < best.rank[0]
          || (rank[0] === best.rank[0] && (rank[1] < best.rank[1] || (rank[1] === best.rank[1] && rank[2] < best.rank[2])))) {
          best = { cand, rank }
        }
      }
    }
    if (best) {
      const fixed = [...words.slice(0, i), best.cand, ...words.slice(i + 1)]
      return { correctedFrom: words.join(' '), to: fixed.join(' '), words: fixed }
    }
  }
  return null
}

// ── Concepts ────────────────────────────────────────────────────────────────

// Words that name a style, corner or glyph size rather than what is drawn.
const CONCEPT_SUFFIXES = new Set([
  'outline', 'filled', 'fill', 'bold', 'solid', 'line', 'light', 'thin', 'duotone', 'duo', 'twotone',
  'regular', 'rounded', 'sharp', 'mini', 'micro', 'hairline', '2',
])
const SIZE_PART = /^(?:12|16|20|24|28|32|48)$/

/**
 * What an icon draws, with its style and size words dropped: `settings-bold`, `settings-fill`
 * and `settings-24-regular` are all `settings`. At least one word is always kept.
 */
export function conceptOf(name) {
  const parts = String(name).toLowerCase().split('-')
  let stripped = false
  while (parts.length > 1) {
    const last = parts[parts.length - 1]
    // A size word counts only after a style word has gone: `arrow-16-solid`, not `arrow-16`.
    if (CONCEPT_SUFFIXES.has(last)) stripped = true
    else if (!(stripped && SIZE_PART.test(last))) break
    parts.pop()
  }
  return parts.join('-')
}

// ── Tiers ───────────────────────────────────────────────────────────────────

/** Tier numbers, best first. A tier is never crossed by points. */
export const TIER = Object.freeze({ EXACT: 1, SYNONYM: 2, WHOLE_WORD: 3, PARTIAL: 4, FUZZY: 5 })

/**
 * Which tier an icon name falls in for the words that found it.
 *   EXACT       the concept is the typed words, in any order (the singular counts as typed)
 *   SYNONYM     the concept is a whole synonym phrase
 *   WHOLE_WORD  every word is a whole word of the name
 *   PARTIAL     the words sit inside longer words of the name
 *   FUZZY       found only through a typo correction that was not confident
 * `source` is `{ kind, words }`, kind 'literal', 'stem', 'synonym' or 'typo'.
 */
export function tierOf(name, source) {
  if (source.kind === 'typo') return TIER.FUZZY
  const parts = String(name).toLowerCase().split('-')
  const core = conceptOf(name).split('-')
  const words = source.words
  const exact = core.length === words.length && words.every((w) => core.includes(w))
  const whole = words.every((w) => parts.includes(w))
  if (exact) return source.kind === 'synonym' ? TIER.SYNONYM : TIER.EXACT
  return whole ? TIER.WHOLE_WORD : TIER.PARTIAL
}

// ── Points ──────────────────────────────────────────────────────────────────

export const POPULARITY_PACK_MAX = 10
export const POPULARITY_CONCEPT_MAX = 8
/** Match my style adds these when the icon shares the person's dominant style, pack and corners. */
export const STYLE_POINTS = Object.freeze({ style: 8, pack: 3, corners: 1 })
/** Recent or saved icons needed before Match my style does anything. */
export const MY_STYLE_MIN = 3
/** Only this many of the most recent icons are read. */
export const MY_STYLE_WINDOW = 12

const splitId = (id) => {
  if (typeof id !== 'string') return null
  const at = id.indexOf(':')
  return at > 0 && at < id.length - 1 ? { pack: id.slice(0, at), name: id.slice(at + 1) } : null
}

/**
 * The style, pack and corners a person keeps picking, from `recentIds` (most recent first), or
 * null while there are fewer than MY_STYLE_MIN distinct icons. The commonest wins; a tie goes to
 * the more recent. Corners are null when none of the icons marks them.
 */
export function styleProfile(recentIds) {
  if (!Array.isArray(recentIds)) return null
  const seen = new Set()
  const picked = []
  for (const id of recentIds) {
    const parts = splitId(id)
    if (!parts || seen.has(id)) continue
    seen.add(id)
    picked.push({ pack: parts.pack, ...classify(parts.pack, parts.name) })
    if (picked.length === MY_STYLE_WINDOW) break
  }
  if (picked.length < MY_STYLE_MIN) return null
  const dominant = (key) => {
    const counts = new Map()
    for (const p of picked) if (p[key]) counts.set(p[key], (counts.get(p[key]) || 0) + 1)
    let best = null
    for (const [value, n] of counts) if (!best || n > best.n) best = { value, n }
    return best ? best.value : null
  }
  return { style: dominant('style'), pack: dominant('pack'), corners: dominant('corners'), count: picked.length }
}

/** Points for one icon from the profile: 0 to 12. */
function styleBoost(profile, pack, style, corners) {
  if (!profile) return 0
  return (profile.style && style === profile.style ? STYLE_POINTS.style : 0)
    + (profile.pack && pack === profile.pack ? STYLE_POINTS.pack : 0)
    + (profile.corners && corners === profile.corners ? STYLE_POINTS.corners : 0)
}

/**
 * Merge and order the answers.
 *
 *   sources  `[{ kind, words, ids }]` as `searchIcons` returns them; an icon found by several keeps its best tier
 *   options  `packOrder`: pack prefixes, most preferred first (sets popularity)
 *            `recentIds`: recent or saved icon ids for Match my style; ignored below MY_STYLE_MIN
 *
 * Returns items `{ id, pack, name, concept, style, corners, tier, points, popularity, styleBoost }`.
 * Order: tier, then points high to low, then the base glyph before its variants, the shorter
 * name, and the order the answers came in.
 *   popularity  0 to 10 from the pack's place in `packOrder`, plus 1 per pack in the answers that draws the concept, up to 8
 *   styleBoost  0 to 12 from `recentIds`, counted only in the EXACT, SYNONYM and WHOLE_WORD tiers
 */
export function rankScored(sources, { packOrder = [], recentIds = [] } = {}) {
  const found = new Map()
  let seq = 0
  for (const source of sources) {
    for (const id of source.ids || []) {
      const parts = splitId(id)
      if (!parts) continue
      const tier = tierOf(parts.name, source)
      const cur = found.get(id)
      if (cur) { if (tier < cur.tier) cur.tier = tier; continue }
      const concept = conceptOf(parts.name)
      found.set(id, { id, pack: parts.pack, name: parts.name, concept, tier, variant: concept !== parts.name.toLowerCase(), index: seq++ })
    }
  }

  const packsByConcept = new Map()
  for (const item of found.values()) {
    if (!packsByConcept.has(item.concept)) packsByConcept.set(item.concept, new Set())
    packsByConcept.get(item.concept).add(item.pack)
  }
  const rankOf = new Map(packOrder.map((p, i) => [p, i]))
  const span = Math.max(1, packOrder.length - 1)
  const profile = styleProfile(recentIds)

  const items = [...found.values()].map((item) => {
    const { style, corners } = classify(item.pack, item.name)
    const rank = rankOf.get(item.pack)
    const packPoints = rank === undefined ? 0 : Math.round((POPULARITY_PACK_MAX * (packOrder.length - 1 - rank)) / span)
    const popularity = packPoints + Math.min(POPULARITY_CONCEPT_MAX, packsByConcept.get(item.concept).size)
    const boost = item.tier <= TIER.WHOLE_WORD ? styleBoost(profile, item.pack, style, corners) : 0
    return { ...item, style, corners, popularity, styleBoost: boost, points: popularity + boost }
  })
  items.sort((a, b) => (a.tier - b.tier) || (b.points - a.points) || (Number(a.variant) - Number(b.variant))
    || (a.name.length - b.name.length) || (a.index - b.index))
  return items.map((item) => { const out = { ...item }; delete out.variant; delete out.index; return out })
}
