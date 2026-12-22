// Saving the working design over a project that is already saved.
//
// The working design is often only part of a system: a blank board, or a font
// pair and nothing else. A part it does not hold must never empty the same part
// of the project, so each part is taken from the board only when the board has
// one. DOM-free and React-free so a unit test can pin it.

import { DEFAULT_DESIGN } from '../data/designDefaults.js'
import { designsMatch } from './parkedDesign.js'
import { tintScaleOf, tintsCurrent, hasTints } from './projectTints.js'
import { partsPresent } from './userHome.js'

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v)

const PARTS = [
  { id: 'palette', name: 'palette', key: 'palette' },
  { id: 'type-scale', name: 'type scale', key: 'typeScale' },
  { id: 'fonts', name: 'font pair', key: 'fonts' },
  { id: 'semantic', name: 'semantic colours', key: 'states' },
]
// Work a project keeps beside its four parts.
const EXTRAS = { gradient: 'gradient', logo: 'logo', keptTints: 'kept tints', identity: 'brand details' }
const HANDLED = new Set([...PARTS.map((p) => p.key), 'tints', 'chosen', 'identity', 'source'])

const isBlank = (v) => v === null || v === undefined || v === ''
  || (Array.isArray(v) && v.length === 0) || (isObj(v) && Object.values(v).every(isBlank))
const holds = (key, design) => !isBlank(design?.[key])
  && !designsMatch({ [key]: design[key] }, { [key]: DEFAULT_DESIGN[key] })
const sameAt = (key, a, b) => designsMatch({ [key]: a?.[key] }, { [key]: b?.[key] })
const colours = (design) => [].concat(design?.palette?.colors || design?.palette?.base || []).join().toLowerCase()
// Is there a saved palette the new one would lose something from: its colours, or the ones added by hand?
const losesPalette = (mine, theirs, had) => (
  (had || colours(mine) !== colours(DEFAULT_DESIGN)) && colours(mine) !== colours(theirs))
  || ['extraColors', 'overrides'].some((k) => !isBlank(mine.palette?.[k])
    && JSON.stringify(mine.palette[k]) !== JSON.stringify(theirs.palette?.[k]))

/**
 * What saving `board` over `saved` would do.
 *   design    the design to store
 *   replaced  names of saved parts that would change to the board's
 *   kept      names of saved parts the board has nothing for
 *   left      the board holds something the project did not take
 *   empty     the board holds nothing at all
 *   unchanged storing it would change nothing
 */
export function planOverwrite(saved, board) {
  const mine = saved || {}
  // An entry that is missing altogether reads as the default, not as a choice.
  const theirs = { ...DEFAULT_DESIGN, ...board }
  const has = partsPresent(theirs)
  const had = partsPresent({ ...DEFAULT_DESIGN, ...mine })
  const design = { ...theirs, ...mine }
  delete design.source
  const chosen = { ...mine.chosen }
  const replaced = []
  const kept = []
  let found = false

  for (const { id, name, key } of PARTS) {
    // A change too small to count as a part still beats having nothing.
    const wins = has[id] || (!had[id] && holds(key, theirs))
    if (!wins) {
      if (had[id]) kept.push(name)
      continue
    }
    found = true
    design[key] = theirs[key]
    delete chosen[id]
    if (theirs.chosen?.[id] === true) chosen[id] = true
    if (id === 'palette') {
      design.tints = theirs.tints
      // A ramp drawn by hand for this same colour is still its ramp.
      if (!hasTints(theirs) && tintsCurrent({ ...theirs, tints: mine.tints })) design.tints = mine.tints
      if (losesPalette(mine, theirs, had.palette)) replaced.push(name)
      else if (hasTints(mine) && tintScaleOf(mine).join() !== tintScaleOf(design).join()) replaced.push('tints')
    } else if ((had[id] || holds(key, mine)) && !sameAt(key, mine, theirs)) replaced.push(name)
  }
  if (Object.keys(chosen).length) design.chosen = chosen
  else delete design.chosen

  // Brand details are separate answers, so one left blank keeps the saved one.
  const answers = Object.entries(theirs.identity || {}).filter(([, v]) => !isBlank(v))
  if (answers.length) {
    found = true
    design.identity = { ...mine.identity, ...Object.fromEntries(answers) }
    if (answers.some(([k, v]) => !isBlank(mine.identity?.[k]) && mine.identity[k] !== v)) replaced.push(EXTRAS.identity)
  }

  for (const key of Object.keys(theirs)) {
    if (HANDLED.has(key) || !holds(key, theirs)) continue
    found = true
    design[key] = theirs[key]
    if (holds(key, mine) && !sameAt(key, mine, theirs)) replaced.push(EXTRAS[key] || 'other settings')
  }
  for (const key of Object.keys(EXTRAS)) {
    if (!isBlank(mine[key]) && isBlank(theirs[key]) && key !== 'gradient') kept.push(EXTRAS[key])
  }
  if (holds('gradient', mine) && !holds('gradient', theirs)) kept.push(EXTRAS.gradient)

  const left = [...PARTS.map((p) => p.key), 'tints'].some((key) => holds(key, theirs) && !sameAt(key, design, theirs))

  return {
    design: found ? design : mine,
    replaced: [...new Set(replaced)],
    kept,
    left,
    empty: !found,
    unchanged: !found || designsMatch(design, mine),
  }
}

/**
 * `shown` is the board plus what a tool has on screen, starting values included.
 * For the parts in `ids`, which that tool only shows, what is on screen fills a
 * part the project has none of; it never stands in for a saved one. A part that is
 * on the board itself was picked, so it stays.
 */
export function fillGaps(saved, board, shown, ids = []) {
  const had = partsPresent({ ...DEFAULT_DESIGN, ...saved })
  const has = partsPresent({ ...DEFAULT_DESIGN, ...board })
  const out = { ...shown, chosen: { ...shown.chosen } }
  for (const { id, key } of PARTS) {
    if (!ids.includes(id) || has[id] || !(had[id] || holds(key, saved))) continue
    out[key] = board[key]
    delete out.chosen[id]
  }
  return out
}

/** "palette", "palette and logo", "palette, type scale and logo" */
export const listNames = (names) => (names.length < 2
  ? names.join('')
  : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`)
