// What the editor keeps of a person's kit edits, and how it reads them back. Everything read from localStorage (or from the account
// later) is untrusted input: a stale write, another tab, an extension. This is the client's `normaliseEdits`
// (api/_lib/exportThemes/v2/kitEdits.js); the server still cleans again and is the real gate. tests/unit/kit-edits-client.test.js
// holds the drift test against the server's.
import { KITS, isKit } from './slots.js'

export const MAX_EDITS_CHARS = 32 * 1024
export const MAX_TEXT_SLOTS = 400
export const MAX_SLOT_CHARS = 2000
export const MAX_PAGES = 200
export const LOCKED_PAGES = Object.freeze(['cover'])

// eslint-disable-next-line no-control-regex
const UNSAFE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2028\u2029\u2060-\u206F\uFEFF\uFFF9-\uFFFC]/g
const own = (o, k) => Object.hasOwn(o, k)
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

/** One slot's words as the server will draw them: NFC, control and direction characters out, spaces closed up, cut to `max` code points. */
export function cleanSlotText(v, max) {
  if (typeof v !== 'string') return ''
  const s = v.slice(0, MAX_SLOT_CHARS * 2).normalize('NFC').replace(UNSAFE, '').replace(/\s+/g, ' ').trim()
  return Array.from(s).slice(0, Math.min(max, MAX_SLOT_CHARS)).join('').trim()
}

export const emptyRecord = (kit) => ({ v: 1, kit, text: Object.create(null), pages: { order: [], off: [] }, assets: { logo: {}, images: {} } })
export const isEmptyRecord = (r) => !r || (Object.keys(r.text).length === 0 && r.pages.order.length === 0 && r.pages.off.length === 0)

function cleanPageIds(known, list, { drop = [] } = {}) {
  if (!Array.isArray(list)) return []
  const seen = new Set(), out = []
  for (const id of list.slice(0, MAX_PAGES)) {
    if (typeof id !== 'string' || !known.has(id) || seen.has(id) || drop.includes(id)) continue
    seen.add(id)
    out.push(id)
  }
  return out
}

/**
 * A record as the editor may hold it, built from anything (a parsed storage value, a document): a new object with named fields only.
 * Slot ids come from the kit's registry (text slots only), page ids from its page list; anything else is dropped, never thrown.
 * `assets` and `layout` are always empty: this version keeps words and pages only.
 */
export function cleanRecord(kit, data, reg) {
  const out = emptyRecord(kit)
  if (!isKit(kit) || !reg || reg.kit !== kit || !isObj(data) || data.v !== 1 || data.kit !== kit) return out
  if (isObj(data.text)) {
    let n = 0
    for (const id of Object.keys(data.text)) {
      if (n >= MAX_TEXT_SLOTS) break
      if (!own(reg.slots, id)) continue
      const s = cleanSlotText(data.text[id], reg.slots[id].limit)
      if (s) { out.text[id] = s; n += 1 }
    }
  }
  if (isObj(data.pages)) {
    const known = new Set(reg.pages)
    out.pages.off = cleanPageIds(known, data.pages.off, { drop: LOCKED_PAGES })
    out.pages.order = cleanPageIds(known, data.pages.order)
  }
  return out
}

/** The stored text of a record (a string from localStorage) as a record, or the empty one. Over the size bound or not JSON: empty. */
export function readStored(kit, raw, reg) {
  if (typeof raw !== 'string' || raw.length > MAX_EDITS_CHARS) return emptyRecord(kit)
  let data
  try { data = JSON.parse(raw) } catch { return emptyRecord(kit) }
  return cleanRecord(kit, data, reg)
}

/** The request body shape the server takes: the same fields `normaliseEdits` returns. */
export function toBody(rec) {
  return {
    v: 1, kit: rec.kit,
    text: { ...rec.text },
    pages: { order: [...rec.pages.order], off: [...rec.pages.off] },
    assets: { logo: {}, images: {} },
  }
}

/** The text to store: the already-cleaned record, never the raw input. */
export const serialise = (rec) => JSON.stringify(toBody(rec))

export { KITS }
