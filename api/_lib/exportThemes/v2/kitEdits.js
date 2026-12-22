// A person's edits to one guideline kit (its words, its pages, its logos and pictures), cleaned for drawing.
//
//   normaliseEdits(kit, edits, plan, { images }) -> the edits as the book may use them (always the same shape; empty when nothing is usable)
//   hasEdits(clean)                              -> true when it changes anything
//   editsTooLarge(edits)                         -> true when the request's edits are over the size bound (the route answers 413)
//   applyTextEdits(html, text, { free })         -> the page with those words set in their slots
//
// The client's edits are only a request. Everything here is decided from the kit's slot registry (slots/<kit>.json, built by
// scripts/kit-slot-registry.mjs) and the plan the server read from the account; nothing the request says about itself is believed.
//   - a slot, page or logo that is not in the registry is dropped; text is cut to the slot's limit and is plain text (the book draws it
//     through esc(); applyTextEdits does the same);
//   - a layout part is dropped for every plan until layout editing is built, and then for any plan that is not Pro;
//   - the free credit is drawn before the words go in and is never a slot a person can change.

import foundry from './slots/38-foundry.json' with { type: 'json' }
import fieldwork from './slots/42-fieldwork.json' with { type: 'json' }
import daybook from './slots/43-daybook.json' with { type: 'json' }
import uil4b from './slots/45-uil4b.json' with { type: 'json' }

const REGISTRY = Object.freeze({ '38-foundry': foundry, '42-fieldwork': fieldwork, '43-daybook': daybook, '45-uil4b': uil4b })

export const MAX_EDITS_CHARS = 32 * 1024
export const MAX_TEXT_SLOTS = 400
export const MAX_SLOT_CHARS = 2000
const MAX_PAGES = 200
// Layout editing is not built. While it is not, no plan keeps a layout part; once it is, Pro keeps it.
const LAYOUT_BUILT = false
// The logo files a project has: its primary logo, its mark alone, a light-on-dark one and a one-colour one (the SPEC's Assets tab).
export const LOGO_CHOICES = Object.freeze(['logo:primary', 'logo:mark-only', 'logo:on-dark', 'logo:one-colour'])
// Pages a book cannot be without.
export const LOCKED_PAGES = Object.freeze(['cover'])
const IMAGE_FILE = /^img_[a-z0-9]{1,32}$/

// Control, direction-override, zero-width and line-separator characters (the same set the website's cleanText removes).
// eslint-disable-next-line no-control-regex
const UNSAFE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2028\u2029\u2060-\u206F\uFEFF\uFFF9-\uFFFC]/g
const own = (o, k) => Object.hasOwn(o, k)
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

const emptyEdits = (kit) => ({ v: 1, kit, text: {}, pages: { order: [], off: [] }, assets: { logo: {}, images: {} } })
export const hasEdits = (e) => Boolean(e) && (Object.keys(e.text).length > 0 || e.pages.order.length > 0 || e.pages.off.length > 0
  || Object.keys(e.assets.logo).length > 0 || Object.keys(e.assets.images).length > 0)

/** The slot registry of a kit: { kit, pages, slots }, or null for a kit that has none. */
export const registryOf = (kit) => (typeof kit === 'string' && own(REGISTRY, kit) ? REGISTRY[kit] : null)

export function editsTooLarge(edits) {
  if (edits === undefined || edits === null) return false
  // more text keys than the bound is refused the same way as more bytes (the route's 413), never a quiet 200 with every edit dropped
  if (isObj(edits) && isObj(edits.text) && Object.keys(edits.text).length > MAX_TEXT_SLOTS) return true
  try { return JSON.stringify(edits).length > MAX_EDITS_CHARS } catch { return true }
}

/** One slot's words as plain text: normalised, control characters out, runs of space closed up, cut to `max` characters (not UTF-16 units). */
export function cleanSlotText(v, max) {
  if (typeof v !== 'string') return ''
  const s = v.slice(0, MAX_SLOT_CHARS * 2).normalize('NFC').replace(UNSAFE, '').replace(/\s+/g, ' ').trim()
  return Array.from(s).slice(0, Math.min(max, MAX_SLOT_CHARS)).join('').trim()
}

function cleanText(reg, text) {
  const out = {}
  if (!isObj(text)) return out
  for (const id of Object.keys(text)) {
    const slot = own(reg.slots, id) ? reg.slots[id] : null
    if (!slot || slot.type !== 'text') continue
    const s = cleanSlotText(text[id], slot.limit)
    if (s) out[id] = s
  }
  return out
}

function cleanPageIds(reg, list, { drop = [] } = {}) {
  if (!Array.isArray(list)) return []
  const known = new Set(reg.pages), seen = new Set(), out = []
  for (const id of list.slice(0, MAX_PAGES)) {
    if (typeof id !== 'string' || !known.has(id) || seen.has(id) || drop.includes(id)) continue
    seen.add(id)
    out.push(id)
  }
  return out
}

function cleanAssets(reg, assets, ownedImages) {
  const out = { logo: {}, images: {} }
  if (!isObj(assets)) return out
  if (isObj(assets.logo)) {
    for (const id of Object.keys(assets.logo)) {
      if (!own(reg.slots, id) || reg.slots[id].type !== 'logo') continue
      if (typeof assets.logo[id] === 'string' && LOGO_CHOICES.includes(assets.logo[id])) out.logo[id] = assets.logo[id]
    }
  }
  if (isObj(assets.images)) {
    for (const id of Object.keys(assets.images)) {
      const e = assets.images[id]
      if (!own(reg.slots, id) || reg.slots[id].type !== 'image' || !isObj(e)) continue
      if (typeof e.file !== 'string' || !IMAGE_FILE.test(e.file) || !ownedImages.has(e.file)) continue
      const f = Array.isArray(e.focus) && e.focus.length === 2 ? e.focus : [0.5, 0.5]
      const clamp = (n) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(1, Math.max(0, Math.round(n * 1000) / 1000)) : 0.5)
      out.images[id] = { file: e.file, focus: [clamp(f[0]), clamp(f[1])] }
    }
  }
  return out
}

/**
 * @param kit    a v2 kit id ('45-uil4b')
 * @param edits  the saved edit record as the client sent it (SPEC 7.1), or anything: it is read, never trusted
 * @param plan   the plan the server read from the account ({ id }); only `id === 'pro'` is Pro
 * @param opts   { images }: ids of the pictures the project owns (an image entry naming any other is dropped)
 * @returns { v, kit, text, pages: { order, off }, assets: { logo, images } } plus `layout` only where the plan may have one
 */
export function normaliseEdits(kit, edits, plan, { images = [] } = {}) {
  const reg = registryOf(kit)
  if (!reg || !isObj(edits) || editsTooLarge(edits)) return emptyEdits(typeof kit === 'string' ? kit : '')
  // edits saved for another kit are not this kit's: ignored
  if ('kit' in edits && edits.kit !== kit) return emptyEdits(kit)
  const out = emptyEdits(kit)
  out.text = cleanText(reg, edits.text)
  if (isObj(edits.pages)) {
    out.pages.off = cleanPageIds(reg, edits.pages.off, { drop: LOCKED_PAGES })
    out.pages.order = cleanPageIds(reg, edits.pages.order)
  }
  out.assets = cleanAssets(reg, edits.assets, new Set(Array.isArray(images) ? images.filter((x) => typeof x === 'string') : []))
  // Layout: no plan keeps one until layout editing is built, and then only Pro does.
  if (LAYOUT_BUILT && plan && typeof plan === 'object' && plan.id === 'pro' && isObj(edits.layout)) out.layout = edits.layout
  return out
}

// ---- setting the words into a page --------------------------------------------------------------------------------------------

const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const CREDIT = /Made with UI L4B/i
// A slot is a div (a block of text) or a span (a word inside a line, like the name in the running head).
const SLOT_OPEN = /<(div|span)\b[^>]*?\sdata-slot="([^"]*)"[^>]*>/g

// The index just past the closing tag of `name` that matches the element whose opening tag ends at `from`, or -1.
function closeOf(html, from, name) {
  const tag = new RegExp(`<(/?)${name}\\b`, 'g')
  tag.lastIndex = from
  let depth = 1, m
  while ((m = tag.exec(html))) {
    depth += m[1] ? -1 : 1
    if (depth === 0) return html.indexOf('>', m.index) + 1
  }
  return -1
}

/**
 * The page with each edited slot's words set in it, as plain text through the same escaping the book uses. A slot the page draws as a
 * logo or a picture is not touched, and on the free edition neither is the element that holds the credit.
 */
export function applyTextEdits(html, text, { free = false } = {}) {
  if (!text || !Object.keys(text).length) return html
  let out = '', at = 0
  SLOT_OPEN.lastIndex = 0
  let m
  while ((m = SLOT_OPEN.exec(html))) {
    if (m.index < at || !own(text, m[2]) || /\sdata-kind="(?:logo|image)"/.test(m[0])) continue
    const bodyAt = m.index + m[0].length, end = closeOf(html, bodyAt, m[1])
    if (end < 0) continue
    const inner = html.slice(bodyAt, end - `</${m[1]}>`.length)
    if (free && CREDIT.test(inner.replace(/<[^>]*>/g, ''))) continue
    out += html.slice(at, bodyAt) + escHtml(text[m[2]]) + `</${m[1]}>`
    at = end
    SLOT_OPEN.lastIndex = end
  }
  return out + html.slice(at)
}

// ---- edits that are brand data ------------------------------------------------------------------------------------------------
// A slot the registry marks `brand` is not only drawn where the page has it: the server sets it on the brand the kit reads, so the one
// value reaches every output (the book's every page, the <title>, the website, the page picture and the live preview).
//   name    the brand name (set before the kit reads the brand)
//   line    the website's line, about: the website's about text
//   colour  the name of a colour on the palette page: that colour is renamed on the brand, so every page and the website lay it out
//           like any other name. 'colour-alias' is a slot only the A4 page draws a name in; matchSlots() gives that name its 16:9 id.
/** { name, line, about, colours: [[slotId, words]] } for the edits' brand slots; every field absent when not edited. */
export function brandEdits(kit, edits) {
  const reg = registryOf(kit), out = { colours: [] }
  if (!reg || !edits?.text) return out
  for (const id of Object.keys(edits.text).sort()) {
    const field = reg.slots[id]?.brand
    if (field === 'name' || field === 'line' || field === 'about') out[field] = edits.text[id]
    else if (field === 'colour') out.colours.push([id, edits.text[id]])
  }
  return out
}

const isColourSlot = (reg, id) => reg.slots[id]?.brand === 'colour' || reg.slots[id]?.brand === 'colour-alias'
/** The ids of a kit's colour-name slots. */
export const colourSlotIds = (kit) => { const reg = registryOf(kit); return new Set(reg ? Object.keys(reg.slots).filter((id) => isColourSlot(reg, id)) : []) }

/**
 * A colour name as it may go into the brand data: the slot's plain text, less what could open markup, close a CSS comment or a
 * quoted value, or read as the free credit. `*` goes on its own, so no removal can leave a comment mark behind, and the credit is
 * taken out until none is left.
 */
export const colourName = (words) => {
  let s = String(words).replace(/[<>"`\\{}*]/g, ''), was
  do { was = s; s = s.replace(/ui\s*l4b/gi, '') } while (s !== was)
  return s.replace(/\s+/g, ' ').trim()
}

const squash = (s) => String(s).replace(/\s+/g, '').toLowerCase()
/**
 * The brand's colours renamed. `drawn` is the words each edited slot draws without the edits ({ slotId: words }): a slot that does
 * not draw one of the brand's colour names renames nothing. A name another colour already has gets a number.
 */
export function renameColours(colours, edits, drawn) {
  const out = colours.map((c) => ({ ...c }))
  const at = new Map(colours.map((c, i) => [squash(c.name), i]))
  for (const [id, words] of edits) {
    const i = drawn[id] ? at.get(squash(drawn[id])) : undefined, name = colourName(words)
    if (i === undefined || !name) continue
    const taken = new Set(out.filter((_, j) => j !== i).map((c) => c.name.toLowerCase()))
    let n = name, k = 1
    while (taken.has(n.toLowerCase())) n = `${name} ${++k}`
    out[i].name = n
  }
  return out
}

/** The page with the slot mark taken off every colour-name slot that draws something other than a colour's name (a ratio, say). */
export function unmarkOtherSlots(html, ids, names) {
  const present = [...new Set([...html.matchAll(/data-slot="(palette\.[^"]*)"/g)].map((m) => m[1]))].filter((id) => ids.has(id))
  if (!present.length) return html
  const known = new Set(names.map(squash))
  return Object.entries(slotWords(html, present)).reduce((out, [id, words]) => (known.has(squash(words)) ? out : out.split(` data-slot="${id}"`).join('')), html)
}

/** The page with each colour-name slot given the id `from` draws the same name under; a name `from` does not draw loses its mark. */
export function matchSlots(html, from, ids) {
  const idOf = new Map(Object.entries(slotWords(from, ids)).map(([id, words]) => [squash(words), id]))
  const words = slotWords(html, ids)
  return html.replace(/ data-slot="(palette\.[^"]*)"/g, (mark, id) => {
    if (!Object.hasOwn(words, id)) return mark
    const to = idOf.get(squash(words[id]))
    return to ? ` data-slot="${to}"` : ''
  })
}

const decodeText = (s) => s.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
/** The words a page draws in each of these slots: { slotId: words }. */
export function slotWords(html, ids) {
  const out = {}
  for (const id of ids) {
    const m = new RegExp(`<(div|span)\\b[^>]*?\\sdata-slot="${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>`).exec(html)
    if (!m) continue
    const at = m.index + m[0].length, end = closeOf(html, at, m[1])
    if (end > 0) out[id] = decodeText(html.slice(at, end - `</${m[1]}>`.length))
  }
  return out
}
