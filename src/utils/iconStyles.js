// One icon drawn in the styles its pack ships (Regular, Fine, Bold, Fill, Duo ...), for the
// customiser's Styles section. A pack draws its styles as suffixes on one name (ph: bookmark,
// bookmark-bold, bookmark-fill), or as sibling prefixes sharing one name (IconPark). The
// weight rules stay in the page and arrive as `matchesWeight`, so the grid's Weight control
// and this section can never disagree about which name is which style.
import { matchesRegular } from '../data/iconRegularRules.js'

// Longest first, so `-bold-duotone` is never read as `-duotone`.
const WEIGHT_SUFFIXES = ['-24-regular', '-24-filled', '-duotone', '-thin', '-light', '-bold', '-filled', '-fill', '-solid', '-duo']

// Solar is drawn in six styles under one prefix; its grid default is a different pair, so the
// section reads its own table.
const SOLAR_STYLES = [
  ['-line-duotone', 'solar-line-duo', 'Line duo'],
  ['-bold-duotone', 'solar-bold-duo', 'Bold duo'],
  ['-linear', 'solar-linear', 'Linear'],
  ['-broken', 'solar-broken', 'Broken'],
  ['-outline', 'solar-outline', 'Outline'],
  ['-bold', 'solar-bold', 'Bold'],
]

// Packs whose styles are separate prefixes with identical names.
const PREFIX_FAMILIES = [
  [['icon-park-outline', 'Outline'], ['icon-park-solid', 'Fill'], ['icon-park-twotone', 'Two-tone']],
]

const LABELS = { regular: 'Regular', fine: 'Fine', light: 'Light', bold: 'Bold', fill: 'Fill', duo: 'Duo' }
export const STYLE_ORDER = [
  'regular', 'fine', 'light', 'bold', 'fill', 'duo',
  'solar-linear', 'solar-broken', 'solar-line-duo', 'solar-outline', 'solar-bold', 'solar-bold-duo',
  ...PREFIX_FAMILIES.flat().map(([prefix]) => prefix),
]

// Which style the artwork named `name` in `pack` is, or null for an alternate the grid keeps
// out of every weight (a -sharp twin, say).
function styleOf(pack, name, matchesWeight) {
  if (pack === 'solar') {
    const hit = SOLAR_STYLES.find(([suffix]) => name.endsWith(suffix))
    return hit ? { id: hit[1], label: hit[2], suffix: hit[0] } : null
  }
  for (const w of ['bold', 'fill', 'duo']) {
    if (matchesWeight(pack, name, w)) return { id: w, label: LABELS[w], suffix: WEIGHT_SUFFIXES.find(s => name.endsWith(s)) || '' }
  }
  if (matchesRegular(pack, name)) return { id: 'regular', label: LABELS.regular, suffix: name.endsWith('-24-regular') ? '-24-regular' : '' }
  // Fine and Light are drawn by some packs but offered by no weight control.
  const fine = /-thin$/.test(name) ? 'fine' : /-light$/.test(name) ? 'light' : null
  return fine ? { id: fine, label: LABELS[fine], suffix: `-${fine === 'fine' ? 'thin' : 'light'}` } : null
}

/**
 * The names that could be this icon in another style: one per style, not yet checked against
 * the pack's list. Empty when the icon is not itself one of the pack's styles. The current
 * icon is always included and flagged.
 */
export function styleCandidates(pack, name, matchesWeight) {
  const family = PREFIX_FAMILIES.find(f => f.some(([prefix]) => prefix === pack))
  if (family) {
    return family.map(([prefix, label]) => ({ id: prefix, label, pack: prefix, name, current: prefix === pack }))
  }
  const own = styleOf(pack, name, matchesWeight)
  if (!own) return []
  const base = own.suffix ? name.slice(0, -own.suffix.length) : name
  if (!base) return []
  const out = []
  if (pack === 'solar') {
    for (const [suffix, id, label] of SOLAR_STYLES) out.push({ id, label, pack, name: base + suffix })
  } else {
    // A bare or -24-regular name is Regular only where the pack's own rule says so; every
    // other suffix is a style only where the weight rules (or Fine/Light) name it.
    // The `-24-` suffixes belong to packs that name their grid (Fluent). Elsewhere a `-24-filled`
    // guess matches the pack's fill rule too and, coming first, shadows the real `-filled` name (Tabler).
    const sized = own.suffix.startsWith('-24-')
    for (const suffix of ['', '-24-regular', ...WEIGHT_SUFFIXES]) {
      if (!sized && suffix.startsWith('-24-')) continue
      const candidate = base + suffix
      const style = styleOf(pack, candidate, matchesWeight)
      if (!style || style.suffix !== suffix) continue
      out.push({ id: style.id, label: style.label, pack, name: candidate })
    }
  }
  const seen = new Set()
  return out
    .filter(c => (seen.has(c.id) ? false : seen.add(c.id)))
    .map(c => ({ ...c, current: c.pack === pack && c.name === name }))
}

/**
 * The tiles to show: candidates the packs really list and the viewer may open, in a fixed
 * order so a pick never reshuffles them. `namesByPack` maps a prefix to a Set of its names.
 * Fewer than two tiles means the icon has one style: the caller shows nothing.
 */
export function resolveStyles(candidates, namesByPack, canSee) {
  const tiles = candidates
    .filter(c => c.current || (namesByPack[c.pack]?.has(c.name) && canSee(c.pack, c.name)))
    .sort((a, b) => STYLE_ORDER.indexOf(a.id) - STYLE_ORDER.indexOf(b.id))
  return tiles.length > 1 ? tiles : []
}

/** The prefixes whose name lists are needed to resolve these candidates. */
export const candidatePacks = (candidates) => [...new Set(candidates.map(c => c.pack))]
