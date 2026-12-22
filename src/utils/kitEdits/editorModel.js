// What the Edit mode screen lists and says, with no DOM so a test can run it: the fields of a kit's registry (by group), their labels,
// the brand-name character filter, which pages count as Edited, and the one way words are sent to the frame.
//
//   fieldsFor(kit, reg, pageId, shapeBit)   { name, colours, rest, onPage }: field descriptors; fixed slots are never listed
//   pageEdited(reg, edits, pageId)          a page is Edited for its own words, or its order and on/off; never for the shared name
//   stageHeading(counts, pageId, name, edited)   "9 / 18  Colours · Edited"; every number is pageCounts'
//   filterBrandName(text)                   { text, dropped }: the characters the server keeps in a brand name
//   echoText(frameWindow, id, text)         live words to the frame: goes through textMessage (data, never markup)
import { SHARED_FIELDS, brandSlots } from './slots.js'
import { editedPages } from './pageCounts.js'
import { postToFrame, textMessage } from './frameBridge.js'

export const BRAND_NAME_HELP = 'Letters, numbers, spaces and . , & \' - only.'

/** Toolbook's seven colour names, by the job each does on the Palette page (the line the page prints under each hex). */
export const TOOLBOOK_COLOURS = Object.freeze({
  'palette.text-b': 'The page',
  'palette.text-b2': 'Panels',
  'palette.text-b3': 'Text',
  'palette.text-b4': 'The dark page',
  'palette.text-b5': 'Fills',
  'palette.text-b6': 'Quietest text',
  'palette.text-b7': 'Highlight',
})

const BASE = Object.freeze({ title: 'Page title', label: 'Small heading', text: 'Text', body: 'Paragraph' })
const cut = (s, n) => { const t = String(s || '').trim(); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t }

/** A page id as a name ("colour-roles" is "Colour roles"), unless the kit's own book names it. */
export function pageName(kit, id) {
  const own = kit?.own?.names && Object.hasOwn(kit.own.names, id) ? kit.own.names[id] : ''
  if (own) return own
  const s = String(id || '').replace(/-/g, ' ')
  return s ? s[0].toUpperCase() + s.slice(1) : ''
}

/** The characters the server keeps in a brand name (letters, numbers, spaces and . , & ' -), the way it keeps them. */
export function filterBrandName(value) {
  const dropped = []
  let text = ''
  for (const ch of String(value ?? '').normalize('NFD')) {
    const c = ch.codePointAt(0)
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || ' .,&\'-'.includes(ch)) text += ch
    else if (!(c >= 0x300 && c <= 0x36f)) dropped.push(ch)
  }
  return { text, dropped }
}

const bit = (shape) => (shape === 'project' ? 2 : 1)
const onShape = (s, shape) => (s.shapes & bit(shape)) !== 0
const own = (o, k) => Object.hasOwn(o, k)

function colourLabel(kitId, reg, id, n) {
  if (kitId === '45-uil4b' && own(TOOLBOOK_COLOURS, id)) return TOOLBOOK_COLOURS[id]
  // Another kit: the sentence the page prints under the colour, cut short, when the registry has one beside the name; else its number.
  const role = reg.slots[id.replace('text-b', 'text-c')]
  return role && role.default ? cut(role.default.split('.')[0], 24) : `Colour ${n}`
}

function labelFor(slot, id) {
  const stem = id.split('.').pop().replace(/-?[a-z]?\d*$/, '')
  const base = own(BASE, stem) ? BASE[stem] : ''
  return base ? `${base} · ${cut(slot.default, 22)}` : cut(slot.default, 30) || 'Words'
}

const describe = (reg, id, label, extra) => ({
  id, label, limit: reg.slots[id].limit, fallback: reg.slots[id].default, brand: reg.slots[id].brand || '', ...extra,
})

/**
 * The fields to list. `shape` is 'sample' or 'project' (a slot is drawn in one or both).
 *   name     the brand name (one field, written to all four kits)
 *   colours  one field per colour name, labelled by its job
 *   rest     brand line and about (shared)
 *   onPage   the page's other slots, not the shared words
 */
export function fieldsFor(kit, reg, pageId, shape = 'sample') {
  const out = { name: null, colours: [], rest: [], onPage: [] }
  if (!reg) return out
  const kitId = typeof kit === 'string' ? kit : kit.id
  const pageIdx = reg.pages.indexOf(pageId)
  const colourIds = []
  for (const [id, s] of Object.entries(reg.slots)) {
    if (s.fixed || !onShape(s, shape)) continue
    if (s.brand === 'colour') colourIds.push(id)
  }
  // one field per colour: the slot the A4 page draws the same name in (`twin`) is read with it, never listed
  colourIds.forEach((id, i) => {
    const twin = reg.slots[id].twin
    out.colours.push(describe(reg, id, colourLabel(kitId, reg, id, i + 1), { group: 'colour', ...(twin ? { twin, ids: [id, twin] } : {}) }))
  })
  for (const field of SHARED_FIELDS) {
    const caps = brandSlots[kitId]?.[field]
    if (!caps) continue
    const ids = Object.keys(caps).filter((id) => own(reg.slots, id) && !reg.slots[id].fixed)
    if (!ids.length) continue
    const first = ids[0]
    const limit = Math.min(...ids.map((id) => reg.slots[id].limit))
    const f = { ...describe(reg, first, field === 'name' ? 'Brand name' : field === 'line' ? 'Brand line' : 'About the brand', { group: field }), limit, shared: field, ids }
    if (field === 'name') out.name = f
    else out.rest.push(f)
  }
  for (const [id, s] of Object.entries(reg.slots)) {
    if (s.fixed || !onShape(s, shape) || SHARED_FIELDS.includes(s.brand) || s.brand === 'colour' || s.brand === 'colour-alias') continue
    if (pageIdx >= 0 && s.pages.includes(pageIdx)) out.onPage.push(describe(reg, id, labelFor(s, id), { group: 'page' }))
  }
  return out
}

/**
 * The colour fields this project has: the ones whose name the page reported drawing (`live`), or that already hold an edit. All of
 * them while no colour name has been reported (no live page yet).
 */
export function drawnColours(colours, live, text = {}) {
  const has = (map, f) => (f.ids || [f.id]).some((id) => Object.hasOwn(map, id))
  if (!live || !colours.some((f) => has(live, f))) return colours
  // a name two slots report (one page size drawing it in the other's slot) is one field: the first
  const seen = new Set()
  return colours.filter((f) => {
    const word = liveDefault(f, live)
    const again = word && seen.has(word)
    if (word) seen.add(word)
    return has(text, f) || (has(live, f) && !again)
  })
}

/**
 * The words the page draws for this field right now, before the person's edit: the frame's report (`live`, slot id -> words) for the
 * field's slot, or for any slot a shared field covers (the brand name is drawn under several ids). '' when the page does not draw it.
 */
export function liveDefault(field, live) {
  if (!live) return ''
  for (const id of field.ids || [field.id]) if (Object.hasOwn(live, id) && live[id]) return live[id]
  return ''
}

/** The input's placeholder: what the page draws, else the kit's own sample words. */
export const placeholderFor = (field, live) => liveDefault(field, live) || field.fallback

/** The "Left empty, the page uses" words: only what the page really draws (or, with no live page, the sample page's own words). */
export const emptyLineWords = (field, live, shape) => liveDefault(field, live) || (shape === 'sample' ? field.fallback : '')

/** Where a field reaches, in words: brand words also change the website. */
export function reachOf(field, counts, kit, reg) {
  if (!field.brand) return 'Book and PNG only'
  const n = counts.showsOn(field.id)
  const where = n === 1 && reg ? pageName(kit, reg.pages[reg.slots[field.id].pages[0]]) : `${n} ${n === 1 ? 'page' : 'pages'}`
  return `Shows on: ${where} · Website`
}

/** Is this page Edited: words in its own slots (the shared brand name does not count), or a changed place in the book, or switched off. */
export function pageEdited(reg, edits, pageId) {
  if (!reg || !edits) return false
  const idx = reg.pages.indexOf(pageId)
  if (idx < 0) return false
  for (const id of Object.keys(edits.text || {})) {
    const s = own(reg.slots, id) ? reg.slots[id] : null
    if (s && s.brand !== 'name' && s.pages.includes(idx)) return true
  }
  if (Array.isArray(edits.pages?.off) && edits.pages.off.includes(pageId)) return true
  const { all } = editedPages(reg.pages, edits)
  return all.indexOf(pageId) !== idx
}

/** The stage's page header: "9 Palette · Edited". The number is pageCounts' (none for a page that is off, which reads "· Off"). */
export function stageHeading(counts, pageId, name, edited, off = false) {
  const n = counts.number(pageId)
  return `${n ? `${n} ` : ''}${name}${off ? ' · Off' : edited ? ' · Edited' : ''}`
}

/** The pages a brand field is drawn on (only those that are on): "Shows on: 18 pages" links to them. */
export function reachPages(field, counts, reg) {
  if (!field.brand || !reg || !Object.hasOwn(reg.slots, field.id)) return []
  return reg.slots[field.id].pages.map((i) => reg.pages[i]).filter((id) => counts.number(id) > 0)
}

/** Words to the frame, as data. The frame sets them with textContent; nothing here builds markup. */
export function echoText(frameWindow, id, text) {
  postToFrame(frameWindow, textMessage(id, text))
}
