import { mainShapeFor } from '../data/iconMainShapes.js'
import { COLORED_PACKS } from './iconEditable.js'
import { respellName } from '../data/iconSpellings.js'
import { stemWord } from './iconSearch.js'
import { isLineIcon } from '../data/iconLineNames.js'

/** Popularity source hook: replace this reader when server counts are available. */
export function readIconSearchCopyCounts(storage) {
  try {
    const source = storage ?? (typeof window === 'undefined' ? undefined : window.localStorage)
    const counts = JSON.parse(source?.getItem('vs-design-analytics') ?? 'null')?.iconCopies
    return counts && typeof counts === 'object' && !Array.isArray(counts) ? counts : {}
  } catch { return {} }
}

// Sets people know best, first. A set not listed comes after these.
const COMMON_PACKS = ['lucide', 'tabler', 'ph', 'heroicons', 'iconoir', 'mdi', 'material-symbols', 'solar', 'fa6-solid', 'bxs', 'mingcute', 'carbon', 'fluent']
/** Tiles in the widest first row. */
const FIRST_ROW = 13
// Endings that say how a name is drawn, not what it draws.
const DRAWN = new Set(['regular', 'outline', 'outlined', 'line', 'linear', 'fill', 'filled', 'solid', 'bold', 'thin', 'light', 'medium', 'duotone', 'duo', 'two', 'tone', 'twotone', 'bulk', 'gloss', 'glass', 'broken', 'sharp', 'round', 'rounded', 'stroke'])
const SAME_DRAWING = new Set(['variant', 'alt', 'simple'])
const TWO_TONE = /(^|-)(duotone|duo|two-tone|twotone|bulk|gloss|glass|colou?r|colou?red)(-|$)/

/** The name without its trailing style, size and number. */
function lookOf(name) {
  const parts = name.split('-')
  while (parts.length > 1 && (DRAWN.has(parts.at(-1)) || /^\d+$/.test(parts.at(-1)))) parts.pop()
  return parts.join('-')
}

const sorted = name => name.split('-').filter(part => !SAME_DRAWING.has(part)).sort().join('-')
const MARK = /^(brand|logo)-/
// Whole hyphen-separated parts, so `ice` is in `ice-cream` but not in `price` or `device`.
const hasParts = (name, stem) => `-${name}-`.includes(`-${stem}-`)
// 0 single colour, 1 two-tone (faint on a dark ground), 2 full colour.
const toneOf = (pack, name) => (COLORED_PACKS.has(pack) || pack === 'icon-park' || /(^|-)(colou?r|flat)(-|$)/.test(pack) || /-(flat|pop)$/.test(name) ? 2 : pack.endsWith('-twotone') || TWO_TONE.test(name) ? 1 : 0)

/**
 * Best match, for a search across every set. In steps: the main drawing for the word, a name that is
 * the word, close names holding it, names starting with it, names holding it as a whole word, other
 * close names, names holding one of those, and the rest. Single colour comes before two-tone and
 * colour. Inside a step the best match comes first, then icons whose lines can be edited (a numbered
 * copy gains nothing by it), then one drawing of each look comes before its repeats, then what this visitor copies and
 * the best-known sets.
 */
export function rankIcons(ids, { concept = null, query = '', copyCounts = {} } = {}) {
  const typed = String(query).trim().toLowerCase().replace(/[\s_]+/g, '-') || concept?.key || ''
  // Icons are mostly named in the singular, so robots means robot. A word some icon is named for
  // (glasses, news) leads as itself, and its singular follows.
  const singular = typed.split('-').map(stemWord).join('-')
  const word = singular !== typed && !ids.some(id => lookOf(respellName(id.split(':')[1].toLowerCase())) === typed) ? singular : typed
  const reversed = word.split('-').reverse().join('-')
  const shape = mainShapeFor(typed) ?? mainShapeFor(word)
  // A concept word with no entry of its own is led by its first name; an alias or phrase by itself.
  const main = (shape?.main ?? [word, reversed, ...(typed === concept?.key ? concept.stems.slice(0, 1) : [])]).map(sorted)
  const near = [...(shape?.near ?? []), ...(concept?.stems ?? [])]
  const nearSet = new Set(near.map(sorted))
  const other = new Set((shape?.other ?? []).map(sorted))
  const stems = [...near, ...(shape?.main ?? [])]

  const stepOf = (look) => {
    const key = sorted(look)
    // Struck through or crossed out says the opposite.
    if (/-(off|slash|x)(-|$)/.test(look) && !hasParts(word, 'off') && !main.includes(key)) return [9, 0]
    if (other.has(key)) return [8, 0]
    // A company's mark for an everyday word (the Snowflake company for snow) is a loose match.
    if (shape && MARK.test(look) && !main.includes(key)) return [7, 0]
    const at = main.indexOf(key)
    if (at >= 0) return [0, at]
    if (look === word || look === typed) return [1, 0]
    // A listed close name that holds the word (a snow cloud for snow) leads the other names holding it.
    const holds = look.includes(word)
    if (nearSet.has(key) && holds) return [2, 0]
    // The main drawing with something added (a snowflake with a sun) is a thing that holds the word.
    const added = (shape?.main ?? []).some(stem => stem !== word && look.startsWith(`${stem}-`))
    // A short word starts too many others (cat in category), and so does a plural (boots in
    // bootstrap), unless a new part follows it.
    if ((word.length > 3 && word === singular ? look.startsWith(word) : look.startsWith(`${word}-`)) && !added) return [3, 0]
    if (hasParts(look, word) || (holds && added)) return [4, 0]
    if (look === singular) return [5, -1]
    if (nearSet.has(key)) return [5, near.map(sorted).indexOf(key)]
    if (hasParts(look, singular) || stems.some(stem => hasParts(look, stem))) return [6, 0]
    return [holds ? 7 : 8, 0]
  }

  const packRank = pack => (COMMON_PACKS.indexOf(pack) + 1 || COMMON_PACKS.length + 1)
  const items = ids.map((id, index) => {
    const [pack, name] = id.split(':')
    // A name filed under a wrong spelling ranks as if spelled right.
    const lower = respellName(name.toLowerCase())
    // brand-github and logo-github are the mark itself.
    // Only Solar draws a broken-line style: elsewhere heart-broken is a broken heart.
    const broken = pack !== 'solar' && hasParts(lower, 'broken')
    const drawn = broken ? lower : lookOf(lower)
    const look = shape ? drawn : drawn.replace(MARK, '')
    const [step, at] = broken && !hasParts(word, 'broken') ? [9, 0] : stepOf(look)
    const count = Number(copyCounts?.[id])
    // 0 the bare name, 1 a style or other suffix on it, 2 numbered.
    const plain = /\d/.test(lower) ? 2 : lower === drawn && !/-(variant|alt)(-|$)/.test(look) ? 0 : 1
    return { id, index, look, step, at, plain, line: isLineIcon(pack, name) ? 0 : 1, tone: toneOf(pack, lower), pack: packRank(pack), length: lower.length, count: Number.isFinite(count) && count > 0 ? count : 0 }
  })
  // Which repeat of its look each icon is within its step, best-known set first.
  const seen = new Map()
  for (const item of [...items].sort((a, b) => b.count - a.count || a.plain - b.plain || a.pack - b.pack || a.length - b.length || a.index - b.index)) {
    const key = `${item.step}:${item.tone}:${item.look}`
    item.round = seen.get(key) ?? 0
    seen.set(key, item.round + 1)
  }
  const alike = (a, b) => a.round - b.round || b.count - a.count || a.at - b.at || a.plain - b.plain || a.line - b.line || a.pack - b.pack || a.length - b.length
  const first = (item) => (item.line === 0 && item.plain < 2 ? 0 : 1)
  const within = (a, b) => a.lead - b.lead || first(a) - first(b) || alike(a, b)
  // The last step (nothing of the word in the name) keeps the order the search built.
  const order = (a, b) => a.part - b.part || a.tone - b.tone || a.step - b.step
    || (a.step < 8 ? within(a, b) : 0) || a.index - b.index
  // The main drawing, then names holding the word (clear ones first), then close names, then the loose ones.
  for (const item of items) item.part = item.step === 0 ? 0 : item.step < 5 ? 1 : item.step < 7 ? 2 : item.step
  // The best match opens its step whether or not it can be edited, in an editable drawing if it has one.
  const best = new Map()
  for (const item of items) {
    item.lead = 1
    const key = `${item.part}:${item.tone}:${item.step}`
    if (!best.has(key) || alike(item, best.get(key)) < 0) best.set(key, item)
  }
  for (const [key, top] of best) {
    // What this visitor copies stays in front.
    const same = top.count ? [] : items.filter(item => item.line === 0 && item.look === top.look && item.plain <= top.plain && `${item.part}:${item.tone}:${item.step}` === key).sort(alike)
    ;(same[0] ?? top).lead = 0
  }
  items.sort(order)
  // Past the first row, numbered copies of the main drawing give way to the other names.
  items.forEach((item, i) => { if (item.part === 0 && i >= FIRST_ROW && item.plain === 2) item.part = 2 })
  return items.sort(order).map(item => item.id)
}
