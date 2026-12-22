// A share link whose address carries colours the tool cannot read. Without this
// the tool opens something else, which looks like what was sent.
import { colorsFromSearch } from './paletteDefaults.js'
import { decodeGradientParams } from '../data/gradientGallery.js'

/** 'palette', 'gradient', or null when the link is fine or carries nothing. */
export function brokenShareLink(pathname, search) {
  const path = String(pathname || '').toLowerCase().replace(/\/+$/, '')
  const params = new URLSearchParams(search || '')
  if (path === '/create/palette') return params.has('c') && !colorsFromSearch(search) ? 'palette' : null
  if (path === '/create/gradient') {
    // `g` is how a mistyped or cut-short gradient link tends to arrive.
    if (params.has('gs')) return decodeGradientParams(params) ? null : 'gradient'
    return params.has('g') ? 'gradient' : null
  }
  return null
}
