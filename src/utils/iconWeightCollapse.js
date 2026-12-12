import { matchesRegular } from '../data/iconRegularRules.js'

// Longest suffix first so bold-duotone is one suffix, not part of the base.
const WEIGHT_SUFFIX = /-(bold-duotone|thin|light|regular|medium|bold|duotone|fill|filled|solid|line|linear|outline|outlined|broken|twotone|sharp|round|rounded)$/
const REGULAR_SUFFIXES = new Set(['regular', 'outline', 'outlined', 'line', 'linear'])
const SELECTED_SUFFIXES = {
  fine: ['thin'], thin: ['thin'], light: ['light'], medium: ['medium'],
  bold: ['bold'], fill: ['fill', 'filled', 'solid'],
  duo: ['duotone', 'bold-duotone', 'twotone'], duotone: ['duotone', 'bold-duotone', 'twotone'],
}

export const iconBaseName = name => name.replace(WEIGHT_SUFFIX, '')

function preference(pack, name, weight) {
  const suffix = name.match(WEIGHT_SUFFIX)?.[1] ?? ''
  const regular = (!suffix || REGULAR_SUFFIXES.has(suffix)) && matchesRegular(pack, name)
  const selected = weight === 'regular' ? regular
    : (SELECTED_SUFFIXES[weight]?.includes(suffix) || (weight === 'fill' && pack === 'solar' && suffix === 'bold'))
  if (selected) return 0
  if (suffix === 'regular' || !suffix) return 1
  if (REGULAR_SUFFIXES.has(suffix)) return 2
  return 3
}

/** One tile per pack/glyph, retaining each group's first appearance. */
export function collapseWeights(ids, weight = 'regular') {
  const groups = new Map()
  for (const id of ids) {
    const at = id.indexOf(':')
    const pack = id.slice(0, at)
    const name = id.slice(at + 1)
    const key = `${pack}:${iconBaseName(name)}`
    const score = preference(pack, name, weight)
    if (!groups.has(key) || score < groups.get(key).score) groups.set(key, { id, score })
  }
  return [...groups.values()].map(item => item.id)
}
