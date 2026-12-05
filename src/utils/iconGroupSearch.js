// "Something missing?" on an icon group: search the whole library for an icon the group lacks.
//
// This asks the same Iconify /search the Icon Library's search box asks, through the same fetch door,
// scoped to the packs this viewer may browse (ICON_PACK_TIERS, canSeePack, canSeeIcon), so a viewer
// never gets a result the library itself would have refused them. There is no second index: the answer
// is the library's own, reduced to 'pack:name' refs the group view already knows how to draw and export.
//
// Animated sets are left out: they never load from the Iconify host (see iconPackTiers.js), and the
// group view draws from that host.

import { ICON_PACK_TIERS, canSeeIcon, canSeePack, isAnimatedPack } from '../data/iconPackTiers.js'
import { searchIcons } from './iconSearch.js'
import { iconifyFetch, ICONIFY_HOST } from './iconifyFetch.js'

/** How many matches one search returns. The grid under it is a pick list, not a catalogue. */
export const GROUP_SEARCH_LIMIT = 48

/** The Iconify prefixes a viewer at `tier` may search from here. */
export function groupSearchPacks(tier) {
  return Object.keys(ICON_PACK_TIERS).filter((p) => canSeePack(p, tier) && !isAnimatedPack(p))
}

/** The /search URL for a query, or '' when the query is too short to ask. */
export function groupSearchUrl(query, tier, { limit = GROUP_SEARCH_LIMIT } = {}) {
  const q = String(query || '').trim()
  if (q.length < 2) return ''
  const params = new URLSearchParams()
  params.set('prefixes', groupSearchPacks(tier).join(','))
  params.set('query', q)
  params.set('limit', String(limit))
  return `${ICONIFY_HOST}/search?${params.toString()}`
}

/**
 * The refs Iconify answered with that this viewer may see, in answer order, once each. The answer is
 * checked a second time here because the request's `prefixes` is only a request.
 */
export function groupSearchRefs(answer, tier) {
  const seen = new Set()
  const out = []
  for (const id of Array.isArray(answer?.icons) ? answer.icons : []) {
    const at = typeof id === 'string' ? id.indexOf(':') : -1
    if (at <= 0 || seen.has(id)) continue
    const pack = id.slice(0, at)
    const name = id.slice(at + 1)
    if (!name || isAnimatedPack(pack) || !canSeeIcon(pack, name, tier)) continue
    seen.add(id)
    out.push(id)
  }
  return out
}

/**
 * Search the library, the way the Icon Library's box does (iconSearch.js: plurals, synonyms, a close
 * spelling, the words in any order). Resolves { refs, synonym } where `synonym` is a corrected spelling
 * that matches, offered only when nothing else did. Rejects when the service cannot be reached, so the
 * caller shows its refused state.
 */
export async function searchGroupLibrary(query, tier, { fetchImpl = null } = {}) {
  if (!groupSearchUrl(query, tier)) return { refs: [], synonym: '' }
  // One /search for these words, already narrowed to what this viewer may open.
  const fetchRefs = async (words) => {
    const url = groupSearchUrl(words, tier)
    if (!url) return []
    const r = fetchImpl ? await fetchImpl(url) : await iconifyFetch(url, { timeout: 6000 })
    if (!r.ok) throw new Error('The icon service did not answer')
    return groupSearchRefs(await r.json(), tier)
  }
  const packs = groupSearchPacks(tier)
  const { ids, correction } = await searchIcons({
    query, scopeKey: `group|${packs.join(',')}`, fetchIds: fetchRefs, packOrder: packs,
  })
  return { refs: ids.slice(0, GROUP_SEARCH_LIMIT), synonym: correction }
}

/** Map(pack → names) for `refs`, the shape loadGroupGlyphs takes. */
export function refsToPlan(refs) {
  const plan = new Map()
  for (const ref of refs || []) {
    const at = String(ref).indexOf(':')
    if (at <= 0) continue
    const pack = ref.slice(0, at)
    if (!plan.has(pack)) plan.set(pack, [])
    plan.get(pack).push(ref.slice(at + 1))
  }
  return plan
}
