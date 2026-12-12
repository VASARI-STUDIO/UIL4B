import { matchesRegular, REGULAR_RULES } from '../data/iconRegularRules.js'
import { COLORED_PACKS } from './iconEditable.js'

// Longest suffix first so bold-duotone is one suffix, not part of the base.
const WEIGHT_SUFFIX = /-(bold-duotone|thin|light|regular|medium|bold|duotone|fill|filled|solid|line|linear|outline|outlined|broken|twotone|sharp|round|rounded)$/
const REGULAR_SUFFIXES = new Set(['regular', 'outline', 'outlined', 'line', 'linear'])
const SELECTED_SUFFIXES = {
  fine: ['thin'], thin: ['thin'], light: ['light'], medium: ['medium'],
  bold: ['bold'], fill: ['fill', 'filled', 'solid'],
  duo: ['duotone', 'bold-duotone', 'twotone'], duotone: ['duotone', 'bold-duotone', 'twotone'],
}

const SIZE_SUFFIX = /-(12|16|20|24|32|48)$/
const FAMILY_SUFFIX = /-(solid|sharp|outline|line)$/
// Cross-pack styles can match without weight siblings. Keep semantic -medium intact.
const STYLE_SUFFIX = /-(duotone-regular|two-tone|duotone|twotone|duo|bulk|gloss|line|outline|linear|regular|light|thin|solid|fill|filled|bold|broken|sharp|rounded)$/
const PREFERRED_PACKS = ['lucide', 'tabler', 'ph', 'heroicons', 'iconoir']

function nameParts(name) {
  // Both x-24-regular and x-regular-24 occur in Iconify sets.
  const outerSize = name.match(SIZE_SUFFIX)?.[1]
  const sized = name.replace(SIZE_SUFFIX, '')
  const suffix = sized.match(WEIGHT_SUFFIX)?.[1] ?? ''
  const unweighted = sized.replace(WEIGHT_SUFFIX, '')
  const size = outerSize ?? unweighted.match(SIZE_SUFFIX)?.[1]
  return { base: unweighted.replace(SIZE_SUFFIX, ''), suffix, size }
}

export const iconBaseName = name => nameParts(name).base

// Prefix styles are weights too, including families returned by unscoped Pro searches.
export const iconPackFamily = pack => pack.replace(FAMILY_SUFFIX, '')

export function matchesSearchWeight(pack, name, weight, matchesWeight) {
  // Solar's curated Regular is -bold. Repeating it in Fill adds no alternative.
  if (pack === 'solar' && weight === 'fill') return /-(fill|filled|solid)$/.test(name)
  const style = pack.match(FAMILY_SUFFIX)?.[1]
  if (style) {
    if (weight === 'fill') return style === 'solid'
  }
  return matchesWeight(pack, name, weight)
}

function preference(pack, name, weight) {
  const suffix = nameParts(name).suffix || pack.match(FAMILY_SUFFIX)?.[1] || ''
  const regular = (!suffix || REGULAR_SUFFIXES.has(suffix)) && matchesRegular(pack, name)
  const selected = weight === 'regular' ? regular
    : SELECTED_SUFFIXES[weight]?.includes(suffix)
  if (selected) return 0
  if (suffix === 'regular' || !suffix) return 1
  if (REGULAR_SUFFIXES.has(suffix)) return 2
  return 3
}

/**
 * Collapse sizes and prefix families, retaining each group's first appearance.
 * Known pack rules distinguish weight suffixes from semantic ones. Unknown packs
 * need sibling evidence before treating a name suffix as a weight.
 */
function weightGroups(ids, weight) {
  const suffixes = new Map()
  for (const id of ids) {
    const at = id.indexOf(':')
    const name = id.slice(at + 1)
    const key = `${iconPackFamily(id.slice(0, at))}:${iconBaseName(name)}`
    if (!suffixes.has(key)) suffixes.set(key, new Set())
    suffixes.get(key).add(nameParts(name).suffix)
  }
  const groups = new Map()
  for (const id of ids) {
    const at = id.indexOf(':')
    const pack = id.slice(0, at)
    const name = id.slice(at + 1)
    if (pack === 'solar' && weight === 'fill' && !/-(fill|filled|solid)$/.test(name)) continue
    const { base, suffix, size } = nameParts(name)
    const family = iconPackFamily(pack)
    const baseKey = `${family}:${base}`
    // A regular-rule transition identifies real weights even after filtering removed
    // the sibling. Solar and Fluent use suffixes for every form. Lucide has no weights.
    const isWeight = REGULAR_RULES[pack]
      ? suffix && (pack === 'solar' || pack === 'fluent' || suffix === 'regular' || matchesRegular(pack, name) !== matchesRegular(pack, base))
      : pack !== 'lucide' && suffixes.get(baseKey).size > 1
    const glyph = isWeight
      ? base : `${base}${suffix ? `-${suffix}` : ''}`
    const key = `${family}:${glyph}`
    const sizeRank = size === '24' ? 0 : size === '20' ? 1 : 2
    const score = preference(pack, name, weight) * 100 + sizeRank * 10 + (pack.endsWith('-sharp') ? 1 : 0)
    const group = groups.get(key)
    if (!group) groups.set(key, { id, glyph, score, ids: [id] })
    else {
      group.ids.push(id)
      if (score < group.score) {
        group.id = id
        group.score = score
      }
    }
  }
  return [...groups.values()]
}

export function collapseWeights(ids, weight = 'regular') {
  return weightGroups(ids, weight).map(item => item.id)
}

/** One representative per glyph across packs; every other candidate stays reachable as an id. */
export function collapseGlyphs(ids, weight = 'regular', alternatives = ids) {
  const groups = new Map()
  const alternativeGroups = new Map()
  const alternativeItems = weightGroups([...new Set(alternatives)], weight)
  const mainItems = weightGroups([...new Set(ids)], weight)
  // A pack holding both lucide:pencil and lucide:pencil-line has two distinct glyphs:
  // strip a style suffix only to join other packs, never to fold into the same pack's bare name.
  const packGlyphs = new Set()
  for (const item of [...alternativeItems, ...mainItems]) packGlyphs.add(`${item.id.split(':')[0]}:${item.glyph}`)
  const styleKey = item => {
    const stripped = item.glyph.replace(STYLE_SUFFIX, '')
    return stripped !== item.glyph && packGlyphs.has(`${item.id.split(':')[0]}:${stripped}`) ? item.glyph : stripped
  }
  for (const item of alternativeItems) {
    const glyph = styleKey(item)
    alternativeGroups.set(glyph, [...(alternativeGroups.get(glyph) ?? []), ...item.ids])
  }
  const packRank = id => {
    const pack = id.split(':')[0]
    const index = PREFERRED_PACKS.indexOf(pack)
    return (COLORED_PACKS.has(pack) ? 100 : 0) + (index < 0 ? PREFERRED_PACKS.length : index)
  }
  for (const item of mainItems) {
    // Only the key changes: a lone suffixed name keeps its original visible id.
    const glyph = styleKey(item)
    const group = groups.get(glyph)
    if (!group) groups.set(glyph, { id: item.id, ids: [...item.ids] })
    else {
      group.ids.push(...item.ids)
      if (packRank(item.id) < packRank(group.id)) group.id = item.id
    }
  }
  return [...groups.entries()].map(([glyph, { id, ids: candidates }]) => ({
    id, alts: [...new Set([...candidates, ...(alternativeGroups.get(glyph) ?? [])])].filter(alt => alt !== id),
  }))
}
