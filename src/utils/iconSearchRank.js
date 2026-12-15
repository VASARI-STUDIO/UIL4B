import { COLORED_PACKS } from './iconEditable.js'
import { iconBaseName } from './iconWeightCollapse.js'

/** Popularity source hook: replace this reader when server counts are available. */
export function readIconSearchCopyCounts(storage) {
  try {
    const source = storage ?? (typeof window === 'undefined' ? undefined : window.localStorage)
    const counts = JSON.parse(source?.getItem('vs-design-analytics') ?? 'null')?.iconCopies
    return counts && typeof counts === 'object' && !Array.isArray(counts) ? counts : {}
  } catch { return {} }
}

// Whole hyphen-separated parts, so `ice` is in `ice-cream` but not in `price` or `device`.
function hasParts(base, stem) {
  return `-${base}-`.includes(`-${stem}-`)
}

function relevance(base, concept, query) {
  if (concept) {
    const exact = concept.stems.indexOf(base)
    const index = exact >= 0 ? exact : concept.stems.findIndex(stem => hasParts(base, stem))
    return index < 0 ? [concept.stems.length, 1] : [index, base === concept.stems[index] ? 0 : 1]
  }
  return [base === query ? 0 : base.startsWith(query) ? 1 : base.includes(query) ? 2 : 3, 0]
}

/** Literal aliases first, then editable concept lanes, at most three tiles per stem per round. */
export function rankIcons(ids, { concept = null, query = '', copyCounts = {} } = {}) {
  const normalQuery = String(query).trim().toLowerCase().replace(/[\s_]+/g, '-')
  const words = normalQuery.split('-').filter(Boolean)
  const items = ids.map((id, index) => {
    const [pack, name] = id.split(':')
    const base = iconBaseName(name.toLowerCase())
    const count = Number(copyCounts?.[id])
    // An exact concept key (cold) uses its curated stems; an alias (chiller) or
    // phrase (up arrow) must not bury the literal artwork under its expansion.
    const literal = words.length && words.every(word => hasParts(base, word))
    const literalRank = concept && normalQuery !== concept.key ? (literal ? 0 : 1) : 0
    return { id, pack, index, score: [literalRank, COLORED_PACKS.has(pack) ? 1 : 0, ...relevance(base, concept, normalQuery), -(Number.isFinite(count) && count > 0 ? count : 0)] }
  })
  const compare = (a, b) => {
    for (let i = 0; i < a.score.length; i++) if (a.score[i] !== b.score[i]) return a.score[i] - b.score[i]
    return a.index - b.index
  }
  items.sort(compare)
  const result = []
  for (let start = 0; start < items.length;) {
    let end = start + 1
    while (end < items.length && items[start].score.every((value, i) => value === items[end].score[i])) end++
    const packs = new Map()
    for (let i = start; i < end; i++) {
      const item = items[i]
      if (!packs.has(item.pack)) packs.set(item.pack, [])
      packs.get(item.pack).push(item.id)
    }
    const lanes = [...packs.values()]
    for (let round = 0; lanes.some(lane => round < lane.length); round++) {
      for (const lane of lanes) if (round < lane.length) result.push(lane[round])
    }
    start = end
  }
  if (!concept) return result
  const byId = new Map(items.map(item => [item.id, item]))
  const tiers = new Map()
  for (const id of result) {
    const { score } = byId.get(id)
    const tier = `${score[0]}:${score[1]}`
    if (!tiers.has(tier)) tiers.set(tier, new Map())
    const lanes = tiers.get(tier)
    if (!lanes.has(score[2])) lanes.set(score[2], [])
    lanes.get(score[2]).push(id)
  }
  const interleaved = []
  for (const lanes of tiers.values()) {
    const lists = [...lanes.values()]
    for (let offset = 0; lists.some(lane => offset < lane.length); offset += 3) {
      for (const lane of lists) interleaved.push(...lane.slice(offset, offset + 3))
    }
  }
  return interleaved
}
