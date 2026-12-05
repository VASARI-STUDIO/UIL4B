// One search, every source, one merged list.
//
// The open /search (iconSearch.js) answers at most 128 ids and only by icon name, so brand
// marks, flags, emoji and the animated sets never reached the top of it. This module asks
// them as well and merges everything into one list where each item carries a `type`
// (icon, brand, flag, emoji, animated) and a `style` (from iconStyleMap.js):
//
//   A  the open search          searchIcons, up to OPEN_SEARCH_REQUESTS requests
//   B  multi-weight packs        one /search over the packs that draw bold, duotone and thin
//   C  brand marks               the Logo.dev list in the browser, plus one /search over the brand packs
//   D  flags                     the country table in the browser, plus one /search for a "flag" query
//   E  emoji                     the emoji keyword index in the browser, mapped to noto and twemoji names
//   F  animated sets             the pack lists the page already holds, matched by name and alias
//
// Every source is gated before the merge: a pack the viewer's tier cannot see is never asked
// for, and its ids are dropped from every answer (canSeeIcon). A source that fails answers
// nothing; only the open search's own failure fails the query. A query costs at most
// MAX_SEARCH_REQUESTS /search calls, sent in parallel.
import { canSeeIcon, canSeePack, ICON_PACK_TIERS, isAnimatedPack, ANIMATED_PACKS } from '../data/iconPackTiers.js'
import { FLAG_NAMES } from '../data/flagNames.js'
import { LOGODEV_BRANDS } from '../data/logoDevBrands.js'
import { asker, loadLexicon, localMatches, searchIcons, tokenise } from './iconSearch.js'
import { rankScored, conceptOf } from './iconSearchScore.js'
import { classify } from './iconStyleMap.js'

/** The five kinds of result. */
export const SEARCH_TYPES = Object.freeze(['icon', 'brand', 'flag', 'emoji', 'animated'])

/** Packs that draw bold, duotone or thin twins, asked for on their own so the open search's 128 cannot crowd them out. */
export const MULTI_WEIGHT_PACKS = Object.freeze(['ph', 'iconamoon', 'stash', 'lets-icons', 'glyphs', 'fluent', 'bi', 'heroicons', 'tabler', 'iconoir', 'mynaui'])
export const BRAND_SEARCH_PACKS = Object.freeze(['logos', 'devicon', 'skill-icons', 'simple-icons'])
export const FLAG_SEARCH_PACKS = Object.freeze(['flagpack', 'flag', 'cif'])
export const EMOJI_ICON_PACKS = Object.freeze(['noto', 'twemoji'])
const FLAG_ICON_PACK = 'circle-flags'
const EMOJI_HITS = 12
const GROUP_TYPE = { brand: 'brand', flag: 'flag', emoji: 'emoji', animated: 'animated' }

/** Which of the five kinds a pack's icons are, from its group in the tier table. */
export const typeOf = (pack) => GROUP_TYPE[ICON_PACK_TIERS[pack]?.group] || 'icon'

/** Words a loader or spinner is also called, matching every icon of the pack named. */
export const ANIMATED_ALIASES = Object.freeze({
  'svg-spinners': ['spinner', 'spinners', 'loader', 'loaders', 'loading', 'spin', 'busy', 'progress', 'wait'],
  'line-md': ['loading'],
})
const ALIAS_CAP = 40

const slugOf = (text) => String(text).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
const plain = (text) => slugOf(text).replace(/-/g, ' ')

// ── C: brands ───────────────────────────────────────────────────────────────

/**
 * Logo.dev brands whose name or domain name matches the words: the whole phrase, or (from three
 * letters) the start of the name. `[{ id, pack, name, ref, logo, slug }]`, best first, at most 12.
 */
export function brandHits(words, brands = LOGODEV_BRANDS) {
  const phrase = words.join(' ')
  if (phrase.length < 2) return []
  const exact = []
  const starts = []
  const seen = new Set()
  for (const b of brands) {
    const name = plain(b.name)
    const label = String(b.domain).split('.')[0]
    const isExact = name === phrase || label === words.join('')
    if (!isExact && !(phrase.length >= 3 && name.startsWith(phrase))) continue
    const slug = slugOf(b.name)
    if (!slug || seen.has(slug)) continue
    seen.add(slug)
    ;(isExact ? exact : starts).push({ id: `logodev:${b.domain}`, pack: 'logodev', name: b.name, ref: b.domain, logo: true, slug })
  }
  return [...exact, ...starts].slice(0, 12)
}

// ── D: flags ────────────────────────────────────────────────────────────────

const FLAG_WORDS = new Set(['flag', 'flags'])

/** Words that ask for flags: any of them is "flag" or "flags". */
export const asksForFlags = (words) => words.some((w) => FLAG_WORDS.has(w))

/**
 * Flag codes for a country name or alias. `exact` is a whole name (or, with "flag" in the query, a
 * code); the rest start with the typed text (three letters or more). `[{ code, exact }]`, at most 8.
 */
export function flagHits(words) {
  const phrase = words.filter((w) => !FLAG_WORDS.has(w)).join(' ')
  if (!phrase) return []
  const withFlag = asksForFlags(words)
  const out = []
  for (const { code, names } of FLAG_NAMES) {
    const forms = names.map(plain)
    if (forms.includes(phrase) || (withFlag && code === phrase)) out.push({ code, exact: true })
    else if (phrase.length >= 3 && forms.some((f) => f.startsWith(phrase))) out.push({ code, exact: false })
  }
  return out.sort((a, b) => Number(b.exact) - Number(a.exact)).slice(0, 8)
}

// ── E: emoji ────────────────────────────────────────────────────────────────

/** The icon-set names an emoji's CLDR name may be filed under, most likely first. */
export function emojiSlugs(name) {
  const clean = String(name).toLowerCase()
  const forms = [slugOf(clean), slugOf(clean.replace(/['’]/g, ''))]
  return [...new Set(forms.filter(Boolean))]
}

/**
 * Icon ids (`noto:fire`, `twemoji:fire`) for emoji CLDR names, kept only when the pack lists the
 * name. `has(pack, slug)` answers from the pack's collection list.
 */
export function emojiIconIds(names, has, packs = EMOJI_ICON_PACKS) {
  const out = []
  for (const name of names) {
    for (const pack of packs) {
      const slug = emojiSlugs(name).find((s) => has(pack, s))
      if (slug) out.push(`${pack}:${slug}`)
    }
  }
  return out
}

/** CLDR names of the best emoji for a query, from the parsed keyword index (Map of char to { name, terms }). */
export function emojiNames(index, query, searchEmoji, limit = EMOJI_HITS) {
  if (!index || !index.size) return []
  const items = [...index.keys()].map((char) => ({ char }))
  return searchEmoji([{ items }], index, query).slice(0, limit).map((item) => index.get(item.char).name)
}

// ── F: animated ─────────────────────────────────────────────────────────────

/**
 * Names of an animated pack that match: every word by name (or synonym), or the whole query is
 * one of the pack's aliases (a spinner is every icon of svg-spinners). `{ names, aliased }`.
 */
export function animatedMatches(pack, names, words, lexicon) {
  const aliases = ANIMATED_ALIASES[pack] || []
  const aliased = words.length > 0 && words.every((w) => aliases.includes(w))
  const byName = names.filter((n) => localMatches(n, words, lexicon))
  const extra = aliased ? names.filter((n) => !byName.includes(n)).slice(0, ALIAS_CAP) : []
  return { names: [...byName, ...extra], aliased: extra.length ? new Set(extra) : new Set() }
}

// ── The merged search ───────────────────────────────────────────────────────

const splitId = (id) => {
  const at = typeof id === 'string' ? id.indexOf(':') : -1
  return at > 0 && at < id.length - 1 ? { pack: id.slice(0, at), name: id.slice(at + 1) } : null
}

/**
 * Search every source and merge.
 *
 *   query, tier, exact   as searchIcons; `tier` is the viewer's ('anon', 'free' or 'paid')
 *   scopeKey, fetchIds   the open search's scope and `(words) => Promise<string[]>`
 *   fetchScoped          `(prefixes, words) => Promise<string[]>`: one /search over the packs named
 *   emojiNamesFor        `(query) => Promise<string[]>`: CLDR names of the best emoji (optional)
 *   namesOf              `(pack) => Promise<string[]>`: a pack's icon names, for emoji and animated (optional)
 *   packOrder            pack prefixes, most preferred first
 *   recentIds, lexicon   as rankScored and searchIcons
 *
 * Resolves `{ items, correction, correctedFrom, to, requests, sources }`. Each item is
 * `{ id, pack, name, concept, style, corners, type, tier, points, cdn }` (a Logo.dev brand
 * has `logo` and `ref` instead of `cdn`). `requests` counts the /search calls made, never above
 * MAX_SEARCH_REQUESTS. Only the open search's failure rejects.
 */
export async function searchAllSources({
  query, tier, exact = false, scopeKey = '', fetchIds, fetchScoped, emojiNamesFor, namesOf,
  packOrder = [], recentIds = [], lexicon, brands = LOGODEV_BRANDS,
} = {}) {
  const words = tokenise(query)
  if (!words.length) return { items: [], correction: '', correctedFrom: '', to: '', requests: 0, sources: [] }
  const see = (pack) => canSeePack(pack, tier)

  const open = searchIcons({ query, scopeKey, fetchIds, packOrder, lexicon, exact })
  open.catch(() => {})
  const lex = lexicon || await loadLexicon()
  const fixed = exact || !lex?.confidentCorrection ? null : lex.confidentCorrection(words)
  const askWords = fixed ? fixed.words : words
  const phrase = askWords.join(' ')
  const never = (fn) => Promise.resolve().then(fn).catch(() => null)

  // One extra /search over some packs, remembered per scope and words like the open search.
  let extraRequests = 0
  const scoped = (prefixes, kind) => {
    if (!prefixes.length || !fetchScoped) return Promise.resolve(null)
    extraRequests += 1
    const ask = asker(`${scopeKey}|${kind}|${prefixes.join(',')}`, (w) => fetchScoped(prefixes.join(','), w))
    return never(() => ask(phrase)).then((ids) => (ids ? [{ kind: 'literal', words: askWords, ids }] : null))
  }

  const multi = scoped(MULTI_WEIGHT_PACKS.filter(see), 'weights')
  const brandPacks = BRAND_SEARCH_PACKS.filter(see)
  const brandRemote = scoped(brandPacks, 'brands')
  const flagRemote = asksForFlags(askWords) ? scoped(FLAG_SEARCH_PACKS.filter(see), 'flags') : Promise.resolve(null)

  // Local sources: brands and flags need no network and no list.
  const brandLocal = see('logodev') ? brandHits(askWords, brands) : []
  const brandBySlug = new Map(brandLocal.map((b) => [`logodev:${b.slug}`, b]))
  const flagLocal = see(FLAG_ICON_PACK) ? flagHits(askWords) : []
  const localSources = []
  if (brandLocal.length) localSources.push({ kind: 'literal', words: askWords, ids: [...brandBySlug.keys()] })
  for (const { code, exact: whole } of flagLocal) {
    const id = `${FLAG_ICON_PACK}:${code}`
    localSources.push(whole ? { kind: 'literal', words: conceptOf(code).split('-'), ids: [id] } : { kind: 'literal', words: askWords, ids: [id] })
  }

  const emoji = never(async () => {
    const packs = EMOJI_ICON_PACKS.filter(see)
    if (!packs.length || !emojiNamesFor || !namesOf) return null
    const [names, lists] = await Promise.all([emojiNamesFor(phrase), Promise.all(packs.map(async (p) => [p, new Set(await namesOf(p))]))])
    const sets = new Map(lists)
    return [{ kind: 'literal', words: askWords, ids: emojiIconIds(names, (p, s) => sets.get(p)?.has(s), packs) }]
  })

  const animated = never(async () => {
    const packs = ANIMATED_PACKS.filter(see)
    if (!packs.length || !namesOf) return null
    const out = []
    for (const pack of packs) {
      const found = animatedMatches(pack, await namesOf(pack), askWords, lex)
      const plainIds = found.names.filter((n) => !found.aliased.has(n)).map((n) => `${pack}:${n}`)
      if (plainIds.length) out.push({ kind: 'literal', words: askWords, ids: plainIds, viaServer: true })
      for (const n of found.aliased) out.push({ kind: 'synonym', words: conceptOf(n).split('-'), ids: [`${pack}:${n}`], viaServer: true })
    }
    return out
  })

  const [openResult, ...rest] = await Promise.all([open, multi, brandRemote, flagRemote, emoji, animated])
  const all = [...openResult.sources, ...rest.flatMap((r) => r || []), ...localSources]

  // The gate runs on every source, before the merge. Only the animated source may name an animated set.
  const clean = all.map((s) => ({
    ...s,
    ids: (s.ids || []).filter((id) => {
      const parts = splitId(id)
      if (!parts) return false
      if (parts.pack === 'logodev') return brandBySlug.has(id) && see('logodev')
      if (isAnimatedPack(parts.pack) && !s.viaServer) return false
      return canSeeIcon(parts.pack, parts.name, tier)
    }),
  }))

  const ranked = rankScored(clean, { packOrder: [...packOrder, ...ANIMATED_PACKS], recentIds })
  const items = ranked.map((r) => {
    const base = { ...r, type: typeOf(r.pack) }
    const brand = r.pack === 'logodev' ? brandBySlug.get(r.id) : null
    if (!brand) return { ...base, cdn: true }
    return { ...base, id: brand.id, name: brand.name, ref: brand.ref, logo: true, style: classify('logodev', brand.slug).style }
  })
  return {
    items,
    correction: openResult.correction,
    correctedFrom: openResult.correctedFrom,
    to: openResult.to,
    requests: openResult.requests + extraRequests,
    sources: clean,
  }
}
