// The formats the icon customiser can hand over as a file. A PNG is drawn by the
// server (api/_lib/library/glyphPng.js), never in the browser. Pure of React so the
// rules are testable on their own.
//
// The stored value is one of the ids below. An unknown stored value (a format
// that a later build removed, or a hand-edited cache) falls back to SVG.

import { isAnimatedPack } from '../data/iconPackTiers.js'

/** localStorage key; follows the account (see utils/accountSync.js). */
export const DOWNLOAD_FORMAT_KEY = 'vs-icon-download-format'

/** Longest side a PNG is drawn at: caps the bitmap the server renders. */
export const PNG_MAX_PX = 2048

export const DEFAULT_DOWNLOAD_FORMAT = 'svg'

/** Menu order: the vector first, then the raster scales of the Size control. */
export const DOWNLOAD_FORMATS = Object.freeze([
  { id: 'svg', kind: 'svg', scale: 0, mark: 'Any size' },
  { id: 'png1', kind: 'png', scale: 1, mark: '1x' },
  { id: 'png2', kind: 'png', scale: 2, mark: '2x' },
  { id: 'png4', kind: 'png', scale: 4, mark: '4x' },
])

const BY_ID = new Map(DOWNLOAD_FORMATS.map(f => [f.id, f]))

export function isDownloadFormat(id) {
  return BY_ID.has(id)
}

export function readDownloadFormat(storage) {
  try {
    const raw = (storage || localStorage).getItem(DOWNLOAD_FORMAT_KEY)
    return BY_ID.has(raw) ? raw : DEFAULT_DOWNLOAD_FORMAT
  } catch { return DEFAULT_DOWNLOAD_FORMAT }
}

export function writeDownloadFormat(id, storage) {
  if (!BY_ID.has(id)) return
  try { (storage || localStorage).setItem(DOWNLOAD_FORMAT_KEY, id) } catch { /* private mode / quota: non-fatal */ }
}

/**
 * One format as it stands at a given Size: the pixel edge it would draw, whether
 * that is over the cap (the row is shown, greyed), and the words for it.
 */
export function describeFormat(id, size) {
  const f = BY_ID.get(id) || BY_ID.get(DEFAULT_DOWNLOAD_FORMAT)
  if (f.kind === 'svg') {
    return { ...f, px: 0, over: false, label: 'SVG', short: 'SVG', mark: f.mark, name: 'SVG' }
  }
  const want = Math.max(1, Math.round(Number(size) || 0)) * f.scale
  const over = want > PNG_MAX_PX
  const px = Math.min(want, PNG_MAX_PX)
  return {
    ...f,
    px,
    over,
    label: `PNG ${px}px`,
    short: 'PNG',
    mark: over ? `Over ${PNG_MAX_PX}px` : f.mark,
    name: `PNG, ${px} pixels`,
  }
}

/**
 * The format the button acts on right now. A remembered scale that is over the
 * cap at this Size steps down to the biggest one that still fits, for this
 * render only: the stored choice is left alone, so it returns when Size drops.
 */
export function effectiveFormat(id, size) {
  const want = describeFormat(id, size)
  if (!want.over) return want
  const fits = DOWNLOAD_FORMATS
    .filter(f => f.kind === 'png' && f.scale < want.scale)
    .map(f => describeFormat(f.id, size))
    .filter(f => !f.over)
  return fits.length ? fits[fits.length - 1] : describeFormat('png1', size)
}

/**
 * The formats a menu lists when only some PNG scales are on offer (`scales`, e.g. [1] for "the chosen
 * export size only"). Without `scales` every format is listed.
 */
export function formatsForScales(scales) {
  if (!Array.isArray(scales)) return DOWNLOAD_FORMATS
  return DOWNLOAD_FORMATS.filter(f => f.kind !== 'png' || scales.includes(f.scale))
}

/**
 * The remembered format as it stands when only some PNG scales are on offer: a remembered scale that
 * is not offered steps to the largest one that is (then through effectiveFormat's size cap).
 */
export function offeredFormat(id, size, scales) {
  const want = describeFormat(id, size)
  if (want.kind !== 'png' || !Array.isArray(scales) || scales.includes(want.scale)) return effectiveFormat(id, size)
  const offered = formatsForScales(scales).filter(f => f.kind === 'png')
  return offered.length ? effectiveFormat(offered[offered.length - 1].id, size) : describeFormat('svg', size)
}

/** `<name>.svg`, `<name>-96px.png`; the name is cleaned the way it always was. */
export function downloadFileName(iconName, format) {
  const base = (iconName || 'icon').replace(/[^\w.-]+/g, '-')
  return format.kind === 'svg' ? `${base}.svg` : `${base}-${format.px}px.png`
}

/**
 * The animated download: the markup an animated set serves, as it was served.
 * Offered on animated sets only, and only to a Pro viewer (the set's data never
 * reaches anyone else; this is the same rule where the button is drawn).
 */
export const ANIMATED_DOWNLOAD = Object.freeze({ id: 'animated-svg', label: 'Animated SVG', mime: 'image/svg+xml' })

export function offersAnimatedDownload(pack, isPro) {
  return isPro === true && isAnimatedPack(pack)
}

/** `<name>-animated.svg`; the name is cleaned the way downloadFileName cleans it. */
export function animatedDownloadFileName(iconName) {
  return `${(iconName || 'icon').replace(/[^\w.-]+/g, '-')}-animated.svg`
}

/** The animated file as a Blob, or null when the markup is not there. */
export function animatedDownloadBlob(svgText) {
  return typeof svgText === 'string' && svgText.trim() ? new Blob([svgText], { type: ANIMATED_DOWNLOAD.mime }) : null
}

/** Hand a blob to the browser as a file download. */
export function saveBlobAs(blob, fileName) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
