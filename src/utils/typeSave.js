// What Type Scale and Font Pair write, to the working design and to a project.
//
// A tool always has a full type system on screen, but only part of it may be the
// person's: on a blank board the rest is the tool's own opening value. A new
// project stores the whole screen. A project that already exists takes a field only
// when it was picked: changed by hand in a type tool, or carried over on purpose.
//
// `design.source.picked` records each pick with its value. Nothing is worked out by
// comparing the board with a default or with the project it came from, so an opening
// value, an undone change, a Reset or a deleted project can never read as a choice.
// Like the rest of `source` it describes the working copy: it never goes inside a
// project, and it starts empty when a project is opened or saved.
//
// DOM-free and React-free so a unit test can call the real rules.
import { DEFAULT_DESIGN } from '../data/designDefaults.js'
import { applyDesignPatch } from './designPatch.js'
import { ownFont, ownTypeScale } from './typeHandoff.js'
import { partsPresent } from './userHome.js'

const FACES = ['heading', 'body']
const SCALE = ['base', 'ratio', 'lineHeight', 'headingSpacing', 'bodySpacing']
const FIELDS = [...FACES, ...SCALE]
const partOf = (field) => (FACES.includes(field) ? 'fonts' : 'type-scale')
const keyOf = (field) => (FACES.includes(field) ? 'fonts' : 'typeScale')
const at = (design, field) => design?.[keyOf(field)]?.[field]
const ownAt = (design, field) => (FACES.includes(field) ? ownFont(design, field) : ownTypeScale(design)?.[field])

/** One face, or one number of the scale, against another. A face with no weight matches on family. */
export function sameType(a, b) {
  if (a == null || b == null) return a == null && b == null
  if (typeof a !== 'object') return Number(a) === Number(b)
  return a.family === b.family && (a.weight == null || b.weight == null || Number(a.weight) === Number(b.weight))
}

/** Fields as a design patch: { heading, base } -> { fonts: { heading }, typeScale: { base } }. */
function asPatch(fields) {
  const patch = {}
  for (const field of FIELDS) {
    if (fields[field] == null) continue
    patch[keyOf(field)] = { ...patch[keyOf(field)], [field]: fields[field] }
  }
  return patch
}

/**
 * The pair Font Pair opens on: the hand-off, then the design's own, then `fallback`.
 * Any saved project's pair is its own, one family at two weights included, and so is
 * a pair marked as chosen on a board outside a project (a hand-picked Inter pair).
 * Only the blank board's untouched seed is replaced. With one side settled, the
 * other is the design's as it stands.
 */
export function openingPair(design, carried, fallback) {
  const settled = FACES.some((side) => carried?.[side] || ownFont(design, side))
  const pair = {}
  for (const side of FACES) {
    const kept = settled && at(design, side)?.family ? at(design, side) : null
    pair[side] = carried?.[side] || kept || fallback[side]
  }
  return pair
}

/**
 * The type fields picked on this board, with their values, while the board still holds them.
 * A board that began outside a project and has no record of picks at all was made before
 * they were kept: a part it holds that is not the seed's is the person's own.
 */
export function typeChanges(board) {
  const out = {}
  const unrecorded = !board?.source?.picked && !board?.source?.projectId ? partsPresent(board) : null
  for (const field of FIELDS) {
    if (unrecorded?.[partOf(field)] && at(board, field) != null) out[field] = at(board, field)
    const pick = board?.source?.picked?.[field]
    if (pick != null && at(board, field) != null && sameType(pick, at(board, field))) out[field] = at(board, field)
  }
  return out
}

/**
 * Which fields a tool opens with as picks, as { heading: true }: those picked on the
 * board earlier, and those a hand-off carries as picks. A draft with no `picked` was
 * chosen whole (a font sent from the gallery); a type tool also carries what was only
 * on its screen, and names the picks.
 */
export function openingPicks(design, carried) {
  const earlier = typeChanges(design)
  const picks = {}
  for (const field of FIELDS) {
    const value = FACES.includes(field) ? carried?.[field] : carried?.scale?.[field]
    const kept = field in earlier && (value == null || sameType(value, earlier[field]))
    const brought = value != null && (!carried.picked || carried.picked[field] === true)
    if (kept || brought) picks[field] = true
  }
  return picks
}

/** The record of picks a new one is added to. A board made before it was kept starts from what it holds. */
const recordOf = (design) => ({ ...(design?.source?.picked || typeChanges(design)) })

/**
 * The patch a tool writes to the working design.
 *   set     fields that changed on screen
 *   picked  which fields are picks (an undo or a Reset to the opening value is not)
 *   shown   everything on screen; it fills the rest of the same part where the
 *           design has no value of its own, or where a hand-off brought a pick
 */
export function boardPatch(design, { set, picked = {}, shown }) {
  const parts = new Set(Object.keys(set).map(partOf))
  const fields = {}
  const record = recordOf(design)
  const chosen = {}
  for (const field of FIELDS) {
    if (!parts.has(partOf(field))) continue
    if (field in set) fields[field] = set[field]
    else if (picked[field] || ownAt(design, field) == null) fields[field] = shown[field]
    if (picked[field]) {
      record[field] = fields[field]
      chosen[partOf(field)] = true
    } else if (field in set) delete record[field]
  }
  const patch = { ...asPatch(fields), source: { picked: record } }
  if (Object.keys(chosen).length) patch.chosen = chosen
  return patch
}

/** The patch for faces picked outside the two type tools, where nothing else is on screen. */
export const pickFonts = (design, faces) => ({ fonts: faces, source: { picked: { ...recordOf(design), ...faces } } })

/** The patch for a new project: the whole screen, marked as chosen so a value equal to the seed counts. */
export const newProjectPatch = (shown) => ({ ...asPatch(shown), chosen: { fonts: true, 'type-scale': true } })

/**
 * Saving over a project that already exists.
 *   board    the working design
 *   picks    fields chosen in this tool, with their values. They are on the board
 *            too, except a hand-off nothing has changed yet.
 *
 * Returns `{ patch }` when the board was opened from this project (the board is
 * that project with its edits), `{ design }` to store in any other project, which
 * keeps everything but the chosen fields, or null when nothing was chosen.
 * `changedElsewhere` is for a project that has been saved since the board was opened
 * from it: the board's other parts are an older copy, so it is treated like any other.
 */
export function planTypeOverwrite(project, { board, picks = {}, changedElsewhere = false }) {
  const changes = { ...typeChanges(board), ...picks }
  const touched = Object.keys(changes)
  // Only a part that was touched is marked as chosen. Marking both would put the board's untouched
  // one over whatever another tab has saved to the project since it was opened.
  const chosen = Object.fromEntries(touched.map((field) => [partOf(field), true]))
  const sourceId = board?.source?.projectId
  if (sourceId && sourceId === project.id && !changedElsewhere) return { patch: { ...asPatch(picks), chosen } }
  if (!touched.length) return null
  const { fonts, typeScale } = DEFAULT_DESIGN
  return { design: applyDesignPatch({ fonts, typeScale, chosen: {}, ...project.design }, { ...asPatch(changes), chosen }) }
}
