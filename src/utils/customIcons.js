// SAVED CUSTOM ICONS ("My icons") — the read side, kept out of the page so Node can test it.
//
// `vs-custom-icons` is localStorage, and anything on this origin can write to it
// (an old build, a browser extension, another tab, the console). The page used to
// trust what it read: each record's `svg` went straight into an <img> data: URI.
// An <img> blocks script, but the same markup also feeds the customiser and the
// sprite, so a stored record is now run through the allow-list sanitiser the
// moment it is loaded. A record that fails is dropped from what is shown (it is
// NOT deleted from storage: a save writes the stored list back, and removing a
// record the visitor made because the sanitiser has a size cap would lose it).
//
// Drawing: a custom icon is a <symbol> in the grid's hidden sprite, like a pack
// glyph. Its sprite key is namespaced (`custom:`) so it can never be the key of a
// `pack:name` glyph, and the sprite itself hands out every symbol id (`icsN`,
// never reused) and prefixes the ids inside an icon with it, so two customs that
// both define `id="a"` cannot meet.
import { sanitiseSvgInline } from './svgSanitise.js'
import { registerSymbols, symbolRef } from './iconSprite.js'
import { readArtwork } from './iconCapabilities.js'

// A cleaned icon with nothing left to draw is not worth a grid cell.
const DRAWS_RE = /<(?:path|circle|ellipse|line|polyline|polygon|rect|use)[\s/>]/

/** The record with a cleaned `svg`, or null when it cannot be shown. */
export function cleanCustomIcon(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return null
  if (typeof record.svg !== 'string') return null
  let clean
  try { clean = sanitiseSvgInline(record.svg) } catch { return null }
  if (!clean || !DRAWS_RE.test(clean.svg)) return null
  return { ...record, svg: clean.svg }
}

/** Every stored record that survives the sanitiser, in stored order. */
export function cleanCustomIcons(list) {
  if (!Array.isArray(list)) return []
  const out = []
  for (const record of list) {
    const clean = cleanCustomIcon(record)
    if (clean) out.push(clean)
  }
  return out
}

/** The sprite key of a saved icon. Namespaced: never equal to a `pack:name` key. */
export const customSymbolKey = (icon) => `custom:${icon.key ?? icon.name}`

/**
 * Put the cleaned customs in the sprite. A saved icon's root carries its own
 * presentation (fill, stroke, width, cap, join, colour), which a pack glyph's does
 * not, so the symbol keeps those on a wrapping group (`root`).
 */
export function registerCustomSymbols(icons) {
  registerSymbols(icons.map((icon) => ({ key: customSymbolKey(icon), text: icon.svg, root: true })))
}

/** `#id` of the saved icon's symbol, '' when it is not in the sprite (draw an <img>). Read-only. */
export const customSymbolRef = (icon) => symbolRef(customSymbolKey(icon))

// ── The store (write side) ─────────────────────────────────────────────────────
//
// The saved-icon list is one JSON array in localStorage. These helpers are the
// shape both the icon editor and the icon groups write, so a record saved from
// either one opens, counts against the per-project cap and draws the same way.
// `storage` is injectable so Node can test the logic without a browser.

export const CUSTOM_KEY = 'vs-custom-icons'

const browserStorage = () => (typeof localStorage === 'undefined' ? null : localStorage)

/** Every stored record, uncleaned and in stored order ([] when storage is empty, unreadable or not an array). */
export function readCustomIcons(storage = browserStorage()) {
  try {
    const raw = storage?.getItem(CUSTOM_KEY)
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list : []
  } catch { return [] }
}

/** True when the list was written, false when storage refused (full, blocked). */
export function writeCustomIcons(list, storage = browserStorage()) {
  try { storage.setItem(CUSTOM_KEY, JSON.stringify(list)); return true } catch { return false }
}

/** A fresh record key and timestamp. */
export function newCustomIconStamp(now = Date.now(), random = Math.random) {
  return { key: `${CUSTOM_KEY}:${now}:${random().toString(36).slice(2, 7)}`, ts: now }
}

/** "Custom (base N)" naming: N is one more than the saves of the same base already stored. */
export function nextCustomName(base, existing) {
  const iteration = existing.filter((c) => c.base === base).length + 1
  return { iteration, name: `Custom (${base} ${iteration})` }
}

/** { projectId: how many saved icons it holds } for the records that belong to a project. */
export function customIconCounts(list) {
  const counts = {}
  for (const r of list) if (r?.projectId) counts[r.projectId] = (counts[r.projectId] || 0) + 1
  return counts
}

/**
 * How many more icons `projectId` can take. Infinity for Pro or when no cap applies; otherwise the cap
 * less what the project holds, never below 0.
 */
export function customIconRoom(list, projectId, { isPro = false, limit = Infinity } = {}) {
  if (isPro || !Number.isFinite(limit)) return Infinity
  return Math.max(0, limit - (customIconCounts(list)[projectId] || 0))
}

/** The 24-grid stroke unit the record's `stroke` is stored in (iconStroke.js STROKE_UNIT_REF). */
const RECORD_STROKE_UNIT = 'px24'

/**
 * Saved-icon records for icons drawn by the icon groups. `entries` is [{ ref: 'pack:name', svg }] where
 * `svg` is the finished file; the record keeps the same fields the editor writes so the grid, the sprite
 * and the editor read it the same way. `existing` is the stored list the names count against.
 */
export function groupIconRecords(entries, { projectId, color = '', stroke, existing = [], now = Date.now(), random = Math.random }) {
  const out = []
  for (const { ref, svg } of entries) {
    const at = String(ref).indexOf(':')
    const pack = at > 0 ? ref.slice(0, at) : null
    const base = at > 0 ? ref.slice(at + 1) : String(ref)
    const { iteration, name } = nextCustomName(base, [...out, ...existing])
    out.push({
      ...newCustomIconStamp(now, random),
      base, iteration, name, projectId, pack, cdn: true,
      svg, color: color || '', size: 24,
      stroke: Number.isFinite(stroke) ? stroke : 2, absStroke: false, cap: 'round', join: 'round',
      // A hint only: the editor reads the line controls from the saved artwork when it opens.
      isStroke: readArtwork(svg).strokeN > 0, colored: !!color,
      strokeUnit: RECORD_STROKE_UNIT,
    })
  }
  return out
}

/**
 * Save group icons into a project, honouring the free per-project cap. Returns
 * { ok, saved, skipped, reason }: `saved` records were written; `skipped` did not fit under the cap
 * (the first ones that fit are the ones kept); `reason` is 'full' when none fitted, 'storage' when the
 * browser refused the write, otherwise ''. The cap is read from the stored list, never from the caller.
 */
export function saveGroupIcons(entries, { projectId, isPro = false, limit = Infinity, color, stroke, storage = browserStorage(), now, random } = {}) {
  const existing = readCustomIcons(storage)
  const room = customIconRoom(existing, projectId, { isPro, limit })
  const take = entries.slice(0, Number.isFinite(room) ? room : entries.length)
  if (!take.length) return { ok: false, saved: 0, skipped: entries.length, reason: entries.length ? 'full' : '' }
  const records = groupIconRecords(take, { projectId, color, stroke, existing, now, random })
  if (!writeCustomIcons([...records, ...existing], storage)) return { ok: false, saved: 0, skipped: entries.length, reason: 'storage' }
  return { ok: true, saved: take.length, skipped: entries.length - take.length, reason: '' }
}
