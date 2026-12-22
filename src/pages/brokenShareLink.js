// A share link whose address carries colours the tool cannot read. Without this
// the tool opens something else, which looks like what was sent.
//
// This ships in the first load, so it must not import the gradient gallery: that
// would move modules the export chunks share into the main chunk, and those
// chunks would then need a browser to load. The stop rule is repeated here and
// held to decodeGradientParams by the unit test.
import { colorsFromSearch } from '../utils/paletteDefaults.js'

const STOP = /^[0-9a-f]{6}-\d{1,3}$/i

function readableStops(gs) {
  const stops = String(gs || '').split('_').slice(0, 12)
  return stops.length >= 2 && stops.every((part) => STOP.test(part))
}

/** 'palette', 'gradient', or null when the link is fine or carries nothing. */
export function brokenShareLink(pathname, search) {
  const path = String(pathname || '').toLowerCase().replace(/\/+$/, '')
  const params = new URLSearchParams(search || '')
  if (path === '/create/palette') return params.has('c') && !colorsFromSearch(search) ? 'palette' : null
  if (path === '/create/gradient') {
    // `g` is how a mistyped or cut-short gradient link tends to arrive.
    if (params.has('gs')) return readableStops(params.get('gs')) ? null : 'gradient'
    return params.has('g') ? 'gradient' : null
  }
  return null
}
