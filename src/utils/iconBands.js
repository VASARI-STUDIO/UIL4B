// Result bands for an icon search: pure logic, no DOM and no network.
//
//   groupSizeVariants(items, preferredSize)  one entry per icon, however many sizes the pack draws it at
//   buildBands(items, options)               Best match, six style bands and four type bands, in render order
//   collapsedRow(section, cols)              the one row a band shows before "Show all"
//   renderOrderGroups(sections, cols)        the cells a person sees first, in the order they are drawn
//
// Every count is a count of groups (an icon and its size variants are one), never of raw ids.
import { STYLE_IDS, STYLE_LABELS } from './iconStyleMap.js'

// ── Size variants ───────────────────────────────────────────────────────────

/**
 * The packs that draw one icon at several sizes, and how a name carries its size. Read from the
 * collection snapshots in public/iconify/collections (tests/unit/icon-bands.test.js re-derives it
 * from them): only Fluent (`-20-regular`) and Heroicons (`-16-solid`, `-20-solid`) name an icon's size
 * ahead of its style word. Other numeric or "small/large" endings in the snapshots are different
 * glyphs (a clock at 12, a smaller cross), so they are not variants.
 *
 *   re     matches a sized name; group 1 is the base, group 2 the size, group 3 the style word
 *   plain  a name with no size token that is still one of the sizes (Heroicons' bare `-solid` is the 24px glyph)
 */
export const SIZE_PACKS = Object.freeze({
  fluent: Object.freeze({ re: /^(.+)-(12|16|20|24|28|32|48)-(filled|regular|light)$/, sizes: Object.freeze([12, 16, 20, 24, 28, 32, 48]) }),
  heroicons: Object.freeze({ re: /^(.+)-(16|20)-(solid)$/, plain: Object.freeze({ re: /^(.+)-(solid)$/, size: 24 }), sizes: Object.freeze([16, 20, 24]) }),
})

/** The default size a group shows when the person has not chosen one. */
export const DEFAULT_SIZE = 24

/** `{ base, size }` for a name in a pack that draws sizes, else null. `base` is the name with its size removed. */
export function sizeParts(pack, name) {
  const rule = SIZE_PACKS[pack]
  if (!rule || typeof name !== 'string') return null
  const m = rule.re.exec(name)
  if (m) return { base: `${m[1]}-${m[3]}`, size: Number(m[2]) }
  const plain = rule.plain && rule.plain.re.exec(name)
  return plain ? { base: name, size: rule.plain.size } : null
}

const closest = (sizes, want) => sizes.reduce((best, s) => (Math.abs(s - want) < Math.abs(best - want) ? s : best), sizes[0])

/**
 * Collapse size variants. Icons that share a pack, a base name and a style and differ only by a size
 * suffix become one entry, at the place of the best-ranked of them, showing the variant nearest
 * `preferredSize`. Each entry carries `variants` (`[{ id, name, size }]`, smallest first) and
 * `variantCount`; an icon with no variants has one of each. Order is otherwise kept.
 */
export function groupSizeVariants(items, preferredSize = DEFAULT_SIZE) {
  const want = Number.isFinite(preferredSize) ? preferredSize : DEFAULT_SIZE
  const slots = []
  const byKey = new Map()
  for (const item of items || []) {
    const parts = sizeParts(item.pack, item.name)
    if (!parts) { slots.push({ members: [{ item, size: null }] }); continue }
    const key = `${item.pack}|${parts.base}|${item.style || ''}`
    let slot = byKey.get(key)
    if (!slot) { slot = { members: [] }; byKey.set(key, slot); slots.push(slot) }
    slot.members.push({ item, size: parts.size })
  }
  return slots.map(({ members }) => {
    const sized = members.filter((m) => m.size != null)
    const pick = sized.length ? sized.find((m) => m.size === closest(sized.map((s) => s.size), want)) : members[0]
    const variants = (sized.length ? [...sized].sort((a, b) => a.size - b.size) : members)
      .map((m) => ({ id: m.item.id, name: m.item.name, size: m.size }))
    return { ...pick.item, variants, variantCount: variants.length }
  })
}

// ── Bands ───────────────────────────────────────────────────────────────────

/** The type bands that follow the style bands, and the type each holds. */
export const TYPE_BANDS = Object.freeze([
  { id: 'brands', label: 'Brands', type: 'brand' },
  { id: 'flags', label: 'Flags', type: 'flag' },
  { id: 'emoji', label: 'Emoji', type: 'emoji' },
  { id: 'animated', label: 'Animated', type: 'animated' },
])

// Best match shows the concept in these styles only, one tile per style and pack.
const COMMON_STYLES = ['line', 'filled', 'bold', 'duotone']

/** Tier 1 in the ranking: the typed words are the whole concept. */
const EXACT_TIER = 1

const section = (id, label, kind, groups) => ({ id, label, kind, count: groups.length, groups })

/**
 * The bands for a ranked list (`searchAllSources` items, best first).
 *
 *   options.preferredSize  the size a grouped icon shows (default 24)
 *
 * Returns `{ sections, float, total }`. `sections` is in render order, empty bands left out:
 *   best      the top concept, in common styles, one tile per style and pack (hidden when a band floats)
 *   line, filled, bold, duotone, thin, colour   the style bands, for plain icons
 *   brands, flags, emoji, animated              the type bands
 * `float` is 'brands' or 'flags' when the query is an exact brand or country name: that band then
 * leads and Best match is not drawn. An icon sits in one band only (a brand is not also Filled).
 */
export function buildBands(items, { preferredSize = DEFAULT_SIZE } = {}) {
  const groups = groupSizeVariants(items, preferredSize)
  const total = groups.length
  if (!total) return { sections: [], float: null, total: 0 }

  const plain = groups.filter((g) => (g.type || 'icon') === 'icon')
  const styleSections = STYLE_IDS
    .map((id) => section(id, STYLE_LABELS[id], 'style', plain.filter((g) => g.style === id)))
    .filter((s) => s.count)
  const typeSections = TYPE_BANDS
    .map((b) => section(b.id, b.label, 'type', groups.filter((g) => g.type === b.type)))
    .filter((s) => s.count)

  // An exact brand or country name opens on its band.
  const floating = ['brand', 'flag'].find((type) => groups.some((g) => g.type === type && g.tier === EXACT_TIER))
  const floatId = floating ? TYPE_BANDS.find((b) => b.type === floating).id : null

  let best = null
  if (!floatId && plain.length) {
    const top = plain[0].concept
    const seen = new Set()
    const picks = []
    for (const g of plain) {
      if (g.concept !== top || !COMMON_STYLES.includes(g.style)) continue
      const key = `${g.style}|${g.pack}`
      if (seen.has(key)) continue
      seen.add(key)
      picks.push(g)
    }
    picks.sort((a, b) => COMMON_STYLES.indexOf(a.style) - COMMON_STYLES.indexOf(b.style))
    if (picks.length) best = section('best', 'Best match', 'best', picks)
  }

  const floated = floatId ? typeSections.filter((s) => s.id === floatId) : []
  const rest = typeSections.filter((s) => s.id !== floatId)
  return { sections: [...floated, ...(best ? [best] : []), ...styleSections, ...rest], float: floatId, total }
}

/**
 * The one row a band shows before "Show all": the first of each pack by score, then the rest by
 * score, up to `cols` tiles. Best match is already one row and is shown as built.
 */
export function collapsedRow(sec, cols) {
  const n = Math.max(1, cols | 0)
  if (sec.kind === 'best') return sec.groups.slice(0, n)
  const seen = new Set()
  const firsts = []
  const later = []
  for (const g of sec.groups) {
    if (seen.has(g.pack)) later.push(g)
    else { seen.add(g.pack); firsts.push(g) }
  }
  return [...firsts, ...later].slice(0, n)
}

/** Every section's collapsed row, joined: the cells a person meets first, top to bottom. */
export function renderOrderGroups(sections, cols) {
  return sections.flatMap((s) => collapsedRow(s, cols))
}
